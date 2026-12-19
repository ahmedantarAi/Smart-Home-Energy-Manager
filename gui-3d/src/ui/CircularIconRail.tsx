import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Clapperboard,
  Clock,
  Compass,
  Eye,
  EyeOff,
  Film,
  Layers,
  Menu,
  Moon,
  Presentation,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Video,
  X,
} from 'lucide-react';
import { useEnergyStore } from '../store/useEnergyStore';

const STATUS_SHORT: Record<string, { label: string; color: string; bg: string }> = {
  NORMAL: { label: 'Normal', color: 'var(--color-battery)', bg: 'var(--bg-battery)' },
  BATTERY_FULL_STANDBY: { label: 'Battery Full', color: 'var(--color-load)', bg: 'var(--bg-load)' },
  BATTERY_RESERVE_PROTECTED: { label: 'Reserve Protected', color: 'var(--color-solar)', bg: 'var(--bg-solar)' },
  EMERGENCY_GRID_RECHARGE: { label: 'Grid Recharge', color: 'var(--color-grid)', bg: 'var(--bg-grid)' },
  BLACKOUT_ACTIVE: { label: 'Blackout', color: 'var(--color-danger)', bg: 'var(--bg-danger)' },
  LOAD_SHEDDING: { label: 'Load Shedding', color: 'var(--color-danger)', bg: 'var(--bg-danger)' },
  TOTAL_SHUTDOWN: { label: 'Shutdown', color: 'var(--color-danger)', bg: 'var(--bg-danger)' },
};

export function CircularIconRail() {
  const state = useEnergyStore((s) => s.state);
  const theme = useEnergyStore((s) => s.theme);
  const cutaway = useEnergyStore((s) => s.cutaway);
  const railExpanded = useEnergyStore((s) => s.railExpanded);
  const zenHideUi = useEnergyStore((s) => s.zenHideUi);
  const showKpis = useEnergyStore((s) => s.showKpis);
  const showCameraBar = useEnergyStore((s) => s.showCameraBar);
  const showTimeline = useEnergyStore((s) => s.showTimeline);
  const activeDrawer = useEnergyStore((s) => s.activeDrawer);
  const showcaseMode = useEnergyStore((s) => s.showcaseMode);
  const presentationActive = useEnergyStore((s) => s.presentationActive);

  const [directorMenuOpen, setDirectorMenuOpen] = useState(false);
  const directorWrapRef = useRef<HTMLDivElement>(null);

  const toggleRailExpanded = useEnergyStore((s) => s.toggleRailExpanded);
  const setZenHideUi = useEnergyStore((s) => s.setZenHideUi);
  const toggleKpis = useEnergyStore((s) => s.toggleKpis);
  const toggleDrawer = useEnergyStore((s) => s.toggleDrawer);
  const toggleCameraBar = useEnergyStore((s) => s.toggleCameraBar);
  const toggleTimeline = useEnergyStore((s) => s.toggleTimeline);
  const setCutaway = useEnergyStore((s) => s.setCutaway);
  const toggleTheme = useEnergyStore((s) => s.toggleTheme);
  const retryJava = useEnergyStore((s) => s.retryJavaConnection);
  const startShowcase = useEnergyStore((s) => s.startShowcase);
  const enterPresentation = useEnergyStore((s) => s.enterPresentation);

  useEffect(() => {
    if (!directorMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (directorWrapRef.current && !directorWrapRef.current.contains(e.target as Node)) {
        setDirectorMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [directorMenuOpen]);

  if (showcaseMode !== 'idle' || presentationActive) {
    return null;
  }

  const isJava = state?.backendMode === 'java';
  const statusInfo = STATUS_SHORT[state?.status ?? 'NORMAL'] ?? STATUS_SHORT.NORMAL;

  const railButtons = [
    {
      id: 'kpis',
      label: 'KPIs',
      active: showKpis,
      icon: <Activity size={16} />,
      onClick: toggleKpis,
    },
    {
      id: 'appliances',
      label: `Appliances (${state?.appliances.length ?? 8})`,
      active: activeDrawer === 'appliances',
      icon: <SlidersHorizontal size={16} />,
      onClick: () => toggleDrawer('appliances'),
    },
    {
      id: 'protection',
      label: 'Protection & I/O',
      active: activeDrawer === 'protection',
      icon: <ShieldAlert size={16} />,
      onClick: () => toggleDrawer('protection'),
    },
    {
      id: 'camera',
      label: 'Camera Presets',
      active: showCameraBar,
      icon: <Compass size={16} />,
      onClick: toggleCameraBar,
    },
    {
      id: 'timeline',
      label: 'Time & Weather',
      active: showTimeline,
      icon: <Clock size={16} />,
      onClick: toggleTimeline,
    },
    {
      id: 'cutaway',
      label: 'Cutaway Roof',
      active: cutaway,
      icon: <Layers size={16} />,
      onClick: () => setCutaway(!cutaway),
    },
    {
      id: 'theme',
      label: theme === 'light' ? 'Dark Mode' : 'Light Mode',
      active: false,
      icon: theme === 'light' ? <Moon size={16} /> : <Sun size={16} />,
      onClick: toggleTheme,
    },
    {
      id: 'present',
      label: '3D Presentation (P)',
      active: false,
      icon: <Presentation size={16} />,
      onClick: () => {
        setDirectorMenuOpen(false);
        enterPresentation();
      },
    },
    {
      id: 'director',
      label: 'Showcase & Record',
      active: directorMenuOpen,
      icon: <Clapperboard size={16} />,
      onClick: () => setDirectorMenuOpen((open) => !open),
    },
    {
      id: 'zen',
      label: 'Hide UI (H)',
      active: false,
      icon: <EyeOff size={16} />,
      onClick: () => setZenHideUi(true),
    },
  ];

  return (
    <div
      style={{
        position: 'absolute',
        left: 14,
        top: 14,
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 8,
        pointerEvents: 'none',
      }}
    >
      {/* Top Row: Master Circular Menu Button + Minimal Status Pill */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, pointerEvents: 'auto' }}>
        <div className="circle-rail-item">
          <button
            type="button"
            className="circle-rail-btn"
            data-active={zenHideUi || railExpanded}
            aria-label={zenHideUi ? 'Show UI (H)' : railExpanded ? 'Collapse Menu' : 'Expand Menu'}
            onClick={() => {
              if (zenHideUi) {
                setZenHideUi(false);
              } else {
                toggleRailExpanded();
              }
            }}
            style={{ width: 40, height: 40 }}
          >
            {zenHideUi ? <Eye size={17} /> : railExpanded ? <X size={17} /> : <Menu size={17} />}
          </button>
          <span className="circle-rail-tooltip">
            {zenHideUi ? 'Show UI (H)' : railExpanded ? 'Collapse Controls' : 'Open Controls'}
          </span>
        </div>

        {!zenHideUi && (
          <div
            className="hud-panel"
            style={{
              height: 36,
              padding: '0 12px',
              borderRadius: 999,
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              fontSize: 12,
              whiteSpace: 'nowrap',
            }}
          >
            <span style={{ fontWeight: 700, letterSpacing: '-0.015em' }}>EcoPulse 3D</span>
            <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>•</span>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
              Day {state?.dayNumber ?? 1}
            </span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 600,
                padding: '2px 7px',
                borderRadius: 999,
                background: statusInfo.bg,
                color: statusInfo.color,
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
                gap: 5,
                padding: '2px 7px',
                borderRadius: 999,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-elevated)',
                color: 'var(--text-secondary)',
                fontSize: 10,
                fontWeight: 600,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: isJava ? 'var(--color-battery)' : 'var(--color-solar)',
                }}
              />
              <span>{isJava ? 'Java :8080' : 'Standalone'}</span>
              {!isJava && <RefreshCw size={9} />}
            </button>
          </div>
        )}
      </div>

      {/* Collapsible Vertical Line of Circular Icon Buttons */}
      {!zenHideUi && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            paddingLeft: 1,
            pointerEvents: railExpanded ? 'auto' : 'none',
            opacity: railExpanded ? 1 : 0,
            transform: railExpanded ? 'translateY(0)' : 'translateY(-10px)',
            maxHeight: railExpanded ? 520 : 0,
            overflow: railExpanded ? 'visible' : 'hidden',
            transition: 'opacity 180ms ease, transform 180ms ease, max-height 200ms ease',
          }}
        >
          {railButtons.map((btn) => {
            const isDirector = btn.id === 'director';
            const hideTooltip = activeDrawer === btn.id || (isDirector && directorMenuOpen);
            return (
              <div
                key={btn.id}
                ref={isDirector ? directorWrapRef : undefined}
                className="circle-rail-item"
              >
                <button
                  type="button"
                  className="circle-rail-btn"
                  data-active={btn.active}
                  aria-label={btn.label}
                  onClick={btn.onClick}
                >
                  {btn.icon}
                </button>
                {!hideTooltip && <span className="circle-rail-tooltip">{btn.label}</span>}

                {isDirector && directorMenuOpen && (
                  <div
                    className="hud-panel"
                    style={{
                      position: 'absolute',
                      left: 48,
                      top: -12,
                      width: 242,
                      padding: 6,
                      borderRadius: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      zIndex: 45,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setDirectorMenuOpen(false);
                        startShowcase('tour');
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: '1px solid transparent',
                        background: 'var(--bg-elevated)',
                        color: 'var(--text-primary)',
                        textAlign: 'left',
                      }}
                    >
                      <Film size={15} color="var(--color-battery)" />
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700 }}>Play Cinematic Tour</div>
                        <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                          57s live 6-act camera &amp; sim showcase
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDirectorMenuOpen(false);
                        startShowcase('record');
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: '1px solid transparent',
                        background: 'var(--bg-elevated)',
                        color: 'var(--text-primary)',
                        textAlign: 'left',
                      }}
                    >
                      <Video size={15} color="var(--color-danger)" />
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700 }}>Record &amp; Download Video</div>
                        <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                          60 FPS MP4/WebM with baked HUD
                        </div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
