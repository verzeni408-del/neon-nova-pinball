// Ball physics: gravity, wall segments, round bumpers, moving flippers.
// Pure step function — it reports events, rules.js decides what they score.

import {
  BALL_R, BUMPER_KICK, DRAIN_Y, FLIPPER_LEN, FLIPPER_RADIUS,
  FLIPPER_RETURN_SPEED, FLIPPER_SWING_SPEED, GRAVITY_BASE,
  GRAVITY_PER_LEVEL, LANE_INNER_X, MAX_SPEED, SLING_KICK, WALL_BOUNCE,
  WALLS, BUMPERS, SLINGS, TARGETS, ROLLOVERS, INLANES, SPINNER,
} from './config.js';

export function makeBall(x, y) {
  return { x, y, vx: 0, vy: 0, r: BALL_R, trail: [] };
}

function clampSpeed(b) {
  const s = Math.hypot(b.vx, b.vy);
  if (s > MAX_SPEED) {
    b.vx = (b.vx / s) * MAX_SPEED;
    b.vy = (b.vy / s) * MAX_SPEED;
  }
}

/** Closest point on segment (x1,y1)-(x2,y2) to (px,py). */
function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

/**
 * Push a ball out of a segment and reflect its velocity.
 * Returns the impact speed along the normal (0 when no contact).
 */
function collideSegment(b, x1, y1, x2, y2, bounce, radius = BALL_R) {
  const c = closestOnSegment(b.x, b.y, x1, y1, x2, y2);
  let nx = b.x - c.x;
  let ny = b.y - c.y;
  const d = Math.hypot(nx, ny);
  if (d >= radius || d === 0) return 0;
  nx /= d;
  ny /= d;
  b.x = c.x + nx * radius;
  b.y = c.y + ny * radius;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + bounce) * vn * nx;
    b.vy -= (1 + bounce) * vn * ny;
    return -vn;
  }
  return 0;
}

/** Flipper state: pivot, current angle, pressed target, angular speed. */
export function makeFlipper(px, py, restAngle, activeAngle) {
  return {
    px, py, angle: restAngle, prevAngle: restAngle, restAngle, activeAngle,
    pressed: false, angVel: 0,
  };
}

export function flipperTip(f) {
  return {
    x: f.px + Math.cos(f.angle) * FLIPPER_LEN,
    y: f.py + Math.sin(f.angle) * FLIPPER_LEN,
  };
}

function stepFlipper(f, dt, forceUp) {
  f.prevAngle = f.angle;
  const target = (f.pressed || forceUp) ? f.activeAngle : f.restAngle;
  const speed = (f.pressed || forceUp) ? FLIPPER_SWING_SPEED : FLIPPER_RETURN_SPEED;
  const diff = target - f.angle;
  const maxStep = speed * dt;
  if (Math.abs(diff) <= maxStep) {
    f.angVel = diff / dt;
    f.angle = target;
  } else {
    f.angVel = Math.sign(diff) * speed;
    f.angle += Math.sign(diff) * maxStep;
  }
}

function flipperTipAt(f, angle) {
  return {
    x: f.px + Math.cos(angle) * FLIPPER_LEN,
    y: f.py + Math.sin(angle) * FLIPPER_LEN,
  };
}

function collideFlipper(b, f) {
  // Swept check: the tip moves ~23px a step while flipping, so a ball can
  // tunnel through a single-angle test. Test the segment at the previous,
  // middle and current angles and take the closest contact.
  const angles = [f.prevAngle, (f.prevAngle + f.angle) / 2, f.angle];
  let best = null;
  for (const a of angles) {
    const tip = flipperTipAt(f, a);
    const c = closestOnSegment(b.x, b.y, f.px, f.py, tip.x, tip.y);
    const d = Math.hypot(b.x - c.x, b.y - c.y);
    if (best === null || d < best.d) best = { c, d, a };
  }
  if (best === null) return 0;
  const { c, d, a } = best;
  const rad = BALL_R + FLIPPER_RADIUS;
  if (d >= rad || d === 0) return 0;
  let nx = (b.x - c.x) / d;
  let ny = (b.y - c.y) / d;
  b.x = c.x + nx * rad;
  b.y = c.y + ny * rad;
  // Contact-point velocity from the flipper's rotation.
  const rx = c.x - f.px;
  const ry = c.y - f.py;
  const cvx = -f.angVel * ry;
  const cvy = f.angVel * rx;
  const rvx = b.vx - cvx;
  const rvy = b.vy - cvy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const e = 0.35;
    b.vx -= (1 + e) * vn * nx;
    b.vy -= (1 + e) * vn * ny;
    // A rising flipper throws the ball; a falling one just holds it.
    if (f.angVel !== 0 && Math.abs(f.angVel) > 4) {
      b.vx += cvx * 0.55;
      b.vy += cvy * 0.55;
    }
    return -vn;
  }
  return 0;
}

/**
 * Advance one ball one fixed step. `table` holds the live features
 * (targets up/down, sensor memory); `events` collects what happened.
 * Runs in 3 substeps: at full speed the ball moves 20px a step, more than
 * its radius, so a single step can tunnel through a thin wall. A substep
 * moves at most ~7px, less than the radius, so every wall is met on its
 * near side and reflected.
 * Returns 'drained' when the ball fell out the bottom.
 */
export function stepBall(b, table, events, dt, level) {
  const sub = dt / 3;
  for (let i = 0; i < 3; i++) {
    if (stepBallOnce(b, table, events, sub, level) === 'drained') return 'drained';
  }
  return 'alive';
}

function stepBallOnce(b, table, events, dt, level) {
  const g = GRAVITY_BASE + GRAVITY_PER_LEVEL * (level - 1);
  b.vy += g * dt;
  clampSpeed(b);
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  b.trail.push({ x: b.x, y: b.y });
  if (b.trail.length > 14) b.trail.shift();

  for (const w of WALLS) collideSegment(b, w[0], w[1], w[2], w[3], WALL_BOUNCE);

  // Pop bumpers: fire the ball away with a minimum exit speed.
  for (let i = 0; i < BUMPERS.length; i++) {
    const p = BUMPERS[i];
    let nx = b.x - p.x;
    let ny = b.y - p.y;
    const d = Math.hypot(nx, ny);
    const rad = BALL_R + p.r;
    if (d < rad && d > 0) {
      nx /= d;
      ny /= d;
      b.x = p.x + nx * rad;
      b.y = p.y + ny * rad;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= 2 * vn * nx;
        b.vy -= 2 * vn * ny;
      }
      const s = Math.hypot(b.vx, b.vy);
      if (s < BUMPER_KICK) {
        b.vx = (b.vx / (s || 1)) * BUMPER_KICK;
        b.vy = (b.vy / (s || 1)) * BUMPER_KICK;
      }
      events.push({ type: 'bumper', index: i, x: p.x, y: p.y });
    }
  }

  // Flippers.
  for (const f of table.flippers) collideFlipper(b, f);

  // Slingshot kick faces. The kick runs along the face normal toward the
  // middle of the table, so a ball that lands on a sling is thrown
  // sideways into play instead of bouncing straight back up onto the
  // same spot forever.
  for (let i = 0; i < SLINGS.length; i++) {
    const s = SLINGS[i];
    const hit = collideSegment(b, s.x1, s.y1, s.x2, s.y2, 0.2, BALL_R + 4);
    if (hit > 60) {
      const mx = (s.x1 + s.x2) / 2;
      const my = (s.y1 + s.y2) / 2;
      const dx = s.x2 - s.x1;
      const dy = s.y2 - s.y1;
      const len = Math.hypot(dx, dy) || 1;
      // Face normal, chosen to point toward the middle of the table.
      let nx = dy / len;
      let ny = -dx / len;
      const toCenterX = 480 - mx;
      const toCenterY = 400 - my;
      if (nx * toCenterX + ny * toCenterY < 0) { nx = -nx; ny = -ny; }
      b.vx += nx * SLING_KICK;
      b.vy += ny * SLING_KICK - 120;
      events.push({ type: 'sling', index: i, x: mx, y: my });
    }
  }

  // Drop targets: a hit drops the target for the rest of the ball.
  for (let i = 0; i < TARGETS.length; i++) {
    if (table.targetsDown[i]) continue;
    const t = TARGETS[i];
    const hit = collideSegment(b, t.x, t.y - t.len / 2, t.x, t.y + t.len / 2, 0.3, BALL_R + 6);
    if (hit > 40) events.push({ type: 'target', index: i, x: t.x, y: t.y });
  }

  // Rollover sensors (no collision): light a NEON letter once per pass.
  for (let i = 0; i < ROLLOVERS.length; i++) {
    const r = ROLLOVERS[i];
    const d = Math.hypot(b.x - r.x, b.y - r.y);
    const inside = d < BALL_R + 22;
    if (inside && !table.rolloverInside[i]) {
      table.rolloverInside[i] = true;
      events.push({ type: 'rollover', index: i, x: r.x, y: r.y });
    } else if (!inside) {
      table.rolloverInside[i] = false;
    }
  }

  // Inlane sensors.
  for (let i = 0; i < INLANES.length; i++) {
    const s = INLANES[i];
    const d = Math.hypot(b.x - s.x, b.y - s.y);
    const inside = d < BALL_R + 15;
    if (inside && !table.inlaneInside[i]) {
      table.inlaneInside[i] = true;
      events.push({ type: 'inlane', index: i, x: s.x, y: s.y });
    } else if (!inside) {
      table.inlaneInside[i] = false;
    }
  }

  // Spinner: the ball's sideways speed winds it up (dt-scaled so the
  // substeps add up to one step's worth).
  {
    const d = Math.hypot(b.x - SPINNER.x, b.y - SPINNER.y);
    if (d < BALL_R + SPINNER.r) {
      table.spinnerVel += (Math.abs(b.vx) * 0.0144 + 2.4) * dt;
      if (table.spinnerVel > 16) table.spinnerVel = 16;
    }
  }

  if (b.y > DRAIN_Y) return 'drained';
  // Never let the ball escape the lane walls sideways at the top.
  if (b.x < 30) { b.x = 30; b.vx = Math.abs(b.vx) * WALL_BOUNCE; }
  if (b.x > 930) { b.x = 930; b.vx = -Math.abs(b.vx) * WALL_BOUNCE; }
  if (b.y < 84) { b.y = 84; b.vy = Math.abs(b.vy) * WALL_BOUNCE; }
  return 'alive';
}

/** Step both flippers toward their pressed/rest targets. */
export function stepFlippers(table, dt) {
  for (const f of table.flippers) stepFlipper(f, dt, table.searchPulse);
}

/** True while the ball is still inside the plunger lane. */
export function inPlungerLane(b) {
  return b.x > LANE_INNER_X && b.y > 120;
}
