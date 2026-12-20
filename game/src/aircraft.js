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

export function drawChasePlane(ctx, w, h, plane, elapsed, cargoAboard) {
  const cx = w / 2;
  const cy = h * 0.66 + plane.pitch * h * 0.1;
  const s = Math.min(w, h) / 760;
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
  // Nose and cowling low in frame, canopy pillars at the edges.
  const cx = w / 2;
  ctx.fillStyle = '#2e4a68';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.13, h);
  ctx.quadraticCurveTo(cx - w * 0.07, h * 0.74, cx, h * 0.72);
  ctx.quadraticCurveTo(cx + w * 0.07, h * 0.74, cx + w * 0.13, h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d94f42';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.13, h); ctx.lineTo(cx + w * 0.13, h);
  ctx.lineTo(cx + w * 0.1, h * 0.93); ctx.lineTo(cx - w * 0.1, h * 0.93);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.globalAlpha = 0.32 + plane.throttle * 0.3;
  ctx.strokeStyle = '#eef6ff'; ctx.lineWidth = Math.max(5, h * 0.012);
  ctx.beginPath(); ctx.ellipse(cx, h * 0.72, w * 0.17, h * 0.035, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#16283f';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side < 0 ? 0 : w, 0);
    ctx.lineTo(cx + side * w * 0.34, 0);
    ctx.lineTo(cx + side * w * 0.44, h * 0.62);
    ctx.lineTo(side < 0 ? 0 : w, h * 0.78);
    ctx.closePath(); ctx.fill();
  }
  // Yoke that leans with the roll input.
  ctx.save();
  ctx.translate(cx, h * 0.97);
  ctx.rotate(clamp(-plane.roll, -0.7, 0.7) * 0.55);
  ctx.strokeStyle = '#0c1a2c'; ctx.lineWidth = Math.max(7, h * 0.014);
  ctx.beginPath(); ctx.moveTo(0, h * 0.08); ctx.lineTo(0, -h * 0.05); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-w * 0.075, -h * 0.075);
  ctx.quadraticCurveTo(0, -h * 0.028, w * 0.075, -h * 0.075);
  ctx.stroke();
  ctx.restore();
  void elapsed;
}
