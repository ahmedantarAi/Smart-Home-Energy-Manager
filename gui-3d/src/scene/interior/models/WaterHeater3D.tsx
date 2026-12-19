import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Props {
  active: boolean;
}

function createThermostatTexture(active: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#14181C';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = active ? '#FFA54C' : '#4E5760';
  ctx.font = 'bold 38px monospace';
  ctx.fillText('55°', 32, 70);

  ctx.fillStyle = active ? '#FFD89E' : '#3A4148';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(active ? 'HEATING' : 'STANDBY', 32, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function WaterHeater3D({ active }: Props) {
  const ringRef = useRef<THREE.MeshStandardMaterial>(null);
  const thermoTex = useMemo(() => createThermostatTexture(active), [active]);

  useEffect(() => {
    return () => {
      thermoTex.dispose();
    };
  }, [thermoTex]);

  useFrame((state) => {
    if (!ringRef.current) return;
    ringRef.current.emissiveIntensity = active
      ? 1.55 + Math.sin(state.clock.elapsedTime * 3.5) * 0.35
      : 0;
  });

  return (
    <group position={[4.8, 0.22, -2.98]}>
      {/* Insulated satin cylindrical tank */}
      <mesh position={[0, 0.88, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.34, 0.34, 1.72, 24]} />
        <meshStandardMaterial color="#EBEDEA" roughness={0.32} metalness={0.24} />
      </mesh>
      {/* Top & bottom anodized collars */}
      <mesh position={[0, 1.76, 0]} castShadow>
        <cylinderGeometry args={[0.345, 0.345, 0.06, 24]} />
        <meshStandardMaterial color="#272C32" roughness={0.45} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 0.06, 24]} />
        <meshStandardMaterial color="#272C32" roughness={0.45} metalness={0.5} />
      </mesh>

      {/* Red (Hot) & Blue (Cold) dielectric riser collars + copper risers into North wall */}
      {[
        { px: -0.1, collarColor: '#C84B3E' },
        { px: 0.1, collarColor: '#3A7AB8' },
      ].map(({ px, collarColor }, idx) => (
        <group key={idx}>
          <mesh position={[px, 1.795, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.02, 10]} />
            <meshStandardMaterial color={collarColor} roughness={0.45} />
          </mesh>
          <mesh position={[px, 1.98, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.42, 10]} />
            <meshStandardMaterial color="#B8734A" metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[px, 2.18, -0.3]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.6, 10]} />
            <meshStandardMaterial color="#B8734A" metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[px, 2.18, -0.59]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.036, 0.036, 0.02, 12]} />
            <meshStandardMaterial color="#8A6142" metalness={0.8} roughness={0.32} />
          </mesh>
        </group>
      ))}

      {/* Brass T&P safety relief valve + side copper drain line */}
      <mesh position={[0.365, 1.48, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.016, 0.018, 0.07, 10]} />
        <meshStandardMaterial color="#C89B4E" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0.39, 0.85, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 1.26, 8]} />
        <meshStandardMaterial color="#B8734A" metalness={0.85} roughness={0.28} />
      </mesh>

      {/* Smart 55°C digital thermostat bezel & pulsing warm heating halo ring */}
      <mesh position={[0, 0.92, 0.345]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.088, 0.088, 0.025, 20]} />
        <meshStandardMaterial color="#1E2226" roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.92, 0.36]}>
        <circleGeometry args={[0.068, 20]} />
        <meshStandardMaterial
          map={thermoTex}
          emissiveMap={thermoTex}
          emissive={active ? '#FFFFFF' : '#252A30'}
          emissiveIntensity={active ? 1.0 : 0.15}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.92, 0.361]}>
        <torusGeometry args={[0.074, 0.009, 10, 24]} />
        <meshStandardMaterial
          ref={ringRef}
          color={active ? '#F08C2E' : '#3E444A'}
          emissive={active ? '#E86A17' : '#000000'}
          emissiveIntensity={active ? 1.6 : 0}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
