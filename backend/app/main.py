from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path

from app.core.database import init_db
from app.api import auth, weekly, topic, experiment, dashboard, upload, link, notification, export


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    # Start scheduler for reminders
    try:
        from app.tasks.reminder import start_scheduler
        start_scheduler()
    except Exception:
        pass  # Non-critical
    yield


app = FastAPI(
    title="Research Manager",
    description="科研进度与记录管理系统",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(weekly.router)
app.include_router(topic.router)
app.include_router(experiment.router)
app.include_router(dashboard.router)
app.include_router(upload.router)
app.include_router(link.router)
app.include_router(notification.router)
app.include_router(export.router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
