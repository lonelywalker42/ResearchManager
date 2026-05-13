"""
导出 API - Excel 周报 / 实验记录 Markdown
"""
import json
from io import BytesIO
from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.weekly import WeeklyPlan, Task
from app.models.experiment import Experiment, ExperimentResult

router = APIRouter(prefix="/api/export", tags=["export"])


@router.get("/weekly/{plan_id}/excel")
async def export_weekly_excel(
    plan_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """导出周计划为 Excel"""
    result = await db.execute(
        select(WeeklyPlan)
        .options(selectinload(WeeklyPlan.tasks))
        .where(WeeklyPlan.id == plan_id, WeeklyPlan.user_id == user.id)
    )
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")

    # Build Excel using openpyxl
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

    wb = Workbook()
    ws = wb.active
    ws.title = f"周计划 {plan.week_start}"

    # Styles
    header_font = Font(bold=True, size=12, color="FFFFFF")
    header_fill = PatternFill(start_color="1677FF", end_color="1677FF", fill_type="solid")
    border = Border(
        left=Side(style="thin"),
        right=Side(style="thin"),
        top=Side(style="thin"),
        bottom=Side(style="thin"),
    )

    # Title row
    ws.merge_cells("A1:E1")
    title_cell = ws["A1"]
    title_cell.value = f"📋 科研周报 {plan.week_start} ~ {plan.week_end}"
    title_cell.font = Font(bold=True, size=14)
    title_cell.alignment = Alignment(horizontal="center")

    # Headers
    headers = ["序号", "目标", "子任务", "完成情况", "卡点"]
    for col, h in enumerate(headers, 1):
        cell = ws.cell(row=3, column=col, value=h)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center")
        cell.border = border

    # Data rows
    tasks = sorted(plan.tasks, key=lambda t: t.sort_order)
    for i, task in enumerate(tasks, 1):
        row = i + 3
        sub_tasks = json.loads(task.sub_tasks) if task.sub_tasks else []
        sub_text = "\n".join(
            f"{'✓' if st.get('done') else '○'} {st.get('desc', '')}"
            for st in sub_tasks
        ) if sub_tasks else ""

        ws.cell(row=row, column=1, value=i).border = border
        ws.cell(row=row, column=2, value=task.goal).border = border
        ws.cell(row=row, column=3, value=sub_text).border = border
        ws.cell(row=row, column=4, value=task.completion).border = border
        ws.cell(row=row, column=5, value=task.blockers).border = border

        for col in range(1, 6):
            ws.cell(row=row, column=col).alignment = Alignment(wrap_text=True, vertical="top")

    # Column widths
    ws.column_dimensions["A"].width = 6
    ws.column_dimensions["B"].width = 30
    ws.column_dimensions["C"].width = 30
    ws.column_dimensions["D"].width = 25
    ws.column_dimensions["E"].width = 25

    # Summary
    total = len(tasks)
    completed = sum(1 for t in tasks if t.completion and t.completion.strip())
    summary_row = len(tasks) + 5
    ws.cell(row=summary_row, column=1, value="统计").font = Font(bold=True)
    ws.cell(row=summary_row, column=2, value=f"总任务: {total}")
    ws.cell(row=summary_row, column=3, value=f"已完成: {completed}")
    ws.cell(row=summary_row, column=4, value=f"完成率: {round(completed/total*100, 1) if total else 0}%")

    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)

    from urllib.parse import quote
    encoded_filename = quote(f"weekly_{plan.week_start}.xlsx")

    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{encoded_filename}"},
    )


@router.get("/experiment/{exp_id}/markdown")
async def export_experiment_markdown(
    exp_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """导出实验记录为 Markdown"""
    result = await db.execute(
        select(Experiment)
        .options(selectinload(Experiment.results))
        .where(Experiment.id == exp_id, Experiment.user_id == user.id)
    )
    exp = result.scalar_one_or_none()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found")

    STATUS_MAP = {
        "planning": "计划中",
        "running": "进行中",
        "completed": "已完成",
        "suspended": "已暂停",
    }

    lines = [
        f"# 🧪 {exp.title}",
        "",
        f"**状态:** {STATUS_MAP.get(exp.status, exp.status)}",
        f"**创建时间:** {exp.created_at.strftime('%Y-%m-%d %H:%M')}",
        "",
        "---",
        "",
        "## 🎯 实验目标",
        "",
        exp.objective or "*暂无*",
        "",
        "## 📚 理论背景",
        "",
        exp.background or "*暂无*",
        "",
        "## ⚙️ 实验设置",
        "",
        exp.setup or "*暂无*",
        "",
        "---",
        "",
        "## 📊 实验结果",
        "",
    ]

    results = sorted(exp.results, key=lambda r: r.version)
    for r in results:
        config = json.loads(r.configuration) if r.configuration else {}
        lines.extend([
            f"### v{r.version} - {r.description or f'第 {r.version} 次迭代'}",
            "",
            f"*记录时间: {r.created_at.strftime('%Y-%m-%d %H:%M')}*",
            "",
        ])

        if config:
            lines.append("**配置快照:**")
            lines.append("```json")
            lines.append(json.dumps(config, indent=2, ensure_ascii=False))
            lines.append("```")
            lines.append("")

        if r.result_data:
            lines.append("**结果数据:**")
            lines.append(r.result_data)
            lines.append("")

        if r.conclusion:
            lines.append("**阶段结论:**")
            lines.append(r.conclusion)
            lines.append("")

        lines.append("---")
        lines.append("")

    content = "\n".join(lines)
    from urllib.parse import quote
    safe_name = exp.title.replace(' ', '_')
    encoded_filename = quote(f"experiment_{safe_name}.md")

    return StreamingResponse(
        BytesIO(content.encode("utf-8")),
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{encoded_filename}"},
    )
