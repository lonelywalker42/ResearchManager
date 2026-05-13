from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import json


class ExperimentResultCreate(BaseModel):
    description: str = ""
    configuration: dict = {}
    result_data: str = ""
    conclusion: str = ""


class ExperimentResultUpdate(BaseModel):
    description: Optional[str] = None
    configuration: Optional[dict] = None
    result_data: Optional[str] = None
    conclusion: Optional[str] = None


class ExperimentResultOut(BaseModel):
    id: str
    experiment_id: str
    version: int
    description: str
    configuration: dict
    result_data: str
    conclusion: str
    created_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_orm_model(cls, r):
        return cls(
            id=r.id,
            experiment_id=r.experiment_id,
            version=r.version,
            description=r.description,
            configuration=json.loads(r.configuration) if r.configuration else {},
            result_data=r.result_data,
            conclusion=r.conclusion,
            created_at=r.created_at,
        )


class ExperimentCreate(BaseModel):
    title: str
    background: str = ""
    objective: str = ""
    setup: str = ""
    status: str = "planning"


class ExperimentUpdate(BaseModel):
    title: Optional[str] = None
    background: Optional[str] = None
    objective: Optional[str] = None
    setup: Optional[str] = None
    status: Optional[str] = None


class ExperimentOut(BaseModel):
    id: str
    user_id: str
    title: str
    background: str
    objective: str
    setup: str
    status: str
    created_at: datetime
    updated_at: datetime
    results: List[ExperimentResultOut]

    model_config = {"from_attributes": True}
