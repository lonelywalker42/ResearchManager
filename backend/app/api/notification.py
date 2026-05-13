"""
通知管理 API - 站内通知 + 提醒设置
"""
import json
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.notification import Notification, ReminderSetting

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


class ReminderSettingUpdate(BaseModel):
    enabled: bool = True
    day_of_week: int = 0  # 0=Monday
    hour: int = 8
    channel: str = "email"  # email / browser


class NotificationOut(BaseModel):
    id: str
    title: str
    content: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


@router.get("", response_model=list[NotificationOut])
async def list_notifications(
    unread_only: bool = False,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = select(Notification).where(Notification.user_id == user.id)
    if unread_only:
        q = q.where(Notification.is_read == False)
    q = q.order_by(Notification.created_at.desc()).limit(50)
    result = await db.execute(q)
    return result.scalars().all()


@router.patch("/{notif_id}/read")
async def mark_read(
    notif_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Notification).where(Notification.id == notif_id, Notification.user_id == user.id)
    )
    notif = result.scalar_one_or_none()
    if not notif:
        raise HTTPException(status_code=404, detail="Not found")
    notif.is_read = True
    await db.flush()
    return {"ok": True}


@router.post("/read-all")
async def mark_all_read(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Notification).where(Notification.user_id == user.id, Notification.is_read == False)
    )
    for notif in result.scalars().all():
        notif.is_read = True
    await db.flush()
    return {"ok": True}


@router.get("/settings")
async def get_reminder_settings(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ReminderSetting).where(ReminderSetting.user_id == user.id)
    )
    setting = result.scalar_one_or_none()
    if not setting:
        return {"enabled": True, "day_of_week": 0, "hour": 8, "channel": "email"}
    return {
        "enabled": setting.enabled,
        "day_of_week": setting.day_of_week,
        "hour": setting.hour,
        "channel": setting.channel,
    }


@router.put("/settings")
async def update_reminder_settings(
    data: ReminderSettingUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ReminderSetting).where(ReminderSetting.user_id == user.id)
    )
    setting = result.scalar_one_or_none()
    if not setting:
        setting = ReminderSetting(user_id=user.id)
        db.add(setting)

    setting.enabled = data.enabled
    setting.day_of_week = data.day_of_week
    setting.hour = data.hour
    setting.channel = data.channel
    await db.flush()
    return {"ok": True}
