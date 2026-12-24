// The standing parts of the 6.7 L Power Stroke: block, main caps, heads, gaskets, covers, pans, turbocharger housings, manifolds, fuel rails.
// Shapes and proportions from the drawings in Ford's 6.7 L book of 2023 (pages 7-24, 42-45, 56-62) and the owner's picture of the engine out of the
// truck (_assets/ref_engine_powerstroke.png). Millimetres, engine frame (engine-internals-motion.js). `move` says where a part goes when the engine opens.
import { circle, rect, line, poly, any, all, not, cut, blend, iso, ring, hole, frame, use, look, shift, mul, move, lathe, stack, plate, block, sweep, skin, bolt, lid } from './engine-internals-kit.js';
import { E, CAMV, valves, lifterX, throwX } from './engine-internals-motion.js';

/** how far crank and oil pump come down, camshaft and fuel pump go up (metres) */
export const DROP = -0.34, LIFT = 0.44, UP = 0.70;
/** how far the parts of a bank go along their bores (metres), and when they set off (0 first … 1 last; core/explode.js) */
export const OUT = { lifter: [0.27, 0.80], piston: [0.36, 0.84], push: [0.40, 0.74], gasket: [0.47, 0.80], head: [0.56, 0.74], bolt: [0.735, 0.68], valve: [0.70, 0.66], rocker: [0.775, 0.61], bar: [0.82, 0.57], cover: [0.885, 0.50], rail: [0.945, 0.47], injector: [1.07, 0.43] };
const C = Math.SQRT1_2, D = E.deck, { PI, cos, sin, abs, max, min } = Math, hypot = (x, y) => Math.sqrt(x * x + y * y), mains = [2, 1, 0, -1, -2].map((k) => k * E.pitch);
export const BANK = (s) => frame([1, 0, 0], [0, C, -s * C], [0, C, s * C], [s * E.stagger, 0, 0]);              // local x along the crank from the middle of the bank, y across to the valley, z up the bore: outlines serve both banks
const SEC = frame([0, 0, 1], [0, 1, 0], [-1, 0, 0]), PLAN = frame([0, 0, 1], [1, 0, 0], [0, 1, 0]), SIDE = (s) => frame([1, 0, 0], [0, 1, 0], [0, 0, s]);
/** move along the bores (u) and across them (v), engine axes */
const along = (s, u, w, v = 0, x = 0) => move(x, (u + v) * C, s * (u - v) * C, w);
/** cross-section (z, y) from x = a (rear) to b (front) */
const sec = (b, f, [z0, y0, z1, y1], a, x, { step = 3, c = 0.8, front = b, rear = b, tol = 0.5 } = {}) => { use(SEC); plate(b, typeof f === 'function' ? iso(f, z0, y0, z1, y1, step, tol) : f, -x, -a, c, { cap0: front, cap1: rear }); };
const smooth = (a, b, t) => { const q = min(1, max(0, (t - a) / (b - a))); return q * q * (3 - 2 * q); };

/** where the head bolts stand round the bores: six per cylinder, the ones between two bores shared */
export const headBolts = (xs) => { const P = new Map(); for (const x of xs) for (const [dx, v] of [[0, 68], [0, -68], [57.75, 35], [-57.75, 35], [57.75, -35], [-57.75, -35]]) P.set(`${Math.round(x + dx)},${v}`, [x + dx, v]); return [...P.values()]; };
const xs = throwX;                                                              // bores of a bank, from its middle
let kept = null; const keep = (k, f) => kept[k] ||= f(), once = (k, ...a) => kept[k] ||= iso(...a);                         // outlines used more than once

/** the face between block and head: outline (x, v) with bores, water, bolts and the gallery the pushrods pass through */
function deck({ bores = E.bore / 2, windows = true, water = 2.4, bolts = 6.4, step = 2 } = {}) {
  const a = xs[3], z = xs[0], mid = (a + z) / 2, B = headBolts(xs);
  const body = blend(9, ...xs.map((x) => circle(x, 0, 67)), ...B.map(([x, v]) => circle(x, v, 12.5)), rect(mid, 93, (z - a) / 2 + 62, 37, 10), rect(z + 60, 62, 14, 40, 8)), H = [];
  if (bores) for (const x of xs) H.push(circle(x, 0, bores));
  if (windows) for (const x of xs) H.push(cut(rect(x, 92, 51, 27, 7), circle(x, 0, 65), circle(x, 68, 13.5), line(x, 68, x + 14, 84, 4), line(x, 68, x - 14, 84, 4), circle(x - 57, 35, 13), circle(x + 57, 35, 13)));
  for (const [x, v] of B) H.push(circle(x, v, bolts));
  for (const x of xs) for (const k of [62, 118, 242, 298]) { const q = k * PI / 180, r = 57.8, t = 7; H.push(line(x + r * cos(q) - t * sin(q), r * sin(q) + t * cos(q), x + r * cos(q) + t * sin(q), r * sin(q) - t * cos(q), water)); }
  for (const x of [a - 56, z + 56]) H.push(line(x, -9, x, 9, water)); for (const x of xs.slice(1)) for (const v of [-13, 13]) H.push(circle(x + 57.75, v, 3));
  return iso(any(cut(body, ...H)), a - 76, -84, z + 80, 134, step);
}

// ---------------------------------------------------------------- block
const FRONT = [[0, 336], [32, 333], [82, 290], [112, 250], [198, 176], [194, 166], [134, 130], [131, 60], [133, -70], [-139, -70], [-124, 62], [-143, 84], [-186, 112], [-216, 170], [-112, 252], [-76, 292], [-28, 333]].map(([a, y]) => [-a, y]);      // seen from the front in Ford's drawing: mirrored here
const cavity = blend(16, circle(0, 264, 56), circle(0, 132, 99), circle(0, 20, 70), rect(0, -40, 100, 60, 8));      // room for the timing gears
const pads = [[-26, 330], [30, 330], [78, 284], [-74, 286], [108, 246], [-110, 248], [-120, 180], [118, 176], [-128, 96], [124, 118], [126, 40], [-122, 44], [128, -52], [-130, -52]].map(([a, y]) => [-a, y]);

function engineBlock({ iron, mach, steel, black }) {
  move();
  for (const s of [1, -1]) {
    const L = keep('deck', () => deck()), sx = s * E.stagger; use(BANK(s));
    plate(iron, L, D - 16, D, 0.5, { cap1: mach, cap0: null, c0: 0 });
    for (const x of xs) {
      const m = mul(BANK(s), frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [x, 0, 0])); use(m);
      lathe(steel, [[D, 50.1], [D - 0.9, 49.5], [108, 49.5], [106, 51]], 56);                                       // honed bore
      lathe(iron, [[106, 51], [108, 62], [D - 15, 62]], 40); lathe(iron, [[D - 34, 61.5], [D - 34, 50]], 40);       // its wall, and the floor of the water jacket
    }
    // floor of the lifter gallery with the lifters' guides
    use(BANK(s)); const G = keep('gallery', () => iso(cut(rect(0, 90, 232, 38), ...xs.flatMap((x) => [-lifterX, lifterX].map((d) => rect(x + d, CAMV, 18, 11.5, 8)))), xs[3] - 80, 48, xs[0] + 80, 132, 2)); plate(iron, G, 138, 156, 1.5);
    // struts from the deck to the pan rail, engine mount pads, bosses, core plugs
    const P = (x, u, v) => [x + sx, (u + v) * C, s * (u - v) * C], post = (list, r) => { use(shift(0, 0, 0)); sweep(iron, list, r, 10, { smooth: false, ends: false }); };
    for (const [a, b, r] of [[118, 67, 10], [-8, 67, 10], [-117, -151, 10]]) { post([P(a, D - 12, -66), P((a + b) / 2, 186, -65), P(b, 128, -64), [b + sx, 26, s * 126], [b + sx, -66, s * 126]], r); }
    for (const x of [189, 43, -63, -183]) { use(shift(0, 0, 0)); sweep(iron, [P(x, 214, -58), P(x, 118, -62)], 7, 8, { smooth: false }); }
    use(SIDE(s)); block(iron, 54, 8, 124, 26, 20, 12, 4, 1.5); block(iron, -165, 10, 124, 22, 18, 11, 4, 1.5);
    for (const [y, h] of [[-66, 4], [-22, 2.2], [30, 2.2]]) block(iron, -11, y, 125 + (y < -60 ? 5 : 2), 272, h, y < -60 ? 9 : 6, 1.5, 0.8, 1);
    for (const x of [140, -10, -105, -230]) block(iron, x, -20, 125, 2.2, 46, 5, 1, 0.8, 1);
    for (const x of mains) { use(mul(SIDE(s), frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [x, -44, 0]))); lathe(iron, [[118, 17], [130, 16], [131, 15]], 24); lathe(mach, [[131, 15], [131, 0]], 24); }
    for (const x of [xs[1] + 10, xs[3] - 6]) { use(mul(BANK(s), frame([0, -1, 0], [1, 0, 0], [0, 0, 1], [x, -56, 176]))); lathe(mach, [[4, 17], [7, 17], [8.5, 15.5], [8.5, 14.5], [3.5, 13], [3.5, 0]], 26); }
    for (const [x, u] of [[128, 150], [-42, 142], [-118, 160], [196, 176]]) bolt(iron, mul(BANK(s), look([x, -78, u], [0, -1, 0.2])), 6, 26, { washer: 1.5, hex: 0.9 });
  }
  // crankcase wall, floor and walls of the dry valley, over the whole length
  const wall = (z, y) => { const a = abs(z), u = (y + a) * C, v = (y - a) * C, r = hypot(z, y), out = y < 0 ? a - 124 : r - 124, inn = y < 0 ? a - 114 : r - 114; return max(max(out, -inn), -70 - y, min(57 - abs(v), u - 60) , -(hypot(z, y - E.camY) - 37)); };
  const valley = (z, y) => { const a = abs(z); return min(rect(0, 192, 32, 5, 2)(z, y), line(27, 192, 94, 279, 5)(a, y)); };
  sec(iron, any(wall, valley), [-132, -76, 132, 292], -270, 252, { step: 2.5 });
  for (const s of [1, -1]) for (const x of mains.slice(1, 4)) { use(BANK(s)); block(iron, x, 124, 212, 4, 5, 50, 1, 1, 1); }                                         // webs of the valley walls
  // main bearing webs with the cam's bearings
  const web = cut(any(blend(14, circle(0, 0, 121), circle(0, E.camY, 47), rect(0, 60, 60, 70)), (z, y) => rect(100, -33, 20, 37)(abs(z), y)), circle(0, E.camY, 31.4), circle(0, 0, 42.6), rect(0, -60, 81, 60), (z, y) => circle(66, 74, 9)(abs(z), y));
  const W = iso(web, -126, -74, 126, 186, 2.5); for (const x of mains.slice(1)) sec(iron, W, [], x - 11, x + 11, { step: 2.5, front: iron });
  for (const x of mains) { use(frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, E.camY, 0])); lathe(mach, [[x + 11.5, 33], [x + 11.5, 30.4], [x - 11.5, 30.4], [x - 11.5, 33]], 32); }
  // front: wall behind the gears, machined face for the cover; two water passages; the plate the fuel pump is bolted to
  const back = cut((z, y) => cavity(z, y) - 7, circle(0, E.camY, 31.4), circle(0, 0, 42.6), rect(0, -60, 81, 60), circle(0, 264, 25), circle(44, 264, 5), circle(-44, 264, 5));
  sec(iron, back, [-116, -76, 116, 332], 219, 243, { step: 2.5 });
  const tent = cut(blend(6, poly(FRONT, 2), ...pads.map(([z, y]) => circle(z, y, 11))), cavity, circle(161, 150, 26), circle(-147, 162, 21), ...pads.map(([z, y]) => circle(z, y, 4)), poly([[110, 60], [146, 98], [120, 112]].map(([a, y]) => [a, y]), 2));
  sec(iron, tent, [-226, -78, 226, 346], 240, 262, { step: 2.5, front: mach });
  for (const [z, y, r] of [[161, 150, 26], [-147, 162, 21]]) { use(shift(0, y, z)); lathe(steel, [[262, r], [205, r - 1]], 30); lathe(iron, [[204, r + 7], [242, r + 7]], 26); }
  // trough the fuel pump lies in, pad of the turbocharger, dome behind it with the oil gallery's plug
  use(shift(0, 264, 0)); lathe(iron, [[238, 66], [20, 66]], 26, { a0: PI * 0.60, a1: PI * 1.40 }); lathe(iron, [[20, 72], [238, 72]], 26, { a0: PI * 0.60, a1: PI * 1.40 });
  use(PLAN); const pad = cut(blend(10, rect(0, -84, 50, 58, 8), ...[[56, -30], [-56, -30], [58, -138], [-58, -138]].map(([z, x]) => circle(z, x, 13))), rect(0, -52, 36, 18, 6), line(-28, -118, -12, -108, 9), line(26, -120, 30, -104, 9), ...[[56, -30], [-56, -30], [58, -138], [-58, -138]].map(([z, x]) => circle(z, x, 5.5)));
  plate(iron, iso(pad, -76, -156, 76, -12, 2), 224, 236, 1, { cap1: mach }); plate(iron, iso(cut(rect(0, -84, 52, 58, 8), rect(0, -84, 44, 50, 6)), -76, -156, 76, -12, 2.5), 194, 226, 0);
  use(shift(-205, 190, 0)); skin(iron, (a, b) => { const p = a * 2 * PI, q = b * PI / 2; return [44 * sin(q) * cos(p), 30 * cos(q), -52 * sin(q) * sin(p)]; }, 28, 8, { closeU: true });
  bolt(iron, look([-232, 214, 26], [-0.4, 1, 0.1]), 13, 16, { washer: 1.3, hex: 0.85 });
  // rear: bell housing flange, starter pocket on the right, spokes
  const bell = cut(any(cut(blend(10, all(circle(0, 0, 207), (z, y) => -72 - y, (z, y) => y - 201), rect(180, 62, 22, 14, 6)), all(circle(0, 0, 174), (z, y) => -200 - y, (z, y) => y - 178), poly([[112, -30], [109, 19], [204, 56], [240, 0], [240, -100], [150, -100]])), rect(-184, -40, 18, 34), line(108, 24, 112, -72, 9), line(-100, 0, -108, -72, 9), line(-100, 30, -190, 66, 7), line(100, 26, 188, 66, 9), line(62, 95, 118, 150, 8), line(-62, 95, -118, 150, 8), line(108, -66, 146, -66, 9)), circle(-170, 2, 21), ...[[-200, -30], [-190, 74], [-142, 142], [-52, 192], [52, 192], [142, 142], [188, 66], [132, -58], [-196, -62]].map(([z, y]) => circle(z, y, 4.6)));
  sec(iron, any(bell, cut(web, circle(0, E.camY, 40))), [-216, -80, 216, 214], -286, -268, { step: 2.5, rear: mach }); use(shift(0, E.camY, 0)); lathe(mach, [[-268, 44], [-270, 38], [-270, 0]], 30);
  // four studs to the transmission
  for (const [z, y] of [[-190, 74], [-142, 142], [142, 142], [188, 66]]) bolt(black, look([-286, y, z], [-1, 0, 0]), 5, 10);
}

// ---------------------------------------------------------------- main caps, their bolts, bearing shells
function mainCaps({ iron, mach, black }) {
  const cap = cut(blend(6, rect(0, -30, 79, 30, 5), rect(0, -56, 40, 12, 6), rect(-58, -60, 24, 6, 3), rect(58, -60, 24, 6, 3)), circle(0, 0, 42.6), ...[-1, 1].flatMap((s) => [line(80 * s, -18, 74 * s, -18, 2.5), line(80 * s, -50, 74 * s, -50, 2.5)]));
  const bars = iso(cap, -84, -74, 84, 4, 1.5);
  mains.forEach((x, i) => {
    move(0, -0.50, 0, 0.62); use(SEC); plate(iron, bars, -x - 12, -x + 12, 1.4);
    move(0, -0.585, 0, 0.54); for (const [z, r, l] of [[46, 7, 104], [-46, 7, 104], [71, 6, 88], [-71, 6, 88]]) bolt(black, look([x, -66.5, z], [0, -1, 0]), r, l, { thread: true, washer: 1.7 });
    for (const s of [1, -1]) { move(0, 0, 0.16 * s, 0.6); bolt(black, look([x, -44, 131.5 * s], [0, 0, s]), 5.5, 56, { thread: true, washer: 2 }); }
    for (const [up, dy] of [[1, -0.165], [0, -0.445]]) { move(0, dy, 0, up ? 0.7 : 0.66); use(shift(x, 0, 0)); const a0 = up ? -PI / 2 : PI / 2, o = { a0, a1: a0 + PI }; lathe(mach, [[-11, 40.2], [-11, 42.5], [11, 42.5], [11, 40.2]], 24, o); lathe(mach, up ? [[11, 40.2], [2.4, 40.2], [2.2, 41.4], [-2.2, 41.4], [-2.4, 40.2], [-11, 40.2]] : [[11, 40.2], [-11, 40.2]], 24, o); }
  });
}

// ---------------------------------------------------------------- heads
/** the head's upper outline (x, v): rail the cover sits on, wider than the deck by the intake runners */
const rail = (r) => { const a = xs[3], z = xs[0], m = (a + z) / 2, l = (z - a) / 2; return poly([[z + 66, 112], [z + 66, -66], [z + 40, -136], [a - 40, -136], [a - 66, -66], [a - 66, 112], [m - l - 50, 122], [m + l + 50, 122]], r); };
const lipIn = rail(-5), lipOut = rail(3), coverIn = rail(-7), coverAt = rail(2);
function heads({ alu, mach, steel, hot, black }) {
  for (const s of [1, -1]) {
    const a = xs[3], z = xs[0], B = headBolts(xs), base = D + E.gasket, F = BANK(s), V = xs.flatMap((x) => valves.map((q) => [x + q.x, q.v, q.intake ? 16.9 : 15.2, q.intake]));
    along(s, ...OUT.head); use(F);
    const body = blend(7, rect((a + z) / 2, 24, (z - a) / 2 + 64, 94, 12), ...B.filter(([, v]) => v < 0).map(([x, v]) => circle(x, v, 14)), ...xs.map((x) => circle(x, -4, 66))), slots = xs.map((x) => rect(x, CAMV, 37, 7.5, 5)), holes = [...B.map(([x, v]) => circle(x, v, 6.6)), ...slots];
    const water = xs.flatMap((x) => [62, 118, 242, 298].map((k) => circle(x + 57.8 * cos(k * PI / 180), 57.8 * sin(k * PI / 180), 3.2))), box = [a - 80, -86, z + 80, 126], jets = xs.flatMap((x) => [circle(x, 0, 4.2), circle(x - 9, -23, 2.8)]);
    plate(alu, once('heads1', cut(body, ...holes, ...water, ...jets, ...V.map(([x, v, r]) => circle(x, v, r))), ...box, 1.8), base, base + 12, 0.5, { cap0: mach, cap1: null, c1: 0 });
    plate(alu, once('heads2', cut(body, ...holes), ...box, 2.2), base + 12, 338, 1.2, { cap0: null, c0: 0 });
    // valve seats and the ports behind them
    for (const [x, v, r, intake] of V) { use(mul(F, frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [x, v, base]))); lathe(mach, [[7, r - 3.6], [3.4, r - 3.4], [0.6, r - 0.2], [0, r - 0.1]], 24); lathe(intake ? steel : hot, [[26, 4], [22, r - 7], [14, r - 3], [7, r - 3.6]], 20); }
    // floor of the rocker chamber: spring seats, bosses of bolts, injectors and fulcrums
    const up = (x, v, top, r, m = mach, h = 0, foot = 336) => { use(mul(F, frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [x, v, 0]))); lathe(alu, [[foot, r + 1.5], [top - 0.7, r], [top, r - 0.7]], 21); lathe(m, h ? [[top, r - 0.7], [top, h], [top - 8, 0]] : [[top, r - 0.7], [top, 0]], 21); };
    for (const [x, v] of V) up(x, v, 341, 16, mach, 4.6); for (const [x, v] of B) up(x, v, 346, 13, mach, 7.4); for (const x of xs) { up(x, 0, 360, 11.5, mach, 7.5); up(x - 9, -23, 350, 6, mach, 3); for (const [dx, v] of [[-36, 74], [36, 58], [0, 42]]) up(x + dx, v, 372, 8, mach, 4); }
    // rail round it, with the cover's bolts; the intake runners: four scoops along the outboard side
    use(F); const R = rail(4), ears = [...[-0.5, 0.5, 1.5, 2.5, 3.5].map((k) => [z - k * E.pitch, -134]), ...[0, 1, 2, 3].map((k) => [z - k * E.pitch + 18, 120]), [z + 64, 24], [a - 64, 24]];
    const lip = cut(blend(4, R, ...ears.map(([x, v]) => circle(x, v, 8))), lipIn, ...ears.map(([x, v]) => circle(x, v, 3.2)));
    plate(alu, once('heads3', any(lip, all(rect((a + z) / 2, -76, (z - a) / 2 + 58, 5), R)), a - 80, -150, z + 80, 134, 2), 352, 372, 0.8, { cap1: mach, c0: 0 });
    plate(alu, once('heads4', cut(all(rect((a + z) / 2, 20, (z - a) / 2 + 71, 101), lipOut), lipIn, rect((a + z) / 2, -150, 300, 72)), a - 80, -90, z + 80, 134, 2.2), 330, 354, 0, { cap0: alu, cap1: null });
    for (const x of xs) {
      const w = 47, tr = (R0, k) => (p, q) => { const t = q * PI / 2, bulge = k * 5 * sin(p * PI); return [x - w + 2 * w * p, -74 - (R0 + bulge) * cos(t) * (62 / 62), 358 - (R0 * 0.95 + bulge) * sin(t)]; };
      skin(alu, (p, q) => tr(62, 1)(1 - p, q), 8, 9); skin(alu, tr(56, 1), 8, 9);
      for (const e of [-1, 1]) { use(mul(F, frame([0, 1, 0], [0, 0, 1], [1, 0, 0]))); plate(alu, once('heads5', all(circle(-74, 358, 65), (v, u) => v + 73, (v, u) => u - 354), -142, 288, -70, 360, 3), x + e * (w + 4.2) - 4.6, x + e * (w + 4.2) + 4.6, 1.5); use(F); }
    }
    // exhaust side: a pad with a square port per cylinder; the ends: water outlet, core plugs, lugs
    const IN = mul(F, frame([-1, 0, 0], [0, 0, 1], [0, 1, 0])), port = blend(5, rect(0, 0, 25, 21, 7), circle(-30, -8, 9), circle(30, 10, 9));      // looking out to the valley: x reversed, u up
    for (const x of xs) { use(mul(IN, shift(20 - x, 308, 0))); plate(alu, once('heads6', cut(port, rect(0, 0, 14, 13, 4), circle(-30, -8, 4), circle(30, 10, 4)), -46, -28, 46, 26, 1.6), 112, 128, 0.8, { cap1: mach, cap0: null, c0: 0 }); stack(hot, [hole(13.4, 4, 0, 0).map(([p, q]) => { const k = PI / 4; return [(p * cos(k) - q * sin(k)) * 1.42, (p * sin(k) + q * cos(k)) * 1.36]; })], [[84, 2], [127, 0]], { cap0: null, cap1: null }); use(IN); }
    for (const [x, d] of [[z + 64, 1], [a - 64, -1]]) { use(mul(F, frame([d, 0, 0], [0, 1, 0], [0, 0, 1], [x, 0, 0]))); for (const [v, u, r] of [[-30, 306, 15], [28, 304, 19], [76, 308, 12]]) { use(mul(F, frame([d, 0, 0], [0, 1, 0], [0, 0, 1], [x, v, u]))); lathe(alu, [[-3, r + 6], [6, r + 5], [7, r + 4]], 24); lathe(mach, [[7, r + 4], [7, r], [3, r - 1], [2, 0]], 24); } }
    use(F); for (const [x, v] of [[z + 74, 66], [z + 76, -44], [a - 74, 60], [a - 74, -40]]) { use(mul(F, frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [x, v, 0]))); lathe(alu, [[284, 9], [286, 10.5], [330, 10.5], [331, 9.5]], 18); lathe(mach, [[331, 9.5], [331, 4.2], [318, 4.2]], 18); }
    if (s > 0) { use(F); const f = mul(F, look([z + 58, 126, 306], [0, 1, 0], 2, [0, 0, 1])); use(f); plate(alu, once('heads7', cut(blend(6, rect(0, 0, 24, 20, 6), circle(24, 20, 8), circle(-24, 20, 8), circle(24, -20, 8), circle(-24, -20, 8)), rect(0, 0, 17, 13, 4), circle(24, 20, 3.4), circle(-24, 20, 3.4), circle(24, -20, 3.4), circle(-24, -20, 3.4)), -36, -32, 36, 32, 1.6), -10, 14, 0.8, { cap1: mach }); }
    // glow plugs stay in the head, with their terminals
    for (const x of xs) { use(mul(F, frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [x - 9, -23, 0]))); lathe(steel, [[base - 5, 0], [base - 4, 2], [base + 30, 2.2]], 10); }
    // head bolts, half drawn
    along(s, ...OUT.bolt); for (const [x, v] of B) bolt(black, mul(F, look([x, v, 347], [0, 0, 1])), 6, 142, { thread: true, washer: 2.05 });
    // gasket: layers of steel with a folded ring round each bore
    along(s, ...OUT.gasket); use(F); { const L = keep('gasket', () => deck({ bores: 51.6, bolts: 6.8, water: 1.9 })), wide = L.filter((l) => l.length > 24); lid(steel, L, D, -1); lid(steel, L, D + 1.4, 1); stack(steel, wide, [[D, 0], [D + 1.4, 0]], { cap0: null, cap1: null }); } for (const x of xs) { use(mul(F, frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [x, 0, D + 0.7]))); lathe(mach, [[-1, 50], [-1, 53], [1, 53], [1, 50], [-1, 50]], 48, { crease: 0.9 }); }
  }
}

// ---------------------------------------------------------------- rocker fulcrums, spray bars, covers with the intake manifold in them, injectors, rails
function tops({ alu, mach, steel, black, hot }) {
  for (const s of [1, -1]) {
    const a = xs[3], z = xs[0], F = BANK(s);
    along(s, ...OUT.rocker); use(F);
    for (const x of xs) {
      const f = cut(blend(8, line(-36, 74, 36, 58, 9), rect(0, 58, 26, 13, 4), circle(0, 42, 10)), ...valves.map((q) => rect(q.x, q.pivot - 4, 5.2, 14, 2)), circle(-36, 74, 4.4), circle(36, 58, 4.4), circle(0, 42, 4.4)); use(mul(F, shift(x, 0, 0))); plate(steel, once('tops1', f, -50, 28, 50, 88, 1.4), 392, 410, 1.6, { c0: 0 });
      for (const q of valves) { use(mul(F, shift(x + q.x, q.pivot, 411))); lathe(mach, [[-6.5, 0], [-6.5, 5.5], [6.5, 5.5], [6.5, 0]], 14); }
      for (const [dx, v] of [[-36, 74], [36, 58], [0, 42]]) bolt(black, mul(F, look([x + dx, v, 410], [0, 0, 1])), 4, 52, { washer: 1.7 });
    }
    along(s, ...OUT.bar); use(F); sweep(mach, [[a - 58, 106, 436], [z + 60, 106, 436]], 4.6, 12, { smooth: false }); for (const x of [z - 30, a + 82, a - 38]) { use(F); block(steel, x, 92, 434, 9, 17, 1.4, 2, 0.4); }
    for (const x of xs) for (const q of valves) { use(mul(F, look([x + q.x, 103, 432], [0, -0.8, -0.6]))); lathe(mach, [[2, 2], [6, 1.6], [6, 0]], 8); }
    // cover: dome over the rockers, four intake runners outboard with the injectors' pockets between them, plenum with the flange for the intake elbow
    along(s, ...OUT.cover); use(F); const R = rail(4), ears = [...[-0.5, 0.5, 1.5, 2.5, 3.5].map((k) => [z - k * E.pitch, -134]), ...[0, 1, 2, 3].map((k) => [z - k * E.pitch + 18, 120]), [z + 64, 24], [a - 64, 24]], mid = (a + z) / 2, px = mid - 10;
    plate(alu, once('tops2', cut(blend(4, R, ...ears.map(([x, v]) => circle(x, v, 8))), coverIn), a - 80, -150, z + 80, 134, 2), 373.5, 384, 0.9, { cap0: mach });
    const L = z - a + 126, x0 = a - 63, high = (x, v) => {
      const run = xs.reduce((m, c) => max(m, 1 - smooth(20, 40, hypot(x - c, max(0, v)) + min(0, v) * 0.06)), 0), out = smooth(-134, -34, v), end = min(1, smooth(x0 - 2, x0 + 26, x) * smooth(x0 + L + 2, x0 + L - 26, x)), inn = smooth(121, 84, v);
      const plenum = smooth(170, 96, abs(x - px)) * smooth(-40, 40, v) * 34, ridge = 1.0 - 0.30 * run * smooth(30, -10, v), w = min(end, inn);
      return 380 + (14 + 52 * Math.pow(out, 0.75) * ridge + plenum) * Math.pow(w, 0.55) - 36 * run * smooth(44, 8, v) * smooth(-136, -104, v) * w;
    };
    const top = (p, q) => { const x = x0 + L * p, v = -134 + 255 * q, lim = coverAt(x, v); return lim > 0 ? clampRail(x, v) : [x, v, high(x, v)]; }; skin(alu, top, 60, 30);
    for (const x of xs) { along(s, ...OUT.cover); use(mul(F, frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [x, 0, 0]))); lathe(alu, [[404, 19], [430, 17], [432, 16]], 26); lathe(mach, [[432, 16], [432, 10], [414, 9.6], [414, 0]], 26); for (const [dx, v] of [[22, -30], [-24, 22]]) { use(mul(F, frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [x + dx, v, 0]))); lathe(alu, [[396, 8], [436, 7], [437, 6]], 14); lathe(mach, [[437, 6], [437, 3], [428, 3]], 14); } }
    // flange of the plenum, tilted to the middle of the engine
    { const f = mul(F, look([px, 84, 478], [0, 0.35, 0.94], 2, [1, 0, 0])); use(f); const g = blend(5, rect(0, 0, 40, 56, 14), ...[[40, 52], [-40, 52], [40, -52], [-40, -52]].map(([p, q]) => circle(p, q, 9))); plate(alu, once('tops3', cut(g, rect(0, 0, 31, 47, 12), ...[[40, 52], [-40, 52], [40, -52], [-40, -52]].map(([p, q]) => circle(p, q, 3.4))), -54, -68, 54, 68, 2), 0, 12, 0.8, { cap1: mach }); stack(alu, once('tops4', rect(0, 0, 38, 54, 16), -60, -70, 60, 70, 3), [[-38, -9], [-14, -2], [1, 0]], { cap0: null, cap1: null }); stack(steel, once('tops5', not(rect(0, 0, 31, 47, 12)), -50, -60, 50, 60, 3).filter((l) => l.length > 6).slice(-1), [[-40, 0], [11, 0]], { cap0: null, cap1: null }); }
    for (const [x, v] of ears) bolt(black, mul(F, look([x, v, 384], [0, 0, 1])), 3.6, 26);
    if (s < 0) { use(mul(F, look([z + 18, 40, 430], [0, 0.45, 0.9]))); lathe(alu, [[-14, 17], [0, 15], [58, 14], [60, 18], [64, 18]], 24); lathe(black, [[64, 0], [64, 25], [67, 27], [80, 27], [83, 25], [83, 0]], 28, { crease: 0.9 }); }
    // injectors with their clamps, lines and the rail
    along(s, ...OUT.injector); for (const x of xs) {
      use(mul(F, frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [x, 0, 0])));
      lathe(mach, [[267.5, 0], [268, 2], [271, 3.4], [290, 3.6], [292, 7.2], [352, 7.4]], 18); lathe(steel, [[352, 7.4], [354, 10], [398, 10], [400, 12.5], [424, 12.5], [426, 9]], 20); lathe(black, [[426, 9], [430, 11], [444, 11], [446, 8], [446, 0]], 20); use(F); block(black, x + 15, 0, 434, 11, 7, 7, 2, 1); block(steel, x + 6, -16, 418, 8, 26, 4, 5, 1); bolt(black, mul(F, look([x + 6, -34, 422], [0, 0, 1])), 4, 44);
    }
    along(s, ...OUT.rail, -0.05); use(F); const ry = -112, rz = 446; sweep(steel, [[a - 52, ry, rz], [z + 46, ry, rz]], 10.5, 18, { smooth: false });
    for (const x of [a - 52, z + 46]) bolt(steel, mul(F, look([x, ry, rz], [x > a ? 1 : -1, 0, 0])), 7, 0, { washer: 1.7 });
    for (const x of [-1, 0, 1, 2].map((k) => a + 60 + k * E.pitch)) { use(mul(F, frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [x, ry, rz]))); lathe(steel, [[-9, 10], [-9, 13.6], [9, 13.6], [9, 10]], 20); }
    for (const x of xs) { const q = x - 30; use(mul(F, frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [q, ry, rz]))); lathe(steel, [[8, 6.5], [18, 6.5], [18, 8]], 14); lathe(mach, [[18, 8.2], [30, 8.2], [31, 4]], 6, { flat: true }); use(F); sweep(steel, [[q, ry, rz + 30], [q, ry + 3, rz + 44], [q + 6, ry + 30, rz + 52], [x - 4, -44, rz + 46], [x - 2, -16, rz + 40], [x, -6, rz + 26]], 3.1, 7, { step: 9 }); }
  }
}
/** the cover's skin ends on its flange: points beyond the outline are pulled back to it */
function clampRail(x, v) { const f = coverAt; for (let i = 0; i < 4; i++) { const d = f(x, v); if (d <= 0) break; const h = 0.5, gx = (f(x + h, v) - f(x - h, v)), gy = (f(x, v + h) - f(x, v - h)), l = hypot(gx, gy) || 1; x -= gx / l * d; v -= gy / l * d; } return [x, v, 380]; }

// ---------------------------------------------------------------- front cover with water pump, rear cover, pans, oil pump
function covers({ alu, mach, steel, black, iron }) {
  const face = blend(6, poly(FRONT, 1), ...pads.map(([z, y]) => circle(z, y, 11))), seal = 47;
  const outer = cut(face, circle(0, 264, 52), circle(0, 0, seal), ...pads.map(([z, y]) => circle(z, y, 4)));
  move(0.34, 0, 0, 0.5);
  sec(alu, outer, [-226, -78, 226, 346], 296, 304, { step: 2.5, c: 1.6 });
  sec(alu, cut(face, (z, y) => face(z, y) + 9, ...pads.map(([z, y]) => circle(z, y, 4))), [-226, -78, 226, 346], 262.4, 297, { step: 2.5, c: 0.5, rear: mach });
  sec(alu, cut((z, y) => cavity(z, y) - 5, cavity), [-116, -60, 116, 332], 268, 297, { step: 3, c: 0.5 });
  for (const [z, y] of pads) { use(shift(0, y, z)); lathe(alu, [[300, 11], [312, 10.4], [313, 9.6]], 18); lathe(mach, [[313, 9.6], [313, 4]], 18); bolt(black, look([313, y, z], [1, 0, 0]), 4, 44); }
  use(shift(0, 0, 0)); lathe(alu, [[300, 66], [312, 60], [314, 58]], 40); lathe(mach, [[314, 58], [314, seal], [298, seal - 1]], 40); lathe(black, [[311, seal + 0.4], [311, 37], [303, 36], [303, 40]], 40);      // crank seal
  use(shift(0, 264, 0)); lathe(alu, [[300, 62], [316, 60], [317, 59]], 40); lathe(mach, [[317, 59], [317, 52], [296, 51]], 40);
  sec(alu, cut((z, y) => cavity(z, y) + 5, circle(0, 264, 60), circle(0, 0, 64)), [-116, -70, 116, 332], 303, 310, { step: 2.5, c: 2.4, rear: null });      // raised over the gear train
  for (let i = 0; i < 15; i++) { const a = PI * (-0.16 + 1.32 * i / 14), r = [148, 116, 132][i % 3] - (a < 0 || a > PI ? 30 : 0); use(mul(frame([0, 0, 1], [0, 1, 0], [-1, 0, 0]), frame([cos(a), sin(a), 0], [-sin(a), cos(a), 0], [0, 0, 1]))); block(alu, (60 + r) / 2, 0, -311, (r - 60) / 2 + 3, 2.2, 6, 1, 1.4, 1); }
  for (let i = 0; i < 7; i++) { const a = PI * (0.12 + 0.76 * i / 6) - (i > 2 && i < 4 ? 0.12 : 0); use(mul(frame([0, 0, 1], [0, 1, 0], [-1, 0, 0]), frame([cos(a), sin(a), 0], [-sin(a), cos(a), 0], [0, 264, 0]))); block(alu, 74, 0, -308, 13, 2, 5, 1, 1.2, 1); }
  // the water's way across the cover, the pump's volute on the left, its neck down to the radiator hose
  const pz = -222, py = 112, way = [[150, 162], [146, 132], [128, 96], [138, 52], [116, 16], [124, -36], [112, -86], [112, -146]], foot = way.slice(1).map(([y, z], i) => line(way[i][1], way[i][0], z, y, 27)), ears = [[178, 128], [172, 78], [98, 84], [96, 34], [162, 34], [84, -8], [158, -18], [88, -62], [156, -70], [78, -112]].map(([y, z]) => [z, y]);
  sec(alu, cut(blend(7, blend(10, ...foot), ...ears.map(([z, y]) => circle(z, y, 9)))), [-190, 60, 196, 196], 306, 316, { step: 2.4, c: 1.2, rear: null }); for (const [z, y] of ears) bolt(black, look([316, y, z], [1, 0, 0]), 3.4, 22);
  use(shift(0, 0, 0)); sweep(alu, [[286, 150, 172], [306, 150, 165], ...way.slice(1).map(([y, z], i) => [317 + (i & 1), y, z])], (t) => 21 + 5 * Math.pow(abs(t - 0.5) * 2, 3), 20, { step: 8 });
  use(shift(0, py, pz)); lathe(alu, [[288, 30], [292, 78], [298, 86], [320, 88], [334, 78], [338, 46], [356, 34], [358, 32]], 48); lathe(mach, [[358, 32], [358, 20], [366, 20], [366, 9]], 30); lathe(steel, [[360, 9], [392, 9]], 18); for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI + 0.2; bolt(black, look([326, py + 84 * cos(a), pz + 84 * sin(a)], [1, 0, 0]), 3.6, 20); }
  use(shift(0, 0, 0)); sweep(alu, [[306, 84, -214], [300, 38, -214], [292, -16, -206], [290, -84, -200]], (t) => 31 - 4 * t, 24, { step: 10 }); use(look([290, -84, -200], [0, -1, 0])); lathe(mach, [[-10, 31], [0, 31], [4, 29], [24, 28], [26, 30], [30, 30], [30, 25], [4, 25]], 30);
  sec(alu, blend(8, line(-128, 96, -196, 112, 24), line(-128, 40, -186, 84, 14)), [-232, 10, -100, 150], 264, 300, { step: 3 });
  // cam sensor beside the seal
  use(look([310, 62, 74], [1, 0.2, 0.2])); lathe(black, [[-4, 9], [14, 9], [15, 7], [30, 7], [31, 0]], 16);
  // vacuum pump on the pump's end of the gear train
  move(0.43, 0, 0, 0.44); use(shift(0, 264, 0)); lathe(alu, [[318, 48], [318, 58], [326, 58], [327, 50], [352, 46], [356, 40], [356, 0]], 40); for (const a of [0.5, 2.6, 4.7]) bolt(black, look([326, 264 + 53 * cos(a), 53 * sin(a)], [1, 0, 0]), 4, 24); use(look([344, 300, 14], [0.2, 1, 0.3])); lathe(black, [[0, 8], [22, 8], [23, 10], [27, 10], [28, 7], [40, 7], [40, 0]], 18);
  // rear cover with its seal
  move(-0.17, 0, 0, 0.55); const back = cut(blend(8, circle(0, 0, 92), circle(0, 120, 56), rect(0, -20, 92, 54, 6), rect(0, 60, 74, 60)), circle(0, 0, 57), ...[[86, -62], [-86, -62], [88, 20], [-88, 20], [72, 88], [-72, 88], [44, 158], [-44, 158]].map(([z, y]) => circle(z, y, 4)));
  sec(alu, back, [-110, -80, 110, 186], -300, -290, { step: 2.2, rear: alu, front: mach }); use(shift(0, 0, 0)); lathe(alu, [[-312, 58], [-310, 64], [-299, 68]], 48); lathe(mach, [[-290, 57], [-311, 57], [-312, 58]], 48); lathe(black, [[-296, 57.2], [-296, 47.4], [-306, 47], [-306, 57]], 48);
  for (const [z, y] of [[86, -62], [-86, -62], [88, 20], [-88, 20], [72, 88], [-72, 88], [44, 158], [-44, 158]]) bolt(black, look([-300, y, z], [-1, 0, 0]), 3.8, 20); for (const a of [0.4, 1.4, 2.4, -0.6]) { use(mul(SEC, frame([cos(a), sin(a), 0], [-sin(a), cos(a), 0], [0, 0, 1]))); block(alu, 84, 0, 303, 18, 2, 4, 1, 1, 1); }

  // upper pan: a stiff aluminium casting, shallow in front above the axle, deep behind
  const T = -72, lo = [...Array(5)].flatMap((_, i) => [1, -1].map((s) => [160 * s, -300 + i * 52])).concat([-105, -35, 35, 105].flatMap((z) => [[z, -66], [z, -326]])), flange = (z, x) => min(rect(0, 8, 136, 330, 14)(z, x), 1e9), inn = (z, x) => rect(0, 8, 116, 312, 10)(z, x), rim = [];
  for (let i = 0; i < 12; i++) for (const s of [1, -1]) rim.push([128 * s, -306 + i * 57]); for (const z of [-80, -28, 28, 80]) rim.push([z, 330], [z, -314]);
  move(0, -0.60, 0, 0.5); use(PLAN); plate(alu, iso(cut(blend(4, flange, ...rim.map(([z, x]) => circle(z, x, 10))), inn, ...rim.map(([z, x]) => circle(z, x, 3.6))), -152, -336, 152, 352, 3), T - 12, T - 1.2, 0.8, { cap1: mach });
  const shallow = iso(rect(0, 145, 122, 183, 26), -130, -46, 130, 340, 4), deepO = iso(rect(0, -196, 124, 108, 20), -132, -320, 132, -70, 4), flipL = (l) => l.map((P) => [...P].reverse());
  stack(alu, shallow, [[-138, 34], [-134, 20], [-122, 9], [-100, 4], [T - 10, 0]], { cap1: null, crease: 0.6 }); stack(alu, flipL(shallow), [[-131, -40], [-127, -25], [-116, -14], [T - 6, -7]], { cap0: null, cap1: null, crease: 0.6 });
  use(PLAN); { const P = flipL(iso(rect(0, 145, 84, 140, 20), -130, -46, 130, 340, 4)); stack(alu, P, [[-131, 0], [-131.5, 0]], { cap0: null, cap1: null }); const F2 = iso(rect(0, 145, 86, 142, 20), -130, -46, 130, 340, 5); plate(alu, F2, -132, -130.6, 0, { cap0: null }); }
  stack(alu, deepO, [[-240, -24], [-150, -14], [T - 10, 0]], { cap0: null, cap1: null, crease: 0.6 }); stack(alu, flipL(deepO), [[-240, 16], [-150, 6], [T - 8, -8]], { cap0: null, cap1: null, crease: 0.6 });
  plate(alu, iso(cut(blend(5, rect(0, -196, 160, 130, 18), ...lo.map(([z, x]) => circle(z, x, 10))), rect(0, -196, 139, 110, 20)), -182, -340, 182, -52, 3), -250, -239, 0.8, { cap0: mach });
  for (const s of [1, -1]) { use(SIDE(s)); use(mul(SIDE(s), frame([1, 0, 0], [0, 0.988, -0.15], [0, 0.15, 0.988], [0, -160, 134]))); for (const x of [-290, -248, -206, -164, -122]) block(alu, x, 0, 0, 2.4, 78, 8, 1, 1, 1); block(alu, -196, 10, 0, 104, 2.4, 5, 1, 1, 1); use(SIDE(s)); for (const x of [0, 60, 120, 180, 240, 300]) block(alu, x, -104, 118, 2.2, 22, 7, 1, 1, 1); block(alu, 145, -112, 119, 180, 2, 5, 1, 1, 1); }
  use(frame([0, 0, 1], [0, 1, 0], [-1, 0, 0])); for (const z of [-80, -40, 0, 40, 80]) { block(alu, z, -160, 313, 2.4, 78, 9, 1, 1, 1); block(alu, z, -166, -79, 2.4, 70, 9, 1, 1, 1); }
  { use(SEC); const f = cut(blend(8, rect(0, -84, 124, 14, 6), all(circle(0, 0, 207), (z, y) => y + 84, (z, y) => -190 - y)), all(circle(0, 0, 186), (z, y) => -150 - y)); plate(alu, iso(f, -200, -196, 200, -66, 3), 306, 322, 1); }      // lower half of the bell housing's ring
  move(0, -0.66, 0, 0.46); for (const [z, x] of rim) bolt(black, look([x, T - 12, z], [0, -1, 0]), 3.6, 24);
  // gasket of the pan
  move(0, -0.555, 0, 0.56); use(PLAN); plate(steel, iso(cut(blend(4, rect(0, 8, 134, 328, 14), ...rim.map(([z, x]) => circle(z, x, 8))), (z, x) => rect(0, 8, 124, 318, 10)(z, x), ...rim.map(([z, x]) => circle(z, x, 3.8))), -150, -336, 150, 352, 3), T - 1.2, T, 0);
  // oil cooler on the left rear, filter on the right rear
  move(0, -0.60, -0.15, 0.44); use(SIDE(-1)); for (let i = 0; i < 9; i++) block(mach, -212, -152, 178 + i * 7, 88, 58, 2.5, 10, 0.8, 4); block(alu, -212, -152, 242, 91, 61, 3, 11, 1, 4); block(alu, -212, -152, 158, 74, 46, 16, 9, 1.5, 3); for (const [x, y] of [[-280, -122], [-150, -186]]) { use(mul(SIDE(-1), frame([0, 0, 1], [1, 0, 0], [0, 1, 0], [x, y, 0]))); lathe(alu, [[244, 16], [252, 13], [272, 12.5], [273, 14], [278, 14], [278, 10]], 22); }
  move(0, -0.60, 0.15, 0.44); use(shift(0, 0, 0)); sweep(alu, [[-250, -118, 128], [-250, -112, 178], [-250, -122, 220], [-250, -146, 230]], (t) => 22 + 14 * t * t, 22, { step: 7 }); use(look([-250, -150, 230], [0, -1, 0])); lathe(alu, [[-14, 30], [-6, 44], [4, 45], [5, 43]], 36); use(SIDE(1)); block(alu, -250, -118, 134, 34, 22, 8, 6, 1); use(mul(SIDE(1), frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [-214, -116, 186]))); lathe(black, [[-6, 11], [20, 11], [21, 9], [40, 9], [41, 0]], 18);
  move(0, -0.70, 0.15, 0.4); use(look([-250, -156, 230], [0, -1, 0])); lathe(mach, [[0, 40], [2, 47], [8, 48], [134, 48], [146, 45], [150, 38], [150, 0]], 40, { crease: 0.6 }); lathe(black, [[-3, 30], [-3, 38], [1, 38]], 36);

  // pickup: tube from the pump end down to a flared strainer
  move(0, -0.73, 0, 0.4); use(shift(0, 0, 0)); sweep(steel, [[-30, -134, 10], [-90, -136, 8], [-140, -146, 4], [-168, -176, 0], [-176, -218, 0]], (t) => 15 + 2 * t, 18, { step: 7 }); use(mul(PLAN, shift(0, -180, 0))); stack(steel, iso(rect(0, 0, 42, 54, 14), -52, -62, 52, 62, 2.5), [[-268, 0], [-262, 0], [-240, 22], [-214, 30]], { cap0: null, crease: 0.6 }); plate(black, iso(cut(rect(0, 0, 41, 53, 13), ...[...Array(35)].map((_, i) => circle((i % 5 - 2) * 14, ((i / 5 | 0) - 3) * 14, 4.8))), -52, -62, 52, 62, 2), -267, -265, 0);
  // lower pan: drawn steel, its sides fluted
  move(0, -0.87, 0, 0.36); use(PLAN); const box = rect(0, -196, 144, 106, 30), flute = (z, x) => box(z, x) + 3 * (abs(z) > 112 ? cos(x / 56 * 2 * PI) : abs(x + 196) > 74 ? cos(z / 56 * 2 * PI) : 0);
  plate(black, iso(cut(blend(5, rect(0, -196, 159, 129, 18), ...lo.map(([z, x]) => circle(z, x, 10))), (z, x) => flute(z, x) + 1, ...lo.map(([z, x]) => circle(z, x, 3.6))), -182, -340, 182, -52, 2.5), -254, -251, 0.4);
  const sump = iso(flute, -160, -312, 160, -80, 3); stack(black, sump, [[-326, 34], [-325.5, 24], [-321, 13], [-312, 6], [-296, 3], [-251, 0]], { cap1: null, crease: 0.55 }); stack(black, flipL(sump), [[-324, -36], [-323.5, -26], [-319, -15], [-311, -8], [-296, -5], [-251, -2]], { cap0: null, cap1: null, crease: 0.55 }); { const f = iso((z, x) => box(z, x) + 33, -160, -312, 160, -80, 4); plate(black, f, -325, -323.8, 0, { cap0: null }); }
  bolt(mach, look([-300, -300, 96], [-0.95, -0.3, 0.1]), 9, 0); move(0, -0.93, 0, 0.34); for (const [z, x] of lo) bolt(black, look([x, -254, z], [0, -1, 0]), 3.6, 20);

  // oil pump on the front of the block, under the crank's nose, with its two arms; it comes down with the crank
  move(0, DROP, 0, 0.7); const arm = (s) => line(56 * s, 18, 56 * s, 52, 11); sec(alu, cut(blend(9, rect(0, -58, 78, 20, 8), line(52, 40, 62, -40, 9, 14), line(-52, 40, -62, -40, 9, 14), arm(1), arm(-1)), circle(0, 0, 45), ...[1, -1].flatMap((s) => [circle(56 * s, 22, 3.6), circle(56 * s, 48, 3.6), circle(60 * s, -4, 6)])), [-96, -84, 96, 72], 264, 282, { step: 2, c: 1.6, front: alu });
  use(shift(0, 0, 0)); block(alu, 288, -62, 0, 8, 17, 58, 4, 3); use(shift(0, -62, 22)); lathe(alu, [[290, 24], [302, 22], [303, 0]], 28); use(shift(0, -62, -30)); lathe(alu, [[290, 18], [300, 16], [301, 0]], 24); for (const [z, y] of [[56, 22], [56, 48], [-56, 22], [-56, 48], [46, -48], [-6, -46], [-52, -50], [48, -74], [0, -76]]) bolt(black, look([y > 0 ? 282 : 296, y, z], [1, 0, 0]), 3.6, 22);
}

// ---------------------------------------------------------------- turbocharger (housings) and exhaust manifolds
export const TURBO = { x: -78, y: 372, compressor: 58, turbine: -52 };
function turbo({ alu, mach, steel, black, hot, iron }) {
  const { x, y } = TURBO, up = UP, A = (r) => shift(x, y, 0);
  /** snail round the turbo's axis: from the tongue the tube grows; f: which way it is let out */
  const snail = (b, cx, R, r0, r1, a0, turn, out) => { use(A()); const P = [], n = 40; for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + turn * t * 1.86 * PI, r = r0 + (r1 - r0) * t, q = R + r * 0.86; P.push([cx, q * cos(a), q * sin(a)]); } const a = a0 + turn * 1.86 * PI, q = R + r1 * 0.86, d = [0, -sin(a) * turn, cos(a) * turn]; for (const [l, dx] of out) P.push([cx + dx, q * cos(a) + d[1] * l, q * sin(a) + d[2] * l]); sweep(b, P, (t) => r0 + (r1 - r0) * min(1, t / (n / (n + out.length + 0.0)) * 1.0), 20, { step: 7 }); return P[P.length - 1]; };
  // bearing housing with its foot on the block
  move(0, up, 0, 0.6); use(A()); lathe(iron, [[-40, 30], [-40, 52], [-32, 54], [-28, 36], [-20, 30], [18, 30], [26, 38], [30, 56], [38, 56], [38, 30]], 44); lathe(steel, [[38, 30], [38, 9]], 30); lathe(steel, [[-40, 10], [-40, 30]], 30); use(shift(0, 0, 0)); block(iron, x - 6, 296, 0, 17, 60, 27, 8, 3); { use(PLAN); plate(iron, once('turbo1', cut(blend(12, rect(0, -84, 30, 40, 8), ...[[56, -30], [-56, -30], [58, -138], [-58, -138]].map(([z, q]) => line(z, q, z * 0.3, (q - 84) / 2, 11))), ...[[56, -30], [-56, -30], [58, -138], [-58, -138]].map(([z, q]) => circle(z, q, 5))), -76, -156, 76, -12, 2), 237, 252, 1.6); } for (const [z, q] of [[56, -30], [-56, -30], [58, -138], [-58, -138]]) bolt(steel, look([q, 252, z], [0, 1, 0]), 5, 30);
  // compressor housing with inlet and the outlet to the intercooler: forward
  move(0.17, up, 0, 0.52); const K = TURBO.compressor; snail(alu, K + 14, 44, 13, 25, 2.4, 1, [[40, 0], [80, 6], [112, 10]]); use(A()); lathe(alu, [[K - 18, 30], [K - 18, 66], [K - 8, 70], [K + 4, 68], [K + 14, 56], [K + 30, 50], [K + 40, 48], [K + 88, 48], [K + 90, 50], [K + 96, 50], [K + 97, 46]], 48, { crease: 0.7 }); lathe(mach, [[K + 97, 46], [K + 60, 42], [K + 34, 32], [K + 16, 32.5], [K + 6, 36], [K - 4, 45.5], [K - 10, 46], [K - 18, 46]], 40, { crease: 0.6 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + 0.3; bolt(steel, look([x + K - 18, y + 61 * cos(a), 61 * sin(a)], [-1, 0, 0]), 4, 18); }
  // turbine housing with its two inlets and the outlet: back
  move(-0.17, up, 0, 0.52); const Q = TURBO.turbine; snail(hot, Q - 22, 40, 14, 26, 0.7, -1, [[34, -4], [66, -18]]); use(A()); lathe(hot, [[Q + 20, 34], [Q + 20, 60], [Q + 8, 64], [Q - 6, 56]].reverse(), 44, { crease: 0.7 }); lathe(hot, [[Q - 84, 47], [Q - 82, 52], [Q - 74, 52], [Q - 72, 45], [Q - 50, 42], [Q - 30, 46]], 44, { crease: 0.7 }); lathe(hot, [[Q - 20, 38], [Q - 40, 33], [Q - 70, 40], [Q - 84, 44], [Q - 84, 47]], 40, { crease: 0.7 }); lathe(steel, [[Q + 22, 60], [Q + 22, 68], [Q + 8, 70], [Q + 6, 64]].reverse(), 44);
  use(shift(0, 0, 0)); sweep(hot, [[x + Q - 20, y - 28, 34], [x + Q - 44, y - 44, 62], [x + Q - 78, y - 62, 74], [x + Q - 112, y - 74, 66]], 23, 20); use(look([x + Q - 112, y - 74, 66], [-0.94, -0.33, -0.2])); lathe(hot, [[-6, 23], [-3, 30], [3, 30], [5, 27], [5, 21]], 30);
  // actuator of the turbine's vanes, with its heat shield
  move(0, up + 0.09, 0, 0.5); use(shift(0, 0, 0)); block(alu, x + 6, y + 86, 26, 34, 20, 26, 7, 2.5); use(look([x + 40, y + 86, 26], [1, 0, 0])); lathe(alu, [[-4, 22], [14, 21], [16, 19], [16, 0]], 30); for (let i = 0; i < 4; i++) { use(shift(0, 0, 0)); block(alu, x + 44 + i * 4, y + 86, 26, 0.9, 23, 23, 8, 0.2); } block(black, x + 2, y + 110, 34, 16, 8, 14, 3, 1); block(steel, x - 32, y + 80, 24, 1.2, 30, 34, 8, 0.4);
  // manifolds: four stubs into a pipe each, inside the V; stainless, with bellows on the way up
  for (const s of [1, -1]) {
    const F = BANK(s); along(s, 0.52, 0.64, 0.16); const o = xs.map((p) => p - 20), lx = [xs[3] - 62, xs[0] + 6], at = (p) => [p, 176, 316];
    for (const p of o) { use(mul(F, frame([-1, 0, 0], [0, 0, 1], [0, 1, 0]), shift(-p, 308, 0))); const f = blend(5, rect(0, 0, 24, 20, 7), circle(-30, -8, 9), circle(30, 10, 9)); plate(hot, once('turbo2', cut(f, rect(0, 0, 13, 12, 4), circle(-30, -8, 4), circle(30, 10, 4)), -46, -28, 46, 26, 1.8), 129, 137, 0.8, { cap0: mach, c0: 0 }); use(F); sweep(hot, [[p, 134, 308], [p - 2, 150, 309], [p - 12, 166, 313], [p - 26, 176, 316]], (t) => 18.5 - 1.5 * t, 16, { ends: false }); for (const [d, u] of [[30, 300], [-30, 318]]) bolt(steel, mul(F, look([p + d, 137, u], [0, 1, 0])), 4, 24); }
    use(F); sweep(hot, [at(lx[1]), at(lx[1] - 20), at(lx[0] + 60), at(lx[0]), [lx[0] - 28, 172, 324], [lx[0] - 50, 160, 340]], (t) => (t < 0.045 ? 19.2 * Math.sqrt(max(0.02, 1 - (1 - t / 0.045) ** 2)) : 19 + 4 * t), 15, { step: 12 });
    use(mul(F, look([lx[0] - 50, 160, 340], [-0.76, -0.4, 0.55]))); lathe(hot, [[-6, 23], [-3, 31], [3, 31], [5, 24]], 28); lathe(mach, [[5, 24], ...[...Array(13)].map((_, i) => [6 + i * 2.6, i % 2 ? 29 : 24]), [38, 24], [40, 31], [46, 31], [47, 22]], 28, { crease: 0.3 });
  }
}

// ---------------------------------------------------------------- high-pressure fuel pump: goes up with the camshaft that drives it
function fuelPump({ alu, mach, steel, black }) {
  move(0, LIFT, 0, 0.78); use(shift(0, 264, 0)); lathe(alu, [[96, 0], [96, 34], [100, 38], [196, 38], [200, 46], [212, 46], [213, 58], [222, 58], [223, 24]], 40, { crease: 0.7 }); lathe(mach, [[223, 24], [235, 24], [235, 0]], 30);
  for (const s of [1, -1]) { const m = (x) => mul(shift(x, 264, 0), look([0, 0, 0], [0, 1, s])); use(m(150)); lathe(alu, [[26, 30], [54, 29], [56, 34], [66, 34], [67, 32]], 28); lathe(steel, [[67, 32], [67, 14], [86, 13], [87, 11], [87, 0]], 24); use(mul(m(150), frame([0, 1, 0], [-1, 0, 0], [0, 0, 1]))); for (let i = 0; i < 4; i++) { const a = i / 4 * 2 * PI + PI / 4; bolt(black, mul(m(150), look([66, 26 * cos(a), 26 * sin(a)], [1, 0, 0])), 3.4, 18); } for (const x of [106, 184]) { use(m(x)); block(alu, 34, 0, 0, 12, 12, 14, 3, 1.5); } }
  use(look([108, 298, 0], [-0.2, 1, 0])); lathe(steel, [[-4, 10], [16, 10], [17, 7], [30, 7], [31, 0]], 20); use(look([96, 264, 0], [-1, 0, 0])); lathe(black, [[-2, 20], [14, 20], [16, 16], [40, 15], [41, 0]], 26); for (const z of [44, -44]) bolt(black, look([222, 264, z], [1, 0, 0]), 4.4, 0);
}

/** everything that stands still, into the given buffers */
export function castings(b) { kept = {}; engineBlock(b); mainCaps(b); heads(b); tops(b); covers(b); turbo(b); fuelPump(b); kept = null; }
export { mains };
export const _parts = { engineBlock, mainCaps, heads, tops, covers, turbo, fuelPump }, _kept = () => { kept = {}; };
