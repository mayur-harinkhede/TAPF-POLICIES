# TAPF AI-Powered Company Policy Assistant

> Enterprise-ready, role-guarded AI assistant designed for 100–500 employees to query company policies with verifiable citations and zero hallucinations.

---

## Features

### For Employees
- **Natural Language Assistant**: Ask questions in plain English (e.g., *"How many casual leaves can I take consecutively?"*, *"What is the travel reimbursement threshold?"*).
- **Verifiable Citations**: Every response cites the approved policy document, version number, section heading, and page number.
- **Approved Policy Browser**: Explore all active company policies sorted by category and department.
- **Session History & Search**: Pick up previous conversations or search past answers.
- **Feedback Loop**: Provide immediate feedback (Helpful / Not Helpful) with optional commentary to improve policy clarity.

### For HR & Administrators
- **Administrative Governance**: Upload official PDF and DOCX policy documents.
- **Automated Processing Pipeline**: Document parsing with page-number retention, semantic chunking, and vector embedding.
- **Two-Phase Approval Workflow**: Uploaded documents enter as `draft`. They are **never** exposed to employees until an Admin or HR user explicitly reviews and publishes them.
- **Version Control**: Manage policy versions (`v1.0`, `v1.1`, `v2.0`). Publishing a new version automatically supersedes older versions.
- **Analytics & Gaps**: View query volume, employee sentiment, and unanswered questions (to discover where policies need clarification).
- **Comprehensive Audit Logs**: Every administrative action (upload, publish, archive, user role update) is logged with timestamp, user ID, and IP address.

---

## Architecture Stack

| Component | Technology |
| :--- | :--- |
| **Frontend** | Next.js 14+ (App Router), TypeScript, Tailwind CSS, Radix UI |
| **Backend & APIs** | Next.js API Routes (Auth, RAG orchestration) + Python FastAPI (Document processing) |
| **Database & Vector Store** | Supabase PostgreSQL + `pgvector` (768-dim embeddings) |
| **Authentication & AuthZ** | Supabase Auth (JWT) + Row Level Security (RLS) + RBAC |
| **Document Processing** | PyMuPDF (PDF layout & page extraction), `python-docx` (Word processing) |
| **AI & Embeddings** | Google Gemini (`gemini-2.0-flash` / `text-embedding-004`), pluggable for OpenAI/Groq |

---

## Quick Start

### 1. Prerequisites
- Node.js 18+ (tested on Node 26)
- Python 3.10+ (tested on Python 3.14)
- Supabase project (or local Supabase instance) with `pgvector` enabled

### 2. Setup Database
Run the SQL migration script located in `supabase/migrations/20240101000000_initial_schema.sql` inside your Supabase SQL editor.

### 3. Setup Python Document Service
```bash
cd document_service
# Run using the python module command:
python -m uvicorn main:app --reload --port 8000
# Or directly:
python main.py
```
*(On Windows, you can also double-click `start_backend.bat`)*

### 4. Setup Next.js Web Application
```bash
cd web
npm install
cp ../.env.example .env.local
# Fill in your NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and GEMINI_API_KEY
npm run dev
```

Visit `http://localhost:3000` to start using the application.
