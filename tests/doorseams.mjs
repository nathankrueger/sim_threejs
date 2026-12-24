// The seams of the truck's door panels, by numbers (tests/doorseams.test.mjs). Everything happens in plain node: the panels are built with a stand-in for the canvas, taken
// apart into triangles in panel coordinates (x forward from the hinge, y height, n inboard), crossed with each other and looked at from eleven directions in small pictures
// that hold the nearest triangle of every pixel.
import * as THREE from 'three';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : /^create(Linear|Radial)Gradient$/.test(k) ? () => ({ addColorStop() {} }) : /ImageData$/.test(k) ? (a, b, w, h) => ({ data: new Uint8ClampedArray(4 * (w || a) * (h || b)) }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
globalThis.ImageData ??= class { constructor(d, w, h) { this.data = d; this.width = w; this.height = h; } };
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx, addEventListener() {} }), createElementNS: () => ({ style: {}, addEventListener() {} }) }; globalThis.window ??= globalThis; globalThis.location ??= { search: '' };

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** triangles of a door's panel: corners, normal toward the visible side, and w = cosine of the largest angle between that normal and those of its corners */
export function trianglesOf({ buildDoorPanel, SHELL }, D, key) {
  const front = key[0] === 'f', d = { front, side: key[1] === 'r' ? 1 : -1, x1: (front ? D.frontDoor : D.rearDoor)[1], x0: (front ? D.frontDoor : D.rearDoor)[0], inner: new THREE.Group(), upper: new THREE.Group() }; buildDoorPanel(key, d); d.inner.updateMatrixWorld(true);
  const T = [], names = [], twoSided = [], v = new THREE.Vector3(), M = new THREE.Matrix3();
  d.trim.traverse((o) => { if (!o.isMesh || o.material.transparent) return; const g = o.geometry, p = g.attributes.position, q = g.attributes.normal, ix = g.index, id = names.push(o.name) - 1; twoSided.push(o.material.side === THREE.DoubleSide); M.getNormalMatrix(o.matrixWorld);
    const P = [], N = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P.push([v.x, v.y, -v.z - SHELL]); v.fromBufferAttribute(q, i).applyMatrix3(M).normalize(); N.push([v.x, v.y, -v.z]); }
    for (let t = 0, n = ix ? ix.count : p.count; t < n; t += 3) { const [i, j, k] = [0, 1, 2].map((s) => (ix ? ix.getX(t + s) : t + s)), a = P[i], b = P[j], c = P[k], u = b.map((s, e) => s - a[e]), w = c.map((s, e) => s - a[e]), m = [-(u[1] * w[2] - u[2] * w[1]), -(u[2] * w[0] - u[0] * w[2]), -(u[0] * w[1] - u[1] * w[0])], l = Math.hypot(...m); if (l < 1e-12) continue; const f = m.map((s) => s / l); T.push({ id, a, b, c, n: f, d: dot(f, a), w: Math.min(dot(N[i], f), dot(N[j], f), dot(N[k], f)) }); } });
  return { T, names, twoSided };
}
const VIEWS = [[0, 0], [45, 0], [-45, 0], [0, 40], [0, -40], [35, 30], [-35, 30], [35, -30], [-35, -30], [65, 5], [-65, 5]].map(([a, b]) => { const r = Math.PI / 180; return [Math.sin(a * r) * Math.cos(b * r), -Math.sin(b * r), -Math.cos(a * r) * Math.cos(b * r)]; });
function picture(T, F, px, box) {
  const h = Math.hypot(F[0], F[2]), R = [-F[2] / h, 0, F[0] / h], U = [-R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1]]; if (U[1] < 0) for (let i = 0; i < 3; i++) U[i] *= -1; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const x of box[0]) for (const y of box[1]) for (const n of box[2]) { const p = [x, y, n], u = dot(p, R), v = dot(p, U); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const W = Math.ceil((u1 - u0) / px), H = Math.ceil((v1 - v0) / px), Z = new Float32Array(W * H).fill(1e9), I = new Int32Array(W * H).fill(-1);
  T.forEach((t, k) => { const ax = (dot(t.a, R) - u0) / px, ay = (dot(t.a, U) - v0) / px, bx = (dot(t.b, R) - u0) / px, by = (dot(t.b, U) - v0) / px, cx = (dot(t.c, R) - u0) / px, cy = (dot(t.c, U) - v0) / px, S = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(S) < 1e-9) return; const za = dot(t.a, F), zb = dot(t.b, F) - za, zc = dot(t.c, F) - za;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + 0.5 - ax, Y = y + 0.5 - ay, p = (X * (cy - ay) - (cx - ax) * Y) / S, q = ((bx - ax) * Y - X * (by - ay)) / S; if (p < -1e-7 || q < -1e-7 || p + q > 1.0000001) continue; const z = za + zb * p + zc * q, o = y * W + x; if (z < Z[o]) { Z[o] = z; I[o] = k; } } });
  return { W, H, Z, I, F, find: (p) => { const x = Math.floor((dot(p, R) - u0) / px), y = Math.floor((dot(p, U) - v0) / px); return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; }, place: (o) => { const u = u0 + ((o % W) + 0.5) * px, v = v0 + (Math.floor(o / W) + 0.5) * px, z = Z[o]; return [0, 1, 2].map((i) => R[i] * u + U[i] * v + F[i] * z); } };
}
/** where triangles of different parts cross: middle and length of each piece, and the angle between the two surfaces in degrees */
function crossings(T, cell = 0.006) {
  const G = new Map(), out = [], seen = new Set(), cut = (t, s) => { const P = [t.a, t.b, t.c], d = P.map((p) => dot(s.n, p) - s.d), o = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] > 0 !== d[j] > 0) { const f = d[i] / (d[i] - d[j]); o.push(P[i].map((v, k) => v + (P[j][k] - v) * f)); } } return o.length === 2 ? o : null; };
  T.forEach((t, m) => { const lo = [0, 1, 2].map((i) => Math.floor(Math.min(t.a[i], t.b[i], t.c[i]) / cell)), hi = [0, 1, 2].map((i) => Math.floor(Math.max(t.a[i], t.b[i], t.c[i]) / cell)), big = (hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > 30; for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) { if (big && Math.abs(dot(t.n, [(i + 0.5) * cell, (j + 0.5) * cell, (k + 0.5) * cell]) - t.d) > cell * 0.87) continue; const q = (i + 512) * 1048576 + (j + 512) * 1024 + k + 512; let L = G.get(q); if (!L) G.set(q, L = []); L.push(m); } });
  for (const L of G.values()) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = T[L[i]], B = T[L[j]]; if (A.id === B.id) continue; const k = Math.min(L[i], L[j]) * 1e6 + Math.max(L[i], L[j]); if (seen.has(k)) continue; seen.add(k); const s = cut(A, B), r = s && cut(B, A); if (!r) continue;
    const e = s[1].map((v, q) => v - s[0][q]), l = Math.hypot(...e); if (l < 1e-9) continue; const u = e.map((v) => v / l), f = (p) => dot(p, u) - dot(s[0], u), b0 = Math.min(f(r[0]), f(r[1])), b1 = Math.max(f(r[0]), f(r[1])), lo = Math.max(0, b0), hi = Math.min(l, b1); if (hi - lo > 1e-7) out.push({ at: s[0].map((v, q) => v + u[q] * (lo + hi) / 2), len: hi - lo, turn: Math.acos(Math.min(1, Math.abs(dot(A.n, B.n)))) * 180 / Math.PI, a: L[i], b: L[j] }); }
  return out;
}
/**
 * mm of visible lines where two parts cross at less than 25 degrees (`flat`), mm2 of one-sided skins seen from behind (`open`), of triangles whose corners look more than
 * 38 degrees away from them (`bent`), of the door's paint seen inside the panel's outline (`paint`) and ahead of or under it in its lower front quarter, straight on (`bare`);
 * and `chips`, pieces under 25 mm2 of a part that stick out of another one's surface.
 */
export function study(code, D, key, px = 0.0007) {
  const { T, names, twoSided } = trianglesOf(code, D, key), R = { triangles: T.length, flat: {}, open: {}, bent: {}, chips: {}, paint: 0, bare: 0, where: {} }, mm2 = px * px * 1e6, box = [[1e9, -1e9], [1e9, -1e9], [1e9, -1e9]], note = (k, p) => (R.where[k] ||= []).push(p.map((v) => v.toFixed(3)).join(' ')), x0 = key[0] === 'f' ? -1.055 : -0.955;
  for (const t of T) for (const p of [t.a, t.b, t.c]) p.forEach((v, i) => { box[i][0] = Math.min(box[i][0], v); box[i][1] = Math.max(box[i][1], v); });
  const pics = VIEWS.map((d) => picture(T, d, px, box));
  for (const c of crossings(T)) { if (c.turn > 25) continue; const ids = [T[c.a].id, T[c.b].id]; if (!pics.some((P) => { const o = P.find(c.at); return o >= 0 && P.I[o] >= 0 && ids.includes(T[P.I[o]].id) && Math.abs(P.Z[o] - dot(c.at, P.F)) < 0.0004; })) continue; const k = ids.map((i) => names[i]).sort().join(' x '); R.flat[k] = (R.flat[k] || 0) + c.len * 1000; note(k, c.at); }
  pics.forEach((P, view) => {
    const { W, H, I, Z, F } = P, done = new Uint8Array(W * H), stack = [];
    for (let o = 0; o < W * H; o++) { if (I[o] < 0) continue; const t = T[I[o]], name = names[t.id]; if (t.w < 0.788) R.bent[name] = (R.bent[name] || 0) + mm2; if (name === 'doorInnerShell') { const [x, y] = P.place(o); if (x > x0 && x < -0.115 && y > 0.665 && y < 1.32) { R.paint += mm2; if (Math.random() < 0.02) note('paint', P.place(o)); } if (!view && x > -0.45 && y < 0.80) R.bare += mm2; } else if (!twoSided[t.id] && dot(t.n, F) > 0.02) R.open[name] = (R.open[name] || 0) + mm2; }
    for (let o = 0; o < W * H; o++) { if (I[o] < 0 || done[o]) continue; const id = T[I[o]].id; let n = 0, rim = 0, touch = 0; done[o] = 1; stack.push(o); while (stack.length) { const q = stack.pop(), x = q % W; n++; for (const r of [x + 1 < W ? q + 1 : -1, x ? q - 1 : -1, q + W, q - W]) { if (r < 0 || r >= W * H) continue; if (I[r] >= 0 && T[I[r]].id === id && Math.abs(Z[r] - Z[q]) < 0.004) { if (!done[r]) { done[r] = 1; stack.push(r); } } else { rim++; if (I[r] >= 0 && Math.abs(Z[r] - Z[q]) < 0.0012) touch++; } } } if (n > 2 && n * mm2 < 25 && touch > rim * 0.4) { R.chips[names[id]] = (R.chips[names[id]] || 0) + 1; note('chip of ' + names[id], P.place(o)); } }
  });
  return R;
}
