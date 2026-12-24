// What floats and what stands inside something else, in a dump of the rig (dump.mjs).
import { Rig, boxes, near } from './rig.mjs';
import { crossings, inside, isSheet, sideOf, toSurface } from './core.mjs';
import { Eyes } from './see.mjs';
import { allowed, known as stillOpen } from './allowed.mjs';

const r3 = (v) => +v.toFixed(3), bounds = (g) => { const b = g[0].b.slice(); for (const a of g) for (let q = 0; q < 3; q++) { b[q] = Math.min(b[q], a.b[q]); b[q + 3] = Math.max(b[q + 3], a.b[q + 3]); } return b; };
const names = (R, g) => { const n = {}; for (const a of g) { const k = R.name(a); n[k] = (n[k] || 0) + 1; } return Object.entries(n).sort((p, q) => q[1] - p[1]).map(([k, v]) => k + (v > 1 ? ` ×${v}` : '')); };

/** Everything that hangs on nothing. look: from where it is seen best ('new': only for what is neither allowed nor known). The shell of the camper and the cab of the truck are what the rest hangs on. */
export function floating(D, { poses = true, say = () => {}, look = true } = {}) {
  const R = new Rig(D), rest = R.islands(), anchor = (a) => { const p = D.meshes[a.mesh].path; return p[0] === 'camperShell' || p.includes('cabShell'); }, moves = new Set(D.poses.flatMap((p) => p.ch.map((c) => c.i))), key = (a) => `${a.mesh}.${a.k}`;
  let eyes = null; const list = [], go = (L, known, pose, seenBefore) => {
    const H = R.hang(L, known), loose = [], held = []; for (const g of H.groups) if (g.some(anchor)) held.push(...g); else loose.push(g);
    const top = boxes(L), out = loose.filter((g) => !seenBefore || g.some((a) => !seenBefore.has(key(a)))); const eye = () => { eyes ||= new Eyes(R, rest.filter((a) => !moves.has(a.mesh))); if (eyes.of !== L) { eyes.of = L; eyes.moving(pose ? L.filter((a) => moves.has(a.mesh)) : []); } return eyes; };      // at rest: as seen with everything open that can be opened
    for (const g of out) { const b = bounds(g), to = R.nearest(g, L, top), why = allowed(R, g, to ? to.d : null, pose), open = why ? '' : stillOpen(R, g, to ? to.d : null); list.push({ pose: pose || '', n: g.length, g, size: Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]), gap: to ? to.d : null, next: to ? R.name(to.b) : '', at: [0, 1, 2].map((q) => r3((b[q] + b[q + 3]) / 2)), names: names(R, g).slice(0, 4), why, open, see: look && !why && !(look === 'new' && open) ? eye().look(g) : null }); }
    return { H, loose: new Set(loose.flat().map(key)) }; };
  const first = go(rest, [], '', null); say(`at rest: ${first.H.groups.length} groups, ${first.H.tests} comparisons`);
  if (poses) for (const p of D.poses) { if (!p.ch.length) continue; const L = R.islands(p), t = Date.now(), n = list.length; go(L, first.H.links, p.name, first.loose); say(`${p.name}: ${p.ch.length} parts move, ${list.length - n} new, ${Date.now() - t} ms`); }
  list.sort((a, b) => (b.see?.v ?? 0) * Math.min(0.05, b.gap ?? 0.05) - (a.see?.v ?? 0) * Math.min(0.05, a.gap ?? 0.05));
  return { meshes: D.meshes.length, islands: rest.length, triangles: rest.reduce((s, a) => s + a.n, 0), list, R, doors: (f) => eyes.doors(rest.filter((a) => moves.has(a.mesh)), f.see.eye, eyes.points(f.g, 24).pts.map((q) => q.p), new Set(f.g.map((a) => a.mesh))) };
}
const SHEET = new WeakMap(), sheet = (a) => { if (!SHEET.has(a)) SHEET.set(a, a.n < 60000 && isSheet(a.P, a.from, a.n)); return SHEET.get(a); };
/** points of a: corners and middles of its triangles that lie in the box of b */
const pointsIn = (a, b, most = 60) => { const o = [0, 1, 2].map((q) => Math.max(a.b[q], b.b[q])), u = [0, 1, 2].map((q) => Math.min(a.b[q + 3], b.b[q + 3])), out = [], P = a.P, step = Math.max(1, Math.floor(a.n / 400)); for (let t = a.from; t < a.from + a.n; t += step) for (let k = 0; k < 4; k++) { const i = t * 9, p = k < 3 ? [P[i + k * 3], P[i + k * 3 + 1], P[i + k * 3 + 2]] : [0, 1, 2].map((q) => (P[i + q] + P[i + 3 + q] + P[i + 6 + q]) / 3); if (p.every((v, q) => v > o[q] && v < u[q])) out.push(p); } const s = Math.max(1, Math.ceil(out.length / most)); return out.filter((_, i) => i % s === 0); };
/** how deep a stands in b, and where: into a closed body by its points inside; through an open sheet by how far it comes out on the lesser side */
export function depth(R, a, b, X) {
  const T = R.tree(b); if (!sheet(b) && !/camperShell|shellLining|camperBasement|basementSkin/.test(R.name(b))) {      // the camper's own hull is no solid body: everything in it would stand in it
    let d = 0, at = null; for (const p of pointsIn(a, b)) { if (!inside(T, p)) continue; const e = toSurface(T, p, 0.5); if (e > d && e < 0.5) { d = e; at = p; } } return [d, at]; }
  if (!X.length || sheet(a) && a.n < 8) return [0, null]; const reach = 0.05, S = R.tree(a), m = [0, 0]; let at = null;      // only what lies near the line where they cross
  for (const x of X.filter((_, i) => i % Math.ceil(X.length / 12) === 0)) { const box = [x[0] - reach, x[1] - reach, x[2] - reach, x[0] + reach, x[1] + reach, x[2] + reach], own = [0, 0]; for (const p of pointsIn({ ...a, b: a.b }, { b: box }, 40)) { const s = sideOf(T, p, reach); if (s > own[0]) own[0] = s; if (-s > own[1]) own[1] = -s; } if (Math.min(...own) > Math.min(...m)) { m[0] = own[0]; m[1] = own[1]; at = x; } } void S; return [Math.min(...m), at];
}
/** Moving parts (doors, lids, arms, cloth) that stand inside something they do not move with, deeper than `least`: at rest and at the other end of every movement. */
export function clash(D, { least = 0.003, say = () => {}, look = true, R = new Rig(D) } = {}) {
  const base = R.islands(), moves = new Set(D.poses.flatMap((p) => p.ch.map((c) => c.i))), out = new Map(), eyes = look ? new Eyes(R, base.filter((a) => !moves.has(a.mesh))) : null;
  for (const p of D.poses) { const mine = new Set(p.ch.map((c) => c.i)), cloth = new Set(p.ch.filter((c) => c.geo !== undefined).map((c) => c.i)); if (!mine.size) continue; const t0 = Date.now(); let n = 0;      // cloth: what changes its shape on the way can meet its own frame and arms
    for (const end of [null, p]) { const L = R.islands(end), top = boxes(L), M = L.filter((a) => mine.has(a.mesh)); if (eyes) eyes.moving(L.filter((a) => moves.has(a.mesh)));
      for (const a of M) near(top, a.b, -least, (j) => { const b = L[j]; if (mine.has(b.mesh) && !(end && cloth.has(a.mesh) && !cloth.has(b.mesh))) return; if ([0, 1, 2].some((q) => Math.min(a.b[q + 3], b.b[q + 3]) - Math.max(a.b[q], b.b[q]) < least)) return;
        const k = `${R.name(a)}|${R.name(b)}|${p.name}|${end ? 'moved' : 'rest'}`; if (out.get(k)?.n > 12 || end && out.has(`${R.name(a)}|${R.name(b)}|${p.name}|rest`)) return; const X = crossings(R.tree(a), R.tree(b)), [d, at] = depth(R, a, b, X), [e, bt] = depth(R, b, a, X), m = Math.max(d, e); if (m < least) return; n++;
        const g = out.get(k); if (!g) out.set(k, { a: R.name(a), b: R.name(b), pose: p.name, end: end ? 'moved' : 'rest', depth: m, at: (d >= e ? at : bt).map(r3), n: 1, X, ia: a, ib: b, see: eyes?.line(X) }); else { g.n++; if (m > g.depth) { g.depth = m; g.at = (d >= e ? at : bt).map(r3); g.see = eyes?.line(X) || g.see; } } }); }
    say(`${p.name}: ${mine.size} parts, ${n} places, ${Date.now() - t0} ms`); }
  return Object.assign([...out.values()].sort((a, b) => (b.see?.v ?? 0) - (a.see?.v ?? 0)), { R });
}
/** does a go right through b, so that pieces of at least 1 cm of it come out on more than one side? Counts them */
function pieces(R, a, b) {
  if (a.n > 6000 || sheet(b)) return 1; const T = R.tree(b), P = a.P, id = new Map(), up = [], find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = (o) => { const k = `${Math.round(P[o] * 2e4)},${Math.round(P[o + 1] * 2e4)},${Math.round(P[o + 2] * 2e4)}`; if (!id.has(k)) { id.set(k, up.length); up.push(up.length); } return id.get(k); }, box = new Map(), tris = [];
  for (let t = a.from; t < a.from + a.n; t++) { const o = t * 9, C = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3]].map((w) => [0, 1, 2].map((q) => P[o + q] * w[0] + P[o + 3 + q] * w[1] + P[o + 6 + q] * w[2])); if (C.some((c) => inside(T, c))) continue; const i = at(o), j = at(o + 3), k = at(o + 6); up[find(i)] = find(j); up[find(j)] = find(k); tris.push([i, C]); }
  for (const [i, C] of tris) { const r = find(i), b = box.get(r) || [9, 9, 9, -9, -9, -9]; for (const c of C) for (let q = 0; q < 3; q++) { b[q] = Math.min(b[q], c[q]); b[q + 3] = Math.max(b[q + 3], c[q]); } box.set(r, b); } return [...box.values()].filter((b) => Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) > 0.01).length;
}
/** Parts that stand inside another solid part, deeper than `least`: by the points of one that lie within the other, in the rest position. */
export function deep(D, { least = 0.003, say = () => {}, look = true, list: L = null, R = new Rig(D) } = {}) {
  L ||= R.islands(); const moves = new Set(D.poses.flatMap((p) => p.ch.map((c) => c.i))), top = boxes(L), pairs = new Map(); let looked = 0;
  const points = (a, b) => { const o = [0, 1, 2].map((q) => Math.max(a.b[q], b.b[q])), u = [0, 1, 2].map((q) => Math.min(a.b[q + 3], b.b[q + 3])), out = [], P = a.P, step = Math.max(1, Math.floor(a.n / 400)); for (let t = a.from; t < a.from + a.n; t += step) for (let k = 0; k < 4; k++) { const i = t * 9, p = k < 3 ? [P[i + k * 3], P[i + k * 3 + 1], P[i + k * 3 + 2]] : [0, 1, 2].map((q) => (P[i + q] + P[i + 3 + q] + P[i + 6 + q]) / 3); if (p.every((v, q) => v > o[q] && v < u[q])) out.push(p); } return out; };
  const into = (a, b) => { let d = 0, at = null; const T = R.tree(b), S = points(a, b), step = Math.max(1, Math.floor(S.length / 60)); for (let i = 0; i < S.length; i += step) { if (!inside(T, S[i])) continue; const e = toSurface(T, S[i], 0.5); if (e > d && e < 0.5) { d = e; at = S[i]; } } return [d, at]; };
  L.forEach((a, i) => near(top, a.b, -least, (j) => { if (j <= i) return; const b = L[j]; if (a.mesh === b.mesh || [0, 1, 2].some((q) => Math.min(a.b[q + 3], b.b[q + 3]) - Math.max(a.b[q], b.b[q]) < least)) return; looked++;
    const X = crossings(R.tree(a), R.tree(b)); const [d, at] = into(a, b), [e, bt] = into(b, a), m = Math.max(d, e); if (m < least) return; const [p, q] = d >= e ? [a, b] : [b, a], k = `${R.name(p)}|${R.name(q)}`; const g = pairs.get(k); if (!g) pairs.set(k, { a: R.name(p), b: R.name(q), depth: m, at: (d >= e ? at : bt).map(r3), n: 1, X, ia: p, ib: q, moves: moves.has(p.mesh) !== moves.has(q.mesh) }); else { g.n++; if (m > g.depth) { g.depth = m; g.at = (d >= e ? at : bt).map(r3); g.ia = p; g.ib = q; } g.X.push(...X.slice(0, 40)); } }));
  say(`${looked} pairs looked at, ${pairs.size} pairs of names deeper than ${least * 1000} mm`); const out = [...pairs.values()];
  if (look) { const eyes = new Eyes(R, L.filter((a) => !moves.has(a.mesh))); eyes.moving(L.filter((a) => moves.has(a.mesh))); for (const g of out) { g.see = eyes.line(g.X, moves.has(g.ia.mesh) || moves.has(g.ib.mesh)); if (g.see) g.through = Math.max(pieces(R, g.ia, g.ib), pieces(R, g.ib, g.ia)) > 1; } }
  return Object.assign(out.sort((a, b) => (b.see?.v ?? 0) - (a.see?.v ?? 0)), { R });
}
