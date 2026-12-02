// All drawing: one canvas, neon cabinet style. Every number that
// matters on screen — score, balls, table level, multiplier — is drawn
// big enough to read when the screenshot is shrunk to a contact sheet.

import {
  BUMPERS, HUD_H, INLANES, LANE_INNER_X, LANE_RIGHT_X,
  PLUNGER_X, PLUNGER_REST_Y, ROLLOVERS, SLINGS, SPINNER,
  TARGETS, VIEW_H, VIEW_W, WALLS,
} from './config.js';
import { flipperTip } from './physics.js';

const BG = '#070718';
const PANEL = '#0d0d2e';
const EDGE = '#22d3ee';
const PINK = '#ff2e88';
const YELLOW = '#facc15';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function neonText(ctx, text, x, y, size, color, align = 'center', glow = 14) {
  ctx.save();
  ctx.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function dimText(ctx, text, x, y, size, color, align = 'center') {
  ctx.save();
  ctx.font = `700 ${size}px Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function fmt(n) {
  return n.toLocaleString('en-US').padStart(6, '0');
}

/** Starfield dots, seeded once per page load for a stable backdrop. */
const STARS = [];
for (let i = 0; i < 90; i++) {
  STARS.push({
    x: (i * 137.5) % VIEW_W,
    y: (i * 89.3) % VIEW_H,
    r: 0.6 + ((i * 7) % 10) / 12,
    a: 0.25 + ((i * 13) % 10) / 22,
  });
}

function drawBackground(ctx) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const s of STARS) {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = '#a5f3fc';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, G) {
  const r = G.rules;
  ctx.save();
  ctx.fillStyle = '#0a0a24';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.strokeStyle = 'rgba(34,211,238,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, HUD_H - 1);
  ctx.lineTo(VIEW_W, HUD_H - 1);
  ctx.stroke();

  // HI-SCORE, left.
  dimText(ctx, 'HI-SCORE', 20, 16, 12, '#7dd3fc', 'left');
  neonText(ctx, fmt(Math.max(r.hiScore, r.score)), 20, 44, 22, '#7dd3fc', 'left', 8);

  // SCORE, dead center and biggest on screen.
  dimText(ctx, 'SCORE', VIEW_W / 2, 15, 13, '#f0abfc', 'center');
  neonText(ctx, fmt(r.score), VIEW_W / 2, 46, 34, '#ffffff', 'center', 16);

  // Right: balls left as glowing dots, then TABLE and multiplier.
  dimText(ctx, 'BALLS', VIEW_W - 196, 16, 12, '#7dd3fc', 'left');
  const totalBalls = r.ballsLeft + (G.screen === 'over' ? 0 : 1);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(VIEW_W - 186 + i * 22, 44, 8, 0, Math.PI * 2);
    if (i < totalBalls) {
      ctx.shadowColor = PINK;
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
    }
    ctx.fill();
    ctx.restore();
  }
  dimText(ctx, `TABLE ${r.tableLevel}`, VIEW_W - 118, 34, 15, YELLOW, 'left');
  neonText(ctx, `x${r.multiplier}`, VIEW_W - 118, 58, 20, YELLOW, 'left', 10);
  ctx.restore();
}

function drawWalls(ctx) {
  ctx.save();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 4;
  ctx.shadowColor = EDGE;
  ctx.shadowBlur = 10;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const w of WALLS) {
    ctx.moveTo(w[0], w[1]);
    ctx.lineTo(w[2], w[3]);
  }
  ctx.stroke();
  ctx.restore();
}

function drawBumpers(ctx, G) {
  for (let i = 0; i < BUMPERS.length; i++) {
    const b = BUMPERS[i];
    const flash = G.table.bumperFlash[i] > 0;
    ctx.save();
    const grad = ctx.createRadialGradient(b.x - 8, b.y - 10, 4, b.x, b.y, b.r + 6);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, b.color);
    grad.addColorStop(1, '#1a0b2e');
    ctx.fillStyle = grad;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = flash ? 30 : 16;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r - 7, 0, Math.PI * 2);
    ctx.stroke();
    neonText(ctx, b.label, b.x, b.y, 20, '#ffffff', 'center', 6);
    ctx.restore();
  }
}

function drawRollovers(ctx, G) {
  for (let i = 0; i < ROLLOVERS.length; i++) {
    const s = ROLLOVERS[i];
    const lit = G.rules.letters[i];
    ctx.save();
    ctx.beginPath();
    ctx.arc(s.x, s.y, 15, 0, Math.PI * 2);
    if (lit) {
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = s.color;
      ctx.fill();
      neonText(ctx, s.letter, s.x, s.y - 26, 22, s.color, 'center', 12);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      dimText(ctx, s.letter, s.x, s.y - 26, 20, 'rgba(255,255,255,0.4)', 'center');
    }
    ctx.restore();
  }
}

function drawTargets(ctx, G) {
  for (let i = 0; i < TARGETS.length; i++) {
    const t = TARGETS[i];
    const down = G.table.targetsDown[i];
    ctx.save();
    if (down) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(t.x - 5, t.y - t.len / 2, 10, t.len);
    } else {
      ctx.shadowColor = '#fb923c';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fb923c';
      rr(ctx, t.x - 6, t.y - t.len / 2, 12, t.len, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1a0b2e';
      ctx.fillRect(t.x - 6, t.y - 3, 12, 6);
    }
    ctx.restore();
  }
  dimText(ctx, 'DROP ALL 3 FOR MULTIBALL', 215, 455, 11, 'rgba(255,255,255,0.45)', 'center');
}

function drawSpinner(ctx, G) {
  const s = SPINNER;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(G.table.spinnerAngle);
  ctx.shadowColor = '#a78bfa';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#c4b5fd';
  rr(ctx, -5, -s.r, 10, s.r * 2, 5);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
  dimText(ctx, 'SPINNER', s.x, s.y + s.r + 14, 10, 'rgba(255,255,255,0.45)', 'center');
}

function drawSlings(ctx) {
  for (const s of SLINGS) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.lineTo(s.side === 'left' ? s.x2 - 14 : s.x2 + 14, s.y2 + 26);
    ctx.closePath();
    ctx.fillStyle = '#131344';
    ctx.fill();
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 3;
    ctx.shadowColor = PINK;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawInlanes(ctx, G) {
  for (let i = 0; i < INLANES.length; i++) {
    const s = INLANES[i];
    ctx.save();
    ctx.beginPath();
    ctx.arc(s.x, s.y, 11, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(125,211,252,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(125,211,252,0.25)';
    ctx.fill();
    ctx.restore();
  }
}

function drawFlippers(ctx, G) {
  for (let i = 0; i < G.table.flippers.length; i++) {
    const f = G.table.flippers[i];
    const tip = flipperTip(f);
    ctx.save();
    ctx.strokeStyle = i === 0 ? PINK : EDGE;
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.shadowColor = i === 0 ? PINK : EDGE;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(f.px, f.py);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(f.px, f.py, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }
}

function drawPlunger(ctx, G) {
  ctx.save();
  // Lane divider glow.
  ctx.strokeStyle = 'rgba(34,211,238,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(LANE_INNER_X, 110);
  ctx.lineTo(LANE_INNER_X, 600);
  ctx.stroke();
  // Charge meter while holding SPACE.
  if (G.screen === 'serve' && G.plunger.charging) {
    const h = 130 * G.plunger.power;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(LANE_RIGHT_X - 16, 500, 10, 130);
    const grad = ctx.createLinearGradient(0, 630, 0, 500);
    grad.addColorStop(0, YELLOW);
    grad.addColorStop(1, PINK);
    ctx.fillStyle = grad;
    ctx.fillRect(LANE_RIGHT_X - 16, 630 - h, 10, h);
  }
  if (G.screen === 'serve') {
    dimText(ctx, 'HOLD SPACE — RELEASE TO LAUNCH', 480, 700, 13, YELLOW, 'center');
  }
  ctx.restore();
}

function drawBall(ctx, b) {
  ctx.save();
  // Trail.
  for (let i = 0; i < b.trail.length; i++) {
    const p = b.trail[i];
    ctx.globalAlpha = (i / b.trail.length) * 0.35;
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(p.x, p.y, b.r * (0.4 + 0.6 * (i / b.trail.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const grad = ctx.createRadialGradient(b.x - 3, b.y - 4, 1, b.x, b.y, b.r + 3);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, '#e0f2fe');
  grad.addColorStop(1, '#38bdf8');
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 16;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, G) {
  for (const p of G.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFloats(ctx, G) {
  for (const f of G.rules.floats) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    dimText(ctx, f.text, f.x, f.y, 15, f.color, 'center');
    ctx.restore();
  }
}

function drawCenterMessage(ctx, G) {
  const m = G.rules.message;
  if (!m || G.time > m.until) return;
  const pulse = 1 + 0.06 * Math.sin(G.time / 90);
  ctx.save();
  ctx.translate(VIEW_W / 2, 470);
  ctx.scale(pulse, pulse);
  neonText(ctx, m.text, 0, 0, 30, YELLOW, 'center', 20);
  ctx.restore();
}

function drawBallSave(ctx, G) {
  if (G.rules.ballSaveUntil > G.time && (G.screen === 'play' || G.screen === 'serve')) {
    const blink = Math.floor(G.time / 220) % 2 === 0;
    if (blink) neonText(ctx, 'BALL SAVE', VIEW_W / 2, 520, 20, '#4ade80', 'center', 14);
  }
}

function drawTable(ctx, G) {
  ctx.save();
  // Playfield panel.
  ctx.fillStyle = PANEL;
  rr(ctx, 28, 84, VIEW_W - 56, VIEW_H - 96, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(34,211,238,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawWalls(ctx);
  drawRollovers(ctx, G);
  drawBumpers(ctx, G);
  drawTargets(ctx, G);
  drawSpinner(ctx, G);
  drawSlings(ctx);
  drawInlanes(ctx, G);
  drawPlunger(ctx, G);
  drawFlippers(ctx, G);
  for (const b of G.balls) drawBall(ctx, b);
  drawParticles(ctx, G);
  drawFloats(ctx, G);
  drawCenterMessage(ctx, G);
  drawBallSave(ctx, G);
  ctx.restore();
}

function overlayPanel(ctx, y, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,5,20,0.82)';
  ctx.fillRect(0, y, VIEW_W, h);
  ctx.strokeStyle = 'rgba(34,211,238,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(VIEW_W, y);
  ctx.moveTo(0, y + h);
  ctx.lineTo(VIEW_W, y + h);
  ctx.stroke();
  ctx.restore();
}

function drawTitle(ctx, G) {
  overlayPanel(ctx, 180, 400);
  neonText(ctx, 'NEON NOVA', VIEW_W / 2, 250, 64, PINK, 'center', 26);
  neonText(ctx, 'PINBALL', VIEW_W / 2, 320, 64, EDGE, 'center', 26);
  dimText(ctx, 'LIGHT THE NEON  •  DROP THE TARGETS  •  CHASE THE MULTIPLIER', VIEW_W / 2, 378, 14, '#e2e8f0', 'center');
  const blink = Math.floor(G.time / 450) % 2 === 0;
  if (blink) neonText(ctx, 'PRESS SPACE OR CLICK TO START', VIEW_W / 2, 432, 22, YELLOW, 'center', 12);
  dimText(ctx, 'Z / LEFT ARROW — LEFT FLIPPER      / / RIGHT ARROW — RIGHT FLIPPER', VIEW_W / 2, 478, 13, '#94a3b8', 'center');
  dimText(ctx, 'HOLD SPACE TO CHARGE THE PLUNGER  •  MOUSE CLICK FLIPS TOO  •  P PAUSE  •  M SOUND', VIEW_W / 2, 504, 13, '#94a3b8', 'center');
  dimText(ctx, `HI-SCORE  ${fmt(Math.max(G.rules.hiScore, G.rules.score))}`, VIEW_W / 2, 544, 15, '#7dd3fc', 'center');
}

function drawBonus(ctx, G) {
  const b = G.rules.bonus;
  if (!b) return;
  overlayPanel(ctx, 200, 340);
  neonText(ctx, 'BALL BONUS', VIEW_W / 2, 244, 34, YELLOW, 'center', 16);
  let y = 292;
  for (const line of b.lines) {
    dimText(ctx, `${line.label}  ${line.count} x ${line.each}`, VIEW_W / 2 - 40, y, 16, '#e2e8f0', 'center');
    dimText(ctx, `${(line.count * line.each).toLocaleString('en-US')}`, VIEW_W / 2 + 190, y, 16, '#e2e8f0', 'center');
    y += 30;
  }
  dimText(ctx, `MULTIPLIER  x${b.multiplier}`, VIEW_W / 2, y + 8, 16, YELLOW, 'center');
  neonText(ctx, `BONUS  +${b.total.toLocaleString('en-US')}`, VIEW_W / 2, y + 48, 26, '#ffffff', 'center', 14);
}

function drawGameOver(ctx, G) {
  overlayPanel(ctx, 170, 420);
  neonText(ctx, 'GAME OVER', VIEW_W / 2, 232, 56, PINK, 'center', 24);
  dimText(ctx, 'FINAL SCORE', VIEW_W / 2, 300, 15, '#f0abfc', 'center');
  neonText(ctx, fmt(G.rules.score), VIEW_W / 2, 344, 48, '#ffffff', 'center', 20);
  const best = Math.max(G.rules.hiScore, G.rules.score);
  dimText(ctx, `HI-SCORE  ${fmt(best)}     TABLE REACHED  ${G.rules.tableLevel}     MULTIPLIER  x${G.rules.multiplier}`, VIEW_W / 2, 400, 15, '#7dd3fc', 'center');
  const blink = Math.floor(G.time / 450) % 2 === 0;
  if (blink) neonText(ctx, 'PRESS R OR CLICK TO PLAY AGAIN', VIEW_W / 2, 452, 20, YELLOW, 'center', 12);
  dimText(ctx, 'BALLS 3  •  EXTRA BALL AT 25,000 AND 75,000  •  NEON COMPLETES RAISE THE TABLE', VIEW_W / 2, 500, 12, '#94a3b8', 'center');
}

function drawPaused(ctx) {
  overlayPanel(ctx, 300, 120);
  neonText(ctx, 'PAUSED', VIEW_W / 2, 360, 40, '#ffffff', 'center', 16);
}

/** Draw one frame for the current screen. */
export function drawGame(ctx, G) {
  drawBackground(ctx);
  drawHud(ctx, G);
  drawTable(ctx, G);
  if (G.screen === 'title') drawTitle(ctx, G);
  else if (G.screen === 'bonus') drawBonus(ctx, G);
  else if (G.screen === 'over') drawGameOver(ctx, G);
  if (G.paused && G.screen !== 'title') drawPaused(ctx);
}
