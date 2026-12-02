// Table state: the live features a ball interacts with, plus the
// per-ball memory (which sensors the ball is inside right now).

import { FLIPPER_REST_DEG, LEFT_FLIPPER, RIGHT_FLIPPER } from './config.js';
import { makeFlipper } from './physics.js';

const DEG = Math.PI / 180;

/** Fresh table for a new game. Flippers rest tipped toward the drain. */
export function makeTable() {
  const leftRest = FLIPPER_REST_DEG * DEG;
  const rightRest = Math.PI - FLIPPER_REST_DEG * DEG;
  return {
    flippers: [
      makeFlipper(LEFT_FLIPPER.x, LEFT_FLIPPER.y, leftRest, -FLIPPER_REST_DEG * DEG),
      makeFlipper(RIGHT_FLIPPER.x, RIGHT_FLIPPER.y, rightRest, Math.PI + FLIPPER_REST_DEG * DEG),
    ],
    targetsDown: [false, false, false],
    bumperFlash: [0, 0, 0], // frames left of the hit glow, per bumper
    rolloverInside: [false, false, false, false],
    inlaneInside: [false, false],
    spinnerAngle: 0,
    spinnerVel: 0,
    spinnerTurns: 0,
    searchPulse: false, // ball-search pulse, independent of player input
  };
}

/** Reset the per-ball features when a new ball is served. */
export function resetBallFeatures(table) {
  table.targetsDown = [false, false, false];
  table.rolloverInside = [false, false, false, false];
  table.inlaneInside = [false, false];
  table.spinnerVel = 0;
}
