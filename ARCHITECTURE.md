# System Architecture & Technical Specifications

## 1. System Overview
The TAPF Company Policy Assistant employs a decoupled, microservices-ready architecture:
1. **Next.js Web Application (`/web`)**: Next.js 14+ App Router, providing both the employee-facing assistant interface and the administrative policy governance dashboard. Server-side API routes communicate with Supabase and orchestrate RAG queries.
2. **Python Document Processing Engine (`/document_service`)**: High-performance FastAPI service dedicated to document ingestion, layout-aware extraction (preserving headers and page boundaries), semantic chunking, and embedding generation.
3. **Database & Vector Store (Supabase PostgreSQL + `pgvector`)**: Stores relational entities (profiles, departments, categories, policies, versions, audit logs) and vector embeddings with HNSW indexing for sub-second similarity search.

```
+-----------------------------------------------------------------------------------+
|                                  CLIENT LAYER                                     |
|  +------------------------------------+  +-------------------------------------+  |
|  |     Employee Portal (/chat)        |  |        Admin Portal (/admin)        |  |
|  | - Natural language Q&A             |  | - Document upload (PDF/DOCX)        |  |
|  | - Verified citation explorer       |  | - Policy versioning & approval      |  |
|  | - Chat history & session search    |  | - Category & department governance  |  |
|  | - Feedback (Helpful/Not Helpful)   |  | - Audit logs & FAQ analytics        |  |
|  +------------------------------------+  +-------------------------------------+  |
+------------------------------------------+----------------------------------------+
                                           | HTTPS / WSS
+------------------------------------------v----------------------------------------+
|                            NEXT.JS SERVER / API LAYER                             |
|  - Server-Side Auth & Session Validation (Supabase JWT)                           |
|  - Role-Based Access Control (Admin / HR / Employee)                              |
|  - RAG Orchestrator (Query Embedder -> pgvector match -> LLM Prompt -> Answer)   |
|  - Audit Log Event Dispatcher                                                     |
+---------------------+-------------------------------+-----------------------------+
                      |                               |
       Vector Search  |                               | REST API (Ingestion)
       & Relational   |                               |
                      v                               v
+---------------------+-------------+   +-------------+-----------------------------+
|    SUPABASE POSTGRESQL + PGVECTOR |   |   FASTAPI DOCUMENT ENGINE (Python 3.14)   |
|  - profiles, roles & permissions  |   |  - PyMuPDF (PDF layout & page extraction) |
|  - policy_categories & policies   |   |  - python-docx (DOCX parsing)             |
|  - policy_versions (draft/publish)|   |  - Semantic Header-Aware Chunker          |
|  - document_chunks + vector(768)  |   |  - Pluggable Embedding Generator          |
|  - chat_sessions & chat_messages  |   |  - Vector upload / Supabase sync          |
|  - feedback & audit_logs          |   +-------------------------------------------+
|  - Row-Level Security (RLS)       |
+-----------------------------------+
```

## 2. Ingestion & Approval Workflow
Crucial Enterprise Rule: **Uploaded documents are NEVER exposed to employees automatically.**
1. Admin uploads `.pdf` or `.docx` file along with metadata (Title, Category, Department, Effective Date, Version Number).
2. The file is uploaded securely to a private Supabase Storage bucket (`policy-documents`).
3. Document Engine parses text, extracts metadata per chunk:
   - `page_number`
   - `section_title`
   - `chunk_index`
   - `token_count`
4. Document and chunks are created in `status = 'draft'`.
5. Embeddings are generated and indexed into `document_chunks`.
6. Admin reviews extracted chunks, metadata, and preview in Admin Dashboard.
7. Admin clicks **"Approve & Publish"**:
   - The version status transitions to `'published'`.
   - Previous versions of the same policy transition to `'superseded'` or `'archived'`.
   - Only chunks belonging to `'published'` versions are retrievable by the vector search.

## 3. RAG Retrieval & Prompting Specification
When an employee queries:
1. Query embedding generated using identical embedding model (`text-embedding-004`).
2. Vector similarity search executes via `match_policy_chunks` stored procedure in PostgreSQL:
   - Filters: `policy_versions.status = 'published'` AND `policies.is_active = true`.
   - Optional department-level scoping.
   - Cosine similarity threshold (default `>= 0.65`).
   - Limits top-K (default 5–7 most relevant chunks).
3. Grounding Context is constructed:
   ```text
   [Source 1: Leave_Policy_2024.pdf | Version: 2.1 | Department: HR | Section: Casual Leave Entitlement | Page: 4]
   ...chunk text...
   ```
4. LLM Generation Guardrails:
   - Model is instructed to act strictly as the Company Policy Assistant.
   - Refuse assumptions, outside knowledge, or general legal speculation.
   - Provide exact citations matching the injected headers.
   - Fallback verbatim if answer is not in context:
     *"I couldn't find this information in the approved company policy documents. Please contact HR for clarification."*

## 4. Database Schema Overview
- `profiles`: `id (uuid, FK auth.users)`, `email`, `full_name`, `role (enum: employee, hr, admin)`, `department_id`, `is_active`, `created_at`.
- `departments`: `id (uuid)`, `name`, `code`, `created_at`.
- `policy_categories`: `id (uuid)`, `name`, `description`, `icon`, `created_at`.
- `policies`: `id (uuid)`, `category_id`, `department_id`, `title`, `description`, `code`, `is_active`, `created_at`.
- `policy_versions`: `id (uuid)`, `policy_id`, `version_number`, `status (draft, under_review, published, superseded, archived)`, `effective_date`, `file_path`, `file_type`, `file_size_bytes`, `uploaded_by`, `approved_by`, `published_at`.
- `document_chunks`: `id (uuid)`, `version_id`, `chunk_index`, `page_number`, `section_title`, `content`, `token_count`, `embedding (vector(768))`.
- `chat_sessions`: `id (uuid)`, `user_id`, `title`, `created_at`, `updated_at`.
- `chat_messages`: `id (uuid)`, `session_id`, `sender (user / assistant)`, `content`, `citations (jsonb)`, `is_fallback (boolean)`, `created_at`.
- `feedback`: `id (uuid)`, `message_id`, `user_id`, `is_helpful (boolean)`, `comment`, `created_at`.
- `audit_logs`: `id (uuid)`, `user_id`, `action`, `entity_type`, `entity_id`, `details (jsonb)`, `ip_address`, `created_at`.
