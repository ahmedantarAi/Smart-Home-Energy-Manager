import { Download, X } from 'lucide-react';
import { useEnergyStore } from '../store/useEnergyStore';

export function ReportModal() {
  const reportText = useEnergyStore((s) => s.reportModalText);
  const close = useEnergyStore((s) => s.closeReportModal);
  if (!reportText) return null;

  const handleDownload = () => {
    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sdg7-energy-report.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(12, 15, 18, 0.55)',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <div
        className="hud-panel"
        style={{
          width: 'min(640px, 100%)',
          borderRadius: 12,
          padding: 18,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          background: 'var(--bg-elevated)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>UN SDG 7 Clean Energy Report</span>
          <button
            type="button"
            onClick={close}
            style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)' }}
          >
            <X size={17} />
          </button>
        </div>

        <pre
          className="mono hud-scroll"
          style={{
            margin: 0,
            padding: 12,
            borderRadius: 8,
            background: 'var(--bg-recessed)',
            border: '1px solid var(--border-subtle)',
            fontSize: 11,
            lineHeight: 1.5,
            maxHeight: '55vh',
            overflow: 'auto',
            color: 'var(--text-primary)',
          }}
        >
          {reportText}
        </pre>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button
            type="button"
            onClick={close}
            style={{
              padding: '7px 14px',
              borderRadius: 8,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleDownload}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 14px',
              borderRadius: 8,
              border: 'none',
              background: 'var(--accent-hardware)',
              color: 'var(--accent-hardware-fg)',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <Download size={13} />
            <span>Download .txt</span>
          </button>
        </div>
      </div>
    </div>
  );
}
