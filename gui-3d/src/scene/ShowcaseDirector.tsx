import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { useEnergyStore } from '../store/useEnergyStore';
import {
  evaluateShowcaseCamera,
  evaluateShowcaseHour,
  getShowcaseActMeta,
  SHOWCASE_CUES,
  SHOWCASE_DURATION,
  ShowcaseCueAction,
} from './showcaseStoryboard';
import { ShowcaseHudSnapshot, ShowcaseVideoComposer } from './ShowcaseVideoComposer';

export function ShowcaseDirector() {
  const { camera, gl, scene, controls } = useThree();
  const showcaseMode = useEnergyStore((s) => s.showcaseMode);
  const showcaseStopNonce = useEnergyStore((s) => s.showcaseStopNonce);

  const elapsedRef = useRef(0);
  const firedCuesRef = useRef<Set<string>>(new Set());
  const lastIntHourRef = useRef(-1);
  const lastHudSyncRef = useRef(-1);
  const lastActRef = useRef(-1);
  const lastBadgeLabelRef = useRef<string | null>(null);
  const stoppingRef = useRef(false);

  const composerRef = useRef<ShowcaseVideoComposer | null>(null);
  const posScratch = useMemo(() => new THREE.Vector3(), []);
  const targetScratch = useMemo(() => new THREE.Vector3(), []);

  const buildSnapshot = useCallback((elapsed: number): ShowcaseHudSnapshot => {
    const store = useEnergyStore.getState();
    const s = store.state;
    const { act, badge } = getShowcaseActMeta(elapsed);
    const flow = s?.flow;
    const gridKw = (flow?.gridToHomeKw ?? 0) + (flow?.gridToBatteryKw ?? 0);

    return {
      elapsed,
      duration: SHOWCASE_DURATION,
      actIndex: act.actIndex,
      title: act.title,
      subtitle: act.subtitle,
      badge,
      hour: store.continuousHour,
      weather: s?.weather ?? 'SUNNY',
      dayNumber: s?.dayNumber ?? 1,
      solarKw: s?.solar.currentOutputKw ?? flow?.solarProducedKw ?? 0,
      socPercent: s?.battery.socPercent ?? 80,
      gridKw,
      homeLoadKw: flow?.homeLoadKw ?? 0,
      blackoutMode: s?.blackoutMode ?? false,
    };
  }, []);

  const finalizeShowcase = useCallback(
    async (saveRecording: boolean, customNotice?: string | null) => {
      if (stoppingRef.current) return;
      stoppingRef.current = true;

      const composer = composerRef.current;
      composerRef.current = null;

      let notice = customNotice ?? null;
      if (composer) {
        const res = await composer.stop(saveRecording);
        if (res.saved && res.filename) {
          notice = `Saved ${res.filename}`;
        } else if (saveRecording && !notice) {
          notice = 'Showcase stopped';
        }
      }

      const orbit = controls as unknown as OrbitControlsImpl | null;
      if (orbit) {
        orbit.target.copy(targetScratch);
        orbit.update();
      }

      await useEnergyStore.getState().finishShowcaseCleanup(notice);
      stoppingRef.current = false;
    },
    [controls, targetScratch],
  );

  // Start / teardown recorder & post-render hook when showcaseMode changes
  useEffect(() => {
    if (showcaseMode === 'idle') return;

    stoppingRef.current = false;
    elapsedRef.current = 0;
    firedCuesRef.current.clear();
    lastIntHourRef.current = -1;
    lastHudSyncRef.current = -1;
    lastActRef.current = -1;
    lastBadgeLabelRef.current = null;

    if (showcaseMode === 'record') {
      const composer = new ShowcaseVideoComposer();
      const started = composer.start(gl.domElement);
      if (!started.ok) {
        void finalizeShowcase(false, started.error ?? 'Video recording unavailable in this browser.');
        return;
      }
      composerRef.current = composer;
    }

    const prevOnAfterRender = scene.onAfterRender;
    scene.onAfterRender = (renderer, scn, cam, geo, mat, grp) => {
      if (prevOnAfterRender) {
        prevOnAfterRender.call(scn, renderer, scn, cam, geo, mat, grp);
      }
      if (
        renderer.getRenderTarget() === null &&
        composerRef.current &&
        useEnergyStore.getState().showcaseMode === 'record' &&
        !stoppingRef.current
      ) {
        composerRef.current.captureFrame(gl.domElement, buildSnapshot(elapsedRef.current));
      }
    };

    return () => {
      scene.onAfterRender = prevOnAfterRender;
      if (composerRef.current) {
        void composerRef.current.stop(false);
        composerRef.current = null;
      }
    };
  }, [showcaseMode, gl, scene, buildSnapshot, finalizeShowcase]);

  // Handle explicit Stop & Save or Esc Cancel requests from UI/keyboard
  useEffect(() => {
    if (showcaseStopNonce === 0) return;
    const { showcaseMode: mode, showcaseStopSave } = useEnergyStore.getState();
    if (mode === 'idle') return;
    void finalizeShowcase(mode === 'record' && showcaseStopSave);
  }, [showcaseStopNonce, finalizeShowcase]);

  const executeCue = (action: ShowcaseCueAction) => {
    const store = useEnergyStore.getState();
    if (action.kind === 'reset') {
      void store.resetSimulation();
    } else if (action.kind === 'weather') {
      void store.setWeather(action.weather);
    } else if (action.kind === 'hour') {
      store.setContinuousHour(action.hour);
      void store.syncHourQuietly(Math.floor(action.hour));
    } else if (action.kind === 'cutaway') {
      store.setCutaway(action.active);
    } else if (action.kind === 'toggleApp') {
      const apps = store.state?.appliances ?? [];
      const found = apps.find((a) => a.name.toLowerCase().includes(action.match));
      if (found && found.active !== action.active) {
        void store.toggleAppliance(found.id, action.active);
      }
    } else if (action.kind === 'blackout') {
      void store.setBlackout(action.active);
    } else if (action.kind === 'overloadTest') {
      void store.triggerOverloadTest();
    } else if (action.kind === 'dismissAlert') {
      store.dismissAlert();
    }
  };

  useFrame((_, delta) => {
    const store = useEnergyStore.getState();
    if (store.showcaseMode === 'idle' || stoppingRef.current) return;

    const elapsed = Math.min(SHOWCASE_DURATION, elapsedRef.current + Math.min(delta, 0.05));
    elapsedRef.current = elapsed;

    // 1. Evaluate smooth camera spline & sync OrbitControls target
    evaluateShowcaseCamera(elapsed, posScratch, targetScratch);
    camera.position.copy(posScratch);
    camera.lookAt(targetScratch);
    const orbit = controls as unknown as OrbitControlsImpl | null;
    if (orbit) {
      orbit.target.copy(targetScratch);
    }

    // 2. Act 1 smooth 24h solar timelapse without fighting React state
    const hourVal = evaluateShowcaseHour(elapsed);
    if (hourVal !== null) {
      store.setContinuousHour(hourVal);
      const intHour = Math.floor(hourVal);
      if (intHour !== lastIntHourRef.current) {
        lastIntHourRef.current = intHour;
        void store.syncHourQuietly(intHour);
      }
    }

    // 3. Fire timed discrete simulation cues once
    for (const cue of SHOWCASE_CUES) {
      if (elapsed >= cue.at && !firedCuesRef.current.has(cue.id)) {
        firedCuesRef.current.add(cue.id);
        executeCue(cue.action);
      }
    }

    // 4. Throttled HUD update (~15 Hz, immediate on act or badge change)
    const { act, badge } = getShowcaseActMeta(elapsed);
    const badgeLabel = badge?.label ?? null;
    if (
      elapsed - lastHudSyncRef.current >= 0.066 ||
      act.actIndex !== lastActRef.current ||
      badgeLabel !== lastBadgeLabelRef.current
    ) {
      lastHudSyncRef.current = elapsed;
      lastActRef.current = act.actIndex;
      lastBadgeLabelRef.current = badgeLabel;
      store.updateShowcaseHud({
        elapsed,
        actIndex: act.actIndex,
        title: act.title,
        subtitle: act.subtitle,
        badge,
      });
    }

    // 5. Auto-finish at end of storyboard (auto-saves when recording)
    if (elapsed >= SHOWCASE_DURATION) {
      void finalizeShowcase(store.showcaseMode === 'record');
    }
  });

  return null;
}
