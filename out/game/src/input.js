// Keyboard + mouse controls. The game owns the actions; this module
// only translates events into them, so the same actions drive the
// autopilot in shots.js.

import { LANE_INNER_X } from './config.js';

/**
 * Wire the canvas and window to the game actions.
 * actions: { pressLeft(v), pressRight(v), startCharge(), releasePlunger(),
 *   start(), restart(), togglePause(), toggleMute(), clickAt(x, y) }
 */
export function wireInput(canvas, actions) {
  const keyState = { left: false, right: false, space: false };

  function leftDown() {
    if (!keyState.left) { keyState.left = true; actions.pressLeft(true); }
  }
  function leftUp() {
    keyState.left = false; actions.pressLeft(false);
  }
  function rightDown() {
    if (!keyState.right) { keyState.right = true; actions.pressRight(true); }
  }
  function rightUp() {
    keyState.right = false; actions.pressRight(false);
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyZ':
      case 'ArrowLeft':
        e.preventDefault();
        leftDown();
        break;
      case 'Slash':
      case 'ArrowRight':
        e.preventDefault();
        rightDown();
        break;
      case 'Space':
        e.preventDefault();
        if (!keyState.space) {
          keyState.space = true;
          actions.startCharge();
        }
        break;
      case 'KeyR':
        actions.restart();
        break;
      case 'KeyP':
        actions.togglePause();
        break;
      case 'KeyM':
        actions.toggleMute();
        break;
      case 'Enter':
        actions.start();
        break;
      default:
        break;
    }
  });

  window.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'KeyZ':
      case 'ArrowLeft':
        leftUp();
        break;
      case 'Slash':
      case 'ArrowRight':
        rightUp();
        break;
      case 'Space':
        keyState.space = false;
        actions.releasePlunger();
        break;
      default:
        break;
    }
  });

  // Mouse: click a half of the table to flip that side; hold the plunger
  // lane to charge, release to launch; click anywhere on the title screen
  // to start.
  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  let mouseFlipper = null; // 'left' | 'right' | 'plunger' | null
  canvas.addEventListener('mousedown', (e) => {
    const p = canvasPos(e);
    actions.clickAt(p.x, p.y);
    if (p.x > LANE_INNER_X) {
      mouseFlipper = 'plunger';
      actions.startCharge();
    } else if (p.x < canvas.width / 2) {
      mouseFlipper = 'left';
      actions.pressLeft(true);
    } else {
      mouseFlipper = 'right';
      actions.pressRight(true);
    }
  });
  window.addEventListener('mouseup', () => {
    if (mouseFlipper === 'left') actions.pressLeft(false);
    if (mouseFlipper === 'right') actions.pressRight(false);
    if (mouseFlipper === 'plunger') actions.releasePlunger();
    mouseFlipper = null;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}
