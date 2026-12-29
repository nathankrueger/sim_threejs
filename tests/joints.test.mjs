// The fronts along the aisle are closed: boards that touch in reality touch here too. Joints beside and under the oven drawer once stood 2 to 9 mm open, one could look into the dark
// behind them, and the white strip beside the fridge ended 20 cm above the floor (user, 2026-12-24). Fine rows of rays leave the aisle at knee height for both sides, straight on and
// aslant; where they pass the plane of the panels by more than 4 mm, there is a hole. JOINTS=all lists every hole found, the allowed ones too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('no gaps between the boards along the aisle, from the carpet to the counter', { timeout: 200000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge&only=camperExterior,camperInterior'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), { K } = await import('/src/camper/interior/kit.js'), { DINETTE: D } = await import('/src/camper/interior/dinette.js'), { KITCHEN: Q } = await import('/src/camper/interior/kitchen/cabinets.js'), { BATH: B } = await import('/src/camper/interior/bath/index.js'), { acceleratePicking } = await import('/src/truck/merge.js');
    app.root.updateMatrixWorld(true); const ins = app.parts.camperInterior.group, M = app.root.matrixWorld, inv = M.clone().invert(), V = THREE.Vector3, list = [], box = new THREE.Box3(); acceleratePicking(ins);
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }, name = (o) => { const n = []; for (let p = o; p && n.length < 2 && p !== ins; p = p.parent) if (p.name || p.userData.front) n.push(p.userData.front?.id || p.name); return n.join(' < ') || o.material.name; };
    ins.traverse((o) => { if (o.isMesh && shown(o) && o.geometry?.attributes?.position) { box.setFromObject(o).applyMatrix4(inv); if (box.min.y < 2.4 && box.max.y > K.F) list.push([o, box.clone()]); } });
    const ray = new THREE.Raycaster(), o = new V(), d = new V(), p = new V(), holes = {}; ray.camera = app.camera; ray.far = 2.5;
    // [side, x from, x to, y from, y to, plane of the panels]: the kitchen's low part, the column behind it, the spice cabinet with the rear bench, the strip beside the bath door, the front bench
    const Y0 = K.F + 0.024, zones = [['kitchen', K.partX[1] + 0.004, 1.300, Y0, K.CT - 0.040, K.KB], ['column', -1.500, K.partX[0] - 0.005, Y0, K.CT - 0.040, K.KF], ['controls', K.xR + 0.03, -1.500, Y0 + 0.012, K.CT - 0.040, K.KF],
      ['spice cabinet and rear bench', B.pantry[0] + 0.004, D.rear.x1 - 0.002, Y0, K.seatBase - 0.004, D.zA], ['strip beside the bath door', B.door[1] + 0.004, B.pantry[0] - 0.002, Y0, 2.30, D.zA - 0.012], ['front bench', D.front.x0 + 0.032, 1.300, K.stepTop + 0.006, K.seatBase - 0.004, D.zA]];
    let n = 0; const S = 0.001, t0 = performance.now();
    for (const [side, x0, x1, y0, y1, zp] of zones) {
      const s = Math.sign(zp), near = list.filter(([, b]) => (s > 0 ? b.max.z > zp - 0.12 : b.min.z < zp + 0.12) && b.max.x > x0 - 0.3 && b.min.x < x1 + 0.3); let row1 = near;      // row1: what a row of rays can meet at all
      const cast = (x, y, a, b) => { n++; d.set(a, b, s).normalize(); o.set(x - a * 0.14, y - b * 0.14, zp - s * 0.14); ray.set(p.copy(o).applyMatrix4(M), d.transformDirection(M)); ray.far = 0.144 * Math.hypot(a, b, 1); if (ray.intersectObjects(row1, false).length) return [0, null]; ray.far = 2.5;      // closed: something stands in the plane. Else, how far does one see
        const h = ray.intersectObjects(row1, false)[0]; if (!h) return [9, null]; return [(p.copy(h.point).applyMatrix4(inv).z - zp) * s, h.object]; };
      const row = (len, at, key) => { let from = null, deep = 0, what = null; for (let i = 0; i <= len; i++) { const [z, m] = i < len ? at(i) : [0, null]; if (z > 0.004) { if (from === null) from = i; if (z > deep) { deep = z; what = m; } } else if (from !== null) { const w = (i - from) * S; const k = key((from + i) / 2, w); const e = (holes[k] ||= { side, n: 0, wide: 0, deep: 0, what: '' }); e.n++; if (w > e.wide) e.wide = w; if (deep > e.deep) { e.deep = deep; e.what = what ? name(what) : 'nothing'; } from = null; deep = 0; } } };
      for (let y = y0; y < y1; y += 0.043) { row1 = near.filter(([, b]) => b.min.y <= y && b.max.y >= y).map(([m]) => m); for (const a of [0, 0.55, -0.55]) row(Math.floor((x1 - x0) / S), (i) => cast(x0 + i * S, y, a, 0), (i) => `${side}: upright at x ${(x0 + i * S).toFixed(2)}`); }
      for (let x = x0 + 0.01; x < x1; x += 0.061) { row1 = near.filter(([, b]) => b.min.x <= x && b.max.x >= x).map(([m]) => m); for (const b of [0, -0.6, 0.25]) row(Math.floor((y1 - y0) / S), (i) => cast(x, y0 + i * S, 0, b), (i) => `${side}: level at y ${(y0 + i * S - K.F).toFixed(2)} above the floor`); }
    }
    // the white paper on the partition's step and the wood of its edge reach the floor
    ray.far = 2.5; const strip = []; for (let y = K.F + 0.022; y < K.CT - 0.045; y += 0.02) for (const [w, x, z, a] of [['paper', K.partX[1], (K.KF + K.KB) / 2 + 0.004, -1], ['edge', K.partX[0] + 0.004, K.KF - 0.004, 0]]) {
      if (a) { o.set(x + 0.02, y, z - 0.02); d.set(-1, 0, 1).normalize(); } else { o.set(x, y, z - 0.2); d.set(0, 0, 1); } ray.set(p.copy(o).applyMatrix4(M), d.transformDirection(M)); const h = ray.intersectObjects(list.map(([m]) => m), false)[0]; const q = h && p.copy(h.point).applyMatrix4(inv), ok = q && (a ? /wallpaper/.test(h.object.material.name + h.object.name) && Math.abs(q.x - x) < 0.001 : q.z < K.KF - 0.004); if (!ok) strip.push(`${w} at ${(y - K.F).toFixed(2)} above the floor: ${h ? name(h.object) : 'nothing'}`); }
    return { n, sec: ((performance.now() - t0) / 1000).toFixed(1), holes, strip, pairs: [(Q.sinkDoorsX[0] + Q.sinkDoorsX[1]) / 2, (Q.wardX[0] + Q.wardX[1]) / 2], flush: { x: [D.rear.x0 + 0.056, D.rear.x1 - 0.083], y: [1.694 - K.F, 1.931 - K.F] } };
  });
  // Real gaps: between two doors that meet, with no post behind it (2338, 3092), and 2 mm all round the bench's drawer, whose front lies inside its opening (2818)
  const pair = (k) => { const m = /upright at x (\S+)/.exec(k), l = /level at y (\S+)/.exec(k), near = (a, v, d) => a.some((x) => Math.abs(x - v) < d), bench = /rear bench/.test(k) && r.holes[k].wide < 0.0031; return (m && (near(r.pairs, +m[1], 0.012) || (bench && near(r.flush.x, +m[1], 0.008)))) || (l && bench && near(r.flush.y, +l[1], 0.008)); };
  const say = ([k, e]) => `${k}: ${(e.wide * 1000).toFixed(1)} mm wide, ${e.deep > 5 ? 'open' : (e.deep * 1000).toFixed(0) + ' mm deep'}, seen ${e.n} times, behind it ${e.what}`, all = Object.entries(r.holes).sort((a, b) => b[1].n - a[1].n);
  if (process.env.JOINTS) console.log(all.map((e) => (pair(e[0]) ? '(real) ' : '') + say(e)).join('\n')); console.log(`   ${r.n} rays in ${r.sec} s, ${all.length} holes, ${all.filter(([k]) => pair(k)).length} of them real: a pair of doors, a drawer inside its opening`);
  assert.deepEqual(r.strip, [], 'the strip beside the fridge does not run down to the floor'); assert.deepEqual(all.filter(([k]) => !pair(k)).map(say), []);
});

// "tv is floating, there is no gap in reality of course" (user, 2026-12-24): the plate at the end of the arm stood 1 cm off the TV's back. In every position of the arm, and on the way:
// the plate lies flat on the back, the wall plate on its box, and down through each of the three joints one part lies on the next.
test('the TV is screwed to its arm and the arm to the wall', { timeout: 100000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&only=camperExterior,camperInterior'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), { activate } = await import('/src/core/interact.js'), { tickActuators } = await import('/src/core/anim.js'), ins = app.parts.camperInterior.group, V = THREE.Vector3;
    const by = (n) => { let f; ins.traverse((o) => { if (o.name === n) f ||= o; }); return f; }, back = by('tvBack'), bracket = by('tvBracket'), head = bracket.parent.parent, elbow = head.parent.parent, base = elbow.parent.parent, arm = [], fixed = [];
    const under = (o) => { for (let p = o; p; p = p.parent) if (p === base) return true; return false; }, shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }, near = new THREE.Box3().setFromCenterAndSize(base.getWorldPosition(new V()), new V(0.2, 0.3, 0.4));
    ins.traverse((o) => { if (!o.isMesh || /^tvStrap/.test(o.name) || !shown(o)) return; const mine = under(o); if (!mine && !new THREE.Box3().setFromObject(o).intersectsBox(near)) return; for (const m of [o.material].flat()) m.side = THREE.DoubleSide; (mine ? arm : fixed).push(o); });
    const ray = new THREE.Raycaster(), o = new V(), d = new V(), n = new V(), worst = { back: 0, wall: 0, joint: 0 }, bad = [], add = (k, g, say) => { worst[k] = Math.max(worst[k], g); if (g > 1) bad.push(`${say}: ${g.toFixed(1)} mm`); };
    /** the widest piece of air between two solids along a ray, in mm; `first`: how far the first solid is; `start`: how many solids the ray begins in */
    const air = (list, far, start = 0) => { ray.set(o, d); ray.far = far; let inside = start, end = null, wide = 0, first = Infinity; for (const [s, w] of ray.intersectObjects(list, false).map((h) => [h.distance, n.copy(h.face.normal).transformDirection(h.object.matrixWorld).dot(d) < 0 ? 1 : -1]).sort((p, q) => p[0] - q[0] || q[1] - p[1])) { if (w > 0) { first = Math.min(first, s); if (!inside && end !== null) wide = Math.max(wide, s - end); inside++; } else { inside = Math.max(0, inside - 1); end = s; } } return { wide: wide * 1000, first }; };
    const look = (pose) => { app.root.updateMatrixWorld(true); bracket.geometry.computeBoundingBox(); const b = bracket.geometry.boundingBox;
      for (const [y, z] of [[-0.052, -0.040], [-0.052, 0.040], [0.052, -0.040], [0.052, 0.040], [-0.030, 0.012]]) { o.set(b.max.x - 0.002, y, z).applyMatrix4(bracket.matrixWorld); d.set(1, 0, 0).transformDirection(bracket.matrixWorld); add('back', air([bracket, back], 0.06).wide || (ray.intersectObject(back, false).length ? 0 : 99), `${pose}, between plate and TV`);
        base.getWorldPosition(o); o.x -= 0.010; o.y += y * 0.8 - 0.010; o.z += z * 1.6; d.set(-1, 0, 0); const w = air(fixed, 0.045); add('wall', w.first < 0.0325 ? w.wide : 99, `${pose}, between wall plate and box`); }
      for (const [name, joint] of [['wall', base], ['elbow', elbow], ['TV', head]]) for (const a of [0.4, 2.5, 4.6]) { joint.getWorldPosition(o); o.x += Math.cos(a) * 0.0080; o.z += Math.sin(a) * 0.0080; o.y += name === 'wall' ? 0.0125 : 0.06; d.set(0, -1, 0); add('joint', air(arm, 0.16, name === 'wall' ? 1 : 0).wide, `${pose}, in the joint at the ${name}`); } };      // down through the joint, 8 mm beside the middle of its bolt (the barrels are 18 mm thick: 3086); at the wall from the first tube on, because folded away the second one lies over it
    look('stowed'); let count = 1; const go = (say) => { for (let i = 0; i < 130; i++) { tickActuators(0.02); if (i % 8 === 0) { look(say); count++; } } }, at = [];
    activate('tv.pin'); go('stowed'); for (const [i, say] of [[1, 'to the opening'], [2, 'to the bed'], [0, 'back']]) { activate('tv.arm', i); go(say); head.getWorldPosition(o); at.push(`${say} ${o.x.toFixed(2)}, ${o.z.toFixed(2)}`); }
    return { worst, count, at, bad: [...new Set(bad)] };
  });
  console.log(`   ${r.count} positions (TV end of the arm: ${r.at.join('; ')}); air at most: plate to TV ${r.worst.back.toFixed(2)} mm, wall plate to box ${r.worst.wall.toFixed(2)} mm, inside a joint ${r.worst.joint.toFixed(2)} mm`); assert.deepEqual(r.bad, []);
});

test('the pale bead round the closet beside the bed closes up to the ceiling cloth', { timeout: 100000 }, async (t) => {
  // it ended 2 mm below the cloth, and a strip of dark wood showed between the two (user, 2026-12-26). Looked at from the bed as one does, from below upward: once the bead has begun, only bead or cloth may follow
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge&nobatch&only=camperExterior,camperInterior'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), { K } = await import('/src/camper/interior/kit.js'), { CLOSET_X, CLOSET_Z, E } = await import('/src/camper/interior/bed/common.js'), { acceleratePicking } = await import('/src/truck/merge.js'), V = (...q) => new THREE.Vector3(...q), M = app.root.matrixWorld, ray = new THREE.Raycaster(), bad = []; app.root.updateMatrixWorld(true); acceleratePicking(app.root);
    const list = []; app.root.traverse((o) => { if (o.isMesh && o.visible && o.geometry?.attributes?.position) list.push(o); }); let seen = 0;
    const look = (x, z, ox, oz, name) => { let any = false; for (const [far, low] of [[0.35, 0.22], [0.15, 0.30], [0.60, 0.12]]) { const eye = V(x + ox * far, K.ceil(x, z) - low, z + oz * far).applyMatrix4(M); let bead = false; for (let k = 0; k <= 60; k++) { const q = V(x, K.ceil(x, z) - 0.018 + k * 0.0005, z).applyMatrix4(M); ray.set(eye, q.sub(eye).normalize()); const h = ray.intersectObjects(list, false)[0], m = [h?.object.material].flat()[0]?.name || ''; if (/jointBead/.test(m)) { bead = any = true; seen++; } else if (bead && !/ceilingFelt/.test(m)) { bad.push(`${name}: ${m} above the bead at x ${x.toFixed(2)}, z ${z.toFixed(2)}`); break; } } } if (!any) bad.push(`${name}: no bead at x ${x.toFixed(2)}, z ${z.toFixed(2)}`); };      // from one direction or another something may stand in the way
    for (let x = E + 0.11; x < CLOSET_X - 0.01; x += 0.03) look(x, -CLOSET_Z, 0, 1, 'front'); for (let z = CLOSET_Z + 0.02; z < 1.04; z += 0.02) look(CLOSET_X, -z, 1, 0, 'side');
    return { seen, bad: [...new Set(bad)] };
  });
  console.log(`   the bead was hit ${r.seen} times`); assert.ok(r.seen > 200); assert.deepEqual(r.bad.slice(0, 6), []);
});

// "the white stuff here fills the seam, its not a gap" (owner, 2026-12-29): the step's edge was rounded off just where it meets the bench, and the bead hung in the air beside a dark slit. All along every bead, rays
// leave its middle in 36 directions: one part alone is met by a third of them at most, a corner between two parts by more than half.
test('every white bead lies in the corner between two parts, all along', { timeout: 100000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge&only=camperExterior,camperInterior'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), V = THREE.Vector3, { DINETTE } = await import('/src/camper/interior/dinette.js'), ins = app.parts.camperInterior.group; app.root.updateMatrixWorld(true); const M = app.root.matrixWorld, inv = M.clone().invert(), solid = [];
    ins.traverse((o) => { if (!o.isMesh || !o.geometry?.attributes?.position) return; for (let p = o; p; p = p.parent) if (!p.visible) return; if (!/Beads?$/.test(o.name) && !o.userData.noPick) solid.push([o, new THREE.Box3().setFromObject(o).applyMatrix4(inv).expandByScalar(0.006)]); });
    const ray = new THREE.Raycaster(), a = new V(), b = new V(), p = new V(), u = new V(), v = new V(), w = new V(), d = new V(), bad = []; ray.camera = app.camera; ray.far = 0.0032 + 0.0004; let n = 0, least = 36;
    for (const [from, to] of DINETTE.beads) { a.set(...from); b.set(...to); w.subVectors(b, a); const len = w.length(); w.normalize(); u.set(Math.abs(w.y) > 0.9 ? 1 : 0, Math.abs(w.y) > 0.9 ? 0 : 1, 0).cross(w).normalize(); v.crossVectors(w, u); let open = 0, at = null;
      for (let s = 0.02; s < len - 0.01; s += 0.02) { p.copy(a).addScaledVector(w, s); const near = solid.filter(([, q]) => q.containsPoint(p)).map(([o]) => o); let hit = 0; const c = p.clone().applyMatrix4(M);
        for (let k = 0; k < 36; k++) { const f = k * Math.PI / 18; d.copy(u).multiplyScalar(Math.cos(f)).addScaledVector(v, Math.sin(f)).transformDirection(M); ray.set(c, d); if (ray.intersectObjects(near, false).length) hit++; } n++; least = Math.min(least, hit); if (hit < 16) { open += 0.02; at ||= p.toArray().map((q) => +q.toFixed(3)); } }
      if (open > 0.03) bad.push(`${from.map((q) => q.toFixed(3))} to ${to.map((q) => q.toFixed(3))}: open for ${(open * 100).toFixed(0)} of ${(len * 100).toFixed(0)} cm, first at ${at}`); }
    return { n, beads: DINETTE.beads.length, least, bad };
  });
  console.log(`   ${r.beads} beads, ${r.n} places, at least ${r.least} of 36 rays meet something`); assert.ok(r.beads >= 8); assert.deepEqual(r.bad, []);
});
