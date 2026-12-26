// Lariat seats: black + tan two-tone leather, modelled from photos 5488, 5490, 5491 and 7874.
// Seen there, and built: tan perforated thigh panel that runs over the front edge between black corners; perforated
// insert with two curved cross seams; plain tan strips beside it that start at the front seam; black bolsters with
// a pale stitch line along the tan and a second one lower down that turns down the front corner; backrest with a
// plain tan shoulder panel, perforated insert, leaf-shaped plain tan bolsters, black sides with two stitched seams;
// one-colour headrest (pad, gusset, chin) on two bright posts in flat black guides; black plastic side valance; red-topped
// buckle on a stalk by the console; belt hanging from the B-pillar.
// Not in any photo, so inferred: the back of the front seats with its map pocket, the back panel of the headrests, the switch pod on the valance, the
// floor rails, and the whole rear bench except the tan front corner of its cushion (5488).
//
// How the skins work: each body (cushion, backrest, headrest) has a base surface over a flat pattern plane (u along the
// seat, v across), a crown that rolls over its rim and runs down the sides, so one pattern covers top and flanks. Panels
// are four-sided pieces of that pattern; their edges dip into the seam lines, their middles puff out a little.
import * as THREE from 'three';
import { D, ghZ } from './dims.js';
import { TM } from './mats.js';
import { rbox as roundBox, cylinderBetween } from '../core/geom.js';
import { ss, lerp, edge } from './sculpt.js';
import { print } from './overhead.js';

const HP = Math.PI / 2;
const rbox = (w, h, d, m, { r, seg = 1 }) => roundBox(w, h, d, m, { r, seg });
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/** smooth curve through [x, y] knots */
function curve1(K) {
  const n = K.length, m = K.map((_, i) => (i === 0 ? (K[1][1] - K[0][1]) / (K[1][0] - K[0][0]) : i === n - 1 ? (K[i][1] - K[i - 1][1]) / (K[i][0] - K[i - 1][0]) : (K[i + 1][1] - K[i - 1][1]) / (K[i + 1][0] - K[i - 1][0])));
  return (x) => {
    if (x <= K[0][0]) return K[0][1] + m[0] * (x - K[0][0]); if (x >= K[n - 1][0]) return K[n - 1][1] + m[n - 1] * (x - K[n - 1][0]);
    let i = 1; while (K[i][0] < x) i++; const [xa, ya] = K[i - 1], [xb, yb] = K[i], h = xb - xa, t = (x - xa) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ya + (t3 - 2 * t2 + t) * h * m[i - 1] + (-2 * t3 + 3 * t2) * yb + (t3 - t2) * h * m[i];
  };
}
/** arc-length parametrised pattern line; pieces joined end to end, each smooth inside (a 2-point piece is straight) */
function line(...pieces) {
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
const flip = (f) => { const g = (t) => { const [u, v] = f(t); return [u, -v]; }; g.len = f.len; g.near = (u, v) => f.near(u, -v); return g; };
const back = (f) => { const g = (t) => f(1 - t); g.len = f.len; g.near = f.near; return g; };

/**
 * A padded body over the pattern plane. Inside the rim (core box grown by rc) the pattern lies on the crown H(u, v); past it
 * the pattern rolls over with radius Rf (along u) / Rs (across) and hangs straight down. Returns points (u, v) → [n, u', v'].
 */
function padBody({ ua, ub, cv, rc, Rf, Rs, H, zs = (u, z) => z, tuckF = 0, tuckS = 0, lo = false }) {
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
const EDGE = {
  seam: (d) => edge(d, 0.0045) * 0.85 + 0.0026 * Math.exp(-d / 0.010),
  stitch: (d) => edge(d, 0.0032) + 0.0020 * (1 - ss(0.0065, 0.0135, d)),
  pipe: (d) => edge(d, 0.0038),
  fine: (d) => edge(d, 0.0030) * 0.8 + 0.0008 * Math.exp(-d / 0.008),
  cut: () => 0,
};
const INSET = [0, 0.0010, 0.0028, 0.0058, 0.0110], INSET_LO = [0, 0.0018, 0.0070];   // rear bench: seen from further away
function spacing(L, n, inset) {                                        // fine rows by the seams, even ones between
  const k = Math.min(1, L / 0.040), I = inset.map((d) => (d * k) / Math.max(L, 1e-6)), o = [...I], a = I[I.length - 1]; for (let i = 1; i < n; i++) o.push(lerp(a, 1 - a, i / n)); return [...o, ...I.map((x) => 1 - x).reverse()];
}
const _n = new THREE.Vector3();
/**
 * One leather panel. A and B run along it, C joins their starts and E their ends (straight if omitted).
 * edges: kinds for [A, B, C, E]; size: target cell [along, across]; puff: how far the middle stands proud;
 * fade: per edge, 0..1 along u: lets that seam run out; soft: calmer version of edge A that the rows settle into, so a hook in the seam does not crease the whole panel.
 */
function panel(body, { A, B, C, E, edges = ['seam', 'seam', 'seam', 'seam'], size = 0.024, puff = 0.004, lift = 0, soft = null, inset = INSET, fade = [] }) {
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
function geo(pos, uv, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }

/** Row of threads lying `off` beside a seam line (positive: left of travel in the pattern plane), from t0 to t1. */
function threads(body, f, off, { t0 = 0, t1 = 1, pitch = 0.0052, fill = 0.66, r = 0.00062, puff = 0.004 } = {}) {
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
function rearShell(body, rim, { dome = 0.012, rows = 22, cols = 14, flat = 5 } = {}) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= rows; i++) { const [u, v] = rim(i / rows), R = body(u, v), L = body(u, -v), e = Math.min(1, Math.min(i, rows - i) / 2.5);
    for (let j = 0; j <= cols; j++) { const q = 0.5 - 0.5 * Math.cos((j / cols) * Math.PI), k = 1 - Math.abs(2 * q - 1) ** flat; pos.push(lerp(L[0], R[0], q) - dome * k * Math.sin(e * HP), lerp(L[1], R[1], q), lerp(L[2], R[2], q)); uv.push(pos[pos.length - 1], pos[pos.length - 2]); } }
  const M = cols + 1; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * M + j, b = a + 1, c = a + M, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = geo(pos, uv, idx), n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getX(i); if (s > 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); } return g;
}

// Body frames: geometry comes out as [n, u, v]. Cushion: n up, u forward. Backrest and headrest: n forward, u up.
const upright = (g) => g;                                        // [n, u, v] = [x, y, z] already
const lying = (g) => { for (const a of [g.attributes.position, g.attributes.normal]) for (let i = 0; i < a.count; i++) { const n = a.getX(i); a.setX(i, a.getY(i)); a.setY(i, n); } const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } return g; };

const adder = (list, turn) => (g, m, name) => { list.push([turn(g), m, name]); };
const TAN = 'seatTan', PERF = 'seatPerf', BLK = 'seatBlack', LT = 'threadLight', DK = 'threadDark';

// ============================================================== front seat
/** Front cushion, passenger's side: +v outboard. u = 0 at the H-point, n = 0 at Y0. */
function frontCushion() {
  const out = [], add = adder(out, lying), Hc = curve1([[-0.34, 0.004], [-0.22, 0], [-0.12, 0.002], [0, 0.012], [0.09, 0.021], [0.15, 0.024], [0.215, 0.021]]), kb = curve1([[-0.34, 0.75], [-0.20, 0.95], [-0.05, 1], [0.06, 0.92], [0.14, 0.62], [0.215, 0.36]]);
  // the inboard flank steps in beside the buckle
  const step = (u, z) => (z < -0.180 ? -0.180 + (z + 0.180) * (1 - 0.52 * ss(0.120, -0.055, u)) : z);
  const b = padBody({ ua: -1, ub: 0.185, cv: 0.192, rc: 0.030, Rf: 0.060, Rs: 0.036, tuckF: 0.22, tuckS: 0.10, zs: step, H: (u, v) => Hc(clamp(u, -0.34, 0.215)) + 0.042 * ss(0.147, 0.204, Math.abs(v)) * kb(clamp(u, -0.34, 0.215)) });
  const U0 = -0.330, DN = 0.108, tS = (dn) => b.pol(HP, dn)[1], bowed = (u0, bow, vi) => line([-1, -0.6, -0.2, 0.2, 0.6, 1].map((q) => [u0 + bow * (1 - q * q), q * vi]));
  const J = [0.078, 0.160], th1 = 0.26, th2 = 0.86, mid = (u) => lerp(0.150, 0.156, (u + 0.33) / 0.4);
  const rearSeam = [[U0, 0.188], [-0.20, 0.193], [-0.08, 0.193], [0.02, 0.188], [0.055, 0.177], J], fore = [J, [0.115, 0.172], [0.160, 0.186], [0.196, 0.1955], b.pol(th1, 0.004), b.pol(th1, 0.03), b.pol(th1, 0.07), b.pol(th1, DN)];
  const ins = [[U0, mid(U0)], [-0.235, 0.1515], [-0.115, 0.154], [0, 0.156], [0.066, 0.1535], J];
  const low = [[U0, tS(0.044)], [-0.1, tS(0.045)], [0.05, tS(0.046)], [0.185, tS(0.048)], b.pol(1.20, 0.049), b.pol(1.0, 0.054)], turn = [low[5], b.pol(0.90, 0.066), b.pol(th2, 0.084), b.pol(th2, DN)];
  const rim = (a, c, n = 6) => Array.from({ length: n + 1 }, (_, i) => b.pol(lerp(a, c, i / n), DN));
  const front = line(rim(-0, th1, 3).reverse(), [b.pol(0, DN), b.pol(0, DN, -1)], rim(0, th1, 3).map(([u, v]) => [u, -v]));
  const s1 = bowed(J[0], 0.017, J[1]), s2 = bowed(-0.115, 0.016, 0.154), s3 = bowed(-0.235, 0.012, 0.1515);
  const cutAt = (f, u0, u1) => { const P = []; for (let i = 0; i <= 200; i++) { const q = f(i / 200); if (q[0] >= u0 - 1e-6 && q[0] <= u1 + 1e-6) P.push(q); } return line(P); };
  const insF = line(ins), F = line(fore), hook = curve1([[-0.34, 0.15], [-0.02, 0.188], [0.06, 0.189], [0.12, 0.187], [0.17, 0.188], [0.22, 0.15]]);
  // thigh panel, insert, rear insert, plain strip under the backrest
  add(panel(b, { A: flip(F), B: F, C: s1, E: back(front), puff: 0.007, size: [0.016, 0.045] }), PERF, 'cushionThigh');
  const L = (u0, u1) => { const f = cutAt(insF, u0, u1); return f; };
  add(panel(b, { A: flip(L(-0.115, 0.079)), B: L(-0.115, 0.079), C: s2, E: s1, puff: 0.006, size: [0.03, 0.045] }), PERF, 'cushionInsert');
  add(panel(b, { A: flip(L(-0.235, -0.115)), B: L(-0.235, -0.115), C: s3, E: s2, puff: 0.006, size: [0.03, 0.045] }), PERF, 'cushionInsertRear');
  add(panel(b, { A: flip(L(U0, -0.235)), B: L(U0, -0.235), E: s3, edges: ['seam', 'seam', 'cut', 'seam'], puff: 0.005, size: [0.03, 0.045] }), TAN, 'cushionTail');
  const seamR = line(rearSeam), seamB = line(rearSeam, fore), lowL = line(low), turnL = line(turn), sideEnd = line([[U0, tS(0.044)], [U0, tS(DN)]]), hem = line([[U0, tS(DN)], [0.185, tS(DN)]], rim(HP, th2));
  for (const s of [1, -1]) {
    const m = (f) => (s > 0 ? f : flip(f));
    add(panel(b, { A: m(insF), B: m(seamR), edges: ['seam', 'stitch', 'cut', 'seam'], puff: 0.005, size: [0.030, 0.020] }), TAN, 'cushionStrip');
    add(panel(b, { A: m(seamB), B: m(line(low, turn)), E: m(line(rim(th1, th2))), soft: ([u, v]) => [u, Math.sign(v) * Math.max(Math.abs(v), hook(u))], edges: ['stitch', 'seam', 'cut', 'cut'], puff: 0.004, size: [0.020, 0.015] }), BLK, 'cushionBolster');
    add(panel(b, { A: m(lowL), B: m(hem), C: m(sideEnd), E: m(turnL), edges: ['stitch', 'cut', 'cut', 'stitch'], puff: 0.002, size: [0.030, 0.030] }), BLK, 'cushionFlank');
    add(threads(b, m(seamR), 0.0070 * s, { t0: 0.01, t1: 0.975 }), LT, 'stitch'); add(threads(b, m(seamR), -0.0060 * s, { t0: 0.01, t1: 0.95, puff: 0.005 }), DK, 'stitch');
    add(threads(b, m(line(low, turn)), 0.0055 * s, { t1: 0.97, puff: 0.002 }), LT, 'stitch');
  }
  return out;
}

/** Front backrest: u up the back from its foot, n forward; +v outboard. */
const BACK = (() => {
  const Hc = curve1([[-0.10, 0.034], [0, 0.046], [0.09, 0.058], [0.18, 0.064], [0.28, 0.059], [0.40, 0.043], [0.50, 0.026], [0.60, 0.006]]), kb = curve1([[-0.10, 0.75], [0, 0.88], [0.10, 1], [0.24, 1], [0.34, 0.74], [0.45, 0.34], [0.55, 0.08], [0.62, 0]]), wC = curve1([[-0.10, 0.90], [0, 0.945], [0.10, 0.985], [0.20, 1], [0.30, 0.985], [0.40, 0.965], [0.50, 0.925], [0.58, 0.880], [0.65, 0.850]]);
  const zb = curve1([[-0.10, 0.066], [0.1, 0.070], [0.4, 0.066], [0.6, 0.050], [0.66, 0.046]]);
  const b = padBody({ ua: -1, ub: 0.530, cv: 0.150, rc: 0.070, Rf: 0.045, Rs: 0.040, tuckF: 0.02, tuckS: 0.06, zs: (u, z) => z * wC(u), H: (u, v) => Hc(clamp(u, -0.10, 0.60)) + 0.044 * ss(0.118, 0.205, Math.abs(v)) * kb(clamp(u, -0.10, 0.62)) });
  b.shell = (u, v) => { const [n, , z] = b(u, b.pol(HP, b.rear(null, u))[1]); return n - 0.016 * (1 - Math.min(1, Math.abs(v / z)) ** 5); };
  b.rear = (th, u) => { const rim = b(th === null ? u : b.pol(th, 0)[0], th === null ? 0.22 : b.pol(th, 0)[1])[0]; return rim + zb(u); };   // wall depth down to the back plane
  return b;
})();
function frontBack() {
  const out = [], add = adder(out, upright), b = BACK, U0 = -0.10, wall = (u) => { const [, v] = b.pol(HP, b.rear(null, u)); return [u, v]; }, P = (th) => b.pol(th, b.rear(th, 0.530 + 0.1 * Math.cos(th)));
  const vi = 0.139, S1 = 0.335, S2 = 0.070, J = [0.378, 0.153];
  const bowed = (u0, bow, v) => line([-1, -0.6, -0.2, 0.2, 0.6, 1].map((q) => [u0 + bow * (1 - q * q), q * v]));
  const s1 = bowed(S1, 0.012, vi), s2 = bowed(S2, 0.012, 0.1455), top = P(0)[0];
  const ins = [[U0, 0.150], [0, 0.148], [S2, 0.1455], [0.20, 0.140], [S1 - 0.02, 0.1385], [S1, vi]], neck = [[S1, vi], [S1 + 0.02, 0.1430], J], shoulder = [J, [0.412, 0.170], [0.455, 0.184], [0.505, 0.190], [0.550, 0.186], [0.585, 0.177], [0.612, 0.168], b.pol(0.12, 0.030), P(0.10)];
  const leaf = [J, [0.352, 0.176], [0.300, 0.200], [0.230, 0.219], [0.150, 0.229], [0.060, 0.231], [-0.02, 0.226], [U0, 0.216]].reverse();
  const insF = line(ins), cut = (f, u0, u1) => { const Q = []; for (let i = 0; i <= 200; i++) { const q = f(i / 200); if (q[0] >= u0 - 1e-6 && q[0] <= u1 + 1e-6) Q.push(q); } return line(Q); };
  const A2 = cut(insF, S2, S1), A1 = cut(insF, U0, S2), sh = line(neck, shoulder), topR = line([P(0.10), P(0.05), P(0)].map(([u, v]) => [u, -v]), [[top, -0.15], [top, 0.15]], [P(0), P(0.05), P(0.10)]);
  add(panel(b, { A: flip(A2), B: A2, C: s2, E: s1, puff: 0.006, size: [0.035, 0.040] }), PERF, 'backInsert');
  add(panel(b, { A: flip(A1), B: A1, E: s2, edges: ['seam', 'seam', 'cut', 'seam'], puff: 0.005, size: [0.035, 0.040] }), PERF, 'backInsertLow');
  add(panel(b, { A: flip(sh), B: sh, C: s1, E: topR, edges: ['seam', 'seam', 'seam', 'pipe'], puff: 0.005, size: [0.020, 0.040] }), TAN, 'backShoulder');
  const w1 = (u, k) => [u, b.pol(HP, k)[1]], tip = P(1.02), sideA = line([w1(U0, 0.030), w1(0.05, 0.034), w1(0.20, 0.036), w1(0.34, 0.034), w1(0.44, 0.030), b.pol(1.45, 0.028), b.pol(1.25, 0.032), b.pol(1.10, 0.042), tip]);
  const mE = wall(0.462), sideB = [w1(U0, 0.068), w1(0.02, 0.072), w1(0.15, 0.080), w1(0.27, 0.090), w1(0.36, 0.101), w1(0.42, 0.113), mE], rear = [mE, wall(0.495), wall(0.525), P(1.45), P(1.25), P(1.10), tip], rearLow = [wall(U0), wall(0), wall(0.1), wall(0.2), wall(0.3), wall(0.4), mE];
  const cap = line([P(0.10), P(0.3), P(0.5), P(0.75), tip]);
  const neckline = curve1([[-0.1, 0.10], [0.22, 0.212], [0.32, 0.204], [0.40, 0.194], [0.48, 0.187], [0.56, 0.12]]);
  for (const s of [1, -1]) {
    const m = (f) => (s > 0 ? f : flip(f));
    add(panel(b, { A: m(line(ins, neck)), B: m(line(leaf)), edges: ['seam', 'stitch', 'cut', 'seam'], puff: 0.006, size: [0.028, 0.020] }), TAN, 'backBolster');
    add(panel(b, { A: m(line(leaf, shoulder)), B: m(sideA), E: m(cap), soft: ([u, v]) => [u, Math.sign(v) * Math.max(Math.abs(v), neckline(u))], edges: ['stitch', 'seam', 'cut', 'pipe'], puff: 0.004, size: [0.024, 0.014] }), BLK, 'backSide');
    add(panel(b, { A: m(sideA), B: m(line(sideB, rear)), edges: ['stitch', 'seam', 'cut', 'pipe'], puff: 0.003, size: [0.030, 0.030] }), BLK, 'backFlank');
    add(panel(b, { A: m(line(sideB)), B: m(line(rearLow)), edges: ['stitch', 'pipe', 'cut', 'pipe'], puff: 0.003, size: [0.050, 0.035] }), BLK, 'backFlankLow');
    add(threads(b, m(line(leaf)), 0.0070 * s, { t0: 0.10, t1: 0.985 }), LT, 'stitch'); add(threads(b, m(line(leaf)), -0.0060 * s, { t0: 0.10, t1: 0.96, puff: 0.006 }), DK, 'stitch');
    add(threads(b, m(sideA), 0.0055 * s, { t0: 0.06, t1: 0.97, puff: 0.003 }), LT, 'stitch'); add(threads(b, m(line(sideB)), 0.0055 * s, { t0: 0.06, t1: 0.96, puff: 0.003 }), LT, 'stitch');
  }
  const shellRim = line(rearLow, rear, [tip, P(0.75), P(0.5), P(0.25), P(0)], [P(0), [top, 0.12]]);
  add(rearShell(b, shellRim, { dome: 0.016 }), BLK, 'backShell');
  return out;
}

/**
 * Back panel of a headrest: one closed piece, sewn all round to a rim that lies in a plane, so nothing gapes and nothing ripples. From the seam it rolls over and then lies almost flat.
 * loop: [rim point, core point] pairs of the pattern, once round; the last ring is the edge of the core grid (nu × nv cells). base(u): the rim's plane.
 */
function backPanel(body, { quarter, sides, cv, us, nv, base, depth = 0.013, roll = 0.034, dome = 0.004, um, hu, inset = INSET, rolls = 6, flats = 3 }) {
  const nu = us.length - 1, W = nv + 1, pos = [], uv = [], idx = [], core = (i, j) => i * W + j, loop = [];                                     // core grid first: rows up, columns from left to right
  const bulge = (u, z) => dome * Math.max(0, 1 - (z / 0.135) ** 2) * Math.max(0, 1 - ((u - um) / hu) ** 2);
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = us[i], z = body.zs(u, lerp(-cv, cv, j / nv)); pos.push(base(u) - depth - bulge(u, z), u, z); uv.push(z, u); }
  const low = quarter(-1), high = quarter(1), add = ([u, v], c) => loop.push({ r: body(u, v), c }), m = ([u, v]) => [u, -v];                    // quarters: from the middle's edge (th 0) round to the side (th 90°)
  for (let j = 0; j <= nv; j++) add([low[0][0], lerp(-cv, cv, j / nv)], core(0, j)); for (const q of low.slice(1)) add(q, core(0, nv)); for (let i = 1; i <= nu; i++) add(sides[i], core(i, nv)); for (const q of high.slice(0, -1).reverse()) add(q, core(nu, nv));
  for (let j = nv - 1; j >= 0; j--) add([high[0][0], lerp(-cv, cv, j / nv)], core(nu, j)); for (const q of high.slice(1)) add(m(q), core(nu, 0)); for (let i = nu - 1; i >= 0; i--) add(m(sides[i]), core(i, 0)); for (const q of low.slice(1, -1).reverse()) add(m(q), core(0, 0));
  // profile inward from the seam: [inward, back, normal outward, normal back, way along the skin]
  const arc = [[0, 0, 1, 0, 0]]; for (let i = 1; i <= 90; i++) { const f = (i / 90) * HP, d = roll * (1 - Math.cos(f)), h = depth * Math.sin(f), l = Math.hypot(depth * Math.cos(f), roll * Math.sin(f)), q = arc[i - 1]; arc.push([d, h, (depth * Math.cos(f)) / l, (roll * Math.sin(f)) / l, q[4] + Math.hypot(d - q[0], h - q[1])]); }
  const len = arc[90][4], rows = [[...arc[0], 0.003], ...inset.map((a) => [...arc.find((q) => q[4] >= a - 1e-9), 0]), ...Array.from({ length: rolls }, (_, i) => { const a = lerp(inset[inset.length - 1], len, (i + 1) / rolls); return [...arc.find((q) => q[4] >= a - 1e-9), 0]; })], M = loop.length, first = pos.length / 3;
  const ring = (d, h, no, nb, a, lip, k = 0) => { for (const { r, c } of loop) {
    const cu = pos[c * 3 + 1], cz = pos[c * 3 + 2], D = Math.hypot(r[1] - cu, r[2] - cz), ou = (r[1] - cu) / D, oz = (r[2] - cz) / D, in_ = k ? lerp(roll, D, k) : d, u = r[1] - ou * in_, z = r[2] - oz * in_, drop = EDGE.fine(a) + lip, far = k ? D - in_ : D - roll + len - a;
    pos.push(base(u) - h - (h / depth) * bulge(u, z) + nb * drop, u - ou * no * drop, z - oz * no * drop); uv.push(cz + oz * far, cu + ou * far); } };
  for (const q of rows) ring(...q); for (let k = 1; k < flats; k++) ring(roll, depth, 0, 1, 1, 0, k / flats);
  const R = rows.length + flats - 1, at = (i, j) => (i < R ? first + i * M + (j % M) : loop[j % M].c), tri = (a, b, c) => { if (a !== b && b !== c && a !== c) idx.push(a, b, c); };
  for (let i = 0; i < R; i++) for (let j = 0; j < M; j++) { tri(at(i, j), at(i, j + 1), at(i + 1, j)); tri(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = core(i, j), b = core(i, j + 1), c = core(i + 1, j), d = core(i + 1, j + 1); tri(a, b, c); tri(b, d, c); }
  const g = geo(pos, uv, idx); if (g.attributes.normal.getX(core(nu >> 1, nv >> 1)) > 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); } return g;
}

/** Headrest: pad that wraps over the top, stitched gussets, chin strip; its back edge is straight and sewn (5488), the panel behind it inferred. u up from its lower edge. */
function headrest({ W = 0.133, T = 0.235, lo = false } = {}) {
  const out = [], add = adder(out, upright), g = lo ? 1.45 : 1, sz = (a, c) => [a * g, c * g], inset = lo ? INSET_LO : INSET, k = T / 0.235, Hc = curve1([[0, 0.004], [0.045 * k, 0.026], [0.10 * k, 0.034], [0.15 * k, 0.026], [0.19 * k, 0.008], [0.235 * k, -0.018]]);
  const R = 0.042, rc = 0.020, wC = curve1([[0, 0.955], [0.06 * k, 1], [0.13 * k, 0.985], [0.19 * k, 0.945], [0.235 * k, 0.885]]), cv = W - R - rc;
  const b = padBody({ ua: 0.050, ub: T - 0.062, cv, rc, Rf: R, Rs: R, lo: true, tuckF: 0.06, tuckS: 0.05, zs: (u, z) => z * wC(clamp(u, 0, T)), H: (u, v) => Hc(clamp(u, 0, T)) - 0.10 * Math.max(0, Math.abs(v) - 0.03) ** 1.6 });
  // the back seam lies in one plane, leaning forward toward the top
  const um = T / 2, base = (u) => -0.112 + 0.0425 * (u - um), rimAt = (th, end, u = null) => { const at = (dn) => { const p = b.pol(th, dn, 1, end); return u === null ? p : [u, p[1]]; }; let dn = 0.1; for (let i = 0; i < 8; i++) { const q = b(...at(dn)); dn += q[0] - base(q[1]); } return at(dn); };
  const wallTo = (th, end) => rimAt(th, end), side = (u) => rimAt(HP, 1, u), arc = (a, z, end, n = 8) => Array.from({ length: n + 1 }, (_, i) => wallTo(lerp(a, z, i / n), end)), us = Array.from({ length: (lo ? 3 : 5) + 1 }, (_, i, A) => lerp(0.050, T - 0.062, i / (lo ? 3 : 5)));
  const vp = b.pol(HP, 0.0045)[1], c0 = b.pol(0.0, 0.012, 1, -1)[0], chin = line([[c0, -vp + 0.004], [c0 - 0.0015, 0], [c0, vp - 0.004]]), top = wallTo(0, 1)[0];
  let thP = 0, hi = 0.5; for (let i = 0; i < 24; i++) { const m = (thP + hi) / 2; if (wallTo(m, 1)[1] < vp - 0.016) thP = m; else hi = m; }                       // where the pad's side seam meets the back seam
  const pad = [[c0, vp - 0.004], [c0 + 0.02, vp], [0.10 * k, vp], [T - 0.075, vp - 0.001], [T - 0.045, vp - 0.006], [T - 0.015, vp - 0.012], wallTo(thP, 1)];
  const diag = b.pol(0.80, 0.046, 1, -1), foot = wallTo(0.62, -1), g2 = [diag, b.pol(1.25, 0.050, 1, -1), [0.07 * k, b.pol(HP, 0.052)[1]], [0.12 * k, b.pol(HP, 0.056)[1]], [0.160 * k, b.pol(HP, 0.066)[1]], b.pol(1.35, 0.078), b.pol(1.05, 0.094), wallTo(0.80, 1)];
  const rearUp = [...arc(0.62, HP, -1), ...us.slice(1).map(side), ...arc(HP, 0.80, 1).slice(1)], mir = (K) => K.map(([u, v]) => [u, -v]).reverse(), over = (th, end) => { const K = arc(0, th, end, 5), u = K[0][0]; return line(mir(K), [[u, -cv], [u, cv]], K); }, P = line(pad), G = line(g2), out2 = (u) => 1 - ss(0.150 * k, 0.185 * k, u);   // the gusset's rear seam runs out below the top
  add(panel(b, { A: flip(P), B: P, C: chin, E: over(thP, 1), edges: ['pipe', 'pipe', 'seam', 'fine'], puff: 0.004, size: sz(0.012, 0.030), inset }), TAN, 'headPad');
  add(panel(b, { A: line([[c0, -vp + 0.004], [diag[0], -diag[1]], [foot[0], -foot[1]]]), B: line([[c0, vp - 0.004], diag, foot]), C: chin, E: over(0.62, -1), edges: ['fine', 'fine', 'stitch', 'fine'], puff: 0.002, size: sz(0.012, 0.028), inset }), TAN, 'headChin');
  for (const s of [1, -1]) {
    const m = (f) => (s > 0 ? f : flip(f));
    add(panel(b, { A: m(P), B: m(G), C: m(line([[c0, vp - 0.004], diag])), E: m(line(arc(thP, 0.80, 1))), fade: [null, out2], edges: ['stitch', 'fine', 'fine', 'fine'], puff: 0.002, size: sz(0.015, 0.013), inset }), TAN, 'headGusset');
    add(panel(b, { A: m(G), B: m(line(rearUp)), C: m(line([diag, foot])), fade: [out2], edges: ['fine', 'fine', 'fine', 'cut'], puff: 0.001, size: sz(0.016, 0.014), inset }), TAN, 'headSide');
    add(threads(b, m(P), 0.0058 * s, { t0: 0.02, t1: 0.92, pitch: lo ? 0.0060 : 0.0046, puff: 0.002 }), DK, 'stitch');
  }
  add(threads(b, chin, 0.0050, { t0: 0.03, t1: 0.97, pitch: lo ? 0.0060 : 0.0046, puff: 0.002 }), DK, 'stitch');
  add(backPanel(b, { quarter: (end) => arc(0, HP, end, lo ? 8 : 14), sides: us.map(side), cv, us, nv: lo ? 4 : 6, base, um, hu: T * 0.62, inset, rolls: lo ? 4 : 6, flats: 2 }), TAN, 'headBack');
  return out;
}

// =============================================================== hardware
/** XY-lofted plastic: rows of [x, y, z] → smooth skin facing away from `ref` */
function skinOf(rows, ref) {
  const pos = [], uv = [], idx = [], M = rows[0].length; for (const r of rows) for (const p of r) { pos.push(...p); uv.push(p[0], p[1]); }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + 1, c = a + M, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = geo(pos, uv, idx), P = g.attributes.position, N = g.attributes.normal; let s = 0; for (let i = 0; i < P.count; i++) s += (P.getX(i) - ref[0]) * N.getX(i) + (P.getY(i) - ref[1]) * N.getY(i) + (P.getZ(i) - ref[2]) * N.getZ(i);
  if (s < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); } return g;
}
const mesh = (parent, g, m, name) => { const o = new THREE.Mesh(g, typeof m === 'string' ? TM[m]() : m); o.name = name; o.castShadow = !name.startsWith('stitch'); o.receiveShadow = true; parent.add(o); return o; };
const put = (parent, o, x, y, z, name) => { o.position.set(x, y, z); o.name = name; parent.add(o); return o; };
const fill = (parent, parts) => { for (const [g, m, name] of parts) mesh(parent, g, m, name); };

/** guide of a headrest post: a flat pad 6 × 3.4 cm, 1.4 cm high, its front sloping down */
let _guide = null; const guideGeo = () => (_guide ||= (() => {
  const ring = (x0, x1, w, y) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 0.55; return [(x0 + x1) / 2 + Math.sign(c) * Math.abs(c) ** e * (x1 - x0) / 2, y, Math.sign(s) * Math.abs(s) ** e * w / 2]; });
  return skinOf([ring(-0.0290, 0.0330, 0.0350, -0.0090), ring(-0.0290, 0.0330, 0.0350, 0.0010), ring(-0.0282, 0.0300, 0.0340, 0.0045), ring(-0.0265, 0.0190, 0.0320, 0.0082), ring(-0.0230, 0.0130, 0.0280, 0.0098), ring(-0.0050, 0.0010, 0.0060, 0.0102)], [0, -0.02, 0]);
})());
/** Belt buckle: slim black body with a groove under its cap and a recessed field of raised lettering, red push button sunk between dark rims, flat strap below (7874, 5488). Origin at the top centre; `len`: its height. */
function buckle(parent, x, y, z, lean, stalk = 0.16, len = 0.072, foot = 0) {      // foot: how far its anchor reaches over to the seat's side, out of sight
  const g = new THREE.Group(); g.name = 'buckle'; g.position.set(x, y, z); g.rotation.z = lean; parent.add(g); const blk = TM.seatPlastic();
  put(g, rbox(0.0500, len - 0.015, 0.0230, blk, { r: 0.0045, seg: 2 }), 0, -0.0150 - (len - 0.015) / 2, 0, 'buckleBody');
  // cap: a rounded frame round the button's shaft
  const cap = new THREE.Shape(); { const w = 0.0260, h = 0.0122, r = 0.0050; cap.moveTo(-w + r, -h); cap.lineTo(w - r, -h); cap.quadraticCurveTo(w, -h, w, -h + r); cap.lineTo(w, h - r); cap.quadraticCurveTo(w, h, w - r, h); cap.lineTo(-w + r, h); cap.quadraticCurveTo(-w, h, -w, h - r); cap.lineTo(-w, -h + r); cap.quadraticCurveTo(-w, -h, -w + r, -h); const q = new THREE.Path(), a = 0.0218, b0 = -0.0088, b1 = 0.0088; q.moveTo(-a, b0); q.lineTo(-a, b1); q.lineTo(a, b1); q.lineTo(a, b0); q.closePath(); cap.holes.push(q); }
  const cg = new THREE.ExtrudeGeometry(cap, { depth: 0.0125, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0010, bevelSegments: 2, curveSegments: 4 }); cg.rotateX(-Math.PI / 2); put(g, new THREE.Mesh(cg, blk), 0, -0.0140, 0, 'buckleCap');
  put(g, rbox(0.0424, 0.0120, 0.0164, TM.buckleRed(), { r: 0.0026, seg: 2 }), 0, -0.0068, 0, 'buckleButton'); put(g, rbox(0.0460, 0.0040, 0.0190, TM.linerBlack(), { r: 0.0006 }), 0, -0.0125, 0, 'buckleSlot');
  for (const s of [-1, 1]) { const t = print('press', 0.0310, 0.0310); t.position.set(0, -0.0180 - (len - 0.018) * 0.50, s * 0.01165); if (s < 0) t.rotation.y = Math.PI; g.add(t); }
  put(g, rbox(0.0330, stalk, 0.0050, blk, { r: 0.0018 }), 0, -len - stalk / 2 + 0.006, 0, 'buckleStrap'); if (foot) put(g, rbox(0.0300, 0.0260, foot, blk, { r: 0.0020 }), 0, -len - stalk * 0.55, foot / 2, 'buckleFoot'); return g;
}
/** Flat webbing through points [x, y, z], `w` wide along direction `dir` */
function strap(parent, pts, w, dir, name) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = 28, pos = [], uv = [], idx = [], len = c.getLength(), W = typeof dir === 'function' ? dir : () => dir;
  for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), d = W(i / n); for (const s of [-0.5, 0.5]) { pos.push(p.x + d[0] * w * s, p.y + d[1] * w * s, p.z + d[2] * w * s); uv.push(s + 0.5, (i / n) * len); } if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); } }
  return mesh(parent, geo(pos, uv, idx), 'webbing', name);
}

/** Outboard valance, rails and frame of a front seat (group frame: x along the cab, world y, +z outboard). */
function seatBase(g, y0, floorY) {
  const pl = TM.seatPlastic(), yt = y0 - 0.052;
  // valance: raised facet that climbs to a peak at the front corner (7874, 5491); ends rolled in
  const X = [-0.335, -0.328, -0.30, -0.2, -0.05, 0.08, 0.17, 0.215, 0.236, 0.244, 0.247], rows = X.map((x) => {
    const e = ss(-0.336, -0.312, x) * ss(0.248, 0.226, x), top = yt - 0.006 + 0.020 * ss(-0.05, 0.22, x), fac = top - 0.034 + 0.012 * ss(0.05, 0.23, x), z = (n) => 0.214 + n * (0.35 + 0.65 * e), bot = floorY + 0.052 + 0.030 * ss(0.10, 0.24, x);
    return [[0, top - 0.004], [0.020, top], [0.030, top - 0.0015], [0.036, top - 0.006], [0.0535, fac + 0.004], [0.0560, fac - 0.002], [0.0550, fac - 0.010], [0.046, lerp(fac, bot, 0.6)], [0.040, bot + 0.010], [0.034, bot + 0.002], [0.020, bot]].map(([n, y]) => [x, y, z(n)]);
  });
  mesh(g, skinOf(rows, [-0.05, yt - 0.07, 0.0]), pl, 'seatValance');
  // power switches: fore-aft / tilt bar, backrest lever, lumbar rocker (inferred)
  { const s = new THREE.Group(); s.name = 'seatSwitches'; s.position.set(0.055, yt - 0.068, 0.2655); s.rotation.x = -0.10; g.add(s);
    put(s, rbox(0.170, 0.036, 0.010, pl, { r: 0.0045, seg: 2 }), 0, 0, 0, 'switchPod'); put(s, rbox(0.066, 0.0125, 0.013, TM.satinBlack(), { r: 0.005, seg: 2 }), 0.034, 0, 0.0075, 'switchCushion');
    const l = put(s, rbox(0.0125, 0.030, 0.013, TM.satinBlack(), { r: 0.005, seg: 2 }), -0.026, 0.001, 0.0075, 'switchBack'); l.rotation.z = 0.22; put(s, rbox(0.020, 0.020, 0.009, TM.satinBlack(), { r: 0.004, seg: 2 }), -0.060, 0, 0.0065, 'switchLumbar'); }
  // inboard side and the pan underneath
  put(g, rbox(0.54, 0.075, 0.018, pl, { r: 0.006 }), -0.045, yt - 0.036, -0.196, 'seatSideInner');
  put(g, rbox(0.52, 0.020, 0.40, TM.frameBlack(), { r: 0.006 }), -0.055, yt - 0.018, 0.008, 'seatPan');
  put(g, rbox(0.018, 0.090, 0.39, pl, { r: 0.006 }), -0.322, yt - 0.030, 0.006, 'seatPanRear');
  for (const z of [-0.170, 0.186]) {
    put(g, rbox(0.44, 0.020, 0.046, TM.frameBlack(), { r: 0.003 }), -0.125, floorY + 0.020, z, 'seatRail'); put(g, rbox(0.40, 0.022, 0.030, TM.exhaust(), { r: 0.003 }), -0.130, floorY + 0.038, z, 'seatSlide');
    for (const x of [-0.345, 0.092])   // the front ones stop short of the floor liner
      put(g, rbox(0.050, 0.026, 0.056, pl, { r: 0.008 }), x, floorY + 0.022, z, 'seatRailCap');
    for (const x of [-0.250, 0.030]) put(g, rbox(0.070, yt - floorY - 0.064, 0.016, TM.frameBlack(), { r: 0.004 }), x, (yt + floorY + 0.020) / 2 + 0.004, z, 'seatRiser');
  }
}

/** Both front seats. H-point at (0, y, 0) of each seat group; the driver's is the passenger's mirrored. */
function buildFrontSeats(root, floorY) {
  const cu = frontCushion(), bk = frontBack(), hd = headrest(), Y0 = D.seats.passenger.y - 0.098;
  for (const [key, s] of [['driver', -1], ['passenger', 1]]) {
    const p = D.seats[key], g = new THREE.Group(); g.name = key + 'Seat'; g.position.set(p.x, 0, p.z); g.scale.z = s; root.add(g);
    const c = new THREE.Group(); c.name = 'cushion'; c.position.y = Y0; g.add(c); fill(c, cu); seatBase(g, Y0, floorY);
    const b = new THREE.Group(); b.name = 'backrest'; b.position.set(-0.268, Y0 - 0.030, 0); b.rotation.z = 0.325; g.add(b); fill(b, bk);
    { // map pocket across the back (inferred)
      const pk = (u, v) => [b0.shell(u, v), u, v], b0 = BACK; pk.normal = (u, v, o) => { const e = 0.004; return o.set(-1, (b0.shell(u + e, v) - b0.shell(u - e, v)) / (2 * e), (b0.shell(u, v + e) - b0.shell(u, v - e)) / (2 * e)).normalize(); };
      mesh(b, panel(pk, { A: line([[0.040, -0.172], [0.330, -0.178]]), B: line([[0.040, 0.172], [0.330, 0.178]]), E: line([[0.330, -0.178], [0.323, -0.09], [0.321, 0], [0.323, 0.09], [0.330, 0.178]]), edges: ['pipe', 'pipe', 'pipe', 'pipe'], lift: 0.0065, puff: 0.002, size: [0.05, 0.03] }), 'seatBlack', 'mapPocket');
    }
    const h = new THREE.Group(); h.name = 'headrest'; h.position.set(-0.010, 0.697, 0); h.rotation.z = -0.11; b.add(h); fill(h, hd);
    for (const z of [-0.069, 0.069]) {                           // polished posts, each in a low black guide lying on the shoulder panel (5488)
      let u = 0.50; while (u < 0.75 && BACK(u, z)[0] > -0.030) u += 0.002; const P = BACK(u, z), N = BACK.normal(u, z), q = put(b, new THREE.Mesh(guideGeo(), TM.satinBlack()), P[0] + N.x * 0.0040, P[1] + N.y * 0.0040, z, 'headrestGuide'); q.rotation.z = Math.atan2(-N.x, N.y) * 0.75; q.castShadow = q.receiveShadow = true;
      const t = cylinderBetween([P[0] - 0.004, P[1] - 0.05, z], [-0.0425, 0.785, z], 0.0068, TM.postChrome(), { radialSegments: 18 }); t.name = 'headrestPost'; b.add(t);
    }
    buckle(g, -0.020, Y0 + 0.112, -0.2350, -0.44, 0.17, 0.072, 0.040);
  }
}

// ============================================================== rear bench
/** One rear cushion or squab body, half width W. Low crown, soft edges; tan field between black ends. */
function rearCushion(W) {
  const out = [], add = adder(out, lying), Hc = curve1([[-0.26, -0.006], [-0.12, 0], [0.02, 0.012], [0.12, 0.018], [0.18, 0.015]]), cv = W - 0.062;
  const b = padBody({ ua: -1, ub: 0.150, cv, rc: 0.028, Rf: 0.055, Rs: 0.034, tuckF: 0.25, tuckS: 0.05, H: (u, v) => Hc(clamp(u, -0.26, 0.18)) + 0.014 * ss(W - 0.135, W - 0.05, Math.abs(v)) });
  const U0 = -0.29, DN = 0.115, vt = W - 0.058, vb = b.pol(HP, DN)[1], ue = b.pol(0, DN)[0], th = 0.30, S = line([[U0, vt - 0.012], [-0.10, vt - 0.006], [0.05, vt - 0.003], [0.150, vt], b.pol(th, 0), b.pol(th, 0.03), b.pol(th, DN)]);
  const cx = line([[0.020, -vt + 0.0036], [0.030, 0], [0.020, vt - 0.0036]]), at = (u0, u1) => { const Q = []; for (let i = 0; i <= 200; i++) { const q = S(i / 200); if (q[0] >= u0 - 1e-6 && q[0] <= u1 + 1e-6) Q.push(q); } return line(Q); }, r = at(U0, 0.020), f = at(0.020, 9), A = [0, 0.1, 0.2, th].map((a) => b.pol(a, DN));
  add(panel(b, { inset: INSET_LO, A: flip(r), B: r, E: cx, edges: ['seam', 'seam', 'cut', 'seam'], puff: 0.006, size: [0.050, 0.060] }), TAN, 'rearCushionField');
  add(panel(b, { inset: INSET_LO, A: flip(f), B: f, C: cx, E: line([...A].reverse().map(([u, v]) => [u, -v]), [[ue, -cv], [ue, cv]], A), edges: ['seam', 'seam', 'seam', 'cut'], puff: 0.006, size: [0.018, 0.060] }), TAN, 'rearCushionFront');
  for (const s of [1, -1]) {
    const m = (g) => (s > 0 ? g : flip(g)); add(panel(b, { inset: INSET_LO, A: m(S), B: m(line([[U0, vb], [0.150, vb]], [b.pol(HP, DN), b.pol(1.2, DN), b.pol(0.9, DN)])), E: m(line([th, 0.5, 0.7, 0.9].map((a) => b.pol(a, DN)))), edges: ['stitch', 'cut', 'cut', 'cut'], puff: 0.002, size: [0.017, 0.018] }), BLK, 'rearCushionEnd');
    add(threads(b, m(S), 0.0068 * s, { t0: 0.05, t1: 0.80, pitch: 0.0062, puff: 0.002 }), LT, 'stitch');
  }
  return out;
}
/** fields: tan panels as [v0, v1] across the squab, running over its top edge like the front seats' shoulder panel; the rest is black */
function rearSquab(W, fields) {
  const out = [], add = adder(out, upright), Hc = curve1([[-0.04, 0.040], [0.06, 0.052], [0.18, 0.054], [0.34, 0.040], [0.50, 0.018], [0.58, 0.004]]), cv = W - 0.081, kb = curve1([[-0.04, 0.7], [0.08, 1], [0.26, 0.9], [0.44, 0.25], [0.52, 0]]);
  // shallow hollow in every place, so three seats read, not one slab
  const lobe = (v) => { let m = 0; for (const [a, c] of fields) { const q = (v - (a + c) / 2) / ((c - a) / 2); if (Math.abs(q) < 1) m = Math.max(m, (1 - q * q) ** 2); } return 1 - m; };
  const b = padBody({ ua: -1, ub: 0.488, cv, rc: 0.045, Rf: 0.044, Rs: 0.036, tuckS: 0.03, H: (u, v) => Hc(clamp(u, -0.04, 0.58)) + 0.017 * lobe(v) * kb(clamp(u, -0.04, 0.52)) });
  const U0 = -0.04, DN = 0.118, S = 0.318, vb = b.pol(HP, DN)[1], ue = b.pol(0, DN)[0];
  // seam lines up the squab; the outermost ones turn in over the top corners
  const lines = fields.flat().map((v, i, A) => { const o = i === 0 || i === A.length - 1 ? Math.sign(v) : 0; return line([[U0, v], [S, v]], [[S, v], [0.40, v - 0.003 * o], [0.47, v - 0.016 * o], [0.52, v - 0.032 * o], [ue, v - 0.040 * o]]); });
  const part = (f, u0, u1) => { const Q = []; for (let i = 0; i <= 160; i++) { const q = f(i / 160); if (q[0] > u0 + 1e-4 && q[0] < u1 - 1e-4) Q.push(q); } const at = (u) => { let a = 0, c = 1; for (let i = 0; i < 30; i++) { const m = (a + c) / 2; if (f(m)[0] < u) a = m; else c = m; } return f(a); }; return line([at(u0), ...Q, at(u1)]); };
  fields.forEach(([v0, v1], i) => {
    const cs = line([-1, -0.5, 0, 0.5, 1].map((q) => [S + 0.010 * (1 - q * q), lerp(v0, v1, (q + 1) / 2)])), L = lines[i * 2], R = lines[i * 2 + 1];
    add(panel(b, { inset: INSET_LO, A: part(L, U0, S), B: part(R, U0, S), E: cs, edges: ['seam', 'seam', 'cut', 'seam'], puff: 0.006, size: [0.045, 0.045] }), TAN, 'rearSquabField');
    add(panel(b, { inset: INSET_LO, A: part(L, S, ue), B: part(R, S, ue), C: cs, edges: ['seam', 'seam', 'seam', 'pipe'], puff: 0.005, size: [0.018, 0.045] }), TAN, 'rearSquabTop');
    if (i) add(panel(b, { inset: INSET_LO, A: lines[i * 2 - 1], B: L, edges: ['seam', 'seam', 'cut', 'pipe'], puff: 0.001, size: [0.022, 0.050] }), BLK, 'rearSquabBar');
  });
  for (const s of [1, -1]) {
    const f = s > 0 ? lines[lines.length - 1] : lines[0], a = s > 0 ? f : flip(f), m = (g) => (s > 0 ? g : flip(g)), v = a(1)[1];   // a: mirrored to the +v side
    add(panel(b, { inset: INSET_LO, A: m(a), B: m(line([[U0, vb], [0.488, vb]], [b.pol(HP, DN), b.pol(1.2, DN), b.pol(0.9, DN), b.pol(0.7, DN)])), E: m(line([[ue, v], [ue, cv]], [b.pol(0, DN), b.pol(0.3, DN), b.pol(0.7, DN)])), edges: ['stitch', 'pipe', 'cut', 'pipe'], puff: 0.002, size: [0.028, 0.014] }), BLK, 'rearSquabEnd');
    add(threads(b, m(a), 0.0068 * s, { t0: 0.12, t1: 0.80, pitch: 0.0062, puff: 0.002 }), LT, 'stitch');
  }
  add(rearShell(b, line([[U0, vb], [0.488, vb]], [b.pol(HP, DN), b.pol(1.0, DN), b.pol(0.5, DN), b.pol(0, DN)], [b.pol(0, DN), [ue, 0.03]]), { dome: 0.004, rows: 14 }), BLK, 'rearSquabShell');
  return out;
}
function buildRearBench(root, floorY) {
  const X = D.seats.rearBench.x, Y = D.seats.rearBench.y - 0.080, hd = headrest({ W: 0.128, T: 0.190, lo: true }), hc = headrest({ W: 0.112, T: 0.120, lo: true });
  // 60 % behind the driver with the folded armrest in the middle place, 40 % behind the passenger
  for (const [zc, W, fields, heads] of [[-0.320, 0.462, [[-0.408, 0.128], [0.164, 0.420]], [[-0.120, hd], [0.292, hc]]], [0.466, 0.312, [[-0.262, 0.258]], [[0.0, hd]]]]) {
    const g = new THREE.Group(); g.name = 'rearBench' + (W > 0.4 ? '60' : '40'); g.position.set(X, 0, zc); root.add(g);
    const c = new THREE.Group(); c.position.set(0.030, Y, 0); g.add(c); fill(c, rearCushion(W));
    const b = new THREE.Group(); b.position.set(-0.188, Y - 0.035, 0); b.rotation.z = 0.135; g.add(b); fill(b, rearSquab(W, fields));
    for (const [z, h] of heads) {
      const low = h === hc, q = new THREE.Group(); q.name = 'headrest'; q.position.set(-0.004, low ? 0.576 : 0.592, z); q.rotation.z = -0.06; b.add(q); fill(q, h);
      for (const d of [-0.055, 0.055]) { const t = cylinderBetween([-0.030, 0.500, z + d], [-0.032, 0.630, z + d], 0.0062, TM.chrome(), { radialSegments: 12 }); t.name = 'headrestPost'; b.add(t); if (!low) put(b, rbox(0.050, 0.013, 0.033, TM.satinBlack(), { r: 0.006, seg: 2 }), -0.030, 0.5560, z + d, 'headrestBezel'); }
    }
  }
  // steel box the cushions fold up from
  put(root, rbox(0.40, Y - floorY - 0.105, 1.500, TM.seatPlastic(), { r: 0.012 }), X - 0.040, floorY + (Y - floorY - 0.105) / 2 + 0.004, 0, 'rearBenchBase');
  for (const z of [-0.500, 0.040, 0.250]) buckle(root, X - 0.128, Y + 0.046, z, -0.32, 0.05, 0.088);
}

// ================================================================== belts
function buildBelts(root, floorY) {
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.name = 'belts_' + (s > 0 ? 'R' : 'L'); g.scale.z = s; root.add(g);
    const guide = (x, y, z, lean) => {                             // height adjuster cover + D-ring
      const q = new THREE.Group(); q.name = 'beltGuide'; q.position.set(x, y, z); q.rotation.x = lean; g.add(q);
      put(q, rbox(0.044, 0.112, 0.018, TM.seatPlastic(), { r: 0.008, seg: 2 }), 0, 0.044, 0.004, 'beltAdjuster'); put(q, rbox(0.072, 0.020, 0.022, TM.seatPlastic(), { r: 0.009, seg: 2 }), 0, -0.020, -0.004, 'beltRing');
    };
    const zi = (y) => ghZ(y) - 0.088, x = D.bPillarX - 0.026;       // just inside the B-pillar trim, in the middle of it (5488)
    guide(x, 1.700, zi(1.700), -D.tumble);
    strap(g, [[x, 1.682, zi(1.682) - 0.010], [x + 0.010, 1.580, zi(1.580) - 0.004], [x + 0.026, 1.440, zi(1.440) - 0.002], [x + 0.034, 1.320, 0.787], [x + 0.022, 1.160, 0.783], [x - 0.020, 1.000, 0.772], [x - 0.070, floorY + 0.060, 0.738]], 0.047, [0.985, 0.12, 0.10], 'beltFront');
    put(g, rbox(0.052, 0.062, 0.010, TM.seatPlastic(), { r: 0.004, seg: 2 }), x + 0.033, 1.345, 0.783, 'beltTongue'); put(g, rbox(0.024, 0.034, 0.0022, TM.exhaust(), { r: 0.0009 }), x + 0.034, 1.309, 0.782, 'beltTongueBlade');
    put(g, rbox(0.046, 0.060, 0.022, TM.seatPlastic(), { r: 0.008 }), x - 0.070, floorY + 0.046, 0.740, 'beltAnchor');
    // rear outboard belt from the corner post, hanging beside the squab (inferred)
    const xr = D.cabBackX + 0.120; guide(xr, 1.760, zi(1.760) - 0.010, -D.tumble);
    strap(g, [[xr, 1.742, zi(1.742) - 0.020], [xr + 0.030, 1.600, zi(1.600) - 0.016], [xr + 0.075, 1.380, 0.766], [xr + 0.150, 1.150, 0.770], [xr + 0.200, 1.040, 0.768]], 0.047, [0.94, -0.30, 0.10], 'beltRear');
  }
}

/** All seats and belts, world frame (x forward, y up, +z passenger's side). */
export function buildSeats(root, { floorY }) {
  const g = new THREE.Group(); g.name = 'seats'; root.add(g);
  buildFrontSeats(g, floorY); buildRearBench(g, floorY); buildBelts(g, floorY);
  return g;
}
