from __future__ import annotations

import json
import logging
from typing import Any, Dict, Optional, Tuple
import httpx

from app.config import settings

logger = logging.getLogger(__name__)


class NvidiaNIMClient:
    """Client for NVIDIA NIM (Nemotron) chat completions with graceful offline fallback.

    Connects to NVIDIA NIM OpenAI-compatible REST API (`https://integrate.api.nvidia.com/v1`)
    when `NVIDIA_API_KEY` is configured. Automatically falls back to deterministic
    domain-grounded reasoning if no key is provided or if the remote API is unreachable.
    """

    def __init__(self) -> None:
        self.base_url = settings.nvidia_nim_base_url
        self.model = settings.nvidia_nemotron_model
        self.api_key = settings.nvidia_api_key

    @property
    def is_live(self) -> bool:
        return bool(self.api_key)

    async def reason(
        self,
        system_prompt: str,
        user_prompt: str,
        fallback_response: Dict[str, Any],
        temperature: float = 0.2,
        max_tokens: int = 450,
    ) -> Tuple[Dict[str, Any], str]:
        """Request structured JSON reasoning from NVIDIA NIM Nemotron or return fallback."""
        if not self.is_live:
            return fallback_response, "local-nemotron-simulator"

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
        }

        try:
            async with httpx.AsyncClient(timeout=18.0) as client:
                resp = await client.post(
                    f"{self.base_url}/chat/completions",
                    headers=headers,
                    json=payload,
                )
                resp.raise_for_status()
                data = resp.json()
                content = data["choices"][0]["message"]["content"].strip()
                parsed = self._extract_json(content)
                if parsed is not None:
                    merged = {**fallback_response, **parsed}
                    return merged, f"nvidia-nim:{self.model}"
                # If Nemotron returned rich prose instead of strict JSON, enrich reasoning field
                enriched = {**fallback_response, "reasoning": content[:600]}
                return enriched, f"nvidia-nim:{self.model}"
        except Exception as exc:
            logger.warning("NVIDIA NIM call failed (%s); falling back locally.", exc)
            return fallback_response, "local-nemotron-simulator (fallback)"

    @staticmethod
    def _extract_json(text: str) -> Optional[Dict[str, Any]]:
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            pass
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end > start:
            try:
                return json.loads(text[start : end + 1])
            except json.JSONDecodeError:
                return None
        return None


nim_client = NvidiaNIMClient()
