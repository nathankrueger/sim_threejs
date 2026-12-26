// What the rooms mirror and how the eye adapts (core/roomprobes.js, exposure.js), and whether everybody who asks these services gets an answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('rooms', { timeout: 150000 }, async (t) => {
  const rig = await openRig('&q=high&nomirror&noao&time=0.55', { width: 320, height: 200 }); t.after(() => rig.close());
  await t.test('nobody asks the light, the culling and the other services for something they do not have', async () => {
    // read with `?.` such a mistake says nothing: when `adapt` and `outLum` had moved off app.probes, the roof fan's lid shone white by day, and the fan knew app.probes only by a short name of its own (2026-12-25)
    const missing = await rig.page.evaluate(async () => {
      const a = window.__app, missing = new Set(), of = ['probes', 'gi', 'photoEnv', 'still', 'batch', 'fast', 'flat', 'detailCull', 'explode'], was = of.map((k) => a[k]);
      of.forEach((k, i) => { if (was[i]) a[k] = new Proxy(was[i], { get: (t, n) => { if (typeof n === 'string' && !(n in t)) missing.add(`app.${k}.${n}`); return Reflect.get(t, n, t); } }); });
      try { for (const v of ['exterior', 'kitchen', 'driverSeat']) { a.setView(v); a.setTimeOfDay(v === 'kitchen' ? 0.95 : 0.55); await new Promise((r) => setTimeout(r, 1200)); } } finally { of.forEach((k, i) => { a[k] = was[i]; }); a.setTimeOfDay(0.55); a.setView('exterior'); } return [...missing];
    });
    assert.deepEqual(missing, []);
  });
  await t.test('after nightfall the rooms mirror no daylight, in whichever frame their picture is begun', async () => {
    // the first of the three rounds, begun two frames too early, saw the kitchen six times as bright: in one start out of three to eight, and the trace stayed (2026-12-26)
    const first = await rig.page.evaluate(async () => {
      const a = window.__app, P = a.probes, room = () => P.status()[0], raf = async (n = 1) => { while (n--) await new Promise((r) => requestAnimationFrame(r)); }, first = []; a.setView('kitchen');
      for (let k = 0; k < 8; k++) { a.setTimeOfDay(0.5); await raf(20); while (P.busy()) await raf(); await raf(2 * k); const day = room().lum; a.setTimeOfDay(0.95); for (let i = 0; i < 400 && room().lum === day; i++) await raf(); first.push(+(room().lum / day).toFixed(3)); }
      a.setTimeOfDay(0.55); a.setView('exterior'); return first;
    });
    assert.ok(first.every((q) => q > 0 && q < 0.2) && Math.max(...first) < 1.5 * Math.min(...first), `brightness of the first round, in parts of the day's: ${first.join(', ')}`);
  });
  assert.deepEqual(rig.errors, []);
});
