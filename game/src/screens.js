// Title + mission select + hangar upgrades, pause and debrief screens.
import { PALETTE, GAME_TITLE, GAME_SUBTITLE, MISSIONS, UPGRADES, formatClock } from './config.js';

function card(ctx, x, y, w, h, fill = 'rgba(16,35,61,0.92)', edge = PALETTE.panelEdge) {
  const r = 16;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 2.2; ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word; yy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function button(ctx, buttons, id, x, y, w, h, label, tone = PALETTE.amber, dark = true) {
  card(ctx, x, y, w, h, tone, '#fff3c4');
  ctx.fillStyle = dark ? PALETTE.ink : '#ffffff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
  buttons.push({ id, x, y, w, h, label });
}

export function drawTitleScreen(ctx, w, h, state) {
  const buttons = [];
  // Title block, top-left, over the live dawn scene.
  ctx.textAlign = 'left';
  const headerGrad = ctx.createLinearGradient(0, 0, 0, 150);
  headerGrad.addColorStop(0, 'rgba(16,35,61,0.62)');
  headerGrad.addColorStop(1, 'rgba(16,35,61,0)');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, w, 150);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 64px Georgia, serif';
  ctx.fillText(GAME_TITLE, 36, 76);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 700 30px Georgia, serif';
  ctx.fillText(`${GAME_SUBTITLE} — the sunrise mail run`, 40, 120);
  ctx.textAlign = 'right';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(`✉ ${state.stamps} stamps   ★ ${state.score}`, w - 36, 58);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8ff';
  ctx.fillText(state.unlocked > 1 ? `Sorties flown: ${state.sorties}` : 'Three sorties. One little aeroplane. Dawn waits for no one.', w - 36, 88);

  // Mission cards along the bottom, translucent so the archipelago and
  // the plane in the middle of the frame stay visible through them.
  const cardW = Math.min(372, (w - 96) / 3), cardH = 186;
  const y = h - cardH - 86;
  MISSIONS.forEach((mission, i) => {
    const x = 36 + i * (cardW + 16);
    const locked = i >= state.unlocked;
    card(ctx, x, y, cardW, cardH, locked ? 'rgba(30,42,60,0.78)' : 'rgba(16,35,61,0.8)',
      locked ? '#54677e' : PALETTE.amber);
    ctx.textAlign = 'left';
    ctx.fillStyle = locked ? '#8fa6bd' : PALETTE.amber;
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(mission.name, x + 18, y + 36);
    ctx.fillStyle = locked ? '#a9bccd' : '#eaf6ff';
    ctx.font = '500 16px system-ui, sans-serif';
    wrapText(ctx, locked ? 'Finish the previous sortie to unlock this route.' : mission.brief,
      x + 18, y + 66, cardW - 36, 20);
    ctx.fillStyle = '#9fc4e2';
    ctx.font = '700 13.5px system-ui, sans-serif';
    ctx.fillText(`⏱ ${formatClock(mission.timeLimit)}    Reward ✉ ${mission.reward}`, x + 18, y + cardH - 52);
    if (!locked) {
      button(ctx, buttons, `mission-${i}`, x + 18, y + cardH - 42, cardW - 36, 34,
        i === 0 && state.sorties === 0 ? '▶  TAKE OFF' : '▶  FLY THIS SORTIE');
    } else {
      ctx.fillStyle = '#8fa6bd';
      ctx.font = '900 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔒 LOCKED', x + cardW / 2, y + cardH - 18);
    }
  });

  // Hangar upgrades row.
  const hy = h - 78;
  card(ctx, 36, hy, w - 72, 62, 'rgba(16,35,61,0.8)');
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText('HANGAR', 54, hy + 38);
  UPGRADES.forEach((up, i) => {
    const level = state.upgrades[up.id];
    const x = 150 + i * ((w - 210) / 3);
    const bw = (w - 210) / 3 - 14;
    const afford = state.stamps >= up.cost && level < up.max;
    card(ctx, x, hy + 8, bw, 46, afford ? 'rgba(46,74,104,0.95)' : 'rgba(30,42,60,0.9)',
      afford ? PALETTE.mint : '#54677e');
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 14.5px system-ui, sans-serif';
    ctx.fillText(`${up.icon} ${up.name}  ${'●'.repeat(level)}${'○'.repeat(up.max - level)}`, x + 12, hy + 28);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '500 12.5px system-ui, sans-serif';
    ctx.fillText(level >= up.max ? 'Fully fitted' : `${up.blurb} · ✉ ${up.cost}`, x + 12, hy + 47);
    if (level < up.max) buttons.push({ id: `upgrade-${up.id}`, x, y: hy + 8, w: bw, h: 46, label: up.name });
  });

  // Controls on two roomy lines, readable at thumbnail scale.
  card(ctx, w / 2 - 430, y - 74, 860, 62, 'rgba(16,35,61,0.78)');
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,246,224,0.98)';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('W/S pitch · A/D bank · SHIFT/CTRL throttle · mouse drag steers', w / 2, y - 46);
  ctx.fillText('SPACE drop cargo · C camera · P pause · M mute · R restart', w / 2, y - 20);
  return buttons;
}

export function drawPauseScreen(ctx, w, h) {
  const buttons = [];
  ctx.fillStyle = 'rgba(8,18,32,0.62)';
  ctx.fillRect(0, 0, w, h);
  const cw = 460, ch = 330, x = (w - cw) / 2, y = (h - ch) / 2;
  card(ctx, x, y, cw, ch);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 40px Georgia, serif';
  ctx.fillText('Holding pattern', w / 2, y + 64);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '500 16px system-ui, sans-serif';
  const lines = [
    'W / S — climb and descend      A / D — bank and turn',
    'SHIFT / CTRL (or E / Q, wheel) — throttle',
    'Mouse drag — steer      SPACE — drop cargo crate',
    'C — cockpit / chase camera      R — restart sortie',
    'Watch the stall: slow + nose-high = wing drops.',
    'Fuel burns faster at full throttle. Land gentle!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, y + 106 + i * 26));
  button(ctx, buttons, 'resume', x + 40, y + ch - 62, 170, 42, '▶ RESUME');
  button(ctx, buttons, 'quit-title', x + cw - 210, y + ch - 62, 170, 42, 'ABANDON', '#7fb2e5');
  return buttons;
}

export function drawDebriefScreen(ctx, w, h, state) {
  const buttons = [];
  const won = state.result?.won;
  ctx.fillStyle = won ? 'rgba(10,40,30,0.22)' : 'rgba(40,14,12,0.34)';
  ctx.fillRect(0, 0, w, h);
  const cw = 640, ch = 430, x = (w - cw) / 2, y = (h - ch) / 2 - 10;
  card(ctx, x, y, cw, ch, 'rgba(16,35,61,0.96)', won ? PALETTE.mint : PALETTE.danger);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? PALETTE.mint : PALETTE.danger;
  ctx.font = '900 46px Georgia, serif';
  ctx.fillText(won ? '✉ Post delivered!' : 'Sortie lost', w / 2, y + 70);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  wrapText(ctx, state.result?.message ?? '', w / 2, y + 112, cw - 110, 25);
  // Score ledger.
  const rows = state.result?.rows ?? [];
  ctx.textAlign = 'left';
  rows.forEach(([label, value], i) => {
    const ry = y + 196 + i * 34;
    ctx.fillStyle = '#9fc4e2';
    ctx.font = '600 16.5px system-ui, sans-serif';
    ctx.fillText(label, x + 90, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(value, x + cw - 90, ry);
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(111,168,207,0.35)';
    ctx.beginPath(); ctx.moveTo(x + 90, ry + 9); ctx.lineTo(x + cw - 90, ry + 9); ctx.stroke();
  });
  const by = y + ch - 64;
  if (won && state.missionIndex < MISSIONS.length - 1) {
    button(ctx, buttons, 'next-mission', x + 44, by, 250, 44, '▶ NEXT SORTIE');
  } else {
    button(ctx, buttons, 'retry', x + 44, by, 250, 44, won ? '↻ FLY IT AGAIN' : '↻ TRY AGAIN');
  }
  button(ctx, buttons, 'quit-title', x + cw - 294, by, 250, 44, 'MISSION BOARD', '#7fb2e5');
  return buttons;
}

export function drawToast(ctx, w, h, toast, elapsed) {
  if (!toast || elapsed > toast.until) return;
  const fade = Math.min(1, (toast.until - elapsed) / 0.5);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.font = '900 26px system-ui, sans-serif';
  const tw = ctx.measureText(toast.text).width + 56;
  const tx = Math.min(w - tw - 18, w * 0.58 - tw / 2);
  card(ctx, tx, h * 0.755, tw, 52, 'rgba(16,35,61,0.9)', PALETTE.amber);
  ctx.fillStyle = '#fff6e0';
  ctx.textAlign = 'center';
  ctx.fillText(toast.text, tx + tw / 2, h * 0.755 + 36);
  ctx.restore();
}
