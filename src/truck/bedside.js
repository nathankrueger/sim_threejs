// The DRW bed side as ONE sculpted skin (6810, 9458, 7811, 9575, 6070, 0232). The plain side carries the doors' lines at the same height: a
// hairline crease, a facet under it, a second crease near the bottom (dims.bedS). On it sits the dually fender, a folded sheet made of flat
// faces: an upright side, a ramp in front and a steeper one behind, a sloping ledge on top and a three-cornered facet over the front ramp. Its two
// upright edges are crisp; where the ramps turn into the side the sheet bends softly.
// Round the wheel a lip of two tiers. All of it is one height field z(x, y); the mesh has a row of points on every line.
import { made } from '../core/made.js';
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from '../core/geomfast.js';
import { D, BAND, CR, BED_LINE as YV, bedS, bedRidge } from './dims.js';
import { dense, fillet, frameAt, relief, wrapOn } from './sculpt.js';
import { ribbon } from './rear-bumper.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const XR = D.bedRearOuterX, XF = D.bedFrontOuterX, YB = D.bedBotY, YR = D.bed.railY, Z0 = D.bedOuterHalfW;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const BS = {
  shoulder: YR - 0.145, slope: 0.032,                             // shoulder height; the ledge climbs from it to the bed side (6810: 1.30 and 1.33)
  front: D.flareX[1], rear: D.flareX[0], ramp: 0.250, rampR: 0.120, step: 0.014,     // the ramps' lengths, and the small step they start with (0232, 7811)
  nose: 0.026,                                                     // so far the shoulder drops along the front ramp (corner triangulated from 6810, 7811, 9458 and 9575: y 1.276)
  lip: { a: D.rearArch.a, top: D.rearArch.top, da: 0.105, dt: 0.165, n: 2.35, tier: 0.42 },
  bulge: D.flareHalfW - Z0 - 0.060, lip1: 0.050, lip2: 0.010,
};
const L = BS.lip, AB = D.rearArch.base;        // AB: the flare's feet hang lower than the rest of the bed side (6810, 5546, 2824)
/** Height of the arch line q (0 = wheel opening, 1 = outer edge of the flare) at x; AB beyond its ends. */
export const archLine = (x, q) => { const a = L.a + L.da * q, h = L.top + L.dt * q - AB, t = Math.abs(x) / a; return t >= 1 ? AB : AB + h * (1 - t ** L.n) ** (1 / L.n); };
/** Which arch line passes through (x, y): 0..1 on the flare, 1 outside it. */
function qAt(x, y) {
  if (Math.abs(x) >= L.a + L.da || y >= L.top + L.dt) return 1;
  const f = (q) => (Math.abs(x) / (L.a + L.da * q)) ** L.n + (Math.max(0, y - AB) / (L.top + L.dt * q - AB)) ** L.n - 1;
  if (f(1) >= 0) return 1; if (f(0) <= 0) return 0;
  let lo = 0, hi = 1; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } return (lo + hi) / 2;
}
const smin = (a, b, e) => 0.5 * (a + b - Math.sqrt((a - b) * (a - b) + e * e)), rolled = (d, r) => (d >= r ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d / r) ** 2)));
/** Fender without its top: side face and the two ramps. */
const KF = (BS.bulge - BS.step) / BS.ramp, KR = (BS.bulge - BS.step) / BS.rampR;
const wall = (x) => { const df = BS.front - x, dr = x - BS.rear; return df <= 0 || dr <= 0 ? 0 : smin(smin(BS.bulge, BS.step * rolled(df, 0.010) + KF * df, 0.019), BS.step * rolled(dr, 0.010) + KR * dr, 0.030); };
/** Where the ledge (and the facet over the front ramp) meet the bed side, and how steeply they come out from there (dz/dy). */
const TOP = BS.shoulder + BS.slope, KL = BS.bulge / BS.slope, KN = 2.75, RT = 0.050;
const ledgeY = (x) => { const d = x - BS.rear; return TOP - (d < RT ? RT - Math.sqrt(Math.max(0, RT * RT - (RT - Math.max(0, d)) ** 2)) : 0); };
const noseY = (X) => { const x = Math.min(X, BS.front), ye = BS.shoulder - BS.nose, a = ye + BS.step / KN, b = BS.shoulder + BS.bulge / KN; return b + (a - b) * (x - (BS.front - BS.ramp)) / BS.ramp; };   // through the shoulder at both ends of the ramp
const topY = (x) => Math.min(ledgeY(x), noseY(x));
/** Height of the shoulder line at x. */
const shoulderY = (x) => { const w = wall(x); return Math.min(ledgeY(x) - w / KL, noseY(x) - w / KN); };
/** Lean-in below the rail. Round the tail lamp the sheet keeps standing upright up to 4 cm below the rail: the edge of that field comes down 5 cm ahead of the lamp and turns over its front corner in a quarter circle (5683, 2824, 6810). */
const FIELD = { x: -0.948, y: 1.402, r: 0.090, w: 0.028 };
const leanIn = (x, y) => {
  const t = (y - YR + 0.105) / 0.105; if (t <= 0) return 0;
  const u = x - FIELD.x + FIELD.r, v = y - FIELD.y + FIELD.r, out = (u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v)) - FIELD.r;
  return (0.0047 * t + 0.00375 * t * t) * sm(-FIELD.w, FIELD.w, out);
};
/** From that same edge the sheet turns 5° in toward the lamp, all the way down: one straight crease 5 to 6 cm ahead of the lamp (5683, 2824, 6070, 6810; the angle is inferred). */
const TURN = 0.085, turnIn = (x, y) => { const d = FIELD.x - x, w = 0.004; return d <= -w ? 0 : TURN * (d >= 0.050 ? 0.050 : d >= w ? d : (d + w) ** 2 / (4 * w)) * (1 - sm(FIELD.y - 0.10, FIELD.y - 0.02, y)); };
/**
 * The rear end above the lamp (user, 2026-12-24: "end of truck bed is rounded here"). Seen from above, sheet and cap turn the corner in a quarter ellipse, a along the bed, b across, a little
 * fuller than a plain one (n), so that it sets in and ends without a jump in the reflections, and run on over the back to the tailgate's opening `zi`, where the lamp ends too. Seen from the side the end is one soft bulge, furthest back at height y, tucked in 1.5 cm down to the lamp and rounded off
 * over the cap. Outline of the end: 5683; how much the curve takes off the corner: 9458, from 45 degrees (both with the tailgate off). Where it begins: the glint in 6810, 8 cm ahead of the end.
 */
export const TAIL = { a: 0.175, b: 0.122, n: 2.4, x: -1.2066, y: 1.430, k: 2.7, zi: 0.824, xi: -1.012 };
export const tailX = (y) => TAIL.x + TAIL.k * (y - TAIL.y) ** 2;
const LT = 1.348, TX0 = TAIL.x + TAIL.a, tailU = (x, y) => clamp((x - tailX(y)) / (TX0 - tailX(y))), bend = (u) => Math.max(0, 1 - u ** TAIL.n) ** (1 / TAIL.n), tailIn = (x, y) => (y < LT ? 0 : TAIL.b * (1 - bend(1 - tailU(x, y))));      // it begins behind the lamp's upper edge
/** Outward position of the skin at (x, y). */
export function bedZ(x, y, flat = false) {
  let z = Z0; const q = qAt(x, y);
  z += bedS(y, x) * sm(-1.046, -1.026, x) * (1 - 0.5 * (1 - q));                                                       // plain again behind the tail lamp; half as deep on the wheel lip
  z -= leanIn(x, y) + turnIn(x, y) + (flat ? 0 : tailIn(x, y));
  { const d = XF - x; if (d < 0.014) z -= 0.014 - Math.sqrt(Math.max(0, 0.014 ** 2 - (0.014 - Math.max(0, d)) ** 2)); }   // front edge rolls in at the gap to the cab
  if (x < -0.60 && x > BS.rear && y < 0.655) z -= 3.6 * (0.655 - y) ** 2 * sm(-0.60, -0.78, x);                            // the fender's lower rear end turns under (0232, 6070)
  const w = wall(x); if (w > 0) { const e = 0.014 + 0.060 * sm(-0.62, -0.80, x), v = smin(w, smin((ledgeY(x) - y) * KL, (noseY(x) - y) * KN, 0.016), e), f = (0.016 - 0.0085 * sm(0.70, 0.80, x)) * Math.min(1, w / 0.06); z += 0.5 * (v + Math.sqrt(v * v + f * f)); }      // the rear upper corner is a ball (6810, 9458)
  if (q < 1) { // lip: the outer tier leans out and catches the sky, the inner one stands upright. On top the outer one melts into the fender, on the legs it starts with an edge; it runs out below the markers
    const t1 = clamp((1 - q) / (1 - L.tier)), t2 = clamp((L.tier - q) / L.tier), e = 0.06 + 0.44 * sm(0.93, 1.12, y);
    z += (BS.lip1 * (Math.sqrt(t1 * t1 + e * e) - e) / (Math.sqrt(1 + e * e) - e) + BS.lip2 * t2) * (0.40 + 0.60 * sm(0.60, 0.79, y));
  }
  return z;
}
/** Bed-side step ahead of the wheel (6810 and 9458, 1.5 cm apart): outline of its grey frame; the top edge drops from slope[0] to slope[1] and runs on level to the cab. The skin is left out behind the opening. */
export const STEP = { x: [1.013, XF - 0.004], y: [0.600, 0.808], slope: [[1.250, 0.808], [1.375, 0.760]], hole: [1.046, 1.354], w: 0.033 };
const frameTop = (x) => STEP.y[1] - (STEP.slope[0][1] - STEP.slope[1][1]) * clamp((x - STEP.slope[0][0]) / (STEP.slope[1][0] - STEP.slope[0][0])), CUT = [STEP.x[0] + 0.017, 1.366];
/** Opening behind the fuel door, [x0, x1, y0, y1], well inside the door's edge: the mesh has a line of points on each of its sides; only the driver's side is cut (fuel-door.js). */
export const FILLER = [1.078, 1.310, 0.920, 1.104];
/** The skin stops above the bumper behind this line (the lamp and the bumper corner sit there). */
export const NOTCH = { x: -1.003, y: 0.902 };
/** Lower edge of the bed side: down at the flare's feet, rising to the step in front and to the bumper behind. */
export const bodyBottom = (x) => (x > 0 ? AB + (YB - AB) * sm(0.62, 0.86, x) : AB + 0.043 * sm(-0.62, -0.80, x));
/** Paint's lower edge: behind the fender it ends higher, over the black end piece. */
const tailY = (x) => 0.653 + 0.012 * clamp((x - NOTCH.x) / (BS.rear - NOTCH.x)), bottomY = (x) => (x < NOTCH.x - 1e-4 ? NOTCH.y : x < BS.rear + 1e-5 ? tailY(x) : bodyBottom(x));
const uniq = (a) => [...new Set(a.map((v) => +v.toFixed(5)))].sort((p, r) => p - r);
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

/** The lip's own grid: rows across the band (q), lines along it. Up the legs the lines run level, one on each crease, then they turn with the arch. */
const YL = bedRidge(0), LEG = [...span(AB, CR.y0 - 0.014, 5), ...span(CR.y0 - 0.007, CR.y0 + 0.014, 3), ...span(0.70, YL - BAND.w, 8), YL, YL + BAND.w, YV - 0.004, ...span(YV, YV + BAND.cove, 3), YV + BAND.cove + 0.010];
const FOOT = 0.028, QS = [0, 0.05, 0.13, 0.24, L.tier - 0.05, L.tier - 0.018, L.tier - 0.006, L.tier, L.tier + 0.006, L.tier + 0.018, ...span(L.tier + 0.06, 1, 9)];
const lipPoint = (k, q) => {                                       // k = 0 at the foot … N at the top
  const a = L.a + L.da * q, h = L.top + L.dt * q - AB, yt = LEG[LEG.length - 1]; let s;
  if (k < LEG.length) s = ((LEG[k] - AB) / h) ** (L.n / 2); else { const f = Math.asin(((yt - AB) / h) ** (L.n / 2)); s = Math.sin(f + (Math.PI / 2 - f) * (k - LEG.length + 1) / CROWN); }
  const d = q * L.da, up = d < FOOT ? FOOT - Math.sqrt(FOOT * FOOT - (FOOT - d) ** 2) : 0;                      // the foot's corner at the wheel is round (6810, 7811, 9458)
  return [k === LEG.length - 1 + CROWN ? 0 : a * Math.max(0, 1 - s * s) ** (1 / L.n), k < 5 ? LEG[k] + up * (1 - k / 5) : k < LEG.length ? LEG[k] : AB + h * s ** (2 / L.n)];
};
const CROWN = 26, NLIP = LEG.length + CROWN;

/** Turn every triangle to the side its corners' normals point to. */
function wind({ pos: p, nor: n, idx }) {
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k]);
    if ((u[1] * v[2] - u[2] * v[1]) * (n[a] + n[b] + n[c]) + (u[2] * v[0] - u[0] * v[2]) * (n[a + 1] + n[b + 1] + n[c + 1]) + (u[0] * v[1] - u[1] * v[0]) * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) { const q = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = q; }
  }
}
/**
 * Rolled edge (radius R) and flange along a path [x, y] that has the panel z(x, y) on its left. The first half of the round goes to `paint`; the rest faces
 * the ground and lies in the shade, so it goes to `under`: painted, it mirrored the sunlit ground and ran round the truck as a golden line (0232, 5484).
 */
export function turnedEdge(path, zAt, paint, under, R, deep, skip = null) {
  const n = path.length, tan = path.map(([x, y], i) => { const p = path[Math.max(0, i - 1)], q = path[Math.min(n - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; });
  for (const [o, ks, wall] of [[paint, [0, 0.25, 0.5]], [under, [0.5, 0.75, 1], true]]) {
    const base = o.pos.length / 3, m = ks.length + (wall ? 1 : 0);
    path.forEach(([x, y], i) => {
      const ox = tan[i][1], oy = -tan[i][0], z = zAt(x, y), add = (d, dz, a) => { o.pos.push(x + ox * d, y + oy * d, z - dz); o.nor.push(ox * Math.sin(a), oy * Math.sin(a), Math.cos(a)); o.uv?.push(x, y); };      // into the opening, or downward
      for (const k of ks) { const a = k * Math.PI / 2; add(R * Math.sin(a), R * (1 - Math.cos(a)), a); } if (wall) add(R, deep, Math.PI / 2);
    });
    for (let i = 0; i < n - 1; i++) if (!skip?.(path[i][0], path[i + 1][0])) for (let k = 0; k < m - 1; k++) { const a = base + i * m + k, b = a + m; o.idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
}
/** Arrays → geometry, every triangle turned to its corners' normals. */
export function geometryOf(o) {
  wind(o); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv || new Float32Array(o.pos.length / 3 * 2), 2)); g.setIndex(o.idx); return g;
}

/** Steps round the rear corner above the lamp, from its rear end (1) to where the curve begins (0). */
const TURNS = Array.from({ length: 13 }, (_, i) => Math.cos(i / 12 * Math.PI / 2) ** (2 / TAIL.n));
/** Skin plus its return flanges. `under` holds what faces the ground: the turned edge and flanges along the bottom and in the wheel opening. */
export function bedSideGeometry(...a) { return made('bedside.bedSideGeometry', bedSideGeometryNow, a); }
function bedSideGeometryNow() {
  const pos = [], nor = [], uv = [], idx = [], v = new THREE.Vector3(), h = 0.0010;
  const put = (x, y) => { const f = y >= LT && x < TX0; pos.push(x, y, bedZ(x, y)); v.set(-(bedZ(x + h, y, f) - bedZ(x - h, y, f)) / (2 * h), -(bedZ(x, y + h, f) - bedZ(x, y - h, f)) / (2 * h), 1);
    if (f) { const u = 1 - tailU(x, y), A = TX0 - tailX(y), g = TAIL.b * u ** (TAIL.n - 1) / A; v.multiplyScalar(bend(u) ** (TAIL.n - 1)); v.x -= g; v.y += g * u * 2 * TAIL.k * (y - TAIL.y); }      // round the corner worked out: at the very end the slope has no measure
    v.normalize(); nor.push(v.x, v.y, v.z); uv.push(x, y); return pos.length / 3 - 1; };
  // ---- wheel lip: one closed strip from the rear foot over the top to the front foot
  const lip = []; for (let i = -NLIP + 1; i < NLIP; i++) { const k = NLIP - 1 - Math.abs(i); lip.push(QS.map((q) => { const [x, y] = lipPoint(k, q); return put(Math.sign(i) * x, y); })); }
  for (let i = 0; i < lip.length - 1; i++) for (let j = 0; j < QS.length - 1; j++) { const a = lip[i][j], b = lip[i + 1][j], c = lip[i][j + 1], d = lip[i + 1][j + 1]; if (i < NLIP - 1) idx.push(a, b, d, a, d, c); else idx.push(a, b, c, c, b, d); }
  // ---- everything round it: upright columns; those over the arch start on the lip's outer edge
  const edgeOf = new Map(lip.map((r) => { const e = r[r.length - 1]; return [pos[e * 3], e]; })), roll = (e, d) => [0, 0.0002, 0.0008, 0.002, 0.004, 0.007, 0.0102].map((q) => e + d * q);
  const xs = [...new Set([...edgeOf.keys(), ...uniq([...TURNS.map((u) => TX0 - TAIL.a * u), ...span(-1.046, -1.026, 4), NOTCH.x - 0.0004, NOTCH.x, -1.0145, ...span(-0.993, -0.917, 9), FIELD.x - 0.004, FIELD.x + 0.004, BS.rear - 0.0014, BS.rear - 0.0002, ...roll(BS.rear, 1), ...span(BS.rear + 0.018, BS.rear + 0.09, 6), ...span(BS.rear + 0.10, BS.rear + 0.195, 11), -0.66,
    0.645, ...span(0.655, 0.775, 16), ...span(0.79, BS.front - 0.02, 7), ...roll(BS.front, -1), BS.front + 0.0002, BS.front + 0.0014, 1.0, ...span(1.24, 1.26, 3), FILLER[0], FILLER[1], ...span(1.365, 1.385, 3), ...CUT, ...Array.from({ length: 9 }, (_, k) => XF - 0.014 * (k / 8) ** 1.8)])].filter((x) => Math.abs(x) > L.a + L.da || edgeOf.has(x)))].sort((a, b) => a - b);
  const cols = xs.map((x) => {
    const on = edgeOf.get(x), y0 = on === undefined ? bottomY(x) : pos[on * 3 + 1], yr = bedRidge(x), ys = shoulderY(x), yt = topY(x), cut = (frameTop(x) - STEP.w * 0.5), K = [[y0, 0], [CR.y0 - 0.014, 3], [CR.y0 - 0.007, 1], ...CR.rows.map((y) => [y, 1]), [cut, 3], [yr - BAND.w, 2], [yr, 1], [yr + BAND.w, 1], [YV - 0.004, 2], [YV, 1], [YV + BAND.cove, 3], [FILLER[2], 1], [1.05, 4], [FILLER[3], 1], [ys - 0.020, 1], [ys + 0.010, 12], [yt + 0.0015, 7], [yt + 0.006, 2], [Math.max(yt + 0.012, YR - 0.105), 1], [YR, 10]];
    const c = [y0]; for (let k = 1, p = y0; k < K.length; k++) { const q = Math.max(p, K[k][0]); for (let i = 1; i <= K[k][1]; i++) c.push(p + (q - p) * i / K[k][1]); p = q; }
    return c.map((y, j) => (j === 0 && on !== undefined ? on : put(x < TX0 - 1e-4 ? endX(y) + (x - TAIL.x) * (TX0 - endX(y)) / TAIL.a : x, y)));      // the last columns follow the end's own line
  });
  const nr = cols[0].length, Y = (i) => pos[i * 3 + 1], hole = (x, y) => x > CUT[0] && x < CUT[1] && y < frameTop(x) - STEP.w * 0.5;
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < nr - 1; j++) {
    const a = cols[i][j], b = cols[i + 1][j], c = cols[i][j + 1], d = cols[i + 1][j + 1], l = Y(c) - Y(a) > 1e-6, r = Y(d) - Y(b) > 1e-6; if ((!l && !r) || hole((xs[i] + xs[i + 1]) / 2, (Y(a) + Y(b) + Y(c) + Y(d)) / 4)) continue;
    if (l && r && xs[i + 1] < BS.rear && Y(a) > 1.28) { idx.push(a, b, c, b, d, c); continue; }      // over the lamp's corner cut along the bend, not across it
    if (r) idx.push(a, b, d); if (l) idx.push(a, d, c);
  }
  // ---- rolled edge along the bottom and round the wheel opening: its first half still belongs to the paint, the rest lies in the shade
  const front = xs.findIndex((x) => x > L.a + L.da + 1e-6), rise = cols.map((c) => [pos[c[0] * 3], Y(c[0])]);
  const path = [...rise.slice(0, front).filter(([x]) => x < -L.a - L.da - 1e-6), ...lip[0].slice().reverse().map((i) => [pos[i * 3], Y(i)]), ...lip.slice(1).map((r) => [pos[r[0] * 3], Y(r[0])]), ...lip[lip.length - 1].slice(1).map((i) => [pos[i * 3], Y(i)]), ...rise.slice(front)];
  const under = { pos: [], nor: [], idx: [] }; turnedEdge(path, bedZ, { pos, nor, uv, idx }, under, 0.008, 0.078, (x0, x1) => x0 > CUT[0] - 1e-6 && x1 < CUT[1] + 1e-6);
  // ---- end returns
  { // above the lamp the painted sheet runs on over the back, turns in at the tailgate's opening and goes back to the bed's wall ahead of the lamp (the way back is inferred)
    const R = 0.010, zi = TAIL.zi, rows = cols[0].filter((i) => Y(i) >= LT), b0 = pos.length / 3, m = 9;
    for (const i of rows) { const y = Y(i), X = tailX(y), e = 2 * TAIL.k * (y - TAIL.y), l = Math.hypot(1, e), add = (x, z, nx, ny, nz) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(z, y); };
      add(X, bedZ(X, y), -1 / l, e / l, 0); for (let k = 0; k <= 4; k++) { const q = k / 4 * Math.PI / 2; add(X + R * (1 - Math.cos(q)), zi + R * (1 - Math.sin(q)), -Math.cos(q) / l, e * Math.cos(q) / l, -Math.sin(q)); } add(TAIL.xi, zi, 0, 0, -1); add(TAIL.xi, zi, 1, 0, 0); add(TAIL.xi, D.bed.innerHalfWidth + 0.004, 1, 0, 0); }
    for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < m - 1; k++) { if (k === 6) continue; const a = b0 + j * m + k; idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } }
  for (const [c, s] of [[cols[0].filter((i) => Y(i) < LT), -1], [cols[xs.length - 1], 1]]) { const b0 = pos.length / 3; c.forEach((i) => { const y = Y(i), X = pos[i * 3]; for (const d of [0, 0.05]) { pos.push(X, y, bedZ(X, y) - d); nor.push(s, 0, 0); uv.push(d, y); } });
    for (let j = 0; j < c.length - 1; j++) { const a = b0 + j * 2; if (s < 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  return { skin: geometryOf({ pos, nor, uv, idx }), under: geometryOf(under) };
}

/** Rear face of the tail lamp at height y: the upper lens reaches a little further back. Beside the lamp the bed side ends inside it, or its cut edge stands out behind the lower lens. */
function lampX(y) { return -1.207 + 0.013 * sm(1.215, 1.195, y) + 0.011 * sm(1.08, 0.92, y); }
const endX = (y) => (y < 1.346 ? Math.max(XR, lampX(y) + 0.012) : tailX(y));

/** Black end piece under the paint behind the fender (0232, 6070, 6810): its upper part slopes outward to a soft ridge, the lower one stands upright. */
export function tailPiece() {
  const x0 = BS.rear + 0.004, x1 = NOTCH.x + 0.002, yb = 0.598, ridge = (x) => 0.642 - 0.006 * (x - x1) / (x0 - x1), pos = [], idx = [];
  const nose = (x) => 0.020 * (1 - rolled(x - x1, 0.022)), rows = (x) => { const T = tailY(x), z = bedZ(BS.rear - 0.02, T) - nose(x), r = ridge(x), k = rolled(x - x1, 0.022); return [[T + 0.004, z - 0.030], [T + 0.002, z - 0.005], [r + 0.003, z + 0.0075 * k], [r - 0.003, z + 0.0080 * k], [yb + 0.006, z + 0.002 * k], [yb + 0.0015, z - 0.001 * k], [yb, z - 0.003], [yb, z - 0.060]]; };
  const X = [x1, x1 + 0.0008, x1 + 0.003, x1 + 0.007, x1 + 0.013, x1 + 0.022, x0], P = X.map((x) => rows(x).map(([y, z]) => [x, y, z])), m = P[0].length;
  P.unshift(P[0].map(([x, y, z]) => [x, y, Math.min(z, P[0][0][2]) - 0.03])); P.push(P[P.length - 1].map(([x, y, z]) => [x, y, Math.min(z, P[1][0][2]) - 0.03]));
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < m - 1; j++) { const [a, b, c, d] = [P[i][j], P[i][j + 1], P[i + 1][j], P[i + 1][j + 1]], k = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  const M = [(x0 + x1) / 2, (0.659 + yb) / 2, P[1][0][2] - 0.012]; wind({ pos, nor: pos.map((v, i) => v - M[i % 3]), idx });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx);
  // the dark seam in front of the fender's two upright edges, where it meets the bed side (9458, 7811, 6070)
  const sp = [], sn = [], strip = (xa, xb, y0, y1) => { const R = bedRidge(xa), Y = [y0, ...CR.rows, R - BAND.w, R, R + BAND.w, YV - 0.004, YV, YV + BAND.cove / 2, YV + BAND.cove, ...span(0.93, y1, 14)].filter((y, i, a) => y >= y0 && (!i || y > a[i - 1])); for (let i = 1; i < Y.length; i++) for (const [x, y] of [[xa, Y[i - 1]], [xb, Y[i - 1]], [xb, Y[i]], [xa, Y[i - 1]], [xb, Y[i]], [xa, Y[i]]]) { sp.push(x, y, bedZ(x, y) + 0.0007); sn.push(0, 0, 1); } };
  strip(BS.front + 0.0001, BS.front + 0.0055, bodyBottom(BS.front) + 0.001, noseY(BS.front)); strip(BS.rear - 0.0050, BS.rear - 0.0001, tailY(BS.rear) + 0.001, ledgeY(BS.rear));
  const o = toCreasedNormals(g, 0.45), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(sp.length / 3 * 2), 2));
  return mergeGeometries([o.index ? o.toNonIndexed() : o, q]);
}

/**
 * Black moulded cap on the bed's rail (9458, 5683, 2824): one even line from the cab to the end, 1.9 cm high, 3 mm proud of the paint. Behind, it follows the sheet round the corner and rounds
 * off over the end, 1.6 cm. (The raised piece above it in 6810 is the shut tailgate and the far rail behind.) Its inner side is inferred: the camper hides it.
 */
export function railCap() {
  const y0 = 1.4385, YT = 1.4570, y1 = 1.4430, out = 0.003, zo = (x) => bedZ(x, YR, true) + out, W0 = zo(0) - 0.873, P = [], I = [];
  const x0 = TX0, E = (y) => tailX(y) - out, xs = [XF, 1.0, -0.40, -0.985, -0.998, TAIL.xi, ...TURNS.slice().reverse().map((u) => x0 - (x0 - E(y1)) * u)], z1 = zo(x0), b = z1 - (bedZ(tailX(YR), YR) - 0.001);
  const outer = (x) => { const u = clamp((x0 - x) / (x0 - E(y1))); return x >= x0 ? zo(x) : z1 - b * (1 - bend(u)); };
  const inner = (x) => { const r = 0.0125, u = clamp((E(y1) + r - x) / r); return 0.873 - (0.873 - TAIL.zi + 0.003) * sm(-0.985, TAIL.xi, x) + r * (1 - Math.sqrt(1 - u * u)); };      // behind it is wider: it covers the lamp's pillar too
  const edge = (x, z) => { const dx = Math.max(0, x0 - x), dz = Math.max(0, z - (z1 - b)), A = x0 - E(y1); if (!dx) return outer(x) - z; if (!dz) return x - E(y1); const n = TAIL.n, q = ((dx / A) ** n + (dz / b) ** n) ** (1 / n); return Math.max(0, (1 - q) * q ** (n - 1) / Math.hypot((dx / A) ** (n - 1) / A, (dz / b) ** (n - 1) / b)); };
  // its edge is tight along the bed, wide round the end; over the lamp's pillar the top falls away inward by 6 mm, so that from outside it stays one even line (9458)
  const roll = (d, r) => r * (1 - rolled(Math.max(0, d), r)), high = (x, z) => YT - (roll(edge(x, z), 0.004 + 0.0124 * sm(0.35, 0.95, (x0 - x) / (x0 - E(y1)))) ** 4 + roll(z - inner(x), 0.004) ** 4 + (0.006 * sm(0.876, 0.845, z)) ** 4) ** 0.25;
  const F = [0, 0.0004, 0.0015, 0.0036, 0.007, 0.011, 0.016, 0.024, 0.060, W0 - 0.014, W0 - 0.0036, W0 - 0.0015, W0 - 0.0004, W0].map((d) => d / W0), m = F.length, at = (i, j) => { const x = xs[i], z = outer(x) - (outer(x) - inner(x)) * F[j]; return [x, high(x, z), z]; };
  xs.forEach((_, i) => F.forEach((_, j) => { const p = at(i, j); P.push(...p); })); for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, c = a + m; I.push(a, a + 1, c, a + 1, c + 1, c); }
  const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); top.setIndex(I); top.computeVertexNormals();
  // the upright band: along the outside, round the end, back along the inside and across the front end. Lower down the end stands a little further back, like the sheet it covers
  const path = [...xs.map((_, i) => at(i, 0)), ...F.slice(1).map((_, j) => at(xs.length - 1, j + 1)), ...xs.slice(0, -1).map((_, i) => at(xs.length - 2 - i, m - 1)), ...F.slice(1).map((_, j) => at(0, m - 2 - j))], B = [], J = [], n = path.length;
  path.forEach(([x, y, z], i) => {
    const u = clamp((x0 - x) / (x0 - E(y1))), p = path[(i + n - 2) % (n - 1)], q = path[(i + 1) % (n - 1)], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, nx = (q[2] - p[2]) / l, nz = -(q[0] - p[0]) / l;      // outward; the last point is the first one again
    for (const h of [y, y0 + 0.0015, y0]) { const g = h === y0 && u < 0.85 && x < 1.39 ? 0.0010 : 0; B.push(x + (h === y ? 0 : E(h) - E(y1)) * u - nx * g, h, z - nz * g); } });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, c = a + 3; J.push(a, c, a + 1, a + 1, c, c + 1); }
  const band = new THREE.BufferGeometry(); band.setAttribute('position', new THREE.Float32BufferAttribute(B, 3)); band.setIndex(J); band.computeVertexNormals();
  const g = mergeGeometries([top, band]); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g;
}

// ---------------------------------------------------------------- tail lamp (6810 square on; 5683, 2824, 9458, 6070)
// Drawn on one surface: s = distance from x = -1.000 along the bed side (negative: rearward), round the corner and on across the rear face; y = height.
const LX = -1.000, LZ = 0.820, LR = 0.034, LY0 = 0.900, LY1 = 1.357;
const lampP = (s, y) => {
  const z = bedZ(XR + 0.05, Math.min(y, 1.345)) + 0.013, xb = lampX(y), l1 = LX - xb - LR, l2 = LR * Math.PI / 2, a = -s;
  if (a <= l1) return [LX - a, y, z]; if (a <= l1 + l2) { const t = (a - l1) / LR; return [xb + LR - Math.sin(t) * LR, y, z - LR + Math.cos(t) * LR]; } return [xb, y, z - LR - (a - l1 - l2)];
};
const SE = -(LX + 1.207 - LR + LR * Math.PI / 2 + (Z0 + 0.013 - LR - LZ));                          // s of its inner end
/** Where a point of the lamp lies in the picture of what is behind its lenses (mats.js tailInside): across from the inner end to the front, up from LENS.y0; below 0.09 the picture is plain white, for the lamps that share its material. */
export const LENS = { s0: SE, s1: 0, y0: 0.860, y1: LY1 };
const lensUV = (g, at) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) { const [s, y] = at(i, u); u.setXY(i, (s - LENS.s0) / (LENS.s1 - LENS.s0), (y - LENS.y0) / (LENS.y1 - LENS.y0)); } return g; }, flatPlace = (i, u) => [u.getX(i) / 2.5, u.getY(i) / 2.5];      // relief() writes the place on the flat, times 2.5
/** The lamp's parts as [geometry, what]: dark red body and the black seal round it, tail (upper lens), reverse (smoked), brake and turn (lower lens; its front bar), ribbed reflectors on the lenses. */
export function lampParts() {
  const lay = (P, r, h, { holes = [], ...o } = {}) => wrapOn(relief(fillet(P, r, 6), holes, typeof h === 'function' ? h : () => h, { cell: 0.027, k: 3, roll: 0.0035, skirt: 0, step: 0.016, fine: (s, y) => Math.abs(s + 0.20) < 0.047 || (o.domed && s > -0.20) || (o.rows && Math.abs(y - 1.205) < 0.024), ...o }), lampP), e = SE + 0.012;
  const dome = (s0, s1, y0, y1, h0, h) => (s, y) => { const u = clamp((s - s0) / (s1 - s0)) * 2 - 1, v = clamp((y - y0) / (y1 - y0)) * 2 - 1; return h0 + h * (1 - u * u * u * u) * (1 - v * v); };
  const lens = (...a) => lensUV(lay(...a), flatPlace);
  const JOG = [1.195, 1.200, 1.205];      // the 13 mm step below the upper lens: the same rows in the body and in the smoked part, so that neither comes through the other
  const ribs = (s0, s1, y0, n, pitch, h) => Array.from({ length: n }, (_, i) => { // low rounded bars
    const y = y0 + i * pitch, E = [[0, 0], [0.0008, 0.55], [0.0024, 0.9], [0.0042, 1]], ends = (a, b) => [...E.map(([d, f]) => [a + d, f]), ...E.map(([d, f]) => [b - d, f]).reverse()], S = ends(s0, s1), Y = ends(y, y + 0.0085).filter((_, k) => k !== 3), pos = [], idx = [], m = Y.length;
    for (const [u, f] of S) for (const [v, q] of Y) { const p = lampP(u, v), N = frameAt(lampP, u, v, 0.0015)[2], d = 0.0022 + (h - 0.0022) * f * q; pos.push(p[0] + N.x * d, p[1] + N.y * d, p[2] + N.z * d); }
    for (let k = 0; k + 1 < S.length; k++) for (let j = 0; j + 1 < m; j++) { const a = k * m + j, b = a + m; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return lensUV(g, (i) => [S[i / m | 0][0], Y[i % m][0]]); });
  const outline = (g) => [[SE + g, LY0 - g], [-0.017 + g, LY0 - g], [-0.017 + g, 1.116], [-0.003 + g, 1.196], [-0.003 + g, 1.306 + g * 0.4], [-0.062 + g * 0.4, LY1 + g], [SE + g, LY1 + g]], R = [0.012, 0.012, 0.05, 0.05, 0.030, 0.030, 0.012];
  const sealPath = dense(fillet(outline(0.005), R, 6), 0.014, true);
  const out = [[lay(outline(0), R, 0, { roll: 0.0095, skirt: -0.052, rows: [[...JOG, 1.210, 1.215]], holes: [fillet([[e + 0.012, 1.125], [-0.074, 1.125], [-0.060, 1.199], [e + 0.012, 1.199]].reverse(), 0.004, 3)] }), 'body'], [ribbon(sealPath, (i) => { const [s, y] = sealPath[i], w = y > 1.350 ? 0.0025 + 0.0095 * clamp((s + 0.095) / 0.045) : 0.012; return [[0, -0.030], [0, -0.0115], [0.001, -0.0105], [w, -0.0105]]; }, lampP, true), 'seal']];      // the seal: a dark line round the lamp; along the upper edge, where the sheet turns away behind it, only a lip
  out.push([lens([[e, 1.221], [-0.043, 1.221], [-0.043, 1.297], [-0.082, 1.334], [e, 1.334]], [0.006, 0.006, 0.010, 0.012, 0.006], dome(e, -0.043, 1.221, 1.334, 0.0030, 0.0030), { domed: true }), 'tail']);
  for (const g of ribs(-0.134, -0.080, 1.232, 6, 0.0135, 0.0078)) out.push([g, 'tail']);
  out.push([lay([[e, 1.113], [-0.064, 1.113], [-0.046, 1.211], [e, 1.211]], [0.004, 0.008, 0.008, 0.004], 0.0024, { roll: 0.0020, k: 4, rows: [JOG] }), 'reverse']);      // the body is open behind it: a fifth of a millimetre apart was less than the two grids differ on the curves, and red broke through
  out.push([lens([[e, 0.914], [-0.089, 0.914], [-0.089, 1.102], [e, 1.102]], [0.006, 0.004, 0.004, 0.006], dome(e, -0.089, 0.914, 1.102, 0.0030, 0.0028), { domed: true }), 'brake']);
  out.push([lens([[-0.085, 0.914], [-0.051, 0.914], [-0.051, 1.102], [-0.085, 1.102]], [0.004, 0.006, 0.008, 0.004], (s) => 0.0030 + 0.0030 * (1 - Math.min(1, Math.abs(s + 0.068) / 0.017) ** 2)), 'turn']);
  for (const g of ribs(-0.128, -0.094, 1.056, 4, 0.0108, 0.0078)) out.push([g, 'brake']);
  { // black housing behind the lenses: closes the lamp toward the bed (seen when the camper is off)
    const Y = [LY0 + 0.004, 0.96, 1.02, 1.08, 1.196, 1.216, LY1 - 0.006], B = Y.map((y) => lampP(SE, y)[0] + 0.003), sh = new THREE.ShapeGeometry(new THREE.Shape([...Y.map((y, i) => new THREE.Vector2(B[i], y)), new THREE.Vector2(LX - 0.012, LY1 - 0.006), new THREE.Vector2(LX - 0.012, LY0 + 0.004)])); sh.translate(0, 0, LZ + 0.008); out.push([sh, 'inner']); }
  { // and a dark shelf just under its upper edge: above it the sheet turns the corner more widely than the lamp, and one would look down into it
    const O = [[-1.012, 0.829], [-1.012, 0.980], [-1.052, 0.980], ...span(-0.066, SE + 0.004, 14).map((s) => { const p = lampP(s, 1.345), q = frameAt(lampP, s, 1.345, 0.0015)[2]; return [p[0] - q.x * 0.011, p[2] - q.z * 0.011]; }), [lampP(SE, 1.345)[0] + 0.010, 0.829]];
    out.push([new THREE.ShapeGeometry(new THREE.Shape(O.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, 1.3588, 0), 'shelf']); }
  out.push([lay([[-0.128, 0.926], [-0.094, 0.926], [-0.094, 1.050], [-0.128, 1.050]], 0.004, 0.0066, { roll: 0.0012, skirt: 0.002 }), 'body']);
  return out;
}
