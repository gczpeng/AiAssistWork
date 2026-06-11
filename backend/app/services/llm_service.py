"""
LLM 字段抽取服务 — MVP 阶段使用 mock 数据。
后续替换为真实大模型 API 调用。
"""

from app.config import MOCK_LLM

# Mock 结构化字段 — 按 报销场景 × 材料类型 组合返回
MOCK_EXTRACTED_FIELDS = {
    ("travel", "invoice"): [
        {"field_key": "invoice_number", "value": "23877056"},
        {"field_key": "invoice_date", "value": "2025-03-15"},
        {"field_key": "amount", "value": "720.80"},
        {"field_key": "seller_name", "value": "北京某某酒店管理有限公司"},
        {"field_key": "buyer_name", "value": "某某科技有限公司"},
        {"field_key": "expense_item", "value": "住宿服务"},
        {"field_key": "remark", "value": "住宿1晚"},
    ],
    ("travel", "travel_record"): [
        {"field_key": "travel_start_date", "value": "2025-03-14"},
        {"field_key": "travel_end_date", "value": "2025-03-16"},
        {"field_key": "departure", "value": "北京"},
        {"field_key": "destination", "value": "上海"},
        {"field_key": "travel_fee", "value": "553.00"},
        {"field_key": "expense_item", "value": "北京至上海高铁"},
    ],
    ("travel", "receipt"): [
        {"field_key": "invoice_date", "value": "2025-03-14"},
        {"field_key": "amount", "value": "356.00"},
        {"field_key": "seller_name", "value": "上海某某餐厅"},
        {"field_key": "expense_item", "value": "餐饮"},
    ],
    ("travel", "invitation"): [
        {"field_key": "travel_start_date", "value": "2025-03-15"},
        {"field_key": "travel_end_date", "value": "2025-03-16"},
        {"field_key": "destination", "value": "上海"},
        {"field_key": "expense_reason", "value": "参加上海技术交流会议"},
    ],
    ("reception", "invoice"): [
        {"field_key": "invoice_number", "value": "23877056"},
        {"field_key": "invoice_date", "value": "2025-03-15"},
        {"field_key": "amount", "value": "1200.00"},
        {"field_key": "seller_name", "value": "某某餐饮公司"},
        {"field_key": "expense_item", "value": "接待餐饮"},
    ],
    ("reception", "receipt"): [
        {"field_key": "invoice_date", "value": "2025-03-15"},
        {"field_key": "amount", "value": "856.00"},
        {"field_key": "seller_name", "value": "某某餐厅"},
        {"field_key": "expense_item", "value": "接待用餐"},
    ],
    ("office_purchase", "invoice"): [
        {"field_key": "invoice_number", "value": "23877056"},
        {"field_key": "invoice_date", "value": "2025-03-10"},
        {"field_key": "amount", "value": "3500.00"},
        {"field_key": "seller_name", "value": "某某办公用品公司"},
        {"field_key": "expense_item", "value": "办公耗材采购"},
    ],
}


def extract_fields(scenario_type: str, material_type: str, ocr_text: str) -> list[dict]:
    """
    调用大模型 API 从 OCR 文本中抽取结构化字段。

    Args:
        scenario_type: 报销类型 (travel / reception / office_purchase)
        material_type: 材料类型 (invoice / travel_record / receipt / invitation / other)
        ocr_text: OCR 识别的原始文本

    Returns:
        结构化字段列表，如 [{"field_key": "amount", "value": "680.00"}, ...]
    """
    if MOCK_LLM:
        return _mock_extract_fields(scenario_type, material_type)

    # TODO: 接入真实 LLM API
    # prompt = _build_prompt(scenario_type, material_type, ocr_text)
    # response = await call_llm_api(prompt)
    # return parse_json_response(response)
    return _mock_extract_fields(scenario_type, material_type)


def _mock_extract_fields(scenario_type: str, material_type: str) -> list[dict]:
    """Mock：返回预设字段。"""
    key = (scenario_type, material_type)
    if key in MOCK_EXTRACTED_FIELDS:
        return MOCK_EXTRACTED_FIELDS[key]

    # 通用回退
    if material_type == "invoice":
        return [
            {"field_key": "invoice_number", "value": "00000000"},
            {"field_key": "invoice_date", "value": "2025-03-15"},
            {"field_key": "amount", "value": "100.00"},
            {"field_key": "expense_item", "value": "其他费用"},
        ]
    return []


def _build_prompt(scenario_type: str, material_type: str, ocr_text: str) -> str:
    """构建 LLM 提示词（供真实 API 使用）。"""
    return f"""你是一个企业报销材料信息抽取助手。
请根据 OCR 文本，从当前报销材料中抽取可用于填写公司报销申请表的字段。

要求：
1. 只返回 JSON，不要返回解释文字。
2. 如果字段无法确定，值设为空字符串。
3. 金额统一保留两位小数。
4. 日期统一格式为 YYYY-MM-DD。
5. 不要编造 OCR 文本中不存在的信息。

输入信息：
报销类型：{scenario_type}
材料类型：{material_type}
OCR文本：{ocr_text}

返回 JSON 格式的字段列表。"""
