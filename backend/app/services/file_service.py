"""
文件管理服务 — 处理文件上传、保存和读取。
"""

import shutil
import uuid
from pathlib import Path

from fastapi import UploadFile

from app.config import OUTPUT_DIR, TEMPLATE_DIR, UPLOAD_DIR


async def save_upload(file: UploadFile, subdir: str = "uploads") -> tuple[str, str]:
    """
    保存上传文件到指定子目录。

    Args:
        file: FastAPI 上传文件对象
        subdir: 子目录名称 (uploads / templates)

    Returns:
        (保存路径, 原始文件名)
    """
    base = UPLOAD_DIR if subdir == "uploads" else TEMPLATE_DIR
    base.mkdir(parents=True, exist_ok=True)

    # 生成唯一文件名避免冲突
    ext = Path(file.filename).suffix if file.filename else ""
    unique_name = f"{uuid.uuid4().hex}{ext}"
    save_path = base / unique_name

    content = await file.read()
    save_path.write_bytes(content)

    return str(save_path), file.filename or unique_name


def get_file_path(file_path: str) -> Path:
    """验证文件存在并返回 Path 对象。"""
    p = Path(file_path)
    if not p.exists():
        raise FileNotFoundError(f"文件不存在: {file_path}")
    return p


def ensure_output_dir(task_id: int) -> Path:
    """为任务创建输出目录。"""
    task_dir = OUTPUT_DIR / str(task_id)
    task_dir.mkdir(parents=True, exist_ok=True)
    return task_dir
