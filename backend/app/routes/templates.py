"""
模板管理路由 — 模板 CRUD、字段配置、文件分析
"""

from fastapi import APIRouter, Depends, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from pathlib import Path
import json

from app.database import get_db
from app.models import Template, TemplateField, ReimbursementTask
from app.schemas import (
    ApiResponse,
    TemplateFieldCreate,
    TemplateFieldListUpdate,
    TemplateFieldOut,
    TemplateOut,
    TemplateUpdate,
)
from app.services.file_service import save_upload, get_file_path
from app.services.template_analyzer import analyze_template

router = APIRouter()


# ════════════════════════════════════════════════════════
# 模板 CRUD
# ════════════════════════════════════════════════════════

@router.get("/api/templates", response_model=ApiResponse[list[TemplateOut]])
async def list_templates(
    scenario_type: str | None = None,
    include_inactive: bool = False,
    db: AsyncSession = Depends(get_db),
):
    """获取模板列表，可按报销类型过滤。include_inactive=True 时包含已停用的模板。"""
    query = select(Template)
    if not include_inactive:
        query = query.where(Template.is_active == True)  # noqa: E712
    if scenario_type:
        query = query.where(Template.scenario_type == scenario_type)
    query = query.order_by(Template.created_at.desc())

    result = await db.execute(query)
    templates = result.scalars().all()
    return ApiResponse(data=[TemplateOut.model_validate(t) for t in templates])


@router.post("/api/templates/upload", response_model=ApiResponse[TemplateOut])
async def upload_template(
    file: UploadFile = File(...),
    name: str = Form(...),
    description: str = Form(None),
    module: str = Form("reimbursement"),
    scenario_type: str = Form(None),
    db: AsyncSession = Depends(get_db),
):
    """上传 Word 模板文件。"""
    save_path, original_name = await save_upload(file, subdir="templates")

    template = Template(
        name=name,
        description=description,
        module=module,
        scenario_type=scenario_type,
        file_path=save_path,
    )
    db.add(template)
    await db.commit()
    await db.refresh(template)
    return ApiResponse(data=TemplateOut.model_validate(template))


@router.get("/api/templates/{template_id}/fields", response_model=ApiResponse[list[TemplateFieldOut]])
async def get_template_fields(template_id: int, db: AsyncSession = Depends(get_db)):
    """获取模板的字段映射配置。"""
    result = await db.execute(
        select(TemplateField)
        .where(TemplateField.template_id == template_id)
        .order_by(TemplateField.sort_order)
    )
    fields = result.scalars().all()
    return ApiResponse(data=[TemplateFieldOut.model_validate(f) for f in fields])


@router.put("/api/templates/{template_id}/fields", response_model=ApiResponse[list[TemplateFieldOut]])
async def update_template_fields(
    template_id: int,
    body: TemplateFieldListUpdate,
    db: AsyncSession = Depends(get_db),
):
    """批量更新模板字段映射（覆盖式写入）。"""
    # 删除旧字段
    result = await db.execute(
        select(TemplateField).where(TemplateField.template_id == template_id)
    )
    for old in result.scalars().all():
        await db.delete(old)

    # 写入新字段
    new_fields = []
    for idx, f in enumerate(body.fields):
        field = TemplateField(
            template_id=template_id,
            field_key=f.field_key,
            field_label=f.field_label,
            placeholder=f.placeholder or f"{{{{{f.field_key}}}}}",
            required=f.required,
            source_type=f.source_type,
            field_type=f.field_type,
            options=json.dumps(f.options, ensure_ascii=False) if f.options else None,
            sort_order=idx,
        )
        db.add(field)
        new_fields.append(field)

    await db.commit()
    for f in new_fields:
        await db.refresh(f)

    return ApiResponse(data=[TemplateFieldOut.model_validate(f) for f in new_fields])


@router.post("/api/templates/analyze", response_model=ApiResponse[list[dict]])
async def analyze_template_fields(
    file: UploadFile = File(...),
):
    """
    分析上传的 Word 模板，自动识别可填写字段。
    返回建议的字段配置列表，用户确认后可调用 PUT /api/templates/{id}/fields 保存。
    """
    # 临时保存文件用于分析
    save_path, _ = await save_upload(file, subdir="templates")
    try:
        detected_fields = analyze_template(save_path)
        return ApiResponse(data=detected_fields)
    finally:
        pass  # 文件保留


@router.post("/api/templates/{template_id}/analyze-existing", response_model=ApiResponse[list[dict]])
async def analyze_existing_template(
    template_id: int,
    db: AsyncSession = Depends(get_db),
):
    """
    对已上传的模板重新分析字段（不需要重新上传文件）。
    """
    result = await db.execute(select(Template).where(Template.id == template_id))
    template = result.scalar_one_or_none()
    if not template:
        return ApiResponse(code=1, message="模板不存在")

    detected_fields = analyze_template(template.file_path)
    return ApiResponse(data=detected_fields)


@router.delete("/api/templates/{template_id}", response_model=ApiResponse)
async def delete_template(
    template_id: int,
    db: AsyncSession = Depends(get_db),
):
    """删除模板。启用状态的模板有关联任务时拒绝删除；停用状态的模板允许删除。"""
    result = await db.execute(select(Template).where(Template.id == template_id))
    template = result.scalar_one_or_none()
    if not template:
        return ApiResponse(code=1, message="模板不存在")

    # 启用状态且有关联任务 → 拒绝删除，提示先停用
    if template.is_active:
        task_count = await db.execute(
            select(func.count()).where(ReimbursementTask.template_id == template_id)
        )
        if task_count.scalar() > 0:
            return ApiResponse(code=1, message="该模板正在使用中，请先停用后再删除。")

    # 将关联任务的 template_id 置空，解除引用
    task_result = await db.execute(
        select(ReimbursementTask).where(ReimbursementTask.template_id == template_id)
    )
    for task in task_result.scalars().all():
        task.template_id = None

    # 删除磁盘文件
    try:
        file_path = Path(template.file_path)
        if file_path.exists():
            file_path.unlink()
    except Exception:
        pass  # 文件删除失败不阻塞

    # 删除数据库记录（cascade 自动删 TemplateField）
    await db.delete(template)
    await db.commit()
    return ApiResponse(message="模板已删除")


@router.patch("/api/templates/{template_id}", response_model=ApiResponse[TemplateOut])
async def update_template(
    template_id: int,
    body: TemplateUpdate,
    db: AsyncSession = Depends(get_db),
):
    """更新模板信息（启停用等）。"""
    result = await db.execute(select(Template).where(Template.id == template_id))
    template = result.scalar_one_or_none()
    if not template:
        return ApiResponse(code=1, message="模板不存在")

    if body.is_active is not None:
        template.is_active = body.is_active
    await db.commit()
    await db.refresh(template)
    return ApiResponse(data=TemplateOut.model_validate(template))


@router.get("/api/templates/{template_id}/download")
async def download_template(
    template_id: int,
    db: AsyncSession = Depends(get_db),
):
    """下载模板原始文件。"""
    result = await db.execute(select(Template).where(Template.id == template_id))
    template = result.scalar_one_or_none()
    if not template:
        return ApiResponse(code=1, message="模板不存在")

    file_path = Path(template.file_path)
    if not file_path.exists():
        return ApiResponse(code=1, message="模板文件不存在")

    download_name = f"{template.name}.docx"
    return FileResponse(
        path=str(file_path),
        filename=download_name,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
