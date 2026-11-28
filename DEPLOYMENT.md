# TAPF AI-Powered Company Policy Assistant - Production Deployment Runbook

## 1. Capacity & Architecture Sizing (100–500 Employees)
- **Daily Active Users (DAU)**: ~80 to 250 employees querying policies.
- **Estimated Queries/Day**: ~200 to 1,000 queries/day.
- **Peak Query Rate**: ~3 to 8 queries per second during work start hours (9:30 AM–11:00 AM).
- **Storage**: ~50 to 200 policy documents (< 500 MB total PDF/DOCX storage).
- **Vector Space**: ~2,000 to 15,000 chunks (each 768 dimensions), easily managed by PostgreSQL with `pgvector` HNSW indexing with < 30ms latency.
- **Cost**: Virtually zero infrastructure cost on Supabase free/Pro tier + Google Gemini API free/pay-as-you-go tier.

---

## 2. Infrastructure Setup & Database Migrations

### Step 1: Initialize Supabase PostgreSQL
1. Create a project at [supabase.com](https://supabase.com) (or self-host via Docker).
2. Open the **SQL Editor** in the Supabase Dashboard.
3. Run the migrations in order:
   - `supabase/migrations/20240101000000_initial_schema.sql` (Creates pgvector extension, tables, triggers, and the `match_policy_chunks` stored procedure).
   - `supabase/migrations/20240101000001_rls_and_security.sql` (Enables Row Level Security and role-based policies).
   - `supabase/seed.sql` (Seeds default corporate departments and standard policy categories).
4. Create a **Private Storage Bucket** named `policy-documents`. Ensure "Public Bucket" is disabled.

### Step 2: Configure Environment Variables
Copy `.env.example` to `.env.local` in `web/` and set:
```bash
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-id>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>

AI_PROVIDER=gemini
GEMINI_API_KEY=<your-gemini-api-key>
GEMINI_CHAT_MODEL=gemini-2.0-flash
GEMINI_EMBEDDING_MODEL=text-embedding-004

DOCUMENT_SERVICE_URL=http://localhost:8000
DOCUMENT_SERVICE_API_KEY=<your-internal-service-api-key>
```

---

## 3. Deploying the Python Document Service

### Option A: Docker Container
A `Dockerfile` is provided in `document_service/Dockerfile`:
```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```
Build and run:
```bash
cd document_service
docker build -t tapf-doc-service .
docker run -d -p 8000:8000 --env-file ../.env.local tapf-doc-service
```

### Option B: Local Systemd / PM2 / Windows Service
```bash
cd document_service
python -m pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

---

## 4. Deploying the Next.js Web Application

### Option A: Vercel / Cloudflare Pages / AWS Amplify
1. Connect your repository to Vercel.
2. Set root directory to `web`.
3. Add the environment variables from `.env.local`.
4. Deploy!

### Option B: Node.js Production Server / Docker
```bash
cd web
npm run build
npm start
```
The web service runs by default on port 3000.

---

## 5. Security Checklist Before Launch
- [x] **Disable Public Self-Registration**: Ensure only admins or HR can provision new users.
- [x] **Enforce Row Level Security**: Verify that non-admin tokens cannot view `draft` policy versions or draft chunks.
- [x] **Private Storage Buckets**: Verify that PDF files cannot be downloaded without an authenticated signed URL.
- [x] **Rate Limiting**: Configured at 30 requests/minute per employee to prevent script abuse.
- [x] **Prompt Injection Delimiters**: XML delimiters `<policy_chunk>` prevent prompt overrides from untrusted documents.
- [x] **Anti-Hallucination Fallback**: Model strictly outputs *"I couldn't find this information in the approved company policy documents. Please contact HR for clarification."* when out-of-domain questions are asked.
- [x] **Audit Trail Verification**: Verify that uploads, publishing actions, and role updates appear in the `/admin` audit logs.
