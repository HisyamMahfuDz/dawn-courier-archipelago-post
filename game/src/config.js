// Dawn Courier: Archipelago Post — shared tuning, missions and palette.
export const GAME_TITLE = 'DAWN COURIER';
export const GAME_SUBTITLE = 'Archipelago Post';
export const STALL_SPEED = 27;          // m/s — below this the wing lets go
export const MAX_SPEED_BASE = 92;       // m/s at full throttle, stock engine
export const WORLD_RADIUS = 5200;       // soft edge of the archipelago

export const PALETTE = {
  skyTop: '#2b4a8f', skyMid: '#7fb2e5', skyLow: '#ffd9a0', sun: '#fff3c4',
  seaDeep: '#14608c', seaLight: '#2e93b8', foam: '#dff6ff',
  sand: '#f2d492', grass: '#57a85a', grassDark: '#35784a', field: '#c9b458',
  rock: '#7a6a72', snow: '#f6f2ea', roofRed: '#c94f42', roofTeal: '#2e8b8b',
  wallCream: '#f6e7c8', wallPink: '#f2b8a0', wallBlue: '#a8c8e8',
  ink: '#10233d', panel: '#16283f', panelEdge: '#3d6a96',
  amber: '#ffb340', mint: '#5ee8b0', danger: '#ff5a4e', paper: '#fff6e0',
};

export const MISSIONS = [
  {
    id: 'rings', name: '1 · Sunrise Ring Run', short: 'RING RUN',
    brief: 'Thread 8 glowing post-rings over the harbour, the lighthouse and the strait. Clean centres pay bonus stamps.',
    goal: 8, timeLimit: 240, reward: 900,
    start: { x: -1500, y: 260, z: -1900, heading: 0.62 },
  },
  {
    id: 'cargo', name: '2 · Cargo for the Outer Isles', short: 'CARGO DROP',
    brief: 'Carry 3 mail crates to the marked drop meadows. Press SPACE over a meadow — low and slow lands closest.',
    goal: 3, timeLimit: 300, reward: 1200,
    start: { x: -1700, y: 300, z: -1500, heading: 0.9 },
  },
  {
    id: 'landing', name: '3 · Precision Landing', short: 'LANDING',
    brief: 'Bring her home: touch down inside the painted box on Runway 09, gentle and straight, before the fuel runs dry.',
    goal: 1, timeLimit: 240, reward: 1500,
    start: { x: -2600, y: 340, z: -420, heading: 1.35 },
  },
];

export const UPGRADES = [
  { id: 'engine', name: 'Twin-Spark Engine', cost: 600, max: 3,
    blurb: '+9 m/s top speed, stronger climb', icon: 'ENG' },
  { id: 'tank', name: 'Long-Range Tank', cost: 500, max: 3,
    blurb: '+35% fuel on every sortie', icon: 'FUEL' },
  { id: 'armor', name: 'Reinforced Hull', cost: 500, max: 3,
    blurb: 'Crash and gust damage cut by a third', icon: 'HULL' },
];

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDegrees(heading) {
  const deg = Math.round(((heading * 180 / Math.PI) % 360 + 360) % 360);
  return deg === 0 ? 360 : deg;
}
export function compassPoint(heading) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(headingDegrees(heading) / 45) % 8];
}
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
