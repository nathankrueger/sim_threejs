// While nobody moves and nothing runs, the page keeps its picture and draws nothing (core/still.js): a laptop without a fan stays cool. One thing that writes the same shape or picture again at
// every turn is enough to spoil it: water drops under an air conditioner that is off, the glow of a cold furnace and three displays kept the owner's MacBook at full work for as long as the
// page was open, and nobody noticed (2026-12-24). So: at eight places and times nine pictures out of ten are not drawn; what stands in the way is named.
import test from 'node:test'; import assert from 'node:assert/strict'; import { openRig } from './rig.mjs';
const PLACES = { start: null, outside: '6.5,1.7,6@1.5,1.6,0', kitchen: '-1.2,2.35,0.05@0.4,2.0,0.6', bed: '1.75,2.95,0.1@-1,2.35,0.3', cab: '2.2,1.75,-0.4@4,1.5,-0.3', 'kitchen, lamps on': '-1.2,2.35,0.05@0.4,2.0,0.6', 'after the tap ran': '-1.2,2.35,0.05@0.4,2.0,0.6', 'after the engine ran': '2.2,1.75,-0.4@4,1.5,-0.3' };
const USED = { 'after the tap ran': 'kitchen.faucet', 'after the engine ran': 'truck.start' };      // values that only come ever closer to their goal kept it awake for a minute (near() in core/anim.js)
test('the page comes to rest', { timeout: 260000 }, async (t) => {
  const rig = await openRig('&q=high&time=0.5', { width: 480, height: 300 }); t.after(() => rig.close());
  for (const [name, cam] of Object.entries(PLACES)) await t.test(name, async () => {
    const r = await rig.page.evaluate(async ({ cam, lamps, use }) => { const a = window.__app, s = a.still, wait = (ms) => new Promise((k) => setTimeout(k, ms)); if (!s) return { why: 'still.js is not there' }; if (lamps) for (const i of [1, 2]) a.press('int.ceiling' + i, true); if (cam) { const [pos, target] = cam.split('@').map((q) => q.split(',').map(Number)); a.setMode('seat', { pos, target }); } if (use) { a.press(use); await wait(2500); a.press(use); } let best = { share: -1 };
      for (let k = 0; k < 6 && best.share < 0.9; k++) { await wait(2500); const own = s.rest, why = {}; let n = 0, rested = 0; s.rest = function () { s.why = ''; const x = own.call(this); n++; if (x) rested++; else if (s.why) why[s.why] = (why[s.why] || 0) + 1; return x; }; await wait(2500); s.rest = own; const share = rested / Math.max(1, n); if (share > best.share) best = { share: +share.toFixed(2), n, why }; } return best; }, { cam, lamps: /lamps/.test(name), use: USED[name] });
    assert.ok(r.share >= 0.9, `only ${Math.round(100 * r.share)} % of ${r.n} pictures kept: ${JSON.stringify(r.why)}`);
  });
  // the television plays: a picture is drawn when its picture changes, not in between, and there is no sharp still picture to begin anew each time (a phone got hot from this, 2026-12-25)
  await t.test('while the television plays', async () => {
    const r = await rig.page.evaluate(async () => { const a = window.__app, s = a.still, wait = (ms) => new Promise((k) => setTimeout(k, ms)); a.sharpen?.(); a.setTimeOfDay(0.5); a.setMode('orbit', { pos: [-0.9, 2.95, 0], target: [0.04, 2.8, 0.34] }); a.press('tv.power'); await wait(9000); const own = s.rest, why = {}; let n = 0, rested = 0, tiles = 0; s.rest = function () { const x = own.call(this); n++; if (x) rested++; if (s.now) why[s.now] = (why[s.now] || 0) + 1; if (a.sharp?.busy) tiles++; return x; }; await wait(4000); s.rest = own; const out = { n, share: rested / n, why, tiles, on: a.sharp?.on() }; a.press('tv.power'); return out; });
    console.log('   ' + JSON.stringify(r)); assert.ok(Object.keys(r.why).some((k) => /^picture/.test(k)), 'the television is in view and plays'); assert.ok(r.share > 0.5, `only ${Math.round(100 * r.share)} % kept`); assert.equal(r.tiles, 0); assert.equal(!!r.on, false);
  });
});
