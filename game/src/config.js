// Ember Coast Grand Prix — configuration: track shape, cars, race rules.
// Every number here is original to this game. World units are metres-ish:
// the track is about 4.2 km around, cars about 4.4 long.

export const GAME_NAME = 'Ember Coast Grand Prix';
export const TRACK_NAME = 'Ember Coast Loop';

// Race rules.
export const RACE_LAPS = 3;
export const FIELD_SIZE = 6; // player + 5 rivals
export const COUNTDOWN_SECONDS = 3;

// Track centreline control points (x, y). The loop runs clockwise and is
// shaped to be memorable: a long harbour straight, a hairpin at the lighthouse,
// fast S-curves through the dunes, then a tight stadium section back to the line.
export const TRACK_POINTS = [
  [180, 690], // start/finish straight (west end)
  [420, 690],
  [690, 672],
  [990, 600], // harbour straight, gentle kink
  [1290, 510],
  [1560, 420],
  [1830, 372], // fast right-hander into the dunes
  [2040, 456],
  [2130, 630], // dune S-curves
  [2010, 780],
  [2070, 960],
  [1920, 1110], // lighthouse hairpin approach
  [1650, 1170],
  [1410, 1068], // hairpin (tightest corner on the lap)
  [1230, 900],
  [1020, 990], // stadium section, tight left-right
  [780, 1050],
  [540, 960],
  [330, 828], // last corner back onto the straight
];

export const TRACK_HALF_WIDTH = 46; // asphalt half-width
export const KERB_WIDTH = 10;
export const RUNOFF_WIDTH = 90; // sand/grass you can drive on, slowly

// Speeds are in world units per second; 1 unit ~ 1 m, so speed * 3.6 = km/h.
export const KMH = 3.6;

// Car definitions. Each car is a different silhouette with different
// handling: pick a fast-but-loose car or a slower-but-grippy one.
export const CARS = [
  {
    id: 'comet',
    name: 'Ember Comet',
    blurb: 'Balanced open-wheeler. Quick everywhere, forgiving.',
    color: '#e8442e', dark: '#8f1d10', accent: '#ffd23e',
    shape: 'openwheel',
    topSpeed: 66, accel: 26, brake: 46, grip: 2.6, steer: 0.62,
  },
  {
    id: 'fox',
    name: 'Dune Fox',
    blurb: 'Nimble coupe. Slowest top speed, sticks like glue, rockets out of corners.',
    color: '#2e9e5b', dark: '#14532e', accent: '#e8f5e9',
    shape: 'coupe',
    topSpeed: 61, accel: 31, brake: 50, grip: 3.1, steer: 0.70,
  },
  {
    id: 'manta',
    name: 'Iron Manta',
    blurb: 'Brutal wedge prototype. Fastest on the straight, slides everywhere.',
    color: '#3a6fd8', dark: '#1c3a7d', accent: '#9ec1ff',
    shape: 'wedge',
    topSpeed: 73, accel: 22, brake: 42, grip: 2.1, steer: 0.55,
  },
  {
    id: 'gull',
    name: 'Salt Gull',
    blurb: 'Light hatch. Darts through the stadium section.',
    color: '#f2a007', dark: '#8a5a00', accent: '#fff3d6',
    shape: 'hatch',
    topSpeed: 63, accel: 28, brake: 48, grip: 2.9, steer: 0.68,
  },
  {
    id: 'tide',
    name: 'Tide Runner',
    blurb: 'Heavy grand tourer. Huge straight-line pull, late braker.',
    color: '#8e44ad', dark: '#4a235a', accent: '#e6ccff',
    shape: 'tourer',
    topSpeed: 70, accel: 24, brake: 44, grip: 2.4, steer: 0.58,
  },
  {
    id: 'kelp',
    name: 'Kelp Hauler',
    blurb: 'A pickup that should not be this fast. Surprisingly planted.',
    color: '#5b7a6f', dark: '#2c463c', accent: '#d8efe4',
    shape: 'pickup',
    topSpeed: 64, accel: 27, brake: 45, grip: 2.7, steer: 0.60,
  },
];

// Rival drivers: name, car, skill (0..1, higher = brakes later, cleaner line).
export const RIVALS = [
  { driver: 'Mara Voss', car: 'manta', skill: 0.92 },
  { driver: 'Juno Park', car: 'fox', skill: 0.88 },
  { driver: 'Theo Lind', car: 'tide', skill: 0.82 },
  { driver: 'Aya Noor', car: 'gull', skill: 0.78 },
  { driver: 'Bram Kett', car: 'kelp', skill: 0.72 },
];

export const PLAYER_NAME = 'You';
export const PLAYER_CAR = 'comet';

// Physics tuning shared by all cars.
export const PHYSICS = {
  drag: 0.22, // quadratic drag coefficient (per speed^2, scaled)
  rollingDrag: 0.35,
  offTrackDrag: 2.6, // extra drag on grass/sand
  offTrackGrip: 0.45, // grip multiplier off the asphalt
  reverseSpeed: 14,
  wallBounce: 0.35, // speed kept after scraping the barrier
  wallSlow: 0.55, // extra slowdown while scraping
  driftSteerBoost: 1.35,
  driftGripLoss: 0.55,
  driftMinSpeed: 26,
  smokeSpeed: 30,
};

// Camera: how much of the world fits on screen (world units per screen px at zoom 1).
export const CAMERA = { zoom: 0.95, lookAhead: 55 };

// Colours for the world (all drawn, no image assets).
export const WORLD_COLORS = {
  grass: '#4d8a3f', grassDark: '#437a37', sand: '#d9c27a', sandDark: '#c9b06a',
  asphalt: '#3c4148', asphaltEdge: '#2e3238', kerbRed: '#d8402e', kerbWhite: '#f2ede2',
  startLine: '#f5f5f5', wall: '#c9ced6', water: '#2e6f8e', sky: '#0e1a24',
};
