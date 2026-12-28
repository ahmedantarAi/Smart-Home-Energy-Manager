import { ApplianceState, EnergyState, WeatherType } from '../types/energy';

export const SAVE_HEADER = '# SMART-HOME-SAVE-V1';

export function serializeHomeData(state: EnergyState): string {
  const lines: string[] = [
    SAVE_HEADER,
    `solarCap=${state.solar.ratedCapacityKw}`,
    `solarEff=${state.solar.efficiency}`,
    `solarActive=${state.solar.active}`,
    `batCap=${state.battery.capacityKwh}`,
    `batCharge=${state.battery.currentChargeKwh}`,
    `batReserve=${state.battery.reservePercent}`,
    `batMaxOut=${state.battery.maxOutputKw}`,
    `batMaxChg=${state.battery.maxChargeRateKw}`,
    `batEff=${state.battery.efficiency}`,
    `batActive=true`,
    `gridMax=${state.grid.maxLoadKw}`,
    `gridPrice=${state.grid.rateEgpPerKwh}`,
    `gridUsed=${state.grid.totalGridUsedKwh}`,
    `hour=${state.currentHour}`,
    `day=${state.dayNumber}`,
    `totalHours=${state.totalSimulatedHours}`,
    `weather=${state.weather}`,
    `blackout=${state.blackoutMode}`,
    `co2Factor=${state.co2FactorKgPerKwh}`,
    `totalSolarProduced=${state.totals.solarProducedKwh}`,
    `totalSolarToHome=${state.totals.solarToHomeKwh}`,
    `totalSolarToBat=${state.totals.solarToBatteryKwh}`,
    `totalBatToHome=${state.totals.batteryToHomeKwh}`,
    `totalGridToHome=${state.totals.gridToHomeKwh}`,
    `totalGridToBat=${state.totals.gridToBatteryKwh}`,
    `totalCurtailed=${state.totals.curtailedSolarKwh}`,
  ];

  for (const a of state.appliances) {
    const type = a.critical ? 'CRITICAL' : 'NON_CRITICAL';
    const cleanName = a.name.replace(/\|/g, ' ').replace(/\n/g, ' ');
    lines.push(
      `APPLIANCE|${type}|${a.id}|${cleanName}|${a.ratedPowerKw.toFixed(2)}|${a.active}|${a.autoDisconnected}`,
    );
  }
  return lines.join('\n') + '\n';
}

export function parseHomeData(rawText: string): Partial<EnergyState> {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim());
  if (!lines[0] || lines[0] !== SAVE_HEADER) {
    throw new Error(`Invalid save file: missing '${SAVE_HEADER}' header.`);
  }

  const kv: Record<string, string> = {};
  const appliances: ApplianceState[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('APPLIANCE|')) {
      const p = line.split('|');
      if (p.length < 6) throw new Error(`Malformed appliance line: ${line}`);
      const kw = Number(p[4]);
      appliances.push({
        id: p[2].trim(),
        name: p[3].trim(),
        ratedPowerKw: Number.isFinite(kw) && kw >= 0 ? kw : 0,
        critical: p[1].trim() === 'CRITICAL',
        active: p[5].trim() === 'true',
        autoDisconnected: p.length >= 7 ? p[6].trim() === 'true' : false,
      });
    } else {
      const eq = line.indexOf('=');
      if (eq > 0) {
        kv[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
      }
    }
  }

  const num = (k1: string, k2: string, fallback: number): number => {
    const raw = kv[k1] ?? kv[k2];
    if (raw === undefined) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  };

  const weatherRaw = (kv.weather ?? kv.WEATHER ?? 'SUNNY').toUpperCase();
  const weather: WeatherType =
    weatherRaw === 'CLOUDY' || weatherRaw === 'RAINY' ? weatherRaw : 'SUNNY';

  const rawBatCap = num('batCap', 'BATTERY_CAPACITY_KWH', 8.0);
  const batCap = Number.isFinite(rawBatCap) && rawBatCap > 0 ? rawBatCap : 8.0;
  const fallbackBatCharge = batCap * (num('BATTERY_SOC_PERCENT', 'batSoc', 80.0) / 100);
  const rawBatCharge = kv.batCharge !== undefined ? Number(kv.batCharge) : fallbackBatCharge;
  const batCharge = Number.isFinite(rawBatCharge)
    ? Math.max(0, Math.min(batCap, rawBatCharge))
    : Math.max(0, Math.min(batCap, fallbackBatCharge));

  return {
    currentHour: Math.max(0, Math.min(23, Math.round(num('hour', 'CURRENT_HOUR', 12)))),
    dayNumber: Math.max(1, Math.round(num('day', 'DAY', 1))),
    totalSimulatedHours: Math.max(0, Math.round(num('totalHours', 'TOTAL_HOURS', 0))),
    weather,
    blackoutMode: kv.blackout === 'true',
    co2FactorKgPerKwh: num('co2Factor', 'CO2_FACTOR', 0.5),
    solar: {
      ratedCapacityKw: num('solarCap', 'SOLAR_RATED_KW', 4.0),
      efficiency: num('solarEff', 'SOLAR_EFFICIENCY', 0.85),
      active: kv.solarActive !== 'false',
      currentOutputKw: 0,
    },
    battery: {
      capacityKwh: batCap,
      currentChargeKwh: batCharge,
      socPercent: batCap > 0 ? (batCharge / batCap) * 100 : 0,
      reservePercent: num('batReserve', 'BATTERY_RESERVE_PERCENT', 40.0),
      maxOutputKw: num('batMaxOut', 'BAT_MAX_OUT', 3.0),
      maxChargeRateKw: num('batMaxChg', 'BAT_MAX_CHG', 2.0),
      efficiency: num('batEff', 'BAT_EFF', 0.95),
      status: 'IDLE',
      currentPowerKw: 0,
    },
    grid: {
      available: kv.blackout !== 'true',
      maxLoadKw: num('gridMax', 'GRID_MAX_LOAD_KW', 8.0),
      rateEgpPerKwh: num('gridPrice', 'GRID_RATE_EGP', 2.0),
      currentImportKw: 0,
      totalGridUsedKwh: num('gridUsed', 'TOTAL_GRID_IMPORT_KWH', 0),
    },
    totals: {
      solarProducedKwh: num('totalSolarProduced', 'TOTAL_SOLAR_KWH', 0),
      solarToHomeKwh: num('totalSolarToHome', 'TOTAL_SOLAR_TO_HOME', 0),
      solarToBatteryKwh: num('totalSolarToBat', 'TOTAL_SOLAR_TO_BAT', 0),
      batteryToHomeKwh: num('totalBatToHome', 'TOTAL_BAT_TO_HOME', 0),
      gridToHomeKwh: num('totalGridToHome', 'TOTAL_GRID_IMPORT_KWH', 0),
      gridToBatteryKwh: num('totalGridToBat', 'TOTAL_GRID_TO_BAT', 0),
      curtailedSolarKwh: num('totalCurtailed', 'TOTAL_CURTAILED', 0),
      cleanEnergyDeliveredKwh: 0,
      totalHomeEnergyDeliveredKwh: 0,
      cleanEnergyPercentage: 0,
      totalGridImportedKwh: 0,
      gridImportCostEgp: 0,
      billBeforeSolarEgp: 0,
      totalCostSavedEgp: 0,
      projectedMonthlySavingsEgp: 0,
      co2PreventedKg: 0,
      co2EmittedKg: 0,
    },
    appliances,
  };
}

export function buildSdgReportText(state: EnergyState): string {
  const hr = String(state.currentHour).padStart(2, '0');
  return [
    '============================================================',
    '  SMART HOME ENERGY & SOLAR MANAGER — UN SDG 7 REPORT',
    '============================================================',
    `Simulation Time   : Day ${state.dayNumber}, ${hr}:00 (${state.totalSimulatedHours} hours simulated)`,
    `Weather / Grid    : ${state.weather} | ${state.blackoutMode ? 'BLACKOUT' : 'Grid Online'} (Flat Rate: ${state.grid.rateEgpPerKwh.toFixed(2)} EGP/kWh)`,
    '',
    '--- UN SDG 7 Clean Energy & Carbon Impact ---',
    `Clean Energy Share    : ${state.totals.cleanEnergyPercentage.toFixed(1)}%`,
    `Clean Energy Delivered: ${state.totals.cleanEnergyDeliveredKwh.toFixed(2)} kWh (Solar ${state.totals.solarToHomeKwh.toFixed(2)} + Battery ${state.totals.batteryToHomeKwh.toFixed(2)})`,
    `Total Home Demand Met : ${state.totals.totalHomeEnergyDeliveredKwh.toFixed(2)} kWh`,
    `CO2 Emissions Avoided : ${state.totals.co2PreventedKg.toFixed(2)} kg (Factor: ${state.co2FactorKgPerKwh.toFixed(3)} kg CO2/kWh)`,
    '',
    '--- Energy & Flat-Rate Financial Summary ---',
    `Solar Produced        : ${state.totals.solarProducedKwh.toFixed(2)} kWh (Curtailed: ${state.totals.curtailedSolarKwh.toFixed(2)} kWh)`,
    `Grid Imported         : ${state.totals.totalGridImportedKwh.toFixed(2)} kWh (Home: ${state.totals.gridToHomeKwh.toFixed(2)} + Recharge: ${state.totals.gridToBatteryKwh.toFixed(2)})`,
    `Bill Without Solar    : ${state.totals.billBeforeSolarEgp.toFixed(2)} EGP`,
    `Actual Grid Cost      : ${state.totals.gridImportCostEgp.toFixed(2)} EGP`,
    `Total Cost Saved      : ${state.totals.totalCostSavedEgp.toFixed(2)} EGP (30-Day Est: ${state.totals.projectedMonthlySavingsEgp.toFixed(0)} EGP/mo)`,
    `Battery SOC           : ${state.battery.socPercent.toFixed(1)}% (${state.battery.currentChargeKwh.toFixed(2)} / ${state.battery.capacityKwh.toFixed(2)} kWh)`,
    '',
    '--- Connected Appliances ---',
    ...state.appliances.map(
      (a) =>
        `- ${a.name} [${a.critical ? 'CRITICAL' : 'NON_CRITICAL'}] : ${a.ratedPowerKw.toFixed(2)} kW (${a.active ? 'ON' : 'OFF'})`,
    ),
  ].join('\n');
}
