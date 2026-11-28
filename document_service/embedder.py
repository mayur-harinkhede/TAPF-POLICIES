"""
Embedding Provider Abstraction Module
Supports:
1. Google Gemini (text-embedding-004, 768 dimensions) - Default & Free Tier compatible
2. OpenAI (text-embedding-3-small, 1536 dimensions)
3. Mock/Offline Embedder (Deterministic hash-based vector for local testing and CI)
"""

import os
from abc import ABC, abstractmethod
from typing import List
import numpy as np

class BaseEmbeddingProvider(ABC):
    @abstractmethod
    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        pass

    @abstractmethod
    def embed_query(self, query: str) -> List[float]:
        pass

    @property
    @abstractmethod
    def dimension(self) -> int:
        pass


class GeminiEmbeddingProvider(BaseEmbeddingProvider):
    def __init__(self, api_key: str = None, model: str = "text-embedding-004"):
        self.api_key = api_key or os.environ.get("GEMINI_API_KEY", "")
        self.model = model
        self._dim = 768

    @property
    def dimension(self) -> int:
        return self._dim

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        if not self.api_key:
            raise ValueError("GEMINI_API_KEY is not configured.")

        try:
            # Use google-genai or google.generativeai if available
            from google import genai
            client = genai.Client(api_key=self.api_key)
            results = []
            # Batch in chunks of 50 to avoid API payload limits
            batch_size = 50
            for i in range(0, len(texts), batch_size):
                batch = texts[i : i + batch_size]
                response = client.models.embed_content(
                    model=self.model,
                    contents=batch,
                )
                for emb in response.embeddings:
                    results.append(emb.values)
            return results
        except ImportError:
            # Fallback to direct HTTP request if google-genai package is not yet installed
            import httpx
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:batchEmbedContents?key={self.api_key}"
            requests_payload = [{"model": f"models/{self.model}", "text": t} for t in texts]
            with httpx.Client(timeout=30.0) as client:
                res = client.post(url, json={"requests": requests_payload})
                res.raise_for_status()
                data = res.json()
                return [item["values"] for item in data["embeddings"]]

    def embed_query(self, query: str) -> List[float]:
        return self.embed_texts([query])[0]


class OpenAIEmbeddingProvider(BaseEmbeddingProvider):
    def __init__(self, api_key: str = None, model: str = "text-embedding-3-small"):
        self.api_key = api_key or os.environ.get("OPENAI_API_KEY", "")
        self.model = model
        self._dim = 1536

    @property
    def dimension(self) -> int:
        return self._dim

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        if not self.api_key:
            raise ValueError("OPENAI_API_KEY is not configured.")

        import httpx
        url = "https://api.openai.com/v1/embeddings"
        headers = {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}
        with httpx.Client(timeout=30.0) as client:
            res = client.post(url, json={"input": texts, "model": self.model}, headers=headers)
            res.raise_for_status()
            data = res.json()
            return [item["embedding"] for item in data["data"]]

    def embed_query(self, query: str) -> List[float]:
        return self.embed_texts([query])[0]


class MockEmbeddingProvider(BaseEmbeddingProvider):
    """
    Deterministic pseudo-embedding for testing and offline environments.
    Uses SHA-256 hash seeds to generate normalized unit vectors.
    """
    def __init__(self, dimension: int = 768):
        self._dim = dimension

    @property
    def dimension(self) -> int:
        return self._dim

    def _hash_vector(self, text: str) -> List[float]:
        import hashlib
        h = hashlib.sha256(text.encode("utf-8")).digest()
        # Seed pseudo-random generator deterministically with first 8 bytes
        seed = int.from_bytes(h[:8], byteorder="big")
        rng = np.random.default_rng(seed)
        vec = rng.standard_normal(self._dim)
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec.tolist()

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        return [self._hash_vector(t) for t in texts]

    def embed_query(self, query: str) -> List[float]:
        return self._hash_vector(query)


def get_embedding_provider(provider_type: str = None) -> BaseEmbeddingProvider:
    provider = (provider_type or os.environ.get("AI_PROVIDER", "gemini")).lower()
    gemini_key = os.environ.get("GEMINI_API_KEY")
    openai_key = os.environ.get("OPENAI_API_KEY")

    if provider == "gemini" and gemini_key:
        return GeminiEmbeddingProvider(api_key=gemini_key)
    elif provider == "openai" and openai_key:
        return OpenAIEmbeddingProvider(api_key=openai_key)
    else:
        # Default to mock/offline provider when no API key is supplied
        return MockEmbeddingProvider(dimension=768)
