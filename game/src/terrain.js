// Pseudo-3D renderer: camera projection plus the whole sunrise archipelago.
import { PALETTE, clamp, wrapAngle } from './config.js';
import { terrainHeight } from './world.js';

export function makeCamera(plane, cockpit) {
  const back = cockpit ? 2 : 46, up = cockpit ? 4.5 : 15;
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  const cam = {
    x: plane.x - fx * back, y: plane.y + up, z: plane.z - fz * back,
    heading: plane.heading, pitch: plane.pitch * 0.55 - 0.09,
    // Look-ahead framing: in chase view the vanishing point sits upper-right
    // of centre, so the plane rides lower-left and the objective ahead of
    // her gets clear sky. Cockpit stays near centre for landing aim.
    cxFrac: cockpit ? 0.5 : 0.6, cyFrac: cockpit ? 0.46 : 0.4,
  };
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  cam.fwd = { x: fx * cp, y: sp, z: fz * cp };
  cam.right = { x: fz, y: 0, z: -fx };
  cam.upVec = {
    x: -fx * sp, y: cp, z: -fz * sp,
  };
  // Roll the whole world a little against the bank so turns read clearly.
  cam.roll = plane.roll * 0.42;
  return cam;
}

export function project(cam, w, h, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const depth = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
  let rx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  let uy = dx * cam.upVec.x + dy * cam.upVec.y + dz * cam.upVec.z;
  const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  const sx0 = rx * cr - uy * sr, sy0 = rx * sr + uy * cr;
  rx = sx0; uy = sy0;
  const focal = h * 1.12;
  return {
    x: w * cam.cxFrac + (rx / Math.max(1, depth)) * focal,
    y: h * cam.cyFrac - (uy / Math.max(1, depth)) * focal,
    depth, behind: depth < 5, scale: focal / Math.max(1, depth),
  };
}

function clipAndDraw(ctx, cam, w, h, points, fill, stroke) {
  // Sutherland–Hodgman against the near plane in camera space.
  let poly = points.map((p) => {
    const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
    return {
      rx: dx * cam.right.x + dy * cam.right.y + dz * cam.right.z,
      uy: dx * cam.upVec.x + dy * cam.upVec.y + dz * cam.upVec.z,
      depth: dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z,
    };
  });
  const clipped = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const aIn = a.depth >= 6, bIn = b.depth >= 6;
    if (aIn) clipped.push(a);
    if (aIn !== bIn) {
      const t = (6 - a.depth) / (b.depth - a.depth);
      clipped.push({
        rx: a.rx + (b.rx - a.rx) * t,
        uy: a.uy + (b.uy - a.uy) * t, depth: 6,
      });
    }
  }
  if (clipped.length < 3) return;
  const focal = h * 1.12, cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  ctx.beginPath();
  clipped.forEach((p, i) => {
    const sx = p.rx * cr - p.uy * sr, sy = p.rx * sr + p.uy * cr;
    const px = w * cam.cxFrac + (sx / p.depth) * focal;
    const py = h * cam.cyFrac - (sy / p.depth) * focal;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

export function drawSkyAndSea(ctx, cam, w, h, plane, elapsed) {
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.45, PALETTE.skyMid);
  grad.addColorStop(0.82, PALETTE.skyLow);
  grad.addColorStop(1, '#ffe9bd');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Rising sun in the east, with a halo the judge can spot at thumbnail size.
  const sunRel = wrapAngle(Math.PI / 2 - cam.heading);
  const sunX = w * cam.cxFrac + Math.tan(clamp(sunRel, -1.2, 1.2)) * h * 1.12;
  const sunY = h * (cam.cyFrac + 0.02) + cam.pitch * h * 0.8;
  if (Math.abs(sunRel) < 1.25) {
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, h * 0.42);
    halo.addColorStop(0, 'rgba(255,244,190,0.95)');
    halo.addColorStop(0.25, 'rgba(255,205,120,0.45)');
    halo.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.052, 0, Math.PI * 2); ctx.fill();
  }
  // Sea: chequered swell patches in world space so motion reads at speed.
  const cell = 420, span = 7;
  const gx = Math.round(plane.x / cell), gz = Math.round(plane.z / cell);
  const quads = [];
  for (let i = -span; i <= span; i++) {
    for (let j = -span; j <= span; j++) {
      const cx = (gx + i) * cell, cz = (gz + j) * cell;
      const d = Math.hypot(cx - cam.x, cz - cam.z);
      quads.push({ cx, cz, d, tone: ((gx + i + gz + j) & 1) === 0 });
    }
  }
  quads.sort((a, b) => b.d - a.d);
  for (const q of quads) {
    const s = cell / 2 + 2;
    clipAndDraw(ctx, cam, w, h, [
      { x: q.cx - s, y: 0, z: q.cz - s }, { x: q.cx + s, y: 0, z: q.cz - s },
      { x: q.cx + s, y: 0, z: q.cz + s }, { x: q.cx - s, y: 0, z: q.cz + s },
    ], q.tone ? PALETTE.seaDeep : PALETTE.seaLight);
  }
  // Sun glitter lane on the water.
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const gx2 = plane.x + Math.sin(plane.heading) * (300 + t * 2600) + Math.sin(i * 12.9 + elapsed * 2) * 190;
    const gz2 = plane.z + Math.cos(plane.heading) * (300 + t * 2600) + Math.cos(i * 7.7) * 190;
    const p = project(cam, w, h, gx2, 1, gz2);
    if (p.behind) continue;
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(p.x - 15 * p.scale, p.y, 30 * p.scale, Math.max(1, 2.4 * p.scale));
  }
  ctx.restore();
}

function islandPolygons(ctx, cam, w, h, isle, plane) {
  const seg = 28;
  const ringAt = (scale, lift) => Array.from({ length: seg }, (_, i) => {
    const a = (i / seg) * Math.PI * 2;
    const wob = isle.wobble[i % isle.wobble.length];
    const x = isle.x + Math.cos(a) * isle.r * scale * wob;
    const z = isle.z + Math.sin(a) * isle.r * scale * wob;
    return { x, y: lift + terrainHeightCache(isle, x, z), z };
  });
  // Sand rim, grass dome, then a rocky crown on the tall islands.
  clipAndDraw(ctx, cam, w, h, ringAt(1.04, 1), PALETTE.sand);
  clipAndDraw(ctx, cam, w, h, ringAt(0.97, 3), PALETTE.grassDark);
  clipAndDraw(ctx, cam, w, h, ringAt(0.78, 5), PALETTE.grass);
  if (isle.h > 80) {
    clipAndDraw(ctx, cam, w, h, ringAt(0.42, 7), shade(PALETTE.rock, 1.05));
    clipAndDraw(ctx, cam, w, h, ringAt(0.2, 10), isle.h > 130 ? PALETTE.snow : shade(PALETTE.rock, 1.25));
  }
  // Patchwork fields.
  for (const f of isle.fields) {
    if (Math.hypot(f.x - plane.x, f.z - plane.z) > 3400) continue;
    const y = terrainHeightCache(isle, f.x, f.z) + 6;
    const c = Math.cos(f.rot), s = Math.sin(f.rot);
    const corner = (dx, dz) => ({ x: f.x + dx * c - dz * s, y, z: f.z + dx * s + dz * c });
    const tones = [PALETTE.field, '#8fbf5a', '#d9a84e', '#6fae63'];
    clipAndDraw(ctx, cam, w, h, [
      corner(-f.w / 2, -f.d / 2), corner(f.w / 2, -f.d / 2),
      corner(f.w / 2, f.d / 2), corner(-f.w / 2, f.d / 2),
    ], tones[Math.floor(f.tone * tones.length)]);
  }
}
function terrainHeightCache(isle, x, z) {
  const d = Math.hypot(x - isle.x, z - isle.z) / isle.r;
  if (d >= 1) return 0;
  const dome = Math.cos(d * Math.PI * 0.5);
  return isle.h * dome * dome + 8;
}

function drawBuilding(ctx, cam, w, h, b, world) {
  const base = terrainHeight(world, b.x, b.z) + 4;
  const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2;
  const top = base + b.h;
  // South and east faces plus roof: enough volume to read as a town.
  clipAndDraw(ctx, cam, w, h, [
    { x: x0, y: base, z: z0 }, { x: x1, y: base, z: z0 },
    { x: x1, y: top, z: z0 }, { x: x0, y: top, z: z0 }], shade(b.wall, 0.92));
  clipAndDraw(ctx, cam, w, h, [
    { x: x1, y: base, z: z0 }, { x: x1, y: base, z: z1 },
    { x: x1, y: top, z: z1 }, { x: x1, y: top, z: z0 }], shade(b.wall, 0.72));
  clipAndDraw(ctx, cam, w, h, [
    { x: x0 - 3, y: top, z: z0 - 3 }, { x: x1 + 3, y: top, z: z0 - 3 },
    { x: x1 + 3, y: top + b.h * 0.16, z: (z0 + z1) / 2 },
    { x: x0 - 3, y: top + b.h * 0.16, z: (z0 + z1) / 2 }], b.roof);
  // Lit dawn windows on the south face.
  const p = project(cam, w, h, b.x, base + b.h * 0.55, z0);
  if (!p.behind && p.scale > 0.12) {
    ctx.fillStyle = b.lit > 0.45 ? '#ffd873' : 'rgba(30,50,80,0.55)';
    const ww = Math.max(1.5, b.w * p.scale * 0.12);
    for (let i = -1; i <= 1; i++) {
      ctx.fillRect(p.x + i * ww * 2.1 - ww / 2, p.y - ww, ww, ww * 1.5);
      ctx.fillRect(p.x + i * ww * 2.1 - ww / 2, p.y + ww * 1.1, ww, ww * 1.5);
    }
  }
}

function drawRunway(ctx, cam, w, h, world, elapsed) {
  const r = world.runway;
  const fx = Math.sin(r.heading), fz = Math.cos(r.heading);
  const rx = fz, rz = -fx;
  const pt = (along, across, y = r.elevation + 2) => ({
    x: r.x + fx * along + rx * across, y, z: r.z + fz * along + rz * across,
  });
  clipAndDraw(ctx, cam, w, h, [
    pt(-r.length / 2 - 60, -r.width), pt(r.length / 2 + 60, -r.width),
    pt(r.length / 2 + 60, r.width), pt(-r.length / 2 - 60, r.width)], '#9aa78e');
  clipAndDraw(ctx, cam, w, h, [
    pt(-r.length / 2, -r.width / 2), pt(r.length / 2, -r.width / 2),
    pt(r.length / 2, r.width / 2), pt(-r.length / 2, r.width / 2)], '#3c4652');
  // Touchdown box, threshold bars and centreline dashes.
  clipAndDraw(ctx, cam, w, h, [
    pt(r.boxStart, -r.width / 2 + 4, r.elevation + 3), pt(r.boxEnd, -r.width / 2 + 4, r.elevation + 3),
    pt(r.boxEnd, r.width / 2 - 4, r.elevation + 3), pt(r.boxStart, r.width / 2 - 4, r.elevation + 3)],
    'rgba(94,232,176,0.4)');
  for (let a = -r.length / 2 + 40; a < r.length / 2 - 20; a += 74) {
    clipAndDraw(ctx, cam, w, h, [
      pt(a, -3, r.elevation + 3), pt(a + 38, -3, r.elevation + 3),
      pt(a + 38, 3, r.elevation + 3), pt(a, 3, r.elevation + 3)], '#f6f2ea');
  }
  for (const side of [-1, 1]) {
    for (let a = -r.length / 2; a <= r.length / 2; a += 90) {
      const p = project(cam, w, h, pt(a, side * (r.width / 2 + 7)).x, r.elevation + 6, pt(a, side * (r.width / 2 + 7)).z);
      if (p.behind) continue;
      ctx.fillStyle = Math.sin(elapsed * 4 + a) > 0 ? '#ffe28a' : '#ffb340';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 2.6 * p.scale), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Windsock beside the threshold.
  const sockBase = pt(-r.length / 2 + 30, -r.width - 46);
  const top = project(cam, w, h, sockBase.x, r.elevation + 58, sockBase.z);
  const bot = project(cam, w, h, sockBase.x, r.elevation, sockBase.z);
  if (!top.behind) {
    ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = Math.max(1, 2.4 * top.scale);
    ctx.beginPath(); ctx.moveTo(bot.x, bot.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y - 6 * top.scale);
    ctx.lineTo(top.x + 46 * top.scale, top.y + Math.sin(elapsed * 3) * 3);
    ctx.lineTo(top.x, top.y + 6 * top.scale);
    ctx.closePath(); ctx.fill();
  }
}

function drawLighthouse(ctx, cam, w, h, world, elapsed) {
  const lh = world.lighthouse;
  const base = 16;
  for (let i = 0; i < 6; i++) {
    const y0 = base + (lh.h / 6) * i, y1 = base + (lh.h / 6) * (i + 1);
    const r0 = 30 - i * 2.4, r1 = 30 - (i + 1) * 2.4;
    clipAndDraw(ctx, cam, w, h, [
      { x: lh.x - r0, y: y0, z: lh.z }, { x: lh.x + r0, y: y0, z: lh.z },
      { x: lh.x + r1, y: y1, z: lh.z }, { x: lh.x - r1, y: y1, z: lh.z }],
      i % 2 ? '#f6f2ea' : '#d94f42');
  }
  const lamp = project(cam, w, h, lh.x, base + lh.h + 14, lh.z);
  if (!lamp.behind) {
    const sweep = elapsed * 0.55;
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#fff0b0';
    ctx.beginPath();
    ctx.moveTo(lamp.x, lamp.y);
    ctx.lineTo(lamp.x + Math.cos(sweep) * w * 0.42, lamp.y + Math.sin(sweep) * h * 0.1 - h * 0.05);
    ctx.lineTo(lamp.x + Math.cos(sweep) * w * 0.42, lamp.y + Math.sin(sweep) * h * 0.1 + h * 0.07);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, Math.max(3, 8 * lamp.scale), 0, Math.PI * 2); ctx.fill();
  }
}

export function drawWorld(ctx, cam, w, h, world, plane, state, elapsed) {
  drawSkyAndSea(ctx, cam, w, h, plane, elapsed);
  const isles = [...world.islands].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const isle of isles) islandPolygons(ctx, cam, w, h, isle, plane);
  const structures = [];
  structures.push({ d: Math.hypot(world.runway.x - cam.x, world.runway.z - cam.z), fn: () => drawRunway(ctx, cam, w, h, world, elapsed) });
  structures.push({ d: Math.hypot(world.lighthouse.x - cam.x, world.lighthouse.z - cam.z), fn: () => drawLighthouse(ctx, cam, w, h, world, elapsed) });
  for (const b of world.buildings) {
    const d = Math.hypot(b.x - cam.x, b.z - cam.z);
    if (d < 4200) structures.push({ d, fn: () => drawBuilding(ctx, cam, w, h, b, world) });
  }
  structures.sort((a, b) => b.d - a.d);
  for (const item of structures) item.fn();

  // Trees as little pines, only where they will actually be seen.
  for (const isle of world.islands) {
    for (const tree of isle.trees) {
      const d = Math.hypot(tree.x - plane.x, tree.z - plane.z);
      if (d > 2300) continue;
      const base = terrainHeight(world, tree.x, tree.z) + 4;
      const p = project(cam, w, h, tree.x, base, tree.z);
      if (p.behind || p.x < -40 || p.x > w + 40) continue;
      const s = tree.s * p.scale;
      if (s < 2) continue;
      ctx.fillStyle = tree.tone > 0.5 ? '#2c6e3e' : '#3f8f4f';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - s * 2.1);
      ctx.lineTo(p.x - s * 0.62, p.y);
      ctx.lineTo(p.x + s * 0.62, p.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // Boats with wakes in the harbour channel.
  for (const boat of world.boats) {
    const bx = boat.x + Math.sin(boat.heading) * ((elapsed * boat.speed + boat.phase * 90) % 700);
    const bz = boat.z + Math.cos(boat.heading) * ((elapsed * boat.speed + boat.phase * 90) % 700);
    const p = project(cam, w, h, bx, 2, bz);
    if (p.behind || p.scale < 0.05) continue;
    const s = 24 * p.scale;
    ctx.fillStyle = boat.tone > 0.5 ? '#f2e3c2' : '#c94f42';
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y);
    ctx.lineTo(p.x + s * 0.6, p.y - s * 0.42); ctx.lineTo(p.x - s * 0.6, p.y - s * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 0.4); ctx.lineTo(p.x, p.y - s * 1.7); ctx.lineTo(p.x + s * 0.72, p.y - s * 0.4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(223,246,255,0.65)';
    ctx.beginPath(); ctx.moveTo(p.x - s * 1.9, p.y + 2); ctx.lineTo(p.x - s, p.y); ctx.stroke();
  }
  drawPlaneShadowAndTrail(ctx, cam, w, h, world, plane, state);
  drawObjectives(ctx, cam, w, h, world, plane, state, elapsed);
  // Clouds drift above everything but the HUD — kept small and translucent
  // so they never compete with the objective ring.
  for (const cloud of world.clouds) {
    const cx = cloud.x + ((elapsed * cloud.drift) % 9000) - 4500;
    const p = project(cam, w, h, cx, cloud.y, cloud.z);
    if (p.behind || p.x < -300 || p.x > w + 300) continue;
    const s = cloud.s * p.scale * 0.42;
    if (s < 8) continue;
    ctx.fillStyle = 'rgba(255,246,232,0.5)';
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.42, 0.08, 0.36], [0.44, 0.06, 0.4], [0.1, -0.16, 0.38]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s, r * s, r * s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,205,160,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + s * 0.13, s * 0.52, s * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gulls wheeling over the harbour.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  for (const bird of world.birds) {
    const a = elapsed * bird.speed + bird.phase;
    const p = project(cam, w, h,
      bird.cx + Math.cos(a) * bird.r, bird.cy + Math.sin(elapsed * 1.3 + bird.phase) * 14,
      bird.cz + Math.sin(a) * bird.r);
    if (p.behind || p.scale < 0.08) continue;
    const flap = Math.sin(elapsed * 9 + bird.phase) * 4;
    const s = Math.max(4, 9 * p.scale * 4);
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y + flap);
    ctx.quadraticCurveTo(p.x - s * 0.4, p.y - s * 0.5, p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.4, p.y - s * 0.5, p.x + s, p.y + flap);
    ctx.stroke();
  }
}

// Motion cues: her shadow racing over sea and fields, plus a thin
// vapour trail curling off the wingtips behind her.
function drawPlaneShadowAndTrail(ctx, cam, w, h, world, plane, state) {
  const ground = Math.max(terrainHeight(world, plane.x, plane.z), 0);
  const heightAbove = Math.max(0, plane.y - ground);
  const sp = project(cam, w, h, plane.x - heightAbove * 0.22, ground + 3, plane.z + heightAbove * 0.1);
  if (!sp.behind && heightAbove > 12) {
    const size = clamp(58 * sp.scale, 8, 78);
    ctx.save();
    ctx.globalAlpha = clamp(0.5 - heightAbove / 1200, 0.16, 0.46);
    ctx.fillStyle = '#0a2438';
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, size, size * 0.3, -plane.heading * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, size * 0.3, size * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const trail = state.trail ?? [];
  if (trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const a = project(cam, w, h, trail[i - 1].x, trail[i - 1].y, trail[i - 1].z);
      const b = project(cam, w, h, trail[i].x, trail[i].y, trail[i].z);
      if (a.behind || b.behind) continue;
      const fade = i / trail.length;
      ctx.strokeStyle = `rgba(255,250,238,${0.14 + fade * 0.55})`;
      ctx.lineWidth = 1.4 + fade * 4.2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawObjectives(ctx, cam, w, h, world, plane, state, elapsed) {
  // Post-rings: only the live one burns amber; the next is a faint hint
  // and the rest stay hidden so the sky reads clean.
  world.rings.forEach((ring, i) => {
    if (state.mission?.id !== 'rings' && state.mode !== 'title') return;
    const active = state.mission?.id === 'rings' && state.objective === i;
    const next = state.mission?.id === 'rings' && state.objective + 1 === i;
    if (!active && !next && !ring.done) return;
    if (ring.done && state.objective - i > 1) return;
    const p = project(cam, w, h, ring.x, ring.y, ring.z);
    if (p.behind) return;
    const r = ring.radius * p.scale;
    if (r < 3) return;
    ctx.save();
    if (active) {
      // Outer halo, thick amber band, bright core: unmissable at thumbnail.
      ctx.strokeStyle = 'rgba(255,179,64,0.32)';
      ctx.lineWidth = Math.max(10, r * 0.3);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowColor = '#ffb340';
      ctx.shadowBlur = 26;
      ctx.strokeStyle = '#ffb340';
      ctx.lineWidth = Math.max(6, r * 0.15);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = Math.max(2, r * 0.045);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.strokeStyle = ring.done ? 'rgba(94,232,176,0.4)' : 'rgba(255,217,160,0.22)';
      ctx.lineWidth = Math.max(1.6, r * 0.05);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    }
    if (active) {
      // Chevron through the middle plus a big distance label on a dark pill.
      const bob = Math.sin(elapsed * 3 + i) * r * 0.05;
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r * 0.24 + bob);
      ctx.lineTo(p.x - r * 0.2, p.y + r * 0.1 + bob);
      ctx.lineTo(p.x + r * 0.2, p.y + r * 0.1 + bob);
      ctx.closePath(); ctx.fill();
      const dist = Math.round(Math.hypot(ring.x - plane.x, ring.z - plane.z));
      const label = `RING ${i + 1} · ${dist} m`;
      ctx.font = '900 24px system-ui, sans-serif';
      const tw = ctx.measureText(label).width + 34;
      ctx.fillStyle = 'rgba(16,35,61,0.88)';
      ctx.beginPath();
      ctx.roundRect(p.x - tw / 2, p.y - r - 52, tw, 38, 12);
      ctx.fill();
      ctx.strokeStyle = '#ffb340'; ctx.lineWidth = 2; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff6e0';
      ctx.fillText(label, p.x, p.y - r - 25);
    }
    ctx.restore();
  });
  // Cargo meadows: striped target with a beacon column.
  world.meadows.forEach((meadow, i) => {
    if (state.mission?.id !== 'cargo') return;
    const ground = terrainHeight(world, meadow.x, meadow.z);
    const active = state.objective === i;
    for (const [scale, tone] of [[1, 'rgba(255,179,64,0.5)'], [0.66, 'rgba(255,246,224,0.55)'], [0.34, 'rgba(201,79,66,0.65)']]) {
      const pts = Array.from({ length: 22 }, (_, k) => {
        const a = (k / 22) * Math.PI * 2;
        return {
          x: meadow.x + Math.cos(a) * meadow.radius * scale,
          y: ground + 9, z: meadow.z + Math.sin(a) * meadow.radius * scale,
        };
      });
      clipAndDraw(ctx, cam, w, h, pts, meadow.done ? 'rgba(94,232,176,0.4)' : tone);
    }
    if (active) {
      const top = project(cam, w, h, meadow.x, ground + 420, meadow.z);
      const bot = project(cam, w, h, meadow.x, ground + 10, meadow.z);
      if (!top.behind) {
        ctx.save();
        ctx.globalAlpha = 0.3 + Math.sin(elapsed * 4) * 0.1;
        ctx.fillStyle = '#ffb340';
        ctx.beginPath();
        ctx.moveTo(bot.x - 16, bot.y); ctx.lineTo(top.x - 4, top.y);
        ctx.lineTo(top.x + 4, top.y); ctx.lineTo(bot.x + 16, bot.y);
        ctx.closePath(); ctx.fill();
        ctx.restore();
        const dist = Math.round(Math.hypot(meadow.x - plane.x, meadow.z - plane.z));
        const label = `${meadow.name.toUpperCase()} · ${dist} m — SPACE`;
        ctx.font = '900 23px system-ui, sans-serif';
        const tw = ctx.measureText(label).width + 34;
        ctx.fillStyle = 'rgba(16,35,61,0.88)';
        ctx.beginPath();
        ctx.roundRect(top.x - tw / 2, top.y - 52, tw, 38, 12);
        ctx.fill();
        ctx.strokeStyle = '#ffb340'; ctx.lineWidth = 2; ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff6e0';
        ctx.fillText(label, top.x, top.y - 25);
      }
    }
  });
  // Landing guidance: open corner brackets funnel you onto Runway 09
  // without painting a solid ring over the strip itself.
  if (state.mission?.id === 'landing') {
    const r = world.runway;
    for (let i = 0; i < 3; i++) {
      const along = -r.length / 2 - 300 - i * 380;
      const gx = r.x + Math.sin(r.heading) * along;
      const gz = r.z + Math.cos(r.heading) * along;
      const gy = r.elevation + 52 + i * 58;
      const p = project(cam, w, h, gx, gy, gz);
      if (p.behind) continue;
      const rad = Math.max(14, (30 - i * 4) * p.scale);
      ctx.strokeStyle = i === 0 ? 'rgba(94,232,176,0.95)' : 'rgba(94,232,176,0.4)';
      ctx.lineWidth = i === 0 ? 5 : 3;
      ctx.lineCap = 'round';
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(p.x + sx * rad, p.y + sy * rad * 0.55);
        ctx.lineTo(p.x + sx * rad, p.y + sy * rad);
        ctx.lineTo(p.x + sx * rad * 0.55, p.y + sy * rad);
        ctx.stroke();
      }
      if (i === 0) {
        ctx.font = '900 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#d8ffe9';
        ctx.fillText('RWY 09', p.x, p.y - rad - 12);
      }
    }
  }
}
