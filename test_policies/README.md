# Test Policies Directory

This folder is reserved for testing your company policy documents before replacing them with official production policies.

## How to use:
1. Place your test `.pdf` or `.docx` policy files into this directory (`test_policies/`).
2. Run the ingestion command:
   ```powershell
   python document_service/ingest_test_policies.py
   ```
   *(Or click "Re-ingest Test Policies" in the Web Admin dashboard at `http://localhost:3000/admin`)*
3. Ingested policies will immediately be indexed and queryable by employees in the AI Assistant chat (`/chat`).
4. When ready for production, remove test files from here and place your approved company policies in this directory (or upload them via the Admin panel).
