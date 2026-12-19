import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';
import { mergeStaticGeometries, transformGeometry } from '../environment/mergeGeometries';

export function UtilityGridPole() {
  const blackoutMode = useEnergyStore((s) => s.presentationVisualOverride?.blackoutMode ?? s.state?.blackoutMode ?? false);
  const gridImportKw = useEnergyStore((s) => s.state?.flow.gridToHomeKw ?? 0);
  const gridToBatKw = useEnergyStore((s) => s.state?.flow.gridToBatteryKw ?? 0);
  const totalGridKw = gridImportKw + gridToBatKw;

  // Drooping catenary overhead service drop cable from pole insulator to outer roof-edge weatherhead
  const dropCableGeo = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(10.0, 5.25, -4.35),
      new THREE.Vector3(8.35, 4.46, -1.6),
      new THREE.Vector3(6.54, 4.48, 1.08),
    );
    return new THREE.TubeGeometry(curve, 32, 0.022, 8, false);
  }, []);

  const secondaryWireGeo = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(10.0, 5.15, -4.75),
      new THREE.Vector3(8.3, 4.34, -1.8),
      new THREE.Vector3(6.54, 4.42, 1.08),
    );
    return new THREE.TubeGeometry(curve, 32, 0.016, 8, false);
  }, []);

  const { steelHardwareGeo, ceramicGeo } = useMemo(() => {
    const steelParts: THREE.BufferGeometry[] = [];
    const ceramicParts: THREE.BufferGeometry[] = [];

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
      rx = 0,
    ) => {
      const box = new THREE.BoxGeometry(w, h, d);
      p.set(x, y, z);
      q.setFromEuler(new THREE.Euler(rx, 0, 0));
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
    ) => {
      const cyl = new THREE.CylinderGeometry(rTop, rBot, h, segs);
      p.set(x, y, z);
      q.identity();
      s.set(1, 1, 1);
      mat.compose(p, q, s);
      target.push(transformGeometry(cyl, mat));
    };

    // Diagonal steel cross-arm braces
    addBox(steelParts, 0, 5.15, 0.38, 0.025, 0.72, 0.025, 0.7);
    addBox(steelParts, 0, 5.15, -0.38, 0.025, 0.72, 0.025, -0.7);

    // 3 Galvanized steel pole mounting bands (cross-arm + upper/lower transformer brackets)
    addCyl(steelParts, 0.125, 0.125, 0.055, 14, 0, 5.45, 0);
    addCyl(steelParts, 0.132, 0.132, 0.048, 14, 0, 4.54, 0);
    addCyl(steelParts, 0.136, 0.136, 0.048, 14, 0, 4.16, 0);
    addBox(steelParts, -0.18, 4.54, 0, 0.2, 0.04, 0.08);
    addBox(steelParts, -0.18, 4.16, 0, 0.2, 0.04, 0.08);

    // Transformer cooling ribs & vertical ground-wire conduit molding down pole shaft
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + 0.4;
      addBox(steelParts, -0.36 + Math.cos(angle) * 0.24, 4.35, Math.sin(angle) * 0.24, 0.024, 0.52, 0.024);
    }
    addBox(steelParts, 0.135, 2.55, 0, 0.02, 4.8, 0.024);

    // 3 Ceramic pin insulators on cross-arm
    for (const iz of [-0.6, 0, 0.6]) {
      addCyl(ceramicParts, 0.04, 0.055, 0.14, 10, 0, 5.58, iz);
    }

    return {
      steelHardwareGeo: mergeStaticGeometries(steelParts),
      ceramicGeo: mergeStaticGeometries(ceramicParts),
    };
  }, []);

  useEffect(() => {
    return () => {
      dropCableGeo.dispose();
      secondaryWireGeo.dispose();
      steelHardwareGeo.dispose();
      ceramicGeo.dispose();
    };
  }, [dropCableGeo, secondaryWireGeo, steelHardwareGeo, ceramicGeo]);

  return (
    <group>
      {/* Utility Pole Base & Tapered Shaft */}
      <group position={[10.2, 0, -4.6]}>
        {/* Concrete footing collar */}
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.3, 0.28, 14]} />
          <meshStandardMaterial color="#8E9092" roughness={0.85} />
        </mesh>
        {/* Treated timber/composite pole */}
        <mesh position={[0, 2.95, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.11, 0.16, 5.8, 14]} />
          <meshStandardMaterial color="#5C4A3C" roughness={0.88} />
        </mesh>

        {/* Cross-arm */}
        <mesh position={[0, 5.45, 0]} castShadow>
          <boxGeometry args={[0.14, 0.14, 1.55]} />
          <meshStandardMaterial color="#4A3B2F" roughness={0.82} />
        </mesh>

        {/* Merged galvanized braces, pole mounting bands, transformer cooling ribs & ground molding */}
        <mesh geometry={steelHardwareGeo} castShadow>
          <meshStandardMaterial color="#7B828A" metalness={0.75} roughness={0.35} />
        </mesh>

        {/* Merged ceramic pin insulators */}
        <mesh geometry={ceramicGeo} castShadow>
          <meshStandardMaterial color="#C8D3D8" roughness={0.22} metalness={0.1} />
        </mesh>

        {/* Pole-mounted cylindrical distribution transformer */}
        <group position={[-0.36, 4.35, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.24, 0.24, 0.68, 16]} />
            <meshStandardMaterial color="#6C737B" metalness={0.45} roughness={0.5} />
          </mesh>
          {/* Transformer HV bushings */}
          {[-0.08, 0.08].map((bz, idx) => (
            <mesh key={idx} position={[0, 0.42, bz]}>
              <cylinderGeometry args={[0.028, 0.035, 0.18, 10]} />
              <meshStandardMaterial color="#8A5240" roughness={0.28} />
            </mesh>
          ))}
          {/* Grid status beacon on transformer */}
          <mesh position={[-0.24, 0.2, 0]}>
            <sphereGeometry args={[0.042, 12, 12]} />
            <meshStandardMaterial
              color={blackoutMode ? '#F05252' : totalGridKw > 0.02 ? '#E07A52' : '#34B37E'}
              emissive={blackoutMode ? '#F05252' : totalGridKw > 0.02 ? '#E07A52' : '#34B37E'}
              emissiveIntensity={blackoutMode ? 1.8 : 1.1}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>

      {/* Overhead Catenary Power Lines */}
      <mesh geometry={dropCableGeo} castShadow>
        <meshStandardMaterial color="#212529" roughness={0.65} metalness={0.25} />
      </mesh>
      <mesh geometry={secondaryWireGeo} castShadow>
        <meshStandardMaterial color="#2D3237" roughness={0.65} metalness={0.25} />
      </mesh>
    </group>
  );
}
