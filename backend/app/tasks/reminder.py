"""
定时提醒系统 - 基于 APScheduler
每周一早上发送周任务提醒（邮件 / 站内通知）
"""
import json
import logging
from datetime import date, timedelta
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

logger = logging.getLogger(__name__)
scheduler = BackgroundScheduler()


def get_weekly_summary():
    """获取本周任务摘要（同步版本，用于定时任务）"""
    import sqlite3
    from app.core.config import DATABASE_URL

    # Extract DB path from URL
    db_path = DATABASE_URL.split("///")[-1] if "///" in DATABASE_URL else ""
    if not db_path:
        return None

    try:
        conn = sqlite3.connect(db_path)
        conn.row_factory = sqlite3.Row
        cur = conn.cursor()

        today = date.today()
        monday = today - timedelta(days=today.weekday())
        sunday = monday + timedelta(days=6)

        # Get current week plan
        cur.execute(
            "SELECT id FROM weekly_plans WHERE week_start = ?",
            (monday.isoformat(),)
        )
        plan = cur.fetchone()
        if not plan:
            conn.close()
            return None

        # Get tasks
        cur.execute(
            "SELECT goal, completion, blockers FROM tasks WHERE plan_id = ? ORDER BY sort_order",
            (plan["id"],)
        )
        tasks = cur.fetchall()
        conn.close()

        if not tasks:
            return None

        total = len(tasks)
        completed = sum(1 for t in tasks if t["completion"] and t["completion"].strip())
        blockers = [t for t in tasks if t["blockers"] and t["blockers"].strip()]

        summary = {
            "week": f"{monday} ~ {sunday}",
            "total": total,
            "completed": completed,
            "rate": round(completed / total * 100, 1) if total else 0,
            "tasks": [{"goal": t["goal"], "completion": t["completion"], "blockers": t["blockers"]} for t in tasks],
            "blocker_count": len(blockers),
        }
        return summary
    except Exception as e:
        logger.error(f"Failed to get weekly summary: {e}")
        return None


def send_weekly_reminder():
    """发送每周提醒"""
    summary = get_weekly_summary()
    if not summary:
        logger.info("No weekly plan found, skipping reminder")
        return

    # Build message
    lines = [
        f"📋 本周任务提醒 ({summary['week']})",
        f"完成率: {summary['rate']}% ({summary['completed']}/{summary['total']})",
        "",
    ]

    for i, t in enumerate(summary["tasks"], 1):
        status = "✅" if t["completion"] and t["completion"].strip() else "⬜"
        lines.append(f"{status} {t['goal']}")
        if t["blockers"]:
            lines.append(f"   ⚠️ 卡点: {t['blockers']}")

    if summary["blocker_count"] > 0:
        lines.append(f"\n⚠️ 有 {summary['blocker_count']} 个任务存在卡点，需要关注")

    message = "\n".join(lines)
    logger.info(f"Weekly reminder:\n{message}")

    # Try to send email
    _try_send_email(message)


def _try_send_email(message: str):
    """尝试发送邮件提醒"""
    from app.core.config import SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM

    if not SMTP_HOST or not SMTP_USER:
        logger.info("SMTP not configured, skipping email")
        return

    try:
        import smtplib
        from email.mime.text import MIMEText
        from email.mime.multipart import MIMEMultipart

        msg = MIMEMultipart()
        msg["From"] = SMTP_FROM
        msg["To"] = SMTP_USER  # Send to self by default
        msg["Subject"] = "📋 本周科研任务提醒"

        msg.attach(MIMEText(message, "plain", "utf-8"))

        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(msg)

        logger.info("Weekly reminder email sent")
    except Exception as e:
        logger.error(f"Failed to send email: {e}")


def start_scheduler():
    """启动定时任务调度器"""
    # Every Monday at 8:00 AM
    scheduler.add_job(
        send_weekly_reminder,
        CronTrigger(day_of_week="mon", hour=8, minute=0),
        id="weekly_reminder",
        replace_existing=True,
    )
    # Also run on Thursday at 9:00 AM as mid-week check
    scheduler.add_job(
        send_weekly_reminder,
        CronTrigger(day_of_week="thu", hour=9, minute=0),
        id="midweek_check",
        replace_existing=True,
    )
    scheduler.start()
    logger.info("Reminder scheduler started")


def stop_scheduler():
    scheduler.shutdown()
