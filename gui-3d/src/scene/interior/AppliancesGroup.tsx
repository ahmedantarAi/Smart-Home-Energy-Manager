import { Html } from '@react-three/drei';
import { ThreeEvent } from '@react-three/fiber';
import { useEnergyStore } from '../../store/useEnergyStore';
import { ApplianceState } from '../../types/energy';
import { Microwave3D } from './models/Microwave3D';
import { Refrigerator3D } from './models/Refrigerator3D';
import { RoomLighting3D } from './models/RoomLighting3D';
import { SplitAirConditioner3D } from './models/SplitAirConditioner3D';
import { Television3D } from './models/Television3D';
import { WashingMachine3D } from './models/WashingMachine3D';
import { WaterHeater3D } from './models/WaterHeater3D';
import { WifiRouter3D } from './models/WifiRouter3D';

type AnchorCoords = [number, number, number];

const LABEL_ANCHORS: Record<string, AnchorCoords> = {
  refrigerator: [2.08, 2.25, 0.22],
  lighting: [-2.5, 3.35, 0.0],
  'wi-fi router': [-1.48, 1.05, -3.22],
  television: [-2.5, 2.28, -3.45],
  'air conditioner': [-2.5, 3.05, -3.35],
  'water heater': [4.8, 2.15, -2.98],
  'washing machine': [2.38, 1.35, -3.14],
  microwave: [3.35, 1.68, 0.26],
};

function matchKind(app: ApplianceState): string {
  const n = app.name.toLowerCase();
  if (n.includes('refrigerator') || app.id === 'APP-REF' || app.id === 'CRIT-1') return 'refrigerator';
  if (n.includes('lighting') || app.id === 'APP-LGT' || app.id === 'CRIT-2') return 'lighting';
  if (n.includes('wi-fi') || n.includes('router') || app.id === 'APP-WIF' || app.id === 'CRIT-3') return 'wi-fi router';
  if (n.includes('television') || n === 'tv' || app.id === 'APP-TV' || app.id === 'NONCRIT-1') return 'television';
  if (n.includes('air conditioner') || n.includes('ac') || app.id === 'APP-AC' || app.id === 'NONCRIT-2') return 'air conditioner';
  if (n.includes('water heater') || app.id === 'APP-WH' || app.id === 'NONCRIT-3') return 'water heater';
  if (n.includes('washing') || app.id === 'APP-WM' || app.id === 'NONCRIT-4') return 'washing machine';
  if (n.includes('microwave') || app.id === 'APP-MW' || app.id === 'NONCRIT-5') return 'microwave';
  return 'custom';
}

const EMPTY_APPLIANCES: ApplianceState[] = [];

export function AppliancesGroup() {
  const appliances = useEnergyStore((s) => s.state?.appliances ?? EMPTY_APPLIANCES);
  const hoveredId = useEnergyStore((s) => s.hoveredApplianceId);
  const shedFlashIds = useEnergyStore((s) => s.shedFlashIds);
  const setHovered = useEnergyStore((s) => s.setHoveredApplianceId);
  const toggleAppliance = useEnergyStore((s) => s.toggleAppliance);

  let customIndex = 0;

  const handlePointerOver = (id: string) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = 'pointer';
    setHovered(id);
  };

  const handlePointerOut = (id: string) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = 'auto';
    if (useEnergyStore.getState().hoveredApplianceId === id) {
      setHovered(null);
    }
  };

  const handleClick = (app: ApplianceState) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    void toggleAppliance(app.id, !app.active);
  };

  return (
    <group>
      {appliances.map((app) => {
        const kind = matchKind(app);
        const isHovered = hoveredId === app.id;
        const wasShed = shedFlashIds.includes(app.id) && !app.active;

        let anchor: AnchorCoords;
        let modelNode: JSX.Element;

        if (kind === 'refrigerator') {
          anchor = LABEL_ANCHORS.refrigerator;
          modelNode = <Refrigerator3D active={app.active} />;
        } else if (kind === 'lighting') {
          anchor = LABEL_ANCHORS.lighting;
          modelNode = <RoomLighting3D active={app.active} />;
        } else if (kind === 'wi-fi router') {
          anchor = LABEL_ANCHORS['wi-fi router'];
          modelNode = <WifiRouter3D active={app.active} />;
        } else if (kind === 'television') {
          anchor = LABEL_ANCHORS.television;
          modelNode = <Television3D active={app.active} />;
        } else if (kind === 'air conditioner') {
          anchor = LABEL_ANCHORS['air conditioner'];
          modelNode = <SplitAirConditioner3D active={app.active} />;
        } else if (kind === 'water heater') {
          anchor = LABEL_ANCHORS['water heater'];
          modelNode = <WaterHeater3D active={app.active} />;
        } else if (kind === 'washing machine') {
          anchor = LABEL_ANCHORS['washing machine'];
          modelNode = <WashingMachine3D active={app.active} />;
        } else if (kind === 'microwave') {
          anchor = LABEL_ANCHORS.microwave;
          modelNode = <Microwave3D active={app.active} />;
        } else {
          const idx = customIndex++;
          const zPos = -1.6 - idx * 0.36;
          anchor = [1.05, 1.85, zPos];
          modelNode = (
            <group position={[0.98, 1.48, zPos]}>
              <mesh castShadow>
                <boxGeometry args={[0.14, 0.28, 0.24]} />
                <meshStandardMaterial color="#272D34" metalness={0.5} roughness={0.35} />
              </mesh>
              <mesh position={[0.074, 0.05, 0]}>
                <sphereGeometry args={[0.022, 10, 10]} />
                <meshStandardMaterial
                  color={app.active ? '#34B37E' : '#586068'}
                  emissive={app.active ? '#34B37E' : '#000000'}
                  emissiveIntensity={app.active ? 1.8 : 0}
                />
              </mesh>
            </group>
          );
        }

        return (
          <group
            key={app.id}
            onPointerOver={handlePointerOver(app.id)}
            onPointerOut={handlePointerOut(app.id)}
            onClick={handleClick(app)}
          >
            {modelNode}

            {(isHovered || wasShed) && (
              <Html
                position={anchor}
                center
                distanceFactor={12}
                zIndexRange={[5, 0]}
                style={{ pointerEvents: 'none' }}
              >
                <div
                  style={{
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                    border: `1px solid ${wasShed ? 'var(--color-danger)' : 'var(--border-strong)'}`,
                    borderRadius: 8,
                    padding: '5px 9px',
                    fontSize: 11,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    boxShadow: 'var(--shadow-panel)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: wasShed
                        ? 'var(--color-danger)'
                        : app.active
                          ? 'var(--color-battery)'
                          : 'var(--text-muted)',
                    }}
                  />
                  <span>{app.name}</span>
                  <span className="mono" style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                    {app.ratedPowerKw.toFixed(2)} kW
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      padding: '1px 5px',
                      borderRadius: 4,
                      background: wasShed
                        ? 'var(--bg-danger)'
                        : app.active
                          ? 'var(--bg-battery)'
                          : 'var(--bg-recessed)',
                      color: wasShed
                        ? 'var(--color-danger)'
                        : app.active
                          ? 'var(--color-battery)'
                          : 'var(--text-muted)',
                    }}
                  >
                    {wasShed ? 'SHED' : app.active ? 'ON' : 'OFF'}
                  </span>
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}
