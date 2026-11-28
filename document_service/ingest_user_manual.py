import os
import sys
import json
import uuid
import datetime

# Add document_service to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract_pdf import extract_pdf

def main():
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    pdf_path = os.path.join(root_dir, "test_policies", "HR Policy Manual 2023 (8).pdf")
    
    if not os.path.exists(pdf_path):
        print(f"Error: {pdf_path} not found")
        sys.exit(1)
        
    print(f"Extracting text from: {pdf_path}...")
    extracted = extract_pdf(pdf_path, max_chunk_tokens=400)
    print(f"Extracted {extracted['total_pages']} pages, {extracted['chunks_count']} chunks.")
    
    policy_id = "pol-hr-manual-2023"
    version_id = "ver-hr-manual-1-0"
    policy_title = "HR Policy Manual 2023"
    policy_code = "HR-POL-2023"
    category_id = "cat-1"
    department_id = "dep-1"
    
    policy = {
        "id": policy_id,
        "category_id": category_id,
        "department_id": department_id,
        "title": policy_title,
        "code": policy_code,
        "description": "Official Human Resources Policy Manual governing staff rules, recruitment, appointments, conduct and benefits.",
        "is_active": True,
        "created_at": "2024-01-01T00:00:00Z",
        "updated_at": "2024-01-01T00:00:00Z"
    }
    
    version = {
        "id": version_id,
        "policy_id": policy_id,
        "version_number": "1.0",
        "status": "published",
        "effective_date": "2023-01-01",
        "file_path": "policies/HR Policy Manual 2023 (8).pdf",
        "file_name": "HR Policy Manual 2023 (8).pdf",
        "file_type": "application/pdf",
        "file_size_bytes": os.path.getsize(pdf_path),
        "total_pages": extracted["total_pages"],
        "summary": "Official Staff HR Policy Manual 2023",
        "uploaded_by": "admin-system",
        "approved_by": "admin-system",
        "published_at": "2024-01-01T00:00:00Z",
        "created_at": "2024-01-01T00:00:00Z",
        "updated_at": "2024-01-01T00:00:00Z",
        "chunks_count": extracted["chunks_count"]
    }
    
    chunks = []
    for c in extracted["chunks"]:
        chunk_obj = {
            "id": f"chk-hrm-{c['chunk_index']}",
            "version_id": version_id,
            "chunk_index": c["chunk_index"],
            "page_number": c["page_number"],
            "section_title": c["section_title"],
            "content": c["content"],
            "token_count": c["token_count"],
            "policy_title": policy_title,
            "policy_code": policy_code,
            "version_number": "1.0",
            "department_name": "Human Resources",
            "category_name": "HR Policies"
        }
        chunks.append(chunk_obj)
        
    index_data = {
        "policies": [policy],
        "versions": [version],
        "chunks": chunks
    }
    
    # Save to active_policy_index.json
    index_path = os.path.join(root_dir, "web", "src", "lib", "store", "active_policy_index.json")
    with open(index_path, "w", encoding="utf-8") as f:
        json.dump(index_data, f, ensure_ascii=False, indent=2)
    print(f"Successfully wrote {len(chunks)} chunks to active_policy_index.json")

    # Also sync to Supabase if credentials are in web/.env.local
    try:
        import urllib.request
        env_path = os.path.join(root_dir, "web", ".env.local")
        supabase_url = ""
        service_key = ""
        if os.path.exists(env_path):
            with open(env_path, "r", encoding="utf-8") as ef:
                for line in ef:
                    if line.startswith("NEXT_PUBLIC_SUPABASE_URL="):
                        supabase_url = line.split("=", 1)[1].strip()
                    elif line.startswith("SUPABASE_SERVICE_ROLE_KEY="):
                        service_key = line.split("=", 1)[1].strip()
                        
        if supabase_url and service_key and "mock-supabase" not in supabase_url:
            print("Syncing to live Supabase PostgreSQL...")
            headers = {
                "apikey": service_key,
                "Authorization": f"Bearer {service_key}",
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates"
            }
            rest_url = f"{supabase_url}/rest/v1"
            
            # 1. Upsert Policy
            pol_payload = json.dumps([{
                "id": str(uuid.uuid5(uuid.NAMESPACE_DNS, policy_id)),
                "title": policy_title,
                "code": policy_code,
                "description": policy["description"],
                "is_active": True,
                "category_id": "c1000000-0000-0000-0000-000000000001",
                "department_id": "d1000000-0000-0000-0000-000000000001"
            }]).encode()
            req = urllib.request.Request(f"{rest_url}/tb_policies", data=pol_payload, headers=headers, method="POST")
            try:
                urllib.request.urlopen(req)
                print("Synced policy to tb_policies")
            except Exception as pe:
                print(f"Notice tb_policies: {pe}")
                
            # 2. Upsert Version
            ver_uuid = str(uuid.uuid5(uuid.NAMESPACE_DNS, version_id))
            pol_uuid = str(uuid.uuid5(uuid.NAMESPACE_DNS, policy_id))
            ver_payload = json.dumps([{
                "id": ver_uuid,
                "policy_id": pol_uuid,
                "version_number": "1.0",
                "status": "published",
                "effective_date": "2023-01-01",
                "file_path": version["file_path"],
                "file_name": version["file_name"],
                "file_type": "application/pdf",
                "file_size_bytes": version["file_size_bytes"],
                "total_pages": extracted["total_pages"],
                "summary": "Official Staff HR Policy Manual 2023"
            }]).encode()
            req = urllib.request.Request(f"{rest_url}/tb_policy_versions", data=ver_payload, headers=headers, method="POST")
            try:
                urllib.request.urlopen(req)
                print("Synced version to tb_policy_versions")
            except Exception as ve:
                print(f"Notice tb_policy_versions: {ve}")
                
            # 3. Insert Chunks in batches of 50
            chunks_to_send = []
            for c in chunks:
                chunk_uuid = str(uuid.uuid5(uuid.NAMESPACE_DNS, c["id"]))
                chunks_to_send.append({
                    "id": chunk_uuid,
                    "version_id": ver_uuid,
                    "chunk_index": c["chunk_index"],
                    "page_number": c["page_number"],
                    "section_title": c["section_title"],
                    "content": c["content"],
                    "token_count": c["token_count"]
                })
                
            for i in range(0, len(chunks_to_send), 50):
                batch = chunks_to_send[i:i+50]
                batch_data = json.dumps(batch).encode()
                req = urllib.request.Request(f"{rest_url}/tb_document_chunks", data=batch_data, headers=headers, method="POST")
                try:
                    urllib.request.urlopen(req)
                except Exception as ce:
                    print(f"Notice batch {i}: {ce}")
                    break
            print("Finished syncing chunks to tb_document_chunks")
    except Exception as e:
        print(f"Supabase sync notice: {e}")

if __name__ == "__main__":
    main()
