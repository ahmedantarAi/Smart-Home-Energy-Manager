import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Props {
  active: boolean;
}

export function Television3D({ active }: Props) {
  const screenMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bounceLightRef = useRef<THREE.PointLight>(null);

  // Ambient Mediterranean landscape + subtle smart-energy HUD overlay on OLED TV
  const screenTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 288;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 512, 288);
    grad.addColorStop(0, '#16324E');
    grad.addColorStop(0.5, '#336D8E');
    grad.addColorStop(1, '#DF9E63');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 288);

    // Warm sun disc & layered coastal ridge silhouettes
    ctx.fillStyle = 'rgba(255, 240, 212, 0.28)';
    ctx.beginPath();
    ctx.arc(374, 98, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(26, 44, 62, 0.56)';
    ctx.beginPath();
    ctx.moveTo(0, 196);
    ctx.quadraticCurveTo(140, 152, 285, 186);
    ctx.quadraticCurveTo(405, 212, 512, 174);
    ctx.lineTo(512, 288);
    ctx.lineTo(0, 288);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(14, 22, 31, 0.82)';
    ctx.beginPath();
    ctx.moveTo(0, 232);
    ctx.quadraticCurveTo(175, 188, 330, 224);
    ctx.quadraticCurveTo(430, 244, 512, 212);
    ctx.lineTo(512, 288);
    ctx.lineTo(0, 288);
    ctx.closePath();
    ctx.fill();

    // Minimalist smart-energy ambient HUD widget card (top-left)
    ctx.fillStyle = 'rgba(14, 21, 29, 0.62)';
    ctx.fillRect(22, 20, 154, 52);
    ctx.strokeStyle = 'rgba(128, 214, 176, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(22, 20, 154, 52);

    ctx.fillStyle = '#7CE6B5';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('ECOPULSE AMBIENT', 32, 38);
    ctx.fillStyle = '#F2F6FA';
    ctx.font = '11px monospace';
    ctx.fillText('SOLAR ECO • 22°C', 32, 58);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      screenTex.dispose();
    };
  }, [screenTex]);

  useFrame((state) => {
    const shimmer = active ? 0.85 + Math.sin(state.clock.elapsedTime * 2.2) * 0.12 : 0;
    if (screenMatRef.current) {
      screenMatRef.current.emissiveIntensity = shimmer;
    }
    if (bounceLightRef.current) {
      bounceLightRef.current.intensity = active ? 0.9 : 0;
    }
  });

  return (
    <group position={[-2.5, 1.56, -3.5]}>
      {/* Wall mount bracket */}
      <mesh position={[0, 0, -0.03]}>
        <boxGeometry args={[0.9, 0.45, 0.05]} />
        <meshStandardMaterial color="#1B1E22" metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Ultra-slim brushed-titanium OLED micro-bezel */}
      <mesh castShadow>
        <boxGeometry args={[1.95, 1.12, 0.04]} />
        <meshStandardMaterial color="#20252B" metalness={0.68} roughness={0.28} />
      </mesh>
      {/* Display panel */}
      <mesh position={[0, 0, 0.022]}>
        <planeGeometry args={[1.9, 1.07]} />
        <meshStandardMaterial
          ref={screenMatRef}
          map={active ? screenTex : null}
          color={active ? '#FFFFFF' : '#121518'}
          emissiveMap={active ? screenTex : null}
          emissive={active ? '#CFE8FF' : '#000000'}
          emissiveIntensity={active ? 0.9 : 0}
          roughness={0.12}
          metalness={0.15}
        />
      </mesh>
      {/* Subtle standby/active LED */}
      <mesh position={[0, -0.545, 0.022]}>
        <boxGeometry args={[0.06, 0.012, 0.008]} />
        <meshStandardMaterial
          color={active ? '#34B37E' : '#A94442'}
          emissive={active ? '#34B37E' : '#A94442'}
          emissiveIntensity={1.2}
        />
      </mesh>

      {/* Wall-mounted slim matte-charcoal soundbar below OLED panel */}
      <group position={[0, -0.66, 0.03]}>
        <mesh castShadow>
          <boxGeometry args={[1.36, 0.065, 0.075]} />
          <meshStandardMaterial color="#1D2126" metalness={0.45} roughness={0.42} />
        </mesh>
        <mesh position={[0, 0, 0.039]}>
          <boxGeometry args={[1.3, 0.048, 0.004]} />
          <meshStandardMaterial color="#2A3038" roughness={0.75} />
        </mesh>
        <mesh position={[0.56, 0, 0.042]}>
          <sphereGeometry args={[0.006, 8, 8]} />
          <meshStandardMaterial
            color={active ? '#E8F3FF' : '#2E343B'}
            emissive={active ? '#A6D4FF' : '#000000'}
            emissiveIntensity={active ? 1.5 : 0}
          />
        </mesh>
      </group>

      <pointLight ref={bounceLightRef} position={[0, 0, 0.55]} color="#9ACDF2" distance={3.4} decay={2} />
    </group>
  );
}
