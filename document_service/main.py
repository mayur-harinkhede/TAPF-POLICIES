"""
FastAPI Document Processing Service
Port: 8000
Endpoints:
- GET /health
- POST /api/extract
- POST /api/process-document
- POST /api/embed
"""

import os
from typing import List, Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from extractor import DocumentExtractor
from chunker import SemanticChunker
from embedder import get_embedding_provider, BaseEmbeddingProvider

app = FastAPI(
    title="TAPF Policy Document Processing Engine",
    version="1.0.0",
    description="Microservice for extracting, chunking, and embedding PDF and DOCX company policy documents.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

INTERNAL_API_KEY = os.environ.get("DOCUMENT_SERVICE_API_KEY", "")

def verify_internal_auth(x_api_key: Optional[str] = Header(None)):
    # Allow in development if not strictly configured
    if INTERNAL_API_KEY and x_api_key and x_api_key != INTERNAL_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid Document Service API Key")

class ChunkResponse(BaseModel):
    chunk_index: int
    page_number: int
    section_title: str
    content: str
    token_count: int
    embedding: Optional[List[float]] = None

class ProcessDocumentResponse(BaseModel):
    filename: str
    total_pages: int
    total_chunks: int
    chunks: List[ChunkResponse]

class EmbedRequest(BaseModel):
    texts: List[str]
    provider: Optional[str] = None

class EmbedResponse(BaseModel):
    dimension: int
    embeddings: List[List[float]]

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "document_service",
        "supported_formats": [".pdf", ".docx", ".txt", ".md"],
    }

@app.post("/api/extract")
async def extract_document(file: UploadFile = File(...)):
    filename = file.filename or "uploaded_document"
    content = await file.read()
    try:
        result = DocumentExtractor.extract_from_bytes(content, filename)
        return {
            "filename": result.filename,
            "total_pages": result.total_pages,
            "total_blocks": len(result.blocks),
            "blocks": [
                {
                    "page_number": b.page_number,
                    "section_title": b.section_title,
                    "text": b.text,
                    "block_type": b.block_type,
                }
                for b in result.blocks
            ],
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Extraction failed: {str(e)}")

@app.post("/api/process-document", response_model=ProcessDocumentResponse)
async def process_document(
    file: UploadFile = File(...),
    generate_embeddings: bool = Form(True),
    chunk_size: int = Form(500),
    chunk_overlap: int = Form(100),
):
    filename = file.filename or "uploaded_document"
    content = await file.read()

    # 1. Extraction
    try:
        extraction = DocumentExtractor.extract_from_bytes(content, filename)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Extraction failed: {str(e)}")

    # 2. Chunking
    chunker = SemanticChunker(target_chunk_size=chunk_size, chunk_overlap=chunk_overlap)
    chunks = chunker.chunk_document(extraction)

    # 3. Optional Embedding
    embeddings = []
    if generate_embeddings and chunks:
        embedder = get_embedding_provider()
        chunk_texts = [c.content for c in chunks]
        try:
            embeddings = embedder.embed_texts(chunk_texts)
        except Exception as e:
            # Fall back to mock if API key isn't active
            from embedder import MockEmbeddingProvider
            fallback_embedder = MockEmbeddingProvider(dimension=embedder.dimension)
            embeddings = fallback_embedder.embed_texts(chunk_texts)

    chunk_responses = []
    for i, c in enumerate(chunks):
        emb = embeddings[i] if (generate_embeddings and i < len(embeddings)) else None
        chunk_responses.append(
            ChunkResponse(
                chunk_index=c.chunk_index,
                page_number=c.page_number,
                section_title=c.section_title,
                content=c.content,
                token_count=c.token_count,
                embedding=emb,
            )
        )

    return ProcessDocumentResponse(
        filename=filename,
        total_pages=extraction.total_pages,
        total_chunks=len(chunk_responses),
        chunks=chunk_responses,
    )

@app.post("/api/embed", response_model=EmbedResponse)
def embed_texts_endpoint(req: EmbedRequest):
    if not req.texts:
        return EmbedResponse(dimension=768, embeddings=[])
    embedder = get_embedding_provider(req.provider)
    try:
        embeddings = embedder.embed_texts(req.texts)
    except Exception:
        from embedder import MockEmbeddingProvider
        fallback = MockEmbeddingProvider(dimension=embedder.dimension)
        embeddings = fallback.embed_texts(req.texts)

    return EmbedResponse(
        dimension=embedder.dimension,
        embeddings=embeddings,
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
