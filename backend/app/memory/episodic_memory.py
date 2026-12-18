from __future__ import annotations

import uuid
from collections import defaultdict, deque
from typing import Deque, Dict, List

from app.models import MemoryEntry, RiskSeverity


class EpisodicMemoryStore:
    """Maintains per-asset contextual history and cross-incident learning memory.

    Enables the Predictive Intelligence and Decision-Making agents to detect recurring
    failure patterns (e.g., repeat overheating on CNC-01 within the same shift) and
    escalate recommendations accordingly.
    """

    def __init__(self, max_entries_per_machine: int = 25) -> None:
        self._by_machine: Dict[str, Deque[MemoryEntry]] = defaultdict(
            lambda: deque(maxlen=max_entries_per_machine)
        )
        self._all_entries: Deque[MemoryEntry] = deque(maxlen=150)

    def record(
        self,
        machine_id: str,
        incident_id: str,
        failure_mode: str,
        action_taken: str,
        outcome: str,
        severity: RiskSeverity,
    ) -> MemoryEntry:
        entry = MemoryEntry(
            memory_id=f"MEM-{uuid.uuid4().hex[:8].upper()}",
            machine_id=machine_id,
            incident_id=incident_id,
            failure_mode=failure_mode,
            action_taken=action_taken,
            outcome=outcome,
            severity=severity,
        )
        self._by_machine[machine_id].appendleft(entry)
        self._all_entries.appendleft(entry)
        return entry

    def recall_for_machine(self, machine_id: str, limit: int = 5) -> List[MemoryEntry]:
        return list(self._by_machine.get(machine_id, []))[:limit]

    def count_similar_incidents(self, machine_id: str, failure_mode: str) -> int:
        return sum(
            1
            for entry in self._by_machine.get(machine_id, [])
            if entry.failure_mode == failure_mode
        )

    def recent_global(self, limit: int = 20) -> List[MemoryEntry]:
        return list(self._all_entries)[:limit]

    def clear(self) -> None:
        self._by_machine.clear()
        self._all_entries.clear()


episodic_memory = EpisodicMemoryStore()
