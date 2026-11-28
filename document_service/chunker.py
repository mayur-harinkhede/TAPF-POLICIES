"""
Document Chunker Module
Splits extracted document blocks into coherent semantic chunks.
Preserves page numbers, section titles, and attaches verifiable metadata.
"""

from dataclasses import dataclass
from typing import List, Dict, Any
from extractor import ExtractedBlock, DocumentExtractionResult
import re

@dataclass
class DocumentChunk:
    chunk_index: int
    page_number: int
    section_title: str
    content: str
    token_count: int
    metadata: Dict[str, Any]

class SemanticChunker:
    def __init__(self, target_chunk_size: int = 500, chunk_overlap: int = 100):
        self.target_chunk_size = target_chunk_size
        self.chunk_overlap = chunk_overlap

    @staticmethod
    def estimate_tokens(text: str) -> int:
        words = len(text.split())
        return max(1, int(words * 1.3))

    def chunk_document(self, extraction: DocumentExtractionResult) -> List[DocumentChunk]:
        chunks: List[DocumentChunk] = []
        chunk_idx = 0

        current_section = "General"
        current_page = 1
        current_text_parts: List[str] = []
        current_tokens = 0

        for block in extraction.blocks:
            block_tokens = self.estimate_tokens(block.text)

            # Rule 1: Never merge content across different pages in a single chunk
            # Rule 2: If section changed and we have accumulated enough text, flush chunk
            page_changed = (block.page_number != current_page and current_text_parts)
            section_changed = (block.section_title != current_section and current_tokens >= 80)

            if page_changed or section_changed:
                if current_text_parts:
                    content = "\n\n".join(current_text_parts).strip()
                    chunks.append(
                        DocumentChunk(
                            chunk_index=chunk_idx,
                            page_number=current_page,
                            section_title=current_section,
                            content=content,
                            token_count=current_tokens,
                            metadata={
                                "filename": extraction.filename,
                                "section": current_section,
                                "page": current_page,
                            },
                        )
                    )
                    chunk_idx += 1
                    current_text_parts = []
                    current_tokens = 0

            current_section = block.section_title
            current_page = block.page_number

            # If a single block is huge, split it by paragraphs or sentences
            if block_tokens > self.target_chunk_size:
                sentences = re.split(r"(?<=[.!?])\s+", block.text)
                for sentence in sentences:
                    s_tokens = self.estimate_tokens(sentence)
                    if current_tokens + s_tokens > self.target_chunk_size:
                        if current_text_parts:
                            content = "\n\n".join(current_text_parts).strip()
                            chunks.append(
                                DocumentChunk(
                                    chunk_index=chunk_idx,
                                    page_number=current_page,
                                    section_title=current_section,
                                    content=content,
                                    token_count=current_tokens,
                                    metadata={
                                        "filename": extraction.filename,
                                        "section": current_section,
                                        "page": current_page,
                                    },
                                )
                            )
                            chunk_idx += 1
                            if len(current_text_parts) > 1:
                                current_text_parts = [current_text_parts[-1], sentence]
                                current_tokens = self.estimate_tokens(current_text_parts[0]) + s_tokens
                            else:
                                current_text_parts = [sentence]
                                current_tokens = s_tokens
                        else:
                            current_text_parts = [sentence]
                            current_tokens = s_tokens
                    else:
                        current_text_parts.append(sentence)
                        current_tokens += s_tokens
            else:
                if current_tokens + block_tokens > self.target_chunk_size:
                    # Flush current chunk
                    content = "\n\n".join(current_text_parts).strip()
                    chunks.append(
                        DocumentChunk(
                            chunk_index=chunk_idx,
                            page_number=current_page,
                            section_title=current_section,
                            content=content,
                            token_count=current_tokens,
                            metadata={
                                "filename": extraction.filename,
                                "section": current_section,
                                "page": current_page,
                            },
                        )
                    )
                    chunk_idx += 1
                    current_text_parts = [block.text]
                    current_tokens = block_tokens
                else:
                    current_text_parts.append(block.text)
                    current_tokens += block_tokens

        # Flush any remaining text
        if current_text_parts:
            content = "\n\n".join(current_text_parts).strip()
            chunks.append(
                DocumentChunk(
                    chunk_index=chunk_idx,
                    page_number=current_page,
                    section_title=current_section,
                    content=content,
                    token_count=current_tokens,
                    metadata={
                        "filename": extraction.filename,
                        "section": current_section,
                        "page": current_page,
                    },
                )
            )

        return chunks
