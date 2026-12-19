import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useEnergyStore } from '../store/useEnergyStore';

export function OverloadAlertBanner() {
  const alert = useEnergyStore((s) => s.activeAlert);
  const dismiss = useEnergyStore((s) => s.dismissAlert);
  if (!alert) return null;

  const isDanger = alert.type === 'OVERLOAD' || alert.type === 'BATTERY_DEPLETED' || alert.type === 'BLACKOUT' || alert.type === 'LOAD_SHEDDING';
  const isSuccess = alert.type === 'SUCCESS';

  const bg = isDanger ? 'var(--bg-danger)' : isSuccess ? 'var(--bg-battery)' : 'var(--bg-solar)';
  const color = isDanger ? 'var(--color-danger)' : isSuccess ? 'var(--color-battery)' : 'var(--color-solar)';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: '9px 14px',
        borderRadius: 10,
        background: bg,
        border: `1px solid ${color}`,
        color: 'var(--text-primary)',
        boxShadow: 'var(--shadow-panel)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ color, display: 'grid', placeItems: 'center' }}>
          {isDanger ? <AlertTriangle size={16} /> : isSuccess ? <CheckCircle2 size={16} /> : <Info size={16} />}
        </span>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color }}>
            {alert.title}
            {alert.excessLoadKw > 0 ? ` (+${alert.excessLoadKw.toFixed(2)} kW excess)` : ''}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-primary)' }}>{alert.message}</div>
        </div>
      </div>

      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss alert"
        style={{
          background: 'transparent',
          border: 'none',
          color: 'var(--text-secondary)',
          padding: 4,
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <X size={15} />
      </button>
    </div>
  );
}
