import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Camera, Crosshair, Layers } from 'lucide-react';

const STATUS_HEX = {
  HEALTHY: 0x10b981,
  WARNING: 0xf59e0b,
  CRITICAL: 0xef4444,
  DERATED: 0x06b6d4,
  MAINTENANCE: 0x8b5cf6,
  STOPPED: 0x64748b,
};

const STATUS_BADGE = {
  HEALTHY: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  WARNING: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  CRITICAL: 'bg-red-500/20 text-red-300 border-red-500/50 animate-pulse',
  DERATED: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  MAINTENANCE: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
  STOPPED: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
};

function buildMachineMesh(machine) {
  const group = new THREE.Group();
  group.position.set(machine.position[0], 0, machine.position[2]);
  group.userData = { machineId: machine.machine_id };

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.35,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.55,
    roughness: 0.4,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.65,
    metalness: 0.3,
    roughness: 0.25,
  });

  // Base pedestal
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 2.2), darkMetal);
  base.position.y = 0.14;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const animParts = {};

  if (machine.machine_type === 'cnc_mill') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.85, 1.75), chassisMat);
    body.position.y = 1.2;
    body.castShadow = true;
    group.add(body);

    // Front glass viewport window
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x10b981,
      emissiveIntensity: 0.25,
      roughness: 0.1,
      metalness: 0.8,
    });
    const viewport = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.08), windowMat);
    viewport.position.set(0, 1.35, 0.88);
    group.add(viewport);
    animParts.windowMat = windowMat;

    // Rotating spindle shaft
    const spindle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.12, 0.8, 16),
      accentMat
    );
    spindle.position.set(0, 1.5, 0.62);
    group.add(spindle);
    animParts.spindle = spindle;
  } else if (machine.machine_type === 'robot_arm') {
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.55, 20), chassisMat);
    turret.position.y = 0.55;
    group.add(turret);

    const armPivot = new THREE.Group();
    armPivot.position.y = 0.85;
    group.add(armPivot);

    const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 0.28), accentMat);
    lowerArm.position.set(0, 0.65, 0);
    lowerArm.rotation.z = -0.25;
    armPivot.add(lowerArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0.32, 1.25, 0);
    armPivot.add(elbowPivot);

    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), darkMetal);
    elbowPivot.add(joint);

    const foreArm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.22), chassisMat);
    foreArm.position.set(0.55, 0.15, 0);
    foreArm.rotation.z = 0.2;
    elbowPivot.add(foreArm);

    const torch = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 12), accentMat);
    torch.position.set(1.1, 0.18, 0);
    torch.rotation.z = -Math.PI * 0.7;
    elbowPivot.add(torch);

    animParts.armPivot = armPivot;
    animParts.elbowPivot = elbowPivot;
  } else if (machine.machine_type === 'aoi_scanner') {
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.9, 1.6), chassisMat);
    leftPost.position.set(-1.0, 1.2, 0);
    group.add(leftPost);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.9, 1.6), chassisMat);
    rightPost.position.set(1.0, 1.2, 0);
    group.add(rightPost);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 1.2), darkMetal);
    bridge.position.set(0, 2.05, 0);
    group.add(bridge);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const scanBeam = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.5), beamMat);
    scanBeam.position.set(0, 1.15, 0);
    group.add(scanBeam);
    animParts.scanBeam = scanBeam;
    animParts.beamMat = beamMat;
  } else if (machine.machine_type === 'hydraulic_press') {
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.2, 1.4), chassisMat);
    frameL.position.set(-0.9, 1.35, 0);
    group.add(frameL);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.2, 1.4), chassisMat);
    frameR.position.set(0.9, 1.35, 0);
    group.add(frameR);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.55, 1.5), darkMetal);
    crown.position.set(0, 2.35, 0);
    group.add(crown);

    const ram = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 1.1), accentMat);
    ram.position.set(0, 1.5, 0);
    group.add(ram);
    animParts.ram = ram;
  } else if (machine.machine_type === 'thermal_oven') {
    const tunnel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.65, 1.85), chassisMat);
    tunnel.position.y = 1.1;
    group.add(tunnel);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.9, 16), darkMetal);
    stack.position.set(0.5, 2.3, -0.3);
    group.add(stack);

    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 1.9), accentMat);
    glowStrip.position.set(0, 1.1, 0);
    group.add(glowStrip);
    animParts.glowStrip = glowStrip;
  } else {
    // Conveyor Drive Unit
    const housing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.0, 1.5), chassisMat);
    housing.position.y = 0.78;
    group.add(housing);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.2, 18), accentMat);
    motor.rotation.z = Math.PI / 2;
    motor.position.set(0, 1.45, 0);
    group.add(motor);
    animParts.motor = motor;
  }

  // Overhead status beacon mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 8), darkMetal);
  mast.position.set(0.95, 2.55, -0.75);
  group.add(mast);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.8,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), beaconMat);
  beacon.position.set(0.95, 2.95, -0.75);
  group.add(beacon);

  // Floor alert radar ring (visible & pulsing during WARNING / CRITICAL)
  const ringGeo = new THREE.RingGeometry(1.5, 1.75, 40);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.35,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  group.add(ring);

  // Selection outline ring
  const selRing = new THREE.Mesh(
    new THREE.RingGeometry(1.85, 2.0, 40),
    new THREE.MeshBasicMaterial({
      color: 0x76b900,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
    })
  );
  selRing.rotation.x = -Math.PI / 2;
  selRing.position.y = 0.04;
  group.add(selRing);

  return {
    group,
    accentMat,
    beaconMat,
    ring,
    ringMat,
    selRing,
    animParts,
  };
}

export default function Factory3DTwin({
  machines = [],
  selectedMachineId,
  onSelectMachine,
  usdRevision = 0,
}) {
  const mountRef = useRef(null);
  const machinesRef = useRef(machines);
  const selectedRef = useRef(selectedMachineId);
  const cameraTargetRef = useRef({
    pos: new THREE.Vector3(0, 11.5, 14.5),
    look: new THREE.Vector3(0, 0.8, 0),
    lerp: false,
  });
  const [cameraView, setCameraView] = useState('overview');

  machinesRef.current = machines;
  selectedRef.current = selectedMachineId;

  const setPreset = (preset) => {
    setCameraView(preset);
    if (preset === 'overview') {
      cameraTargetRef.current = {
        pos: new THREE.Vector3(0, 11.5, 14.5),
        look: new THREE.Vector3(0, 0.8, 0),
        lerp: true,
      };
    } else if (preset === 'lineA') {
      cameraTargetRef.current = {
        pos: new THREE.Vector3(0, 6.2, 4.2),
        look: new THREE.Vector3(0, 1.0, -3.2),
        lerp: true,
      };
    } else if (preset === 'lineB') {
      cameraTargetRef.current = {
        pos: new THREE.Vector3(0, 6.2, 11.2),
        look: new THREE.Vector3(0, 1.0, 3.2),
        lerp: true,
      };
    } else if (preset === 'focus') {
      const m = machinesRef.current.find((x) => x.machine_id === selectedRef.current);
      if (m) {
        cameraTargetRef.current = {
          pos: new THREE.Vector3(m.position[0] + 4.0, 4.8, m.position[2] + 5.2),
          look: new THREE.Vector3(m.position[0], 1.1, m.position[2]),
          lerp: true,
        };
      }
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b12);
    scene.fog = new THREE.FogExp2(0x070b12, 0.022);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 420;

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 120);
    camera.position.set(0, 11.5, 14.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.12;
    controls.minDistance = 4.5;
    controls.maxDistance = 30;
    controls.target.set(0, 0.8, 0);

    // Industrial Lighting
    const ambient = new THREE.AmbientLight(0x94a3b8, 0.75);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xe2e8f0, 1.45);
    keyLight.position.set(10, 18, 12);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const nvRim = new THREE.PointLight(0x76b900, 1.3, 32);
    nvRim.position.set(-10, 7, -8);
    scene.add(nvRim);

    const cyanFill = new THREE.PointLight(0x38bdf8, 0.9, 28);
    cyanFill.position.set(11, 6, 8);
    scene.add(cyanFill);

    // Factory Floor + Grid
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 22),
      new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.75, metalness: 0.25 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(32, 32, 0x1e3a5f, 0x111c2d);
    grid.position.y = 0.01;
    scene.add(grid);

    // Conveyor tracks for Line A (z = -3.2) and Line B (z = 3.2)
    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x172235,
      metalness: 0.7,
      roughness: 0.35,
    });
    const railMat = new THREE.MeshBasicMaterial({ color: 0x76b900 });
    [-3.2, 3.2].forEach((z) => {
      const track = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.14, 0.95), trackMat);
      track.position.set(0, 0.08, z);
      scene.add(track);

      const railFront = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.03, 0.04), railMat);
      railFront.position.set(0, 0.16, z + 0.48);
      scene.add(railFront);
      const railBack = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.03, 0.04), railMat);
      railBack.position.set(0, 0.16, z - 0.48);
      scene.add(railBack);
    });

    // Moving workpiece pallets on both lines
    const pallets = [];
    const palletMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.5,
      roughness: 0.3,
    });
    [-3.2, 3.2].forEach((z, lineIdx) => {
      for (let i = 0; i < 4; i++) {
        const pallet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.52), palletMat);
        pallet.position.set(-7.0 + i * 3.8, 0.27, z);
        scene.add(pallet);
        pallets.push({ mesh: pallet, lineIdx, speed: lineIdx === 0 ? 1.05 : 0.85 });
      }
    });

    // Machine mesh registry
    const machineNodes = new Map();

    const syncMeshes = () => {
      for (const m of machinesRef.current) {
        if (!machineNodes.has(m.machine_id)) {
          const built = buildMachineMesh(m);
          scene.add(built.group);
          machineNodes.set(m.machine_id, built);
        }
      }
    };
    syncMeshes();

    // Raycaster for 3D clicking
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const handleClick = (ev) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const roots = Array.from(machineNodes.values()).map((n) => n.group);
      const hits = raycaster.intersectObjects(roots, true);
      if (hits.length > 0) {
        let obj = hits[0].object;
        while (obj && !obj.userData?.machineId && obj.parent) {
          obj = obj.parent;
        }
        if (obj?.userData?.machineId && onSelectMachine) {
          onSelectMachine(obj.userData.machineId);
        }
      }
    };
    renderer.domElement.addEventListener('click', handleClick);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      syncMeshes();

      // Smooth preset camera transitions
      if (cameraTargetRef.current.lerp) {
        camera.position.lerp(cameraTargetRef.current.pos, 0.08);
        controls.target.lerp(cameraTargetRef.current.look, 0.08);
        if (camera.position.distanceTo(cameraTargetRef.current.pos) < 0.15) {
          cameraTargetRef.current.lerp = false;
        }
      }

      // Check if Line A robot is stopped to pause Line A pallets visually
      const rob = machinesRef.current.find((x) => x.machine_id === 'ROB-01');
      const lineAStopped = rob && rob.status === 'STOPPED';

      for (const p of pallets) {
        if (p.lineIdx === 0 && lineAStopped) continue;
        p.mesh.position.x += p.speed * dt;
        if (p.mesh.position.x > 7.4) p.mesh.position.x = -7.4;
      }

      // Update every 3D asset from live telemetry
      for (const m of machinesRef.current) {
        const node = machineNodes.get(m.machine_id);
        if (!node) continue;

        const hex = STATUS_HEX[m.status] ?? 0x10b981;
        node.accentMat.color.setHex(hex);
        node.accentMat.emissive.setHex(hex);
        node.beaconMat.color.setHex(hex);
        node.beaconMat.emissive.setHex(hex);
        node.ringMat.color.setHex(hex);

        const isFault = m.status === 'CRITICAL' || m.status === 'WARNING';
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * (m.status === 'CRITICAL' ? 8.0 : 4.0));

        node.beaconMat.emissiveIntensity = isFault ? 1.2 + pulse * 2.4 : 0.9;
        node.accentMat.emissiveIntensity = isFault ? 0.5 + pulse * 1.1 : 0.45;

        if (isFault) {
          const s = 1.0 + pulse * 0.25;
          node.ring.scale.set(s, s, 1);
          node.ringMat.opacity = 0.35 + pulse * 0.55;
        } else {
          node.ring.scale.set(1, 1, 1);
          node.ringMat.opacity = 0.22;
        }

        // Highlight selected machine
        const isSelected = m.machine_id === selectedRef.current;
        node.selRing.material.opacity = isSelected ? 0.85 : 0.0;

        // Asset-specific mechanical kinematics
        const speedFactor = m.status === 'STOPPED' ? 0 : m.status === 'DERATED' ? 0.5 : 1.0;
        if (node.animParts.spindle) {
          node.animParts.spindle.rotation.y += dt * 9.0 * speedFactor;
        }
        if (node.animParts.windowMat) {
          node.animParts.windowMat.emissive.setHex(hex);
        }
        if (node.animParts.armPivot && speedFactor > 0) {
          node.animParts.armPivot.rotation.y = Math.sin(elapsed * 1.3 * speedFactor) * 0.85;
          node.animParts.elbowPivot.rotation.z = Math.sin(elapsed * 2.2 * speedFactor) * 0.35;
        }
        if (node.animParts.scanBeam) {
          node.animParts.scanBeam.position.x = Math.sin(elapsed * 2.8) * 0.55;
          node.animParts.beamMat.color.setHex(m.status === 'WARNING' ? 0xf59e0b : 0x38bdf8);
        }
        if (node.animParts.ram && speedFactor > 0) {
          node.animParts.ram.position.y = 1.45 + Math.sin(elapsed * 2.6 * speedFactor) * 0.35;
        }
        if (node.animParts.motor) {
          node.animParts.motor.rotation.x += dt * 5.0 * speedFactor;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      renderer.domElement.removeEventListener('click', handleClick);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
    };
  }, [onSelectMachine]);

  return (
    <div className="relative flex flex-col rounded-xl border border-nv-border bg-nv-panel overflow-hidden shadow-2xl">
      {/* Top 3D viewport bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-nv-border bg-[#0a101b]/90">
        <div className="flex items-center gap-2">
          <Box className="w-4 h-4 text-nv-green" />
          <span className="text-xs font-semibold tracking-wider uppercase text-slate-200">
            NVIDIA Omniverse OpenUSD 3D Digital Twin
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-nv-green/15 text-nv-green border border-nv-green/30">
            /World/SmartFactory · Rev #{usdRevision}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'lineA', label: 'Line A' },
            { id: 'lineB', label: 'Line B' },
            { id: 'focus', label: 'Focus Asset' },
          ].map((btn) => (
            <button
              key={btn.id}
              onClick={() => setPreset(btn.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium transition ${
                cameraView === btn.id
                  ? 'bg-nv-green text-black font-semibold'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {btn.id === 'focus' ? <Crosshair className="w-3 h-3" /> : <Camera className="w-3 h-3" />}
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Three.js Canvas */}
      <div className="relative w-full h-[380px] sm:h-[430px] cursor-grab active:cursor-grabbing">
        <div ref={mountRef} className="w-full h-full" />

        {/* Overlay Legend: Clickable OpenUSD Asset Pills */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="flex flex-wrap gap-1.5 pointer-events-auto">
            {machines.map((m) => (
              <button
                key={m.machine_id}
                onClick={() => onSelectMachine(m.machine_id)}
                className={`px-2 py-1 rounded-md border text-[11px] font-mono flex items-center gap-1.5 backdrop-blur-md transition ${
                  selectedMachineId === m.machine_id
                    ? 'ring-2 ring-nv-green border-nv-green bg-slate-900/95 text-white'
                    : 'bg-slate-950/80 border-slate-700/80 text-slate-300 hover:border-slate-500'
                }`}
              >
                <span className="font-semibold">{m.machine_id}</span>
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] border ${
                    STATUS_BADGE[m.status] || STATUS_BADGE.HEALTHY
                  }`}
                >
                  {m.status}
                </span>
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-950/80 border border-slate-800 text-[10px] text-slate-400 backdrop-blur-md">
            <Layers className="w-3 h-3 text-nv-green" />
            Click any 3D asset to inspect · Drag to orbit · Scroll to zoom
          </div>
        </div>
      </div>
    </div>
  );
}
