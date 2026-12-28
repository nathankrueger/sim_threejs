// Shared by grille, headlamps and front bumper (front-face.js, front-lamps.js, front-bumper.js): their materials, and shapes that are drawn flat (h = forward depth from the lamp
// ribbon's face, y, z) and bent by the nose's plan curve, frontBow(z). World frame: +X forward, +Y up, +Z passenger side.
import { made } from '../core/made.js';
import * as THREE from 'three';
import { frontBow, bowSlope } from './dims.js';
import { TM } from './mats.js';
import { relief, wrapOn } from './sculpt.js';

export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const std = (k, o) => once(k, () => { const m = new THREE.MeshStandardMaterial(o); m.name = k; return m; });
export const M = {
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
export function fillet(pts, radii, seg = 6, closed = true) {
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
export function dense(pts, step = 0.02, closed = false) {
  const out = [], n = pts.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * (j / k), a[1] + (b[1] - a[1]) * (j / k)]);
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
export const mirrorPath = (pts) => [...pts, ...pts.slice().reverse().map(([z, y]) => [-z, y])];   // z ≥ 0 half → full contour

/** Indexed geometry from bent vertices with analytic normals; winding made to agree with them. */
export function meshGeo(verts, tris) {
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
export function vtx(X0, h, y, z, nh, ny, nz) {
  const k = nz + bowSlope(z) * nh, l = Math.hypot(nh, ny, k) || 1;
  return { p: [X0 + h - frontBow(z), y, z], n: [nh / l, ny / l, k / l] };
}

/**
 * Sweep an open cross-section [[n, h], ...] (n = in-plane offset to the left of travel, h = forward)
 * along a path [[z, y], ...]. Flats stay flat and corners stay crisp (support points beside each corner).
 */
export function sweep(path, section, X0, { closed = false, capEnds = true, cut = 0 } = {}) {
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
export function trimmed(...a) { return made('front-face.trimmed', trimmedNow, a); }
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
/** Black tub behind an opening: walls along the contour from depth h0 back to h1, seen from inside; out: a rim round something, seen from outside. */
export function tubGeo(loop, X0, h0, h1, grow = 0.003, out = false) {
  const n = loop.length, verts = [], tris = []; let cz = 0, cy = 0; loop.forEach(([z, y]) => { cz += z / n; cy += y / n; });
  const ring = loop.map(([z, y], i) => { const a = loop[(i - 1 + n) % n], b = loop[(i + 1) % n]; let tz = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tz, ty) || 1; let nz = ty / l, ny = -tz / l; if (nz * (z - cz) + ny * (y - cy) < 0) { nz = -nz; ny = -ny; } const s = out ? 1 : -1; return [z + nz * grow, y + ny * grow, nz * s, ny * s]; });
  ring.forEach(([z, y, nz, ny]) => { verts.push(vtx(X0, h0(z, y), y, z, 0, ny, nz), vtx(X0, h1, y, z, 0, ny, nz)); });
  for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
  return meshGeo(verts, tris);
}

/** Strip between two contours of equal shape (point k of one belongs to point k of the other); prof = [[f, h], …], f = 0 on C0 … 1 on C1. */
export function band(C0, C1, prof, X0) {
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

// ------------------------------------------------------------------ placing
/** x of the face of the lamp's chrome ribbon at the centreline */
export const X0 = 5.3845;
export const at = (h, y, z) => [X0 + h - frontBow(z), y, z];
export const facet = (geo) => { const f = geo.toNonIndexed(); f.computeVertexNormals(); return f; };
export const yaw = (z) => Math.atan(bowSlope(z));                       // rotation that faces a flat part along the bow
export const onFace = (outer, holes, h, o) => wrapOn(relief(outer.map(([z, y]) => [-z, y]), holes.map((H) => H.map(([z, y]) => [-z, y])), () => 0, o), (q, y) => at(h, y, -q));   // flat plate with rolled edges on the bowed face
/** Adds meshes to group g: (shape, material, name, parent, throws a shadow) */
export const adder = (g) => (geo, mat, name, parent = g, shadow = false) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; };
