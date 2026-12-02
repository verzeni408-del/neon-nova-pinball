// Neon Nova Pinball — game state machine and fixed-step loop.
// Screens: title -> serve -> play -> (bonus) -> serve ... -> over.
// Shots (?shot=...) run the same rules forward deterministically.

import {
  LAUNCH_MAX_VY, LAUNCH_MIN_VY, PLUNGER_REST_Y,
  PLUNGER_X,
} from './config.js';
import { makeBall, stepBall, stepFlippers } from './physics.js';
import { makeTable, resetBallFeatures } from './table.js';
import {
  applyEvent, armBallSave, makeRules, resetBallCounters, showMessage,
  spinnerTurned, tallyBonus,
} from './rules.js';
import { drawGame } from './render.js';
import { wireInput } from './input.js';
import { sfx, setMuted } from './sound.js';
import { SplitMix64 } from './rng.js';

export const STEP = 1 / 120; // fixed physics step, seconds
const BONUS_MS = 2600;
const HI_KEY = 'neon-nova-hiscore';

function loadHiScore() {
  try {
    const v = Number(window.localStorage.getItem(HI_KEY));
    return Number.isFinite(v) && v > 0 ? v : 25000;
  } catch {
    return 25000;
  }
}

function saveHiScore(v) {
  try {
    window.localStorage.setItem(HI_KEY, String(v));
  } catch {
    // Offline play never depends on storage.
  }
}

/** A fresh game object. `seed` drives particles and any chance rolls. */
export function createGame(seed = 1) {
  const rules = makeRules();
  rules.hiScore = loadHiScore();
  return {
    screen: 'title',
    time: 0, // game clock, ms
    rules,
    table: makeTable(),
    balls: [],
    plunger: { charging: false, chargeMs: 0, power: 0 },
    particles: [],
    paused: false,
    muted: false,
    rng: new SplitMix64(seed),
    bonusUntil: 0,
    serveBall: null,
    spinnerTurnBase: 0,
    stuckSteps: 0, // ball-search: flippers pulse if every ball sits still
    searchUntil: 0,
  };
}

export function startGame(G) {
  G.rules = makeRules();
  G.rules.hiScore = loadHiScore();
  G.table = makeTable();
  G.balls = [];
  G.particles = [];
  G.plunger = { charging: false, chargeMs: 0, power: 0 };
  G.screen = 'serve';
  G.paused = false;
  serveBall(G);
  sfx.start();
}

function serveBall(G) {
  const b = makeBall(PLUNGER_X, PLUNGER_REST_Y);
  G.balls = [b];
  G.serveBall = b;
  G.screen = 'serve';
  resetBallFeatures(G.table);
  resetBallCounters(G.rules);
  G.rules.ballSaveUntil = 0;
  G.spinnerTurnBase = 0;
  G.table.spinnerAngle = 0;
}

/** Fire the served ball up the plunger lane. Power 0..1. */
export function launchBall(G, power) {
  const b = G.serveBall;
  if (!b || G.screen !== 'serve') return;
  b.vy = LAUNCH_MIN_VY + (LAUNCH_MAX_VY - LAUNCH_MIN_VY) * power;
  b.vx = 0;
  G.serveBall = null;
  G.screen = 'play';
  G.rules.skillShotArmed = true;
  armBallSave(G.rules, G.time);
  sfx.launch();
}

function spawnParticles(G, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = G.rng.next() * Math.PI * 2;
    const sp = 60 + G.rng.next() * 220;
    G.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      color, life: 1,
    });
  }
}

function onDrain(G, ball) {
  const r = G.rules;
  const idx = G.balls.indexOf(ball);
  if (idx >= 0) G.balls.splice(idx, 1);
  // Ball save: the same ball comes back, no ball lost.
  if (G.time < r.ballSaveUntil) {
    showMessage(r, 'BALL SAVE!', 1400, G.time);
    sfx.save();
    serveBall(G);
    return;
  }
  sfx.drain();
  if (G.balls.length > 0) {
    // Multiball continues with the balls still in play.
    if (G.balls.length === 1) r.multiball = false;
    return;
  }
  // Last ball out: tally the bonus, then serve the next ball or end.
  tallyBonus(r);
  G.screen = 'bonus';
  G.bonusUntil = G.time + BONUS_MS;
}

function endBonus(G) {
  const r = G.rules;
  if (r.score > r.hiScore) {
    r.hiScore = r.score;
    saveHiScore(r.score);
  }
  if (r.ballsLeft > 0) {
    r.ballsLeft -= 1;
    r.ballNumber += 1;
    r.multiplier = 1;
    serveBall(G);
  } else {
    G.screen = 'over';
    sfx.gameOver();
  }
}

/** One fixed physics step. Exported so shots.js can drive the game. */
export function stepGame(G, dt) {
  G.time += dt * 1000;
  stepFlippers(G.table, dt);

  // Plunger charge ramps while held.
  if (G.plunger.charging && G.screen === 'serve') {
    G.plunger.chargeMs += dt * 1000;
    G.plunger.power = Math.min(1, G.plunger.chargeMs / 900);
  }

  // Spinner winds down and pays per full turn.
  const t = G.table;
  t.spinnerAngle += t.spinnerVel * dt;
  t.spinnerVel *= Math.max(0, 1 - 1.4 * dt);
  const turns = Math.floor(t.spinnerAngle / (Math.PI * 2));
  if (turns > G.spinnerTurnBase) {
    G.spinnerTurnBase = turns;
    spinnerTurned(G.rules, 715, 385);
    sfx.spinner();
  }
  for (let i = 0; i < t.bumperFlash.length; i++) {
    if (t.bumperFlash[i] > 0) t.bumperFlash[i] -= 1;
  }

  // Particles and floating score popups.
  for (const p of G.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 300 * dt;
    p.life -= dt * 1.3;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const f of G.rules.floats) {
    f.y -= 26 * dt;
    f.life -= dt * 0.9;
  }
  G.rules.floats = G.rules.floats.filter((f) => f.life > 0);

  if (G.screen === 'bonus' && G.time >= G.bonusUntil) endBonus(G);

  if (G.screen !== 'play') return;

  // Ball search: a real cabinet fires its flippers when a ball sits
  // still for a long while. A ball can wedge on a flipper's pivot cap,
  // where the flipper itself barely moves it, so a stuck ball gets a
  // sideways shove toward the flipper tip: it rolls off the tip and
  // still drains unless the player flips it. The wait is long (8s) so
  // a player cradling the ball to aim is never disturbed.
  const allSlow = G.balls.length > 0 && G.balls.every((b) => Math.hypot(b.vx, b.vy) < 25);
  if (allSlow) {
    G.stuckSteps += 1;
    if (G.stuckSteps > 960) {
      G.stuckSteps = 0;
      G.searchUntil = G.time + 180;
      for (const b of G.balls) {
        b.vx = b.x < 480 ? 300 : -300;
        b.vy = 0;
      }
    }
  } else {
    G.stuckSteps = 0;
  }
  if (G.time < G.searchUntil) {
    G.table.searchPulse = true;
  } else {
    G.table.searchPulse = false;
  }

  const events = [];
  for (const ball of [...G.balls]) {
    const status = stepBall(ball, G.table, events, dt, G.rules.tableLevel);
    if (status === 'drained') onDrain(G, ball);
  }
  for (const ev of events) {
    const result = applyEvent(G.rules, G.table, ev, G.time);
    if (ev.type === 'bumper') {
      spawnParticles(G, ev.x, ev.y, '#ffffff', 8);
      sfx.bumper();
    } else if (ev.type === 'sling') {
      spawnParticles(G, ev.x, ev.y, '#ff2e88', 4);
      sfx.sling();
    } else if (ev.type === 'target') {
      spawnParticles(G, ev.x, ev.y, '#fb923c', 6);
      sfx.target();
    } else if (ev.type === 'rollover') {
      sfx.rollover();
    } else if (ev.type === 'inlane') {
      sfx.inlane();
    }
    if (result === 'multiball') {
      const extra = makeBall(PLUNGER_X, PLUNGER_REST_Y);
      extra.vy = -1700;
      extra.vx = -40;
      G.balls.push(extra);
      armBallSave(G.rules, G.time);
      sfx.multiball();
    }
  }
}

/** Flipper input: side 'left' | 'right', pressed boolean. */
export function setFlipper(G, side, pressed) {
  const f = G.table.flippers[side === 'left' ? 0 : 1];
  if (!f.pressed && pressed) sfx.flipper();
  f.pressed = pressed;
}

function actionsFor(G) {
  return {
    pressLeft: (v) => setFlipper(G, 'left', v),
    pressRight: (v) => setFlipper(G, 'right', v),
    startCharge: () => {
      if (G.screen === 'title') { startGame(G); return; }
      if (G.screen === 'serve') {
        G.plunger.charging = true;
        G.plunger.chargeMs = 0;
        G.plunger.power = 0;
      }
    },
    releasePlunger: () => {
      if (G.screen !== 'serve' || !G.plunger.charging) return;
      const p = G.plunger.power;
      G.plunger.charging = false;
      G.plunger.power = 0;
      launchBall(G, Math.max(0.15, p));
    },
    start: () => {
      if (G.screen === 'title') startGame(G);
      else if (G.screen === 'over') startGame(G);
    },
    restart: () => startGame(G),
    togglePause: () => {
      if (G.screen === 'play' || G.screen === 'serve') G.paused = !G.paused;
    },
    toggleMute: () => {
      G.muted = !G.muted;
      setMuted(G.muted);
    },
    clickAt: (x, y) => {
      if (G.screen === 'title') startGame(G);
      else if (G.screen === 'over') startGame(G);
    },
  };
}

/** Boot the live game on a canvas. */
export function boot(canvas) {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || '1') || 1;
  const G = createGame(seed);
  const ctx = canvas.getContext('2d');
  const actions = actionsFor(G);
  wireInput(canvas, actions);

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!G.paused) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 12) {
        stepGame(G, STEP);
        acc -= STEP;
        n += 1;
      }
      if (n === 12) acc = 0;
    }
    drawGame(ctx, G);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return G;
}
