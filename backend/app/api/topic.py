import json
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.topic import Topic
from app.schemas.topic import TopicCreate, TopicUpdate, TopicOut

router = APIRouter(prefix="/api/topics", tags=["topics"])


@router.get("", response_model=list[TopicOut])
async def list_topics(
    search: str = Query("", description="Search in title/content"),
    tag: str = Query("", description="Filter by tag"),
    status: str = Query("", description="Filter by status"),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = select(Topic).where(Topic.user_id == user.id)

    if search:
        q = q.where(or_(Topic.title.ilike(f"%{search}%"), Topic.content.ilike(f"%{search}%")))
    if status:
        q = q.where(Topic.status == status)

    q = q.order_by(Topic.updated_at.desc())
    result = await db.execute(q)
    topics = result.scalars().all()

    out = [TopicOut.from_orm_model(t) for t in topics]
    if tag:
        out = [t for t in out if tag in t.tags]
    return out


@router.get("/{topic_id}", response_model=TopicOut)
async def get_topic(
    topic_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(Topic).where(Topic.id == topic_id, Topic.user_id == user.id))
    topic = result.scalar_one_or_none()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")
    return TopicOut.from_orm_model(topic)


@router.post("", response_model=TopicOut)
async def create_topic(
    data: TopicCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    topic = Topic(
        user_id=user.id,
        title=data.title,
        content=data.content,
        tags=json.dumps(data.tags),
        status=data.status,
    )
    db.add(topic)
    await db.flush()
    await db.refresh(topic)
    return TopicOut.from_orm_model(topic)


@router.patch("/{topic_id}", response_model=TopicOut)
async def update_topic(
    topic_id: str,
    data: TopicUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(Topic).where(Topic.id == topic_id, Topic.user_id == user.id))
    topic = result.scalar_one_or_none()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")

    if data.title is not None:
        topic.title = data.title
    if data.content is not None:
        topic.content = data.content
    if data.tags is not None:
        topic.tags = json.dumps(data.tags)
    if data.status is not None:
        topic.status = data.status

    await db.flush()
    await db.refresh(topic)
    return TopicOut.from_orm_model(topic)


@router.delete("/{topic_id}")
async def delete_topic(
    topic_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(Topic).where(Topic.id == topic_id, Topic.user_id == user.id))
    topic = result.scalar_one_or_none()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")
    await db.delete(topic)
    return {"ok": True}
