import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useEnergyStore } from '../store/useEnergyStore';
import { getSlideTargetHour, PRESENTATION_SLIDES } from './slides';

export function PresentationDirector() {
  const { camera } = useThree();
  const presentationActive = useEnergyStore((s) => s.presentationActive);
  const slideIndex = useEnergyStore((s) => s.presentationSlideIndex);
  const template = useEnergyStore((s) => s.presentationTemplate);

  const lookTargetRef = useRef(new THREE.Vector3(0, 1.6, 0));
  const slideStartClockRef = useRef<number | null>(null);
  const wasActiveRef = useRef(false);

  const scratch = useMemo(
    () => ({
      basePos: new THREE.Vector3(),
      baseTarget: new THREE.Vector3(),
      desiredPos: new THREE.Vector3(),
      desiredTarget: new THREE.Vector3(),
      offset: new THREE.Vector3(),
      fwd: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
    }),
    [],
  );

  useEffect(() => {
    const store = useEnergyStore.getState();
    if (!presentationActive) {
      wasActiveRef.current = false;
      return;
    }

    if (!wasActiveRef.current) {
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      lookTargetRef.current.copy(camera.position).addScaledVector(forward, 12);
      wasActiveRef.current = true;
    }

    const slide = PRESENTATION_SLIDES[slideIndex] ?? PRESENTATION_SLIDES[0];
    store.setCutaway(slide.cutaway);
    store.setPresentationVisualOverride({
      weather: slide.weather,
      blackoutMode: slide.blackoutMode,
    });
    slideStartClockRef.current = null;
  }, [presentationActive, slideIndex, template, camera]);

  useFrame((frameState, delta) => {
    const store = useEnergyStore.getState();
    if (!store.presentationActive) return;

    const slide = PRESENTATION_SLIDES[store.presentationSlideIndex] ?? PRESENTATION_SLIDES[0];
    const targetHour = getSlideTargetHour(slide, store.presentationTemplate);
    const dt = Math.min(delta, 0.05);

    const dampedHour = THREE.MathUtils.damp(store.continuousHour, targetHour, 4.0, dt);
    if (Math.abs(dampedHour - store.continuousHour) > 0.001) {
      store.setContinuousHour(dampedHour);
    }

    if (slideStartClockRef.current === null) {
      slideStartClockRef.current = frameState.clock.elapsedTime;
    }
    const elapsedOnSlide = frameState.clock.elapsedTime - slideStartClockRef.current;

    scratch.basePos.set(...slide.cameraPos);
    scratch.baseTarget.set(...slide.cameraTarget);

    if (slide.orbitSpeed && slide.orbitSpeed > 0) {
      const angle = elapsedOnSlide * slide.orbitSpeed;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      scratch.offset.copy(scratch.basePos).sub(scratch.baseTarget);
      const rx = scratch.offset.x * cos - scratch.offset.z * sin;
      const rz = scratch.offset.x * sin + scratch.offset.z * cos;
      scratch.desiredPos.set(
        scratch.baseTarget.x + rx,
        scratch.basePos.y,
        scratch.baseTarget.z + rz,
      );
    } else {
      scratch.desiredPos.set(
        scratch.basePos.x + Math.sin(elapsedOnSlide * 0.42) * 0.16,
        scratch.basePos.y + Math.cos(elapsedOnSlide * 0.34) * 0.07,
        scratch.basePos.z,
      );
    }

    // Center the villa subject inside the open right ~44% stage beside the ~56% left slide panel
    scratch.desiredTarget.copy(scratch.baseTarget);
    scratch.fwd.copy(scratch.baseTarget).sub(scratch.desiredPos);
    const camDist = scratch.fwd.length();
    if (camDist > 0.01) {
      scratch.fwd.normalize();
      scratch.right.crossVectors(scratch.fwd, scratch.up).normalize();
      const persp = frameState.camera as THREE.PerspectiveCamera;
      const fovRad = THREE.MathUtils.degToRad((persp.fov || 38) * 0.5);
      const halfH = camDist * Math.tan(fovRad);
      const halfW = halfH * (persp.aspect || 1.6);
      const shiftFactor = slide.isCover || slide.isFinale ? 0.44 : 0.54;
      scratch.desiredTarget.addScaledVector(scratch.right, -halfW * shiftFactor);
    }

    frameState.camera.position.x = THREE.MathUtils.damp(
      frameState.camera.position.x,
      scratch.desiredPos.x,
      4.2,
      dt,
    );
    frameState.camera.position.y = THREE.MathUtils.damp(
      frameState.camera.position.y,
      scratch.desiredPos.y,
      4.2,
      dt,
    );
    frameState.camera.position.z = THREE.MathUtils.damp(
      frameState.camera.position.z,
      scratch.desiredPos.z,
      4.2,
      dt,
    );

    lookTargetRef.current.x = THREE.MathUtils.damp(
      lookTargetRef.current.x,
      scratch.desiredTarget.x,
      4.8,
      dt,
    );
    lookTargetRef.current.y = THREE.MathUtils.damp(
      lookTargetRef.current.y,
      scratch.desiredTarget.y,
      4.8,
      dt,
    );
    lookTargetRef.current.z = THREE.MathUtils.damp(
      lookTargetRef.current.z,
      scratch.desiredTarget.z,
      4.8,
      dt,
    );

    frameState.camera.lookAt(lookTargetRef.current);
  });

  return null;
}
