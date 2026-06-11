"""
历史记录服务 — 操作日志记录。
"""

from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import OperationLog


async def log_operation(
    db: AsyncSession,
    user_id: int | None,
    action: str,
    detail: str | None = None,
):
    """记录操作日志。"""
    log = OperationLog(
        user_id=user_id,
        action=action,
        detail=detail,
    )
    db.add(log)
    await db.flush()
