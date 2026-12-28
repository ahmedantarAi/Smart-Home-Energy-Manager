import { PresentationTemplateId } from '../store/useEnergyStore';
import { WeatherType } from '../types/energy';

export interface PresentationTemplateMeta {
  id: PresentationTemplateId;
  keyNumber: '1' | '2';
  name: string;
  subtitle: string;
}

export const PRESENTATION_TEMPLATES: PresentationTemplateMeta[] = [
  {
    id: 'documentary',
    keyNumber: '1',
    name: 'SDG 7 Documentary',
    subtitle: 'Warm Forest-Slate Editorial',
  },
  {
    id: 'mission',
    keyNumber: '2',
    name: 'Mission Control',
    subtitle: 'Matte Obsidian Telemetry',
  },
];

export interface SlideStat {
  label: string;
  value: string;
  accent?: 'solar' | 'battery' | 'grid' | 'danger' | 'neutral';
}

export interface PresentationSlide {
  index: number;
  code: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  bullets: string[];
  classPills: string[];
  stats: SlideStat[];
  attribution: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  orbitSpeed?: number;
  cutaway: boolean;
  hour: number;
  missionHour?: number;
  documentaryHour?: number;
  weather: WeatherType;
  blackoutMode: boolean;
  isCover?: boolean;
  isFinale?: boolean;
}

export const PRESENTATION_SLIDES: PresentationSlide[] = [
  {
    index: 0,
    code: '01',
    eyebrow: 'UN SDG 7 · AFFORDABLE & CLEAN ENERGY',
    title: 'EcoPulse Smart Home Energy & Solar Manager',
    subtitle:
      'An object-oriented microgrid simulator orchestrating solar generation, LFP storage, and automated load protection on a live 3D villa.',
    bullets: [
      'Prioritizes clean rooftop solar before battery discharge or utility grid import',
      'Protects critical household circuits automatically during grid blackouts',
      'Tracks EGP cost savings and avoided CO2 emissions across 24-hour cycles',
    ],
    classPills: ['SmartHome', 'SolarPanel', 'BatteryBank', 'GridConnection', 'Appliance'],
    stats: [
      { label: 'Architecture', value: '32 Java Classes', accent: 'neutral' },
      { label: 'OOP Pillars', value: '8 / 8 Covered', accent: 'battery' },
      { label: 'UN Goal', value: 'SDG 7 Clean Energy', accent: 'solar' },
    ],
    attribution: 'Team EcoPulse · Ali, Aamer, Youssef & Ahmed',
    cameraPos: [18.6, 10.4, 18.6],
    cameraTarget: [0.0, 1.6, 0.0],
    orbitSpeed: 0.08,
    cutaway: false,
    hour: 17.35,
    missionHour: 18.8,
    documentaryHour: 17.2,
    weather: 'SUNNY',
    blackoutMode: false,
    isCover: true,
  },
  {
    index: 1,
    code: '02',
    eyebrow: 'COMPOSITION & SYSTEM ARCHITECTURE',
    title: 'SmartHome Composes Every Energy Subsystem',
    subtitle:
      'One central orchestrator owns the solar array, battery bank, smart meter, and unified appliance fleet.',
    bullets: [
      'Owns dedicated SolarPanel, BatteryBank, and GridConnection components',
      'Manages all household loads through a single ArrayList of Appliance objects',
      'Logs immutable HourlySnapshot records and structured LogEntry diagnostics',
    ],
    classPills: ['SmartHome', 'SolarPanel', 'BatteryBank', 'GridConnection', 'HourlySnapshot'],
    stats: [
      { label: 'Appliances', value: '8 Managed Loads', accent: 'neutral' },
      { label: 'Telemetry', value: 'Snapshot History', accent: 'battery' },
      { label: 'Pattern', value: 'Composition', accent: 'solar' },
    ],
    attribution: 'System Architecture · Full 4-Member Integration',
    cameraPos: [16.0, 13.0, 16.0],
    cameraTarget: [0.0, 1.5, -0.3],
    cutaway: true,
    hour: 11.5,
    missionHour: 18.5,
    documentaryHour: 10.0,
    weather: 'SUNNY',
    blackoutMode: false,
  },
  {
    index: 2,
    code: '03',
    eyebrow: 'ABSTRACTION, INHERITANCE & INTERFACES',
    title: 'Layered Device Hierarchy & Role Contracts',
    subtitle:
      'Abstract base classes enforce shared identity while interfaces decouple energy production from household consumption.',
    bullets: [
      'EnergyDevice abstract root validates IDs, names, and defensive Date copies',
      'Appliance extends EnergyDevice and specializes into Critical vs Non-Critical',
      'PowerProducer and PowerConsumer interfaces standardize energy dispatch',
    ],
    classPills: ['EnergyDevice', 'Appliance', 'CriticalAppliance', 'NonCriticalAppliance', 'PowerConsumer', 'PowerProducer'],
    stats: [
      { label: 'Abstract Bases', value: '2 Classes', accent: 'neutral' },
      { label: 'Interfaces', value: '2 Contracts', accent: 'solar' },
      { label: 'Critical Loads', value: '3 Protected', accent: 'battery' },
    ],
    attribution: 'Member 1 · Ali (Device & Appliance Hierarchy)',
    cameraPos: [0.8, 9.2, 13.2],
    cameraTarget: [0.2, 1.35, -0.45],
    cutaway: true,
    hour: 13.0,
    missionHour: 19.0,
    documentaryHour: 11.4,
    weather: 'SUNNY',
    blackoutMode: false,
  },
  {
    index: 3,
    code: '04',
    eyebrow: 'SOLAR PHYSICS & WEATHER ENGINE',
    title: 'Daylight Irradiance & Dynamic Weather Scaling',
    subtitle:
      'Monocrystalline rooftop generation follows a smooth daylight sine curve scaled by real-time sky conditions.',
    bullets: [
      '4.0 kWp array with 85% system efficiency delivers 3.40 kW at sunny noon',
      'Weather engine scales output cleanly: Sunny 100%, Cloudy 45%, Rainy 15%',
      'Enforces valid hour bounds (0–23) and zero night generation outside sunrise/sunset',
    ],
    classPills: ['SolarPanel', 'PowerProducer', 'Weather'],
    stats: [
      { label: 'Rated Array', value: '4.00 kWp', accent: 'solar' },
      { label: 'Noon Peak', value: '3.40 kW', accent: 'solar' },
      { label: 'Cloud / Rain', value: '45% / 15%', accent: 'neutral' },
    ],
    attribution: 'Member 2 · Aamer (Generation & Weather Model)',
    cameraPos: [8.2, 9.4, 8.8],
    cameraTarget: [0.2, 4.35, -0.85],
    cutaway: false,
    hour: 12.0,
    missionHour: 17.6,
    documentaryHour: 12.5,
    weather: 'SUNNY',
    blackoutMode: false,
  },
  {
    index: 4,
    code: '05',
    eyebrow: 'STORAGE & UTILITY METER ENGINEERING',
    title: 'LFP Battery Reserve & Grid Connection Limits',
    subtitle:
      'Bi-directional battery storage cushions solar surpluses while enforcing a strict 40% reserve floor and 8.0 kW meter cap.',
    bullets: [
      '8.0 kWh LFP capacity with 95% efficiency, 2.0 kW charge, and 3.0 kW output limits',
      'Normal operation protects the 40% reserve floor; blackout unlocks emergency power',
      'GridConnection meters imported kWh at 2.00 EGP/kWh and guards the 8.0 kW cap',
    ],
    classPills: ['BatteryBank', 'GridConnection', 'EnergyDevice'],
    stats: [
      { label: 'LFP Capacity', value: '8.00 kWh', accent: 'battery' },
      { label: 'Reserve Floor', value: '40% Guard', accent: 'solar' },
      { label: 'Meter Cap', value: '8.00 kW', accent: 'grid' },
    ],
    attribution: 'Member 2 · Aamer (BatteryBank & GridConnection)',
    cameraPos: [12.4, 3.2, 4.4],
    cameraTarget: [5.8, 1.75, -0.15],
    cutaway: false,
    hour: 14.5,
    missionHour: 18.7,
    documentaryHour: 15.2,
    weather: 'SUNNY',
    blackoutMode: false,
  },
  {
    index: 5,
    code: '06',
    eyebrow: 'POLYMORPHISM, COMPARABLE & CLONEABLE',
    title: 'Dynamic Dispatch & Smart Eco Mode Shedding',
    subtitle:
      'A single polymorphic appliance collection powers uniform demand calculation, wattage sorting, and safe cloning.',
    bullets: [
      'Polymorphic consumePowerKw() respects both active state and autoDisconnected flags',
      'Comparable<Appliance> ranks devices by kW so Eco Mode sheds heaviest non-criticals first',
      'Cloneable creates independent appliance copies with deep-copied Date timestamps',
    ],
    classPills: ['Comparable<Appliance>', 'Cloneable', 'CriticalAppliance', 'NonCriticalAppliance'],
    stats: [
      { label: 'Shed #1', value: 'Water Heater (2.0 kW)', accent: 'danger' },
      { label: 'Shed #2', value: 'Air Cond. (1.5 kW)', accent: 'solar' },
      { label: 'Protected', value: 'Fridge · Light · Wi-Fi', accent: 'battery' },
    ],
    attribution: 'Members 1 & 3 · Ali & Youssef (Polymorphism & Eco Mode)',
    cameraPos: [-0.8, 6.8, 10.6],
    cameraTarget: [0.2, 1.4, -1.2],
    cutaway: true,
    hour: 14.0,
    missionHour: 19.2,
    documentaryHour: 16.0,
    weather: 'SUNNY',
    blackoutMode: false,
  },
  {
    index: 6,
    code: '07',
    eyebrow: '24H SIMULATION & BLACKOUT RESILIENCE',
    title: 'Hourly Dispatch & Grid Outage Survival',
    subtitle:
      'When the utility grid fails at night, emergency battery reserve unlocks to sustain essential critical circuits.',
    bullets: [
      'Unlocks battery storage below the 40% floor during off-grid blackout emergencies',
      'Automatically sheds non-critical appliances while keeping Fridge, Lighting, and Wi-Fi alive',
      'Records every hourly energy flow and shed decision into HourlySnapshot history',
    ],
    classPills: ['SmartHome', 'HourlySnapshot', 'LogEntry', 'BatteryBank'],
    stats: [
      { label: 'Grid Status', value: 'OFFLINE (Blackout)', accent: 'danger' },
      { label: 'Reserve Mode', value: 'Emergency Unlocked', accent: 'solar' },
      { label: 'Core Load', value: '0.35 kW Sustained', accent: 'battery' },
    ],
    attribution: 'Member 3 · Youssef (Simulation Engine & Blackout Logic)',
    cameraPos: [9.6, 7.0, 11.4],
    cameraTarget: [0.2, 1.4, -0.5],
    cutaway: true,
    hour: 21.5,
    missionHour: 21.5,
    documentaryHour: 21.5,
    weather: 'SUNNY',
    blackoutMode: true,
  },
  {
    index: 7,
    code: '08',
    eyebrow: 'EXCEPTION HANDLING, FILE I/O & TESTING',
    title: 'Checked Safety Guards, Atomic Saves & 8 Unit Tests',
    subtitle:
      'Custom checked exceptions prevent unsafe electrical loads while atomic text persistence safeguards every session.',
    bullets: [
      'OverloadException blocks appliance toggles or grid imports above the 8.0 kW meter cap',
      'BatteryDepletedException flags total off-grid exhaustion if solar and storage hit zero',
      'HomeFileManager validates files before mutating state and passes all 8 JUnit 5 tests',
    ],
    classPills: ['OverloadException', 'BatteryDepletedException', 'HomeFileManager', 'SmartHomeTest'],
    stats: [
      { label: 'Save File', value: 'home_data.txt', accent: 'neutral' },
      { label: 'SDG Report', value: 'sdg7-energy-report.txt', accent: 'solar' },
      { label: 'JUnit 5 Suite', value: '8 / 8 Passing', accent: 'battery' },
    ],
    attribution: 'Member 4 · Ahmed (Exceptions, File I/O & QA Suite)',
    cameraPos: [14.2, 4.8, 9.2],
    cameraTarget: [6.2, 2.2, -1.2],
    cutaway: false,
    hour: 18.6,
    missionHour: 19.6,
    documentaryHour: 18.5,
    weather: 'SUNNY',
    blackoutMode: false,
  },
  {
    index: 8,
    code: '09',
    eyebrow: 'UN SDG 7 IMPACT & LIVE DEMO',
    title: 'Measurable Clean Energy Impact — Ready for Live Demo',
    subtitle:
      'Every simulated hour quantifies renewable share, EGP savings, and avoided carbon emissions on the live 3D smart villa.',
    bullets: [
      'Measures Clean Energy Share from direct rooftop solar and stored solar-battery delivery',
      'Computes real EGP savings compared against a grid-only residential electricity bill',
      'Launch the live simulator below to test weather shifts, blackouts, and appliance loads',
    ],
    classPills: ['UN SDG 7', 'SmartHome', 'HomeFileManager', 'WebBridgeServer', 'EcoPulse 3D'],
    stats: [
      { label: 'Clean Share', value: '78.4% (24h)', accent: 'battery' },
      { label: 'CO2 Avoided', value: '11.20 kg', accent: 'solar' },
      { label: 'Interactive Mode', value: 'Ready', accent: 'neutral' },
    ],
    attribution: 'EcoPulse Team · Click Launch Live Demo to Explore',
    cameraPos: [18.4, 10.2, 18.4],
    cameraTarget: [0.0, 1.6, 0.0],
    orbitSpeed: 0.075,
    cutaway: false,
    hour: 17.5,
    missionHour: 18.6,
    documentaryHour: 17.5,
    weather: 'SUNNY',
    blackoutMode: false,
    isFinale: true,
  },
];

export function getSlideTargetHour(
  slide: PresentationSlide,
  template: PresentationTemplateId,
): number {
  if (template === 'mission' && slide.missionHour !== undefined) {
    return slide.missionHour;
  }
  if (template === 'documentary' && slide.documentaryHour !== undefined) {
    return slide.documentaryHour;
  }
  return slide.hour;
}
