import { BackendMode, EnergyState, WeatherType } from '../types/energy';
import { buildSdgReportText, parseHomeData, serializeHomeData } from './FileFormatCodec';
import { StandaloneSimulationEngine } from './SimulationEngine';

const DEFAULT_API_BASE = 'http://127.0.0.1:8080';

const RETRY_INTERVAL_MS = 3000;

export class EcoPulseApiClient {
  private readonly baseUrl: string;
  private readonly fallbackEngine = new StandaloneSimulationEngine();
  private mode: BackendMode = 'standalone';
  private retryTimer: ReturnType<typeof setInterval> | null = null;
  private probing = false;

  constructor(baseUrl = DEFAULT_API_BASE) {
    this.baseUrl = baseUrl;
  }

  public getMode(): BackendMode {
    return this.mode;
  }

  public async probeAndFetchState(): Promise<EnergyState> {
    const live = await this.tryConnect();
    if (live) return live;
    this.mode = 'standalone';
    return this.fallbackEngine.getState();
  }

  // returns the Java bridge state (loaded from home_data.txt) or null when it does not answer
  public async tryConnect(): Promise<EnergyState | null> {
    try {
      const res = await this.fetchWithTimeout(`${this.baseUrl}/api/state`, { method: 'GET' }, 2500);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as EnergyState;
      this.mode = 'java';
      return { ...data, backendMode: 'java' };
    } catch {
      return null;
    }
  }

  // while Standalone, keep probing every 3 seconds and hand the Java state to onConnected
  public startAutoReconnect(onConnected: (state: EnergyState) => void): void {
    if (this.retryTimer !== null) return;
    this.retryTimer = setInterval(async () => {
      if (this.mode === 'java' || this.probing) return;
      this.probing = true;
      try {
        const live = await this.tryConnect();
        if (live) onConnected(live);
      } finally {
        this.probing = false;
      }
    }, RETRY_INTERVAL_MS);
  }

  private async postOrFallback(
    path: string,
    payload: Record<string, unknown>,
    fallbackFn: () => EnergyState,
  ): Promise<EnergyState> {
    if (this.mode === 'java') {
      try {
        const res = await this.fetchWithTimeout(
          `${this.baseUrl}${path}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          },
          2500,
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as EnergyState;
        return { ...data, backendMode: 'java' };
      } catch {
        this.mode = 'standalone';
      }
    }
    return fallbackFn();
  }

  public stepHour(): Promise<EnergyState> {
    return this.postOrFallback('/api/step', {}, () => this.fallbackEngine.simulateHour());
  }

  public setHour(hour: number): Promise<EnergyState> {
    return this.postOrFallback('/api/hour', { hour }, () => this.fallbackEngine.setHour(hour));
  }

  public toggleAppliance(id: string, active: boolean): Promise<EnergyState> {
    return this.postOrFallback('/api/toggle', { id, active }, () => this.fallbackEngine.toggleAppliance(id, active));
  }

  public setWeather(weather: WeatherType): Promise<EnergyState> {
    return this.postOrFallback('/api/weather', { weather }, () => this.fallbackEngine.setWeather(weather));
  }

  public setBlackout(active: boolean): Promise<EnergyState> {
    return this.postOrFallback('/api/blackout', { active }, () => this.fallbackEngine.triggerBlackout(active));
  }

  public applyEcoMode(): Promise<EnergyState> {
    return this.postOrFallback('/api/eco', {}, () => this.fallbackEngine.applyEcoMode());
  }

  public setReserve(reservePercent: number): Promise<EnergyState> {
    return this.postOrFallback('/api/reserve', { reservePercent }, () =>
      this.fallbackEngine.setReservePercent(reservePercent),
    );
  }

  public addAppliance(name: string, ratedPowerKw: number, critical: boolean): Promise<EnergyState> {
    return this.postOrFallback('/api/appliances/add', { name, ratedPowerKw, critical }, () =>
      this.fallbackEngine.addAppliance(name, ratedPowerKw, critical),
    );
  }

  public triggerOverloadTest(): Promise<EnergyState> {
    return this.postOrFallback('/api/overload-test', {}, () => this.fallbackEngine.triggerOverloadTest());
  }

  public reset(): Promise<EnergyState> {
    return this.postOrFallback('/api/reset', {}, () => this.fallbackEngine.reset());
  }

  public saveHomeData(): Promise<EnergyState> {
    return this.postOrFallback('/api/save', {}, () => {
      const current = this.fallbackEngine.getState();
      const content = serializeHomeData(current);
      try {
        localStorage.setItem('ecopulse-save-v1', content);
      } catch {
        // ignore storage quota errors
      }
      return {
        ...current,
        saveFileContent: content,
        alert: {
          type: 'SUCCESS',
          title: 'Saved home_data.txt',
          message: 'Generated # SMART-HOME-SAVE-V1 snapshot and downloaded home_data.txt.',
          excessLoadKw: 0,
        },
      };
    });
  }

  public loadHomeData(content?: string): Promise<EnergyState> {
    return this.postOrFallback('/api/load', content ? { content } : {}, () => {
      const raw = content ?? localStorage.getItem('ecopulse-save-v1');
      if (!raw) {
        return {
          ...this.fallbackEngine.getState(),
          alert: {
            type: 'INFO',
            title: 'Select a Save File',
            message: 'No standalone browser save cached yet. Upload a home_data.txt file or start the Java backend.',
            excessLoadKw: 0,
          },
        };
      }
      const parsed = parseHomeData(raw);
      return this.fallbackEngine.applyLoadedState(parsed);
    });
  }

  public exportSdgReport(): Promise<EnergyState> {
    return this.postOrFallback('/api/report', {}, () => {
      const current = this.fallbackEngine.getState();
      return {
        ...current,
        reportText: buildSdgReportText(current),
        alert: {
          type: 'SUCCESS',
          title: 'SDG 7 Report Ready',
          message: 'Generated UN SDG 7 clean energy & carbon impact report.',
          excessLoadKw: 0,
        },
      };
    });
  }

  private async fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  }
}

export const apiClient = new EcoPulseApiClient();
