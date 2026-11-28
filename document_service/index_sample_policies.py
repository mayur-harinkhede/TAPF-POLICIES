"""
Index Sample Policies Script
Extracts text and chunks from all PDF and DOCX files in sample_policies/
and saves the structured index to sample_policies/extracted_policy_index.json.
This ensures all policy content is 100% extracted from real physical documents.
"""

import os
import sys
import json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from extractor import DocumentExtractor
from chunker import SemanticChunker

SAMPLE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "sample_policies")

POLICY_METADATA_MAP = {
    "TAPF_Leave_and_Attendance_Policy_v2.1.pdf": {
        "policy_id": "pol-1",
        "policy_title": "Leave and Attendance Policy",
        "policy_code": "HR-POL-002",
        "version_number": "2.1",
        "department_name": "Human Resources",
        "category_name": "Leave and Attendance",
        "effective_date": "2024-01-01",
    },
    "TAPF_Work_From_Home_Policy_v1.3.docx": {
        "policy_id": "pol-2",
        "policy_title": "Work From Home and Hybrid Work Policy",
        "policy_code": "HR-POL-005",
        "version_number": "1.3",
        "department_name": "Human Resources",
        "category_name": "HR Policies",
        "effective_date": "2024-03-15",
    },
    "TAPF_IT_Security_and_Acceptable_Use_Policy_v3.0.pdf": {
        "policy_id": "pol-3",
        "policy_title": "IT Security and Acceptable Use Policy",
        "policy_code": "IT-POL-001",
        "version_number": "3.0",
        "department_name": "Information Technology",
        "category_name": "Information Security",
        "effective_date": "2024-02-01",
    },
    "TAPF_Travel_and_Reimbursement_Policy_v2.0.pdf": {
        "policy_id": "pol-4",
        "policy_title": "Travel and Expense Reimbursement Policy",
        "policy_code": "FIN-POL-003",
        "version_number": "2.0",
        "department_name": "Finance & Accounting",
        "category_name": "Travel and Reimbursement",
        "effective_date": "2024-01-15",
    },
    "TAPF_Employee_Exit_and_Separation_Procedure_v1.0.pdf": {
        "policy_id": "pol-5",
        "policy_title": "Employee Exit and Separation Procedure",
        "policy_code": "HR-POL-009",
        "version_number": "1.0",
        "department_name": "Human Resources",
        "category_name": "HR Policies",
        "effective_date": "2024-01-01",
    },
}

def build_index():
    chunker = SemanticChunker(target_chunk_size=400, chunk_overlap=60)
    all_chunks = []
    all_versions = []

    for filename, meta in POLICY_METADATA_MAP.items():
        filepath = os.path.join(SAMPLE_DIR, filename)
        if not os.path.exists(filepath):
            print(f"Skipping missing file: {filepath}")
            continue

        with open(filepath, "rb") as f:
            file_bytes = f.read()

        extraction = DocumentExtractor.extract_from_bytes(file_bytes, filename)
        chunks = chunker.chunk_document(extraction)

        version_id = f"ver-{meta['policy_id'].split('-')[1]}"
        all_versions.append({
            "id": version_id,
            "policy_id": meta["policy_id"],
            "version_number": meta["version_number"],
            "status": "published",
            "effective_date": meta["effective_date"],
            "file_path": f"policies/{filename}",
            "file_name": filename,
            "file_type": "application/pdf" if filename.endswith(".pdf") else "application/docx",
            "file_size_bytes": len(file_bytes),
            "total_pages": extraction.total_pages,
            "summary": f"Approved official document extracted from {filename}.",
            "published_at": "2024-01-01T00:00:00Z",
            "chunks_count": len(chunks),
        })

        for c in chunks:
            all_chunks.append({
                "id": f"chk-{version_id}-{c.chunk_index}",
                "version_id": version_id,
                "chunk_index": c.chunk_index,
                "page_number": c.page_number,
                "section_title": c.section_title,
                "content": c.content,
                "token_count": c.token_count,
                "policy_title": meta["policy_title"],
                "policy_code": meta["policy_code"],
                "version_number": meta["version_number"],
                "department_name": meta["department_name"],
                "category_name": meta["category_name"],
            })

    output_path = os.path.join(SAMPLE_DIR, "extracted_policy_index.json")
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump({"versions": all_versions, "chunks": all_chunks}, f, indent=2)

    print(f"Index successfully built! Total chunks extracted: {len(all_chunks)} across {len(all_versions)} documents.")
    print(f"Saved to: {output_path}")

if __name__ == "__main__":
    build_index()
