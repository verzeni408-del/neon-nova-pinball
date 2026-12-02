// Neon Nova Pinball — table geometry and tuning constants.
// One screen, one canvas (960 x 760). Y grows downward. All physics and
// drawing read these numbers, so a tweak here retunes the whole table.

export const VIEW_W = 960;
export const VIEW_H = 760;

export const HUD_H = 72;

// ---- ball ----
export const BALL_R = 9;
export const GRAVITY_BASE = 1500; // px/s^2 at table level 1
export const GRAVITY_PER_LEVEL = 90;
export const MAX_SPEED = 2400;
export const WALL_BOUNCE = 0.42;
export const BUMPER_KICK = 640; // minimum speed a bumper fires the ball away at
export const SLING_KICK = 520;
export const FLIPPER_LEN = 115;
export const FLIPPER_RADIUS = 11;
export const FLIPPER_REST_DEG = 28; // below horizontal, tip toward the drain
export const FLIPPER_SWING_SPEED = 24; // rad/s while flipping up
export const FLIPPER_RETURN_SPEED = 9; // rad/s while falling back

// ---- flippers ----
export const LEFT_FLIPPER = { x: 340, y: 688 };
export const RIGHT_FLIPPER = { x: 620, y: 688 };

// ---- plunger lane (right side) ----
export const LANE_INNER_X = 856;
export const LANE_RIGHT_X = 920;
export const PLUNGER_X = 888;
export const PLUNGER_REST_Y = 655;
export const LAUNCH_MIN_VY = -720;
export const LAUNCH_MAX_VY = -2350;

// ---- scoring ----
export const PTS_BUMPER_BASE = 100;
export const PTS_BUMPER_PER_LEVEL = 50;
export const PTS_SLING = 50;
export const PTS_ROLLOVER = 250;
export const PTS_TARGET = 150;
export const PTS_SPINNER_TURN = 250;
export const PTS_INLANE = 500;
export const PTS_SKILL_SHOT = 2500;
export const PTS_NEON_COMPLETE = 5000;
export const PTS_TARGETS_CLEAR = 2500;
export const EXTRA_BALL_SCORES = [25000, 75000];
export const BALL_SAVE_MS = 12000;
export const START_BALLS = 3;
export const MAX_MULTIPLIER = 5;

// ---- outer walls: [x1, y1, x2, y2] ----
// Top is a flattened arc; sides slant in toward the flippers.
export const WALLS = [
  [40, 180, 52, 130],
  [52, 130, 90, 104],
  [90, 104, 180, 94],
  [180, 94, 920, 94],
  [920, 94, 920, 645],
  [40, 180, 40, 560],
  [40, 560, 180, 640],
  [180, 640, 322, 678],
  [920, 645, 780, 672],
  [780, 672, 638, 678],
  // Plunger lane: a diagonal ceiling at the top curves a launched ball
  // left over the arc; it slopes down to the right so its underside
  // throws the ball left, and the inner wall starts below it so the ball
  // can cross into the main field instead of bouncing back down the lane.
  [856, 110, 920, 170],
  [856, 170, 856, 600],
];

// ---- pop bumpers: {x, y, r, color, label} ----
export const BUMPERS = [
  { x: 360, y: 245, r: 30, color: '#ff2e88', label: 'N' },
  { x: 600, y: 245, r: 30, color: '#22d3ee', label: 'O' },
  { x: 480, y: 185, r: 30, color: '#facc15', label: 'V' },
];

// ---- NEON rollover lanes across the top ----
export const ROLLOVERS = [
  { x: 420, y: 150, letter: 'N', color: '#ff2e88' },
  { x: 500, y: 150, letter: 'E', color: '#fb923c' },
  { x: 580, y: 150, letter: 'O', color: '#facc15' },
  { x: 660, y: 150, letter: 'N', color: '#22d3ee' },
];

// ---- drop targets on the left wall: vertical segments ----
export const TARGETS = [
  { x: 72, y: 300, len: 38 },
  { x: 72, y: 348, len: 38 },
  { x: 72, y: 396, len: 38 },
];

// ---- spinner (middle right) ----
export const SPINNER = { x: 715, y: 385, r: 26 };

// ---- inlane rollover sensors above the flippers ----
export const INLANES = [
  { x: 296, y: 648, side: 'left' },
  { x: 664, y: 648, side: 'right' },
];

// ---- slingshots: kick faces above each flipper ----
export const SLINGS = [
  { x1: 252, y1: 548, x2: 330, y2: 612, side: 'left' },
  { x1: 708, y1: 548, x2: 630, y2: 612, side: 'right' },
];

export const DRAIN_Y = 752;

// Letter colors for the NEON bank, in order.
export const NEON_COLORS = ['#ff2e88', '#fb923c', '#facc15', '#22d3ee'];
