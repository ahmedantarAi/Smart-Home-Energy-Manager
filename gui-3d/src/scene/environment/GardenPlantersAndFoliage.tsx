import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';
import { WeatherType } from '../../types/energy';
import { getPbrTextures } from '../textures/pbrTextures';
import { TREE_RING_SPECS } from './lawnLayout';
import { mergeStaticGeometries, transformGeometry } from './mergeGeometries';

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Curved tapered sword-leaf geometry (~12 triangles) anchored at y = 0 for Agave rosettes.
 */
function createAgaveBladeGeo(): THREE.BufferGeometry {
  const segs = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const width = 0.058 * (1 - t * 0.88) * (0.75 + Math.sin(t * Math.PI) * 0.45);
    const y = t * 0.42 - t * t * 0.08;
    const z = t * t * 0.19;
    const centerCup = -0.012 * Math.sin(t * Math.PI);

    // Left edge, center keel, right edge
    positions.push(-width, y, z);
    positions.push(0, y + centerCup * 0.4, z + centerCup);
    positions.push(width, y, z);

    uvs.push(0, t, 0.5, t, 1, t);
  }

  for (let i = 0; i < segs; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    indices.push(row, row + 1, next);
    indices.push(row + 1, next + 1, next);
    indices.push(row + 1, row + 2, next + 1);
    indices.push(row + 2, next + 2, next + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Low-poly sculpted cushion-shrub leaf sub-cluster (~24 triangles).
 */
function createShrubSubClusterGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.18, 6, 4);
  const pAttr = g.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pAttr.count; i++) {
    v.fromBufferAttribute(pAttr, i);
    const jitter = 0.84 + hash1(i * 19.7 + 3.1) * 0.32;
    v.x *= jitter;
    v.y *= 0.72 * jitter;
    v.z *= jitter;
    pAttr.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Crossed 3-blade grass tuft geometry (12 triangles, DoubleSide) anchored cleanly at y = 0.
 */
function createGrassTuftGeo(): THREE.BufferGeometry {
  const blades = 3;
  const parts: THREE.BufferGeometry[] = [];

  for (let b = 0; b < blades; b++) {
    const yaw = (b / blades) * Math.PI * 2 + 0.35;
    const tilt = 0.24 + b * 0.05;
    const positions = new Float32Array([
      -0.018, 0, 0,
      0.018, 0, 0,
      -0.01, 0.14, tilt * 0.25,
      0.01, 0.14, tilt * 0.25,
      0.0, 0.29, tilt,
    ]);
    const uvs = new Float32Array([
      0, 0,
      1, 0,
      0.2, 0.5,
      0.8, 0.5,
      0.5, 1,
    ]);
    const indices = [0, 1, 2, 1, 3, 2, 2, 3, 4];

    const g = new THREE.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.rotateY(yaw);
    g.computeVertexNormals();
    parts.push(g);
  }

  return mergeStaticGeometries(parts);
}

/**
 * Rounded flattened river pebble geometry (~20 triangles).
 */
function createRiverPebbleGeo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.055, 5, 3);
  g.scale(1.18, 0.48, 0.92);
  g.computeVertexNormals();
  return g;
}

interface PlanterSpec {
  cx: number;
  cy: number;
  cz: number;
  w: number;
  h: number;
  d: number;
}

const PLANTERS: PlanterSpec[] = [
  // Front-West architectural planter
  { cx: -6.45, cy: 0.22, cz: 5.05, w: 2.05, h: 0.32, d: 1.15 },
  // Front-East architectural planter
  { cx: 5.8, cy: 0.22, cz: 4.85, w: 2.05, h: 0.32, d: 1.15 },
  // NW Courtyard planter (clear of West wall at X = -5.72)
  { cx: -6.85, cy: 0.22, cz: -4.15, w: 1.95, h: 0.32, d: 1.1 },
];

interface InstanceSpec {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
  color: THREE.Color;
  phase: number;
}

export function GardenPlantersAndFoliage() {
  const textures = useMemo(() => getPbrTextures(), []);
  const weather = useEnergyStore((s) => s.state?.weather ?? 'SUNNY');
  const isRainy = weather === 'RAINY';

  const agaveRef = useRef<THREE.InstancedMesh>(null);
  const shrubRef = useRef<THREE.InstancedMesh>(null);
  const grassRef = useRef<THREE.InstancedMesh>(null);
  const pebbleRef = useRef<THREE.InstancedMesh>(null);
  const windRef = useRef(1.0);

  const {
    planterWallGeo,
    mulchGeo,
    agaveGeo,
    shrubGeo,
    grassGeo,
    pebbleGeo,
    agaveInstances,
    shrubInstances,
    grassInstances,
    pebbleInstances,
  } = useMemo(() => {
    const wallParts: THREE.BufferGeometry[] = [];
    const mulchParts: THREE.BufferGeometry[] = [];

    const mat = new THREE.Matrix4();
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
    ) => {
      const box = new THREE.BoxGeometry(w, h, d);
      p.set(x, y, z);
      q.identity();
      s.set(1, 1, 1);
      mat.compose(p, q, s);
      target.push(transformGeometry(box, mat));
    };

    // 1. Hollow 4-wall planter boxes + chamfered coping rims + recessed mulch beds
    for (const pl of PLANTERS) {
      const wallT = 0.095;
      // Front & back walls
      addBox(wallParts, pl.cx, pl.cy, pl.cz + pl.d * 0.5 - wallT * 0.5, pl.w, pl.h, wallT);
      addBox(wallParts, pl.cx, pl.cy, pl.cz - pl.d * 0.5 + wallT * 0.5, pl.w, pl.h, wallT);
      // Left & right walls
      addBox(wallParts, pl.cx - pl.w * 0.5 + wallT * 0.5, pl.cy, pl.cz, wallT, pl.h, pl.d - wallT * 2);
      addBox(wallParts, pl.cx + pl.w * 0.5 - wallT * 0.5, pl.cy, pl.cz, wallT, pl.h, pl.d - wallT * 2);

      // Architectural coping rim lip (top at y = 0.411m, zero coplanar corner overlap)
      const capY = pl.cy + pl.h * 0.5 + 0.015;
      const capT = 0.125;
      const ov = 0.025;
      addBox(wallParts, pl.cx, capY, pl.cz + pl.d * 0.5 - wallT * 0.5, pl.w + ov, 0.032, capT);
      addBox(wallParts, pl.cx, capY, pl.cz - pl.d * 0.5 + wallT * 0.5, pl.w + ov, 0.032, capT);
      addBox(wallParts, pl.cx - pl.w * 0.5 + wallT * 0.5, capY, pl.cz, capT, 0.032, pl.d - wallT - capT);
      addBox(wallParts, pl.cx + pl.w * 0.5 - wallT * 0.5, capY, pl.cz, capT, 0.032, pl.d - wallT - capT);

      // Recessed textured mulch/pebble soil bed inside hollow planter (top at y = 0.355m)
      addBox(mulchParts, pl.cx, pl.cy + pl.h * 0.5 - 0.04, pl.cz, pl.w - wallT * 1.9, 0.03, pl.d - wallT * 1.9);
    }

    // Recessed mulch disks inside all 6 architectural tree-ring collars (solid Y: -0.020..+0.083)
    for (const ring of TREE_RING_SPECS) {
      const disk = new THREE.CylinderGeometry(ring.innerRadius, ring.innerRadius, 0.103, 16);
      p.set(ring.x, 0.0315, ring.z);
      q.identity();
      s.set(1, 1, 1);
      mat.compose(p, q, s);
      mulchParts.push(transformGeometry(disk, mat));
    }

    // 2. Sculptural Agave Rosettes (~110 arched sword blades across 5 rosettes)
    const agaves: InstanceSpec[] = [];
    const agaveCenters: [number, number, number, number, number][] = [
      [-6.85, 0.355, 5.05, 1.05, 22],
      [-5.95, 0.355, 4.98, 0.85, 19],
      [5.35, 0.355, 4.82, 1.02, 22],
      [6.28, 0.355, 4.92, 0.86, 20],
      [-6.55, 0.355, -4.12, 1.05, 24],
    ];
    const agaveInner = new THREE.Color('#4B6C5E');
    const agaveOuter = new THREE.Color('#739384');

    agaveCenters.forEach(([ax, ay, az, scale, count], ai) => {
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const seed = ai * 97 + i * 7;
        const yaw = i * 2.39996 + hash1(seed) * 0.25;
        // Inner blades stand nearly upright; outer blades flare gracefully outward
        const pitch = THREE.MathUtils.lerp(0.14, 1.08, Math.pow(t, 0.85));
        const bladeScale = scale * THREE.MathUtils.lerp(0.62, 1.06, t) * (0.9 + hash1(seed + 1) * 0.2);

        const col = new THREE.Color().copy(agaveInner).lerp(agaveOuter, t);
        agaves.push({
          x: ax + Math.sin(yaw) * t * 0.04,
          y: ay,
          z: az + Math.cos(yaw) * t * 0.04,
          rx: pitch,
          ry: yaw,
          rz: 0,
          sx: bladeScale,
          sy: bladeScale,
          sz: bladeScale,
          color: col,
          phase: seed,
        });
      }
    });

    // 3. Layered Organic Evergreen Cushion Shrubs (~75 sub-clusters across 5 shrubs)
    const shrubs: InstanceSpec[] = [];
    const shrubCenters: [number, number, number, number][] = [
      [-6.38, 0.37, 5.2, 0.92],
      [5.85, 0.37, 4.72, 0.88],
      [-7.25, 0.37, -4.18, 0.98],
      [-6.95, 0.37, -3.95, 0.78],
      [-5.95, 0.37, 5.18, 0.72],
    ];
    const shrubDark = new THREE.Color('#3D5638');
    const shrubMid = new THREE.Color('#516E49');
    const shrubTip = new THREE.Color('#658258');

    shrubCenters.forEach(([sx0, sy0, sz0, sScale], si) => {
      const subCount = 15;
      for (let i = 0; i < subCount; i++) {
        const seed = si * 73 + i * 11;
        const t = i / (subCount - 1);
        const angle = i * 2.39996 + hash1(seed) * 0.4;
        const rad = Math.sqrt(t) * 0.24 * sScale;
        const lift = (1 - t) * 0.14 * sScale + hash1(seed + 1) * 0.04;
        const clScale = (0.72 + hash1(seed + 2) * 0.48) * sScale;

        const sunMix = THREE.MathUtils.clamp((lift / 0.18) * 0.65 + hash1(seed + 3) * 0.35, 0, 1);
        const col = new THREE.Color().copy(shrubDark);
        if (sunMix < 0.5) {
          col.lerp(shrubMid, sunMix * 2);
        } else {
          col.copy(shrubMid).lerp(shrubTip, (sunMix - 0.5) * 2);
        }

        shrubs.push({
          x: sx0 + Math.cos(angle) * rad,
          y: sy0 + lift,
          z: sz0 + Math.sin(angle) * rad,
          rx: (hash1(seed + 4) - 0.5) * 0.3,
          ry: hash1(seed + 5) * Math.PI * 2,
          rz: (hash1(seed + 6) - 0.5) * 0.3,
          sx: clScale,
          sy: clScale * 0.85,
          sz: clScale,
          color: col,
          phase: seed,
        });
      }
    });

    // 4. Ornamental Fountain Grasses (~180 inside the 3 elevated planters; lawn grass is handled by RealisticLawnGrass)
    const grasses: InstanceSpec[] = [];
    const fgDark = new THREE.Color('#6B854F');
    const fgTip = new THREE.Color('#93A86E');

    // 4a. Planter fountain grass tufts (60 per planter = 180)
    PLANTERS.forEach((pl, pi) => {
      for (let i = 0; i < 60; i++) {
        const seed = 1000 + pi * 200 + i * 5;
        const gx = pl.cx + (hash1(seed) - 0.5) * (pl.w - 0.38);
        const gz = pl.cz + (hash1(seed + 1) - 0.5) * (pl.d - 0.38);
        const hScale = 1.05 + hash1(seed + 2) * 0.72;
        const col = new THREE.Color().copy(fgDark).lerp(fgTip, hash1(seed + 3));
        grasses.push({
          x: gx,
          y: 0.355,
          z: gz,
          rx: (hash1(seed + 4) - 0.5) * 0.25,
          ry: hash1(seed + 5) * Math.PI * 2,
          rz: (hash1(seed + 6) - 0.5) * 0.25,
          sx: 0.9 + hash1(seed + 7) * 0.5,
          sy: hScale,
          sz: 0.9 + hash1(seed + 7) * 0.5,
          color: col,
          phase: hash1(seed + 8) * Math.PI * 2,
        });
      }
    });

    // 5. 3D Rounded River Pebbles (~140 stones across planters, tree rings & entry gravel channel)
    const pebbles: InstanceSpec[] = [];
    const pebbleTones = [
      new THREE.Color('#605C56'),
      new THREE.Color('#7C766D'),
      new THREE.Color('#968F84'),
      new THREE.Color('#4E4A45'),
    ];

    for (let i = 0; i < 140; i++) {
      const seed = 5000 + i * 13;
      let px = 0;
      let py = 0.072;
      let pz = 0;

      if (i < 54) {
        // Inside the 3 planters
        const pl = PLANTERS[i % PLANTERS.length];
        px = pl.cx + (hash1(seed) - 0.5) * (pl.w - 0.28);
        pz = pl.cz + (hash1(seed + 1) - 0.5) * (pl.d - 0.28);
        py = 0.365;
      } else if (i < 90) {
        // Inside the 6 tree rings
        const ring = TREE_RING_SPECS[i % TREE_RING_SPECS.length];
        const a = hash1(seed) * Math.PI * 2;
        const r = 0.18 + hash1(seed + 1) * (ring.innerRadius - 0.22);
        px = ring.x + Math.cos(a) * r;
        pz = ring.z + Math.sin(a) * r;
        py = 0.084;
      } else {
        // Entry walkway river-pebble border channel (edges around the 4 stepping slabs)
        const side = i % 2 === 0 ? -1 : 1;
        px = -1.1 + side * (1.16 + hash1(seed) * 0.14);
        pz = 6.32 + hash1(seed + 1) * 2.32;
        py = 0.082;
      }

      const ps = 0.75 + hash1(seed + 2) * 0.85;
      pebbles.push({
        x: px,
        y: py,
        z: pz,
        rx: (hash1(seed + 3) - 0.5) * 0.22,
        ry: hash1(seed + 4) * Math.PI * 2,
        rz: (hash1(seed + 5) - 0.5) * 0.22,
        sx: ps,
        sy: ps * (0.75 + hash1(seed + 6) * 0.4),
        sz: ps * (0.85 + hash1(seed + 7) * 0.3),
        color: pebbleTones[i % pebbleTones.length],
        phase: seed,
      });
    }

    return {
      planterWallGeo: mergeStaticGeometries(wallParts),
      mulchGeo: mergeStaticGeometries(mulchParts),
      agaveGeo: createAgaveBladeGeo(),
      shrubGeo: createShrubSubClusterGeo(),
      grassGeo: createGrassTuftGeo(),
      pebbleGeo: createRiverPebbleGeo(),
      agaveInstances: agaves,
      shrubInstances: shrubs,
      grassInstances: grasses,
      pebbleInstances: pebbles,
    };
  }, []);

  useEffect(() => {
    return () => {
      planterWallGeo.dispose();
      mulchGeo.dispose();
      agaveGeo.dispose();
      shrubGeo.dispose();
      grassGeo.dispose();
      pebbleGeo.dispose();
    };
  }, [planterWallGeo, mulchGeo, agaveGeo, shrubGeo, grassGeo, pebbleGeo]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    const populate = (mesh: THREE.InstancedMesh | null, list: InstanceSpec[]) => {
      if (!mesh) return;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        dummy.position.set(it.x, it.y, it.z);
        dummy.rotation.set(it.rx, it.ry, it.rz);
        dummy.scale.set(it.sx, it.sy, it.sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, it.color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    populate(agaveRef.current, agaveInstances);
    populate(shrubRef.current, shrubInstances);
    populate(grassRef.current, grassInstances);
    populate(pebbleRef.current, pebbleInstances);
  }, [agaveInstances, shrubInstances, grassInstances, pebbleInstances, dummy]);

  useFrame((state, delta) => {
    const mesh = grassRef.current;
    if (!mesh) return;

    const w: WeatherType = useEnergyStore.getState().state?.weather ?? 'SUNNY';
    const targetWind = w === 'RAINY' ? 2.6 : w === 'CLOUDY' ? 1.55 : 1.0;
    windRef.current = THREE.MathUtils.damp(windRef.current, targetWind, 3.0, delta);

    const t = state.clock.elapsedTime;
    const wind = windRef.current;

    for (let i = 0; i < grassInstances.length; i++) {
      const g = grassInstances[i];
      const sway = Math.sin(t * 2.1 + g.phase) * 0.065 * wind;
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(g.rx + sway * 0.55, g.ry, g.rz + sway);
      dummy.scale.set(g.sx, g.sy, g.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {/* 1. Merged architectural concrete planter walls & coping rims */}
      <mesh geometry={planterWallGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.concreteMap}
          bumpMap={textures.concreteBump}
          bumpScale={0.015}
          color={isRainy ? '#686A6A' : '#7B7D7C'}
          roughness={isRainy ? 0.34 : 0.84}
        />
      </mesh>

      {/* 2. Merged textured dark mulch & pebble soil beds */}
      <mesh geometry={mulchGeo} receiveShadow>
        <meshStandardMaterial
          map={textures.pebbleMulchMap}
          bumpMap={textures.pebbleMulchBump}
          bumpScale={0.032}
          color={isRainy ? '#A29A92' : '#FFFFFF'}
          roughness={isRainy ? 0.38 : 0.92}
        />
      </mesh>

      {/* 3. Instanced sculptural Agave rosettes */}
      <instancedMesh
        ref={agaveRef}
        args={[agaveGeo, undefined, agaveInstances.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={isRainy ? '#CFE0D8' : '#FFFFFF'}
          roughness={isRainy ? 0.36 : 0.74}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 4. Instanced organic cushion shrubs */}
      <instancedMesh
        ref={shrubRef}
        args={[shrubGeo, undefined, shrubInstances.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={textures.foliageMap}
          bumpMap={textures.foliageBump}
          bumpScale={0.022}
          color={isRainy ? '#DCE5D8' : '#FFFFFF'}
          roughness={isRainy ? 0.44 : 0.84}
        />
      </instancedMesh>

      {/* 5. Instanced ornamental fountain grasses & lawn-edge grass tufts */}
      <instancedMesh
        ref={grassRef}
        args={[grassGeo, undefined, grassInstances.length]}
        receiveShadow
      >
        <meshStandardMaterial
          color={isRainy ? '#D3DFCC' : '#FFFFFF'}
          roughness={isRainy ? 0.45 : 0.86}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 6. Instanced 3D rounded river pebbles */}
      <instancedMesh
        ref={pebbleRef}
        args={[pebbleGeo, undefined, pebbleInstances.length]}
        receiveShadow
      >
        <meshStandardMaterial
          color={isRainy ? '#C8C4BE' : '#FFFFFF'}
          roughness={isRainy ? 0.18 : 0.78}
          metalness={0.04}
        />
      </instancedMesh>
    </group>
  );
}
