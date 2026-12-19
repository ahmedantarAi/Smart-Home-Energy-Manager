import { useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { useEnergyStore } from '../store/useEnergyStore';
import { CameraRig } from './CameraRig';
import { ShowcaseDirector } from './ShowcaseDirector';
import { PresentationDirector } from '../presentation/PresentationDirector';
import { BatteryInverterWall } from './architecture/BatteryInverterWall';
import { ModernVilla } from './architecture/ModernVilla';
import { UtilityGridPole } from './architecture/UtilityGridPole';
import { LandscapePlinth } from './environment/LandscapePlinth';
import { SkyAndLighting } from './environment/SkyAndLighting';
import { WeatherEffects } from './environment/WeatherEffects';
import { EnergyFlowConduits } from './flows/EnergyFlowConduits';
import { disposePbrTextures } from './textures/pbrTextures';
import { AppliancesGroup } from './interior/AppliancesGroup';
import { RoomFurnishings } from './interior/RoomFurnishings';

export function EcoPulseCanvas() {
  const theme = useEnergyStore((s) => s.theme);
  const initialBg = theme === 'dark' ? '#132033' : '#D7E5F0';
  const contactShadowsRef = useRef<THREE.Group>(null);

  useEffect(() => {
    const group = contactShadowsRef.current;
    if (!group) return;
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.Material) {
        obj.material.polygonOffset = true;
        obj.material.polygonOffsetFactor = -2;
        obj.material.polygonOffsetUnits = -2;
        obj.material.depthWrite = false;
        obj.material.needsUpdate = true;
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      disposePbrTextures();
    };
  }, []);

  return (
    <Canvas
      shadows="soft"
      dpr={[1, 2]}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.04,
      }}
      camera={{ position: [14.5, 9.2, 15.0], fov: 38, near: 0.25, far: 220 }}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <color attach="background" args={[initialBg]} />
      <fog attach="fog" args={[initialBg, 44, 118]} />

      <SkyAndLighting />
      <WeatherEffects />
      <LandscapePlinth />
      <ContactShadows
        ref={contactShadowsRef}
        position={[0, -0.032, 0.2]}
        opacity={0.34}
        scale={28}
        blur={2.4}
        far={5.5}
        resolution={512}
        frames={1}
        depthWrite={false}
        color="#1A222C"
      />

      <ModernVilla />
      <BatteryInverterWall />
      <UtilityGridPole />

      <RoomFurnishings />
      <AppliancesGroup />
      <EnergyFlowConduits />

      <CameraRig />
      <ShowcaseDirector />
      <PresentationDirector />
    </Canvas>
  );
}
