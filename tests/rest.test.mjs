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
  // A display that is painted again is a new picture for the graphics chip, and the frame waits for it. The dinette clock blurred each of its thirty strokes by itself and stood in the way for a third of a
  // second whenever the room got a tenth of a degree colder, every eight seconds or so (2026-12-26). So, over a minute that is only counted, not waited for: painted again only to show something else, not stroke by stroke through a blur, and only the field that changed
  await t.test('displays are painted again only when they show something else', async () => {
    const r = await rig.page.evaluate(async () => {
      const a = window.__app, { sys, tickSystems } = await import('/src/core/systems.js'), live = new Map(), P = CanvasRenderingContext2D.prototype, own = {}, put = a.renderer.copyTextureToTexture; let blurred = 0, most = 0, sent = 0, largest = 0;
      a.scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k in m) { const x = m[k]; if (!x?.isTexture || !x.userData.live || !x.image?.getContext || live.has(x)) continue; const names = []; for (let q = o; q && names.length < 3; q = q.parent) if (q.name) names.push(q.name); live.set(x, { where: names.join(' < '), size: `${x.image.width}x${x.image.height}`, painted: 0, inVain: 0, v: x.version + x.source.version, whole: x.version }); } });
      for (const k of ['fill', 'stroke', 'fillRect', 'fillText', 'strokeText', 'drawImage']) { own[k] = P[k]; P[k] = function (...z) { if (this.filter && this.filter !== 'none') blurred++; return own[k].apply(this, z); }; }
      const looks = (c) => { const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); let h = 7; for (let i = 0; i < d.length; i++) h = (Math.imul(h, 31) + d[i]) | 0; return h; };
      a.renderer.copyTextureToTexture = function (...z) { sent += z[0].image.width * z[0].image.height; return put.apply(this, z); };
      sys.thermostat.mode = 'off'; sys.cabinF = 64; for (const [x, q] of live) q.look = looks(x.image);
      try { for (let i = 0; i < 600; i++) { blurred = sent = 0; tickSystems(0.1, { sunElevation: a.sunElevation }); for (const u of a.updaters) u(0.1, a.time += 0.1); most = Math.max(most, blurred); for (const [x, q] of live) { const v = x.version + x.source.version; if (v === q.v) continue; q.v = v; q.painted++; const now = looks(x.image); if (now === q.look) q.inVain++; q.look = now; if (x.version !== q.whole) { q.whole = x.version; if (/truckInterior/.test(q.where)) q.sentWhole = (q.sentWhole || 0) + 1; else sent += x.image.width * x.image.height; } } largest = Math.max(largest, sent); } } finally { Object.assign(P, own); a.renderer.copyTextureToTexture = put; }
      return { displays: [...live.values()].map(({ look, v, whole, ...q }) => q), most, largest };
    });
    const all = r.displays, clock = all.find((q) => /wallClock/.test(q.where)); console.log('   ' + all.filter((q) => q.painted).map((q) => `${q.where} ${q.size}: ${q.painted}`).join(', ') + `; at most ${r.most} blurs and ${r.largest} pixels sent in one picture`);
    assert.ok(all.length >= 6, `only ${all.length} displays found`); assert.ok(clock?.painted >= 3, 'the room gets colder, and the clock shows it'); assert.ok(clock.painted <= 12, `the clock was painted ${clock.painted} times in a minute`);
    // the dash's screens are sent whole: the cluster shows the engine's rounded temperature, and while that cools off it is painted once in a while (4 ms); more often than twice a minute would be a fault
    for (const q of all) assert.ok((q.sentWhole || 0) <= 2, `${q.where} was sent whole ${q.sentWhole} times in a minute`);
    for (const q of all) assert.equal(q.inVain, 0, `${q.where} was painted ${q.inVain} times of ${q.painted} without showing anything else`);
    assert.ok(r.most <= 2, `${r.most} strokes blurred one by one in one picture`); assert.ok(r.largest <= 130000, `${r.largest} pixels of displays sent in one picture`);      // a field of the clock: 356 x 192
  });
  // the television plays: a picture is drawn when its picture changes, not in between, and there is no sharp still picture to begin anew each time (a phone got hot from this, 2026-12-25)
  await t.test('while the television plays', async () => {
    const r = await rig.page.evaluate(async () => { const a = window.__app, s = a.still, wait = (ms) => new Promise((k) => setTimeout(k, ms)); a.sharpen?.(); a.setTimeOfDay(0.5); a.setMode('orbit', { pos: [-0.9, 2.95, 0], target: [0.04, 2.8, 0.34] }); a.press('tv.power'); await wait(9000); const own = s.rest, why = {}; let n = 0, rested = 0, tiles = 0; s.rest = function () { const x = own.call(this); n++; if (x) rested++; if (s.now) why[s.now] = (why[s.now] || 0) + 1; if (a.sharp?.busy) tiles++; return x; }; await wait(4000); s.rest = own; const out = { n, share: rested / n, why, tiles, on: a.sharp?.on() }; a.press('tv.power'); return out; });
    console.log('   ' + JSON.stringify(r)); assert.ok(Object.keys(r.why).some((k) => /^picture/.test(k)), 'the television is in view and plays'); assert.ok(r.share > 0.5, `only ${Math.round(100 * r.share)} % kept`); assert.equal(r.tiles, 0); assert.equal(!!r.on, false);
  });
});
