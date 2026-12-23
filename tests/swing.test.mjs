// Everything that opens inside the camper must have the room to open: no door, lid, drawer or tray may pass through a wall, the ceiling,
// the shell or fixed furniture on its way (a wardrobe door once swung out through the rear wall; user, 2026-12-23).
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('doors, lids and drawers do not swing through walls or furniture', { timeout: 100000 }, async (t) => {
  const rig = await openRig(); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/node_modules/.vite/deps/three.js'), { CAMPER: C } = await import('/src/layout.js'), I = C.interior, { activate, getInteractable } = await import('/src/core/interact.js'), { tickActuators } = await import('/src/core/anim.js');
    const ins = app.parts.camperInterior.group, fronts = [], inv = new THREE.Matrix4(), out = []; app.root.updateMatrixWorld(true); inv.copy(app.root.matrixWorld).invert();
    ins.traverse((o) => { if (o.isMesh && o.userData.front) fronts.push(o); });
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }, under = (o, a) => { for (let p = o; p; p = p.parent) if (p === a) return true; return false; };
    const movers = new Set(fronts.map((f) => f.userData.front.move)), fixed = []; app.root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !shown(o) || o.userData.noPick || /lining|glass/i.test(o.name) || /curtain/i.test([o.material].flat()[0]?.name || '') || under(o, app.parts.truck?.group)) return; for (let p = o; p; p = p.parent) if (movers.has(p) || p.userData.entry) return; fixed.push(o); });
    const ray = new THREE.Raycaster(), d = new THREE.Vector3(), sides = new Map(); for (const m of fixed) for (const q of [m.material].flat()) if (!sides.has(q)) { sides.set(q, q.side); q.side = THREE.DoubleSide; }
    let n = 0; const t0 = performance.now();
    for (const f of fronts) {
      const { id, move } = f.userData.front, e = getInteractable(id); if (!e || !id || performance.now() - t0 > 70000) continue; const ok = typeof e.enabled === 'function' ? e.enabled() : true; if (ok !== true && ok !== undefined) { out.push(`${id}: not tested (${ok})`); continue; }
      f.geometry.computeBoundingBox(); const b = f.geometry.boundingBox, pts = [], hinge = new THREE.Vector3(), box = new THREE.Vector3(); for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) for (const k of [0, 1]) pts.push(box.set(THREE.MathUtils.lerp(b.min.x, b.max.x, i / 4), THREE.MathUtils.lerp(b.min.y, b.max.y, j / 4), k ? b.max.z : b.min.z).clone()); const on = pts.map(() => f);
      move.traverse((q) => { if (q === f || !q.isMesh || !/pull/i.test([q.material].flat()[0]?.name || '')) return; q.geometry.computeBoundingBox(); const c = q.geometry.boundingBox; for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) { pts.push(new THREE.Vector3(i ? c.max.x : c.min.x, j ? c.max.y : c.min.y, k ? c.max.z : c.min.z)); on.push(q); } });      // and its handle
      const pose = () => { move.updateWorldMatrix(true, true); return pts.map((p, i) => p.clone().applyMatrix4(on[i].matrixWorld)); }; let last = pose(); const start = last; n++; let bad = null; activate(id);
      for (let s = 0; s < 150 && !bad; s++) { tickActuators(0.02); if (s % 4) continue; const now = pose();
        for (let i = 0; i < pts.length && !bad; i++) { const a = last[i], q = now[i]; if (start[i].distanceTo(q) < 0.03) continue;
          const g = q.clone().applyMatrix4(inv); if (g.x < I.xRear + 0.001 || Math.abs(g.z) > I.zRight + 0.004 || g.y > C.ceilingY + 0.002 || g.y < C.floorY) { bad = `leaves the cabin at x ${g.x.toFixed(2)}, y ${g.y.toFixed(2)}, z ${g.z.toFixed(2)}`; break; }
          d.subVectors(q, a); const L = d.length(); if (L < 1e-4) continue; ray.set(a, d.normalize()); ray.near = 0.0005; ray.far = L; const h = ray.intersectObjects(fixed, false)[0]; if (h) { const w = h.point.clone().applyMatrix4(inv); bad = `goes through ${h.object.name || h.object.parent?.name} at x ${w.x.toFixed(2)}, y ${w.y.toFixed(2)}, z ${w.z.toFixed(2)}`; } }
        last = now; }
      if (bad) out.push(`${id}: ${bad}`); for (let s = 0; s < 160; s++) tickActuators(0.02); if (/open|out|lifted/i.test(String(getInteractable(id).state?.() ?? ''))) { activate(id); for (let s = 0; s < 160; s++) tickActuators(0.02); }
    }
    for (const [q, v] of sides) q.side = v; return { out, n, fronts: fronts.length, ms: Math.round(performance.now() - t0) };
  });
  console.log(`   ${r.n} of ${r.fronts} fronts opened in ${r.ms} ms`); assert.ok(r.n > 20, `only ${r.n} fronts found`); assert.deepEqual(r.out, []);
});
