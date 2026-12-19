import { BatteryCharging, Coins, Home, Leaf, Sun, Zap } from 'lucide-react';
import { previewContinuousSolarKw } from '../simulation/SimulationEngine';
import { useEnergyStore } from '../store/useEnergyStore';

export function KpiStrip() {
  const state = useEnergyStore((s) => s.state);
  const continuousHour = useEnergyStore((s) => s.continuousHour);
  if (!state) return null;

  const liveSolarKw = previewContinuousSolarKw(
    continuousHour,
    state.weather,
    state.solar.ratedCapacityKw,
    state.solar.efficiency,
    state.solar.active,
  );
  const gridLiveKw = state.blackoutMode ? 0 : state.flow.gridToHomeKw + state.flow.gridToBatteryKw;

  const cards = [
    {
      label: 'Solar Output',
      value: `${liveSolarKw.toFixed(2)} kW`,
      sub: `${state.solar.ratedCapacityKw.toFixed(1)} kWp • ${state.weather}`,
      color: 'var(--color-solar)',
      bg: 'var(--bg-solar)',
      icon: <Sun size={14} />,
    },
    {
      label: 'LFP Battery',
      value: `${state.battery.socPercent.toFixed(1)}%`,
      sub: `${state.battery.currentChargeKwh.toFixed(2)} / ${state.battery.capacityKwh.toFixed(1)} kWh`,
      color: 'var(--color-battery)',
      bg: 'var(--bg-battery)',
      icon: <BatteryCharging size={14} />,
    },
    {
      label: 'Home Demand',
      value: `${state.flow.homeLoadKw.toFixed(2)} kW`,
      sub: `${state.appliances.filter((a) => a.active).length} / ${state.appliances.length} active`,
      color: 'var(--color-load)',
      bg: 'var(--bg-load)',
      icon: <Home size={14} />,
    },
    {
      label: 'Utility Grid',
      value: state.blackoutMode ? 'OFFLINE' : `${gridLiveKw.toFixed(2)} kW`,
      sub: `Max ${state.grid.maxLoadKw.toFixed(1)} kW • ${state.grid.rateEgpPerKwh.toFixed(2)} EGP`,
      color: state.blackoutMode ? 'var(--color-danger)' : 'var(--color-grid)',
      bg: state.blackoutMode ? 'var(--bg-danger)' : 'var(--bg-grid)',
      icon: <Zap size={14} />,
    },
    {
      label: 'Savings / Cost',
      value: `${state.totals.totalCostSavedEgp.toFixed(2)} EGP`,
      sub: `Grid Cost ${state.totals.gridImportCostEgp.toFixed(2)} EGP`,
      color: 'var(--color-battery)',
      bg: 'var(--bg-battery)',
      icon: <Coins size={14} />,
    },
    {
      label: 'SDG 7 Carbon',
      value: `${state.totals.co2PreventedKg.toFixed(2)} kg`,
      sub: `${state.totals.cleanEnergyPercentage.toFixed(0)}% Clean Share`,
      color: 'var(--color-critical)',
      bg: 'var(--bg-critical)',
      icon: <Leaf size={14} />,
    },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
        gap: 8,
      }}
    >
      {cards.map((c) => (
        <div
          key={c.label}
          className="hud-panel"
          style={{
            borderRadius: 10,
            padding: '8px 11px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 7,
              background: c.bg,
              color: c.color,
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            {c.icon}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {c.label}
            </div>
            <div className="mono" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.25 }}>
              {c.value}
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {c.sub}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
