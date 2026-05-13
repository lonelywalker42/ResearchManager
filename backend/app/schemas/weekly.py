from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime
import json


class TaskCreate(BaseModel):
    goal: str
    sub_tasks: List[dict] = []
    completion: str = ""
    blockers: str = ""
    sort_order: int = 0


class TaskUpdate(BaseModel):
    goal: Optional[str] = None
    sub_tasks: Optional[List[dict]] = None
    completion: Optional[str] = None
    blockers: Optional[str] = None
    sort_order: Optional[int] = None


class TaskOut(BaseModel):
    id: str
    plan_id: str
    goal: str
    sub_tasks: List[dict]
    completion: str
    blockers: str
    sort_order: int
    created_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_orm_model(cls, task):
        return cls(
            id=task.id,
            plan_id=task.plan_id,
            goal=task.goal,
            sub_tasks=json.loads(task.sub_tasks) if task.sub_tasks else [],
            completion=task.completion,
            blockers=task.blockers,
            sort_order=task.sort_order,
            created_at=task.created_at,
        )


class WeeklyPlanCreate(BaseModel):
    week_start: date
    week_end: date
    tasks: List[TaskCreate] = []


class WeeklyPlanOut(BaseModel):
    id: str
    user_id: str
    week_start: date
    week_end: date
    created_at: datetime
    tasks: List[TaskOut]

    model_config = {"from_attributes": True}
