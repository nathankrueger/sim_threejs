// Who can see it? Rays from every place where a visitor can stand, sit or lie, and from the outside view that turns round the rig, to a part.
import { CAMPER as C, TRUCK as K } from '../../src/layout.js';
import { Tree, firstHit } from './core.mjs';

/** places to look from: [name, x, y, z] in the rig's frame */
export function places() {
  const out = [], ring = (what, d, ys) => { const x0 = -2.45 - d, x1 = 5.45 + d, z = 1.30 + d; for (const y of ys) { for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.ceil((x1 - x0) / 0.8)) out.push([what, x, y, z], [what, x, y, -z]); for (const q of [-0.9, -0.3, 0.3, 0.9]) out.push([what, x0, y, q], [what, x1, y, q]); } };
  ring('outside, kneeling', 0.7, [0.45]); ring('outside, close', 0.55, [1.15, 1.65]); ring('outside', 1.8, [1.65]); ring('outside view from above', 2.5, [4.4, 6.0]);
  const F = C.floorY; for (const [x, z] of [[-1.85, 0.12], [-1.5, 0.12], [-1.1, 0.10], [-0.7, 0.08], [-0.3, 0.08], [0.1, 0.08], [0.5, 0.05], [0.9, 0.0], [1.15, 0.0]]) for (const y of [0.35, 0.95, 1.35, 1.62]) out.push(['camper aisle', x, F + y, z]);
  for (const [x, z] of [[-1.35, -0.55], [-1.10, -0.50], [-1.60, -0.60]]) for (const y of [0.5, 1.0, 1.55]) out.push(['bath', x, F + y, z]);
  for (const [x, z] of [[-0.35, -0.75], [0.0, -0.7], [0.45, -0.7], [0.75, -0.75]]) for (const y of [1.0, 1.25]) out.push(['dinette', x, F + y, z]);
  for (const x of [1.45, 1.9, 2.4]) for (const z of [-0.7, 0, 0.7]) for (const y of [0.35, 0.6]) out.push(['bed', x, C.bedPlatformY + 0.15 + y, z]);
  for (const z of [-0.45, 0, 0.45]) for (const x of [2.62, 1.95]) for (const y of [1.62, 1.35]) out.push([x > 2 ? 'cab, front seats' : 'cab, rear bench', x, y, z]);
  void K; return out;
}

/** fixed: islands that never move · R: the Rig they come from */
export class Eyes {
  constructor(R, fixed) { this.R = R; this.S = this._all(fixed); this.M = null; this.at = places(); this.near = new Map(); }
  /** parts of glass, gauze and the like do not hide what is behind them */
  _all(list) { const see = list.filter((a) => { const m = this.R.D.meshes[a.mesh].mat; return !m.transparent && !m.transmission; }); let n = 0; for (const a of see) n += a.n; const P = new Float32Array(n * 9), side = new Uint8Array(n), who = new Int32Array(n); let k = 0; see.forEach((a) => { P.set(a.P.subarray(a.from * 9, (a.from + a.n) * 9), k * 9); const s = this.R.D.meshes[a.mesh].mat.side; side.fill(s, k, k + a.n); who.fill(a.mesh * 1024 + Math.min(1023, a.k), k, k + a.n); k += a.n; }); return { T: new Tree(P, 0, n), side, who }; }
  moving(list) { this.M = list.length ? this._all(list) : null; }
  clear(o, p, eps = 0.0015) { const d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], L = Math.hypot(...d); d[0] /= L; d[1] /= L; d[2] /= L; for (const q of [this.M, this.S]) if (q && firstHit(q.T, o, d, 0.01, L - eps, (t, front) => { const s = q.side[t / 9]; return s === 2 || (s === 0) === front; })) return false; return true; }
  /** a few points on a group's surface, spread by area */
  points(group, n = 24) { const W = [], tri = []; let sum = 0; for (const a of group) for (let t = a.from; t < a.from + a.n; t++) { const P = a.P, o = t * 9, ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2], N = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], A = Math.hypot(...N) / 2; sum += A; W.push(sum); tri.push([P, o, N, this.R.D.meshes[a.mesh].mat.side]); }
    const out = []; let i = 0; for (let k = 0; k < n; k++) { const w = (k + 0.5) / n * sum; while (i < W.length - 1 && W[i] < w) i++; const [P, o, N, side] = tri[i], u = [0.33, 0.6, 0.2][k % 3], v = [0.33, 0.2, 0.2][k % 3], q = 1 - u - v, L = Math.hypot(...N) || 1; out.push({ p: [0, 1, 2].map((j) => P[o + j] * q + P[o + 3 + j] * u + P[o + 6 + j] * v), N: N.map((x) => x / L), side }); } return { pts: out, area: sum }; }
  /** { seen: how much of it shows at best (0..1), from, eye, at, d } */
  look(group, n = 24) {
    const { pts, area } = this.points(group, n), mid = [0, 1, 2].map((q) => pts.reduce((s, e) => s + e.p[q], 0) / pts.length); let best = null;
    for (const [what, x, y, z] of this.at) { const o = [x, y, z], D = Math.hypot(x - mid[0], y - mid[1], z - mid[2]); if (D > 7) continue; let k = 0; for (const { p, N, side } of pts) { const f = (x - p[0]) * N[0] + (y - p[1]) * N[1] + (z - p[2]) * N[2]; if ((side === 0 && f <= 0) || (side === 1 && f >= 0)) continue; if (this.clear(o, [p[0] + N[0] * Math.sign(f) * 0.0004, p[1] + N[1] * Math.sign(f) * 0.0004, p[2] + N[2] * Math.sign(f) * 0.0004])) k++; } if (!k) continue;
      const v = k / pts.length * area / Math.max(0.35, D) ** 2; if (!best || v > best.v) best = { v, seen: k / pts.length, from: what, eye: o.map((q) => +q.toFixed(2)), at: mid.map((q) => +q.toFixed(3)), d: +D.toFixed(2) }; } return best; }
  /** the same for a line where two parts meet, given by points on it: how many of them show, from where most. alone: something with a door before it counts as seen with the door shut only */
  line(X, whole = true) {
    if (!X.length) return null; const n = 16, pts = Array.from({ length: Math.min(n, X.length) }, (_, i) => X[Math.floor(i * X.length / Math.min(n, X.length))]), mid = [0, 1, 2].map((q) => pts.reduce((s, p) => s + p[q], 0) / pts.length), size = Math.max(0.004, Math.hypot(...[0, 1, 2].map((q) => Math.max(...X.map((p) => p[q])) - Math.min(...X.map((p) => p[q]))))); let best = null; const M = this.M; if (!whole) this.M = null;
    for (const [what, x, y, z] of this.at) { const o = [x, y, z], D = Math.hypot(x - mid[0], y - mid[1], z - mid[2]); if (D > 7) continue; let k = 0; for (const p of pts) if (this.clear(o, p, 0.004)) k++; if (!k) continue; const v = k / pts.length * size / Math.max(0.35, D); if (!best || v > best.v) best = { v, seen: k / pts.length, from: what, eye: o.map((q) => +q.toFixed(2)), at: mid.map((q) => +q.toFixed(3)), d: +D.toFixed(2) }; } this.M = M; return best;
  }
  /** which moving meshes (doors, lids) stand between an eye and the points: to be left out of a picture */
  doors(M, eye, pts, own) { const out = new Set(), q = this._all(M), skip = (t, front) => { const s = q.side[t / 9]; return s === 2 || (s === 0) === front; }; for (const p of pts) { const d = [0, 1, 2].map((k) => p[k] - eye[k]), L = Math.hypot(...d); d.forEach((_, k) => { d[k] /= L; }); let t = 0.01; for (let n = 0; n < 40; n++) { const h = firstHit(q.T, eye, d, t, L - 0.0015, skip); if (!h) break; const m = Math.floor(q.who[h.tri / 9] / 1024); if (!own.has(m)) out.add(m); t = h.t + 1e-5; } } return [...out]; }
}
