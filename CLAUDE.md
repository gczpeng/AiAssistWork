# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Smart Expense Assistant (智能报销材料填报助手)** — an internal tool that automates reimbursement form filling. Users upload supporting materials (invoices, travel records, receipts), the system uses OCR + LLM to extract key fields, merges them with user profile data, and auto-fills company Word templates to produce printable reimbursement documents and material packages.

This is **not** an approval system. It focuses on "material organization → form pre-fill → human confirmation → document export."

## Commands

```bash
# Backend — start dev server
cd backend
pip3 install -r requirements.txt
python3 -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Frontend — start dev server (proxies /api to backend:8000)
cd frontend
npm install
npm run dev

# Frontend — production build
cd frontend && npx vite build
```

## Tech Stack

| Layer | Choice |
|-------|--------|
| Frontend | React 18 + Ant Design + Zustand + Axios + Vite |
| Backend | Python 3.11+ + FastAPI + SQLAlchemy |
| Database | SQLite (`data/expense_assistant.db`, migratable to PostgreSQL) |
| OCR | Mock (swap via `config.py` → PaddleOCR) |
| LLM | Mock (swap via `config.py` → external API) |
| Word generation | python-docx (`{{placeholder}}` replacement) |
| File storage | Local filesystem (`data/` directory) |

## Project Structure

```
├── frontend/src/
│   ├── api/          # Axios client + API modules (profileApi, templateApi, reimbursementApi)
│   ├── components/   # MaterialUploader, FieldEditor, RecognitionResultPanel, GenerateResult, MissingFieldForm
│   ├── pages/        # DashboardPage, ExpensePage, ProfilePage, TemplateManagePage, HistoryPage
│   └── App.jsx       # React Router layout with Ant Design Sider
├── backend/app/
│   ├── main.py       # FastAPI entry, CORS, route registration
│   ├── config.py     # Paths, DB URL, MOCK_OCR/MOCK_LLM toggles
│   ├── database.py   # SQLAlchemy async engine + session
│   ├── models.py     # 8 tables: users, templates, template_fields, materials, etc.
│   ├── schemas.py    # Pydantic request/response models, ApiResponse<T> wrapper
│   ├── routes/       # profile, templates, materials, reimbursement, history
│   └── services/     # file_service, ocr_service, llm_service, field_service, document_service, history_service
├── data/             # Auto-created at startup: templates/, uploads/, outputs/, expense_assistant.db
└── 智能报销材料填报助手项目设计文档.docx
```

## Architecture

**Core pipeline:** Upload materials → OCR text extraction → Material classification → LLM field extraction → Merge fields (profile + AI + template, multi-template dedup) → User review/fill gaps → Fill multiple Word templates → Export ZIP package.

**Backend services:**
- `file_service` — save uploads, stream downloads
- `ocr_service` — extract text + classify material type (mock data keyed by filename keywords)
- `llm_service` — extract structured JSON fields by scenario×material type (mock)
- `field_service` — `merge_fields()` combines profile/AI/template fields; `get_missing_fields()` for validation
- `document_service` — `fill_word_template()` replaces `{{key}}` in docx; `generate_package()` creates ZIP (supports multiple docx files)
- `history_service` — operation log recording

**Frontend flow (ExpensePage):** 5-step wizard via Ant Design Steps: select scenario type → auto-load templates (checkbox, default all selected) → upload materials → AI recognition results (multi-template field merge) → field editor (color-coded by status) → generate multi-template Word + ZIP & download.

**Field status colors:** gray=profile_filled, blue=auto_filled, red=missing, orange=modified, green=confirmed.

**API response format:** `{"code": 0, "message": "success", "data": {...}}` — frontend Axios interceptor unwraps `data`.

**Mock toggle:** `backend/app/config.py` → `MOCK_OCR` / `MOCK_LLM` flags. Set `False` to wire real services.

## Key Conventions

- **Config-driven fields:** Template field mappings in `template_fields` table, not hardcoded. New scenarios = new template + field configs only.
- **Multi-template per scenario:** Templates are grouped by `scenario_type` (no separate group table). Users can check/uncheck which templates to generate in the expense flow.
- **MVP user:** No auth; `DEFAULT_USER_ID = 1` hardcoded in config.
- **Word placeholders:** Must be `{{field_key}}` format. The `fill_word_template()` function handles paragraphs and table cells.
- **All file paths:** Use `pathlib.Path` for cross-platform compatibility.
- **Pydantic v2:** `model_config = {"from_attributes": True}` for ORM mode.

## Security Notes

- Bank account numbers and personal contact info are sensitive — encrypt at rest in later phases
- Logs must not contain full bank card numbers or raw OCR text with sensitive fields
- File downloads through authenticated backend endpoints, not static file serving
- Evaluate data privacy/compliance before sending content to external LLM APIs
