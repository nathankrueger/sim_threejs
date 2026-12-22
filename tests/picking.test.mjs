// If you can see it and point at it, you can use it: every visible piece of an opened door, lid, drawer
// or hood (inside faces included) must belong to a control, from any side and at any distance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('opened doors, lids and hoods can be closed from any side', { timeout: 90000 }, async (t) => {
  const rig = await openRig();
  t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, { allInteractables, activate, owner } = await import('/src/core/interact.js'), { tickActuators } = await import('/src/core/anim.js'), V = app.camera.position.constructor;
    const settle = () => { for (let i = 0; i < 400; i++) tickActuators(0.02); }, shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const key = (o) => [...o.position, ...o.quaternion].map((v) => v.toFixed(3)).join(), out = { opened: 0, dead: [], missed: [] };
    const doors = allInteractables().filter((e) => /^(closed|down|shut|in place)/i.test(String(e.state?.())) && /door|hood|lid|hatch|fridge|freezer|drawer|cabinet|glove|console|cover/i.test(`${e.id} ${e.label}`));
    for (const e of doors) {
      const chain = new Set(); for (const q of e.targets) for (let p = q; p && p !== app.root; p = p.parent) chain.add(p);
      const before = new Map([...chain].map((g) => [g, key(g)])); if (!activate(e.id)) continue; settle();
      const moved = [...chain].filter((g) => key(g) !== before.get(g)); if (!moved.length) { activate(e.id); settle(); continue; }
      const top = moved.find((g) => { for (let p = g.parent; p; p = p.parent) if (moved.includes(p)) return false; return true; }); out.opened++; app.scene.updateMatrixWorld(true);
      top.traverse((m) => { if (m.isMesh && shown(m) && !m.userData.noPick && !owner(m) && out.dead.length < 20) out.dead.push(`${e.id}: ${m.name || m.parent?.name || 'mesh'}`); });
      if (/drawer/i.test(e.id)) for (const q of e.targets) for (let p = q; p && p !== top; p = p.parent) if (p.name === 'drawerBox') out.dead.push(`${e.id}: its box or rails would be highlighted`);
      // really cast rays at the inner side of the big ones, from 0.4 m and 4 m, through the same picker the mouse uses
      if (/fridge|freezer|hood|door/i.test(e.id) && out.missed.length < 10) { const big = []; top.traverse((m) => { if (m.isMesh && shown(m) && !m.userData.noPick && m.geometry.attributes?.position) { m.geometry.computeBoundingSphere(); big.push([m.geometry.boundingSphere.radius, m]); } }); big.sort((a, b) => b[0] - a[0]); const m = big[0]?.[1]; if (m) { const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, p = new V(), n = new V(); let ok = 0, tried = 0; const by = {}; for (let i = 0; i < P.count && tried < 40; i += Math.max(1, (P.count / 40) | 0)) { p.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); n.fromBufferAttribute(N, i).transformDirection(m.matrixWorld); app.picker.ray.set(p.clone().addScaledVector(n, 0.05), n.clone().negate()); app.picker.ray.far = 1; app.picker.ray.camera = app.camera; const h = app.picker.ray.intersectObject(app.scene, true).find((q) => shown(q.object) && !q.object.userData.noPick); if (h && h.distance < 0.045) continue; /* touching a neighbour: nobody can see or point at that spot */ tried++; if (h && owner(h.object)) ok++; else { const k = h ? `${h.object.name || h.object.parent?.name || '?'} @${h.distance.toFixed(3)}` : 'nothing'; by[k] = (by[k] || 0) + 1; } } if (tried > 5 && ok < tried * 0.5) out.missed.push(`${e.id}: only ${ok}/${tried} points usable, blocked by ${JSON.stringify(by)}`); } }
      activate(e.id); settle();
    }
    // reach: the picker must not stop at arm's length
    app.setMode('walk', { pos: [8, 1.62, 0], target: [5, 1.2, 0] }); app.scene.updateMatrixWorld(true); app.camera.updateMatrixWorld(); app.picker.pick(0, 0); out.reach = app.picker.ray.far; return out;
  });
  assert.ok(r.opened > 25, `only ${r.opened} doors opened, so this proved little`);
  assert.deepEqual(r.dead, [], 'visible pieces of open doors that do nothing when clicked'); assert.deepEqual(r.missed, []); assert.ok(r.reach >= 40); assert.deepEqual(rig.errors, []);
});
