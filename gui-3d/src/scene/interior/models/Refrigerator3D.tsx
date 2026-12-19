import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { getPbrTextures } from '../../textures/pbrTextures';

interface Props {
  active: boolean;
}

function createDispenserBadgeTexture(active: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#12161B';
  ctx.fillRect(0, 0, 128, 48);

  ctx.fillStyle = active ? '#7ED9FA' : '#404850';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('3°C|-18°', 10, 31);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function Refrigerator3D({ active }: Props) {
  const textures = useMemo(() => getPbrTextures(), []);
  const badgeTex = useMemo(() => createDispenserBadgeTexture(active), [active]);

  useEffect(() => {
    return () => {
      badgeTex.dispose();
    };
  }, [badgeTex]);

  return (
    <group position={[2.08, 0.22, 0.22]}>
      {/* Main stainless steel French-door cabinet */}
      <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.88, 1.9, 0.74]} />
        <meshStandardMaterial
          map={textures.brushedMetalMap}
          roughnessMap={textures.brushedRoughness}
          color="#DCE1E6"
          metalness={0.44}
          roughness={0.32}
        />
      </mesh>
      {/* Top & bottom dark trim */}
      <mesh position={[0, 1.905, 0]}>
        <boxGeometry args={[0.885, 0.015, 0.745]} />
        <meshStandardMaterial color="#252A30" roughness={0.45} />
      </mesh>
      {/* Upper French door seam & freezer drawer seam */}
      <mesh position={[0, 1.28, 0.375]}>
        <boxGeometry args={[0.015, 1.24, 0.01]} />
        <meshStandardMaterial color="#2C3136" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.65, 0.375]}>
        <boxGeometry args={[0.86, 0.018, 0.01]} />
        <meshStandardMaterial color="#2C3136" roughness={0.5} />
      </mesh>
      {/* Recessed pocket-handle channels */}
      {[-0.08, 0.08].map((hx, idx) => (
        <mesh key={idx} position={[hx, 1.26, 0.372]}>
          <boxGeometry args={[0.036, 0.68, 0.012]} />
          <meshStandardMaterial color="#22262B" roughness={0.45} />
        </mesh>
      ))}
      <mesh position={[0, 0.5, 0.372]}>
        <boxGeometry args={[0.56, 0.036, 0.012]} />
        <meshStandardMaterial color="#22262B" roughness={0.45} />
      </mesh>
      {/* Brushed stainless handles with standoffs */}
      {[-0.08, 0.08].map((hx, idx) => (
        <mesh key={idx} position={[hx, 1.26, 0.4]} castShadow>
          <cylinderGeometry args={[0.011, 0.011, 0.66, 8]} />
          <meshStandardMaterial color="#E6EAEE" metalness={0.86} roughness={0.2} />
        </mesh>
      ))}
      <mesh position={[0, 0.5, 0.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.011, 0.011, 0.54, 8]} />
        <meshStandardMaterial color="#E6EAEE" metalness={0.86} roughness={0.2} />
      </mesh>

      {/* Detailed Ice/Water dispenser alcove + drip tray + 3°C|-18°C digital readout */}
      <group position={[-0.24, 1.31, 0.365]}>
        <mesh>
          <boxGeometry args={[0.21, 0.3, 0.03]} />
          <meshStandardMaterial color="#191D21" roughness={0.38} />
        </mesh>
        {/* Dispenser paddle actuator */}
        <mesh position={[0, -0.02, 0.014]}>
          <boxGeometry args={[0.07, 0.11, 0.008]} />
          <meshStandardMaterial color="#2D333A" metalness={0.5} roughness={0.35} />
        </mesh>
        {/* Stainless drip tray grille */}
        <mesh position={[0, -0.135, 0.016]}>
          <boxGeometry args={[0.17, 0.014, 0.028]} />
          <meshStandardMaterial color="#9BA4AD" metalness={0.82} roughness={0.26} />
        </mesh>
        {/* Cool dispenser alcove LED strip */}
        <mesh position={[0, 0.075, 0.014]}>
          <boxGeometry args={[0.14, 0.01, 0.01]} />
          <meshStandardMaterial
            color={active ? '#A6E5FF' : '#282E34'}
            emissive={active ? '#64CCF7' : '#000000'}
            emissiveIntensity={active ? 1.8 : 0}
            toneMapped={false}
          />
        </mesh>
        {/* Digital 3°C | -18°C temperature readout */}
        <mesh position={[0, 0.115, 0.018]}>
          <planeGeometry args={[0.16, 0.055]} />
          <meshStandardMaterial
            map={badgeTex}
            emissiveMap={badgeTex}
            emissive={active ? '#FFFFFF' : '#252A30'}
            emissiveIntensity={active ? 0.95 : 0.15}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}
