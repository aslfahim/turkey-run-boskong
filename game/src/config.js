// Oven Breakout — shared tuning and the kitchen floor plan.
// The kitchen is one top-down room, 960 by 600. The turkey starts by the
// oven on the left and must reach the back door on the right wall. The
// farmer-chef patrols the room; the oven, the stovetop pots, falling
// carving knives and rolling pins all try to end the run early.

export const VIEW = { width: 960, height: 600 };
export const STEP = 1 / 60;
export const BEST_KEY = 'oven-breakout-best';

// Walls: the turkey and the farmer stay inside this inner rectangle.
export const ROOM = { x: 24, y: 64, width: 912, height: 512 };

// The oven hugs the left wall. Its door throws timed heat waves across
// the room; standing in a wave cooks the turkey's heat meter.
export const OVEN = { x: 24, y: 210, width: 74, height: 190 };
export const OVEN_DOOR_X = OVEN.x + OVEN.width;

// The stovetop sits along the top wall with three boiling pots.
export const STOVE = { x: 560, y: 64, width: 260, height: 56 };
export const POTS = [
  { x: 600, y: 92 },
  { x: 690, y: 92 },
  { x: 780, y: 92 },
];

// The fridge and the counters are hiding spots: while the turkey is
// inside one, the farmer cannot see it and oven heat waves cannot reach it.
export const FRIDGE = { x: 150, y: 64, width: 84, height: 104 };
export const COUNTERS = [
  { x: 330, y: 420, width: 220, height: 64, label: 'COUNTER' },
  { x: 620, y: 300, width: 180, height: 64, label: 'COUNTER' },
  { x: 180, y: 150, width: 150, height: 56, label: 'PANTRY' },
];
export const HIDING_SPOTS = [FRIDGE, ...COUNTERS];

// The back door is the goal: a green door on the right wall.
export const DOOR = { x: 912, y: 250, width: 24, height: 110 };
export const DOOR_MIDDLE_Y = DOOR.y + DOOR.height / 2;
export const START = { x: 150, y: 300 };

// One metre of "distance to the back door" per 70 pixels of floor.
export const PIXELS_PER_METRE = 70;
export const TOTAL_DISTANCE_M = 11;

export const TURKEY = {
  radius: 20,
  speed: 240,
  // Seconds of invulnerability after a hit, while the turkey blinks.
  invulnerableSeconds: 2,
};

export const FARMER = {
  radius: 24,
  patrolSpeed: 105,
  chaseSpeed: 170,
  searchSpeed: 150,
  // How close the farmer must get to catch the turkey.
  catchRadius: 30,
  // How far the farmer can spot the turkey in the open.
  sightRange: 220,
  // Seconds of chasing with no sight before the farmer gives up to search.
  loseSightSeconds: 2.2,
};

export const HEAT = {
  max: 100,
  // Heat gained per second inside an oven wave, near the stove, or in a splash.
  wavePerSecond: 70,
  stovePerSecond: 26,
  splash: 26,
  // Heat lost per second while standing somewhere cool and safe.
  coolPerSecond: 15,
  // A gravy boat cools the turkey down as well as scoring points.
  gravyCooling: 25,
};

export const LIVES = 3;
export const SCORE = {
  breadcrumb: 10,
  gravyBoat: 50,
  doorKey: 25,
  metre: 5,
  escapeBonus: 200,
};

// Spawn pacing. Everything gets faster as the turkey nears the door.
export const SPAWNS = {
  knifeEvery: 1.7,
  knifeEveryLate: 1.05,
  pinEvery: 2.6,
  pinEveryLate: 1.7,
  crumbEvery: 2.1,
  gravyEvery: 13,
  splashEvery: 3.2,
};

// The oven's heat-wave cycle: warning glow, then a band sweeps right.
export const BLAST = {
  cycleSeconds: 4.6,
  warnSeconds: 0.9,
  sweepSeconds: 1.3,
  bandHeight: 116,
  speed: 620,
};

export const PALETTE = {
  floorA: '#e8c890',
  floorB: '#dfbd82',
  floorLine: '#c9a668',
  wall: '#8a5a3b',
  wallTop: '#a06a45',
  oven: '#5d5d66',
  ovenDoor: '#3a3a42',
  ovenGlow: '#ff7a1a',
  stove: '#4a4a55',
  pot: '#2f2f38',
  fridge: '#cfe3e8',
  counter: '#9c6b43',
  counterTop: '#b98a5a',
  door: '#3f7d4a',
  doorGlow: '#7ed491',
  turkeyBody: '#8a5a2b',
  turkeyDark: '#6e451f',
  turkeyHead: '#c98a4b',
  farmerHat: '#f5f2ea',
  farmerShirt: '#4a7fb5',
  farmerApron: '#f5f2ea',
  farmerSkin: '#e8b98a',
  knife: '#d7dde6',
  pin: '#b98a5a',
  crumb: '#a06a2c',
  gravy: '#7a4a21',
  hudBg: 'rgba(40, 24, 10, 0.82)',
  cream: '#fff3d6',
  ink: '#2b1a0c',
  red: '#c0392b',
  gold: '#f2b705',
};
