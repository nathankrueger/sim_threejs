// Moulded skins whose edges lie exactly on their outline. sculpt.js cuts a regular grid along the outline and lays the rolled edge over the cut: where the surface
// bends, one comes through the other, and two parts that share a border each find a line of their own (small triangles and teeth along the seams of the door
// panels; user, 2026-12-24). Here the outline comes first: rolled edge and wall are rings of points along it, and the surface inside is triangulated from the
// last ring inward (Delaunay), its points dense where it bends and sparse where it is flat. Edge and surface share their points and normals, so nothing overlaps.
// Frame as in sculpt.js: (x, y, n), n toward the viewer, output z = -n.
import { made } from '../core/made.js';
import * as THREE from 'three';

/** Round the corners of a polygon or path with as many points as the eye needs: no chord is further than `tol` from its arc. */
export function arcs(pts, radii, closed = true, tol = 0.00004) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) { out.push(pts[i]); continue; }
    const p0 = pts[(i - 1 + n) % n], p = pts[i], p1 = pts[(i + 1) % n], r = Array.isArray(radii) ? radii[i] : radii, ax = p0[0] - p[0], ay = p0[1] - p[1], bx = p1[0] - p[0], by = p1[1] - p[1], la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    const ux = ax / la, uy = ay / la, vx = bx / lb, vy = by / lb, th = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy))); if (!(r > 0) || Math.abs(th - Math.PI) < 1e-3) { out.push(p); continue; }
    const d = Math.min(r / Math.tan(th / 2), la * 0.49, lb * 0.49), R = d * Math.tan(th / 2), mx = ux + vx, my = uy + vy, m = R / Math.sin(th / 2) / Math.hypot(mx, my), cx = p[0] + mx * m, cy = p[1] + my * m, a0 = Math.atan2(p[1] + uy * d - cy, p[0] + ux * d - cx);
    let da = Math.atan2(p[1] + vy * d - cy, p[0] + vx * d - cx) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; const seg = Math.max(2, Math.ceil(Math.abs(da) / (2 * Math.acos(1 - Math.min(0.5, tol / R)))));
    for (let k = 0; k <= seg; k++) { const a = a0 + (da * k) / seg; out.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); }
  }
  return out;
}
/** A path moved sideways by d (to its left when d > 0), corners mitred: a line that follows another one at a fixed distance. */
export function beside(P, d, closed = false) {
  const n = P.length; return P.map((p, i) => { const a = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], q = (s, t) => { const l = Math.hypot(t[0] - s[0], t[1] - s[1]); return l < 1e-9 ? null : [-(t[1] - s[1]) / l, (t[0] - s[0]) / l]; }, u = q(a, p) || q(p, b), v = q(p, b) || u, k = d / Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1]); return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k]; });
}
export const area2 = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);

/** Delaunay triangles of the points X, Y, with all edges E = [a, b, …] among them: corners of the triangles, three by three */
export function triangulate(X, Y, E) {
  const n = X.length; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); y0 = Math.min(y0, Y[i]); y1 = Math.max(y1, Y[i]); }
  const S = Math.max(x1 - x0, y1 - y0) * 20, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; X = [...X, cx - S, cx + S, cx]; Y = [...Y, cy - S, cy - S, cy + S];
  const V = [n, n + 1, n + 2], N = [-1, -1, -1], dead = [false], side = (a, b, c) => (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]);
  const within = (t, p) => { const a = V[t * 3], b = V[t * 3 + 1], c = V[t * 3 + 2], ax = X[a] - X[p], ay = Y[a] - Y[p], bx = X[b] - X[p], by = Y[b] - Y[p], dx = X[c] - X[p], dy = Y[c] - Y[p]; return (ax * ax + ay * ay) * (bx * dy - dx * by) - (bx * bx + by * by) * (ax * dy - dx * ay) + (dx * dx + dy * dy) * (ax * by - bx * ay) > 0; };
  const B = Math.max(1, Math.round(Math.sqrt(n / 6))), way = Float64Array.from({ length: n }, (_, i) => { const r = Math.min(B - 1, Math.floor(((Y[i] - y0) / (y1 - y0 || 1)) * B)), k = (X[i] - x0) / (x1 - x0 || 1); return r + (r & 1 ? 1 - k : k) * 0.999; }), order = Uint32Array.from({ length: n }, (_, i) => i).sort((a, b) => way[a] - way[b]);
  let last = 0; const mark = [0]; let stamp = 0; const free = [], cav = [], rim = [], at = new Int32Array(n + 3);
  for (const p of order) {
    let t = last; for (let g = 0; g < 1e5; g++) { let k = 0; for (; k < 3; k++) if (side(V[t * 3 + k], V[t * 3 + ((k + 1) % 3)], p) < 0) break; if (k === 3) break; const m = N[t * 3 + k]; if (m < 0) break; t = m; }      // N[t * 3 + k]: across the edge from corner k to the next
    stamp++; cav.length = rim.length = 0; cav.push(t); mark[t] = stamp; for (let i = 0; i < cav.length; i++) { const c = cav[i]; for (let k = 0; k < 3; k++) { const m = N[c * 3 + k]; if (m >= 0 && mark[m] === stamp) continue; if (m >= 0 && within(m, p)) { mark[m] = stamp; cav.push(m); } else rim.push(V[c * 3 + k], V[c * 3 + ((k + 1) % 3)], m); } }
    // (an edge towards a triangle that joined the hole later is not a border)
    for (const c of cav) { dead[c] = true; free.push(c); }
    for (let i = 0; i < rim.length; i += 3) { const a = rim[i], b = rim[i + 1], m = rim[i + 2]; if (m >= 0 && mark[m] === stamp) { rim[i] = -1; continue; } const q = free.length ? free.pop() : dead.length; dead[q] = false; mark[q] = 0; V[q * 3] = a; V[q * 3 + 1] = b; V[q * 3 + 2] = p; N[q * 3] = m; N[q * 3 + 1] = N[q * 3 + 2] = -1; at[a] = q; if (m >= 0) for (let k = 0; k < 3; k++) if (V[m * 3 + k] === b && V[m * 3 + ((k + 1) % 3)] === a) N[m * 3 + k] = q; last = q; }
    for (let i = 0; i < rim.length; i += 3) if (rim[i] >= 0) { const q = at[rim[i]], r = at[rim[i + 1]]; N[q * 3 + 1] = r; N[r * 3 + 2] = q; }
  }
  // edges that are missing are turned in, quad by quad
  const nE = E.reduce((m, v) => Math.max(m, v), -1), has = () => { const s = new Set(); for (let t = 0; t < dead.length; t++) if (!dead[t]) for (let k = 0; k < 3; k++) { const a = V[t * 3 + k], b = V[t * 3 + ((k + 1) % 3)]; if (a <= nE && b <= nE) s.add(a * 67108864 + b); } return s; }; let set = has(), lost = 0;
  for (let e = 0; e < E.length; e += 2) { const a = E[e], b = E[e + 1]; if (a === b || set.has(a * 67108864 + b) || set.has(b * 67108864 + a)) continue;
    for (let round = 0; round < 60; round++) { let cross = 0, done = 0; for (let t = 0; t < dead.length; t++) { if (dead[t]) continue; for (let k = 0; k < 3; k++) { const u = V[t * 3 + k], v = V[t * 3 + ((k + 1) % 3)], w = V[t * 3 + ((k + 2) % 3)], m = N[t * 3 + k]; if (m < 0 || u === a || u === b || v === a || v === b || side(a, b, u) * side(a, b, v) >= 0 || side(u, v, a) * side(u, v, b) >= 0) continue; cross++; let j = 0; while (V[m * 3 + j] !== v) j++; const z = V[m * 3 + ((j + 2) % 3)];
      if (side(w, u, z) <= 0 || side(w, z, v) <= 0) continue;      // u v becomes w z
      const nuw = N[t * 3 + ((k + 2) % 3)], nvw = N[t * 3 + ((k + 1) % 3)], nuz = N[m * 3 + ((j + 1) % 3)], nzv = N[m * 3 + ((j + 2) % 3)], fix = (q, p1, p2, to) => { if (q >= 0) for (let i = 0; i < 3; i++) if (V[q * 3 + i] === p1 && V[q * 3 + ((i + 1) % 3)] === p2) N[q * 3 + i] = to; };
      V[t * 3] = w; V[t * 3 + 1] = u; V[t * 3 + 2] = z; N[t * 3] = nuw; N[t * 3 + 1] = nuz; N[t * 3 + 2] = m; V[m * 3] = w; V[m * 3 + 1] = z; V[m * 3 + 2] = v; N[m * 3] = t; N[m * 3 + 1] = nzv; N[m * 3 + 2] = nvw; fix(nuz, z, u, t); fix(nvw, w, v, m); done++; break; } } if (!cross) break; if (!done) { lost++; break; } }
    set = has(); }
  if (lost) console.warn(`[mould] ${lost} edges of an outline could not be kept`);
  const out = []; for (let t = 0; t < dead.length; t++) if (!dead[t] && V[t * 3] < n && V[t * 3 + 1] < n && V[t * 3 + 2] < n) out.push(V[t * 3], V[t * 3 + 1], V[t * 3 + 2]); return out;
}

/**
 * A skin n = nf(x, y) over `outer` less `holes`.
 *   roll      radius of the edge, a number or (x, y) => radius; in a tight corner it shrinks to what the corner has room for
 *   skirt     where the wall behind the edge ends: n, (x, y) => n, or null for none; rollHole, holeSkirt: the same for the holes
 *   cove      instead of edge and wall: the surface turns up at its outline in a hollow of radius `roll` and runs as a wall to n = cove(x, y): a tub
 *   cell, min largest and smallest spacing of the points; tol: how far the surface may lie off its triangles; turn: how much its normal may turn within one of them
 */
export function mould(...a) { return made('mould.mould', mouldNow, a); }
function mouldNow(outer, holes, nf, { roll = 0.003, skirt = 0, rollHole = roll, holeSkirt = null, cove = null, cell = 0.024, min = 0.003, tol = 0.00006, turn = 0.16, uvScale = 2.5 } = {}) {
  const pos = [], nor = [], idx = [], fn = (v) => (typeof v === 'function' ? v : () => v), grad = (x, y) => { const e = 0.0004; return [-(nf(x + e, y) - nf(x - e, y)) / (2 * e), -(nf(x, y + e) - nf(x, y - e)) / (2 * e)]; };
  const LX = [], LY = [], LE = [], LI = [];      // the inner loops: places, edges, and which corner of the skin each is
  [outer, ...holes].forEach((L, li) => {
    if ((area2(L) > 0) !== (li === 0)) L = L.slice().reverse();      // the skin always lies to the left
    const wallTo = cove ? fn(cove) : (li ? holeSkirt : skirt) == null ? null : fn(li ? holeSkirt : skirt), rad = fn(li ? rollHole : roll), P = [], longest = Math.min(0.016, cell);
    const cut = (a, b, k) => { const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), off = (f) => Math.abs(f(x, y) - (f(a[0], a[1]) + f(b[0], b[1])) / 2) > tol; if (l > longest || (l > min && k < 7 && (off(nf) || off(rad)))) { cut(a, [x, y], k + 1); P.push([x, y]); cut([x, y], b, k + 1); } };
    L.forEach((p, i) => { const q = L[(i + 1) % L.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 2e-5) return; P.push(p); cut(p, q, 0); });
    const n = P.length, D = P.map((p, i) => Math.hypot(P[(i + 1) % n][0] - p[0], P[(i + 1) % n][1] - p[1])), U = P.map((p, i) => [-(P[(i + 1) % n][1] - p[1]) / D[i], (P[(i + 1) % n][0] - p[0]) / D[i]]), I = P.map((_, i) => { const u = U[(i - 1 + n) % n], v = U[i], k = 1 / Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1]); return [(u[0] + v[0]) * k, (u[1] + v[1]) * k]; });
    const R = P.map((p, i) => { const u = U[(i - 1 + n) % n], v = U[i], t = Math.asin(Math.max(-1, Math.min(1, u[0] * v[1] - u[1] * v[0]))), l = Math.min(D[(i - 1 + n) % n], D[i]); return Math.max(0.0003, Math.min(rad(p[0], p[1]), t > 0.02 ? 0.8 * l / t : 1)); });
    for (let k = 0; k < 2 * n; k++) { const i = k % n, j = (i + 1) % n; R[j] = Math.min(R[j], R[i] + 0.3 * D[i]); } for (let k = 2 * n; k > 0; k--) { const j = k % n, i = (j - 1 + n) % n; R[i] = Math.min(R[i], R[j] + 0.3 * D[i]); }
    const base = pos.length / 3, first = LX.length, A = [0, 1, 2, 3, 4].map((k) => (k * Math.PI) / 8); let C = 0;
    P.forEach((p, i) => {
      const [ix, iy] = I[i], il = Math.hypot(ix, iy), ux = ix / il, uy = iy / il, r = R[i]; C = 0;
      const put = (x, y, z, a, b, c) => { const l = Math.hypot(a, b, c) || 1; pos.push(x, y, -z); nor.push(a / l, b / l, -c / l); C++; };
      if (cove) { put(p[0], p[1], Math.max(wallTo(p[0], p[1]), nf(p[0], p[1]) + r), ux, uy, 0); for (const w of A) { const d = r * (1 - Math.cos(w)), x = p[0] + ix * d, y = p[1] + iy * d, [a, b] = grad(x, y); put(x, y, nf(x, y) + r * (1 - Math.sin(w)), a * Math.sin(w) + ux * Math.cos(w), b * Math.sin(w) + uy * Math.cos(w), Math.sin(w)); } }
      else { if (wallTo) put(p[0], p[1], Math.min(nf(p[0], p[1]) - r, wallTo(p[0], p[1])), -ux, -uy, 0); for (const w of A) { const d = r * (1 - Math.cos(w)), x = p[0] + ix * d, y = p[1] + iy * d, [a, b] = grad(x, y); put(x, y, nf(x, y) - r * (1 - Math.sin(w)), a * Math.sin(w) - ux * Math.cos(w), b * Math.sin(w) - uy * Math.cos(w), Math.sin(w)); } }
      LX.push(p[0] + ix * r); LY.push(p[1] + iy * r); LI.push(pos.length / 3 - 1); LE.push(first + i, first + ((i + 1) % n));
    });
    for (let i = 0; i < n; i++) for (let j = 0; j < C - 1; j++) { const a = base + i * C + j, b = base + ((i + 1) % n) * C + j; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  });
  // points inside: the corners of cells, halved again and again where the surface bends; neighbours never differ by more than one halving
  const nb = LX.length; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < nb; i++) { x0 = Math.min(x0, LX[i]); x1 = Math.max(x1, LX[i]); y0 = Math.min(y0, LY[i]); y1 = Math.max(y1, LY[i]); }
  const B = new Float64Array(LE.length / 2 * 5); for (let e = 0; e < LE.length; e += 2) { const a = LE[e], b = LE[e + 1], dx = LX[b] - LX[a], dy = LY[b] - LY[a]; B.set([LX[a], LY[a], dx, dy, dx * dx + dy * dy], e / 2 * 5); } let near = 0;      // `near`: length of the edge that edgeAt found nearest
  const edgeAt = (x, y) => { let m = 1e9, l = 0, c = false; for (let e = 0; e < B.length; e += 5) { const ay = B[e + 1], dx = B[e + 2], dy = B[e + 3], q = B[e + 4], px = x - B[e], py = y - ay; let t = q ? (px * dx + py * dy) / q : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - dx * t, ey = py - dy * t, d = ex * ex + ey * ey; if (d < m) { m = d; l = q; } if ((ay > y) !== (ay + dy > y) && px < (dx * py) / dy) c = !c; } near = Math.sqrt(l); return c ? Math.sqrt(m) : -Math.sqrt(m); };
  const deep = Math.max(0, Math.round(Math.log2(cell / min))), nx = Math.max(1, Math.ceil((x1 - x0) / cell)), ny = Math.max(1, Math.ceil((y1 - y0) / cell)), leaf = new Map(), id = (l, i, j) => (l << 26) | (i << 13) | j, val = new Map(), h = cell / 2 ** (deep + 1), at = (i, j) => { const k = (i << 14) | j; let v = val.get(k); if (v === undefined) { val.set(k, v = nf(x0 + i * h, y0 + j * h)); } return v; };
  const bent = (l, i, j) => { const w = 2 ** (deep + 1 - l), a = i * w, b = j * w, m = w / 2, s = w * h, p = at(a, b), q = at(a + w, b), r = at(a, b + w), t = at(a + w, b + w), c = at(a + m, b + m), n0 = at(a + m, b), n1 = at(a + m, b + w), n2 = at(a, b + m), n3 = at(a + w, b + m), e = Math.max(Math.abs(c - (p + q + r + t) / 4), Math.abs(n0 - (p + q) / 2), Math.abs(n1 - (r + t) / 2), Math.abs(n2 - (p + r) / 2), Math.abs(n3 - (q + t) / 2)); return e > tol || (4 * e) / s > turn; };
  const split = (l, i, j) => { leaf.delete(id(l, i, j)); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) grow(l + 1, 2 * i + a, 2 * j + b); }, grow = (l, i, j) => { const s = cell / 2 ** l; leaf.set(id(l, i, j), [l, i, j]); if (l < deep && bent(l, i, j)) { if (edgeAt(x0 + (i + 0.5) * s, y0 + (j + 0.5) * s) > -s) split(l, i, j); } };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) grow(0, i, j);
  for (let again = true; again;) { again = false; for (const [l, i, j] of [...leaf.values()]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = l - 2; k >= 0; k--) { const I = (i + a) >> (l - k), J = (j + b) >> (l - k); if (i + a < 0 || j + b < 0) break; if (leaf.has(id(k, I, J))) { split(k, I, J); again = true; break; } } }
  const X = LX.slice(), Y = LY.slice(), got = new Set(); let seed = 7; const shake = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.00002;      // no four points on one circle
  for (const [l, i, j] of leaf.values()) { const w = 2 ** (deep - l), s = cell / 2 ** l; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = (((i + a) * w) << 14) | ((j + b) * w); if (got.has(k)) continue; got.add(k); const x = x0 + (i + a) * s + shake(), y = y0 + (j + b) * s + shake(), d = edgeAt(x, y); if (d < Math.max(0.45 * Math.min(s, 0.012), 0.6 * near)) continue; X.push(x); Y.push(y); const [u, v] = grad(x, y), q = Math.hypot(u, v, 1); pos.push(x, y, -nf(x, y)); nor.push(u / q, v / q, -1 / q); LI.push(pos.length / 3 - 1); } }
  const T = triangulate(X, Y, LE); for (let t = 0; t < T.length; t += 3) { const [a, b, c] = [T[t], T[t + 1], T[t + 2]]; if (a < nb && b < nb && c < nb ? edgeAt((X[a] + X[b] + X[c]) / 3, (Y[a] + Y[b] + Y[c]) / 3) > 0 : true) idx.push(LI[a], LI[b], LI[c]); }
  // every triangle looks the way its corners do
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]; if ((uy * vz - uz * vy) * (nor[a] + nor[b] + nor[c]) + (uz * vx - ux * vz) * (nor[a + 1] + nor[b + 1] + nor[c + 1]) + (ux * vy - uy * vx) * (nor[a + 2] + nor[b + 2] + nor[c + 2]) < 0) { idx[t + 1] = c / 3; idx[t + 2] = b / 3; } }
  const g = new THREE.BufferGeometry(), uv = new Float32Array((pos.length / 3) * 2); for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) { uv[j] = pos[i] * uvScale; uv[j + 1] = (pos[i + 1] + pos[i + 2]) * uvScale; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
