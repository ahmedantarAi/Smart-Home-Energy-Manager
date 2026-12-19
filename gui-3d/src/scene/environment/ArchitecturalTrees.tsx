import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';
import { WeatherType } from '../../types/energy';
import { getPbrTextures } from '../textures/pbrTextures';
import { TREE_RING_SPECS, type TreeRingSpec } from './lawnLayout';
import { mergeStaticGeometries } from './mergeGeometries';

export { TREE_RING_SPECS };
export type { TreeRingSpec };

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Dilates non-transparent leaf-edge RGB values into adjacent alpha=0 texels and fills
 * remaining transparent background with matching mid-tone leaf RGB so bilinear mipmapping
 * never produces dark cutout halos at alphaTest boundaries.
 */
function dilateAlphaEdgeRgb(
  img: ImageData,
  fallbackRgb: [number, number, number],
  passes = 3,
): void {
  const { width, height, data } = img;
  const total = width * height;
  const rgbCopy = new Uint8ClampedArray(total * 3);
  const alphaMask = new Uint8Array(total);

  for (let i = 0; i < total; i++) {
    rgbCopy[i * 3] = data[i * 4];
    rgbCopy[i * 3 + 1] = data[i * 4 + 1];
    rgbCopy[i * 3 + 2] = data[i * 4 + 2];
    alphaMask[i] = data[i * 4 + 3] > 20 ? 1 : 0;
  }

  for (let pass = 0; pass < passes; pass++) {
    const nextAlpha = new Uint8Array(alphaMask);
    const nextRgb = new Uint8ClampedArray(rgbCopy);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        if (alphaMask[idx] === 1) continue;

        let sr = 0;
        let sg = 0;
        let sb = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            const nIdx = ny * width + nx;
            if (alphaMask[nIdx] === 1) {
              sr += rgbCopy[nIdx * 3];
              sg += rgbCopy[nIdx * 3 + 1];
              sb += rgbCopy[nIdx * 3 + 2];
              count++;
            }
          }
        }
        if (count > 0) {
          nextRgb[idx * 3] = Math.round(sr / count);
          nextRgb[idx * 3 + 1] = Math.round(sg / count);
          nextRgb[idx * 3 + 2] = Math.round(sb / count);
          nextAlpha[idx] = 1;
        }
      }
    }
    rgbCopy.set(nextRgb);
    alphaMask.set(nextAlpha);
  }

  for (let i = 0; i < total; i++) {
    if (data[i * 4 + 3] === 0) {
      if (alphaMask[i] === 1) {
        data[i * 4] = rgbCopy[i * 3];
        data[i * 4 + 1] = rgbCopy[i * 3 + 1];
        data[i * 4 + 2] = rgbCopy[i * 3 + 2];
      } else {
        data[i * 4] = fallbackRgb[0];
        data[i * 4 + 1] = fallbackRgb[1];
        data[i * 4 + 2] = fallbackRgb[2];
      }
    }
  }
}

/**
 * Generates a 512x512 RGBA alpha-cutout olive leaf sprig texture (branching woody twig +
 * 36 opposite-paired narrow lanceolate olive leaves with upper silvery-sage and upturned
 * pale silvery-tomentose undersides) plus matching bump relief.
 */
function createOliveLeafSprigTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);

  const drawWoodyTwig = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    wStart: number,
    wEnd: number,
  ) => {
    const steps = 18;
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const pt = (t: number): [number, number] => {
        const mt = 1 - t;
        return [mt * mt * x0 + 2 * mt * t * cx + t * t * x1, mt * mt * y0 + 2 * mt * t * cy + t * t * y1];
      };
      const [ax, ay] = pt(t0);
      const [bx, by] = pt(t1);
      const w = THREE.MathUtils.lerp(wStart, wEnd, t0);

      ctx.strokeStyle = '#7E7264';
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();

      bCtx.strokeStyle = '#B8B8B8';
      bCtx.lineWidth = w;
      bCtx.lineCap = 'round';
      bCtx.beginPath();
      bCtx.moveTo(ax, ay);
      bCtx.lineTo(bx, by);
      bCtx.stroke();
    }
  };

  const drawOliveLeaf = (
    bx: number,
    by: number,
    angle: number,
    len: number,
    wid: number,
    isUnderside: boolean,
    seed: number,
  ) => {
    const j = hash1(seed);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);

    // Petiole stem
    ctx.strokeStyle = '#877E70';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len * 0.1, 0);
    ctx.stroke();

    // Narrow lanceolate olive leaf silhouette (length:width ~ 4.4:1)
    const leafPath = (targetCtx: CanvasRenderingContext2D) => {
      targetCtx.beginPath();
      targetCtx.moveTo(len * 0.08, 0);
      targetCtx.bezierCurveTo(len * 0.28, -wid * 0.85, len * 0.72, -wid * 0.72, len, 0);
      targetCtx.bezierCurveTo(len * 0.72, wid * 0.72, len * 0.28, wid * 0.85, len * 0.08, 0);
      targetCtx.closePath();
    };

    const grad = ctx.createLinearGradient(len * 0.08, -wid * 0.5, len, wid * 0.5);
    if (isUnderside) {
      // Pale silvery-sage tomentose olive underside
      const shift = Math.round((j - 0.5) * 14);
      grad.addColorStop(0, `rgb(${182 + shift}, ${194 + shift}, ${180 + shift})`);
      grad.addColorStop(0.55, `rgb(${202 + shift}, ${212 + shift}, ${198 + shift})`);
      grad.addColorStop(1, `rgb(${214 + shift}, ${222 + shift}, ${209 + shift})`);
    } else {
      // Muted silvery-olive upper surface (neutral-bright so instanceColor tints cleanly)
      const shift = Math.round((j - 0.5) * 18);
      grad.addColorStop(0, `rgb(${144 + shift}, ${164 + shift}, ${128 + shift})`);
      grad.addColorStop(0.5, `rgb(${164 + shift}, ${182 + shift}, ${146 + shift})`);
      grad.addColorStop(1, `rgb(${178 + shift}, ${194 + shift}, ${158 + shift})`);
    }

    ctx.fillStyle = grad;
    leafPath(ctx);
    ctx.fill();

    // Subtle crisp edge & raised central midrib
    ctx.strokeStyle = isUnderside ? 'rgba(155, 166, 150, 0.7)' : 'rgba(116, 134, 102, 0.68)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.strokeStyle = isUnderside ? 'rgba(232, 238, 226, 0.8)' : 'rgba(206, 218, 190, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(len * 0.1, 0);
    ctx.quadraticCurveTo(len * 0.52, (j - 0.5) * 3, len * 0.94, 0);
    ctx.stroke();
    ctx.restore();

    // Matching bump leaf dome + midrib
    bCtx.save();
    bCtx.translate(bx, by);
    bCtx.rotate(angle);
    const bGrad = bCtx.createLinearGradient(0, -wid * 0.7, 0, wid * 0.7);
    bGrad.addColorStop(0, '#787878');
    bGrad.addColorStop(0.5, '#D2D2D2');
    bGrad.addColorStop(1, '#787878');
    bCtx.fillStyle = bGrad;
    leafPath(bCtx);
    bCtx.fill();
    bCtx.strokeStyle = '#F2F2F2';
    bCtx.lineWidth = 1.8;
    bCtx.beginPath();
    bCtx.moveTo(len * 0.1, 0);
    bCtx.lineTo(len * 0.94, 0);
    bCtx.stroke();
    bCtx.restore();
  };

  // Main central stem + 3 natural lateral sub-twiglets
  drawWoodyTwig(256, 492, 250, 320, 260, 74, 8.5, 2.8);
  drawWoodyTwig(254, 385, 188, 305, 118, 206, 5.2, 2.2);
  drawWoodyTwig(256, 330, 324, 255, 396, 158, 5.0, 2.2);
  drawWoodyTwig(256, 224, 202, 165, 146, 98, 4.0, 2.0);

  // Opposite-paired lanceolate leaves along main stem & sub-twigs (~36 leaves total with open air gaps)
  const stemLeaves: [number, number, number, number, boolean][] = [
    // Main stem pairs
    [254, 428, -2.42, 76, false],
    [255, 424, -0.72, 78, true],
    [253, 355, -2.35, 84, true],
    [255, 350, -0.78, 82, false],
    [255, 278, -2.28, 86, false],
    [257, 272, -0.86, 84, true],
    [257, 198, -2.2, 78, false],
    [259, 192, -0.92, 80, false],
    [259, 128, -2.05, 68, true],
    [260, 124, -1.08, 70, false],
    [260, 76, -1.56, 66, false],
    [258, 84, -1.85, 58, true],
    // Left lower twiglet
    [216, 342, -2.75, 76, false],
    [212, 336, -1.9, 74, true],
    [176, 286, -2.8, 80, false],
    [172, 280, -1.85, 76, false],
    [142, 236, -2.72, 72, true],
    [138, 232, -1.96, 68, false],
    [118, 206, -2.38, 64, false],
    // Right mid twiglet
    [292, 290, -0.38, 78, false],
    [296, 284, -1.24, 74, true],
    [334, 240, -0.44, 80, false],
    [338, 234, -1.26, 76, false],
    [368, 192, -0.52, 72, true],
    [372, 186, -1.18, 68, false],
    [396, 158, -0.82, 66, false],
    // Upper-left twiglet
    [224, 188, -2.68, 72, true],
    [220, 184, -1.84, 70, false],
    [186, 146, -2.62, 72, false],
    [182, 142, -1.92, 68, true],
    [154, 110, -2.42, 62, false],
    [146, 98, -2.26, 60, false],
    // Accent mid-crown sprigs for natural fullness without clumping
    [248, 305, -2.85, 64, true],
    [262, 242, -0.35, 66, false],
    [248, 156, -2.72, 62, false],
    [264, 148, -0.48, 60, true],
  ];

  stemLeaves.forEach(([lx, ly, ang, len, under], idx) => {
    const jitterAng = ang + (hash1(idx * 17 + 3) - 0.5) * 0.14;
    const jitterLen = len * (0.9 + hash1(idx * 23 + 7) * 0.22);
    const wid = jitterLen * (0.22 + hash1(idx * 31 + 11) * 0.03);
    drawOliveLeaf(lx, ly, jitterAng, jitterLen, wid, under, idx * 41 + 9);
  });

  const img = ctx.getImageData(0, 0, size, size);
  dilateAlphaEdgeRgb(img, [156, 174, 138], 3);
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const bump = new THREE.CanvasTexture(cBump);
  bump.colorSpace = THREE.NoColorSpace;
  bump.anisotropy = 4;
  bump.needsUpdate = true;

  return { map, bump };
}

/**
 * Generates a 512x512 RGBA alpha-cutout Cupressus sempervirens (Italian Cypress)
 * ascending feathered scale-leaf spray texture + matching bump relief.
 */
function createCypressFoliageSprayTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  bCtx.fillStyle = '#484848';
  bCtx.fillRect(0, 0, size, size);

  const drawPlumeBranch = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    baseSpread: number,
    steps: number,
    seedBase: number,
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const baseAngle = Math.atan2(dy, dx);

    // Bronzed woody core stem inside lower plume
    ctx.strokeStyle = '#6D5A46';
    ctx.lineWidth = Math.max(2.2, baseSpread * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + dx * 0.65, y0 + dy * 0.65);
    ctx.stroke();

    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const px = x0 + dx * t;
      const py = y0 + dy * t;
      const taper = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92 + 0.14);
      const scaleLen = baseSpread * (0.38 + 0.76 * taper);

      for (const side of [-1, 1]) {
        const subCount = t > 0.78 ? 2 : 3;
        for (let k = 0; k < subCount; k++) {
          const sSeed = seedBase + i * 29 + (side + 2) * 13 + k * 7;
          const r1 = hash1(sSeed);
          const r2 = hash1(sSeed + 1);
          const r3 = hash1(sSeed + 2);

          const forkAng = baseAngle + side * (0.28 + r1 * 0.42);
          const len = scaleLen * (0.62 + r2 * 0.56);
          const ex = px + Math.cos(forkAng) * len;
          const ey = py + Math.sin(forkAng) * len;

          // Neutral-bright conifer scale-leaf tone so instanceColor drives core/tip AO
          const bright = t * 0.45 + r3 * 0.55;
          const r = Math.round(126 + bright * 52);
          const g = Math.round(150 + bright * 54);
          const b = Math.round(104 + bright * 40);

          ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.lineWidth = 3.2 + (1 - t) * 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          const bv = Math.round(115 + bright * 125);
          bCtx.strokeStyle = `rgb(${bv}, ${bv}, ${bv})`;
          bCtx.lineWidth = 3.4 + (1 - t) * 2.0;
          bCtx.lineCap = 'round';
          bCtx.beginPath();
          bCtx.moveTo(px, py);
          bCtx.lineTo(ex, ey);
          bCtx.stroke();

          // Fine feathered imbricate branchlets at outer tips
          const tipLen = len * (0.34 + r1 * 0.24);
          for (const tipSide of [-0.34, 0.34]) {
            const ta = forkAng + tipSide + (r2 - 0.5) * 0.16;
            const tx = ex + Math.cos(ta) * tipLen;
            const ty = ey + Math.sin(ta) * tipLen;
            ctx.strokeStyle = `rgb(${Math.min(255, r + 14)}, ${Math.min(255, g + 14)}, ${Math.min(255, b + 10)})`;
            ctx.lineWidth = 2.1;
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(tx, ty);
            ctx.stroke();

            bCtx.strokeStyle = '#DCDCDC';
            bCtx.lineWidth = 2.1;
            bCtx.beginPath();
            bCtx.moveTo(ex, ey);
            bCtx.lineTo(tx, ty);
            bCtx.stroke();
          }
        }
      }
    }
  };

  // Basal cypress stem anchored at bottom-center (256, 496)
  ctx.strokeStyle = '#685543';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 498);
  ctx.lineTo(256, 365);
  ctx.stroke();

  // 7 overlapping upward-sweeping coral-like plumes tapering to irregular feathered V-tips
  drawPlumeBranch(256, 452, 138, 224, 46, 20, 101);
  drawPlumeBranch(256, 444, 374, 214, 46, 20, 202);
  drawPlumeBranch(256, 392, 164, 126, 44, 22, 303);
  drawPlumeBranch(256, 384, 348, 120, 44, 22, 404);
  drawPlumeBranch(256, 338, 210, 62, 38, 20, 505);
  drawPlumeBranch(256, 334, 304, 68, 38, 20, 606);
  drawPlumeBranch(256, 368, 256, 32, 42, 24, 707);

  const img = ctx.getImageData(0, 0, size, size);
  dilateAlphaEdgeRgb(img, [144, 166, 118], 3);
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const bump = new THREE.CanvasTexture(cBump);
  bump.colorSpace = THREE.NoColorSpace;
  bump.anisotropy = 4;
  bump.needsUpdate = true;

  return { map, bump };
}

/**
 * Builds a continuous tapered tubular branch or trunk along a 3D Catmull-Rom curve
 * with optional twisted root-collar fluting near t = 0.
 */
function createTaperedBranchGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  rStart: number,
  rEnd: number,
  rootFlare = 0,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const vertCount = (tubularSegments + 1) * (radialSegments + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);

    const flare = rootFlare > 0 ? 1 + rootFlare * Math.exp(-t * 8.2) : 1;
    const baseR = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85)) * flare;

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      // Twisted organic olive root & bole fluting
      const fluting = rootFlare > 0 ? 1 + 0.14 * Math.sin(v * 5 + t * 8.5) * Math.exp(-t * 4.2) : 1;
      const r = baseR * fluting;

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      const idx = i * (radialSegments + 1) + j;
      positions[idx * 3] = P.x + r * normal.x;
      positions[idx * 3 + 1] = P.y + r * normal.y;
      positions[idx * 3 + 2] = P.z + r * normal.z;

      normals[idx * 3] = normal.x;
      normals[idx * 3 + 1] = normal.y;
      normals[idx * 3 + 2] = normal.z;

      uvs[idx * 2] = j / radialSegments;
      uvs[idx * 2 + 1] = t * 2.4;
    }
  }

  for (let j = 1; j <= tubularSegments; j++) {
    for (let i = 1; i <= radialSegments; i++) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1);
      const b = (radialSegments + 1) * j + (i - 1);
      const c = (radialSegments + 1) * j + i;
      const d = (radialSegments + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * 3D arched crossed-card botanical Olive sprig (8 triangles), anchored near twig base (0,0,0),
 * with outward/downward-blended normals so 2700K night uplights warmly graze the silvery undersides.
 */
function createOliveSprigGeo(): THREE.BufferGeometry {
  const buildCard = (roll: number, pitch: number, archDrop: number, yDownBias: number): THREE.BufferGeometry => {
    // 2x2 grid -> 4 triangles with subtle V-camber & longitudinal arch
    const positions = new Float32Array([
      -0.25, -0.02, 0.0,
      0.0, 0.015, 0.0,
      0.25, -0.02, 0.0,
      -0.25, -0.01, -0.27,
      0.0, 0.032, -0.27,
      0.25, -0.01, -0.27,
      -0.25, -archDrop, -0.54,
      0.0, -archDrop * 0.45, -0.54,
      0.25, -archDrop, -0.54,
    ]);
    const uvs = new Float32Array([
      0, 0,
      0.5, 0,
      1, 0,
      0, 0.5,
      0.5, 0.5,
      1, 0.5,
      0, 1,
      0.5, 1,
      1, 1,
    ]);
    const indices = [
      0, 1, 3, 1, 4, 3,
      1, 2, 4, 2, 5, 4,
      3, 4, 6, 4, 7, 6,
      4, 5, 7, 5, 8, 7,
    ];

    const g = new THREE.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.rotateX(pitch);
    g.rotateZ(roll);

    // Outward/slightly-downward blended smooth normals for sunlit wrap + 2700K uplight underside grazing
    const pAttr = g.getAttribute('position') as THREE.BufferAttribute;
    const normals = new Float32Array(pAttr.count * 3);
    const nVec = new THREE.Vector3();
    for (let i = 0; i < pAttr.count; i++) {
      const px = pAttr.getX(i);
      const py = pAttr.getY(i);
      const pz = pAttr.getZ(i);
      nVec.set(px * 1.4, py * 0.8 + yDownBias, pz * 1.1).normalize();
      normals[i * 3] = nVec.x;
      normals[i * 3 + 1] = nVec.y;
      normals[i * 3 + 2] = nVec.z;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    return g;
  };

  return mergeStaticGeometries([
    buildCard(0.0, 0.06, 0.045, 0.42),
    buildCard(0.92, -0.18, 0.035, -0.24),
  ]);
}

/**
 * 3D upward-cupped Italian Cypress spray (8 triangles) anchored at stem base (0, 0, 0).
 */
function createCypressSprayGeo(): THREE.BufferGeometry {
  const buildFrond = (yaw: number, dihedral: number, archOut: number): THREE.BufferGeometry => {
    const positions = new Float32Array([
      -0.19, 0.0, 0.015,
      0.0, 0.0, 0.0,
      0.19, 0.0, 0.015,
      -0.19, 0.3, archOut * 0.45,
      0.0, 0.3, -0.025,
      0.19, 0.3, archOut * 0.45,
      -0.17, 0.6, archOut,
      0.0, 0.62, archOut * 0.65,
      0.17, 0.6, archOut,
    ]);
    const uvs = new Float32Array([
      0, 0,
      0.5, 0,
      1, 0,
      0, 0.5,
      0.5, 0.5,
      1, 0.5,
      0, 1,
      0.5, 1,
      1, 1,
    ]);
    const indices = [
      0, 1, 3, 1, 4, 3,
      1, 2, 4, 2, 5, 4,
      3, 4, 6, 4, 7, 6,
      4, 5, 7, 5, 8, 7,
    ];

    const g = new THREE.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.rotateY(yaw);
    g.rotateX(dihedral);

    const pAttr = g.getAttribute('position') as THREE.BufferAttribute;
    const normals = new Float32Array(pAttr.count * 3);
    const nVec = new THREE.Vector3();
    for (let i = 0; i < pAttr.count; i++) {
      const px = pAttr.getX(i);
      const py = pAttr.getY(i);
      const pz = pAttr.getZ(i);
      nVec.set(px * 1.4, py * 0.25 + 0.16, pz * 1.4 + 0.35).normalize();
      normals[i * 3] = nVec.x;
      normals[i * 3 + 1] = nVec.y;
      normals[i * 3 + 2] = nVec.z;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    return g;
  };

  return mergeStaticGeometries([
    buildFrond(-0.45, 0.08, 0.05),
    buildFrond(0.45, -0.05, 0.06),
  ]);
}

interface SprigInstance {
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
  heightNorm: number;
  phase: number;
  flex: number;
}

interface OliveBranchSpec {
  points: [number, number, number][];
  rStart: number;
  rEnd: number;
  flare: number;
  limbs: {
    points: [number, number, number][];
    rStart: number;
    rEnd: number;
    twigs: {
      points: [number, number, number][];
      rStart: number;
      rEnd: number;
      sprigRadius: number;
      sprigCount: number;
    }[];
  }[];
}

interface OliveSpec {
  baseX: number;
  baseY: number;
  baseZ: number;
  scale: number;
  seed: number;
  boughs: OliveBranchSpec[];
}

// Root bases anchored at y = 0.02m (4.8cm below tree-ring mulch top at y = 0.068m -> zero floating trunks)
const OLIVE_SPECS: OliveSpec[] = [
  // 1. Hero West Courtyard Multi-Stem Olive (-8.85, 0.02, 0.85, H ~ 3.9m)
  {
    baseX: -8.85,
    baseY: 0.02,
    baseZ: 0.85,
    scale: 1.0,
    seed: 11,
    boughs: [
      {
        points: [
          [0, 0, 0],
          [0.05, 0.45, 0.02],
          [0.18, 1.05, 0.09],
          [0.39, 1.65, 0.19],
          [0.62, 2.28, 0.25],
        ],
        rStart: 0.145,
        rEnd: 0.062,
        flare: 0.62,
        limbs: [
          {
            points: [
              [0.52, 2.02, 0.22],
              [0.78, 2.52, 0.34],
              [1.04, 2.94, 0.46],
            ],
            rStart: 0.056,
            rEnd: 0.026,
            twigs: [
              {
                points: [[0.92, 2.74, 0.4], [1.14, 3.06, 0.56]],
                rStart: 0.024,
                rEnd: 0.008,
                sprigRadius: 0.52,
                sprigCount: 44,
              },
              {
                points: [[0.86, 2.66, 0.38], [1.06, 3.12, 0.16]],
                rStart: 0.022,
                rEnd: 0.008,
                sprigRadius: 0.48,
                sprigCount: 42,
              },
              {
                points: [[1.0, 2.86, 0.44], [1.26, 2.92, 0.72]],
                rStart: 0.02,
                rEnd: 0.008,
                sprigRadius: 0.46,
                sprigCount: 38,
              },
            ],
          },
          {
            points: [
              [0.4, 1.72, 0.18],
              [0.72, 2.08, -0.18],
              [1.02, 2.44, -0.56],
            ],
            rStart: 0.052,
            rEnd: 0.024,
            twigs: [
              {
                points: [[0.88, 2.28, -0.38], [1.12, 2.54, -0.74]],
                rStart: 0.022,
                rEnd: 0.008,
                sprigRadius: 0.48,
                sprigCount: 42,
              },
              {
                points: [[0.82, 2.2, -0.32], [0.96, 2.68, -0.22]],
                rStart: 0.02,
                rEnd: 0.008,
                sprigRadius: 0.46,
                sprigCount: 40,
              },
            ],
          },
          {
            points: [
              [0.58, 2.2, 0.24],
              [0.44, 2.84, 0.16],
              [0.24, 3.42, 0.08],
            ],
            rStart: 0.052,
            rEnd: 0.022,
            twigs: [
              {
                points: [[0.34, 3.14, 0.12], [0.58, 3.58, 0.22]],
                rStart: 0.022,
                rEnd: 0.008,
                sprigRadius: 0.52,
                sprigCount: 46,
              },
              {
                points: [[0.28, 3.24, 0.1], [-0.04, 3.66, -0.08]],
                rStart: 0.02,
                rEnd: 0.008,
                sprigRadius: 0.5,
                sprigCount: 44,
              },
            ],
          },
        ],
      },
      {
        points: [
          [-0.04, 0, -0.03],
          [-0.12, 0.48, -0.09],
          [-0.32, 1.08, -0.22],
          [-0.58, 1.72, -0.36],
          [-0.86, 2.4, -0.48],
        ],
        rStart: 0.128,
        rEnd: 0.055,
        flare: 0.52,
        limbs: [
          {
            points: [
              [-0.76, 2.18, -0.44],
              [-1.0, 2.7, -0.22],
              [-1.22, 3.1, 0.04],
            ],
            rStart: 0.048,
            rEnd: 0.022,
            twigs: [
              {
                points: [[-1.08, 2.88, -0.1], [-1.34, 3.24, 0.18]],
                rStart: 0.02,
                rEnd: 0.008,
                sprigRadius: 0.52,
                sprigCount: 44,
              },
              {
                points: [[-1.04, 2.84, -0.14], [-0.88, 3.34, -0.34]],
                rStart: 0.02,
                rEnd: 0.008,
                sprigRadius: 0.48,
                sprigCount: 42,
              },
              {
                points: [[-1.16, 2.98, -0.02], [-1.42, 2.96, -0.28]],
                rStart: 0.018,
                rEnd: 0.008,
                sprigRadius: 0.46,
                sprigCount: 40,
              },
            ],
          },
          {
            points: [
              [-0.66, 1.94, -0.4],
              [-0.94, 2.34, -0.82],
              [-1.14, 2.74, -1.14],
            ],
            rStart: 0.046,
            rEnd: 0.02,
            twigs: [
              {
                points: [[-1.02, 2.54, -0.96], [-1.26, 2.88, -1.3]],
                rStart: 0.02,
                rEnd: 0.008,
                sprigRadius: 0.48,
                sprigCount: 42,
              },
              {
                points: [[-0.98, 2.48, -0.9], [-0.74, 2.84, -1.16]],
                rStart: 0.018,
                rEnd: 0.008,
                sprigRadius: 0.46,
                sprigCount: 40,
              },
            ],
          },
        ],
      },
      {
        points: [
          [0.02, 0, 0.05],
          [-0.04, 0.44, 0.16],
          [-0.18, 1.02, 0.42],
          [-0.32, 1.62, 0.72],
          [-0.46, 2.2, 0.96],
        ],
        rStart: 0.115,
        rEnd: 0.048,
        flare: 0.46,
        limbs: [
          {
            points: [
              [-0.4, 2.02, 0.88],
              [-0.64, 2.5, 1.12],
              [-0.84, 2.88, 1.24],
            ],
            rStart: 0.044,
            rEnd: 0.02,
            twigs: [
              {
                points: [[-0.72, 2.68, 1.18], [-0.98, 3.04, 1.38]],
                rStart: 0.018,
                rEnd: 0.008,
                sprigRadius: 0.48,
                sprigCount: 42,
              },
              {
                points: [[-0.68, 2.62, 1.14], [-0.52, 3.08, 0.94]],
                rStart: 0.018,
                rEnd: 0.008,
                sprigRadius: 0.46,
                sprigCount: 40,
              },
            ],
          },
          {
            points: [
              [-0.32, 1.84, 0.75],
              [0.06, 2.26, 1.04],
              [0.4, 2.64, 1.18],
            ],
            rStart: 0.042,
            rEnd: 0.018,
            twigs: [
              {
                points: [[0.22, 2.46, 1.1], [0.54, 2.78, 1.3]],
                rStart: 0.018,
                rEnd: 0.008,
                sprigRadius: 0.48,
                sprigCount: 42,
              },
              {
                points: [[0.18, 2.42, 1.08], [0.36, 2.92, 0.86]],
                rStart: 0.018,
                rEnd: 0.008,
                sprigRadius: 0.46,
                sprigCount: 40,
              },
            ],
          },
        ],
      },
    ],
  },
  // 2. SW Outer Lawn Accent Multi-Stem Olive (-9.25, 0.02, 6.15, H ~ 3.1m)
  {
    baseX: -9.25,
    baseY: 0.02,
    baseZ: 6.15,
    scale: 0.86,
    seed: 29,
    boughs: [
      {
        points: [
          [0, 0, 0],
          [0.08, 0.38, 0.04],
          [0.24, 0.88, 0.1],
          [0.4, 1.4, 0.15],
          [0.54, 1.9, 0.18],
        ],
        rStart: 0.12,
        rEnd: 0.05,
        flare: 0.52,
        limbs: [
          {
            points: [
              [0.46, 1.72, 0.16],
              [0.68, 2.16, 0.38],
              [0.84, 2.48, 0.52],
            ],
            rStart: 0.044,
            rEnd: 0.02,
            twigs: [
              {
                points: [[0.74, 2.3, 0.44], [0.96, 2.6, 0.64]],
                rStart: 0.018,
                rEnd: 0.008,
                sprigRadius: 0.46,
                sprigCount: 40,
              },
              {
                points: [[0.7, 2.26, 0.42], [0.58, 2.64, 0.72]],
                rStart: 0.018,
                rEnd: 0.008,
                sprigRadius: 0.44,
                sprigCount: 38,
              },
            ],
          },
          {
            points: [
              [0.48, 1.76, 0.14],
              [0.34, 2.24, -0.2],
              [0.2, 2.64, -0.48],
            ],
            rStart: 0.042,
            rEnd: 0.018,
            twigs: [
              {
                points: [[0.26, 2.46, -0.34], [0.1, 2.8, -0.6]],
                rStart: 0.018,
                rEnd: 0.008,
                sprigRadius: 0.46,
                sprigCount: 40,
              },
              {
                points: [[0.3, 2.4, -0.28], [0.52, 2.74, -0.14]],
                rStart: 0.016,
                rEnd: 0.008,
                sprigRadius: 0.44,
                sprigCount: 38,
              },
            ],
          },
          {
            points: [
              [0.4, 1.56, 0.14],
              [0.72, 1.88, -0.28],
              [0.92, 2.14, -0.58],
            ],
            rStart: 0.04,
            rEnd: 0.018,
            twigs: [
              {
                points: [[0.8, 2.0, -0.42], [1.04, 2.24, -0.74]],
                rStart: 0.016,
                rEnd: 0.008,
                sprigRadius: 0.44,
                sprigCount: 38,
              },
            ],
          },
        ],
      },
      {
        points: [
          [-0.04, 0, -0.04],
          [-0.12, 0.4, -0.09],
          [-0.32, 0.92, -0.18],
          [-0.5, 1.44, -0.24],
          [-0.68, 1.96, -0.28],
        ],
        rStart: 0.105,
        rEnd: 0.044,
        flare: 0.45,
        limbs: [
          {
            points: [
              [-0.6, 1.78, -0.26],
              [-0.82, 2.22, -0.02],
              [-0.96, 2.54, 0.24],
            ],
            rStart: 0.04,
            rEnd: 0.018,
            twigs: [
              {
                points: [[-0.88, 2.36, 0.1], [-1.08, 2.66, 0.42]],
                rStart: 0.016,
                rEnd: 0.008,
                sprigRadius: 0.46,
                sprigCount: 40,
              },
              {
                points: [[-0.84, 2.32, 0.06], [-0.64, 2.7, 0.36]],
                rStart: 0.016,
                rEnd: 0.008,
                sprigRadius: 0.44,
                sprigCount: 38,
              },
            ],
          },
          {
            points: [
              [-0.54, 1.66, -0.24],
              [-0.46, 2.22, -0.62],
              [-0.38, 2.66, -0.88],
            ],
            rStart: 0.038,
            rEnd: 0.018,
            twigs: [
              {
                points: [[-0.42, 2.44, -0.74], [-0.3, 2.8, -1.0]],
                rStart: 0.016,
                rEnd: 0.008,
                sprigRadius: 0.46,
                sprigCount: 40,
              },
              {
                points: [[-0.46, 2.38, -0.7], [-0.74, 2.68, -0.74]],
                rStart: 0.016,
                rEnd: 0.008,
                sprigRadius: 0.44,
                sprigCount: 38,
              },
            ],
          },
        ],
      },
    ],
  },
];

interface CypressSpec {
  x: number;
  y: number;
  z: number;
  height: number;
  radius: number;
  seed: number;
  sprays: number;
}

const CYPRESS_SPECS: CypressSpec[] = [
  { x: -8.9, y: 0.02, z: -6.55, height: 5.25, radius: 0.56, seed: 41, sprays: 430 },
  { x: -7.35, y: 0.02, z: -7.05, height: 4.6, radius: 0.48, seed: 53, sprays: 390 },
  { x: -3.8, y: 0.02, z: -6.95, height: 4.9, radius: 0.5, seed: 67, sprays: 410 },
  { x: 6.65, y: 0.02, z: -7.05, height: 4.8, radius: 0.5, seed: 83, sprays: 410 },
];

function applyTreeWindShader(
  mat: THREE.MeshStandardMaterial | THREE.MeshDepthMaterial,
  windUniforms: {
    uTime: { value: number };
    uWindStrength: { value: number };
    uWindLean: { value: number };
  },
  cacheKey: string,
): void {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.uniforms.uWindLean = windUniforms.uWindLean;

    shader.vertexShader =
      `uniform float uTime;
uniform float uWindStrength;
uniform float uWindLean;
attribute vec3 aSprigWind;
` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vec3 treeWindDisp = vec3( 0.0 );
#ifdef USE_INSTANCING
  vec3 sprigWorld = ( modelMatrix * vec4( instanceMatrix[3].xyz, 1.0 ) ).xyz;
  float hNorm = aSprigWind.x;
  float sPhase = aSprigWind.y;
  float sFlex = aSprigWind.z;
  float tipFactor = uv.y;
  float gustEnv = 0.55 + 0.45 * sin( uTime * 0.62 + sprigWorld.z * 0.18 );
  float macroWave = sin( sprigWorld.x * 0.42 + sprigWorld.z * 0.28 - uTime * 1.85 ) * 0.65
                  + sin( sprigWorld.x * 0.88 - sprigWorld.z * 0.54 - uTime * 2.7 ) * 0.35;
  float flutter = sin( uTime * 3.1 + sPhase + tipFactor * 1.6 ) * 0.35;
  float amp = ( 0.011 * hNorm + 0.008 * tipFactor * sFlex ) * uWindStrength;
  float dx = clamp( ( macroWave * gustEnv + flutter ) * amp + uWindLean * hNorm, -0.045, 0.045 );
  float dz = clamp( ( macroWave * 0.62 * gustEnv - flutter * 0.55 ) * amp, -0.038, 0.038 );
  float dy = -0.18 * ( abs( dx ) + abs( dz ) ) * tipFactor;
  treeWindDisp = vec3( dx, dy, dz );
#endif
`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
  mvPosition.xyz += treeWindDisp;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,
    );

    if (shader.vertexShader.includes('#include <worldpos_vertex>')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
  vec4 worldPosition = vec4( transformed, 1.0 );
  #ifdef USE_BATCHING
    worldPosition = batchingMatrix * worldPosition;
  #endif
  #ifdef USE_INSTANCING
    worldPosition = instanceMatrix * worldPosition;
    worldPosition.xyz += treeWindDisp;
  #endif
  worldPosition = modelMatrix * worldPosition;
#endif`,
      );
    }
  };
}

export function ArchitecturalTrees() {
  const textures = useMemo(() => getPbrTextures(), []);
  const weather = useEnergyStore((s) => s.state?.weather ?? 'SUNNY');
  const isRainy = weather === 'RAINY';

  const oliveRef = useRef<THREE.InstancedMesh>(null);
  const cypressRef = useRef<THREE.InstancedMesh>(null);
  const windLevelRef = useRef(1.0);
  const leanRef = useRef(0.0);

  const windUniforms = useMemo(
    () => ({
      uTime: { value: 0.0 },
      uWindStrength: { value: 1.0 },
      uWindLean: { value: 0.0 },
    }),
    [],
  );

  const sprigTextures = useMemo(
    () => ({
      olive: createOliveLeafSprigTextures(),
      cypress: createCypressFoliageSprayTextures(),
    }),
    [],
  );

  const { trunkGeo, ringGeo, oliveGeo, cypressGeo, oliveSprigs, cypressSprays } = useMemo(() => {
    const trunkParts: THREE.BufferGeometry[] = [];
    const ringParts: THREE.BufferGeometry[] = [];
    const oliveList: SprigInstance[] = [];
    const cypressList: SprigInstance[] = [];

    const oliveInner = new THREE.Color('#41523A');
    const oliveMid = new THREE.Color('#768A68');
    const oliveTip = new THREE.Color('#B2C2A2');

    const cypressCore = new THREE.Color('#22351E');
    const cypressMid = new THREE.Color('#435D39');
    const cypressTip = new THREE.Color('#76915F');

    // 1. Sculpted multi-stem Olive skeletons (3-tier branching) + airy open silvery-sage sprigs
    for (const olive of OLIVE_SPECS) {
      const ox = olive.baseX;
      const oy = olive.baseY;
      const oz = olive.baseZ;

      for (let bi = 0; bi < olive.boughs.length; bi++) {
        const bough = olive.boughs[bi];
        const bCurve = new THREE.CatmullRomCurve3(
          bough.points.map(([px, py, pz]) => new THREE.Vector3(ox + px, oy + py, oz + pz)),
        );
        trunkParts.push(createTaperedBranchGeometry(bCurve, 16, 9, bough.rStart, bough.rEnd, bough.flare));

        for (let li = 0; li < bough.limbs.length; li++) {
          const limb = bough.limbs[li];
          const lCurve = new THREE.CatmullRomCurve3(
            limb.points.map(([px, py, pz]) => new THREE.Vector3(ox + px, oy + py, oz + pz)),
          );
          trunkParts.push(createTaperedBranchGeometry(lCurve, 10, 7, limb.rStart, limb.rEnd, 0));

          for (let ti = 0; ti < limb.twigs.length; ti++) {
            const twig = limb.twigs[ti];
            const tCurve = new THREE.CatmullRomCurve3(
              twig.points.map(([px, py, pz]) => new THREE.Vector3(ox + px, oy + py, oz + pz)),
            );
            trunkParts.push(createTaperedBranchGeometry(tCurve, 6, 5, twig.rStart, twig.rEnd, 0));

            const tip = twig.points[twig.points.length - 1];
            const tipWorldX = ox + tip[0];
            const tipWorldY = oy + tip[1];
            const tipWorldZ = oz + tip[2];

            // Airy irregular sub-crown around each tertiary branchlet tip (leaving glimpses of gnarled limbs)
            for (let si = 0; si < twig.sprigCount; si++) {
              const seed = olive.seed * 400 + bi * 110 + li * 47 + ti * 23 + si;
              const angle = si * 2.39996 + hash1(seed) * 0.75;
              const radial = (0.14 + Math.pow(hash1(seed + 1), 0.72) * 0.86) * twig.sprigRadius;
              const lift = (hash1(seed + 2) - 0.36) * 0.44;

              let sx0 = tipWorldX + Math.cos(angle) * radial * 0.55;
              const sy0 = tipWorldY + lift;
              const sz0 = tipWorldZ + Math.sin(angle) * radial * 0.55;

              // Strictly keep Hero Olive East sprigs clear of villa roof fascia (X = -6.465)
              if (olive.seed === 11 && sx0 > -7.25) {
                sx0 = -7.25 - (sx0 + 7.25) * 0.12;
              }

              const radialNorm = THREE.MathUtils.clamp(radial / twig.sprigRadius, 0, 1);
              const sunExp = THREE.MathUtils.clamp((lift + 0.18) * 1.5 + radialNorm * 0.52, 0, 1);
              const col = new THREE.Color().copy(oliveInner);
              if (sunExp < 0.48) {
                col.lerp(oliveMid, sunExp / 0.48);
              } else {
                col.copy(oliveMid).lerp(oliveTip, (sunExp - 0.48) / 0.52);
              }
              col.offsetHSL((hash1(seed + 3) - 0.5) * 0.025, 0, (hash1(seed + 4) - 0.5) * 0.06);

              const scaleFactor = (0.78 + hash1(seed + 5) * 0.46) * olive.scale;
              const outYaw = Math.atan2(-(sx0 - tipWorldX), -(sz0 - tipWorldZ)) + (hash1(seed + 6) - 0.5) * 0.85;
              const pitch = (hash1(seed + 7) - 0.42) * 0.65;
              const roll = (hash1(seed + 8) - 0.5) * 0.7;

              oliveList.push({
                x: sx0,
                y: sy0,
                z: sz0,
                rx: pitch,
                ry: outYaw,
                rz: roll,
                sx: scaleFactor,
                sy: scaleFactor,
                sz: scaleFactor,
                color: col,
                heightNorm: THREE.MathUtils.clamp((sy0 - oy) / 3.8, 0.25, 1.0),
                phase: hash1(seed + 9) * Math.PI * 2,
                flex: 0.75 + hash1(seed + 10) * 0.5,
              });
            }
          }
        }
      }
    }

    // 2. Columnar Italian Cypress skeletons + dense upward-sweeping feathered sprays
    for (const cyp of CYPRESS_SPECS) {
      const sCurve = (hash1(cyp.seed) - 0.5) * 0.06;
      const coreCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cyp.x, cyp.y, cyp.z),
        new THREE.Vector3(cyp.x + sCurve, cyp.y + cyp.height * 0.32, cyp.z - sCurve * 0.7),
        new THREE.Vector3(cyp.x - sCurve * 0.6, cyp.y + cyp.height * 0.66, cyp.z + sCurve),
        new THREE.Vector3(cyp.x + sCurve * 0.3, cyp.y + cyp.height * 0.9, cyp.z),
      ]);
      trunkParts.push(createTaperedBranchGeometry(coreCurve, 14, 8, 0.115, 0.018, 0.32));

      // 16 steeply ascending lateral woody scaffold branches spiralling up the trunk
      for (let bi = 0; bi < 16; bi++) {
        const bt = 0.14 + (bi / 15) * 0.7;
        const basePt = coreCurve.getPointAt(bt);
        const bAngle = bi * 2.39996 + hash1(cyp.seed + bi * 11) * 0.4;
        const bReach = cyp.radius * 0.55 * (1 - bt * 0.62);
        const bRise = 0.42 + (1 - bt) * 0.35;
        const bCurve = new THREE.CatmullRomCurve3([
          basePt.clone(),
          new THREE.Vector3(
            basePt.x + Math.cos(bAngle) * bReach * 0.65,
            basePt.y + bRise * 0.5,
            basePt.z + Math.sin(bAngle) * bReach * 0.65,
          ),
          new THREE.Vector3(
            basePt.x + Math.cos(bAngle) * bReach,
            basePt.y + bRise,
            basePt.z + Math.sin(bAngle) * bReach,
          ),
        ]);
        trunkParts.push(createTaperedBranchGeometry(bCurve, 5, 5, 0.032 * (1 - bt * 0.45), 0.008, 0));
      }

      for (let i = 0; i < cyp.sprays; i++) {
        const t = i / (cyp.sprays - 1);
        const seed = cyp.seed * 310 + i * 17;
        const angle = i * 2.39996 + hash1(seed) * 0.42;

        // Organic Tuscan cypress silhouette with subtle vertical clefts & natural mid-swell
        const baseProfile =
          t < 0.25
            ? THREE.MathUtils.lerp(0.62, 1.0, t / 0.25)
            : Math.pow(Math.max(0.01, 1 - (t - 0.25) / 0.75), 0.76);
        const cleftNoise =
          0.86 +
          0.14 * Math.sin(angle * 3.0 + t * 5.2 + cyp.seed) +
          0.09 * Math.cos(angle * 2.0 - t * 7.1);
        const profile = baseProfile * cleftNoise;

        const layerRand = hash1(seed + 1);
        const isInnerCore = layerRand < 0.34;
        const radial = cyp.radius * profile * (isInnerCore ? 0.14 + hash1(seed + 2) * 0.34 : 0.46 + hash1(seed + 2) * 0.52);

        const spireTiltX = t > 0.85 ? (t - 0.85) * 0.22 * Math.sin(cyp.seed) : 0;
        const spireTiltZ = t > 0.85 ? (t - 0.85) * 0.22 * Math.cos(cyp.seed) : 0;
        const y = cyp.y + 0.56 + t * (cyp.height - 0.62);
        const sx0 = cyp.x + Math.cos(angle) * radial + spireTiltX;
        const sz0 = cyp.z + Math.sin(angle) * radial + spireTiltZ;

        const outerFactor = THREE.MathUtils.clamp(
          (radial / Math.max(0.06, cyp.radius * profile)) * 0.68 + t * 0.32,
          0,
          1,
        );
        const col = new THREE.Color().copy(cypressCore);
        if (outerFactor < 0.48) {
          col.lerp(cypressMid, outerFactor / 0.48);
        } else {
          col.copy(cypressMid).lerp(cypressTip, (outerFactor - 0.48) / 0.52);
        }
        col.offsetHSL((hash1(seed + 3) - 0.5) * 0.02, 0, (hash1(seed + 4) - 0.5) * 0.05);

        const scaleProfile = (0.52 + 0.58 * baseProfile) * (0.8 + hash1(seed + 5) * 0.42);
        const outYaw = Math.atan2(Math.cos(angle), Math.sin(angle));
        const pitchOut = (isInnerCore ? 0.24 : 0.38) + hash1(seed + 6) * 0.26 - t * 0.16;

        cypressList.push({
          x: sx0,
          y,
          z: sz0,
          rx: pitchOut,
          ry: outYaw,
          rz: (hash1(seed + 7) - 0.5) * 0.28,
          sx: scaleProfile * 0.82,
          sy: scaleProfile * 1.05,
          sz: scaleProfile * 0.82,
          color: col,
          heightNorm: THREE.MathUtils.clamp(t, 0.12, 1.0),
          phase: hash1(seed + 8) * Math.PI * 2,
          flex: 0.72 + hash1(seed + 9) * 0.55,
        });
      }
    }

    // 3. Architectural concrete/charcoal tree-ring collars (seamless extruded rings, Y: -0.020..+0.120)
    for (const spec of TREE_RING_SPECS) {
      const outerShape = new THREE.Shape();
      outerShape.absarc(0, 0, spec.outerRadius, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, spec.innerRadius, 0, Math.PI * 2, true);
      outerShape.holes.push(hole);

      const collarGeo = new THREE.ExtrudeGeometry(outerShape, {
        depth: 0.14,
        bevelEnabled: false,
        curveSegments: 16,
      });
      collarGeo.rotateX(-Math.PI / 2);
      collarGeo.translate(spec.x, -0.02, spec.z);
      const rUv = collarGeo.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < rUv.count; i++) {
        rUv.setXY(i, rUv.getX(i) * 0.5, rUv.getY(i) * 0.5);
      }
      rUv.needsUpdate = true;
      ringParts.push(collarGeo);
    }

    const oGeo = createOliveSprigGeo();
    const oWind = new Float32Array(oliveList.length * 3);
    for (let i = 0; i < oliveList.length; i++) {
      oWind[i * 3] = oliveList[i].heightNorm;
      oWind[i * 3 + 1] = oliveList[i].phase;
      oWind[i * 3 + 2] = oliveList[i].flex;
    }
    oGeo.setAttribute('aSprigWind', new THREE.InstancedBufferAttribute(oWind, 3));

    const cGeo = createCypressSprayGeo();
    const cWind = new Float32Array(cypressList.length * 3);
    for (let i = 0; i < cypressList.length; i++) {
      cWind[i * 3] = cypressList[i].heightNorm;
      cWind[i * 3 + 1] = cypressList[i].phase;
      cWind[i * 3 + 2] = cypressList[i].flex;
    }
    cGeo.setAttribute('aSprigWind', new THREE.InstancedBufferAttribute(cWind, 3));

    return {
      trunkGeo: mergeStaticGeometries(trunkParts),
      ringGeo: mergeStaticGeometries(ringParts),
      oliveGeo: oGeo,
      cypressGeo: cGeo,
      oliveSprigs: oliveList,
      cypressSprays: cypressList,
    };
  }, []);

  const materials = useMemo(() => {
    const oliveMat = new THREE.MeshStandardMaterial({
      map: sprigTextures.olive.map,
      bumpMap: sprigTextures.olive.bump,
      bumpScale: 0.014,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.8,
      metalness: 0,
      color: '#FFFFFF',
    });
    applyTreeWindShader(oliveMat, windUniforms, 'ecopulse-olive-sprig-v1');

    const oliveDepthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: sprigTextures.olive.map,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    });
    applyTreeWindShader(oliveDepthMat, windUniforms, 'ecopulse-tree-wind-depth-v1');

    const cypressMat = new THREE.MeshStandardMaterial({
      map: sprigTextures.cypress.map,
      bumpMap: sprigTextures.cypress.bump,
      bumpScale: 0.016,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0,
      color: '#FFFFFF',
    });
    applyTreeWindShader(cypressMat, windUniforms, 'ecopulse-cypress-spray-v1');

    const cypressDepthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: sprigTextures.cypress.map,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    });
    applyTreeWindShader(cypressDepthMat, windUniforms, 'ecopulse-tree-wind-depth-v1');

    return { oliveMat, oliveDepthMat, cypressMat, cypressDepthMat };
  }, [sprigTextures, windUniforms]);

  useEffect(() => {
    materials.oliveMat.color.set(isRainy ? '#CFD8CA' : '#FFFFFF');
    materials.oliveMat.roughness = isRainy ? 0.52 : 0.8;
    materials.cypressMat.color.set(isRainy ? '#C8D3C2' : '#FFFFFF');
    materials.cypressMat.roughness = isRainy ? 0.54 : 0.82;
  }, [materials, isRainy]);

  useEffect(() => {
    return () => {
      trunkGeo.dispose();
      ringGeo.dispose();
      oliveGeo.dispose();
      cypressGeo.dispose();
      sprigTextures.olive.map.dispose();
      sprigTextures.olive.bump.dispose();
      sprigTextures.cypress.map.dispose();
      sprigTextures.cypress.bump.dispose();
      materials.oliveMat.dispose();
      materials.oliveDepthMat.dispose();
      materials.cypressMat.dispose();
      materials.cypressDepthMat.dispose();
    };
  }, [trunkGeo, ringGeo, oliveGeo, cypressGeo, sprigTextures, materials]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    const populate = (mesh: THREE.InstancedMesh | null, list: SprigInstance[]) => {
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

    populate(oliveRef.current, oliveSprigs);
    populate(cypressRef.current, cypressSprays);
  }, [oliveSprigs, cypressSprays, dummy]);

  useFrame((state, delta) => {
    const w: WeatherType = useEnergyStore.getState().state?.weather ?? 'SUNNY';
    const targetWind = w === 'RAINY' ? 2.65 : w === 'CLOUDY' ? 1.6 : 1.0;
    const targetLean = w === 'RAINY' ? -0.022 : w === 'CLOUDY' ? -0.008 : 0.0;

    windLevelRef.current = THREE.MathUtils.damp(windLevelRef.current, targetWind, 3.0, delta);
    leanRef.current = THREE.MathUtils.damp(leanRef.current, targetLean, 3.0, delta);

    windUniforms.uTime.value = state.clock.elapsedTime;
    windUniforms.uWindStrength.value = windLevelRef.current;
    windUniforms.uWindLean.value = leanRef.current;
  });

  return (
    <group>
      {/* Merged organic bark trunks, multi-tier Olive boughs/twigs & Cypress ascending branches */}
      <mesh geometry={trunkGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.barkMap}
          bumpMap={textures.barkBump}
          bumpScale={0.052}
          color={isRainy ? '#8C8175' : '#FFFFFF'}
          roughness={isRainy ? 0.64 : 0.92}
          metalness={0}
        />
      </mesh>

      {/* Instanced alpha-cutout silvery-sage Olive leaf sprigs */}
      <instancedMesh
        ref={oliveRef}
        args={[oliveGeo, materials.oliveMat, oliveSprigs.length]}
        customDepthMaterial={materials.oliveDepthMat}
        castShadow
        receiveShadow
        frustumCulled={false}
      />

      {/* Instanced alpha-cutout feathered Italian Cypress sprays */}
      <instancedMesh
        ref={cypressRef}
        args={[cypressGeo, materials.cypressMat, cypressSprays.length]}
        customDepthMaterial={materials.cypressDepthMat}
        castShadow
        receiveShadow
        frustumCulled={false}
      />

      {/* Merged architectural concrete tree-ring collars */}
      <mesh geometry={ringGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.concreteMap}
          bumpMap={textures.concreteBump}
          bumpScale={0.012}
          color={isRainy ? '#6C6E6E' : '#858786'}
          roughness={isRainy ? 0.35 : 0.84}
        />
      </mesh>
    </group>
  );
}
