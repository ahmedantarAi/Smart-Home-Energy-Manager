import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';
import { getPbrTextures } from '../textures/pbrTextures';
import { mergeStaticGeometries, transformGeometry } from './mergeGeometries';

function createGroundGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 214, 150, 0.92)');
  grad.addColorStop(0.28, 'rgba(255, 184, 96, 0.48)');
  grad.addColorStop(0.62, 'rgba(255, 162, 68, 0.14)');
  grad.addColorStop(1.0, 'rgba(255, 162, 68, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const BOLLARD_POSITIONS: [number, number, number][] = [
  [-2.35, 0.06, 6.45],
  [0.15, 0.06, 6.45],
  [-2.35, 0.06, 8.1],
  [4.35, 0.2, 5.72],
  [7.9, 0.06, 2.05],
  [7.9, 0.06, -1.65],
];

interface UplightSpec {
  pos: [number, number, number];
  yaw: number;
  tilt: number;
  haloScale: number;
}

const UPLIGHT_SPECS: UplightSpec[] = [
  // Hero West Olive dual grazing uplights
  { pos: [-8.45, 0.075, 1.3], yaw: -2.4, tilt: 0.62, haloScale: 2.2 },
  { pos: [-9.2, 0.075, 0.45], yaw: 0.85, tilt: 0.62, haloScale: 2.1 },
  // SW Outer Lawn Olive uplight
  { pos: [-8.95, 0.075, 6.4], yaw: -2.55, tilt: 0.62, haloScale: 2.0 },
  // Rear Cypress uplights
  { pos: [-8.55, 0.075, -6.15], yaw: 2.65, tilt: 0.56, haloScale: 2.2 },
  { pos: [-3.8, 0.075, -6.5], yaw: Math.PI, tilt: 0.54, haloScale: 2.1 },
  // Front-West & Front-East Agave Planter uplights
  { pos: [-6.45, 0.36, 5.38], yaw: Math.PI, tilt: 0.66, haloScale: 1.35 },
  { pos: [5.8, 0.36, 5.18], yaw: Math.PI, tilt: 0.66, haloScale: 1.35 },
];

export function PerimeterAndLighting() {
  const textures = useMemo(() => getPbrTextures(), []);
  const weather = useEnergyStore((s) => s.state?.weather ?? 'SUNNY');
  const isRainy = weather === 'RAINY';

  const postMeshRef = useRef<THREE.InstancedMesh>(null);
  const slatMeshRef = useRef<THREE.InstancedMesh>(null);
  const haloMeshRef = useRef<THREE.InstancedMesh>(null);

  const lensMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const westLightRef = useRef<THREE.PointLight>(null);
  const northLightRef = useRef<THREE.PointLight>(null);

  const glowTexture = useMemo(() => createGroundGlowTexture(), []);

  const {
    plinthWallGeo,
    postGeo,
    slatGeo,
    postMatrices,
    slatMatrices,
    housingGeo,
    lensGeo,
    haloGeo,
    haloEntries,
  } = useMemo(() => {
    const wallParts: THREE.BufferGeometry[] = [];
    const housingParts: THREE.BufferGeometry[] = [];
    const lensParts: THREE.BufferGeometry[] = [];

    const mat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const euler = new THREE.Euler();

    const addBox = (
      target: THREE.BufferGeometry[],
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ) => {
      const box = new THREE.BoxGeometry(w, h, d);
      p.set(x, y, z);
      euler.set(rx, ry, rz);
      q.setFromEuler(euler);
      s.set(1, 1, 1);
      mat.compose(p, q, s);
      target.push(transformGeometry(box, mat));
    };

    // 1. L-Shaped Board-Formed Concrete Plinth Base Walls (North & West rear, trimmed corners with zero overlap)
    // North screen plinth & cap (X: -11.32..+8.40 / cap -11.35..+8.43)
    addBox(wallParts, -1.46, 0.25, -8.2, 19.72, 0.42, 0.24);
    addBox(wallParts, -1.46, 0.475, -8.2, 19.78, 0.036, 0.29);

    // NE Corner low step-down plinth behind utility pole (X: +8.40..+12.31 / cap +8.43..+12.34)
    addBox(wallParts, 10.355, 0.21, -8.2, 3.91, 0.34, 0.24);
    addBox(wallParts, 10.385, 0.395, -8.2, 3.91, 0.034, 0.28);

    // West rear screen plinth (X = -11.20, Z: -8.08..+3.60 / cap Z: -8.055..+3.63)
    addBox(wallParts, -11.2, 0.25, -2.24, 0.24, 0.42, 11.68);
    addBox(wallParts, -11.2, 0.475, -2.2125, 0.29, 0.036, 11.685);

    // West front low step-down garden wall (X = -11.20, Z: +3.60..+6.40 / cap Z: +3.63..+6.43)
    addBox(wallParts, -11.2, 0.23, 5.0, 0.24, 0.38, 2.8);
    addBox(wallParts, -11.2, 0.435, 5.03, 0.29, 0.034, 2.8);

    // 2. Charcoal steel fence posts & horizontal cedar slat matrices
    const pMats: THREE.Matrix4[] = [];
    const sMats: THREE.Matrix4[] = [];
    const northXs = [-11.2, -8.75, -6.3, -3.85, -1.4, 1.05, 3.5, 5.95, 8.4];
    const westZs = [-8.2, -5.84, -3.48, -1.12, 1.24, 3.6];
    const slatYs = [0.54, 0.7, 0.86, 1.02, 1.18];

    for (const nx of northXs) {
      const m = new THREE.Matrix4();
      p.set(nx, 0.88, -8.2);
      q.identity();
      s.set(1, 1, 1);
      m.compose(p, q, s);
      pMats.push(m);
    }
    // Skip corner post at -8.2 (already placed)
    for (let i = 1; i < westZs.length; i++) {
      const m = new THREE.Matrix4();
      p.set(-11.2, 0.88, westZs[i]);
      q.identity();
      s.set(1, 1, 1);
      m.compose(p, q, s);
      pMats.push(m);
    }

    // North bays: 8 bays x 5 slats = 40 slats
    for (let b = 0; b < northXs.length - 1; b++) {
      const midX = (northXs[b] + northXs[b + 1]) * 0.5;
      const bayLen = northXs[b + 1] - northXs[b] - 0.06;
      for (const sy of slatYs) {
        const m = new THREE.Matrix4();
        p.set(midX, sy, -8.2);
        q.identity();
        s.set(bayLen / 2.38, 1, 1);
        m.compose(p, q, s);
        sMats.push(m);
      }
    }

    // West bays: 5 bays x 5 slats = 25 slats
    for (let b = 0; b < westZs.length - 1; b++) {
      const midZ = (westZs[b] + westZs[b + 1]) * 0.5;
      const bayLen = westZs[b + 1] - westZs[b] - 0.06;
      for (const sy of slatYs) {
        const m = new THREE.Matrix4();
        p.set(-11.2, sy, midZ);
        q.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
        s.set(bayLen / 2.38, 1, 1);
        m.compose(p, q, s);
        sMats.push(m);
      }
    }

    // 3. 6 Louvered Bollards + 7 Brass Spike Uplights -> 1 Housing Mesh, 1 Lens Mesh, 1 Halo InstancedMesh
    const halos: { x: number; y: number; z: number; scale: number }[] = [];

    for (const [bx, by, bz] of BOLLARD_POSITIONS) {
      // Base plate
      addBox(housingParts, bx, by + 0.015, bz, 0.13, 0.03, 0.13);
      // Lower body column
      const col = new THREE.CylinderGeometry(0.044, 0.048, 0.34, 10);
      p.set(bx, by + 0.19, bz);
      q.identity();
      s.set(1, 1, 1);
      mat.compose(p, q, s);
      housingParts.push(transformGeometry(col, mat));

      // Top louver cap
      const cap = new THREE.CylinderGeometry(0.056, 0.056, 0.036, 12);
      p.set(bx, by + 0.45, bz);
      mat.compose(p, q, s);
      housingParts.push(transformGeometry(cap, mat));

      // 3 anti-glare vertical louver posts around glass diffuser
      for (let li = 0; li < 3; li++) {
        const la = (li / 3) * Math.PI * 2 + 0.4;
        addBox(
          housingParts,
          bx + Math.cos(la) * 0.046,
          by + 0.395,
          bz + Math.sin(la) * 0.046,
          0.014,
          0.085,
          0.014,
          0,
          -la,
          0,
        );
      }

      // Warm glowing cylindrical diffuser
      const lens = new THREE.CylinderGeometry(0.038, 0.038, 0.072, 10);
      p.set(bx, by + 0.395, bz);
      q.identity();
      mat.compose(p, q, s);
      lensParts.push(transformGeometry(lens, mat));

      halos.push({ x: bx, y: by + 0.026, z: bz, scale: 1.75 });
    }

    for (const up of UPLIGHT_SPECS) {
      const [ux, uy, uz] = up.pos;
      // Ground spike base
      const stake = new THREE.CylinderGeometry(0.022, 0.014, 0.06, 8);
      p.set(ux, uy + 0.02, uz);
      q.identity();
      s.set(1, 1, 1);
      mat.compose(p, q, s);
      housingParts.push(transformGeometry(stake, mat));

      // Angled fixture barrel aimed at tree/planter
      const barrel = new THREE.CylinderGeometry(0.042, 0.036, 0.14, 10);
      euler.set(up.tilt, up.yaw, 0, 'YXZ');
      q.setFromEuler(euler);
      p.set(ux, uy + 0.09, uz);
      mat.compose(p, q, s);
      housingParts.push(transformGeometry(barrel, mat));

      // Recessed warm 2700K optical glass lens at barrel front tip
      const offset = new THREE.Vector3(0, 0.072, 0).applyQuaternion(q);
      const lens = new THREE.CylinderGeometry(0.034, 0.034, 0.012, 10);
      p.set(ux + offset.x, uy + 0.09 + offset.y, uz + offset.z);
      mat.compose(p, q, s);
      lensParts.push(transformGeometry(lens, mat));

      halos.push({ x: ux, y: uy + 0.026, z: uz, scale: up.haloScale });
    }

    const hPlane = new THREE.PlaneGeometry(1, 1);
    hPlane.rotateX(-Math.PI / 2);

    return {
      plinthWallGeo: mergeStaticGeometries(wallParts),
      postGeo: new THREE.BoxGeometry(0.055, 0.88, 0.055),
      slatGeo: new THREE.BoxGeometry(2.38, 0.125, 0.036),
      postMatrices: pMats,
      slatMatrices: sMats,
      housingGeo: mergeStaticGeometries(housingParts),
      lensGeo: mergeStaticGeometries(lensParts),
      haloGeo: hPlane,
      haloEntries: halos,
    };
  }, []);

  useEffect(() => {
    return () => {
      plinthWallGeo.dispose();
      postGeo.dispose();
      slatGeo.dispose();
      housingGeo.dispose();
      lensGeo.dispose();
      haloGeo.dispose();
      glowTexture.dispose();
    };
  }, [plinthWallGeo, postGeo, slatGeo, housingGeo, lensGeo, haloGeo, glowTexture]);

  useLayoutEffect(() => {
    if (postMeshRef.current) {
      postMatrices.forEach((m, i) => postMeshRef.current!.setMatrixAt(i, m));
      postMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (slatMeshRef.current) {
      slatMatrices.forEach((m, i) => slatMeshRef.current!.setMatrixAt(i, m));
      slatMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (haloMeshRef.current) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const p = new THREE.Vector3();
      const s = new THREE.Vector3();
      haloEntries.forEach((h, i) => {
        p.set(h.x, h.y, h.z);
        s.set(h.scale, 1, h.scale);
        m.compose(p, q, s);
        haloMeshRef.current!.setMatrixAt(i, m);
      });
      haloMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [postMatrices, slatMatrices, haloEntries]);

  useFrame(() => {
    const hour = useEnergyStore.getState().continuousHour;
    const eveningOn = THREE.MathUtils.smoothstep(hour, 18.5, 19.0);
    const morningOn = 1.0 - THREE.MathUtils.smoothstep(hour, 5.0, 5.5);
    const nightLevel = hour >= 12 ? eveningOn : morningOn;
    const active = nightLevel > 0.005;

    if (westLightRef.current) {
      westLightRef.current.visible = active;
      westLightRef.current.intensity = active ? 3.4 * nightLevel : 0;
    }
    if (northLightRef.current) {
      northLightRef.current.visible = active;
      northLightRef.current.intensity = active ? 3.0 * nightLevel : 0;
    }
    if (lensMatRef.current) {
      lensMatRef.current.emissiveIntensity = active ? 2.6 * nightLevel : 0;
    }
    if (haloMeshRef.current && haloMatRef.current) {
      haloMeshRef.current.visible = active;
      haloMatRef.current.opacity = active ? 0.4 * nightLevel : 0;
    }
  });

  return (
    <group>
      {/* 1. L-shaped board-formed concrete perimeter plinth wall */}
      <mesh geometry={plinthWallGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.concreteMap}
          bumpMap={textures.concreteBump}
          bumpScale={0.018}
          color={isRainy ? '#9B9B96' : '#BEBDB7'}
          roughness={isRainy ? 0.34 : 0.84}
        />
      </mesh>

      {/* 2. Slim charcoal steel fence posts */}
      <instancedMesh
        ref={postMeshRef}
        args={[postGeo, undefined, postMatrices.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#25292E" metalness={0.68} roughness={0.36} />
      </instancedMesh>

      {/* 3. Horizontal warm cedar privacy slats */}
      <instancedMesh
        ref={slatMeshRef}
        args={[slatGeo, undefined, slatMatrices.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={textures.cedarMap}
          bumpMap={textures.cedarBump}
          bumpScale={0.016}
          color={isRainy ? '#BD9F84' : '#FFFFFF'}
          roughness={isRainy ? 0.42 : 0.74}
        />
      </instancedMesh>

      {/* 4. Merged bollard & brass spike uplight housings */}
      <mesh geometry={housingGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#2B2C2E" metalness={0.66} roughness={0.34} />
      </mesh>

      {/* 5. Warm 2700K emissive diffuser & lens cores (OFF during daylight, ON 19:00-05:00) */}
      <mesh geometry={lensGeo}>
        <meshStandardMaterial
          ref={lensMatRef}
          color="#4B4236"
          emissive="#FFB65C"
          emissiveIntensity={0}
          toneMapped={false}
        />
      </mesh>

      {/* 6. Soft additive warm ground-glow pools under bollards & uplights (culled in daylight) */}
      <instancedMesh
        ref={haloMeshRef}
        args={[haloGeo, undefined, haloEntries.length]}
        visible={false}
      >
        <meshBasicMaterial
          ref={haloMatRef}
          map={glowTexture}
          color="#FFC87A"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
          toneMapped={false}
        />
      </instancedMesh>

      {/* 2 Non-shadow-casting night-only accent PointLights (strictly culled 05:30-18:30) */}
      <pointLight
        ref={westLightRef}
        position={[-8.55, 0.85, 0.9]}
        color="#FFB866"
        intensity={0}
        distance={9.5}
        decay={1.8}
        visible={false}
      />
      <pointLight
        ref={northLightRef}
        position={[-6.8, 0.85, -6.15]}
        color="#FFB35C"
        intensity={0}
        distance={10.5}
        decay={1.8}
        visible={false}
      />
    </group>
  );
}
