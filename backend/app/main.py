"""
FastAPI 应用入口。
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import DATA_DIR, TEMPLATE_DIR, UPLOAD_DIR, OUTPUT_DIR
from app.database import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用启动/关闭生命周期。"""
    # 确保数据目录存在
    for d in (DATA_DIR, TEMPLATE_DIR, UPLOAD_DIR, OUTPUT_DIR):
        d.mkdir(parents=True, exist_ok=True)

    # 建表
    await init_db()
    print(f"[启动] 数据库初始化完成，数据目录: {DATA_DIR}")

    yield


app = FastAPI(
    title="智能报销材料填报助手",
    description="OCR + LLM 驱动的报销材料整理与文档自动生成服务",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS — 开发阶段允许前端本地访问
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── 健康检查 ──────────────────────────────────────────
@app.get("/api/health", tags=["系统"])
async def health_check():
    return {"status": "ok", "version": "0.1.0"}


# ── 路由注册 ──────────────────────────────────────────
from app.routes import profile, templates, materials, reimbursement, history
app.include_router(profile.router, tags=["个人档案"])
app.include_router(templates.router, tags=["模板管理"])
app.include_router(materials.router, tags=["材料管理"])
app.include_router(reimbursement.router, tags=["智能报销"])
app.include_router(history.router, tags=["历史记录"])
