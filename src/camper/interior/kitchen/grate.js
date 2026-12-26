// The one-piece cast grate of the Furrion cooktop, laid out from close-ups 3100 and 3099 rectified to plan (both camera poses solved
// together, 0.4 mm rms): 478 × 370 mm, seven rows by nine columns of openings, eight fingers over every burner. Millimetres: x from the
// centre line, d from the back edge. The two halves are mirror images.
import { made } from '../../../core/made.js';
import * as THREE from 'three';
import { outline, Solid, rolled, rect, normalTexture, grain } from './outline.js';

const W = 478, D = 370, R = 7, RS = 8.8;                                   // corner radius of the openings; the side slots end almost round
const SLOT = [209.9, 228.9], C1 = [160, 199.5], C2 = [93.3, 149.2], C3 = [43.3, 81.5], MID = 30.8, MIDF = 32.7;   // columns, |x|
const ROW = [[9.3, 50], [60.5, 106.1], [116.4, 145.8], [158.4, 214.1], [224.3, 270.8], [281.1, 320.1], [330, 358.5]];
const STEP = [168, 231.6], DROP = 3.6, RAMP = 5;                            // the side bars' lower stretch (3100): from, to, how much lower, length of the slopes
const F = 5.3, EDGE = 2.8, DEEP = 11;                                       // half width of a finger, rolled top edge, depth of the bars
export const WELLS = { rear: { x: 120.3, d: 85.7 }, front: { x: 0, d: 249.2 } };
export const GRATE = { W: W / 1000, D: D / 1000 };

/** Outline of one finger: from the wall line at a over the bend b (or straight) to the tip centre t, in walking direction w along the wall. */
function finger(a, b, t, w) {
  const dir = (p, q) => { const x = q[0] - p[0], z = q[1] - p[1], l = Math.hypot(x, z); return [x / l, z / l]; }, d1 = dir(a, b || t), d2 = b ? dir(b, t) : d1;
  const m = (d) => { const k = d[0] * w[1] - d[1] * w[0] > 0 ? 1 : -1; return [-d[1] * k, d[0] * k]; }, m1 = m(d1), m2 = m(d2), side = (s) => {                // m: across the finger, along w
    const x = a[0] + s * F * m1[0], z = a[1] + s * F * m1[1], l = w[0] ? (a[1] - z) / d1[1] : (a[0] - x) / d1[0], k = F / (1 + m1[0] * m2[0] + m1[1] * m2[1]);
    const v = [[x + d1[0] * l, z + d1[1] * l, 6.6]]; if (b) v.push([b[0] + s * k * (m1[0] + m2[0]), b[1] + s * k * (m1[1] + m2[1]), 9]); v.push([t[0] + d2[0] * F + s * F * m2[0], t[1] + d2[1] * F + s * F * m2[1], F * 0.98]); return v; };
  return [...side(-1), ...side(1).reverse()];
}
/** A burner opening: rectangle x0…x1 × z0…z1 with two fingers on every side, given for the back/left ones as [root, bend, tip] offsets from the burner. */
function well(c, x0, z0, x1, z1, g) {
  const X = (s, o) => c.x + s * o, top = (s) => finger([X(s, g.t[0]), z0], g.t[1] && [X(s, g.t[0]), c.d - g.t[1]], [X(s, 24.3), c.d - 40.6], [1, 0]), bot = (s) => finger([X(s, g.b[0]), z1], g.b[1] && [X(s, g.b[2] || g.b[0]), c.d + g.b[1]], [X(s, 24.3), c.d + 40.8], [-1, 0]);
  const sideF = (s, k) => finger([s < 0 ? x0 : x1, c.d + k * g.s[k < 0 ? 0 : 1]], [X(s, s * c.x < 0 ? 58 : 61.5), c.d + k * g.s[k < 0 ? 0 : 1]], [X(s, 43), c.d + k * (k < 0 ? 21 : 19.3)], [0, s]);
  return [[x0, z0, R], ...top(-1), ...top(1), [x1, z0, R], ...sideF(1, -1), ...sideF(1, 1), [x1, z1, R], ...bot(1), ...bot(-1), [x0, z1, R], ...sideF(-1, 1), ...sideF(-1, -1)];
}
/** whole: with the side bars drawn through, for everything that is painted along the edges */
function openings(whole = false) {
  const H = [], both = (p) => { H.push(p, p.map(([x, z, r]) => [-x, z, r]).reverse()); }, box = (c, r, k = R) => both(rect(c[0], ROW[r][0], c[1], ROW[r][1], k)), mid = (h, z0, z1) => H.push(rect(-h, z0, h, z1, R));
  for (const r of [0, 1, 2, 5, 6]) box(SLOT, r, RS); for (const r of [5, 6]) box(C1, r); for (const r of [3, 4, 5, 6]) box(C2, r); box(C3, 6);
  mid(MID, ROW[0][0], 68.7); mid(MID, 79.4, ROW[1][1]); mid(MID, ...ROW[2]); mid(MIDF, ...ROW[6]);
  both(well(WELLS.rear, C3[0], ROW[0][0], C1[1], ROW[2][1], { t: [33.6, 59], b: [36.8, 0], s: [30.5, 25.5] }));
  H.push(well(WELLS.front, -C3[1], ROW[3][0], C3[1], ROW[5][1], { t: [37, 62], b: [37.2, 61.5], s: [29.9, 26.8] }));
  // rows 4 and 5 beside the front burner are one opening; the bar between them and the side slot is stepped down there for the hinge of the glass cover
  const [a, b] = SLOT, [c, d] = C1, z0 = ROW[3][0], z1 = ROW[4][1], s0 = STEP[0], s1 = STEP[1], q = 3.1;
  if (whole) { both(rect(c, z0, d, z1, R)); both(rect(a, z0, b, z1, RS)); return H; }
  both([[c, z0, R], [d, z0, R], [d, s0, q], [a, s0, q], [a, z0, RS], [b, z0, RS], [b, z1, RS], [a, z1, RS], [a, s1, q], [d, s1, q], [d, z1, R], [c, z1, R]]);
  return H;
}

/** The lower stretch of a side bar: the same bar, as wide and as round as the rest, that slopes down, runs on lower and comes up again (3100; owner, 724). Both ends reach into the bar they continue, a hair higher, and cover its cut. */
function lowBar(S, x, w) {
  const [a, b] = STEP, e = 3.4, soft = (t) => t * t * (3 - 2 * t), h = (d) => 0.03 - (DROP + 0.03) * Math.min(soft(Math.min(1, Math.max(0, (d - a) / RAMP))), soft(Math.min(1, Math.max(0, (b - d) / RAMP)))), D0 = [a - e, a]; for (let i = 1; i <= 8; i++) D0.push(a + RAMP * i / 8); for (let i = 0; i <= 8; i++) D0.push(b - RAMP + RAMP * i / 8); D0.push(b + e);
  const half = rolled(-DEEP, 0, EDGE, 0.5).map(([o, y, c, v]) => [w - o, y, c, v]), sec = [...half, ...half.map(([o, y, c, v]) => [-o, y, -c, v]).reverse()];                                  // from the foot of one side over the top to the other's
  const row = (d) => { const m = (h(d + 0.2) - h(d - 0.2)) / 0.4; return sec.map(([o, y, c, v]) => { const l = Math.hypot(1, v * m); return { p: [x + o, y > -EDGE - 0.01 ? y + h(d) : y, d - D / 2], n: [c / l, v / l, -v * m / l] }; }); };
  const uv = S.uv; S.uv = (px, y, z) => uv(px, Math.min(0, y - h(z + D / 2)), z);                                                  // painted like the bar it continues, whatever its height
  for (let i = 0; i + 1 < D0.length; i++) { const A = row(D0[i]), B = row(D0[i + 1]); for (let j = 0; j + 1 < sec.length; j++) { const [p, q, r, t] = [A[j], A[j + 1], B[j + 1], B[j]]; S.tri(p.p, q.p, r.p, p.n, q.n, r.n); S.tri(p.p, r.p, t.p, p.n, r.n, t.n); }
    const N = [0, -1, 0], u = A[0].p, v = A[A.length - 1].p, y = B[B.length - 1].p, z = B[0].p; S.tri(u, v, y, N, N, N); S.tri(u, y, z, N, N, N); }
  S.uv = uv;
}

/** Lies flat: top at y = 0, x across, z from the back edge (−D/2) to the front. */
export function grateGeometry(...a) { return made('grate.grateGeometry', grateGeometryNow, a); }
function grateGeometryNow() {
  const S = new Solid((x, y, z) => [(x + y * 0.8) / W + 0.5, (z + y * 0.8) / D + 0.5]), at = (p) => outline(p.map(([x, d, r]) => [x, d - D / 2, r]));
  const O = at(rect(-W / 2, 0, W / 2, D, 5)), H = openings().map(at);
  S.wall(O, rolled(-DEEP, 0, EDGE), false); for (const h of H) S.wall(h, rolled(-DEEP, 0, EDGE, 0.5), true);
  S.face(O, H, EDGE, 0); { const B = H.map((h) => h.map((q) => [q[0] + q[2] * 0.5, q[1] + q[3] * 0.5, q[2], q[3]])); S.face(O, B, 0, -DEEP, -1); }
  for (const s of [-1, 1]) {
    const x = s * (SLOT[0] + C1[1]) / 2; lowBar(S, x, (SLOT[0] - C1[1]) / 2 + 0.02);
    for (const d of [5.2, D - 6]) { const f = at(rect(x - 5, d - 3.4, x + 5, d + 3.4, 2)); S.wall(f, rolled(-49.6, -DEEP + 1, 0.5), false); }                                                            // feet on the pan
  }
  const plate = (pts, d, t) => { const sh = new THREE.Shape(outline(pts).map((q) => new THREE.Vector2(q[0], q[1]))), g = new THREE.ExtrudeGeometry(sh, { depth: t - 1.6, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelOffset: -0.8, bevelSegments: 2 }); g.translate(0, 0, d - D / 2 - t + 0.8); S.add(g, (x, y) => [x / W + 0.5, (68.5 + y) / D]); };   // painted from the empty middle of an opening: no edges in it
  plate([[-14.5, -9.5, 0.9], [-10.4, -49.6, 1.2], [10.4, -49.6, 1.2], [14.5, -9.5, 0.9]], 157.6, 6);      // middle foot under the long bar (3100)
  plate([[-10, -9.5, 0.9], [-10, -24, 3], [10, -24, 3], [10, -9.5, 0.9]], 78.6, 5);                        // short lug under the bar behind it
  const g = S.geometry(), N = g.attributes.normal, T = new Float32Array(N.count * 4);                       // fixed grain direction: the thin triangles of the flat top would otherwise each work out their own
  for (let i = 0; i < N.count; i++) { const n = [N.getX(i), N.getY(i), N.getZ(i)], a = Math.abs(n[0]) > 0.8 ? 2 : 0, t = n.map((v) => -v * n[a]); t[a] += 1; const l = Math.hypot(...t); T.set([t[0] / l, t[1] / l, t[2] / l, -1], i * 4); }
  g.setAttribute('tangent', new THREE.BufferAttribute(T, 4)); g.scale(0.001, 0.001, 0.001); return g;
}

/** How much of the room the pan sees through the grate, as a soft picture over W × D (reflections and bounce light are dimmed by it). */
export function openness() {
  const c = document.createElement('canvas'), w = 72, h = 56; c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff';
  for (const p of openings()) { g.beginPath(); outline(p).forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] / W + 0.5) * w, q[1] / D * h)); g.fill(); }
  const d = g.getImageData(0, 0, w, h); let a = Float32Array.from({ length: w * h }, (_, i) => d.data[i * 4] / 255);
  for (let k = 0; k < 2; k++) { const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const X = x + u, Y = y + v; if (X >= 0 && Y >= 0 && X < w && Y < h) s += a[Y * w + X]; } o[y * w + x] = s / 9; } a = o; }
  a.forEach((v, i) => { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255 * (0.07 + 0.36 * v); }); g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = false; return t;
}

/** Satin black cast iron: sandy skin, soft highlights (7879), bars and front fingers polished lighter by pans (3100). */
export function castIron() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 792; const g = c.getContext('2d'), k = 1024 / W; let s = 11; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, c.width, c.height);
  const worn = (x0, d0, x1, d1, n, a, rgb = '235,233,230') => { const L = Math.hypot(x1 - x0, d1 - d0), ux = (x1 - x0) / L, uz = (d1 - d0) / L; for (let i = 0; i < n; i++) { const t = rnd() * L, o = (rnd() + rnd() - 1) * 4.2, l = 0.6 + rnd() * rnd() * 7, x = (x0 + ux * t - uz * o + W / 2) * k, y = (d0 + uz * t + ux * o) * k; g.strokeStyle = `rgba(${rgb},${a * (0.3 + 0.7 * rnd())})`; g.lineWidth = 0.6 + rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + ux * l * k, y + uz * l * k); g.stroke(); } };
  worn(-75, 152, 75, 152, 420, 0.2); worn(-28, 153, 30, 153, 220, 0.28); for (const m of [-1, 1]) { worn(m * 37, 60, m * 37, 187, 260, 0.2); worn(m * 37, 187, m * 25, 208, 150, 0.35); worn(m * 87, 165, m * 87, 340, 260, 0.16); worn(m * 60, 276, m * 120, 276, 110, 0.16); worn(m * 60, 219, m * 130, 219, 130, 0.16); worn(m * 37, 311, m * 37, 366, 80, 0.16); }
  worn(24, 291, 34, 306, 60, 0.4, '214,186,160'); worn(44, 269, 62, 275, 50, 0.4, '214,186,160'); worn(-26, 293, -34, 306, 34, 0.3, '214,186,160');                        // burnt-on spots at the front fingers
  const edges = (g, k, o) => { for (const p of openings(true)) { g.beginPath(); outline(p).forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] + q[2] * o + W / 2) * k, (q[1] + q[3] * o) * k)); g.closePath(); g.stroke(); } };
  g.lineWidth = 1.5 * k; g.strokeStyle = 'rgba(235,235,232,0.42)'; edges(g, k, 1.5);                                                                                      // rolled edges are rubbed a little lighter
  const e = document.createElement('canvas'); e.width = 512; e.height = 396; const h = e.getContext('2d'), j = 512 / W; h.fillStyle = '#626262'; h.fillRect(0, 0, 512, 396); h.strokeStyle = '#dcdcdc'; h.lineWidth = 1.8 * j; edges(h, j, 1.3);   // the black flats hardly mirror the room, the rolled edges do
  const ao = new THREE.CanvasTexture(e); ao.flipY = false; ao.anisotropy = 8;
  const map = new THREE.CanvasTexture(c); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const N = 256, a = grain(N, 1), b = grain(N, 5, 23), n = normalTexture(a.map((v, i) => v + b[i] * 0.15), N, 0.36, true); n.repeat.set(W / 44, D / 44);
  return new THREE.MeshPhysicalMaterial({ name: 'castGrate', map, aoMap: ao, normalMap: n, normalScale: new THREE.Vector2(0.5, 0.5), color: 0x3d3c3a, roughness: 0.38, specularIntensity: 1, clearcoat: 0.45, clearcoatRoughness: 0.24 });
}
