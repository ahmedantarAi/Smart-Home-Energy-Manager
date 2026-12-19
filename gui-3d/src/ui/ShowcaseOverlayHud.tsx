import { useEffect } from 'react';
import { CheckCircle2, Film, Square, X } from 'lucide-react';
import { useEnergyStore } from '../store/useEnergyStore';

function formatClock(hourFloat: number): string {
  const normalized = ((hourFloat % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function ShowcaseOverlayHud() {
  const showcaseMode = useEnergyStore((s) => s.showcaseMode);
  const elapsed = useEnergyStore((s) => s.showcaseElapsed);
  const duration = useEnergyStore((s) => s.showcaseDuration);
  const actIndex = useEnergyStore((s) => s.showcaseActIndex);
  const title = useEnergyStore((s) => s.showcaseTitle);
  const subtitle = useEnergyStore((s) => s.showcaseSubtitle);
  const badge = useEnergyStore((s) => s.showcaseBadge);
  const lastNotice = useEnergyStore((s) => s.showcaseLastNotice);
  const clearNotice = useEnergyStore((s) => s.clearShowcaseNotice);
  const requestStop = useEnergyStore((s) => s.requestStopShowcase);

  const continuousHour = useEnergyStore((s) => s.continuousHour);
  const state = useEnergyStore((s) => s.state);

  useEffect(() => {
    if (!lastNotice) return;
    const timer = window.setTimeout(() => clearNotice(), 5200);
    return () => window.clearTimeout(timer);
  }, [lastNotice, clearNotice]);

  if (showcaseMode === 'idle') {
    if (!lastNotice) return null;
    return (
      <div
        style={{
          position: 'absolute',
          top: 16,
          right: 16,
          zIndex: 50,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 14px',
          borderRadius: 999,
          background: 'rgba(14, 19, 26, 0.9)',
          border: '1px solid rgba(52, 179, 126, 0.45)',
          color: '#F2F6FA',
          fontSize: 12,
          fontWeight: 600,
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.3)',
        }}
      >
        <CheckCircle2 size={15} color="#53D69F" />
        <span>{lastNotice}</span>
        <button
          type="button"
          onClick={clearNotice}
          aria-label="Dismiss notice"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#9FB0C2',
            display: 'grid',
            placeItems: 'center',
            padding: 2,
          }}
        >
          <X size={13} />
        </button>
      </div>
    );
  }

  const isRec = showcaseMode === 'record';
  const flow = state?.flow;
  const solarKw = state?.solar.currentOutputKw ?? flow?.solarProducedKw ?? 0;
  const socPercent = state?.battery.socPercent ?? 80;
  const gridKw = (flow?.gridToHomeKw ?? 0) + (flow?.gridToBatteryKw ?? 0);
  const homeLoadKw = flow?.homeLoadKw ?? 0;
  const blackout = state?.blackoutMode ?? false;
  const weather = state?.weather ?? 'SUNNY';
  const dayNumber = state?.dayNumber ?? 1;

  const accentColor =
    badge?.tone === 'danger' ? '#F05252' : badge?.tone === 'warning' ? '#F0A429' : '#34B37E';
  const progressPct = Math.max(0, Math.min(100, (elapsed / Math.max(1, duration)) * 100));

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 45,
        pointerEvents: 'none',
        padding: 18,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      {/* Top Row: Left Non-Recorded Transport + Center Event Badge + Right Telemetry Pill */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        {/* Top-Left Non-Intrusive REC / TOUR Control Pill (excluded from recorded video) */}
        <div
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '7px 11px',
            borderRadius: 999,
            background: 'rgba(14, 19, 26, 0.86)',
            border: `1px solid ${isRec ? 'rgba(240, 82, 82, 0.5)' : 'rgba(255, 255, 255, 0.16)'}`,
            color: '#F4F7FA',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.32)',
          }}
        >
          {isRec ? (
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                background: '#F05252',
                boxShadow: '0 0 8px #F05252',
              }}
            />
          ) : (
            <Film size={14} color="#6AE0AF" />
          )}

          <span className="mono" style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.02em' }}>
            {isRec ? 'REC' : 'TOUR'} {formatSeconds(elapsed)} / {formatSeconds(duration)}
          </span>

          {isRec ? (
            <>
              <button
                type="button"
                onClick={() => requestStop(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: 'none',
                  background: '#F05252',
                  color: '#FFFFFF',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                <Square size={10} fill="#FFFFFF" />
                <span>Stop &amp; Save</span>
              </button>
              <button
                type="button"
                onClick={() => requestStop(false)}
                title="Cancel recording without saving (Esc)"
                style={{
                  padding: '4px 8px',
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.18)',
                  background: 'transparent',
                  color: '#B8C4D0',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              >
                Esc Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => requestStop(false)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                padding: '4px 10px',
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.08)',
                color: '#F4F7FA',
                fontSize: 11,
                fontWeight: 600,
              }}
            >
              <Square size={10} fill="#F4F7FA" />
              <span>Stop (Esc)</span>
            </button>
          )}
        </div>

        {/* Top-Center Dynamic Event Badge */}
        {badge && (
          <div
            className="mono"
            style={{
              padding: '7px 16px',
              borderRadius: 999,
              background: badge.tone === 'danger' ? 'rgba(130, 26, 28, 0.92)' : 'rgba(138, 82, 18, 0.92)',
              border: `1.5px solid ${badge.tone === 'danger' ? '#F05252' : '#F0A429'}`,
              color: '#FFF7EB',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.03em',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.32)',
            }}
          >
            {badge.label}
          </div>
        )}

        {/* Top-Right Compact Telemetry Pill (mirrors baked video HUD) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: '8px 14px',
            borderRadius: 12,
            background: 'rgba(14, 19, 26, 0.84)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            color: '#F2F5F8',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.28)',
          }}
        >
          <div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>EcoPulse 3D</div>
            <div className="mono" style={{ fontSize: 10, color: '#9FB0C2' }}>
              DAY {dayNumber} • {formatClock(continuousHour)} • {weather}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div>
              <div className="mono" style={{ fontSize: 9, color: '#8FA0B2' }}>PV</div>
              <div className="mono" style={{ fontSize: 12, fontWeight: 700, color: '#F5BA4B' }}>
                {solarKw.toFixed(1)}kW
              </div>
            </div>
            <div>
              <div className="mono" style={{ fontSize: 9, color: '#8FA0B2' }}>BAT</div>
              <div className="mono" style={{ fontSize: 12, fontWeight: 700, color: '#53D69F' }}>
                {Math.round(socPercent)}%
              </div>
            </div>
            <div>
              <div className="mono" style={{ fontSize: 9, color: '#8FA0B2' }}>GRID</div>
              <div
                className="mono"
                style={{ fontSize: 12, fontWeight: 700, color: blackout ? '#F06A6A' : '#EB8F6B' }}
              >
                {blackout ? 'OFF' : `${gridKw.toFixed(1)}kW`}
              </div>
            </div>
            <div>
              <div className="mono" style={{ fontSize: 9, color: '#8FA0B2' }}>LOAD</div>
              <div className="mono" style={{ fontSize: 12, fontWeight: 700, color: '#78B4F0' }}>
                {homeLoadKw.toFixed(1)}kW
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-Left Broadcast Documentary Lower-Third Card */}
      <div
        style={{
          maxWidth: 660,
          padding: '12px 16px 12px 22px',
          borderRadius: 14,
          background: 'rgba(13, 18, 25, 0.84)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.34)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 10,
            top: 12,
            bottom: 16,
            width: 4,
            borderRadius: 2,
            background: accentColor,
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <span
            className="mono"
            style={{
              fontSize: 10,
              fontWeight: 700,
              padding: '2px 7px',
              borderRadius: 5,
              background: 'rgba(52, 179, 126, 0.2)',
              color: '#6AE0AF',
            }}
          >
            ACT {actIndex} / 6
          </span>
          <span className="mono" style={{ fontSize: 10, color: '#92A4B7' }}>
            {formatSeconds(elapsed)} / {formatSeconds(duration)}
          </span>
        </div>
        <div style={{ fontSize: 15, fontWeight: 700, color: '#F7F9FC', letterSpacing: '-0.01em' }}>
          {title}
        </div>
        <div style={{ fontSize: 12, color: '#B8C4D0', marginTop: 2, marginBottom: 8 }}>{subtitle}</div>
        <div style={{ height: 3, width: '100%', background: 'rgba(255,255,255,0.12)', borderRadius: 2 }}>
          <div
            style={{
              height: '100%',
              width: `${progressPct}%`,
              background: accentColor,
              borderRadius: 2,
              transition: 'width 60ms linear',
            }}
          />
        </div>
      </div>
    </div>
  );
}
