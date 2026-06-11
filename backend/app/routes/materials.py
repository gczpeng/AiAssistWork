"""
材料管理路由 — POST /api/materials/upload
"""

from fastapi import APIRouter, Depends, UploadFile, File, Form
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Material
from app.schemas import ApiResponse, MaterialOut
from app.services.file_service import save_upload
from app.services.ocr_service import classify_material, extract_text

router = APIRouter()


@router.post("/api/materials/upload", response_model=ApiResponse[list[MaterialOut]])
async def upload_materials(
    files: list[UploadFile] = File(...),
    task_id: int = Form(None),
    user_id: int = Form(1),
    db: AsyncSession = Depends(get_db),
):
    """批量上传佐证材料，自动进行 OCR 识别和分类。"""
    results = []

    for file in files:
        # 保存文件
        save_path, original_name = await save_upload(file, subdir="uploads")

        # OCR 识别
        ocr_text = extract_text(save_path, original_name)

        # 材料分类
        classification = classify_material(ocr_text, original_name)

        # 写入数据库
        material = Material(
            task_id=task_id,
            user_id=user_id,
            file_name=original_name,
            file_path=save_path,
            material_type=classification["material_type"],
            ocr_text=ocr_text,
            confidence=classification["confidence"],
        )
        db.add(material)
        await db.flush()
        await db.refresh(material)
        results.append(MaterialOut.model_validate(material))

    await db.commit()
    return ApiResponse(data=results)
