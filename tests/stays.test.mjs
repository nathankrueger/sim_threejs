// Gas struts and stays hold on to something at both ends, over the whole movement, and slide instead of stretching. The microwave cabinet's hung in the air in front of
// the microwave and ended inside it, the dinette's 10 cm from the nearest wall (user, 2026-12-24). Every one of them is on the list in src/core/stays.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('struts and stays are fastened at both ends, keep their length and pass through nothing', { timeout: 100000 }, async (t) => {
  const rig = await openRig(); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), { allStays } = await import('/src/core/stays.js'), { pointInCut } = await import('/src/camper/exterior/util.js'), V = () => new THREE.Vector3(), out = [], say = [], t0 = performance.now(), stays = allStays(), shafts = new Set(stays.flatMap((s) => [s.tube, s.rod]));
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }, under = (o, a) => { for (let p = o; p; p = p.parent) if (p === a) return true; return false; }, name = (o) => [o.material].flat()[0]?.name || '';
    // the triangles round a strut are cut out once: those of the part it carries in that part's own frame, all others where they stand
    const all = []; app.root.updateMatrixWorld(true); app.root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !shafts.has(o) && !o.userData.noBoundsCheck && o.geometry?.attributes?.position) all.push(o); });
    const cut = (box, ok, to) => { const L = [], b = new THREE.Box3(), M = new THREE.Matrix4(), lo = box.min.toArray(), hi = box.max.toArray(); for (const o of all) { if (!ok(o) || !shown(o)) continue; M.multiplyMatrices(to, o.matrixWorld); o.geometry.boundingBox || o.geometry.computeBoundingBox(); if (!b.copy(o.geometry.boundingBox).applyMatrix4(M).intersectsBox(box)) continue;
      const P = o.geometry.attributes.position, I = o.geometry.index, n = (I || P).count, e = M.elements, T = [], W = new Float64Array(9); for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) { const q = I ? I.getX(i + k) : i + k, x = P.getX(q), y = P.getY(q), z = P.getZ(q); for (let c = 0; c < 3; c++) W[k * 3 + c] = e[c] * x + e[c + 4] * y + e[c + 8] * z + e[c + 12]; }
        let far = false; for (let c = 0; c < 3 && !far; c++) far = Math.min(W[c], W[c + 3], W[c + 6]) > hi[c] || Math.max(W[c], W[c + 3], W[c + 6]) < lo[c]; if (!far) T.push(new THREE.Triangle(V().fromArray(W, 0), V().fromArray(W, 3), V().fromArray(W, 6))); } if (T.length) L.push({ o, T }); } return L; };
    const gap = (L, p, ok) => { let d = 9; const q = V(); for (const { o, T } of L) if (ok(o)) for (const k of T) d = Math.min(d, k.closestPointToPoint(p, q).distanceTo(p)); return d; };
    const len = (m, i) => { const M = m.matrixWorld.clone(), g = m.geometry; if (m.isInstancedMesh) { const q = new THREE.Matrix4(); m.getMatrixAt(i || 0, q); M.multiply(q); } g.computeBoundingBox(); const b = g.boundingBox, k = m.geometry.type === 'BoxGeometry' ? 'z' : 'y', c = b.getCenter(V()), a = c.clone(), e = c.clone(); a[k] = b.min[k]; e[k] = b.max[k]; return [a.applyMatrix4(M), e.applyMatrix4(M)]; };
    const holed = (o) => name(o) === 'shellLining' || [o.material].flat()[0]?.userData.cutMat;      // the walls' openings are cut by the graphics chip, their triangles go across
    const onLine = (p, a, d) => p.clone().sub(a).dot(d), ray = new THREE.Raycaster();
    for (const s of stays) {
      let worst = { foot: 0, tip: 0, reach: 0 }, L0 = null, lo = 9, hi = 0; const was = s.act.raw, id = new THREE.Matrix4(), WB = new THREE.Box3(), MB = new THREE.Box3(), bad = (w) => { if (!out.some((x) => x.startsWith(s.name + ':'))) out.push(`${s.name}: ${w}`); }, N = 12;
      const put = (k) => { s.act.set(k, { instant: true }); s.space.updateMatrixWorld(true); s.move.updateMatrixWorld(true); }, steps = Array.from({ length: N + 1 }, (_, i) => i / N).filter((k) => k >= (s.from ?? 0)), spot = (q) => (Array.isArray(q) ? V().fromArray(q) : q.clone());
      for (const k of steps) { put(k); const inv = s.move.matrixWorld.clone().invert(); for (const p of [s.space.localToWorld(s.a.clone()), s.space.localToWorld(s.b.clone()), s.space.localToWorld(spot(s.foot)), s.move.localToWorld(spot(s.tip))]) { WB.expandByPoint(p); MB.expandByPoint(p.applyMatrix4(inv)); } }
      const still = cut(WB.expandByScalar(0.012), (o) => !under(o, s.move), id), carried = cut(MB.expandByScalar(0.012), (o) => under(o, s.move), s.move.matrixWorld.clone().invert());
      for (const k of steps) { put(k); const T = [...still, ...carried.map(({ o, T: q }) => ({ o, T: q.map((t2) => new THREE.Triangle(t2.a.clone().applyMatrix4(s.move.matrixWorld), t2.b.clone().applyMatrix4(s.move.matrixWorld), t2.c.clone().applyMatrix4(s.move.matrixWorld))) }))];
        const a = s.space.localToWorld(s.a.clone()), b = s.space.localToWorld(s.b.clone()), foot = s.space.localToWorld(spot(s.foot)), tip = s.move.localToWorld(spot(s.tip)), d = b.clone().sub(a), L = d.length(); d.divideScalar(L); lo = Math.min(lo, L); hi = Math.max(hi, L);
        const own = (o) => s.own.includes(name(o));
        const f = gap(T, foot, (o) => !own(o) && !under(o, s.move)), g = gap(T, tip, (o) => !own(o) && under(o, s.move)), far = Math.max(foot.distanceTo(a), tip.distanceTo(b)); worst.foot = Math.max(worst.foot, f); worst.tip = Math.max(worst.tip, g);
        if (f > 0.002) bad(`at ${k.toFixed(2)} its foot is ${f > 1 ? 'nowhere near' : (f * 1000).toFixed(1) + ' mm from'} the part it stands on`); if (g > 0.002) bad(`at ${k.toFixed(2)} its other end is ${g > 1 ? 'nowhere near' : (g * 1000).toFixed(1) + ' mm from'} the part it carries`); if (far > 0.035) bad(`joint ${(far * 1000).toFixed(0)} mm from where it is fastened`);
        // drawn from joint to joint, no gap between tube and rod, nothing stretched
        const [t0a, t0b] = len(s.tube, s.i), [r0, r1] = len(s.rod, s.i), P = [t0a, t0b, r0, r1].map((p) => onLine(p, a, d)), off = Math.max(...[t0a, t0b, r0, r1].map((p) => p.clone().sub(a).addScaledVector(d, -onLine(p, a, d)).length())), e = Math.max(Math.abs(Math.min(...P)) , Math.abs(Math.max(...P) - L)); worst.reach = Math.max(worst.reach, e);
        if (e > 0.008) bad(`at ${k.toFixed(2)} it is drawn ${(e * 1000).toFixed(0)} mm too long or too short`); if (off > 0.0015) bad(`drawn ${(off * 1000).toFixed(1)} mm beside its joints`); if (s.tube !== s.rod && Math.min(P[2], P[3]) > Math.max(P[0], P[1]) - 0.002) bad(`at ${k.toFixed(2)} the rod has come out of its tube`);
        const own2 = [t0a.distanceTo(t0b), r0.distanceTo(r1)]; if (!L0) L0 = own2; else if (own2.some((q, j) => Math.abs(q - L0[j]) > 0.0002)) bad(`at ${k.toFixed(2)} it stretches`);
        // five lines along the shaft, clear of its two joints: they meet nothing, and nothing encloses them
        const u = V().crossVectors(d, Math.abs(d.y) < 0.9 ? V().set(0, 1, 0) : V().set(1, 0, 0)).normalize(), v = V().crossVectors(d, u), m = 0.022;
        for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = a.clone().addScaledVector(d, m).addScaledVector(u, x * s.radius).addScaledVector(v, y * s.radius); ray.set(o, d); let hit = null; for (const { o: q, T: tri } of T) { if (own(q)) continue; for (const tr of tri) { const h = ray.ray.intersectTriangle(tr.a, tr.b, tr.c, false, V()); if (h && h.distanceTo(o) < L - 2 * m && !(holed(q) && pointInCut(app.root.worldToLocal(h.clone())))) hit = q; } } if (hit) bad(`at ${k.toFixed(2)} it passes through ${hit.name || hit.parent?.name || name(hit)} (${name(hit)})`); }
      }
      s.act.set(was, { instant: true }); say.push(`${s.name.padEnd(30)} ${(lo * 100).toFixed(1)} to ${(hi * 100).toFixed(1)} cm; foot ${(worst.foot * 1000).toFixed(2)} mm, tip ${(worst.tip * 1000).toFixed(2)} mm off its part, ends drawn to ${(worst.reach * 1000).toFixed(1)} mm`);
    }
    return { out, say, n: stays.length, ms: Math.round(performance.now() - t0) };
  });
  console.log(`   ${r.n} struts and stays in ${r.ms} ms\n   ${r.say.join('\n   ')}`); assert.ok(r.n >= 14, `only ${r.n} on the list`); assert.deepEqual(r.out, []);
});
