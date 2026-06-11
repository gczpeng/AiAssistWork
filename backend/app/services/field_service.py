"""
字段合并服务 — 合并个人档案字段、AI 抽取字段和模板必填字段，标记缺失项。
"""

from app.schemas import FormField


# 报销场景 → 报销类别智能映射
SCENARIO_CATEGORY_MAP = {
    "travel": "差旅费",
    "reception": "业务招待费",
    "office_purchase": "办公费",
}


def merge_fields(
    profile: dict | None,
    extracted_fields: list[dict],
    template_fields: list[dict],
    scenario_type: str | None = None,
) -> list[FormField]:
    """
    合并三类字段来源，生成预填表单。

    Args:
        profile: 用户个人档案 dict，如 {"name": "张三", "department": "技术部", ...}
        extracted_fields: AI 抽取的字段列表，如 [{"field_key": "amount", "value": "680.00"}, ...]
        template_fields: 模板定义的字段列表，如 [{"field_key": "applicant_name", "source_type": "profile", ...}]
        scenario_type: 报销场景类型，用于 select 字段智能匹配

    Returns:
        合并后的 FormField 列表，每个字段带有 source 和 status。
    """
    # 构建快速查找索引
    profile_map = profile or {}

    # 个人档案字段名映射：field_key → profile 字段名
    profile_key_map = {
        "applicant_name": "name",
        "department": "department",
        "employee_no": "employee_no",
        "phone": "phone",
        "email": "email",
        "bank_name": "bank_name",
        "bank_account": "bank_account",
        "account_name": "account_name",
        "approver": "default_approver",
        "cost_center": "default_cost_center",
    }

    # AI 抽取字段索引
    ai_map = {f["field_key"]: f.get("value", "") for f in extracted_fields}

    result = []
    for tf in template_fields:
        field_key = tf["field_key"]
        source_type = tf.get("source_type", "manual")
        field_type = tf.get("field_type", "text")
        value = ""
        source = "manual"
        status = "missing"

        if source_type == "profile" and field_key in profile_key_map:
            profile_key = profile_key_map[field_key]
            if profile_key in profile_map and profile_map[profile_key]:
                value = str(profile_map[profile_key])
                source = "profile"
                status = "profile_filled"

        if source_type in ("ai", "mixed") and field_key in ai_map:
            if ai_map[field_key]:
                value = str(ai_map[field_key])
                source = "ai"
                status = "auto_filled"

        if source_type == "manual":
            # 纯手工字段，保持 missing
            pass

        if source_type == "mixed":
            # 混合字段：优先 profile，其次 ai，最后 manual
            if status == "missing" and field_key in ai_map and ai_map[field_key]:
                value = str(ai_map[field_key])
                source = "ai"
                status = "auto_filled"

        # ── select 字段智能匹配 ──
        if field_type == "select" and not value:
            options = tf.get("options") or []
            if field_key == "expense_category" and scenario_type:
                # 报销类别：根据场景类型自动匹配
                matched = SCENARIO_CATEGORY_MAP.get(scenario_type, "")
                if matched and matched in options:
                    value = matched
                    source = "profile"
                    status = "profile_filled"

        result.append(FormField(
            field_key=field_key,
            field_label=tf.get("field_label", field_key),
            value=value,
            source=source,
            status=status,
            required=tf.get("required", False),
            field_type=field_type,
            options=tf.get("options"),
        ))

    return result


def get_missing_fields(fields: list[FormField]) -> list[str]:
    """返回缺失的必填字段 key 列表。"""
    return [f.field_key for f in fields if f.required and f.status == "missing" and not f.value]
