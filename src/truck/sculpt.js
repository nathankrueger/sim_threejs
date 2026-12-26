// Sculpting tools for moulded interior parts. Everything is authored as (x, y, n): x forward, y up,
// n = how far the surface stands off its base plane toward the cabin. Output is right-side convention
// (n becomes -z), so left-hand parts reuse the same geometry through their group's negative z scale.
import { made } from '../core/made.js';
import * as THREE from 'three';

export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
/** depth lost to a quarter-round edge of radius r at distance d from it */
export const edge = (d, r) => (d >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - Math.max(0, d)) ** 2)));

/** Round polygon corners; radius shared or per corner. */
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
/** Subdivide long edges. */
export function dense(pts, step = 0.02, closed = false) {
  const out = [], n = pts.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * (j / k), a[1] + (b[1] - a[1]) * (j / k)]);
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
/** n points evenly spaced along a polyline */
export function resample(pts, n) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
  const out = [], T = L[L.length - 1]; let j = 1;
  for (let i = 0; i < n; i++) { const s = (T * i) / (n - 1); while (j < pts.length - 1 && L[j] < s) j++; const t = (s - L[j - 1]) / (L[j] - L[j - 1] || 1); out.push(pts[j].map((v, k) => pts[j - 1][k] + (v - pts[j - 1][k]) * Math.min(1, Math.max(0, t)))); }
  return out;
}
/** signed distance to a closed polygon set (positive inside) */
export function sdf(loops) {
  const S = []; for (const L of loops) L.forEach((p, i) => { const q = L[(i + 1) % L.length]; const dx = q[0] - p[0], dy = q[1] - p[1]; S.push(p[0], p[1], dx, dy, dx * dx + dy * dy || 1); });
  const F = new Float64Array(S), n = F.length, RUN = 40, B = new Float64Array(Math.ceil(n / RUN) * 4);      // boxes round every eight edges: most of them are farther away than the nearest edge so far, and level with none
  for (let r = 0, b = 0; r < n; r += RUN, b += 4) { B[b] = B[b + 1] = 1e9; B[b + 2] = B[b + 3] = -1e9; for (let i = r; i < Math.min(n, r + RUN); i += 5) { const x = F[i], y = F[i + 1], u = x + F[i + 2], v = y + F[i + 3]; B[b] = Math.min(B[b], x, u); B[b + 1] = Math.min(B[b + 1], y, v); B[b + 2] = Math.max(B[b + 2], x, u); B[b + 3] = Math.max(B[b + 3], y, v); } }
  let last = 0; return (x, y) => {
    let m = 1e9, c = false; const run = (r, near, level) => { for (let i = r, end = Math.min(n, r + RUN); i < end; i += 5) {
      const ax = F[i], ay = F[i + 1], dx = F[i + 2], dy = F[i + 3], px = x - ax, py = y - ay;
      if (level && (ay > y) !== (ay + dy > y) && x < (dx * py) / dy + ax) c = !c;
      if (near) { let t = (px * dx + py * dy) / F[i + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - dx * t, ey = py - dy * t, e = ex * ex + ey * ey; if (e < m) { m = e; last = r; } }
    } };
    const first = last; run(first, true, false);                                  // neighbouring questions have the same nearest edge
    for (let r = 0, b = 0; r < n; r += RUN, b += 4) { const u = x < B[b] ? B[b] - x : x > B[b + 2] ? x - B[b + 2] : 0, v = y < B[b + 1] ? B[b + 1] - y : y > B[b + 3] ? y - B[b + 3] : 0, near = r !== first && (u * u + v * v) * 0.999999 <= m, level = y >= B[b + 1] && y <= B[b + 3]; if (near || level) run(r, near, level); }
    m = Math.sqrt(m); return c ? m : -m;
  };
}

function build(pos, nor, idx, uvScale = 2.5) {
  // wind every triangle to agree with its normals
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const s = (uy * vz - uz * vy) * (nor[a] + nor[b] + nor[c]) + (uz * vx - ux * vz) * (nor[a + 1] + nor[b + 1] + nor[c + 1]) + (ux * vy - uy * vx) * (nor[a + 2] + nor[b + 2] + nor[c + 2]);
    if (s < 0) { const q = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = q; }
  }
  const g = new THREE.BufferGeometry(), uv = new Float32Array((pos.length / 3) * 2);
  for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) { uv[j] = pos[i] * uvScale; uv[j + 1] = (pos[i + 1] + pos[i + 2]) * uvScale; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

/**
 * A moulded skin: polygon with holes, displaced by nf(x, y), edges rolled over with radius `roll` and closed by
 * a side wall (`skirt` = n where the wall ends; per loop, null = none). The field is an adaptive grid (cells split
 * k × k near its boundary and wherever fine(x, y) says so, no T-junctions); the rolled edge is a separate band of
 * rings that follows the contour exactly, so lips stay clean on diagonals. Normals are analytic.
 * `rows`: groups of y values that must fall on neighbouring rows of the fine grid (creases; `fine` has to cover them).
 * `rollOuter`: another radius for the outer contour (0: the field simply ends there). `skip(x, y)`: no rolled edge there (a hole that runs out over the contour).
 */
export function relief(...a) { return made('sculpt.relief', reliefNow, a); }
function reliefNow(outer, holes, nf, { cell = 0.016, roll = 0.008, skirt = 0, holeSkirt = null, fine = null, k = 3, step = 0.022, tuck = 0.00012, rows = null, rollOuter = roll, skip = null } = {}) {
  const loops = [outer, ...holes], sd = sdf(loops), sdO = rollOuter === roll ? null : sdf([outer]), sdH = sdO && sdf(holes), inside = sdO ? (x, y) => Math.min(sdO(x, y) - rollOuter, -sdH(x, y) - roll) : (x, y) => sd(x, y) - roll;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of outer) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const nx = Math.ceil((x1 - x0) / cell), ny = Math.ceil((y1 - y0) / cell), hx = (x1 - x0) / (nx * k), hy = (y1 - y0) / (ny * k), W = nx * k + 1;
  const knots = [[0, y0]]; for (const g of rows || []) { let j = Math.round((g[0] - y0) / hy); if (j <= knots[knots.length - 1][0]) j = knots[knots.length - 1][0] + 1; g.forEach((v, q) => knots.push([j + q, v])); } knots.push([ny * k, y1]);
  const YR = Float64Array.from({ length: ny * k + 2 }, (_, j) => { let q = 1; while (q < knots.length - 1 && knots[q][0] < j) q++; const [a, p] = knots[q - 1], [b, r] = knots[q]; return p + ((r - p) * (j - a)) / (b - a); }), yAt = rows ? (j) => { const i = Math.floor(j); return YR[i] + (YR[i + 1] - YR[i]) * (j - i); } : (j) => y0 + j * hy;
  const pos = [], nor = [], idx = [], NODES = W * (ny * k + 1), ids = new Map(), dc = new Float64Array(NODES).fill(NaN);
  const dist = (i, j) => { const q = j * W + i; let d = dc[q]; if (d !== d) d = dc[q] = inside(x0 + i * hx, yAt(j)); return d; };
  const grad = (x, y) => { const e = 0.0005; return [-(nf(x + e, y) - nf(x - e, y)) / (2 * e), -(nf(x, y + e) - nf(x, y - e)) / (2 * e)]; };
  const put = (key, x, y) => {
    let v = ids.get(key); if (v !== undefined) return v;
    const [a, b] = grad(x, y), l = Math.hypot(a, b, 1); pos.push(x, y, -nf(x, y)); nor.push(a / l, b / l, -1 / l); v = pos.length / 3 - 1; ids.set(key, v); return v;
  };
  const V = (i, j) => put(j * W + i, x0 + i * hx, yAt(j));
  const tri = (P) => {
    const o = [];
    for (let q = 0; q < 3; q++) {
      const a = P[q], b = P[(q + 1) % 3], da = dist(...a), db = dist(...b);
      if (da >= 0) o.push(V(...a));
      if ((da >= 0) !== (db >= 0)) {
        const ka = a[1] * W + a[0], kb = b[1] * W + b[0], [lo, hi, dl, dh] = ka < kb ? [a, b, da, db] : [b, a, db, da], t = dl / (dl - dh);
        o.push(put((Math.min(ka, kb) + 1) * NODES + Math.max(ka, kb), x0 + (lo[0] + (hi[0] - lo[0]) * t) * hx, yAt(lo[1]) + (yAt(hi[1]) - yAt(lo[1])) * t));
      }
    }
    for (let q = 1; q < o.length - 1; q++) idx.push(o[0], o[q], o[q + 1]);
  };
  const reach = Math.hypot(hx, hy) * k * 0.5, isFine = new Uint8Array((nx + 2) * (ny + 2)), at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= ny ? 0 : isFine[j * nx + i]);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const cx = x0 + (i + 0.5) * k * hx, cy = yAt((j + 0.5) * k); isFine[j * nx + i] = Math.abs(sd(cx, cy) - roll) < reach || (fine && fine(cx, cy)) ? 1 : 0; }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const I = i * k, J = j * k;
    if (at(i, j)) { for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) { const p = [I + a, J + b], q = [I + a + 1, J + b], r = [I + a + 1, J + b + 1], s = [I + a, J + b + 1]; if ((a + b) & 1) { tri([p, q, r]); tri([p, r, s]); } else { tri([p, q, s]); tri([q, r, s]); } } continue; }
    if (dist(I, J) < 0) continue;
    const ring = [], side = (f, from, to) => { const m = f ? k : 1; for (let q = 0; q < m; q++) ring.push([from[0] + ((to[0] - from[0]) * q) / m, from[1] + ((to[1] - from[1]) * q) / m]); };
    side(at(i, j - 1), [I, J], [I + k, J]); side(at(i + 1, j), [I + k, J], [I + k, J + k]); side(at(i, j + 1), [I + k, J + k], [I, J + k]); side(at(i - 1, j), [I, J + k], [I, J]);
    if (ring.length === 4) { const v = ring.map((p) => V(...p)); idx.push(v[0], v[1], v[2], v[0], v[2], v[3]); }
    else { const c = put(-1 - (j * nx + i), x0 + (I + k / 2) * hx, yAt(J + k / 2)), v = ring.map((p) => V(...p)); for (let q = 0; q < v.length; q++) idx.push(c, v[q], v[(q + 1) % v.length]); }
  }
  // rolled edge + side wall, ring by ring along each contour
  const A = [0, 0.25, 0.5, 0.75, 1].map((t) => (t * Math.PI) / 2);
  loops.forEach((L, li) => {
    const to = li === 0 ? skirt : holeSkirt, rl = li === 0 ? rollOuter : roll, P = dense(L, step, true).filter((p, i, a) => { const q = a[(i + 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5; }), n = P.length, base = pos.length / 3;
    const N = P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], q = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l]; }, u = q(a, p), v = q(p, b); let x = u[0] + v[0], y = u[1] + v[1]; const l = Math.hypot(x, y) || 1; x /= l; y /= l; const m = 1 / Math.max(0.55, Math.abs(x * u[0] + y * u[1])), e = 0.0008 / m; x *= m; y *= m; return sd(p[0] + x * e, p[1] + y * e) > sd(p[0] - x * e, p[1] - y * e) ? [x, y] : [-x, -y]; });
    let R = 0; const wall = to !== null && to !== undefined;
    P.forEach((p, i) => {
      const [ix, iy] = N[i], r = rl; let q = 0;
      const push = (d, dn, c, s) => { const x = p[0] + ix * d, y = p[1] + iy * d, [a, b] = grad(x, y); let u = a * s - ix * c, v = b * s - iy * c; const l = Math.hypot(u, v, s) || 1; pos.push(x, y, -(nf(x, y) - dn)); nor.push(u / l, v / l, -s / l); q++; };
      if (wall) { const nb = typeof to === 'function' ? to(p[0], p[1]) : to, top = nf(p[0], p[1]) - r; const il = Math.hypot(ix, iy); pos.push(p[0], p[1], -Math.min(top, nb)); nor.push(-ix / il, -iy / il, 0); q++; }
      if (r > 0) { for (const an of A) push(r * (1 - Math.cos(an)), r * (1 - Math.sin(an)), Math.cos(an), Math.sin(an)); push(r + 0.0015, tuck, 0, 1); push(r + Math.max(0.0015, Math.min(0.0065, sd(p[0] + ix * 0.02, p[1] + iy * 0.02) * 0.8)), tuck * 1.25, 0, 1); }      // runs on just under the field, so narrow tips stay closed
      else push(0, 0, 0, 1);
      R = q;
    });
    for (let i = 0; i < n; i++) { if (skip && skip(...P[i]) && skip(...P[(i + 1) % n])) continue; for (let j = 0; j < R - 1; j++) { const a = base + i * R + j, b = base + ((i + 1) % n) * R + j; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  });
  return build(pos, nor, idx);
}

/** Skin over rows of (x, y, n) points (rows[i][j]); smooth normals, `out` = a reference point the surface faces away from. */
export function loft(rows, { closed = false, flip = false } = {}) {
  const R = rows.length, C = rows[0].length, pos = [], idx = [];
  for (const r of rows) for (const p of r) pos.push(p[0], p[1], -p[2]);
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < (closed ? C : C - 1); j++) { const a = i * C + j, b = i * C + ((j + 1) % C), c = a + C, d = b + C; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const uv = new Float32Array((pos.length / 3) * 2); for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) { uv[j] = pos[i] * 2.5; uv[j + 1] = (pos[i + 1] + pos[i + 2]) * 2.5; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
/** Flat cap over a planar-ish ring of (x, y, n) points (fan around the centroid). */
export function cap(ring, dir) {
  const c = [0, 0, 0]; ring.forEach((p) => p.forEach((v, k) => { c[k] += v / ring.length; }));
  const pos = [], nor = [], idx = [], d = Math.hypot(...dir), N = [dir[0] / d, dir[1] / d, -dir[2] / d];
  for (const p of [c, ...ring]) { pos.push(p[0], p[1], -p[2]); nor.push(...N); }
  for (let i = 0; i < ring.length; i++) idx.push(0, 1 + i, 1 + ((i + 1) % ring.length));
  return build(pos, nor, idx);
}
/** a path that is asked only at its own points: a tube along it has one ring at each of them */
class Knots extends THREE.Curve {
  constructor(P, closed) { super(); this.P = P; this.closed = closed; this.n = closed ? P.length : P.length - 1; }
  at(i) { const n = this.P.length; return this.P[this.closed ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i))]; }
  getPointAt(t, out = new THREE.Vector3()) { return out.copy(this.at(Math.round(t * this.n))); }
  getTangentAt(t, out = new THREE.Vector3()) { const i = Math.round(t * this.n); return out.subVectors(this.at(i + 1), this.at(i - 1)).normalize(); }
}
/** Round bead along (x, y, n) points. `rings`: one ring at each point, close together in the corners, far apart on straight runs; otherwise `per` rings a point, evenly spread. */
export function bead(pts, r, { seg = 6, closed = false, tension = 0.1, per = 2, rings = false } = {}) {
  if (rings) { const k = new Knots(pts.map((p) => new THREE.Vector3(p[0], p[1], -p[2])), closed); return new THREE.TubeGeometry(k, k.n, r, seg, closed); }
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], -p[2])), closed, 'catmullrom', tension);
  return new THREE.TubeGeometry(c, Math.max(2, Math.round(pts.length * per)), r, seg, closed);
}
/** Saddle stitching baked into one geometry: n short threads along p(t) → (x, y, n). */
export function stitches(p, n, r = 0.0006, fill = 0.62) {
  const pos = [], nor = [], idx = [], A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = p((i + (1 - fill) / 2) / n), b = p((i + (1 + fill) / 2) / n); A.set(a[0], a[1], -a[2]); B.set(b[0], b[1], -b[2]); T.subVectors(B, A).normalize(); U.set(0, 0, 1).cross(T).normalize(); V.crossVectors(T, U);
    const base = pos.length / 3;
    for (const P of [A, B]) for (let k = 0; k < 4; k++) { const an = (k / 4) * Math.PI * 2 + Math.PI / 4, c = Math.cos(an), s = Math.sin(an), nx = U.x * c + V.x * s, ny = U.y * c + V.y * s, nz = U.z * c + V.z * s; pos.push(P.x + nx * r, P.y + ny * r, P.z + nz * r); nor.push(nx, ny, nz); }
    for (let k = 0; k < 4; k++) { const a0 = base + k, a1 = base + ((k + 1) % 4); idx.push(a0, a1, a0 + 4, a1, a1 + 4, a0 + 4); }
  }
  return build(pos, nor, idx);
}

/** A smooth function of two coordinates, evaluated only on a lattice of step h (each node once, when first needed) and interpolated bicubically (Catmull-Rom) in between. */
export function lattice(f, h) {
  const node = new Map(), at = (i, j) => { const k = i * 65536 + j; let v = node.get(k); if (v === undefined) node.set(k, v = f(i * h, j * h)); return v; };
  const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  return (x, y) => { const u = x / h, v = y / h, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, R = (q) => cr(at(q, j - 1), at(q, j), at(q, j + 1), at(q, j + 2), t); return cr(R(i - 1), R(i), R(i + 1), R(i + 2), s); };
}

/** Frame of a surface P(s, t): point, unit tangent along s, unit tangent up, outward normal. */
export function frameAt(P, s, t, h) {
  const a = P(s - h, t), b = P(s + h, t), c = P(s, t - h), d = P(s, t + h), S = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), T = new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2]), N = S.clone().cross(T).normalize();
  return [S, N.clone().cross(S), N];
}
/** Lay a relief() onto the surface P(s, t): its x, y become s, t and its height stands along the outward normal. */
export function wrapOn(g, P, h = 0.0015) {
  const p = g.attributes.position, n = g.attributes.normal, I = g.index.array;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i), t = p.getY(i), d = p.getZ(i), q = P(s, t), a = n.getX(i), b = n.getY(i), c = -n.getZ(i);
    // frameAt(P, s, t, h), written out
    const A = P(s - h, t), E = P(s + h, t), C = P(s, t - h), D = P(s, t + h); let sx = E[0] - A[0], sy = E[1] - A[1], sz = E[2] - A[2], l = 1 / (Math.sqrt(sx * sx + sy * sy + sz * sz) || 1); sx *= l; sy *= l; sz *= l;
    const ux = D[0] - C[0], uy = D[1] - C[1], uz = D[2] - C[2]; let nx = sy * uz - sz * uy, ny = sz * ux - sx * uz, nz = sx * uy - sy * ux; l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l;
    const tx = ny * sz - nz * sy, ty = nz * sx - nx * sz, tz = nx * sy - ny * sx;
    p.setXYZ(i, q[0] - nx * d, q[1] - ny * d, q[2] - nz * d); n.setXYZ(i, sx * a + tx * b + nx * c, sy * a + ty * b + ny * c, sz * a + tz * b + nz * c);
  }
  for (let i = 0; i < I.length; i += 3) { const k = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = k; }
  return g;
}
/** Regular grid over P(a, b), a and b in 0..1, with the surface's own normals; faces along Pa × Pb. */
export function gridOn(...a) { return made('sculpt.gridOn', gridOnNow, a); }
function gridOnNow(P, na, nb) {
  const pos = [], nor = [], idx = [], e = 1e-3, c01 = (v) => Math.min(1, Math.max(0, v));
  for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) {
    const a = i / na, b = j / nb, q = P(a, b), A0 = P(c01(a - e), b), A1 = P(c01(a + e), b), B0 = P(a, c01(b - e)), B1 = P(a, c01(b + e));
    const N = new THREE.Vector3(A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]).cross(new THREE.Vector3(B1[0] - B0[0], B1[1] - B0[1], B1[2] - B0[2])).normalize(); pos.push(...q); nor.push(N.x, N.y, N.z);
  }
  for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, c = a + na + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
}

/**
 * Every edge longer than `max` halved until none is left. Whether an edge is split depends on its length alone, so the triangles on
 * both sides of it split alike and no pinholes open (three's TessellateModifier leaves some, seen as dark dots). Returns a new geometry.
 */
export function subdivide(g, max) {
  const names = Object.keys(g.attributes), at = Object.fromEntries(names.map((k) => [k, { n: g.attributes[k].itemSize, v: Array.from(g.attributes[k].array) }])), p = at.position.v, m2 = max * max;
  let I = g.index ? Array.from(g.index.array) : Array.from({ length: g.attributes.position.count }, (_, i) => i), count = g.attributes.position.count;
  const long = (a, b) => (p[a * 3] - p[b * 3]) ** 2 + (p[a * 3 + 1] - p[b * 3 + 1]) ** 2 + (p[a * 3 + 2] - p[b * 3 + 2]) ** 2 > m2;
  for (let pass = 0; pass < 12; pass++) {
    const mid = new Map(), cut = (a, b) => { if (!long(a, b)) return -1; const lo = Math.min(a, b), hi = Math.max(a, b), k = lo * 4194304 + hi; let m = mid.get(k); if (m === undefined) { m = count++; mid.set(k, m); for (const q of names) { const { n, v } = at[q]; for (let i = 0; i < n; i++) v.push((v[a * n + i] + v[b * n + i]) / 2); } } return m; }, out = [];
    for (let t = 0; t < I.length; t += 3) {
      let a = I[t], b = I[t + 1], c = I[t + 2], x = cut(a, b), y = cut(b, c), z = cut(c, a); const n = (x >= 0) + (y >= 0) + (z >= 0);
      if (!n) out.push(a, b, c); else if (n === 3) out.push(a, x, z, x, b, y, z, y, c, x, y, z);
      else { while (n === 1 ? x < 0 : z >= 0) [a, b, c, x, y, z] = [b, c, a, y, z, x]; if (n === 1) out.push(a, x, c, x, b, c); else out.push(x, b, y, a, x, y, a, y, c); }
    }
    I = out; if (!mid.size) break;
  }
  const o = new THREE.BufferGeometry(); for (const k of names) o.setAttribute(k, new THREE.Float32BufferAttribute(at[k].v, at[k].n)); o.setIndex(I); return o;
}
