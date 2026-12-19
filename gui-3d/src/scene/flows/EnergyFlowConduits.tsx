import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';

const PULSES_PER_PATH = 7;

interface FlowLaneProps {
  curve: THREE.Curve<THREE.Vector3>;
  color: string;
  kw: number;
  reverse?: boolean;
}

function FlowLane({ curve, color, kw, reverse = false }: FlowLaneProps) {
  const instancedRef = useRef<THREE.InstancedMesh>(null);
  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 36, 0.014, 6, false), [curve]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const phaseRef = useRef(0);

  useFrame((_, delta) => {
    if (!instancedRef.current) return;
    if (kw <= 0.02) {
      instancedRef.current.visible = false;
      return;
    }
    instancedRef.current.visible = true;
    const speed = 0.25 + Math.min(1.4, kw * 0.24);
    phaseRef.current = (phaseRef.current + delta * speed * (reverse ? -1 : 1) + 10) % 1;

    const scale = 0.72 + Math.min(0.65, kw * 0.14);
    for (let i = 0; i < PULSES_PER_PATH; i++) {
      const t = (phaseRef.current + i / PULSES_PER_PATH) % 1;
      curve.getPointAt(t, pos);
      dummy.position.copy(pos);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      instancedRef.current.setMatrixAt(i, dummy.matrix);
    }
    instancedRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshBasicMaterial color={color} transparent opacity={kw > 0.02 ? 0.35 : 0.08} />
      </mesh>
      <instancedMesh ref={instancedRef} args={[undefined, undefined, PULSES_PER_PATH]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

export function EnergyFlowConduits() {
  const flow = useEnergyStore((s) => s.state?.flow);
  const blackout = useEnergyStore((s) => s.presentationVisualOverride?.blackoutMode ?? s.state?.blackoutMode ?? false);
  const alertType = useEnergyStore((s) => s.activeAlert?.type ?? null);
  const cutaway = useEnergyStore((s) => s.cutaway);
  const cameraPreset = useEnergyStore((s) => s.cameraPreset);
  const isCutaway = cutaway || cameraPreset === 'interior';

  const curves = useMemo(() => {
    // Solar Roof -> Eave-wrapped Conduit -> Under Soffit -> Hybrid Inverter (strictly exterior)
    const solarToHomeFull = new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.55, 3.84, -0.55),
      new THREE.Vector3(5.45, 3.795, -0.1),
      new THREE.Vector3(6.48, 3.795, 0.05),
      new THREE.Vector3(6.52, 3.4, 0.05),
      new THREE.Vector3(5.84, 3.4, 0.05),
      new THREE.Vector3(5.84, 2.18, 0.05),
    ]);

    // During cutaway, hide the lifted rooftop segment so pulses stay strictly inside the East wall conduit
    const solarToHomeWall = new THREE.CatmullRomCurve3([
      new THREE.Vector3(5.84, 3.35, 0.05),
      new THREE.Vector3(5.84, 2.18, 0.05),
    ]);

    // Solar Inverter -> LFP Battery
    const solarToBat = new THREE.CatmullRomCurve3([
      new THREE.Vector3(5.88, 1.75, 0.1),
      new THREE.Vector3(5.88, 1.55, -0.45),
      new THREE.Vector3(5.88, 1.35, -1.12),
    ]);

    // LFP Battery -> Hybrid Inverter
    const batteryToHome = new THREE.CatmullRomCurve3([
      new THREE.Vector3(5.88, 1.35, -1.12),
      new THREE.Vector3(5.88, 1.55, -0.45),
      new THREE.Vector3(5.88, 1.85, 0.05),
    ]);

    // Utility Grid Pole -> Outer Weatherhead -> Under Soffit -> Smart Meter -> Hybrid Inverter
    const gridToHome = new THREE.CatmullRomCurve3([
      new THREE.Vector3(10.0, 5.25, -4.35),
      new THREE.Vector3(8.35, 4.46, -1.6),
      new THREE.Vector3(6.54, 4.48, 1.08),
      new THREE.Vector3(6.54, 3.36, 1.08),
      new THREE.Vector3(5.82, 3.36, 1.08),
      new THREE.Vector3(5.82, 1.86, 1.08),
      new THREE.Vector3(5.82, 1.86, 0.12),
    ]);

    // Smart Meter -> Emergency Battery Recharge
    const gridToBattery = new THREE.CatmullRomCurve3([
      new THREE.Vector3(5.88, 1.86, 0.95),
      new THREE.Vector3(5.88, 1.82, 0.05),
      new THREE.Vector3(5.88, 1.35, -1.12),
    ]);

    return { solarToHomeFull, solarToHomeWall, solarToBat, batteryToHome, gridToHome, gridToBattery };
  }, []);

  const gridColor = alertType === 'OVERLOAD' ? '#F05252' : '#E07A52';

  return (
    <group>
      <FlowLane
        curve={isCutaway ? curves.solarToHomeWall : curves.solarToHomeFull}
        color="#F0A429"
        kw={flow?.solarToHomeKw ?? 0}
      />
      <FlowLane curve={curves.solarToBat} color="#F0A429" kw={flow?.solarToBatteryKw ?? 0} />
      <FlowLane curve={curves.batteryToHome} color="#34B37E" kw={flow?.batteryToHomeKw ?? 0} />
      <FlowLane curve={curves.gridToHome} color={gridColor} kw={blackout ? 0 : (flow?.gridToHomeKw ?? 0)} />
      <FlowLane curve={curves.gridToBattery} color="#E07A52" kw={blackout ? 0 : (flow?.gridToBatteryKw ?? 0)} />
    </group>
  );
}
