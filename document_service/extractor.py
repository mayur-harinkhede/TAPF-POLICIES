"""
Document Extractor Module
Handles PDF extraction using PyMuPDF (fitz) and DOCX extraction using python-docx.
Preserves page numbers, section headers, and paragraph hierarchies.
"""

from dataclasses import dataclass
from typing import List, Optional
import io
import os
import re

@dataclass
class ExtractedBlock:
    page_number: int
    section_title: str
    text: str
    block_type: str  # 'heading', 'paragraph', 'table', 'bullet'

@dataclass
class DocumentExtractionResult:
    filename: str
    total_pages: int
    blocks: List[ExtractedBlock]
    full_text: str

class DocumentExtractor:
    @staticmethod
    def extract_from_bytes(file_bytes: bytes, filename: str) -> DocumentExtractionResult:
        ext = os.path.splitext(filename)[1].lower()
        if ext == ".pdf":
            return DocumentExtractor._extract_pdf(file_bytes, filename)
        elif ext in [".docx", ".doc"]:
            return DocumentExtractor._extract_docx(file_bytes, filename)
        elif ext in [".txt", ".md"]:
            return DocumentExtractor._extract_plaintext(file_bytes, filename)
        else:
            raise ValueError(f"Unsupported document format: {ext}. Only PDF and DOCX are supported.")

    @staticmethod
    def _extract_pdf(file_bytes: bytes, filename: str) -> DocumentExtractionResult:
        try:
            import pymupdf
        except ImportError:
            raise ImportError("PyMuPDF is not installed. Please install it with 'pip install PyMuPDF'.")

        doc = pymupdf.open(stream=file_bytes, filetype="pdf")
        blocks: List[ExtractedBlock] = []
        current_section = "General"
        full_text_parts: List[str] = []

        total_pages = len(doc)
        for page_idx in range(total_pages):
            page = doc[page_idx]
            page_num = page_idx + 1

            # Extract text blocks with layout info
            page_blocks = page.get_text("blocks")  # (x0, y0, x1, y1, "text", block_no, block_type)
            for b in page_blocks:
                raw_text = b[4].strip()
                if not raw_text:
                    continue

                # Heuristic to detect headings: short lines, uppercase, or numbered like "1.2 Objective"
                lines = raw_text.split("\n")
                first_line = lines[0].strip()

                is_heading = False
                if len(first_line) < 100 and (
                    re.match(r"^(Section\s+\d+|[0-9]+(\.[0-9]+)*\s+[A-Z]|POLICY\s+|ARTICLE\s+)", first_line, re.IGNORECASE)
                    or (first_line.isupper() and len(first_line) > 3)
                ):
                    is_heading = True
                    current_section = first_line

                block_type = "heading" if is_heading else "paragraph"

                blocks.append(
                    ExtractedBlock(
                        page_number=page_num,
                        section_title=current_section,
                        text=raw_text,
                        block_type=block_type,
                    )
                )
                full_text_parts.append(raw_text)

        doc.close()
        return DocumentExtractionResult(
            filename=filename,
            total_pages=total_pages,
            blocks=blocks,
            full_text="\n\n".join(full_text_parts),
        )

    @staticmethod
    def _extract_docx(file_bytes: bytes, filename: str) -> DocumentExtractionResult:
        try:
            import docx
        except ImportError:
            raise ImportError("python-docx is not installed. Please install it with 'pip install python-docx'.")

        file_stream = io.BytesIO(file_bytes)
        doc = docx.Document(file_stream)
        blocks: List[ExtractedBlock] = []
        current_section = "General"
        full_text_parts: List[str] = []

        # In docx, page numbers are approximated based on paragraph count & page breaks
        current_page = 1
        para_in_page = 0

        for para in doc.paragraphs:
            text = para.text.strip()
            if not text:
                continue

            # Check style for headings
            style_name = para.style.name.lower() if para.style else ""
            is_heading = "heading" in style_name or re.match(r"^[0-9]+(\.[0-9]+)*\s+[A-Z]", text)

            if is_heading:
                current_section = text
                block_type = "heading"
            else:
                block_type = "paragraph"

            # Check for page break in runs
            has_page_break = any(
                "lastRenderedPageBreak" in run._r.xml or "w:br" in run._r.xml and 'type="page"' in run._r.xml
                for run in para.runs
            )

            if has_page_break or para_in_page > 8:
                current_page += 1
                para_in_page = 0
            else:
                para_in_page += 1

            blocks.append(
                ExtractedBlock(
                    page_number=current_page,
                    section_title=current_section,
                    text=text,
                    block_type=block_type,
                )
            )
            full_text_parts.append(text)

        # Also extract tables from docx
        for table in doc.tables:
            table_rows = []
            for row in table.rows:
                row_cells = [cell.text.strip().replace("\n", " ") for cell in row.cells]
                if any(row_cells):
                    table_rows.append(" | ".join(row_cells))
            if table_rows:
                table_text = "\n".join(table_rows)
                blocks.append(
                    ExtractedBlock(
                        page_number=current_page,
                        section_title=f"{current_section} (Table)",
                        text=table_text,
                        block_type="table",
                    )
                )
                full_text_parts.append(table_text)

        return DocumentExtractionResult(
            filename=filename,
            total_pages=max(1, current_page),
            blocks=blocks,
            full_text="\n\n".join(full_text_parts),
        )

    @staticmethod
    def _extract_plaintext(file_bytes: bytes, filename: str) -> DocumentExtractionResult:
        text = file_bytes.decode("utf-8", errors="replace").strip()
        lines = text.split("\n")
        blocks: List[ExtractedBlock] = []
        current_section = "General"

        for line in lines:
            line_str = line.strip()
            if not line_str:
                continue
            if line_str.startswith("#"):
                current_section = line_str.lstrip("#").strip()
                blocks.append(ExtractedBlock(page_number=1, section_title=current_section, text=line_str, block_type="heading"))
            else:
                blocks.append(ExtractedBlock(page_number=1, section_title=current_section, text=line_str, block_type="paragraph"))

        return DocumentExtractionResult(
            filename=filename,
            total_pages=1,
            blocks=blocks,
            full_text=text,
        )
