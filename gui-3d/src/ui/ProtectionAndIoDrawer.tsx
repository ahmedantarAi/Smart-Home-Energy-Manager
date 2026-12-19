import { useRef } from 'react';
import {
  AlertTriangle,
  Download,
  FileText,
  PowerOff,
  Save,
  Upload,
  X,
} from 'lucide-react';
import { useEnergyStore } from '../store/useEnergyStore';

export function ProtectionAndIoDrawer() {
  const state = useEnergyStore((s) => s.state);
  const triggerOverloadTest = useEnergyStore((s) => s.triggerOverloadTest);
  const setBlackout = useEnergyStore((s) => s.setBlackout);
  const setReserve = useEnergyStore((s) => s.setReserve);
  const saveHomeData = useEnergyStore((s) => s.saveHomeData);
  const loadHomeData = useEnergyStore((s) => s.loadHomeData);
  const exportSdgReport = useEnergyStore((s) => s.exportSdgReport);
  const closeDrawer = useEnergyStore((s) => s.closeDrawer);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!state) return null;

  const handleSave = async () => {
    const content = await saveHomeData();
    if (content) {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'home_data.txt';
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void loadHomeData(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <aside
      className="hud-panel"
      style={{
        width: 276,
        borderRadius: 12,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        maxHeight: '100%',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 13px',
          borderBottom: '1px solid var(--border-subtle)',
          color: 'var(--text-primary)',
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        <span>Protection, I/O &amp; Log</span>
        <button
          type="button"
          onClick={closeDrawer}
          aria-label="Close Protection and I/O drawer"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            display: 'grid',
            placeItems: 'center',
            padding: 2,
          }}
        >
          <X size={15} />
        </button>
      </div>

      <div
        className="hud-scroll"
        style={{
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          overflowY: 'auto',
        }}
      >
          {/* Overload Test & Grid Blackout */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button
              type="button"
              onClick={() => void triggerOverloadTest()}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid var(--color-danger)',
                background: 'var(--bg-danger)',
                color: 'var(--color-danger)',
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              <AlertTriangle size={13} />
              <span>Test Overload (&gt;{state.grid.maxLoadKw.toFixed(1)} kW)</span>
            </button>

            <button
              type="button"
              onClick={() => void setBlackout(!state.blackoutMode)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                padding: '8px 10px',
                borderRadius: 8,
                border: `1px solid ${state.blackoutMode ? 'var(--color-danger)' : 'var(--border-subtle)'}`,
                background: state.blackoutMode ? 'var(--color-danger)' : 'var(--bg-elevated)',
                color: state.blackoutMode ? '#FFFFFF' : 'var(--text-primary)',
                fontSize: 11,
                fontWeight: 600,
              }}
            >
              <PowerOff size={13} />
              <span>{state.blackoutMode ? 'Restore Utility Grid' : 'Simulate Grid Blackout'}</span>
            </button>
          </div>

          {/* Battery Reserve Limit Slider */}
          <div
            style={{
              padding: '8px 10px',
              borderRadius: 8,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 600 }}>
              <span style={{ color: 'var(--text-secondary)' }}>Battery Reserve Floor</span>
              <span className="mono" style={{ color: 'var(--color-battery)' }}>
                {state.battery.reservePercent.toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={80}
              step={5}
              value={state.battery.reservePercent}
              className="hw-slider"
              onChange={(e) => void setReserve(Number(e.target.value))}
            />
          </div>

          {/* HomeFileManager Save / Load / Report */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              type="button"
              onClick={() => void handleSave()}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                padding: '7px 8px',
                borderRadius: 7,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                fontSize: 11,
                fontWeight: 600,
              }}
            >
              <Save size={12} />
              <span>Save State</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (state.backendMode === 'java') {
                  void loadHomeData();
                } else {
                  fileInputRef.current?.click();
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                padding: '7px 8px',
                borderRadius: 7,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                fontSize: 11,
                fontWeight: 600,
              }}
            >
              <Upload size={12} />
              <span>Load State</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
              padding: '6px 8px',
              borderRadius: 7,
              border: '1px dashed var(--border-strong)',
              background: 'transparent',
              color: 'var(--text-secondary)',
              fontSize: 10,
              fontWeight: 600,
            }}
          >
            <Download size={11} />
            <span>Import home_data.txt File...</span>
          </button>
          <input ref={fileInputRef} type="file" accept=".txt" onChange={handleFileUpload} style={{ display: 'none' }} />

          <button
            type="button"
            onClick={() => void exportSdgReport()}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '8px 10px',
              borderRadius: 8,
              border: 'none',
              background: 'var(--accent-hardware)',
              color: 'var(--accent-hardware-fg)',
              fontSize: 11,
              fontWeight: 600,
            }}
          >
            <FileText size={13} />
            <span>Export UN SDG 7 Report</span>
          </button>

          {/* Compact Event Feed */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 2 }}>
            <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)' }}>
              System Events
            </div>
            {state.eventLog.slice(0, 4).map((ev, idx) => (
              <div
                key={idx}
                style={{
                  padding: '6px 8px',
                  borderRadius: 7,
                  background: 'var(--bg-recessed)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: 'var(--text-primary)' }}>
                  <span>{ev.title}</span>
                  <span className="mono" style={{ color: 'var(--text-muted)' }}>{ev.timestamp}</span>
                </div>
                <div style={{ color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.35 }}>
                  {ev.message}
                </div>
              </div>
            ))}
          </div>
        </div>
    </aside>
  );
}
