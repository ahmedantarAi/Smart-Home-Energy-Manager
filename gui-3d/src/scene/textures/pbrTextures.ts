import * as THREE from 'three';

export interface PbrTextureBundle {
  stuccoMap: THREE.CanvasTexture;
  stuccoBump: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  oakMap: THREE.CanvasTexture;
  oakRoughness: THREE.CanvasTexture;
  oakBump: THREE.CanvasTexture;
  tileMap: THREE.CanvasTexture;
  tileBump: THREE.CanvasTexture;
  cedarMap: THREE.CanvasTexture;
  cedarBump: THREE.CanvasTexture;
  solarMap: THREE.CanvasTexture;
  solarRoughness: THREE.CanvasTexture;
  solarMetalness: THREE.CanvasTexture;
  brushedMetalMap: THREE.CanvasTexture;
  brushedRoughness: THREE.CanvasTexture;
  turfMap: THREE.CanvasTexture;
  turfNormal: THREE.CanvasTexture;
  turfBump: THREE.CanvasTexture;
  turfRoughness: THREE.CanvasTexture;
  travertineMap: THREE.CanvasTexture;
  travertineBump: THREE.CanvasTexture;
  travertineRoughness: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  foliageMap: THREE.CanvasTexture;
  foliageBump: THREE.CanvasTexture;
  pebbleMulchMap: THREE.CanvasTexture;
  pebbleMulchBump: THREE.CanvasTexture;
  fabricMap: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  rugMap: THREE.CanvasTexture;
  rugBump: THREE.CanvasTexture;
}

let cachedBundle: PbrTextureBundle | null = null;

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function toTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  colorSpace: THREE.ColorSpace = THREE.NoColorSpace,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = colorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper so procedural textures never flicker
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

const NOISE_LUT_SIZE = 256;
const NOISE_LUT = new Float32Array(NOISE_LUT_SIZE * NOISE_LUT_SIZE);
for (let y = 0; y < NOISE_LUT_SIZE; y++) {
  for (let x = 0; x < NOISE_LUT_SIZE; x++) {
    NOISE_LUT[y * NOISE_LUT_SIZE + x] = hash2(x, y);
  }
}

// Seamless periodic value noise using precomputed 256x256 LUT
function valueNoise(x: number, y: number, period = 256): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = (((xi % period) + period) % period) & 255;
  const y0 = (((yi % period) + period) % period) & 255;
  const x1 = ((((xi + 1) % period) + period) % period) & 255;
  const y1 = ((((yi + 1) % period) + period) % period) & 255;
  const a = NOISE_LUT[y0 * NOISE_LUT_SIZE + x0];
  const b = NOISE_LUT[y0 * NOISE_LUT_SIZE + x1];
  const c = NOISE_LUT[y1 * NOISE_LUT_SIZE + x0];
  const d = NOISE_LUT[y1 * NOISE_LUT_SIZE + x1];
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function fbm(x: number, y: number, basePeriod = 8): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    sum += amp * valueNoise(x * freq, y * freq, basePeriod * freq);
    freq *= 2;
    amp *= 0.5;
  }
  return sum;
}

function createStucco(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);

  ctxMap.fillStyle = '#EFECE5';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, size, size);

  for (let i = 0; i < 18000; i++) {
    const x = hash2(i, 1) * size;
    const y = hash2(i, 2) * size;
    const r = 0.6 + hash2(i, 3) * 1.8;
    const delta = (hash2(i, 4) - 0.5) * 18;
    const base = Math.round(237 + delta);
    ctxMap.fillStyle = `rgb(${base}, ${base - 3}, ${base - 9})`;
    ctxMap.fillRect(x, y, r, r);

    const b = Math.round(128 + delta * 3.2);
    ctxBump.fillStyle = `rgb(${b}, ${b}, ${b})`;
    ctxBump.fillRect(x, y, r, r);
  }

  return {
    map: toTexture(cMap, 2.5, 2.5, THREE.SRGBColorSpace),
    bump: toTexture(cBump, 2.5, 2.5),
  };
}

function createConcrete(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);

  ctxMap.fillStyle = '#D6D4CE';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#848484';
  ctxBump.fillRect(0, 0, size, size);

  for (let i = 0; i < 14000; i++) {
    const x = hash2(i, 11) * size;
    const y = hash2(i, 12) * size;
    const w = 1 + hash2(i, 13) * 2.5;
    const delta = (hash2(i, 14) - 0.5) * 22;
    const v = Math.round(212 + delta);
    ctxMap.fillStyle = `rgb(${v}, ${v - 1}, ${v - 4})`;
    ctxMap.fillRect(x, y, w, w);

    const b = Math.round(128 + delta * 2.6);
    ctxBump.fillStyle = `rgb(${b}, ${b}, ${b})`;
    ctxBump.fillRect(x, y, w, w);
  }

  // Architectural expansion joints (2x2 slab grid)
  ctxMap.strokeStyle = 'rgba(130, 128, 122, 0.45)';
  ctxMap.lineWidth = 2;
  ctxBump.strokeStyle = '#363636';
  ctxBump.lineWidth = 2;
  for (const pos of [0, size / 2]) {
    ctxMap.beginPath();
    ctxMap.moveTo(pos, 0);
    ctxMap.lineTo(pos, size);
    ctxMap.moveTo(0, pos);
    ctxMap.lineTo(size, pos);
    ctxMap.stroke();

    ctxBump.beginPath();
    ctxBump.moveTo(pos, 0);
    ctxBump.lineTo(pos, size);
    ctxBump.moveTo(0, pos);
    ctxBump.lineTo(size, pos);
    ctxBump.stroke();
  }

  return {
    map: toTexture(cMap, 4, 4, THREE.SRGBColorSpace),
    bump: toTexture(cBump, 4, 4),
  };
}

function createOakFloor(): {
  map: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);

  const plankRows = 8;
  const plankH = size / plankRows;

  for (let row = 0; row < plankRows; row++) {
    const y = row * plankH;
    const offset = ((row * 173) % size);
    const segments = [0, offset, size];
    segments.sort((a, b) => a - b);

    for (let s = 0; s < segments.length - 1; s++) {
      const x0 = segments[s];
      const w = segments[s + 1] - x0;
      if (w <= 2) continue;

      const toneShift = (hash2(row, s + 1) - 0.5) * 18;
      const r = Math.round(186 + toneShift);
      const g = Math.round(146 + toneShift * 0.85);
      const b = Math.round(104 + toneShift * 0.65);

      ctxMap.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctxMap.fillRect(x0, y, w, plankH);

      const roughVal = Math.round(125 + hash2(row + 7, s) * 35);
      ctxRough.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      ctxRough.fillRect(x0, y, w, plankH);

      ctxBump.fillStyle = '#888888';
      ctxBump.fillRect(x0, y, w, plankH);

      // Fine wood grain lines
      for (let gLine = 0; gLine < 18; gLine++) {
        const gy = y + 3 + hash2(row * 31 + gLine, s) * (plankH - 6);
        ctxMap.strokeStyle = `rgba(110, 74, 44, ${0.08 + hash2(gLine, row) * 0.1})`;
        ctxMap.lineWidth = 1;
        ctxMap.beginPath();
        ctxMap.moveTo(x0, gy);
        ctxMap.bezierCurveTo(
          x0 + w * 0.33,
          gy + (hash2(gLine, 2) - 0.5) * 4,
          x0 + w * 0.66,
          gy + (hash2(gLine, 3) - 0.5) * 4,
          x0 + w,
          gy,
        );
        ctxMap.stroke();
      }

      // Plank seams
      ctxMap.strokeStyle = 'rgba(84, 58, 36, 0.55)';
      ctxMap.lineWidth = 1.5;
      ctxMap.strokeRect(x0, y, w, plankH);

      ctxBump.strokeStyle = '#303030';
      ctxBump.lineWidth = 2;
      ctxBump.strokeRect(x0, y, w, plankH);
    }
  }

  return {
    map: toTexture(cMap, 3.2, 3.2, THREE.SRGBColorSpace),
    rough: toTexture(cRough, 3.2, 3.2),
    bump: toTexture(cBump, 3.2, 3.2),
  };
}

function createTileFloor(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);

  ctxMap.fillStyle = '#DFDDD7';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#909090';
  ctxBump.fillRect(0, 0, size, size);

  const cells = 4;
  const cell = size / cells;
  for (let gx = 0; gx < cells; gx++) {
    for (let gy = 0; gy < cells; gy++) {
      const shade = Math.round(220 + (hash2(gx, gy) - 0.5) * 10);
      ctxMap.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade - 6})`;
      ctxMap.fillRect(gx * cell + 2, gy * cell + 2, cell - 4, cell - 4);
    }
  }
  ctxMap.strokeStyle = '#B8B5AE';
  ctxMap.lineWidth = 3;
  ctxBump.strokeStyle = '#404040';
  ctxBump.lineWidth = 3;
  for (let i = 0; i <= cells; i++) {
    const p = i * cell;
    ctxMap.beginPath();
    ctxMap.moveTo(p, 0);
    ctxMap.lineTo(p, size);
    ctxMap.moveTo(0, p);
    ctxMap.lineTo(size, p);
    ctxMap.stroke();
    ctxBump.beginPath();
    ctxBump.moveTo(p, 0);
    ctxBump.lineTo(p, size);
    ctxBump.moveTo(0, p);
    ctxBump.lineTo(size, p);
    ctxBump.stroke();
  }

  return {
    map: toTexture(cMap, 2.5, 2.5, THREE.SRGBColorSpace),
    bump: toTexture(cBump, 2.5, 2.5),
  };
}

function createCedarSoffit(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);

  const slats = 12;
  const slatH = size / slats;
  for (let i = 0; i < slats; i++) {
    const y = i * slatH;
    const shift = (hash2(i, 9) - 0.5) * 16;
    ctxMap.fillStyle = `rgb(${Math.round(148 + shift)}, ${Math.round(102 + shift * 0.7)}, ${Math.round(66 + shift * 0.5)})`;
    ctxMap.fillRect(0, y, size, slatH - 3);
    ctxMap.fillStyle = '#3C2A1E';
    ctxMap.fillRect(0, y + slatH - 3, size, 3);

    ctxBump.fillStyle = '#8C8C8C';
    ctxBump.fillRect(0, y, size, slatH - 3);
    ctxBump.fillStyle = '#2A2A2A';
    ctxBump.fillRect(0, y + slatH - 3, size, 3);
  }
  return {
    map: toTexture(cMap, 2, 2, THREE.SRGBColorSpace),
    bump: toTexture(cBump, 2, 2),
  };
}

function createSolarCellTextures(): {
  map: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
  metal: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 1024;
  const [cMap, ctxMap] = makeCanvas(w, h);
  const [cRough, ctxRough] = makeCanvas(w, h);
  const [cMetal, ctxMetal] = makeCanvas(w, h);

  // Outer dark-anodized module perimeter bevel & light backsheet grid
  ctxMap.fillStyle = '#D4D9DF';
  ctxMap.fillRect(0, 0, w, h);
  ctxMap.strokeStyle = '#1E2329';
  ctxMap.lineWidth = 14;
  ctxMap.strokeRect(7, 7, w - 14, h - 14);
  ctxRough.fillStyle = '#222222';
  ctxRough.fillRect(0, 0, w, h);
  ctxMetal.fillStyle = '#202020';
  ctxMetal.fillRect(0, 0, w, h);

  const cols = 6;
  const rows = 10;
  const pad = 22;
  const gap = 8;
  const cellW = (w - pad * 2 - gap * (cols - 1)) / cols;
  const cellH = (h - pad * 2 - gap * (rows - 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * (cellW + gap);
      const y = pad + r * (cellH + gap);
      const chamfer = 10;

      // Monocrystalline silicon wafer polygon with chamfered corners
      const drawWafer = (ctx: CanvasRenderingContext2D) => {
        ctx.beginPath();
        ctx.moveTo(x + chamfer, y);
        ctx.lineTo(x + cellW - chamfer, y);
        ctx.lineTo(x + cellW, y + chamfer);
        ctx.lineTo(x + cellW, y + cellH - chamfer);
        ctx.lineTo(x + cellW - chamfer, y + cellH);
        ctx.lineTo(x + chamfer, y + cellH);
        ctx.lineTo(x, y + cellH - chamfer);
        ctx.lineTo(x, y + chamfer);
        ctx.closePath();
      };

      const vShift = Math.round((hash2(r, c) - 0.5) * 14);
      ctxMap.fillStyle = `rgb(${13 + vShift}, ${29 + vShift}, ${64 + Math.round(vShift * 1.2)})`;
      drawWafer(ctxMap);
      ctxMap.fill();

      // Subtle glossy silicon specular
      ctxRough.fillStyle = '#141414';
      drawWafer(ctxRough);
      ctxRough.fill();

      ctxMetal.fillStyle = '#525252';
      drawWafer(ctxMetal);
      ctxMetal.fill();

      // Crisp fine horizontal collector fingers
      ctxMap.strokeStyle = 'rgba(182, 206, 236, 0.28)';
      ctxMap.lineWidth = 1;
      for (let f = 1; f < 10; f++) {
        const fy = y + (cellH / 10) * f;
        ctxMap.beginPath();
        ctxMap.moveTo(x + 3, fy);
        ctxMap.lineTo(x + cellW - 3, fy);
        ctxMap.stroke();
      }

      // 3 Bright Metallic Silver Busbars
      for (const bRatio of [0.22, 0.5, 0.78]) {
        const bx = x + cellW * bRatio;
        ctxMap.fillStyle = '#DCE4EC';
        ctxMap.fillRect(bx - 1.5, y + 1, 3, cellH - 2);
        ctxRough.fillStyle = '#0D0D0D';
        ctxRough.fillRect(bx - 1.5, y + 1, 3, cellH - 2);
        ctxMetal.fillStyle = '#F4F4F4';
        ctxMetal.fillRect(bx - 1.5, y + 1, 3, cellH - 2);
      }
    }
  }

  return {
    map: toTexture(cMap, 1, 1, THREE.SRGBColorSpace),
    rough: toTexture(cRough, 1, 1),
    metal: toTexture(cMetal, 1, 1),
  };
}

function createBrushedMetal(): { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  ctxMap.fillStyle = '#C7CCD2';
  ctxMap.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#686868';
  ctxRough.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const v = Math.round(196 + (hash2(y, 5) - 0.5) * 18);
    ctxMap.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
    ctxMap.fillRect(0, y, size, 1);

    const rv = Math.round(92 + (hash2(y, 8) - 0.5) * 34);
    ctxRough.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
    ctxRough.fillRect(0, y, size, 1);
  }

  return {
    map: toTexture(cMap, 1, 1, THREE.SRGBColorSpace),
    rough: toTexture(cRough, 1, 1),
  };
}

function createTurf(): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const size = 1024;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cNormal, ctxNormal] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  const imgMap = ctxMap.createImageData(size, size);
  const imgBump = ctxBump.createImageData(size, size);
  const imgRough = ctxRough.createImageData(size, size);
  const dMap = imgMap.data;
  const dBump = imgBump.data;
  const dRough = imgRough.data;

  // Natural Mediterranean / ryegrass palette (muted warm olive, sun-dappled dry patches, earthy soil)
  const macroPeriod = 8;
  for (let py = 0; py < size; py++) {
    const ny = (py / size) * macroPeriod;
    for (let px = 0; px < size; px++) {
      const nx = (px / size) * macroPeriod;
      const nMacro = fbm(nx, ny, macroPeriod);
      const nDry = fbm(nx * 1.5 + 19.3, ny * 1.5 + 7.1, macroPeriod * 2);
      const nDetail = fbm(nx * 5 + 3.7, ny * 5 + 11.9, macroPeriod * 5);
      const nSoil = valueNoise(nx * 14 + 2.1, ny * 14 + 5.7, macroPeriod * 14);

      const oliveMix = THREE.MathUtils.clamp((nMacro - 0.24) * 1.38, 0, 1);

      // Deep shaded olive (#5B693E) -> warm muted ryegrass (#798855)
      let r = 91 + (121 - 91) * oliveMix + (nDetail - 0.5) * 16;
      let g = 105 + (136 - 105) * oliveMix + (nDetail - 0.5) * 17;
      let b = 62 + (85 - 62) * oliveMix + (nDetail - 0.5) * 11;

      // Subtle sun-dappled dry straw-olive patches (#8C885B..#968F64)
      let dryWeight = 0;
      if (nDry > 0.54) {
        dryWeight = THREE.MathUtils.clamp((nDry - 0.54) * 2.4, 0, 0.72);
        r = r * (1 - dryWeight) + 144 * dryWeight;
        g = g * (1 - dryWeight) + 138 * dryWeight;
        b = b * (1 - dryWeight) + 94 * dryWeight;
      }

      // Earthy loamy soil & thatch undertones in recessed micro-pockets (#594D3A)
      let soilWeight = 0;
      if (nDetail < 0.37) {
        soilWeight = THREE.MathUtils.clamp((0.37 - nDetail) * 2.35 * (0.65 + (1 - nSoil) * 0.35), 0, 0.68);
        r = r * (1 - soilWeight) + 89 * soilWeight;
        g = g * (1 - soilWeight) + 77 * soilWeight;
        b = b * (1 - soilWeight) + 58 * soilWeight;
      }

      const idx = (py * size + px) * 4;
      dMap[idx] = Math.max(0, Math.min(255, Math.round(r)));
      dMap[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      dMap[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      dMap[idx + 3] = 255;

      const bumpBase = Math.round(112 + (nDetail - 0.5) * 48 - soilWeight * 24);
      const clampedBump = Math.max(40, Math.min(220, bumpBase));
      dBump[idx] = clampedBump;
      dBump[idx + 1] = clampedBump;
      dBump[idx + 2] = clampedBump;
      dBump[idx + 3] = 255;

      // High roughness strictly within [0.88, 0.96] -> byte [224, 245]
      const roughFloat = 0.91 + (0.5 - oliveMix) * 0.025 + soilWeight * 0.035 - dryWeight * 0.015 + (nSoil - 0.5) * 0.025;
      const clampedRough = Math.max(224, Math.min(245, Math.round(roughFloat * 255)));
      dRough[idx] = clampedRough;
      dRough[idx + 1] = clampedRough;
      dRough[idx + 2] = clampedRough;
      dRough[idx + 3] = 255;
    }
  }
  ctxMap.putImageData(imgMap, 0, 0);
  ctxBump.putImageData(imgBump, 0, 0);
  ctxRough.putImageData(imgRough, 0, 0);

  // Overlay ~60,000 crisp wrap-tiled ryegrass, olive-green & dry thatch micro-strokes
  for (let i = 0; i < 60000; i++) {
    const x = hash2(i, 21.3) * size;
    const y = hash2(i, 22.7) * size;
    const angle = (hash2(i, 23.1) - 0.5) * 2.2 - Math.PI * 0.5;
    const len = 3.2 + hash2(i, 24.9) * 6.4;
    const dx = Math.cos(angle) * len;
    const dy = Math.sin(angle) * len;
    const bright = hash2(i, 25.4);
    const tonePick = hash2(i, 27.8);

    let r: number;
    let g: number;
    let b: number;
    if (tonePick < 0.18) {
      // Dry golden-olive ryegrass straw blade
      r = Math.round(134 + bright * 28);
      g = Math.round(129 + bright * 24);
      b = Math.round(86 + bright * 16);
    } else if (tonePick < 0.3) {
      // Deep root/soil thatch fiber
      r = Math.round(76 + bright * 20);
      g = Math.round(72 + bright * 18);
      b = Math.round(50 + bright * 12);
    } else {
      // Muted warm olive-ryegrass blade
      r = Math.round(88 + bright * 42);
      g = Math.round(104 + bright * 44);
      b = Math.round(60 + bright * 28);
    }

    const alpha = 0.28 + bright * 0.28;
    const lineW = 1.0 + hash2(i, 26.1) * 0.9;
    const bumpVal = Math.round(92 + bright * 138);
    const roughVal = Math.round(225 + (1 - bright) * 19);

    const drawStroke = (ox: number, oy: number) => {
      ctxMap.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
      ctxMap.lineWidth = lineW;
      ctxMap.beginPath();
      ctxMap.moveTo(x + ox, y + oy);
      ctxMap.lineTo(x + ox + dx, y + oy + dy);
      ctxMap.stroke();

      ctxBump.strokeStyle = `rgba(${bumpVal}, ${bumpVal}, ${bumpVal}, 0.52)`;
      ctxBump.lineWidth = 1.25;
      ctxBump.beginPath();
      ctxBump.moveTo(x + ox, y + oy);
      ctxBump.lineTo(x + ox + dx, y + oy + dy);
      ctxBump.stroke();

      ctxRough.strokeStyle = `rgba(${roughVal}, ${roughVal}, ${roughVal}, 0.4)`;
      ctxRough.lineWidth = 1.2;
      ctxRough.beginPath();
      ctxRough.moveTo(x + ox, y + oy);
      ctxRough.lineTo(x + ox + dx, y + oy + dy);
      ctxRough.stroke();
    };

    drawStroke(0, 0);
    const wrapX = x + dx < 0 ? size : x + dx > size ? -size : 0;
    const wrapY = y + dy < 0 ? size : y + dy > size ? -size : 0;
    if (wrapX !== 0) drawStroke(wrapX, 0);
    if (wrapY !== 0) drawStroke(0, wrapY);
    if (wrapX !== 0 && wrapY !== 0) drawStroke(wrapX, wrapY);
  }

  // Derive wrap-safe tangent-space normal map from the 1024x1024 turf bump relief
  const bumpData = ctxBump.getImageData(0, 0, size, size).data;
  const imgNormal = ctxNormal.createImageData(size, size);
  const dNorm = imgNormal.data;
  const strength = 2.1;
  const mask = size - 1;

  for (let py = 0; py < size; py++) {
    const ym = (py - 1) & mask;
    const yp = (py + 1) & mask;
    const rowM = ym * size;
    const row0 = py * size;
    const rowP = yp * size;

    for (let px = 0; px < size; px++) {
      const xm = (px - 1) & mask;
      const xp = (px + 1) & mask;

      const tl = bumpData[(rowM + xm) * 4] / 255;
      const t = bumpData[(rowM + px) * 4] / 255;
      const tr = bumpData[(rowM + xp) * 4] / 255;
      const l = bumpData[(row0 + xm) * 4] / 255;
      const r = bumpData[(row0 + xp) * 4] / 255;
      const bl = bumpData[(rowP + xm) * 4] / 255;
      const b = bumpData[(rowP + px) * 4] / 255;
      const br = bumpData[(rowP + xp) * 4] / 255;

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dX;
      const ny = -dY;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const idx = (row0 + px) * 4;
      dNorm[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      dNorm[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      dNorm[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      dNorm[idx + 3] = 255;
    }
  }
  ctxNormal.putImageData(imgNormal, 0, 0);

  return {
    map: toTexture(cMap, 6, 4.5, THREE.SRGBColorSpace),
    normal: toTexture(cNormal, 6, 4.5),
    bump: toTexture(cBump, 6, 4.5),
    rough: toTexture(cRough, 6, 4.5),
  };
}

function createTravertinePaver(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  const rows = 4;
  const cols = 2;
  const rowH = size / rows;
  const colW = size / cols;

  // Fill grout joints first
  ctxMap.fillStyle = '#B7AE9E';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#383838';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#D8D8D8';
  ctxRough.fillRect(0, 0, size, size);

  const joint = 2.5;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const stagger = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + stagger;
      const sx = Math.max(0, x + joint);
      const ex = Math.min(size, x + colW - joint);
      const w = ex - sx;
      if (w <= 1) continue;

      const slabSeed = r * 13 + ((c + cols) % cols) * 7;
      const toneShift = (hash2(slabSeed, 31) - 0.5) * 14;
      const baseR = Math.round(224 + toneShift);
      const baseG = Math.round(215 + toneShift * 0.92);
      const baseB = Math.round(199 + toneShift * 0.85);

      ctxMap.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      ctxMap.fillRect(sx, y + joint, w, rowH - joint * 2);

      const slabRough = Math.round(156 + hash2(slabSeed, 33) * 34);
      ctxRough.fillStyle = `rgb(${slabRough}, ${slabRough}, ${slabRough})`;
      ctxRough.fillRect(sx, y + joint, w, rowH - joint * 2);

      ctxBump.fillStyle = '#8C8C8C';
      ctxBump.fillRect(sx, y + joint, w, rowH - joint * 2);

      // Horizontal sedimentary mineral veining inside each slab
      for (let v = 0; v < 14; v++) {
        const vy = y + joint + 4 + hash2(slabSeed + v, 41) * (rowH - joint * 2 - 8);
        const veinDelta = (hash2(slabSeed + v, 43) - 0.5) * 20;
        const vr = Math.round(baseR + veinDelta);
        const vg = Math.round(baseG + veinDelta * 0.95);
        const vb = Math.round(baseB + veinDelta * 0.88);
        ctxMap.strokeStyle = `rgba(${vr}, ${vg}, ${vb}, 0.42)`;
        ctxMap.lineWidth = 1.2 + hash2(v, slabSeed) * 2.2;
        ctxMap.beginPath();
        ctxMap.moveTo(sx, vy);
        ctxMap.bezierCurveTo(
          sx + w * 0.35,
          vy + (hash2(v, 45) - 0.5) * 4,
          sx + w * 0.65,
          vy + (hash2(v, 47) - 0.5) * 4,
          ex,
          vy,
        );
        ctxMap.stroke();
      }
    }
  }

  // Travertine natural micro-pores and honed mineral fleck
  for (let i = 0; i < 4800; i++) {
    const px = hash2(i, 51) * size;
    const py = hash2(i, 52) * size;
    const pw = 1 + hash2(i, 53) * 3.2;
    const ph = 0.8 + hash2(i, 54) * 1.1;
    const isPore = hash2(i, 55) > 0.62;
    if (isPore) {
      ctxMap.fillStyle = 'rgba(168, 156, 138, 0.24)';
      ctxMap.fillRect(px, py, pw, ph);
      ctxBump.fillStyle = 'rgba(72, 72, 72, 0.5)';
      ctxBump.fillRect(px, py, pw, ph);
      ctxRough.fillStyle = 'rgba(218, 218, 218, 0.35)';
      ctxRough.fillRect(px, py, pw, ph);
    } else {
      ctxMap.fillStyle = 'rgba(244, 239, 229, 0.22)';
      ctxMap.fillRect(px, py, pw, ph);
    }
  }

  return {
    map: toTexture(cMap, 4, 4, THREE.SRGBColorSpace),
    bump: toTexture(cBump, 4, 4),
    rough: toTexture(cRough, 4, 4),
  };
}

function createTreeBark(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 1024;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);

  const imgMap = ctxMap.createImageData(size, size);
  const imgBump = ctxBump.createImageData(size, size);
  const dMap = imgMap.data;
  const dBump = imgBump.data;

  const periodX = 18;
  const periodY = 6;
  for (let py = 0; py < size; py++) {
    const ny = (py / size) * periodY;
    for (let px = 0; px < size; px++) {
      const nx = (px / size) * periodX;
      // Anisotropic vertically stretched & gnarled noise for fissured olive & cypress bark
      const warp = fbm(nx * 0.55 + 3, ny * 0.9 + 5, periodX) * 1.65;
      const ridge = fbm(nx + warp, ny * 0.52, periodX);
      const fine = valueNoise(nx * 5.2 + warp * 0.6, ny * 2.4, periodX * 5);
      const micro = valueNoise(nx * 14, ny * 6, periodX * 14);
      const t = THREE.MathUtils.clamp((ridge - 0.2) * 1.7, 0, 1);

      // Deep warm umber fissure (#3A3128) -> weathered silvery-ash ridge (#7C7265)
      let r = 58 + (124 - 58) * t + (fine - 0.5) * 18 + (micro - 0.5) * 10;
      let g = 49 + (114 - 49) * t + (fine - 0.5) * 16 + (micro - 0.5) * 9;
      let b = 40 + (101 - 40) * t + (fine - 0.5) * 15 + (micro - 0.5) * 8;

      if (ridge > 0.61) {
        const silver = (ridge - 0.61) * 1.85;
        r += silver * 28;
        g += silver * 30;
        b += silver * 26;
      }

      const idx = (py * size + px) * 4;
      dMap[idx] = Math.max(0, Math.min(255, Math.round(r)));
      dMap[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      dMap[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      dMap[idx + 3] = 255;

      const bumpVal = Math.max(
        0,
        Math.min(255, Math.round(28 + t * 188 + (fine - 0.5) * 34 + (micro - 0.5) * 18)),
      );
      dBump[idx] = bumpVal;
      dBump[idx + 1] = bumpVal;
      dBump[idx + 2] = bumpVal;
      dBump[idx + 3] = 255;
    }
  }

  ctxMap.putImageData(imgMap, 0, 0);
  ctxBump.putImageData(imgBump, 0, 0);

  return {
    map: toTexture(cMap, 1, 2.2, THREE.SRGBColorSpace),
    bump: toTexture(cBump, 1, 2.2),
  };
}

function createFoliageCluster(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);

  // Neutral-bright base (#C8D2C0) so per-instance instanceColor multiplies cleanly without over-darkening
  ctxMap.fillStyle = '#C8D2C0';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#707070';
  ctxBump.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const cx = hash2(i, 61.1) * size;
    const cy = hash2(i, 62.3) * size;
    const angle = hash2(i, 63.7) * Math.PI * 2;
    const rx = 4.2 + hash2(i, 64.9) * 5.8;
    const ry = 1.6 + hash2(i, 65.5) * 2.1;
    const shade = hash2(i, 66.2);

    const r = Math.round(182 + shade * 73);
    const g = Math.round(194 + shade * 61);
    const b = Math.round(174 + shade * 78);

    ctxMap.save();
    ctxMap.translate(cx, cy);
    ctxMap.rotate(angle);
    ctxMap.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctxMap.beginPath();
    ctxMap.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctxMap.fill();
    ctxMap.strokeStyle = 'rgba(130, 142, 122, 0.35)';
    ctxMap.lineWidth = 0.7;
    ctxMap.stroke();
    ctxMap.restore();

    const bv = Math.round(92 + shade * 145);
    ctxBump.save();
    ctxBump.translate(cx, cy);
    ctxBump.rotate(angle);
    ctxBump.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    ctxBump.beginPath();
    ctxBump.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctxBump.fill();
    ctxBump.restore();
  }

  return {
    map: toTexture(cMap, 1, 1, THREE.SRGBColorSpace),
    bump: toTexture(cBump, 1, 1),
  };
}

function createPebbleMulch(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);

  ctxMap.fillStyle = '#33271F';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#525252';
  ctxBump.fillRect(0, 0, size, size);

  // Dark organic bark mulch chips
  for (let i = 0; i < 4500; i++) {
    const x = hash2(i, 71.1) * size;
    const y = hash2(i, 72.3) * size;
    const w = 2.5 + hash2(i, 73.5) * 6.5;
    const h = 1.5 + hash2(i, 74.7) * 3.0;
    const rot = hash2(i, 75.9) * Math.PI;
    const shift = (hash2(i, 76.2) - 0.5) * 18;
    ctxMap.save();
    ctxMap.translate(x, y);
    ctxMap.rotate(rot);
    ctxMap.fillStyle = `rgb(${Math.round(52 + shift)}, ${Math.round(40 + shift * 0.8)}, ${Math.round(32 + shift * 0.65)})`;
    ctxMap.fillRect(-w * 0.5, -h * 0.5, w, h);
    ctxMap.restore();

    const bv = Math.round(88 + shift * 2.2);
    ctxBump.save();
    ctxBump.translate(x, y);
    ctxBump.rotate(rot);
    ctxBump.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    ctxBump.fillRect(-w * 0.5, -h * 0.5, w, h);
    ctxBump.restore();
  }

  // ~900 smooth rounded multi-tone river pebbles speckled into the mulch bed
  const pebblePalette: [number, number, number][] = [
    [106, 102, 95],
    [135, 129, 119],
    [79, 75, 70],
    [122, 114, 102],
  ];
  for (let i = 0; i < 900; i++) {
    const px = hash2(i, 81.4) * size;
    const py = hash2(i, 82.6) * size;
    const rx = 2.8 + hash2(i, 83.2) * 4.4;
    const ry = rx * (0.62 + hash2(i, 84.8) * 0.3);
    const angle = hash2(i, 85.1) * Math.PI;
    const col = pebblePalette[i % pebblePalette.length];

    ctxMap.save();
    ctxMap.translate(px, py);
    ctxMap.rotate(angle);
    ctxMap.fillStyle = `rgb(${col[0]}, ${col[1]}, ${col[2]})`;
    ctxMap.beginPath();
    ctxMap.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctxMap.fill();
    ctxMap.fillStyle = 'rgba(220, 214, 204, 0.22)';
    ctxMap.beginPath();
    ctxMap.ellipse(-rx * 0.22, -ry * 0.22, rx * 0.45, ry * 0.4, 0, 0, Math.PI * 2);
    ctxMap.fill();
    ctxMap.restore();

    ctxBump.save();
    ctxBump.translate(px, py);
    ctxBump.rotate(angle);
    const grad = ctxBump.createRadialGradient(-rx * 0.2, -ry * 0.2, 0.5, 0, 0, rx);
    grad.addColorStop(0, '#ECECEC');
    grad.addColorStop(0.75, '#B0B0B0');
    grad.addColorStop(1, '#585858');
    ctxBump.fillStyle = grad;
    ctxBump.beginPath();
    ctxBump.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctxBump.fill();
    ctxBump.restore();
  }

  return {
    map: toTexture(cMap, 3, 3, THREE.SRGBColorSpace),
    bump: toTexture(cBump, 3, 3),
  };
}

function createBoucleFabric(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);

  ctxMap.fillStyle = '#E6E0D4';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, size, size);

  // Fine cross-woven yarn grid + bouclé nub loops (neutral-bright so colors tint cleanly)
  const step = 4;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const warp = ((x / step + y / step) % 2) === 0;
      const n = (hash2(x, y) - 0.5) * 18;
      const base = Math.round((warp ? 236 : 226) + n);
      ctxMap.fillStyle = `rgb(${base}, ${base - 4}, ${base - 11})`;
      ctxMap.fillRect(x, y, step - 1, step - 1);

      const bv = Math.round((warp ? 156 : 108) + n * 2.2);
      ctxBump.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      ctxBump.fillRect(x, y, step - 1, step - 1);
    }
  }

  for (let i = 0; i < 1400; i++) {
    const lx = hash2(i, 91.1) * size;
    const ly = hash2(i, 92.3) * size;
    const r = 1.2 + hash2(i, 93.7) * 1.4;
    const bright = hash2(i, 94.2);
    const v = Math.round(220 + bright * 30);
    ctxMap.fillStyle = `rgba(${v}, ${v - 4}, ${v - 10}, 0.55)`;
    ctxMap.beginPath();
    ctxMap.arc(lx, ly, r, 0, Math.PI * 2);
    ctxMap.fill();

    const bv = Math.round(135 + bright * 85);
    ctxBump.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.6)`;
    ctxBump.beginPath();
    ctxBump.arc(lx, ly, r, 0, Math.PI * 2);
    ctxBump.fill();
  }

  return {
    map: toTexture(cMap, 5, 5, THREE.SRGBColorSpace),
    bump: toTexture(cBump, 5, 5),
  };
}

function createWovenAreaRug(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);

  ctxMap.fillStyle = '#DDD6C9';
  ctxMap.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#7E7E7E';
  ctxBump.fillRect(0, 0, size, size);

  // Horizontal wool flatweave slub bands
  for (let y = 0; y < size; y += 3) {
    const slub = (hash2(y, 101.7) - 0.5) * 14;
    const r = Math.round(221 + slub);
    const g = Math.round(214 + slub * 0.95);
    const b = Math.round(201 + slub * 0.85);
    ctxMap.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctxMap.fillRect(0, y, size, 2);

    const bv = Math.round(112 + (y % 6 === 0 ? 40 : 0) + slub * 2);
    ctxBump.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    ctxBump.fillRect(0, y, size, 2);
  }

  // Fine cross-warp flecks
  for (let i = 0; i < 6500; i++) {
    const x = hash2(i, 105.1) * size;
    const y = hash2(i, 106.3) * size;
    const shift = (hash2(i, 107.7) - 0.5) * 20;
    const v = Math.round(214 + shift);
    ctxMap.fillStyle = `rgba(${v}, ${v - 6}, ${v - 16}, 0.4)`;
    ctxMap.fillRect(x, y, 2, 3);
  }

  // Minimalist charcoal & taupe architectural double-line perimeter border + asymmetrical linework
  ctxMap.strokeStyle = '#5B554D';
  ctxMap.lineWidth = 6;
  ctxMap.strokeRect(24, 24, size - 48, size - 48);

  ctxMap.strokeStyle = '#8C8378';
  ctxMap.lineWidth = 2.5;
  ctxMap.strokeRect(38, 38, size - 76, size - 76);

  ctxMap.strokeStyle = 'rgba(91, 85, 77, 0.55)';
  ctxMap.lineWidth = 2.5;
  ctxMap.beginPath();
  ctxMap.moveTo(38, size * 0.34);
  ctxMap.lineTo(size - 38, size * 0.34);
  ctxMap.moveTo(size * 0.66, 38);
  ctxMap.lineTo(size * 0.66, size - 38);
  ctxMap.stroke();

  return {
    map: toTexture(cMap, 1, 1, THREE.SRGBColorSpace),
    bump: toTexture(cBump, 1, 1),
  };
}

export function getPbrTextures(): PbrTextureBundle {
  if (cachedBundle) return cachedBundle;
  const stucco = createStucco();
  const concrete = createConcrete();
  const oak = createOakFloor();
  const tile = createTileFloor();
  const cedar = createCedarSoffit();
  const solar = createSolarCellTextures();
  const metal = createBrushedMetal();
  const turf = createTurf();
  const travertine = createTravertinePaver();
  const bark = createTreeBark();
  const foliage = createFoliageCluster();
  const pebbleMulch = createPebbleMulch();
  const fabric = createBoucleFabric();
  const rug = createWovenAreaRug();

  cachedBundle = {
    stuccoMap: stucco.map,
    stuccoBump: stucco.bump,
    concreteMap: concrete.map,
    concreteBump: concrete.bump,
    oakMap: oak.map,
    oakRoughness: oak.rough,
    oakBump: oak.bump,
    tileMap: tile.map,
    tileBump: tile.bump,
    cedarMap: cedar.map,
    cedarBump: cedar.bump,
    solarMap: solar.map,
    solarRoughness: solar.rough,
    solarMetalness: solar.metal,
    brushedMetalMap: metal.map,
    brushedRoughness: metal.rough,
    turfMap: turf.map,
    turfNormal: turf.normal,
    turfBump: turf.bump,
    turfRoughness: turf.rough,
    travertineMap: travertine.map,
    travertineBump: travertine.bump,
    travertineRoughness: travertine.rough,
    barkMap: bark.map,
    barkBump: bark.bump,
    foliageMap: foliage.map,
    foliageBump: foliage.bump,
    pebbleMulchMap: pebbleMulch.map,
    pebbleMulchBump: pebbleMulch.bump,
    fabricMap: fabric.map,
    fabricBump: fabric.bump,
    rugMap: rug.map,
    rugBump: rug.bump,
  };
  return cachedBundle;
}

export function disposePbrTextures(): void {
  if (!cachedBundle) return;
  const values = Object.values(cachedBundle) as THREE.CanvasTexture[];
  for (const tex of values) {
    tex.dispose();
  }
  cachedBundle = null;
}
