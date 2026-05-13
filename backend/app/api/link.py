from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.topic import Topic
from app.models.experiment import Experiment
from app.models.link import TopicExperimentLink

router = APIRouter(prefix="/api/links", tags=["links"])


class LinkCreate(BaseModel):
    topic_id: str
    experiment_id: str


class LinkOut(BaseModel):
    id: str
    topic_id: str
    experiment_id: str

    model_config = {"from_attributes": True}


@router.get("/topic/{topic_id}", response_model=list[LinkOut])
async def get_links_for_topic(
    topic_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # Verify topic ownership
    t = await db.execute(select(Topic).where(Topic.id == topic_id, Topic.user_id == user.id))
    if not t.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Topic not found")

    result = await db.execute(select(TopicExperimentLink).where(TopicExperimentLink.topic_id == topic_id))
    return [LinkOut.model_validate(l) for l in result.scalars().all()]


@router.get("/experiment/{exp_id}", response_model=list[LinkOut])
async def get_links_for_experiment(
    exp_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    e = await db.execute(select(Experiment).where(Experiment.id == exp_id, Experiment.user_id == user.id))
    if not e.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Experiment not found")

    result = await db.execute(select(TopicExperimentLink).where(TopicExperimentLink.experiment_id == exp_id))
    return [LinkOut.model_validate(l) for l in result.scalars().all()]


@router.post("", response_model=LinkOut)
async def create_link(
    data: LinkCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # Verify both exist and belong to user
    t = await db.execute(select(Topic).where(Topic.id == data.topic_id, Topic.user_id == user.id))
    if not t.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Topic not found")
    e = await db.execute(select(Experiment).where(Experiment.id == data.experiment_id, Experiment.user_id == user.id))
    if not e.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Experiment not found")

    # Check duplicate
    existing = await db.execute(
        select(TopicExperimentLink).where(
            TopicExperimentLink.topic_id == data.topic_id,
            TopicExperimentLink.experiment_id == data.experiment_id,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="关联已存在")

    link = TopicExperimentLink(topic_id=data.topic_id, experiment_id=data.experiment_id)
    db.add(link)
    await db.flush()
    return link


@router.delete("/{link_id}")
async def delete_link(
    link_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(TopicExperimentLink).where(TopicExperimentLink.id == link_id))
    link = result.scalar_one_or_none()
    if not link:
        raise HTTPException(status_code=404, detail="Link not found")
    await db.delete(link)
    return {"ok": True}
