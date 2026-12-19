export type WeatherType = 'SUNNY' | 'CLOUDY' | 'RAINY';
export type ThemeMode = 'light' | 'dark';
export type CameraPresetId = 'overview' | 'solar' | 'battery' | 'interior';
export type BackendMode = 'java' | 'standalone';

export interface SolarState {
  ratedCapacityKw: number;
  efficiency: number;
  active: boolean;
  currentOutputKw: number;
}

export interface BatteryState {
  capacityKwh: number;
  currentChargeKwh: number;
  socPercent: number;
  reservePercent: number;
  maxChargeRateKw: number;
  maxOutputKw: number;
  efficiency: number;
  status: string;
  currentPowerKw: number;
}

export interface GridState {
  available: boolean;
  maxLoadKw: number;
  rateEgpPerKwh: number;
  currentImportKw: number;
  totalGridUsedKwh: number;
}

export interface FlowSnapshot {
  homeLoadKw: number;
  solarProducedKw: number;
  solarToHomeKw: number;
  solarToBatteryKw: number;
  batteryToHomeKw: number;
  gridToHomeKw: number;
  gridToBatteryKw: number;
  curtailedSolarKw: number;
  status: string;
  statusMessage: string;
}

export interface TotalsState {
  solarProducedKwh: number;
  solarToHomeKwh: number;
  solarToBatteryKwh: number;
  batteryToHomeKwh: number;
  gridToHomeKwh: number;
  gridToBatteryKwh: number;
  curtailedSolarKwh: number;
  cleanEnergyDeliveredKwh: number;
  totalHomeEnergyDeliveredKwh: number;
  cleanEnergyPercentage: number;
  totalGridImportedKwh: number;
  gridImportCostEgp: number;
  billBeforeSolarEgp: number;
  totalCostSavedEgp: number;
  projectedMonthlySavingsEgp: number;
  co2PreventedKg: number;
  co2EmittedKg: number;
}

export interface ApplianceState {
  id: string;
  name: string;
  ratedPowerKw: number;
  critical: boolean;
  active: boolean;
  autoDisconnected: boolean;
}

export interface LogEntry {
  timestamp: string;
  severity: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | string;
  title: string;
  message: string;
}

export interface EnergyAlert {
  type: 'OVERLOAD' | 'BATTERY_DEPLETED' | 'LOAD_SHEDDING' | 'BLACKOUT' | 'INFO' | 'SUCCESS' | string;
  title: string;
  message: string;
  excessLoadKw: number;
}

export interface EnergyState {
  backendMode: BackendMode;
  dayNumber: number;
  currentHour: number;
  totalSimulatedHours: number;
  weather: WeatherType;
  blackoutMode: boolean;
  status: string;
  co2FactorKgPerKwh: number;
  solar: SolarState;
  battery: BatteryState;
  grid: GridState;
  flow: FlowSnapshot;
  totals: TotalsState;
  appliances: ApplianceState[];
  eventLog: LogEntry[];
  alert: EnergyAlert | null;
  shedApplianceIds: string[];
  reportText?: string;
  saveFileContent?: string;
}
