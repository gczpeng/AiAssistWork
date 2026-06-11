"""
个人档案路由 — GET/POST/PUT /api/profile
"""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import User
from app.schemas import (
    ApiResponse,
    UserProfileCreate,
    UserProfileOut,
    UserProfileUpdate,
)

router = APIRouter()


@router.get("/api/profile/{user_id}", response_model=ApiResponse[UserProfileOut])
async def get_profile(user_id: int, db: AsyncSession = Depends(get_db)):
    """获取用户个人档案。"""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        return ApiResponse(code=1, message="用户不存在", data=None)
    return ApiResponse(data=UserProfileOut.model_validate(user))


@router.post("/api/profile", response_model=ApiResponse[UserProfileOut])
async def create_profile(body: UserProfileCreate, db: AsyncSession = Depends(get_db)):
    """创建用户个人档案。"""
    user = User(**body.model_dump(exclude_none=True))
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return ApiResponse(data=UserProfileOut.model_validate(user))


@router.put("/api/profile/{user_id}", response_model=ApiResponse[UserProfileOut])
async def update_profile(
    user_id: int, body: UserProfileUpdate, db: AsyncSession = Depends(get_db)
):
    """更新用户个人档案。"""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        return ApiResponse(code=1, message="用户不存在", data=None)

    update_data = body.model_dump(exclude_unset=True, exclude_none=True)
    for key, value in update_data.items():
        setattr(user, key, value)

    await db.commit()
    await db.refresh(user)
    return ApiResponse(data=UserProfileOut.model_validate(user))
