import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { useEnergyStore } from '../../store/useEnergyStore';
import { WeatherType } from '../../types/energy';

const SKY_VERT = `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAG = `
uniform vec3 uTopColor;
uniform vec3 uMidColor;
uniform vec3 uHorizonColor;
uniform vec3 uSunsetGlowColor;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform float uSunGlow;
uniform float uGoldenGlow;
uniform float uMoonGlow;
uniform float uStarIntensity;
uniform float uTime;

varying vec3 vWorldDir;

float hash31(vec3 p) {
  p = fract(p * vec3(443.8975, 397.2973, 491.1871));
  p += dot(p, p.yxz + 19.19);
  return fract((p.x + p.y) * p.z);
}

float starLayer(vec3 dir, float scale, float threshold) {
  vec3 grid = dir * scale;
  vec3 cell = floor(grid);
  vec3 local = fract(grid) - 0.5;
  float rnd = hash31(cell);
  if (rnd < threshold) return 0.0;
  vec3 jitter = vec3(hash31(cell + 7.1), hash31(cell + 13.7), hash31(cell + 29.3)) - 0.5;
  float dist = length(local - jitter * 0.45);
  float core = smoothstep(0.14, 0.015, dist);
  float twinkle = 0.68 + 0.32 * sin(uTime * (1.6 + rnd * 3.4) + rnd * 62.8318);
  return core * twinkle * smoothstep(threshold, 1.0, rnd);
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float up = clamp(dir.y, 0.0, 1.0);

  // Atmospheric gradient: horizon haze -> mid sky -> deep zenith
  float midCurve = pow(up, 0.36);
  float topCurve = pow(up, 0.72);
  vec3 col = mix(uHorizonColor, uMidColor, midCurve);
  col = mix(col, uTopColor, topCurve);

  // Optical horizon air-mass band and directional dawn/sunset azimuthal glow
  float horizonMask = pow(1.0 - up, 3.2);
  vec3 sunHoriz = normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + vec3(0.0001, 0.0, 0.0));
  vec3 dirHoriz = normalize(vec3(dir.x, 0.0, dir.z) + vec3(0.0001, 0.0, 0.0));
  float sunAzimuth = pow(max(dot(dirHoriz, sunHoriz), 0.0), 2.2);
  col += uSunsetGlowColor * horizonMask * (0.35 + 0.65 * sunAzimuth) * uGoldenGlow;

  // Mie forward scattering around the Sun
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  vec3 mieTint = mix(vec3(1.0, 0.93, 0.78), vec3(1.0, 0.68, 0.38), clamp(uGoldenGlow, 0.0, 1.0));
  col += mieTint * pow(sunDot, 7.0) * uSunGlow * 0.22;
  col += vec3(1.0, 0.96, 0.88) * pow(sunDot, 72.0) * uSunGlow * 0.42;

  // Subtle cool atmospheric glow around the Moon
  float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
  col += vec3(0.55, 0.72, 0.96) * pow(moonDot, 16.0) * uMoonGlow * 0.22;

  // Two-layer procedural twinkling starfield on clear nights
  if (uStarIntensity > 0.005 && dir.y > 0.02) {
    float skyMask = smoothstep(0.05, 0.34, dir.y) * (1.0 - smoothstep(0.96, 0.999, moonDot));
    float stars = starLayer(dir, 145.0, 0.986) * 0.95 + starLayer(dir, 225.0, 0.992) * 0.65;
    vec3 starTint = mix(vec3(0.84, 0.91, 1.0), vec3(1.0, 0.94, 0.84), hash31(floor(dir * 145.0) + 3.0));
    col += starTint * stars * uStarIntensity * skyMask;
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

const WEATHER_KEY_SCALE: Record<WeatherType, number> = {
  SUNNY: 1.0,
  CLOUDY: 0.52,
  RAINY: 0.28,
};

function createCoronaTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.18, 'rgba(255, 245, 220, 0.62)');
  grad.addColorStop(0.45, 'rgba(255, 225, 175, 0.18)');
  grad.addColorStop(0.75, 'rgba(255, 210, 150, 0.04)');
  grad.addColorStop(1.0, 'rgba(255, 210, 150, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMoonDiscTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const radius = half * 0.84;

  // Soft outer edge anti-aliased lunar disc
  const baseGrad = ctx.createRadialGradient(half - 6, half - 6, 4, half, half, radius);
  baseGrad.addColorStop(0.0, 'rgba(248, 251, 255, 1.0)');
  baseGrad.addColorStop(0.75, 'rgba(218, 230, 246, 0.98)');
  baseGrad.addColorStop(0.95, 'rgba(182, 202, 228, 0.85)');
  baseGrad.addColorStop(1.0, 'rgba(182, 202, 228, 0.0)');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(half, half, radius, 0, Math.PI * 2);
  ctx.fill();

  // Subtle lunar maria patches clipped inside the lunar circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(half, half, radius * 0.94, 0, Math.PI * 2);
  ctx.clip();

  const maria: [number, number, number, number][] = [
    [half - 14, half - 10, 17, 0.16],
    [half + 10, half - 14, 14, 0.13],
    [half - 4, half + 8, 19, 0.14],
    [half + 16, half + 10, 11, 0.11],
    [half - 18, half + 14, 9, 0.12],
  ];
  for (const [cx, cy, r, alpha] of maria) {
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0, `rgba(128, 148, 176, ${alpha})`);
    g.addColorStop(1, 'rgba(128, 148, 176, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function SkyAndLighting() {
  const { scene, gl } = useThree();
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const soffitAccentRef = useRef<THREE.PointLight>(null);
  const walkwayAccentRef = useRef<THREE.PointLight>(null);

  const sunGroupRef = useRef<THREE.Group>(null);
  const sunCoreMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const sunHaloMatRef = useRef<THREE.SpriteMaterial>(null);
  const sunHaloRef = useRef<THREE.Sprite>(null);

  const moonGroupRef = useRef<THREE.Group>(null);
  const moonDiscMatRef = useRef<THREE.SpriteMaterial>(null);
  const moonHaloMatRef = useRef<THREE.SpriteMaterial>(null);

  const skyMatRef = useRef<THREE.ShaderMaterial>(null);
  const lastCommittedHourRef = useRef<number>(Math.floor(useEnergyStore.getState().continuousHour));

  const coronaTexture = useMemo(() => createCoronaTexture(), []);
  const moonDiscTexture = useMemo(() => createMoonDiscTexture(), []);

  useEffect(() => {
    return () => {
      coronaTexture.dispose();
      moonDiscTexture.dispose();
    };
  }, [coronaTexture, moonDiscTexture]);

  const skyUniforms = useMemo(
    () => ({
      uTopColor: { value: new THREE.Color('#3872AE') },
      uMidColor: { value: new THREE.Color('#6BA4D8') },
      uHorizonColor: { value: new THREE.Color('#D7E5F0') },
      uSunsetGlowColor: { value: new THREE.Color('#F3A166') },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
      uSunGlow: { value: 1.0 },
      uGoldenGlow: { value: 0.0 },
      uMoonGlow: { value: 0.0 },
      uStarIntensity: { value: 0.0 },
      uTime: { value: 0.0 },
    }),
    [],
  );

  // Pre-allocated scratch colors and vectors for zero-GC 60fps updates
  const scratch = useMemo(
    () => ({
      sunPos: new THREE.Vector3(),
      moonPos: new THREE.Vector3(),
      sunDir: new THREE.Vector3(),
      moonDir: new THREE.Vector3(),

      topDay: new THREE.Color('#3872AE'),
      midDay: new THREE.Color('#6BA4D8'),
      horDay: new THREE.Color('#D7E5F0'),

      topDawn: new THREE.Color('#3D6FA4'),
      midDawn: new THREE.Color('#8BA6C4'),
      horDawn: new THREE.Color('#F3A87E'),
      glowDawn: new THREE.Color('#FFC68A'),

      topGolden: new THREE.Color('#2B466F'),
      midGolden: new THREE.Color('#7B6F8E'),
      horGolden: new THREE.Color('#EB945E'),
      glowGolden: new THREE.Color('#F58C45'),

      topNight: new THREE.Color('#070D19'),
      midNight: new THREE.Color('#0D1829'),
      horNight: new THREE.Color('#132033'),

      cloudyTopDay: new THREE.Color('#7E8C9B'),
      cloudyMidDay: new THREE.Color('#9AA5B1'),
      cloudyHorDay: new THREE.Color('#C3CBD3'),
      cloudyNight: new THREE.Color('#1A2331'),

      rainyTopDay: new THREE.Color('#475463'),
      rainyMidDay: new THREE.Color('#5A6775'),
      rainyHorDay: new THREE.Color('#778390'),
      rainyNight: new THREE.Color('#0F1621'),

      targetTop: new THREE.Color(),
      targetMid: new THREE.Color(),
      targetHorizon: new THREE.Color(),
      targetSunsetGlow: new THREE.Color(),

      sunColor: new THREE.Color(),
      sunNoon: new THREE.Color('#FFF8EC'),
      sunWarm: new THREE.Color('#FFAA5E'),
      sunDiscNoon: new THREE.Color('#FFF6DB'),
      sunDiscWarm: new THREE.Color('#FFBA6B'),
      moonCol: new THREE.Color('#A7C3E8'),

      hemiSkyDay: new THREE.Color('#D6E8F8'),
      hemiSkyGolden: new THREE.Color('#F2B98D'),
      hemiSkyNight: new THREE.Color('#3C577C'),
      hemiSkyOvercast: new THREE.Color('#A5B1BD'),
      hemiGroundDay: new THREE.Color('#7C7467'),
      hemiGroundNight: new THREE.Color('#1E2633'),
      targetHemiSky: new THREE.Color(),
      targetHemiGround: new THREE.Color(),
    }),
    [],
  );

  useFrame((frameState, delta) => {
    const store = useEnergyStore.getState();
    const { isPlaying, playbackHoursPerSecond, theme, state } = store;
    const weather: WeatherType = store.presentationVisualOverride?.weather ?? state?.weather ?? 'SUNNY';

    let hour = store.continuousHour;
    if (isPlaying) {
      const nextHour = (hour + delta * playbackHoursPerSecond) % 24;
      const nextInt = Math.floor(nextHour);
      const prevInt = Math.floor(hour);
      store.setContinuousHour(nextHour);
      hour = nextHour;
      if (nextInt !== prevInt && nextInt !== lastCommittedHourRef.current) {
        lastCommittedHourRef.current = nextInt;
        void store.stepOneHour();
      }
    } else {
      lastCommittedHourRef.current = Math.floor(hour);
    }

    // Sun arc: rises East (+X) at 06:00, zenith South (+Z) at 12:00, sets West (-X) at 18:00
    const sunProgress = (hour - 6) / 12;
    const sunAngle = sunProgress * Math.PI;
    const elevation = Math.sin(sunAngle);
    const radius = 36;

    scratch.sunPos.set(
      Math.cos(sunAngle) * radius,
      Math.max(-9, elevation * 26),
      Math.sin(sunAngle) * 11 + 5,
    );

    // Moon arc opposite the sun across midnight
    const nightAngle = ((hour >= 18 ? hour - 18 : hour + 6) / 12) * Math.PI;
    scratch.moonPos.set(
      Math.cos(nightAngle) * 34,
      Math.max(-6, Math.sin(nightAngle) * 21),
      -8,
    );

    const dayFactor = THREE.MathUtils.smoothstep(elevation, -0.09, 0.26);
    const nightFactor = 1.0 - dayFactor;
    const dawnFactor = Math.max(0, 1 - Math.abs(hour - 6.15) / 1.15);
    const sunsetFactor = Math.max(0, 1 - Math.abs(hour - 17.65) / 1.35);
    const twilightFactor = Math.max(dawnFactor, sunsetFactor);
    const isSunsetSide = sunsetFactor >= dawnFactor;

    // Smooth twilight shadow cross-fade between Sun and Moon
    const sunKeyStrength = THREE.MathUtils.smoothstep(elevation, -0.03, 0.16);
    const moonKeyStrength = THREE.MathUtils.smoothstep(-elevation, -0.02, 0.22);
    const weatherScale = WEATHER_KEY_SCALE[weather];

    if (dirLightRef.current) {
      if (sunKeyStrength >= moonKeyStrength) {
        dirLightRef.current.position.copy(scratch.sunPos);
        const warmMix = THREE.MathUtils.clamp(elevation * 1.9, 0, 1);
        scratch.sunColor.copy(scratch.sunWarm).lerp(scratch.sunNoon, warmMix);
        dirLightRef.current.color.copy(scratch.sunColor);
        dirLightRef.current.intensity =
          (0.35 + 2.35 * sunKeyStrength) * sunKeyStrength * weatherScale;
      } else {
        dirLightRef.current.position.copy(scratch.moonPos);
        dirLightRef.current.color.copy(scratch.moonCol);
        const moonWeatherScale = weather === 'SUNNY' ? 1.0 : weather === 'CLOUDY' ? 0.65 : 0.45;
        dirLightRef.current.intensity = 0.68 * moonKeyStrength * moonWeatherScale;
      }
    }

    if (hemiLightRef.current) {
      scratch.targetHemiSky.copy(scratch.hemiSkyNight).lerp(scratch.hemiSkyDay, dayFactor);
      scratch.targetHemiSky.lerp(scratch.hemiSkyGolden, twilightFactor * 0.48);
      if (weather !== 'SUNNY') {
        scratch.targetHemiSky.lerp(
          scratch.hemiSkyOvercast,
          dayFactor * (weather === 'RAINY' ? 0.72 : 0.52),
        );
      }
      scratch.targetHemiGround.copy(scratch.hemiGroundNight).lerp(scratch.hemiGroundDay, dayFactor);

      hemiLightRef.current.color.copy(scratch.targetHemiSky);
      hemiLightRef.current.groundColor.copy(scratch.targetHemiGround);

      const weatherAmb = weather === 'SUNNY' ? 1.0 : weather === 'CLOUDY' ? 0.88 : 0.76;
      hemiLightRef.current.intensity = (0.34 + 0.48 * dayFactor) * weatherAmb;
    }

    // Warm architectural night pools from soffit downlights and walkway bollards
    const nightAccentFactor = THREE.MathUtils.smoothstep(nightFactor, 0.18, 0.85);
    if (soffitAccentRef.current) {
      soffitAccentRef.current.intensity = 1.15 * nightAccentFactor;
    }
    if (walkwayAccentRef.current) {
      walkwayAccentRef.current.intensity = 0.78 * nightAccentFactor;
    }

    // Visible Sun disc & Mie corona sprite
    const sunVisFactor = THREE.MathUtils.smoothstep(elevation, -0.04, 0.08);
    if (sunGroupRef.current) {
      sunGroupRef.current.position.copy(scratch.sunPos).multiplyScalar(2.2);
      const sunWeatherOpacity = weather === 'SUNNY' ? 1.0 : weather === 'CLOUDY' ? 0.25 : 0.0;
      const sunAlpha = sunVisFactor * sunWeatherOpacity;
      sunGroupRef.current.visible = sunAlpha > 0.01;
      if (sunCoreMatRef.current) {
        sunCoreMatRef.current.color.copy(scratch.sunDiscWarm).lerp(scratch.sunDiscNoon, THREE.MathUtils.clamp(elevation * 2.2, 0, 1));
        sunCoreMatRef.current.opacity = sunAlpha;
        sunCoreMatRef.current.transparent = sunAlpha < 0.99;
      }
      if (sunHaloMatRef.current && sunHaloRef.current) {
        sunHaloMatRef.current.color.copy(scratch.sunWarm).lerp(scratch.sunNoon, THREE.MathUtils.clamp(elevation * 2.0, 0, 1));
        sunHaloMatRef.current.opacity = sunAlpha * (0.65 + 0.25 * twilightFactor);
        const haloScale = 22 + twilightFactor * 10;
        sunHaloRef.current.scale.set(haloScale, haloScale, 1);
      }
    }

    // Visible shaded Moon disc & cool lunar corona
    const moonVisFactor = THREE.MathUtils.smoothstep(nightFactor, 0.25, 0.82) * THREE.MathUtils.smoothstep(scratch.moonPos.y, -2, 3);
    if (moonGroupRef.current) {
      moonGroupRef.current.position.copy(scratch.moonPos).multiplyScalar(2.2);
      const moonWeatherOpacity = weather === 'SUNNY' ? 1.0 : weather === 'CLOUDY' ? 0.28 : 0.0;
      const moonAlpha = moonVisFactor * moonWeatherOpacity;
      moonGroupRef.current.visible = moonAlpha > 0.01;
      if (moonDiscMatRef.current) {
        moonDiscMatRef.current.opacity = moonAlpha;
      }
      if (moonHaloMatRef.current) {
        moonHaloMatRef.current.opacity = moonAlpha * 0.42;
      }
    }

    // True 24h physical sky + horizon fog across Dawn, Midday, Golden Hour, Night
    scratch.targetTop.copy(scratch.topNight).lerp(scratch.topDay, dayFactor);
    scratch.targetMid.copy(scratch.midNight).lerp(scratch.midDay, dayFactor);
    scratch.targetHorizon.copy(scratch.horNight).lerp(scratch.horDay, dayFactor);

    const activeTopTwilight = isSunsetSide ? scratch.topGolden : scratch.topDawn;
    const activeMidTwilight = isSunsetSide ? scratch.midGolden : scratch.midDawn;
    const activeHorTwilight = isSunsetSide ? scratch.horGolden : scratch.horDawn;
    const activeGlow = isSunsetSide ? scratch.glowGolden : scratch.glowDawn;

    scratch.targetTop.lerp(activeTopTwilight, twilightFactor * 0.62);
    scratch.targetMid.lerp(activeMidTwilight, twilightFactor * 0.68);
    scratch.targetHorizon.lerp(activeHorTwilight, twilightFactor * 0.82);
    scratch.targetSunsetGlow.copy(activeGlow);

    if (weather === 'CLOUDY') {
      const cloudyMix = 0.55;
      scratch.targetTop.lerp(dayFactor > 0.35 ? scratch.cloudyTopDay : scratch.cloudyNight, cloudyMix);
      scratch.targetMid.lerp(dayFactor > 0.35 ? scratch.cloudyMidDay : scratch.cloudyNight, cloudyMix);
      scratch.targetHorizon.lerp(dayFactor > 0.35 ? scratch.cloudyHorDay : scratch.cloudyNight, cloudyMix * 0.85);
    } else if (weather === 'RAINY') {
      const rainyMix = 0.78;
      scratch.targetTop.lerp(dayFactor > 0.35 ? scratch.rainyTopDay : scratch.rainyNight, rainyMix);
      scratch.targetMid.lerp(dayFactor > 0.35 ? scratch.rainyMidDay : scratch.rainyNight, rainyMix);
      scratch.targetHorizon.lerp(dayFactor > 0.35 ? scratch.rainyHorDay : scratch.rainyNight, rainyMix * 0.9);
    }

    if (skyMatRef.current) {
      const u = skyMatRef.current.uniforms;
      u.uTopColor.value.copy(scratch.targetTop);
      u.uMidColor.value.copy(scratch.targetMid);
      u.uHorizonColor.value.copy(scratch.targetHorizon);
      u.uSunsetGlowColor.value.copy(scratch.targetSunsetGlow);
      u.uSunDir.value.copy(scratch.sunPos).normalize();
      u.uMoonDir.value.copy(scratch.moonPos).normalize();

      const clearFactor = weather === 'SUNNY' ? 1.0 : weather === 'CLOUDY' ? 0.25 : 0.04;
      u.uSunGlow.value = THREE.MathUtils.clamp(dayFactor + twilightFactor * 0.5, 0, 1) * clearFactor;
      u.uGoldenGlow.value = twilightFactor * (weather === 'SUNNY' ? 1.0 : weather === 'CLOUDY' ? 0.35 : 0.08);
      u.uMoonGlow.value = moonVisFactor * clearFactor;
      u.uStarIntensity.value =
        THREE.MathUtils.smoothstep(nightFactor, 0.28, 0.85) *
        (weather === 'SUNNY' ? 1.0 : weather === 'CLOUDY' ? 0.16 : 0.0);
      u.uTime.value = frameState.clock.elapsedTime;
    }

    // Dynamic IBL reflection intensity & gentle theme exposure balance
    const baseEnv =
      weather === 'RAINY'
        ? 0.45 * dayFactor + 0.24 * nightFactor
        : weather === 'CLOUDY'
          ? 0.58 * dayFactor + 0.26 * nightFactor
          : (0.95 - 0.1 * twilightFactor) * dayFactor + 0.3 * nightFactor;
    scene.environmentIntensity = baseEnv;

    const targetExposure = (theme === 'dark' ? 0.98 : 1.04) + nightFactor * 0.04;
    gl.toneMappingExposure = targetExposure;

    if (scene.background instanceof THREE.Color) {
      scene.background.copy(scratch.targetHorizon);
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(scratch.targetHorizon);
      scene.fog.near = weather === 'RAINY' ? 26 : weather === 'CLOUDY' ? 34 : 44;
      scene.fog.far = weather === 'RAINY' ? 84 : weather === 'CLOUDY' ? 98 : 118;
    }
  });

  return (
    <>
      <hemisphereLight ref={hemiLightRef} args={['#D6E8F8', '#7C7467', 0.78]} />
      <directionalLight
        ref={dirLightRef}
        castShadow
        position={[14, 22, 8]}
        intensity={2.4}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={2}
        shadow-camera-far={82}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0004}
        shadow-normalBias={0.032}
      />

      {/* Non-shadow-casting architectural dusk/night pools under front soffit & walkway bollards */}
      <pointLight
        ref={soffitAccentRef}
        position={[-0.8, 3.2, 4.15]}
        color="#FFB969"
        intensity={0}
        distance={10}
        decay={1.8}
      />
      <pointLight
        ref={walkwayAccentRef}
        position={[-1.1, 0.9, 6.1]}
        color="#FFBC6B"
        intensity={0}
        distance={8.5}
        decay={1.8}
      />

      {/* Physically inspired 24h Rayleigh-Mie atmospheric sky dome with embedded starfield */}
      <mesh scale={150}>
        <sphereGeometry args={[1, 48, 32]} />
        <shaderMaterial
          ref={skyMatRef}
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
          vertexShader={SKY_VERT}
          fragmentShader={SKY_FRAG}
          uniforms={skyUniforms}
        />
      </mesh>

      {/* Sun core + additive Mie atmospheric corona */}
      <group ref={sunGroupRef} position={[26, 48, 12]}>
        <mesh>
          <sphereGeometry args={[2.1, 24, 24]} />
          <meshBasicMaterial ref={sunCoreMatRef} color="#FFF6DB" toneMapped={false} fog={false} />
        </mesh>
        <sprite ref={sunHaloRef} scale={[22, 22, 1]}>
          <spriteMaterial
            ref={sunHaloMatRef}
            map={coronaTexture}
            color="#FFD59A"
            transparent
            opacity={0.7}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
            fog={false}
          />
        </sprite>
      </group>

      {/* Shaded procedural Moon disc + cool silver-blue corona */}
      <group ref={moonGroupRef} position={[-24, 34, -14]} visible={false}>
        <sprite scale={[5.4, 5.4, 1]}>
          <spriteMaterial
            ref={moonDiscMatRef}
            map={moonDiscTexture}
            color="#EEF4FC"
            transparent
            opacity={1.0}
            depthWrite={false}
            toneMapped={false}
            fog={false}
          />
        </sprite>
        <sprite scale={[15, 15, 1]}>
          <spriteMaterial
            ref={moonHaloMatRef}
            map={coronaTexture}
            color="#9EC0EB"
            transparent
            opacity={0.42}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
            fog={false}
          />
        </sprite>
      </group>

      {/* Procedural HDRI reflections for glazing, monocrystalline solar panels, and brushed steel */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#9CC5EB"
          position={[0, 18, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[32, 32, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#FFF7E6"
          position={[12, 14, 9]}
          scale={[16, 7, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.35}
          color="#C8DCF0"
          position={[-14, 10, -10]}
          scale={[18, 9, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={0.7}
          color="#DFD9CE"
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[24, 24, 1]}
        />
      </Environment>
    </>
  );
}
