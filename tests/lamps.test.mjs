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
