"""
FastAPI Document Processing Service
Port: 8000
Endpoints:
- GET /health
- POST /api/extract
- POST /api/process-document
- POST /api/embed
"""

import hmac
import os
from typing import List, Optional
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from extractor import DocumentExtractor
from chunker import SemanticChunker
from embedder import get_embedding_provider

MAX_UPLOAD_BYTES = int(os.environ.get("MAX_UPLOAD_SIZE_MB", "25")) * 1024 * 1024
ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}

app = FastAPI(
    title="TAPF Policy Document Processing Engine",
    version="1.0.0",
    description="Microservice for extracting, chunking, and embedding PDF and DOCX company policy documents.",
)

allowed_origins = [
    o.strip()
    for o in os.environ.get("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-API-Key"],
)

INTERNAL_API_KEY = os.environ.get("DOCUMENT_SERVICE_API_KEY", "")


def verify_internal_auth(x_api_key: Optional[str] = Header(None)):
    # Enforce X-API-Key whenever INTERNAL_API_KEY is configured
    if INTERNAL_API_KEY:
        if not x_api_key or not hmac.compare_digest(x_api_key, INTERNAL_API_KEY):
            raise HTTPException(status_code=401, detail="Invalid or missing Document Service API Key")


async def read_validated_upload(file: UploadFile) -> tuple[str, bytes]:
    filename = os.path.basename(file.filename or "uploaded_document.pdf")
    _, ext = os.path.splitext(filename.lower())
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Unsupported file extension")

    # Read up to MAX_UPLOAD_BYTES + 1 to detect oversized files without OOM
    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Uploaded file exceeds 25 MB limit")

    return filename, content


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
    texts: List[str] = Field(default_factory=list, max_length=200)
    provider: Optional[str] = None


class EmbedResponse(BaseModel):
    dimension: int
    embeddings: List[List[float]]


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "document_service",
        "supported_formats": sorted(ALLOWED_EXTENSIONS),
    }


@app.post("/api/extract", dependencies=[Depends(verify_internal_auth)])
async def extract_document(file: UploadFile = File(...)):
    filename, content = await read_validated_upload(file)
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


@app.post(
    "/api/process-document",
    response_model=ProcessDocumentResponse,
    dependencies=[Depends(verify_internal_auth)],
)
async def process_document(
    file: UploadFile = File(...),
    generate_embeddings: bool = Form(True),
    chunk_size: int = Form(500),
    chunk_overlap: int = Form(100),
):
    filename, content = await read_validated_upload(file)
    safe_chunk_size = max(100, min(chunk_size, 2000))
    safe_overlap = max(0, min(chunk_overlap, safe_chunk_size - 1))

    try:
        extraction = DocumentExtractor.extract_from_bytes(content, filename)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Extraction failed: {str(e)}")

    chunker = SemanticChunker(target_chunk_size=safe_chunk_size, chunk_overlap=safe_overlap)
    chunks = chunker.chunk_document(extraction)

    embeddings = []
    if generate_embeddings and chunks:
        embedder = get_embedding_provider()
        chunk_texts = [c.content for c in chunks]
        try:
            embeddings = embedder.embed_texts(chunk_texts)
        except Exception:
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


@app.post("/api/embed", response_model=EmbedResponse, dependencies=[Depends(verify_internal_auth)])
def embed_texts_endpoint(req: EmbedRequest):
    if not req.texts:
        return EmbedResponse(dimension=768, embeddings=[])
    safe_texts = [t[:5000] for t in req.texts[:200]]
    embedder = get_embedding_provider(req.provider)
    try:
        embeddings = embedder.embed_texts(safe_texts)
    except Exception:
        from embedder import MockEmbeddingProvider
        fallback = MockEmbeddingProvider(dimension=embedder.dimension)
        embeddings = fallback.embed_texts(safe_texts)

    return EmbedResponse(
        dimension=embedder.dimension,
        embeddings=embeddings,
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
