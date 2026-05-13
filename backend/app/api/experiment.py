import json
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.experiment import Experiment, ExperimentResult
from app.schemas.experiment import (
    ExperimentCreate, ExperimentUpdate, ExperimentOut,
    ExperimentResultCreate, ExperimentResultUpdate, ExperimentResultOut,
)

router = APIRouter(prefix="/api/experiments", tags=["experiments"])


def _exp_to_out(exp: Experiment) -> ExperimentOut:
    results = sorted(exp.results, key=lambda r: r.version)
    return ExperimentOut(
        id=exp.id,
        user_id=exp.user_id,
        title=exp.title,
        background=exp.background,
        objective=exp.objective,
        setup=exp.setup,
        status=exp.status,
        created_at=exp.created_at,
        updated_at=exp.updated_at,
        results=[ExperimentResultOut.from_orm_model(r) for r in results],
    )


@router.get("", response_model=list[ExperimentOut])
async def list_experiments(
    status: str = Query("", description="Filter by status"),
    search: str = Query("", description="Search in title"),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = select(Experiment).options(selectinload(Experiment.results)).where(Experiment.user_id == user.id)
    if status:
        q = q.where(Experiment.status == status)
    if search:
        q = q.where(Experiment.title.ilike(f"%{search}%"))
    q = q.order_by(Experiment.updated_at.desc())
    result = await db.execute(q)
    return [_exp_to_out(e) for e in result.scalars().unique().all()]


@router.get("/{exp_id}", response_model=ExperimentOut)
async def get_experiment(
    exp_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Experiment)
        .options(selectinload(Experiment.results))
        .where(Experiment.id == exp_id, Experiment.user_id == user.id)
    )
    exp = result.scalar_one_or_none()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")
    return _exp_to_out(exp)


@router.post("", response_model=ExperimentOut)
async def create_experiment(
    data: ExperimentCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    exp = Experiment(
        user_id=user.id,
        title=data.title,
        background=data.background,
        objective=data.objective,
        setup=data.setup,
        status=data.status,
    )
    db.add(exp)
    await db.flush()
    result = await db.execute(
        select(Experiment).options(selectinload(Experiment.results)).where(Experiment.id == exp.id)
    )
    exp = result.scalar_one()
    return _exp_to_out(exp)


@router.patch("/{exp_id}", response_model=ExperimentOut)
async def update_experiment(
    exp_id: str,
    data: ExperimentUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Experiment).options(selectinload(Experiment.results)).where(Experiment.id == exp_id, Experiment.user_id == user.id)
    )
    exp = result.scalar_one_or_none()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")

    if data.title is not None:
        exp.title = data.title
    if data.background is not None:
        exp.background = data.background
    if data.objective is not None:
        exp.objective = data.objective
    if data.setup is not None:
        exp.setup = data.setup
    if data.status is not None:
        exp.status = data.status

    await db.flush()
    result = await db.execute(
        select(Experiment).options(selectinload(Experiment.results)).where(Experiment.id == exp.id)
    )
    exp = result.scalar_one()
    return _exp_to_out(exp)


@router.delete("/{exp_id}")
async def delete_experiment(
    exp_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(Experiment).where(Experiment.id == exp_id, Experiment.user_id == user.id))
    exp = result.scalar_one_or_none()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")
    await db.delete(exp)
    return {"ok": True}


# --- Experiment Results ---

@router.post("/{exp_id}/results", response_model=ExperimentResultOut)
async def create_result(
    exp_id: str,
    data: ExperimentResultCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Experiment).options(selectinload(Experiment.results)).where(Experiment.id == exp_id, Experiment.user_id == user.id)
    )
    exp = result.scalar_one_or_none()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")

    max_version = max((r.version for r in exp.results), default=0)
    new_result = ExperimentResult(
        experiment_id=exp_id,
        version=max_version + 1,
        description=data.description,
        configuration=json.dumps(data.configuration),
        result_data=data.result_data,
        conclusion=data.conclusion,
    )
    db.add(new_result)
    await db.flush()
    await db.refresh(new_result)
    return ExperimentResultOut.from_orm_model(new_result)


@router.patch("/results/{result_id}", response_model=ExperimentResultOut)
async def update_result(
    result_id: str,
    data: ExperimentResultUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(ExperimentResult).where(ExperimentResult.id == result_id))
    er = result.scalar_one_or_none()
    if not er:
        raise HTTPException(status_code=404, detail="Result not found")

    # Verify ownership
    exp_result = await db.execute(
        select(Experiment).where(Experiment.id == er.experiment_id, Experiment.user_id == user.id)
    )
    if not exp_result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not authorized")

    if data.description is not None:
        er.description = data.description
    if data.configuration is not None:
        er.configuration = json.dumps(data.configuration)
    if data.result_data is not None:
        er.result_data = data.result_data
    if data.conclusion is not None:
        er.conclusion = data.conclusion

    await db.flush()
    await db.refresh(er)
    return ExperimentResultOut.from_orm_model(er)


@router.delete("/results/{result_id}")
async def delete_result(
    result_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(ExperimentResult).where(ExperimentResult.id == result_id))
    er = result.scalar_one_or_none()
    if not er:
        raise HTTPException(status_code=404, detail="Result not found")

    exp_result = await db.execute(
        select(Experiment).where(Experiment.id == er.experiment_id, Experiment.user_id == user.id)
    )
    if not exp_result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not authorized")

    await db.delete(er)
    return {"ok": True}
