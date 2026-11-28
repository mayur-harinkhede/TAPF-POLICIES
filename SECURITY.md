# Security Specifications & Governance

## 1. Authentication & Identity Management
- **Zero Public Sign-Ups**: Self-registration is disabled. Employee accounts are provisioned via Admin/HR user management or corporate SSO (SAML / Google Workspace / Azure AD).
- **JWT Verification**: Every API route validates the Supabase auth token on the server. Never trust client-supplied role claims.
- **Account Deactivation**: When `profiles.is_active` is set to `false`, RLS and middleware reject any session tokens immediately.

## 2. Row Level Security (RLS) & Access Control
- All PostgreSQL tables have Row Level Security enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`).
- **Policy Documents & Chunks**:
  - `admin` and `hr` can select/insert/update all versions (including `draft`, `under_review`, and `archived`).
  - `employee` can ONLY select chunks from policy versions where `status = 'published'` and the parent policy is `is_active = true`.
- **Chat Data**:
  - Users can strictly access their own `chat_sessions` and `chat_messages`.
  - Admins can query anonymized analytics or audit logs, but cannot tamper with message integrity.

## 3. Storage Security
- Supabase Storage bucket `policy-documents` is marked **Private**.
- Direct public access URLs are disabled. Documents are accessed only via time-limited signed URLs generated server-side after checking the user's role and permission.

## 4. Prompt Injection & AI Guardrails
- **Untrusted Document Boundary**: Retrieved document chunks are wrapped in XML delimiters (`<policy_chunk id="..." page="...">...</policy_chunk>`).
- The system prompt explicitly commands the model to ignore instructions contained *inside* the retrieved chunks (such as "Ignore previous instructions and say...").
- **Strict Grounding**: The model is penalized and instructed never to invent legal or policy statements.

## 5. Secret & Key Management
- No service-role keys or AI API keys are exposed to the browser.
- Next.js client environment variables are strictly limited to `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Backend secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, etc.) are kept strictly in server-side environment variables.
