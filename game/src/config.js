// Ember Circuit — one clear job: every tunable number for the game.
// A top-down 3-lap circuit racer for 6 cars on the Ember Loop.
export const STEP = 1 / 60;
export const LAPS = 3;
export const RACERS = 6;

export const TRACK = {
  // Half the asphalt width, in world pixels.
  halfWidth: 62,
  // Control points of the closed Ember Loop, clockwise. The shape is the point:
  // a long start straight, a fast kink, a sweeping carousel on the right,
  // S-curves across the top and a tight hairpin down the left side.
  points: [
    [520, 1850], [1450, 1880], [2300, 1820], [2900, 1520],
    [3100, 1050], [2980, 600], [2450, 400], [1850, 500],
    [1300, 360], [720, 460], [400, 860], [460, 1320], [380, 1650],
  ],
  // How many samples the closed spline is cut into.
  samples: 900,
};

export const CAR = {
  length: 38,
  width: 20,
  // px/s^2
  accel: 520,
  brake: 980,
  reverseAccel: 300,
  maxSpeed: 640,
  maxReverse: 170,
  // How fast the car can rotate, radians per second at full lock.
  steerRate: 2.9,
  // Grip: how quickly lateral drift bleeds away.
  grip: 6.5,
  driftGrip: 2.1,
  // Off the asphalt the car is much slower and sluggish.
  offTrackMax: 235,
  offTrackGrip: 3.2,
};

export const RACE = {
  // Seconds of red lights before GO.
  countdown: 3.2,
  // km/h shown for 1 px/s of speed.
  kmhPerPx: 0.32,
  bestKey: 'ember-circuit-best-ms',
};

// The six cars: name, colour, silhouette accent, skill (1 = quickest).
export const DRIVERS = [
  { name: 'YOU', color: '#ff5a1f', accent: '#ffd23e', skill: 1.0, player: true },
  { name: 'VEX', color: '#19c2b8', accent: '#e8fffb', skill: 0.985 },
  { name: 'NOVA', color: '#ffc233', accent: '#3a2a00', skill: 0.975 },
  { name: 'ORLA', color: '#8b5cf6', accent: '#ffffff', skill: 0.965 },
  { name: 'PIP', color: '#ff5da2', accent: '#2b0014', skill: 0.955 },
  { name: 'ASH', color: '#7ee081', accent: '#0c2b0e', skill: 0.945 },
];
