// Scoring rules: NEON bank, multiplier, drop targets, multiball,
// extra balls, skill shot, end-of-ball bonus. Pure state updates —
// the renderer only reads what this module writes.

import {
  BALL_SAVE_MS, EXTRA_BALL_SCORES, MAX_MULTIPLIER, PTS_BUMPER_BASE,
  PTS_BUMPER_PER_LEVEL, PTS_INLANE, PTS_NEON_COMPLETE, PTS_ROLLOVER,
  PTS_SKILL_SHOT, PTS_SLING, PTS_SPINNER_TURN, PTS_TARGET,
  PTS_TARGETS_CLEAR, START_BALLS,
} from './config.js';

export function makeRules() {
  return {
    score: 0,
    hiScore: 25000,
    ballsLeft: START_BALLS - 1, // balls still in reserve after the one in play
    ballNumber: 1,
    multiplier: 1,
    tableLevel: 1,
    letters: [false, false, false, false], // N E O N
    targetsHit: 0,
    spinnerTurns: 0,
    inlanesHit: 0,
    multiball: false,
    ballSaveUntil: 0, // game clock ms; 0 = no save
    extraBallGiven: EXTRA_BALL_SCORES.map(() => false),
    skillShotArmed: false,
    skillShotDone: false,
    message: null, // { text, until } center-table flash
    floats: [], // { x, y, text, color, life }
    bonus: null, // end-of-ball breakdown shown on the bonus screen
  };
}

function addScore(rules, pts, x, y, label, now = 0) {
  const gained = pts * rules.multiplier;
  rules.score += gained;
  if (x !== undefined) {
    rules.floats.push({
      x, y, text: `+${gained.toLocaleString('en-US')}`,
      color: '#ffffff', life: 1,
    });
  }
  if (label) showMessage(rules, label, 900, now);
  // Extra balls at fixed score thresholds.
  for (let i = 0; i < EXTRA_BALL_SCORES.length; i++) {
    if (!rules.extraBallGiven[i] && rules.score >= EXTRA_BALL_SCORES[i]) {
      rules.extraBallGiven[i] = true;
      rules.ballsLeft += 1;
      showMessage(rules, 'EXTRA BALL!', 1600, now);
    }
  }
  return gained;
}

export function showMessage(rules, text, ms, now = 0) {
  rules.message = { text, until: now + ms };
}

export function bumperPoints(rules) {
  return PTS_BUMPER_BASE + PTS_BUMPER_PER_LEVEL * (rules.tableLevel - 1);
}

/** Apply one physics event to the score. `now` is the game clock in ms. */
export function applyEvent(rules, table, ev, now) {
  switch (ev.type) {
    case 'bumper': {
      table.bumperFlash[ev.index] = 10;
      const pts = bumperPoints(rules) * (rules.multiball ? 2 : 1);
      addScore(rules, pts, ev.x, ev.y - 34);
      break;
    }
    case 'sling':
      addScore(rules, PTS_SLING, ev.x, ev.y - 20);
      break;
    case 'target': {
      table.targetsDown[ev.index] = true;
      rules.targetsHit += 1;
      addScore(rules, PTS_TARGET, ev.x + 26, ev.y);
      if (table.targetsDown.every(Boolean)) {
        addScore(rules, PTS_TARGETS_CLEAR, 480, 330, 'TARGETS CLEAR!', now);
        if (!rules.multiball) {
          rules.multiball = true;
          showMessage(rules, 'MULTIBALL!', 1800, now);
          return 'multiball';
        }
      }
      break;
    }
    case 'rollover': {
      if (!rules.letters[ev.index]) {
        rules.letters[ev.index] = true;
        addScore(rules, PTS_ROLLOVER, ev.x, ev.y - 22);
        if (rules.skillShotArmed && !rules.skillShotDone) {
          rules.skillShotDone = true;
          addScore(rules, PTS_SKILL_SHOT, 480, 200, 'SKILL SHOT!', now);
        }
        if (rules.letters.every(Boolean)) {
          rules.letters = [false, false, false, false];
          if (rules.multiplier < MAX_MULTIPLIER) rules.multiplier += 1;
          rules.tableLevel = Math.min(5, rules.tableLevel + 1);
          addScore(rules, PTS_NEON_COMPLETE, 480, 260, 'NEON! MULTIPLIER UP', now);
        }
      }
      break;
    }
    case 'inlane': {
      rules.inlanesHit += 1;
      addScore(rules, PTS_INLANE, ev.x, ev.y - 20);
      break;
    }
    default:
      break;
  }
  return null;
}

/** One full spinner turn pays out. Called from the main loop. */
export function spinnerTurned(rules, x, y) {
  rules.spinnerTurns += 1;
  addScore(rules, PTS_SPINNER_TURN, x, y - 30);
}

/** Start the ball-save window when a ball is launched. */
export function armBallSave(rules, now) {
  rules.ballSaveUntil = now + BALL_SAVE_MS;
}

/** End-of-ball bonus: letters, spinner turns and targets, times multiplier. */
export function tallyBonus(rules) {
  const lettersLit = rules.letters.filter(Boolean).length;
  const lines = [
    { label: 'NEON LETTERS', count: lettersLit, each: 500 },
    { label: 'SPINNER TURNS', count: rules.spinnerTurns, each: 100 },
    { label: 'TARGETS DOWN', count: rules.targetsHit, each: 250 },
  ];
  let subtotal = 0;
  for (const line of lines) subtotal += line.count * line.each;
  const total = subtotal * rules.multiplier;
  rules.score += total;
  rules.bonus = { lines, subtotal, multiplier: rules.multiplier, total };
  return total;
}

/** Reset the per-ball counters for the next ball. */
export function resetBallCounters(rules) {
  rules.spinnerTurns = 0;
  rules.targetsHit = 0;
  rules.inlanesHit = 0;
  rules.skillShotArmed = true;
  rules.skillShotDone = false;
  rules.bonus = null;
}
