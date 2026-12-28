// Parts turned inside out: a surface that is drawn from one side only, whose back somebody sees while nobody can see its front. Such a part is simply missing in the picture: the round covers of the vents under the
// wing were never drawn, and their louvres read as slots cut into the fibreglass (owner, 819). Works on a dump of the rig (dump.mjs), at rest.
import { Rig } from './rig.mjs';
import { Eyes } from './see.mjs';
import { firstHit } from './core.mjs';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], r3 = (v) => +v.toFixed(3);
/** heads 45 cm and 8 cm in front of p, straight and from four sides */
const heads = (p, N) => { const t = Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u = [N[1] * t[2] - N[2] * t[1], N[2] * t[0] - N[0] * t[2], N[0] * t[1] - N[1] * t[0]], w = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]];
  return [0.08, 0.45].flatMap((far) => [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].map(([a, b]) => { const d = N.map((v, k) => v + a * u[k] + b * w[k]), l = Math.hypot(...d); return p.map((v, k) => v + d[k] / l * far); })); };

/** least: smallest area that counts, m². At rest, and with every door, lid and drawer at its other end. Largest first: { name, area (cm²), at, from, control, pose } */
export function turned(D, { least = 3e-5, tries = 7 } = {}) {
  const all = new Rig(D), skip = D.meshes.map(({ mat: m }) => m.transparent || m.depthWrite === false || m.side === 2), still = new Set(D.meshes.keys()); for (const p of D.poses) for (const c of p.ch) still.delete(c.i);
  const out = new Map(), base = all.islands(), E = new Eyes(all, base.filter((a) => still.has(a.mesh))), loose = base.filter((a) => !still.has(a.mesh)); let looked = 0;
  const seen = (p, N) => { const e = E.at.find(([, x, y, z]) => { const q = [x - p[0], y - p[1], z - p[2]], l = Math.hypot(...q); return l < 5 && dot(q, N) > 0.12 * l && E.clear([x, y, z], p, 0.0001); }); return e ? e[0] : ''; };
  /** is anything drawn within 1.8 mm of b along N? */
  const covered = (b, N) => [E.M, E.S].some((q) => q && firstHit(q.T, b, N, 0, 0.0018, (t, front) => { const s = q.side[t / 9]; return s === 2 || (s === 0) === front; }));
  // a body turned the right way round has a volume above nothing: its back is inside
  const suspect = (a) => {
    const { P } = a, c = [P[a.from * 9], P[a.from * 9 + 1], P[a.from * 9 + 2]], back = D.meshes[a.mesh].mat.side === 1 ? -1 : 1, T = []; let V = 0, A = 0;
    for (let t = a.from; t < a.from + a.n; t++) { const o = t * 9, q = (i) => [P[o + i] - c[0], P[o + i + 1] - c[1], P[o + i + 2] - c[2]], x = q(0), y = q(3), z = q(6), e = y.map((v, k) => v - x[k]), f = z.map((v, k) => v - x[k]), g = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...g); if (l < 1e-12) continue; V += dot(x, g); A += l / 2; T.push([l / 2, o, g.map((v) => v / l * back)]); }
    if (A < least || V * back / 6 > A * 0.00001) return null; return { a, T, A }; };
  const judge = ({ a, T, A }, pose) => { const { P } = a; looked++;
    T.sort((p, q) => q[0] - p[0]); const some = T.length <= tries ? T : Array.from({ length: tries }, (_, k) => T[Math.floor((k / tries) ** 2 * T.length)]); let bad = 0, sum = 0, from = '', at = null;
    for (const [area, o, N] of some) { const m = [0, 1, 2].map((k) => (P[o + k] + P[o + 3 + k] + P[o + 6 + k]) / 3), B = N.map((v) => -v), off = (d) => m.map((v, k) => v + N[k] * d), p = off(0.0006), b = off(-0.0006); sum += area; const s = seen(b, B); if (!s || covered(b, N)) continue;      // something else is drawn in the same place: nothing is missing
      if (heads(p, N).some((h) => E.clear(h, p, 0.0001)) || seen(p, N)) continue; bad += area; from ||= s; at ||= m; }
    if (bad < sum * 0.5) return; const name = all.name(a), e = out.get(name); if (!e) out.set(name, { name, area: A * 1e4, n: 1, at: at.map(r3), from, control: D.meshes[a.mesh].control, pose }); else if (e.pose === pose) { e.area += A * 1e4; e.n++; } };
  const known = new Map(), of = (list) => list.map((a) => { if (skip[a.mesh]) return null; const g = `${a.mesh}|${a.k}|${a.n}`; if (known.get(g) === false) return null; const q = suspect(a); known.set(g, !!q); return q; }).filter(Boolean);      // moved about, a body keeps its volume
  E.moving(loose); for (const q of of(base)) judge(q, '');
  for (const p of D.poses) { const mine = new Set(p.ch.map((c) => c.i)); if (!mine.size) continue; const M = all.islands(p), L = of(M.filter((a) => mine.has(a.mesh))); if (!L.length) continue; E.moving(M.filter((a) => !still.has(a.mesh))); for (const q of L) judge(q, p.name); }
  return { looked, list: [...out.values()].sort((p, q) => q.area - p.area) };
}
