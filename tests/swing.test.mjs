// Everything that opens inside the camper must have the room to open: no door, lid, drawer or tray may pass through a wall, the ceiling,
// the shell or fixed furniture on its way (a wardrobe door once swung out through the rear wall; user, 2026-12-23).
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('doors, lids and drawers do not swing through walls or furniture', { timeout: 100000 }, async (t) => {
  const rig = await openRig(); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), { CAMPER: C } = await import('/src/layout.js'), I = C.interior, { activate, getInteractable } = await import('/src/core/interact.js'), { tickActuators } = await import('/src/core/anim.js');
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

// Two doors that share a post, a drawer under an open door …: whatever is opened after what, nothing may pass through anything else (the pantry and
// the wardrobe door beside it did; user, 2026-12-23). Alone, each still opens all the way, and nothing gets stuck.
test('doors, lids and drawers push or stop each other', { timeout: 100000 }, async (t) => {
  const rig = await openRig(); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const { clashes, allFronts, overlap } = await import('/src/core/clash.js'), { tickActuators } = await import('/src/core/anim.js'), F = allFronts(), out = [], met = [], t0 = performance.now(); window.__app.root.updateMatrixWorld(true); for (const f of F) overlap(f, f);      // works out where each one hangs
    const run = (say) => { for (let i = 0; i < 90; i++) { tickActuators(0.0167); const c = clashes(); if (c.length) { out.push(`${say}: ${c[0].join(' through ')}`); return; } if (!F.some((f) => f.act.moving)) return; } };
    const shut = () => { for (let k = 0; k < 4; k++) { for (const f of F) if (f.act.raw > 0) f.act.close(); run('closing all'); } for (const f of F) if (f.act.raw > 0) { out.push(`${f.name} would not close`); f.act.set(0, { instant: true }); } };
    for (const f of F) { f.act.open(); run(`${f.name} alone`); if (f.act.raw < 1) out.push(`${f.name} alone opens only to ${f.act.raw.toFixed(2)}`); f.act.close(); run(`${f.name} closing`); if (f.act.raw > 0) f.act.set(0, { instant: true }); }
    let pairs = 0; for (const a of F) for (const b of F) { if (a === b || a.at.distanceTo(b.at) > a.reach + b.reach || performance.now() - t0 > 70000) continue; pairs++;
      a.act.open(); run(`${a.name}, then ${b.name}`); b.act.open(); run(`${a.name}, then ${b.name}`); if (a.act.raw < 1 || b.act.raw < 1) met.push(`${a.name} ${a.act.raw.toFixed(2)} + ${b.name} ${b.act.raw.toFixed(2)}`);
      a.act.close(); run(`${a.name} closes beside ${b.name}`); shut(); }
    return { out: [...new Set(out)], met, n: F.length, pairs, ms: Math.round(performance.now() - t0) };
  });
  console.log(`   ${r.n} fronts, ${r.pairs} pairs in ${r.ms} ms; limited each other:\n   ${r.met.join('\n   ')}`); assert.ok(r.n > 20); assert.deepEqual(r.out, []);
});

// A closed front lies ON its cabinet, its back 0 to 3 mm in front of the frame and all its thickness proud (3104, 3096, 3103). The drawer under the dinette
// sat inside the panel (user, 2026-12-24). Rays from just inside the front's edges go straight back: on three sides at least they must meet the frame there
// (where two doors meet there is no post behind the fourth). Set in on purpose: the lids of the cabover ledges (3079, 3083) and the mirror in its own frame.
test('doors and drawer fronts lie on their cabinets, not in them', { timeout: 100000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&only=camperExterior,camperInterior'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), ins = app.parts.camperInterior.group, fronts = [], movers = new Set(), fixed = [], out = [], max = []; app.root.updateMatrixWorld(true);
    ins.traverse((o) => { if (o.isMesh && o.userData.front) { movers.add(o.userData.front.move); if (o.userData.front.id && !/^bed\.ledge|^bath\.medicine/.test(o.userData.front.id)) fronts.push(o); } });
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    ins.traverse((o) => { if (!o.isMesh || !shown(o)) return; for (let p = o; p; p = p.parent) if (movers.has(p)) return; for (const m of [o.material].flat()) m.side = THREE.DoubleSide; fixed.push(o); });
    const ray = new THREE.Raycaster(), a = new THREE.Vector3(), d = new THREE.Vector3(), e = 0.005;
    for (const f of fronts) {
      f.geometry.computeBoundingBox(); const { min, max: hi } = f.geometry.boundingBox, t = hi.z - min.z, L = THREE.MathUtils.lerp, side = {}; d.set(0, 0, -1).transformDirection(f.matrixWorld);
      for (const [n, at] of Object.entries({ left: (k) => [min.x + e, L(min.y, hi.y, k)], right: (k) => [hi.x - e, L(min.y, hi.y, k)], bottom: (k) => [L(min.x, hi.x, k), min.y + e], top: (k) => [L(min.x, hi.x, k), hi.y - e] })) {
        const g = [0.15, 0.32, 0.5, 0.68, 0.85].map((k) => { ray.set(a.set(...at(k), hi.z).applyMatrix4(f.matrixWorld), d); ray.far = 0.2; const h = ray.intersectObjects(fixed, false)[0]; return h ? (h.distance - t) * 1000 : Infinity; }).sort((x, y) => x - y); side[n] = g[2]; }      // the middle one of five
      const ok = Object.values(side).filter((g) => g > -0.05 && g < 3); if (ok.length < 3) out.push(`${f.userData.front.id}: frame behind the front's back at ${Object.entries(side).map(([k, v]) => `${k} ${v === Infinity ? 'none' : v.toFixed(1) + ' mm'}`).join(', ')}`); else max.push(...ok);
    }
    return { out, n: fronts.length, max: Math.max(...max) };
  });
  console.log(`   ${r.n} fronts, at most ${r.max.toFixed(1)} mm in front of their frames`); assert.ok(r.n > 20, `only ${r.n} fronts found`); assert.deepEqual(r.out, []);
});
