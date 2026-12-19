import { BatteryCharging, Compass, Eye, Home, RotateCw, Sun } from 'lucide-react';
import { useEnergyStore } from '../store/useEnergyStore';
import { CameraPresetId } from '../types/energy';

const PRESET_ITEMS: { id: CameraPresetId; label: string; icon: JSX.Element }[] = [
  { id: 'overview', label: 'Overview', icon: <Compass size={13} /> },
  { id: 'solar', label: 'Solar Roof', icon: <Sun size={13} /> },
  { id: 'battery', label: 'Battery & Grid', icon: <BatteryCharging size={13} /> },
  { id: 'interior', label: 'Interior Tour', icon: <Home size={13} /> },
];

export function CameraPresetBar() {
  const activePreset = useEnergyStore((s) => s.cameraPreset);
  const autoOrbit = useEnergyStore((s) => s.autoOrbit);
  const setPreset = useEnergyStore((s) => s.setCameraPreset);
  const setAutoOrbit = useEnergyStore((s) => s.setAutoOrbit);

  return (
    <div
      className="hud-panel"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        padding: 4,
        borderRadius: 10,
        flexWrap: 'wrap',
      }}
    >
      <span
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '0 8px',
          fontSize: 10,
          fontWeight: 600,
          color: 'var(--text-muted)',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}
      >
        <Eye size={12} />
        Camera
      </span>

      {PRESET_ITEMS.map((item) => {
        const active = activePreset === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setPreset(item.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              padding: '6px 10px',
              borderRadius: 7,
              border: '1px solid transparent',
              background: active ? 'var(--accent-hardware)' : 'transparent',
              color: active ? 'var(--accent-hardware-fg)' : 'var(--text-secondary)',
              fontSize: 11,
              fontWeight: 600,
              transition: 'all 150ms ease',
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}

      <div style={{ width: 1, height: 20, background: 'var(--border-subtle)', margin: '0 3px' }} />

      <button
        type="button"
        onClick={() => setAutoOrbit(!autoOrbit)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          padding: '6px 10px',
          borderRadius: 7,
          border: `1px solid ${autoOrbit ? 'var(--color-battery)' : 'var(--border-subtle)'}`,
          background: autoOrbit ? 'var(--bg-battery)' : 'var(--bg-elevated)',
          color: autoOrbit ? 'var(--color-battery)' : 'var(--text-secondary)',
          fontSize: 11,
          fontWeight: 600,
        }}
      >
        <RotateCw size={12} />
        <span>Auto-Orbit</span>
      </button>
    </div>
  );
}
