from __future__ import annotations

import math
from collections import Counter
from typing import Dict, List, Optional, Tuple

from app.knowledge.documents import INDUSTRIAL_KNOWLEDGE_DOCS
from app.models import KnowledgeCitation
from app.nvidia.embeddings import embedding_client


class RAGEngine:
    """Hybrid Vector RAG Engine backed by NVIDIA NeMo Retriever Embeddings (NV-EmbedQA)
    with automatic local TF-IDF cosine similarity fallback for zero-config operation.
    """

    def __init__(self) -> None:
        self.docs = INDUSTRIAL_KNOWLEDGE_DOCS
        self._doc_vectors: Optional[List[List[float]]] = None
        self._provider: str = "local-tfidf-vector-fallback"
        self._doc_tokens: List[Counter[str]] = []
        self._idf: Dict[str, float] = {}
        self._build_local_index()

    def _build_local_index(self) -> None:
        self._doc_tokens = [
            embedding_client.tokenize(f"{d['title']} {d['category']} {d['content']}")
            for d in self.docs
        ]
        n_docs = len(self.docs)
        df: Counter[str] = Counter()
        for tokens in self._doc_tokens:
            for term in tokens:
                df[term] += 1
        self._idf = {
            term: math.log((n_docs + 1) / (count + 1)) + 1.0
            for term, count in df.items()
        }

    async def _ensure_nvidia_index(self) -> None:
        if self._doc_vectors is not None or not embedding_client.is_live:
            return
        corpus = [f"{d['title']}. {d['content']}" for d in self.docs]
        vectors, provider = await embedding_client.embed_texts(
            corpus, input_type="passage"
        )
        if vectors is not None:
            self._doc_vectors = vectors
            self._provider = provider

    async def retrieve(
        self, query: str, top_k: int = 3
    ) -> Tuple[List[KnowledgeCitation], str]:
        await self._ensure_nvidia_index()

        if self._doc_vectors is not None and embedding_client.is_live:
            q_vecs, provider = await embedding_client.embed_texts(
                [query], input_type="query"
            )
            if q_vecs is not None:
                q_vec = q_vecs[0]
                scored = [
                    (
                        embedding_client.cosine_similarity(q_vec, d_vec),
                        doc,
                    )
                    for d_vec, doc in zip(self._doc_vectors, self.docs)
                ]
                scored.sort(key=lambda x: x[0], reverse=True)
                citations = [
                    KnowledgeCitation(
                        doc_id=doc["doc_id"],
                        title=doc["title"],
                        category=doc["category"],
                        snippet=doc["content"],
                        similarity_score=round(max(score, 0.0), 3),
                    )
                    for score, doc in scored[:top_k]
                ]
                return citations, provider

        # Local deterministic TF-IDF vector cosine similarity fallback
        q_tokens = embedding_client.tokenize(query)
        scored_local = [
            (
                embedding_client.sparse_cosine(q_tokens, d_tok, self._idf),
                doc,
            )
            for d_tok, doc in zip(self._doc_tokens, self.docs)
        ]
        scored_local.sort(key=lambda x: x[0], reverse=True)
        citations = [
            KnowledgeCitation(
                doc_id=doc["doc_id"],
                title=doc["title"],
                category=doc["category"],
                snippet=doc["content"],
                similarity_score=round(min(max(score * 1.45, 0.12), 0.99), 3),
            )
            for score, doc in scored_local[:top_k]
        ]
        return citations, "local-tfidf-vector-fallback"


rag_engine = RAGEngine()
