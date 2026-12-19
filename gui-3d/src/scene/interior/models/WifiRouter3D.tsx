import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Props {
  active: boolean;
}

export function WifiRouter3D({ active }: Props) {
  const wanLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const band24Ref = useRef<THREE.MeshStandardMaterial>(null);
  const band6Ref = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (wanLedRef.current) {
      wanLedRef.current.emissiveIntensity = active
        ? Math.sin(t * 11) > 0.1
          ? 2.2
          : 0.45
        : 0;
    }
    if (band24Ref.current) {
      band24Ref.current.emissiveIntensity = active
        ? Math.sin(t * 7.3 + 1.4) > 0.0
          ? 2.0
          : 0.4
        : 0;
    }
    if (band6Ref.current) {
      band6Ref.current.emissiveIntensity = active
        ? Math.sin(t * 14.2 + 2.8) > 0.15
          ? 2.1
          : 0.5
        : 0;
    }
  });

  return (
    <group position={[-1.48, 0.71, -3.22]}>
      {/* Sculpted chamfered Wi-Fi 6E matte-charcoal chassis */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.28, 0.04, 0.17]} />
        <meshStandardMaterial color="#22262B" roughness={0.4} metalness={0.38} />
      </mesh>
      <mesh position={[0, 0.022, 0]} castShadow>
        <boxGeometry args={[0.24, 0.012, 0.13]} />
        <meshStandardMaterial color="#1B1E22" roughness={0.35} metalness={0.45} />
      </mesh>
      {/* Top cooling fin accent slot */}
      <mesh position={[0, 0.029, 0]}>
        <boxGeometry args={[0.18, 0.004, 0.018]} />
        <meshStandardMaterial color="#3A4048" roughness={0.5} />
      </mesh>

      {/* 4 Articulated blade antennas */}
      {[
        { x: -0.11, z: -0.05, rz: 0.14 },
        { x: -0.04, z: -0.06, rz: 0.05 },
        { x: 0.04, z: -0.06, rz: -0.05 },
        { x: 0.11, z: -0.05, rz: -0.14 },
      ].map((ant, idx) => (
        <mesh key={idx} position={[ant.x, 0.105, ant.z]} rotation={[-0.16, 0, ant.rz]} castShadow>
          <boxGeometry args={[0.014, 0.19, 0.008]} />
          <meshStandardMaterial color="#181B1F" roughness={0.38} />
        </mesh>
      ))}

      {/* Rear Ethernet port accent */}
      <mesh position={[0, 0.0, -0.086]}>
        <boxGeometry args={[0.12, 0.016, 0.006]} />
        <meshStandardMaterial color="#B59348" metalness={0.7} roughness={0.3} />
      </mesh>

      {/* 4 Front micro-LEDs: PWR, WAN, 2.4G, 6G */}
      <mesh position={[-0.075, 0.006, 0.086]}>
        <sphereGeometry args={[0.007, 8, 8]} />
        <meshStandardMaterial
          color={active ? '#34B37E' : '#2C3136'}
          emissive={active ? '#34B37E' : '#000000'}
          emissiveIntensity={active ? 2.0 : 0}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[-0.025, 0.006, 0.086]}>
        <sphereGeometry args={[0.007, 8, 8]} />
        <meshStandardMaterial
          ref={wanLedRef}
          color={active ? '#5AC8FA' : '#2C3136'}
          emissive={active ? '#5AC8FA' : '#000000'}
          emissiveIntensity={active ? 1.8 : 0}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0.025, 0.006, 0.086]}>
        <sphereGeometry args={[0.007, 8, 8]} />
        <meshStandardMaterial
          ref={band24Ref}
          color={active ? '#5AC8FA' : '#2C3136'}
          emissive={active ? '#5AC8FA' : '#000000'}
          emissiveIntensity={active ? 1.6 : 0}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0.075, 0.006, 0.086]}>
        <sphereGeometry args={[0.007, 8, 8]} />
        <meshStandardMaterial
          ref={band6Ref}
          color={active ? '#70E0B8' : '#2C3136'}
          emissive={active ? '#70E0B8' : '#000000'}
          emissiveIntensity={active ? 1.8 : 0}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
