import {
  ApplianceState,
  EnergyAlert,
  EnergyState,
  FlowSnapshot,
  LogEntry,
  WeatherType,
} from '../types/energy';

const EPSILON = 1e-9;

export const WEATHER_MULTIPLIERS: Record<WeatherType, number> = {
  SUNNY: 1.0,
  CLOUDY: 0.45,
  RAINY: 0.15,
};

export function createDefaultAppliances(): ApplianceState[] {
  return [
    { id: 'APP-REF', name: 'Refrigerator', ratedPowerKw: 0.18, critical: true, active: true, autoDisconnected: false },
    { id: 'APP-LGT', name: 'Lighting', ratedPowerKw: 0.15, critical: true, active: true, autoDisconnected: false },
    { id: 'APP-WIF', name: 'Wi-Fi Router', ratedPowerKw: 0.02, critical: true, active: true, autoDisconnected: false },
    { id: 'APP-TV', name: 'Television', ratedPowerKw: 0.10, critical: false, active: true, autoDisconnected: false },
    { id: 'APP-AC', name: 'Air Conditioner', ratedPowerKw: 1.50, critical: false, active: true, autoDisconnected: false },
    { id: 'APP-WH', name: 'Water Heater', ratedPowerKw: 2.00, critical: false, active: false, autoDisconnected: false },
    { id: 'APP-WM', name: 'Washing Machine', ratedPowerKw: 0.50, critical: false, active: false, autoDisconnected: false },
    { id: 'APP-MW', name: 'Microwave', ratedPowerKw: 1.20, critical: false, active: false, autoDisconnected: false },
  ];
}

export function previewSolarKw(
  hour: number,
  weather: WeatherType,
  ratedCapacityKw = 4.0,
  efficiency = 0.85,
  active = true,
): number {
  if (!active || hour < 6 || hour >= 18) {
    return 0;
  }
  const curve = Math.sin((Math.PI * (hour - 5.5)) / 13.0);
  const raw = ratedCapacityKw * efficiency * curve * WEATHER_MULTIPLIERS[weather];
  return Math.max(0, Math.min(raw, ratedCapacityKw));
}

export function previewContinuousSolarKw(
  continuousHour: number,
  weather: WeatherType,
  ratedCapacityKw = 4.0,
  efficiency = 0.85,
  active = true,
): number {
  if (!active || continuousHour < 5.5 || continuousHour > 18.5) {
    return 0;
  }
  const curve = Math.sin((Math.PI * (continuousHour - 5.5)) / 13.0);
  const raw = ratedCapacityKw * efficiency * Math.max(0, curve) * WEATHER_MULTIPLIERS[weather];
  return Math.max(0, Math.min(raw, ratedCapacityKw));
}

interface InternalFlow {
  solarToHome: number;
  solarToBattery: number;
  batteryToHome: number;
  gridToHome: number;
  gridToBattery: number;
  curtailedSolar: number;
  overloadExcess: number;
  status: string;
}

export class StandaloneSimulationEngine {
  private dayNumber = 1;
  private currentHour = 12;
  private totalSimulatedHours = 0;
  private weather: WeatherType = 'SUNNY';
  private blackoutMode = false;
  private status = 'NORMAL';
  private co2FactorKgPerKwh = 0.5;

  private solarRatedKw = 4.0;
  private solarEfficiency = 0.85;
  private solarActive = true;

  private batCapacityKwh = 8.0;
  private batChargeKwh = 6.4; // 80% initial SOC
  private batReservePct = 40.0;
  private batMaxOutputKw = 3.0;
  private batMaxChargeRateKw = 2.0;
  private batEfficiency = 0.95;
  private batStatus = 'IDLE';
  private batCurrentPowerKw = 0.0;

  private gridMaxLoadKw = 8.0;
  private gridRateEgp = 2.0;
  private gridAvailable = true;
  private gridCurrentImportKw = 0.0;
  private gridTotalUsedKwh = 0.0;

  private totalSolarProducedKwh = 0;
  private totalSolarToHomeKwh = 0;
  private totalSolarToBatteryKwh = 0;
  private totalBatteryToHomeKwh = 0;
  private totalGridToHomeKwh = 0;
  private totalGridToBatteryKwh = 0;
  private totalCurtailedSolarKwh = 0;

  private appliances: ApplianceState[] = createDefaultAppliances();
  private eventLog: LogEntry[] = [];
  private customCounter = 100;

  constructor() {
    this.log('INFO', 'Standalone Mode Ready', 'Initialized 4.0 kWp solar, 8.0 kWh LFP battery (80% SOC), and 8.0 kW grid.');
  }

  public getState(alert: EnergyAlert | null = null, shedApplianceIds: string[] = []): EnergyState {
    const solarKw = previewSolarKw(this.currentHour, this.weather, this.solarRatedKw, this.solarEfficiency, this.solarActive);
    const homeLoadKw = this.getTotalLoadKw();
    const gridOnline = !this.blackoutMode && this.gridAvailable;
    const f = this.calculateFlow(homeLoadKw, solarKw, gridOnline);
    const previewStatus = !gridOnline && (this.status === 'TOTAL_SHUTDOWN' || this.status === 'LOAD_SHEDDING')
      ? this.status
      : f.status;

    const flow: FlowSnapshot = {
      homeLoadKw,
      solarProducedKw: solarKw,
      solarToHomeKw: f.solarToHome,
      solarToBatteryKw: f.solarToBattery,
      batteryToHomeKw: f.batteryToHome,
      gridToHomeKw: f.gridToHome,
      gridToBatteryKw: f.gridToBattery,
      curtailedSolarKw: f.curtailedSolar,
      status: previewStatus,
      statusMessage: `Solar ${(f.solarToHome + f.solarToBattery).toFixed(2)} kW | Battery ${f.batteryToHome.toFixed(2)} kW | Grid ${(f.gridToHome + f.gridToBattery).toFixed(2)} kW | Home ${homeLoadKw.toFixed(2)} kW`,
    };

    const cleanDelivered = this.totalSolarToHomeKwh + this.totalBatteryToHomeKwh;
    const totalHomeDelivered = cleanDelivered + this.totalGridToHomeKwh;
    const cleanShare = totalHomeDelivered <= EPSILON ? 0 : (cleanDelivered / totalHomeDelivered) * 100;
    const totalGridImported = this.totalGridToHomeKwh + this.totalGridToBatteryKwh;

    return {
      backendMode: 'standalone',
      dayNumber: this.dayNumber,
      currentHour: this.currentHour,
      totalSimulatedHours: this.totalSimulatedHours,
      weather: this.weather,
      blackoutMode: this.blackoutMode,
      status: previewStatus,
      co2FactorKgPerKwh: this.co2FactorKgPerKwh,
      solar: {
        ratedCapacityKw: this.solarRatedKw,
        efficiency: this.solarEfficiency,
        active: this.solarActive,
        currentOutputKw: solarKw,
      },
      battery: {
        capacityKwh: this.batCapacityKwh,
        currentChargeKwh: this.batChargeKwh,
        socPercent: this.getSocPercent(),
        reservePercent: this.batReservePct,
        maxChargeRateKw: this.batMaxChargeRateKw,
        maxOutputKw: this.batMaxOutputKw,
        efficiency: this.batEfficiency,
        status: this.batStatus,
        currentPowerKw: this.batCurrentPowerKw,
      },
      grid: {
        available: this.gridAvailable,
        maxLoadKw: this.gridMaxLoadKw,
        rateEgpPerKwh: this.gridRateEgp,
        currentImportKw: this.gridCurrentImportKw,
        totalGridUsedKwh: this.gridTotalUsedKwh,
      },
      flow,
      totals: {
        solarProducedKwh: this.totalSolarProducedKwh,
        solarToHomeKwh: this.totalSolarToHomeKwh,
        solarToBatteryKwh: this.totalSolarToBatteryKwh,
        batteryToHomeKwh: this.totalBatteryToHomeKwh,
        gridToHomeKwh: this.totalGridToHomeKwh,
        gridToBatteryKwh: this.totalGridToBatteryKwh,
        curtailedSolarKwh: this.totalCurtailedSolarKwh,
        cleanEnergyDeliveredKwh: cleanDelivered,
        totalHomeEnergyDeliveredKwh: totalHomeDelivered,
        cleanEnergyPercentage: cleanShare,
        totalGridImportedKwh: totalGridImported,
        gridImportCostEgp: totalGridImported * this.gridRateEgp,
        billBeforeSolarEgp: totalHomeDelivered * this.gridRateEgp,
        totalCostSavedEgp: cleanDelivered * this.gridRateEgp,
        projectedMonthlySavingsEgp:
          this.totalSimulatedHours <= 0 ? 0 : ((cleanDelivered * this.gridRateEgp) / this.totalSimulatedHours) * 24 * 30,
        co2PreventedKg: cleanDelivered * this.co2FactorKgPerKwh,
        co2EmittedKg: totalGridImported * this.co2FactorKgPerKwh,
      },
      appliances: this.appliances.map((a) => ({ ...a })),
      eventLog: [...this.eventLog].reverse().slice(0, 25),
      alert,
      shedApplianceIds,
    };
  }

  public setHour(hour: number): EnergyState {
    this.currentHour = Math.max(0, Math.min(23, Math.floor(hour)));
    return this.getState();
  }

  public setWeather(weather: WeatherType): EnergyState {
    this.weather = weather;
    this.log('INFO', 'Weather Updated', `Solar irradiance set to ${weather} (${Math.round(WEATHER_MULTIPLIERS[weather] * 100)}%).`);
    return this.getState();
  }

  public setReservePercent(pct: number): EnergyState {
    this.batReservePct = Math.max(10, Math.min(80, Math.round(pct)));
    return this.getState();
  }

  public toggleAppliance(id: string, on: boolean): EnergyState {
    const app = this.appliances.find((a) => a.id === id);
    if (!app) {
      return this.getState();
    }
    if (!on) {
      app.active = false;
      app.autoDisconnected = false;
      this.log('INFO', 'Appliance Turned Off', `${app.name} (${app.ratedPowerKw.toFixed(2)} kW) turned OFF.`);
      return this.getState();
    }
    if (app.active) {
      app.autoDisconnected = false;
      return this.getState();
    }
    const candidateLoad = this.getTotalLoadKw() + app.ratedPowerKw;
    const gridOnline = !this.blackoutMode && this.gridAvailable;
    const solarKw = previewSolarKw(this.currentHour, this.weather, this.solarRatedKw, this.solarEfficiency, this.solarActive);
    const f = this.calculateFlow(candidateLoad, solarKw, gridOnline);
    if (f.overloadExcess > EPSILON) {
      const msg = `Cannot enable ${app.name}: total load ${candidateLoad.toFixed(2)} kW exceeds capacity by ${f.overloadExcess.toFixed(2)} kW.`;
      this.log('ERROR', 'Overload Prevented', msg);
      return this.getState({ type: 'OVERLOAD', title: 'OverloadException', message: msg, excessLoadKw: f.overloadExcess });
    }
    app.active = true;
    app.autoDisconnected = false;
    this.log('INFO', 'Appliance Turned On', `${app.name} (${app.ratedPowerKw.toFixed(2)} kW) turned ON.`);
    return this.getState();
  }

  public addAppliance(name: string, ratedPowerKw: number, critical: boolean): EnergyState {
    const cleanName = name.trim();
    if (!cleanName || !(ratedPowerKw > 0 && ratedPowerKw <= 1000)) {
      return this.getState();
    }
    let candidate = `APP-${++this.customCounter}`;
    while (this.appliances.some((a) => a.id === candidate)) {
      candidate = `APP-${++this.customCounter}`;
    }
    this.appliances.push({
      id: candidate,
      name: cleanName,
      ratedPowerKw,
      critical,
      active: false,
      autoDisconnected: false,
    });
    this.log('SUCCESS', 'Appliance Added', `Added ${cleanName} (${ratedPowerKw.toFixed(2)} kW, ${critical ? 'Critical' : 'Non-Critical'}).`);
    return this.getState();
  }

  public applyEcoMode(): EnergyState {
    const activeNonCrit = this.appliances
      .filter((a) => a.active && !a.critical)
      .sort((a, b) => a.ratedPowerKw - b.ratedPowerKw);
    if (activeNonCrit.length === 0) {
      return this.getState({ type: 'INFO', title: 'Smart Eco Mode', message: 'No active non-critical appliances to shed.', excessLoadKw: 0 });
    }
    const heaviest = activeNonCrit[activeNonCrit.length - 1];
    heaviest.active = false;
    heaviest.autoDisconnected = true;
    const msg = `Turned OFF heaviest non-critical appliance: ${heaviest.name} (${heaviest.ratedPowerKw.toFixed(2)} kW).`;
    this.log('SUCCESS', 'Smart Eco Mode', msg);
    return this.getState({ type: 'INFO', title: 'Smart Eco Mode Applied', message: msg, excessLoadKw: 0 }, [heaviest.id]);
  }

  public triggerBlackout(active: boolean): EnergyState {
    if (active) {
      this.blackoutMode = true;
      this.gridAvailable = false;
      this.gridCurrentImportKw = 0;
      const shedIds: string[] = [];
      const shedNames: string[] = [];
      for (const a of this.appliances) {
        if (!a.critical && a.active) {
          a.active = false;
          a.autoDisconnected = true;
          shedIds.push(a.id);
          shedNames.push(a.name);
        }
      }
      const solarKw = previewSolarKw(this.currentHour, this.weather, this.solarRatedKw, this.solarEfficiency, this.solarActive);
      const offGridCap = solarKw + this.getDeliverableKwh(true);
      if (this.getTotalLoadKw() > offGridCap + EPSILON) {
        const extra = this.shedExcessLoads(offGridCap);
        shedIds.push(...extra.ids);
        shedNames.push(...extra.names);
      }
      this.status = offGridCap <= EPSILON ? 'TOTAL_SHUTDOWN' : shedNames.length > 0 ? 'LOAD_SHEDDING' : 'BLACKOUT_ACTIVE';
      const msg = shedNames.length
        ? `Utility grid disconnected. Auto-shed non-criticals: ${shedNames.join(', ')}. Emergency battery reserve unlocked.`
        : 'Utility grid disconnected. Running on solar + emergency battery backup.';
      this.log('WARNING', 'Grid Blackout Triggered', msg);
      return this.getState({ type: 'BLACKOUT', title: 'Grid Blackout Active', message: msg, excessLoadKw: 0 }, shedIds);
    }

    this.blackoutMode = false;
    this.gridAvailable = true;
    this.status = 'NORMAL';
    this.log('SUCCESS', 'Grid Power Restored', 'Utility grid restored. Previously auto-shed appliances remain OFF for safety.');
    return this.getState({ type: 'INFO', title: 'Grid Power Restored', message: 'Utility grid is back online.', excessLoadKw: 0 });
  }

  public triggerOverloadTest(): EnergyState {
    for (const a of this.appliances) {
      if (!a.critical && !a.active) {
        a.active = true;
        a.autoDisconnected = false;
      }
    }
    const currentLoad = this.getTotalLoadKw();
    const surgeDemand = Math.max(this.gridMaxLoadKw + 1.4, currentLoad + 3.8);
    const excess = Math.max(0.1, surgeDemand - this.gridMaxLoadKw);

    const activeNonCrit = this.appliances
      .filter((a) => a.active && !a.critical)
      .sort((a, b) => b.ratedPowerKw - a.ratedPowerKw);

    const shedIds: string[] = [];
    const shedNames: string[] = [];
    for (const target of activeNonCrit) {
      target.active = false;
      target.autoDisconnected = true;
      shedIds.push(target.id);
      shedNames.push(target.name);
    }

    const msg =
      `Requested grid import (${surgeDemand.toFixed(2)} kW) exceeds meter limit (${this.gridMaxLoadKw.toFixed(2)} kW) by ${excess.toFixed(2)} kW. ` +
      (shedNames.length > 0
        ? `Shed Non-Critical devices: ${shedNames.join(', ')}. Critical appliances protected.`
        : 'All critical appliances kept online.');

    this.log('ERROR', 'OverloadException — Load Shedding', msg);
    return this.getState(
      { type: 'OVERLOAD', title: 'OverloadException — Non-Critical Loads Shed', message: msg, excessLoadKw: excess },
      shedIds,
    );
  }

  public simulateHour(): EnergyState {
    const gridOnline = !this.blackoutMode && this.gridAvailable;
    const solarKw = previewSolarKw(this.currentHour, this.weather, this.solarRatedKw, this.solarEfficiency, this.solarActive);
    const emergencyBat = this.getDeliverableKwh(true);

    if (!gridOnline && solarKw <= EPSILON && emergencyBat <= EPSILON) {
      const shedIds: string[] = [];
      for (const a of this.appliances) {
        if (a.active) {
          a.active = false;
          a.autoDisconnected = true;
          shedIds.push(a.id);
        }
      }
      this.batStatus = 'DEPLETED';
      this.batCurrentPowerKw = 0;
      this.gridCurrentImportKw = 0;
      this.status = 'TOTAL_SHUTDOWN';
      const msg = 'Total Shutdown: Grid offline, zero solar, and battery depleted.';
      this.log('ERROR', 'Total Shutdown — Battery Depleted', msg);
      this.advanceClock();
      return this.getState({ type: 'BATTERY_DEPLETED', title: 'Total Shutdown — Battery Depleted', message: msg, excessLoadKw: 0 }, shedIds);
    }

    let shedIds: string[] = [];
    let shedNames: string[] = [];
    if (!gridOnline) {
      const offGridCap = solarKw + emergencyBat;
      if (this.getTotalLoadKw() > offGridCap + EPSILON) {
        const res = this.shedExcessLoads(offGridCap);
        shedIds = res.ids;
        shedNames = res.names;
      }
    }

    const homeLoadKw = this.getTotalLoadKw();
    const f = this.calculateFlow(homeLoadKw, solarKw, gridOnline);

    const actualSolarToBat = f.solarToBattery > EPSILON ? this.chargeBattery(f.solarToBattery) : 0;
    const actualGridToBat = f.solarToBattery <= EPSILON && f.gridToBattery > EPSILON ? this.chargeBattery(f.gridToBattery) : 0;
    const actualBatToHome =
      f.solarToBattery <= EPSILON && f.gridToBattery <= EPSILON && f.batteryToHome > EPSILON
        ? this.dischargeBattery(f.batteryToHome, !gridOnline)
        : 0;
    if (actualSolarToBat <= EPSILON && actualGridToBat <= EPSILON && actualBatToHome <= EPSILON) {
      this.markBatteryIdle(!gridOnline);
    }

    const totalGridImport = f.gridToHome + actualGridToBat;
    if (gridOnline && totalGridImport > EPSILON) {
      this.gridCurrentImportKw = Math.min(totalGridImport, this.gridMaxLoadKw);
      this.gridTotalUsedKwh += this.gridCurrentImportKw;
    } else {
      this.gridCurrentImportKw = 0;
    }

    const curtailed = Math.max(0, solarKw - f.solarToHome - actualSolarToBat);
    this.totalSolarProducedKwh += solarKw;
    this.totalSolarToHomeKwh += f.solarToHome;
    this.totalSolarToBatteryKwh += actualSolarToBat;
    this.totalBatteryToHomeKwh += actualBatToHome;
    this.totalGridToHomeKwh += f.gridToHome;
    this.totalGridToBatteryKwh += actualGridToBat;
    this.totalCurtailedSolarKwh += curtailed;

    this.status = shedNames.length > 0 ? 'LOAD_SHEDDING' : f.status;
    this.advanceClock();

    let alert: EnergyAlert | null = null;
    if (shedNames.length > 0) {
      alert = {
        type: 'LOAD_SHEDDING',
        title: 'Automatic Load Shedding',
        message: `Shed non-critical loads: ${shedNames.join(', ')}`,
        excessLoadKw: 0,
      };
    } else if (gridOnline && f.overloadExcess > EPSILON) {
      alert = {
        type: 'OVERLOAD',
        title: 'Grid Meter Overload',
        message: `Grid demand exceeds ${this.gridMaxLoadKw.toFixed(2)} kW limit by ${f.overloadExcess.toFixed(2)} kW.`,
        excessLoadKw: f.overloadExcess,
      };
    }
    return this.getState(alert, shedIds);
  }

  public reset(): EnergyState {
    this.dayNumber = 1;
    this.currentHour = 12;
    this.totalSimulatedHours = 0;
    this.weather = 'SUNNY';
    this.blackoutMode = false;
    this.status = 'NORMAL';
    this.solarActive = true;
    this.batChargeKwh = this.batCapacityKwh * 0.8;
    this.batStatus = 'IDLE';
    this.batCurrentPowerKw = 0;
    this.gridAvailable = true;
    this.gridCurrentImportKw = 0;
    this.gridTotalUsedKwh = 0;
    this.totalSolarProducedKwh = 0;
    this.totalSolarToHomeKwh = 0;
    this.totalSolarToBatteryKwh = 0;
    this.totalBatteryToHomeKwh = 0;
    this.totalGridToHomeKwh = 0;
    this.totalGridToBatteryKwh = 0;
    this.totalCurtailedSolarKwh = 0;
    this.appliances = createDefaultAppliances();
    this.eventLog = [];
    this.log('INFO', 'Simulation Reset', 'System restored to Day 1, 12:00, 80% battery SOC.');
    return this.getState();
  }

  public applyLoadedState(parsed: Partial<EnergyState>): EnergyState {
    if (parsed.solar) {
      this.solarRatedKw = parsed.solar.ratedCapacityKw;
      this.solarEfficiency = parsed.solar.efficiency;
      this.solarActive = parsed.solar.active;
    }
    if (parsed.battery) {
      this.batCapacityKwh = parsed.battery.capacityKwh;
      this.batChargeKwh = parsed.battery.currentChargeKwh;
      this.batReservePct = parsed.battery.reservePercent;
      this.batMaxOutputKw = parsed.battery.maxOutputKw;
      this.batMaxChargeRateKw = parsed.battery.maxChargeRateKw;
      this.batEfficiency = parsed.battery.efficiency;
    }
    if (parsed.grid) {
      this.gridMaxLoadKw = parsed.grid.maxLoadKw;
      this.gridRateEgp = parsed.grid.rateEgpPerKwh;
      this.gridTotalUsedKwh = parsed.grid.totalGridUsedKwh;
    }
    if (typeof parsed.currentHour === 'number') this.currentHour = parsed.currentHour;
    if (typeof parsed.dayNumber === 'number') this.dayNumber = parsed.dayNumber;
    if (typeof parsed.totalSimulatedHours === 'number') this.totalSimulatedHours = parsed.totalSimulatedHours;
    if (parsed.weather) this.weather = parsed.weather;
    if (typeof parsed.blackoutMode === 'boolean') {
      this.blackoutMode = parsed.blackoutMode;
      this.gridAvailable = !parsed.blackoutMode;
    }
    if (typeof parsed.co2FactorKgPerKwh === 'number') this.co2FactorKgPerKwh = parsed.co2FactorKgPerKwh;
    if (parsed.totals) {
      this.totalSolarProducedKwh = parsed.totals.solarProducedKwh;
      this.totalSolarToHomeKwh = parsed.totals.solarToHomeKwh;
      this.totalSolarToBatteryKwh = parsed.totals.solarToBatteryKwh;
      this.totalBatteryToHomeKwh = parsed.totals.batteryToHomeKwh;
      this.totalGridToHomeKwh = parsed.totals.gridToHomeKwh;
      this.totalGridToBatteryKwh = parsed.totals.gridToBatteryKwh;
      this.totalCurtailedSolarKwh = parsed.totals.curtailedSolarKwh;
    }
    if (parsed.appliances && parsed.appliances.length > 0) {
      this.appliances = parsed.appliances.map((a) => ({ ...a }));
    }
    this.markBatteryIdle(this.blackoutMode);
    this.log('SUCCESS', 'State Restored', 'Loaded # SMART-HOME-SAVE-V1 snapshot.');
    return this.getState({ type: 'SUCCESS', title: 'Configuration Loaded', message: 'Restored saved SmartHome state.', excessLoadKw: 0 });
  }

  private getTotalLoadKw(): number {
    return this.appliances.reduce((sum, a) => sum + (a.active ? a.ratedPowerKw : 0), 0);
  }

  private getSocPercent(): number {
    if (this.batCapacityKwh <= 0) return 0;
    return Math.max(0, Math.min(100, (this.batChargeKwh / this.batCapacityKwh) * 100));
  }

  private getReserveFloorKwh(): number {
    return this.batCapacityKwh * (this.batReservePct / 100);
  }

  private getDeliverableKwh(emergency: boolean): number {
    const floor = emergency ? 0 : this.getReserveFloorKwh();
    const usable = Math.max(0, this.batChargeKwh - floor);
    return Math.min(this.batMaxOutputKw, usable * this.batEfficiency);
  }

  private getChargeHeadroomKwh(): number {
    const remaining = Math.max(0, this.batCapacityKwh - this.batChargeKwh);
    return Math.min(this.batMaxChargeRateKw, remaining / this.batEfficiency);
  }

  private getNeededToReserveKwh(): number {
    const deficit = Math.max(0, this.getReserveFloorKwh() - this.batChargeKwh);
    return deficit / this.batEfficiency;
  }

  private chargeBattery(inputKwh: number): number {
    const remaining = Math.max(0, this.batCapacityKwh - this.batChargeKwh);
    if (remaining <= EPSILON || inputKwh <= EPSILON) {
      this.batCurrentPowerKw = 0;
      if (this.batChargeKwh >= this.batCapacityKwh - EPSILON) this.batStatus = 'FULL_STANDBY';
      return 0;
    }
    const maxAcc = Math.min(this.batMaxChargeRateKw, remaining / this.batEfficiency);
    const accepted = Math.min(inputKwh, maxAcc);
    const stored = Math.min(remaining, accepted * this.batEfficiency);
    this.batChargeKwh = Math.min(this.batCapacityKwh, this.batChargeKwh + stored);
    this.batCurrentPowerKw = accepted;
    this.batStatus = this.batChargeKwh >= this.batCapacityKwh - EPSILON ? 'FULL_STANDBY' : 'CHARGING';
    return accepted;
  }

  private dischargeBattery(requestedKwh: number, emergency: boolean): number {
    const floor = emergency ? 0 : this.getReserveFloorKwh();
    const usable = Math.max(0, this.batChargeKwh - floor);
    const maxDel = Math.min(this.batMaxOutputKw, usable * this.batEfficiency);
    if (maxDel <= EPSILON || requestedKwh <= EPSILON) {
      this.batCurrentPowerKw = 0;
      return 0;
    }
    const delivered = Math.min(requestedKwh, maxDel);
    const drawn = Math.min(usable, delivered / this.batEfficiency);
    this.batChargeKwh = Math.max(0, this.batChargeKwh - drawn);
    this.batCurrentPowerKw = delivered;
    if (this.batChargeKwh <= EPSILON) this.batStatus = 'DEPLETED';
    else if (!emergency && this.batChargeKwh <= this.getReserveFloorKwh() + EPSILON) this.batStatus = 'RESERVE_LIMIT';
    else this.batStatus = 'DISCHARGING';
    return delivered;
  }

  private markBatteryIdle(blackout: boolean): void {
    this.batCurrentPowerKw = 0;
    if (this.batChargeKwh <= EPSILON) this.batStatus = 'DEPLETED';
    else if (this.batChargeKwh >= this.batCapacityKwh - EPSILON) this.batStatus = 'FULL_STANDBY';
    else if (!blackout && this.batChargeKwh <= this.getReserveFloorKwh() + EPSILON) this.batStatus = 'RESERVE_LIMIT';
    else this.batStatus = 'IDLE';
  }

  private calculateFlow(homeLoadKw: number, solarKw: number, gridOnline: boolean): InternalFlow {
    const r: InternalFlow = {
      solarToHome: 0,
      solarToBattery: 0,
      batteryToHome: 0,
      gridToHome: 0,
      gridToBattery: 0,
      curtailedSolar: 0,
      overloadExcess: 0,
      status: 'NORMAL',
    };
    const headroom = this.getChargeHeadroomKwh();
    const socPct = this.getSocPercent();

    if (!gridOnline) {
      r.solarToHome = Math.min(homeLoadKw, solarKw);
      const remDemand = Math.max(0, homeLoadKw - r.solarToHome);
      const emergencyBat = this.getDeliverableKwh(true);
      r.batteryToHome = Math.min(remDemand, emergencyBat);
      const solarRem = Math.max(0, solarKw - r.solarToHome);
      if (r.batteryToHome <= EPSILON && solarRem > EPSILON) {
        r.solarToBattery = Math.min(solarRem, headroom);
      }
      r.curtailedSolar = Math.max(0, solarRem - r.solarToBattery);
      r.overloadExcess = Math.max(0, homeLoadKw - r.solarToHome - r.batteryToHome);
      r.status = solarKw <= EPSILON && emergencyBat <= EPSILON ? 'TOTAL_SHUTDOWN' : 'BLACKOUT_ACTIVE';
    } else if (solarKw > EPSILON) {
      r.solarToHome = Math.min(homeLoadKw, solarKw);
      const solarRem = Math.max(0, solarKw - r.solarToHome);
      r.solarToBattery = Math.min(solarRem, headroom);
      r.curtailedSolar = Math.max(0, solarRem - r.solarToBattery);

      const deficit = Math.max(0, homeLoadKw - r.solarToHome);
      r.gridToHome = Math.min(deficit, this.gridMaxLoadKw);
      r.overloadExcess = Math.max(0, deficit - r.gridToHome);

      const projected = this.batChargeKwh + r.solarToBattery * this.batEfficiency;
      r.status = r.curtailedSolar > EPSILON && projected >= this.batCapacityKwh - 1e-6 ? 'BATTERY_FULL_STANDBY' : 'NORMAL';
    } else {
      if (socPct > this.batReservePct + EPSILON) {
        r.batteryToHome = Math.min(homeLoadKw, this.getDeliverableKwh(false));
        const deficit = Math.max(0, homeLoadKw - r.batteryToHome);
        r.gridToHome = Math.min(deficit, this.gridMaxLoadKw);
        r.overloadExcess = Math.max(0, deficit - r.gridToHome);
        const projected = this.batChargeKwh - r.batteryToHome / this.batEfficiency;
        r.status = deficit > EPSILON && projected <= this.getReserveFloorKwh() + 1e-6 ? 'BATTERY_RESERVE_PROTECTED' : 'NORMAL';
      } else {
        r.gridToHome = Math.min(homeLoadKw, this.gridMaxLoadKw);
        r.overloadExcess = Math.max(0, homeLoadKw - r.gridToHome);
        if (socPct < this.batReservePct - EPSILON && r.overloadExcess <= EPSILON) {
          const meterHeadroom = Math.max(0, this.gridMaxLoadKw - r.gridToHome);
          r.gridToBattery = Math.min(this.getNeededToReserveKwh(), Math.min(headroom, meterHeadroom));
        }
        r.status = r.gridToBattery > EPSILON ? 'EMERGENCY_GRID_RECHARGE' : 'BATTERY_RESERVE_PROTECTED';
      }
    }
    return r;
  }

  private shedExcessLoads(limitKw: number): { ids: string[]; names: string[] } {
    const ids: string[] = [];
    const names: string[] = [];
    while (this.getTotalLoadKw() > limitKw + EPSILON) {
      const nonCrit = this.appliances.filter((a) => a.active && !a.critical);
      const allActive = this.appliances.filter((a) => a.active);
      if (allActive.length === 0) break;
      const pool = (nonCrit.length > 0 ? nonCrit : allActive).sort((a, b) => a.ratedPowerKw - b.ratedPowerKw);
      const heaviest = pool[pool.length - 1];
      heaviest.active = false;
      heaviest.autoDisconnected = true;
      ids.push(heaviest.id);
      names.push(heaviest.name);
      this.log('WARNING', 'Automatic Load Shedding', `Shed ${heaviest.name} (${heaviest.ratedPowerKw.toFixed(2)} kW) within ${limitKw.toFixed(2)} kW limit.`);
    }
    return { ids, names };
  }

  private advanceClock(): void {
    this.currentHour = (this.currentHour + 1) % 24;
    if (this.currentHour === 0) {
      this.dayNumber++;
    }
    this.totalSimulatedHours++;
  }

  private log(severity: LogEntry['severity'], title: string, message: string): void {
    const ts = `Day ${this.dayNumber} ${String(this.currentHour).padStart(2, '0')}:00`;
    this.eventLog.push({ timestamp: ts, severity, title, message });
  }
}
