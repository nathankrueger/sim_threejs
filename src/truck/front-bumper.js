// Front bumper of the 2023+ Super Duty Lariat, traced on 9575, 9458, 2772 and 6271 (how: front-face.js): sculpted chrome laid along its real plan curve with raised tabs, a chamfered
// centre opening with the tow hooks, fog pockets, and ends that turn the corner and run 10 cm back beside the fender; a tall black air dam under it.
import * as THREE from 'three';
import { frontBow, bowSlope } from './dims.js';
import { TM, plateMat } from './mats.js';
import { patch } from './loft.js';
import { frameGeometry } from '../core/geom.js';
import { relief, wrapOn, frameAt } from './sculpt.js';
import { roundedBoxGeo } from './body-cab.js';
import { ss, M, fillet, dense, mirrorPath, yaw, adder } from './front-kit.js';

// ------------------------------------------------------------------ bumper surface
const XB = 5.445;
const VK = [[0.782, 0.082], [0.772, 0.066], [0.757, 0.047], [0.742, 0.031], [0.727, 0.018], [0.712, 0.008], [0.697, 0.002], [0.682, 0], [0.65, 0.002], [0.61, 0.006], [0.58, 0.012], [0.55, 0.018], [0.52, 0.028], [0.50, 0.040], [0.485, 0.055]];
/** Vertical section: tilted top facet, crowned face, tuck-under (C1 Hermite): how far the skin lies inside the plan curve. */
const V = (y) => {
  if (y >= VK[0][0]) return VK[0][1]; if (y <= VK[VK.length - 1][0]) return VK[VK.length - 1][1];
  let i = 1; while (y < VK[i][0]) i++;
  const m = (k) => { const a = VK[Math.max(0, k - 1)], b = VK[Math.min(VK.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const [y1, v1] = VK[i - 1], [y0, v0] = VK[i], H = y1 - y0, t = (y - y0) / H, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * H * m(i) + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * H * m(i - 1);
};
/** Plan curve by arc length s from the middle: the nose's bow, a rounded corner, then 9 cm straight back beside the fender (9575, 2772, 6271). */
const PLAN = (() => {
  const P = [], ZC = 0.845, ZS = 0.965, XS = 5.035; for (let z = 0; z < ZC; z += 0.005) P.push([XB - frontBow(z), z]);
  const p0 = [XB - frontBow(ZC), ZC], m = bowSlope(ZC), l = Math.hypot(1, m), p1 = [p0[0] - (m / l) * 0.085, p0[1] + 0.085 / l], p2 = [XS + 0.075, ZS], p3 = [XS, ZS];
  for (let i = 0; i <= 40; i++) { const t = i / 40, u = 1 - t; P.push([0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k])); }
  for (let x = XS - 0.005; x > 4.88; x -= 0.005) P.push([x, ZS]);
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return { P, S, L: S[S.length - 1] };
})();
const planAt = (s) => { const { P, S, L } = PLAN, a = Math.min(L - 1e-6, Math.abs(s)); let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= a) lo = m; else hi = m; } const t = (a - S[lo]) / (S[hi] - S[lo]); return [P[lo][0] + (P[hi][0] - P[lo][0]) * t, (P[lo][1] + (P[hi][1] - P[lo][1]) * t) * Math.sign(s || 1)]; };
/** Point d inside the plan curve at height y. q runs toward the driver side (relief outlines are drawn facing the truck's front). */
const inPlan = (q, d, y) => { const a = planAt(-q + 0.006), b = planAt(-q - 0.006), dx = a[0] - b[0], dz = a[1] - b[1], l = Math.hypot(dx, dz), p = planAt(-q); return [p[0] - (dz / l) * d, y, p[1] + (dx / l) * d]; };
const bumperP = (q, y) => inPlan(q, V(y), y);

/** Bumper with its opening, tow hooks, fog lamps, sensors, step pad, air dam and the plate, into group g; the fog lamps go into out.lamps. */
export function buildFrontBumper(g, out) {
  const add = adder(g), chrome = TM.chromeDS(), gloss = TM.gloss();
  const half2 = (h) => mirrorPath(h).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-5).slice(0, -1);
  const outer = half2(fillet([[0, 0.749], [0.4230, 0.753], [0.4520, 0.775], [0.6240, 0.773], [0.6600, 0.746], [1.0400, 0.745], [1.2330, 0.7425], [1.2360, 0.716], [1.1930, 0.515], [1.1550, 0.493], [0.9400, 0.503], [0.7500, 0.495], [0.6130, 0.482], [0.4310, 0.480], [0.3450, 0.493], [0, 0.499]], [0, 0.03, 0.02, 0.02, 0.03, 0.2, 0.012, 0.03, 0.03, 0.05, 0.1, 0.1, 0.1, 0.06, 0.06, 0], 6, false));
  const opening = half2(fillet([[0, 0.684], [0.225, 0.687], [0.5770, 0.698], [0.6380, 0.6500], [0.6350, 0.5500], [0.6080, 0.5180], [0.4200, 0.5190], [0.3560, 0.5530], [0, 0.553]], [0, 0.2, 0.026, 0.030, 0.026, 0.020, 0.045, 0.035, 0], 7, false));
  const fogHalf = [[0.7120, 0.7020], [1.0400, 0.7020], [1.0610, 0.6850], [1.0590, 0.6050], [1.0310, 0.5780], [0.7420, 0.5470], [0.6920, 0.5560], [0.6920, 0.6800]];
  const fogP = (s) => { const f = fillet(fogHalf, [0.024, 0.016, 0.014, 0.022, 0.016, 0.014, 0.022, 0.024], 6); return s > 0 ? f.map(([a, y]) => [-a, y]) : f; };
  add(wrapOn(relief(outer, [opening, fogP(1), fogP(-1)], () => 0, { cell: 0.018, k: 3, roll: 0.010, skirt: -0.030, holeSkirt: -0.018, step: 0.014 }), bumperP), chrome, 'bumperChrome', g, true);
  const onBumper = (q, y, n) => { const p = bumperP(q, y), N = frameAt(bumperP, q, y, 0.002)[2]; return [p[0] + N.x * n, p[1] + N.y * n, p[2] + N.z * n]; };
  /** wall round an opening, from n0 back to n1 (measured straight in along the plan curve) */
  const wallOf = (loop, d0, d1) => { const P = dense(loop, 0.014, true), pos = [], idx = [], n = P.length; P.forEach(([q, y]) => { pos.push(...onBumper(q, y, -d0), ...inPlan(q, V(y) + d1, y)); }); for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo; };
  add(wallOf(opening, 0.012, 0.125), M.plastic(), 'openingTub');
  add(patch((u, v) => inPlan(-0.66 + 1.32 * u, 0.135, 0.49 + 0.23 * v), 60, 2, { flip: false }), M.recess(), 'openingBack');
  // inside the opening: moulded panels with the tow hooks outboard of them, slatted intake in the middle
  for (const s of [1, -1]) {
    add(wrapOn(relief(fillet([[0.250, 0.545], [0.402, 0.545], [0.402, 0.692], [0.250, 0.692]].map(([a, y]) => [-s * a, y]), 0.010, 4), [], () => 0, { cell: 0.03, roll: 0.006, skirt: -0.08 }), (q, y) => inPlan(q, 0.042, y)), M.plastic(), 'openingPanel');
    add(patch((u, v) => { const a = 0.402 + 0.225 * u; return inPlan(-s * a, 0.100 - 0.020 * ss(0.75, 1, u), 0.525 + 0.17 * v); }, 14, 2, { flip: s < 0 }), M.plastic(), 'hookRecess');
    // forged tow hook: one thick bar bent into a loop that lies level, its front end flush with the chrome, 445 mm from the middle (both hooks in 9575 agree)
    const HOOK = { z: 0.447, w: 0.036, r: 0.0118, y: 0.609 }, P = (a, d) => new THREE.Vector3(...inPlan(-s * a, d, HOOK.y)), pts = [[-0.72, 0.112], [-0.92, 0.080], [-1, 0.050], [-0.78, 0.026], [0, 0.016], [0.78, 0.026], [1, 0.050], [0.92, 0.080], [0.72, 0.112]].map(([a, d]) => P(HOOK.z + a * HOOK.w, d));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, HOOK.r, 12), gloss, 'towHook', g, true);
    const hb = add(roundedBoxGeo(0.040, 0.050, 0.096, 0.006), gloss, 'towHookMount'), hp = P(HOOK.z, 0.098); hb.position.copy(hp); hb.rotation.y = yaw(s * HOOK.z);
  }
  for (let i = 0; i < 9; i++) { const sl = add(new THREE.BoxGeometry(0.02, 0.0035, 0.40), M.plastic(), 'intakeSlat'); sl.position.set(XB - 0.108, 0.560 + i * 0.0145, 0); sl.rotation.z = 0.35; }
  for (const z of [-0.200, 0.200]) add(new THREE.BoxGeometry(0.022, 0.150, 0.004), M.plastic(), 'intakeSlat').position.set(XB - 0.108, 0.6200, z);      // the posts that carry them (inferred)
  // fog pockets (9575, 9458): outboard a plain panel just behind the chrome, inboard of its upright edge a recess whose four flat walls slope in to a small lamp
  const FOG = { a: 0.843, y: 0.632, w: 0.0400, h: 0.0300, deep: 0.058, edge: 0.897 };                  // lamp's middle, half size and depth; where panel and recess meet: distances along the plan curve
  for (const s of [1, -1]) {
    const P = dense(fogP(s), 0.012, true), n = P.length, at0 = ([q, y], d) => inPlan(q, V(y) + d, y), side = (f) => P.map(([q, y]) => { const [a, v] = f(-s * q, y); return [-s * a, v]; });
    const frame = side((a, y) => [a + (FOG.a - a) * 0.05, y + (FOG.y - y) * 0.08]), panel = (k) => frame.map(([q, y]) => { const a = -s * q; return [-s * (a > FOG.edge ? FOG.edge + (a - FOG.edge) * (1 - k) : a), y]; }), mouth = panel(1);
    const lamp = mouth.map(([q, y]) => { const a = -s * q - FOG.a, b = y - FOG.y, k = Math.min(FOG.w / Math.max(1e-6, Math.abs(a)), FOG.h / Math.max(1e-6, Math.abs(b))); return [-s * (FOG.a + a * k), FOG.y + b * k]; });
    const rings = [P.map(([q, y]) => onBumper(q, y, -0.012)), P.map((p) => at0(p, 0.010)), frame.map((p) => at0(p, 0.0135)), ...[1 / 3, 2 / 3, 1].map((k) => panel(k).map((p) => at0(p, 0.0150))), lamp.map((p) => at0(p, FOG.deep)), lamp.map((p) => at0(p, FOG.deep + 0.030))], pos = [];
    for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const A = rings[r][i], B = rings[r][(i + 1) % n], c = rings[r + 1][i], e = rings[r + 1][(i + 1) % n]; pos.push(...A, ...B, ...c, ...B, ...e, ...c); }
    { const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.computeVertexNormals(); add(f, M.plastic(), 'fogBezel'); }
    const n1 = planAt(s * (FOG.a + 0.01)), m1 = planAt(s * (FOG.a - 0.01)), F = new THREE.Group(); F.position.set(...inPlan(-s * FOG.a, V(FOG.y) + FOG.deep, FOG.y)); F.rotation.y = Math.atan2((n1[0] - m1[0]) * s, (n1[1] - m1[1]) * s); g.add(F);
    add(roundedBoxGeo(0.010, 0.064, 0.082, 0.004), gloss, 'fogBody', F).position.x = -0.004;
    // clear lens: in the middle a field of small pyramids over the lamp, which is what lights up; either side a darker facet turned away, its corners cut off
    const quad = (z0, x0, h0, z1, x1, h1) => { const A = [x0, -h0, z0], B = [x1, -h1, z1], c = [x1, h1, z1], e = [x0, h0, z0]; return [...A, ...c, ...B, ...A, ...e, ...c]; }, mesh = (p, m, name) => { const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); f.computeVertexNormals(); const o = add(f, m, name, F); o.position.x = 0.0045; return o; };
    mesh([...quad(-0.0385, -0.0062, 0.0150, -0.0225, 0.0010, 0.0250), ...quad(0.0225, 0.0010, 0.0250, 0.0385, -0.0062, 0.0150)], M.guideEdge(), 'fogLensSide');
    const NZ = 5, NY = 5, W = 0.0225, H = 0.0268, pyr = []; for (let i = 0; i < NZ; i++) for (let j = 0; j < NY; j++) { const z0 = -W + 2 * W * i / NZ, z1 = z0 + 2 * W / NZ, y0 = -H + 2 * H * j / NY, y1 = y0 + 2 * H / NY, C = [[0.0018, y0, z0], [0.0018, y0, z1], [0.0018, y1, z1], [0.0018, y1, z0]], T = [0.0052, (y0 + y1) / 2, (z0 + z1) / 2]; for (let k = 0; k < 4; k++) pyr.push(...C[(k + 1) % 4], ...C[k], ...T); }
    out.lamps.fog.push(mesh(pyr, null, 'fogLens'));
  }
  // parking sensors
  for (const [a, y] of [[0.321, 0.527], [0.890, 0.538]]) for (const s of [1, -1]) {
    const N = frameAt(bumperP, -s * a, y, 0.002)[2], q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), N), b = onBumper(-s * a, y, 0);
    for (const [R, m] of [[[[0.0132, -0.001], [0.0130, 0.0012], [0.0122, 0.0016], [0.0112, 0.0004]], M.plastic()], [[[0.0112, -0.0002], [0.0108, 0.0012], [0.0096, 0.0018], [0.0062, 0.0018], [0.0058, 0.0012], [0, 0.0012]], chrome]]) { const c = add(new THREE.LatheGeometry(R.map(([r, h]) => new THREE.Vector2(r, h)), 26), m, 'parkSensor'); c.quaternion.copy(q); c.position.set(b[0], b[1], b[2]); }      // silver like the chrome, a dark line round it
  }
  // ribbed black step pad between the grille and the bumper's top edge; outboard it runs on as a plain filler under the lamps and round to the wheel opening (6271)
  add(patch((u, v) => { const q = -1.10 + 2.20 * u, a = Math.abs(q), rib = 0.003 * Math.max(0, Math.sin(u * Math.PI * 98)) * ss(0.02, 0.1, v) * ss(1, 0.9, v) * ss(0.415, 0.39, a); return inPlan(q, 0.044 + (0.095 - 0.075 * ss(0.80, 1.08, a)) * v, 0.7405 + 0.010 * v + rib); }, 420, 8), M.plastic(), 'bumperStepPad');
  add(patch((u, v) => { const q = -1.212 + 2.424 * u, a = Math.abs(q), d = 0.128 - 0.090 * ss(0.80, 1.10, a); return inPlan(q, d + 0.004 * v, 0.640 + (0.127 + 0.030 * ss(1.06, 1.10, a)) * v); }, 160, 2), M.plastic(), 'bumperFiller');
  add(patch((u, v) => { const q = -0.70 + 1.40 * u; return inPlan(q, 0.1392, 0.744 + (0.020 + 0.050 * ss(0.600, 0.580, Math.abs(q))) * v); }, 140, 1), M.plastic(), 'stepPadBack');     // closes the space under the grille's lower bar
  // tall black air dam: scooped centre, projecting lower lip, following the bumper round the corners
  const damTop = (q) => { const a = Math.abs(q); return a < 0.33 ? 0.510 : a < 0.45 ? 0.510 - 0.018 * ss(0.33, 0.45, a) : 0.492 + 0.020 * ss(0.75, 0.95, a); };
  { // upright and flat, with a shallow pocket in the middle whose ends slant and whose floor is a crisp ledge; a thin lip along the bottom (9575, 9458). Rows of the mesh lie on the ledge and on the lip
    const ROWS = [[0, 0], [0.18, 0], [0.36, 0], [0.52, 0], ['L', 0.0050], ['L', 0.0010], ['L', -0.0045], ['L', -0.0090], [0.82, 0], ['B', 0.0250], ['B', 0.0190], ['B', 0.0150], ['B', 0.0130], ['B', 0.0015], ['B', 0]];
    add(patch((u, v) => {
      const q = -1.175 + 2.35 * u, a = Math.abs(q), j = Math.round(v * (ROWS.length - 1)), [k, o] = ROWS[j], yT = damTop(q), yB = 0.288 + 0.010 * ss(0.85, 1.12, a), yL = 0.362 + 0.014 * ss(0.30, 0.75, a), y = k === 'L' ? yL + o : k === 'B' ? yB + o : yT + (yB - yT) * k;
      const end = 0.795 - 0.040 * (yT - y) / (yT - yL), pocket = 0.026 * ss(end, end - 0.045, a) * (y > yL + 0.004 ? 1 : y > yL ? 0.92 : y > yL - 0.006 ? 0.25 : 0) * ss(0, 0.08, v);
      return inPlan(q, 0.050 - 0.006 * v - (j >= ROWS.length - 3 ? 0.0040 : j === ROWS.length - 4 ? 0.0028 : 0) + pocket, y);
    }, 200, ROWS.length - 1, { flip: true }), M.plastic(), 'airDam', g, true);
    for (const e of [1, -1]) add(patch((u, v) => { const q = e * 1.175, yT = damTop(q), yB = 0.298; return inPlan(q, 0.045 + 0.075 * u, yT + (yB - yT) * v); }, 1, 1, { flip: e > 0 }), M.plastic(), 'airDamEnd'); }
  add(patch((u, v) => { const q = -1.12 + 2.24 * u; return inPlan(q, 0.0400 + 0.175 * v, 0.2895 + 0.0225 * v); }, 80, 2), M.plastic(), 'airDamUnder');
  // licence plate over the lower bar
  const plateX = XB - 0.004, lp = add(new THREE.PlaneGeometry(0.305, 0.152), plateMat(), 'frontPlate'); lp.rotation.y = Math.PI / 2; lp.position.set(plateX + 0.0005, 0.505, 0);
  const pf = add(frameGeometry(0.318, 0.165, 0.009, 0.008, { r: 0.008 }), TM.chrome(), 'frontPlateFrame'); pf.rotation.y = Math.PI / 2; pf.position.set(plateX + 0.0005, 0.505, 0);
  const pb = add(new THREE.BoxGeometry(0.03, 0.16, 0.31), M.plastic(), 'frontPlateBracket'); pb.position.set(plateX - 0.0165, 0.505, 0);
}
