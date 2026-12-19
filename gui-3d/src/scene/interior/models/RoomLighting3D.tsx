import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useEnergyStore } from '../../../store/useEnergyStore';

interface Props {
  active: boolean;
}

const FIXTURE_POSITIONS: [number, number, number][] = [
  [-2.5, 3.18, 0.0],
  [3.1, 3.18, 1.6],
  [3.1, 3.18, -2.0],
];

export function RoomLighting3D({ active }: Props) {
  const livingLightRef = useRef<THREE.PointLight>(null);
  const kitchenLightRef = useRef<THREE.PointLight>(null);
  const utilityLightRef = useRef<THREE.PointLight>(null);
  const fixturesGroupRef = useRef<THREE.Group>(null);
  const intensityRef = useRef(active ? 1 : 0);
  const cutawayAmountRef = useRef(0);

  useFrame((_, delta) => {
    const { cutaway, cameraPreset } = useEnergyStore.getState();
    const targetCutaway = cutaway || cameraPreset === 'interior' ? 1 : 0;
    cutawayAmountRef.current = THREE.MathUtils.damp(cutawayAmountRef.current, targetCutaway, 4.5, delta);
    const t = cutawayAmountRef.current;

    // Lift & hide physical ceiling pendants & recessed downlights along with cutaway roof
    if (fixturesGroupRef.current) {
      fixturesGroupRef.current.position.y = t * 3.6;
      fixturesGroupRef.current.visible = t < 0.96;
    }

    intensityRef.current = THREE.MathUtils.damp(intensityRef.current, active ? 1 : 0, 6.5, delta);
    const k = intensityRef.current;
    if (livingLightRef.current) livingLightRef.current.intensity = 4.5 * k;
    if (kitchenLightRef.current) kitchenLightRef.current.intensity = 3.8 * k;
    if (utilityLightRef.current) utilityLightRef.current.intensity = 2.6 * k;
  });

  return (
    <group>
      <group ref={fixturesGroupRef}>
        {/* Suspended architectural linear pendant over living area + ceiling canopy */}
        <group position={[-2.5, 3.1, 0]}>
          <mesh position={[0, 0.37, 0]}>
            <boxGeometry args={[1.6, 0.02, 0.09]} />
            <meshStandardMaterial color="#23272C" metalness={0.75} roughness={0.35} />
          </mesh>
          {[-0.72, 0.72].map((rx, idx) => (
            <mesh key={idx} position={[rx, 0.19, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.36, 8]} />
              <meshStandardMaterial color="#23272C" metalness={0.75} roughness={0.35} />
            </mesh>
          ))}
          <mesh castShadow>
            <boxGeometry args={[2.1, 0.045, 0.08]} />
            <meshStandardMaterial color="#23272C" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.025, 0]}>
            <boxGeometry args={[1.98, 0.018, 0.06]} />
            <meshStandardMaterial
              color="#FFF4DA"
              emissive="#FFCF86"
              emissiveIntensity={active ? 2.4 : 0.05}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Linear pendant over kitchen island + ceiling canopy */}
        <group position={[3.0, 3.1, 1.9]}>
          <mesh position={[0, 0.37, 0]}>
            <boxGeometry args={[1.1, 0.02, 0.08]} />
            <meshStandardMaterial color="#23272C" metalness={0.75} roughness={0.35} />
          </mesh>
          {[-0.48, 0.48].map((rx, idx) => (
            <mesh key={idx} position={[rx, 0.19, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.36, 8]} />
              <meshStandardMaterial color="#23272C" metalness={0.75} roughness={0.35} />
            </mesh>
          ))}
          <mesh castShadow>
            <boxGeometry args={[1.45, 0.045, 0.075]} />
            <meshStandardMaterial color="#23272C" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.025, 0]}>
            <boxGeometry args={[1.35, 0.018, 0.055]} />
            <meshStandardMaterial
              color="#FFF4DA"
              emissive="#FFCF86"
              emissiveIntensity={active ? 2.3 : 0.05}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* 2 Recessed architectural kitchen ceiling downlights */}
        {[2.2, 4.1].map((kx, idx) => (
          <group key={idx} position={[kx, 3.44, 0.9]}>
            <mesh>
              <cylinderGeometry args={[0.11, 0.11, 0.02, 16]} />
              <meshStandardMaterial color="#25292E" metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh position={[0, -0.012, 0]}>
              <cylinderGeometry args={[0.085, 0.085, 0.008, 16]} />
              <meshStandardMaterial
                color="#FFF4DA"
                emissive="#FFCF86"
                emissiveIntensity={active ? 2.2 : 0.04}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}

        {/* Utility alcove ceiling luminaire */}
        <group position={[3.1, 3.18, -2.0]}>
          <mesh>
            <cylinderGeometry args={[0.2, 0.2, 0.04, 18]} />
            <meshStandardMaterial color="#2A2F35" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.022, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.01, 18]} />
            <meshStandardMaterial
              color="#FFF4DA"
              emissive="#FFCF86"
              emissiveIntensity={active ? 2.1 : 0.05}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>

      {/* Permanent wall-mounted Smart Glass Touch Dimmer Panel on North Living wall (stays clickable during cutaway) */}
      <group position={[-0.55, 1.35, -3.56]}>
        <mesh castShadow>
          <boxGeometry args={[0.16, 0.24, 0.02]} />
          <meshStandardMaterial color="#252A30" metalness={0.55} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0, 0.012]}>
          <boxGeometry args={[0.135, 0.21, 0.006]} />
          <meshStandardMaterial color="#14181D" roughness={0.14} metalness={0.25} />
        </mesh>
        {/* Glowing emerald/warm touch dimmer slider bar */}
        <mesh position={[0, 0.01, 0.017]}>
          <boxGeometry args={[0.024, 0.12, 0.004]} />
          <meshStandardMaterial
            color={active ? '#FFD28A' : '#3A4148'}
            emissive={active ? '#FFBE66' : '#000000'}
            emissiveIntensity={active ? 2.0 : 0}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, -0.075, 0.017]}>
          <sphereGeometry args={[0.01, 10, 10]} />
          <meshStandardMaterial
            color={active ? '#34B37E' : '#586068'}
            emissive={active ? '#34B37E' : '#000000'}
            emissiveIntensity={active ? 1.8 : 0}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Real dynamic interior illumination remains active during cutaway */}
      <pointLight ref={livingLightRef} position={FIXTURE_POSITIONS[0]} color="#FFE2B3" distance={11} decay={1.6} />
      <pointLight ref={kitchenLightRef} position={FIXTURE_POSITIONS[1]} color="#FFE7C2" distance={9} decay={1.6} />
      <pointLight ref={utilityLightRef} position={FIXTURE_POSITIONS[2]} color="#FFF0D8" distance={7} decay={1.7} />
    </group>
  );
}
