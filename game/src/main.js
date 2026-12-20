// Dawn Courier: Archipelago Post — game state, sorties, scoring and loop.
import { MISSIONS, UPGRADES, clamp, formatClock } from './config.js';
import { buildWorld, terrainHeight, onRunway } from './world.js';
import { makePlane, stepFlight, ringPass } from './physics.js';
import { makeInput, flightAxes } from './input.js';
import { makeAudio } from './audio.js';
import { makeCamera, drawWorld, project } from './terrain.js';
import { drawChasePlane, drawCockpitFrame, drawYoke } from './aircraft.js';
import { drawHud } from './hud.js';
import { drawTitleScreen, drawPauseScreen, drawDebriefScreen, drawToast } from './screens.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = makeAudio();

const state = {
  mode: 'title', // title | flying | paused | debrief
  world: buildWorld(),
  plane: null, mission: null, missionIndex: 0,
  objective: 0, objectiveText: '', target: null,
  score: 0, stamps: 350, sorties: 0, unlocked: 1,
  upgrades: { engine: 0, tank: 0, armor: 0 },
  timeLeft: 0, elapsed: 0, cockpit: false, muted: false,
  cargoAboard: 0, crates: [], particles: [], trail: [], toast: null,
  result: null, gust: 0, shotMode: null, alarmTimer: 0,
};
state.plane = makePlane({ x: -1400, y: 310, z: -1750, heading: 0.7 }, state.upgrades);

function toast(text, seconds = 2.6) {
  state.toast = { text, until: state.elapsed + seconds };
}
function burst(x, y, z, tone, count = 26, spread = 26) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y, z,
      vx: (Math.random() - 0.5) * spread, vy: Math.random() * spread * 0.7,
      vz: (Math.random() - 0.5) * spread,
      life: 1.1 + Math.random() * 0.9, tone, size: 2.4 + Math.random() * 3.4,
    });
  }
}

function startMission(index) {
  state.missionIndex = index;
  state.mission = MISSIONS[index];
  state.world = buildWorld();
  state.plane = makePlane(state.mission.start, state.upgrades);
  state.objective = 0;
  state.timeLeft = state.mission.timeLimit;
  state.cargoAboard = state.mission.id === 'cargo' ? 3 : 0;
  state.crates = [];
  state.particles = [];
  state.trail = [];
  state.result = null;
  state.mode = 'flying';
  state.sorties += 1;
  updateObjective();
  toast(`${state.mission.short} — good flying, courier!`, 3);
  audio.unlock();
  statusEl.textContent = `${state.mission.name} started. ${state.objectiveText}`;
}

function updateObjective() {
  const m = state.mission;
  if (!m) { state.target = null; state.objectiveText = ''; return; }
  if (m.id === 'rings') {
    const ring = state.world.rings[state.objective];
    state.target = ring ?? null;
    state.objectiveText = ring
      ? `Thread ring ${state.objective + 1} of 8 — follow the amber arrow`
      : 'All rings threaded!';
  } else if (m.id === 'cargo') {
    const meadow = state.world.meadows[state.objective];
    state.target = meadow ?? null;
    state.objectiveText = meadow
      ? `Drop crate ${state.objective + 1} of 3 on ${meadow.name} — SPACE to release`
      : 'All crates delivered!';
  } else {
    state.target = { x: state.world.runway.x, z: state.world.runway.z };
    state.objectiveText = 'Land in the green box on Runway 09 — slow, straight, gentle';
  }
}

function finishSortie(won, message, bonusRows = []) {
  if (state.mode === 'debrief') return;
  const m = state.mission;
  const timeBonus = won ? Math.round(state.timeLeft) * 4 : 0;
  const hullBonus = won ? Math.round(Math.max(0, state.plane.hull)) * 3 : 0;
  const reward = won ? m.reward : Math.round(m.reward * 0.15);
  const gained = reward + timeBonus + hullBonus;
  state.score += gained;
  state.stamps += gained;
  if (won) {
    state.unlocked = Math.max(state.unlocked, Math.min(MISSIONS.length, state.missionIndex + 2));
    audio.fanfare();
    burst(state.plane.x, state.plane.y + 24, state.plane.z, '#ffb340', 60, 44);
    burst(state.plane.x, state.plane.y + 24, state.plane.z, '#5ee8b0', 44, 38);
  } else {
    audio.thud();
  }
  state.result = {
    won, message,
    rows: [
      ...bonusRows,
      ['Sortie reward', `✉ ${reward}`],
      ['Time bonus', `✉ ${timeBonus}`],
      ['Hull bonus', `✉ ${hullBonus}`],
      ['Total banked', `✉ ${gained}`],
    ].slice(0, 5),
  };
  state.mode = 'debrief';
  statusEl.textContent = won ? `Sortie complete. ${message}` : `Sortie lost. ${message}`;
}

function dropCrate() {
  if (state.mode !== 'flying' || state.mission?.id !== 'cargo' || state.cargoAboard <= 0) return;
  state.cargoAboard -= 1;
  state.crates.push({
    x: state.plane.x, y: state.plane.y - 6, z: state.plane.z,
    vx: Math.sin(state.plane.heading) * state.plane.speed * 0.55,
    vz: Math.cos(state.plane.heading) * state.plane.speed * 0.55,
    vy: -4, landed: false,
  });
  audio.drop();
  toast('Crate away — parachute open!', 1.8);
}

function updateCrates(dt) {
  for (const crate of state.crates) {
    if (crate.landed) continue;
    crate.vy = Math.max(crate.vy - dt * 14, -17); // parachute descent
    crate.vx *= 1 - dt * 0.55;
    crate.vz *= 1 - dt * 0.55;
    crate.x += (crate.vx + 3.2) * dt;
    crate.z += crate.vz * dt;
    crate.y += crate.vy * dt;
    const ground = Math.max(terrainHeight(state.world, crate.x, crate.z), 0);
    if (crate.y <= ground + 3) {
      crate.y = ground + 3;
      crate.landed = true;
      const meadow = state.world.meadows[state.objective];
      if (!meadow) continue;
      const dist = Math.hypot(crate.x - meadow.x, crate.z - meadow.z);
      if (dist <= meadow.radius * 1.9) {
        meadow.done = true;
        const points = Math.max(120, Math.round(620 - dist * 1.35));
        state.score += points;
        state.stamps += points;
        state.objective += 1;
        audio.chime(dist < meadow.radius * 0.5);
        burst(crate.x, crate.y + 16, crate.z, '#ffb340', 34, 30);
        toast(dist < meadow.radius * 0.5
          ? `Bullseye drop! +${points} ✉`
          : `Delivered to ${meadow.name} +${points} ✉`, 2.8);
        updateObjective();
        if (state.objective >= 3) {
          finishSortie(true, 'Every outer isle has its mail before breakfast. The harbour bell rings for you.',
            [['Crates delivered', '3 / 3']]);
        }
      } else {
        audio.thud();
        toast(`Crate lost in the rough (${Math.round(dist)} m off)`, 3);
        if (state.cargoAboard <= 0 && state.objective < 3) {
          finishSortie(false, 'The last crate vanished into the scrub. The outer isles will wait another dawn.',
            [['Crates delivered', `${state.objective} / 3`]]);
        }
      }
    }
  }
}

function updateFlying(dt) {
  // Vapour trail: a breadcrumb every few metres, capped for the renderer.
  const lastTrail = state.trail[state.trail.length - 1];
  if (!lastTrail || Math.hypot(state.plane.x - lastTrail.x, state.plane.z - lastTrail.z) > 16) {
    state.trail.push({ x: state.plane.x, y: state.plane.y - 4, z: state.plane.z });
    if (state.trail.length > 70) state.trail.shift();
  }
  const axes = flightAxes(input, canvas);
  const { events, gust } = stepFlight(state.plane, axes, state.world, dt, state.elapsed);
  state.gust = gust;
  state.timeLeft -= dt;
  audio.engine(state.plane.throttle, state.plane.speed, true);
  if (state.plane.stalled) {
    state.alarmTimer -= dt;
    if (state.alarmTimer <= 0) { audio.alarm(); state.alarmTimer = 0.55; }
  }
  for (const event of events) {
    if (event === 'crash-land' || event === 'crash-sea') {
      audio.thud();
      burst(state.plane.x, state.plane.y + 8, state.plane.z, '#ff8a5e', 36, 34);
      toast(event === 'crash-sea' ? 'Ditched in the strait!' : 'Heavy arrival — hull damaged!', 2.6);
      if (state.plane.hull <= 0) {
        finishSortie(false, 'The little mail plane will fly again — after a week in the hangar and some strong tea.',
          [['Hull remaining', '0%']]);
        return;
      }
    }
    if (event === 'rough-field') toast('Rough field landing — take off again at full throttle', 2.8);
    if (event === 'edge') toast('Open ocean that way — turn back to the archipelago', 2.2);
    if (event === 'touchdown') {
      const strip = onRunway(state.world, state.plane.x, state.plane.z);
      burst(state.plane.x, state.plane.y + 4, state.plane.z, '#e8e2d2', 22, 20);
      if (state.mission.id === 'landing') {
        const inBox = strip.along >= state.world.runway.boxStart && strip.along <= state.world.runway.boxEnd;
        const gentle = state.plane.speed < 62;
        if (inBox && gentle) {
          finishSortie(true, 'Greased it into the painted box. The postmaster is already stamping the logbook.',
            [['Touchdown', 'In the box ★'], ['Hull remaining', `${Math.round(state.plane.hull)}%`]]);
        } else if (strip.inside) {
          finishSortie(true, inBox ? 'Down in the box, if a touch brisk. Mail intact, dignity mostly intact.'
            : 'Safely down on Runway 09, outside the painted box. The crowd still applauds.',
            [['Touchdown', inBox ? 'In the box' : 'On runway'], ['Hull remaining', `${Math.round(state.plane.hull)}%`]]);
        }
        return;
      }
      toast('Touchdown on Runway 09 — throttle up to climb away', 2.4);
    }
  }
  // Ring threading.
  if (state.mission.id === 'rings') {
    const ring = state.world.rings[state.objective];
    if (ring) {
      const pass = ringPass(state.plane, ring);
      if (pass.inside) {
        ring.done = true;
        const points = pass.centre ? 420 : 260;
        state.score += points;
        state.stamps += points;
        state.objective += 1;
        audio.chime(pass.centre);
        burst(ring.x, ring.y, ring.z, pass.centre ? '#5ee8b0' : '#ffb340', 40, 36);
        toast(pass.centre ? `Dead centre! +${points} ✉` : `Ring threaded +${points} ✉`, 2.2);
        updateObjective();
        if (state.objective >= 8) {
          finishSortie(true, 'Eight rings, one sunrise, not a feather ruffled. Port Saffron salutes its courier.',
            [['Rings threaded', '8 / 8'], ['Hull remaining', `${Math.round(state.plane.hull)}%`]]);
          return;
        }
      }
    }
  }
  updateCrates(dt);
  if (state.mode !== 'flying') return;
  if (state.timeLeft <= 0) {
    finishSortie(false, 'The dawn window closed and the mail boat beat you home. Tomorrow, courier.',
      [['Objective', `${state.objective} / ${state.mission.goal}`]]);
  } else if (state.plane.fuel <= 0 && state.plane.grounded) {
    finishSortie(false, 'Tanks dry on a quiet field. A farmer lends you a bicycle and a sandwich.',
      [['Fuel remaining', '0%']]);
  } else if (state.plane.hull <= 0) {
    finishSortie(false, 'Too much sky, not enough aeroplane. The hangar crew shakes their heads fondly.',
      [['Hull remaining', '0%']]);
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= dt * 13;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function drawParticles(cam, w, h) {
  for (const p of state.particles) {
    const s = project(cam, w, h, p.x, p.y, p.z);
    if (s.behind) continue;
    ctx.save();
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.tone;
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(1.4, p.size * s.scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Falling crates under striped parachutes, shadow racing below them.
  for (const crate of state.crates) {
    const ground = Math.max(terrainHeight(state.world, crate.x, crate.z), 0);
    const sh = project(cam, w, h, crate.x, ground + 4, crate.z);
    if (!sh.behind) {
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#0a2438';
      ctx.beginPath();
      ctx.ellipse(sh.x, sh.y, Math.max(6, 26 * sh.scale), Math.max(2.5, 9 * sh.scale), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const s = project(cam, w, h, crate.x, crate.y, crate.z);
    if (s.behind) continue;
    const size = Math.max(8, 24 * s.scale);
    if (!crate.landed) {
      ctx.fillStyle = '#d94f42';
      ctx.beginPath();
      ctx.arc(s.x, s.y - size * 1.15, size * 0.95, Math.PI, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f6f2ea';
      ctx.beginPath();
      ctx.arc(s.x, s.y - size * 1.15, size * 0.45, Math.PI, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.moveTo(s.x - size * 0.9, s.y - size * 1.15); ctx.lineTo(s.x, s.y);
      ctx.moveTo(s.x + size * 0.9, s.y - size * 1.15); ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a3b';
    ctx.fillRect(s.x - size / 2, s.y - size / 2, size, size);
    ctx.strokeStyle = '#5e3d24';
    ctx.strokeRect(s.x - size / 2, s.y - size / 2, size, size);
  }
}

function titleAutopilot() {
  const t = state.elapsed * 0.045;
  const cx = -100, cz = -650, radius = 1650;
  state.plane.x = cx + Math.cos(t) * radius;
  state.plane.z = cz + Math.sin(t) * radius;
  state.plane.y = 320 + Math.sin(state.elapsed * 0.4) * 26;
  state.plane.heading = Math.atan2(-Math.sin(t), Math.cos(t)) + Math.PI;
  state.plane.roll = 0.34;
  state.plane.pitch = 0.03;
  state.plane.speed = 64;
  state.plane.throttle = 0.74;
}

function render() {
  const w = canvas.width, h = canvas.height;
  if (state.mode === 'title' && !state.shotMode) titleAutopilot();
  const cam = makeCamera(state.plane, state.cockpit && state.mode !== 'title');
  drawWorld(ctx, cam, w, h, state.world, state.plane, state, state.elapsed);
  drawParticles(cam, w, h);
  let buttons = [];
  if (state.mode === 'title') {
    drawChasePlane(ctx, w, h, state.plane, state.elapsed, 3,
      { x: w * 0.5, y: h * 0.4, divisor: 1180 });
    buttons = drawTitleScreen(ctx, w, h, state);
  } else {
    if (state.cockpit) drawCockpitFrame(ctx, w, h, state.plane, state.elapsed);
    else drawChasePlane(ctx, w, h, state.plane, state.elapsed, state.cargoAboard);
    buttons = drawHud(ctx, w, h, state, state.elapsed);
    if (state.cockpit) drawYoke(ctx, w, h, state.plane);
    if (state.mode === 'paused') buttons = buttons.concat(drawPauseScreen(ctx, w, h));
    if (state.mode === 'debrief') buttons = buttons.concat(drawDebriefScreen(ctx, w, h, state));
  }
  drawToast(ctx, w, h, state.toast, state.elapsed);
  input.buttons = buttons;
}

function update(dt) {
  if (state.shotMode) return; // staged screenshot scenes hold still
  state.elapsed += dt;
  updateParticles(dt);
  if (state.mode === 'flying') updateFlying(dt);
  else audio.engine(0, 0, false);
}

function handleAction(kind, value) {
  audio.unlock();
  if (kind === 'wheel' && state.mode === 'flying') {
    state.plane.throttle = clamp(state.plane.throttle + value * 0.07, 0, 1);
    return;
  }
  if (kind === 'key') {
    if (value === 'm') { state.muted = audio.toggleMute(); toast(state.muted ? 'Sound off' : 'Sound on', 1.4); }
    if (value === 'c' && state.mode === 'flying') {
      state.cockpit = !state.cockpit;
      toast(state.cockpit ? 'Cockpit view' : 'Chase view', 1.4);
    }
    if (value === ' ' && state.mode === 'flying') dropCrate();
    if ((value === 'p' || value === 'escape')) {
      if (state.mode === 'flying') state.mode = 'paused';
      else if (state.mode === 'paused') state.mode = 'flying';
    }
    if (value === 'r' && (state.mode === 'flying' || state.mode === 'debrief' || state.mode === 'paused')) {
      startMission(state.missionIndex);
    }
    if (value === 'f') {
      if (document.fullscreenElement) document.exitFullscreen();
      else canvas.requestFullscreen?.();
    }
    if (value === 'enter' && state.mode === 'title') startMission(0);
    return;
  }
  if (kind !== 'button') return;
  audio.click();
  if (value.startsWith('mission-')) startMission(Number(value.slice(8)));
  else if (value.startsWith('upgrade-')) {
    const up = UPGRADES.find((u) => u.id === value.slice(8));
    if (up && state.stamps >= up.cost && state.upgrades[up.id] < up.max) {
      state.stamps -= up.cost;
      state.upgrades[up.id] += 1;
      toast(`${up.name} fitted (level ${state.upgrades[up.id]})`, 2.4);
    } else if (up) {
      toast(`Need ✉ ${up.cost} stamps for ${up.name}`, 2.2);
    }
  } else if (value === 'pause' && state.mode === 'flying') state.mode = 'paused';
  else if (value === 'resume') state.mode = 'flying';
  else if (value === 'camera') state.cockpit = !state.cockpit;
  else if (value === 'mute') state.muted = audio.toggleMute();
  else if (value === 'quit-title') {
    state.mode = 'title';
    state.mission = null;
    state.target = null;
    state.cockpit = false;
  } else if (value === 'retry') startMission(state.missionIndex);
  else if (value === 'next-mission') startMission(Math.min(MISSIONS.length - 1, state.missionIndex + 1));
}

const input = makeInput(canvas, handleAction);

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

// A curved vapour trail behind a staged plane, as if she just banked in.
function seedTrail(curve = 0.5) {
  const p = state.plane;
  state.trail = [];
  for (let i = 34; i >= 1; i--) {
    const back = i * 17;
    const bend = curve * back * back * 0.00045;
    const heading = p.heading + bend;
    state.trail.push({
      x: p.x - Math.sin(heading) * back,
      y: p.y - 4 - i * 0.55,
      z: p.z - Math.cos(heading) * back,
    });
  }
}

// Staged scenes for the entry screenshots (?shot=cover|cockpit|title|cargo).
function stageShot(name) {
  state.shotMode = name;
  state.elapsed = 14.6;
  if (name === 'cover') {
    startMission(0);
    state.shotMode = name;
    // ~1,300 ft over the strait, banked toward Ring 1 with Port Saffron,
    // the lighthouse shore and the outer isles spread out ahead.
    Object.assign(state.plane, {
      x: -1620, y: 396, z: -1560, heading: 1.18, pitch: 0.1, roll: -0.36,
      speed: 69, throttle: 0.84, fuel: 86, hull: 100, verticalSpeed: 2.03,
    });
    seedTrail(0.65);
    state.score = 840; state.stamps = 1190; state.timeLeft = 196;
    state.toast = { text: 'Ring 1 ahead — Port Saffron below!', until: 99 };
  } else if (name === 'cockpit') {
    startMission(2);
    state.shotMode = name;
    state.cockpit = true;
    Object.assign(state.plane, {
      x: -620, y: 98, z: -648, heading: Math.PI / 2, pitch: -0.05, roll: 0.06,
      speed: 36, throttle: 0.38, fuel: 27, hull: 88, verticalSpeed: -2.4,
    });
    state.score = 2460; state.stamps = 2810; state.timeLeft = 141;
    state.toast = { text: 'Final approach — Runway 09, green box ahead', until: 99 };
  } else if (name === 'cargo') {
    startMission(1);
    state.shotMode = name;
    // Second crate away over Palm Cay: parachute mid-frame, striped
    // meadow and beacon ahead, one crate still aboard, fuel decision live.
    state.objective = 1;
    state.world.meadows[0].done = true;
    updateObjective();
    Object.assign(state.plane, {
      x: 260, y: 372, z: 1520, heading: 0.42, pitch: 0.04, roll: 0.3,
      speed: 55, throttle: 0.66, fuel: 44, hull: 91, verticalSpeed: 0.9,
    });
    seedTrail(-0.5);
    state.cargoAboard = 1;
    state.crates = [{
      x: 470, y: 298, z: 1960, vx: 6, vz: 14, vy: -15, landed: false,
    }];
    state.score = 1980; state.stamps = 2330; state.timeLeft = 172;
    state.toast = { text: 'Crate away — parachute open!', until: 99 };
  } else if (name === 'title') {
    state.mode = 'title';
    state.unlocked = 3;
    state.sorties = 2;
    state.score = 2460; state.stamps = 1640;
    state.upgrades = { engine: 1, tank: 1, armor: 0 };
    Object.assign(state.plane, {
      x: -1550, y: 405, z: -1750, heading: 0.95, pitch: 0.04, roll: 0.32,
      speed: 64, throttle: 0.74, verticalSpeed: 1.2,
    });
    seedTrail(0.5);
  } else if (name === 'debrief') {
    startMission(2);
    state.shotMode = name;
    Object.assign(state.plane, {
      x: 310, y: 17, z: -650, heading: Math.PI / 2, pitch: 0, roll: 0,
      speed: 18, throttle: 0.12, fuel: 31, hull: 94, grounded: true,
    });
    state.score = 5120; state.stamps = 4760; state.timeLeft = 118;
    state.result = {
      won: true,
      message: 'Greased it into the painted box. The postmaster is already stamping the logbook.',
      rows: [
        ['Touchdown', 'In the box ★'],
        ['Hull remaining', '94%'],
        ['Sortie reward', '✉ 1500'],
        ['Time + hull bonus', '✉ 754'],
        ['Total banked', '✉ 2254'],
      ],
    };
    state.mode = 'debrief';
    state.toast = null;
    burst(state.plane.x, state.plane.y + 40, state.plane.z, '#ffb340', 46, 40);
    burst(state.plane.x, state.plane.y + 40, state.plane.z, '#5ee8b0', 34, 34);
    for (const p of state.particles) p.life = 4;
  }
}
const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) stageShot(shotParam);

window.render_game_to_text = () => JSON.stringify({
  coordinateSystem: 'x east, z north, y altitude metres; heading radians clockwise from north',
  mode: state.mode,
  mission: state.mission?.id ?? null,
  objective: state.objective,
  objectiveText: state.objectiveText,
  plane: {
    x: Math.round(state.plane.x), y: Math.round(state.plane.y), z: Math.round(state.plane.z),
    headingDeg: Math.round(((state.plane.heading * 180 / Math.PI) % 360 + 360) % 360),
    speedKt: Math.round(state.plane.speed * 1.944),
    altFt: Math.round(state.plane.y * 3.281),
    throttle: Number(state.plane.throttle.toFixed(2)),
    fuel: Math.round(state.plane.fuel), hull: Math.round(state.plane.hull),
    stalled: state.plane.stalled, grounded: state.plane.grounded,
  },
  score: state.score, stamps: state.stamps,
  timeLeft: formatClock(state.timeLeft),
  cargoAboard: state.cargoAboard,
  unlocked: state.unlocked, upgrades: state.upgrades,
  buttons: input.buttons.map((b) => b.id),
});
window.advanceTime = (ms) => {
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i++) update(1 / 60);
  render();
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
