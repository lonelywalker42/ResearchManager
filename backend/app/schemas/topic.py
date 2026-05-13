from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import json


class TopicCreate(BaseModel):
    title: str
    content: str = ""
    tags: List[str] = []
    status: str = "thinking"


class TopicUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    tags: Optional[List[str]] = None
    status: Optional[str] = None


class TopicOut(BaseModel):
    id: str
    user_id: str
    title: str
    content: str
    tags: List[str]
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_orm_model(cls, topic):
        return cls(
            id=topic.id,
            user_id=topic.user_id,
            title=topic.title,
            content=topic.content,
            tags=json.loads(topic.tags) if topic.tags else [],
            status=topic.status,
            created_at=topic.created_at,
            updated_at=topic.updated_at,
        )
