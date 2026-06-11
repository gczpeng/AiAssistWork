"""
应用配置常量。
通过环境变量或直接修改此文件控制行为。
"""

from pathlib import Path

# 项目根目录
BASE_DIR = Path(__file__).resolve().parent.parent.parent

# 数据目录
DATA_DIR = BASE_DIR / "data"
TEMPLATE_DIR = DATA_DIR / "templates"
UPLOAD_DIR = DATA_DIR / "uploads"
OUTPUT_DIR = DATA_DIR / "outputs"

# 数据库
DB_PATH = DATA_DIR / "expense_assistant.db"
DB_URL = f"sqlite+aiosqlite:///{DB_PATH}"

# 服务配置
HOST = "0.0.0.0"
PORT = 8000

# Mock 开关：MVP 阶段设为 True，后续接入真实服务后改为 False
MOCK_OCR = True
MOCK_LLM = True

# 用户临时 ID（MVP 阶段不实现登录，固定使用 ID=1 的用户）
DEFAULT_USER_ID = 1
