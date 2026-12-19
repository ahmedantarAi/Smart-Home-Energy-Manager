import { useState } from 'react';
import { Leaf, Plus, Shield, X, Zap } from 'lucide-react';
import { useEnergyStore } from '../store/useEnergyStore';
import { ApplianceState } from '../types/energy';

const EMPTY_APPLIANCES: ApplianceState[] = [];

export function ApplianceControlDrawer() {
  const appliances = useEnergyStore((s) => s.state?.appliances ?? EMPTY_APPLIANCES);
  const shedFlashIds = useEnergyStore((s) => s.shedFlashIds);
  const toggleAppliance = useEnergyStore((s) => s.toggleAppliance);
  const applyEcoMode = useEnergyStore((s) => s.applyEcoMode);
  const addAppliance = useEnergyStore((s) => s.addAppliance);
  const setHovered = useEnergyStore((s) => s.setHoveredApplianceId);
  const closeDrawer = useEnergyStore((s) => s.closeDrawer);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKw, setNewKw] = useState('1.10');
  const [newCritical, setNewCritical] = useState(false);

  const criticalApps = appliances.filter((a) => a.critical);
  const nonCriticalApps = appliances.filter((a) => !a.critical);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedKw = Number(newKw);
    if (!newName.trim() || !Number.isFinite(parsedKw) || parsedKw <= 0) return;
    await addAppliance(newName.trim(), parsedKw, newCritical);
    setNewName('');
    setShowAddForm(false);
  };

  const renderGroup = (title: string, items: typeof appliances, isCritical: boolean) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
          color: isCritical ? 'var(--color-critical)' : 'var(--text-secondary)',
          paddingTop: 4,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          {isCritical ? <Shield size={11} /> : <Zap size={11} />}
          {title}
        </span>
        <span className="mono">{items.filter((i) => i.active).length}/{items.length}</span>
      </div>

      {items.map((app) => {
        const wasShed = shedFlashIds.includes(app.id) && !app.active;
        return (
          <div
            key={app.id}
            onMouseEnter={() => setHovered(app.id)}
            onMouseLeave={() => setHovered(null)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '7px 9px',
              borderRadius: 8,
              background: wasShed ? 'var(--bg-danger)' : 'var(--bg-elevated)',
              border: `1px solid ${wasShed ? 'var(--color-danger)' : 'var(--border-subtle)'}`,
              gap: 8,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {app.name}
              </div>
              <div className="mono" style={{ fontSize: 10, color: wasShed ? 'var(--color-danger)' : 'var(--text-secondary)' }}>
                {app.ratedPowerKw.toFixed(2)} kW {wasShed ? '• Auto-Shed' : ''}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void toggleAppliance(app.id, !app.active)}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                border: `1px solid ${app.active ? 'var(--color-battery)' : 'var(--border-strong)'}`,
                background: app.active ? 'var(--bg-battery)' : 'var(--bg-recessed)',
                color: app.active ? 'var(--color-battery)' : 'var(--text-muted)',
                fontSize: 10,
                fontWeight: 700,
                minWidth: 44,
              }}
            >
              {app.active ? 'ON' : 'OFF'}
            </button>
          </div>
        );
      })}
    </div>
  );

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
        <span>Appliances ({appliances.length})</span>
        <button
          type="button"
          onClick={closeDrawer}
          aria-label="Close Appliances drawer"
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
          {/* Action row: Smart Eco Mode & + Add */}
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => void applyEcoMode()}
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                padding: '6px 8px',
                borderRadius: 7,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-battery)',
                color: 'var(--color-battery)',
                fontSize: 11,
                fontWeight: 600,
              }}
            >
              <Leaf size={12} />
              <span>Eco Mode</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '6px 9px',
                borderRadius: 7,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                fontSize: 11,
                fontWeight: 600,
              }}
            >
              <Plus size={12} />
              <span>Add</span>
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={(e) => void handleAdd(e)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                padding: 8,
                borderRadius: 8,
                background: 'var(--bg-recessed)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <input
                type="text"
                placeholder="Name (e.g. EV Charger)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                style={{
                  padding: '6px 8px',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-elevated)',
                  color: 'var(--text-primary)',
                  fontSize: 11,
                }}
              />
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input
                  type="number"
                  step="0.05"
                  min="0.01"
                  max="20"
                  value={newKw}
                  onChange={(e) => setNewKw(e.target.value)}
                  className="mono"
                  style={{
                    width: 80,
                    padding: '6px 8px',
                    borderRadius: 6,
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                    fontSize: 11,
                  }}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={newCritical}
                    onChange={(e) => setNewCritical(e.target.checked)}
                  />
                  Critical
                </label>
                <button
                  type="submit"
                  style={{
                    marginLeft: 'auto',
                    padding: '5px 10px',
                    borderRadius: 6,
                    border: 'none',
                    background: 'var(--accent-hardware)',
                    color: 'var(--accent-hardware-fg)',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {renderGroup('Critical Appliances', criticalApps, true)}
          {renderGroup('Non-Critical Appliances', nonCriticalApps, false)}
        </div>
    </aside>
  );
}
