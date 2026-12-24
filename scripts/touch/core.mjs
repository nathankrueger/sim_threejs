// What touches what, by real triangles (scripts/touch.mjs, tests/touch.test.mjs). A mesh falls apart into islands: triangles that hang together by their corners (a
// screw's head, a bracket, a label that were joined into one mesh are islands of their own). Two islands touch when two of their triangles come closer than TOL.
export const TOL = 0.00105;      // a millimetre is how far many parts are set off on purpose

/** triangle numbers of a shape sorted by island: { of: island per triangle, n } */
export function islandsOf({ pos, ix }) {
  const n = pos.length / 3, id = new Int32Array(n), size = 1 << Math.max(4, Math.ceil(Math.log2(n * 2 + 2))), slot = new Int32Array(size).fill(-1), Q = new Int32Array(n * 3); let m = 0;
  for (let i = 0; i < n * 3; i++) Q[i] = Math.round(pos[i] * 5e4);      // corners closer than 0.02 mm are the same corner
  const first = new Int32Array(n);
  for (let i = 0; i < n; i++) { const x = Q[i * 3], y = Q[i * 3 + 1], z = Q[i * 3 + 2]; let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (size - 1); for (;;) { const j = slot[h]; if (j < 0) { slot[h] = i; id[i] = m; first[m++] = i; break; } if (Q[j * 3] === x && Q[j * 3 + 1] === y && Q[j * 3 + 2] === z) { id[i] = id[j]; break; } h = (h + 1) & (size - 1); } }
  const up = new Int32Array(m).map((_, i) => i), find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, T = ix.length / 3;
  for (let t = 0; t < T; t++) { const a = find(id[ix[t * 3]]), b = find(id[ix[t * 3 + 1]]); if (a !== b) up[a] = b; const c = find(id[ix[t * 3 + 2]]), d = find(b); if (c !== d) up[c] = d; }
  const num = new Int32Array(m).fill(-1), of = new Int32Array(T); let k = 0; for (let t = 0; t < T; t++) { const r = find(id[ix[t * 3]]); if (num[r] < 0) num[r] = k++; of[t] = num[r]; }
  return { of, n: k };
}

/** closest approach of two triangles given as offsets into P and R (9 numbers each); stops caring above `lim`. Crossing triangles give 0. */
const E = new Float64Array(18);
function segSeg(P, p, q, R, r, s) {      // squared distance of the stretches p-q and r-s
  const d1x = P[q] - P[p], d1y = P[q + 1] - P[p + 1], d1z = P[q + 2] - P[p + 2], d2x = R[s] - R[r], d2y = R[s + 1] - R[r + 1], d2z = R[s + 2] - R[r + 2], rx = P[p] - R[r], ry = P[p + 1] - R[r + 1], rz = P[p + 2] - R[r + 2];
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz; let u, v;
  if (a < 1e-18 && e < 1e-18) return rx * rx + ry * ry + rz * rz;
  if (a < 1e-18) { u = 0; v = f / e; v = v < 0 ? 0 : v > 1 ? 1 : v; } else { const c = d1x * rx + d1y * ry + d1z * rz; if (e < 1e-18) { v = 0; u = -c / a; u = u < 0 ? 0 : u > 1 ? 1 : u; } else { const b = d1x * d2x + d1y * d2y + d1z * d2z, den = a * e - b * b; u = den > 1e-12 * a * e ? (b * f - c * e) / den : 0; u = u < 0 ? 0 : u > 1 ? 1 : u; v = (b * u + f) / e; if (v < 0) { v = 0; u = -c / a; u = u < 0 ? 0 : u > 1 ? 1 : u; } else if (v > 1) { v = 1; u = (b - c) / a; u = u < 0 ? 0 : u > 1 ? 1 : u; } } }
  const x = rx + d1x * u - d2x * v, y = ry + d1y * u - d2y * v, z = rz + d1z * u - d2z * v; return x * x + y * y + z * z;
}
function pointTri(P, p, R, a) {      // squared distance of a point to a triangle, if it lies over it (else the edges answer)
  const b = a + 3, c = a + 6, ux = R[b] - R[a], uy = R[b + 1] - R[a + 1], uz = R[b + 2] - R[a + 2], vx = R[c] - R[a], vy = R[c + 1] - R[a + 1], vz = R[c + 2] - R[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nn = nx * nx + ny * ny + nz * nz; if (nn < 1e-24) return Infinity;
  const wx = P[p] - R[a], wy = P[p + 1] - R[a + 1], wz = P[p + 2] - R[a + 2], g = ((uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz) / nn, h = ((wy * vz - wz * vy) * nx + (wz * vx - wx * vz) * ny + (wx * vy - wy * vx) * nz) / nn; if (g < 0 || h < 0 || g + h > 1) return Infinity;
  const d = wx * nx + wy * ny + wz * nz; return d * d / nn;
}
function pierces(P, p, q, R, a) {      // does the stretch p-q go through the triangle?
  const b = a + 3, c = a + 6, ux = R[b] - R[a], uy = R[b + 1] - R[a + 1], uz = R[b + 2] - R[a + 2], vx = R[c] - R[a], vy = R[c + 1] - R[a + 1], vz = R[c + 2] - R[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const dp = (P[p] - R[a]) * nx + (P[p + 1] - R[a + 1]) * ny + (P[p + 2] - R[a + 2]) * nz, dq = (P[q] - R[a]) * nx + (P[q + 1] - R[a + 1]) * ny + (P[q + 2] - R[a + 2]) * nz; if (dp * dq >= 0) return false; const t = dp / (dp - dq), nn = nx * nx + ny * ny + nz * nz;
  const wx = P[p] + (P[q] - P[p]) * t - R[a], wy = P[p + 1] + (P[q + 1] - P[p + 1]) * t - R[a + 1], wz = P[p + 2] + (P[q + 2] - P[p + 2]) * t - R[a + 2], g = ((uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz) / nn, h = ((wy * vz - wz * vy) * nx + (wz * vx - wx * vz) * ny + (wx * vy - wy * vx) * nz) / nn; return g >= 0 && h >= 0 && g + h <= 1;
}
export function triDist2(P, a, R, b) {
  for (let i = 0; i < 9; i += 3) { const j = (i + 3) % 9; if (pierces(P, a + i, a + j, R, b) || pierces(R, b + i, b + j, P, a)) return 0; }
  let m = Infinity; for (let i = 0; i < 9; i += 3) { m = Math.min(m, pointTri(P, a + i, R, b), pointTri(R, b + i, P, a)); for (let j = 0; j < 9; j += 3) m = Math.min(m, segSeg(P, a + i, a + (i + 3) % 9, R, b + j, b + (j + 3) % 9)); } return m;
}

// ---- boxes round boxes over a run of triangles (9 numbers each in P): nodes of 6 numbers in B, children or the run of triangles in C
let SB_ = new Float32Array(0), SC_ = new Int32Array(0);      // room to build in, handed on from tree to tree
export class Tree {
  constructor(P, from = 0, n = P.length / 9, leaf = 6) {
    const ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = (from + i) * 9; if (SC_.length < n * 4 + 4) { SB_ = new Float32Array(n * 12 + 12); SC_ = new Int32Array(n * 4 + 4); } const B = SB_, C = SC_, todo = [0, 0, n]; let used = 1;
    while (todo.length) { const b = todo.pop(), a = todo.pop(), k = todo.pop(); let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, cx0 = Infinity, cy0 = Infinity, cz0 = Infinity, cx1 = -Infinity, cy1 = -Infinity, cz1 = -Infinity;
      for (let i = a; i < b; i++) { const o = ix[i]; for (let j = 0; j < 9; j += 3) { const x = P[o + j], y = P[o + j + 1], z = P[o + j + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } const x = P[o] + P[o + 3] + P[o + 6], y = P[o + 1] + P[o + 4] + P[o + 7], z = P[o + 2] + P[o + 5] + P[o + 8]; if (x < cx0) cx0 = x; if (x > cx1) cx1 = x; if (y < cy0) cy0 = y; if (y > cy1) cy1 = y; if (z < cz0) cz0 = z; if (z > cz1) cz1 = z; }
      B[k * 6] = x0 - 1e-6; B[k * 6 + 1] = y0 - 1e-6; B[k * 6 + 2] = z0 - 1e-6; B[k * 6 + 3] = x1 + 1e-6; B[k * 6 + 4] = y1 + 1e-6; B[k * 6 + 5] = z1 + 1e-6;
      const dx = cx1 - cx0, dy = cy1 - cy0, dz = cz1 - cz0, q = dx >= dy && dx >= dz ? 0 : dy >= dz ? 1 : 2; if (b - a <= leaf || Math.max(dx, dy, dz) < 1e-7) { C[k * 2] = -a - 1; C[k * 2 + 1] = b; continue; }
      const mid = (q === 0 ? cx0 + cx1 : q === 1 ? cy0 + cy1 : cz0 + cz1) / 2; let i = a, j = b - 1; while (i <= j) { const o = ix[i]; if (P[o + q] + P[o + q + 3] + P[o + q + 6] < mid) i++; else { ix[i] = ix[j]; ix[j--] = o; } } if (i === a || i === b) i = (a + b) >> 1;
      const l = used; used += 2; C[k * 2] = l; C[k * 2 + 1] = l + 1; todo.push(l, a, i, l + 1, i, b); }
    this.P = P; this.ix = ix; this.n = n; this.B = B.slice(0, used * 6); this.C = C.slice(0, used * 2);
  }
}
const gap2 = (A, i, B, j) => { const x = Math.max(A[i] - B[j + 3], B[j] - A[i + 3], 0), y = Math.max(A[i + 1] - B[j + 4], B[j + 1] - A[i + 4], 0), z = Math.max(A[i + 2] - B[j + 5], B[j + 2] - A[i + 5], 0); return x * x + y * y + z * z; };
const SA = new Int32Array(4096), SB = new Int32Array(4096);
/** closest approach of two trees (metres), Infinity when it is more than `lim`; stops at the first pair closer than `enough`. `at` receives the two triangles. */
export function treeDist(S, T, lim, enough = 0, at = null) {
  let best = lim * lim, found = false; const ok = enough * enough, big = (B, k) => (B[k + 3] - B[k]) + (B[k + 4] - B[k + 1]) + (B[k + 5] - B[k + 2]); let n = 0; if (gap2(S.B, 0, T.B, 0) > best) return Infinity; SA[n] = 0; SB[n++] = 0;
  while (n) { const a = SA[--n], b = SB[n]; if (gap2(S.B, a * 6, T.B, b * 6) > best) continue; const la = S.C[a * 2] < 0, lb = T.C[b * 2] < 0;
    if (la && lb) { for (let i = -S.C[a * 2] - 1; i < S.C[a * 2 + 1]; i++) for (let j = -T.C[b * 2] - 1; j < T.C[b * 2 + 1]; j++) { const p = S.ix[i], q = T.ix[j]; if (apart(S.P, p, T.P, q, best)) continue; const d = triDist2(S.P, p, T.P, q); if (d <= best) { best = d; found = true; if (at) { at[0] = p; at[1] = q; } if (d <= ok) return Math.sqrt(d); } } continue; }
    let l, r, first; if (lb || (!la && big(S.B, a * 6) > big(T.B, b * 6))) { l = S.C[a * 2]; r = S.C[a * 2 + 1]; first = gap2(S.B, l * 6, T.B, b * 6) <= gap2(S.B, r * 6, T.B, b * 6); SA[n] = first ? r : l; SB[n++] = b; SA[n] = first ? l : r; SB[n++] = b; }
    else { l = T.C[b * 2]; r = T.C[b * 2 + 1]; first = gap2(S.B, a * 6, T.B, l * 6) <= gap2(S.B, a * 6, T.B, r * 6); SA[n] = a; SB[n++] = first ? r : l; SA[n] = a; SB[n++] = first ? l : r; } }
  return found ? Math.sqrt(best) : Infinity;
}
/** points on the lines where two trees cut through each other, up to `most` of them */
export function crossings(S, T, most = 400) {
  const out = [], st = [0, 0], X = [0, 0, 0], through = (P, p, q, R, a) => { if (!pierces(P, p, q, R, a)) return; const b = a + 3, c = a + 6, ux = R[b] - R[a], uy = R[b + 1] - R[a + 1], uz = R[b + 2] - R[a + 2], vx = R[c] - R[a], vy = R[c + 1] - R[a + 1], vz = R[c + 2] - R[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, dp = (P[p] - R[a]) * nx + (P[p + 1] - R[a + 1]) * ny + (P[p + 2] - R[a + 2]) * nz, dq = (P[q] - R[a]) * nx + (P[q + 1] - R[a + 1]) * ny + (P[q + 2] - R[a + 2]) * nz, t = dp / (dp - dq); for (let k = 0; k < 3; k++) X[k] = P[p + k] + (P[q + k] - P[p + k]) * t; out.push([X[0], X[1], X[2]]); };
  while (st.length && out.length < most) { const b = st.pop(), a = st.pop(); if (gap2(S.B, a * 6, T.B, b * 6) > 0) continue; const la = S.C[a * 2] < 0, lb = T.C[b * 2] < 0;
    if (la && lb) { for (let i = -S.C[a * 2] - 1; i < S.C[a * 2 + 1]; i++) for (let j = -T.C[b * 2] - 1; j < T.C[b * 2 + 1]; j++) { const p = S.ix[i], q = T.ix[j]; if (apart(S.P, p, T.P, q, 0)) continue; for (let e = 0; e < 9; e += 3) { through(S.P, p + e, p + (e + 3) % 9, T.P, q); through(T.P, q + e, q + (e + 3) % 9, S.P, p); } } continue; }
    if (lb || (!la && S.B[a * 6 + 3] - S.B[a * 6] + S.B[a * 6 + 4] - S.B[a * 6 + 1] + S.B[a * 6 + 5] - S.B[a * 6 + 2] > T.B[b * 6 + 3] - T.B[b * 6] + T.B[b * 6 + 4] - T.B[b * 6 + 1] + T.B[b * 6 + 5] - T.B[b * 6 + 2])) st.push(S.C[a * 2], b, S.C[a * 2 + 1], b); else st.push(a, T.C[b * 2], a, T.C[b * 2 + 1]); }
  return out;
}
/** does a point lie inside a closed body? By counting the walls on the way out in three slanting directions (two of three decide); an open sheet has no inside */
const OUT = [[0.8166, 0.4082, 0.4079], [-0.3015, 0.9045, -0.3018], [0.1961, -0.3922, 0.8987]];
export function inside(T, p) { let odd = 0; for (const d of OUT) { let n = 0, t = 0; for (;;) { const h = firstHit(T, p, d, t, 50); if (!h) break; n++; t = h.t + 1e-7; if (n > 400) break; } odd += n & 1; } return odd >= 2; }
/** distance of a point to the surface, no further than lim */
const DOT = new Tree(new Float32Array(9), 0, 1);
export function toSurface(T, p, lim) { for (let k = 0; k < 9; k++) DOT.P[k] = p[k % 3]; for (let k = 0; k < 3; k++) { DOT.B[k] = p[k]; DOT.B[k + 3] = p[k]; } return treeDist(DOT, T, lim); }
function apart(P, a, R, b, d2) { let s = 0; for (let k = 0; k < 3; k++) { const p = P[a + k], q = P[a + k + 3], r = P[a + k + 6], u = R[b + k], v = R[b + k + 3], w = R[b + k + 6], lo = Math.min(p, q, r) - Math.max(u, v, w), hi = Math.min(u, v, w) - Math.max(p, q, r), g = lo > hi ? lo : hi; if (g > 0) s += g * g; } return s > d2; }

/** the first triangle on the way from o in direction d (arrays) between t0 and t1 that counts: ok(triangle offset, seen from its front) */
export function firstHit(T, o, d, t0, t1, ok = null) {
  const { B, C, P, ix } = T, ox = o[0], oy = o[1], oz = o[2], ix_ = 1 / (d[0] || 1e-12), iy_ = 1 / (d[1] || 1e-12), iz_ = 1 / (d[2] || 1e-12); let n = 0, best = t1, tri = -1; SA[n++] = 0;
  while (n) { const k = SA[--n], q = k * 6; let a = (B[q] - ox) * ix_, b = (B[q + 3] - ox) * ix_, lo = Math.min(a, b), hi = Math.max(a, b); a = (B[q + 1] - oy) * iy_; b = (B[q + 4] - oy) * iy_; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); a = (B[q + 2] - oz) * iz_; b = (B[q + 5] - oz) * iz_; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); if (hi < lo || hi < t0 || lo > best) continue;
    if (C[k * 2] >= 0) { SA[n++] = C[k * 2]; SA[n++] = C[k * 2 + 1]; continue; }
    for (let i = -C[k * 2] - 1; i < C[k * 2 + 1]; i++) { const a0 = ix[i], ux = P[a0 + 3] - P[a0], uy = P[a0 + 4] - P[a0 + 1], uz = P[a0 + 5] - P[a0 + 2], vx = P[a0 + 6] - P[a0], vy = P[a0 + 7] - P[a0 + 1], vz = P[a0 + 8] - P[a0 + 2], px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-14) continue; const wx = ox - P[a0], wy = oy - P[a0 + 1], wz = oz - P[a0 + 2], u = (wx * px + wy * py + wz * pz) / det; if (u < 0 || u > 1) continue; const qx = wy * uz - wz * uy, qy = wz * ux - wx * uz, qz = wx * uy - wy * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue; const t = (vx * qx + vy * qy + vz * qz) / det; if (t > t0 && t < best && (!ok || ok(a0, det > 0))) { best = t; tri = a0; } } }
  return tri < 0 ? null : { t: best, tri };
}
/** which side of an open sheet a point lies on and how far away: by the face nearest to it. 0 when it is further than lim */
export function sideOf(T, p, lim) { for (let k = 0; k < 9; k++) DOT.P[k] = p[k % 3]; for (let k = 0; k < 3; k++) { DOT.B[k] = p[k]; DOT.B[k + 3] = p[k]; } const at = [0, 0], d = treeDist(DOT, T, lim, 0, at); if (d > lim) return 0; const P = T.P, o = at[1], ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2], s = (uy * vz - uz * vy) * (p[0] - P[o]) + (uz * vx - ux * vz) * (p[1] - P[o + 1]) + (ux * vy - uy * vx) * (p[2] - P[o + 2]); return s < 0 ? -d : d; }
/** is a run of triangles an open sheet (cloth, a skin, a print) rather than a closed body? */
export function isSheet(P, from, n) { const E = new Map(), step = 1; let open = 0; const v = (o) => `${Math.round(P[o] * 5e4)},${Math.round(P[o + 1] * 5e4)},${Math.round(P[o + 2] * 5e4)}`; for (let t = from; t < from + n; t += step) { const q = [v(t * 9), v(t * 9 + 3), v(t * 9 + 6)]; for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3], key = a < b ? a + '|' + b : b + '|' + a; E.set(key, (E.get(key) || 0) + 1); } } for (const c of E.values()) if (c === 1) open++; return open > E.size * 0.01; }
