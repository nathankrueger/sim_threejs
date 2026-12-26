// Ceiling lamps cast shadows from one shared depth map (core/lampshadows.js). Two things went wrong while
// building it: the outer shell's basement box lidded the aisle and left the floor dark, and the map was
// sampled before it existed (GL errors, surfaces dropped from the picture).
import { CAMPER, ZONES } from '../src/layout.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('lamps light the aisle floor, shade under the table, and draw without GL errors', { timeout: 90000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=high');
  t.after(() => rig.close());
  const gl = []; rig.page.on('console', (m) => { if (/GL_INVALID|GL ERROR/i.test(m.text())) gl.push(m.text()); });
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, S = app.lampShadows; if (!S) return { off: true };
    const V = app.camera.position.constructor, ray = app.picker.ray, mask = ray.layers.mask, down = new V(0, -1, 0), o = new V(); ray.camera = app.camera;
    for (const k of S.lamps) k.f.set(true);
    const f0 = app._frames; await new Promise((q) => { const w = () => (app._frames > f0 + 30 ? q() : setTimeout(w, 30)); w(); });
    const drawn = S.lamps.every((k) => k.on && !k.dirty), casters = []; ray.layers.set(7); app.root.traverse((m) => { if (m.isMesh && m.layers.test(ray.layers)) casters.push(m); });
    const first = (p) => { ray.set(p, down); ray.near = 0.01; ray.far = 2.5; return ray.intersectObjects(casters, false)[0]?.point.y ?? null; };
    const floor = S.lamps.filter((k) => /ceiling[234]$/.test(k.f.id)).map((k) => { k.f.light.getWorldPosition(o); return first(new V(o.x, 3.0, 0.2)); });
    const table = first(new V(0.3, 2.9, -0.7)); ray.layers.mask = mask; ray.near = 0; ray.far = Infinity;
    return { drawn, floor, table, casters: casters.length };
  });
  assert.ok(!r.off, 'lamp shadows are not installed');
  assert.ok(r.drawn, 'not every lit lamp drew its shadow tile within 30 frames');
  assert.ok(r.casters > 20, `only ${r.casters} shadow casters`);
  for (const y of r.floor) assert.ok(y === null || y < CAMPER.floorY + 0.03, `something at height ${y} m shades the aisle floor`);
  assert.ok(Math.abs(r.table - ZONES.table.topY) < 0.02, `the table top should be the first thing under the dinette lamp, found ${r.table}`);
  assert.deepEqual(gl, [], 'GL errors');
});

// The fridge's lamp burns while its own door is open and there is power. The freezer has none (the maker's pictures of this model, a Dometic DM2672): the room lights it. It stood black above the
// lit fridge (user, 2026-12-24), because the baked light had been worked out with its door shut. And the hood's two buttons, only 12 mm across, are hit by whoever aims within 2 x 3.8 cm.
test('the fridge lights up with its door, the room lights the open freezer; both hood buttons are easy to hit', { timeout: 90000 }, async (t) => {
  const rig = await openRig('&noao&nomirror&q=high', { width: 480, height: 300 }); t.after(() => rig.close()); await rig.page.waitForFunction(() => window.__photoReady && window.__giReady, null, { timeout: 60000 });
  await rig.page.evaluate(async () => { const { activate } = await import('/src/core/interact.js'), { allActuators } = await import('/src/core/anim.js'), app = window.__app; activate('kitchen.freezerDoor'); for (const a of allActuators()) if (a.moving) a.set(a.target, { instant: true }); app.setMode('seat', { pos: [-0.55, 3.03, 0.02], target: [-0.72, 2.95, 0.80] }); });
  await rig.page.waitForTimeout(2500); const shot = (await rig.page.screenshot({ type: 'png' })).toString('base64');
  const grey = await rig.page.evaluate(async (b) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()), c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); const w = im.width * 0.16 | 0, h = im.height * 0.10 | 0, d = g.getImageData((im.width - w) / 2, im.height * 0.60 | 0, w, h).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3; return s / (d.length / 4); }, shot);
  assert.ok(grey > 70, `the open freezer is dark inside by day: ${grey.toFixed(0)} of 255`);
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), { activate } = await import('/src/core/interact.js'), { getLight } = await import('/src/core/lights.js'), { allActuators } = await import('/src/core/anim.js'), out = {}, frames = (n) => new Promise((k) => { const f0 = app._frames, w = () => (app._frames > f0 + n ? k() : setTimeout(w, 20)); w(); });
    const on = async () => { for (const a of allActuators()) if (a.moving) a.set(a.target, { instant: true }); await frames(4); return getLight('int.fridgeLight').light.intensity > 0 ? 'lit' : 'dark'; };
    out.freezerOnly = await on(); activate('kitchen.fridgeDoor'); out.both = await on(); activate('kitchen.freezerDoor'); out.fridgeOnly = await on();
    activate('power.batteryDisconnect'); await frames(20); out.noPower = await on(); activate('power.batteryDisconnect'); await frames(20); out.powerBack = await on(); activate('kitchen.fridgeDoor'); out.shutAgain = await on();
    app.setMode('seat', { pos: [-0.42, 2.78, -0.30], target: [-0.1, 2.95, 0.72] }); await frames(20); app.root.updateMatrixWorld(true); app.camera.updateMatrixWorld(true);      // from the aisle in front of the stove, the way a click asks
    const signs = []; app.root.traverse((o) => { if (o.name === 'hoodButtonSign') signs.push(o); });
    out.taps = signs.map((o) => [...new Set([[0, 0], [0.009, 0], [-0.009, 0], [0, 0.017], [0, -0.017]].map(([x, y]) => { const p = o.localToWorld(new THREE.Vector3(x, y, 0)).project(app.camera); return app.picker.pick(p.x, p.y)?.entry.id; }))].join('|'));
    return out;
  });
  t.diagnostic(`inside of the open freezer: ${grey.toFixed(0)} of 255`); assert.deepEqual(r, { freezerOnly: 'dark', both: 'lit', fridgeOnly: 'lit', noPower: 'dark', powerBack: 'lit', shutAgain: 'dark', taps: ['kitchen.hoodFan', 'int.hoodLight'] });
});
