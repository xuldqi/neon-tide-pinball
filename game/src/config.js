// Neon Tide Pinball — table constants. Logical canvas 1280x720: the table lives
// in x 40..740, the score panel in x 772..1208. All art is drawn in code, all
// sound is synthesised; there are no image, audio or font files.
export const FIELD = { width: 1280, height: 720, tableLeft: 40, tableRight: 740, panelLeft: 772, panelRight: 1208 };

// Fixed simulation step and substeps. At the 1700 px/s speed cap a ball moves
// 14 px per 120 Hz substep, more than its 9 px radius, so a fast ball can
// tunnel through a thin wall; 240 Hz keeps each move under the radius.
export const STEP = 1 / 60;
export const SUBSTEPS = 4;

export const BALL = { radius: 9, maxSpeed: 1700, gravity: 1500, restitution: 0.42 };
export const BALLS_PER_GAME = 3;

export const PLUNGER = {
  laneLeft: 648, laneRight: 700, floorY: 690,
  restX: 674, restY: 681,
  minPower: 620, maxPower: 1560, chargeTime: 1.1,
  // A ball falling back down the lane is pushed out left of the divider.
  gateY: 300, outX: 638, outVx: -200,
};

export const FLIPPER = {
  length: 78,
  restAngle: 0.5, activeAngle: -0.58, swingSpeed: 24, radius: 7,
  leftPivot: { x: 300, y: 640 },
  rightPivot: { x: 470, y: 640 },
};

export const SCORING = {
  bumper: 100, sling: 50, rollover: 100, inlane: 75,
  dropTarget: 150, bank: 1000, ramp: 250, orbit: 200, tideBonus: 500,
};

export const MULTIPLIER = { max: 5, duration: 20 };
export const EXTRA_BALL_AT = 25000;

// Outer wall, clockwise from the plunger lane. The gap between (360,700) and
// (410,700) is the drain; the third polyline is the plunger divider.
export const WALLS = [
  [[700, 560], [700, 250], [700, 150], [655, 90], [575, 52], [455, 38], [265, 38],
   [145, 52], [85, 105], [64, 175], [64, 250], [64, 560], [170, 620], [292, 631], [360, 700]],
  [[410, 700], [478, 631], [570, 620], [648, 690], [700, 690]],
  [[648, 245], [648, 560]],
  // The lane's right side below y=560: without it a ball that rolls into the
  // lane from the table falls off the floor's edge and out of the table.
  [[700, 560], [700, 690]],
];

// Left ramp channel: the ball enters at the gate below, rides up between the
// arcs and leaves at the top, below the rollover row.
export const RAMP_OUTER = [[180, 520], [150, 430], [140, 330], [160, 240], [200, 180], [250, 160]];
export const RAMP_INNER = [[215, 505], [185, 420], [178, 330], [195, 245], [230, 195], [280, 175]];

// Outlane dividers: they end well above the lower wall so no V pocket forms.
export const OUTLANE_DIVIDERS = [
  [[185, 545], [200, 600]],
  [[545, 545], [530, 600]],
];

// Slingshot faces above the flippers: a segment the ball bounces off with a kick.
// They sit well above the lower walls: a face close to the wall below it makes
// a wedge narrower than the ball, and the ball comes to rest there forever.
export const SLINGS = [
  { a: { x: 225, y: 555 }, b: { x: 290, y: 580 }, kick: 320 },
  { a: { x: 480, y: 580 }, b: { x: 545, y: 555 }, kick: 320 },
];

export const POSTS = [
  { x: 183, y: 540, r: 6 }, { x: 547, y: 540, r: 6 }, { x: 648, y: 240, r: 5 },
  // Rollover lane divider posts, y 128.
  { x: 228, y: 128, r: 4 }, { x: 272, y: 128, r: 4 },
  { x: 318, y: 128, r: 4 }, { x: 362, y: 128, r: 4 },
  { x: 408, y: 128, r: 4 }, { x: 452, y: 128, r: 4 },
  { x: 498, y: 128, r: 4 }, { x: 542, y: 128, r: 4 },
];

export const BUMPERS = [
  { id: 'A', x: 250, y: 250, r: 30 },
  { id: 'B', x: 400, y: 210, r: 30 },
  { id: 'C', x: 540, y: 260, r: 30 },
];

export const ROLLOVERS = [
  { letter: 'T', x: 250, y: 128, r: 12 },
  { letter: 'I', x: 340, y: 128, r: 12 },
  { letter: 'D', x: 430, y: 128, r: 12 },
  { letter: 'E', x: 520, y: 128, r: 12 },
];

export const INLANES = [
  { x: 232, y: 628, r: 12 },
  { x: 498, y: 628, r: 12 },
];

export const DROP_TARGETS = [
  { x: 610, y: 330, r: 12 },
  { x: 610, y: 385, r: 12 },
  { x: 610, y: 440, r: 12 },
];

export const RAMP_GATE = { x: 197, y: 500, xMin: 170, xMax: 225, minSpeed: 100 };
export const ORBIT_GATE = { x: 360, y: 62, yMin: 40, yMax: 95, minSpeed: 200 };
export const DRAIN = { y: 692, xMin: 330, xMax: 440 };

export const PALETTE = {
  bg: '#050914',
  table: '#0a1230',
  tableEdge: '#16224d',
  wall: '#22d3ee',
  wallDim: '#155e75',
  bumper: '#f472b6',
  bumperLit: '#fde047',
  flipper: '#e879f9',
  ball: '#f8fafc',
  ballGlow: '#22d3ee',
  text: '#e2e8f0',
  muted: '#94a3b8',
  accent: '#22d3ee',
  pink: '#f472b6',
  gold: '#facc15',
  green: '#4ade80',
  red: '#f87171',
  panel: '#0b1533',
  panelEdge: '#1e3a5f',
};

export const FONT = '"Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'neon-tide-pinball-best';
