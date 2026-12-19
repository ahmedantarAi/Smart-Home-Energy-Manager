import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';
import { mergeStaticGeometries, transformGeometry } from '../environment/mergeGeometries';
import { getPbrTextures } from '../textures/pbrTextures';

function createScreenCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { canvas, ctx, tex };
}

export function BatteryInverterWall() {
  const textures = useMemo(() => getPbrTextures(), []);
  const socPercent = useEnergyStore((s) => s.state?.battery.socPercent ?? 80);
  const reservePercent = useEnergyStore((s) => s.state?.battery.reservePercent ?? 40);
  const solarOutputKw = useEnergyStore((s) => s.state?.solar.currentOutputKw ?? 0);
  const flow = useEnergyStore((s) => s.state?.flow);
  const blackoutMode = useEnergyStore((s) => s.presentationVisualOverride?.blackoutMode ?? s.state?.blackoutMode ?? false);
  const alertType = useEnergyStore((s) => s.activeAlert?.type ?? null);

  const socBarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const opticalLedRef = useRef<THREE.MeshStandardMaterial>(null);

  const isCharging = (flow?.solarToBatteryKw ?? 0) > 0.02 || (flow?.gridToBatteryKw ?? 0) > 0.02;
  const isDischarging = (flow?.batteryToHomeKw ?? 0) > 0.02;
  const gridImportKw = (flow?.gridToHomeKw ?? 0) + (flow?.gridToBatteryKw ?? 0);
  const homeLoadKw = flow?.homeLoadKw ?? 0;

  const socFraction = Math.max(0.03, Math.min(1, socPercent / 100));
  const ledColor =
    socPercent <= 5
      ? '#F05252'
      : socPercent <= reservePercent + 0.5 && !blackoutMode
        ? '#F0A429'
        : '#34B37E';

  // Event-driven OLED/LCD CanvasTextures (redrawn only when telemetry values change)
  const inverterScreen = useMemo(() => createScreenCanvas(256, 128), []);
  const meterScreen = useMemo(() => createScreenCanvas(256, 144), []);

  const pvRounded = solarOutputKw.toFixed(1);
  const socRounded = Math.round(socPercent);
  const inverterModeLabel = blackoutMode
    ? 'BACKUP'
    : isCharging
      ? 'CHARGING'
      : isDischarging
        ? 'DISCHARGE'
        : 'STANDBY';

  useEffect(() => {
    const { ctx, tex } = inverterScreen;
    ctx.fillStyle = '#0B1218';
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = '#243544';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 120);

    ctx.fillStyle = '#7E9AB3';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('HYBRID INVERTER', 16, 26);

    // Status pill
    const pillColor =
      inverterModeLabel === 'BACKUP'
        ? '#E05252'
        : inverterModeLabel === 'CHARGING'
          ? '#34B37E'
          : inverterModeLabel === 'DISCHARGE'
            ? '#F0A429'
            : '#5D7387';
    ctx.fillStyle = pillColor;
    ctx.fillRect(158, 12, 84, 20);
    ctx.fillStyle = '#091015';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(inverterModeLabel, 166, 26);

    ctx.fillStyle = '#F5BA4B';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(`PV  ${pvRounded}kW`, 16, 62);

    ctx.fillStyle = '#6CE5AE';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`BAT ${socRounded}%`, 16, 94);

    // Mini SOC bar
    ctx.fillStyle = '#1E2B36';
    ctx.fillRect(16, 104, 224, 10);
    ctx.fillStyle = ledColor;
    ctx.fillRect(16, 104, Math.max(6, Math.round((224 * socRounded) / 100)), 10);

    tex.needsUpdate = true;
  }, [inverterScreen, pvRounded, socRounded, inverterModeLabel, ledColor]);

  const gridRounded = gridImportKw.toFixed(2);
  const loadRounded = homeLoadKw.toFixed(2);
  const meterStatus =
    alertType === 'OVERLOAD'
      ? 'OVERLOAD'
      : blackoutMode
        ? 'OUTAGE'
        : gridImportKw > 0.02
          ? 'IMPORT'
          : 'SOLAR NET';

  useEffect(() => {
    const { ctx, tex } = meterScreen;
    const isErr = meterStatus === 'OVERLOAD' || meterStatus === 'OUTAGE';
    ctx.fillStyle = isErr ? '#261013' : '#0E241E';
    ctx.fillRect(0, 0, 256, 144);

    ctx.strokeStyle = isErr ? '#A63A3A' : '#266A54';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 136);

    ctx.fillStyle = isErr ? '#F3A1A1' : '#85D4B7';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('SMART METER • 230V', 14, 24);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`GRID ${gridRounded}kW`, 14, 58);

    ctx.fillStyle = '#C9E6DC';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`LOAD ${loadRounded}kW`, 14, 88);

    // Status banner
    ctx.fillStyle =
      meterStatus === 'OVERLOAD'
        ? '#F05252'
        : meterStatus === 'OUTAGE'
          ? '#D1603D'
          : meterStatus === 'IMPORT'
            ? '#E07A52'
            : '#34B37E';
    ctx.fillRect(14, 104, 228, 26);
    ctx.fillStyle = '#09120E';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`STATUS: ${meterStatus}`, 24, 122);

    tex.needsUpdate = true;
  }, [meterScreen, gridRounded, loadRounded, meterStatus]);

  useFrame((state) => {
    if (socBarMatRef.current) {
      if (isCharging) {
        socBarMatRef.current.emissiveIntensity = 1.35 + Math.sin(state.clock.elapsedTime * 4.2) * 0.45;
      } else if (isDischarging) {
        socBarMatRef.current.emissiveIntensity = 1.45;
      } else {
        socBarMatRef.current.emissiveIntensity = 0.75;
      }
    }
    if (opticalLedRef.current) {
      const activeGrid = !blackoutMode && gridImportKw > 0.02;
      opticalLedRef.current.emissiveIntensity = activeGrid
        ? Math.sin(state.clock.elapsedTime * 8.5) > 0.2
          ? 2.1
          : 0.25
        : blackoutMode
          ? 0.0
          : 0.35;
    }
  });

  // Conduit paths routing cleanly under the soffit (y <= 3.40) and outside fascia (x >= 6.52)
  const wallConduits = useMemo(() => {
    const solarDrop = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(6.52, 3.4, 0.05),
        new THREE.Vector3(5.82, 3.4, 0.05),
        new THREE.Vector3(5.82, 2.75, 0.05),
        new THREE.Vector3(5.82, 2.19, 0.05),
      ]),
      24,
      0.026,
      8,
      false,
    );
    const serviceMast = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(5.8, 2.08, 1.08),
        new THREE.Vector3(5.8, 3.36, 1.08),
        new THREE.Vector3(6.54, 3.36, 1.08),
        new THREE.Vector3(6.54, 4.52, 1.08),
      ]),
      28,
      0.03,
      10,
      false,
    );
    const invToBat = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(5.82, 1.75, 0.1),
        new THREE.Vector3(5.82, 1.55, -0.35),
        new THREE.Vector3(5.82, 1.45, -0.78),
      ]),
      16,
      0.024,
      8,
      false,
    );
    const invToMeter = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(5.82, 1.85, 0.35),
        new THREE.Vector3(5.82, 1.85, 0.92),
      ]),
      12,
      0.024,
      8,
      false,
    );
    return { solarDrop, serviceMast, invToBat, invToMeter };
  }, []);

  // Merged mechanical hardware: dark anodized trims, 11 heatsink fins, glands & galvanized wall straps
  const { darkHardwareGeo, strapsGeo } = useMemo(() => {
    const darkParts: THREE.BufferGeometry[] = [];
    const strapParts: THREE.BufferGeometry[] = [];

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

    const addCyl = (
      target: THREE.BufferGeometry[],
      rTop: number,
      rBot: number,
      h: number,
      x: number,
      y: number,
      z: number,
      rx = 0,
      rz = 0,
    ) => {
      const cyl = new THREE.CylinderGeometry(rTop, rBot, h, 8);
      p.set(x, y, z);
      q.setFromEuler(new THREE.Euler(rx, 0, rz));
      s.set(1, 1, 1);
      mat.compose(p, q, s);
      target.push(transformGeometry(cyl, mat));
    };

    // LFP Battery Pack ([5.82, 1.15, -1.18]): mounting bracket, trim ring, cooling grooves, bottom gland shroud
    addBox(darkParts, 5.74, 1.15, -1.18, 0.04, 1.32, 0.84);
    addBox(darkParts, 5.78, 1.15, -1.18, 0.05, 1.26, 0.8);
    // Chamfered top & bottom anodized caps
    addBox(darkParts, 5.84, 1.775, -1.18, 0.19, 0.028, 0.79);
    addBox(darkParts, 5.84, 0.525, -1.18, 0.19, 0.028, 0.79);
    // Side ventilation cooling fins (South & North sides)
    for (let i = 0; i < 4; i++) {
      const fy = 0.82 + i * 0.14;
      addBox(darkParts, 5.84, fy, -0.785, 0.12, 0.014, 0.018);
      addBox(darkParts, 5.84, fy, -1.575, 0.12, 0.014, 0.018);
    }
    // Bottom cable gland manifold shroud
    addBox(darkParts, 5.82, 0.49, -1.04, 0.08, 0.05, 0.22);

    // Hybrid Inverter ([5.81, 1.88, 0.05]): 11 extruded rear aluminum heatsink fins + bottom MC4 glands
    addBox(darkParts, 5.74, 1.88, 0.05, 0.036, 0.66, 0.5);
    for (let i = 0; i < 11; i++) {
      const fz = -0.175 + i * 0.045;
      addBox(darkParts, 5.765, 1.88, fz, 0.042, 0.65, 0.014);
    }
    // Inverter bottom PV/AC glands
    for (const gz of [-0.08, 0.0, 0.08, 0.16]) {
      addCyl(darkParts, 0.015, 0.017, 0.045, 5.82, 1.55, gz);
    }

    // Smart Meter ([5.80, 1.86, 1.08]): bottom conduit hub + upper mast collar + tamper seal lug
    addCyl(darkParts, 0.032, 0.036, 0.04, 5.8, 1.62, 1.08);
    addCyl(darkParts, 0.034, 0.034, 0.04, 5.8, 2.09, 1.08);
    addBox(darkParts, 5.875, 1.69, 1.19, 0.015, 0.035, 0.022);

    // 10 Galvanized 2-hole EMT conduit wall-saddle straps anchoring conduits to stucco wall (X = 5.73..5.83)
    for (const sy of [2.42, 2.85, 3.24]) {
      addBox(strapParts, 5.78, sy, 0.05, 0.1, 0.032, 0.085);
      addBox(strapParts, 5.77, sy, 1.08, 0.1, 0.032, 0.09);
    }
    addBox(strapParts, 5.78, 1.56, -0.35, 0.1, 0.08, 0.032);
    addBox(strapParts, 5.78, 1.85, 0.64, 0.1, 0.08, 0.032);
    // Fascia weatherhead standoff bracket & clamps
    addBox(strapParts, 6.48, 3.63, 1.08, 0.12, 0.08, 0.1);
    addBox(strapParts, 6.51, 4.08, 1.08, 0.09, 0.035, 0.09);

    return {
      darkHardwareGeo: mergeStaticGeometries(darkParts),
      strapsGeo: mergeStaticGeometries(strapParts),
    };
  }, []);

  useEffect(() => {
    return () => {
      wallConduits.solarDrop.dispose();
      wallConduits.serviceMast.dispose();
      wallConduits.invToBat.dispose();
      wallConduits.invToMeter.dispose();
      darkHardwareGeo.dispose();
      strapsGeo.dispose();
      inverterScreen.tex.dispose();
      meterScreen.tex.dispose();
    };
  }, [wallConduits, darkHardwareGeo, strapsGeo, inverterScreen, meterScreen]);

  return (
    <group>
      {/* Merged dark-anodized brackets, 11 heatsink fins, cable glands & collars */}
      <mesh geometry={darkHardwareGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#23282E" metalness={0.78} roughness={0.35} />
      </mesh>

      {/* Merged galvanized EMT conduit wall-saddle straps & brackets */}
      <mesh geometry={strapsGeo} castShadow>
        <meshStandardMaterial color="#687078" metalness={0.82} roughness={0.34} />
      </mesh>

      {/* LFP Wall-Mounted Battery Pack */}
      <group position={[5.82, 1.15, -1.18]}>
        <mesh position={[0.02, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.18, 1.22, 0.78]} />
          <meshStandardMaterial
            map={textures.brushedMetalMap}
            roughnessMap={textures.brushedRoughness}
            color="#F2F3F0"
            metalness={0.22}
            roughness={0.35}
          />
        </mesh>
        {/* Recessed vertical LED State-of-Charge trough */}
        <mesh position={[0.112, 0, 0]}>
          <boxGeometry args={[0.01, 0.86, 0.055]} />
          <meshStandardMaterial color="#191D21" roughness={0.6} />
        </mesh>
        {/* Active SOC LED bar scaled dynamically to battery.socPercent */}
        <mesh position={[0.116, -0.41 + 0.41 * socFraction, 0]}>
          <boxGeometry args={[0.012, 0.82 * socFraction, 0.036]} />
          <meshStandardMaterial
            ref={socBarMatRef}
            color={ledColor}
            emissive={ledColor}
            emissiveIntensity={1.1}
            toneMapped={false}
          />
        </mesh>
        {/* Protective glass lens over SOC bar */}
        <mesh position={[0.121, 0, 0]}>
          <boxGeometry args={[0.004, 0.86, 0.052]} />
          <meshPhysicalMaterial color="#DDE8EE" opacity={0.25} transparent roughness={0.05} clearcoat={1} />
        </mesh>
      </group>

      {/* Hybrid Solar Inverter Box + Live OLED Readout */}
      <group position={[5.81, 1.88, 0.05]}>
        <mesh position={[0.02, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.15, 0.62, 0.48]} />
          <meshStandardMaterial color="#E6E7E2" metalness={0.28} roughness={0.38} />
        </mesh>
        {/* Inverter dark glass status bezel */}
        <mesh position={[0.097, 0.1, 0]}>
          <boxGeometry args={[0.01, 0.22, 0.36]} />
          <meshStandardMaterial color="#14181C" roughness={0.18} metalness={0.45} />
        </mesh>
        {/* Live CanvasTexture OLED readout */}
        <mesh position={[0.104, 0.1, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.32, 0.16]} />
          <meshStandardMaterial
            map={inverterScreen.tex}
            emissiveMap={inverterScreen.tex}
            emissive="#FFFFFF"
            emissiveIntensity={0.85}
            roughness={0.2}
          />
        </mesh>
        {/* Status LEDs (Solar / Bat / Grid) */}
        <mesh position={[0.102, -0.06, -0.09]}>
          <sphereGeometry args={[0.013, 10, 10]} />
          <meshStandardMaterial color="#F0A429" emissive="#F0A429" emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[0.102, -0.06, 0]}>
          <sphereGeometry args={[0.013, 10, 10]} />
          <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={1.5} />
        </mesh>
        <mesh position={[0.102, -0.06, 0.09]}>
          <sphereGeometry args={[0.013, 10, 10]} />
          <meshStandardMaterial
            color={blackoutMode ? '#F05252' : '#E07A52'}
            emissive={blackoutMode ? '#F05252' : '#E07A52'}
            emissiveIntensity={blackoutMode ? 2.0 : 1.2}
          />
        </mesh>
        {/* Rotary DC Isolator Switch + Safety Yellow Collar */}
        <mesh position={[0.098, -0.18, 0.12]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.044, 0.044, 0.01, 12]} />
          <meshStandardMaterial color="#E6B838" roughness={0.42} />
        </mesh>
        <mesh position={[0.106, -0.18, 0.12]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.028, 0.028, 0.028, 12]} />
          <meshStandardMaterial color="#C92A2A" roughness={0.38} />
        </mesh>
      </group>

      {/* Bi-Directional Smart Meter + Live Digital LCD Display */}
      <group position={[5.8, 1.86, 1.08]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.14, 0.44, 0.32]} />
          <meshStandardMaterial color="#D8DBD6" metalness={0.35} roughness={0.45} />
        </mesh>
        <mesh position={[0.072, 0.04, 0]}>
          <boxGeometry args={[0.008, 0.21, 0.25]} />
          <meshStandardMaterial color="#15191D" roughness={0.25} />
        </mesh>
        {/* Live CanvasTexture digital LCD screen */}
        <mesh position={[0.078, 0.04, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.23, 0.14]} />
          <meshStandardMaterial
            map={meterScreen.tex}
            emissiveMap={meterScreen.tex}
            emissive="#FFFFFF"
            emissiveIntensity={0.85}
            roughness={0.18}
          />
        </mesh>
        {/* Optical infrared pulse LED */}
        <mesh position={[0.074, -0.12, -0.07]}>
          <sphereGeometry args={[0.01, 8, 8]} />
          <meshStandardMaterial
            ref={opticalLedRef}
            color="#FF6B4A"
            emissive="#FF5533"
            emissiveIntensity={0.6}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Outer Roof-Edge Weatherhead Cap */}
      <mesh position={[6.54, 4.56, 1.08]} castShadow>
        <coneGeometry args={[0.065, 0.12, 12]} />
        <meshStandardMaterial color="#5E656D" metalness={0.8} roughness={0.35} />
      </mesh>

      {/* Wall & Eave metallic conduits */}
      <mesh geometry={wallConduits.solarDrop} castShadow>
        <meshStandardMaterial color="#9BA2AA" metalness={0.82} roughness={0.3} />
      </mesh>
      <mesh geometry={wallConduits.serviceMast} castShadow>
        <meshStandardMaterial color="#8A9199" metalness={0.85} roughness={0.3} />
      </mesh>
      <mesh geometry={wallConduits.invToBat} castShadow>
        <meshStandardMaterial color="#9BA2AA" metalness={0.82} roughness={0.3} />
      </mesh>
      <mesh geometry={wallConduits.invToMeter} castShadow>
        <meshStandardMaterial color="#9BA2AA" metalness={0.82} roughness={0.3} />
      </mesh>
    </group>
  );
}
