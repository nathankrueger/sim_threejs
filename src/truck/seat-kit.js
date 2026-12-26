// Sewn leather for the seats (seats.js): a base body, the panels that lie on it, threads along the seams, the shell behind.
//
// Each body (cushion, backrest, headrest) has a base surface over a flat pattern plane (u along the
// seat, v across), a crown that rolls over its rim and runs down the sides, so one pattern covers top and flanks. Panels
// are four-sided pieces of that pattern; their edges dip into the seam lines, their middles puff out a little.
import * as THREE from 'three';
import { ss, lerp, edge } from './sculpt.js';

export const HP = Math.PI / 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/** smooth curve through [x, y] knots */
export function curve1(K) {
  const n = K.length, m = K.map((_, i) => (i === 0 ? (K[1][1] - K[0][1]) / (K[1][0] - K[0][0]) : i === n - 1 ? (K[i][1] - K[i - 1][1]) / (K[i][0] - K[i - 1][0]) : (K[i + 1][1] - K[i - 1][1]) / (K[i + 1][0] - K[i - 1][0])));
  return (x) => {
    if (x <= K[0][0]) return K[0][1] + m[0] * (x - K[0][0]); if (x >= K[n - 1][0]) return K[n - 1][1] + m[n - 1] * (x - K[n - 1][0]);
    let i = 1; while (K[i][0] < x) i++; const [xa, ya] = K[i - 1], [xb, yb] = K[i], h = xb - xa, t = (x - xa) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ya + (t3 - 2 * t2 + t) * h * m[i - 1] + (-2 * t3 + 3 * t2) * yb + (t3 - t2) * h * m[i];
  };
}
/** arc-length parametrised pattern line; pieces joined end to end, each smooth inside (a 2-point piece is straight) */
export function line(...pieces) {
  const P = [];
  for (const K of pieces) {
    let Q = K; if (K.length > 2) { const c = new THREE.CatmullRomCurve3(K.map(([a, b]) => new THREE.Vector3(a, b, 0)), false, 'centripetal'); Q = c.getPoints((K.length - 1) * 8).map((p) => [p.x, p.y]); }
    for (const q of Q) if (!P.length || Math.hypot(q[0] - P[P.length - 1][0], q[1] - P[P.length - 1][1]) > 1e-6) P.push(q);
  }
  if (P.length < 2) P.push(P[0]);                               // panels may end in a point
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const len = L[L.length - 1], f = (t) => { const s = clamp(t, 0, 1) * len; let i = 1, h = P.length - 1; while (i < h) { const m = (i + h) >> 1; if (L[m] < s) i = m + 1; else h = m; } const k = (s - L[i - 1]) / (L[i] - L[i - 1] || 1); return [lerp(P[i - 1][0], P[i][0], k), lerp(P[i - 1][1], P[i][1], k)]; };
  f.len = len;
  f.near = (u, v) => { let m = 1e9; for (let i = 1; i < P.length; i++) { const a = P[i - 1], x = P[i][0] - a[0], y = P[i][1] - a[1], t = clamp(((u - a[0]) * x + (v - a[1]) * y) / (x * x + y * y || 1), 0, 1), e = (u - a[0] - x * t) ** 2 + (v - a[1] - y * t) ** 2; if (e < m) m = e; } return Math.sqrt(m); };
  return f;
}
export const flip = (f) => { const g = (t) => { const [u, v] = f(t); return [u, -v]; }; g.len = f.len; g.near = (u, v) => f.near(u, -v); return g; };
/** f, then g, with the corner between them at t = m: a panel's rungs then meet the corner where its other edge asks for it, and do not cross */
export const join = (f, g, m) => { const h = (t) => (t < m ? f(t / m) : g((t - m) / (1 - m))); h.len = f.len + g.len; h.near = (u, v) => Math.min(f.near(u, v), g.near(u, v)); return h; };
export const back = (f) => { const g = (t) => f(1 - t); g.len = f.len; g.near = f.near; return g; };

/**
 * A padded body over the pattern plane. Inside the rim (core box grown by rc) the pattern lies on the crown H(u, v); past it
 * the pattern rolls over with radius Rf (along u) / Rs (across) and hangs straight down. Returns points (u, v) → [n, u', v'].
 */
export function padBody({ ua, ub, cv, rc, Rf, Rs, H, zs = (u, z) => z, tuckF = 0, tuckS = 0, lo = false }) {
  const pt = (u, v) => {
    const cu = lo ? clamp(u, ua, ub) : Math.min(u, ub), c = clamp(v, -cv, cv), du = u - cu, dv = v - c, d = Math.hypot(du, dv);
    if (d <= rc) return [H(u, v), u, zs(u, v)];
    const a = du / d, b = dv / d, R = Rs + (Rf - Rs) * a * a, t = d - rc, ur = cu + a * rc, vr = c + b * rc, f = t / R;
    const tuck = lerp(tuckS, tuckF, a * a), out = f < HP ? R * Math.sin(f) : R - tuck * (t - R * HP), dn = f < HP ? R * (1 - Math.cos(f)) : R + t - R * HP;
    const uu = ur + a * out; return [H(ur, vr) - dn, uu, zs(uu, vr + b * out)];
  };
  /** pattern point on the wall round corner `side`: angle th from the u axis, wall depth dn below the rim */
  pt.pol = (th, dn, side = 1, end = 1) => { const a = Math.cos(th), b = Math.sin(th), R = Rs + (Rf - Rs) * a * a, t = dn <= 0 ? dn : dn < R ? R * Math.acos(1 - dn / R) : R * HP + dn - R; return [(end > 0 ? ub : ua) + end * a * (rc + t), side * (cv + b * (rc + t))]; };
  pt.zs = zs;
  pt.normal = (u, v, out = new THREE.Vector3()) => { const e = 0.0006, a = pt(u + e, v), b = pt(u - e, v), c = pt(u, v + e), d = pt(u, v - e); const x1 = a[0] - b[0], y1 = a[1] - b[1], z1 = a[2] - b[2], x2 = c[0] - d[0], y2 = c[1] - d[1], z2 = c[2] - d[2]; return out.set(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2).normalize(); };   // toward +n on the crown
  return pt;
}

// seam cross-sections: how far the skin drops at distance d from the edge
export const EDGE = {
  seam: (d) => edge(d, 0.0045) * 0.85 + 0.0026 * Math.exp(-d / 0.010),
  stitch: (d) => edge(d, 0.0032) + 0.0020 * (1 - ss(0.0065, 0.0135, d)),
  pipe: (d) => edge(d, 0.0038),
  fine: (d) => edge(d, 0.0030) * 0.8 + 0.0008 * Math.exp(-d / 0.008),
  cut: () => 0,
};
export const INSET = [0, 0.0010, 0.0028, 0.0058, 0.0110], INSET_LO = [0, 0.0018, 0.0070];   // rear bench: seen from further away
function spacing(L, n, inset) {                                        // fine rows by the seams, even ones between
  const k = Math.min(1, L / 0.040), I = inset.map((d) => (d * k) / Math.max(L, 1e-6)), o = [...I], a = I[I.length - 1]; for (let i = 1; i < n; i++) o.push(lerp(a, 1 - a, i / n)); return [...o, ...I.map((x) => 1 - x).reverse()];
}
const _n = new THREE.Vector3();
/**
 * One leather panel. A and B run along it, C joins their starts and E their ends (straight if omitted).
 * edges: kinds for [A, B, C, E]; size: target cell [along, across]; puff: how far the middle stands proud;
 * fade: per edge, 0..1 along u: lets that seam run out; soft: calmer version of edge A that the rows settle into, so a hook in the seam does not crease the whole panel.
 */
export function panel(body, { A, B, C, E, edges = ['seam', 'seam', 'seam', 'seam'], size = 0.024, puff = 0.004, lift = 0, soft = null, inset = INSET, fade = [] }) {
  C ||= line([A(0), B(0)]); E ||= line([A(1), B(1)]);
  const a0 = A(0), b0 = B(0), a1 = A(1), b1 = B(1), LT = (A.len + B.len) / 2, LR = Math.max(C.len, E.len, Math.hypot(A(0.5)[0] - B(0.5)[0], A(0.5)[1] - B(0.5)[1]));
  const [zt, zr] = Array.isArray(size) ? size : [size, size], T = spacing(LT, Math.max(2, Math.round(LT / zt)), inset), Q = spacing(LR, Math.max(2, Math.round(LR / zr)), inset), kind = edges.map((k) => EDGE[k]), pos = [], uv = [], idx = [];
  const put = (t, r, sk, a, b, c, e) => {
    const at = (i) => (1 - r) * a[i] + r * b[i] + (1 - t) * c[i] + t * e[i] - ((1 - t) * ((1 - r) * a0[i] + r * b0[i]) + t * ((1 - r) * a1[i] + r * b1[i]));
    let u = at(0), v = at(1); const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [r * L, (1 - r) * L, t * LT, (1 - t) * LT];
    if (soft) { const q = soft(a), k = (1 - Math.exp(-((d[0] / 0.012) ** 2))) * (1 - r); u += (q[0] - a[0]) * k; v += (q[1] - a[1]) * k; }
    for (const [i, f] of [[0, A], [1, B], [2, C], [3, E]]) if (edges[i] !== 'cut' && d[i] < 0.05) d[i] = f.near(u, v);   // rows may cross a seam at a slant: profiles go by the true distance
    let s = 0, p = puff;
    for (let i = 0; i < 4; i++) if (edges[i] !== 'cut') { const o = fade[i]?.(u) ?? 1, q = kind[i](d[i]) * o; s += q * q; p *= 1 - Math.exp(-d[i] / 0.022); }
    const n = lift + p - Math.sqrt(s) - sk[0] * (fade[sk[1]]?.(u) ?? 1), P = body(u, v), N = body.normal(u, v, _n);
    pos.push(P[0] + N.x * n, P[1] + N.y * n, P[2] + N.z * n); uv.push(v, u);
  };
  // rows, with a hidden lip hanging into each seam so neighbours never show a gap
  const lip = (k) => (k === 'fine' ? 0.003 : 0.007), TT = T.map((t) => [t, 0, 2]), QQ = Q.map((r) => [r, 0, 0]); if (edges[2] !== 'cut') TT.unshift([0, lip(edges[2]), 2]); if (edges[3] !== 'cut') TT.push([1, lip(edges[3]), 3]); if (edges[0] !== 'cut') QQ.unshift([0, lip(edges[0]), 0]); if (edges[1] !== 'cut') QQ.push([1, lip(edges[1]), 1]);
  const cs = QQ.map(([r]) => C(r)), es = QQ.map(([r]) => E(r));
  for (const [t, st, it] of TT) { const a = A(t), b = B(t); QQ.forEach(([r, sr, ir], j) => put(t, r, sr > st ? [sr, ir] : [st, it], a, b, cs[j], es[j])); }
  const M = QQ.length; for (let i = 0; i < TT.length - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + 1, c = a + M, d = c + 1; idx.push(a, c, b, b, c, d); }
  // wind outward: compare the middle triangle with the body normal
  { const k = Math.floor((TT.length - 1) / 2) * (M - 1) * 6 + Math.floor((M - 1) / 2) * 6, V = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), p = V(idx[k]), q = V(idx[k + 1]).sub(p), r = V(idx[k + 2]).sub(p), m = [0, 1].map((h) => (uv[idx[k] * 2 + h] + uv[idx[k + 2] * 2 + h]) / 2); if (q.cross(r).dot(body.normal(m[1], m[0], _n)) < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } }
  return geo(pos, uv, idx);
}
export function geo(pos, uv, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }

/** Row of threads lying `off` beside a seam line (positive: left of travel in the pattern plane), from t0 to t1. */
export function threads(body, f, off, { t0 = 0, t1 = 1, pitch = 0.0052, fill = 0.66, r = 0.00062, puff = 0.004 } = {}) {
  const o = Math.abs(off), drop = 0.0021 * (1 - ss(0.0065, 0.0135, o)) - puff * (1 - Math.exp(-o / 0.022));   // lies on the stitched margin
  const n = Math.max(1, Math.round((f.len * (t1 - t0)) / pitch)), pos = [], uv = [], idx = [], N = new THREE.Vector3(), N0 = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Vector3();
  const at = (t) => { const p = f(t), a = f(Math.max(0, t - 0.004)), b = f(Math.min(1, t + 0.004)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = p[0] - ((b[1] - a[1]) / l) * off, v = p[1] + ((b[0] - a[0]) / l) * off, P = body(u, v); body.normal(u, v, N); return new THREE.Vector3(...P).addScaledVector(N, -drop); };
  for (let i = 0; i < n; i++) {
    const a = at(lerp(t0, t1, (i + 0.5 - fill / 2) / n)), b = at(lerp(t0, t1, (i + 0.5 + fill / 2) / n)), m = a.clone().lerp(b, 0.5); if (!i) N0.copy(N); T.subVectors(b, a).normalize(); S.crossVectors(T, N).normalize().multiplyScalar(r);
    const k = pos.length / 3, up = (p, q) => p.clone().lerp(m, q).addScaledVector(N, r * 1.6);          // a short roof: four corners, two ridge points
    for (const p of [a.clone().addScaledVector(S, 0.8), a.clone().addScaledVector(S, -0.8), b.clone().addScaledVector(S, 0.8), b.clone().addScaledVector(S, -0.8), up(a, 0.35), up(b, 0.35)]) { pos.push(p.x, p.y, p.z); uv.push(0, 0); }
    idx.push(k, k + 2, k + 5, k, k + 5, k + 4, k + 3, k + 1, k + 4, k + 3, k + 4, k + 5, k + 1, k, k + 4, k + 2, k + 3, k + 5);
  }
  const g = geo(pos, uv, idx); const p = g.attributes.normal; if (n && _n.set(p.getX(4), p.getY(4), p.getZ(4)).dot(N0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); } return g;
}

/** Closed back over a body's rear rim: left/right rim points joined by gently domed rows. rim(k), k 0..1 → pattern point (right side). */
export function rearShell(body, rim, { dome = 0.012, rows = 22, cols = 14, flat = 5 } = {}) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= rows; i++) { const [u, v] = rim(i / rows), R = body(u, v), L = body(u, -v), e = Math.min(1, Math.min(i, rows - i) / 2.5);
    for (let j = 0; j <= cols; j++) { const q = 0.5 - 0.5 * Math.cos((j / cols) * Math.PI), k = 1 - Math.abs(2 * q - 1) ** flat; pos.push(lerp(L[0], R[0], q) - dome * k * Math.sin(e * HP), lerp(L[1], R[1], q), lerp(L[2], R[2], q)); uv.push(pos[pos.length - 1], pos[pos.length - 2]); } }
  const M = cols + 1; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * M + j, b = a + 1, c = a + M, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = geo(pos, uv, idx), n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getX(i); if (s > 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); } return g;
}

// Body frames: geometry comes out as [n, u, v]. Cushion: n up, u forward. Backrest and headrest: n forward, u up.
export const upright = (g) => g;                                        // [n, u, v] = [x, y, z] already
export const lying = (g) => { for (const a of [g.attributes.position, g.attributes.normal]) for (let i = 0; i < a.count; i++) { const n = a.getX(i); a.setX(i, a.getY(i)); a.setY(i, n); } const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } return g; };

export const adder = (list, turn) => (g, m, name) => { list.push([turn(g), m, name]); };
