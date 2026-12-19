import { create } from 'zustand';
import { apiClient } from '../simulation/ApiClient';
import {
  CameraPresetId,
  EnergyAlert,
  EnergyState,
  ThemeMode,
  WeatherType,
} from '../types/energy';

export type DrawerKind = 'appliances' | 'protection' | null;
export type ShowcaseMode = 'idle' | 'tour' | 'record';
export type ShowcaseEventBadge = { label: string; tone: 'danger' | 'warning' | 'info' } | null;
export type PresentationTemplateId = 'documentary' | 'mission';

export interface PresentationVisualOverride {
  weather?: WeatherType;
  blackoutMode?: boolean;
}

interface SavedPresentationSnapshot {
  continuousHour: number;
  cutaway: boolean;
  cameraPreset: CameraPresetId;
  autoOrbit: boolean;
  isPlaying: boolean;
  zenHideUi: boolean;
  showKpis: boolean;
  showCameraBar: boolean;
  showTimeline: boolean;
  railExpanded: boolean;
  activeDrawer: DrawerKind;
}

interface SavedUiSnapshot {
  zenHideUi: boolean;
  showKpis: boolean;
  showCameraBar: boolean;
  showTimeline: boolean;
  railExpanded: boolean;
  activeDrawer: DrawerKind;
}

interface EnergyStore {
  state: EnergyState | null;
  theme: ThemeMode;
  cameraPreset: CameraPresetId;
  cameraTransitionNonce: number;
  autoOrbit: boolean;
  cutaway: boolean;
  isPlaying: boolean;
  playbackHoursPerSecond: number;
  continuousHour: number;
  hoveredApplianceId: string | null;
  activeAlert: EnergyAlert | null;
  shedFlashIds: string[];
  reportModalText: string | null;
  isBusy: boolean;
  railExpanded: boolean;
  zenHideUi: boolean;
  showKpis: boolean;
  showCameraBar: boolean;
  showTimeline: boolean;
  activeDrawer: DrawerKind;
  showcaseMode: ShowcaseMode;
  showcaseElapsed: number;
  showcaseDuration: number;
  showcaseActIndex: number;
  showcaseTitle: string;
  showcaseSubtitle: string;
  showcaseBadge: ShowcaseEventBadge;
  showcaseStopNonce: number;
  showcaseStopSave: boolean;
  showcaseLastNotice: string | null;
  savedUiState: SavedUiSnapshot | null;
  presentationActive: boolean;
  presentationSlideIndex: number;
  presentationTemplate: PresentationTemplateId;
  presentationVisualOverride: PresentationVisualOverride | null;
  savedPresentationState: SavedPresentationSnapshot | null;

  initialize: () => Promise<void>;
  retryJavaConnection: () => Promise<void>;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  setAutoOrbit: (enabled: boolean) => void;
  setCutaway: (enabled: boolean) => void;
  setPlaying: (playing: boolean) => void;
  setContinuousHour: (hour: number) => void;
  commitHourFromScrubber: (hour: number) => Promise<void>;
  stepOneHour: () => Promise<void>;
  setWeather: (weather: WeatherType) => Promise<void>;
  toggleAppliance: (id: string, active: boolean) => Promise<void>;
  addAppliance: (name: string, ratedPowerKw: number, critical: boolean) => Promise<void>;
  applyEcoMode: () => Promise<void>;
  setBlackout: (active: boolean) => Promise<void>;
  setReserve: (reservePercent: number) => Promise<void>;
  triggerOverloadTest: () => Promise<void>;
  resetSimulation: () => Promise<void>;
  saveHomeData: () => Promise<string | null>;
  loadHomeData: (content?: string) => Promise<void>;
  exportSdgReport: () => Promise<void>;
  setHoveredApplianceId: (id: string | null) => void;
  dismissAlert: () => void;
  closeReportModal: () => void;
  toggleRailExpanded: () => void;
  toggleZenHideUi: () => void;
  setZenHideUi: (hidden: boolean) => void;
  toggleKpis: () => void;
  toggleCameraBar: () => void;
  toggleTimeline: () => void;
  toggleDrawer: (drawer: Exclude<DrawerKind, null>) => void;
  closeDrawer: () => void;
  startShowcase: (mode: 'tour' | 'record') => void;
  updateShowcaseHud: (patch: {
    elapsed: number;
    actIndex: number;
    title: string;
    subtitle: string;
    badge: ShowcaseEventBadge;
  }) => void;
  requestStopShowcase: (saveRecording: boolean) => void;
  finishShowcaseCleanup: (notice?: string | null) => Promise<void>;
  clearShowcaseNotice: () => void;
  syncHourQuietly: (intHour: number) => Promise<void>;
  enterPresentation: (template?: PresentationTemplateId) => void;
  exitPresentation: () => void;
  setPresentationSlide: (index: number) => void;
  nextPresentationSlide: () => void;
  prevPresentationSlide: () => void;
  setPresentationTemplate: (template: PresentationTemplateId) => void;
  setPresentationVisualOverride: (override: PresentationVisualOverride | null) => void;
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem('ecopulse-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

export const useEnergyStore = create<EnergyStore>((set, get) => {
  const applyNextState = (next: EnergyState, syncHour = true) => {
    set((prev) => ({
      state: next,
      continuousHour: syncHour ? next.currentHour : prev.continuousHour,
      activeAlert: next.alert ?? prev.activeAlert,
      shedFlashIds: next.shedApplianceIds?.length ? next.shedApplianceIds : prev.shedFlashIds,
      reportModalText: next.reportText ?? prev.reportModalText,
    }));
  };

  return {
    state: null,
    theme: getInitialTheme(),
    cameraPreset: 'overview',
    cameraTransitionNonce: 0,
    autoOrbit: false,
    cutaway: false,
    isPlaying: false,
    playbackHoursPerSecond: 1.0,
    continuousHour: 12,
    hoveredApplianceId: null,
    activeAlert: null,
    shedFlashIds: [],
    reportModalText: null,
    isBusy: false,
    railExpanded: true,
    zenHideUi: false,
    showKpis: false,
    showCameraBar: false,
    showTimeline: true,
    activeDrawer: null,
    showcaseMode: 'idle',
    showcaseElapsed: 0,
    showcaseDuration: 57,
    showcaseActIndex: 1,
    showcaseTitle: '',
    showcaseSubtitle: '',
    showcaseBadge: null,
    showcaseStopNonce: 0,
    showcaseStopSave: false,
    showcaseLastNotice: null,
    savedUiState: null,
    presentationActive: false,
    presentationSlideIndex: 0,
    presentationTemplate: 'documentary',
    presentationVisualOverride: null,
    savedPresentationState: null,

    initialize: async () => {
      const initial = await apiClient.probeAndFetchState();
      document.documentElement.setAttribute('data-theme', get().theme);
      set({
        state: initial,
        continuousHour: initial.currentHour,
        activeAlert: null,
      });
      apiClient.startAutoReconnect((live) => {
        set({ state: live, continuousHour: live.currentHour });
      });
    },

    retryJavaConnection: async () => {
      const next = await apiClient.probeAndFetchState();
      set({ state: next, continuousHour: next.currentHour });
    },

    setTheme: (theme) => {
      document.documentElement.setAttribute('data-theme', theme);
      try {
        localStorage.setItem('ecopulse-theme', theme);
      } catch {
        // ignore
      }
      set({ theme });
    },

    toggleTheme: () => {
      const next: ThemeMode = get().theme === 'light' ? 'dark' : 'light';
      get().setTheme(next);
    },

    setCameraPreset: (preset) => {
      set((prev) => ({
        cameraPreset: preset,
        cameraTransitionNonce: prev.cameraTransitionNonce + 1,
        cutaway: preset === 'interior',
      }));
    },

    setAutoOrbit: (enabled) => set({ autoOrbit: enabled }),

    setCutaway: (enabled) => set({ cutaway: enabled }),

    setPlaying: (playing) => set({ isPlaying: playing }),

    setContinuousHour: (hour) => set({ continuousHour: ((hour % 24) + 24) % 24 }),

    commitHourFromScrubber: async (hour) => {
      const clamped = Math.max(0, Math.min(23, Math.floor(hour)));
      const next = await apiClient.setHour(clamped);
      set({ state: next, continuousHour: hour });
    },

    stepOneHour: async () => {
      if (get().isBusy) return;
      set({ isBusy: true });
      try {
        const next = await apiClient.stepHour();
        applyNextState(next, true);
        if (next.alert?.type === 'BATTERY_DEPLETED') {
          set({ isPlaying: false });
        }
      } finally {
        set({ isBusy: false });
      }
    },

    setWeather: async (weather) => {
      const next = await apiClient.setWeather(weather);
      applyNextState(next, false);
    },

    toggleAppliance: async (id, active) => {
      const next = await apiClient.toggleAppliance(id, active);
      applyNextState(next, false);
    },

    addAppliance: async (name, ratedPowerKw, critical) => {
      const next = await apiClient.addAppliance(name, ratedPowerKw, critical);
      applyNextState(next, false);
    },

    applyEcoMode: async () => {
      const next = await apiClient.applyEcoMode();
      applyNextState(next, false);
    },

    setBlackout: async (active) => {
      const next = await apiClient.setBlackout(active);
      applyNextState(next, false);
    },

    setReserve: async (reservePercent) => {
      const next = await apiClient.setReserve(reservePercent);
      applyNextState(next, false);
    },

    triggerOverloadTest: async () => {
      const next = await apiClient.triggerOverloadTest();
      applyNextState(next, false);
    },

    resetSimulation: async () => {
      set({ isPlaying: false, shedFlashIds: [], activeAlert: null });
      const next = await apiClient.reset();
      set({ state: next, continuousHour: next.currentHour, activeAlert: null, shedFlashIds: [] });
    },

    saveHomeData: async () => {
      const next = await apiClient.saveHomeData();
      applyNextState(next, false);
      return next.saveFileContent ?? null;
    },

    loadHomeData: async (content) => {
      set({ isPlaying: false });
      const next = await apiClient.loadHomeData(content);
      applyNextState(next, true);
    },

    exportSdgReport: async () => {
      const next = await apiClient.exportSdgReport();
      applyNextState(next, false);
    },

    setHoveredApplianceId: (id) => set({ hoveredApplianceId: id }),

    dismissAlert: () => set({ activeAlert: null, shedFlashIds: [] }),

    closeReportModal: () => set({ reportModalText: null }),

    toggleRailExpanded: () => set((prev) => ({ railExpanded: !prev.railExpanded })),

    toggleZenHideUi: () => set((prev) => ({ zenHideUi: !prev.zenHideUi })),

    setZenHideUi: (hidden) => set({ zenHideUi: hidden }),

    toggleKpis: () => set((prev) => ({ showKpis: !prev.showKpis })),

    toggleCameraBar: () => set((prev) => ({ showCameraBar: !prev.showCameraBar })),

    toggleTimeline: () => set((prev) => ({ showTimeline: !prev.showTimeline })),

    toggleDrawer: (drawer) =>
      set((prev) => ({
        activeDrawer: prev.activeDrawer === drawer ? null : drawer,
      })),

    closeDrawer: () => set({ activeDrawer: null }),

    startShowcase: (mode) =>
      set((prev) => ({
        savedUiState: prev.savedUiState ?? {
          zenHideUi: prev.zenHideUi,
          showKpis: prev.showKpis,
          showCameraBar: prev.showCameraBar,
          showTimeline: prev.showTimeline,
          railExpanded: prev.railExpanded,
          activeDrawer: prev.activeDrawer,
        },
        activeDrawer: null,
        isPlaying: false,
        autoOrbit: false,
        showcaseMode: mode,
        showcaseElapsed: 0,
        showcaseActIndex: 1,
        showcaseTitle: 'ARCHITECTURAL OVERVIEW & 24H SOLAR CYCLE',
        showcaseSubtitle: 'Mediterranean smart villa across dawn, peak solar noon, golden-hour shadows, and 2700K night lighting.',
        showcaseBadge: null,
        showcaseLastNotice: null,
      })),

    updateShowcaseHud: (patch) =>
      set({
        showcaseElapsed: patch.elapsed,
        showcaseActIndex: patch.actIndex,
        showcaseTitle: patch.title,
        showcaseSubtitle: patch.subtitle,
        showcaseBadge: patch.badge,
      }),

    requestStopShowcase: (saveRecording) =>
      set((prev) => ({
        showcaseStopNonce: prev.showcaseStopNonce + 1,
        showcaseStopSave: saveRecording,
      })),

    finishShowcaseCleanup: async (notice) => {
      const saved = get().savedUiState;
      set((prev) => ({
        showcaseMode: 'idle',
        showcaseElapsed: 0,
        showcaseBadge: null,
        cutaway: false,
        cameraPreset: 'overview',
        cameraTransitionNonce: prev.cameraTransitionNonce + 1,
        zenHideUi: saved ? saved.zenHideUi : false,
        showKpis: saved ? saved.showKpis : false,
        showCameraBar: saved ? saved.showCameraBar : false,
        showTimeline: saved ? saved.showTimeline : true,
        railExpanded: saved ? saved.railExpanded : true,
        activeDrawer: saved ? saved.activeDrawer : null,
        savedUiState: null,
        showcaseLastNotice: notice ?? null,
      }));
      await get().resetSimulation();
    },

    clearShowcaseNotice: () => set({ showcaseLastNotice: null }),

    syncHourQuietly: async (intHour) => {
      const clamped = Math.max(0, Math.min(23, Math.floor(intHour)));
      const next = await apiClient.setHour(clamped);
      set({ state: next });
    },

    enterPresentation: (template) =>
      set((prev) => ({
        savedPresentationState: prev.presentationActive
          ? prev.savedPresentationState
          : {
              continuousHour: prev.continuousHour,
              cutaway: prev.cutaway,
              cameraPreset: prev.cameraPreset,
              autoOrbit: prev.autoOrbit,
              isPlaying: prev.isPlaying,
              zenHideUi: prev.zenHideUi,
              showKpis: prev.showKpis,
              showCameraBar: prev.showCameraBar,
              showTimeline: prev.showTimeline,
              railExpanded: prev.railExpanded,
              activeDrawer: prev.activeDrawer,
            },
        presentationActive: true,
        presentationSlideIndex: 0,
        presentationTemplate: template ?? prev.presentationTemplate,
        isPlaying: false,
        autoOrbit: false,
        activeDrawer: null,
        showcaseMode: 'idle',
      })),

    exitPresentation: () =>
      set((prev) => {
        const saved = prev.savedPresentationState;
        return {
          presentationActive: false,
          presentationVisualOverride: null,
          savedPresentationState: null,
          continuousHour: saved ? saved.continuousHour : prev.continuousHour,
          cutaway: saved ? saved.cutaway : false,
          cameraPreset: saved ? saved.cameraPreset : 'overview',
          autoOrbit: saved ? saved.autoOrbit : false,
          isPlaying: saved ? saved.isPlaying : false,
          zenHideUi: saved ? saved.zenHideUi : false,
          showKpis: saved ? saved.showKpis : false,
          showCameraBar: saved ? saved.showCameraBar : false,
          showTimeline: saved ? saved.showTimeline : true,
          railExpanded: saved ? saved.railExpanded : true,
          activeDrawer: saved ? saved.activeDrawer : null,
          cameraTransitionNonce: prev.cameraTransitionNonce + 1,
        };
      }),

    setPresentationSlide: (index) =>
      set({
        presentationSlideIndex: Math.max(0, Math.min(8, index)),
      }),

    nextPresentationSlide: () =>
      set((prev) => ({
        presentationSlideIndex: Math.min(8, prev.presentationSlideIndex + 1),
      })),

    prevPresentationSlide: () =>
      set((prev) => ({
        presentationSlideIndex: Math.max(0, prev.presentationSlideIndex - 1),
      })),

    setPresentationTemplate: (template) => set({ presentationTemplate: template }),

    setPresentationVisualOverride: (override) => set({ presentationVisualOverride: override }),
  };
});
