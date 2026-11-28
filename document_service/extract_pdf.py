import os
import sys
import json
import argparse
import re

def clean_text(text: str) -> str:
    """Clean unprintable characters while preserving paragraph breaks and punctuation."""
    if not text:
        return ""
    # Remove null bytes and non-printable control chars except \n, \r, \t
    text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]', ' ', text)
    # Collapse multiple horizontal spaces
    text = re.sub(r'[ \t]+', ' ', text)
    # Normalize multiple newlines
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()

def is_likely_heading(line: str) -> bool:
    """Heuristic to detect if a line is likely a section heading."""
    line = line.strip()
    if not line or len(line) > 100:
        return False
    lower = line.lower()
    if any(lower.startswith(prefix) for prefix in ['chapter', 'section', 'part', 'article', 'policy', 'appendix', 'schedule', 'rule']):
        return True
    if line.isupper() and len(line) >= 3 and len(line) <= 80:
        return True
    if line.istitle() and len(line.split()) <= 8:
        return True
    return False

def extract_pdf(file_path: str, max_chunk_tokens: int = 400) -> dict:
    try:
        import pymupdf as fitz
    except ImportError:
        import fitz  # PyMuPDF fallback
    
    doc = fitz.open(file_path)
    total_pages = len(doc)
    chunks = []
    chunk_idx = 0
    
    current_section = "General"
    
    for page_num in range(total_pages):
        page = doc[page_num]
        raw_text = page.get_text("text")
        cleaned_page = clean_text(raw_text)
        
        if not cleaned_page or len(cleaned_page) < 15:
            continue
            
        paragraphs = cleaned_page.split("\n\n")
        current_chunk_words = []
        
        for para in paragraphs:
            lines = [l.strip() for l in para.split("\n") if l.strip()]
            if not lines:
                continue
                
            # Check if first line is a section heading
            if is_likely_heading(lines[0]):
                current_section = lines[0]
                
            para_text = " ".join(lines)
            para_words = para_text.split()
            
            if len(current_chunk_words) + len(para_words) > max_chunk_tokens:
                if current_chunk_words:
                    chunk_text = " ".join(current_chunk_words)
                    chunks.append({
                        "chunk_index": chunk_idx,
                        "page_number": page_num + 1,
                        "section_title": current_section,
                        "content": chunk_text,
                        "token_count": len(current_chunk_words)
                    })
                    chunk_idx += 1
                    current_chunk_words = []
            
            current_chunk_words.extend(para_words)
            
        if current_chunk_words:
            chunk_text = " ".join(current_chunk_words)
            chunks.append({
                "chunk_index": chunk_idx,
                "page_number": page_num + 1,
                "section_title": current_section,
                "content": chunk_text,
                "token_count": len(current_chunk_words)
            })
            chunk_idx += 1
            
    doc.close()
    return {
        "file_name": os.path.basename(file_path),
        "total_pages": total_pages,
        "chunks_count": len(chunks),
        "chunks": chunks
    }

def extract_docx(file_path: str, max_chunk_tokens: int = 400) -> dict:
    import docx
    doc = docx.Document(file_path)
    chunks = []
    chunk_idx = 0
    current_section = "General"
    current_words = []
    page_estimate = 1
    total_words = 0
    
    for p in doc.paragraphs:
        text = clean_text(p.text)
        if not text:
            continue
        
        # Heading styles
        if p.style.name.startswith("Heading") or is_likely_heading(text):
            current_section = text
            
        words = text.split()
        total_words += len(words)
        page_estimate = max(1, (total_words // 300) + 1)
        
        if len(current_words) + len(words) > max_chunk_tokens:
            if current_words:
                chunks.append({
                    "chunk_index": chunk_idx,
                    "page_number": page_estimate,
                    "section_title": current_section,
                    "content": " ".join(current_words),
                    "token_count": len(current_words)
                })
                chunk_idx += 1
                current_words = []
        current_words.extend(words)
        
    if current_words:
        chunks.append({
            "chunk_index": chunk_idx,
            "page_number": page_estimate,
            "section_title": current_section,
            "content": " ".join(current_words),
            "token_count": len(current_words)
        })
        
    return {
        "file_name": os.path.basename(file_path),
        "total_pages": page_estimate,
        "chunks_count": len(chunks),
        "chunks": chunks
    }

def extract_txt(file_path: str, max_chunk_tokens: int = 400) -> dict:
    with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
        text = f.read()
    cleaned = clean_text(text)
    paragraphs = cleaned.split("\n\n")
    chunks = []
    chunk_idx = 0
    current_words = []
    total_words = 0
    
    for para in paragraphs:
        words = para.split()
        if not words:
            continue
        total_words += len(words)
        page_num = max(1, (total_words // 300) + 1)
        if len(current_words) + len(words) > max_chunk_tokens:
            if current_words:
                chunks.append({
                    "chunk_index": chunk_idx,
                    "page_number": page_num,
                    "section_title": f"Section {chunk_idx + 1}",
                    "content": " ".join(current_words),
                    "token_count": len(current_words)
                })
                chunk_idx += 1
                current_words = []
        current_words.extend(words)
        
    if current_words:
        chunks.append({
            "chunk_index": chunk_idx,
            "page_number": max(1, (total_words // 300) + 1),
            "section_title": f"Section {chunk_idx + 1}",
            "content": " ".join(current_words),
            "token_count": len(current_words)
        })
        
    return {
        "file_name": os.path.basename(file_path),
        "total_pages": max(1, total_words // 300),
        "chunks_count": len(chunks),
        "chunks": chunks
    }

def main():
    parser = argparse.ArgumentParser(description="Extract clean text and chunks from PDF/DOCX")
    parser.add_argument("--file", required=True, help="Path to input document")
    parser.add_argument("--chunk-size", type=int, default=350, help="Max words per chunk")
    parser.add_argument("--output", help="Optional output JSON file path")
    args = parser.parse_args()
    
    file_path = os.path.abspath(args.file)
    if not os.path.exists(file_path):
        print(json.dumps({"error": f"File not found: {file_path}"}), file=sys.stderr)
        sys.exit(1)
        
    ext = os.path.splitext(file_path)[1].lower()
    
    try:
        if ext == ".pdf":
            result = extract_pdf(file_path, args.chunk_size)
        elif ext in [".docx", ".doc"]:
            result = extract_docx(file_path, args.chunk_size)
        else:
            result = extract_txt(file_path, args.chunk_size)
            
        output_json = json.dumps(result, ensure_ascii=True)
        
        if args.output:
            with open(args.output, "w", encoding="utf-8") as out_f:
                out_f.write(output_json)
            print(json.dumps({"success": True, "output": args.output, "chunks_count": result["chunks_count"]}))
        else:
            if hasattr(sys.stdout, "reconfigure"):
                sys.stdout.reconfigure(encoding="utf-8")
            # Print to stdout cleanly as ASCII-escaped JSON
            print(output_json)
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
