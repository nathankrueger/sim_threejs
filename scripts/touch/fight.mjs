// Surfaces that fight: two different materials in one plane, facing the same way, one over the other, nothing in front of them. Which of the two is drawn is up to rounding, pixel by pixel: torn, flickering edges
// (the paper in the ledges beside the bed lay in one plane with the opening's wooden edging: owner, 812; the back of the microwave's door with its steel strips: owner, 813). Works on a dump of the rig (dump.mjs) with
// every movement in it: what only a shut door covers counts as open, and every door, lid and drawer is looked at where it stands when open as well.
import { Rig, boxes, near } from './rig.mjs';
import { firstHit } from './core.mjs';
import { Eyes } from './see.mjs';

const r3 = (v) => +v.toFixed(3), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], DQ = 0.0005;
/** two pieces of the same stuff look the same whichever is drawn, unless it has a pattern that each of them lays differently */
const PATTERN = /wallpaper|greystokes|oak|birch|vinylPlank|carpet|linen/i;
/** plain colours one cannot tell apart */
const alike = (a, b) => !a.map && !b.map && a.color && b.color && [0, 2, 4].every((k) => Math.abs(parseInt(a.color.slice(k, k + 2), 16) - parseInt(b.color.slice(k, k + 2), 16)) < 8);
/** what is left of the triangle a inside the triangle b, both flat ([u, v] …, turning left) */
function overlap(a, b) {
  let p = a; for (let i = 0; i < 3 && p.length > 2; i++) { const [x, y] = b[i], [X, Y] = b[(i + 1) % 3], s = ([u, v]) => (X - x) * (v - y) - (Y - y) * (u - x), out = []; for (let k = 0; k < p.length; k++) { const q = p[k], r = p[(k + 1) % p.length], c = s(q), d = s(r); if (c >= 0) out.push(q); if ((c > 0 && d < 0) || (c < 0 && d > 0)) { const t = c / (c - d); out.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); } } p = out; }
  let A = 0, u = 0, v = 0; for (let k = 0; k < p.length; k++) { const q = p[k], r = p[(k + 1) % p.length], c = q[0] * r[1] - r[0] * q[1]; A += c; u += q[0]; v += q[1]; } return p.length > 2 ? [A / 2, u / p.length, v / p.length] : [0, 0, 0];
}
/** apart: how far the two planes may lie from each other, m; free: how much room there has to be in front of them. Largest first: { a, b, area (cm²), at, N, box, pose, from } */
export function fights(D, { apart = 0.00012, free = 0.006, least = 4e-6, say = () => {} } = {}) {
  const R = new Rig(D, (m) => m.mat.transparent || m.mat.depthWrite === false || m.mat.offset), mat = (a) => D.meshes[a.mesh].mat, kinds = D.meshes.map((m) => `${m.mat.name}|${m.mat.color}|${m.mat.type}`), sides = D.meshes.map((m) => [[1], [-1], [1, -1]][m.mat.side] || [1]);      // drawn from in front, from behind, from both sides
  const sig = D.meshes.map(() => ''); D.poses.forEach((p, k) => { for (const c of p.ch) sig[c.i] += `${k},`; });      // which movements a part takes part in: two with the same always stay together
  const L = R.islands(), out = new Map(); let n = 0, count = 0;
  const triangles = (a, f) => { const P = a.P; for (let t = a.from; t < a.from + a.n; t++) for (const back of sides[a.mesh]) { const o = t * 9, e = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]], g = [P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]], N = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = Math.hypot(...N); if (l < 3e-6) continue; for (let k = 0; k < 3; k++) N[k] *= back / l;
    const d = N[0] * P[o] + N[1] * P[o + 1] + N[2] * P[o + 2], ax = [0, 1, 2].reduce((p, q) => (Math.abs(N[q]) > Math.abs(N[p]) ? q : p), 0), [i, j] = [[1, 2], [2, 0], [0, 1]][ax], tri = { a, N, d, p: [[P[o + i], P[o + j]], [P[o + 3 + i], P[o + 3 + j]], [P[o + 6 + i], P[o + 6 + j]]], ax };
    if (Math.sign(N[ax]) * back < 0) tri.p.reverse(); tri.lo = Math.min(...tri.p.map((q) => q[0])); tri.hi = Math.max(...tri.p.map((q) => q[0])); n++; f(tri, N.map((v) => Math.round(v * 40)).join(), Math.round(d / DQ)); } };
  const meet = (A, B, pairs) => { const a = A.a, b = B.a; if (a.mesh === b.mesh || (kinds[a.mesh] === kinds[b.mesh] && !PATTERN.test(mat(a).name)) || A.lo >= B.hi || B.lo >= A.hi || dot(A.N, B.N) < 0.9999 || alike(mat(a), mat(b))) return; if (Math.max(...A.p.map((q) => q[1])) < Math.min(...B.p.map((q) => q[1])) || Math.max(...B.p.map((q) => q[1])) < Math.min(...A.p.map((q) => q[1]))) return;
    const [area, u, v] = overlap(A.p, B.p); if (area < least / 4) return; const [i, j] = [[1, 2], [2, 0], [0, 1]][A.ax], at = [0, 0, 0]; at[i] = u; at[j] = v; at[A.ax] = (A.d - A.N[i] * u - A.N[j] * v) / A.N[A.ax]; if (Math.abs(dot(B.N, at) - B.d) > apart) return;
    const key = a.mesh < b.mesh ? `${a.mesh}|${b.mesh}` : `${b.mesh}|${a.mesh}`, g = pairs.get(key) || { a, b, spots: [] }; pairs.set(key, g); g.spots.push([area / Math.abs(A.N[A.ax]), at, A.N]); };
  /** which of the pairs lie open, and to whom. list: all islands of this pose; own(c, g): does c stay in front of g whatever is opened? */
  const judge = (pairs, list, pose, own, eyes) => { const top = boxes(list); count += pairs.size;
    for (const g of pairs.values()) { let seen = 0; const open = []; g.spots.sort((p, q) => q[0] - p[0]); for (const [area, at, N] of g.spots.slice(0, 60)) { const from = at.map((v, k) => v + N[k] * 0.0003), to = from.map((v, k) => v + N[k] * free); let hid = false; near(top, [0, 1, 2].map((k) => Math.min(from[k], to[k])).concat([0, 1, 2].map((k) => Math.max(from[k], to[k]))), 0, (k) => { if (!hid && own(list[k], g) && firstHit(R.tree(list[k]), from, N, 0, free)) hid = true; }); if (!hid) { seen += area; open.push([at, N]); } }
      if (seen < least) continue; let from = '', best = open[0][0]; for (const [at, N] of open.slice(0, 10)) { from = eyes(at.map((v, k) => v + N[k] * 0.0006), N, g); if (from) { best = at; break; } } if (!from) continue;
      const names = [g.a, g.b].map((q) => R.name(q)).sort(), key = `${names.join(' | ')} ${pose}`, e = out.get(key), box = [0, 1, 2].map((k) => [Math.min(...open.map(([p]) => p[k])), Math.max(...open.map(([p]) => p[k]))].map(r3).join('..')).join('  '); if (e) { e.area += seen * 1e4; e.n++; } else out.set(key, { a: names[0], b: names[1], area: seen * 1e4, n: 1, at: best.map(r3), N: open[0][1].map(r3), box, pose, from }); } };
  /** a head 45 cm in front of p, straight or from one of four sides: [where] */
  const heads = (p, N) => { const t = Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u = [N[1] * t[2] - N[2] * t[1], N[2] * t[0] - N[0] * t[2], N[0] * t[1] - N[1] * t[0]], w = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]]; return [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].map(([a, b]) => { const d = N.map((v, k) => v + a * u[k] + b * w[k]), l = Math.hypot(...d); return p.map((v, k) => v + d[k] / l * 0.45); }); };
  const seenBy = (E, p, N) => { const e = E.at.find(([, x, y, z]) => { const q = [x - p[0], y - p[1], z - p[2]], l = Math.hypot(...q); return l < 7 && dot(q, N) > 0.05 * l && E.clear([x, y, z], p, 0.0008); }); if (e) return e[0]; return N[1] > -0.5 && heads(p, N).some((h) => E.clear(h, p, 0.0008) && E.at.some(([, ...q]) => Math.hypot(...q.map((v, k) => v - h[k])) < 3 && E.clear(q, h, 0.0008))) ? 'close by' : ''; };

  // ---- at rest
  const cell = new Map(); for (const a of L) triangles(a, (t, k, d) => { const c = cell.get(k) || new Map(); cell.set(k, c); if (!c.has(d)) c.set(d, []); c.get(d).push(t); });
  const pairs = new Map(); for (const c of cell.values()) for (const [d, T] of c) { T.sort((p, q) => p.lo - q.lo); for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length && T[j].lo < T[i].hi; j++) meet(T[i], T[j], pairs); const next = c.get(d + 1); if (next) for (const A of T) for (const B of next) meet(A, B, pairs); }
  const still = new Eyes(R, L.filter((a) => !sig[a.mesh])), group = new Map(), alone = (s) => { if (!group.has(s)) group.set(s, new Eyes(R, L.filter((a) => sig[a.mesh] === s))); return group.get(s); };
  judge(pairs, L, '', (c, g) => sig[c.mesh] === sig[g.a.mesh] || sig[c.mesh] === sig[g.b.mesh], (p, N, g) => { const s = sig[g.a.mesh]; if (!s || s !== sig[g.b.mesh]) return seenBy(still, p, N); const E = alone(s); return heads(p, N).some((h) => E.clear(h, p, 0.0008)) ? 'once it is open' : ''; });
  say(`at rest: ${pairs.size} pairs in one plane, ${out.size} open`);
  // ---- every movement at its other end: what has moved against what has not
  const seen = new Set([...out.keys()].map((k) => k.slice(0, -1)));
  for (const p of D.poses) { const mine = new Set(p.ch.map((c) => c.i)); if (!mine.size) continue; const M = R.islands(p), P = new Map(); for (const a of M) if (mine.has(a.mesh)) triangles(a, (t, k, d) => { const c = cell.get(k); if (c) for (const e of [d - 1, d, d + 1]) for (const B of c.get(e) || []) if (!mine.has(B.a.mesh)) meet(t, B, P); });
    if (P.size) judge(P, M, p.name, () => true, (q, N) => seenBy(still, q, N)); }
  for (const [k, g] of out) if (g.pose && seen.has(`${g.a} | ${g.b}`)) out.delete(k);
  return { triangles: n, pairs: count, list: [...out.values()].sort((p, q) => q.area - p.area) };
}
