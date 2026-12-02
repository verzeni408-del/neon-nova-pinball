// Screenshot scenes: each one plays the real rules forward from a fresh
// game for a fixed number of steps, steered by a simple autopilot, so the
// frame is what a short game really looks like and the same seed always
// gives the same frame. No screenshot is staged by hand.

import { createGame, launchBall, setFlipper, startGame, stepGame, STEP } from './main.js';
import { drawGame } from './render.js';
import { setMuted } from './sound.js';

const FLIPPER_X_LEFT = 340;
const FLIPPER_X_RIGHT = 620;

/**
 * A competent-enough pilot: launch with a medium charge, then flip when a
 * falling ball is close above a flipper on that flipper's side.
 * `skill` (0..1) is the chance of flipping when a flip is needed: 1.0 is
 * a perfect pilot, lower values play sloppy and drain.
 */
function autopilot(G, skill = 1) {
  if (G.screen === 'serve') {
    G.plunger.charging = true;
    // Vary the plunge (a real player never launches identically twice):
    // a fixed power would repeat the same 4-second drain forever.
    const power = 0.4 + G.rng.next() * 0.55;
    G.plunger.chargeMs = power * 900;
    G.plunger.power = power;
    launchBall(G, power);
    return;
  }
  if (G.screen !== 'play') return;
  let left = false;
  let right = false;
  for (const b of G.balls) {
    const inZone = b.vy > 60 && b.y > 560;
    if (!inZone) {
      // The ball left the flip zone: forget this approach's decision.
      b.flipOk = undefined;
      continue;
    }
    // Decide once per approach: a sloppy pilot commits to missing it.
    if (b.flipOk === undefined) b.flipOk = G.rng.next() < skill;
    if (!b.flipOk) continue;
    if (b.x < 480) left = true;
    else right = true;
  }
  setFlipper(G, 'left', left);
  setFlipper(G, 'right', right);
}

function stepN(G, n, pilot, skill = 1) {
  for (let i = 0; i < n; i++) {
    if (pilot) autopilot(G, skill);
    stepGame(G, STEP);
  }
}

/** Run one named scene, then draw a single frame. Returns the game. */
export function runShot(canvas, scene, seed = 1) {
  setMuted(true); // screenshots run headless; no audio context, no warnings
  const ctx = canvas.getContext('2d');
  const G = createGame(seed);

  if (scene === 'start') {
    // Title screen over the lit table.
    drawGame(ctx, G);
    return G;
  }

  startGame(G);
  if (scene === 'cover') {
    // About 20 seconds of competent play: ball live, score on the board,
    // a couple of NEON letters lit, multiplier up.
    stepN(G, 2400, true);
  } else if (scene === 'play') {
    // Longer session, different seed: deeper into the table, higher score.
    stepN(G, 6000, true);
  } else if (scene === 'end') {
    // Build a real score first, then a pilot that never flips: the balls
    // drain for real and the game ends.
    stepN(G, 2400, true, 1);
    let guard = 0;
    while (G.screen !== 'over' && guard < 120000) {
      autopilot(G, 0);
      stepGame(G, STEP);
      guard += 1;
    }
  }
  // Let the message blink settle on a lit frame.
  G.time += 200;
  drawGame(ctx, G);
  return G;
}
