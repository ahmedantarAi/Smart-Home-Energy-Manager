import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';
import { mergeStaticGeometries, transformGeometry } from '../environment/mergeGeometries';
import { getPbrTextures } from '../textures/pbrTextures';

function createArchitecturalArtTexture(variant: 'arch' | 'horizon'): THREE.CanvasTexture {
  const w = 256;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm museum paper matte background
  ctx.fillStyle = '#EFEAE0';
  ctx.fillRect(0, 0, w, h);

  // Inner passe-partout frame line
  ctx.strokeStyle = '#D5CEC0';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  if (variant === 'arch') {
    // Terracotta arch + charcoal sun disc
    ctx.fillStyle = '#B85D3B';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.48, 58, Math.PI, 0);
    ctx.lineTo(w * 0.5 + 58, h * 0.78);
    ctx.lineTo(w * 0.5 - 58, h * 0.78);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2B3036';
    ctx.beginPath();
    ctx.arc(w * 0.62, h * 0.3, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#2B3036';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(46, h * 0.78);
    ctx.lineTo(w - 46, h * 0.78);
    ctx.stroke();
  } else {
    // Sage & sand geometric horizon blocks
    ctx.fillStyle = '#4B665A';
    ctx.fillRect(46, 54, w - 92, 118);

    ctx.fillStyle = '#C99B62';
    ctx.beginPath();
    ctx.arc(w * 0.5, 172, 46, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = '#2B3036';
    ctx.fillRect(46, 186, w - 92, 62);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createInductionCooktopTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#15181C';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#333942';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, size - 12, size - 12);

  const burners: [number, number, number][] = [
    [size * 0.28, size * 0.3, 34],
    [size * 0.72, size * 0.32, 42],
    [size * 0.28, size * 0.7, 38],
    [size * 0.72, size * 0.72, 30],
  ];
  ctx.strokeStyle = 'rgba(180, 194, 210, 0.55)';
  ctx.lineWidth = 2;
  for (const [bx, by, r] of burners) {
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Touch slider control strip
  ctx.fillStyle = '#E05A47';
  ctx.fillRect(size * 0.35, size - 22, 18, 5);
  ctx.fillStyle = '#8FA4B8';
  ctx.fillRect(size * 0.46, size - 21, 56, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function RoomFurnishings() {
  const textures = useMemo(() => getPbrTextures(), []);

  // Sync Kitchen under-cabinet LED task bar & Living floor lamp with Room Lighting appliance state
  const lightingActive = useEnergyStore((s) => {
    const apps = s.state?.appliances;
    if (!apps) return true;
    const found = apps.find(
      (a) => a.name.toLowerCase().includes('lighting') || a.id === 'APP-LGT' || a.id === 'CRIT-2',
    );
    return found ? found.active : true;
  });

  const artTexArch = useMemo(() => createArchitecturalArtTexture('arch'), []);
  const artTexHorizon = useMemo(() => createArchitecturalArtTexture('horizon'), []);
  const cooktopTex = useMemo(() => createInductionCooktopTexture(), []);

  const {
    boucleGeo,
    walnutGeo,
    matteBlackGeo,
    ivoryCabinetGeo,
    stoneCounterGeo,
    stainlessGeo,
    terracottaGeo,
    sageAccentGeo,
    ochreAccentGeo,
    plantFoliageGeo,
    faucetPipeGeo,
  } = useMemo(() => {
    const boucleParts: THREE.BufferGeometry[] = [];
    const walnutParts: THREE.BufferGeometry[] = [];
    const blackParts: THREE.BufferGeometry[] = [];
    const ivoryParts: THREE.BufferGeometry[] = [];
    const stoneParts: THREE.BufferGeometry[] = [];
    const steelParts: THREE.BufferGeometry[] = [];
    const terraParts: THREE.BufferGeometry[] = [];
    const sageParts: THREE.BufferGeometry[] = [];
    const ochreParts: THREE.BufferGeometry[] = [];
    const plantParts: THREE.BufferGeometry[] = [];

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

    const addCyl = (
      target: THREE.BufferGeometry[],
      rTop: number,
      rBot: number,
      h: number,
      segs: number,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ) => {
      const cyl = new THREE.CylinderGeometry(rTop, rBot, h, segs);
      p.set(x, y, z);
      euler.set(rx, ry, rz);
      q.setFromEuler(euler);
      s.set(1, 1, 1);
      mat.compose(p, q, s);
      target.push(transformGeometry(cyl, mat));
    };

    // === 1. LIVING ROOM: Oatmeal Bouclé L-Sofa (base [-2.6, 0.22, 0.75]) ===
    // Walnut plinth & matte-black recessed legs
    addBox(walnutParts, -2.6, 0.34, 0.75, 2.82, 0.06, 0.94);
    addBox(walnutParts, -3.55, 0.34, -0.05, 0.92, 0.06, 0.74);
    for (const [lx, lz] of [
      [-3.95, 1.16],
      [-1.25, 1.16],
      [-3.95, -0.36],
      [-1.25, 0.34],
    ]) {
      addCyl(blackParts, 0.022, 0.016, 0.09, 8, lx, 0.265, lz);
    }
    // 3 divided bouclé seat cushions + chaise pad + 3 plump back cushions + armrests
    for (const cx of [-3.52, -2.6, -1.68]) {
      addBox(boucleParts, cx, 0.45, 0.72, 0.89, 0.17, 0.86);
      addBox(boucleParts, cx, 0.72, 1.07, 0.87, 0.36, 0.18, -0.14, 0, 0);
    }
    addBox(boucleParts, -3.55, 0.45, -0.04, 0.88, 0.17, 0.72);
    addBox(boucleParts, -2.6, 0.71, 1.15, 2.82, 0.44, 0.14);
    addBox(boucleParts, -3.95, 0.56, 0.75, 0.14, 0.38, 0.94);
    addBox(boucleParts, -1.25, 0.56, 0.75, 0.14, 0.38, 0.94);

    // 3 Accent throw cushions (terracotta, deep sage, warm ochre)
    addBox(terraParts, -1.66, 0.67, 0.92, 0.36, 0.3, 0.11, -0.26, -0.24, 0.08);
    addBox(sageParts, -3.54, 0.67, 0.92, 0.36, 0.3, 0.11, -0.26, 0.24, -0.08);
    addBox(ochreParts, -2.14, 0.66, 0.94, 0.3, 0.26, 0.1, -0.24, -0.1, 0);

    // Low Walnut Coffee Table ([-2.45, 0.22, -0.82]) + Art Books + Ceramic Tray + Vessel
    addBox(walnutParts, -2.45, 0.56, -0.82, 1.25, 0.055, 0.68);
    for (const [lx, lz] of [
      [-2.97, -1.08],
      [-1.93, -1.08],
      [-2.97, -0.56],
      [-1.93, -0.56],
    ]) {
      addCyl(blackParts, 0.024, 0.018, 0.32, 8, lx, 0.38, lz);
    }
    // Coffee-table art books + ceramic tray + terracotta vessel
    addBox(ivoryParts, -2.74, 0.605, -0.82, 0.32, 0.032, 0.24, 0, 0.08, 0);
    addBox(sageParts, -2.73, 0.635, -0.83, 0.28, 0.028, 0.21, 0, -0.05, 0);
    addCyl(stoneParts, 0.17, 0.16, 0.022, 18, -2.18, 0.598, -0.8);
    addCyl(terraParts, 0.048, 0.062, 0.11, 14, -2.16, 0.664, -0.81);

    // Walnut Media Credenza ([-2.5, 0.22, -3.22], top cleanly at Y = 0.69m for WifiRouter3D)
    addBox(walnutParts, -2.5, 0.48, -3.22, 2.7, 0.42, 0.5);
    for (const lx of [-3.68, -1.32]) {
      addBox(blackParts, lx, 0.26, -3.22, 0.06, 0.08, 0.42);
    }
    // Recessed drawer seams & slim matte-black pulls
    for (const dx of [-3.4, -2.5, -1.6]) {
      addBox(blackParts, dx, 0.48, -2.968, 0.84, 0.008, 0.01);
      addBox(blackParts, dx, 0.58, -2.962, 0.18, 0.012, 0.016);
    }

    // Framed Artwork Diptych (Living-Utility wall X = +0.71) + West-South pier frame (X = -5.46)
    for (const az of [-2.62, -1.92]) {
      addBox(walnutParts, 0.71, 1.78, az, 0.035, 0.86, 0.62);
    }
    addBox(walnutParts, -5.46, 1.78, 2.48, 0.035, 0.86, 0.62);

    // Potted Indoor Architectural Plant in NW Corner ([-4.78, 0.22, -2.92])
    addCyl(stoneParts, 0.22, 0.17, 0.42, 16, -4.78, 0.43, -2.92);
    addCyl(walnutParts, 0.195, 0.195, 0.02, 14, -4.78, 0.635, -2.92);
    for (const [sx, sy, sz, rx, rz, h] of [
      [-4.78, 0.94, -2.92, 0.06, -0.08, 0.64],
      [-4.73, 0.88, -2.86, 0.22, -0.2, 0.54],
      [-4.84, 0.86, -2.97, -0.18, 0.22, 0.5],
    ]) {
      addCyl(walnutParts, 0.012, 0.02, h, 7, sx, sy, sz, rx, 0, rz);
    }
    const leafCoords: [number, number, number, number, number][] = [
      [-4.72, 1.24, -2.85, 0.2, 0.22],
      [-4.88, 1.18, -3.02, -0.25, 0.2],
      [-4.65, 1.12, -2.96, 0.3, 0.18],
      [-4.82, 1.32, -2.88, 0.12, 0.2],
      [-4.68, 1.02, -2.82, 0.32, 0.17],
      [-4.92, 1.04, -2.9, -0.22, 0.17],
      [-4.76, 1.16, -2.74, 0.25, 0.18],
      [-4.78, 1.4, -2.92, 0.08, 0.16],
    ];
    for (const [lx, ly, lz, tilt, rad] of leafCoords) {
      const leaf = new THREE.SphereGeometry(rad, 6, 4);
      p.set(lx, ly, lz);
      euler.set(tilt, lx * 4, tilt * 0.8);
      q.setFromEuler(euler);
      s.set(1.15, 0.22, 0.78);
      mat.compose(p, q, s);
      plantParts.push(transformGeometry(leaf, mat));
    }

    // Minimalist Floor Lamp ([-4.32, 0.22, 1.08])
    addCyl(blackParts, 0.17, 0.18, 0.028, 16, -4.32, 0.234, 1.08);
    addCyl(blackParts, 0.015, 0.018, 1.44, 8, -4.32, 0.96, 1.08);

    // === 2. KITCHEN NOOK ===
    // Back Kitchen Counter & Base Cabinets (X: 2.55..5.45, Z: -0.08..0.64)
    addBox(ivoryParts, 4.0, 0.65, 0.28, 2.86, 0.86, 0.68);
    addBox(stoneParts, 4.0, 1.1, 0.28, 2.9, 0.05, 0.72);

    // Kitchen Upper Wall Cabinets (X: 2.60..4.18, Y = 2.00..2.68m, Z = 0.02, clear above Microwave)
    addBox(ivoryParts, 3.39, 2.34, 0.02, 1.58, 0.68, 0.38);
    addBox(walnutParts, 3.39, 2.34, 0.215, 1.56, 0.66, 0.018);
    addBox(blackParts, 3.39, 2.34, 0.226, 0.012, 0.66, 0.008);

    // Sleek Architectural Range Hood over Induction Cooktop (X = 4.68, Z = 0.12, Y = 2.02..3.18m)
    addBox(blackParts, 4.68, 2.04, 0.16, 0.82, 0.055, 0.56);
    addBox(blackParts, 4.68, 2.62, 0.03, 0.26, 1.12, 0.24);

    // Kitchen Side Counter with TRUE Recessed Undermount Sink (center [5.1, 0.22, 1.77])
    // Base cabinets split around sink cavity (Z: 1.45..2.09) so interior basin is hollow
    addBox(ivoryParts, 5.1, 0.65, 1.045, 0.68, 0.86, 0.81);
    addBox(ivoryParts, 5.1, 0.65, 2.495, 0.68, 0.86, 0.81);
    addBox(ivoryParts, 5.1, 0.57, 1.77, 0.68, 0.7, 0.64);
    // Split stone countertop slabs framing the sink cutout (X: 4.88..5.32, Z: 1.45..2.09)
    addBox(stoneParts, 5.1, 1.1, 1.045, 0.72, 0.05, 0.81);
    addBox(stoneParts, 5.1, 1.1, 2.495, 0.72, 0.05, 0.81);
    addBox(stoneParts, 4.81, 1.1, 1.77, 0.14, 0.05, 0.64);
    addBox(stoneParts, 5.39, 1.1, 1.77, 0.14, 0.05, 0.64);

    // Recessed 16cm-deep brushed stainless sink basin (Y = 0.94..1.105) + drain strainer
    addBox(steelParts, 5.1, 0.945, 1.77, 0.46, 0.015, 0.66);
    addBox(steelParts, 5.1, 1.025, 1.445, 0.46, 0.16, 0.015);
    addBox(steelParts, 5.1, 1.025, 2.095, 0.46, 0.16, 0.015);
    addBox(steelParts, 4.875, 1.025, 1.77, 0.015, 0.16, 0.64);
    addBox(steelParts, 5.325, 1.025, 1.77, 0.015, 0.16, 0.64);
    addCyl(steelParts, 0.036, 0.036, 0.018, 12, 5.1, 0.954, 1.77);

    // Matte-black faucet base collar + side mixer lever
    addCyl(blackParts, 0.026, 0.03, 0.03, 12, 5.38, 1.14, 1.77);
    addCyl(blackParts, 0.009, 0.009, 0.08, 8, 5.38, 1.17, 1.85, 0.7, 0, 0);

    // Arched gooseneck faucet spout TubeGeometry
    const faucetGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(5.38, 1.14, 1.77),
        new THREE.Vector3(5.38, 1.38, 1.77),
        new THREE.Vector3(5.26, 1.45, 1.77),
        new THREE.Vector3(5.13, 1.38, 1.77),
        new THREE.Vector3(5.13, 1.29, 1.77),
      ]),
      20,
      0.014,
      8,
      false,
    );

    // Kitchen Island + Upgraded Counter Stools + Ceramic Bowl & Kettle ([2.95, 0.22, 2.15])
    addBox(blackParts, 2.95, 0.66, 2.15, 1.65, 0.88, 0.82);
    addBox(stoneParts, 2.95, 1.12, 2.15, 1.74, 0.05, 0.92);
    // Island waterfall end trim & props
    addBox(stoneParts, 2.105, 0.68, 2.15, 0.045, 0.88, 0.92);
    addCyl(terraParts, 0.14, 0.09, 0.065, 16, 2.65, 1.175, 2.12);
    addCyl(blackParts, 0.07, 0.08, 0.13, 14, 3.35, 1.21, 2.05);
    addCyl(blackParts, 0.01, 0.01, 0.09, 8, 3.44, 1.23, 2.05, 0, 0, -0.7);

    // 2 Upgraded counter stools with 4 legs, footrest ring & contoured walnut seat
    for (const sx of [2.5, 3.4]) {
      const sz = 2.83;
      addCyl(walnutParts, 0.175, 0.165, 0.048, 16, sx, 0.87, sz);
      addBox(walnutParts, sx, 0.935, sz + 0.145, 0.28, 0.09, 0.032, -0.15, 0, 0);
      for (const [ox, oz] of [
        [-0.12, -0.12],
        [0.12, -0.12],
        [-0.12, 0.12],
        [0.12, 0.12],
      ]) {
        addCyl(blackParts, 0.013, 0.01, 0.64, 8, sx + ox, 0.54, sz + oz);
      }
      // Square footrest bars
      addBox(blackParts, sx, 0.42, sz - 0.12, 0.24, 0.016, 0.016);
      addBox(blackParts, sx, 0.42, sz + 0.12, 0.24, 0.016, 0.016);
      addBox(blackParts, sx - 0.12, 0.42, sz, 0.016, 0.016, 0.24);
      addBox(blackParts, sx + 0.12, 0.42, sz, 0.016, 0.016, 0.24);
    }

    // === 3. UTILITY ALCOVE ===
    // Folding counter & storage cabinet ([3.5, 0.22, -3.18])
    addBox(ivoryParts, 3.5, 0.66, -3.18, 1.0, 0.88, 0.66);
    addBox(walnutParts, 3.5, 1.12, -3.18, 1.04, 0.04, 0.7);

    // Floating Walnut Wall Shelf above Washer & Counter ([3.02, 1.74, -3.38])
    addBox(walnutParts, 3.02, 1.74, -3.38, 1.92, 0.04, 0.36);
    for (const bx of [2.32, 3.72]) {
      addBox(blackParts, bx, 1.68, -3.48, 0.024, 0.09, 0.18);
    }
    // Folded linen towels, eco-detergent bottle & woven basket on shelf (y = 1.76)
    addBox(ivoryParts, 2.38, 1.8, -3.36, 0.32, 0.06, 0.24);
    addBox(sageParts, 2.38, 1.86, -3.36, 0.3, 0.055, 0.22);
    addCyl(ivoryParts, 0.055, 0.062, 0.2, 12, 2.94, 1.86, -3.36);
    addCyl(sageParts, 0.024, 0.024, 0.035, 10, 2.94, 1.975, -3.36);
    addBox(ochreParts, 3.55, 1.85, -3.36, 0.38, 0.17, 0.25);

    // Recessed Washer outlet supply box & Water Heater brass/valve collars
    addBox(ivoryParts, 2.38, 1.26, -3.56, 0.22, 0.16, 0.03);
    addCyl(terraParts, 0.018, 0.018, 0.025, 10, 4.7, 2.4, -3.52, Math.PI / 2, 0, 0);
    addCyl(sageParts, 0.018, 0.018, 0.025, 10, 4.9, 2.4, -3.52, Math.PI / 2, 0, 0);

    return {
      boucleGeo: mergeStaticGeometries(boucleParts),
      walnutGeo: mergeStaticGeometries(walnutParts),
      matteBlackGeo: mergeStaticGeometries(blackParts),
      ivoryCabinetGeo: mergeStaticGeometries(ivoryParts),
      stoneCounterGeo: mergeStaticGeometries(stoneParts),
      stainlessGeo: mergeStaticGeometries(steelParts),
      terracottaGeo: mergeStaticGeometries(terraParts),
      sageAccentGeo: mergeStaticGeometries(sageParts),
      ochreAccentGeo: mergeStaticGeometries(ochreParts),
      plantFoliageGeo: mergeStaticGeometries(plantParts),
      faucetPipeGeo: faucetGeo,
    };
  }, []);

  useEffect(() => {
    return () => {
      boucleGeo.dispose();
      walnutGeo.dispose();
      matteBlackGeo.dispose();
      ivoryCabinetGeo.dispose();
      stoneCounterGeo.dispose();
      stainlessGeo.dispose();
      terracottaGeo.dispose();
      sageAccentGeo.dispose();
      ochreAccentGeo.dispose();
      plantFoliageGeo.dispose();
      faucetPipeGeo.dispose();
      artTexArch.dispose();
      artTexHorizon.dispose();
      cooktopTex.dispose();
    };
  }, [
    boucleGeo,
    walnutGeo,
    matteBlackGeo,
    ivoryCabinetGeo,
    stoneCounterGeo,
    stainlessGeo,
    terracottaGeo,
    sageAccentGeo,
    ochreAccentGeo,
    plantFoliageGeo,
    faucetPipeGeo,
    artTexArch,
    artTexHorizon,
    cooktopTex,
  ]);

  return (
    <group>
      {/* Woven wool flatweave area rug with geometric border (Y: 0.216..0.238, +0.018m above Oak floor) */}
      <mesh position={[-2.6, 0.227, 0.15]} receiveShadow>
        <boxGeometry args={[4.2, 0.022, 3.3]} />
        <meshStandardMaterial
          map={textures.rugMap}
          bumpMap={textures.rugBump}
          bumpScale={0.012}
          roughness={0.94}
        />
      </mesh>

      {/* Oatmeal bouclé L-sectional sofa upholstery */}
      <mesh geometry={boucleGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.fabricMap}
          bumpMap={textures.fabricBump}
          bumpScale={0.01}
          color="#E4DDD1"
          roughness={0.9}
        />
      </mesh>

      {/* Walnut credenza, coffee table, sofa plinth, artwork frames, stools & utility shelf */}
      <mesh geometry={walnutGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.cedarMap}
          bumpMap={textures.cedarBump}
          bumpScale={0.01}
          color="#8C6345"
          roughness={0.56}
        />
      </mesh>

      {/* Matte-black architectural steel hardware, island carcass, range hood & faucet collar */}
      <mesh geometry={matteBlackGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#25292E" metalness={0.62} roughness={0.36} />
      </mesh>

      {/* Arched matte-black gooseneck kitchen faucet */}
      <mesh geometry={faucetPipeGeo} castShadow>
        <meshStandardMaterial color="#1D2024" metalness={0.68} roughness={0.3} />
      </mesh>

      {/* Warm ivory kitchen & utility cabinetry + folded towels */}
      <mesh geometry={ivoryCabinetGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#EAE7DF" roughness={0.62} />
      </mesh>

      {/* Honed stone countertops, coffee-table tray & ribbed indoor planter */}
      <mesh geometry={stoneCounterGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#D8D4CC" roughness={0.32} metalness={0.04} />
      </mesh>

      {/* Recessed brushed stainless steel sink basin & drain strainer */}
      <mesh geometry={stainlessGeo} receiveShadow>
        <meshStandardMaterial
          map={textures.brushedMetalMap}
          color="#B6BDC4"
          metalness={0.86}
          roughness={0.24}
        />
      </mesh>

      {/* Terracotta throw pillow, vessel & fruit bowl */}
      <mesh geometry={terracottaGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.fabricMap}
          color="#B85A34"
          roughness={0.82}
        />
      </mesh>

      {/* Deep sage throw pillow, art book & utility accents */}
      <mesh geometry={sageAccentGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.fabricMap}
          color="#3F5E52"
          roughness={0.84}
        />
      </mesh>

      {/* Warm ochre throw pillow & woven shelf basket */}
      <mesh geometry={ochreAccentGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.fabricMap}
          color="#C49346"
          roughness={0.84}
        />
      </mesh>

      {/* Potted indoor plant foliage */}
      <mesh geometry={plantFoliageGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.foliageMap}
          bumpMap={textures.foliageBump}
          bumpScale={0.015}
          color="#4B6A47"
          roughness={0.72}
        />
      </mesh>

      {/* Minimalist Floor Lamp Linen Drum Shade (synced with Room Lighting) */}
      <mesh position={[-4.32, 1.72, 1.08]} castShadow>
        <cylinderGeometry args={[0.17, 0.21, 0.28, 20]} />
        <meshStandardMaterial
          map={textures.fabricMap}
          color="#F2ECE0"
          emissive="#FFCB82"
          emissiveIntensity={lightingActive ? 0.95 : 0.02}
          roughness={0.86}
          toneMapped={false}
        />
      </mesh>

      {/* 4-Zone Glass Induction Cooktop */}
      <mesh position={[4.68, 1.132, 0.28]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.72, 0.48]} />
        <meshStandardMaterial
          map={cooktopTex}
          roughness={0.14}
          metalness={0.35}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>

      {/* Warm 2700K Under-Cabinet Task LED Strip (synced with Room Lighting) */}
      <mesh position={[3.39, 1.988, 0.04]}>
        <boxGeometry args={[1.48, 0.014, 0.032]} />
        <meshStandardMaterial
          color="#FFF3D8"
          emissive="#FFD18A"
          emissiveIntensity={lightingActive ? 2.4 : 0.02}
          toneMapped={false}
        />
      </mesh>

      {/* Framed Architectural Diptych Artwork (Living-Utility Wall) + West Pier Companion */}
      <mesh position={[0.688, 1.78, -2.62]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.54, 0.78]} />
        <meshStandardMaterial
          map={artTexArch}
          roughness={0.7}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
      <mesh position={[0.688, 1.78, -1.92]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.54, 0.78]} />
        <meshStandardMaterial
          map={artTexHorizon}
          roughness={0.7}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
      <mesh position={[-5.438, 1.78, 2.48]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.54, 0.78]} />
        <meshStandardMaterial
          map={artTexArch}
          roughness={0.7}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
    </group>
  );
}
