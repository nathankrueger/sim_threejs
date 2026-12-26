// A switch does what its place says: of two controls side by side the one nearer the driver's side works what is on the driver's side, the one further ahead what is further ahead. The window
// switches in the driver's door were the wrong way round (user, 2026-12-25). Every control is pressed once; compared are those of one kind (window with window) whose buttons
// sit within 12 cm of each other. The jacks are left out: one jack tilts the whole camper, and their remote is carried about.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('controls side by side are in the order of what they work', { timeout: 200000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const THREE = await import('/tests/three.mjs'), { allInteractables, activate, getInteractable } = await import('/src/core/interact.js'), { allActuators, tickActuators } = await import('/src/core/anim.js'), app = window.__app, V = () => new THREE.Vector3(), box = new THREE.Box3();
    const settle = () => { for (let i = 0; i < 300; i++) { tickActuators(0.05); if (![...allActuators()].some((a) => a.moving)) break; } for (let k = 0; k < 3; k++) for (const f of app.updaters) f(0.05, app.time); app.root.updateMatrixWorld(true); };
    activate('truck.start'); settle();                                                                      // the windows need the ignition
    const parts = []; app.root.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.position) parts.push(o); });
    const place = () => parts.map((o) => { const m = o.matrixWorld.elements; return [m[12], m[13], m[14], m[0], m[1], m[2], m[5], m[6], m[10]]; }), centre = (o) => { const g = o.geometry; g.boundingBox || g.computeBoundingBox(); return box.copy(g.boundingBox).applyMatrix4(o.matrixWorld).getCenter(V()); };
    const at = (o) => app.root.worldToLocal(centre(o)), done = [];
    for (const e of allInteractables()) {
      if (!e.targets?.length || (e.enabled && e.enabled() !== true) || /^truck\.(start|horn|hood)|^generator|^jacks\.|explode/i.test(e.id)) continue; settle(); const buttons = e.targets.filter((o) => o.isMesh).map((o) => at(o)), own = new Set(e.targets), a = place(); settle(); const idle = place();      // what moves by itself (fans, the engine) does not count
      activate(e.id); settle(); const b = place(), c = V(); let n = 0; b.forEach((q, i) => { if (!q.some((v, k) => Math.abs(v - idle[i][k]) > 0.004) || idle[i].some((v, k) => Math.abs(v - a[i][k]) > 1e-5)) return; for (let p = parts[i]; p; p = p.parent) if (own.has(p)) return; const d = at(parts[i]); if (Number.isFinite(d.x)) { c.add(d); n++; } });
      if (n) done.push({ id: e.id, buttons, works: c.divideScalar(n) }); if (getInteractable(e.id).enabled?.() !== false) activate(e.id); settle();
    }
    const bad = [], kind = (id) => id.replace(/[._]?(fl|fr|rl|rr|front|rear|left|right|\d+)$/i, ''); let pairs = 0; for (let i = 0; i < done.length; i++) for (let j = i + 1; j < done.length; j++) { if (kind(done[i].id) !== kind(done[j].id)) continue; for (const p of done[i].buttons) for (const q of done[j].buttons) { if (p.distanceTo(q) > 0.12) continue;
      for (const [k, least] of [['z', 0.8], ['x', 0.8]]) { const d = p[k] - q[k], w = done[i].works[k] - done[j].works[k]; if (Math.abs(d) < 0.012 || Math.abs(w) < least) continue; pairs++; if (d * w < 0) bad.push(`${done[i].id} and ${done[j].id}: ${k === 'z' ? 'from side to side' : 'fore and aft'} their buttons are the other way round than what they work`); } } }
    return { bad: [...new Set(bad)], pairs, n: done.length, windows: done.filter((d) => /^truck\.window/.test(d.id)).length };
  });
  console.log(`   ${r.n} controls move something, ${r.pairs} neighbours compared`); assert.equal(r.windows, 4, 'the windows did not move'); assert.ok(r.pairs >= 4); assert.deepEqual(r.bad, []);
});
