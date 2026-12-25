// Tools for the engine bay (engine-bay*.js): placing parts by the owner's reference photo, shapes with soft edges, castings grown from distance
// fields, and the darkness between the parts.
import { made } from '../core/made.js';
import * as THREE from 'three';
import { hoodRear, hoodSkin, unbowX } from './dims.js';
import { rng } from '../core/noise.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, TAU = Math.PI * 2;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));

// ---------------------------------------------------------------- the camera of ref_engine_bay_2025.png (3000 × 2000), in truck coordinates
// Solved from fourteen corners of the cowl's air slots (known from 2772) and the battery's lid (group 65: 306 × 190 mm); off by 0.4 % of the picture's
// width at most, focal length 25.7 mm (an iPhone's main camera has 26).
const EYE = V(5.1171, 1.8010, 0.6411), ROT = new THREE.Quaternion(-0.28117, 0.48623, 0.13883, 0.81563).normalize(), F = 2228;
const ray = (u, v) => V((u - 1500) / F, (1000 - v) / F, -1).applyQuaternion(ROT);
/** What the photo shows at pixel (u, v), if it is y above the ground; or on the plane x = … / z = … */
export const Q = (u, v, y) => { const d = ray(u, v); return EYE.clone().addScaledVector(d, (y - EYE.y) / d.y); };
export const QX = (u, v, x) => { const d = ray(u, v); return EYE.clone().addScaledVector(d, (x - EYE.x) / d.x); };
export const QZ = (u, v, z) => { const d = ray(u, v); return EYE.clone().addScaledVector(d, (z - EYE.z) / d.z); };

// ---------------------------------------------------------------- collecting: one mesh per material, every piece with its own colour
const _c = new THREE.Color();
export class Bay {
  constructor() { this.bins = new Map(); }
  /** m: material; tint: colour, or a function (p, n) → colour in linear light; uv in metres (or whatever the material's picture wants); ao: how open it is told to be; free: may stand higher than the hood's lining allows */
  put(m, geo, tint = 0xffffff, { uv = 1, ao = 1, free = false } = {}) {
    const n = geo.attributes.position.count, c = new Float32Array(n * 4), P = geo.attributes.position, N = geo.attributes.normal;
    if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i));
    if (typeof tint === 'function') { const p = V(0, 0, 0), q = V(0, 0, 0); for (let i = 0; i < n; i++) { const t = tint(p.fromBufferAttribute(P, i), q.fromBufferAttribute(N, i)); c[i * 4] = t[0]; c[i * 4 + 1] = t[1]; c[i * 4 + 2] = t[2]; c[i * 4 + 3] = ao; } }
    else { _c.set(tint); for (let i = 0; i < n; i++) { c[i * 4] = _c.r; c[i * 4 + 1] = _c.g; c[i * 4 + 2] = _c.b; c[i * 4 + 3] = ao; } }
    if (!geo.attributes.uv) boxUV(geo); if (uv !== 1) { const A = geo.attributes.uv.array; for (let i = 0; i < A.length; i++) A[i] *= uv; }
    geo.userData.c = c; geo.userData.free = free; (this.bins.get(m) || this.bins.set(m, []).get(m)).push(geo); return geo;
  }
  /** → the same without looking at the neighbours: for what moves */
  plain(group) { for (const [m, list] of this.bins) for (const g of list) { const c = g.userData.c; g.setAttribute('color', new THREE.BufferAttribute(c, 4)); g.userData = {}; const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; group.add(q); } }
  /** → one mesh per material, darkened where parts stand close together, and clear of the closed hood (its lining hangs 4 cm under the skin) */
  build(group) {
    const out = [], lim = hoodClear();
    for (const [m, list] of this.bins) {
      let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
      const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), c = new Float32Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
      for (const g of list) { p.set(g.attributes.position.array, a * 3); n.set(g.attributes.normal.array, a * 3); uv.set(g.attributes.uv.array, a * 2); c.set(g.userData.c, a * 4); const J = g.index.array; for (let i = 0; i < J.length; i++) I[b + i] = J[i] + a; const e = a + g.attributes.position.count; if (!g.userData.free) for (let i = a; i < e; i++) { const top = lim(p[i * 3], p[i * 3 + 2]); if (p[i * 3 + 1] > top) p[i * 3 + 1] = top; } a = e; b += J.length; }
      if (!m.map.userData.own) for (let i = 0; i < nv; i++) { const e = 0.0035 + 0.0085 * Math.max(0, n[i * 3 + 1]) ** 2; c[i * 4] += e; c[i * 4 + 1] += e * 0.99; c[i * 4 + 2] += e * 0.96; }      // a film of dust, thicker on what faces up
      out.push({ m, p, n, uv, c, I });
    }
    shade(out);
    for (const { m, p, n, uv, c, I } of out) {
      const g = new THREE.BufferGeometry(), col = new Uint16Array(c.length); for (let i = 0; i < c.length; i++) col[i] = clamp(c[i], 0, 1) * 65535 + 0.5;
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1));
      const q = new THREE.Mesh(g, m); q.name = 'bay_' + m.name; q.castShadow = q.receiveShadow = true; q.userData.noMerge = true; group.add(q);
    }
    return out;
  }
}
/** highest a part may stand under the closed hood, from a table (4 cm grid): hoodSkin is slow. Behind the hood's rear edge there is no limit. */
function hoodClear() {
  const x0 = 3.84, z0 = -0.96, h = 0.04, nx = 41, nz = 50, T = new Float32Array(nx * nz), E = Float32Array.from({ length: 200 }, (_, i) => hoodRear(z0 + i * 0.01) - 0.001);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const z = z0 + k * h, X = clamp(unbowX(x0 + i * h, z), 3.95, 5.245); T[i * nz + k] = hoodSkin(X, z) - 0.052 - (X > 5.12 ? 0.01 : 0); }
  return (x, z) => { if (x < E[Math.max(0, Math.min(199, Math.round((z - z0) * 100)))]) return 9; const u = Math.max(0, Math.min(nx - 1.001, (x - x0) / h)), v = Math.max(0, Math.min(nz - 1.001, (z - z0) / h)), i = u | 0, k = v | 0, p = u - i, q = v - k, o = i * nz + k; return (1 - p) * (T[o] * (1 - q) + T[o + 1] * q) + p * (T[o + nz] * (1 - q) + T[o + nz + 1] * q); };
}

/**
 * Darkness between the parts, worked out once: everything is entered into a grid of 14 mm cells, and from every corner of every part five widening
 * cones look for open air (the hood open, light from above and in front). Goes to the colour's fourth number, which the shader takes as openness.
 */
function shade(list) {
  const h = 0.014, lo = [3.92, 0.80, -0.96], dim = [100, 48, 138], L = [], S = [dim];
  { const [nx, ny, nz] = dim, d = new Float32Array(nx * ny * nz), mark = (x, y, z) => { const i = ((x - lo[0]) / h) | 0, j = ((y - lo[1]) / h) | 0, k = ((z - lo[2]) / h) | 0; if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) d[(k * ny + j) * nx + i] = 1; };
    for (const { p, I } of list) for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], m = Math.max(Math.abs(ux), Math.abs(uy), Math.abs(uz), Math.abs(vx), Math.abs(vy), Math.abs(vz), Math.abs(ux - vx), Math.abs(uy - vy), Math.abs(uz - vz));
      const N = Math.min(120, Math.ceil(m / (h * 0.8))); if (N <= 1) { mark(p[a] + (ux + vx) / 3, p[a + 1] + (uy + vy) / 3, p[a + 2] + (uz + vz) / 3); continue; }
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { const s = i / N, q = j / N; mark(p[a] + ux * s + vx * q, p[a + 1] + uy * s + vy * q, p[a + 2] + uz * s + vz * q); }
    } L.push(d); }
  for (let l = 1; l < 5; l++) { const [ax, ay, az] = S[l - 1], A = L[l - 1], [nx, ny, nz] = [ax, ay, az].map((q) => Math.ceil(q / 2)), d = new Float32Array(nx * ny * nz); for (let k = 0; k < az; k++) for (let j = 0; j < ay; j++) for (let i = 0; i < ax; i++) d[((k >> 1) * ny + (j >> 1)) * nx + (i >> 1)] += A[(k * ay + j) * ax + i] * 0.125; L.push(d); S.push([nx, ny, nz]); }
  const C = [0, 1, 0, 1, 0.8, 0.6, 0, 0.7, -0.4, 0.6, 0.693, 0.7, -0.4, 0.6, -0.693, 0.7], W = 3.1, DX = S.map((q) => q[0]), DY = S.map((q) => q[1]), DZ = S.map((q) => q[2]), H = S.map((_, l) => 1 / (h * (1 << l))), REACH = [0, 1.9, 4.0, 8.2, 16.8].map((q) => q * h);
  for (const { p, n, c } of list) for (let v = 0, e = p.length / 3; v < e; v++) {
    const o = v * 3, nx = n[o], ny = n[o + 1], nz = n[o + 2], x = p[o] + nx * h * 1.2 - lo[0], y = p[o + 1] + ny * h * 1.2 - lo[1], z = p[o + 2] + nz * h * 1.2 - lo[2];
    const s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a, tx = 1 + s * nx * nx * a, ty = s * b, tz = -s * nx, bx = b, by = s + ny * ny * a, bz = -ny; let sum = 0;      // a frame round the normal
    for (let q = 0; q < 16; q += 4) {
      const e = C[q], f = C[q + 1], g = C[q + 2], dx = nx * f + tx * e + bx * g, dy = ny * f + ty * e + by * g, dz = nz * f + tz * e + bz * g; let T = 1;
      for (let l = 1; l < 5 && T > 0.03; l++) { // density along the cone, read between the cells
        const A = L[l], r = H[l], t = REACH[l], w = DX[l], hh = DY[l], X = (x + dx * t) * r - 0.5, Y = (y + dy * t) * r - 0.5, Z = (z + dz * t) * r - 0.5; if (X < 0 || Y < 0 || Z < 0 || X >= w - 1 || Y >= hh - 1 || Z >= DZ[l] - 1) continue;
        const i = X | 0, j = Y | 0, k = Z | 0, u = X - i, m = Y - j, d = Z - k, a0 = (k * hh + j) * w + i, a1 = a0 + w, a2 = a0 + w * hh, a3 = a2 + w, D = (1 - d) * ((1 - m) * (A[a0] + (A[a0 + 1] - A[a0]) * u) + m * (A[a1] + (A[a1 + 1] - A[a1]) * u)) + d * ((1 - m) * (A[a2] + (A[a2 + 1] - A[a2]) * u) + m * (A[a3] + (A[a3 + 1] - A[a3]) * u)); T *= 1 - Math.min(1, D * 1.5);
      }
      sum += T * C[q + 3] * (0.55 + 0.45 * (dy > 0 ? dy : 0));
    }
    c[v * 4 + 3] *= 0.16 + 0.84 * clamp(sum / W * 1.15, 0, 1) ** 0.62;
  }
}

// ---------------------------------------------------------------- shapes (uv in metres)
export const at = (geo, p, [rx, ry, rz] = [0, 0, 0], s = 1) => geo.applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : s));
/** the shape's own +y turned to dir; `face`: where its +z should look, as far as it can */
export const aim = (geo, p, dir, face) => { const y = dir.clone().normalize(); if (!face) return geo.applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), y), V(1, 1, 1))); const x = y.clone().cross(face).normalize(), z = x.clone().cross(y); return geo.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(p)); };
export const geom = (pos, uv, idx, nor) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g; };
function boxUV(g) { const p = g.attributes.position.array, n = g.attributes.normal.array, uv = new Float32Array(p.length / 3 * 2); for (let i = 0; i < p.length / 3; i++) { const x = Math.abs(n[i * 3]), y = Math.abs(n[i * 3 + 1]), z = Math.abs(n[i * 3 + 2]), [a, b] = x >= y && x >= z ? [2, 1] : y >= z ? [2, 0] : [0, 1]; uv[i * 2] = p[i * 3 + a]; uv[i * 2 + 1] = p[i * 3 + b]; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }

/** Box with rounded edges and smooth shading: s steps per edge, faces cut every `sub` metres (for the darkness). 108 triangles where three's has 588. */
export function box(w, h, d, r = 0.004, { s = 1, sub = 0.06 } = {}) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4); const H = [w / 2 - r, h / 2 - r, d / 2 - r], pos = [], nor = [], uv = [], idx = [];
  const line = (k) => { const a = []; for (let i = s; i >= 1; i--) a.push([-H[k], -Math.tan(i / s * Math.PI / 4)]); const m = Math.max(1, Math.ceil(2 * H[k] / sub)); for (let i = 0; i <= m; i++) a.push([-H[k] + 2 * H[k] * i / m, 0]); for (let i = 1; i <= s; i++) a.push([H[k], Math.tan(i / s * Math.PI / 4)]); return a; }, LN = [line(0), line(1), line(2)];
  for (let f = 0; f < 6; f++) {
    const n = f >> 1, u = (n + 1) % 3, v = (n + 2) % 3, sg = f & 1 ? -1 : 1, U = LN[u], W = LN[v], base = pos.length / 3;
    for (const [pu, du] of U) for (const [pv, dv] of W) { const l = Math.sqrt(1 + du * du + dv * dv), N = [0, 0, 0], P = [0, 0, 0]; N[n] = sg / l; N[u] = du / l; N[v] = dv / l; P[n] = sg * H[n] + r * N[n]; P[u] = pu + r * N[u]; P[v] = pv + r * N[v]; pos.push(...P); nor.push(...N); uv.push(P[u], P[v]); }
    for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < W.length - 1; j++) { const a = base + i * W.length + j, b = a + W.length; if (sg > 0) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  return geom(pos, uv, idx, nor);
}
/** turned part from [radius, height] points; repeat a point for a hard edge */
export function lathe(P, n = 28, arc = TAU) {
  { let v = 0; for (let i = 1; i < P.length; i++) { const [a, y] = P[i - 1], [b, z] = P[i]; v += (a * a + a * b + b * b) * (z - y); } if (v < 0) P = P.slice().reverse(); }      // always outside out
  const pos = [], nor = [], uv = [], idx = [], m = P.length, T = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(m - 1, i + 1)], same = (q, r) => q[0] === r[0] && q[1] === r[1]; let x = 0, y = 0; for (const [q, r] of [[a, P[i]], [P[i], b]]) if (!same(q, r)) { const l = Math.hypot(r[0] - q[0], r[1] - q[1]); x += (r[1] - q[1]) / l; y -= (r[0] - q[0]) / l; } const l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  let s = 0; for (let i = 0; i < m; i++) { if (i) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); for (let j = 0; j <= n; j++) { const a = j / n * arc, c = Math.cos(a), d = Math.sin(a); pos.push(P[i][0] * c, P[i][1], P[i][0] * d); nor.push(T[i][0] * c, T[i][1], T[i][0] * d); uv.push(a * Math.max(P[i][0], 0.004), s); if (i && j && !(P[i][0] === P[i - 1][0] && P[i][1] === P[i - 1][1])) { const A = (i - 1) * (n + 1) + j - 1, B = i * (n + 1) + j - 1; idx.push(A, B, A + 1, A + 1, B, B + 1); } } }
  return geom(pos, uv, idx, nor);
}
/** solid cylinder with bevelled ends, axis y, base at 0 */
export const rod = (r, h, n = 20, b = Math.min(0.0015, r * 0.3, h * 0.3)) => lathe([[0, 0], [r - b, 0], [r - b, 0], [r, b], [r, b], [r, h - b], [r, h - b], [r - b, h], [r - b, h], [0, h]], n);

/** Rings of points (same number in each) joined to a skin; cap: closed flat at the start / at the end */
export function loft(R, { cap = [true, true], close = true } = {}) {
  const pos = [], uv = [], idx = [], n = R[0].length, m = close ? n + 1 : n; let s = 0;
  R.forEach((r, i) => { if (i) s += r[0].distanceTo(R[i - 1][0]); let a = 0; for (let j = 0; j < m; j++) { const p = r[j % n]; if (j) a += p.distanceTo(r[j - 1]); pos.push(p.x, p.y, p.z); uv.push(s, a); if (i && j) { const A = (i - 1) * m + j - 1, B = i * m + j - 1; idx.push(A, A + 1, B, A + 1, B + 1, B); } } });
  const g = geom(pos, uv, idx), N = g.attributes.normal; if (close) for (let i = 0; i < R.length; i++) { const a = i * m, b = a + n, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  const parts = [g]; for (const e of [0, 1]) if (cap[e]) { const r = e ? R[R.length - 1] : R[0], c = r.reduce((q, p) => q.add(p), V(0, 0, 0)).multiplyScalar(1 / n), P = [c.x, c.y, c.z], U = [0, 0], J = []; for (let j = 0; j < n; j++) { P.push(r[j].x, r[j].y, r[j].z); U.push(r[j].distanceTo(c), j * 0.01); const k = (j + 1) % n; J.push(0, ...(e ? [1 + j, 1 + k] : [1 + k, 1 + j])); } parts.push(geom(P, U, J)); }
  const h = parts.length > 1 ? join(parts) : g; return close && volume(h) < 0 ? inside(h) : h;
}
function volume(g) { const p = g.attributes.position.array, I = g.index.array; let v = 0; const x = p[0], y = p[1], z = p[2]; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = p[a] - x, ay = p[a + 1] - y, az = p[a + 2] - z, bx = p[b] - x, by = p[b + 1] - y, bz = p[b + 2] - z, cx = p[c] - x, cy = p[c + 1] - y, cz = p[c + 2] - z; v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx); } return v; }
/** turns a skin inside out */
export function inside(g) { const n = g.attributes.normal.array, i = g.index.array; for (let k = 0; k < n.length; k++) n[k] = -n[k]; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } return g; }
export function join(L) { let nv = 0, ni = 0; for (const g of L) { nv += g.attributes.position.count; ni += g.index.count; } const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), I = new Uint32Array(ni); let a = 0, b = 0; for (const g of L) { p.set(g.attributes.position.array, a * 3); n.set(g.attributes.normal.array, a * 3); uv.set(g.attributes.uv.array, a * 2); const J = g.index.array; for (let i = 0; i < J.length; i++) I[b + i] = J[i] + a; a += g.attributes.position.count; b += J.length; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; }
/** outline of a rounded rectangle, k points per corner: [x, y] */
export const rrect = (w, h, r, k = 3) => { const P = []; r = Math.min(r, w / 2, h / 2); for (const [sx, sy, a0] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]]) for (let i = 0; i <= k; i++) { const a = (a0 + 90 * i / k) * Math.PI / 180; P.push([sx * (w / 2 - r) + r * Math.cos(a), sy * (h / 2 - r) + r * Math.sin(a)]); } return P; };
/** outline with its corners rounded by r */
export const soft = (P, r, k = 3) => P.flatMap(([x, y, q], i) => { const R = q ?? r, [ax, ay] = P[(i + P.length - 1) % P.length], [bx, by] = P[(i + 1) % P.length], la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y), d = Math.min(R, la * 0.49, lb * 0.49); if (d < 1e-5) return [[x, y]]; const A = [x + (ax - x) / la * d, y + (ay - y) / la * d], B = [x + (bx - x) / lb * d, y + (by - y) / lb * d]; return Array.from({ length: k + 1 }, (_, j) => { const t = j / k, u = 1 - t; return [u * u * A[0] + 2 * u * t * x + t * t * B[0], u * u * A[1] + 2 * u * t * y + t * t * B[1]]; }); });
/** Plate cut from an outline (x, y), thickness t along z from 0, edges bevelled by b */
export function plate(P, t, b = 0.001, holes = []) { const s = new THREE.Shape(P.map(([x, y]) => new THREE.Vector2(x, y))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-4, t - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, b); g.clearGroups(); g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return boxUV(g); }
export const circle = (r, n = 16, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * TAU), y + r * Math.sin(i / n * TAU)]);

/**
 * Hose, pipe or wire along points. r: radius, or a function of (t 0…1, s metres) for swellings and folds; ribbed: rings every `step` metres, otherwise
 * only as many as the bends need. `print`: uv.y runs once round the hose, 0.75 (where the lettering is) looks toward this direction, for hoses with lettering.
 * oval: [a, b, direction of a], for ducts that are not round.
 */
export function pipe(pts, r, { n = 12, ribbed = false, step = 0.01, max = 0.045, bend = 0.13, print = null, cap = false, oval = null, curve = null } = {}) {
  const cv = curve || new THREE.CatmullRomCurve3(pts, false, 'centripetal'); cv.arcLengthDivisions = 160; const L = cv.getLength(), rad = typeof r === 'function' ? r : () => r, ts = [0];
  if (ribbed) { const k = Math.ceil(L / step); for (let i = 1; i <= k; i++) ts.push(i / k); } else { const k = Math.max(24, Math.ceil(L / 0.004)); let last = 0, T0 = cv.getTangentAt(0); for (let i = 1; i <= k; i++) { const T = cv.getTangentAt(i / k); if (i === k || T.angleTo(T0) > bend || (i / k - last) * L > max) { ts.push(i / k); last = i / k; T0 = T; } } }
  const pos = [], nor = [], uv = [], idx = [], N = V(0, 0, 0), B = V(0, 0, 0), up = print || (oval && oval[2]) || V(0.1, 1, 0.2); let T = null; const q = new THREE.Quaternion(), rings = [];
  ts.forEach((t, i) => { const p = cv.getPointAt(t), T1 = cv.getTangentAt(t).normalize(); if (!T) { N.copy(up).addScaledVector(T1, -up.dot(T1)).normalize(); } else { q.setFromUnitVectors(T, T1); N.applyQuaternion(q); if (oval || print) N.copy(up).addScaledVector(T1, -up.dot(T1)).normalize(); } T = T1; B.crossVectors(T, N); rings.push([p, N.clone(), B.clone(), T1.clone()]);
    const R = rad(t, t * L), e = 1e-3, dr = typeof r === 'function' ? (rad(Math.min(1, t + e / L), t * L + e) - rad(Math.max(0, t - e / L), t * L - e)) / (2 * e) : 0, k = 1 / Math.hypot(1, dr);
    for (let j = 0; j <= n; j++) { const a = j / n * TAU, c = Math.cos(a), d = Math.sin(a), A = oval ? oval[0] : 1, D = oval ? oval[1] : 1, l = Math.hypot(c / A, d / D); pos.push(p.x + (N.x * c * A + B.x * d * D) * R, p.y + (N.y * c * A + B.y * d * D) * R, p.z + (N.z * c * A + B.z * d * D) * R); const cx = c / A / l, dx = d / D / l; nor.push((N.x * cx + B.x * dx - T.x * dr) * k, (N.y * cx + B.y * dx - T.y * dr) * k, (N.z * cx + B.z * dx - T.z * dr) * k); uv.push(t * L, print ? 0.75 - a / TAU : a * R);
      if (i && j) { const X = (i - 1) * (n + 1) + j - 1, Y = i * (n + 1) + j - 1; idx.push(X, X + 1, Y, X + 1, Y + 1, Y); } } });
  if (cap) for (const [i, sg] of [[0, -1], [ts.length - 1, 1]]) { const [p, , , T1] = rings[i], b = pos.length / 3; pos.push(p.x, p.y, p.z); nor.push(T1.x * sg, T1.y * sg, T1.z * sg); uv.push(0, 0); for (let j = 0; j <= n; j++) { const o = (i * (n + 1) + j) * 3; pos.push(pos[o], pos[o + 1], pos[o + 2]); nor.push(T1.x * sg, T1.y * sg, T1.z * sg); uv.push(0, 0); if (j) idx.push(...(sg > 0 ? [b, b + j, b + j + 1] : [b, b + j + 1, b + j])); } }
  const g = geom(pos, uv, idx, nor); g.userData.path = { cv, L, at: (t) => cv.getPointAt(clamp(t, 0, 1)), dir: (t) => cv.getTangentAt(clamp(t, 0, 1)).normalize() }; return g;
}
/** triangles from one side seen from the other as well (thin sheets): the same skin again, turned round */
export function both(g) { const h = g.clone(); h.userData = {}; const n = h.attributes.normal.array, i = h.index.array; for (let k = 0; k < n.length; k++) n[k] = -n[k]; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } return join([g, h]); }
/** surface f(u, v) → Vector3 */
export function sheet(f, nu, nv) { const pos = [], uv = [], idx = [], S = [V(0, 0, 0), V(0, 0, 0)]; let s = 0; for (let i = 0; i <= nu; i++) { let a = 0; for (let j = 0; j <= nv; j++) { const p = f(i / nu, j / nv); if (!j) { if (i) s += p.distanceTo(S[0]); S[0].copy(p); } else a += p.distanceTo(S[1]); S[1].copy(p); pos.push(p.x, p.y, p.z); uv.push(s, a); if (i && j) { const A = (i - 1) * (nv + 1) + j - 1, B = i * (nv + 1) + j - 1; idx.push(A, B, A + 1, A + 1, B, B + 1); } } } return geom(pos, uv, idx); }

// ---------------------------------------------------------------- castings: a distance field, melted together, then skinned
const len = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);      // Math.hypot is ten times slower
export const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }, cut = (a, b, k) => -melt(-a, b, k);      // cut: b taken out of a, with a soft edge
export const ball = (c, r) => (x, y, z) => len(x - c.x, y - c.y, z - c.z) - r;
/** round bar from a to b, radius ra → rb */
export const bar = (a, b, ra, rb = ra) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz; return (x, y, z) => { const px = x - a.x, py = y - a.y, pz = z - a.z, u = (px * dx + py * dy + pz * dz) / l, t = u < 0 ? 0 : u > 1 ? 1 : u; return len(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t); }; };
/** flat-ended round disc or boss: middle, axis, radius, half height, edge radius */
export const disc = (c, ax, r, h, e = 0.003) => { const a = ax.clone().normalize(); return (x, y, z) => { const px = x - c.x, py = y - c.y, pz = z - c.z, t = px * a.x + py * a.y + pz * a.z, q = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - t * t)) - r + e, w = Math.abs(t) - h + e; return Math.min(Math.max(q, w), 0) + len(Math.max(q, 0), Math.max(w, 0)) - e; }; };
/** box: middle, half sizes, turn (Euler), edge radius */
export const brick = (c, hx, hy, hz, rot = [0, 0, 0], e = 0.004) => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).elements; return (x, y, z) => { const px = x - c.x, py = y - c.y, pz = z - c.z, a = Math.abs(px * m[0] + py * m[1] + pz * m[2]) - hx + e, b = Math.abs(px * m[4] + py * m[5] + pz * m[6]) - hy + e, d = Math.abs(px * m[8] + py * m[9] + pz * m[10]) - hz + e; return len(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - e; }; };
/** upright block with the outline P ([x, z] …) between heights y0 and y1, edges rounded by e */
export const prism = (P, y0, y1, e = 0.004) => { const n = P.length; return (x, y, z) => { let d = 1e9, s = 1; for (let i = 0, j = n - 1; i < n; j = i++) { const ex = P[j][0] - P[i][0], ez = P[j][1] - P[i][1], wx = x - P[i][0], wz = z - P[i][1], t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez), 0, 1), bx = wx - ex * t, bz = wz - ez * t; d = Math.min(d, bx * bx + bz * bz); const a = z >= P[i][1], b = z < P[j][1], c = ex * wz > ez * wx; if ((a && b && c) || (!a && !b && !c)) s = -s; } const q = s * Math.sqrt(d) + e, w = Math.max(y0 - y, y - y1) + e; return Math.min(Math.max(q, w), 0) + len(Math.max(q, 0), Math.max(w, 0)) - e; }; };
/** pipe along points: radius r (number or function of t) */
export const duct = (pts, r, n = 12) => {
  const cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), P = cv.getPoints(n), S = new Float64Array(n * 9); for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], q = (t) => (typeof r === 'function' ? r(t) : r), x = b.x - a.x, y = b.y - a.y, z = b.z - a.z; S.set([a.x, a.y, a.z, x, y, z, 1 / (x * x + y * y + z * z), q(i / n), q((i + 1) / n) - q(i / n)], i * 9); }
  return (x, y, z) => { let m = 1e9; for (let i = 0; i < n * 9; i += 9) { const px = x - S[i], py = y - S[i + 1], pz = z - S[i + 2], dx = S[i + 3], dy = S[i + 4], dz = S[i + 5]; let t = (px * dx + py * dy + pz * dz) * S[i + 6]; t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t, R = S[i + 7] + S[i + 8] * t, l = m + R; if (l < 0) continue; const e = qx * qx + qy * qy + qz * qz; if (e < l * l) m = Math.sqrt(e) - R; } return m; };
};
/** Melts the pieces [field, softness, 'cut'?] in their order into one field */
export const mix = (L) => { const n = L.length, F = L.map((l) => l[0]), K = L.map((l) => l[1] ?? 0.012), X = L.map((l) => l[2] === 'cut'); return (x, y, z) => { let d = F[0](x, y, z); for (let i = 1; i < n; i++) { const e = F[i](x, y, z); if (X[i]) { if (-e > d - K[i]) d = cut(d, e, K[i]); } else if (e < d + K[i]) d = melt(d, e, K[i]); } return d; }; };

/** where the photo's line of sight through pixel (u, v) meets the field f: the point, and the skin's direction there */
export const hit = (f, u, v) => { const d = ray(u, v).normalize(), p = EYE.clone(); for (let i = 0; i < 90; i++) { const e = f(p.x, p.y, p.z); p.addScaledVector(d, e * 0.9); if (Math.abs(e) < 2e-4) break; } const e = 0.002; return { p, n: V(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize() }; };

/**
 * Skin of the melted pieces L between corners lo and hi, in cells of h (surface nets). The space is searched in blocks of 4 cells: blocks far from the skin
 * are skipped, and inside a block only the pieces that can reach it are asked.
 */
export function cast(...a) { return made('engine-bay-kit.cast', castNow, a); }
function castNow(L, lo, hi, h) {
  const all = mix(L), F = L.map((l) => l[0]), K = L.map((l) => l[1] ?? 0.012), X = L.map((l) => l[2] === 'cut'), near = new Float64Array(L.length); let f = all;
  const B = 4, n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / h / B) * B), sx = n[0] + 1, sy = n[1] + 1, D = new Float32Array(sx * sy * (n[2] + 1)).fill(NaN), id = new Int32Array(sx * sy * (n[2] + 1)).fill(-1), pos = [], nor = [], quads = [], o = (i, j, k) => (k * sy + j) * sx + i;
  const blocks = [], half = B / 2 * h, far = half * 1.75 + h * 0.6;
  for (let k = 0; k < n[2]; k += B) for (let j = 0; j < n[1]; j += B) for (let i = 0; i < n[0]; i += B) {
    const x = lo[0] + i * h + half, y = lo[1] + j * h + half, z = lo[2] + k * h + half; let d = near[0] = F[0](x, y, z); for (let q = 1; q < L.length; q++) { const e = near[q] = F[q](x, y, z); if (X[q]) { if (-e > d - K[q]) d = cut(d, e, K[q]); } else if (e < d + K[q]) d = melt(d, e, K[q]); }
    if (Math.abs(d) > far) continue; const act = L.filter((_, q) => (X[q] ? near[q] < far + K[q] : near[q] < d + 2 * far + K[q])); blocks.push(i, j, k, act.length && !X[L.indexOf(act[0])] ? mix(act) : all);
  }
  const v = new Float32Array(8), EA = [0, 2, 4, 6, 0, 1, 4, 5, 0, 1, 2, 3], EB = [1, 3, 5, 7, 2, 3, 6, 7, 4, 5, 6, 7];      // the twelve edges of a cell
  for (let b = 0; b < blocks.length; b += 4) for (let k = (f = blocks[b + 3], blocks[b + 2]); k < blocks[b + 2] + B; k++) for (let j = blocks[b + 1]; j < blocks[b + 1] + B; j++) for (let i = blocks[b]; i < blocks[b] + B; i++) {
    const o0 = o(i, j, k); let m = 0; for (let c = 0; c < 8; c++) { const e = o0 + (c & 1) + (c >> 1 & 1) * sx + (c >> 2) * sx * sy; let t = D[e]; if (t !== t) t = D[e] = f(lo[0] + (i + (c & 1)) * h, lo[1] + (j + (c >> 1 & 1)) * h, lo[2] + (k + (c >> 2)) * h); v[c] = t; if (t < 0) m |= 1 << c; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, w = 0; for (let q = 0; q < 12; q++) { const a = EA[q], c = EB[q]; if ((v[a] < 0) === (v[c] < 0)) continue; const t = v[a] / (v[a] - v[c]); x += (a & 1) + ((c & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((c >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((c >> 2) - (a >> 2)) * t; w++; }
    let X = lo[0] + (i + x / w) * h, Y = lo[1] + (j + y / w) * h, Z = lo[2] + (k + z / w) * h; const e = h * 0.25; let gx = f(X + e, Y, Z) - f(X - e, Y, Z), gy = f(X, Y + e, Z) - f(X, Y - e, Z), gz = f(X, Y, Z + e) - f(X, Y, Z - e); const l = len(gx, gy, gz) || 1, d = clamp(f(X, Y, Z), -h * 0.6, h * 0.6); gx /= l; gy /= l; gz /= l; X -= gx * d; Y -= gy * d; Z -= gz * d;      // onto the skin itself
    id[o0] = pos.length / 3; pos.push(X, Y, Z); nor.push(gx, gy, gz);
    // faces through the three edges that start in this cell's lower corner
    for (let a = 0; a < 3; a++) { const c = 1 << a; if ((v[0] < 0) === (v[c] < 0)) continue; quads.push(i, j, k, a, v[0] < 0 ? 1 : 0); }
  }
  // corners are shared within one projection of the picture (along x, y or z), not across
  const idx = [], P = [], N = [], uv = [], nv = pos.length / 3, seen = new Int32Array(nv * 3).fill(-1), step = [1, sx, sx * sy];
  const get = (q, ax) => { let r = seen[q * 3 + ax]; if (r < 0) { r = seen[q * 3 + ax] = P.length / 3; const x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2]; P.push(x, y, z); N.push(nor[q * 3], nor[q * 3 + 1], nor[q * 3 + 2]); if (ax === 0) uv.push(z, y); else if (ax === 1) uv.push(z, x); else uv.push(x, y); } return r; };
  for (let q = 0; q < quads.length; q += 5) {
    const a = quads[q + 3], u = (a + 1) % 3, w = (a + 2) % 3; if (quads[q + u] < 1 || quads[q + w] < 1) continue; const e = o(quads[q], quads[q + 1], quads[q + 2]), A = id[e - step[u] - step[w]], B1 = id[e - step[w]], C = id[e], D1 = id[e - step[u]]; if (A < 0 || B1 < 0 || C < 0 || D1 < 0) continue;
    const nx = Math.abs(nor[A * 3] + nor[B1 * 3] + nor[C * 3] + nor[D1 * 3]), ny = Math.abs(nor[A * 3 + 1] + nor[B1 * 3 + 1] + nor[C * 3 + 1] + nor[D1 * 3 + 1]), nz = Math.abs(nor[A * 3 + 2] + nor[B1 * 3 + 2] + nor[C * 3 + 2] + nor[D1 * 3 + 2]), ax = nx >= ny && nx >= nz ? 0 : ny >= nz ? 1 : 2, a0 = get(A, ax), a1 = get(B1, ax), a2 = get(C, ax), a3 = get(D1, ax);
    if (quads[q + 4]) idx.push(a0, a1, a2, a0, a2, a3); else idx.push(a0, a2, a1, a0, a3, a2);
  }
  return geom(P, uv, idx, N);
}
export { rng };
