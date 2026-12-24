// The rig of a dump (dump.mjs) as islands of triangles in the rig's frame, and which of them hang together (scripts/touch.mjs, tests/touch.test.mjs).
import { islandsOf, Tree, treeDist, TOL } from './core.mjs';

/** what is no thing: only light, a click area, something without a surface */
const unreal = (m) => !m.mat.visible || m.mat.add || (m.mat.transparent && m.mat.opacity < 0.02);
/** is a point of the rig inside an opening cut into the shell while drawing? (exterior/util.js, pointInCut) */
const inCut = (cuts, x, y, z) => { for (const c of cuts) { const d = [Math.abs(x - c.center[0]), Math.abs(y - c.center[1]), Math.abs(z - c.center[2])]; if (d[0] >= c.half[0] || d[1] >= c.half[1] || d[2] >= c.half[2]) continue; const [i, j] = [[1, 2], [0, 2], [0, 1]][c.axis], u = d[i] - (c.half[i] - c.r), v = d[j] - (c.half[j] - c.r); if (Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - c.r < 0) return true; } return false; };

const turned = (ix) => { const o = ix.slice(); for (let i = 0; i < o.length; i += 3) { o[i + 1] = ix[i + 2]; o[i + 2] = ix[i + 1]; } return o; };
/** triangles of one mesh in the rig's frame, sorted by island: { P, runs: [[first, count] …] } */
function placed(geo, isl, e, cuts) {
  let { pos, ix } = geo; const T = ix.length / 3, W = new Float32Array(pos.length); for (let i = 0; i < pos.length; i += 3) { const x = pos[i], y = pos[i + 1], z = pos[i + 2]; W[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; W[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; W[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  if (e[0] * (e[5] * e[10] - e[6] * e[9]) - e[4] * (e[1] * e[10] - e[2] * e[9]) + e[8] * (e[1] * e[6] - e[2] * e[5]) < 0) ix = turned(ix);      // a mirrored part: its triangles run the other way round
  const lists = Array.from({ length: isl.n }, () => []);
  const flat = (a, b, c) => { const ux = W[b] - W[a], uy = W[b + 1] - W[a + 1], uz = W[b + 2] - W[a + 2], vx = W[c] - W[a], vy = W[c + 1] - W[a + 1], vz = W[c + 2] - W[a + 2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-12; };
  let n = 0; const extra = [];
  for (let t = 0; t < T; t++) { const a = ix[t * 3] * 3, b = ix[t * 3 + 1] * 3, c = ix[t * 3 + 2] * 3; if (flat(a, b, c)) continue; const L = lists[isl.of[t]];
    if (cuts?.length) { const lo = [0, 1, 2].map((k) => Math.min(W[a + k], W[b + k], W[c + k])), hi = [0, 1, 2].map((k) => Math.max(W[a + k], W[b + k], W[c + k])), near = cuts.filter((q) => [0, 1, 2].every((k) => lo[k] < q.center[k] + q.half[k] && hi[k] > q.center[k] - q.half[k]));
      if (near.length) { const cut = (p, q, r) => { const d = Math.max(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), Math.hypot(q[0] - r[0], q[1] - r[1], q[2] - r[2]), Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2])), in3 = [p, q, r].map((v) => inCut(near, ...v)); if (d < 0.004) { if (!in3.some(Boolean)) { L.push(-extra.length - 1); extra.push([...p, ...q, ...r]); n++; } return; }
          const mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2]; if (!near.some((k) => [0, 1, 2].every((i) => Math.min(p[i], q[i], r[i]) < k.center[i] + k.half[i] && Math.max(p[i], q[i], r[i]) > k.center[i] - k.half[i]))) { L.push(-extra.length - 1); extra.push([...p, ...q, ...r]); n++; return; }
          const u = mid(p, q), v = mid(q, r), w = mid(r, p); if (in3.every(Boolean) && inCut(near, ...u) && inCut(near, ...v) && inCut(near, ...w)) return; cut(p, u, w); cut(u, q, v); cut(w, v, r); cut(u, v, w); }; cut(...[a, b, c].map((o) => [W[o], W[o + 1], W[o + 2]])); continue; } }
    L.push(t); n++; }
  const P = new Float32Array(n * 9), runs = []; let k = 0;
  for (const L of lists) { const from = k; for (const t of L) { if (t < 0) P.set(extra[-t - 1], k * 9); else for (let j = 0; j < 3; j++) { const o = ix[t * 3 + j] * 3; P[k * 9 + j * 3] = W[o]; P[k * 9 + j * 3 + 1] = W[o + 1]; P[k * 9 + j * 3 + 2] = W[o + 2]; } k++; } if (k > from) runs.push([from, k - from]); }
  return { P, runs };
}
const mul = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

export class Rig {
  /** skip(mesh): leave this one out altogether */
  constructor(dump, skip = () => false) { this.D = dump; this.skip = skip; this.isl = new Map(); this.base = []; this.none = new WeakMap(); dump.meshes.forEach((m, i) => this.base.push(this._mesh(i, m, m.geo, m.m, m.shown))); }
  _mesh(i, m, geo, e, shown) {
    if (!shown || unreal(m) || this.skip(m)) return []; const g = this.D.geos[geo]; if (!g.ix.length) return []; if (!this.isl.has(geo)) this.isl.set(geo, islandsOf(g)); const out = [];
    for (const c of m.inst ? m.inst.keys() : [0]) { const { P, runs } = placed(g, this.isl.get(geo), m.inst ? mul(e, m.inst[c]) : e, m.mat.cut ? this.D.cuts : null);
      for (const [from, n] of runs) { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let k = from * 9; k < (from + n) * 9; k += 3) for (let q = 0; q < 3; q++) { const v = P[k + q]; if (v < b[q]) b[q] = v; if (v > b[q + 3]) b[q + 3] = v; } out.push({ mesh: i, k: out.length, P, from, n, b, _t: null }); } }
    return out;
  }
  tree(a) { return (a._t ||= new Tree(a.P, a.from, a.n)); }
  /** all islands with pose p (null: at rest); those of meshes that a pose does not touch are the same objects every time */
  islands(p = null) { if (!p) return this.base.flat(); const ch = new Map(p.ch.map((c) => [c.i, c])); return this.base.flatMap((L, i) => { const c = ch.get(i); if (!c) return L; const m = this.D.meshes[i]; return this._mesh(i, c.inst ? { ...m, inst: c.inst } : m, c.geo ?? m.geo, c.m ?? m.m, c.shown ?? m.shown); }); }
  dist(a, b, lim, enough = 0, at = null) { return treeDist(this.tree(a), this.tree(b), lim, enough, at); }

  /** Groups of islands that hang together. known: pairs of islands (objects) that touch, from an earlier go */
  hang(list, known = []) {
    const n = list.length, num = new Map(list.map((a, i) => [a, i])), up = new Int32Array(n).map((_, i) => i), find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, links = []; for (const [a, b] of known) { const i = num.get(a), j = num.get(b); if (i === undefined || j === undefined) continue; const x = find(i), y = find(j); if (x !== y) { up[x] = y; links.push([a, b]); } }
    const top = boxes(list); let tests = 0;
    // small ones first: they join their neighbours, and most of the many pairs with the big ones need no look any more
    const order = [...list.keys()].sort((i, j) => list[i].n - list[j].n);
    for (const i of order) near(top, list[i].b, TOL, (j) => { if (i === j) return; const x = find(i), y = find(j); if (x === y) return; const a = list[i], b = list[j]; if (this.none.get(a)?.has(b) || this.none.get(b)?.has(a)) return; tests++; if (this.dist(a, b, TOL, TOL) <= TOL) { up[find(i)] = find(j); links.push([a, b]); } else { if (!this.none.has(a)) this.none.set(a, new Set()); this.none.get(a).add(b); } });
    const groups = new Map(); list.forEach((a, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(a); }); return { groups: [...groups.values()].sort((a, b) => b.length - a.length), links, tests };
  }
  /** nearest island of `list` (a box tree made by boxes()) to a group: { d, a, b }, looking no further than lim */
  nearest(group, list, top, lim = 0.15) { let best = lim, r = null; const own = new Set(group); for (const a of group) near(top, a.b, lim, (j) => { const b = list[j]; if (own.has(b) || boxGap(a.b, b.b) > best) return; const at = [0, 0], d = this.dist(a, b, best, 0, at); if (d < best) { best = d; r = { d, a, b, at }; } }); return r; }
  name(a) { const m = this.D.meshes[a.mesh], p = m.path.filter(Boolean); return `${p.slice(0, 3).reverse().join('/')}${m.mat.name && !p[0]?.includes(m.mat.name) ? ` (${m.mat.name})` : ''}`; }
}
export const boxGap = (a, b) => Math.hypot(Math.max(a[0] - b[3], b[0] - a[3], 0), Math.max(a[1] - b[4], b[1] - a[4], 0), Math.max(a[2] - b[5], b[2] - a[5], 0));
/** boxes of islands in a tree of their own */
export function boxes(list) { const P = new Float32Array(list.length * 9); list.forEach(({ b }, i) => P.set([b[0], b[1], b[2], b[3], b[4], b[5], b[0], b[1], b[2]], i * 9)); return new Tree(P, 0, list.length, 4); }
export function near(T, b, r, f) { const { B, C, ix } = T, st = [0]; while (st.length) { const k = st.pop(), q = k * 6; if (B[q] > b[3] + r || B[q + 3] < b[0] - r || B[q + 1] > b[4] + r || B[q + 4] < b[1] - r || B[q + 2] > b[5] + r || B[q + 5] < b[2] - r) continue; if (C[k * 2] >= 0) { st.push(C[k * 2], C[k * 2 + 1]); continue; } for (let i = -C[k * 2] - 1; i < C[k * 2 + 1]; i++) { const o = ix[i], P = T.P; if (P[o] > b[3] + r || P[o + 3] < b[0] - r || P[o + 1] > b[4] + r || P[o + 4] < b[1] - r || P[o + 2] > b[5] + r || P[o + 5] < b[2] - r) continue; f(o / 9); } } }
