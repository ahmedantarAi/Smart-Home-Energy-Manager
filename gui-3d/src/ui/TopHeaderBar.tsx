import { Layers, Moon, RefreshCw, Sun } from 'lucide-react';
import { useEnergyStore } from '../store/useEnergyStore';

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  NORMAL: { label: 'System Normal', color: 'var(--color-battery)', bg: 'var(--bg-battery)' },
  BATTERY_FULL_STANDBY: { label: 'Battery Full / Standby', color: 'var(--color-load)', bg: 'var(--bg-load)' },
  BATTERY_RESERVE_PROTECTED: { label: 'Reserve Protected', color: 'var(--color-solar)', bg: 'var(--bg-solar)' },
  EMERGENCY_GRID_RECHARGE: { label: 'Grid Recharge', color: 'var(--color-grid)', bg: 'var(--bg-grid)' },
  BLACKOUT_ACTIVE: { label: 'Blackout — Backup Active', color: 'var(--color-danger)', bg: 'var(--bg-danger)' },
  LOAD_SHEDDING: { label: 'Load Shedding Active', color: 'var(--color-danger)', bg: 'var(--bg-danger)' },
  TOTAL_SHUTDOWN: { label: 'Total Shutdown', color: 'var(--color-danger)', bg: 'var(--bg-danger)' },
};

export function TopHeaderBar() {
  const state = useEnergyStore((s) => s.state);
  const theme = useEnergyStore((s) => s.theme);
  const cutaway = useEnergyStore((s) => s.cutaway);
  const toggleTheme = useEnergyStore((s) => s.toggleTheme);
  const setCutaway = useEnergyStore((s) => s.setCutaway);
  const retryJava = useEnergyStore((s) => s.retryJavaConnection);

  const isJava = state?.backendMode === 'java';
  const statusInfo = STATUS_META[state?.status ?? 'NORMAL'] ?? STATUS_META.NORMAL;

  return (
    <header
      className="hud-panel"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 16px',
        borderRadius: 12,
        gap: 12,
        flexWrap: 'wrap',
      }}
    >
      {/* Brand & UN SDG 7 Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: 'var(--accent-hardware)',
            color: 'var(--accent-hardware-fg)',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 700,
            fontSize: 13,
            letterSpacing: '-0.02em',
          }}
        >
          EP
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontWeight: 700, fontSize: 14, letterSpacing: '-0.015em' }}>
              EcoPulse 3D
            </span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 600,
                padding: '2px 7px',
                borderRadius: 999,
                background: 'var(--bg-solar)',
                color: 'var(--color-solar)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              UN SDG 7
            </span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            Smart Home Energy &amp; Solar Manager • Day {state?.dayNumber ?? 1} ({state?.totalSimulatedHours ?? 0}h sim)
          </div>
        </div>
      </div>

      {/* Status & Hardware Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            padding: '5px 10px',
            borderRadius: 8,
            background: statusInfo.bg,
            color: statusInfo.color,
            border: '1px solid var(--border-subtle)',
          }}
        >
          {statusInfo.label}
        </span>

        <button
          type="button"
          onClick={() => void retryJava()}
          title="Click to re-probe Java HttpServer on localhost:8080"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 10px',
            borderRadius: 8,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-secondary)',
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: isJava ? 'var(--color-battery)' : 'var(--color-solar)',
            }}
          />
          <span>{isJava ? 'Java Backend :8080' : 'Standalone Sim'}</span>
          {!isJava && <RefreshCw size={11} />}
        </button>

        <button
          type="button"
          onClick={() => setCutaway(!cutaway)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 11px',
            borderRadius: 8,
            border: `1px solid ${cutaway ? 'var(--accent-hardware)' : 'var(--border-subtle)'}`,
            background: cutaway ? 'var(--accent-hardware)' : 'var(--bg-elevated)',
            color: cutaway ? 'var(--accent-hardware-fg)' : 'var(--text-primary)',
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          <Layers size={13} />
          <span>{cutaway ? 'Roof Cutaway: ON' : 'Cutaway Roof'}</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle Light or Dark mode"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 11px',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
          <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
        </button>
      </div>
    </header>
  );
}
