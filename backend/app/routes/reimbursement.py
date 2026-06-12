"""
智能报销路由 — 任务创建、预览（OCR+LLM+合并）、生成、下载
"""

from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse
from pathlib import Path
import json
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import DEFAULT_USER_ID
from app.database import get_db
from app.models import GeneratedFile, Material, ReimbursementTask, Template, TemplateField, User
from app.schemas import (
    ApiResponse,
    FormField,
    GenerateRequest,
    GenerateResponse,
    MaterialSummary,
    PreviewRequest,
    PreviewResponse,
    ReimbursementTaskCreate,
    ReimbursementTaskOut,
)
from app.services.field_service import get_missing_fields, merge_fields
from app.services.llm_service import extract_fields as llm_extract_fields
from app.services.ocr_service import generate_summary
from app.services.document_service import (
    build_fields_dict,
    build_label_fields,
    build_marker_to_field_map,
    fill_word_template,
    generate_package,
    ensure_output_dir,
)
from app.services.file_service import get_file_path

router = APIRouter()


@router.post("/api/reimbursement/tasks", response_model=ApiResponse[ReimbursementTaskOut])
async def create_task(
    body: ReimbursementTaskCreate,
    db: AsyncSession = Depends(get_db),
):
    """创建报销任务。"""
    task = ReimbursementTask(
        user_id=body.user_id,
        template_id=body.template_id,
        scenario_type=body.scenario_type,
        status="draft",
    )
    db.add(task)
    await db.commit()
    await db.refresh(task)
    return ApiResponse(data=ReimbursementTaskOut.model_validate(task))


@router.post("/api/reimbursement/preview", response_model=ApiResponse[PreviewResponse])
async def preview(
    body: PreviewRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    触发 OCR + LLM + 字段合并，生成预填表单预览。
    支持单模板和多模板（多模板合并，共享字段去重）。
    """
    user_id = body.user_id
    task_id = body.task_id
    scenario_type = body.scenario_type
    material_ids = body.material_ids

    # 确定要处理的模板 ID 列表
    if body.template_ids:
        template_ids = body.template_ids
    elif body.template_id:
        template_ids = [body.template_id]
    else:
        return ApiResponse(code=1, message="未指定模板")

    # 1. 获取用户档案
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    profile_dict = {}
    if user:
        for col in User.__table__.columns:
            val = getattr(user, col.name)
            if val is not None:
                profile_dict[col.name] = str(val)

    # 2. 获取所有模板的字段配置并去重合并
    seen_keys = set()
    template_fields = []
    for tid in template_ids:
        result = await db.execute(
            select(TemplateField)
            .where(TemplateField.template_id == tid)
            .order_by(TemplateField.sort_order)
        )
        for f in result.scalars().all():
            if f.field_key not in seen_keys:
                seen_keys.add(f.field_key)
                template_fields.append({
                    "field_key": f.field_key,
                    "field_label": f.field_label,
                    "placeholder": f.placeholder,
                    "required": f.required,
                    "source_type": f.source_type,
                    "field_type": f.field_type,
                    "options": json.loads(f.options) if f.options else None,
                    "sort_order": f.sort_order,
                })

    # 3. 获取材料并进行 OCR + LLM 抽取
    result = await db.execute(
        select(Material).where(Material.id.in_(material_ids))
    )
    materials = result.scalars().all()

    all_extracted = []
    materials_summary = []

    for mat in materials:
        summary = generate_summary(mat.material_type, mat.ocr_text or "")
        materials_summary.append(MaterialSummary(
            material_id=mat.id,
            material_type=mat.material_type,
            summary=summary,
        ))
        extracted = llm_extract_fields(scenario_type, mat.material_type, mat.ocr_text or "")
        all_extracted.extend(extracted)

    # 4. 合并字段
    form_fields = merge_fields(profile_dict, all_extracted, template_fields, scenario_type)
    missing = get_missing_fields(form_fields)

    # 5. 更新任务状态
    result = await db.execute(select(ReimbursementTask).where(ReimbursementTask.id == task_id))
    task = result.scalar_one_or_none()
    if task:
        task.status = "previewed"
        await db.commit()

    return ApiResponse(data=PreviewResponse(
        task_id=task_id,
        scenario_type=scenario_type,
        materials_summary=materials_summary,
        form_fields=form_fields,
        missing_fields=missing,
    ))


@router.post("/api/reimbursement/generate", response_model=ApiResponse[GenerateResponse])
async def generate_docs(
    body: GenerateRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    确认字段并生成 Word 文档和 ZIP 材料包。
    支持单模板和多模板生成。
    """
    # 校验必填字段
    missing = [f.field_label for f in body.form_fields if f.required and not f.value]
    if missing:
        return ApiResponse(code=1, message=f"以下必填字段未填写: {', '.join(missing)}")

    # 确定模板列表
    if body.template_ids:
        template_ids = body.template_ids
    elif body.template_id:
        template_ids = [body.template_id]
    else:
        return ApiResponse(code=1, message="未指定模板")

    # 获取任务
    result = await db.execute(select(ReimbursementTask).where(ReimbursementTask.id == body.task_id))
    task = result.scalar_one_or_none()
    if not task:
        return ApiResponse(code=1, message="任务不存在")

    # 准备输出目录
    output_dir = ensure_output_dir(body.task_id)

    # 构建字段字典
    fields_dict = build_fields_dict(body.form_fields)
    label_fields = build_label_fields(body.form_fields)

    # 对每个模板分别生成填充后的 docx
    docx_records = []
    docx_paths = []

    for tid in template_ids:
        result = await db.execute(select(Template).where(Template.id == tid))
        template = result.scalar_one_or_none()
        if not template:
            continue

        docx_name = f"{template.name}.docx"
        docx_path = str(output_dir / docx_name)
        fill_word_template(template.file_path, fields_dict, docx_path, label_fields)
        docx_paths.append(docx_path)

        record = GeneratedFile(
            task_id=body.task_id,
            file_name=docx_name,
            file_path=docx_path,
            file_type="docx",
        )
        db.add(record)
        docx_records.append(record)

    # 获取关联的材料文件
    result = await db.execute(
        select(Material).where(Material.task_id == body.task_id)
    )
    materials = result.scalars().all()
    material_paths = [m.file_path for m in materials if m.file_path]

    # 生成 ZIP 包（包含所有 docx + 佐证材料）
    zip_path = generate_package(docx_paths, material_paths, str(output_dir))
    zip_name = Path(zip_path).name
    zip_record = GeneratedFile(
        task_id=body.task_id,
        file_name=zip_name,
        file_path=zip_path,
        file_type="zip",
    )
    db.add(zip_record)

    # 更新任务状态
    task.status = "generated"
    await db.commit()
    for r in docx_records:
        await db.refresh(r)
    await db.refresh(zip_record)

    from app.schemas import GeneratedFileOut
    return ApiResponse(data=GenerateResponse(
        task_id=body.task_id,
        files=[GeneratedFileOut.model_validate(r) for r in docx_records],
        zip_file=GeneratedFileOut.model_validate(zip_record),
    ))


@router.get("/api/reimbursement/download/{file_id}")
async def download_file(file_id: int, db: AsyncSession = Depends(get_db)):
    """下载生成的文件。"""
    result = await db.execute(select(GeneratedFile).where(GeneratedFile.id == file_id))
    gen_file = result.scalar_one_or_none()
    if not gen_file:
        return ApiResponse(code=1, message="文件不存在")

    file_path = get_file_path(gen_file.file_path)
    return FileResponse(
        path=str(file_path),
        filename=gen_file.file_name,
        media_type="application/octet-stream",
    )
