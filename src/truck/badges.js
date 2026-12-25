// Badges and trim with lettering, all real relief traced from photos: fender vent with F-350 and LARIAT (9458 square-on,
// 0230, 2772, 1957, 6271), 6.7L POWER STROKE TURBO DIESEL on the front doors (5484 rectified, 9458), FX4 OFF ROAD on the
// bed side (5683, 9458, 6810). Every part returns [geometry, material, name] laid onto a body surface P(x, y) → [x, y, z]
// in right-side convention; `flip` = left side, where lettering has to run the other way along x.
import { made } from '../core/made.js';
import * as THREE from 'three';
import { mergeGeometries } from '../core/geomfast.js';
import { TM } from './mats.js';
import { D } from './dims.js';
import { relief, fillet, dense, lerp, ss, wrapOn, gridOn, frameAt } from './sculpt.js';

// ---------------------------------------------------------------- letters
/** Squared block letters with cut corners: outline and holes in a box w × h, vertical strokes s, horizontal strokes t, corner c. */
function glyph(ch, w, h, s, t, c) {
  const m = (h - t) / 2, M = (h + t) / 2, box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], G = {
    A: [[[0, 0], [s, 0], [s, h * 0.27], [w - s, h * 0.27], [w - s, 0], [w, 0], [w, h - c], [w - c, h], [c, h], [0, h - c]], [box(s, h * 0.27 + t, w - s, h - t)]],
    B: [[[0, 0], [w - c, 0], [w, c], [w, m - c * 0.2 + t * 0.2], [w - c * 0.6, h / 2], [w, M + c * 0.2 - t * 0.2], [w, h - c], [w - c, h], [0, h]], [box(s, t, w - s, m), box(s, M, w - s, h - t)]],
    D: [[[0, 0], [w - c, 0], [w, c], [w, h - c], [w - c, h], [0, h]], [box(s, t, w - s, h - t)]],
    E: [[[0, 0], [w, 0], [w, t], [s, t], [s, m], [w * 0.93, m], [w * 0.93, M], [s, M], [s, h - t], [w, h - t], [w, h], [0, h]], []],
    F: [[[0, 0], [s, 0], [s, h * 0.36], [w * 0.93, h * 0.36], [w * 0.93, h * 0.36 + t], [s, h * 0.36 + t], [s, h - t], [w, h - t], [w, h], [0, h]], []],
    I: [box(0, 0, s, h), []],
    K: [[[0, 0], [s, 0], [s, h * 0.36], [s + w * 0.12, h * 0.46], [w - s * 1.15, 0], [w, 0], [w * 0.60, h * 0.55], [w * 0.98, h], [w - s * 1.15, h], [s, h * 0.60], [s, h], [0, h]], []],
    L: [[[0, 0], [w, 0], [w, t], [s, t], [s, h], [0, h]], []],
    O: [[[c, 0], [w - c, 0], [w, c], [w, h - c], [w - c, h], [c, h], [0, h - c], [0, c]], [box(s, t, w - s, h - t)]],
    P: [[[0, 0], [s, 0], [s, h * 0.34], [w - c, h * 0.34], [w, h * 0.34 + c], [w, h - c], [w - c, h], [0, h]], [box(s, h * 0.34 + t, w - s, h - t)]],
    R: [[[0, 0], [s, 0], [s, h * 0.34], [w * 0.52, h * 0.34], [w - s * 1.1, 0], [w, 0], [w * 0.86, h * 0.34], [w, h * 0.34 + c], [w, h - c], [w - c, h], [0, h]], [box(s, h * 0.34 + t, w - s, h - t)]],
    S: [[[0, 0], [w - c, 0], [w, c], [w, M - c], [w - c, M], [s, M], [s, h - t], [w, h - t], [w, h], [c, h], [0, h - c], [0, m + c], [c, m], [w - s, m], [w - s, t], [0, t]], []],
    T: [[[(w - s) / 2, 0], [(w + s) / 2, 0], [(w + s) / 2, h - t], [w, h - t], [w, h], [0, h], [0, h - t], [(w - s) / 2, h - t]], []],
    U: [[[c, 0], [w - c, 0], [w, c], [w, h], [w - s, h], [w - s, t], [s, t], [s, h], [0, h], [0, c]], []],
    W: [[[w * 0.15, 0], [w * 0.40, 0], [w * 0.50, h * 0.52], [w * 0.60, 0], [w * 0.85, 0], [w, h], [w - s, h], [w * 0.735, h * 0.34], [w * 0.60, h], [w * 0.40, h], [w * 0.265, h * 0.34], [s, h], [0, h]], []],
    3: [[[0, 0], [w - c, 0], [w, c], [w, h / 2 - t * 0.28], [w - c * 0.45, h / 2], [w, h / 2 + t * 0.28], [w, h - c], [w - c, h], [c * 0.8, h], [0, h - c * 0.8], [0, h - t], [w - s, h - t], [w - s, M], [w * 0.14, M], [w * 0.14, m], [w - s, m], [w - s, t], [0, t]], []],
    5: [[[0, 0], [w - c, 0], [w, c], [w, M - c], [w - c, M], [s, M], [s, h - t], [w, h - t], [w, h], [0, h], [0, m], [w - s, m], [w - s, t], [0, t]], []],
  };
  G[0] = G.O; return G[ch];
}
/** Text as polygon sets; widths per letter (default w). Returns [{ outer, holes }] with x from 0. */
function line(text, w, h, s, t, c, gap, widths = {}) {
  let x = 0; const out = []; for (const ch of text) { if (ch === ' ') { x += widths[' '] ?? w * 0.45; continue; } const cw = widths[ch] ?? (ch === 'I' ? s : w), [o, H] = glyph(ch, cw, h, s, t, c), mv = (P) => P.map(([a, b]) => [a + x, b]); out.push({ outer: mv(o), holes: H.map(mv) }); x += cw + gap; }
  out.width = x - gap; return out;
}
/** Closed polygon moved outward by d (mitred, sharp tips limited). */
function grow(P, d) {
  let A = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; }); const sg = A > 0 ? 1 : -1, n = P.length;
  return P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], N = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [sg * (v[1] - u[1]) / l, -sg * (v[0] - u[0]) / l]; }, u = N(a, p), v = N(p, b), k = Math.max(0.55, 1 + u[0] * v[0] + u[1] * v[1]); return [p[0] + (u[0] + v[0]) * d / k, p[1] + (u[1] + v[1]) * d / k]; });
}

/** Raised piece: flat top at height h with a small rolled edge, walls down to `base`. */
export const raised = (P, outer, holes, h, { roll = 0.0006, base = 0, cell = 0.008, k = 2 } = {}) => wrapOn(relief(outer, holes, () => h, { cell, k, roll, skirt: base, holeSkirt: base, step: 0.02 }), P);
/** Split every triangle edge longer than `max` at its middle until none is left: neighbours split alike, so no gaps. */
function finer(pts, tris, max) {
  for (let pass = 0; pass < 12; pass++) {
    const mid = new Map(), cut = (a, b) => { const p = pts[a], q = pts[b]; if (Math.hypot(p.x - q.x, p.y - q.y) <= max) return -1; const k = a < b ? a * 1e6 + b : b * 1e6 + a; let m = mid.get(k); if (m === undefined) { m = pts.length; pts.push(new THREE.Vector2((p.x + q.x) / 2, (p.y + q.y) / 2)); mid.set(k, m); } return m; }, out = [];
    for (const [a, b, c] of tris) {
      const m = [cut(a, b), cut(b, c), cut(c, a)], n = m.filter((v) => v >= 0).length;
      if (!n) out.push([a, b, c]); else if (n === 3) out.push([a, m[0], m[2]], [m[0], b, m[1]], [m[2], m[1], c], [m[0], m[1], m[2]]);
      else { let [p, q, r] = [a, b, c], [x, y, z] = m; while (n === 1 ? x < 0 : z >= 0) [p, q, r, x, y, z] = [q, r, p, y, z, x]; if (n === 1) out.push([p, x, r], [x, q, r]); else out.push([x, q, y], [p, x, y], [p, y, r]); }
    }
    tris = out; if (!mid.size) break;
  }
  return tris;
}
/** Paper-thin piece (printed film, small lettering, flat faces): triangulated outline, no edges. */
function film(...a) { return made('badges.film', filmNow, a); }
function filmNow(P, polys, h) {
  const pos = [], nor = [], idx = [];
  for (const { outer, holes = [] } of polys) {
    const v2 = (L) => dense(L, 0.010, true).map(([x, y]) => new THREE.Vector2(x, y)),   // short edges: the film follows the body's curve
       o = v2(outer), H = holes.map(v2); if (THREE.ShapeUtils.isClockWise(o)) o.reverse(); H.forEach((q) => { if (!THREE.ShapeUtils.isClockWise(q)) q.reverse(); });
    const base = pos.length / 3, V = [o, ...H].flat(), tris = finer(V, THREE.ShapeUtils.triangulateShape(o, H), 0.0125);   // points inside too: long triangles would cut straight through the curve
    for (const p of V) { const q = P(p.x, p.y), N = frameAt(P, p.x, p.y, 0.002)[2]; pos.push(q[0] + N.x * h, q[1] + N.y * h, q[2] + N.z * h); nor.push(N.x, N.y, N.z); }
    for (const t of tris) idx.push(...t.map((i) => base + i));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
}

/** Flat piece with upright walls and sharp edges: no rolled rim that could fold up in its corners. */
function cutout(P, outer, holes, h, base) {
  const f = film(P, [{ outer, holes }], h), pos = [], nor = [], idx = []; let A = 0; outer.forEach((p, i) => { const q = outer[(i + 1) % outer.length]; A += p[0] * q[1] - q[0] * p[1]; });
  for (const [L, sg] of [[outer, 1], ...holes.map((q) => [q, -1])]) { let B = 0; L.forEach((p, i) => { const q = L[(i + 1) % L.length]; B += p[0] * q[1] - q[0] * p[1]; }); const D = dense(L, 0.010, true), k = (B > 0 ? 1 : -1) * sg;
    D.forEach((p, i) => { const q = D[(i + 1) % D.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = k * (q[1] - p[1]) / l, ny = -k * (q[0] - p[0]) / l, b0 = pos.length / 3; for (const [x, y] of [p, q]) { const c = P(x, y), [S, T, N] = frameAt(P, x, y, 0.002); for (const d of [base, h]) { pos.push(c[0] + N.x * d, c[1] + N.y * d, c[2] + N.z * d); nor.push(S.x * nx + T.x * ny, S.y * nx + T.y * ny, S.z * nx + T.z * ny); } } idx.push(...(k > 0 ? [b0, b0 + 2, b0 + 1, b0 + 1, b0 + 2, b0 + 3] : [b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2])); }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return mergeGeometries([f, g]);
}

// ------------------------------------------------------------ fender vent
// Coordinates: x forward from the front door's shut line, y world height. Traced on 9458 (square-on), detail from 0230 and 6271.
const VX = D.fenderRearX - 0.0015;
const VENT = fillet([[0.0015, 0.8160], [0.0480, 0.8160], [0.1345, 0.9850], [0.1345, 1.1500], [0.1310, 1.3620], [0.0015, 1.3635]], [0.001, 0.010, 0.07, 0, 0.044, 0.001], 9);
const PLATE = [[0.0035, 0.8240], [0.0388, 0.8240], [0.0475, 0.9450], [0.0535, 1.0360], [0.0922, 1.1070], [0.0918, 1.3020], [0.0035, 1.3030]];   // chrome: narrow foot, step, wide head for the figures
const PLATE_R = [0, 0.0015, 0, 0.026, 0.018, 0.019, 0];
const plateEdge = fillet(PLATE, PLATE_R, 8, false);
const xOn = (L, y, pick) => { let b = null; for (let i = 0; i < L.length; i++) { const p = L[i], q = L[(i + 1) % L.length]; if ((p[1] <= y) !== (q[1] <= y)) { const x = p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]); b = b === null ? x : pick(b, x); } } return b ?? 0; };
const plateX = (y) => xOn(plateEdge, y, Math.max), ventX = (y) => xOn(VENT, y, Math.max);
const SLOTS = [[1.285, 1.257], [1.248, 1.219], [1.186, 1.158], [1.151, 1.104], [1.097, 1.053], [1.046, 1.011], [0.977, 0.953], [0.946, 0.907], [0.898, 0.872]];   // two, four and three openings between solid bridges
/** Where the fender's skin has to be cut away behind the vent (x forward of the shut line). */
export const ventOpening = (x, y) => { const u = x - VX; return y < 1.292 && y > 0.850 && u > plateX(y) - 0.013 && u < ventX(y) - 0.0035; };

export function fenderVent(P0, flip) {
  const P = (u, y) => P0(VX + u, y), out = [], add = (g, m, n) => out.push([g, m, n]);
  const seg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
  const outer = VENT.filter((p) => p[0] > 0.004), rim = (x, y) => { let d = 1; const p = [x, y]; for (let i = 1; i < outer.length; i++) { const a = outer[i - 1], b = outer[i], m = d * 1.000001; if ((x < a[0] - m && x < b[0] - m) || (x > a[0] + m && x > b[0] + m) || (y < a[1] - m && y < b[1] - m) || (y > a[1] + m && y > b[1] + m)) continue; d = Math.min(d, seg(p, a, b)); } return d; };
  const slot = ([y1, y0]) => { const Y = [0, 1, 2, 3, 4].map((i) => lerp(y0, y1, i / 4)), a = Y.map((y) => [plateX(y) + 0.0092, y]), b = Y.map((y) => [ventX(y) - 0.0125, y]).reverse(); return [...a, ...b]; };
  const round = (L) => fillet(L, L.map((_, i) => (i % 5 === 0 || i % 5 === 4 ? 0.0032 : 0)), 5);
  add(wrapOn(relief(grow(VENT, 0.0022).map(([x, y]) => [Math.max(0.0021, x), y]), [grow(VENT, -0.0040)], () => 0.0012, { cell: 0.02, roll: 0.0006, skirt: -0.010 }), P), TM.blackOut(), 'fenderVentGasket');
  // moulded frame: bevelled rim along the front, flat field (let in 4 mm under the plate), a bridge between the openings
  add(wrapOn(relief(VENT, SLOTS.map((s) => round(slot(s))), (x, y) => 0.0038 + 0.0046 * (1 - (1 - Math.min(1, rim(x, y) / 0.0110)) ** 2) - 0.0045 * ss(0.0025, 0.0070, Math.min(plateX(y) - x, y - 0.8240, 1.3030 - y)), { cell: 0.009, k: 3, roll: 0.0024, skirt: 0, holeSkirt: -0.017, step: 0.010 }), P), TM.charcoal(), 'fenderVent');
  // behind each opening: an upright divider in the middle, 3 mm louvres every 8 mm ahead of it, behind it a smooth floor climbing rearward (0230)
  for (const s of SLOTS) {
    const y0 = s[1] - 0.001, y1 = s[0] + 0.001, X = (a, y) => lerp(plateX(y) + 0.0082, ventX(y) - 0.0115, a), Q = (h) => (a, b) => { const y = lerp(y0, y1, b), x = X(a, y), p = P(x, y), N = frameAt(P, x, y, 0.002)[2], d = h(a, y); return [p[0] + N.x * d, p[1] + N.y * d, p[2] + N.z * d]; };
    add(gridOn((a, b) => Q((t) => lerp(-0.0010, -0.0160, t / 0.44))(a * 0.44, b), 4, 6), TM.charcoal(), 'fenderVentRamp');
    add(gridOn((a, b) => Q(() => -0.0165)(0.44 + a * 0.56, b), 2, 2), TM.blackOut(), 'fenderVentBack');
    const bar = (a0, a1, ya, yb, top, slope) => { const c = [[a0, ya], [a1, ya], [a1, yb], [a0, yb]], at = (a, y, d) => { const x = X(a, y), p = P(x, y), N = frameAt(P, x, y, 0.002)[2]; return [p[0] + N.x * d, p[1] + N.y * d, p[2] + N.z * d]; }, f = c.map(([a, y], i) => at(a, y, top - (i < 2 ? slope : 0))), k = c.map(([a, y]) => at(a, y, -0.0165)), pos = [], quad = (A, B, C, D) => pos.push(...A, ...B, ...C, ...A, ...C, ...D);
      quad(f[1], f[0], f[3], f[2]); quad(k[0], k[1], f[1], f[0]); quad(f[3], f[2], k[2], k[3]); quad(f[1], k[1], k[2], f[2]); quad(k[0], f[0], f[3], k[3]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); add(g, TM.charcoal(), 'fenderVentLouvre'); };
    bar(0.42, 0.42 + 0.0026 / Math.max(0.02, ventX(y0) - plateX(y0) - 0.02), y0, y1, -0.0045, 0);
    const n = Math.max(2, Math.round((y1 - y0) / 0.0080)), dy = (y1 - y0) / n; for (let i = 0; i < n; i++) { const m = y0 + dy * (i + 0.5); bar(0.46, 1, m - 0.0015, m + 0.0015, -0.0060, 0.0030); }
  }
  // chrome plate: flat face, broad bevel round its free edges
  const E = plateEdge.slice(1).reduce((o, p) => (o.push(p), o), [[0.0035, 0.8240]]), L = dense(E, 0.004), inn = L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [Math.max(0.0035, p[0] - (b[1] - a[1]) / l * 0.0085), p[1] + (b[0] - a[0]) / l * 0.0085]; });
  { const far = (p) => Math.min(...L.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))); let last = null; inn.forEach((p, i) => { if (p[0] > 0.0036 && far(p) < 0.0081) inn[i] = last || p; else last = p; }); }      // no folds where the edge turns in less than the bevel's width
  const H0 = 0.0086, H1 = 0.0122;
  add(film(P, [{ outer: inn.filter((p, i) => !i || p !== inn[i - 1]) }], H1), TM.badgeChrome(), 'fenderPlate');   // same edge points as the bevel: no seam
  { const pos = [], idx = [], lay = [[L, 0.0040], [L, H0], [L, H0], [inn, H1]]; for (const [Q, h] of lay) for (const p of Q) { const q = P(p[0], p[1]), N = frameAt(P, p[0], p[1], 0.002)[2]; pos.push(q[0] + N.x * h, q[1] + N.y * h, q[2] + N.z * h); } const n = L.length;
    for (const r of [0, 2]) for (let i = 0; i < n - 1; i++) { const a = r * n + i, b = a + n; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); add(g, TM.badgeChrome(), 'fenderPlateBevel'); }
  // F 3 5 0 stacked down the plate, upright and wide
  const turn = (poly, u0, w) => poly.map(([x, y]) => [flip ? u0 + w - x : u0 + x, y]), W = 0.0573, HH = 0.0376;
  [['F', 1.2920], ['3', 1.2470], ['5', 1.2045], ['0', 1.1605]].forEach(([ch, top]) => { const [o, hs] = glyph(ch, W, HH, 0.0155, 0.0086, 0.0068), at = (q) => turn(q, 0.0135, W).map(([x, y]) => [x, y + top - HH]); add(raised(P, at(o), hs.map(at), H1 + 0.0036, { roll: 0.0009, base: H1 - 0.001, cell: 0.007, k: 2 }), TM.figureBlack(), 'fenderF350'); });
  // LARIAT in chrome on a gloss black band
  add(raised(P, [[0.0035, 1.3065], [0.1225, 1.3065], [0.1225, 1.3275], [0.0035, 1.3275]], [], 0.0092, { roll: 0.0005, base: 0.006, cell: 0.012 }), TM.blackOut(), 'lariatBand');
  const T = line('LARIAT', 0.0128, 0.0118, 0.0030, 0.0025, 0.0026, 0.0021);
  for (const q of T) { const at = (L2) => turn(L2, 0.0085, T.width).map(([x, y]) => [x, y + 1.3111]); add(raised(P, at(q.outer), q.holes.map(at), 0.0106, { roll: 0.0003, base: 0.0088, cell: 0.004, k: 1 }), TM.badgeSilver(), 'lariat'); }
  return out;
}

// ----------------------------------------------- 6.7L POWER STROKE TURBO DIESEL
// Millimetres on the badge, x along the reading direction, y down from its top (5484 rectified to the size read off 9458).
export function powerStroke(P0, flip) {
  const X0 = flip ? 3.670 : 3.332, Y0 = 0.737, P = P0, mm = (L) => L.map(([x, y]) => [X0 + (flip ? -1 : 1) * x / 1000, Y0 - y / 1000]), out = [], add = (g, m, n) => out.push([g, m, n]);
  const plate = [[9, 5.2], [20, 0.6], [100.5, 0.6], [100.5, 9.6], [338, 9.6], [338, 34], [229.5, 34], [229.5, 40.6], [60.2, 40.6], [60.2, 36.4], [49.5, 40.6], [19.5, 40.6], [8, 35.6]];
  const eye = [[23.4, 12.0], [48, 12.0], [55.5, 10.4], [62, 12.3], [86.3, 12.3], [79, 28], [61.4, 28], [61, 18.4], [48.6, 15.4], [23.4, 15.4]], bar = [[23, 25.3], [46.2, 25.3], [46.2, 28.7], [23, 28.7]];      // both openings of the 6 have a dark slot (5484)
  add(raised(P, mm(grow(plate, 1.1)), [eye, bar].map((h) => mm(grow(h, -0.5))), 0.0012, { roll: 0.0004, cell: 0.02 }), TM.blackOut(), 'badgePowerStrokeBase');
  add(raised(P, mm(plate), [mm(eye), mm(bar)], 0.0034, { roll: 0.0006, base: 0.0006, cell: 0.012 }), TM.badgeSilver(), 'badgePowerStroke');
  const seven = [[12, 7], [21, 3.1], [97.6, 3.1], [98.4, 10], [88.5, 38], [77.4, 38], [88.6, 10], [62, 10], [54.3, 7.2], [52.8, 10.2], [20.5, 10.8], [22.2, 16.6], [48.2, 16.6], [58.6, 19.9], [58.2, 33.2], [48, 38], [20, 38], [10.6, 34]];
  const red = [[seven, [[[21.6, 23.8], [47.6, 23.8], [47.6, 30.2], [21.6, 30.2]]]], [[[62, 30.4], [73.6, 30.4], [73, 38], [62, 38]], []], [[[102, 13.4], [113.6, 13.4], [106.6, 29.8], [126, 29.8], [126, 38], [93, 38]], []]];
  for (const [o, h] of red) add(cutout(P, mm(o), h.map(mm), 0.0041, 0.0030), TM.badgeRed(), 'badge67L');
  const text = (s, x, yb, w, h, st, tt, c, gap, W, H, m, n) => { for (const q of line(s, w, h, st, tt, c, gap, W)) { const at = (L) => mm(L.map(([a, b]) => [x + a, yb - b])); if (H) add(raised(P, at(q.outer), q.holes.map(at), H, { roll: 0.0003, base: 0.003, cell: 0.007 }), m, n); else out.small.push({ outer: at(q.outer), holes: q.holes.map(at) }); } };
  text('POWER STROKE', 128.5, 31, 15.6, 18, 5.0, 4.5, 2.6, 2.0, { W: 21, ' ': 5.2, K: 17 }, 0.0044, TM.charcoal(), 'badgeLetters');
  out.small = []; text('TURBO DIESEL', 131, 38.2, 7.1, 4.6, 1.25, 1.0, 0.9, 1.35, { ' ': 3.4 }); add(film(P, out.small, 0.00355), TM.blackOut(), 'badgeSmallLetters'); delete out.small;
  return out;
}

// ------------------------------------------------------------------ FX4 OFF ROAD
/** Printed film, traced point by point from the owner's picture of the emblem (2026-12-23): units of its pixels (2536 wide = 322 mm, the size
 *  measured on 5683), x along the reading direction, y down. Silver edge, black body, bright red over dark red, light grey over dark grey. */
export function fx4(P, flip, xc, yTop) {
  const U = 0.322 / 2536, X0 = flip ? xc + 1286 * U : xc - 1286 * U, at = (L) => L.map(([x, y]) => [X0 + (flip ? -1 : 1) * x * U, yTop + (22 - y) * U]), out = [];
  const add = (polys, h, m, n) => out.push([film(P, polys.map((q) => ({ outer: at(q[0]), holes: (q[1] || []).map(at) })), h), m, n]);
  // rounded corner: quarter ellipse from a to b round c
  const Q = (a, c, b, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, v = 1 - t; return [v * v * a[0] + 2 * v * t * c[0] + t * t * b[0], v * v * a[1] + 2 * v * t * c[1] + t * t * b[1]]; });
  const eyeO = [[2092, 244], [2217, 207], [2217, 244]];
  add([[[[18, 98], [183, 22], [1199, 22], [1338, 124], [1477, 22], [1892, 22], [1543, 275], [1892, 528], [1477, 528], [1338, 426], [1199, 528], [787, 528], [1131, 275], [949, 143], [949, 220], [929, 220], [929, 398], [452, 398], [452, 624], [18, 624]]]], 0.0006, TM.decalSilver(), 'fx4Outline');
  add([[[[1710, 172], [2205, 22], [2514, 22], [2514, 218], [2554, 218], [2554, 413], [2514, 413], [2514, 528], [2193, 528], [2193, 413], [1710, 413]], [eyeO]]], 0.0009, TM.decalSilver(), 'fx4Outline');
  add([[[[39, 110], [186, 43], [1192, 43], [1338, 150], [1484, 43], [1828, 43], [1507, 275], [1828, 508], [1484, 508], [1338, 400], [1192, 508], [849, 508], [1166, 275], [928, 101], [928, 200], [432, 200], [432, 222], [908, 222], [908, 377], [432, 377], [432, 603], [39, 603]]],
    [[[1730, 188], [2208, 43], [2493, 43], [2493, 238], [2533, 238], [2533, 393], [2493, 393], [2493, 508], [2213, 508], [2213, 393], [1730, 393]], [[[2040, 252], [2225, 197], [2225, 252]]]]], 0.0014, TM.blackOut(), 'fx4Line');
  add([[[[73, 134], [188, 82], [899, 82], [899, 149], [385, 149], [385, 267], [879, 267], [879, 333], [385, 333], [385, 568], [73, 568]]],
    [[[988, 89], [1172, 89], [1338, 210], [1502, 89], [1686, 89], [1431, 276], [1686, 461], [1500, 461], [1338, 343], [1175, 461], [988, 461], [1243, 276]]]], 0.0021, TM.decalRedDark(), 'fx4RedDark');
  add([[[[73, 134], [188, 82], [899, 82], [899, 114], [267, 114], [188, 151], [188, 568], [73, 568]]], [[[223, 292], [385, 267], [879, 267], [879, 299], [223, 299]]],
    [[[1105, 89], [1172, 89], [1338, 210], [1502, 89], [1569, 89], [1338, 259]]], [[[1243, 276], [1314, 276], [1060, 461], [988, 461]]], [[[1360, 276], [1431, 276], [1686, 461], [1614, 461]]]], 0.0028, TM.badgeRed(), 'fx4Red');
  add([[[[1831, 232], [2199, 123], [2315, 123], [2315, 127], [2258, 153], [1924, 251], [1924, 284], [1831, 300]]], [[[2322, 94], [2443, 94], [2443, 285], [2334, 302], [2334, 310], [2443, 341], [2443, 458], [2322, 458]]]], 0.0021, TM.decalGrey(), 'fx4Shade');
  add([[[[1781, 222], [2208, 94], [2322, 94], [2322, 458], [2258, 458], [2258, 345], [2315, 310], [2315, 306], [1831, 306], [1781, 345]], [[[1924, 251], [2258, 153], [2258, 284], [1924, 284]]]], [[[2334, 302], [2443, 285], [2483, 285], [2483, 306], [2334, 306]]]], 0.0019, TM.decalSilver(), 'fx4Light');
  // OFF ROAD: each letter silver, black inside it, a thin red line under the upper edges. Letters in units of the enlarged picture, 4 to 1
  const T = (x0, L) => L.map(([x, y]) => [1157 + (x0 + x - 37) * 0.38, 557 + (y - 42) * 0.38]), silver = [], black = [], red = [];
  const O = (x, w = 438) => { const box = (i, r) => [...Q([i + r, 42 + i], [i, 42 + i], [i, 42 + i + r]), ...Q([i, 314 - i - r], [i, 314 - i], [i + r, 314 - i]), ...Q([w - i - r, 314 - i], [w - i, 314 - i], [w - i, 314 - i - r]), ...Q([w - i, 42 + i + r], [w - i, 42 + i], [w - i - r, 42 + i])], sq = (a, b, c, d) => [[a, b], [a, d], [c, d], [c, b]];
    silver.push([T(x, box(0, 98)), [T(x, sq(171, 134, w - 167, 220))]]); black.push([T(x, box(28, 76)), [T(x, sq(144, 106, w - 140, 258))]]); red.push([T(x, [...Q([28, 146], [28, 70], [104, 70]), [w - 104, 70], ...Q([w - 104, 70], [w - 28, 70], [w - 28, 146]), ...Q([w - 28, 156], [w - 32, 82], [w - 104, 82]), ...Q([104, 82], [32, 82], [28, 156])])], [T(x, [[144, 247], [144, 258], [w - 140, 258], [w - 140, 247]])]); };
  const Fl = (x) => { silver.push([T(x, [...Q([98, 42], [0, 42], [0, 140]), [0, 314], [172, 314], [172, 235], [442, 235], [442, 145], [172, 145], [172, 131], [442, 131], [442, 42]])]); black.push([T(x, [...Q([104, 70], [28, 70], [28, 146]), [28, 286], [144, 286], [144, 206], [414, 206], [414, 172], [144, 172], [144, 104], [414, 104], [414, 70]])]); red.push([T(x, [...Q([28, 146], [28, 70], [104, 70]), [414, 70], [414, 82], [104, 82], ...Q([104, 82], [36, 82], [28, 156])])], [T(x, [[144, 172], [414, 172], [414, 184], [144, 184]])]); };
  const Rr = (x) => { silver.push([T(x, [[0, 42], [348, 42], ...Q([348, 42], [446, 52], [446, 146]), ...Q([446, 150], [440, 205], [392, 226]), [510, 300], [510, 314], [268, 314], [168, 258], [168, 314], [0, 314]]), [T(x, [[168, 132], [168, 145], [280, 145], [280, 132]])]]); black.push([T(x, [[28, 70], [344, 70], ...Q([344, 70], [418, 76], [418, 146]), ...Q([418, 150], [410, 202], [360, 202]), [324, 204], [324, 224], [424, 286], [290, 286], [160, 210], [140, 210], [140, 286], [28, 286]]), [T(x, [[140, 106], [140, 178], [280, 178], [305, 164], [305, 120], [290, 106]])]]);
    red.push([T(x, [[28, 70], [344, 70], ...Q([344, 70], [418, 76], [418, 146]), ...Q([416, 150], [404, 84], [344, 82]), [28, 82]])], [T(x, [[140, 168], [140, 178], [280, 178], [305, 164], [305, 152], [278, 168]])], [T(x, [[324, 218], [324, 230], [420, 286], [424, 278]])]); };
  const Al = (x) => { silver.push([T(x, [...Q([98, 42], [0, 42], [0, 140]), [0, 314], [168, 314], [168, 235], [278, 235], [278, 314], [442, 314], [442, 42]]), [T(x, [[172, 132], [172, 145], [276, 145], [276, 132]])]]); black.push([T(x, [...Q([104, 70], [28, 70], [28, 146]), [28, 286], [142, 286], [142, 206], [304, 206], [304, 286], [414, 286], [414, 70]]), [T(x, [[142, 106], [142, 178], [304, 178], [304, 106]])]]);
    red.push([T(x, [...Q([28, 146], [28, 70], [104, 70]), [414, 70], [414, 82], [104, 82], ...Q([104, 82], [36, 82], [28, 156])])], [T(x, [[142, 168], [142, 178], [304, 178], [304, 168]])]); };
  const Dd = (x) => { silver.push([T(x, [[0, 42], [336, 42], ...Q([336, 42], [430, 48], [430, 140]), ...Q([430, 150], [424, 222], [390, 240]), [176, 314], [0, 314]]), [T(x, [[164, 134], [164, 200], [268, 166], [268, 134]])]]); black.push([T(x, [[28, 70], [336, 70], ...Q([336, 70], [402, 76], [402, 140]), ...Q([402, 150], [396, 200], [372, 216]), [170, 286], [28, 286]]), [T(x, [[136, 106], [136, 236], [170, 236], [294, 192], [294, 106]])]]);
    red.push([T(x, [[28, 70], [336, 70], ...Q([336, 70], [402, 76], [402, 140]), ...Q([400, 146], [390, 84], [336, 82]), [28, 82]])], [T(x, [[136, 224], [136, 236], [170, 236], [294, 192], [294, 180], [168, 224]])]); };
  O(37); Fl(513); Fl(993); Rr(1721); O(2204); Al(2683); Dd(3170);
  add(silver, 0.0008, TM.decalSilver(), 'fx4OffRoad'); add(black, 0.0013, TM.blackOut(), 'fx4OffRoadBlack'); add(red, 0.0018, TM.badgeRed(), 'fx4OffRoadRed'); return out;
}
