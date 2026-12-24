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
