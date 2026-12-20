// The mail plane herself: chase view with lit cockpit, plus a cockpit frame.
import { PALETTE, clamp } from './config.js';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawChasePlane(ctx, w, h, plane, elapsed, cargoAboard, spot = null) {
  // Rule-of-thirds chase framing: she rides lower-left, banked into the
  // turn, with the objective in clear sky upper-right of her nose.
  const cx = spot ? spot.x : w * 0.35;
  const cy = (spot ? spot.y : h * 0.64) + plane.pitch * h * 0.06;
  const s = Math.min(w, h) / (spot?.divisor ?? 1020);
  // Speed streaks streaming past the wingtips sell the motion.
  if (plane.speed > 52 && !plane.grounded) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineCap = 'round';
    for (const [ox, oy, len] of [[-0.3, -0.02, 0.16], [0.3, -0.02, 0.16], [-0.22, 0.09, 0.11], [0.22, 0.09, 0.11]]) {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + ox * w, cy + oy * h);
      ctx.lineTo(cx + ox * w * 1.04, cy + (oy + len) * h);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.82);
  ctx.scale(s, s);
  // Soft shadow blob is skipped in chase view; instead a sun rim lights her.
  // Tailplane and fin first, behind the fuselage.
  ctx.fillStyle = '#b8433a';
  ctx.beginPath();
  ctx.moveTo(-118, 58); ctx.lineTo(-30, 34); ctx.lineTo(30, 34); ctx.lineTo(118, 58);
  ctx.lineTo(104, 78); ctx.lineTo(-104, 78); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d94f42';
  ctx.beginPath();
  ctx.moveTo(-14, 46); ctx.lineTo(0, -66); ctx.lineTo(20, -60); ctx.lineTo(22, 46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.paper;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✉', 3, -6);
  // Main wing, swept slightly, with aileron lines and navigation lights.
  const wingGrad = ctx.createLinearGradient(-330, 0, 330, 0);
  wingGrad.addColorStop(0, '#e8eef4'); wingGrad.addColorStop(0.5, '#ffffff');
  wingGrad.addColorStop(1, '#dfe8f0');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-338, 6); ctx.lineTo(-64, -26); ctx.lineTo(64, -26); ctx.lineTo(338, 6);
  ctx.lineTo(322, 34); ctx.lineTo(58, 16); ctx.lineTo(-58, 16); ctx.lineTo(-322, 34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(16,35,61,0.35)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#d94f42';
  ctx.fillRect(-338, 2, 52, 22); ctx.fillRect(286, 2, 52, 22);
  const blink = Math.sin(elapsed * 6) > 0.2;
  ctx.fillStyle = blink ? '#ff5a4e' : '#7a2a24';
  ctx.beginPath(); ctx.arc(-340, 12, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = blink ? '#5ee8b0' : '#256b4a';
  ctx.beginPath(); ctx.arc(340, 12, 8, 0, Math.PI * 2); ctx.fill();
  // Fuselage: cream body, red cheatline, cargo pod slung below.
  const bodyGrad = ctx.createLinearGradient(0, -70, 0, 90);
  bodyGrad.addColorStop(0, '#fffaf0'); bodyGrad.addColorStop(0.55, '#f6e7c8');
  bodyGrad.addColorStop(1, '#d9c49c');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 6, 62, 96, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,35,61,0.4)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#d94f42';
  ctx.beginPath(); ctx.ellipse(0, 34, 60, 17, 0, 0, Math.PI); ctx.fill();
  if (cargoAboard > 0) {
    ctx.fillStyle = '#8a5a3b';
    roundedRect(ctx, -34, 58, 68, 40, 9); ctx.fill();
    ctx.strokeStyle = '#5e3d24'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(`MAIL ×${cargoAboard}`, 0, 85);
  }
  // Lit cockpit canopy with two seats and a glowing instrument coaming.
  const glass = ctx.createLinearGradient(0, -96, 0, -18);
  glass.addColorStop(0, '#bfe6ff'); glass.addColorStop(0.6, '#4a86b8'); glass.addColorStop(1, '#274b6e');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -52, 44, 52, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#10233d'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-16, -74, 13, 24, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb340';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.arc(i * 15, -24, 4.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#5ee8b0';
  ctx.beginPath(); ctx.arc(0, -38, 5.4, 0, Math.PI * 2); ctx.fill();
  // Engine cowling and blurred propeller arc at the nose.
  ctx.fillStyle = '#2e4a68';
  ctx.beginPath(); ctx.ellipse(0, -96, 30, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.globalAlpha = 0.3 + plane.throttle * 0.34;
  ctx.strokeStyle = '#eef6ff'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.ellipse(0, -104, 118, 17, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffd873';
  ctx.beginPath(); ctx.arc(0, -104, 9, 0, Math.PI * 2); ctx.fill();
  // Fixed gear legs with spats.
  ctx.strokeStyle = '#3c4652'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(-38, 66); ctx.lineTo(-58, 116); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(38, 66); ctx.lineTo(58, 116); ctx.stroke();
  ctx.fillStyle = '#d94f42';
  ctx.beginPath(); ctx.ellipse(-60, 122, 17, 26, 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(60, 122, 17, 26, -0.16, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Wingtip vapour when pulling hard.
  if (Math.abs(plane.roll) > 0.55 && plane.speed > 62) {
    ctx.save();
    ctx.globalAlpha = 0.4; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * w * 0.23, cy + 8);
      ctx.quadraticCurveTo(cx + side * w * 0.3, cy + h * 0.1, cx + side * w * 0.27, cy + h * 0.2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawCockpitFrame(ctx, w, h, plane, elapsed) {
  // A real canopy: header rail up top, riveted A-pillars with glass
  // streaks at the edges, wingtips low in the corners, nose and prop
  // arc centred low — the runway stays clear between the pillars.
  const cx = w / 2;
  // Wingtips with red tips and nav lights, low left and right.
  for (const side of [-1, 1]) {
    const tipX = side < 0 ? w * 0.015 : w * 0.985;
    const rootX = cx + side * w * 0.38;
    ctx.fillStyle = '#e8eef4';
    ctx.beginPath();
    ctx.moveTo(rootX, h * 0.82);
    ctx.lineTo(tipX, h * 0.695);
    ctx.lineTo(tipX, h * 0.755);
    ctx.lineTo(rootX, h * 0.92);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(16,35,61,0.4)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#d94f42';
    ctx.beginPath();
    ctx.moveTo(tipX, h * 0.695);
    ctx.lineTo(tipX + (side < 0 ? 1 : -1) * w * 0.07, h * 0.715);
    ctx.lineTo(tipX + (side < 0 ? 1 : -1) * w * 0.07, h * 0.77);
    ctx.lineTo(tipX, h * 0.755);
    ctx.closePath(); ctx.fill();
    const blink = Math.sin(elapsed * 6) > 0.2;
    ctx.fillStyle = side < 0 ? (blink ? '#ff5a4e' : '#7a2a24') : (blink ? '#5ee8b0' : '#256b4a');
    ctx.beginPath(); ctx.arc(tipX + (side < 0 ? 8 : -8), h * 0.725, 7, 0, Math.PI * 2); ctx.fill();
  }
  // Nose cowling and blurred prop, low and narrow.
  ctx.fillStyle = '#2e4a68';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.1, h);
  ctx.quadraticCurveTo(cx - w * 0.055, h * 0.78, cx, h * 0.765);
  ctx.quadraticCurveTo(cx + w * 0.055, h * 0.78, cx + w * 0.1, h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d94f42';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.1, h); ctx.lineTo(cx + w * 0.1, h);
  ctx.lineTo(cx + w * 0.082, h * 0.94); ctx.lineTo(cx - w * 0.082, h * 0.94);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.globalAlpha = 0.3 + plane.throttle * 0.32;
  ctx.strokeStyle = '#eef6ff'; ctx.lineWidth = Math.max(5, h * 0.012);
  ctx.beginPath(); ctx.ellipse(cx, h * 0.765, w * 0.145, h * 0.03, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffd873';
  ctx.beginPath(); ctx.arc(cx, h * 0.765, 8, 0, Math.PI * 2); ctx.fill();
  // Canopy header rail across the top with a compass card.
  ctx.fillStyle = '#16283f';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h * 0.045);
  ctx.quadraticCurveTo(cx, h * 0.085, 0, h * 0.045);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0d1d30';
  ctx.beginPath(); ctx.roundRect(cx - 52, 6, 104, 34, 9); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd873';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const hdg = Math.round(((plane.heading * 180 / Math.PI) % 360 + 360) % 360);
  ctx.fillText(`${String(hdg === 0 ? 360 : hdg).padStart(3, '0')}°`, cx, 31);
  // A-pillars: dark frame, inner glass streak, rivets down the edge.
  for (const side of [-1, 1]) {
    const edge = side < 0 ? 0 : w;
    ctx.fillStyle = '#16283f';
    ctx.beginPath();
    ctx.moveTo(edge, 0);
    ctx.lineTo(cx + side * w * 0.42, 0);
    ctx.lineTo(cx + side * w * 0.475, h * 0.66);
    ctx.lineTo(edge, h * 0.82);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,224,0.22)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + side * w * 0.438, h * 0.06);
    ctx.lineTo(cx + side * w * 0.482, h * 0.6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(cx + side * w * 0.452, h * 0.1);
    ctx.lineTo(cx + side * w * 0.472, h * 0.1);
    ctx.lineTo(cx + side * w * 0.492, h * 0.52);
    ctx.lineTo(cx + side * w * 0.472, h * 0.52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9fc4e2';
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      ctx.beginPath();
      ctx.arc(cx + side * w * (0.43 + t * 0.048), h * (0.08 + t * 0.54), 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Control yoke drawn over the instrument panel, leaning with roll.
export function drawYoke(ctx, w, h, plane) {
  const cx = w / 2;
  ctx.save();
  ctx.translate(cx, h * 1.035);
  ctx.rotate(clamp(-plane.roll, -0.7, 0.7) * 0.55);
  ctx.strokeStyle = '#0c1a2c'; ctx.lineWidth = Math.max(8, h * 0.015);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, h * 0.05); ctx.lineTo(0, -h * 0.055); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-w * 0.07, -h * 0.085);
  ctx.quadraticCurveTo(0, -h * 0.035, w * 0.07, -h * 0.085);
  ctx.stroke();
  ctx.fillStyle = '#d94f42';
  ctx.beginPath(); ctx.arc(0, -h * 0.052, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✉', 0, -h * 0.052 + 4);
  ctx.restore();
}
