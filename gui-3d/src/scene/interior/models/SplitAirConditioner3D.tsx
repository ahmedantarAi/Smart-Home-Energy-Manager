import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Props {
  active: boolean;
}

function createAcDisplayTexture(active: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#12161B';
  ctx.fillRect(0, 0, 192, 64);

  if (active) {
    ctx.fillStyle = '#6CE0FF';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('22°C', 14, 44);
    ctx.fillStyle = '#53D6A4';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('ECO', 124, 30);
    ctx.fillStyle = '#8BC8DF';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('COOL', 122, 48);
  } else {
    ctx.fillStyle = '#38414A';
    ctx.beginPath();
    ctx.arc(96, 32, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function SplitAirConditioner3D({ active }: Props) {
  const louverRef = useRef<THREE.Mesh>(null);
  const subLouverRef = useRef<THREE.Mesh>(null);
  const flowGroupRef = useRef<THREE.Group>(null);
  const angleRef = useRef(active ? 0.65 : 0);

  const displayTex = useMemo(() => createAcDisplayTexture(active), [active]);

  useEffect(() => {
    return () => {
      displayTex.dispose();
    };
  }, [displayTex]);

  useFrame((state, delta) => {
    angleRef.current = THREE.MathUtils.damp(angleRef.current, active ? 0.72 : 0, 5.5, delta);
    if (louverRef.current) {
      louverRef.current.rotation.x = angleRef.current;
    }
    if (subLouverRef.current) {
      subLouverRef.current.rotation.x = angleRef.current * 0.65;
    }
    if (flowGroupRef.current) {
      flowGroupRef.current.visible = active;
      if (active) {
        flowGroupRef.current.children.forEach((ribbon, idx) => {
          const cycle = (state.clock.elapsedTime * 1.45 + idx * 0.33) % 1;
          ribbon.position.y = -0.18 - cycle * 0.78;
          ribbon.position.z = 0.24 + cycle * 0.95;
          if (ribbon instanceof THREE.Mesh && ribbon.material instanceof THREE.MeshBasicMaterial) {
            ribbon.material.opacity = Math.sin(cycle * Math.PI) * 0.42;
          }
        });
      }
    }
  });

  return (
    <group position={[-2.5, 2.74, -3.45]}>
      {/* Main white minimalist split indoor unit */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.18, 0.34, 0.24]} />
        <meshStandardMaterial color="#F3F4F2" roughness={0.28} metalness={0.08} />
      </mesh>
      {/* Sculpted curved front fascia & subtle lower recess */}
      <mesh position={[0, 0.02, 0.123]} castShadow>
        <boxGeometry args={[1.16, 0.24, 0.016]} />
        <meshStandardMaterial color="#F7F8F6" roughness={0.24} metalness={0.05} />
      </mesh>
      {/* Brushed-chrome architectural accent trim */}
      <mesh position={[0, -0.098, 0.125]}>
        <boxGeometry args={[1.16, 0.012, 0.014]} />
        <meshStandardMaterial color="#B8C0C8" metalness={0.82} roughness={0.25} />
      </mesh>
      {/* Top intake micro-grille slats */}
      {[-0.06, -0.02, 0.02, 0.06].map((gz, i) => (
        <mesh key={i} position={[0, 0.172, gz]}>
          <boxGeometry args={[1.06, 0.008, 0.016]} />
          <meshStandardMaterial color="#272C32" roughness={0.5} />
        </mesh>
      ))}
      {/* Recessed dark LED display window */}
      <mesh position={[0.37, 0.01, 0.129]}>
        <boxGeometry args={[0.24, 0.085, 0.008]} />
        <meshStandardMaterial color="#161A1E" roughness={0.25} />
      </mesh>
      {/* Crisp 22°C ECO digital CanvasTexture readout */}
      <mesh position={[0.37, 0.01, 0.135]}>
        <planeGeometry args={[0.21, 0.07]} />
        <meshStandardMaterial
          map={displayTex}
          emissiveMap={displayTex}
          emissive={active ? '#FFFFFF' : '#22262A'}
          emissiveIntensity={active ? 1.15 : 0.2}
          toneMapped={false}
        />
      </mesh>

      {/* Dual motorized swinging airflow louvers + inner vertical diffuser vanes */}
      <mesh ref={louverRef} position={[0, -0.14, 0.095]}>
        <boxGeometry args={[1.08, 0.022, 0.065]} />
        <meshStandardMaterial color="#E2E5E8" roughness={0.32} />
      </mesh>
      <mesh ref={subLouverRef} position={[0, -0.12, 0.06]}>
        <boxGeometry args={[1.04, 0.016, 0.04]} />
        <meshStandardMaterial color="#CFD4D9" roughness={0.35} />
      </mesh>

      {/* Subtle cool airflow ribbons when active */}
      <group ref={flowGroupRef} visible={active}>
        {[0, 1, 2].map((idx) => (
          <mesh key={idx} position={[(idx - 1) * 0.32, -0.35, 0.45]} rotation={[0.55, 0, 0]}>
            <boxGeometry args={[0.24, 0.012, 0.35]} />
            <meshBasicMaterial color="#9EDFF7" transparent opacity={0.35} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
