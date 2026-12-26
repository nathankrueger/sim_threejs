// 2023+ Super Duty Lariat front. Every outline below was read off photo 9575 through a camera solved together with 2772 and
// 6271 (left/right symmetric points in 9575, the same points again in the other two), so z and y are metres on the truck:
//  - grille: chrome top and bottom bars over a gloss-black hex lattice whose horizontal webs carry chrome dashes
//    (columns every 17.6 cm, rows every 5.1 cm); the top bar has a wide sky-facing facet behind its front edge;
//  - at the lamps the bars end on a slant, 1 mm from the lamp's own chrome, which carries the same face on, turns back twice and
//    meets itself in a nose: one "3"-shaped ribbon standing on a gloss-black plate with three windows;
//  - a frosted LED light guide ("C-clamp") lies 27 mm further back round the ribbon, its inboard ends cut on a slant, inside a
//    chrome surround that slopes back to the lamp's edge and wraps to the body side with the amber marker in it;
//  - one clear lens over the whole lamp;
//  - a sculpted chrome bumper laid along its real plan curve: raised tabs, chamfered centre opening, fog pockets, and ends that
//    turn the corner and run 10 cm back beside the fender; tall black air dam.
// Lamp and grille are authored flat (h = forward depth from the ribbon's face, y, z) and bent by frontBow(z).
// World frame: +X forward, +Y up, +Z passenger side.
import { made } from '../core/made.js';
import * as THREE from 'three';
import { frontBow, bowSlope, noseX, NOSE } from './dims.js';
import { TM, fordOvalMat, plateMat } from './mats.js';
import { OVAL, fordLetters } from './ford-oval.js';
import { patch } from './loft.js';
import { frameGeometry } from '../core/geom.js';
import { relief, wrapOn, frameAt, resample, lerp } from './sculpt.js';
import { roundedBoxGeo } from './body-cab.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const std = (k, o) => once(k, () => { const m = new THREE.MeshStandardMaterial(o); m.name = k; return m; });
const M = {
  honey: () => std('grilleGloss', { color: 0x121213, roughness: 0.2, metalness: 0.3 }),
  recess: () => std('deepBlack', { color: 0x040404, roughness: 0.95, side: THREE.DoubleSide }),
  bezel: () => std('bezelGrey', { color: 0x5f6164, roughness: 0.42, metalness: 0.25, side: THREE.DoubleSide }),
  plastic: () => std('damBlack', { color: 0x2b2b2b, roughness: 0.82, side: THREE.DoubleSide }),      // grained: 9575 shows it dull and neutral, clearly lighter than the paint
  reflector: () => TM.reflectorDS(),
  guideEdge: () => std('guideEdge', { color: 0x6f7378, roughness: 0.12, metalness: 0.1, side: THREE.DoubleSide }),
  lens: () => TM.lampLens(),
};

// ------------------------------------------------------------------ 2D helpers
/** Round polygon corners (convex or concave), radius per corner or shared. */
function fillet(pts, radii, seg = 6, closed = true) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) { out.push(pts[i]); continue; }
    const p0 = pts[(i - 1 + n) % n], p = pts[i], p1 = pts[(i + 1) % n], r = Array.isArray(radii) ? radii[i] : radii;
    const ax = p0[0] - p[0], ay = p0[1] - p[1], bx = p1[0] - p[0], by = p1[1] - p[1], la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    const ux = ax / la, uy = ay / la, vx = bx / lb, vy = by / lb, th = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy)));
    if (!(r > 0) || Math.abs(th - Math.PI) < 1e-3) { out.push(p); continue; }
    const dd = Math.min(r / Math.tan(th / 2), la * 0.49, lb * 0.49), rr = dd * Math.tan(th / 2);
    const mx = ux + vx, my = uy + vy, lm = Math.hypot(mx, my), cd = rr / Math.sin(th / 2), cx = p[0] + (mx / lm) * cd, cy = p[1] + (my / lm) * cd;
    const a0 = Math.atan2(p[1] + uy * dd - cy, p[0] + ux * dd - cx); let da = Math.atan2(p[1] + vy * dd - cy, p[0] + vx * dd - cx) - a0;
    while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= seg; k++) { const an = a0 + (da * k) / seg; out.push([cx + rr * Math.cos(an), cy + rr * Math.sin(an)]); }
  }
  return out;
}
/** Subdivide long edges so bent parts follow the bow. */
function dense(pts, step = 0.02, closed = false) {
  const out = [], n = pts.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * (j / k), a[1] + (b[1] - a[1]) * (j / k)]);
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
const mirrorPath = (pts) => [...pts, ...pts.slice().reverse().map(([z, y]) => [-z, y])];   // z ≥ 0 half → full contour

const dBow = bowSlope;
/** Indexed geometry from bent vertices with analytic normals; winding made to agree with them. */
function meshGeo(verts, tris) {
  const n = verts.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = [];
  verts.forEach((v, i) => { pos.set(v.p, i * 3); nor.set(v.n, i * 3); });
  for (const [a, b, c] of tris) {
    const A = verts[a].p, B = verts[b].p, C = verts[c].p;
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const s = [0, 1, 2].map((k) => verts[a].n[k] + verts[b].n[k] + verts[c].n[k]);
    if (nx * s[0] + ny * s[1] + nz * s[2] >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
/** (h, y, z) + flat normal (nh, ny, nz) → bent world vertex on face plane X0. */
function vtx(X0, h, y, z, nh, ny, nz) {
  const k = nz + dBow(z) * nh, l = Math.hypot(nh, ny, k) || 1;
  return { p: [X0 + h - frontBow(z), y, z], n: [nh / l, ny / l, k / l] };
}

/**
 * Sweep an open cross-section [[n, h], ...] (n = in-plane offset to the left of travel, h = forward)
 * along a path [[z, y], ...]. Flats stay flat and corners stay crisp (support points beside each corner).
 */
function sweep(path, section, X0, { closed = false, capEnds = true, cut = 0 } = {}) {
  const sec = [];
  for (let i = 0; i < section.length; i++) {
    const p = section[i];
    if (i > 0) { const q = section[i - 1], l = Math.hypot(p[0] - q[0], p[1] - q[1]), e = Math.min(0.0012, l * 0.3) / l; sec.push([p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e]); }
    sec.push(p);
    if (i < section.length - 1) { const q = section[i + 1], l = Math.hypot(p[0] - q[0], p[1] - q[1]), e = Math.min(0.0012, l * 0.3) / l; sec.push([p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e]); }
  }
  const sn = sec.map((_, i) => {
    let a = 0, b = 0;
    for (const j of [i - 1, i]) { if (j < 0 || j >= sec.length - 1) continue; const dx = sec[j + 1][0] - sec[j][0], dh = sec[j + 1][1] - sec[j][1], l = Math.hypot(dx, dh) || 1; a += -dh / l; b += dx / l; }
    const l = Math.hypot(a, b) || 1; return [a / l, b / l];
  });
  const sgn = sec[sec.length - 1][0] > sec[0][0] ? 1 : -1;            // section must read outward (+h)
  const n = path.length, verts = [], tris = [], K = sec.length;
  for (let i = 0; i < n; i++) {
    const a = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let tz = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tz, ty) || 1; tz /= l; ty /= l;
    const Nz = -ty, Ny = tz, sh = closed ? 0 : i === 0 ? cut : i === n - 1 ? -cut : 0;   // cut: mitred (diagonal) ends
    for (let j = 0; j < K; j++) verts.push(vtx(X0, sec[j][1], path[i][1] + Ny * sec[j][0] + ty * sh * sec[j][0], path[i][0] + Nz * sec[j][0] + tz * sh * sec[j][0], sgn * sn[j][1], sgn * sn[j][0] * Ny, sgn * sn[j][0] * Nz));
  }
  const rows = closed ? n : n - 1;
  for (let i = 0; i < rows; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = ((i + 1) % n) * K + j; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
  if (!closed && capEnds) for (const [i, d] of [[0, -1], [n - 1, 1]]) {
    const q = path[i === 0 ? 1 : n - 2], p = path[i]; let tz = d * (i === 0 ? q[0] - p[0] : p[0] - q[0]), ty = d * (i === 0 ? q[1] - p[1] : p[1] - q[1]); const l = Math.hypot(tz, ty); tz /= l; ty /= l;
    const base = verts.length;
    for (let j = 0; j < K; j++) { const v = verts[i * K + j]; verts.push({ p: v.p, n: vtx(X0, 0, 0, p[0], 0, ty, tz).n }); }
    for (let j = 0, k = K - 1; j + 1 < k;) { tris.push([base + j, base + j + 1, base + k]); if (j + 1 < k - 1) tris.push([base + j + 1, base + k - 1, base + k]); j++; k--; }   // zip across the section
  }
  return meshGeo(verts, tris);
}

/** Flat plate (shape in z/y with optional holes) at depth h(z,y), bent; interior is grid-tessellated and trimmed. */
function trimmed(...a) { return made('front-face.trimmed', trimmedNow, a); }
function trimmedNow(outer, holes, X0, hf, { cell = 0.008, roll = 0 } = {}) {
  const loops = [outer, ...holes];
  const segs = []; loops.forEach((L) => L.forEach((p, i) => { const q = L[(i + 1) % L.length]; segs.push([p[0], p[1], q[0], q[1]]); }));
  const inside = (z, y) => { let c = false; for (const [az, ay, bz, by] of segs) if ((ay > y) !== (by > y) && z < ((bz - az) * (y - ay)) / (by - ay) + az) c = !c; return c; };
  const sd = (z, y) => { let m = 1e9; for (const [az, ay, bz, by] of segs) { const dz = bz - az, dy = by - ay, t = Math.max(0, Math.min(1, ((z - az) * dz + (y - ay) * dy) / (dz * dz + dy * dy || 1))); const e = (z - az - dz * t) ** 2 + (y - ay - dy * t) ** 2; if (e < m) m = e; } m = Math.sqrt(m); return inside(z, y) ? m : -m; };
  const Rl = (d) => (roll && d < roll ? roll - Math.sqrt(Math.max(0, roll * roll - (roll - Math.max(0, d)) ** 2)) : 0);
  let z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [z, y] of outer) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const nz = Math.ceil((z1 - z0) / cell), ny = Math.ceil((y1 - y0) / cell), sz = (z1 - z0) / nz, sy = (y1 - y0) / ny;
  const D = new Float32Array((nz + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nz; i++) D[j * (nz + 1) + i] = sd(z0 + i * sz, y0 + j * sy);
  const H = (z, y, d) => hf(z, y) - Rl(d);
  const verts = [], tris = [], map = new Map();
  const put = (key, z, y, d) => {
    if (map.has(key)) return map.get(key);
    const e = 0.0006; let nzv, nyv, nh = 1;
    const hz = hf(z + e, y) - hf(z - e, y), hy = hf(z, y + e) - hf(z, y - e);
    nzv = -hz / (2 * e); nyv = -hy / (2 * e);
    if (roll && d < roll) {                                    // rolled lip: tilt the normal toward the trimmed edge
      const gz = sd(z + e, y) - sd(z - e, y), gy = sd(z, y + e) - sd(z, y - e), gl = Math.hypot(gz, gy) || 1, q = Math.min(0.999, (roll - Math.max(0, d)) / roll), sl = q / Math.sqrt(1 - q * q);
      nzv -= (gz / gl) * sl; nyv -= (gy / gl) * sl;
    }
    verts.push(vtx(X0, H(z, y, Math.max(0, d)), y, z, nh, nyv, nzv)); map.set(key, verts.length - 1); return verts.length - 1;
  };
  const P = (i, j) => ({ k: j * (nz + 1) + i, z: z0 + i * sz, y: y0 + j * sy, d: D[j * (nz + 1) + i] });
  const clip = (T) => {
    const out = [];
    for (let i = 0; i < 3; i++) {
      const a = T[i], b = T[(i + 1) % 3];
      if (a.d >= 0) out.push(put(a.k, a.z, a.y, a.d));
      if ((a.d >= 0) !== (b.d >= 0)) { const lo = a.k < b.k ? a : b, hi = a.k < b.k ? b : a, t = lo.d / (lo.d - hi.d); out.push(put(`${lo.k}_${hi.k}`, lo.z + (hi.z - lo.z) * t, lo.y + (hi.y - lo.y) * t, 0)); }
    }
    for (let i = 1; i < out.length - 1; i++) tris.push([out[0], out[i], out[i + 1]]);
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nz; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); clip([a, b, c]); clip([a, c, d]); }
  return meshGeo(verts, tris);
}
/** Black tub behind an opening: walls along the contour from depth h0 back to h1, plus a back plate. */
function tubGeo(loop, X0, h0, h1, grow = 0.003) {
  const n = loop.length, verts = [], tris = []; let cz = 0, cy = 0; loop.forEach(([z, y]) => { cz += z / n; cy += y / n; });
  const ring = loop.map(([z, y], i) => { const a = loop[(i - 1 + n) % n], b = loop[(i + 1) % n]; let tz = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tz, ty) || 1; let nz = ty / l, ny = -tz / l; if (nz * (z - cz) + ny * (y - cy) < 0) { nz = -nz; ny = -ny; } return [z + nz * grow, y + ny * grow, -nz, -ny]; });
  ring.forEach(([z, y, nz, ny]) => { verts.push(vtx(X0, h0(z, y), y, z, 0, ny, nz), vtx(X0, h1, y, z, 0, ny, nz)); });
  for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
  return meshGeo(verts, tris);
}

/** Strip between two contours of equal shape (point k of one belongs to point k of the other); prof = [[f, h], …], f = 0 on C0 … 1 on C1. */
function band(C0, C1, prof, X0) {
  const n = C0.length, K = prof.length, verts = [], tris = [], pn = [];
  for (let j = 0; j < K - 1; j++) for (const e of [0, 1]) pn.push([j, e]);                           // every facet has its own two rows: crisp edges
  for (let i = 0; i < n; i++) {
    const dz = C1[i][0] - C0[i][0], dy = C1[i][1] - C0[i][1], w = Math.hypot(dz, dy) || 1e-6;
    for (const [j, e] of pn) {
      const a = prof[j], b = prof[j + 1], q = prof[j + e], soft = (m) => { const u = prof[m], v = prof[m + 1], x = (v[0] - u[0]) * w, y = v[1] - u[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; };
      let N = soft(j); const o = e ? j + 1 : j - 1; if (o >= 0 && o < K - 1) { const M = soft(o); if (M[0] * N[0] + M[1] * N[1] > 0.93) N = [N[0] + M[0], N[1] + M[1]]; } void a; void b;   // shallow breaks are smoothed
      verts.push(vtx(X0, q[1], C0[i][1] + dy * q[0], C0[i][0] + dz * q[0], N[1], N[0] * dy / w, N[0] * dz / w));
    }
  }
  const R = pn.length; for (let i = 0; i < n - 1; i++) for (let j = 0; j < R; j += 2) { const a = i * R + j, b = a + R; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
  return meshGeo(verts, tris);
}
// ------------------------------------------------------------------ outlines (z ≥ 0)
// Each contour runs tip → top → outer corner → side → slanted lower part → bottom → tip in the same number of points, so any two of them pair up.
const CN = [26, 26, 14, 34, 22];
const contour = (parts) => parts.flatMap((P, i) => resample(P, CN[i] + 1).slice(0, i < parts.length - 1 ? -1 : undefined));
const turnC = (z, y, r, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI / 2 * (1 - i / n); return [z - r + Math.cos(a) * r, y - r + Math.sin(a) * r]; });
const W0 = contour([[[0.6125, 1.1970], [0.8350, 1.1970]], fillet([[0.8350, 1.1970], [0.8620, 1.1970], [0.8895, 1.1660], [0.8930, 1.1350], [0.8930, 1.1000]], [0, 0.020, 0.040, 0.040, 0], 7, false), [[0.8930, 1.1000], [0.8930, 0.9500]], fillet([[0.8930, 0.9500], [0.8930, 0.9250], [0.8885, 0.8760], [0.8620, 0.8115], [0.8350, 0.8112]], [0, 0.10, 0.06, 0.014, 0], 7, false), [[0.8350, 0.8112], [0.6060, 0.8095]]]);   // light guide, inner edge
const W1 = contour([[[0.6555, 1.2375], [0.8682, 1.2375]], turnC(0.9262, 1.2375, 0.058), [[0.9262, 1.1795], [0.9262, 0.9500]], fillet([[0.9262, 0.9500], [0.9262, 0.9250], [0.9185, 0.8680], [0.9010, 0.7855], [0.8700, 0.7846]], [0, 0.10, 0.12, 0.012, 0], 7, false), [[0.8700, 0.7846], [0.6280, 0.7790]]]);   // light guide, outer edge
const W2 = contour([[[0.6350, 1.2455], [0.8720, 1.2455]], turnC(0.9400, 1.2455, 0.068), [[0.9400, 1.1775], [0.9400, 0.9500]], fillet([[0.9400, 0.9500], [0.9400, 0.9250], [0.9320, 0.8680], [0.9095, 0.7710], [0.8750, 0.7702]], [0, 0.10, 0.12, 0.010, 0], 7, false), [[0.8750, 0.7702], [0.6235, 0.7675]]]);   // lamp's outer edge
const TIPS = [[[0.6125, 1.1970], [0.6555, 1.2375], [0.6045, 1.1930], [0.6350, 1.2455]], [[0.6280, 0.7790], [0.6060, 0.8095], [0.6235, 0.7675], [0.5985, 0.8135]]];   // slanted inboard ends: guide edge from/to, lamp edge from/to
/** Lamp's outer edge moved outward by d: along the top, round the corner and down the body side. The fender's sheet metal ends on it. */
export function lampOutline(d) {
  const k = CN.slice(0, 4).reduce((a, b) => a + b), P = resample(W2.slice(Math.round(CN[0] * 0.3), k - 6), 90);
  return P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], tz = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tz, ty) || 1; return [p[0] - (ty / l) * d, p[1] + (tz / l) * d]; });
}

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

/** Light in a lit lamp pocket: a hot centre at the LED fading along the vertical flutes. */
let _pg = null;
function pocketGlow() {
  if (_pg) return _pg;
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 96);
  const x0 = 157, r = g.createRadialGradient(x0, 50, 2, x0, 50, 135); for (const [t, v] of [[0, 255], [0.10, 215], [0.25, 130], [0.5, 66], [0.8, 26], [1, 8]]) r.addColorStop(t, `rgb(${v},${v},${v})`); g.fillStyle = r; g.fillRect(0, 0, 256, 96);
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.30)' : 'rgba(255,255,255,0.07)'; g.fillRect(i * 10, 0, 6, 96); }
  const e = g.createLinearGradient(0, 0, 0, 96); e.addColorStop(0, 'rgba(0,0,0,0.75)'); e.addColorStop(0.18, 'rgba(0,0,0,0)'); e.addColorStop(0.85, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,0.75)'); g.fillStyle = e; g.fillRect(0, 0, 256, 96);
  _pg = new THREE.CanvasTexture(c); _pg.colorSpace = THREE.SRGBColorSpace; return _pg;
}


export function buildFrontFace(root, out) {
  const chrome = TM.chromeDS(), gloss = TM.gloss();
  const g = new THREE.Group(); g.name = 'frontFace'; root.add(g);
  for (const k of ['low', 'high', 'glowLow', 'glowHigh', 'drl', 'turnF', 'turnSpot', 'fog']) out.lamps[k] = [];
  const add = (geo, mat, name, parent = g, shadow = false) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; };
  const X0 = 5.3845;                                           // face of the lamp's chrome ribbon at the centreline
  const at = (h, y, z) => [X0 + h - frontBow(z), y, z];
  const facet = (geo) => { const f = geo.toNonIndexed(); f.computeVertexNormals(); return f; };
  const yaw = (z) => Math.atan(dBow(z));                       // rotation that faces a flat part along the bow
  const onFace = (outer, holes, h, o) => wrapOn(relief(outer.map(([z, y]) => [-z, y]), holes.map((H) => H.map(([z, y]) => [-z, y])), () => 0, o), (q, y) => at(h, y, -q));   // flat plate with rolled edges on the bowed face
  const both = (L) => L.map(([z, y]) => [z, y]).concat(L.slice().reverse().map(([z, y]) => [-z, y]));

  // black support behind everything (nothing shows through between parts); behind the lamps it reaches up under the hood's edge
  add(trimmed(both([[0, 0.70], [0.925, 0.70], [0.925, 1.215], [0.900, 1.246], [0.640, 1.246], [0.585, 1.204], [0, 1.204]]).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-5).slice(0, -1), [], X0, () => -0.112, { cell: 0.03 }), M.recess(), 'frontSupport');

  for (const s of [1, -1]) add(patch((u, v) => { const z = 0.545 + 0.390 * u, x1 = X0 - 0.112 - frontBow(z); return [4.880 + (x1 - 4.880) * v, 1.020, s * z]; }, 14, 1), M.recess(), 'lampTray');   // seen from above with the hood up: no view of the ground beside the radiator

  // ------------------------------------------------------------ grille bars
  const CUT = 0.44, ZL = 0.5895, line = (y, z0, z1) => dense([[z0, y], [z1, y]], 0.014);           // bars and ribbon end on the same slant
  add(sweep(line(1.1620, -ZL, ZL), [[-0.0150, -0.050], [-0.0122, -0.0020], [-0.0104, 0], [0.0094, 0], [0.0110, -0.0010], [0.0322, -0.0245], [0.0336, -0.0275], [0.0336, -0.060]], X0, { cut: -CUT }), chrome, 'grilleBarTop', g, true);
  add(sweep(line(0.8368, -ZL - 0.004, ZL + 0.004), [[-0.0160, -0.050], [-0.0142, -0.0022], [-0.0124, 0], [0.0114, 0], [0.0132, -0.0022], [0.0160, -0.050]], X0, { cut: CUT }), chrome, 'grilleBarBottom', g, true);
  for (const s of [1, -1]) add(sweep(s > 0 ? line(0.8226, 0.412, 0.606) : line(0.8226, -0.606, -0.412), [[-0.0190, -0.060], [-0.0176, -0.0260], [-0.0160, -0.0235], [-0.0010, -0.0052]], X0, { cut: 0.42 }), chrome, 'grilleBarLip', g, true);   // lower facet beside the lamps only
  add(patch((u, v) => { const z = -0.606 + 1.212 * u; return at(-0.0335 - 0.040 * v, 1.1935 + 0.0085 * ss(0, 0.6, v), z); }, 60, 6), M.recess(), 'grilleTopSeal');

  // gloss black strip between the hood's nose and the chrome bar: flat, nearly upright, 4 cm high, its ends cut on the lamps' slant (9575). It stays with the
  // grille when the hood opens: INFERRED, no photo shows that joint open
  {
    const ends = (y) => 0.564 + 0.072 * (y - NOSE.lip) / (NOSE.lampTop - NOSE.lip), prof = [[1.2466, 0.034], [1.2466, 0.0040], [1.2461, 0.0024], [1.2450, 0.0020], [1.2270, 0.0020], [1.2098, 0.0020], [1.2086, 0.0024], [1.2080, 0.0040], [1.2080, 0.034]], n = 72;
    add(patch((u, v) => { const [y, d] = prof[Math.round(v * (prof.length - 1))], z = (2 * u - 1) * ends(y); return [noseX(y) - d - frontBow(z), y, z]; }, n, prof.length - 1), gloss, 'hoodNoseStrip');
  }

  // ------------------------------------------------------------ hex lattice; its cut ends lie inside the bars and behind the lamps' ducts
  const D = 0.1764, CH = 0.051, YC = 0.9965, A = 0.056, IW = 0.513;   // dash pitch, cell height, centre row, flat web
  const S = D / 2 - A;                                              // horizontal run of a slanted web
  const webs = [];
  for (let c = -7; c <= 7; c++) for (let r = -4; r <= 4; r++) {
    const z = c * (D / 2), y = YC + r * CH + (Math.abs(c) % 2 ? 0 : CH / 2);   // odd columns carry the dash rows
    webs.push([[z - A / 2, y], [z + A / 2, y]]);
    webs.push([[z + A / 2, y], [z + A / 2 + S, y + CH / 2]], [[z + A / 2, y], [z + A / 2 + S, y - CH / 2]]);
  }
  const Y0 = 0.8545, Y1 = 1.1455, clip = ([p, q]) => { let a = 0, b = 1; const dz = q[0] - p[0], dy = q[1] - p[1]; for (const [n, d] of [[-dz, p[0] + IW], [dz, IW - p[0]], [-dy, p[1] - Y0], [dy, Y1 - p[1]]]) { if (Math.abs(n) < 1e-9) { if (d < 0) return null; continue; } const t = d / n; if (n < 0) a = Math.max(a, t); else b = Math.min(b, t); } return b - a > 0.02 ? [[p[0] + dz * a, p[1] + dy * a], [p[0] + dz * b, p[1] + dy * b]] : null; };
  const keep = webs.map(clip).filter(Boolean);
  // web section: only the front edge, 6 mm wide, is glossy; the web behind it is dull black, or every opening shows a wide plate mirroring the sky (9575: thin black lines before black)
  const webOf = (P) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(a, b))), { depth: 1, bevelEnabled: false }); return g.translate(0, 0, -0.5); };   // x: in-plane, y: forward, z: length
  const honey = new THREE.InstancedMesh(webOf([[-0.0029, -0.0045], [-0.0029, -0.0012], [-0.0017, 0], [0.0017, 0], [0.0029, -0.0012], [0.0029, -0.0045]]), M.honey(), keep.length), honeyBack = new THREE.InstancedMesh(webOf([[-0.0022, -0.026], [-0.0026, -0.0044], [0.0026, -0.0044], [0.0022, -0.026]]), M.recess(), keep.length); honey.name = 'grilleHoneycomb'; honeyBack.name = 'grilleHoneycombDepth';
  const m4 = new THREE.Matrix4(), vL = new THREE.Vector3(), vF = new THREE.Vector3(), vN = new THREE.Vector3();
  keep.forEach(([p, q], i) => {
    const a = new THREE.Vector3(...at(-0.014, p[1], p[0])), b = new THREE.Vector3(...at(-0.014, q[1], q[0])); vL.subVectors(b, a); const len = vL.length() + 0.002; vL.normalize();
    vF.set(1, 0, dBow((p[0] + q[0]) / 2)).normalize(); vN.crossVectors(vF, vL).normalize(); vF.crossVectors(vL, vN);
    m4.makeBasis(vN, vF, vL.clone().multiplyScalar(len)).setPosition(a.add(b).multiplyScalar(0.5)); honey.setMatrixAt(i, m4); honeyBack.setMatrixAt(i, m4);
  });
  g.add(honey, honeyBack);
  const dashPos = [];
  for (const k of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) for (let j = -2; j <= 2; j++) if (Math.abs(k) > 1 || Math.abs(j) === 2) dashPos.push([k * D, YC + j * CH]);
  const dashes = new THREE.InstancedMesh(roundedBoxGeo(0.012, 0.0125, 0.054, 0.0035), TM.chrome(), dashPos.length); dashes.name = 'grilleDashes';
  dashPos.forEach(([z, y], i) => { m4.makeRotationY(yaw(z)).setPosition(...at(-0.0085, y, z)); dashes.setMatrixAt(i, m4); });
  g.add(dashes);
  // radiator / shutter slats deep behind the lattice
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 1.032), M.recess()); b.name = 'grilleShutter';      // into the frame on both sides
    b.position.set(X0 - 0.096, 0.862 + i * 0.034, 0); b.rotation.z = 0.5; g.add(b); }

  for (const [y, d] of [[0.8545, 0.0014], [1.1455, -0.0014]]) add(sweep(line(y, -0.515, 0.515), [[-0.0012, -0.062], [-0.0012, -0.0050], [0.0012, -0.0050], [0.0012, -0.062]], X0), M.honey(), 'grilleInnerFrame'), void d;     // black ledge inside each bar; the lattice ends on it
  // Ford oval (ford-oval.js): blue field with silver letters standing on it, in a domed chrome rim that is broader at the sides than above and below; the front camera's hole at the rim's
  // foot. Half sizes from 9575: rim 176 x 79 mm, field 138 x 53
  const OW = 0.176, OH = 0.079, FW = 0.138, FH = FW * OVAL;
  { const K = [[0, -0.0190], [0.02, -0.0005], [0.09, 0.0100], [0.20, 0.0150], [0.34, 0.0178], [0.52, 0.0190], [0.70, 0.0180], [0.84, 0.0146], [0.94, 0.0090], [0.985, 0.0030], [1, -0.0320]], P = (a, [k, h]) => { const c = Math.cos(a), s = Math.sin(a); return at(h, YC + s * lerp(FH - 0.0012, OH, k), c * lerp(FW - 0.0012, OW, k)); };
    add(patch((u, v) => P(u * Math.PI * 2, K[Math.round(v * (K.length - 1))]), 96, K.length - 1), chrome, 'fordOvalRim', g, true); }
  const dome = (y, z) => 0.0115 - 0.0040 * ((z / FW) ** 2 + (y / FH) ** 2);
  const badge = add(patch((u, v) => { const a = u * Math.PI * 2, z = Math.cos(a) * FW * v, y = Math.sin(a) * FH * v; return at(dome(y, z), YC + y, z); }, 72, 6), fordOvalMat(false), 'fordOval');
  { const uv = badge.geometry.attributes.uv, p = badge.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 - (p.getZ(i) / FW) * 0.5, 0.5 + ((p.getY(i) - YC) / FH) * 0.5); }
  badge.material.side = THREE.DoubleSide;
  add(fordLetters((x, y, h) => at(dome(y * FW, x * FW) + h, YC + y * FW, -x * FW), { height: 0.0022, back: 0.0010 }), TM.badgeSilver(), 'fordOvalScript');
  { const c = add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.003, 20).rotateZ(-Math.PI / 2 + 0.12), M.recess(), 'frontCamera'); c.position.set(...at(0.0182, YC - OH + 0.0140, 0)); }

  // ------------------------------------------------------- lamps (each side)
  const flat = [[-0.0152, -0.050], [-0.0124, -0.0022], [-0.0106, 0], [0.0106, 0], [0.0124, -0.0022], [0.0152, -0.050]];
  const mixP = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (const s of [1, -1]) {
    const mir = (pts) => pts.map(([z, y]) => [s * z, y]);
    const L = new THREE.Group(); L.name = s > 0 ? 'headlampR' : 'headlampL'; g.add(L);
    // the ribbon: carries the top bar on, two U-turns, nose, and back into the bottom bar
    const rib = fillet([[ZL + 0.0012, 1.1655], [0.8455, 1.1655], [0.8615, 1.1465], [0.8615, 1.0860], [0.8290, 1.0455], [0.6240, 1.0455], [0.6125, 1.0340], [0.6125, 0.9695], [0.6240, 0.9580], [0.8470, 0.9580], [0.8635, 0.9390], [0.8635, 0.8400], [ZL + 0.0052, 0.8400]], [0, 0.014, 0.020, 0.020, 0.014, 0.008, 0.008, 0.008, 0.008, 0.014, 0.020, 0.030, 0], 8, false);
    const rp = dense(rib, 0.009);
    add(ribbonGeo(mir(rp), flat, X0, s, (z, y) => (y > 0.95 && y < 1.055 ? 1 + 0.42 * ss(0.640, 0.622, z) : 1), CUT), chrome, 'lampRibbon', L, true);
    // gloss-black plate the ribbon stands on, with the three windows cut out
    const win = { up: [[0.647, 1.147], [0.8315, 1.147], [0.8315, 1.0985], [0.8085, 1.0680], [0.647, 1.0680]], lo: [[0.643, 0.9395], [0.8345, 0.9395], [0.8345, 0.8880], [0.8205, 0.8600], [0.643, 0.8600]], slot: [[0.667, 1.0215], [0.8740, 1.0215], [0.8740, 0.9850], [0.667, 0.9850], [0.655, 0.9950], [0.655, 1.0115]] };
    const holes = { up: fillet(mir(win.up), 0.004, 3), lo: fillet(mir(win.lo), [0.004, 0.004, 0.012, 0.012, 0.004], 4), slot: fillet(mir(win.slot), 0.004, 3) };
    const plate = [[0.5985, 1.1935], [0.618, 1.1985], ...fillet([[0.63, 1.2005], [0.8635, 1.2005], [0.8925, 1.1680], [0.8960, 1.1000], [0.8960, 0.9500], [0.8920, 0.8770], [0.8640, 0.8080], [0.62, 0.8065]], [0, 0.022, 0.05, 0, 0.05, 0.06, 0.012, 0], 5, false).slice(1, -1), [0.590, 0.8065], [0.590, 0.8570], [0.632, 0.8640], [0.632, 0.9320], [0.610, 0.9390], [0.580, 0.9610], [0.580, 1.0340], [0.610, 1.0620], [0.632, 1.0740], [0.632, 1.1370], [0.590, 1.1430]];
    add(onFace(mir(plate), [holes.up, holes.lo, holes.slot], -0.036, { cell: 0.016, k: 2, roll: 0.0022, skirt: -0.010, holeSkirt: -0.004, step: 0.012 }), gloss, 'lampPlate', L);
    for (const [k, d] of [['up', -0.108], ['lo', -0.108], ['slot', -0.060]]) add(tubGeo(holes[k], X0, () => -0.037, d, 0.0004), gloss, 'lampWindow_' + k, L);

    // reflectors behind the windows: a clean faceted bowl per beam with its LED under a small shade, and a finely fluted strip in the slot
    const bowl = (z0, z1, y0, y1, yc) => patch((u, v) => {
      const n = 11, f = u * n, i = Math.min(n - 1, Math.floor(f)), zf = (q) => { const a = q / n < 0.40 ? -0.55 - 0.40 * (0.40 - q / n) / 0.40 : (q / n - 0.62) / 0.40; return -0.034 * (1 - a * a); };     // flat facets side by side, each one curved up and down
      const b = (y0 + (y1 - y0) * v - yc) / ((y1 - y0) / 2), h = zf(i) + (zf(i + 1) - zf(i)) * (f - i);
      return at(-0.050 + h * (1 - 0.62 * b * b) , y0 + (y1 - y0) * v, s * (z0 + (z1 - z0) * u));
    }, 44, 16, { flip: s > 0 });
    const fluted = (z0, z1, y0, y1, h, n, amp, dir) => facet(patch((u, v) => { const t = dir ? v : u; return at(h - amp * Math.abs((t * n) % 1 - 0.5) * 2, y0 + (y1 - y0) * v, s * (z0 + (z1 - z0) * u)); }, dir ? 8 : n * 2, dir ? n * 2 : 4, { flip: s > 0 }));
    for (const [yc, y0, y1, zo, arr, garr, nm] of [[1.1075, 1.062, 1.153, 0.838, out.lamps.low, out.lamps.glowLow, 'lowBeam'], [0.8998, 0.853, 0.946, 0.841, out.lamps.high, out.lamps.glowHigh, 'highBeam']]) {
      add(bowl(0.6900, zo, y0, y1, yc), M.reflector(), nm + 'Reflector', L);                                        // upright facets inboard, the bowl outboard
      add(patch((u, v) => at(-0.052 - 0.052 * u, y0 + (y1 - y0) * v, s * 0.6900), 1, 1), M.recess(), nm + 'Wall', L);
      add(patch((u, v) => at(-0.098, y0 + (y1 - y0) * v, s * (0.636 + 0.056 * u)), 4, 1, { flip: s > 0 }), M.recess(), nm + 'Back', L);       // clear, deep and dark beside the reflector
      const zc = 0.777, shade = add(roundedBoxGeo(0.034, 0.0028, 0.022, 0.0012), gloss, nm + 'Shade', L); shade.position.set(...at(-0.074, yc + 0.0085, s * zc)); shade.rotation.y = yaw(s * zc);
      const e = add(new THREE.BoxGeometry(0.010, 0.0046, 0.016), null, nm + 'LED', L); e.position.set(...at(-0.0645, yc + 0.0046, s * zc)); e.rotation.y = yaw(s * zc); arr.push(e);
      // lit, the whole pocket shines: light spread over the reflector, added on top of it (2772)
      const gl = add(patch((u, v) => at(-0.0395, yc - 0.0390 + 0.078 * v, s * (0.650 + 0.180 * u)), 8, 1, { flip: s > 0 }), new THREE.MeshBasicMaterial({ name: 'lampGlow', map: pocketGlow(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }), nm + 'Glow', L);
      gl.visible = false; gl.receiveShadow = false; gl.renderOrder = 1; gl.userData.noMerge = gl.userData.noPick = true; gl.material.userData.unique = true; garr.push(gl);
    }
    add(fluted(0.6500, 0.8800, 0.980, 1.0265, -0.0480, 64, 0.0016, false), M.reflector(), 'centerFlute', L);

    // frosted LED light guide, and the chrome surround from its outer edge back to the lamp's edge
    out.lamps.drl.push(add(band(mir(W0), mir(W1), [[0, -0.060], [0, -0.0330], [0.16, -0.0282], [0.50, -0.0268], [0.84, -0.0282], [0.985, -0.0330], [0.985, -0.060]], X0), M.honey(), 'drlGuide', L));
    for (const [f0, f1] of [[0.012, 0.100], [0.905, 0.985]]) add(band(mir(W0), mir(W1), [[f0, -0.0322], [f0 + 0.012, -0.0284], [f1 - 0.012, f1 > 0.5 ? -0.0286 : -0.0272], [f1, f1 > 0.5 ? -0.0322 : -0.0276]], X0), M.guideEdge(), 'drlGuideEdge', L);      // the clear plastic is darker along its borders, lit or not
    const back = (z) => -0.046 - 0.026 * ss(0.64, 0.86, z);                                                       // the edge falls away toward the corner
    add(surround(mir(W1), mir(W2), back, X0), chrome, 'lampSurround', L, true);
    for (const [a, b, c, d] of TIPS) add(surround(mir(resample([a, b], 9)), mir(resample([c, d], 9)), back, X0), chrome, 'lampSurroundTip', L);
    { const n = W0.length, in3 = W0.map((p, i) => { const a = W0[Math.max(0, i - 1)], b = W0[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + ((b[1] - a[1]) / l) * 0.0032, p[1] - ((b[0] - a[0]) / l) * 0.0032]; }); in3[0] = [0.6035, 1.1925]; in3[n - 1] = [0.5980, 0.8135];
      add(band(mir(in3), mir(W0), [[0, -0.060], [0, -0.0300], [0.45, -0.0280], [1.20, -0.0306]], X0), chrome, 'lampGuideTrim', L); }   // thin bright line along the guide's inner edge
    // amber marker set into the surround on the body side, pointed at both ends (6271)
    const zAt = (P, y) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (a[0] > 0.90 && (a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) return a[0] + (b[0] - a[0]) * (a[1] - y) / (a[1] - b[1]); } return P[Math.floor(P.length / 2)][0]; };
    const ambAt = (u, v, lift, grow = 0) => {
      const y = 0.9010 - grow + (0.2070 + 2 * grow) * v, e = Math.min(1, Math.min(v, 1 - v) / 0.065), f0 = 0.30 - grow * 9, f1 = 0.70 + grow * 9, f = f1 + (f0 - f1) * (1 - u) * (0.10 + 0.90 * e), z0 = zAt(W1, y), z1 = zAt(W2, y), z = z0 + (z1 - z0) * f, h = -0.0265 + (back(z) + 0.0265) * f;
      return [X0 + h - frontBow(z) + lift * 0.45, y, s * (z + lift)];
    }, amb = (lift, grow) => patch((u, v) => ambAt(u, v, lift, grow), 8, 44, { flip: s > 0 }); amb.at = ambAt;
    add(amb(0.0010, 0.0038), M.honey(), 'sideMarkerFrame', L);
    // lens in three parts (6271): fine prisms above and below, upright ribs over the lamp in the middle, which is the bright spot when it is lit
    const prisms = (v0, v1, nu, nv, up) => { const P = amb.at, pos = [], q3 = (...p) => pos.push(...p.flat()); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const u0 = i / nu, u1 = (i + 1) / nu, a0 = v0 + (v1 - v0) * j / nv, a1 = v0 + (v1 - v0) * (j + 1) / nv, A = P(u0, a0, 0.0022), B = P(u1, a0, 0.0022), C = P(u1, a1, 0.0022), D = P(u0, a1, 0.0022); if (up) { const E = P((u0 + u1) / 2, a0, 0.0032), F = P((u0 + u1) / 2, a1, 0.0032); q3(A, E, F, A, F, D, E, B, C, E, C, F); } else { const T = P((u0 + u1) / 2, (a0 + a1) / 2, 0.0031); q3(A, B, T, B, C, T, C, D, T, D, A, T); } } if (s > 0) for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
    out.lamps.turnF.push(add(prisms(0, 0.420, 6, 22), null, 'sideMarkerAmber', L), add(prisms(0.580, 1, 6, 22), null, 'sideMarkerAmber', L)); out.lamps.turnSpot.push(add(prisms(0.420, 0.580, 12, 1, true), null, 'sideMarkerAmber', L));
    // black gasket in the gap round the lamp
    { const P = lampOutline(0.0016); add(sweep(mir(P), [[-0.012 * s, -0.0885], [0.0045 * s, -0.0885]].sort((a, b) => a[0] - b[0]), X0, { capEnds: false }), M.recess(), 'lampGasket', L); }

    // duct beside the grille: satin grey frame, dark box, hex mesh on its slanted outboard wall, notched round the ribbon's nose
    const bzOut = fillet(mir([[0.531, 1.1395], [0.6395, 1.1410], [0.6395, 1.0700], [0.6140, 1.0600], [0.5870, 1.0330], [0.5870, 0.9630], [0.6130, 0.9400], [0.6395, 0.9350], [0.6395, 0.8660], [0.529, 0.8600], [0.506, 0.8820], [0.506, 1.1130]]), 0.005, 3);
    const bzIn = fillet(mir([[0.539, 1.1255], [0.6250, 1.1270], [0.6250, 1.0815], [0.6050, 1.0735], [0.5720, 1.0400], [0.5720, 0.9560], [0.6040, 0.9270], [0.6250, 0.9220], [0.6250, 0.8800], [0.540, 0.8750], [0.520, 0.8930], [0.520, 1.1085]]), 0.004, 3);
    add(onFace(bzOut, [bzIn], -0.010, { cell: 0.012, k: 2, roll: 0.0028, skirt: -0.005, holeSkirt: -0.005, step: 0.012 }), M.bezel(), 'lampInnerBezel', L);
    add(tubGeo(bzOut, X0, () => -0.0125, -0.060, 0.0), M.honey(), 'bezelRim', L);
    add(tubGeo(bzIn, X0, () => -0.012, -0.085, 0.0), M.recess(), 'bezelDuct', L);
    const wall = (z) => -0.018 - 0.060 * (0.625 - z) / 0.070;
    add(patch((u, v) => at(wall(0.555 + 0.070 * u) - 0.003, 0.876 + 0.250 * v, s * (0.555 + 0.070 * u)), 4, 1, { flip: s > 0 }), M.recess(), 'bezelDuctWall', L);
    { const verts = [], tris = [], cz = 0.0168, cy = 0.0170;
      for (let r = 0; r < 15; r++) for (let c = 0; c < 4; c++) {
        const z = 0.5655 + c * cz, y = 0.8875 + r * cy * 0.98 + (c % 2) * cy * 0.49; if (y > 1.1160 || z + 0.0095 > 0.6245 + 0.004) continue;
        const R1 = 0.0098, R2 = 0.0083, base = verts.length;
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; for (const R of [R2, R1]) { const zz = z + Math.cos(a) * R; verts.push(vtx(X0, wall(zz) + 0.0005, y + Math.sin(a) * R, s * zz, 1, 0, -s * 0.8)); } }
        for (let k = 0; k < 6; k++) { const a = base + k * 2, b = base + ((k + 1) % 6) * 2; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
      }
      add(meshGeo(verts, tris), M.bezel(), 'bezelHexMesh', L); }

    // one clear lens over the whole lamp: just off the ribbon, down onto the light guide, round the surround
    const lz = [[ZL + 0.0185, 1.1945], [ZL + 0.0060, 1.1770], [ZL + 0.0014, 1.1525], [0.6400, 1.1510], [0.6400, 1.0700], [0.6155, 1.0600], [0.5965, 1.0410], [0.5965, 0.9630], [0.6155, 0.9430], [0.6400, 0.9340], [0.6400, 0.8560], [ZL + 0.0110, 0.8515], [ZL + 0.0040, 0.8260], [0.6020, 0.8120]];
    const edge = W1.map((p, i) => mixP(p, W2[i], 0.90)).reverse(), lens = [...lz, ...edge], dEdge = (z, y) => { let m = 1e9; for (let i = 1; i < W2.length; i++) { const [az, ay] = W2[i - 1], dz = W2[i][0] - az, dy = W2[i][1] - ay, t = Math.max(0, Math.min(1, ((z - az) * dz + (y - ay) * dy) / (dz * dz + dy * dy || 1))), ez = z - az - dz * t, ey = y - ay - dy * t; if (ez * ez + ey * ey <= m * m * 1.000001) m = Math.min(m, Math.hypot(ez, ey)); } return m; };
    const lensH = (zz, y) => { const z = Math.abs(zz), q = dEdge(z, y), w = 0.0105, lo = -0.0225; return q < w ? lo + (back(z) + 0.0105 - lo) * (1 - q / w) ** 1.25 : lo + 0.0262 * ss(0.046, 0.066, q); };
    const lg = trimmed(mir(lens), [], X0, lensH, { cell: 0.006 }), lm = add(lg, M.lens(), 'lampLens', L); lm.renderOrder = 2; lm.userData.noPick = true;
  }

  // ----------------------------------------------------------------- bumper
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
  return g;
}

/** Ribbon swept along path [[z, y], …]: like sweep(), with a width factor per point and both ends cut on the bars' slant. */
function ribbonGeo(path, section, X0, s, width, cut) {
  const n = path.length, dirs = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], z = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(z, y) || 1; return [z / l, y / l]; });
  const verts = [], tris = [], K = section.length, rows = []; for (let j = 0; j < K - 1; j++) rows.push([j, 0], [j, 1]);
  path.forEach(([z, y], i) => {
    const [tz, ty] = dirs[i], w = width(Math.abs(z), y);
    // corners: widen so both edges keep their distance
    const a = i > 0 ? dirs[i - 1] : dirs[i], b = i < n - 1 ? dirs[i + 1] : dirs[i], c = Math.max(0.94, Math.sqrt(Math.max(0.3, (1 + a[0] * b[0] + a[1] * b[1]) / 2)));
    const end = i === 0 ? (y > 1 ? 1 : -1) : i === n - 1 ? (path[i][1] > 1 ? 1 : -1) : 0;
    for (const [j, e] of rows) {
      const q = section[j + e], u = section[j], v = section[j + 1], dx = v[0] - u[0], dh = v[1] - u[1], l = Math.hypot(dx, dh) || 1, N = [-dh / l, dx / l], off = q[0] * w / c;
      const Z = z - ty * off, Y = y + tz * off, sh = end ? s * end * cut * (Y - y) : 0;
      verts.push(vtx(X0, q[1], Y, Z + sh, N[1], N[0] * tz, -N[0] * ty));
    }
  });
  const R = rows.length; for (let i = 0; i < n - 1; i++) for (let j = 0; j < R; j += 2) { const a = i * R + j, b = a + R; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
  return meshGeo(verts, tris);
}
/** Chrome round the light guide: a rounded inner bead, then a facet falling back to the lamp's edge at depth back(z). */
function surround(C0, C1, back, X0) {
  const F = [[-0.10, 0.075, 1], [0.04, 0, 1], [0.22, 0.05, 1], [0.55, 0.42, 1], [0.86, 0.80, 1], [0.96, 0.93, 1], [1, 1, 1], [1, 1, 2]], pos = [], idx = [], n = C0.length, K = F.length;
  C0.forEach((a, i) => { const b = C1[i], hb = back(Math.abs(b[0])); for (const [f, g, w] of F) { const z = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, h = w === 2 ? hb - 0.016 : -0.0285 + (hb + 0.0285) * g; pos.push(X0 + h - frontBow(z), y, z); } });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = a + K; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  // outward = forward or away from the lamp's middle
  { const p = geo.attributes.position, m = geo.attributes.normal; let d = 0; for (let i = 0; i < p.count; i++) d += m.getX(i); if (d < 0) { const I = geo.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } geo.computeVertexNormals(); } }
  return geo;
}
