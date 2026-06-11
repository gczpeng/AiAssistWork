"""
数据库初始化与会话管理。
使用 SQLAlchemy 2.0 async 模式 + aiosqlite 驱动。
"""

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.config import DB_URL

engine = create_async_engine(DB_URL, echo=False)
async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    """FastAPI 依赖注入：获取数据库会话。"""
    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    """建表：如果表不存在则创建。"""
    from app.models import (  # noqa: F811 — 延迟导入避免循环引用
        ExtractedField,
        GeneratedFile,
        Material,
        OperationLog,
        ReimbursementTask,
        Template,
        TemplateField,
        User,
    )

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
