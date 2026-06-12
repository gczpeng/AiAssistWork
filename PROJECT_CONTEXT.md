# PROJECT_CONTEXT.md

> 智能报销材料填报助手 — 项目全景参考文档。
> 本文件面向新加入的开发者或 AI 编码助手，提供一份可快速理解项目全貌的入口。
> 最后更新：2026-06-12

---

## 1. 项目简介

**Smart Expense Assistant（智能报销材料填报助手）** 是一款内部工具，自动完成报销单据的填写。用户上传佐证材料（发票、差旅记录、收据），系统通过 OCR + LLM 提取关键字段，合并用户档案数据，自动填入公司 Word 模板，生成可打印的报销申请单和材料包。

**核心定位**：材料整理 → 表单预填 → 人工确认 → 文档导出。**不是**审批系统。

---

## 2. 技术栈

| 层 | 选型 |
|----|------|
| 前端 | React 19 + Ant Design 6 + Zustand + Axios + Vite 8 |
| 后端 | Python 3.11+ / FastAPI + SQLAlchemy 2 (async) + aiosqlite |
| 数据库 | SQLite (`data/expense_assistant.db`，可迁移至 PostgreSQL) |
| OCR | Mock（通过 `config.py` → `MOCK_OCR` 切换为 PaddleOCR） |
| LLM | Mock（通过 `config.py` → `MOCK_LLM` 切换为外部 API） |
| Word 生成 | python-docx（`【标记】` 替换 + `{{placeholder}}` 兼容） |
| 文件存储 | 本地文件系统 (`data/`) |

---

## 3. 项目结构

```
├── CLAUDE.md                          # AI 编码助手指令文件
├── PROJECT_CONTEXT.md                 # 本文件
├── README.md
├── .gitignore
├── 智能报销材料填报助手项目设计文档.docx
├── backend/
│   ├── requirements.txt
│   └── app/
│       ├── config.py                  # 路径、DB URL、MOCK_OCR/MOCK_LLM 开关
│       ├── database.py                # SQLAlchemy async 引擎 + session
│       ├── main.py                    # FastAPI 入口，CORS，路由注册
│       ├── models.py                  # 8 张 ORM 表（无模板组，按 scenario_type 聚合）
│       ├── schemas.py                 # Pydantic 请求/响应模型，ApiResponse<T>
│       ├── routes/
│       │   ├── profile.py             # 用户档案 CRUD
│       │   ├── templates.py           # 模板 CRUD（上传/删除/启停/下载）、字段配置、智能分析
│       │   ├── materials.py           # 材料批量上传 + OCR
│       │   ├── reimbursement.py       # 报销核心：任务、预览（多模板）、生成、下载
│       │   └── history.py             # 历史记录查询
│       └── services/
│           ├── file_service.py        # 文件存储、下载路径
│           ├── ocr_service.py         # OCR 文字提取 + 材料分类（Mock）
│           ├── llm_service.py         # LLM 结构化字段抽取（Mock）
│           ├── field_service.py       # 字段合并、智能匹配、缺失检测
│           ├── document_service.py    # Word 模板填充 + ZIP 打包
│           ├── template_analyzer.py   # 模板字段自动识别 + 复选框检测
│           └── history_service.py     # 操作日志（已接入但未使用）
├── frontend/
│   ├── package.json
│   ├── vite.config.js                 # 端口 3000，代理 /api → :8000
│   └── src/
│       ├── App.jsx                    # React Router + Ant Design Sider 布局
│       ├── api/
│       │   ├── client.js              # Axios 实例，统一解包 ApiResponse
│       │   ├── profileApi.js
│       │   ├── templateApi.js
│       │   └── reimbursementApi.js
│       ├── components/
│       │   ├── MaterialUploader.jsx   # 材料拖拽上传
│       │   ├── RecognitionResultPanel.jsx  # AI 识别结果展示
│       │   ├── FieldEditor.jsx        # 字段编辑器（支持 text/date/number/textarea/select）
│       │   └── GenerateResult.jsx     # 生成结果 + 下载
│       └── pages/
│           ├── DashboardPage.jsx      # 首页：快捷入口 + 最近任务
│           ├── ExpensePage.jsx        # 核心：5 步向导
│           ├── ProfilePage.jsx        # 个人档案管理
│           ├── TemplateManagePage.jsx # 模板上传与字段配置
│           └── HistoryPage.jsx        # 历史记录
└── data/                              # 运行时目录（git 忽略）
    ├── expense_assistant.db
    ├── templates/
    ├── uploads/
    └── outputs/
```

---

## 4. 数据库模型（8 张表）

### users — 用户档案
| 字段 | 类型 | 说明 |
|------|------|------|
| id | Integer PK | |
| name | Text | 姓名 |
| department | Text | 部门 |
| employee_no | Text | 工号 |
| phone | Text | 联系电话 |
| email | Text | 邮箱 |
| bank_name | Text | 开户银行 |
| bank_account | Text | 银行卡号 |
| account_name | Text | 账户名 |
| default_approver | Text | 默认审批人 |
| default_cost_center | Text | 成本中心 |
| created_at / updated_at | DateTime | |

### templates — 模板
| 字段 | 类型 | 说明 |
|------|------|------|
| id | Integer PK | |
| name | Text | 模板名称 |
| description | Text | 说明 |
| module | Text | 默认 "reimbursement" |
| scenario_type | Text | travel / reception / office_purchase（按此字段聚合为"模板组"） |
| file_path | Text | Word 文件路径 |
| is_active | Boolean | 启用/停用 |
| created_at | DateTime | |

### template_fields — 模板字段映射
| 字段 | 类型 | 说明 |
|------|------|------|
| id | Integer PK | |
| template_id | Integer FK | → templates.id |
| field_key | Text | 内部字段名（如 applicant_name） |
| field_label | Text | 显示标签（如 "申请人"） |
| placeholder | Text | 占位符格式（如 {{applicant_name}}） |
| required | Boolean | |
| source_type | Text | profile / ai / manual / mixed |
| field_type | Text | text / date / number / select / textarea |
| options | Text (JSON) | select 类型的选项列表 |
| sort_order | Integer | |

### materials — 佐证材料
| 字段 | 类型 | 说明 |
|------|------|------|
| id | Integer PK | |
| task_id | Integer FK | → reimbursement_tasks.id |
| user_id | Integer FK | → users.id |
| file_name | Text | |
| file_path | Text | |
| material_type | Text | invoice / travel_record / invitation / receipt / other |
| ocr_text | Text | OCR 提取结果 |
| confidence | Float | |
| created_at | DateTime | |

### reimbursement_tasks — 报销任务
| 字段 | 类型 | 说明 |
|------|------|------|
| id | Integer PK | |
| user_id | Integer FK | |
| template_id | Integer FK | |
| scenario_type | Text | travel / reception / office_purchase |
| status | Text | draft → previewed → confirmed → generated |
| created_at / updated_at | DateTime | |

### extracted_fields — 抽取字段（已定义，流程中暂未持久化）
### generated_files — 生成文件
### operation_logs — 操作日志（已定义，路由暂未调用）

---

## 5. API 接口一览

所有接口返回 `{"code": 0, "message": "success", "data": {...}}`，前端 Axios 拦截器自动解包 `data`。

### 用户档案
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/profile/{user_id}` | 获取档案 |
| POST | `/api/profile` | 创建档案 |
| PUT | `/api/profile/{user_id}` | 更新档案 |

### 模板管理
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/templates?scenario_type=&include_inactive=` | 模板列表，可按场景过滤，可包含停用模板 |
| POST | `/api/templates/upload` | 上传模板 |
| PATCH | `/api/templates/{id}` | 更新模板（启停用） |
| DELETE | `/api/templates/{id}` | 删除模板（有关联任务时拒绝） |
| GET | `/api/templates/{id}/download` | 下载模板原始文件 |
| GET | `/api/templates/{id}/fields` | 获取字段配置 |
| PUT | `/api/templates/{id}/fields` | 批量更新字段配置 |
| POST | `/api/templates/analyze` | 分析上传的模板 |
| POST | `/api/templates/{id}/analyze-existing` | 重新分析已有模板 |

### 材料与报销
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/materials/upload` | 批量上传材料 + 自动 OCR |
| POST | `/api/reimbursement/tasks` | 创建报销任务 |
| POST | `/api/reimbursement/preview` | 核心：OCR + LLM + 多模板字段合并预览 |
| POST | `/api/reimbursement/generate` | 确认并生成多模板 Word + ZIP |
| GET | `/api/reimbursement/download/{file_id}` | 下载文件 |
| GET | `/api/history?status=&page=&page_size=` | 历史记录 |

---

## 6. 核心业务流程

### 6.1 模板标记系统

Word 模板使用 4 种占位符格式：

| 格式 | 示例 | 说明 |
|------|------|------|
| 完整标记 | `【A:出发日期】` | 带中文描述，嵌入混合文本 |
| 空描述标记 | `【M:】` | 无描述，靠行内标签推断 |
| 简写标记 | `【P】` | 无描述，靠相邻标签单元格推断 |
| 遗留占位符 | `{{field_key}}` | 向后兼容 |

字母含义：**P** = 个人档案，**A** = AI 识别，**M** = 手动填写。

### 6.2 复选框（□/☑）

模板中可嵌入 `□选项名` / `☑选项名` 复选框组，如：
```
报销部门：□运作支持部  □技术策源部  □协同创新部  ☑创投孵化部
报销类别：□会议费  ☑差旅费  □办公费  □业务招待费
```

- 分析器自动检测复选框组，创建 `field_type="select"` 字段，附带 `options` 列表
- 生成文档时，根据字段值自动切换 □/☑

### 6.3 智能匹配规则

| 字段 | 匹配来源 | 逻辑 |
|------|----------|------|
| 部门 (department) | 用户档案 `department` 字段 | 选项精确匹配 |
| 报销类别 (expense_category) | `scenario_type` 映射 | travel→差旅费, reception→业务招待费, office_purchase→办公费 |

映射常量定义在 `template_analyzer.py` 的 `SCENARIO_CATEGORY_MAP` 和 `field_service.py`。

### 6.4 DESC_RULES 字段推断

`template_analyzer.py` 中的 `DESC_RULES` 字典（150+ 条）将中文描述映射到内部字段定义：
```
"申请人" → ("applicant_name", "text", True)
"出发日期" → ("travel_start_date", "date", True)
"报销类别" → ("expense_category", "select", True)
...
```

匹配策略：先精确匹配，再包含匹配（优先长 key）。

### 6.5 字段合并优先级

`field_service.merge_fields()` 按以下优先级合并三类数据源：

1. **Profile 字段**（source_type=profile）→ 从用户档案匹配
2. **AI 字段**（source_type=ai/mixed）→ 从 LLM 提取结果匹配
3. **Select 字段**（field_type=select）→ 智能匹配（部门/报销类别）
4. **Manual 字段** → 保持 missing 等待用户填写

每个字段附带状态标记：
- `profile_filled` — 来自档案（灰色）
- `auto_filled` — AI 识别（蓝色）
- `missing` — 需补齐（红色）
- `modified` — 已修改（橙色）
- `confirmed` — 已确认（绿色）

### 6.6 文档生成流程

`document_service.fill_word_template()` 多遍扫描替换：

1. **完整标记 + {{}}**：表格单元格和段落中的 `【X:描述】` 和 `{{key}}`
2. **空描述标记**：段落级上下文替换 `【X:】`
3. **简写标记**：`【X】` 根据相邻标签推断
4. **复选框切换**：扫描 `□/☑` 模式，根据字段值自动勾选

---

## 7. 启动命令

```bash
# 后端
cd backend
pip3 install -r requirements.txt
python3 -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# 前端
cd frontend
npm install
npm run dev          # http://localhost:3000，自动代理 /api → :8000
npx vite build       # 生产构建
```

---

## 8. 前端页面流程

### ExpensePage（核心 5 步向导）

| 步骤 | 内容 | 组件 |
|------|------|------|
| 1 | 选择报销类型 → 自动加载该场景模板（默认全选，可勾选） | 内联 Select + Checkbox |
| 2 | 上传佐证材料 | MaterialUploader |
| 3 | AI 识别结果（多模板字段合并去重） | RecognitionResultPanel |
| 4 | 字段编辑（颜色分组） | FieldEditor（支持 text/date/number/textarea/select） |
| 5 | 生成多模板 Word + ZIP & 下载 | GenerateResult |

### 其他页面
- **DashboardPage** — 4 个快捷卡片 + 最近任务列表
- **ProfilePage** — 个人信息表单（姓名、部门、银行信息等）
- **TemplateManagePage** — 按场景类型分卡片展示模板，支持上传、删除、启停用切换、下载、字段配置
- **HistoryPage** — 分页表格，支持状态筛选

---

## 9. Mock 服务切换

`backend/app/config.py` 中的两个开关：

```python
MOCK_OCR = True   # False → 接入 PaddleOCR
MOCK_LLM = True   # False → 接入外部 LLM API
```

Mock 模式下：
- `ocr_service` 根据文件名关键词返回模拟 OCR 文本和材料类型
- `llm_service` 根据 (scenario_type, material_type) 返回模拟结构化字段

---

## 10. 当前状态与已知待办

### 已完成功能（MVP + 增强迭代）
- ✅ 完整 5 步报销向导（支持多模板勾选）
- ✅ 用户档案 CRUD
- ✅ 模板上传 + 智能字段识别（150+ 描述规则）
- ✅ 模板 CRUD（上传、删除、启停用切换、下载）
- ✅ 模板字段配置（手动 + 自动检测）
- ✅ OCR / LLM 文字提取（Mock）
- ✅ 字段合并（profile + AI + template 优先级）
- ✅ 多模板支持：同一场景类型下多个模板，字段去重合并，逐一生成 Word
- ✅ Word 模板填充（3 种标记格式 + 复选框自动勾选）
- ✅ ZIP 材料包生成（包含多个 docx + 佐证材料）
- ✅ 文件下载（blob 响应支持）
- ✅ 历史记录查询
- ✅ Git 版本管理

### 待实现 / 优化
| 项目 | 状态 | 说明 |
|------|------|------|
| 真实 OCR 接入 | Mock 阶段 | `MOCK_OCR=False` 后接入 PaddleOCR |
| 真实 LLM 接入 | Mock 阶段 | `MOCK_LLM=False` 后接入外部 API，prompt 模板已就绪 |
| 用户认证 | 未实现 | 当前 `DEFAULT_USER_ID=1` 硬编码 |
| 数据加密 | 未实现 | 银行卡号等敏感字段明文存储 |
| 数据库迁移 | 未实现 | 无 Alembic，ALTER TABLE 手动执行 |
| 操作日志 | 已接入未使用 | `history_service.log_operation()` 未被路由调用 |
| ExtractedField 持久化 | 未实现 | 预览结果仅通过 API 返回，未写入 extracted_fields 表 |
| 文件清理 | 未实现 | 上传和生成的文件会持续累积 |
| CORS 生产配置 | 仅 localhost | 需更新为生产域名 |
| dayjs 显式依赖 | 隐式依赖 | 前端通过 antd 间接使用，未在 package.json 声明 |

---

## 11. Git 历史

```
636a887 fix: 步骤回退 + 字段编辑优化 + checkbox模糊匹配 + 日期中文格式
e49b0f0 feat: checkbox auto-check + select field support + PROJECT_CONTEXT.md
864f37b fix: 修复模板分析器无法识别空描述标记【M:】的问题
c563d1d fix: 修复差旅报销V3模板生成文档多处字段未正确填写的问题
0dd6181 feat: 项目初始提交 — 智能报销材料填报助手 MVP
```

> **未提交改动**：多模板支持 + 模板 CRUD 增强（删除/启停/下载），去掉 TemplateGroup 改为按 scenario_type 直接聚合。

---

## 12. 关键约定

- **配置驱动字段**：模板字段映射在 `template_fields` 表中，不硬编码。新场景 = 新模板 + 字段配置。
- **模板聚合方式**：一个报销场景（scenario_type）可包含多个模板，前端按 scenario_type 分组展示，报销流程中支持勾选多个模板同时生成。
- **MVP 用户**：无认证，`DEFAULT_USER_ID = 1`。
- **Word 占位符**：必须使用 `【X:描述】` / `【X】` / `{{field_key}}` 格式。
- **文件路径**：统一使用 `pathlib.Path`。
- **Pydantic v2**：`model_config = {"from_attributes": True}` 启用 ORM 模式。
- **API 响应格式**：`ApiResponse[T]` → `{"code": 0, "message": "success", "data": T}`。
- **前端端口**：Vite 开发服务器端口 3000（非默认 5173），代理 `/api` → 后端 `:8000`。
