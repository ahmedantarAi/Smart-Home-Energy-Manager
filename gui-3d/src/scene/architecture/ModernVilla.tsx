import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';
import { mergeStaticGeometries, transformGeometry } from '../environment/mergeGeometries';
import { getPbrTextures } from '../textures/pbrTextures';
import { SolarRoofArray } from './SolarRoofArray';

function createSconceGrazingTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const cx = w / 2;

  // Dual vertical up/down warm grazing cones
  for (const cy of [h * 0.27, h * 0.73]) {
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.56);
    grad.addColorStop(0.0, 'rgba(255, 224, 170, 0.92)');
    grad.addColorStop(0.35, 'rgba(255, 192, 112, 0.45)');
    grad.addColorStop(0.75, 'rgba(255, 170, 86, 0.10)');
    grad.addColorStop(1.0, 'rgba(255, 170, 86, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function ModernVilla() {
  const textures = useMemo(() => getPbrTextures(), []);
  const weather = useEnergyStore((s) => s.presentationVisualOverride?.weather ?? s.state?.weather ?? 'SUNNY');
  const isRainy = weather === 'RAINY';

  const roofGroupRef = useRef<THREE.Group>(null);
  const frontGlassRef = useRef<THREE.Group>(null);
  const cutawayAmountRef = useRef(0);

  const sconceLensMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sconceGlowMeshRef = useRef<THREE.Mesh>(null);
  const sconceGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const sconceGlowTex = useMemo(() => createSconceGrazingTexture(), []);
  const soffitMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFF0D2',
        emissive: '#FFBE6B',
        emissiveIntensity: 0.04,
      }),
    [],
  );

  const {
    pergolaSteelGeo,
    pergolaCedarGeo,
    doorHardwareGeo,
    frontDrapesGeo,
    westDrapesGeo,
    downspoutGeo,
    sconceHousingGeo,
    sconceLensGeo,
    sconceGlowGeo,
  } = useMemo(() => {
    const steelParts: THREE.BufferGeometry[] = [];
    const cedarParts: THREE.BufferGeometry[] = [];
    const hardwareParts: THREE.BufferGeometry[] = [];
    const frontDrapeParts: THREE.BufferGeometry[] = [];
    const westDrapeParts: THREE.BufferGeometry[] = [];
    const pipeParts: THREE.BufferGeometry[] = [];
    const sconceBodyParts: THREE.BufferGeometry[] = [];
    const sconceLensParts: THREE.BufferGeometry[] = [];
    const sconceGlowParts: THREE.BufferGeometry[] = [];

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

    // 1. Cantilevered Pergola Steel Frame + Fascia Drip-Edge + Upper Scupper (inside roofGroupRef)
    for (const ox of [-5.45, -2.35, 0.8, 4.55]) {
      addBox(steelParts, ox, 3.58, 5.47, 0.08, 0.14, 1.18);
    }
    // Front pergola tie beam
    addBox(steelParts, -0.45, 3.58, 6.04, 10.12, 0.14, 0.08);
    // Flat roof perimeter drip-edge flashing lip (y = 3.755)
    addBox(steelParts, 0, 3.755, -4.565, 12.96, 0.032, 0.04);
    addBox(steelParts, 0, 3.755, 4.965, 12.96, 0.032, 0.04);
    addBox(steelParts, -6.465, 3.755, 0.2, 0.04, 0.032, 9.52);
    addBox(steelParts, 6.465, 3.755, 0.2, 0.04, 0.032, 9.52);
    // Upper rainwater scupper collector box at NW roof edge
    addBox(steelParts, -5.68, 3.49, -3.76, 0.16, 0.16, 0.18);

    // 7 spaced warm-cedar sun louvers over front terrace patio casting crisp striped shadows
    for (let i = 0; i < 7; i++) {
      const lz = 5.02 + i * 0.155;
      addBox(cedarParts, -0.45, 3.58, lz, 9.88, 0.026, 0.072, 0.36, 0, 0);
    }

    // 2. Sliding Glass Door Tracks, Interlock Stiles & Slim Pull Handles (inside frontGlassRef)
    // Living bay (X: -2.35..0.56) & Kitchen bay (X: 1.05..3.85)
    addBox(hardwareParts, -0.895, 0.245, 3.69, 2.91, 0.025, 0.02);
    addBox(hardwareParts, -0.895, 0.245, 3.73, 2.91, 0.025, 0.02);
    addBox(hardwareParts, -0.895, 3.26, 3.69, 2.91, 0.03, 0.02);
    addBox(hardwareParts, -0.895, 3.26, 3.73, 2.91, 0.03, 0.02);

    addBox(hardwareParts, 2.45, 0.245, 3.69, 2.8, 0.025, 0.02);
    addBox(hardwareParts, 2.45, 0.245, 3.73, 2.8, 0.025, 0.02);
    addBox(hardwareParts, 2.45, 3.26, 3.69, 2.8, 0.03, 0.02);
    addBox(hardwareParts, 2.45, 3.26, 3.73, 2.8, 0.03, 0.02);

    // Slim pull handles on interior & exterior faces of sliding glass doors
    for (const hx of [-1.04, -0.84, 2.35, 2.55]) {
      for (const hz of [3.635, 3.765]) {
        addCyl(hardwareParts, 0.01, 0.01, 0.52, 8, hx, 1.3, hz);
        addBox(hardwareParts, hx, 1.5, (hz + 3.7) * 0.5, 0.014, 0.014, 0.05);
        addBox(hardwareParts, hx, 1.1, (hz + 3.7) * 0.5, 0.014, 0.014, 0.05);
      }
    }
    // Front sheer curtain rail
    addCyl(hardwareParts, 0.012, 0.012, 10.35, 8, 0, 3.23, 3.56, 0, 0, Math.PI / 2);

    // 3. Softly pleated Front Sheer Linen Drapes (inside frontGlassRef)
    const addPleatedDrape = (
      target: THREE.BufferGeometry[],
      xStart: number,
      xEnd: number,
      zBase: number,
      yCenter: number,
      height: number,
      folds: number,
      alongZ = false,
    ) => {
      const span = xEnd - xStart;
      const step = span / folds;
      for (let i = 0; i < folds; i++) {
        const pos = xStart + (i + 0.5) * step;
        const depthShift = (i % 2 === 0 ? 1 : -1) * 0.025;
        const yaw = (i % 2 === 0 ? 1 : -1) * 0.28;
        if (alongZ) {
          addBox(target, zBase + depthShift, yCenter, pos, 0.016, height, step * 1.15, 0, yaw, 0);
        } else {
          addBox(target, pos, yCenter, zBase + depthShift, step * 1.15, height, 0.016, 0, yaw, 0);
        }
      }
    };

    addPleatedDrape(frontDrapeParts, -5.06, -4.42, 3.56, 1.74, 2.94, 6, false);
    addPleatedDrape(frontDrapeParts, 4.54, 5.14, 3.56, 1.74, 2.94, 6, false);

    // West window sheer drapes (anchored to solid West wall, stays grounded in cutaway)
    addPleatedDrape(westDrapeParts, -1.32, -0.96, -5.42, 1.85, 1.46, 4, true);
    addPleatedDrape(westDrapeParts, 0.96, 1.32, -5.42, 1.85, 1.46, 4, true);

    // 4. NW Corner Architectural Rainwater Downspout (anchored to solid exterior corner)
    addBox(pipeParts, -5.68, 1.85, -3.78, 0.065, 3.16, 0.065);
    // Angled drainage shoe at bottom
    addBox(pipeParts, -5.73, 0.24, -3.78, 0.14, 0.065, 0.065, 0, 0, 0.45);
    // 3 wall stand-off strap brackets
    for (const sy of [0.75, 1.85, 2.95]) {
      addBox(pipeParts, -5.68, sy, -3.75, 0.085, 0.032, 0.11);
    }

    // 5. 4 Exterior Architectural Up/Down Pier Wall Sconces (19:00-05:00)
    const sconces: { x: number; y: number; z: number; ry: number; wallOffset: number }[] = [
      { x: -5.45, y: 2.02, z: 3.88, ry: 0, wallOffset: -0.028 },
      { x: 0.8, y: 2.02, z: 3.88, ry: 0, wallOffset: -0.028 },
      { x: 5.45, y: 2.02, z: 3.88, ry: 0, wallOffset: -0.028 },
      { x: -5.76, y: 2.02, z: 2.55, ry: -Math.PI / 2, wallOffset: -0.028 },
    ];

    for (const sc of sconces) {
      const dirX = Math.sin(sc.ry);
      const dirZ = Math.cos(sc.ry);

      // Cylindrical sconce body + mounting backplate
      addCyl(sconceBodyParts, 0.044, 0.044, 0.22, 12, sc.x, sc.y, sc.z);
      addBox(
        sconceBodyParts,
        sc.x - dirX * 0.032,
        sc.y,
        sc.z - dirZ * 0.032,
        0.045,
        0.13,
        0.045,
        0,
        sc.ry,
        0,
      );

      // Top & bottom warm 2700K glass apertures
      addCyl(sconceLensParts, 0.036, 0.036, 0.012, 12, sc.x, sc.y + 0.108, sc.z);
      addCyl(sconceLensParts, 0.036, 0.036, 0.012, 12, sc.x, sc.y - 0.108, sc.z);

      // Soft grazing light decal plane flush against stucco pier
      const glow = new THREE.PlaneGeometry(0.46, 1.32);
      p.set(
        sc.x + dirX * sc.wallOffset,
        sc.y,
        sc.z + dirZ * sc.wallOffset,
      );
      euler.set(0, sc.ry, 0);
      q.setFromEuler(euler);
      s.set(1, 1, 1);
      mat.compose(p, q, s);
      sconceGlowParts.push(transformGeometry(glow, mat));
    }

    return {
      pergolaSteelGeo: mergeStaticGeometries(steelParts),
      pergolaCedarGeo: mergeStaticGeometries(cedarParts),
      doorHardwareGeo: mergeStaticGeometries(hardwareParts),
      frontDrapesGeo: mergeStaticGeometries(frontDrapeParts),
      westDrapesGeo: mergeStaticGeometries(westDrapeParts),
      downspoutGeo: mergeStaticGeometries(pipeParts),
      sconceHousingGeo: mergeStaticGeometries(sconceBodyParts),
      sconceLensGeo: mergeStaticGeometries(sconceLensParts),
      sconceGlowGeo: mergeStaticGeometries(sconceGlowParts),
    };
  }, []);

  useEffect(() => {
    return () => {
      pergolaSteelGeo.dispose();
      pergolaCedarGeo.dispose();
      doorHardwareGeo.dispose();
      frontDrapesGeo.dispose();
      westDrapesGeo.dispose();
      downspoutGeo.dispose();
      sconceHousingGeo.dispose();
      sconceLensGeo.dispose();
      sconceGlowGeo.dispose();
      sconceGlowTex.dispose();
      soffitMat.dispose();
    };
  }, [
    pergolaSteelGeo,
    pergolaCedarGeo,
    doorHardwareGeo,
    frontDrapesGeo,
    westDrapesGeo,
    downspoutGeo,
    sconceHousingGeo,
    sconceLensGeo,
    sconceGlowGeo,
    sconceGlowTex,
    soffitMat,
  ]);

  useFrame((_, delta) => {
    const store = useEnergyStore.getState();
    const { cutaway, cameraPreset, continuousHour } = store;
    const targetCutaway = cutaway || cameraPreset === 'interior' ? 1 : 0;
    cutawayAmountRef.current = THREE.MathUtils.damp(cutawayAmountRef.current, targetCutaway, 4.5, delta);
    const t = cutawayAmountRef.current;

    if (roofGroupRef.current) {
      roofGroupRef.current.position.y = t * 3.6;
      roofGroupRef.current.visible = t < 0.96;
      roofGroupRef.current.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mat = obj.material;
          if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
            if (!mat.userData.baseOpacity) {
              mat.userData.baseOpacity = mat.opacity;
            }
            const nextOp = mat.userData.baseOpacity * (1 - t * 0.92);
            mat.transparent = t > 0.02 || mat.userData.baseOpacity < 1;
            mat.opacity = nextOp;
          }
        }
      });
    }

    if (frontGlassRef.current) {
      frontGlassRef.current.visible = t < 0.95;
      frontGlassRef.current.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const mat = obj.material;
          if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
            if (!mat.userData.baseOpacity) {
              mat.userData.baseOpacity = mat.opacity;
            }
            mat.transparent = true;
            mat.opacity = mat.userData.baseOpacity * (1 - t * 0.9);
          }
        }
      });
    }

    // Strict 19:00-05:00 exterior architectural sconce & soffit accent schedule (OFF in daylight)
    const eveningOn = THREE.MathUtils.smoothstep(continuousHour, 18.5, 19.0);
    const morningOn = 1.0 - THREE.MathUtils.smoothstep(continuousHour, 5.0, 5.5);
    const nightLevel = continuousHour >= 12 ? eveningOn : morningOn;
    const active = nightLevel > 0.005;

    if (sconceLensMatRef.current) {
      sconceLensMatRef.current.emissiveIntensity = active ? 2.4 * nightLevel : 0;
    }
    if (sconceGlowMeshRef.current && sconceGlowMatRef.current) {
      sconceGlowMeshRef.current.visible = active;
      sconceGlowMatRef.current.opacity = active ? 0.52 * nightLevel : 0;
    }
    soffitMat.emissiveIntensity = active ? 2.2 * nightLevel : 0.04;
  });

  const wallMatProps = {
    map: textures.stuccoMap,
    bumpMap: textures.stuccoBump,
    bumpScale: 0.014,
    color: '#F3F0E9',
    roughness: isRainy ? 0.55 : 0.88,
    metalness: 0.02,
  };

  const mullionProps = {
    color: '#25292E',
    metalness: 0.72,
    roughness: 0.34,
  };

  const roofRoughness = isRainy ? 0.2 : 0.72;

  return (
    <group>
      {/* Interior floor finishes (top at y = 0.220, bottom at y = 0.180 clear below terrace 0.200) */}
      {/* Living Room Oak Flooring */}
      <mesh position={[-2.4, 0.2, 0]} receiveShadow>
        <boxGeometry args={[6.4, 0.04, 7.2]} />
        <meshStandardMaterial
          map={textures.oakMap}
          roughnessMap={textures.oakRoughness}
          bumpMap={textures.oakBump}
          bumpScale={0.01}
          roughness={0.55}
        />
      </mesh>

      {/* Kitchen & Utility Honed Porcelain Tile */}
      <mesh position={[3.1, 0.2, 0]} receiveShadow>
        <boxGeometry args={[4.6, 0.04, 7.2]} />
        <meshStandardMaterial
          map={textures.tileMap}
          bumpMap={textures.tileBump}
          bumpScale={0.01}
          roughness={0.42}
        />
      </mesh>

      {/* Back North Exterior Wall (z = -3.7, trimmed between West and East inner faces) */}
      <mesh position={[0, 1.85, -3.7]} castShadow receiveShadow>
        <boxGeometry args={[10.96, 3.3, 0.24]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>

      {/* West Exterior Wall with architectural ribbon window cutout (x = -5.6) */}
      <mesh position={[-5.6, 0.65, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 0.9, 7.64]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>
      <mesh position={[-5.6, 3.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 0.9, 7.64]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>
      <mesh position={[-5.6, 1.85, -2.6]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 1.5, 2.4]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>
      <mesh position={[-5.6, 1.85, 2.6]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 1.5, 2.4]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>
      {/* West window glazing & mullions */}
      <mesh position={[-5.6, 1.85, 0]}>
        <boxGeometry args={[0.04, 1.48, 2.75]} />
        <meshPhysicalMaterial
          color="#CFE2EE"
          transmission={0.72}
          opacity={0.38}
          transparent
          roughness={0.06}
          ior={1.5}
          reflectivity={0.9}
          envMapIntensity={1.25}
        />
      </mesh>
      {[-1.38, 0, 1.38].map((zOff, i) => (
        <mesh key={i} position={[-5.6, 1.85, zOff]} castShadow>
          <boxGeometry args={[0.1, 1.52, 0.06]} />
          <meshStandardMaterial {...mullionProps} />
        </mesh>
      ))}
      {/* West window interior sheer linen drapes */}
      <mesh geometry={westDrapesGeo}>
        <meshStandardMaterial
          map={textures.fabricMap}
          color="#EFEAE0"
          transparent
          opacity={0.72}
          roughness={0.92}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* East Technical Exterior Wall (x = +5.6) hosting Battery & Inverter */}
      <mesh position={[5.6, 1.85, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 3.3, 7.64]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>
      {/* East decorative vertical cedar accent panel */}
      <mesh position={[5.73, 1.85, 2.35]} castShadow receiveShadow>
        <boxGeometry args={[0.06, 3.1, 2.1]} />
        <meshStandardMaterial
          map={textures.cedarMap}
          bumpMap={textures.cedarBump}
          bumpScale={0.015}
          roughness={0.74}
        />
      </mesh>

      {/* Interior Partition Walls */}
      {/* Partition between Living & Utility (x = +0.8, z = -3.55..-1.0) */}
      <mesh position={[0.8, 1.85, -2.28]} castShadow receiveShadow>
        <boxGeometry args={[0.16, 3.3, 2.55]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>
      {/* Short partition between Living & Kitchen right edge */}
      <mesh position={[0.8, 1.85, 2.85]} castShadow receiveShadow>
        <boxGeometry args={[0.16, 3.3, 1.5]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>
      {/* Utility / Kitchen divider wall extended so Refrigerator backs cleanly without blocking doorway */}
      <mesh position={[3.55, 1.85, -0.25]} castShadow receiveShadow>
        <boxGeometry args={[3.9, 3.3, 0.16]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>

      {/* Front Architectural Structural Piers & Overhang Header */}
      <mesh position={[-5.45, 1.85, 3.7]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 3.3, 0.28]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>
      <mesh position={[0.8, 1.85, 3.7]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 3.3, 0.28]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>
      <mesh position={[5.45, 1.85, 3.7]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 3.3, 0.28]} />
        <meshStandardMaterial {...wallMatProps} />
      </mesh>

      {/* NW Corner Rainwater Downspout & Strap Brackets (grounded permanently to solid wall) */}
      <mesh geometry={downspoutGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#23272C" metalness={0.62} roughness={0.38} />
      </mesh>

      {/* 4 Exterior Up/Down Architectural Pier Wall Sconces (19:00-05:00) */}
      <mesh geometry={sconceHousingGeo} castShadow>
        <meshStandardMaterial color="#24282E" metalness={0.68} roughness={0.35} />
      </mesh>
      <mesh geometry={sconceLensGeo}>
        <meshStandardMaterial
          ref={sconceLensMatRef}
          color="#4A4136"
          emissive="#FFB866"
          emissiveIntensity={0}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={sconceGlowMeshRef} geometry={sconceGlowGeo} visible={false}>
        <meshBasicMaterial
          ref={sconceGlowMatRef}
          map={sconceGlowTex}
          color="#FFD08A"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
          toneMapped={false}
        />
      </mesh>

      {/* Front Glass Curtain Wall, Sliding Door Hardware & Sheer Drapes (fades during Cutaway) */}
      <group ref={frontGlassRef}>
        <mesh position={[-2.35, 1.78, 3.7]}>
          <boxGeometry args={[5.75, 2.95, 0.04]} />
          <meshPhysicalMaterial
            color="#D7E7F2"
            transmission={0.75}
            opacity={0.34}
            transparent
            roughness={0.05}
            metalness={0.05}
            ior={1.5}
            reflectivity={0.9}
            envMapIntensity={1.25}
          />
        </mesh>
        <mesh position={[3.15, 1.78, 3.7]}>
          <boxGeometry args={[4.25, 2.95, 0.04]} />
          <meshPhysicalMaterial
            color="#D7E7F2"
            transmission={0.75}
            opacity={0.34}
            transparent
            roughness={0.05}
            metalness={0.05}
            ior={1.5}
            reflectivity={0.9}
            envMapIntensity={1.25}
          />
        </mesh>
        {/* Anodized aluminum mullions */}
        {[-5.18, -3.76, -2.35, -0.94, 0.56, 1.05, 2.45, 3.85, 5.18].map((mx, i) => (
          <mesh key={i} position={[mx, 1.78, 3.7]} castShadow>
            <boxGeometry args={[0.06, 3.05, 0.1]} />
            <meshStandardMaterial {...mullionProps} />
          </mesh>
        ))}
        {/* Top & bottom glass rails */}
        <mesh position={[0, 3.28, 3.7]} castShadow>
          <boxGeometry args={[10.5, 0.08, 0.12]} />
          <meshStandardMaterial {...mullionProps} />
        </mesh>
        <mesh position={[0, 0.24, 3.7]} castShadow>
          <boxGeometry args={[10.5, 0.06, 0.12]} />
          <meshStandardMaterial {...mullionProps} />
        </mesh>
        {/* Sliding glass door double tracks, slim pull handles & curtain rail */}
        <mesh geometry={doorHardwareGeo} castShadow>
          <meshStandardMaterial color="#1E2226" metalness={0.75} roughness={0.32} />
        </mesh>
        {/* Subtle pleated sheer linen drapes flanking outer front curtain-wall bays */}
        <mesh geometry={frontDrapesGeo}>
          <meshStandardMaterial
            map={textures.fabricMap}
            color="#EFEAE0"
            transparent
            opacity={0.68}
            roughness={0.92}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Cutaway Roof Assembly + Cantilevered Cedar Pergola + Solar Array */}
      <group ref={roofGroupRef}>
        {/* Main horizontal architectural slab roof with generous overhangs */}
        <mesh position={[0, 3.62, 0.2]} castShadow receiveShadow>
          <boxGeometry args={[12.8, 0.26, 9.4]} />
          <meshStandardMaterial color="#3A3F45" roughness={roofRoughness} metalness={0.22} />
        </mesh>
        {/* Crisp charcoal architectural fascia trim */}
        <mesh position={[0, 3.63, 0.2]} castShadow>
          <boxGeometry args={[12.92, 0.22, 9.52]} />
          <meshStandardMaterial color="#23272C" roughness={0.45} metalness={0.55} />
        </mesh>
        {/* Warm Cedar Wood Under-Eave Soffit */}
        <mesh position={[0, 3.47, 0.2]} receiveShadow>
          <boxGeometry args={[12.5, 0.04, 9.1]} />
          <meshStandardMaterial
            map={textures.cedarMap}
            bumpMap={textures.cedarBump}
            bumpScale={0.01}
            roughness={0.72}
          />
        </mesh>

        {/* Cantilevered Charcoal Steel Pergola Frame, Fascia Drip-Edge & Upper Scupper */}
        <mesh geometry={pergolaSteelGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#23272C" metalness={0.62} roughness={0.38} />
        </mesh>
        {/* 9 Angled Warm-Cedar Sun Louvers casting striped shadows on front travertine patio */}
        <mesh geometry={pergolaCedarGeo} castShadow receiveShadow>
          <meshStandardMaterial
            map={textures.cedarMap}
            bumpMap={textures.cedarBump}
            bumpScale={0.014}
            roughness={isRainy ? 0.44 : 0.72}
          />
        </mesh>

        {/* Subtle night soffit accent downlights along front overhang */}
        {[-4.2, -1.6, 1.2, 3.8].map((lx, idx) => (
          <mesh key={idx} position={[lx, 3.44, 4.3]} material={soffitMat}>
            <cylinderGeometry args={[0.07, 0.07, 0.02, 12]} />
          </mesh>
        ))}

        {/* Symmetrical 2x4 Solar Array mounted cleanly on flat roof top (y = 3.75) */}
        <group position={[0.1, 3.75, -1.15]}>
          <SolarRoofArray />
        </group>

        {/* Flush Architectural Glass Skylight over Living Area (clear of solar footprint) */}
        <group position={[-2.6, 3.75, 2.55]}>
          {/* Perimeter anodized curb */}
          <mesh position={[0, 0.06, -0.66]} castShadow receiveShadow>
            <boxGeometry args={[2.86, 0.12, 0.08]} />
            <meshStandardMaterial {...mullionProps} />
          </mesh>
          <mesh position={[0, 0.06, 0.66]} castShadow receiveShadow>
            <boxGeometry args={[2.86, 0.12, 0.08]} />
            <meshStandardMaterial {...mullionProps} />
          </mesh>
          <mesh position={[-1.39, 0.06, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.08, 0.12, 1.24]} />
            <meshStandardMaterial {...mullionProps} />
          </mesh>
          <mesh position={[1.39, 0.06, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.08, 0.12, 1.24]} />
            <meshStandardMaterial {...mullionProps} />
          </mesh>
          {/* Skylight glass panel */}
          <mesh position={[0, 0.125, 0]} receiveShadow>
            <boxGeometry args={[2.76, 0.024, 1.3]} />
            <meshPhysicalMaterial
              color="#CFE2EE"
              transmission={0.78}
              opacity={0.42}
              transparent
              roughness={isRainy ? 0.02 : 0.06}
              ior={1.5}
              clearcoat={1.0}
              reflectivity={0.9}
              envMapIntensity={1.25}
            />
          </mesh>
          {/* Cross mullions */}
          {[-0.65, 0.65].map((mx, i) => (
            <mesh key={i} position={[mx, 0.135, 0]} castShadow>
              <boxGeometry args={[0.045, 0.03, 1.32]} />
              <meshStandardMaterial {...mullionProps} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
