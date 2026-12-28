// Nothing that belongs outside (compartment boxes, tanks, hardware) may poke into the living space, and
// nothing from the living space may poke out through the shell. Checks the real triangles, so merged
// meshes can't hide a problem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('outside parts stay out of the camper, inside parts stay in', { timeout: 90000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge');
  t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, { CAMPER: C, OPENINGS: O, ceilingYAt } = await import('/src/layout.js'), I = C.interior, V = app.camera.position.constructor, M4 = app.root.matrixWorld.constructor;
    app.scene.updateMatrixWorld(true); const inv = new M4().copy(app.root.matrixWorld).invert(), m = new M4(), v = [new V(), new V(), new V()], c = new V();
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const nameOf = (o) => { const n = []; for (let p = o; p && n.length < 4; p = p.parent) if (p.name) n.push(p.name); return n.join(' < ') || o.type; };
    // openings legitimately contain outside hardware: windows, door, skylight, roof fans, AC
    const near = (p, x, y, z) => (!x || (p.x > x[0] && p.x < x[1])) && (!y || (p.y > y[0] && p.y < y[1])) && (!z || (p.z > z[0] && p.z < z[1])), pad = (a, d) => [a[0] - d, a[1] + d];
    // compartments that really do sit inside closed furniture (the outdoor shower's box: between the wall and the bath's liner at z -1.145), and the shell's own inner skin
    const hidden = (p) => (p.z > 0.5 && p.y < C.floorY + 0.9) || (p.x > -0.7 && p.z < -0.17 && p.y < C.floorY + 0.62)
      || near(p, pad(O.compartments.fridgeAccess.x, 0.06), pad(O.compartments.fridgeAccess.y, 0.06), [1.08, 9])      // behind the fridge
      || near(p, O.compartments.shower.x, O.compartments.shower.y, [-9, -1.150]), structure = /camperShell|camperBasement|shellLining|noseUpper|noseLower|^ceiling|^innerWall|^camperExterior/;
    const allowed = (p) => p.y > ceilingYAt(p.x, p.z) - 0.04 || (p.y > ceilingYAt(p.x, p.z) - 0.14 && ['heki', 'mainFan', 'bathFan', 'ac'].some((k) => Math.abs(p.x - O.roof[k].x) < 0.46 && Math.abs(p.z - O.roof[k].z) < 0.46)) || (p.x > 2 && app.zoneOf(new V().copy(p).applyMatrix4(app.root.matrixWorld)) !== 1) ||      // above the bent ceiling; on the outside of the sloping nose
      Object.values(O.windows).some((w) => (w.wall === 'front' ? near(p, [I.xFront - 0.2, 9], pad(w.y, 0.14), pad(w.z, 0.14)) : near(p, pad(w.x, 0.14), pad(w.y, 0.14), w.wall === 'left' ? [-9, I.zLeft + 0.12] : [I.zRight - 0.12, 9]))) || near(p, [-9, I.xRear + 0.3], null, pad(O.entryDoor.frameZ, 0.08));
    const out = {}, add = (k, p) => { const e = (out[k] ||= { n: 0, min: [9, 9, 9], max: [-9, -9, -9] }); e.n++; [p.x, p.y, p.z].forEach((q, i) => { e.min[i] = Math.min(e.min[i], +q.toFixed(2)); e.max[i] = Math.max(e.max[i], +q.toFixed(2)); }); };
    const g = app.parts.camperExterior.group || app.root.getObjectByName('camperExterior'), d = 0.004;   // millimetres count: 2 mm of a box edge is a visible line on a wall
    g.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.position || !shown(o) || o.userData.noPick || structure.test(nameOf(o))) return;
      const G = o.geometry, P = G.attributes.position, X = G.index, n = Math.min(X ? X.count : P.count, G.drawRange.start + G.drawRange.count); m.multiplyMatrices(inv, o.matrixWorld);
      for (let i = G.drawRange.start; i + 2 < n; i += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(v[k].fromBufferAttribute(P, X ? X.getX(i + k) : i + k).applyMatrix4(m)); c.multiplyScalar(1 / 3);
        const lower = c.x > I.xRear + d && c.x < I.xFront - d && c.y > C.floorY + d && c.y < C.ceilingY - d && Math.abs(c.z) < I.zRight - d && (c.y > C.wingFloorY + d || Math.abs(c.z) < I.basementInnerHalf - d);
        const over = c.x >= I.xFront - d && c.x < C.noseProfile.lowerFront.x - 0.2 && c.y > C.bedPlatformY + d && c.y < C.ceilingY - 0.25 && Math.abs(c.z) < I.zRight - d;
        if ((lower || over) && !allowed(c) && !hidden(c)) add(nameOf(o), c); }
    });
    return out;
  });
  const list = Object.entries(r).sort((a, b) => b[1].n - a[1].n).map(([k, e]) => `${k}: ${e.n} triangles, x ${e.min[0]}..${e.max[0]}  y ${e.min[1]}..${e.max[1]}  z ${e.min[2]}..${e.max[2]}`);
  assert.equal(list.length, 0, `outside parts inside the living space:\n  ${list.slice(0, 40).join('\n  ')}`);
});

test('no inside part pokes out through the camper shell', { timeout: 200000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge');
  t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, { CAMPER: C, OPENINGS: O } = await import('/src/layout.js'), { acceleratePicking } = await import('/src/truck/merge.js'), V = app.camera.position.constructor;
    app.scene.updateMatrixWorld(true);
    const ext = app.root.getObjectByName('camperExterior'), int = app.root.getObjectByName('camperInterior'), shell = []; ext.traverse((o) => { if (o.isMesh && /camperShell/.test(o.name)) shell.push(o); });
    acceleratePicking(ext); const ray = app.picker.ray, a = new V(), d = new V(), out = {}, seen = new Set(), n = new V();
    ray.camera = app.camera;
    const inOpening = (p) => { const pad = 0.16; for (const w of Object.values(O.windows)) { if (w.wall === 'front' ? p.x > 1.2 && p.x < 1.5 && p.y > w.y[0] - pad && p.y < w.y[1] + pad : p.x > w.x[0] - pad && p.x < w.x[1] + pad && p.y > w.y[0] - pad && p.y < w.y[1] + pad && Math.abs(p.z) > 1.05) return true; } const h = O.roof; for (const k of ['heki', 'mainFan', 'bathFan', 'ac']) { const q = h[k]; if (q && p.y > 3.1 && Math.abs(p.x - q.x) < 0.5 && Math.abs(p.z - q.z) < 0.5) return true; } return p.x < -2.0 && p.z > -0.45 && p.z < 0.6; };
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    int.traverse((o) => {
      if (!o.isMesh || !shown(o) || !o.geometry?.attributes?.position) return; const P = o.geometry.attributes.position, step = Math.max(1, Math.floor(P.count / 1500)); let bad = 0, worst = 0, at = null;
      for (let i = 0; i < P.count; i += step) { a.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (a.y < 2.0 || inOpening(a) || (a.x < 2.3 && Math.abs(a.z) < 1.0 && a.y < 3.2)) continue; const k = `${a.x.toFixed(2)},${a.y.toFixed(2)},${a.z.toFixed(2)}`, key = o.uuid + k; if (seen.has(key)) continue; seen.add(key);
        // from the part toward the middle of the cabin: crossing the shell's OUTER face from outside means the part is out there
        d.set(Math.min(2.4, Math.max(-1.6, a.x)), Math.min(2.75, Math.max(2.4, a.y)), 0).sub(a); const L = d.length(); d.normalize(); ray.set(a, d); ray.near = 0.002; ray.far = L; let hit = null; for (const m of shell) for (const h of ray.intersectObject(m, false)) { n.copy(h.face.normal).transformDirection(m.matrixWorld); if (n.dot(d) < -0.05 && (!hit || h.distance < hit.distance)) hit = h; }
        if (hit && hit.distance > 0.006) { bad++; if (hit.distance > worst) { worst = hit.distance; at = k; } } }
      ray.near = 0; if (bad) { const nm = []; for (let p = o; p && nm.length < 3; p = p.parent) if (p.name) nm.push(p.name); out[`${nm.join(' < ')} (${o.material.name})`] = `${bad} points, up to ${(worst * 1000).toFixed(0)} mm out, at ${at}`; }
    });
    return { shell: shell.map((m) => m.name), out };
  });
  assert.ok(r.shell.length, 'shell mesh not found');
  const list = Object.entries(r.out).map(([k, v]) => `${k}: ${v}`);
  assert.equal(list.length, 0, `inside parts sticking out of the camper (shell: ${r.shell.join(', ')}):\n  ${list.slice(0, 40).join('\n  ')}`);
});

// The cabin's own ceiling and walls are not drawn from outside, but they throw shadows: where the ceiling's cloth and the rear wall came out through the rounded rear corners, a thin dark
// slit stood in the smooth side wall below the roof (user, 2026-12-24). Rays from outside must meet the outer skin first, and a good millimetre before anything else.
test('the cabin\'s ceiling and walls stay inside the outer skin', { timeout: 100000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge&only=camperExterior'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), list = [], ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), out = {}; let shell, n = 0, least = 9; app.root.updateMatrixWorld(true);
    app.parts.camperExterior.group.traverse((m) => { if (m.name === 'camperShell') shell = m; else if (m.isMesh && /^(ceiling|innerWall|noseUpper|noseLower|bedPlatformBase|wingFloor)/.test(m.name)) { m.material = m.material.clone(); m.material.side = THREE.DoubleSide; list.push(m); } });
    const scan = (x, y, z, dx, dy, dz) => { o.set(x, y, z).applyMatrix4(app.root.matrixWorld); d.set(dx, dy, dz).transformDirection(app.root.matrixWorld); ray.set(o, d); const s = ray.intersectObject(shell, false)[0]; if (!s) return; ray.far = s.distance + 0.0015; const h = ray.intersectObjects(list, false)[0]; ray.far = Infinity; n++; if (!h) return;
      const p = app.root.worldToLocal(h.point).toArray().map((q) => q.toFixed(3)).join(', '), e = (out[h.object.name] ||= { n: 0, worst: -9, at: '' }), g = (s.distance - h.distance) * 1000; e.n++; if (g > e.worst) { e.worst = g; e.at = p; } };
    for (const s of [1, -1]) {
      for (let y = 2.60; y < 3.30; y += 0.015) { for (let x = -2.118; x < -1.95; x += 0.004) scan(x, y, s * 2, 0, 0, -s); for (let z = 1.10; z < 1.235; z += 0.004) scan(-3, y, s * z, 1, 0, 0); }      // the rear corners, from the side and from behind
      for (let y = 1.70; y < 3.30; y += 0.04) for (let x = -1.95; x < 3.38; x += 0.04) scan(x, y, s * 2, 0, 0, -s);
      for (let x = -2.11; x < 3.38; x += 0.02) for (let z = 1.06; z < 1.23; z += 0.01) scan(x, 4.5, s * z, 0, -1, 0); }      // the edges of the roof and the nose, from above
    return { n, meshes: list.length, out: Object.entries(out).map(([k, e]) => `${k}: ${e.n} rays, up to ${e.worst.toFixed(1)} mm outside, at ${e.at}`) };
  });
  console.log(`   ${r.n} rays, ${r.meshes} pieces of the inner skin`); assert.ok(r.n > 10000 && r.meshes >= 8); assert.deepEqual(r.out, []);
});

test('in the bath there is nothing but the bath: no ceiling cloth, no wallpaper, no shell', { timeout: 90000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge');
  t.after(() => rig.close());
  const seen = await rig.page.evaluate(async () => {
    const app = window.__app, { M } = await import('/src/camper/interior/bath/mold.js'), { acceleratePicking } = await import('/src/truck/merge.js'), V = app.camera.position.constructor;
    app.scene.updateMatrixWorld(true); acceleratePicking(app.root); const ray = app.picker.ray, d = new V(), out = {}, list = []; ray.camera = app.camera;
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    app.root.traverse((o) => { if (o.isMesh && shown(o) && o.geometry?.attributes?.position) list.push(o); });
    // rays from eye height in all upward directions; what they meet first
    for (const [x, z] of [[-1.35, -0.55], [-1.10, -0.50], [-1.60, -0.60]]) for (let i = 0; i < 900; i++) {
      const u = 0.12 + 0.88 * ((i + 0.5) / 900), f = i * 2.39996, r = Math.sqrt(1 - u * u); d.set(r * Math.cos(f), u, r * Math.sin(f)); ray.set(new V(x, 3.0, z), d); ray.near = 0; ray.far = 2;
      const h = ray.intersectObjects(list, false)[0]; if (h && h.point.z < M.zD && /^(ceiling|innerWall|rearInner|camperShell|shellLining)/.test(h.object.name)) { const e = (out[h.object.name] ||= { n: 0, at: h.point.toArray().map((q) => +q.toFixed(3)) }); e.n++; }
    }
    return out;
  });
  assert.deepEqual(seen, {}, 'seen from inside the bath: ' + JSON.stringify(seen));
});

// The wet bath's pan lies between the wheel wells right inside the outer skin. A lip of that skin 0.7 mm behind the pan's side came through between the points of its surface as a dark dashed line. The moulded unit is
// described by a formula (bath/mold.js): every spot of every outside part near it has to lie a good millimetre behind its surface.
test('the outside stays behind the wet bath\'s moulded unit', { timeout: 120000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge&only=camperExterior'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, { tubDistance, M } = await import('/src/camper/interior/bath/mold.js'), V = app.camera.position.constructor, M4 = app.root.matrixWorld.constructor, out = {}, p = [new V(), new V(), new V()], q = new V(); let n = 0;
    app.scene.updateMatrixWorld(true); const inv = new M4().copy(app.root.matrixWorld).invert(), m = new M4(), lo = [M.xL - 0.02, M.pan - 0.02, M.zB - 0.02], hi = [M.xR + 0.02, M.strip, M.zD + 0.02];
    app.root.getObjectByName('camperExterior').traverse((o) => { if (!o.isMesh || !o.geometry?.attributes?.position) return; for (let s = o; s; s = s.parent) if (!s.visible) return;
      const P = o.geometry.attributes.position, X = o.geometry.index, N = X ? X.count : P.count, cut = o.material.userData?.cutMat; m.multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i + 2 < N; i += 3) { p.forEach((v, k) => v.fromBufferAttribute(P, X ? X.getX(i + k) : i + k).applyMatrix4(m)); const [a, b, c] = p.map((v) => v.toArray()); if ([0, 1, 2].some((k) => Math.max(a[k], b[k], c[k]) < lo[k] || Math.min(a[k], b[k], c[k]) > hi[k])) continue;
        const S = Math.min(150, Math.ceil(Math.max(p[0].distanceTo(p[1]), p[1].distanceTo(p[2]), p[2].distanceTo(p[0])) / 0.010));
        for (let u = 0; u <= S; u++) for (let v = 0; u + v <= S; v++) { const [x, y, z] = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u / S + (c[k] - a[k]) * v / S); if (x < lo[0] || x > hi[0] || y < lo[1] || y > hi[1] || z < lo[2] || z > hi[2]) continue; n++;
          const d = tubDistance(x, y, z); if (d < -0.0015 || (cut && app.pointInCut(q.set(x, y, z)))) continue; const e = (out[o.name || o.parent?.name || '?'] ||= { n: 0, d: -9, at: '' }); e.n++; if (d > e.d) { e.d = d; e.at = [x, y, z].map((w) => w.toFixed(3)).join(' '); } } }
    });
    return { n, out: Object.entries(out).map(([k, e]) => `${k}: ${e.n} spots, the worst ${Math.abs(e.d * 1000).toFixed(1)} mm ${e.d > 0 ? 'in front of' : 'behind'} the surface, at ${e.at}`) };
  });
  assert.ok(r.n > 3000, `only ${r.n} spots looked at`); assert.deepEqual(r.out, []);
});
