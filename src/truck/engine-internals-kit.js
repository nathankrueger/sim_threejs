// Tools for engine-internals.js: shapes are written straight into one buffer per material, in millimetres, so that a whole engine is built in well
// under a second and takes little memory: positions, normals in 4 bytes, and what Explode needs (offset and start) in 8.
//
//   iso      outline of a flat field (negative inside): circles, boxes and lines blended with fillets, as castings are
//   stack    an outline with holes, carried along z through levels that may be moved in: plates with chamfers, pans, lobes
//   lathe    turned round the x axis       sweep   pipe along points       gear, spring, bolt, wheel
import * as THREE from 'three';

// ---------------------------------------------------------------- flat fields
const len = (x, y) => Math.sqrt(x * x + y * y);
export const circle = (cx, cy, r) => (x, y) => len(x - cx, y - cy) - r;
export const rect = (cx, cy, hx, hy, r = 0) => (x, y) => { const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r; return (a > 0 && b > 0 ? len(a, b) : Math.max(a, b)) - r; };
export const line = (ax, ay, bx, by, r, r2 = r) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1; return (x, y) => { const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l)); return len(x - ax - dx * t, y - ay - dy * t) - r - (r2 - r) * t; }; };
export const poly = (P, r = 0) => { const S = new Float64Array(P.flatMap(([ax, ay], i) => { const [bx, by] = P[(i + P.length - 1) % P.length], ex = bx - ax, ey = by - ay; return [ax, ay, ex, ey, 1 / (ex * ex + ey * ey), by]; })); return (x, y) => {
  let d = 1e18, s = 1;
  for (let i = 0; i < S.length; i += 6) {
    const ey = S[i + 3], ex = S[i + 2], wx = x - S[i], wy = y - S[i + 1]; let t = (wx * ex + wy * ey) * S[i + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = wx - ex * t, py = wy - ey * t, q = px * px + py * py;
    if (q < d) d = q; const a = wy >= 0, b = y < S[i + 5], c = ex * wy > ey * wx; if (a ? b && c : !b && !c) s = -s;
  }
  return s * Math.sqrt(d) - r;
}; };
// Joined fields can be thinned out for a small neighbourhood (`near`: middle and radius): a distance changes by at most the way walked, so a part that is
// much further away than the nearest one cannot matter there.
const joined = (F, f, near) => { f.near = (x, y, r) => { const D = F.map((g) => g(x, y)), k = near(D, r), G = F.filter((_, i) => k(D[i], i)).map((g) => (g.near ? g.near(x, y, r) : g)); return f.make(G); }; return f; };
export const any = (...F) => { const make = (G) => (G.length === 1 ? G[0] : (x, y) => { let d = 1e9; for (let i = 0; i < G.length; i++) { const q = G[i](x, y); if (q < d) d = q; } return d; }), f = make(F.length > 1 ? F : [F[0], F[0]]); f.make = make; return joined(F, f, (D, r) => { const m = Math.min(...D) + 2 * r; return (d) => d <= m; }); };
export const all = (...F) => { const make = (G) => (G.length === 1 ? G[0] : (x, y) => { let d = -1e9; for (let i = 0; i < G.length; i++) { const q = G[i](x, y); if (q > d) d = q; } return d; }), f = make(F.length > 1 ? F : [F[0], F[0]]); f.make = make; return joined(F, f, (D, r) => { const m = Math.max(...D) - 2 * r; return (d) => d >= m; }); };
export const not = (f) => { const g = (x, y) => -f(x, y); if (f.near) g.near = (x, y, r) => { const h = f.near(x, y, r); return (a, b) => -h(a, b); }; return g; };
export const cut = (f, ...h) => all(f, ...h.map(not));
/** joined with a fillet of about k */
export const blend = (k, ...F) => { const make = (G) => (G.length === 1 ? G[0] : (x, y) => { let d = G[0](x, y); for (let i = 1; i < G.length; i++) { const q = G[i](x, y), h = k - Math.abs(d - q); d = Math.min(d, q); if (h > 0) d -= h * h / (4 * k); } return d; }), f = make(F.length > 1 ? F : [F[0], F[0]]); f.make = make; return joined(F, f, (D, r) => { const m = Math.min(...D) + 2 * r + k * 1.5; return (d) => d <= m; }); };

/** Outlines of a field, solid on the left. Points on a straight piece are dropped (tol mm). The field is a distance, so a tile of 8 × 8 points is only
 *  worked out where its middle is near an outline (all: everywhere, for fields that jump). */
export function iso(f, x0, y0, x1, y1, step = 2, tol = TOL, everywhere = false) {
  const nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1, v = new Float32Array(nx * ny), next = new Map(), at = new Map(), W = 8, R = W * step * 0.71, near = R + 4;
  for (let tj = 0; tj < ny; tj += W) for (let ti = 0; ti < nx; ti += W) {
    const cx = x0 + (ti + W / 2 - 0.5) * step, cy = y0 + (tj + W / 2 - 0.5) * step, m = everywhere ? 0 : f(cx, cy), far = Math.abs(m) > near, jn = Math.min(ny, tj + W), im = Math.min(nx, ti + W), g = far || everywhere || !f.near ? f : f.near(cx, cy, R);
    for (let j = tj; j < jn; j++) for (let i = ti; i < im; i++) v[j * nx + i] = i === 0 || j === 0 || i === nx - 1 || j === ny - 1 ? 1 : far ? m : g(x0 + i * step, y0 + j * step) || 1e-6;
  }
  const H = (i, j) => (j * nx + i) * 2, V = (i, j) => (j * nx + i) * 2 + 1, put = (e, i, j, k, l) => { if (at.has(e)) return; const a = v[j * nx + i], t = a / (a - v[l * nx + k]); at.set(e, [x0 + (i + (k - i) * t) * step, y0 + (j + (l - j) * t) * step]); };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = v[j * nx + i] < 0, b = v[j * nx + i + 1] < 0, c = v[(j + 1) * nx + i + 1] < 0, d = v[(j + 1) * nx + i] < 0, n = a + b * 2 + c * 4 + d * 8; if (n === 0 || n === 15) continue;
    const B = H(i, j), T = H(i, j + 1), L = V(i, j), R = V(i + 1, j); if (a !== b) put(B, i, j, i + 1, j); if (d !== c) put(T, i, j + 1, i + 1, j + 1); if (a !== d) put(L, i, j, i, j + 1); if (b !== c) put(R, i + 1, j, i + 1, j + 1);
    const s = (p, q) => next.set(p, q);      // from → to with the solid on the left
    if (n === 1) s(B, L); else if (n === 2) s(R, B); else if (n === 3) s(R, L); else if (n === 4) s(T, R); else if (n === 6) s(T, B); else if (n === 7) s(T, L); else if (n === 8) s(L, T); else if (n === 9) s(B, T); else if (n === 11) s(R, T); else if (n === 12) s(L, R); else if (n === 13) s(B, R); else if (n === 14) s(L, B); else if (n === 5) { s(B, R); s(T, L); } else { s(R, T); s(L, B); }
  }
  const out = [];
  while (next.size) { const [e0] = next.keys(), P = []; let e = e0; while (next.has(e)) { P.push(at.get(e)); const q = next.get(e); next.delete(e); e = q; } const s = thin(P, tol); if (s.length > 2) out.push(s); }
  return out;
}
/** Douglas-Peucker on a closed line */
function thin(P, tol) {
  const n = P.length; if (n < 5) return P; const keep = new Uint8Array(n); let far = 0, m = 0; for (let i = 1; i < n; i++) { const d = Math.hypot(P[i][0] - P[0][0], P[i][1] - P[0][1]); if (d > far) { far = d; m = i; } } keep[0] = keep[m] = 1;
  const todo = [[0, m], [m, n]];
  while (todo.length) { const [a, b] = todo.pop(), A = P[a], B = P[b % n], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; let w = tol, k = -1; for (let i = a + 1; i < b; i++) { const d = Math.abs((P[i][0] - A[0]) * dy - (P[i][1] - A[1]) * dx) / l; if (d > w) { w = d; k = i; } } if (k > 0) { keep[k] = 1; todo.push([a, k], [k, b]); } }
  return P.filter((_, i) => keep[i]);
}
export const ring = (r, n = 40, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
export const hole = (r, n = 24, cx = 0, cy = 0) => ring(r, n, cx, cy).reverse();
const area = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return a / 2; };
const inside = (P, [x, y]) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

// ---------------------------------------------------------------- where the next shape goes
const e = new Float64Array(16); let flip = false, ex = [0, 0, 0, 0]; const M = new THREE.Matrix4(), T = new THREE.Matrix4(), v3 = (p) => new THREE.Vector3(...p);
export const frame = (X, Y, Z, O = [0, 0, 0]) => new THREE.Matrix4().makeBasis(v3(X), v3(Y), v3(Z)).setPosition(...O);
export const use = (m) => { M.copy(m); for (let i = 0; i < 16; i++) e[i] = M.elements[i]; flip = M.determinant() < 0; return M; };
/** a frame at p whose axis `a` (0 x, 2 z) looks along dir */
export const look = (p, dir, a = 0, up = [0, 1, 0]) => { const d = v3(dir).normalize(); let u = v3(up); if (Math.abs(u.dot(d)) > 0.95) u = Math.abs(d.x) < 0.9 ? v3([1, 0, 0]) : v3([0, 0, 1]); const s = new THREE.Vector3().crossVectors(d, u).normalize(), t = new THREE.Vector3().crossVectors(s, d); return (a === 0 ? new THREE.Matrix4().makeBasis(d, t, s) : new THREE.Matrix4().makeBasis(t, s, d)).setPosition(...p); };
export const shift = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
export const mul = (...m) => { const r = new THREE.Matrix4(); for (const q of m) r.multiply(q); return r; };
/** how the next shapes move when the engine opens: metres, engine axes, and when they set off (0…1) */
export const move = (x = 0, y = 0, z = 0, w = 0) => { ex = [x, y, z, w]; };
export const count = { parts: 0 };
/** fineness: facets round turned parts (of what the drawings ask for), and how far an outline may stray from its field (mm) */
let FINE = 0.68, TOL = 0.38; export const detail = (lite) => { FINE = lite ? 0.52 : 0.68; TOL = lite ? 0.55 : 0.38; };

const half = THREE.DataUtils.toHalfFloat;
export class Bin {
  constructor({ uv = 0, move: mv = false } = {}) { this.uv = uv; this.mv = mv; this.v = this.c = 0; this.P = new Float32Array(3 * 2048); this.N = new Int8Array(4 * 2048); this.I = new Uint32Array(3 * 4096); if (uv) this.U = new Uint16Array(2 * 2048); if (mv) this.X = new Uint16Array(4 * 2048); }
  grow() { const f = (a) => { const b = new a.constructor(a.length * 2); b.set(a); return b; }; this.P = f(this.P); this.N = f(this.N); if (this.uv) this.U = f(this.U); if (this.mv) this.X = f(this.X); }
  vert(x, y, z, a, b, c) {
    const i = this.v++; if (i * 3 + 3 > this.P.length) this.grow();
    const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; this.P[i * 3] = X * 0.001; this.P[i * 3 + 1] = Y * 0.001; this.P[i * 3 + 2] = Z * 0.001;
    let p = e[0] * a + e[4] * b + e[8] * c, q = e[1] * a + e[5] * b + e[9] * c, r = e[2] * a + e[6] * b + e[10] * c; const l = 127 / (Math.hypot(p, q, r) || 1); this.N[i * 4] = Math.round(p *= l); this.N[i * 4 + 1] = Math.round(q *= l); this.N[i * 4 + 2] = Math.round(r *= l);
    if (this.uv) { p = Math.abs(p); q = Math.abs(q); r = Math.abs(r); const k = 1 / this.uv; this.U[i * 2] = half((p > q && p > r ? Z : X) * k); this.U[i * 2 + 1] = half((q > p && q > r ? Z : Y) * k); }
    if (this.mv) { const s = this.last === ex ? this.half : (this.last = ex, this.half = ex.map(half)); this.X.set(s, i * 4); }
    return i;
  }
  tri(a, b, c) { if (this.c + 3 > this.I.length) { const n = new Uint32Array(this.I.length * 2); n.set(this.I); this.I = n; } this.I[this.c++] = a; this.I[this.c++] = flip ? c : b; this.I[this.c++] = flip ? b : c; }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.v; g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 4), 4, true));
    if (this.uv) g.setAttribute('uv', new THREE.Float16BufferAttribute(this.U.slice(0, n * 2), 2)); if (this.mv) g.setAttribute('exDir', new THREE.Float16BufferAttribute(this.X.slice(0, n * 4), 4));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.I.subarray(0, this.c)) : this.I.slice(0, this.c), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); this.P = this.N = this.I = this.U = this.X = null; return g;
  }
}

// ---------------------------------------------------------------- solids
/** Profile [along, out] → rows with normals; corners sharper than `crease` get two rows. A shared row leans to the longer face, so a fillet does not bend the light on the journal beside it. */
function rows(P, crease) {
  const R = [], B = []; let last = null;
  for (let k = 0; k + 1 < P.length; k++) {
    const da = P[k + 1][0] - P[k][0], dr = P[k + 1][1] - P[k][1], l = Math.hypot(da, dr); if (l < 1e-7) continue; const n = [-dr / l, da / l]; let s;
    if (last && last.n[0] * n[0] + last.n[1] * n[1] > crease) { const q = R[last.i], a = last.n[0] * last.l + n[0] * l, c = last.n[1] * last.l + n[1] * l, m = Math.hypot(a, c); q[2] = a / m; q[3] = c / m; s = last.i; } else s = R.push([P[k][0], P[k][1], n[0], n[1]]) - 1;
    const t = R.push([P[k + 1][0], P[k + 1][1], n[0], n[1]]) - 1; B.push([s, t]); last = { n, i: t, l };
  }
  return { R, B };
}
/** Turned round the x axis; P = [x, r] with the solid below the line when x grows. a0…a1: only part of the turn */
export function lathe(b, P, n = 32, { crease = 0.75, a0 = 0, a1 = 2 * Math.PI, flat = false } = {}) {
  count.parts++; if (!flat && n > 10) n = Math.max(10, Math.round(n * FINE)); const { R, B } = rows(P, crease), base = b.v, w = flat ? 2 * n : n + 1;
  for (const [x, r, nx, nr] of R) for (let j = 0; j < w; j++) { const k = flat ? (j + 1) >> 1 : j, a = a0 + (a1 - a0) * k / n, m = flat ? a0 + (a1 - a0) * ((j >> 1) + 0.5) / n : a; b.vert(x, r * Math.cos(a), r * Math.sin(a), nx, nr * Math.cos(m), nr * Math.sin(m)); }
  for (const [s, t] of B) for (let j = 0; j < n; j++) { const p = flat ? j * 2 : j, A = base + s * w + p, C = base + t * w + p; if (R[s][1] > 1e-6) b.tri(A, A + 1, C); if (R[t][1] > 1e-6) b.tri(A + 1, C + 1, C); }
}
/** Outlines carried along z. L = [z, moved in, …]; caps: buffers for the two ends (or null) */
export function stack(b, loops, L, { cap0 = b, cap1 = b, crease = 0.8 } = {}) {
  count.parts++; const { R, B } = rows(L.map(([z, d]) => [z, -d]), crease), ends = [[], []];
  for (const P of loops) {
    const n = P.length, N = P.map((p, i) => { const q = P[(i + 1) % n], x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l, l]; }), col = [], seg = [];
    const first = []; for (let i = 0; i < n; i++) { const u = N[(i + n - 1) % n], w = N[i], d = u[0] * w[0] + u[1] * w[1], k = 1 / Math.max(0.35, 1 + d), mx = (u[0] + w[0]) * k, my = (u[1] + w[1]) * k; if (d > 0.72) { const p = u[0] * u[2] + w[0] * w[2], q = u[1] * u[2] + w[1] * w[2], l = Math.hypot(p, q); first.push([col.push([P[i][0], P[i][1], p / l, q / l, mx, my]) - 1, 0]); } else { col.push([P[i][0], P[i][1], u[0], u[1], mx, my]); first.push([col.push([P[i][0], P[i][1], w[0], w[1], mx, my]) - 2, 1]); } }
    for (let i = 0; i < n; i++) { const q = first[(i + 1) % n]; seg.push([first[i][0] + first[i][1], q[0]]); }
    const base = b.v, w = col.length; for (const [z, o, nz, no] of R) for (const [x, y, nx, ny, mx, my] of col) b.vert(x + mx * o, y + my * o, z, nx * no, ny * no, nz);
    for (const [s, t] of B) for (const [i, j] of seg) b.quad(base + s * w + i, base + s * w + j, base + t * w + j, base + t * w + i);
    const end = (d) => first.map(([k]) => [col[k][0] - col[k][4] * d, col[k][1] - col[k][5] * d]); if (cap0) ends[0].push(end(L[0][1])); if (cap1) ends[1].push(end(L[L.length - 1][1]));
  }
  if (cap0) lid(cap0, ends[0], L[0][0], -1, loops); if (cap1) lid(cap1, ends[1], L[L.length - 1][0], 1, loops);
}
const faces = new WeakMap();
/** Flat face with holes at height z, looking along ± z. Its triangles are worked out once per set of outlines (`key`): both ends, both banks and every copy share them. */
export function lid(b, loops, z, s, key = loops) {
  let F = faces.get(key);
  if (!F) {
    F = []; const outer = [], holes = []; loops.forEach((P, i) => (area(P) > 0 ? outer : holes).push(i)); const V = (i) => loops[i].map(([x, y]) => new THREE.Vector2(x, y));
    for (const o of outer) {
      const H = holes.filter((h) => outer.length === 1 || inside(loops[o], loops[h][0])), id = [o, ...H], A = id.flatMap((i) => loops[i]), T = THREE.ShapeUtils.triangulateShape(V(o), H.map(V)), I = [];
      for (const [i, j, k] of T) { const w = (A[j][0] - A[i][0]) * (A[k][1] - A[i][1]) - (A[j][1] - A[i][1]) * (A[k][0] - A[i][0]); if (w > 0) I.push(i, j, k); else if (w < 0) I.push(i, k, j); }
      F.push([id, I]);
    }
    faces.set(key, F);
  }
  for (const [id, I] of F) {
    const base = b.v; for (const i of id) for (const [x, y] of loops[i]) b.vert(x, y, z, 0, 0, s);
    for (let i = 0; i < I.length; i += 3) if (s > 0) b.tri(base + I[i], base + I[i + 1], base + I[i + 2]); else b.tri(base + I[i], base + I[i + 2], base + I[i + 1]);
  }
}
/** plate from z0 to z1, edges broken by c (c0, c1: other values for the two ends) */
export const plate = (b, loops, z0, z1, c = 0.6, { c0 = c, c1 = c, ...o } = {}) => stack(b, loops, [...(c0 ? [[z0, c0], [z0 + c0, 0]] : [[z0, 0]]), ...(c1 ? [[z1 - c1, 0], [z1, c1]] : [[z1, 0]])], o);
/** box by its middle and half sizes, edges rounded by r along z and chamfered at the ends */
export const block = (b, x, y, z, hx, hy, hz, r = 2, c = 1, n = 3) => { const P = [], q = Math.min(r, hx, hy); for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= (q > 0 ? n : 0); k++) { const a = (a0 + (q > 0 ? k / n : 0)) * Math.PI / 2; P.push([x + sx * (hx - q) + q * Math.cos(a), y + sy * (hy - q) + q * Math.sin(a)]); } stack(b, [P], [[z - hz, c], [z - hz + c, 0], [z + hz - c, 0], [z + hz, c]]); };

/** Pipe along points; r a number or a function of the way 0…1. smooth: a curve through them, otherwise the points as they are */
export function sweep(b, pts, r, n = 14, { step = 6, smooth = true, ends = true, closed = false } = {}) {
  count.parts++; let P = pts.map(v3), k = P.length - 1;
  if (smooth) { const c = new THREE.CatmullRomCurve3(P, closed, 'centripetal'); k = Math.max(4, Math.ceil(c.getLength() / step)); P = c.getSpacedPoints(k); }
  const R = typeof r === 'function' ? r : () => r, w = n + 1, base = b.v, t = new THREE.Vector3(), nn = new THREE.Vector3(), bb = new THREE.Vector3(), prev = new THREE.Vector3(); let len = 0; const S = [0]; for (let i = 1; i <= k; i++) S.push(len += P[i].distanceTo(P[i - 1]));
  for (let i = 0; i <= k; i++) {
    t.subVectors(P[Math.min(k, i + 1)], P[Math.max(0, i - 1)]).normalize();
    if (!i) { nn.set(0, 1, 0); if (Math.abs(t.y) > 0.9) nn.set(1, 0, 0); } else nn.copy(prev); nn.addScaledVector(t, -nn.dot(t)).normalize(); prev.copy(nn); bb.crossVectors(t, nn); const q = R(S[i] / len), d = i ? (q - R(S[i - 1] / len)) / (S[i] - S[i - 1]) : 0;
    for (let j = 0; j < w; j++) { const a = j / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), x = nn.x * c + bb.x * s, y = nn.y * c + bb.y * s, z = nn.z * c + bb.z * s; b.vert(P[i].x + x * q, P[i].y + y * q, P[i].z + z * q, x - t.x * d, y - t.y * d, z - t.z * d); }
    if (i) for (let j = 0; j < n; j++) { const A = base + (i - 1) * w + j, C = A + w; b.quad(A, A + 1, C + 1, C); }
  }
  if (ends) for (const [i, s] of [[0, -1], [k, 1]]) { t.subVectors(P[Math.min(k, i + 1)], P[Math.max(0, i - 1)]).normalize(); const m = b.vert(P[i].x, P[i].y, P[i].z, t.x * s, t.y * s, t.z * s), f = b.v; for (let j = 0; j < w; j++) { const q = (base + i * w + j) * 3; b.v++; if ((b.v) * 3 > b.P.length) b.grow(); for (let a = 0; a < 3; a++) b.P[(f + j) * 3 + a] = b.P[q + a]; for (let a = 0; a < 4; a++) b.N[(f + j) * 4 + a] = b.N[m * 4 + a]; if (b.uv) for (let a = 0; a < 2; a++) b.U[(f + j) * 2 + a] = b.U[(base + i * w + j) * 2 + a]; if (b.mv) for (let a = 0; a < 4; a++) b.X[(f + j) * 4 + a] = b.X[m * 4 + a]; } for (let j = 0; j < n; j++) if (s > 0) b.tri(m, f + j, f + j + 1); else b.tri(m, f + j + 1, f + j); }
}
/** Surface from a function of two numbers 0…1; seen from the side where u × v points. closeU: the last column meets the first */
export function skin(b, f, nu, nv, { closeU = false } = {}) {
  count.parts++; const base = b.v, w = nv + 1, G = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) G.push(f(i / nu, j / nv));
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const a = G[(i ? i - 1 : closeU ? nu - 1 : 0) * w + j], c = G[(i < nu ? i + 1 : closeU ? 1 : nu) * w + j], d = G[i * w + Math.max(0, j - 1)], e2 = G[i * w + Math.min(nv, j + 1)], p = G[i * w + j], x = c[0] - a[0], y = c[1] - a[1], z = c[2] - a[2], u = e2[0] - d[0], v = e2[1] - d[1], q = e2[2] - d[2];
    b.vert(p[0], p[1], p[2], y * q - z * v, z * u - x * q, x * v - y * u);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * w + j; b.quad(a, a + w, a + w + 1, a + 1); }
}
/** Hexagon bolt with flange, head at the origin, shank along −x (local). r: thread radius, l: length */
export function bolt(b, m, r, l, { washer = 1.9, hex = 1.45, thread = false } = {}) {
  use(m); const was = count.parts, R = r * hex * 1.1547, h = r * 1.35, f = r * 0.35, n = r > 4.5 ? 16 : 9;
  lathe(b, r > 4.5 ? [[0, 0], [0, r * washer], [f, r * washer * 0.95], [f + 0.2, R * 0.9]] : [[0, 0], [0, r * washer], [f + 0.2, R * 0.9]], n); lathe(b, [[f, R], [f + h * 0.86, R], [f + h, R * 0.86], [f + h, 0]], 6, { flat: true });
  if (l) { const P = [[-l, 0], [-l, r * 0.8]]; if (thread) { const p = Math.max(3.6, r * 0.7), t = Math.min(l * 0.4, r * 3.3); for (let x = -l + p; x < -l + t; x += p) P.push([x - p / 2, r], [x, r * 0.84]); P.push([-l + t + 1, r * 0.96]); } else P[1][1] = r; P.push([0, r * (thread ? 0.96 : 1)]); lathe(b, P, thread ? 7 : 6, { crease: 0.9 }); }
  count.parts = was + 1;
}
/** Helical gear round x between x0 and x1; tooth: at rest one tooth's middle at this angle. helix: teeth lean by this many mm (at the pitch line) over the width */
export function gear(b, n, rp, x0, x1, { tooth = 0, helix = 0, bore = 0, face = b, slices = 2, add = 0.92, ded = 1.15, plain = false } = {}) {
  count.parts++; const p = 2 * Math.PI / n, m = 2 * rp / n, ra = rp + m * add, rf = rp - m * ded, k = [[-0.30, rf], [-0.238, rp], [-0.12, ra], [0.12, ra], [0.238, rp], [0.30, rf]].filter((_, i) => !plain || i % 3 !== 1);      // tooth a little thinner than its gap: backlash
  for (let s = 0; s < slices; s++) {
    for (let i = 0; i < n; i++) for (let q = 0; q < k.length; q++) {
      const A = k[q], B = q + 1 < k.length ? k[q + 1] : [0.7, rf], g = (c, t) => { const a = tooth + (i + c[0]) * p + helix * t / rp, x = x0 + (x1 - x0) * t; return [x, c[1] * Math.cos(a), c[1] * Math.sin(a), a]; }, t0 = s / slices, t1 = (s + 1) / slices, P = [g(A, t0), g(B, t0), g(B, t1), g(A, t1)];
      const ny = P[1][2] - P[0][2], nz = -(P[1][1] - P[0][1]), id = P.map((c) => b.vert(c[0], c[1], c[2], 0, ny, nz)); b.quad(id[0], id[1], id[2], id[3]);
    }
  }
  const nk = k.length; for (const [x, t, s] of [[x0, 0, -1], [x1, 1, 1]]) {      // end faces: a fan over each tooth, a ring from the teeth's feet to the bore
    const base = face.v, w = nk + 2, quad = (a, b2, c, d) => { if (s > 0) face.quad(a, b2, c, d); else face.quad(a, d, c, b2); };
    for (let i = 0; i < n; i++) { const at = (c, r) => { const a = tooth + (i + c) * p + helix * t / rp; face.vert(x, r * Math.cos(a), r * Math.sin(a), s, 0, 0); }; for (const c of k) at(c[0], c[1]); at(k[0][0], bore || 0.01); at(k[nk - 1][0], bore || 0.01); }
    for (let i = 0; i < n; i++) { const A = base + i * w, B = base + ((i + 1) % n) * w; for (let q = 1; q + 1 < nk; q++) if (s > 0) face.tri(A, A + q, A + q + 1); else face.tri(A, A + q + 1, A + q); quad(A, A + nk - 1, A + nk + 1, A + nk); quad(A + nk - 1, B, B + nk, A + nk + 1); }
  }
}
/** Coil spring along x from 0 to h, closed ends; r0 → r1 radius, w wire */
export function spring(b, h, r0, r1, w, turns, n = 5, per = 13) {
  const k = Math.round(turns * per), P = []; for (let i = 0; i <= k; i++) { const t = i / k, q = t * turns, e1 = Math.min(1, q), e2 = Math.min(1, turns - q), z = q < 1 ? 0.5 * q * q : q > turns - 1 ? turns - 1 - 0.5 * e2 * e2 : q - 0.5, a = q * 2 * Math.PI, r = r0 + (r1 - r0) * Math.max(0, (t - 0.35) / 0.65); P.push([w / 2 + (h - w) * z / (turns - 1), r * Math.cos(a), r * Math.sin(a), e1]); }
  sweep(b, P, w / 2, n, { smooth: false });
}
