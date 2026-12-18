from __future__ import annotations

import uuid
from collections import deque
from typing import Any, Awaitable, Callable, Deque, Dict, List

from app.models import AgentMessage

Listener = Callable[[AgentMessage], Awaitable[None]]


class AgentEventBus:
    """Asynchronous publish/subscribe message bus connecting all specialized agents."""

    def __init__(self, max_history: int = 200) -> None:
        self._history: Deque[AgentMessage] = deque(maxlen=max_history)
        self._listeners: List[Listener] = []

    def subscribe(self, listener: Listener) -> None:
        self._listeners.append(listener)

    async def publish(
        self,
        correlation_id: str,
        sender: str,
        recipient: str,
        event_type: str,
        summary: str,
        nvidia_component: str,
        payload: Dict[str, Any] | None = None,
        confidence: float = 0.94,
    ) -> AgentMessage:
        msg = AgentMessage(
            message_id=f"MSG-{uuid.uuid4().hex[:8].upper()}",
            correlation_id=correlation_id,
            sender=sender,
            recipient=recipient,
            event_type=event_type,
            summary=summary,
            payload=payload or {},
            confidence=confidence,
            nvidia_component=nvidia_component,
        )
        self._history.appendleft(msg)
        for listener in list(self._listeners):
            try:
                await listener(msg)
            except Exception:
                pass
        return msg

    def recent_messages(self, limit: int = 60) -> List[AgentMessage]:
        return list(self._history)[:limit]

    def clear(self) -> None:
        self._history.clear()


class BaseAgent:
    """Common interface for all OmniForge AI specialized factory agents."""

    name: str = "BaseAgent"
    nvidia_component: str = "NVIDIA NeMo Agent Toolkit"

    def __init__(self, bus: AgentEventBus) -> None:
        self.bus = bus
