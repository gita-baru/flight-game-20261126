// Ring Runner: Coastal Flight — shared tuning constants.
//
// One place for every number the flight model, renderer and missions share:
// world size, aircraft performance, fuel burn, ring layout and the colours
// of the coastal palette. Everything is in metres, seconds and radians
// unless a name says otherwise (knots and feet appear only on the HUD).

export const WORLD = {
  // Terrain is a heightfield over a square of this size, centred on origin.
  size: 9000,
  seaLevel: 0,
  // The island runway: a flat strip along +Z at this spot.
  runway: { x: 0, z: -1400, length: 900, width: 46, heading: 0 },
};

export const AIRCRAFT = {
  maxSpeed: 78, // m/s at full throttle, level flight (~152 kt)
  stallSpeed: 21, // m/s; below this the wing stops holding the plane up
  rotateSpeed: 26, // m/s; the nose can lift off the runway past this
  maxThrottleRate: 0.55, // throttle lever travel per second
  turnRate: 0.85, // rad/s of heading change at full bank
  pitchRate: 0.7, // rad/s of pitch change at full elevator
  rollRate: 2.4, // rad/s toward the commanded bank
  maxBank: 1.15, // rad (~66 degrees)
  maxPitch: 0.62, // rad (~36 degrees)
  gravity: 9.81,
  fuelCapacity: 100, // percent; one sortie burns roughly a third of it
  fuelBurnIdle: 0.06, // percent per second at idle
  fuelBurnFull: 0.55, // percent per second at full throttle
  gearHeight: 1.6, // metres from fuselage centre to wheel contact
};

export const RINGS = [
  // The ring course: a coastal loop that starts over the bay, climbs over
  // the ridge, crosses to the far island and comes home to the runway.
  { x: 0, y: 120, z: -600, r: 34 },
  { x: 520, y: 150, z: 250, r: 32 },
  { x: 1150, y: 210, z: 1050, r: 32 },
  { x: 1500, y: 300, z: 1900, r: 30 },
  { x: 900, y: 340, z: 2650, r: 30 },
  { x: 80, y: 300, z: 3000, r: 30 },
  { x: -850, y: 260, z: 2500, r: 32 },
  { x: -1350, y: 200, z: 1400, r: 32 },
  { x: -900, y: 150, z: 350, r: 34 },
  { x: -350, y: 110, z: -650, r: 34 },
];

export const PALETTE = {
  skyTop: '#2e6fb7',
  skyHorizon: '#bfe3f2',
  sunCore: '#fff3c4',
  seaDeep: '#14507e',
  seaShallow: '#2e86ab',
  sand: '#e6cf9a',
  grassLow: '#5da653',
  grassHigh: '#3e7d46',
  rock: '#8a8378',
  snow: '#f4f7f5',
  runway: '#3c4148',
  runwayMark: '#f2f2ea',
  ringNext: '#ffb02e',
  ringDone: '#37d67a',
  ringTodo: '#7fd4ff',
  hudGreen: '#39ff88',
  hudAmber: '#ffb02e',
  hudRed: '#ff5252',
  hudPanel: 'rgba(6, 18, 28, 0.72)',
};

export const MS_TO_KT = 1.94384;
export const M_TO_FT = 3.28084;
