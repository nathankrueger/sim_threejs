// The moving parts of the 6.7 L Power Stroke. Crank, camshaft, gears, pulley and turbine shaft are built on their own axis (x), everything that comes in
// eights, sixteens or thirty-twos is built once and drawn at many places. Sources and frames: engine-internals-motion.js, engine-internals-castings.js.
import { circle, rect, line, poly, any, all, not, cut, blend, iso, ring, hole, frame, use, look, shift, mul, move, lathe, stack, plate, block, sweep, skin, bolt, gear, spring, Bin } from './engine-internals-kit.js';
import { E, CAMV, cylinders, valves, lifterX, throwX, throwAt, lobe, lobeAngle } from './engine-internals-motion.js';

const { PI, cos, sin, abs, max, min } = Math, hypot = (x, y) => Math.sqrt(x * x + y * y), mains = [2, 1, 0, -1, -2].map((k) => k * E.pitch), HELIX = 5.2;
/** outline (y, z), carried along x */
const YZ = frame([0, 1, 0], [0, 0, 1], [1, 0, 0]);
const turnX = (a) => frame([1, 0, 0], [0, cos(a), sin(a)], [0, -sin(a), cos(a)]);

/** Crank with its gear, damper and flexplate, at crank angle 0. Forged webs, ground journals. */
export function crank({ steel, mach, black }) {
  const pinW = 55, mainW = 27, web = (E.pitch - pinW - mainW) / 2;
  use(shift(0, 0, 0)); move();
  mains.forEach((x, i) => { const a = i === 4 ? x - 20 : x - mainW / 2, b = i ? x + mainW / 2 : x + mainW / 2 + 2; lathe(mach, [[a - 0.5, 44], [a + 1, 41], [a + 2.6, 40], [b - 2.6, 40], [b - 1, 41], [b + 0.5, 44]], 48, { crease: 0.5 }); });
  throwX.forEach((x, i) => {
    const at = mul(shift(x, 0, 0), turnX(-throwAt[i])), pin = mul(at, shift(0, E.r, 0)), h = pinW / 2; use(pin);      // local y along the throw
    lathe(mach, [[-h - 0.5, 40], [-h + 1, 37], [-h + 2.6, 36], [h - 2.6, 36], [h - 1, 37], [h + 0.5, 40]], 44, { crease: 0.5 }); lathe(steel, [[h + web, 11.5], [-h - web, 11.5]], 22);
    for (const d of [-13.7, 13.7]) { use(mul(pin, look([d, 0, 0], [0, 0.5, d > 0 ? 0.87 : -0.87]))); lathe(mach, [[35.6, 5], [36.15, 4.6], [35.5, 2.8]], 14, { crease: 0.2 }); lathe(black, [[35.5, 2.9], [35.5, 0]], 12); }
    for (const e of [1, -1]) {
      const n = i * 2 + (e < 0 ? 1 : 0), heavy = n !== 3 && n !== 4, w = heavy ? (n === 0 || n === 7 ? 62 : 56) * PI / 180 : 0, R = n === 0 || n === 7 ? 99 : 96;
      const cheek = blend(16, circle(0, 0, 49), line(0, 0, E.r, 0, 47, 44), circle(E.r, 0, 45)), weight = all(circle(0, 0, R), (y, z) => y * cos(PI / 2 - w) * 0 + (abs(z) * cos(w) + y * sin(w)) - 6, (y) => y + 4), f = cut(heavy ? blend(18, cheek, weight) : cheek, circle(E.r, 0, 11.5), ...(heavy ? [circle(-74, n % 3 ? 26 : -30, n === 0 || n === 7 ? 9 : 6)] : []));
      const xa = e > 0 ? h : -h - web, wide = heavy && (n === 0 || n === 7) ? 5 : 0; use(mul(at, YZ)); plate(steel, iso(f, -106, -104, 106, 104, 2), xa, xa + web, 2.2);
      if (wide) { use(mul(at, YZ)); const thick = iso(cut(all(circle(0, 0, R), (y, z) => abs(z) * cos(w) + y * sin(w) - 6, (y) => y + 52), circle(-74, n % 3 ? 26 : -30, 9)), -106, -104, 0, 104, 2); plate(steel, thick, e > 0 ? xa + web - 1 : xa - wide, e > 0 ? xa + web + wide : xa + 1, 1.6); }
    }
  });
  // nose: gear shrunk on, seat of the seal, face with four bolt holes and a dowel
  use(shift(0, 0, 0)); gear(mach, E.teeth.crank, E.gearR, 247, 262, { tooth: 0, helix: HELIX, bore: 34 }); lathe(steel, [[262, 41], [262.6, 38], [262.6, 34]].reverse(), 40);
  lathe(mach, [[244, 36], [247, 36]], 40); lathe(mach, [[262, 35.5], [322, 35.5], [323, 34.5], [323, 32], [364, 32], [366, 30], [366, 9], [358, 6], [352, 0]], 44); for (let k = 0; k < 4; k++) { const a = k * PI / 2; use(shift(0, 21 * cos(a), 21 * sin(a))); lathe(black, [[366.1, 5.4], [366.1, 0]], 16); } use(shift(0, 14, 14)); lathe(mach, [[360, 2.6], [371, 2.6], [372, 1.6], [372, 0]], 12);
  // rear: seat of the seal and the flange with ten holes
  use(shift(0, 0, 0)); lathe(mach, [[-326, 0], [-320, 12], [-320, 15], [-326, 17], [-326, 46], [-324.5, 47.4], [-262, 47.4], [-261, 45], [-252, 42]], 52); for (let k = 0; k < 10; k++) { const a = k / 10 * 2 * PI + 0.1; use(shift(0, 34 * cos(a), 34 * sin(a))); lathe(black, [[-326.1, 0], [-326.1, 5.2]], 14); }

  // damper with the belt's grooves: hub, rubber, heavy ring; three long slots in the hub
  move(0.30, 0, 0, 0.42); use(shift(0, 0, 0)); const R = 100, grooves = []; for (let i = 0; i < 9; i++) grooves.push([330 + i * 3.56, 97], [331.8 + i * 3.56, 94]); lathe(black, [[322, 70], [322, 97], [324, R], [327, R], [328.4, 97.4], ...grooves, [362.4, 97.4], [364, R], [369, R], [371, 98], [371, 82], [366, 80]], 72, { crease: 0.5 });
  lathe(steel, [[366, 80], [366, 78.4], [364, 78], [364, 74]], 60); lathe(mach, [[364, 78], [365, 74], [365, 68], [350, 66]], 60); lathe(steel, [[322, 52], [322, 70]], 48); 
  const slots = [0, 1, 2].map((k) => { const a = k * 2 * PI / 3 + 0.5; return (y, z) => { const q = Math.atan2(z, y), d = abs(((q - a + 3 * PI) % (2 * PI)) - PI); return max(abs(hypot(y, z) - 52) - 9, (d - 0.62) * 52); }; }); use(YZ); plate(steel, iso(cut(circle(0, 0, 67), ...slots, ...[0, 1, 2, 3].map((k) => circle(21 * cos(k * PI / 2), 21 * sin(k * PI / 2), 5.5))), -70, -70, 70, 70, 1.6), 340, 350, 1);
  use(shift(0, 0, 0)); lathe(steel, [[322, 33], [322, 40], [341, 41]].reverse(), 40); lathe(steel, [[350, 34], [354, 32], [354, 0]], 40);
  move(0.42, 0, 0, 0.32); for (let k = 0; k < 4; k++) { const a = k * PI / 2; bolt(black, look([354, 21 * cos(a), 21 * sin(a)], [1, 0, 0]), 5.5, 42, { thread: true, washer: 1.7 }); }

  // flexplate with the starter's ring gear, and its ten bolts
  move(-0.21, 0, 0, 0.5); use(YZ); const kid = [0, 1, 2, 3, 4, 5].map((k) => { const a = k * PI / 3 + 0.26; return (y, z) => { const q = Math.atan2(z, y), d = abs(((q - a + 3 * PI) % (2 * PI)) - PI); return max(abs(hypot(y, z) - 98) - 15, (d - 0.24) * 98); }; });
  plate(steel, iso(cut(circle(0, 0, 166), circle(0, 0, 17), ...kid, ...[...Array(10)].map((_, k) => circle(34 * cos(k * PI / 5 + 0.1), 34 * sin(k * PI / 5 + 0.1), 5.6)), ...[...Array(6)].map((_, k) => circle(140 * cos(k * PI / 3 + 0.78), 140 * sin(k * PI / 3 + 0.78), 5.5)), ...[...Array(6)].map((_, k) => circle(70 * cos(k * PI / 3 + 0.78), 70 * sin(k * PI / 3 + 0.78), 9))), -170, -170, 170, 170, 2.6), -332, -328, 0.4);
  use(shift(0, 0, 0)); gear(mach, 141, 176, -336, -326, { slices: 1, plain: true, bore: 164, add: 0.8, ded: 1.1 }); lathe(mach, [[-326, 164], [-336, 164]], 60); lathe(steel, [[-332.4, 116], [-335, 119], [-335, 128], [-332.4, 131]], 60);
  move(-0.33, 0, 0, 0.42); use(shift(0, 0, 0)); lathe(steel, [[-337, 26], [-337, 43], [-332.6, 43]], 44); lathe(steel, [[-332.6, 26], [-337, 26]], 40); for (let k = 0; k < 10; k++) { const a = k * PI / 5 + 0.1; bolt(black, look([-337, 34 * cos(a), 34 * sin(a)], [-1, 0, 0]), 5, 26, { thread: true, washer: 1.5 }); }
}

/** Camshaft with its gear at crank angle 0, on its own axis */
export function camshaft({ steel, mach, black }) {
  move(); use(shift(0, 0, 0)); lathe(steel, [[-246, 0], [-246, 17.5], [243, 17.5], [243, 0]], 28);
  mains.forEach((x, i) => { lathe(mach, [[x - 11.5, 17], [x - 11.5, 29], [x - 10.4, 30], ...(i === 4 ? [[x - 2, 30], [x - 2, 28.4], [x + 2, 28.4], [x + 2, 30]] : []), [x + 10.4, 30], [x + 11.5, 29], [x + 11.5, 17]], 44); });
  const L = lobe(56); for (const c of cylinders) for (const intake of [true, false]) { use(mul(shift(c.x + (intake ? lifterX : -lifterX), 0, 0), turnX(lobeAngle(c, intake)), YZ)); stack(mach, [L], [[-6.6, 0], [6.6, 0]], { cap0: steel, cap1: steel }); }
  // gear: rim, sunk web with four windows and two bolts, big bolt in the middle
  use(shift(0, 0, 0)); const N = E.teeth.cam, x0 = 247, x1 = 262; gear(mach, N, 2 * E.gearR, x0, x1, { tooth: PI + PI / N, helix: -HELIX, bore: 76 });
  lathe(steel, [[x1, 76], [x1 - 5, 74], [x1 - 5, 60], [x1 - 2, 58]].reverse(), 60, { crease: 0.5 }); lathe(steel, [[x0, 76], [x0 + 4, 73], [x0 + 4, 58]], 60, { crease: 0.5 });
  use(YZ); const lens = [0, 1, 2, 3].map((k) => { const a = PI / 4 * (2 * k + 1) * 1 + (k % 2 ? 0.2 : -0.2); return (y, z) => { const q = Math.atan2(z, y), d = abs(((q - a + 3 * PI) % (2 * PI)) - PI); return max(abs(hypot(y, z) - 41) - 10, (d - 0.34) * 41); }; }); plate(steel, iso(cut(circle(0, 0, 59), ...lens), -62, -62, 62, 62, 1.6), x0 + 3, x1 - 2, 1);
  use(shift(0, 0, 0)); lathe(mach, [[x1 - 2, 22], [x1 + 2, 21], [x1 + 2, 0]], 34); bolt(black, look([x1 + 2, 0, 0], [1, 0, 0]), 9, 0, { washer: 1.7, hex: 1.3 }); for (const s of [1, -1]) bolt(black, look([x1 - 2, 42 * s, 0], [1, 0, 0]), 5.5, 0, { washer: 1.7 });
}

/** gear of the fuel pump (tooth down into the cam gear), and the oil pump's gear below the crank's */
export function pumpGear({ mach, steel }) {
  use(shift(0, 0, 0)); gear(mach, E.teeth.pump, E.gearR, 247, 262, { tooth: PI, helix: HELIX, bore: 30 }); lathe(mach, [[262, 30], [259, 29], [259, 19], [265, 18], [265, 13], [271, 12], [272, 10], [272, 0]], 34, { crease: 0.7 }); lathe(mach, [[247, 0], [247, 30]], 30);
  use(YZ); for (const s of [1, -1]) block(mach, 24 * s, 0, 261, 4, 5, 3, 1, 0.5); use(shift(0, 0, 0)); lathe(mach, [[205, 0], [205, 11], [247, 11]], 20);
}
export function oilGear({ mach }) {
  const r = E.gearR * E.teeth.oil / E.teeth.crank; use(shift(0, 0, 0)); gear(mach, E.teeth.oil, r, 249, 260, { tooth: 0, helix: -HELIX * 11 / 15, bore: 29 });
  use(YZ); plate(mach, iso(cut(circle(0, 0, 30), ...[...Array(6)].map((_, k) => circle(19 * cos(k * PI / 3), 19 * sin(k * PI / 3), 5))), -32, -32, 32, 32, 1.4), 251, 256, 0.6); use(shift(0, 0, 0)); lathe(mach, [[251, 8], [246, 8], [246, 0]].reverse(), 18); lathe(mach, [[256, 10], [262, 9], [292, 9]], 20);
}
/** water pump pulley on its own axis */
export function pulley({ black, mach }) {
  use(shift(0, 0, 0)); const G = []; for (let i = 0; i < 8; i++) G.push([372 + i * 3.56, 73.4], [373.8 + i * 3.56, 70.6]);
  lathe(black, [[366, 70], [368, 76], [370.5, 76], ...G, [400.6, 73.4], [402, 76], [404, 76], [405, 74], [402, 70], [388, 52], [384, 30], [386, 26], [386, 0]], 64, { crease: 0.55 }); lathe(black, [[366, 70], [398, 68], [383, 50], [379, 28], [379, 0]].reverse(), 48, { crease: 0.5 }); bolt(black, look([386, 0, 0], [1, 0, 0]), 8, 0, { washer: 2.2 });
}

/** Turbine and compressor wheel on their shaft (x = turbo axis, 0 = middle of the bearings). 88 mm compressor, 72.5 mm turbine (2015 on). */
export function rotor(b, { compressor, turbine }) {
  use(shift(0, 0, 0)); const K = compressor, Q = turbine; lathe(b, [[Q - 32, 0], [Q - 30, 5], [Q - 26, 8.6], [Q - 14, 11], [Q - 3, 20], [Q + 2, 33], [Q + 4, 33], [Q + 6, 10], [Q + 14, 8], [K - 14, 8], [K - 12, 30], [K - 10, 44], [K - 8, 44], [K - 4, 28], [K + 6, 14], [K + 22, 9], [K + 26, 8], [K + 27, 6], [K + 34, 6], [K + 36, 3], [K + 36, 0]], 36, { crease: 0.75 });
  /** blades between hub and shroud; both sides are drawn */
  const wheel = (n, hub, shroud, x0, x1, wrap, lean, split) => { for (let i = 0; i < n; i++) { const low = split && i % 2 ? 0.34 : 0, f = (side) => (p, q) => { const t = low + (1 - low) * p, h = hub(t), s = shroud(t), r = h[1] + (s[1] - h[1]) * q, x = h[0] + (s[0] - h[0]) * q, a = i / n * 2 * PI + wrap * t * t + lean * (1 - q) * (1 - t), th = side * 0.55 * (1.5 - q) / max(8, r); return [x, r * cos(a + th), r * sin(a + th)]; }; const A = f(1), B = f(-1); skin(b, (p, q) => A(p, q), 7, 3); skin(b, (p, q) => B(1 - p, q), 7, 3); sweep(b, [0, 0.25, 0.5, 0.75, 1].map((p) => { const P = A(p, 1), S = B(p, 1); return P.map((v, k) => (v + S[k]) / 2); }), 0.55, 4, { smooth: false, ends: false }); } };
  const mix = (a, b2, t) => a + (b2 - a) * t, arc = (t) => 1 - Math.sqrt(1 - t * t);
  wheel(12, (t) => [mix(K + 24, K - 8, Math.sin(t * PI / 2)), mix(9, 43.6, arc(t))], (t) => [mix(K + 24, K - 3, Math.sin(t * PI / 2)), mix(30.5, 43.8, arc(t))], 0, 0, 0.85, 0.25, true);
  wheel(11, (t) => [mix(Q - 28, Q + 1, Math.sin(t * PI / 2)), mix(8.5, 33, arc(t))], (t) => [mix(Q - 26, Q - 7, Math.sin(t * PI / 2)), mix(31, 36.2, arc(t))], 0, 0, -0.75, -0.2, false);
}

// ---------------------------------------------------------------- built once, drawn many times. Local x along the bore (away from the crank), y across to the valley side, z along the crank.
/** All-steel piston: short, the skirt hangs on the pin bosses below an open gap. Origin = pin. Bright parts: rings and pin. */
export function piston(dark, bright) {
  const H = E.crown, R = 49.15, G = 47.0; use(shift(0, 0, 0)); 
  lathe(dark, [[H - 20.5, 0], [H - 20.5, 30], [H - 19.5, 38], [H - 19.5, R - 1], [H - 18.8, R], [H - 17.4, R], [H - 17.2, G], [H - 14.2, G], [H - 14, R], [H - 11.4, R], [H - 11.2, G], [H - 8.8, G], [H - 8.6, R], [H - 6.4, R], [H - 6.2, G], [H - 3.6, G], [H - 3.4, R], [H - 0.7, R], [H, R - 0.7], [H, 33.4], [H - 1.6, 31.6], [H - 4, 32.4], [H - 9, 34.6], [H - 13, 32], [H - 14.6, 25], [H - 12, 13], [H - 6.6, 4], [H - 5.4, 0]], 52, { crease: 0.72 });
  for (const [a, w] of [[H - 6.1, 2.4], [H - 11.1, 2.2]]) lathe(bright, [[a, G], [a, 49.55], [a + w, 49.55], [a + w, G]], 52, { a0: a, a1: a + 2 * PI - 0.02 });
  lathe(bright, [[H - 17.1, G], [H - 17.1, 49.5], [H - 16.2, 49.5], [H - 16.1, 48.4], [H - 15.3, 48.4], [H - 15.2, 49.5], [H - 14.3, 49.5], [H - 14.3, G]], 52, { a0: 1, a1: 1 + 2 * PI - 0.02 });
  // bosses and the bars that carry the skirt, one on either side of the rod; outline (along the bore, across)
  const boss = cut(blend(7, circle(0, 0, 25.5), rect(9, 0, 10, 20, 4), line(-7, 26, -8, 44, 10, 11), line(-7, -26, -8, -44, 10, 11), rect(-10, 0, 10, 30, 6)), circle(0, 0, 17.6), rect(-20.5, 0, 3, 9, 2), circle(-25, 27, 8), circle(-25, -27, 8), (x, y) => hypot(y, 24) - 48.6);
  for (const s of [1, -1]) { use(shift(0, 0, 25.5 * s)); plate(dark, iso(boss, -26, -48, 27, 48, 1.4), -9, 9, 1.6); }
  for (const s of [1, -1]) { const a0 = s > 0 ? -0.80 : PI - 0.80; use(shift(0, 0, 0)); const o = { a0, a1: a0 + 1.6 }; lathe(dark, [[-18.5, 45], [-18, 48.6], [-16, 49.25], [6, 49.25], [8, 48.6], [8.4, 45]], 16, o); lathe(dark, [[8.4, 45], [-18.5, 45]], 16, o); for (const a of [a0, a0 + 1.6]) { const c = cos(a), q = sin(a), e = a === a0 ? 1 : -1; use(frame([1, 0, 0], [0, c, q], [0, -q * 1, c])); stack(dark, [[[-18.5, 45], [8.4, 45], [8, 48.8], [-18, 48.8]]], e > 0 ? [[-0.01, 0], [0.4, 0]] : [[-0.4, 0], [0.01, 0]]); } }
  use(frame([0, 0, 1], [1, 0, 0], [0, 1, 0])); lathe(bright, [[-37, 9], [-36, 10], [-37, 16], [-36, 17.4], [36, 17.4], [37, 16], [36, 10], [37, 9]].filter((_, i) => i !== 1 && i !== 6), 36, { crease: 0.6 }); lathe(bright, [[37, 9], [-37, 9]], 24);
}
/** Cracked rod, split at 45°, with bearing shell and two bolts from below. Origin = big end, small end at x = 177. */
export function rod(b) {
  const L = E.rod, h = 13.2, k = PI / 4, nx = -cos(k), ny = sin(k), tx = -ny, ty = nx;      // the cap comes off along (nx, ny); the split runs along (tx, ty)
  const split = (x, y) => x * nx + y * ny, lug = (s) => line(tx * 50 * s, ty * 50 * s, tx * 50 * s + nx * 15, ty * 50 * s + ny * 15, 10), up = (s) => line(tx * 50 * s, ty * 50 * s, tx * 48 * s - nx * 20, ty * 48 * s - ny * 20, 9);
  const whole = blend(13, circle(0, 0, 48.5), poly([[30, -21], [30, 21], [150, 15.5], [150, -15.5]]), circle(L, 0, 26), up(1), up(-1), lug(1), lug(-1)), bores = [circle(0, 0, 38), circle(L, 0, 17.7)];
  const pocket = blend(2, poly([[66, -7.5], [66, 7.5], [140, 7], [140, -7]], 3)), body = cut(whole, ...bores, (x, y) => split(x, y) + 0.22), cap = cut(whole, bores[0], (x, y) => 0.22 - split(x, y));
  use(shift(0, 0, 0)); const box = [-82, -76, 208, 76]; stack(b, iso(cut(body, pocket), ...box, 1.8), [[-h, 1.3], [-h + 1.3, 0], [h - 1.3, 0], [h, 1.3]]); plate(b, iso(cap, ...box, 1.8), -h, h, 1.3);
  const web = iso(pocket, 58, -14, 148, 14, 1.8); for (const s of [1, -1]) plate(b, web, s > 0 ? -4.6 : -4.6, 4.6, 0, { cap0: s > 0 ? null : b, cap1: s > 0 ? b : null });
  for (const s of [1, -1]) bolt(b, look([tx * 50 * s + nx * 24.6, ty * 50 * s + ny * 24.6, 0], [nx, ny, 0]), 5.4, 0, { washer: 1.6 });
  use(frame([0, 0, 1], [1, 0, 0], [0, 1, 0])); lathe(b, [[h - 0.8, 38], [h - 0.8, 36.1], [-h + 0.8, 36.1], [-h + 0.8, 38]], 40);
}
/** Valve with retainer and locks: face at 0, tip at 133.1 */
export function valve(b, r) {
  use(shift(0, 0, 0)); const s = 3.49, L = E.stem; lathe(b, [[0, 0], [0, r - 0.9], [0.7, r], [2.6, r], [5.2, r - 3.4], [8, r * 0.52], [13, r * 0.33], [21, 4.4], [30, s], [L - 11.6, s], [L - 11.2, 2.9], [L - 9.6, 2.9], [L - 9.2, s], [L - 0.6, s], [L, 2.9], [L, 0]], 16, { crease: 0.6 });
  lathe(b, [[L - 21, 7.4], [L - 18.6, 8.6], [L - 18, 12.4], [L - 16.8, 13], [L - 14.4, 13], [L - 13.4, 12.2], [L - 12.6, 8], [L - 8, 7.2], [L - 7.6, 6.6], [L - 9.4, 3.6]], 16, { crease: 0.5 });
}
/** closed valve: spring between seat (0) and retainer (1 = 100 mm; the instance's length does the rest) */
export function coil(b) { use(shift(0, 0, 0)); spring(b, SPRING, 13.4, 10.6, 4.0, 6.6, 4, 11); }
export const SPRING = E.deck + E.gasket + E.recess + E.stem - 18 - 341;      // length when the valve is shut
/** roller lifter for two pushrods. Origin = middle of the roller, x up the pushrods. Here z along the crank */
export function lifter(b) {
  use(frame([0, 0, 1], [0, 1, 0], [-1, 0, 0])); const g = (z, y) => rect(0, 0, 17.4, 10.8, 8)(z, y); stack(b, iso(cut(g, rect(0, 0, 7.2, 14)), -20, -14, 20, 14, 1), [[-9.2, 0], [5, 0], [6, 1]], { cap0: null }); const P = iso(g, -20, -14, 20, 14, 1); stack(b, P, [[-52, 1], [-51, 0], [-40, 0], [-39.6, 0.9], [-37.4, 0.9], [-37, 0], [-8.6, 0]]);
  use(frame([0, 0, 1], [1, 0, 0], [0, 1, 0])); lathe(b, [[-6.2, 3], [-6.2, 8.8], [-5.4, 9.5], [5.4, 9.5], [6.2, 8.8], [6.2, 3]], 24); lathe(b, [[-16.6, 0], [-16.6, 3.2], [16.6, 3.2], [16.6, 0]], 10);
  for (const d of [-7.5, 7.5]) { use(shift(0, 0, d)); lathe(b, [[52, 6.4], [54, 6.2], [54, 5.2], [49, 4.4], [47, 0]], 16, { crease: 0.4 }); }
}
export const PUSH = [CAMV + E.base + E.roller + 50, 401];      // foot and head of the pushrods above the crank, along the bore, valves shut
export function pushrod(b) { use(shift(0, 0, 0)); const L = PUSH[1] - PUSH[0]; lathe(b, [[0, 0], [0.8, 2.6], [3, 4.2], [6, 4.4], [8, 3.6], [11, 4.2], [L - 11, 4.2], [L - 8, 3.6], [L - 6, 4.4], [L - 3, 4.2], [L - 0.8, 2.6], [L, 0]], 10, { crease: 0.6 }); }
/** Stamped rocker of valve i, origin = its pivot, x up the bore, y to the pushrod. Two cheeks and a floor, as pressed from one sheet */
export const PIVOT = 411;
export function rocker(b, i) {
  const q = valves[i], a = CAMV - q.pivot, w = q.v - q.pivot, tip = E.deck + E.gasket + E.recess + E.stem - PIVOT, push = PUSH[1] - PIVOT;
  const f = blend(9, line(push + 5, a, 11, a * 0.4, 5.4, 7), line(11, a * 0.4, 14, -4, 7, 9), line(14, -4, 11, w * 0.5, 9, 7), line(11, w * 0.5, tip + 6, w, 7, 4.2), circle(6, 0, 8)); const field = cut(f, circle(0, 0, 5.7), (x, y) => (abs(y - w) < 6 ? x - tip : 9), circle(push - 3.4, a, 4.6));
  use(shift(0, 0, 0)); const O = iso(field, -20, w - 12, 30, a + 12, 1.2, 0.3); for (const s of [1, -1]) plate(b, O, s > 0 ? 2.1 : -5, s > 0 ? 5 : -2.1, 0.5, s > 0 ? { c0: 0 } : { c1: 0 });
  plate(b, iso(all(field, (x, y) => -(f(x, y) + 3.6), (x, y) => 4 - x), -20, w - 12, 30, a + 12, 1.2, 0.3), -2.4, 2.4, 0, { cap0: null, cap1: null });
  block(b, tip + 2.2, w, 0, 2.1, 5, 5, 1, 0.6); use(frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, a, 0])); lathe(b, [[push - 1, 5], [push - 1, 6.6], [push + 3, 6.6], [push + 5, 4], [push + 5, 0]], 16);
}
