"""
Pydantic schemas — 请求/响应数据校验与序列化。
"""

from datetime import datetime
from typing import Any, Generic, TypeVar

from pydantic import BaseModel, Field, field_validator

T = TypeVar("T")


# ── 通用响应包装 ──────────────────────────────────────
class ApiResponse(BaseModel, Generic[T]):
    code: int = 0
    message: str = "success"
    data: T | None = None


# ── 用户档案 ──────────────────────────────────────────
class UserProfileBase(BaseModel):
    name: str | None = None
    department: str | None = None
    employee_no: str | None = None
    phone: str | None = None
    email: str | None = None
    bank_name: str | None = None
    bank_account: str | None = None
    account_name: str | None = None
    default_approver: str | None = None
    default_cost_center: str | None = None


class UserProfileCreate(UserProfileBase):
    pass


class UserProfileUpdate(UserProfileBase):
    pass


class UserProfileOut(UserProfileBase):
    id: int
    created_at: datetime | None = None
    updated_at: datetime | None = None

    model_config = {"from_attributes": True}


# ── 模板 ──────────────────────────────────────────────
class TemplateCreate(BaseModel):
    name: str
    module: str = "reimbursement"
    scenario_type: str | None = None


class TemplateOut(BaseModel):
    id: int
    name: str
    description: str | None = None
    module: str
    scenario_type: str | None = None
    file_path: str
    is_active: bool = True
    created_at: datetime | None = None

    model_config = {"from_attributes": True}


class TemplateUpdate(BaseModel):
    """模板更新（启停用等）。"""
    is_active: bool | None = None


# ── 模板字段 ──────────────────────────────────────────
class TemplateFieldBase(BaseModel):
    field_key: str
    field_label: str
    placeholder: str | None = None
    required: bool = False
    source_type: str = "manual"
    field_type: str = "text"
    options: list[str] | None = None  # 选项列表，用于 select 类型
    sort_order: int = 0


class TemplateFieldCreate(TemplateFieldBase):
    pass


class TemplateFieldUpdate(TemplateFieldBase):
    pass


class TemplateFieldOut(TemplateFieldBase):
    id: int
    template_id: int

    model_config = {"from_attributes": True}

    @field_validator("options", mode="before")
    @classmethod
    def parse_options_json(cls, v):
        """将 DB 中的 JSON 字符串转为 list。"""
        if isinstance(v, str):
            import json
            try:
                return json.loads(v)
            except (json.JSONDecodeError, ValueError):
                return None
        return v


class TemplateFieldListUpdate(BaseModel):
    fields: list[TemplateFieldCreate]


# ── 报销任务 ──────────────────────────────────────────
class ReimbursementTaskCreate(BaseModel):
    user_id: int = 1
    template_id: int | None = None
    scenario_type: str  # travel / reception / office_purchase


class ReimbursementTaskOut(BaseModel):
    id: int
    user_id: int
    template_id: int | None = None
    scenario_type: str
    status: str = "draft"
    created_at: datetime | None = None
    updated_at: datetime | None = None

    model_config = {"from_attributes": True}


# ── 材料 ──────────────────────────────────────────────
class MaterialOut(BaseModel):
    id: int
    task_id: int | None = None
    user_id: int | None = None
    file_name: str
    file_path: str
    material_type: str | None = None
    ocr_text: str | None = None
    confidence: float | None = None
    created_at: datetime | None = None

    model_config = {"from_attributes": True}


# ── 预览请求 ──────────────────────────────────────────
class PreviewRequest(BaseModel):
    user_id: int = 1
    task_id: int
    template_id: int | None = None  # 单模板时使用
    template_ids: list[int] | None = None  # 多模板时使用
    scenario_type: str
    material_ids: list[int]


# ── 预览响应 ──────────────────────────────────────────
class MaterialSummary(BaseModel):
    material_id: int
    material_type: str | None = None
    summary: str = ""


class FormField(BaseModel):
    field_key: str
    field_label: str
    value: str = ""
    source: str = "manual"  # profile / ai / manual
    status: str = "missing"  # profile_filled / auto_filled / missing / modified / confirmed
    required: bool = False
    field_type: str = "text"
    options: list[str] | None = None  # 选项列表，用于 select 类型


class PreviewResponse(BaseModel):
    task_id: int
    scenario_type: str
    materials_summary: list[MaterialSummary] = []
    form_fields: list[FormField] = []
    missing_fields: list[str] = []


# ── 生成请求 ──────────────────────────────────────────
class GenerateRequest(BaseModel):
    task_id: int
    template_id: int | None = None  # 单模板时使用
    template_ids: list[int] | None = None  # 多模板时使用
    form_fields: list[FormField]


class GeneratedFileOut(BaseModel):
    id: int
    task_id: int
    file_name: str
    file_path: str
    file_type: str = "docx"
    created_at: datetime | None = None

    model_config = {"from_attributes": True}


class GenerateResponse(BaseModel):
    task_id: int
    files: list[GeneratedFileOut] = []
    zip_file: GeneratedFileOut | None = None


# ── 历史记录 ──────────────────────────────────────────
class HistoryItem(BaseModel):
    task_id: int
    scenario_type: str
    status: str
    created_at: datetime | None = None
    updated_at: datetime | None = None
    file_count: int = 0


class HistoryResponse(BaseModel):
    total: int = 0
    items: list[HistoryItem] = []
