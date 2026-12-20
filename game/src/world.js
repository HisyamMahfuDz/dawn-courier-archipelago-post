// The archipelago: seeded islands, a harbour town, lighthouse, runway,
// post-rings and cargo meadows. Deterministic so every sortie matches.
import { PALETTE } from './config.js';

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const RUNWAY = {
  x: 350, z: -650, heading: Math.PI / 2, // Runway 09, pointing east
  length: 720, width: 64, elevation: 14,
  boxStart: -140, boxEnd: 60, // painted touchdown box, metres from centre
};

export function buildWorld() {
  const rnd = seededRandom(20261220);
  const islands = [
    { x: 0, z: -500, r: 1500, h: 46, name: 'Port Saffron', main: true },
    { x: -2100, z: 900, r: 760, h: 120, name: 'Gullrock' },
    { x: 1900, z: 700, r: 900, h: 150, name: 'Mount Ember' },
    { x: 600, z: 2300, r: 820, h: 70, name: 'Palm Cay' },
    { x: -1500, z: 2700, r: 640, h: 55, name: 'Turtle Isle' },
    { x: 2700, z: -1400, r: 700, h: 90, name: 'Kite Head' },
    { x: -2900, z: -1600, r: 620, h: 64, name: 'Mistral Rock' },
    { x: 1300, z: -2700, r: 780, h: 58, name: 'Low Shoal' },
    { x: -700, z: -3100, r: 560, h: 44, name: 'Brine Flat' },
  ];
  for (const isle of islands) {
    isle.wobble = Array.from({ length: 14 }, () => 0.78 + rnd() * 0.42);
    isle.fields = [];
    const fieldCount = isle.main ? 16 : 6;
    for (let i = 0; i < fieldCount; i++) {
      const a = rnd() * Math.PI * 2, d = rnd() * isle.r * 0.62;
      const fx = isle.x + Math.cos(a) * d, fz = isle.z + Math.sin(a) * d;
      if (isle.main && Math.abs(fz + 650) < 300 && fx > -500 && fx < 1100) continue;
      if (isle.main && fz < -700 && fz > -1600 && fx > -1150 && fx < 750) continue;
      isle.fields.push({
        x: isle.x + Math.cos(a) * d, z: isle.z + Math.sin(a) * d,
        w: 130 + rnd() * 240, d: 90 + rnd() * 170, rot: rnd() * Math.PI,
        tone: rnd(),
      });
    }
    isle.trees = [];
    const treeCount = isle.main ? 130 : 55;
    for (let i = 0; i < treeCount; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * isle.r * 0.86;
      const tx = isle.x + Math.cos(a) * d, tz = isle.z + Math.sin(a) * d;
      if (isle.main && Math.abs(tz + 650) < 240 && tx > -520 && tx < 1150) continue;
      if (isle.main && tz < -720 && tz > -1580 && tx > -1120 && tx < 720) continue;
      isle.trees.push({
        x: tx, z: tz,
        s: 13 + rnd() * 17, tone: rnd(),
      });
    }
  }

  // Harbour town on the south shore of Port Saffron, beside the runway.
  const buildings = [];
  const wallTones = [PALETTE.wallCream, PALETTE.wallPink, PALETTE.wallBlue, '#f6d8a8'];
  const roofTones = [PALETTE.roofRed, PALETTE.roofTeal, '#8a5a3b', '#b87333'];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 13; col++) {
      if (rnd() < 0.16) continue;
      const bx = -980 + col * 118 + (rnd() - 0.5) * 34;
      const bz = -1420 + row * 104 + (rnd() - 0.5) * 26;
      buildings.push({
        x: bx, z: bz, w: 52 + rnd() * 42, d: 46 + rnd() * 36,
        h: 34 + rnd() * (row === 3 ? 120 : 58),
        wall: wallTones[Math.floor(rnd() * wallTones.length)],
        roof: roofTones[Math.floor(rnd() * roofTones.length)],
        lit: rnd(),
      });
    }
  }
  // Church tower and harbour cranes give the town a skyline.
  buildings.push({ x: -330, z: -1120, w: 46, d: 46, h: 215, wall: '#f2e3c2', roof: PALETTE.roofTeal, lit: 0.9, tower: true });
  buildings.push({ x: 240, z: -1080, w: 60, d: 60, h: 150, wall: '#e8dcc0', roof: PALETTE.roofRed, lit: 0.7, tower: true });

  const boats = Array.from({ length: 16 }, (_, i) => ({
    x: -1600 + rnd() * 3400, z: -2300 + rnd() * 900,
    heading: rnd() * Math.PI * 2, speed: 3 + rnd() * 5,
    tone: rnd(), phase: i * 1.7,
  }));
  const clouds = Array.from({ length: 42 }, () => ({
    x: (rnd() - 0.5) * 9000, y: 520 + rnd() * 420, z: (rnd() - 0.5) * 9000,
    s: 180 + rnd() * 340, drift: 2 + rnd() * 4,
  }));
  const birds = Array.from({ length: 26 }, (_, i) => ({
    cx: -900 + rnd() * 2200, cy: 180 + rnd() * 220, cz: -1600 + rnd() * 2200,
    r: 120 + rnd() * 260, speed: 0.05 + rnd() * 0.08, phase: i * 2.39,
  }));

  const rings = [
    { x: -1050, y: 425, z: -1250 }, { x: -450, y: 470, z: -900 },
    { x: 150, y: 405, z: -1250 }, { x: 750, y: 490, z: -900 },
    { x: 1250, y: 435, z: -350 }, { x: 1050, y: 545, z: 350 },
    { x: 350, y: 470, z: 750 }, { x: -450, y: 525, z: 450 },
  ].map((r, i) => ({ ...r, radius: 62, done: false, index: i }));

  const meadows = [
    { x: -2100, z: 900, name: 'Gullrock meadow' },
    { x: 600, z: 2300, name: 'Palm Cay meadow' },
    { x: 2700, z: -1400, name: 'Kite Head meadow' },
  ].map((m, i) => ({ ...m, radius: 190, done: false, index: i }));

  return {
    islands, buildings, boats, clouds, birds, rings, meadows,
    lighthouse: { x: 1180, z: -1580, h: 190 },
    runway: RUNWAY,
  };
}

// Smooth island height at a point (0 over open sea).
export function terrainHeight(world, x, z) {
  let best = 0;
  for (const isle of world.islands) {
    const dx = x - isle.x, dz = z - isle.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isle.r;
    if (d < 1) {
      const dome = Math.cos(d * Math.PI * 0.5);
      best = Math.max(best, isle.h * dome * dome + 8);
    }
  }
  // Flatten the airfield plateau around the runway.
  const r = world.runway;
  const along = (x - r.x) * Math.sin(r.heading) + (z - r.z) * Math.cos(r.heading);
  const across = (x - r.x) * Math.cos(r.heading) - (z - r.z) * Math.sin(r.heading);
  if (Math.abs(along) < r.length * 0.72 && Math.abs(across) < 190) {
    const t = Math.min(1, Math.max(0, (190 - Math.abs(across)) / 120));
    best = best * (1 - t) + r.elevation * t;
  }
  return best;
}

export function onRunway(world, x, z) {
  const r = world.runway;
  const along = (x - r.x) * Math.sin(r.heading) + (z - r.z) * Math.cos(r.heading);
  const across = (x - r.x) * Math.cos(r.heading) - (z - r.z) * Math.sin(r.heading);
  return { along, across, inside: Math.abs(along) <= r.length / 2 && Math.abs(across) <= r.width / 2 };
}
