// Ember Coast Grand Prix — configuration: the circuit, the cars, the race rules.
// Everything here is original: a fictional coastal circuit, invented driver names
// and car liveries. No real track, team or commercial game is copied.

// World size in pixels. The circuit is a closed loop of control points that the
// track module smooths into a racing line.
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1700;

// Control points of the Ember Coast circuit, clockwise. The lap starts on the
// long harbour straight (south edge), dives through the Lighthouse Hairpin,
// climbs the Cliff Esses, then sweeps back along the beach straight.
export const TRACK_POINTS = [
  [330, 1330], [700, 1400], [1120, 1380], [1520, 1440], [1900, 1360],
  [2180, 1180], [2280, 900], [2160, 640], [1900, 470], [1620, 560],
  [1420, 760], [1180, 700], [980, 460], [700, 380], [430, 520],
  [300, 820], [420, 1080],
];

export const TRACK_HALF_WIDTH = 42;
export const TOTAL_LAPS = 3;

// Race cars: name, livery colour, accent colour, AI skill (0..1) and top speed.
// The player always drives the ember-red car "Cinder".
export const CARS = [
  { name: 'Cinder', driver: 'YOU', color: '#e8392e', accent: '#ffb020', skill: 1.0, topSpeed: 560, player: true },
  { name: 'Wave', driver: 'MARIN', color: '#1f8fff', accent: '#bfe6ff', skill: 0.93, topSpeed: 545, player: false },
  { name: 'Dune', driver: 'SABLE', color: '#f2b705', accent: '#7a4d00', skill: 0.88, topSpeed: 535, player: false },
  { name: 'Kelp', driver: 'BRINE', color: '#22b573', accent: '#d8ffe9', skill: 0.84, topSpeed: 525, player: false },
];

// Physics constants, shared by the player car and the AI drivers.
export const PHYSICS = {
  accel: 300,          // px/s^2 on tarmac
  brake: 620,          // px/s^2
  reverseAccel: 200,
  maxReverse: 140,
  drag: 0.35,          // 1/s proportional drag
  rollingDrag: 26,     // px/s^2 constant drag
  turnRate: 2.9,       // rad/s at full lock and full speed factor
  offTrackAccel: 130,  // weaker pull on sand/grass
  offTrackMax: 210,    // speed cap off the asphalt
  offTrackTurn: 1.7,
  boostAccel: 190,     // extra while Shift is held (limited boost meter)
  boostDrain: 34,      // meter points per second
  boostRegen: 9,       // meter points per second while not boosting
};

// Camera and view.
export const VIEW = {
  chaseZoom: 0.72,
  overviewZoom: 0.42,
  lookAhead: 0.22,
};

// Countdown and timing.
export const COUNTDOWN_SECONDS = 3;
export const SHOT_SEED = 1;
