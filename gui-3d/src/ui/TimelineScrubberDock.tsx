import { Cloud, CloudRain, Pause, Play, RotateCcw, SkipForward, Sun } from 'lucide-react';
import { useEnergyStore } from '../store/useEnergyStore';
import { WeatherType } from '../types/energy';

const WEATHER_OPTIONS: { id: WeatherType; label: string; factor: string; icon: JSX.Element }[] = [
  { id: 'SUNNY', label: 'Sunny', factor: '100%', icon: <Sun size={12} /> },
  { id: 'CLOUDY', label: 'Cloudy', factor: '45%', icon: <Cloud size={12} /> },
  { id: 'RAINY', label: 'Rainy', factor: '15%', icon: <CloudRain size={12} /> },
];

function formatClock(hourFloat: number): string {
  const h = Math.floor(hourFloat) % 24;
  const m = Math.floor((hourFloat - Math.floor(hourFloat)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function TimelineScrubberDock() {
  const weather = useEnergyStore((s) => s.state?.weather ?? 'SUNNY');
  const isPlaying = useEnergyStore((s) => s.isPlaying);
  const continuousHour = useEnergyStore((s) => s.continuousHour);
  const setPlaying = useEnergyStore((s) => s.setPlaying);
  const setContinuousHour = useEnergyStore((s) => s.setContinuousHour);
  const commitHour = useEnergyStore((s) => s.commitHourFromScrubber);
  const stepOneHour = useEnergyStore((s) => s.stepOneHour);
  const setWeather = useEnergyStore((s) => s.setWeather);
  const reset = useEnergyStore((s) => s.resetSimulation);

  return (
    <div
      className="hud-panel"
      style={{
        borderRadius: 12,
        padding: '10px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        flexWrap: 'wrap',
        justifyContent: 'space-between',
      }}
    >
      {/* Playback Transport */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          type="button"
          onClick={() => setPlaying(!isPlaying)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '7px 12px',
            borderRadius: 8,
            border: 'none',
            background: 'var(--accent-hardware)',
            color: 'var(--accent-hardware-fg)',
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {isPlaying ? <Pause size={13} /> : <Play size={13} />}
          <span>{isPlaying ? 'Pause' : 'Play 24h'}</span>
        </button>

        <button
          type="button"
          onClick={() => void stepOneHour()}
          title="Simulate +1 Hour"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '7px 10px',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          <SkipForward size={13} />
          <span>+1h</span>
        </button>

        <button
          type="button"
          onClick={() => void reset()}
          title="Reset Simulation"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '7px 9px',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-elevated)',
            color: 'var(--text-secondary)',
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          <RotateCcw size={13} />
        </button>
      </div>

      {/* 24-Hour Smooth Sun Scrubber */}
      <div style={{ flex: '1 1 240px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span
          className="mono"
          style={{
            fontSize: 13,
            fontWeight: 600,
            padding: '4px 8px',
            borderRadius: 6,
            background: 'var(--bg-recessed)',
            border: '1px solid var(--border-subtle)',
            minWidth: 56,
            textAlign: 'center',
          }}
        >
          {formatClock(continuousHour)}
        </span>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <input
            type="range"
            min={0}
            max={23.9}
            step={0.1}
            value={continuousHour}
            className="hw-slider"
            onChange={(e) => {
              setPlaying(false);
              const val = Number(e.target.value);
              setContinuousHour(val);
            }}
            onMouseUp={(e) => void commitHour(Number((e.target as HTMLInputElement).value))}
            onTouchEnd={(e) => void commitHour(Number((e.target as HTMLInputElement).value))}
            style={{ width: '100%' }}
          />
          <div
            className="mono"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 8,
              fontSize: 9,
              color: 'var(--text-muted)',
              whiteSpace: 'nowrap',
            }}
          >
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>23:00</span>
          </div>
        </div>
      </div>

      {/* Weather Switcher */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 3,
          padding: 3,
          borderRadius: 9,
          background: 'var(--bg-recessed)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        {WEATHER_OPTIONS.map((w) => {
          const active = weather === w.id;
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => void setWeather(w.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 9px',
                borderRadius: 6,
                border: active ? '1px solid var(--border-strong)' : '1px solid transparent',
                background: active ? 'var(--bg-elevated)' : 'transparent',
                color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontSize: 11,
                fontWeight: 600,
                boxShadow: active ? 'var(--shadow-chip)' : 'none',
              }}
            >
              {w.icon}
              <span>{w.label}</span>
              <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {w.factor}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
