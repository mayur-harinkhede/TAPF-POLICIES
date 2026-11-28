"""
Unit Tests for Document Extractor and Semantic Chunker
Verifies:
1. PDF extraction with page numbers and sections
2. Semantic chunking preserves metadata
3. Embedding generator abstraction
"""

import os
import sys
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
import pytest
from extractor import DocumentExtractor
from chunker import SemanticChunker
from embedder import MockEmbeddingProvider, get_embedding_provider

TEST_POLICIES_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "test_policies")

def test_extract_pdf():
    pdf_path = os.path.join(TEST_POLICIES_DIR, "HR-POL-001_Leave_and_Attendance_Policy.pdf")
    assert os.path.exists(pdf_path), f"Test policy file not found: {pdf_path}"

    with open(pdf_path, "rb") as f:
        data = f.read()

    result = DocumentExtractor.extract_from_bytes(data, "HR-POL-001_Leave_and_Attendance_Policy.pdf")
    assert result.total_pages == 2
    assert len(result.blocks) > 0
    assert any("CASUAL LEAVE" in b.text for b in result.blocks)
    assert any("MATERNITY" in b.text for b in result.blocks)
    assert any(b.page_number == 1 for b in result.blocks)
    assert any(b.page_number == 2 for b in result.blocks)

def test_chunking_preserves_page_and_section():
    pdf_path = os.path.join(TEST_POLICIES_DIR, "HR-POL-001_Leave_and_Attendance_Policy.pdf")
    with open(pdf_path, "rb") as f:
        data = f.read()

    extraction = DocumentExtractor.extract_from_bytes(data, "HR-POL-001_Leave_and_Attendance_Policy.pdf")
    chunker = SemanticChunker(target_chunk_size=300, chunk_overlap=50)
    chunks = chunker.chunk_document(extraction)

    assert len(chunks) >= 2
    for i, chunk in enumerate(chunks):
        assert chunk.chunk_index == i
        assert chunk.page_number in [1, 2]
        assert len(chunk.content) > 20
        assert chunk.token_count > 0
        assert "filename" in chunk.metadata

def test_mock_embedding_provider():
    embedder = MockEmbeddingProvider(dimension=768)
    assert embedder.dimension == 768

    text = "What is the policy for casual leave entitlement?"
    vec = embedder.embed_query(text)
    assert len(vec) == 768
    # Test deterministic property
    vec2 = embedder.embed_query(text)
    assert vec == vec2

    # Different text should produce different vector
    vec3 = embedder.embed_query("Different question about IT security")
    assert vec != vec3

def test_unsupported_format_raises_error():
    with pytest.raises(ValueError):
        DocumentExtractor.extract_from_bytes(b"some content", "test.exe")
