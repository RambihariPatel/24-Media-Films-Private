const API_BASE = import.meta.env.VITE_API_BASE || '';

export async function fetchState() {
  const res = await fetch(`${API_BASE}/api/state`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function injectScenario(scenario, machineId = null) {
  const res = await fetch(`${API_BASE}/api/scenarios/inject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenario, machine_id: machineId }),
  });
  if (!res.ok) throw new Error(`Failed to inject scenario (${res.status})`);
  return res.json();
}

export async function decideApproval(proposalId, approved, operatorNote = '') {
  const res = await fetch(`${API_BASE}/api/approvals/${proposalId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ approved, operator_note: operatorNote || null }),
  });
  if (!res.ok) throw new Error(`Failed to submit approval (${res.status})`);
  return res.json();
}

export async function restoreMachine(machineId) {
  const res = await fetch(`${API_BASE}/api/machines/${machineId}/restore`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`Failed to restore machine (${res.status})`);
  return res.json();
}

export async function toggleSimulation() {
  const res = await fetch(`${API_BASE}/api/simulation/toggle`, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to toggle simulation`);
  return res.json();
}

export async function resetSimulation() {
  const res = await fetch(`${API_BASE}/api/simulation/reset`, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to reset simulation`);
  return res.json();
}

export function createLiveSocket(onMessage, onStatusChange) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = import.meta.env.VITE_WS_HOST || window.location.host;
  const wsUrl = `${protocol}//${host}/ws/live`;

  let ws = null;
  let closedByClient = false;
  let retryTimer = null;

  const connect = () => {
    if (closedByClient) return;
    onStatusChange('connecting');
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      onStatusChange('connected');
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessage(data);
      } catch {
        // ignore malformed packets
      }
    };

    ws.onerror = () => {
      onStatusChange('reconnecting');
    };

    ws.onclose = () => {
      if (!closedByClient) {
        onStatusChange('reconnecting');
        retryTimer = setTimeout(connect, 2000);
      }
    };
  };

  connect();

  return () => {
    closedByClient = true;
    if (retryTimer) clearTimeout(retryTimer);
    if (ws) ws.close();
  };
}
