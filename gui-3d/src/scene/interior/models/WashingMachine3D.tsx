import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Props {
  active: boolean;
}

function createCycleDisplayTexture(active: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#11151A';
  ctx.fillRect(0, 0, 160, 64);

  if (active) {
    ctx.fillStyle = '#53E0A4';
    ctx.font = 'bold 30px monospace';
    ctx.fillText('0:42', 14, 42);
    ctx.fillStyle = '#9CEFD0';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('ECO', 106, 38);
  } else {
    ctx.fillStyle = '#3B434D';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('--:--', 42, 40);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function WashingMachine3D({ active }: Props) {
  const drumRef = useRef<THREE.Group>(null);
  const cycleTex = useMemo(() => createCycleDisplayTexture(active), [active]);

  useEffect(() => {
    return () => {
      cycleTex.dispose();
    };
  }, [cycleTex]);

  useFrame((_, delta) => {
    if (drumRef.current && active) {
      drumRef.current.rotation.z += delta * 6.5;
    }
  });

  return (
    <group position={[2.38, 0.22, -3.14]}>
      {/* Appliance chassis */}
      <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.92, 0.68]} />
        <meshStandardMaterial color="#F2F3F0" roughness={0.3} metalness={0.12} />
      </mesh>
      {/* Top control fascia */}
      <mesh position={[0, 0.84, 0.345]}>
        <boxGeometry args={[0.7, 0.14, 0.02]} />
        <meshStandardMaterial color="#1F2429" roughness={0.34} />
      </mesh>
      {/* Upper-left detergent dispenser drawer seam & finger pull */}
      <mesh position={[-0.24, 0.84, 0.356]}>
        <boxGeometry args={[0.17, 0.1, 0.006]} />
        <meshStandardMaterial color="#EAECE9" roughness={0.32} />
      </mesh>
      <mesh position={[-0.24, 0.805, 0.36]}>
        <boxGeometry args={[0.09, 0.012, 0.006]} />
        <meshStandardMaterial color="#7C848D" metalness={0.7} roughness={0.3} />
      </mesh>

      {/* Chrome program dial with glowing LED ring halo */}
      <mesh position={[0, 0.84, 0.358]}>
        <torusGeometry args={[0.042, 0.005, 8, 20]} />
        <meshStandardMaterial
          color={active ? '#34B37E' : '#3A4047'}
          emissive={active ? '#34B37E' : '#000000'}
          emissiveIntensity={active ? 1.8 : 0}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.84, 0.368]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.036, 0.036, 0.024, 16]} />
        <meshStandardMaterial color="#C8CFD6" metalness={0.82} roughness={0.22} />
      </mesh>

      {/* Crisp 0:42 ECO cycle readout */}
      <mesh position={[0.2, 0.84, 0.358]}>
        <planeGeometry args={[0.14, 0.056]} />
        <meshStandardMaterial
          map={cycleTex}
          emissiveMap={cycleTex}
          emissive={active ? '#FFFFFF' : '#262B30'}
          emissiveIntensity={active ? 1.1 : 0.15}
          toneMapped={false}
        />
      </mesh>

      {/* Dual-bezel chrome & gunmetal porthole + side hinge & latch */}
      <mesh position={[0, 0.43, 0.346]}>
        <torusGeometry args={[0.23, 0.028, 12, 28]} />
        <meshStandardMaterial color="#252A30" metalness={0.6} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.43, 0.354]}>
        <torusGeometry args={[0.205, 0.018, 12, 28]} />
        <meshStandardMaterial color="#C6CDD4" metalness={0.9} roughness={0.18} />
      </mesh>
      <mesh position={[-0.24, 0.43, 0.348]}>
        <boxGeometry args={[0.022, 0.09, 0.02]} />
        <meshStandardMaterial color="#6D757D" metalness={0.75} roughness={0.3} />
      </mesh>
      <mesh position={[0.235, 0.43, 0.356]}>
        <boxGeometry args={[0.018, 0.07, 0.022]} />
        <meshStandardMaterial color="#2B3036" roughness={0.4} />
      </mesh>

      {/* Rotating inner stainless drum, agitator fins & colorful laundry load */}
      <group ref={drumRef} position={[0, 0.43, 0.328]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.19, 0.19, 0.03, 20]} />
          <meshStandardMaterial color="#4A545E" metalness={0.74} roughness={0.32} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]} position={[0, 0, 0.015]}>
            <boxGeometry args={[0.035, 0.32, 0.015]} />
            <meshStandardMaterial color="#A0A8B0" metalness={0.82} roughness={0.28} />
          </mesh>
        ))}
        {/* Subtle tumbling laundry fabrics */}
        <mesh position={[0.07, 0.06, 0.018]}>
          <sphereGeometry args={[0.052, 8, 6]} />
          <meshStandardMaterial color="#4A7C9B" roughness={0.9} />
        </mesh>
        <mesh position={[-0.08, -0.04, 0.018]}>
          <sphereGeometry args={[0.048, 8, 6]} />
          <meshStandardMaterial color="#D9D4CB" roughness={0.9} />
        </mesh>
        <mesh position={[0.02, -0.09, 0.018]}>
          <sphereGeometry args={[0.042, 8, 6]} />
          <meshStandardMaterial color="#B55A3C" roughness={0.9} />
        </mesh>
      </group>

      {/* Lower right service filter access flap */}
      <mesh position={[0.22, 0.11, 0.342]}>
        <boxGeometry args={[0.12, 0.1, 0.008]} />
        <meshStandardMaterial color="#E0E2DF" roughness={0.4} />
      </mesh>

      {/* Tinted porthole glass */}
      <mesh position={[0, 0.43, 0.366]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.198, 0.198, 0.008, 24]} />
        <meshPhysicalMaterial
          color="#B8D4E6"
          transmission={0.68}
          opacity={0.42}
          transparent
          roughness={0.08}
        />
      </mesh>
    </group>
  );
}
