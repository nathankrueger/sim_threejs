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

// The freezer had no lamp and stood black above the lit fridge (user, 2026-12-24). Each of the two burns while its own door is open and there is power. And the hood's two buttons,
// only 12 mm across, are hit by whoever aims within 2 x 3.8 cm.
test('fridge and freezer light up with their doors; both hood buttons are easy to hit', { timeout: 90000 }, async (t) => {
  const rig = await openRig(); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), { activate } = await import('/src/core/interact.js'), { getLight } = await import('/src/core/lights.js'), { allActuators } = await import('/src/core/anim.js'), out = {}, frames = (n) => new Promise((k) => { const f0 = app._frames, w = () => (app._frames > f0 + n ? k() : setTimeout(w, 20)); w(); });
    const on = async () => { for (const a of allActuators()) if (a.moving) a.set(a.target, { instant: true }); await frames(4); return ['fridge', 'freezer'].filter((k) => getLight(`int.${k}Light`).light.intensity > 0).join('+') || 'dark'; };
    out.shut = await on(); activate('kitchen.freezerDoor'); out.freezer = await on(); activate('kitchen.fridgeDoor'); out.both = await on(); activate('kitchen.freezerDoor'); out.fridge = await on(); activate('kitchen.freezerDoor'); await on();
    activate('power.batteryDisconnect'); await frames(20); out.noPower = await on(); activate('power.batteryDisconnect'); await frames(20); out.powerBack = await on(); activate('kitchen.freezerDoor'); activate('kitchen.fridgeDoor'); out.shutAgain = await on();
    app.setMode('seat', { pos: [-0.42, 2.78, -0.30], target: [-0.1, 2.95, 0.72] }); await frames(20); app.root.updateMatrixWorld(true); app.camera.updateMatrixWorld(true);      // from the aisle in front of the stove, the way a click asks
    const signs = []; app.root.traverse((o) => { if (o.name === 'hoodButtonSign') signs.push(o); });
    out.taps = signs.map((o) => [...new Set([[0, 0], [0.009, 0], [-0.009, 0], [0, 0.017], [0, -0.017]].map(([x, y]) => { const p = o.localToWorld(new THREE.Vector3(x, y, 0)).project(app.camera); return app.picker.pick(p.x, p.y)?.entry.id; }))].join('|'));
    return out;
  });
  assert.deepEqual(r, { shut: 'dark', freezer: 'freezer', both: 'fridge+freezer', fridge: 'fridge', noPower: 'dark', powerBack: 'fridge+freezer', shutAgain: 'dark', taps: ['kitchen.hoodFan', 'int.hoodLight'] });
});
