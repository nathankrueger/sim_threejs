// The picture must never flash black: not while the resolution adapts, not on a window resize,
// not while looking around (a NaN/overflow pixel smeared by bloom did that once too).
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('no black frames', { timeout: 100000 }, async (t) => {
  const rig = await openRig('&q=high&time=0.55', { width: 480, height: 300 });
  t.after(() => rig.close());
  await rig.page.evaluate(() => {
    const app = window.__app, c = document.createElement('canvas'); c.width = 24; c.height = 15; const g = c.getContext('2d', { willReadFrequently: true });
    // brightness of what is on screen when the browser paints: read after the app's own frame callback
    window.watch = (frames, each) => new Promise((done) => { const dark = []; let n = 0; const f = () => { g.drawImage(app.renderer.domElement, 0, 0, 24, 15); const d = g.getImageData(0, 0, 24, 15).data; let m = 0; for (let i = 0; i < d.length; i += 4) m = Math.max(m, d[i], d[i + 1], d[i + 2]); if (m < 12) dark.push(n); if (++n >= frames) return done(dark); each?.(n); requestAnimationFrame(f); }; requestAnimationFrame(f); });
    app.setView('exterior');
  });
  await t.test('nobody asks the light, the culling and the other services for something they do not have', async () => {
    // read with `?.` such a mistake says nothing: when `adapt` and `outLum` had moved off app.probes, the roof fan's lid shone white by day, and the fan knew app.probes only by a short name of its own (2026-12-25)
    const missing = await rig.page.evaluate(async () => {
      const a = window.__app, missing = new Set(), of = ['probes', 'gi', 'photoEnv', 'still', 'batch', 'fast', 'flat', 'detailCull', 'explode'], was = of.map((k) => a[k]);
      of.forEach((k, i) => { if (was[i]) a[k] = new Proxy(was[i], { get: (t, n) => { if (typeof n === 'string' && !(n in t)) missing.add(`app.${k}.${n}`); return Reflect.get(t, n, t); } }); });
      try { for (const v of ['exterior', 'kitchen', 'driverSeat']) { a.setView(v); a.setTimeOfDay(v === 'kitchen' ? 0.95 : 0.55); await new Promise((r) => setTimeout(r, 1200)); } } finally { of.forEach((k, i) => { a[k] = was[i]; }); a.setTimeOfDay(0.55); a.setView('exterior'); } return [...missing];
    });
    assert.deepEqual(missing, []);
  });
  await t.test('while the resolution scales down and back up, and the light pictures come and go', async () => {
    const r = await rig.page.evaluate(async () => { const a = window.__app, seen = new Set(), light = new Set(); a._governInTests = true; a._governRes(0.01); a._governInTests = false; const G = a._governor;      // the real one, fed with made-up times: 40 pictures' worth at each picture
      const dark = await window.watch(150, (n) => { light.add(!!a._light); const slow = n % 50 < 25; for (let i = 0; i < 40; i++) G.step(slow ? 0.004 + 0.24 * (a._pr / a._prMax) ** 2 * (a._light ? 0.5 : 1) : 0.012); seen.add(a._pr.toFixed(2)); light.add(!!a._light); }); a.setLight(false); G.light = false; G.go(a._prMax, false); return { dark, sizes: seen.size, light: light.size }; });
    assert.ok(r.sizes > 2 && r.light === 2, `the pictures never changed, so this proved nothing: ${JSON.stringify(r)}`); assert.deepEqual(r.dark, []);
  });
  await t.test('and afterwards only the scene has several samples per pixel', async () => {      // the steps after it got four as well when the light pictures ended, for good: 2 ms a picture and twice the memory on just the devices that are short of both
    const r = await rig.page.evaluate(() => { const a = window.__app, c = a.composer, of = () => [c.renderTarget1.samples, c.renderTarget2.samples], before = of(); a.setLight(true); const light = of(); a.setLight(false); return { before, light, after: of() }; });
    assert.deepEqual(r, { before: [4, 0], light: [0, 0], after: [4, 0] });
  });
  await t.test('while the window resizes', async () => {
    const p = rig.page.evaluate(() => window.watch(60)); for (const w of [470, 500, 460]) await rig.page.setViewportSize({ width: w, height: 300 }); assert.deepEqual(await p, []);
  });
  for (const view of ['exterior', 'driverSide', 'kitchen', 'doorway', 'fromBed', 'driverSeat']) await t.test(`while looking around: ${view}`, async () => {
    const dark = await rig.page.evaluate(async (v) => { const a = window.__app; a.setView(v); for (const id of ['int.ceiling1', 'int.ceiling2', 'int.ceiling3', 'int.ceiling4', 'truck.dome']) (await import('/src/core/lights.js')).getLight(id)?.set(true); await window.watch(20); const p = a.camera.position.clone(), base = a.orbit.target.clone(), r = p.distanceTo(base); let k = 0;
      return window.watch(72, () => { k++; if (a.mode === 'orbit') { const an = k / 72 * 6.283; a.camera.position.set(base.x + Math.cos(an) * r, p.y, base.z + Math.sin(an) * r); } else { a.walk.yaw += 6.283 / 72; a.walk.pitch = Math.sin(k / 9) * 0.5; } }); }, view);
    assert.deepEqual(dark, []);
  });
  assert.deepEqual(rig.errors, []);
});
