// No part is inside out. A closed piece whose triangles are wound the wrong way shows its far inner wall instead of its skin: hard to see on a straight tube, but at the corner of the skylight's bar the bore of
// the other arm looked like a cut disc (owner, 795). Every closed piece of every mesh must enclose a volume above zero, as its triangles count it. (A mirrored part is turned round by three itself.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('every closed piece shows its outside', { timeout: 200000 }, async () => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&nobatch&nopatch&noweld&q=low');
  try {
    const r = await rig.page.evaluate(() => { const a = window.__app, out = []; let meshes = 0, pieces = 0;
  a.root.updateMatrixWorld(true); const seen = new Map();
  a.root.traverse((o) => { if (!o.isMesh || !o.geometry?.attributes.position) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; meshes++; const key = o.geometry.uuid; let L = seen.get(key);
    if (!L) { const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, at = (k) => (I ? I.getX(k) : k), ids = new Map(), id = new Int32Array(P.count); const g = 2e4;
      for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * g) + ',' + Math.round(P.getY(i) * g) + ',' + Math.round(P.getZ(i) * g); let v = ids.get(k); if (v === undefined) ids.set(k, v = ids.size); id[i] = v; }
      const up = new Int32Array(ids.size).map((_, i) => i), find = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; }; for (let t = 0; t + 2 < n; t += 3) { const A = find(id[at(t)]), B = find(id[at(t + 1)]), C = find(id[at(t + 2)]); up[B] = A; up[find(C)] = find(A); }
      const S = new Map(); for (let t = 0; t + 2 < n; t += 3) { const q = [at(t), at(t + 1), at(t + 2)], w = q.map((i) => id[i]); if (w[0] === w[1] || w[1] === w[2] || w[0] === w[2]) continue; const root = find(w[0]); let s = S.get(root); if (!s) S.set(root, s = { vol: 0, area: 0, e: new Map(), n: 0, o: [P.getX(q[0]), P.getY(q[0]), P.getZ(q[0])], c: [0, 0, 0] });
        const p = q.map((i) => [P.getX(i) - s.o[0], P.getY(i) - s.o[1], P.getZ(i) - s.o[2]]), c = [p[1][1] * p[2][2] - p[1][2] * p[2][1], p[1][2] * p[2][0] - p[1][0] * p[2][2], p[1][0] * p[2][1] - p[1][1] * p[2][0]]; s.vol += (p[0][0] * c[0] + p[0][1] * c[1] + p[0][2] * c[2]) / 6; s.n++;
        const u = p[1].map((x, i) => x - p[0][i]), v = p[2].map((x, i) => x - p[0][i]); s.area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; for (let k = 0; k < 3; k++) { s.c[k] += p[0][k]; const x = w[k], y = w[(k + 1) % 3], kk = x < y ? x + '_' + y : y + '_' + x; s.e.set(kk, (s.e.get(kk) || 0) + (x < y ? 1 : -1)); } }
      L = [...S.values()].map((s) => { let open = 0; for (const v of s.e.values()) if (v) open++; return { vol: s.vol, area: s.area, n: s.n, open: open / s.e.size, at: s.c.map((x, k) => x / s.n + s.o[k]) }; }); seen.set(key, L); }
    for (const s of L) { pieces++; if (s.n < 8 || s.open > 0.004) continue; const fat = s.vol / s.area ** 1.5; if (fat < -0.0004) { let q = o, path = []; while (q && q !== a.root) { if (q.name) path.push(q.name); q = q.parent; } const p = new o.position.constructor(...s.at).applyMatrix4(o.matrixWorld); out.push({ who: path.slice(0, 4).reverse().join('/') + ' [' + (m?.name || m?.type) + ']', n: s.n, cm2: +(s.area * 1e4).toFixed(1), open: +s.open.toFixed(3), fat: +fat.toFixed(4), at: p.toArray().map((v) => +v.toFixed(3)).join() }); } } });
  return { meshes, pieces, out: out.sort((x, y) => y.cm2 - x.cm2) }; });
    assert.ok(r.pieces > 10000, `only ${r.pieces} pieces found: the search itself is broken`);
    assert.deepEqual(r.out.map((q) => `${q.who} at ${q.at} (${q.cm2} cm²)`), [], 'inside out');
  } finally { await rig.close(); }
});
