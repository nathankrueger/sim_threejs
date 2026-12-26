// The page round the rig: what it keeps between visits, what it shows when it comes back, and what it does when the browser or the system takes something away.
import test from 'node:test'; import assert from 'node:assert/strict'; import { openRig } from './rig.mjs';
const FEW = '&hud&only=truck&nophoto&nogi&noprobe&nomirror&noao&q=low', wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('a browser that keeps nothing (cookies blocked) opens the page all the same', { timeout: 100000 }, async (t) => {
  // the help box asked the store without a net: the page stood at "Building the rig" for ever
  const rig = await openRig(FEW, undefined, 60000, () => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('denied', 'SecurityError'); } }); }); t.after(() => rig.close());
  const r = await rig.page.evaluate(() => { const g = (q) => document.querySelector('#hud ' + q); g('.ctlbtn').click(); g('.sysbtn').click(); return { help: !g('.helpbox').classList.contains('hidden'), list: !g('.controls').classList.contains('min'), systems: !g('.systems').classList.contains('off') && g('.sysgrid').children.length > 5 }; });
  assert.deepEqual(r, { help: true, list: true, systems: true }); assert.deepEqual(rig.errors, []);
});

test('back after loading again, in the truck, and when the graphics are gone', { timeout: 200000 }, async (t) => {
  const NIGHT = { at: 0, mode: 'seat', pos: [2.6, 1.88, 0.42], yaw: -1.5, pitch: 0, time: 0.9 };
  const rig = await openRig(FEW, undefined, undefined, (place) => { if (!sessionStorage.getItem('was')) { sessionStorage.setItem('was', '1'); sessionStorage.setItem('sim.place', JSON.stringify({ ...place, at: Date.now() })); } }, NIGHT); t.after(() => rig.close());
  const { page } = rig, ask = (f, a) => page.evaluate(f, a);

  await t.test('the time slider shows the hour the page came back to, whoever sets it', async () => {
    const shown = () => ask(() => [+document.querySelector('.tod input').value, document.querySelector('.todlbl').textContent]);
    assert.deepEqual(await shown(), [0.9, '9:36 pm']); for (const [f, text] of [[0.25, '6:00 am'], [0.5, '12:00 pm'], [0, '12:00 am'], [1, '12:00 am']]) { await ask((v) => window.__app.setTimeOfDay(v), f); assert.deepEqual(await shown(), [f, text]); }
  });
  await t.test('F gets out on the side of the seat you sit in, however you came there', async () => {
    const out = (view, first) => ask(async ([v, f]) => { const a = window.__app; if (f) a.setView(f); if (v) a.setView(v); const seat = a._seat; a.toggleTruckSeat(); return [seat, a.mode, Math.sign(a.camera.position.z)]; }, [view, first]);
    assert.deepEqual(await out(null), ['passenger', 'walk', 1], 'the page came back into the passenger\'s seat');
    assert.deepEqual(await out('driverSeat'), ['driver', 'walk', -1]); assert.deepEqual(await out('passengerSeat'), ['passenger', 'walk', 1]);
    assert.deepEqual(await out('driverSeat', 'passengerSeat'), ['driver', 'walk', -1], 'from seat to seat');
    const bed = await out('fromBed', 'driverSeat'); assert.deepEqual(bed.slice(0, 2), [null, 'seat'], 'nobody falls out of the camper\'s bed onto the ground beside the truck');
  });
  await t.test('F and then at once another view: you stay in that view', async () => {
    const mode = await ask(async () => { const a = window.__app; a.setMode('walk', { pos: [3.1, 1.62, -1.6], target: [3.1, 1.5, 0] }); a.walk.feet = 0; a.toggleTruckSeat(); a.setView('exterior'); await new Promise((r) => setTimeout(r, 600)); return a.mode; }); assert.equal(mode, 'orbit');
  });
  await t.test('a part that fails does not stop the picture for the others', async () => {
    const r = await ask(async () => { const a = window.__app; let after = 0; a.onUpdate(() => { throw new Error('made to fail'); }); a.onUpdate(() => { after++; }); const f0 = a._frames; await new Promise((k) => setTimeout(k, 600)); return [a._frames - f0, after]; });
    assert.ok(r[0] > 5 && r[1] > 5, `${r}`); assert.deepEqual(rig.errors.splice(0), ['made to fail'], 'said once');
  });
  await t.test('a new build on the server is announced', async () => {
    const root = (u) => u.pathname === '/' && !u.search, focus = () => ask(() => window.dispatchEvent(new Event('focus'))), told = () => ask(() => !!document.querySelector('#hud .stamp .newbuild'));
    await wait(5200); await focus(); await wait(1000); assert.equal(await told(), false, 'the same build');
    await page.route(root, async (r) => { const a = await r.fetch(); await r.fulfill({ status: 200, contentType: 'text/html', body: (await a.text()).replace('/src/main.js', '/src/main-new.js') }); });
    await focus(); let s = 0; while (!(await told()) && s < 80) { await wait(100); s++; } await page.unroute(root);      // asked again only a second after the last look: the answer comes when 5 s are over, not at the next round 40 s later
    assert.ok(s < 80, 'announced within 8 s of coming back');
  });
  await t.test('the page loads itself again when the graphics are taken away, and brings you back to where you were', async () => {
    await ask(() => { const a = window.__app; a.setTimeOfDay(0.8); a.setMode('orbit', { pos: [5, 2, -6], target: [1, 1.5, 0] }); });
    const again = page.waitForEvent('load', { timeout: 15000 }); await ask(() => { window.__app.renderer.forceContextLoss(); }); await again; await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    const r = await ask(() => { const a = window.__app; return { lost: a.renderer.getContext().isContextLost(), mode: a.mode, time: a.timeOfDay, near: a.camera.position.distanceTo({ x: 5, y: 2, z: -6 }) < 0.1 }; }); assert.deepEqual(r, { lost: false, mode: 'orbit', time: 0.8, near: true });
  });
  assert.deepEqual(rig.errors, []);
});

test('as a phone: no picture goes to the graphics chip after its canvas was emptied', { timeout: 130000 }, async (t) => {
  // a phone lets go of a painted canvas as soon as it is on the chip. The stripes' colour and relief share one: it was emptied after the first, and the relief stayed away (2026-12-26, stopped by the release check)
  const rig = await openRig('&q=mobile&nophoto&nogi&noprobe', undefined, undefined, () => { window.__empty = []; window.__said = []; const say = console.error; console.error = (...a) => { window.__said.push(a.map(String).join(' ').slice(0, 200)); say(...a); }; for (const n of ['texSubImage2D', 'texImage2D']) { const G = WebGL2RenderingContext.prototype, f = G[n]; G[n] = function (...a) { const c = a.at(-1); if (c instanceof HTMLCanvasElement) { window.__sent = (window.__sent || 0) + 1; if (!(c.width * c.height)) window.__empty.push(n); } return f.apply(this, a); }; } }); t.after(() => rig.close());
  await wait(1500); const r = await rig.page.evaluate(() => ({ empty: window.__empty.length, sent: window.__sent, late: window.__late(), said: window.__said }));
  console.log('   ' + JSON.stringify(r)); assert.ok(r.sent > 100, 'the painted pictures were sent'); assert.equal(r.empty, 0, `${r.empty} emptied canvases sent`); assert.equal(r.late, 0); assert.deepEqual([...r.said, ...rig.errors], []);
});
