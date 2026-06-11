"""
历史记录路由 — GET /api/history
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import GeneratedFile, ReimbursementTask
from app.schemas import ApiResponse, HistoryItem, HistoryResponse

router = APIRouter()


@router.get("/api/history", response_model=ApiResponse[HistoryResponse])
async def get_history(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """分页查询历史报销任务。"""
    # 基础查询
    query = select(ReimbursementTask).order_by(ReimbursementTask.created_at.desc())
    count_query = select(func.count(ReimbursementTask.id))

    if status:
        query = query.where(ReimbursementTask.status == status)
        count_query = count_query.where(ReimbursementTask.status == status)

    # 总数
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0

    # 分页
    offset = (page - 1) * page_size
    query = query.offset(offset).limit(page_size)

    result = await db.execute(query)
    tasks = result.scalars().all()

    items = []
    for task in tasks:
        # 查询关联文件数
        file_result = await db.execute(
            select(func.count(GeneratedFile.id)).where(GeneratedFile.task_id == task.id)
        )
        file_count = file_result.scalar() or 0

        items.append(HistoryItem(
            task_id=task.id,
            scenario_type=task.scenario_type,
            status=task.status,
            created_at=task.created_at,
            updated_at=task.updated_at,
            file_count=file_count,
        ))

    return ApiResponse(data=HistoryResponse(total=total, items=items))
