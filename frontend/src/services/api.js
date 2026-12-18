import { edgeOrchestrator } from './edgeOrchestrator';

const API_BASE = import.meta.env.VITE_API_BASE || '';

let backendMode = 'detecting'; // 'live' | 'edge'

async function detectBackend() {
  if (backendMode !== 'detecting') return backendMode === 'live';

  // On GitHub Pages (*.github.io) without an explicit VITE_API_BASE, run directly in Edge Demo Mode
  if (!API_BASE && window.location.hostname.endsWith('github.io')) {
    backendMode = 'edge';
    return false;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1400);
    const res = await fetch(`${API_BASE}/api/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      backendMode = 'live';
      return true;
    }
  } catch {
    // Fall back seamlessly to browser-embedded 4-agent engine
  }
  backendMode = 'edge';
  return false;
}

export async function fetchState() {
  const hasBackend = await detectBackend();
  if (!hasBackend) return edgeOrchestrator.getSnapshot();
  const res = await fetch(`${API_BASE}/api/state`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function injectScenario(scenario, machineId = null) {
  const hasBackend = await detectBackend();
  if (!hasBackend) return edgeOrchestrator.injectScenario(scenario);
  const res = await fetch(`${API_BASE}/api/scenarios/inject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenario, machine_id: machineId }),
  });
  if (!res.ok) throw new Error(`Failed to inject scenario (${res.status})`);
  return res.json();
}

export async function decideApproval(proposalId, approved, operatorNote = '') {
  const hasBackend = await detectBackend();
  if (!hasBackend) return edgeOrchestrator.decideApproval(proposalId, approved, operatorNote);
  const res = await fetch(`${API_BASE}/api/approvals/${proposalId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ approved, operator_note: operatorNote || null }),
  });
  if (!res.ok) throw new Error(`Failed to submit approval (${res.status})`);
  return res.json();
}

export async function restoreMachine(machineId) {
  const hasBackend = await detectBackend();
  if (!hasBackend) return edgeOrchestrator.restoreMachine(machineId);
  const res = await fetch(`${API_BASE}/api/machines/${machineId}/restore`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`Failed to restore machine (${res.status})`);
  return res.json();
}

export async function toggleSimulation() {
  const hasBackend = await detectBackend();
  if (!hasBackend) return edgeOrchestrator.toggleSim();
  const res = await fetch(`${API_BASE}/api/simulation/toggle`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to toggle simulation');
  return res.json();
}

export async function resetSimulation() {
  const hasBackend = await detectBackend();
  if (!hasBackend) {
    edgeOrchestrator.reset();
    return { status: 'reset' };
  }
  const res = await fetch(`${API_BASE}/api/simulation/reset`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to reset simulation');
  return res.json();
}

export function createLiveSocket(onMessage, onStatusChange) {
  let activeCleanup = () => {};
  let cancelled = false;

  detectBackend().then((hasBackend) => {
    if (cancelled) return;

    if (!hasBackend) {
      onStatusChange('connected');
      activeCleanup = edgeOrchestrator.subscribe((snap) => onMessage(snap));
      return;
    }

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
      ws.onopen = () => onStatusChange('connected');
      ws.onmessage = (event) => {
        try {
          onMessage(JSON.parse(event.data));
        } catch {
          // ignore malformed packets
        }
      };
      ws.onerror = () => onStatusChange('reconnecting');
      ws.onclose = () => {
        if (!closedByClient) {
          onStatusChange('reconnecting');
          retryTimer = setTimeout(connect, 2000);
        }
      };
    };

    connect();
    activeCleanup = () => {
      closedByClient = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (ws) ws.close();
    };
  });

  return () => {
    cancelled = true;
    activeCleanup();
  };
}
