import json
from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.weekly import WeeklyPlan, Task
from app.schemas.weekly import WeeklyPlanCreate, WeeklyPlanOut, TaskCreate, TaskUpdate, TaskOut

router = APIRouter(prefix="/api/weekly", tags=["weekly"])


def _plan_to_out(plan: WeeklyPlan) -> WeeklyPlanOut:
    return WeeklyPlanOut(
        id=plan.id,
        user_id=plan.user_id,
        week_start=plan.week_start,
        week_end=plan.week_end,
        created_at=plan.created_at,
        tasks=[TaskOut.from_orm_model(t) for t in sorted(plan.tasks, key=lambda x: x.sort_order)],
    )


@router.get("/plans", response_model=list[WeeklyPlanOut])
async def list_plans(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(WeeklyPlan)
        .options(selectinload(WeeklyPlan.tasks))
        .where(WeeklyPlan.user_id == user.id)
        .order_by(WeeklyPlan.week_start.desc())
    )
    plans = result.scalars().unique().all()
    return [_plan_to_out(p) for p in plans]


@router.get("/plans/current", response_model=WeeklyPlanOut | None)
async def get_current_plan(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    today = date.today()
    monday = today - timedelta(days=today.weekday())
    sunday = monday + timedelta(days=6)

    result = await db.execute(
        select(WeeklyPlan)
        .options(selectinload(WeeklyPlan.tasks))
        .where(WeeklyPlan.user_id == user.id, WeeklyPlan.week_start == monday)
    )
    plan = result.scalar_one_or_none()
    if not plan:
        return None
    return _plan_to_out(plan)


@router.post("/plans", response_model=WeeklyPlanOut)
async def create_plan(
    data: WeeklyPlanCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    plan = WeeklyPlan(user_id=user.id, week_start=data.week_start, week_end=data.week_end)
    db.add(plan)
    await db.flush()

    for i, t in enumerate(data.tasks):
        task = Task(
            plan_id=plan.id,
            goal=t.goal,
            sub_tasks=json.dumps(t.sub_tasks),
            completion=t.completion,
            blockers=t.blockers,
            sort_order=t.sort_order or i,
        )
        db.add(task)

    await db.flush()
    # Re-load with tasks eagerly to avoid lazy loading in async context
    result = await db.execute(
        select(WeeklyPlan)
        .options(selectinload(WeeklyPlan.tasks))
        .where(WeeklyPlan.id == plan.id)
    )
    plan = result.scalar_one()
    return _plan_to_out(plan)


@router.post("/plans/{plan_id}/copy", response_model=WeeklyPlanOut)
async def copy_plan(
    plan_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(WeeklyPlan)
        .options(selectinload(WeeklyPlan.tasks))
        .where(WeeklyPlan.id == plan_id, WeeklyPlan.user_id == user.id)
    )
    old_plan = result.scalar_one_or_none()
    if not old_plan:
        raise HTTPException(status_code=404, detail="Plan not found")

    new_start = old_plan.week_start + timedelta(days=7)
    new_end = old_plan.week_end + timedelta(days=7)

    new_plan = WeeklyPlan(user_id=user.id, week_start=new_start, week_end=new_end)
    db.add(new_plan)
    await db.flush()

    for t in old_plan.tasks:
        task = Task(
            plan_id=new_plan.id,
            goal=t.goal,
            sub_tasks=t.sub_tasks,
            completion="",
            blockers="",
            sort_order=t.sort_order,
        )
        db.add(task)

    await db.flush()
    result = await db.execute(
        select(WeeklyPlan)
        .options(selectinload(WeeklyPlan.tasks))
        .where(WeeklyPlan.id == new_plan.id)
    )
    new_plan = result.scalar_one()
    return _plan_to_out(new_plan)


@router.delete("/plans/{plan_id}")
async def delete_plan(
    plan_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(WeeklyPlan).where(WeeklyPlan.id == plan_id, WeeklyPlan.user_id == user.id)
    )
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    await db.delete(plan)
    return {"ok": True}


# --- Task CRUD ---

@router.post("/plans/{plan_id}/tasks", response_model=TaskOut)
async def create_task(
    plan_id: str,
    data: TaskCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(WeeklyPlan).where(WeeklyPlan.id == plan_id, WeeklyPlan.user_id == user.id)
    )
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")

    task = Task(
        plan_id=plan_id,
        goal=data.goal,
        sub_tasks=json.dumps(data.sub_tasks),
        completion=data.completion,
        blockers=data.blockers,
        sort_order=data.sort_order,
    )
    db.add(task)
    await db.flush()
    await db.refresh(task)
    return TaskOut.from_orm_model(task)


@router.patch("/tasks/{task_id}", response_model=TaskOut)
async def update_task(
    task_id: str,
    data: TaskUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    # Verify ownership
    plan_result = await db.execute(select(WeeklyPlan).where(WeeklyPlan.id == task.plan_id, WeeklyPlan.user_id == user.id))
    if not plan_result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not authorized")

    if data.goal is not None:
        task.goal = data.goal
    if data.sub_tasks is not None:
        task.sub_tasks = json.dumps(data.sub_tasks)
    if data.completion is not None:
        task.completion = data.completion
    if data.blockers is not None:
        task.blockers = data.blockers
    if data.sort_order is not None:
        task.sort_order = data.sort_order

    await db.flush()
    await db.refresh(task)
    return TaskOut.from_orm_model(task)


@router.delete("/tasks/{task_id}")
async def delete_task(
    task_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    plan_result = await db.execute(select(WeeklyPlan).where(WeeklyPlan.id == task.plan_id, WeeklyPlan.user_id == user.id))
    if not plan_result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not authorized")

    await db.delete(task)
    return {"ok": True}
