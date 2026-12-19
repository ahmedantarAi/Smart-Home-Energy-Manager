import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';
import { WeatherType } from '../../types/energy';
import { evaluateLawnPoint, LAWN_BOUNDS } from './lawnLayout';

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, y: number): number {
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

function fbm2D(x: number, y: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    sum += amp * valueNoise2D(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

/**
 * Builds a 3-blade curved, tapered grass micro-tuft anchored at y = 0.
 * 3 vertical segments per blade = 15 triangles / 21 vertices total per tuft,
 * with upward-biased smooth normals and custom `aBladeT` [0..1] root-to-tip factor.
 */
function createRealisticGrassTuftGeo(): THREE.BufferGeometry {
  const bladeSpecs = [
    { ox: 0.0, oz: 0.008, yaw: 0.25, height: 0.09, width: 0.0115, bend: 0.028 },
    { ox: -0.011, oz: -0.006, yaw: 2.38, height: 0.082, width: 0.0105, bend: 0.025 },
    { ox: 0.011, oz: -0.005, yaw: 4.48, height: 0.076, width: 0.01, bend: 0.024 },
  ];

  const tSteps = [0.0, 0.35, 0.7, 1.0];
  const wFactors = [1.0, 0.72, 0.4, 0.0];

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const bladeT: number[] = [];
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const faceN = new THREE.Vector3();
  const vTmp = new THREE.Vector3();

  for (let b = 0; b < bladeSpecs.length; b++) {
    const spec = bladeSpecs[b];
    const cosY = Math.cos(spec.yaw);
    const sinY = Math.sin(spec.yaw);
    const baseVert = positions.length / 3;

    // Approximate forward face normal tilted slightly upward, then heavily bias toward UP
    faceN.set(sinY * 0.45, 0.88, cosY * 0.45).normalize();
    faceN.lerp(up, 0.78).normalize();

    const addVert = (lx: number, ly: number, lz: number, u: number, t: number) => {
      const wx = spec.ox + lx * cosY + lz * sinY;
      const wz = spec.oz - lx * sinY + lz * cosY;
      positions.push(wx, ly, wz);
      vTmp.copy(faceN);
      normals.push(vTmp.x, vTmp.y, vTmp.z);
      uvs.push(u, t);
      bladeT.push(t);
    };

    // 3 lower cross-sections (2 vertices each) + 1 sharp tip vertex = 7 vertices per blade
    for (let s = 0; s < 3; s++) {
      const t = tSteps[s];
      const hw = spec.width * 0.5 * wFactors[s];
      const y = spec.height * t - 0.004 * t * t;
      const z = spec.bend * t * t;
      const camber = 0.0014 * Math.sin(t * Math.PI);
      addVert(-hw, y, z - camber, 0, t);
      addVert(hw, y, z - camber, 1, t);
    }
    // Tip vertex at t = 1.0
    addVert(0, spec.height - 0.004, spec.bend, 0.5, 1.0);

    // 5 triangles per blade
    indices.push(
      baseVert + 0, baseVert + 1, baseVert + 2,
      baseVert + 1, baseVert + 3, baseVert + 2,
      baseVert + 2, baseVert + 3, baseVert + 4,
      baseVert + 3, baseVert + 5, baseVert + 4,
      baseVert + 4, baseVert + 5, baseVert + 6,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aBladeT', new THREE.Float32BufferAttribute(bladeT, 1));
  geo.computeBoundingSphere();
  return geo;
}

interface GrassPlacement {
  x: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
  color: THREE.Color;
  phase: number;
  stiffness: number;
}

export function RealisticLawnGrass() {
  const weather = useEnergyStore((s) => s.state?.weather ?? 'SUNNY');
  const isRainy = weather === 'RAINY';

  const meshRef = useRef<THREE.InstancedMesh>(null);
  const windLevelRef = useRef(1.0);
  const windLeanRef = useRef(0.0);

  const windUniforms = useMemo(
    () => ({
      uTime: { value: 0.0 },
      uWindStrength: { value: 1.0 },
      uWindLean: { value: 0.0 },
    }),
    [],
  );

  const { tuftGeo, instances } = useMemo(() => {
    const geo = createRealisticGrassTuftGeo();
    const list: GrassPlacement[] = [];

    const oliveBase = new THREE.Color('#6D7D47');
    const ryeSun = new THREE.Color('#809056');
    const mossShade = new THREE.Color('#536238');
    const dryStraw = new THREE.Color('#958E5B');
    const colTmp = new THREE.Color();

    const step = 0.099;
    const cols = Math.floor((LAWN_BOUNDS.maxX - LAWN_BOUNDS.minX) / step);
    const rows = Math.floor((LAWN_BOUNDS.maxZ - LAWN_BOUNDS.minZ) / step);

    for (let gz = 0; gz < rows; gz++) {
      for (let gx = 0; gx < cols; gx++) {
        const jx = hash2(gx * 13.7 + 1.3, gz * 7.1 + 5.9);
        const jz = hash2(gx * 5.3 + 9.7, gz * 17.3 + 2.1);
        const wx = LAWN_BOUNDS.minX + (gx + 0.1 + jx * 0.8) * step;
        const wz = LAWN_BOUNDS.minZ + (gz + 0.1 + jz * 0.8) * step;

        const evalPt = evaluateLawnPoint(wx, wz);
        if (!evalPt.valid) continue;

        const nClump = fbm2D(wx * 0.36 + 4.2, wz * 0.36 + 7.8);
        const nDry = fbm2D(wx * 0.27 + 15.1, wz * 0.27 + 3.4);
        const rHeight = hash2(gx * 19.1, gz * 23.7);
        const rWidth = hash2(gx * 29.3, gz * 31.1);
        const rYaw = hash2(gx * 37.9, gz * 41.3);
        const rLean = hash2(gx * 43.1, gz * 47.7);
        const rTint = hash2(gx * 53.3, gz * 59.9);

        // Architectural Mediterranean ryegrass cut height (~6-11 cm) with organic clumping
        const clumpFactor = 0.78 + nClump * 0.44;
        const hScale = (0.68 + rHeight * 0.64) * clumpFactor * evalPt.edgeSoftnessScale;
        const wScale = 0.84 + rWidth * 0.42;

        // Subtle natural lean + outward lean near stepping stones/pavers to prevent edge clipping
        const leanX = (rLean - 0.5) * 0.26 + evalPt.outwardZ * 0.85;
        const leanZ = (hash2(gx * 61.7, gz * 67.3) - 0.5) * 0.26 - evalPt.outwardX * 0.85;

        // Synced Mediterranean olive-ryegrass palette + ~15% sun-dappled dry straw patches
        colTmp.copy(oliveBase).lerp(ryeSun, THREE.MathUtils.clamp((nClump - 0.3) * 1.6, 0, 1));
        if (nDry > 0.56) {
          const dryBlend = THREE.MathUtils.clamp((nDry - 0.56) * 2.1, 0, 0.62);
          colTmp.lerp(dryStraw, dryBlend);
        }
        // Subtle per-tuft hue jitter
        colTmp.offsetHSL((rTint - 0.5) * 0.022, (rTint - 0.5) * 0.04, (rHeight - 0.5) * 0.05);

        // Foundation / tree-canopy / curb ambient shade darkening
        const shadeMix = THREE.MathUtils.clamp((1 - evalPt.ambientShade) * 1.45, 0, 0.78);
        colTmp.lerp(mossShade, shadeMix * 0.55);
        colTmp.multiplyScalar(0.55 + 0.45 * evalPt.ambientShade);

        list.push({
          x: wx,
          z: wz,
          rx: leanX,
          ry: rYaw * Math.PI * 2,
          rz: leanZ,
          sx: wScale,
          sy: hScale,
          sz: wScale,
          color: colTmp.clone(),
          phase: hash2(gx * 71.1, gz * 73.9) * Math.PI * 2,
          stiffness: 0.78 + hash2(gx * 79.3, gz * 83.1) * 0.44,
        });
      }
    }

    const windMeta = new Float32Array(list.length * 2);
    for (let i = 0; i < list.length; i++) {
      windMeta[i * 2] = list[i].phase;
      windMeta[i * 2 + 1] = list[i].stiffness;
    }
    geo.setAttribute('aWindMeta', new THREE.InstancedBufferAttribute(windMeta, 2));

    return { tuftGeo: geo, instances: list };
  }, []);

  const grassMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.9,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    mat.customProgramCacheKey = () => 'ecopulse-lawn-grass-v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniforms.uTime;
      shader.uniforms.uWindStrength = windUniforms.uWindStrength;
      shader.uniforms.uWindLean = windUniforms.uWindLean;

      shader.vertexShader =
        `uniform float uTime;
uniform float uWindStrength;
uniform float uWindLean;
attribute float aBladeT;
attribute vec2 aWindMeta;
varying float vBladeT;
` + shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vBladeT = aBladeT;
vec3 windDisp = vec3( 0.0 );
#ifdef USE_INSTANCING
  vec3 rootWorld = ( modelMatrix * vec4( instanceMatrix[3].xyz, 1.0 ) ).xyz;
  float bend = aBladeT * aBladeT;
  float gustEnv = 0.55 + 0.45 * sin( uTime * 0.62 + rootWorld.z * 0.18 );
  float macroWave = sin( rootWorld.x * 0.42 + rootWorld.z * 0.28 - uTime * 1.85 ) * 0.65
                  + sin( rootWorld.x * 0.88 - rootWorld.z * 0.54 - uTime * 2.7 ) * 0.35;
  float flutter = sin( uTime * 3.5 + aWindMeta.x ) * 0.25;
  float amp = 0.0085 * uWindStrength * aWindMeta.y * bend;
  float dx = clamp( ( macroWave * gustEnv + flutter ) * amp + uWindLean * bend, -0.028, 0.028 );
  float dz = clamp( ( macroWave * 0.58 * gustEnv - flutter * 0.6 ) * amp, -0.024, 0.024 );
  float dy = -0.22 * ( abs( dx ) + abs( dz ) );
  windDisp = vec3( dx, dy, dz );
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
  mvPosition.xyz += windDisp;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
  vec4 worldPosition = vec4( transformed, 1.0 );
  #ifdef USE_BATCHING
    worldPosition = batchingMatrix * worldPosition;
  #endif
  #ifdef USE_INSTANCING
    worldPosition = instanceMatrix * worldPosition;
    worldPosition.xyz += windDisp;
  #endif
  worldPosition = modelMatrix * worldPosition;
#endif`,
      );

      shader.fragmentShader =
        `varying float vBladeT;
` + shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 rootAoTint = vec3( 0.38, 0.35, 0.27 );
vec3 tipSunTint = vec3( 1.20, 1.18, 1.03 );
vec3 bladeGrad = mix( rootAoTint, vec3( 1.0 ), smoothstep( 0.0, 0.55, vBladeT ) );
bladeGrad = mix( bladeGrad, tipSunTint, smoothstep( 0.50, 1.0, vBladeT ) );
diffuseColor.rgb *= bladeGrad;
`,
      );
    };
    return mat;
  }, [windUniforms]);

  useEffect(() => {
    grassMat.color.set(isRainy ? '#D2D8C8' : '#FFFFFF');
    grassMat.roughness = isRainy ? 0.56 : 0.9;
  }, [grassMat, isRainy]);

  useEffect(() => {
    return () => {
      tuftGeo.dispose();
      grassMat.dispose();
    };
  }, [tuftGeo, grassMat]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < instances.length; i++) {
      const it = instances[i];
      dummy.position.set(it.x, LAWN_BOUNDS.surfaceY - 0.003, it.z);
      dummy.rotation.set(it.rx, it.ry, it.rz);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, it.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [instances, dummy]);

  useFrame((state, delta) => {
    const w: WeatherType = useEnergyStore.getState().state?.weather ?? 'SUNNY';
    const targetWind = w === 'RAINY' ? 2.65 : w === 'CLOUDY' ? 1.6 : 1.0;
    const targetLean = w === 'RAINY' ? -0.014 : w === 'CLOUDY' ? -0.005 : 0.0;

    windLevelRef.current = THREE.MathUtils.damp(windLevelRef.current, targetWind, 3.0, delta);
    windLeanRef.current = THREE.MathUtils.damp(windLeanRef.current, targetLean, 3.0, delta);

    windUniforms.uTime.value = state.clock.elapsedTime;
    windUniforms.uWindStrength.value = windLevelRef.current;
    windUniforms.uWindLean.value = windLeanRef.current;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[tuftGeo, grassMat, instances.length]}
      receiveShadow
      castShadow={false}
      frustumCulled={false}
    />
  );
}
