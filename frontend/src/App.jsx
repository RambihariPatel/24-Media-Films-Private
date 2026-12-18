import React, { useCallback, useEffect, useState } from 'react';
import ControlBar from './components/ControlBar';
import Factory3DTwin from './components/Factory3DTwin';
import HitlApprovalQueue from './components/HitlApprovalQueue';
import AgentPipelinePanel from './components/AgentPipelinePanel';
import MachineInspector from './components/MachineInspector';
import OpenUSDViewer from './components/OpenUSDViewer';
import {
  createLiveSocket,
  decideApproval,
  fetchState,
  injectScenario,
  resetSimulation,
  restoreMachine,
  toggleSimulation,
} from './services/api';

export default function App() {
  const [snapshot, setSnapshot] = useState(null);
  const [wsStatus, setWsStatus] = useState('connecting');
  const [selectedMachineId, setSelectedMachineId] = useState('CNC-01');
  const [busyScenario, setBusyScenario] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg, tone = 'info') => {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    fetchState()
      .then((data) => setSnapshot(data))
      .catch(() => {});

    const cleanup = createLiveSocket(
      (data) => {
        if (data?.type === 'state_snapshot') {
          setSnapshot(data);
        }
      },
      (status) => setWsStatus(status)
    );
    return cleanup;
  }, []);

  const handleSelectMachine = useCallback((machineId) => {
    setSelectedMachineId(machineId);
  }, []);

  const handleInjectScenario = async (scenarioId) => {
    setBusyScenario(scenarioId);
    try {
      const res = await injectScenario(scenarioId);
      if (res.affected_machines?.length) {
        setSelectedMachineId(res.affected_machines[0]);
      }
      showToast(
        `Injected '${scenarioId}' on ${res.affected_machines.join(', ')} — 4-agent pipeline triggered.`,
        'warn'
      );
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyScenario(null);
    }
  };

  const handleDecideApproval = async (proposalId, approved, note) => {
    try {
      await decideApproval(proposalId, approved, note);
      showToast(
        approved
          ? 'Approved! PLC command executed & OpenUSD Digital Twin synchronized.'
          : 'Action rejected by operator and logged to Episodic Memory.',
        approved ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRestoreMachine = async (machineId) => {
    try {
      await restoreMachine(machineId);
      showToast(`${machineId} restored to nominal operating state.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleSim = async () => {
    try {
      await toggleSimulation();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleResetSim = async () => {
    try {
      await resetSimulation();
      showToast('Smart Factory Digital Twin & Agent Memory reset.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const machines = snapshot?.machines || [];
  const selectedMachine =
    machines.find((m) => m.machine_id === selectedMachineId) || machines[0] || null;

  return (
    <div className="min-h-screen bg-[#070b12] text-slate-100 flex flex-col">
      <ControlBar
        wsStatus={wsStatus}
        nvidiaStatus={snapshot?.nvidia_status}
        kpis={snapshot?.factory_kpis}
        simPaused={snapshot?.sim_paused}
        busyScenario={busyScenario}
        onInjectScenario={handleInjectScenario}
        onToggleSim={handleToggleSim}
        onResetSim={handleResetSim}
      />

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-md px-4 py-2.5 rounded-lg border shadow-2xl text-xs font-medium backdrop-blur-md bg-slate-900/95 border-nv-green/50 text-white">
          {toast.msg}
        </div>
      )}

      <main className="flex-1 max-w-[1640px] w-full mx-auto px-4 py-4 space-y-4">
        {/* Human-in-the-Loop Gate (Always prominently visible when pending) */}
        <HitlApprovalQueue
          pendingApprovals={snapshot?.pending_approvals || []}
          incidents={snapshot?.incidents || []}
          onDecide={handleDecideApproval}
        />

        {/* Primary Grid: Left = 3D Digital Twin + Machine Inspector | Right = Agent Bus + OpenUSD */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-7 space-y-4">
            <Factory3DTwin
              machines={machines}
              selectedMachineId={selectedMachine?.machine_id}
              onSelectMachine={handleSelectMachine}
              usdRevision={snapshot?.factory_kpis?.usd_revision || 0}
            />

            <MachineInspector
              machine={selectedMachine}
              history={
                selectedMachine
                  ? snapshot?.machine_histories?.[selectedMachine.machine_id] || []
                  : []
              }
              incidents={snapshot?.incidents || []}
              memory={snapshot?.memory || []}
              onRestoreMachine={handleRestoreMachine}
            />
          </div>

          <div className="xl:col-span-5 space-y-4">
            <AgentPipelinePanel
              messages={snapshot?.agent_messages || []}
              incidents={snapshot?.incidents || []}
            />

            <OpenUSDViewer
              usda={snapshot?.openusd_usda || ''}
              revision={snapshot?.factory_kpis?.usd_revision || 0}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
