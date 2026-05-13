import json
from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.weekly import WeeklyPlan, Task
from app.models.topic import Topic
from app.models.experiment import Experiment

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/stats")
async def get_stats(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    today = date.today()
    monday = today - timedelta(days=today.weekday())

    # Current week tasks
    plan_result = await db.execute(
        select(WeeklyPlan).where(WeeklyPlan.user_id == user.id, WeeklyPlan.week_start == monday)
    )
    plan = plan_result.scalar_one_or_none()

    total_tasks = 0
    completed_tasks = 0
    if plan:
        tasks_result = await db.execute(select(Task).where(Task.plan_id == plan.id))
        tasks = tasks_result.scalars().all()
        total_tasks = len(tasks)
        completed_tasks = sum(1 for t in tasks if t.completion and t.completion.strip())

    # Topics count
    topics_result = await db.execute(select(func.count()).select_from(Topic).where(Topic.user_id == user.id))
    total_topics = topics_result.scalar() or 0

    # Experiments by status
    exp_result = await db.execute(
        select(Experiment.status, func.count())
        .where(Experiment.user_id == user.id)
        .group_by(Experiment.status)
    )
    exp_stats = dict(exp_result.all())

    # Recent topics (last 7 days)
    week_ago = today - timedelta(days=7)
    recent_topics_result = await db.execute(
        select(func.count())
        .select_from(Topic)
        .where(Topic.user_id == user.id, func.date(Topic.created_at) >= week_ago)
    )
    recent_topics = recent_topics_result.scalar() or 0

    return {
        "current_week": {
            "start": monday.isoformat(),
            "end": (monday + timedelta(days=6)).isoformat(),
            "total_tasks": total_tasks,
            "completed_tasks": completed_tasks,
            "completion_rate": round(completed_tasks / total_tasks * 100, 1) if total_tasks else 0,
        },
        "total_topics": total_topics,
        "recent_topics_7d": recent_topics,
        "experiments": {
            "planning": exp_stats.get("planning", 0),
            "running": exp_stats.get("running", 0),
            "completed": exp_stats.get("completed", 0),
            "suspended": exp_stats.get("suspended", 0),
            "total": sum(exp_stats.values()),
        },
    }
