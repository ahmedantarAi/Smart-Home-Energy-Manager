import * as THREE from 'three';

export const LAWN_BOUNDS = {
  centerX: 0.5,
  centerZ: 0.3,
  width: 23.2,
  depth: 16.8,
  surfaceY: 0.06,
  minX: -11.01,
  maxX: 12.01,
  minZ: -8.0,
  maxZ: 8.6,
  slabMinX: -11.1,
  slabMaxX: 12.1,
  slabMinZ: -8.1,
  slabMaxZ: 8.7,
} as const;

export interface TreeRingSpec {
  x: number;
  z: number;
  outerRadius: number;
  innerRadius: number;
}

export const TREE_RING_SPECS: TreeRingSpec[] = [
  { x: -8.85, z: 0.85, outerRadius: 0.78, innerRadius: 0.66 },
  { x: -9.25, z: 6.15, outerRadius: 0.64, innerRadius: 0.53 },
  { x: -8.9, z: -6.55, outerRadius: 0.52, innerRadius: 0.42 },
  { x: -7.35, z: -7.05, outerRadius: 0.46, innerRadius: 0.36 },
  { x: -3.8, z: -6.95, outerRadius: 0.48, innerRadius: 0.38 },
  { x: 6.65, z: -7.05, outerRadius: 0.48, innerRadius: 0.38 },
];

interface BoxExclusion {
  cx: number;
  cz: number;
  hx: number;
  hz: number;
  clearance: number;
  aoRange: number;
  aoDepth: number;
}

interface CircleExclusion {
  cx: number;
  cz: number;
  r: number;
  clearance: number;
  aoRange: number;
  aoDepth: number;
}

const BOX_EXCLUSIONS: BoxExclusion[] = [
  // 1. Main Villa Travertine Terrace Plinth (contains house footprint)
  { cx: -0.2, cz: 0.4, hx: 7.1, hz: 5.3, clearance: 0.025, aoRange: 0.62, aoDepth: 0.52 },
  // 2. West Terrace Drainage Gravel Strip
  { cx: -7.41, cz: 0.4, hx: 0.11, hz: 5.3, clearance: 0.048, aoRange: 0.24, aoDepth: 0.28 },
  // 3. North Terrace Drainage Gravel Strip
  { cx: -0.31, cz: -5.01, hx: 7.21, hz: 0.11, clearance: 0.048, aoRange: 0.24, aoDepth: 0.28 },
  // 4. Front Travertine Patio Deck Extension
  { cx: -0.8, cz: 5.85, hx: 5.4, hz: 0.15, clearance: 0.025, aoRange: 0.54, aoDepth: 0.46 },
  // 5. Entry Intermediate Step + Recessed River-Pebble Walkway Bed + 4 Front Stepping Slabs
  { cx: -1.1, cz: 7.26, hx: 1.3, hz: 1.54, clearance: 0.048, aoRange: 0.32, aoDepth: 0.34 },
  // 6. 4 West Garden Travertine Stepping Stones
  { cx: -7.7, cz: 1.15, hx: 0.37, hz: 0.24, clearance: 0.038, aoRange: 0.22, aoDepth: 0.32 },
  { cx: -7.7, cz: 1.9, hx: 0.37, hz: 0.24, clearance: 0.038, aoRange: 0.22, aoDepth: 0.32 },
  { cx: -7.7, cz: 2.65, hx: 0.37, hz: 0.24, clearance: 0.038, aoRange: 0.22, aoDepth: 0.32 },
  { cx: -7.7, cz: 3.4, hx: 0.37, hz: 0.24, clearance: 0.038, aoRange: 0.22, aoDepth: 0.32 },
  // 7. East Technical Concrete Service Apron
  { cx: 7.325, cz: -0.4, hx: 0.425, hz: 2.6, clearance: 0.042, aoRange: 0.48, aoDepth: 0.44 },
  // 8. 3 Architectural Concrete Planters (including coping overhang)
  { cx: -6.45, cz: 5.05, hx: 1.05, hz: 0.6, clearance: 0.045, aoRange: 0.4, aoDepth: 0.48 },
  { cx: 5.8, cz: 4.85, hx: 1.05, hz: 0.6, clearance: 0.045, aoRange: 0.4, aoDepth: 0.48 },
  { cx: -6.85, cz: -4.15, hx: 1.0, hz: 0.58, clearance: 0.045, aoRange: 0.4, aoDepth: 0.48 },
];

const CIRCLE_EXCLUSIONS: CircleExclusion[] = [
  // 9. 6 Concrete Tree-Ring Collars
  ...TREE_RING_SPECS.map((ring) => ({
    cx: ring.x,
    cz: ring.z,
    r: ring.outerRadius,
    clearance: 0.042,
    aoRange: 0.38,
    aoDepth: 0.42,
  })),
  // 10. Utility Grid Pole Concrete Footing Collar
  { cx: 10.2, cz: -4.6, r: 0.3, clearance: 0.045, aoRange: 0.38, aoDepth: 0.42 },
  // 11. Bollard Base Plates
  { cx: -2.35, cz: 6.45, r: 0.13, clearance: 0.03, aoRange: 0.18, aoDepth: 0.22 },
  { cx: 0.15, cz: 6.45, r: 0.13, clearance: 0.03, aoRange: 0.18, aoDepth: 0.22 },
  { cx: -2.35, cz: 8.1, r: 0.13, clearance: 0.03, aoRange: 0.18, aoDepth: 0.22 },
  { cx: 7.9, cz: 2.05, r: 0.13, clearance: 0.03, aoRange: 0.18, aoDepth: 0.22 },
  { cx: 7.9, cz: -1.65, r: 0.13, clearance: 0.03, aoRange: 0.18, aoDepth: 0.22 },
  // Lawn Uplight Spikes
  { cx: -8.45, cz: 1.3, r: 0.15, clearance: 0.03, aoRange: 0.16, aoDepth: 0.18 },
  { cx: -9.2, cz: 0.45, r: 0.15, clearance: 0.03, aoRange: 0.16, aoDepth: 0.18 },
  { cx: -8.95, cz: 6.4, r: 0.15, clearance: 0.03, aoRange: 0.16, aoDepth: 0.18 },
  { cx: -8.55, cz: -6.15, r: 0.15, clearance: 0.03, aoRange: 0.16, aoDepth: 0.18 },
  { cx: -3.8, cz: -6.5, r: 0.15, clearance: 0.03, aoRange: 0.16, aoDepth: 0.18 },
];

const TREE_CANOPY_AO: { x: number; z: number; radius: number; strength: number }[] = [
  { x: -8.85, z: 0.85, radius: 1.9, strength: 0.24 },
  { x: -9.25, z: 6.15, radius: 1.55, strength: 0.2 },
  { x: -8.9, z: -6.55, radius: 1.15, strength: 0.18 },
  { x: -7.35, z: -7.05, radius: 1.05, strength: 0.18 },
  { x: -3.8, z: -6.95, radius: 1.1, strength: 0.18 },
  { x: 6.65, z: -7.05, radius: 1.1, strength: 0.18 },
];

function sdBox2D(x: number, z: number, cx: number, cz: number, hx: number, hz: number): number {
  const dx = Math.abs(x - cx) - hx;
  const dz = Math.abs(z - cz) - hz;
  const ox = Math.max(dx, 0);
  const oz = Math.max(dz, 0);
  return Math.hypot(ox, oz) + Math.min(Math.max(dx, dz), 0);
}

function sdCircle2D(x: number, z: number, cx: number, cz: number, r: number): number {
  return Math.hypot(x - cx, z - cz) - r;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function minClearanceSdf(x: number, z: number): number {
  let minDist = Math.min(
    x - LAWN_BOUNDS.minX,
    LAWN_BOUNDS.maxX - x,
    z - LAWN_BOUNDS.minZ,
    LAWN_BOUNDS.maxZ - z,
  );

  for (let i = 0; i < BOX_EXCLUSIONS.length; i++) {
    const b = BOX_EXCLUSIONS[i];
    const d = sdBox2D(x, z, b.cx, b.cz, b.hx, b.hz) - b.clearance;
    if (d < minDist) minDist = d;
  }

  for (let i = 0; i < CIRCLE_EXCLUSIONS.length; i++) {
    const c = CIRCLE_EXCLUSIONS[i];
    const d = sdCircle2D(x, z, c.cx, c.cz, c.r) - c.clearance;
    if (d < minDist) minDist = d;
  }

  return minDist;
}

export function computeAmbientOcclusionAt(x: number, z: number): number {
  let ao = 1.0;

  // Perimeter curb & L-shaped fence plinth darkening
  const northDist = z - LAWN_BOUNDS.minZ;
  const westDist = x - LAWN_BOUNDS.minX;
  const eastDist = LAWN_BOUNDS.maxX - x;
  const southDist = LAWN_BOUNDS.maxZ - z;

  if (northDist < 0.58) {
    ao *= 1 - 0.38 * (1 - smoothstep(0.0, 0.58, Math.max(0, northDist)));
  }
  if (westDist < 0.56) {
    ao *= 1 - 0.36 * (1 - smoothstep(0.0, 0.56, Math.max(0, westDist)));
  }
  if (eastDist < 0.36) {
    ao *= 1 - 0.24 * (1 - smoothstep(0.0, 0.36, Math.max(0, eastDist)));
  }
  if (southDist < 0.36) {
    ao *= 1 - 0.24 * (1 - smoothstep(0.0, 0.36, Math.max(0, southDist)));
  }

  for (let i = 0; i < BOX_EXCLUSIONS.length; i++) {
    const b = BOX_EXCLUSIONS[i];
    const d = sdBox2D(x, z, b.cx, b.cz, b.hx, b.hz);
    if (d < b.aoRange) {
      const f = 1 - smoothstep(-0.04, b.aoRange, d);
      ao *= 1 - b.aoDepth * f;
    }
  }

  for (let i = 0; i < CIRCLE_EXCLUSIONS.length; i++) {
    const c = CIRCLE_EXCLUSIONS[i];
    const d = sdCircle2D(x, z, c.cx, c.cz, c.r);
    if (d < c.aoRange) {
      const f = 1 - smoothstep(-0.04, c.aoRange, d);
      ao *= 1 - c.aoDepth * f;
    }
  }

  // Subtle tree-canopy drip-zone ambient shading
  for (let i = 0; i < TREE_CANOPY_AO.length; i++) {
    const t = TREE_CANOPY_AO[i];
    const dist = Math.hypot(x - t.x, z - t.z);
    if (dist < t.radius) {
      const f = 1 - smoothstep(0.25, t.radius, dist);
      ao *= 1 - t.strength * f;
    }
  }

  return Math.max(0.42, Math.min(1.0, ao));
}

export interface LawnPointEvaluation {
  valid: boolean;
  edgeDistance: number;
  edgeSoftnessScale: number;
  outwardX: number;
  outwardZ: number;
  ambientShade: number;
}

export function evaluateLawnPoint(x: number, z: number): LawnPointEvaluation {
  const minDist = minClearanceSdf(x, z);
  if (minDist < 0) {
    return {
      valid: false,
      edgeDistance: minDist,
      edgeSoftnessScale: 0,
      outwardX: 0,
      outwardZ: 0,
      ambientShade: 1,
    };
  }

  let outwardX = 0;
  let outwardZ = 0;
  let edgeSoftnessScale = 1.0;

  if (minDist < 0.14) {
    edgeSoftnessScale = 0.66 + 0.34 * smoothstep(0.0, 0.14, minDist);
    const eps = 0.015;
    const gx = minClearanceSdf(x + eps, z) - minClearanceSdf(x - eps, z);
    const gz = minClearanceSdf(x, z + eps) - minClearanceSdf(x, z - eps);
    const len = Math.hypot(gx, gz);
    if (len > 1e-5) {
      const edgeWeight = 1 - smoothstep(0.0, 0.14, minDist);
      outwardX = (gx / len) * 0.12 * edgeWeight;
      outwardZ = (gz / len) * 0.12 * edgeWeight;
    }
  }

  return {
    valid: true,
    edgeDistance: minDist,
    edgeSoftnessScale,
    outwardX,
    outwardZ,
    ambientShade: computeAmbientOcclusionAt(x, z),
  };
}

export function createLawnFoundationAoTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Evaluate smooth SDF at 512x512 then bilinearly upsample to 1024x1024 for fast startup
  const grid = 512;
  const aoGrid = new Float32Array(grid * grid);
  for (let gy = 0; gy < grid; gy++) {
    const wz = LAWN_BOUNDS.slabMinZ + (gy / (grid - 1)) * LAWN_BOUNDS.depth;
    for (let gx = 0; gx < grid; gx++) {
      const wx = LAWN_BOUNDS.slabMinX + (gx / (grid - 1)) * LAWN_BOUNDS.width;
      aoGrid[gy * grid + gx] = computeAmbientOcclusionAt(wx, wz);
    }
  }

  const scale = (grid - 1) / (size - 1);
  for (let py = 0; py < size; py++) {
    const fy = py * scale;
    const y0 = Math.min(grid - 2, Math.floor(fy));
    const ty = fy - y0;
    const row0 = y0 * grid;
    const row1 = (y0 + 1) * grid;

    for (let px = 0; px < size; px++) {
      const fx = px * scale;
      const x0 = Math.min(grid - 2, Math.floor(fx));
      const tx = fx - x0;

      const a = aoGrid[row0 + x0];
      const b = aoGrid[row0 + x0 + 1];
      const c = aoGrid[row1 + x0];
      const d = aoGrid[row1 + x0 + 1];
      const ao = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
      const byte = Math.max(0, Math.min(255, Math.round(ao * 255)));

      const idx = (py * size + px) * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.channel = 1;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
