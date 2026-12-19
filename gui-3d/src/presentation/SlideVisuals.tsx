import { PresentationTemplateId } from '../store/useEnergyStore';
import { EnergyState } from '../types/energy';

interface SlideVisualsProps {
  slideIndex: number;
  template: PresentationTemplateId;
  simState: EnergyState | null;
}

interface Palette {
  cardFill: string;
  cardStroke: string;
  ink: string;
  muted: string;
  primary: string;
  accent: string;
  solar: string;
  grid: string;
  danger: string;
}

function getPalette(template: PresentationTemplateId): Palette {
  if (template === 'mission') {
    return {
      cardFill: 'rgba(10, 14, 20, 0.78)',
      cardStroke: 'rgba(255, 255, 255, 0.16)',
      ink: '#F6F8FA',
      muted: '#9AA7B5',
      primary: '#F5A623',
      accent: '#2ECC71',
      solar: '#F5A623',
      grid: '#E07A52',
      danger: '#F27457',
    };
  }
  return {
    cardFill: 'rgba(10, 23, 19, 0.68)',
    cardStroke: 'rgba(232, 213, 181, 0.25)',
    ink: '#F7F3EB',
    muted: '#B5C4BC',
    primary: '#E8D5B5',
    accent: '#34D399',
    solar: '#F5B971',
    grid: '#E08A63',
    danger: '#F87171',
  };
}

export function SlideVisuals({ slideIndex, template, simState }: SlideVisualsProps) {
  const p = getPalette(template);

  // Slide 1: UN SDG 7 Sun-Ring Emblem + 4-Member Role Cards
  if (slideIndex === 0) {
    const members = [
      { role: 'Member 1 · Ali', sub: 'Device & Appliance OOP' },
      { role: 'Member 2 · Aamer', sub: 'Solar, Battery & Grid' },
      { role: 'Member 3 · Youssef', sub: 'SmartHome & Simulation' },
      { role: 'Member 4 · Ahmed', sub: 'Exceptions, I/O & Tests' },
    ];
    return (
      <svg viewBox="0 0 640 164" className="pres-visual-svg" role="img" aria-label="UN SDG 7 Emblem and Team Roles">
        {/* Rotating UN SDG 7 Clean Energy Emblem */}
        <g transform="translate(82, 82)">
          <circle r="60" fill={p.cardFill} stroke={p.cardStroke} strokeWidth="1.2" />
          <g className="pres-svg-spin">
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <line
                key={deg}
                x1="0"
                y1="-32"
                x2="0"
                y2="-46"
                stroke={p.solar}
                strokeWidth="3"
                strokeLinecap="round"
                transform={`rotate(${deg})`}
              />
            ))}
          </g>
          <circle r="24" fill={p.solar} opacity="0.2" stroke={p.solar} strokeWidth="1.8" />
          <path d="M2 -14 L-8 2 L0 2 L-3 14 L8 -2 L0 -2 Z" fill={p.accent} />
          <text x="0" y="55" textAnchor="middle" fill={p.primary} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            SDG 7
          </text>
        </g>

        {/* 4-Member Grid */}
        {members.map((m, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const x = 172 + col * 228;
          const y = 16 + row * 68;
          return (
            <g key={m.role} transform={`translate(${x}, ${y})`}>
              <rect width="214" height="56" rx="9" fill={p.cardFill} stroke={p.cardStroke} strokeWidth="1.2" />
              <circle cx="16" cy="20" r="4" fill={idx % 2 === 0 ? p.accent : p.solar} />
              <text x="28" y="24" fill={p.ink} fontSize="12.5" fontWeight="700" fontFamily="Inter, sans-serif">
                {m.role}
              </text>
              <text x="28" y="42" fill={p.muted} fontSize="11" fontFamily="JetBrains Mono, monospace">
                {m.sub}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  // Slide 2: SmartHome Composition Hub Diagram
  if (slideIndex === 1) {
    const targets = [
      { label: 'SolarPanel', sub: 'PowerProducer · 4.0 kWp', y: 12, color: p.solar },
      { label: 'BatteryBank', sub: 'LFP Storage · 8.0 kWh', y: 50, color: p.accent },
      { label: 'GridConnection', sub: 'Smart Meter · 8.0 kW', y: 88, color: p.grid },
      { label: 'ArrayList<Appliance>', sub: '8 Polymorphic Loads', y: 126, color: p.primary },
    ];
    return (
      <svg viewBox="0 0 640 166" className="pres-visual-svg" role="img" aria-label="SmartHome Composition Diagram">
        {/* Central SmartHome Hub */}
        <rect x="18" y="42" width="176" height="82" rx="11" fill={p.cardFill} stroke={p.accent} strokeWidth="1.8" />
        <text x="106" y="72" textAnchor="middle" fill={p.accent} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          ORCHESTRATOR
        </text>
        <text x="106" y="94" textAnchor="middle" fill={p.ink} fontSize="17" fontWeight="700" fontFamily="Inter, sans-serif">
          SmartHome
        </text>
        <text x="106" y="112" textAnchor="middle" fill={p.muted} fontSize="10" fontFamily="JetBrains Mono, monospace">
          HourlySnapshot + Log
        </text>

        {targets.map((t) => {
          const midY = t.y + 15;
          return (
            <g key={t.label}>
              {/* UML Composition Diamond + Line */}
              <polygon points="194,83 203,77 212,83 203,89" fill={t.color} />
              <path
                d={`M 212 83 C 260 83, 270 ${midY}, 318 ${midY}`}
                fill="none"
                stroke={t.color}
                strokeWidth="1.7"
                opacity="0.82"
              />
              <circle cx="318" cy={midY} r="3" fill={t.color} />
              <rect x="326" y={t.y} width="292" height="30" rx="7" fill={p.cardFill} stroke={p.cardStroke} strokeWidth="1.1" />
              <text x="340" y={t.y + 19} fill={p.ink} fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {t.label}
              </text>
              <text x="606" y={t.y + 19} textAnchor="end" fill={p.muted} fontSize="10.5" fontFamily="Inter, sans-serif">
                {t.sub}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  // Slide 3: Mini UML Inheritance & Interface Hierarchy
  if (slideIndex === 2) {
    return (
      <svg viewBox="0 0 640 174" className="pres-visual-svg" role="img" aria-label="Abstraction and Inheritance Hierarchy">
        {/* EnergyDevice Abstract Root */}
        <rect x="200" y="6" width="180" height="40" rx="7" fill={p.cardFill} stroke={p.primary} strokeWidth="1.6" />
        <text x="290" y="21" textAnchor="middle" fill={p.primary} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          «abstract»
        </text>
        <text x="290" y="38" textAnchor="middle" fill={p.ink} fontSize="13" fontWeight="700" fontFamily="Inter, sans-serif">
          EnergyDevice
        </text>

        {/* Inheritance Lines from EnergyDevice */}
        <line x1="290" y1="46" x2="290" y2="62" stroke={p.muted} strokeWidth="1.4" />
        <line x1="125" y1="62" x2="455" y2="62" stroke={p.muted} strokeWidth="1.4" />
        <line x1="125" y1="62" x2="125" y2="74" stroke={p.muted} strokeWidth="1.4" />
        <line x1="455" y1="62" x2="455" y2="74" stroke={p.muted} strokeWidth="1.4" />

        {/* SolarPanel */}
        <rect x="44" y="74" width="162" height="36" rx="7" fill={p.cardFill} stroke={p.solar} strokeWidth="1.4" />
        <text x="125" y="96" textAnchor="middle" fill={p.ink} fontSize="12.5" fontWeight="700" fontFamily="Inter, sans-serif">
          SolarPanel
        </text>

        {/* PowerProducer Interface */}
        <line x1="125" y1="110" x2="125" y2="126" stroke={p.solar} strokeWidth="1.3" strokeDasharray="4 3" />
        <rect x="44" y="126" width="162" height="38" rx="7" fill={p.cardFill} stroke={p.solar} strokeWidth="1.2" strokeDasharray="5 3" />
        <text x="125" y="141" textAnchor="middle" fill={p.solar} fontSize="9" fontFamily="JetBrains Mono, monospace">
          «interface»
        </text>
        <text x="125" y="156" textAnchor="middle" fill={p.ink} fontSize="11.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
          PowerProducer
        </text>

        {/* Appliance Abstract */}
        <rect x="372" y="74" width="166" height="36" rx="7" fill={p.cardFill} stroke={p.accent} strokeWidth="1.5" />
        <text x="455" y="88" textAnchor="middle" fill={p.accent} fontSize="9" fontFamily="JetBrains Mono, monospace">
          «abstract»
        </text>
        <text x="455" y="103" textAnchor="middle" fill={p.ink} fontSize="12.5" fontWeight="700" fontFamily="Inter, sans-serif">
          Appliance
        </text>

        {/* PowerConsumer Interface */}
        <line x1="538" y1="92" x2="554" y2="92" stroke={p.accent} strokeWidth="1.3" strokeDasharray="4 3" />
        <rect x="554" y="70" width="76" height="44" rx="7" fill={p.cardFill} stroke={p.accent} strokeWidth="1.2" strokeDasharray="4 3" />
        <text x="592" y="87" textAnchor="middle" fill={p.accent} fontSize="8.5" fontFamily="JetBrains Mono, monospace">
          «interface»
        </text>
        <text x="592" y="102" textAnchor="middle" fill={p.ink} fontSize="9.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
          Consumer
        </text>

        {/* Critical vs NonCritical Subclasses */}
        <line x1="455" y1="110" x2="455" y2="120" stroke={p.muted} strokeWidth="1.3" />
        <line x1="340" y1="120" x2="555" y2="120" stroke={p.muted} strokeWidth="1.3" />
        <line x1="340" y1="120" x2="340" y2="130" stroke={p.muted} strokeWidth="1.3" />
        <line x1="555" y1="120" x2="555" y2="130" stroke={p.muted} strokeWidth="1.3" />

        <rect x="256" y="130" width="168" height="34" rx="7" fill={p.cardFill} stroke={p.accent} strokeWidth="1.4" />
        <text x="340" y="151" textAnchor="middle" fill={p.accent} fontSize="11.5" fontWeight="700" fontFamily="Inter, sans-serif">
          CriticalAppliance
        </text>

        <rect x="462" y="130" width="168" height="34" rx="7" fill={p.cardFill} stroke={p.grid} strokeWidth="1.4" />
        <text x="546" y="151" textAnchor="middle" fill={p.grid} fontSize="11.5" fontWeight="700" fontFamily="Inter, sans-serif">
          NonCriticalAppliance
        </text>
      </svg>
    );
  }

  // Slide 4: 24-Hour Solar Bell Curve (SUNNY 100%, CLOUDY 45%, RAINY 15%)
  if (slideIndex === 3) {
    const buildCurvePath = (scale: number) => {
      const pts: string[] = [];
      for (let h = 0; h <= 24; h += 0.5) {
        const x = 44 + (h / 24) * 560;
        let kw = 0;
        if (h >= 6 && h <= 18) {
          kw = 3.4 * scale * Math.sin((Math.PI * (h - 6)) / 12);
        }
        const y = 132 - (kw / 3.6) * 102;
        pts.push(`${h === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      return pts.join(' ');
    };
    const sunnyPath = buildCurvePath(1.0);
    const sunnyFill = `${sunnyPath} L 604 132 L 44 132 Z`;
    const cloudyPath = buildCurvePath(0.45);
    const rainyPath = buildCurvePath(0.15);

    return (
      <svg viewBox="0 0 640 166" className="pres-visual-svg" role="img" aria-label="24-Hour Solar Generation Curve">
        <rect x="8" y="6" width="624" height="154" rx="10" fill={p.cardFill} stroke={p.cardStroke} strokeWidth="1.2" />
        {/* Axes & Gridlines */}
        <line x1="44" y1="30" x2="604" y2="30" stroke={p.cardStroke} strokeDasharray="3 4" />
        <line x1="44" y1="81" x2="604" y2="81" stroke={p.cardStroke} strokeDasharray="3 4" />
        <line x1="44" y1="132" x2="604" y2="132" stroke={p.muted} strokeWidth="1.2" />
        {[0, 6, 12, 18, 24].map((h) => {
          const x = 44 + (h / 24) * 560;
          return (
            <text key={h} x={x} y="149" textAnchor="middle" fill={p.muted} fontSize="10" fontFamily="JetBrains Mono, monospace">
              {String(h).padStart(2, '0')}:00
            </text>
          );
        })}

        <path d={sunnyFill} fill={p.solar} opacity="0.14" />
        <path d={sunnyPath} fill="none" stroke={p.solar} strokeWidth="2.6" />
        <path d={cloudyPath} fill="none" stroke={p.primary} strokeWidth="2" strokeDasharray="6 3" />
        <path d={rainyPath} fill="none" stroke={p.grid} strokeWidth="1.8" />

        {/* Peak 12:00 Marker */}
        <circle cx="324" cy="35.7" r="4.5" fill={p.solar} />
        <text x="324" y="23" textAnchor="middle" fill={p.solar} fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          PEAK 3.40 kW (12:00)
        </text>

        {/* Non-overlapping Legend in 18:00-24:00 Night Zone */}
        <rect x="468" y="18" width="152" height="68" rx="7" fill="rgba(0,0,0,0.22)" stroke={p.cardStroke} strokeWidth="1" />
        <line x1="478" y1="35" x2="496" y2="35" stroke={p.solar} strokeWidth="2.6" />
        <text x="502" y="39" fill={p.solar} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          SUNNY 3.40 kW
        </text>
        <line x1="478" y1="53" x2="496" y2="53" stroke={p.primary} strokeWidth="2" strokeDasharray="5 3" />
        <text x="502" y="57" fill={p.primary} fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
          CLOUDY 1.53 kW
        </text>
        <line x1="478" y1="71" x2="496" y2="71" stroke={p.grid} strokeWidth="1.8" />
        <text x="502" y="75" fill={p.grid} fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
          RAINY 0.51 kW
        </text>
      </svg>
    );
  }

  // Slide 5: Battery SOC Gauge + 40% Reserve Floor & 8 kW Grid Meter Bar
  if (slideIndex === 4) {
    return (
      <svg viewBox="0 0 640 162" className="pres-visual-svg" role="img" aria-label="BatteryBank and GridConnection Gauges">
        {/* Left: BatteryBank */}
        <rect x="10" y="10" width="302" height="142" rx="10" fill={p.cardFill} stroke={p.cardStroke} strokeWidth="1.2" />
        <text x="26" y="33" fill={p.accent} fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          BATTERYBANK · 8.0 kWh LFP
        </text>
        <text x="26" y="54" fill={p.ink} fontSize="18" fontWeight="700" fontFamily="Inter, sans-serif">
          80% SOC (6.40 kWh)
        </text>
        {/* Battery Bar */}
        <rect x="26" y="70" width="268" height="30" rx="6" fill="rgba(255,255,255,0.06)" stroke={p.cardStroke} />
        {/* 40% Reserve Zone (268 * 0.4 = 107.2) */}
        <rect x="26" y="70" width="107" height="30" rx="6" fill={p.solar} opacity="0.28" />
        {/* 40%..80% Usable Zone */}
        <rect x="133" y="70" width="107" height="30" fill={p.accent} opacity="0.78" />
        <line x1="133" y1="64" x2="133" y2="106" stroke={p.solar} strokeWidth="2.2" />
        <text x="133" y="122" textAnchor="middle" fill={p.solar} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          40% RESERVE FLOOR
        </text>
        <text x="26" y="140" fill={p.muted} fontSize="10" fontFamily="JetBrains Mono, monospace">
          95% Efficiency · 2.0 kW Chg / 3.0 kW Out
        </text>

        {/* Right: GridConnection */}
        <rect x="328" y="10" width="302" height="142" rx="10" fill={p.cardFill} stroke={p.cardStroke} strokeWidth="1.2" />
        <text x="344" y="33" fill={p.grid} fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          GRIDCONNECTION · SMART METER
        </text>
        <text x="344" y="54" fill={p.ink} fontSize="18" fontWeight="700" fontFamily="Inter, sans-serif">
          8.00 kW Max Cap
        </text>
        <rect x="344" y="70" width="268" height="30" rx="6" fill="rgba(255,255,255,0.06)" stroke={p.cardStroke} />
        <rect x="344" y="70" width="150" height="30" rx="6" fill={p.grid} opacity="0.72" />
        <line x1="600" y1="64" x2="600" y2="106" stroke={p.danger} strokeWidth="2.2" />
        <text x="600" y="122" textAnchor="end" fill={p.danger} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          OVERLOAD LIMIT 8.0 kW
        </text>
        <text x="344" y="140" fill={p.muted} fontSize="10" fontFamily="JetBrains Mono, monospace">
          Flat Tariff: 2.00 EGP / kWh
        </text>
      </svg>
    );
  }

  // Slide 6: Comparable<Appliance> Power-Ranked Bars + Eco Mode Shedding
  if (slideIndex === 5) {
    const bars = [
      { name: 'Water Heater', kw: 2.0, tag: 'NON-CRIT · SHED #1', color: p.danger },
      { name: 'Air Conditioner', kw: 1.5, tag: 'NON-CRIT · SHED #2', color: p.solar },
      { name: 'Microwave', kw: 1.2, tag: 'NON-CRIT · SHED #3', color: p.grid },
      { name: 'Refrigerator', kw: 0.18, tag: 'CRITICAL · KEEP ON', color: p.accent },
      { name: 'Lighting', kw: 0.15, tag: 'CRITICAL · KEEP ON', color: p.accent },
    ];
    return (
      <svg viewBox="0 0 640 166" className="pres-visual-svg" role="img" aria-label="Comparable Appliance Power Ranking">
        <rect x="8" y="6" width="624" height="154" rx="10" fill={p.cardFill} stroke={p.cardStroke} strokeWidth="1.2" />
        {bars.map((b, idx) => {
          const y = 18 + idx * 27;
          const w = Math.max(16, (b.kw / 2.0) * 280);
          return (
            <g key={b.name}>
              <text x="24" y={y + 15} fill={p.ink} fontSize="11.5" fontWeight="600" fontFamily="Inter, sans-serif">
                {b.name}
              </text>
              <rect x="148" y={y + 3} width="280" height="15" rx="4" fill="rgba(255,255,255,0.06)" />
              <rect x="148" y={y + 3} width={w} height="15" rx="4" fill={b.color} opacity="0.88" />
              <text x="440" y={y + 14} fill={p.ink} fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {b.kw.toFixed(2)} kW
              </text>
              <text x="616" y={y + 14} textAnchor="end" fill={b.color} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {b.tag}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  // Slide 7: Night Blackout Split Load-Shedding Schematic
  if (slideIndex === 6) {
    return (
      <svg viewBox="0 0 640 166" className="pres-visual-svg" role="img" aria-label="Blackout Load Shedding Schematic">
        {/* Left Supply Boxes */}
        <rect x="14" y="14" width="174" height="58" rx="9" fill={p.cardFill} stroke={p.danger} strokeWidth="1.6" />
        <text x="101" y="37" textAnchor="middle" fill={p.danger} fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          UTILITY GRID
        </text>
        <text x="101" y="57" textAnchor="middle" fill={p.ink} fontSize="14" fontWeight="700" fontFamily="Inter, sans-serif">
          OFFLINE (0.0 kW)
        </text>

        <rect x="14" y="94" width="174" height="58" rx="9" fill={p.cardFill} stroke={p.accent} strokeWidth="1.6" />
        <text x="101" y="117" textAnchor="middle" fill={p.accent} fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          LFP EMERGENCY
        </text>
        <text x="101" y="137" textAnchor="middle" fill={p.ink} fontSize="13.5" fontWeight="700" fontFamily="Inter, sans-serif">
          Reserve Unlocked
        </text>

        {/* Flow Paths */}
        <path d="M 188 123 C 235 123, 240 46, 286 46" fill="none" stroke={p.accent} strokeWidth="2.4" />
        <path d="M 188 43 L 286 123" fill="none" stroke={p.danger} strokeWidth="1.6" strokeDasharray="5 4" />

        {/* Right Critical vs Non-Critical Buses */}
        <rect x="292" y="14" width="334" height="64" rx="9" fill={p.cardFill} stroke={p.accent} strokeWidth="1.6" />
        <text x="310" y="35" fill={p.accent} fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          CRITICAL BUS · PROTECTED ONLINE (0.35 kW)
        </text>
        <text x="310" y="58" fill={p.ink} fontSize="13" fontWeight="600" fontFamily="Inter, sans-serif">
          Refrigerator · Lighting · Wi-Fi Router
        </text>

        <rect x="292" y="92" width="334" height="60" rx="9" fill={p.cardFill} stroke={p.danger} strokeWidth="1.3" opacity="0.85" />
        <text x="310" y="113" fill={p.danger} fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          NON-CRITICAL BUS · AUTO-SHED
        </text>
        <text x="310" y="135" fill={p.muted} fontSize="12.5" fontFamily="Inter, sans-serif">
          Air Conditioner · Water Heater · Washer · Microwave
        </text>
      </svg>
    );
  }

  // Slide 8: Exceptions, Atomic File I/O & 16/16 JUnit 5 Pass
  if (slideIndex === 7) {
    return (
      <svg viewBox="0 0 640 164" className="pres-visual-svg" role="img" aria-label="Exceptions, File I/O and JUnit 5 Verification">
        {/* Top Flow: SmartHome -> HomeFileManager -> Outputs */}
        <rect x="12" y="12" width="150" height="58" rx="9" fill={p.cardFill} stroke={p.cardStroke} strokeWidth="1.3" />
        <text x="87" y="36" textAnchor="middle" fill={p.muted} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          STATE SNAPSHOT
        </text>
        <text x="87" y="55" textAnchor="middle" fill={p.ink} fontSize="14" fontWeight="700" fontFamily="Inter, sans-serif">
          SmartHome
        </text>

        <line x1="162" y1="41" x2="206" y2="41" stroke={p.primary} strokeWidth="2" />
        <polygon points="204,36 214,41 204,46" fill={p.primary} />

        <rect x="216" y="12" width="184" height="58" rx="9" fill={p.cardFill} stroke={p.primary} strokeWidth="1.5" />
        <text x="308" y="35" textAnchor="middle" fill={p.primary} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          ATOMIC I/O LAYER
        </text>
        <text x="308" y="55" textAnchor="middle" fill={p.ink} fontSize="13.5" fontWeight="700" fontFamily="Inter, sans-serif">
          HomeFileManager
        </text>

        <line x1="400" y1="41" x2="436" y2="27" stroke={p.accent} strokeWidth="1.7" />
        <line x1="400" y1="41" x2="436" y2="57" stroke={p.solar} strokeWidth="1.7" />

        <rect x="440" y="10" width="188" height="28" rx="6" fill={p.cardFill} stroke={p.accent} strokeWidth="1.2" />
        <text x="534" y="28" textAnchor="middle" fill={p.ink} fontSize="11" fontWeight="600" fontFamily="JetBrains Mono, monospace">
          home_data.txt
        </text>

        <rect x="440" y="44" width="188" height="28" rx="6" fill={p.cardFill} stroke={p.solar} strokeWidth="1.2" />
        <text x="534" y="62" textAnchor="middle" fill={p.ink} fontSize="11" fontWeight="600" fontFamily="JetBrains Mono, monospace">
          sdg7-energy-report.txt
        </text>

        {/* Bottom Exception Shields & JUnit Pass Pill */}
        <rect x="12" y="92" width="206" height="58" rx="9" fill={p.cardFill} stroke={p.grid} strokeWidth="1.4" />
        <text x="28" y="114" fill={p.grid} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          CHECKED GUARD #1
        </text>
        <text x="28" y="135" fill={p.ink} fontSize="13" fontWeight="700" fontFamily="Inter, sans-serif">
          OverloadException
        </text>

        <rect x="230" y="92" width="212" height="58" rx="9" fill={p.cardFill} stroke={p.danger} strokeWidth="1.4" />
        <text x="246" y="114" fill={p.danger} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          CHECKED GUARD #2
        </text>
        <text x="246" y="135" fill={p.ink} fontSize="13" fontWeight="700" fontFamily="Inter, sans-serif">
          BatteryDepletedException
        </text>

        <rect x="454" y="92" width="174" height="58" rx="9" fill={p.cardFill} stroke={p.accent} strokeWidth="1.8" />
        <text x="541" y="114" textAnchor="middle" fill={p.accent} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          JUNIT 5 VERIFIED
        </text>
        <text x="541" y="136" textAnchor="middle" fill={p.ink} fontSize="15" fontWeight="700" fontFamily="Inter, sans-serif">
          16 / 16 PASS
        </text>
      </svg>
    );
  }

  // Slide 9: UN SDG 7 Clean Energy Donut Ring + CO2 & Savings Highlights
  const hasLive = Boolean(simState && simState.totalSimulatedHours > 0);
  const cleanPct = hasLive ? simState!.totals.cleanEnergyPercentage : 78.4;
  const co2Kg = hasLive ? simState!.totals.co2PreventedKg : 11.2;
  const savedEgp = hasLive ? simState!.totals.totalCostSavedEgp : 44.8;
  const labelTag = hasLive ? `LIVE (${simState!.totalSimulatedHours}h)` : '24H BENCHMARK';

  const r = 48;
  const circ = 2 * Math.PI * r;
  const clampedPct = Math.max(0, Math.min(100, cleanPct));
  const dash = (clampedPct / 100) * circ;

  return (
    <svg viewBox="0 0 640 162" className="pres-visual-svg" role="img" aria-label="UN SDG 7 Impact Metrics">
      {/* Donut Ring */}
      <g transform="translate(86, 81)">
        <circle r="66" fill={p.cardFill} stroke={p.cardStroke} strokeWidth="1.2" />
        <circle r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="12" />
        <circle
          r={r}
          fill="none"
          stroke={p.accent}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${dash.toFixed(1)} ${circ.toFixed(1)}`}
          transform="rotate(-90)"
        />
        <text x="0" y="-2" textAnchor="middle" fill={p.ink} fontSize="18" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          {cleanPct.toFixed(1)}%
        </text>
        <text x="0" y="15" textAnchor="middle" fill={p.accent} fontSize="9" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          CLEAN SHARE
        </text>
      </g>

      {/* Highlight Metric Cards */}
      <rect x="174" y="14" width="218" height="134" rx="11" fill={p.cardFill} stroke={p.cardStroke} strokeWidth="1.2" />
      <text x="192" y="40" fill={p.solar} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
        CO2 PREVENTED · {labelTag}
      </text>
      <text x="192" y="78" fill={p.ink} fontSize="26" fontWeight="700" fontFamily="JetBrains Mono, monospace">
        {co2Kg.toFixed(2)} kg
      </text>
      <text x="192" y="106" fill={p.muted} fontSize="11.5" fontFamily="Inter, sans-serif">
        Emission factor: 0.50 kg CO2 / kWh
      </text>
      <text x="192" y="128" fill={p.accent} fontSize="10.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
        SDG 7.2 · Renewable Share
      </text>

      <rect x="408" y="14" width="220" height="134" rx="11" fill={p.cardFill} stroke={p.cardStroke} strokeWidth="1.2" />
      <text x="426" y="40" fill={p.accent} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
        COST SAVED · {labelTag}
      </text>
      <text x="426" y="78" fill={p.ink} fontSize="26" fontWeight="700" fontFamily="JetBrains Mono, monospace">
        {savedEgp.toFixed(2)} EGP
      </text>
      <text x="426" y="106" fill={p.muted} fontSize="11.5" fontFamily="Inter, sans-serif">
        Flat utility rate: 2.00 EGP / kWh
      </text>
      <text x="426" y="128" fill={p.primary} fontSize="10.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
        SDG 7.1 · Affordable Energy
      </text>
    </svg>
  );
}
