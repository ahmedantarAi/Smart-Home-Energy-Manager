import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getPbrTextures } from '../../textures/pbrTextures';

interface Props {
  active: boolean;
}

function createKeypadTexture(active: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#171A1F';
  ctx.fillRect(0, 0, 128, 256);

  // Amber timer readout box
  ctx.fillStyle = '#0D1013';
  ctx.fillRect(14, 18, 100, 42);
  ctx.fillStyle = active ? '#F5A623' : '#3C444D';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(active ? '01:30' : '00:00', 22, 48);

  // Touch keypad buttons
  ctx.fillStyle = '#2B3139';
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillRect(16 + c * 34, 84 + r * 30, 26, 20);
    }
  }

  // Start / Stop bars
  ctx.fillStyle = active ? '#34B37E' : '#2D4B3E';
  ctx.fillRect(16, 212, 46, 24);
  ctx.fillStyle = '#523434';
  ctx.fillRect(68, 212, 46, 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function Microwave3D({ active }: Props) {
  const textures = useMemo(() => getPbrTextures(), []);
  const turntableRef = useRef<THREE.Group>(null);
  const keypadTex = useMemo(() => createKeypadTexture(active), [active]);

  useEffect(() => {
    return () => {
      keypadTex.dispose();
    };
  }, [keypadTex]);

  useFrame((_, delta) => {
    if (turntableRef.current && active) {
      turntableRef.current.rotation.y += delta * 2.6;
    }
  });

  const bodyMatProps = {
    map: textures.brushedMetalMap,
    color: '#C5CBD1',
    metalness: 0.68,
    roughness: 0.3,
  };

  return (
    <group position={[3.35, 1.125, 0.26]}>
      {/* Grounded isolation feet seated on stone counter */}
      {[
        [-0.22, 0.008, -0.15],
        [0.22, 0.008, -0.15],
        [-0.22, 0.008, 0.15],
        [0.22, 0.008, 0.15],
      ].map(([fx, fy, fz], i) => (
        <mesh key={i} position={[fx, fy, fz]}>
          <cylinderGeometry args={[0.018, 0.02, 0.016, 8]} />
          <meshStandardMaterial color="#1A1D21" roughness={0.6} />
        </mesh>
      ))}

      {/* Hollow outer stainless shell around the recessed front cavity */}
      {/* Rear chassis block */}
      <mesh position={[0, 0.186, -0.09]} castShadow receiveShadow>
        <boxGeometry args={[0.58, 0.34, 0.24]} />
        <meshStandardMaterial {...bodyMatProps} />
      </mesh>
      {/* Top, bottom, left, right front bezel & right control housing */}
      <mesh position={[0, 0.33, 0.12]} castShadow>
        <boxGeometry args={[0.58, 0.052, 0.18]} />
        <meshStandardMaterial {...bodyMatProps} />
      </mesh>
      <mesh position={[0, 0.042, 0.12]} castShadow>
        <boxGeometry args={[0.58, 0.052, 0.18]} />
        <meshStandardMaterial {...bodyMatProps} />
      </mesh>
      <mesh position={[-0.265, 0.186, 0.12]} castShadow>
        <boxGeometry args={[0.05, 0.236, 0.18]} />
        <meshStandardMaterial {...bodyMatProps} />
      </mesh>
      <mesh position={[0.195, 0.186, 0.12]} castShadow>
        <boxGeometry args={[0.19, 0.236, 0.18]} />
        <meshStandardMaterial {...bodyMatProps} />
      </mesh>

      {/* Recessed 3D interior oven cavity (bathed in warm 2700K light when ON) */}
      <mesh position={[-0.07, 0.186, 0.036]}>
        <boxGeometry args={[0.34, 0.234, 0.01]} />
        <meshStandardMaterial
          color={active ? '#FFF0CE' : '#1A1D22'}
          emissive={active ? '#FFBA5C' : '#000000'}
          emissiveIntensity={active ? 1.5 : 0}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[-0.07, 0.072, 0.11]}>
        <boxGeometry args={[0.34, 0.008, 0.16]} />
        <meshStandardMaterial
          color={active ? '#EAD7B0' : '#1E2228'}
          emissive={active ? '#D99642' : '#000000'}
          emissiveIntensity={active ? 0.55 : 0}
        />
      </mesh>

      {/* Rotating glass turntable & ceramic mug inside glowing cavity */}
      <group ref={turntableRef} position={[-0.07, 0.086, 0.115]}>
        <mesh>
          <cylinderGeometry args={[0.085, 0.085, 0.012, 16]} />
          <meshStandardMaterial color="#D6E6EE" opacity={0.78} transparent roughness={0.12} />
        </mesh>
        <mesh position={[0.025, 0.042, 0.01]}>
          <cylinderGeometry args={[0.032, 0.028, 0.072, 12]} />
          <meshStandardMaterial color="#EAE3D5" roughness={0.4} />
        </mesh>
      </group>

      {/* Tinted glass door panel + vertical brushed stainless door handle */}
      <mesh position={[-0.07, 0.186, 0.212]}>
        <boxGeometry args={[0.35, 0.24, 0.008]} />
        <meshPhysicalMaterial
          color="#1A2026"
          opacity={active ? 0.34 : 0.62}
          transparent
          roughness={0.08}
        />
      </mesh>
      <mesh position={[0.088, 0.186, 0.232]} castShadow>
        <cylinderGeometry args={[0.009, 0.009, 0.22, 8]} />
        <meshStandardMaterial color="#E2E6EA" metalness={0.86} roughness={0.22} />
      </mesh>

      {/* Right digital timer & touch keypad panel */}
      <mesh position={[0.2, 0.186, 0.212]}>
        <planeGeometry args={[0.135, 0.24]} />
        <meshStandardMaterial
          map={keypadTex}
          emissiveMap={keypadTex}
          emissive={active ? '#FFFFFF' : '#252A30'}
          emissiveIntensity={active ? 0.95 : 0.15}
          roughness={0.25}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
