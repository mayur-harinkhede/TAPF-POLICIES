"""
Ingest Test Policies Script
Scans the test_policies/ directory, parses all PDF and DOCX files using PyMuPDF and python-docx,
generates semantic chunks with page numbers and sections, and saves the active policy index.
"""

import os
import sys
import json
import re

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from extractor import DocumentExtractor
from chunker import SemanticChunker

TEST_POLICIES_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "test_policies")
WEB_STORE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "src", "lib", "store")

def extract_code_from_filename_or_text(filename: str, first_block_text: str) -> str:
    # Check filename prefix e.g. HR-POL-001 or FIN-POL-001
    m2 = re.match(r"^([A-Za-z]+-POL-\d+)", filename, re.IGNORECASE)
    if m2:
        return m2.group(1).upper()

    # Check if text contains Policy Code: XX-POL-YYY
    m = re.search(r"Policy\s+Code:\s*([A-Za-z0-9\-]+)", first_block_text, re.IGNORECASE)
    if m:
        return m.group(1).strip().upper()
    
    clean = re.sub(r"[^A-Za-z0-9]+", "-", os.path.splitext(filename)[0]).strip("-").upper()
    return clean[:16]

def extract_title_from_filename_or_text(filename: str, first_block_text: str) -> str:
    name = os.path.splitext(filename)[0]
    # Remove only the code prefix e.g. HR-POL-001_ or FIN-POL-001_
    clean = re.sub(r"^[A-Za-z0-9]+-POL-\d+[_\-\s]*", "", name, flags=re.IGNORECASE)
    clean = re.sub(r"^(TEST|TAPF)[_\-\s]*", "", clean, flags=re.IGNORECASE)
    words = [w for w in re.split(r"[_\-\s]+", clean) if w]
    
    # Title casing with small connector words lowercase
    small_words = {"and", "or", "the", "in", "on", "at", "to", "for", "of", "a", "an"}
    result_words = []
    for i, w in enumerate(words):
        w_lower = w.lower()
        if w_lower in {"it", "hr", "vpn", "mfa"}:
            result_words.append(w.upper())
        elif i > 0 and w_lower in small_words:
            result_words.append(w_lower)
        else:
            result_words.append(w.capitalize())
            
    return " ".join(result_words).strip() or "Company Policy"

def ingest_all():
    print(f"Scanning directory: {TEST_POLICIES_DIR}")
    if not os.path.exists(TEST_POLICIES_DIR):
        os.makedirs(TEST_POLICIES_DIR, exist_ok=True)

    files = [
        f for f in sorted(os.listdir(TEST_POLICIES_DIR))
        if f.lower().endswith((".pdf", ".docx", ".doc")) and not f.startswith("~")
    ]

    if not files:
        print("No PDF or DOCX files found in test_policies/. Place test PDFs in test_policies/ and re-run.")
        empty_index = {"policies": [], "versions": [], "chunks": []}
        save_index(empty_index)
        return empty_index

    chunker = SemanticChunker(target_chunk_size=400, chunk_overlap=60)
    all_policies = []
    all_versions = []
    all_chunks = []

    for idx, filename in enumerate(files):
        filepath = os.path.join(TEST_POLICIES_DIR, filename)
        print(f"Processing: {filename}...")

        with open(filepath, "rb") as f:
            file_bytes = f.read()

        try:
            extraction = DocumentExtractor.extract_from_bytes(file_bytes, filename)
        except Exception as e:
            print(f"  Error extracting {filename}: {e}")
            continue

        first_text = extraction.blocks[0].text if extraction.blocks else ""
        code = extract_code_from_filename_or_text(filename, first_text)
        title = extract_title_from_filename_or_text(filename, first_text)
        chunks = chunker.chunk_document(extraction)

        policy_id = f"pol-{code.lower().replace('_', '-')}"
        version_id = f"ver-{code.lower().replace('_', '-')}-1"

        # Categorization logic
        category_id = "cat-1"
        category_name = "HR Policies"
        department_id = "dep-1"
        department_name = "Human Resources"

        name_lower = filename.lower()
        if any(k in name_lower for k in ["leave", "absence", "attendance", "holiday"]):
            category_id = "cat-2"
            category_name = "Leave and Attendance"
            department_id = "dep-1"
            department_name = "Human Resources"
        elif any(k in name_lower for k in ["it", "security", "tech", "password", "cyber", "device", "remote"]):
            category_id = "cat-7"
            category_name = "Information Security"
            department_id = "dep-2"
            department_name = "Information Technology"
        elif any(k in name_lower for k in ["travel", "expense", "reimbursement", "finance"]):
            category_id = "cat-5"
            category_name = "Travel and Reimbursement"
            department_id = "dep-3"
            department_name = "Finance & Accounting"
        elif any(k in name_lower for k in ["privacy", "data", "pii", "gdpr", "compliance"]):
            category_id = "cat-8"
            category_name = "Data Privacy"
            department_id = "dep-4"
            department_name = "Legal & Compliance"

        policy_obj = {
            "id": policy_id,
            "category_id": category_id,
            "department_id": department_id,
            "title": title,
            "code": code,
            "description": f"Official company policy document for {title}.",
            "is_active": True,
            "created_at": "2024-01-01T00:00:00Z",
            "updated_at": "2024-01-01T00:00:00Z",
        }
        all_policies.append(policy_obj)

        version_obj = {
            "id": version_id,
            "policy_id": policy_id,
            "version_number": "2.0" if "2.0" in first_text else "1.0",
            "status": "published",
            "effective_date": "2024-01-01",
            "file_path": f"policies/{filename}",
            "file_name": filename,
            "file_type": "application/pdf" if filename.endswith(".pdf") else "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "file_size_bytes": len(file_bytes),
            "total_pages": extraction.total_pages,
            "summary": f"Ingested official policy document: {filename}",
            "published_at": "2024-01-01T00:00:00Z",
            "chunks_count": len(chunks),
        }
        all_versions.append(version_obj)

        for c in chunks:
            chunk_dict = {
                "id": f"chk-{version_id}-{c.chunk_index}",
                "version_id": version_id,
                "chunk_index": c.chunk_index,
                "page_number": c.page_number,
                "section_title": c.section_title,
                "content": c.content,
                "token_count": c.token_count,
                "policy_title": title,
                "policy_code": code,
                "version_number": version_obj["version_number"],
                "department_name": department_name,
                "category_name": category_name,
            }
            all_chunks.append(chunk_dict)

        print(f"  Indexed {len(chunks)} chunks across {extraction.total_pages} page(s). Code: {code}")

    index_data = {
        "policies": all_policies,
        "versions": all_versions,
        "chunks": all_chunks,
    }

    save_index(index_data)
    print(f"\nSuccessfully indexed {len(all_policies)} policies, {len(all_versions)} versions, and {len(all_chunks)} chunks.")
    return index_data

def save_index(data: dict):
    os.makedirs(TEST_POLICIES_DIR, exist_ok=True)
    test_index_path = os.path.join(TEST_POLICIES_DIR, "active_policy_index.json")
    with open(test_index_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)

    os.makedirs(WEB_STORE_DIR, exist_ok=True)
    web_index_path = os.path.join(WEB_STORE_DIR, "active_policy_index.json")
    with open(web_index_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)

    print(f"Index written to: {test_index_path}")
    print(f"Index written to: {web_index_path}")

if __name__ == "__main__":
    ingest_all()
