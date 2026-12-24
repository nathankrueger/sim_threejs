// How the 6.7 L Power Stroke moves: plain numbers in millimetres and radians, no three.js, so that tests/engine.test.mjs can check it by itself.
//
// Known (Ford's 6.7 L book of 2023, parts listings): 99 × 108 mm, 90° V8, cylinders 1-4 on the right bank and 5-8 on the left, counted from the front,
// firing order 1-3-7-2-6-5-4-8, crank turning anticlockwise seen from the flywheel, rods 6.969 in between centres, one camshaft in the block with one
// intake and one exhaust lobe per cylinder, a roller lifter per lobe that pushes two pushrods, a rocker per valve; crank gear and pump gear have 59
// teeth and the cam gear 118 (counted in Ford's drawing); valves 33.8 and 30.4 mm across, 7 mm stems, 133.1 mm long.
// Measured in Ford's drawings (± 2 mm): bore spacing, deck height, bank offset, height of the cam. Inferred: valve lift, valve timing, rocker ratio, cam form.
//
// Engine frame: x forward along the crank, y up, z to the passenger side, 0 = crank axis below the middle of the block.
// Bank frame: u along the bores away from the crank, v across them towards the valley.
const { PI, cos, sin, sqrt, hypot, atan2, abs } = Math, RAD = PI / 180;

export const E = {
  bore: 99, stroke: 108, r: 54, rod: 177, pitch: 115.5, stagger: 13.5,          // stagger: right bank half a rod's width forward, left bank as much back
  deck: 268.5, crown: 37.5, gasket: 1.2, recess: 1.0,                           // crown: piston top above its pin; recess: valve faces lie this deep in the head
  camY: 132, base: 22, roller: 9.5, lobeLift: 5.9, ratio: 1.6, half: 60 * RAD,  // half: half the length of a lobe, in cam angle
  intakeAt: 105 * RAD, exhaustAt: 108 * RAD,                                    // widest open, crank angle after / before the change of charge at top dead centre
  valveR: 31, valveTurn: 25 * RAD, stem: 133.1,                                 // the four valves stand on a circle round the injector, turned so that four rockers fit side by side
  order: [1, 3, 7, 2, 6, 5, 4, 8], teeth: { crank: 59, cam: 118, pump: 59, oil: 53 }, gearR: 44,
};
const C = Math.SQRT1_2; export const CAMV = E.camY * C;                         // the cam's place in both bank frames: u = v = CAMV, so lifters and pushrods stand parallel to the bores
/** place of throw i (0 = front) along the crank, and its angle from the top in the direction the crank turns */
export const throwX = [1.5, 0.5, -0.5, -1.5].map((k) => k * E.pitch), throwAt = [-45, 45, -135, 135].map((a) => a * RAD);

/** cylinder 1…8: bank side (+1 right), throw, place along the crank, crank angle at which it fires */
export const cylinders = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => { const side = n < 5 ? 1 : -1, t = (n - 1) % 4; return { n, side, t, x: throwX[t] + side * E.stagger, fires: E.order.indexOf(n) * PI / 2 }; });
/** bank frame → engine frame */
export const toEngine = (side, u, v) => [(u + v) * C, side * (u - v) * C];

/** One cylinder at crank angle a. Pin of the throw in bank coordinates, piston pin height, rod's lean. a = 0: cylinder 1 fires. */
export function slider(c, a) {
  const b = a + throwAt[c.t] + (c.side > 0 ? 45 : -45) * RAD, pu = E.r * cos(b), pv = c.side * E.r * sin(b);      // right bank: the pin leaves top dead centre towards the valley
  return { pu, pv, wrist: pu + sqrt(E.rod * E.rod - pv * pv), lean: atan2(pv, sqrt(E.rod * E.rod - pv * pv)) };
}
export const crownAt = (c, a) => slider(c, a).wrist + E.crown;

const wrap = (a, T) => ((a % T) + T * 1.5) % T - T / 2;
/** lift of a roller at cam angle q from the tip of its lobe */
export const follow = (q) => (abs(q) >= E.half ? 0 : E.lobeLift * (1 + cos(PI * q / E.half)) / 2);
/** crank angle (0…4π) at which a lobe stands fully under its lifter; the valves change over one turn after the cylinder fired */
export const peak = (c, intake) => c.fires + 2 * PI + (intake ? E.intakeAt : -E.exhaustAt);
export const lifterLift = (c, intake, a) => follow(wrap(a - peak(c, intake), 4 * PI) / 2);
export const valveLift = (c, intake, a) => lifterLift(c, intake, a) * E.ratio;
/** valve face above the crank along the bore */
export const faceAt = (c, intake, a) => E.deck + E.gasket + E.recess - valveLift(c, intake, a);

/** The four valves of a cylinder: place from the bore's axis (x forward, v to the valley), pivot of the rocker. Intake pair in front (Ford's drawings of the head). */
export const valves = [-90, 0, 90, 180].map((k, i) => { const a = k * RAD + E.valveTurn, x = E.valveR * cos(a), v = E.valveR * sin(a); return { x, v, intake: i < 2, pivot: (CAMV * E.ratio + v) / (1 + E.ratio) }; });
/** middle of a lifter (two pushrods each) from the bore's axis */
export const lifterX = E.valveR * (cos(E.valveTurn) + sin(E.valveTurn)) / 2;

/** Outline of a lobe for the roller above: the roller's path moved in by its radius. Tip at angle 0, points [along the tip, across]. */
export function lobe(n = 96) {
  const at = (q) => { const R = E.base + E.roller + follow(q); return [R * cos(q), R * sin(q)]; }, out = [];
  for (let i = 0; i < n; i++) { const q = i / n * 2 * PI, [x, y] = at(wrap(q, 2 * PI)), [x0, y0] = at(wrap(q - 1e-4, 2 * PI)), [x1, y1] = at(wrap(q + 1e-4, 2 * PI)), dx = x1 - x0, dy = y1 - y0, l = hypot(dx, dy); out.push([x - E.roller * dy / l, y + E.roller * dx / l]); }
  return out;
}
/** Turning angles about the x axis (three.js: from y to z) for crank angle a. The crank turns anticlockwise seen from the flywheel; gears in mesh turn against each other. */
export const turns = (a) => ({ crank: -a, cam: a / 2, pump: -a, oil: a * E.teeth.crank / E.teeth.oil });
/** Angle about x of a lobe's tip on the camshaft when a = 0, so that it points along its lifter at its peak */
export const lobeAngle = (c, intake) => (c.side > 0 ? 45 : -45) * RAD - turns(peak(c, intake)).cam;
