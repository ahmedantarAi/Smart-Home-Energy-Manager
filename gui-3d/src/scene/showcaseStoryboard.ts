import * as THREE from 'three';
import { ShowcaseEventBadge } from '../store/useEnergyStore';
import { WeatherType } from '../types/energy';

export const SHOWCASE_DURATION = 57.0;

export interface ShowcaseActMeta {
  actIndex: number;
  start: number;
  end: number;
  title: string;
  subtitle: string;
}

export const SHOWCASE_ACTS: ShowcaseActMeta[] = [
  {
    actIndex: 1,
    start: 0.0,
    end: 14.0,
    title: 'ARCHITECTURAL OVERVIEW & 24H SOLAR CYCLE',
    subtitle: 'Mediterranean smart villa across dawn, peak solar noon, golden-hour shadows, and 2700K night lighting.',
  },
  {
    actIndex: 2,
    start: 14.0,
    end: 23.0,
    title: '4.0 kWp MONOCRYSTALLINE ARRAY & WEATHER SHIFT',
    subtitle: 'Dynamic solar irradiance scaling across clear skies and storm rain with real-time PV throttling.',
  },
  {
    actIndex: 3,
    start: 23.0,
    end: 31.0,
    title: 'HYBRID INVERTER, 8.0 kWh LFP BATTERY & SMART METER',
    subtitle: 'Bi-directional energy routing, live digital OLED/LCD telemetry, and automated battery charge management.',
  },
  {
    actIndex: 4,
    start: 31.0,
    end: 41.0,
    title: 'INTERIOR CUTAWAY & 8 INTERACTIVE APPLIANCES',
    subtitle: 'Real-time 3D appliance telemetry across Living, Kitchen, and Utility zones with live animations.',
  },
  {
    actIndex: 5,
    start: 41.0,
    end: 48.0,
    title: 'UTILITY GRID BLACKOUT — SEAMLESS LFP BACKUP',
    subtitle: 'Grid offline: emergency battery reserve unlocks automatically to sustain critical home loads uninterrupted.',
  },
  {
    actIndex: 6,
    start: 48.0,
    end: 57.0,
    title: 'OVERLOAD EXCEPTION (>8.0 kW) & POLYMORPHIC SHEDDING',
    subtitle: 'Automated meter protection sheds non-critical loads by wattage while keeping critical systems online.',
  },
];

export type ShowcaseCueAction =
  | { kind: 'reset' }
  | { kind: 'weather'; weather: WeatherType }
  | { kind: 'hour'; hour: number }
  | { kind: 'cutaway'; active: boolean }
  | { kind: 'toggleApp'; match: string; active: boolean }
  | { kind: 'blackout'; active: boolean }
  | { kind: 'overloadTest' }
  | { kind: 'dismissAlert' };

export interface ShowcaseCue {
  id: string;
  at: number;
  action: ShowcaseCueAction;
}

export const SHOWCASE_CUES: ShowcaseCue[] = [
  { id: 'act1-reset', at: 0.04, action: { kind: 'reset' } },
  { id: 'act1-sunny', at: 0.08, action: { kind: 'weather', weather: 'SUNNY' } },
  { id: 'act1-close', at: 0.1, action: { kind: 'cutaway', active: false } },

  { id: 'act2-noon', at: 14.05, action: { kind: 'hour', hour: 12.0 } },
  { id: 'act2-sunny', at: 14.1, action: { kind: 'weather', weather: 'SUNNY' } },
  { id: 'act2-cloudy', at: 17.8, action: { kind: 'weather', weather: 'CLOUDY' } },
  { id: 'act2-rainy', at: 19.2, action: { kind: 'weather', weather: 'RAINY' } },
  { id: 'act2-restore-sunny', at: 22.6, action: { kind: 'weather', weather: 'SUNNY' } },

  { id: 'act3-noon', at: 23.05, action: { kind: 'hour', hour: 12.5 } },

  { id: 'act4-cutaway-open', at: 31.0, action: { kind: 'cutaway', active: true } },
  { id: 'act4-light-off', at: 32.4, action: { kind: 'toggleApp', match: 'lighting', active: false } },
  { id: 'act4-light-on', at: 33.6, action: { kind: 'toggleApp', match: 'lighting', active: true } },
  { id: 'act4-tv-off', at: 34.6, action: { kind: 'toggleApp', match: 'television', active: false } },
  { id: 'act4-tv-on', at: 35.6, action: { kind: 'toggleApp', match: 'television', active: true } },
  { id: 'act4-mw-on', at: 36.8, action: { kind: 'toggleApp', match: 'microwave', active: true } },
  { id: 'act4-wm-on', at: 38.0, action: { kind: 'toggleApp', match: 'washing', active: true } },

  { id: 'act5-dusk', at: 41.15, action: { kind: 'hour', hour: 19.35 } },
  { id: 'act5-blackout', at: 41.3, action: { kind: 'blackout', active: true } },
  { id: 'act5-restore', at: 47.4, action: { kind: 'blackout', active: false } },
  { id: 'act5-day', at: 47.55, action: { kind: 'hour', hour: 13.0 } },

  { id: 'act6-tv-on', at: 48.2, action: { kind: 'toggleApp', match: 'television', active: true } },
  { id: 'act6-ac-on', at: 48.35, action: { kind: 'toggleApp', match: 'air conditioner', active: true } },
  { id: 'act6-mw-on', at: 48.5, action: { kind: 'toggleApp', match: 'microwave', active: true } },
  { id: 'act6-wm-on', at: 48.65, action: { kind: 'toggleApp', match: 'washing', active: true } },
  { id: 'act6-overload', at: 49.8, action: { kind: 'overloadTest' } },
  { id: 'act6-cutaway-close', at: 52.8, action: { kind: 'cutaway', active: false } },
  { id: 'act6-dismiss', at: 55.4, action: { kind: 'dismissAlert' } },
];

export function smootherstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

const THETA_START = Math.atan2(15.0, 14.5);
const RADIUS_START = Math.hypot(14.5, 15.0);

const ACT2_POS = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-14.5, 9.2, -15.0),
  new THREE.Vector3(2.0, 11.4, -10.5),
  new THREE.Vector3(7.8, 8.8, 7.8),
  new THREE.Vector3(5.4, 7.0, 6.0),
  new THREE.Vector3(7.2, 7.6, 7.2),
]);
const ACT2_TGT = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.0, 1.55, 0.0),
  new THREE.Vector3(-0.1, 3.3, -0.45),
  new THREE.Vector3(-0.2, 4.35, -0.85),
]);

const ACT3_POS = new THREE.CatmullRomCurve3([
  new THREE.Vector3(7.2, 7.6, 7.2),
  new THREE.Vector3(11.0, 3.6, 4.8),
  new THREE.Vector3(8.4, 2.25, 1.8),
  new THREE.Vector3(8.3, 1.95, -0.6),
]);
const ACT3_TGT = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.2, 4.35, -0.85),
  new THREE.Vector3(5.8, 1.86, 1.08),
  new THREE.Vector3(5.8, 1.88, 0.05),
  new THREE.Vector3(5.8, 1.25, -1.18),
]);

const ACT4_POS = new THREE.CatmullRomCurve3([
  new THREE.Vector3(8.3, 1.95, -0.6),
  new THREE.Vector3(6.0, 6.6, 9.6),
  new THREE.Vector3(-1.4, 5.6, 7.6),
  new THREE.Vector3(2.6, 5.8, 8.0),
]);
const ACT4_TGT = new THREE.CatmullRomCurve3([
  new THREE.Vector3(5.8, 1.25, -1.18),
  new THREE.Vector3(-2.2, 1.35, -1.6),
  new THREE.Vector3(2.8, 1.25, -1.1),
]);

const ACT5_POS = new THREE.CatmullRomCurve3([
  new THREE.Vector3(2.6, 5.8, 8.0),
  new THREE.Vector3(6.6, 6.2, 9.6),
  new THREE.Vector3(8.8, 5.6, 8.8),
]);
const ACT5_TGT = new THREE.CatmullRomCurve3([
  new THREE.Vector3(2.8, 1.25, -1.1),
  new THREE.Vector3(2.1, 1.35, -0.7),
  new THREE.Vector3(1.8, 1.45, -0.5),
]);

const ACT6A_POS = new THREE.CatmullRomCurve3([
  new THREE.Vector3(8.8, 5.6, 8.8),
  new THREE.Vector3(5.2, 6.6, 9.8),
  new THREE.Vector3(2.4, 7.0, 10.4),
]);
const ACT6A_TGT = new THREE.CatmullRomCurve3([
  new THREE.Vector3(1.8, 1.45, -0.5),
  new THREE.Vector3(0.9, 1.4, -0.45),
  new THREE.Vector3(0.2, 1.35, -0.45),
]);

const ACT6B_POS = new THREE.CatmullRomCurve3([
  new THREE.Vector3(2.4, 7.0, 10.4),
  new THREE.Vector3(8.8, 8.4, 13.0),
  new THREE.Vector3(14.5, 9.2, 15.0),
]);
const ACT6B_TGT = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.2, 1.35, -0.45),
  new THREE.Vector3(0.1, 1.5, -0.2),
  new THREE.Vector3(0.0, 1.6, 0.0),
]);

export function evaluateShowcaseCamera(
  elapsed: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): void {
  const t = Math.max(0, Math.min(SHOWCASE_DURATION, elapsed));

  if (t < 14.0) {
    const u = t / 14.0;
    const e = smootherstep(u);
    const theta = THETA_START + Math.PI * 3.0 * e;
    const radius = RADIUS_START - 3.8 * Math.sin(u * Math.PI) + 0.8 * Math.sin(u * Math.PI * 2);
    const y = 9.2 - 3.2 * Math.sin(u * Math.PI);
    outPos.set(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
    outTarget.set(0.0, 1.55, 0.0);
    return;
  }

  if (t < 23.0) {
    const u = smootherstep((t - 14.0) / 9.0);
    ACT2_POS.getPointAt(u, outPos);
    ACT2_TGT.getPointAt(u, outTarget);
    return;
  }

  if (t < 31.0) {
    const u = smootherstep((t - 23.0) / 8.0);
    ACT3_POS.getPointAt(u, outPos);
    ACT3_TGT.getPointAt(u, outTarget);
    return;
  }

  if (t < 41.0) {
    const u = smootherstep((t - 31.0) / 10.0);
    ACT4_POS.getPointAt(u, outPos);
    ACT4_TGT.getPointAt(u, outTarget);
    return;
  }

  if (t < 48.0) {
    const u = smootherstep((t - 41.0) / 7.0);
    ACT5_POS.getPointAt(u, outPos);
    ACT5_TGT.getPointAt(u, outTarget);
    return;
  }

  if (t < 52.8) {
    const u = smootherstep((t - 48.0) / 4.8);
    ACT6A_POS.getPointAt(u, outPos);
    ACT6A_TGT.getPointAt(u, outTarget);
    return;
  }

  const u = smootherstep((t - 52.8) / 4.2);
  ACT6B_POS.getPointAt(u, outPos);
  ACT6B_TGT.getPointAt(u, outTarget);
}

export function evaluateShowcaseHour(elapsed: number): number | null {
  if (elapsed < 14.0) {
    const u = Math.max(0, Math.min(1, elapsed / 14.0));
    return (6.0 + u * 30.0) % 24;
  }
  return null;
}

export function getShowcaseActMeta(elapsed: number): {
  act: ShowcaseActMeta;
  badge: ShowcaseEventBadge;
} {
  const act =
    SHOWCASE_ACTS.find((a) => elapsed >= a.start && elapsed < a.end) ??
    SHOWCASE_ACTS[SHOWCASE_ACTS.length - 1];

  let badge: ShowcaseEventBadge = null;
  if (elapsed >= 41.35 && elapsed < 47.35) {
    badge = { label: 'GRID BLACKOUT — LFP EMERGENCY BACKUP ACTIVE', tone: 'warning' };
  } else if (elapsed >= 49.8 && elapsed < 55.2) {
    badge = { label: 'OVERLOAD EXCEPTION (>8.0 kW) — NON-CRITICAL SHED', tone: 'danger' };
  }

  return { act, badge };
}
