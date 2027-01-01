// The truck and the camper as numbers for the physics (vehicle.js, powertrain.js). Pure data, in the rig's own axes: +x forward, +y up, +z to the passenger's side, origin on the ground under the rear axle.
// Where they come from: `owner` said so · `ford`, `nl` = the makers' data sheets · `rig` = measured on the photos (layout.js, truck/underbody.js) · everything marked `guess` is what such a truck usually has.
import { CAMPER, TRUCK } from '../layout.js';

export const LB = 0.45359237, G = 9.80665, FTLB = 1.35581795, RPM = Math.PI / 30, MPH = 0.44704;

export const WEIGHT = { total: 13000 * LB, camper: 4750 * LB };                                 // owner
export const AXLE = {
  front: { x: TRUCK.frontAxleX, mass: 410, inertia: 175, spring: 85e3, seat: 0.590, shock: 0.632, bump: 3600, rebound: 6400, bar: 26e3, rollCentre: 0.12, anti: -0.18, up: 0.085, down: 0.105 },      // mass and all rates: guess; seat, shock: rig
  rear: { x: 0, mass: 480, inertia: 260, spring: 160e3, light: 82e3, from: -0.028, to: -0.060, seat: 0.576, shock: 0.643, bump: 5200, rebound: 8200, bar: 20e3, rollCentre: 0.18, anti: 0.30, up: 0.085, down: 0.130 },
  // spring, light: N/m per side with the camper on, and once the overload leaves have let go; rollCentre: above the axle's middle; anti: share of a push along the road that the links turn into lift (dive and squat); up, down: travel to the stops
};
export const BODY = {      // what stands on the springs, without the camper
  cog: [2.756, 0.922, 0], inertia: [1100, 6300, 6000],                                          // guess: 58 % of the empty truck's weight on the front axle, as with every diesel crew cab
  drag: 2.1, dragY: 1.15,                                                                       // cw × A in m², and how high the wind takes hold
};
export const LOAD = { cog: [CAMPER.frontWallX - 48 * 0.0254, 1.95, 0], inertia: [1600, 4850, 4530], drag: 5.1, dragY: 1.75 };      // 48 inches behind the front wall: nl; height: guess (floor, tanks and batteries low, roof and air conditioner high)

const T = TRUCK.tire;
export const TYRE = {      // LT245/75R17 E, 80 psi
  radius: T.radius, stiffness: 410e3, damping: 900, inertia: 4.6, relaxX: 0.32, relaxY: 0.48,
  peakX: 0.12, peakY: 0.21, gripX: 0.80, gripY: 0.78, slide: 0.80, rated: 13500, fade: 0.10,      // slip and sideways angle (tan) at the most grip; how much grip on dry asphalt; what is left when it slides; less per kilo the more it carries
};
/** [x, z, axle] of every tyre; the twins of one side turn together */
export const WHEELS = [
  { id: 'FL', axle: 0, side: 0, x: TRUCK.frontAxleX, z: -TRUCK.frontTrackHalf, steer: true }, { id: 'FR', axle: 0, side: 1, x: TRUCK.frontAxleX, z: TRUCK.frontTrackHalf, steer: true },
  { id: 'RLi', axle: 1, side: 0, x: 0, z: -TRUCK.rearDualInnerZ }, { id: 'RLo', axle: 1, side: 0, x: 0, z: -TRUCK.rearDualOuterZ },
  { id: 'RRi', axle: 1, side: 1, x: 0, z: TRUCK.rearDualInnerZ }, { id: 'RRo', axle: 1, side: 1, x: 0, z: TRUCK.rearDualOuterZ },
];
export const STEER = { most: 0.60, rate: 0.75, ratio: 16.5 };                                      // radians at the wheels (a turning circle of about 17 m), per second, and turns of the steering wheel for it

export const ENGINE = {      // 6.7 l Power Stroke High Output: 1,200 lb-ft at 1,600 rpm, 500 hp at 2,600 (ford, owner); the rest of the curve between and beyond: guess
  curve: [[400, 260], [600, 430], [800, 560], [1000, 740], [1200, 930], [1400, 1100], [1600, 1200], [1900, 1200], [2200, 1130], [2600, 1010], [2800, 905], [3000, 770], [3200, 560], [3400, 0]].map(([n, t]) => [n * RPM, t * FTLB]),
  inertia: 1.5, idle: 690 * RPM, cut: 3300 * RPM, dragBase: 62, dragSlope: 0.52, brake: 640, breath: 0.42, spoolUp: 0.60, spoolDown: 0.45,      // dragSlope: Nm per rad/s; brake: Nm of the exhaust brake at 3,000 rpm; breath: share of the torque there is before the turbo blows
};
export const GEARBOX = {      // 10R140: first, sixth, tenth and reverse from Ford's sheet, the others as published for this box
  ratio: [0, 4.615, 2.919, 2.132, 1.773, 1.519, 1.277, 1.000, 0.851, 0.687, 0.632], reverse: 4.695, final: 3.55, low: 2.64, inertia: 0.12, efficiency: 0.94, time: 0.34,      // final: guess (3.55 or 4.10 were to be had)
  capacity: 0.026, multiply: 1.75, lock: 2600,                                                  // the converter: Nm per (rad/s)² at a standstill, how much it multiplies, what its clutch holds
};
export const BRAKES = { front: 13500, rear: 11500, heat: [38 * 480, 40 * 480], air: [9, 5.2], fade: [420, 760], left: 0.42, park: 9000 };      // Nm of an axle with the pedal on the floor; J/K of its discs; W/K standing and per m/s; °C from which and to which they fade
