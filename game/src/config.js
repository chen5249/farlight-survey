// Farlight Survey: every tunable number for the game lives here, so a balance
// change is one edit and the world, the physics and the HUD all read the same truth.
export const WORLD = {
  width: 5200,
  height: 3800,
  missionSeconds: 300,
  startFuel: 100,
  maxFuel: 100,
  thrustAccel: 240,
  maxSpeed: 260,
  drag: 0.15,
  scanRange: 250,
  scanCost: 4,
  scanCooldown: 1.0,
  scanMaxSpeed: 80,
  thrustBurn: 1.0,
  refuelRadius: 170,
  refuelRate: 30,
  baseName: 'Port Meridian',
};

export const SCAN = { pulseSeconds: 0.55, ringMax: 260 };

// Survey value of each site: planets pay their value, the two anomalies pay more,
// and the hidden world pays the most, so the map rewards going further.
export const BODIES = [
  { name: 'Virelia', kind: 'planet', resource: 'Helium-3', amount: 42, value: 40, radius: 64, palette: ['#7ec8e3', '#2b6cb0', '#a5d8ff'], orbit: 0 },
  { name: 'Keth-9', kind: 'planet', resource: 'Crystite', amount: 35, value: 45, radius: 52, palette: ['#f6ad55', '#9c4221', '#fbd38d'], orbit: 0 },
  { name: 'Emberfall', kind: 'planet', resource: 'Helium-3', amount: 28, value: 35, radius: 46, palette: ['#fc8181', '#742a2a', '#feb2b2'], orbit: 0 },
  { name: 'Thalassa Deep', kind: 'planet', resource: 'Water Ice', amount: 60, value: 40, radius: 70, palette: ['#63b3ed', '#1a365d', '#bee3f8'], orbit: 0 },
  { name: 'Cinderwake', kind: 'planet', resource: 'Crystite', amount: 48, value: 50, radius: 58, palette: ['#b794f4', '#44337a', '#d6bcfa'], orbit: 0 },
  { name: 'Myrrh', kind: 'planet', resource: 'Water Ice', amount: 33, value: 30, radius: 40, palette: ['#68d391', '#22543d', '#c6f6d5'], orbit: 0 },
  { name: 'Ostran', kind: 'planet', resource: 'Helium-3', amount: 55, value: 55, radius: 66, palette: ['#fbb6ce', '#97266d', '#fed7e2'], orbit: 0 },
  { name: 'Pellucida', kind: 'planet', resource: 'Crystite', amount: 26, value: 30, radius: 38, palette: ['#faf089', '#975a16', '#fefcbf'], orbit: 0 },
  { name: 'Vostok Prime', kind: 'planet', resource: 'Water Ice', amount: 70, value: 60, radius: 74, palette: ['#90cdf4', '#2a4365', '#ebf8ff'], orbit: 1 },
];

export const ANOMALIES = [
  { name: 'SS Halcyon', kind: 'derelict', resource: 'Relic Data', amount: 90, value: 120, radius: 34, palette: ['#e2e8f0', '#4a5568', '#a0aec0'] },
  { name: 'Comet Longyear', kind: 'comet', resource: 'Relic Data', amount: 70, value: 100, radius: 26, palette: ['#b2f5ea', '#234e52', '#e6fffa'] },
];

export const HIDDEN_WORLD = {
  name: 'Hollow Star', kind: 'planet', resource: 'Relic Data', amount: 120, value: 150, radius: 56,
  palette: ['#d6bcfa', '#553c9a', '#e9d8fd'],
};

export const FUEL_CACHES = [
  { name: 'Fuel Cache Alpha', amount: 50 },
  { name: 'Fuel Cache Beta', amount: 50 },
];

export const VIEW = { width: 1280, height: 800, hudHeight: 48, logWidth: 300 };

export const SHIP = { radius: 14, turnRate: 5.2 };
