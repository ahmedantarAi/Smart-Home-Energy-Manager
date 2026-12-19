import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';
import { mergeStaticGeometries, transformGeometry } from '../environment/mergeGeometries';
import { getPbrTextures } from '../textures/pbrTextures';

const PANEL_COLS = [-3.12, -1.04, 1.04, 3.12];
const PANEL_ROWS = [-0.86, 0.86];
const TRUSS_XS = [-3.95, -1.98, 0.0, 1.98, 3.95];
const RAIL_ZS = [-1.3, -0.45, 0.45, 1.3];
const TILT_RAD = 0.28; // ~16 deg south-facing architectural tilt

export function SolarRoofArray() {
  const textures = useMemo(() => getPbrTextures(), []);
  const weather = useEnergyStore((s) => s.presentationVisualOverride?.weather ?? s.state?.weather ?? 'SUNNY');
  const solarOutputKw = useEnergyStore((s) => s.state?.solar.currentOutputKw ?? 0);

  const isRainy = weather === 'RAINY';
  const glassClearcoatRoughness = isRainy ? 0.02 : 0.07;

  // Rooftop EMT conduit routing across flat roof (y=0.045), over east fascia (x_world=6.50), down to soffit (y_world=3.40)
  const roofConduitGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.45, 0.09, 0.6),
      new THREE.Vector3(5.35, 0.045, 1.05),
      new THREE.Vector3(6.38, 0.045, 1.2),
      new THREE.Vector3(6.42, -0.06, 1.2),
      new THREE.Vector3(6.42, -0.35, 1.2),
    ]);
    return new THREE.TubeGeometry(curve, 32, 0.026, 10, false);
  }, []);

  const { rackingGeo, framesAndClampsGeo, cellsGeo } = useMemo(() => {
    const rackParts: THREE.BufferGeometry[] = [];
    const frameParts: THREE.BufferGeometry[] = [];
    const cellParts: THREE.BufferGeometry[] = [];

    const arrayMat = new THREE.Matrix4().compose(
      new THREE.Vector3(0, 0.72, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(TILT_RAD, 0, 0)),
      new THREE.Vector3(1, 1, 1),
    );
    const localMat = new THREE.Matrix4();
    const worldMat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();

    const addBox = (
      target: THREE.BufferGeometry[],
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      inTiltedSpace = false,
      customQuat?: THREE.Quaternion,
    ) => {
      const box = new THREE.BoxGeometry(w, h, d);
      p.set(x, y, z);
      if (customQuat) {
        q.copy(customQuat);
      } else {
        q.identity();
      }
      s.set(1, 1, 1);
      localMat.compose(p, q, s);
      if (inTiltedSpace) {
        worldMat.multiplyMatrices(arrayMat, localMat);
        target.push(transformGeometry(box, worldMat));
      } else {
        target.push(transformGeometry(box, localMat));
      }
    };

    // Diagonal brace transform
    const start = new THREE.Vector3(0, 0.98, -1.268);
    const end = new THREE.Vector3(0, 0.03, -0.019);
    const dir = new THREE.Vector3().subVectors(end, start);
    const braceLen = dir.length();
    const braceMid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const braceQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.normalize(),
    );

    // 1. 5 Symmetrical Aluminum A-Frame Support Trusses + Roof Clamps + Combiner Mounting Pad
    for (const tx of TRUSS_XS) {
      addBox(rackParts, tx, 0.015, -0.02, 0.06, 0.03, 2.72);
      for (const fz of [-1.268, -0.019, 1.231]) {
        addBox(rackParts, tx, 0.01, fz, 0.16, 0.02, 0.16);
      }
      addBox(rackParts, tx, 0.16, 1.231, 0.044, 0.29, 0.044);
      addBox(rackParts, tx, 0.34, -0.019, 0.044, 0.65, 0.044);
      addBox(rackParts, tx, 0.52, -1.268, 0.044, 1.01, 0.044);
      addBox(rackParts, tx, braceMid.y, braceMid.z, 0.036, braceLen, 0.036, false, braceQuat);

      // Tilted rafter beam
      addBox(rackParts, tx, -0.068, 0, 0.046, 0.044, 3.16, true);
    }

    // 4 Continuous Anodized Aluminum Mounting Rails
    for (const rz of RAIL_ZS) {
      addBox(rackParts, 0, -0.024, rz, 8.36, 0.042, 0.052, true);
    }

    // Roof Conduit Clamps & DC Combiner Base Pad
    addBox(rackParts, 5.35, 0.035, 1.05, 0.08, 0.05, 0.08);
    addBox(rackParts, 6.1, 0.035, 1.18, 0.08, 0.05, 0.08);
    addBox(rackParts, 4.45, 0.015, 0.6, 0.34, 0.03, 0.3);

    // 2. 8 Coplanar PV Frames + Cell Slabs + 20 Mid/End Rail Clamps + Combiner Cable Glands
    for (const rz of PANEL_ROWS) {
      for (const cx of PANEL_COLS) {
        addBox(frameParts, cx, 0.024, rz, 1.98, 0.045, 1.64, true);
        // Preserve per-panel [0..1] UVs for solarMap/Roughness/Metalness
        addBox(cellParts, cx, 0.049, rz, 1.9, 0.008, 1.56, true);
      }
    }

    // 12 Mid-Clamps between panel columns (-2.08, 0, +2.08) along all 4 rails
    for (const rz of RAIL_ZS) {
      for (const mx of [-2.08, 0.0, 2.08]) {
        addBox(frameParts, mx, 0.022, rz, 0.045, 0.048, 0.058, true);
        addBox(frameParts, mx, 0.051, rz, 0.095, 0.014, 0.056, true);
      }
      // 8 End-Clamps at outer edges (-4.14, +4.14) along all 4 rails
      for (const ex of [-4.14, 4.14]) {
        addBox(frameParts, ex, 0.024, rz, 0.06, 0.05, 0.058, true);
        addBox(frameParts, ex, 0.052, rz, 0.075, 0.012, 0.058, true);
      }
    }

    // Weatherproof MC4 cable glands on DC Combiner Junction Box ([4.45, 0.09, 0.6])
    const glandQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
    for (const gz of [0.54, 0.6, 0.66]) {
      const gland = new THREE.CylinderGeometry(0.016, 0.018, 0.05, 8);
      p.set(4.605, 0.09, gz);
      s.set(1, 1, 1);
      localMat.compose(p, glandQuat, s);
      frameParts.push(transformGeometry(gland, localMat));
    }
    const outputGland = new THREE.CylinderGeometry(0.024, 0.026, 0.05, 8);
    p.set(4.56, 0.09, 0.74);
    localMat.compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), s);
    frameParts.push(transformGeometry(outputGland, localMat));

    return {
      rackingGeo: mergeStaticGeometries(rackParts),
      framesAndClampsGeo: mergeStaticGeometries(frameParts),
      cellsGeo: mergeStaticGeometries(cellParts),
    };
  }, []);

  useEffect(() => {
    return () => {
      roofConduitGeo.dispose();
      rackingGeo.dispose();
      framesAndClampsGeo.dispose();
      cellsGeo.dispose();
    };
  }, [roofConduitGeo, rackingGeo, framesAndClampsGeo, cellsGeo]);

  return (
    <group>
      {/* 1. Merged Aluminum A-Frame Trusses, Rails, Clamps & Combiner Base */}
      <mesh geometry={rackingGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#878F98" metalness={0.84} roughness={0.3} />
      </mesh>

      {/* 2. Merged Dark-Anodized PV Frames, 20 Mid/End Clamps & Combiner Cable Glands */}
      <mesh geometry={framesAndClampsGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#1F2429" metalness={0.78} roughness={0.32} />
      </mesh>

      {/* 3. Merged Monocrystalline Silicon Cell Layer + Tempered Anti-Reflective Glass */}
      <mesh geometry={cellsGeo} receiveShadow>
        <meshPhysicalMaterial
          map={textures.solarMap}
          roughnessMap={textures.solarRoughness}
          metalnessMap={textures.solarMetalness}
          roughness={isRainy ? 0.05 : 0.12}
          metalness={0.38}
          clearcoat={1.0}
          clearcoatRoughness={glassClearcoatRoughness}
          reflectivity={0.96}
          envMapIntensity={1.45}
          emissive="#19345E"
          emissiveIntensity={solarOutputKw > 0.1 ? 0.12 : 0.0}
        />
      </mesh>

      {/* 4. Rooftop DC Combiner Junction Box + Copper Grounding Lug + HV Warning Plaque */}
      <group position={[4.45, 0, 0.6]}>
        <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.28, 0.18, 0.24]} />
          <meshStandardMaterial color="#D5D8DC" metalness={0.35} roughness={0.45} />
        </mesh>
        {/* Top/Front HV caution decal */}
        <mesh position={[0, 0.212, 0.04]}>
          <boxGeometry args={[0.14, 0.004, 0.07]} />
          <meshStandardMaterial color="#F0A429" roughness={0.5} />
        </mesh>
        {/* Copper grounding lug */}
        <mesh position={[-0.148, 0.06, 0]}>
          <boxGeometry args={[0.024, 0.028, 0.036]} />
          <meshStandardMaterial color="#B8734A" metalness={0.85} roughness={0.28} />
        </mesh>
      </group>

      {/* 5. Eave-wrapped metallic conduit run */}
      <mesh geometry={roofConduitGeo} castShadow>
        <meshStandardMaterial color="#9BA2AA" metalness={0.82} roughness={0.3} />
      </mesh>
    </group>
  );
}
