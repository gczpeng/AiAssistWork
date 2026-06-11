"""
文档生成服务 — Word 模板填充、ZIP 打包。

替换流程：
  1. 先把 【P:描述】【A:描述】【M:描述】完整标记 → 替换为对应值（混合内容场景）
  2. 再把 【P】【A】【M】简写标记 → 根据相邻标签查找对应值（单独占格场景）
  3. 最后把 {{field_key}} 原始占位符 → 替换为对应值（向后兼容）
"""

import re
import zipfile
from pathlib import Path

from docx import Document

from app.services.file_service import ensure_output_dir
from app.services.template_analyzer import _match_description, MARKER_TYPE_MAP

PLACEHOLDER_RE = re.compile(r"\{\{(\w+)\}\}")
# 完整标记：【P:描述】（有描述的）
FULL_MARKER_RE = re.compile(r'【([PAM]):(.+?)】')
# 简写标记：【P】（无描述的，整个文本就是标记或标记前有标签）
SIMPLE_MARKER_RE = re.compile(r'【([PAM])】')


def fill_word_template(template_path: str, fields: dict, output_path: str) -> str:
    """
    填充 Word 模板，支持三种占位符格式。

    Args:
        template_path: 模板文件路径
        fields: 字段映射，如 {"applicant_name": "张三", ...}
        output_path: 输出文件路径
    """
    doc = Document(template_path)

    def _replace_full_markers(text: str) -> str:
        """替换 【A:出发日期】 格式的完整标记。"""
        def _repl(m):
            desc = m.group(2)
            rule = _match_description(desc)
            if rule:
                field_key = rule[0]
                return str(fields.get(field_key, ""))
            return ""
        return FULL_MARKER_RE.sub(_repl, text)

    def _replace_placeholders(text: str) -> str:
        """替换 {{field_key}} 格式的原始占位符。"""
        return PLACEHOLDER_RE.sub(lambda m: str(fields.get(m.group(1), "")), text)

    def _replace_all(text: str) -> str:
        """按优先级替换所有格式。"""
        text = _replace_full_markers(text)
        text = _replace_placeholders(text)
        return text

    # ── 第一步：处理完整标记和 {{}} 占位符 ─────────────────
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    _apply_to_paragraph(paragraph, _replace_all)
    for paragraph in doc.paragraphs:
        _apply_to_paragraph(paragraph, _replace_all)

    # ── 第二步：处理简写标记 【P】【A】【M】────────────────
    # 简写标记需要结合相邻标签来确定字段，所以按"标签+标记"对处理
    for table in doc.tables:
        for row in table.rows:
            cells = row.cells
            for i in range(len(cells) - 1):
                label_text = _clean_label(cells[i].text)
                value_text = cells[i + 1].text.strip()

                # 检查值单元格是否只剩简写标记
                stripped = value_text.strip()
                if SIMPLE_MARKER_RE.fullmatch(stripped):
                    # 根据标签找到 field_key
                    rule = _match_description(label_text)
                    if rule:
                        field_key = rule[0]
                        value = str(fields.get(field_key, ""))
                        _set_cell_text(cells[i + 1], value)

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    doc.save(output_path)
    return output_path


def _clean_label(text: str) -> str:
    """清理标签文本（去冒号、去标记残留）。"""
    cleaned = re.sub(r'[：:]\s*$', '', text.strip()).strip()
    return cleaned


def _set_cell_text(cell, text: str):
    """设置单元格所有段落的文本。"""
    for paragraph in cell.paragraphs:
        if paragraph.runs:
            paragraph.runs[0].text = text
            for run in paragraph.runs[1:]:
                run.text = ""
        else:
            paragraph.text = text


def _apply_to_paragraph(paragraph, replace_fn):
    """替换段落中的占位符，处理跨 run 情况。"""
    for run in paragraph.runs:
        new_text = replace_fn(run.text)
        if new_text != run.text:
            run.text = new_text

    full_text = paragraph.text
    if FULL_MARKER_RE.search(full_text) or PLACEHOLDER_RE.search(full_text):
        replaced = replace_fn(full_text)
        if paragraph.runs:
            paragraph.runs[0].text = replaced
            for run in paragraph.runs[1:]:
                run.text = ""


def generate_package(
    filled_docx_path: str,
    material_paths: list[str],
    output_dir: str,
) -> str:
    """生成 ZIP 材料包。"""
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    zip_path = output_dir / "报销材料包.zip"

    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        docx_file = Path(filled_docx_path)
        if docx_file.exists():
            zf.write(docx_file, docx_file.name)

        materials_dir = "佐证材料"
        for mat_path in material_paths:
            mat_file = Path(mat_path)
            if mat_file.exists():
                zf.write(mat_file, f"{materials_dir}/{mat_file.name}")

    return str(zip_path)


def build_fields_dict(form_fields: list) -> dict:
    """将表单字段列表转换为 field_key → value 的字典。"""
    result = {}
    for f in form_fields:
        if hasattr(f, "field_key"):
            result[f.field_key] = f.value or ""
        elif isinstance(f, dict):
            result[f.get("field_key", "")] = f.get("value", "") or ""
    return result


def build_marker_to_field_map(form_fields: list) -> dict:
    """构建标记文本 → 字段值的映射（用于 【A:描述】 格式的替换）。"""
    result = {}
    for f in form_fields:
        if hasattr(f, "field_key"):
            field_key = f.field_key
            field_label = f.field_label
            value = f.value or ""
            source_type = f.source_type
        elif isinstance(f, dict):
            field_key = f.get("field_key", "")
            field_label = f.get("field_label", "")
            value = f.get("value", "") or ""
            source_type = f.get("source_type", "")
        else:
            continue

        if not value:
            continue

        result[field_key] = value
        marker_letter = {"profile": "P", "ai": "A", "manual": "M"}.get(source_type, "M")
        result[f"【{marker_letter}:{field_label}】"] = value

    return result
