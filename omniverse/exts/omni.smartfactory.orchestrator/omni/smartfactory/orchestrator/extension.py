"""NVIDIA Omniverse Kit Extension: OmniForge AI Smart Factory Digital Twin Bridge.

Install this extension folder into Omniverse USD Composer or Isaac Sim via:
  Window -> Extensions -> Gear Icon -> Add Extension Search Path -> `<repo>/omniverse/exts`

Once enabled, the extension polls the OmniForge FastAPI backend (`/api/state`) and
updates OpenUSD prim custom attributes (`factory:status`, `factory:temperatureC`,
`factory:activeAction`) and `primvars:displayColor` live on the active USD Stage.
"""

from __future__ import annotations

import asyncio
import json
import urllib.request
from typing import Any, Dict

try:
    import omni.ext
    import omni.usd
    from pxr import Gf, Sdf, Usd, Vt

    OMNIVERSE_AVAILABLE = True
except ImportError:
    OMNIVERSE_AVAILABLE = False


STATUS_RGB = {
    "HEALTHY": (0.06, 0.78, 0.45),
    "WARNING": (0.96, 0.65, 0.08),
    "CRITICAL": (0.95, 0.16, 0.22),
    "DERATED": (0.05, 0.68, 0.92),
    "MAINTENANCE": (0.62, 0.38, 0.95),
    "STOPPED": (0.45, 0.52, 0.62),
}


class SmartFactoryOrchestratorExtension(
    omni.ext.IExt if OMNIVERSE_AVAILABLE else object
):
    """Bridges the Agentic AI Orchestration backend into an active Omniverse OpenUSD Stage."""

    BACKEND_URL = "http://127.0.0.1:8000/api/state"
    POLL_INTERVAL_SEC = 1.5

    def __init__(self) -> None:
        self._task: asyncio.Task | None = None
        self._running = False

    def on_startup(self, _ext_id: str) -> None:
        self._running = True
        self._task = asyncio.ensure_future(self._sync_loop())

    def on_shutdown(self) -> None:
        self._running = False
        if self._task:
            self._task.cancel()

    async def _sync_loop(self) -> None:
        while self._running:
            try:
                snapshot = await asyncio.to_thread(self._fetch_snapshot)
                if snapshot and OMNIVERSE_AVAILABLE:
                    self._apply_to_usd_stage(snapshot)
            except Exception as exc:
                print(f"[omni.smartfactory.orchestrator] Sync warning: {exc}")
            await asyncio.sleep(self.POLL_INTERVAL_SEC)

    def _fetch_snapshot(self) -> Dict[str, Any]:
        with urllib.request.urlopen(self.BACKEND_URL, timeout=3.0) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def _apply_to_usd_stage(self, snapshot: Dict[str, Any]) -> None:
        ctx = omni.usd.get_context()
        stage: Usd.Stage | None = ctx.get_stage()
        if stage is None:
            return

        for machine in snapshot.get("machines", []):
            prim = stage.GetPrimAtPath(machine["usd_prim_path"])
            if not prim.IsValid():
                continue

            status = machine.get("status", "HEALTHY")
            rgb = STATUS_RGB.get(status, (0.5, 0.5, 0.5))

            self._set_custom_attr(prim, "factory:status", Sdf.ValueTypeNames.String, status)
            self._set_custom_attr(
                prim, "factory:temperatureC", Sdf.ValueTypeNames.Float, float(machine["temperature_c"])
            )
            self._set_custom_attr(
                prim, "factory:vibrationMms", Sdf.ValueTypeNames.Float, float(machine["vibration_mms"])
            )
            self._set_custom_attr(
                prim, "factory:healthScore", Sdf.ValueTypeNames.Float, float(machine["health_score"])
            )
            self._set_custom_attr(
                prim,
                "factory:activeAction",
                Sdf.ValueTypeNames.String,
                str(machine.get("active_action") or "NOMINAL_OPERATION"),
            )

            color_attr = prim.GetAttribute("primvars:displayColor")
            if not color_attr:
                color_attr = prim.CreateAttribute(
                    "primvars:displayColor", Sdf.ValueTypeNames.Color3fArray
                )
            color_attr.Set(Vt.Vec3fArray([Gf.Vec3f(*rgb)]))

    @staticmethod
    def _set_custom_attr(prim: Any, name: str, value_type: Any, value: Any) -> None:
        attr = prim.GetAttribute(name)
        if not attr:
            attr = prim.CreateAttribute(name, value_type, custom=True)
        attr.Set(value)
