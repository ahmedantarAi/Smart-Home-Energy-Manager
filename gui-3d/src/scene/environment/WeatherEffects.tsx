import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';
import { WeatherType } from '../../types/energy';

interface CloudPuff {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
}

interface CloudClusterDef {
  baseX: number;
  y: number;
  z: number;
  speed: number;
  puffs: CloudPuff[];
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function fbm(x: number, y: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    sum += amp * valueNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

// Deterministic 256x256 FBM cloud-billow texture with radial falloff reaching 0 by r = 0.90
function createCloudBillowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let py = 0; py < size; py++) {
    const ny = (py / (size - 1)) * 2 - 1;
    for (let px = 0; px < size; px++) {
      const nx = (px / (size - 1)) * 2 - 1;
      // Slightly wider elliptical silhouette for natural cumulus flattening
      const r = Math.sqrt(nx * nx * 0.92 + ny * ny * 1.18);
      let alpha = 0;
      if (r < 0.9) {
        const edge = 1 - r / 0.9;
        const radial = edge * edge * (3 - 2 * edge);
        const n = fbm((nx + 1.5) * 2.4, (ny + 1.5) * 2.4);
        const wisp = Math.max(0, Math.min(1, (radial * 0.72 + n * 0.48 - 0.14) * 1.38));
        alpha = wisp * radial;
      }

      // Subtle vertical cloud shading: brighter sun-kissed top, softer underside
      const topLight = Math.max(0, Math.min(1, 0.86 - ny * 0.16));
      const shade = Math.round(220 + topLight * 35);
      const idx = (py * size + px) * 4;
      data[idx] = shade;
      data[idx + 1] = shade;
      data[idx + 2] = Math.min(255, shade + 4);
      data[idx + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildCluster(
  seed: number,
  baseX: number,
  y: number,
  z: number,
  puffCount: number,
  spreadX: number,
  spreadY: number,
  baseScale: number,
  speed: number,
): CloudClusterDef {
  const puffs: CloudPuff[] = [];
  for (let i = 0; i < puffCount; i++) {
    const r1 = hash2(seed * 17 + i, 3.1) - 0.5;
    const r2 = hash2(seed * 23 + i, 7.7) - 0.5;
    const r3 = hash2(seed * 31 + i, 11.3) - 0.5;
    const r4 = hash2(seed * 41 + i, 19.9);
    const sx = baseScale * (0.85 + r4 * 0.7);
    puffs.push({
      x: r1 * spreadX,
      y: r2 * spreadY,
      z: r3 * (spreadX * 0.32),
      sx,
      sy: sx * (0.46 + r4 * 0.14),
    });
  }
  return { baseX, y, z, speed, puffs };
}

// 3 layered decks totaling 56 soft-billow sprite puffs across a 110m x 85m canopy
const HIGH_WISPS: CloudClusterDef[] = [
  buildCluster(1, -38, 32.5, -28, 4, 9.5, 1.4, 15.0, 0.34),
  buildCluster(2, 12, 34.0, -34, 4, 10.5, 1.4, 16.5, 0.28),
  buildCluster(3, 42, 31.5, 18, 4, 8.5, 1.2, 14.0, 0.38),
  buildCluster(4, -22, 33.0, 26, 4, 9.0, 1.3, 15.0, 0.31),
];

const MID_BILLOWS: CloudClusterDef[] = [
  buildCluster(5, -44, 25.5, -22, 5, 11.0, 2.0, 17.5, 0.45),
  buildCluster(6, -12, 26.8, -32, 5, 12.0, 2.2, 19.0, 0.41),
  buildCluster(7, 26, 25.0, -18, 5, 11.5, 2.0, 18.0, 0.48),
  buildCluster(8, -26, 26.2, 24, 5, 10.5, 1.8, 17.0, 0.44),
  buildCluster(9, 18, 27.0, 32, 4, 10.0, 1.8, 16.5, 0.39),
];

const STORM_DECK: CloudClusterDef[] = [
  buildCluster(10, -32, 20.5, -16, 4, 13.0, 2.0, 21.0, 0.62),
  buildCluster(11, 8, 21.5, -24, 4, 13.5, 2.2, 22.0, 0.56),
  buildCluster(12, 38, 20.0, 12, 4, 12.5, 2.0, 20.5, 0.65),
  buildCluster(13, -10, 22.0, 22, 4, 13.0, 2.0, 21.0, 0.58),
];

const RAIN_COUNT = 640;

const MIST_CARDS: [number, number, number, number, number][] = [
  [-22, 2.6, -18, 24, 7.5],
  [20, 2.8, -16, 26, 8.0],
  [-24, 2.5, 14, 22, 7.0],
  [24, 2.7, 16, 25, 7.5],
  [0, 3.1, -24, 28, 8.5],
  [2, 2.4, 22, 24, 7.0],
];

export function WeatherEffects() {
  const highGroupRef = useRef<THREE.Group>(null);
  const midGroupRef = useRef<THREE.Group>(null);
  const stormGroupRef = useRef<THREE.Group>(null);
  const mistGroupRef = useRef<THREE.Group>(null);
  const rainMeshRef = useRef<THREE.InstancedMesh>(null);

  const cloudTexture = useMemo(() => createCloudBillowTexture(), []);

  const materials = useMemo(() => {
    const high = new THREE.SpriteMaterial({
      map: cloudTexture,
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      fog: false,
    });
    const mid = new THREE.SpriteMaterial({
      map: cloudTexture,
      color: '#E6ECF2',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    const storm = new THREE.SpriteMaterial({
      map: cloudTexture,
      color: '#485463',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    const mist = new THREE.SpriteMaterial({
      map: cloudTexture,
      color: '#9BA8B6',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: true,
    });
    return { high, mid, storm, mist };
  }, [cloudTexture]);

  useEffect(() => {
    return () => {
      materials.high.dispose();
      materials.mid.dispose();
      materials.storm.dispose();
      materials.mist.dispose();
      cloudTexture.dispose();
    };
  }, [materials, cloudTexture]);

  const rainSeeds = useMemo(() => {
    const arr: { x: number; y: number; z: number; speed: number; lenScale: number }[] = [];
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = hash2(i, 12.98);
      const ry = hash2(i, 78.23);
      const rz = hash2(i, 45.16);
      const rl = hash2(i, 91.7);
      arr.push({
        x: (rx - 0.5) * 28,
        y: ry * 15 + 0.4,
        z: (rz - 0.5) * 24,
        speed: 14.5 + rl * 5.5,
        lenScale: 0.8 + rl * 0.55,
      });
    }
    return arr;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const scratch = useMemo(
    () => ({
      highDay: new THREE.Color('#FAFBFD'),
      highOvercast: new THREE.Color('#DCE3EB'),
      highStorm: new THREE.Color('#6B7785'),
      midDay: new THREE.Color('#E3E9F0'),
      midStorm: new THREE.Color('#525F6E'),
      stormDay: new THREE.Color('#3D4754'),
      goldenTint: new THREE.Color('#F39A62'),
      nightTint: new THREE.Color('#1E2C40'),
      mistDay: new THREE.Color('#9AA7B4'),
      mistNight: new THREE.Color('#1C2838'),
      targetHigh: new THREE.Color(),
      targetMid: new THREE.Color(),
      targetStorm: new THREE.Color(),
      targetMist: new THREE.Color(),
    }),
    [],
  );

  const opacitiesRef = useRef({ high: 0.26, mid: 0, storm: 0, mist: 0 });

  useFrame((frameState, delta) => {
    const store = useEnergyStore.getState();
    const hour = store.continuousHour;
    const w: WeatherType = store.presentationVisualOverride?.weather ?? store.state?.weather ?? 'SUNNY';

    const sunAngle = ((hour - 6) / 12) * Math.PI;
    const elevation = Math.sin(sunAngle);
    const dayFactor = THREE.MathUtils.smoothstep(elevation, -0.09, 0.26);
    const nightFactor = 1.0 - dayFactor;
    const dawnFactor = Math.max(0, 1 - Math.abs(hour - 6.15) / 1.15);
    const sunsetFactor = Math.max(0, 1 - Math.abs(hour - 17.65) / 1.35);
    const twilightFactor = Math.max(dawnFactor, sunsetFactor);

    // Target deck opacities per weather condition
    const targetHighOp = w === 'SUNNY' ? 0.26 : w === 'CLOUDY' ? 0.72 : 0.85;
    const targetMidOp = w === 'SUNNY' ? 0.0 : w === 'CLOUDY' ? 0.78 : 0.88;
    const targetStormOp = w === 'RAINY' ? 0.92 : 0.0;
    const targetMistOp = w === 'RAINY' ? 0.11 : 0.0;

    opacitiesRef.current.high = THREE.MathUtils.damp(opacitiesRef.current.high, targetHighOp, 3.2, delta);
    opacitiesRef.current.mid = THREE.MathUtils.damp(opacitiesRef.current.mid, targetMidOp, 3.2, delta);
    opacitiesRef.current.storm = THREE.MathUtils.damp(opacitiesRef.current.storm, targetStormOp, 3.2, delta);
    opacitiesRef.current.mist = THREE.MathUtils.damp(opacitiesRef.current.mist, targetMistOp, 3.0, delta);

    // Time-of-day cloud tinting (golden-hour coral/amber rim, crisp white midday, deep indigo night)
    scratch.targetHigh.copy(w === 'RAINY' ? scratch.highStorm : w === 'CLOUDY' ? scratch.highOvercast : scratch.highDay);
    scratch.targetHigh.lerp(scratch.goldenTint, twilightFactor * (w === 'RAINY' ? 0.18 : 0.58));
    scratch.targetHigh.lerp(scratch.nightTint, nightFactor * 0.84);

    scratch.targetMid.copy(w === 'RAINY' ? scratch.midStorm : scratch.midDay);
    scratch.targetMid.lerp(scratch.goldenTint, twilightFactor * (w === 'RAINY' ? 0.16 : 0.48));
    scratch.targetMid.lerp(scratch.nightTint, nightFactor * 0.86);

    scratch.targetStorm.copy(scratch.stormDay);
    scratch.targetStorm.lerp(scratch.goldenTint, twilightFactor * 0.14);
    scratch.targetStorm.lerp(scratch.nightTint, nightFactor * 0.78);

    scratch.targetMist.copy(scratch.mistDay).lerp(scratch.mistNight, nightFactor * 0.82);

    materials.high.color.copy(scratch.targetHigh);
    materials.high.opacity = opacitiesRef.current.high;
    materials.mid.color.copy(scratch.targetMid);
    materials.mid.opacity = opacitiesRef.current.mid;
    materials.storm.color.copy(scratch.targetStorm);
    materials.storm.opacity = opacitiesRef.current.storm;
    materials.mist.color.copy(scratch.targetMist);
    materials.mist.opacity = opacitiesRef.current.mist;

    const elapsed = frameState.clock.elapsedTime;
    const span = 116;

    const animateDeck = (group: THREE.Group | null, defs: CloudClusterDef[], opacity: number) => {
      if (!group) return;
      group.visible = opacity > 0.015;
      if (!group.visible) return;
      group.children.forEach((cluster, idx) => {
        const def = defs[idx];
        const shifted = (((def.baseX + elapsed * def.speed + span * 0.5) % span) + span) % span - span * 0.5;
        cluster.position.x = shifted;
      });
    };

    animateDeck(highGroupRef.current, HIGH_WISPS, opacitiesRef.current.high);
    animateDeck(midGroupRef.current, MID_BILLOWS, opacitiesRef.current.mid);
    animateDeck(stormGroupRef.current, STORM_DECK, opacitiesRef.current.storm);

    if (mistGroupRef.current) {
      mistGroupRef.current.visible = opacitiesRef.current.mist > 0.01;
      if (mistGroupRef.current.visible) {
        mistGroupRef.current.children.forEach((sprite, idx) => {
          const base = MIST_CARDS[idx];
          sprite.position.x = base[0] + Math.sin(elapsed * 0.18 + idx * 1.4) * 2.2;
        });
      }
    }

    if (rainMeshRef.current) {
      const isRain = w === 'RAINY';
      rainMeshRef.current.visible = isRain;
      if (isRain) {
        for (let i = 0; i < RAIN_COUNT; i++) {
          const drop = rainSeeds[i];
          drop.y -= drop.speed * delta;
          drop.x -= 2.4 * delta;
          if (drop.y < 0.15) {
            drop.y = 15.2;
            drop.x = (hash2(i, Math.floor(elapsed * 10)) - 0.5) * 28 + 1.4;
          }
          dummy.position.set(drop.x, drop.y, drop.z);
          dummy.rotation.set(0, 0, 0.16);
          dummy.scale.set(1, drop.lenScale, 1);
          dummy.updateMatrix();
          rainMeshRef.current.setMatrixAt(i, dummy.matrix);
        }
        rainMeshRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  const renderDeck = (
    ref: React.RefObject<THREE.Group>,
    defs: CloudClusterDef[],
    material: THREE.SpriteMaterial,
    keyPrefix: string,
  ) => (
    <group ref={ref}>
      {defs.map((cluster, ci) => (
        <group key={`${keyPrefix}-${ci}`} position={[cluster.baseX, cluster.y, cluster.z]}>
          {cluster.puffs.map((p, pi) => (
            <sprite key={pi} position={[p.x, p.y, p.z]} scale={[p.sx, p.sy, 1]} material={material} />
          ))}
        </group>
      ))}
    </group>
  );

  return (
    <group>
      {renderDeck(highGroupRef, HIGH_WISPS, materials.high, 'high')}
      {renderDeck(midGroupRef, MID_BILLOWS, materials.mid, 'mid')}
      {renderDeck(stormGroupRef, STORM_DECK, materials.storm, 'storm')}

      <group ref={mistGroupRef} visible={false}>
        {MIST_CARDS.map(([x, y, z, sx, sy], idx) => (
          <sprite key={idx} position={[x, y, z]} scale={[sx, sy, 1]} material={materials.mist} />
        ))}
      </group>

      <instancedMesh ref={rainMeshRef} args={[undefined, undefined, RAIN_COUNT]} visible={false}>
        <cylinderGeometry args={[0.007, 0.007, 0.55, 3]} />
        <meshBasicMaterial color="#BFD3E6" transparent opacity={0.44} depthWrite={false} fog={false} />
      </instancedMesh>
    </group>
  );
}
