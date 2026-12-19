import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { useEnergyStore } from '../store/useEnergyStore';
import { CameraPresetId } from '../types/energy';

interface PresetTarget {
  position: [number, number, number];
  target: [number, number, number];
}

const PRESETS: Record<CameraPresetId, PresetTarget> = {
  overview: { position: [14.5, 9.2, 15.0], target: [0.0, 1.6, 0.0] },
  solar: { position: [6.4, 8.6, 7.6], target: [-0.2, 4.4, -0.8] },
  battery: { position: [11.0, 3.3, 4.8], target: [5.7, 1.9, -0.2] },
  interior: { position: [0.6, 7.5, 10.6], target: [0.0, 1.25, -0.35] },
};

const UP_VEC = new THREE.Vector3(0, 1, 0);

function isTypingElement(el: EventTarget | null): boolean {
  const node = el as HTMLElement | null;
  if (!node) return false;
  const tag = node.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable;
}

export function CameraRig() {
  const { gl } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const autoOrbit = useEnergyStore((s) => s.autoOrbit);
  const showcaseActive = useEnergyStore((s) => s.showcaseMode !== 'idle');
  const presentationActive = useEnergyStore((s) => s.presentationActive);
  const directorActive = showcaseActive || presentationActive;
  const cameraPreset = useEnergyStore((s) => s.cameraPreset);
  const transitionNonce = useEnergyStore((s) => s.cameraTransitionNonce);

  const transitionActiveRef = useRef(false);
  const goalPos = useMemo(() => new THREE.Vector3(...PRESETS.overview.position), []);
  const goalTarget = useMemo(() => new THREE.Vector3(...PRESETS.overview.target), []);
  const keysPressedRef = useRef<Set<string>>(new Set());

  // Scratch vectors for zero-allocation 60fps WASD panning
  const scratch = useMemo(
    () => ({
      fwd: new THREE.Vector3(),
      right: new THREE.Vector3(),
      move: new THREE.Vector3(),
    }),
    [],
  );

  useEffect(() => {
    const preset = PRESETS[cameraPreset];
    goalPos.set(...preset.position);
    goalTarget.set(...preset.target);
    transitionActiveRef.current = true;
  }, [cameraPreset, transitionNonce, goalPos, goalTarget]);

  useEffect(() => {
    const cancelAutomation = () => {
      transitionActiveRef.current = false;
      const store = useEnergyStore.getState();
      if (store.autoOrbit) {
        store.setAutoOrbit(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTypingElement(e.target)) return;
      const store = useEnergyStore.getState();
      if (store.showcaseMode !== 'idle' || store.presentationActive) return;
      const code = e.code;
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'KeyQ' ||
        code === 'KeyE' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight'
      ) {
        keysPressedRef.current.add(code);
        if (code !== 'ShiftLeft' && code !== 'ShiftRight') {
          cancelAutomation();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysPressedRef.current.clear();
    };

    const dom = gl.domElement;
    const onWheel = () => cancelAutomation();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    dom.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      dom.removeEventListener('wheel', onWheel);
    };
  }, [gl]);

  useFrame((state, delta) => {
    const store = useEnergyStore.getState();
    if (store.showcaseMode !== 'idle' || store.presentationActive) return;
    const controls = controlsRef.current;
    if (!controls) return;

    const keys = keysPressedRef.current;
    const forwardInput =
      (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
      (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const strafeInput =
      (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
      (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const verticalInput = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0);

    if (forwardInput !== 0 || strafeInput !== 0 || verticalInput !== 0) {
      transitionActiveRef.current = false;
      state.camera.getWorldDirection(scratch.fwd);
      scratch.fwd.y = 0;
      if (scratch.fwd.lengthSq() < 1e-6) {
        scratch.fwd.set(0, 0, -1);
      } else {
        scratch.fwd.normalize();
      }
      scratch.right.crossVectors(scratch.fwd, UP_VEC).normalize();

      const boost = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.2 : 1.0;
      const speed = 7.0 * boost * Math.min(delta, 0.05);

      scratch.move
        .set(0, 0, 0)
        .addScaledVector(scratch.fwd, forwardInput)
        .addScaledVector(scratch.right, strafeInput);
      if (scratch.move.lengthSq() > 0) {
        scratch.move.normalize();
      }
      scratch.move.y = verticalInput;
      scratch.move.multiplyScalar(speed);

      state.camera.position.add(scratch.move);
      controls.target.add(scratch.move);

      // Keep camera cleanly above ground level
      if (state.camera.position.y < 0.35) {
        const lift = 0.35 - state.camera.position.y;
        state.camera.position.y += lift;
        controls.target.y += lift;
      }
      controls.update();
      return;
    }

    if (transitionActiveRef.current) {
      const step = 1 - Math.exp(-4.8 * delta);
      state.camera.position.lerp(goalPos, step);
      controls.target.lerp(goalTarget, step);
      controls.update();

      if (
        state.camera.position.distanceTo(goalPos) < 0.06 &&
        controls.target.distanceTo(goalTarget) < 0.05
      ) {
        transitionActiveRef.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!directorActive}
      enableDamping
      dampingFactor={0.06}
      enablePan
      panSpeed={0.95}
      zoomSpeed={1.0}
      autoRotate={autoOrbit && !directorActive}
      autoRotateSpeed={0.65}
      minDistance={1.2}
      maxDistance={45}
      minAzimuthAngle={-Infinity}
      maxAzimuthAngle={Infinity}
      minPolarAngle={0.04}
      maxPolarAngle={Math.PI / 2 - 0.01}
      onStart={() => {
        transitionActiveRef.current = false;
        const store = useEnergyStore.getState();
        if (store.autoOrbit) {
          store.setAutoOrbit(false);
        }
      }}
    />
  );
}
