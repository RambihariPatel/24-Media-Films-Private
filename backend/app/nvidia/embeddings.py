from __future__ import annotations

import logging
import math
import re
from collections import Counter
from typing import Dict, List, Tuple
import httpx

from app.config import settings

logger = logging.getLogger(__name__)

TOKEN_RE = re.compile(r"[a-z0-9_]+")


class NvidiaEmbeddingClient:
    """NVIDIA NeMo Retriever / NV-EmbedQA client with local TF-IDF cosine fallback."""

    def __init__(self) -> None:
        self.base_url = settings.nvidia_nim_base_url
        self.model = settings.nvidia_embedding_model
        self.api_key = settings.nvidia_api_key

    @property
    def is_live(self) -> bool:
        return bool(self.api_key)

    async def embed_texts(
        self, texts: List[str], input_type: str = "query"
    ) -> Tuple[List[List[float]] | None, str]:
        if not self.is_live:
            return None, "local-tfidf-vector-fallback"

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.model,
            "input": texts,
            "input_type": input_type,
            "encoding_format": "float",
            "truncate": "END",
        }
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    f"{self.base_url}/embeddings",
                    headers=headers,
                    json=payload,
                )
                resp.raise_for_status()
                data = resp.json()
                vectors = [item["embedding"] for item in data["data"]]
                return vectors, f"nvidia-nim:{self.model}"
        except Exception as exc:
            logger.warning("NVIDIA Embedding API failed (%s); using local vectors.", exc)
            return None, "local-tfidf-vector-fallback"

    @staticmethod
    def cosine_similarity(v1: List[float], v2: List[float]) -> float:
        dot = sum(a * b for a, b in zip(v1, v2))
        n1 = math.sqrt(sum(a * a for a in v1))
        n2 = math.sqrt(sum(b * b for b in v2))
        if n1 == 0.0 or n2 == 0.0:
            return 0.0
        return dot / (n1 * n2)

    @staticmethod
    def tokenize(text: str) -> Counter[str]:
        tokens = TOKEN_RE.findall(text.lower())
        return Counter(tokens)

    @staticmethod
    def sparse_cosine(c1: Counter[str], c2: Counter[str], idf: Dict[str, float]) -> float:
        common = set(c1.keys()) & set(c2.keys())
        if not common:
            return 0.0
        dot = sum((c1[t] * idf.get(t, 1.0)) * (c2[t] * idf.get(t, 1.0)) for t in common)
        n1 = math.sqrt(sum((v * idf.get(t, 1.0)) ** 2 for t, v in c1.items()))
        n2 = math.sqrt(sum((v * idf.get(t, 1.0)) ** 2 for t, v in c2.items()))
        if n1 == 0.0 or n2 == 0.0:
            return 0.0
        return dot / (n1 * n2)


embedding_client = NvidiaEmbeddingClient()
