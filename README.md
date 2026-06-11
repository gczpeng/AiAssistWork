# 智能报销材料填报助手（MVP）

OCR + LLM 驱动的报销材料整理与文档自动生成工具。

## 功能

- 上传报销佐证材料（发票、行程记录、水单等）
- OCR 识别文本 + LLM 抽取结构化字段
- 自动合并个人档案信息
- 填充公司固定 Word 模板
- 生成可打印的报销申请文档和 ZIP 材料包

## 技术栈

- **前端：** React 18 + Ant Design + Zustand + Axios + Vite
- **后端：** Python 3.11+ + FastAPI + SQLAlchemy + SQLite
- **文档生成：** python-docx

## 快速启动

### 1. 后端

```bash
cd backend
pip3 install -r requirements.txt
python3 -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

后端启动后访问 http://localhost:8000/docs 查看 Swagger API 文档。

### 2. 前端

```bash
cd frontend
npm install
npm run dev
```

前端启动后访问 http://localhost:3000。

> 前端已配置 Vite 代理，`/api` 请求自动转发到后端 `localhost:8000`。

### 3. 初始化数据

首次使用前，建议通过前端页面或 Swagger 完成以下步骤：

1. **填写个人信息** — 在「个人信息」页面维护姓名、部门、银行信息
2. **上传模板** — 在「模板管理」页面上传 Word 模板并配置字段映射
3. **发起报销** — 在「智能报销」页面选择类型 → 上传材料 → 确认字段 → 生成文档

### 4. Mock 模式

当前 OCR 和 LLM 服务使用 Mock 数据。可在 `backend/app/config.py` 中切换：

```python
MOCK_OCR = True   # 改为 False 接入真实 PaddleOCR
MOCK_LLM = True   # 改为 False 接入真实 LLM API
```

## 项目结构

```
├── backend/                  # FastAPI 后端
│   ├── app/
│   │   ├── main.py          # 应用入口
│   │   ├── config.py        # 配置（Mock 开关、路径等）
│   │   ├── database.py      # 数据库连接与会话
│   │   ├── models.py        # SQLAlchemy 模型（8 张表）
│   │   ├── schemas.py       # Pydantic 请求/响应模型
│   │   ├── routes/          # API 路由
│   │   └── services/        # 业务服务层
├── frontend/                 # React 前端
│   └── src/
│       ├── api/             # Axios API 模块
│       ├── components/      # 通用组件
│       ├── pages/           # 页面组件
│       └── App.jsx          # 路由布局
├── data/                     # 运行时数据（自动创建）
│   ├── templates/           # Word 模板文件
│   ├── uploads/             # 上传的佐证材料
│   └── outputs/             # 生成的文档
└── 智能报销材料填报助手项目设计文档.docx
```

## Word 模板

模板使用 `{{field_key}}` 占位符标记可填字段，例如：

```
申请人：{{applicant_name}}
部门：{{department}}
报销金额：{{total_amount}}
```

字段映射通过「模板管理」页面配置，不要写死在代码中。

## API 概览

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/profile/{id}` | GET/PUT | 用户档案 |
| `/api/templates` | GET | 模板列表 |
| `/api/templates/upload` | POST | 上传模板 |
| `/api/templates/{id}/fields` | GET/PUT | 字段映射 |
| `/api/reimbursement/tasks` | POST | 创建报销任务 |
| `/api/materials/upload` | POST | 上传佐证材料 |
| `/api/reimbursement/preview` | POST | OCR+LLM+字段合并预览 |
| `/api/reimbursement/generate` | POST | 生成 Word/ZIP |
| `/api/reimbursement/download/{id}` | GET | 下载文件 |
| `/api/history` | GET | 历史记录 |
