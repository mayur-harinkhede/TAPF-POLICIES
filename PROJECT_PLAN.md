# TAPF AI-Powered Company Policy Assistant - Master Project Plan

## 1. Executive Summary
The TAPF Company Policy Assistant is a production-grade, enterprise-scale internal AI assistant designed to serve 100–500 employees. It answers employee inquiries regarding company policies (HR, Leave & Attendance, IT Security, Travel, Data Privacy, Code of Conduct, Exit Procedures) strictly based on officially approved and published company documents, using Retrieval-Augmented Generation (RAG).

## 2. Technical Stack & Architectural Decisions
- **Frontend & Web Server**: Next.js 14+ (App Router), TypeScript, Tailwind CSS, Radix UI / shadcn/ui components.
- **Document Processing Service**: Python FastAPI with `PyMuPDF` (PDF parsing) and `python-docx` (DOCX parsing).
- **Database & Storage**: Supabase PostgreSQL with `pgvector` extension for vector similarity search, Supabase Auth for JWT-based authentication, and private Supabase Storage buckets for policy documents.
- **AI & Embedding Abstraction Layer**:
  - Primary Provider: Google Gemini (`gemini-1.5-flash` or `gemini-2.0-flash` for reasoning/answers, `text-embedding-004` 768-dim for embeddings) with free-tier support.
  - Interchangeable Provider Interface: Supports OpenAI, Groq, Anthropic, or local endpoints via standardized interfaces.
- **Access Control & Roles**: Role-Based Access Control (RBAC) with three distinct roles: `employee`, `hr`, and `admin`, enforced via Supabase Row-Level Security (RLS) and server-side JWT verification.

## 3. Development Phases & Milestones
- **Phase 1: Project Inspection & Architecture**: System design, data flow diagrams, schema specification, documentation setup.
- **Phase 2: Project Setup & Foundations**: Next.js App Router workspace, Tailwind CSS, UI design system, Python FastAPI document service scaffolding.
- **Phase 3: Database Schema & Migrations**: Complete PostgreSQL + pgvector schema, stored procedures for cosine similarity search, seed categories.
- **Phase 4: Employee Roles & RLS Security**: Row Level Security policies, profile triggers on auth user creation, RBAC authorization middleware.
- **Phase 5: Admin Dashboard & Policy Management**: Category manager, department manager, policy metadata (title, department, effective date, versioning), review & publish lifecycle.
- **Phase 6: Document Upload & Processing Service**: FastAPI microservice extracting page numbers, section headers, tables, chunking with token overlap.
- **Phase 7: Embeddings & Vector Search**: Embedding generation, pgvector storage, `match_policy_chunks` stored function with strict published-only filter.
- **Phase 8: AI Provider & RAG Chatbot Engine**: Strict anti-hallucination prompt, citation builder (doc, version, section, page), fallback handling for missing policy data.
- **Phase 9: Employee Dashboard & Chat Interface**: Natural language chat, streaming/real-time answers, source verification drawer, chat history, feedback buttons (Helpful/Not Helpful).
- **Phase 10: Feedback, Analytics & Audit Logs**: Metrics dashboard, FAQ analytics, unanswered query tracker, full admin audit trails.
- **Phase 11: Security Hardening & QA Testing**: Prompt injection mitigation, unauthorized document access testing, unit & integration tests, E2E validation.
- **Phase 12: Production Readiness & Deployment**: Docker configuration, deployment runbook, production environment documentation.
