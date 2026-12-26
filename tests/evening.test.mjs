// Every hour of the evening must give usable light. A NaN in the sky shader once turned the ambient light,
// the exposure and then the whole picture black at one particular sun angle, until reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('no hour of the day blacks out the light', { timeout: 90000 }, async (t) => {
  const rig = await openRig('&noao&nomirror&q=high&only=truck', { width: 320, height: 200 });      // (the sky, the baked light and the eye outdoors: nothing of it asks for the camper, and on a busy computer the whole rig took more than the minute and a half)
  t.after(() => rig.close());
  const bad = await rig.page.evaluate(async () => {
    const app = window.__app, bad = []; app.setView('exterior'); const v = app.gi?.vols?.[0]; if (!v) return ['no baked light'];
    for (let q = 0.66; q < 1.32; q += q > 0.70 && q < 0.80 ? 0.003 : 0.02) { const h = q % 1; app.setTimeOfDay(h); const f0 = app._frames; await new Promise((r) => { const w = () => (app._frames > f0 + 3 ? r() : setTimeout(w, 8)); w(); }); if (!(v.meter > 0) || !(app.renderer.toneMappingExposure > 0) || !Number.isFinite(app.probes ? app.probes.eye.sky : 0)) bad.push(`${h.toFixed(3)}: ambient ${v.meter}, exposure ${app.renderer.toneMappingExposure}`); }
    return bad;
  });
  assert.deepEqual(bad, []);
});
