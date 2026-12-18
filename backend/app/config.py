from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv
from pydantic import BaseModel

ROOT_DIR = Path(__file__).resolve().parents[2]
load_dotenv(ROOT_DIR / ".env")


class Settings(BaseModel):
    nvidia_api_key: str = os.getenv("NVIDIA_API_KEY", "").strip()
    nvidia_nim_base_url: str = os.getenv(
        "NVIDIA_NIM_BASE_URL", "https://integrate.api.nvidia.com/v1"
    ).rstrip("/")
    nvidia_nemotron_model: str = os.getenv(
        "NVIDIA_NEMOTRON_MODEL", "nvidia/llama-3.3-nemotron-super-49b-v1"
    )
    nvidia_embedding_model: str = os.getenv(
        "NVIDIA_EMBEDDING_MODEL", "nvidia/nv-embedqa-e5-v5"
    )
    simulation_tick_seconds: float = float(
        os.getenv("SIMULATION_TICK_SECONDS", "1.5")
    )
    hitl_risk_threshold: str = os.getenv("HITL_RISK_THRESHOLD", "HIGH").upper()
    openusd_live_path: Path = ROOT_DIR / os.getenv(
        "OPENUSD_LIVE_PATH", "omniverse/usd/live_state.usda"
    )

    @property
    def nim_enabled(self) -> bool:
        return bool(self.nvidia_api_key)


settings = Settings()
