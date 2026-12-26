// The page round the rig: what it keeps between visits, what it shows when it comes back, and what it does when the browser or the system takes something away.
import test from 'node:test'; import assert from 'node:assert/strict'; import { openRig } from './rig.mjs'; import { chrome, fromSources } from '../scripts/lib.mjs';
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

test('loading screen: ring, words and seconds stand on one middle line, however many digits', { timeout: 60000 }, async (t) => {
  // the empty place for the tens pushed "5s" ten pixels to the right, and the dots that come and go pulled the words to the left (owner, 2026-12-26: "center these 3 please")
  const server = await fromSources({ logLevel: 'silent' }), browser = await chrome(); t.after(async () => { await browser.close(); await server.close(); });
  for (const [width, height] of [[1200, 800], [390, 780]]) {
    const page = await browser.newPage({ viewport: { width, height } }); await page.route('**/src/main.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: "import '/src/ui/hud.css';" }));      // only the screen itself, no rig behind it
    await page.goto(server.url, { waitUntil: 'load' }); await page.waitForFunction(() => getComputedStyle(document.querySelector('#loading .lbox')).display === 'flex');
    for (const [s, text] of [[5.5, '5s'], [12.5, '12s'], [59.5, '59s'], [105.5, '105s']]) {
      const r = await page.evaluate((s) => {
        for (const a of document.getAnimations()) { a.pause(); a.currentTime = s * 1000 + a.effect.getTiming().delay; }
        const q = (c) => document.querySelector('#loading ' + c), box = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, mid = (a, b = a) => (a.left + b.right) / 2;
        const strip = q('.secs .ones').getBoundingClientRect(), shown = (c) => [...q(c).querySelectorAll('u b')].find((b) => { const y = b.getBoundingClientRect(); return Math.abs(y.top - strip.top) < 2; }), tens = shown('.tens'), ones = shown('.ones'), last = q('.secs > i:last-child');
        return { ring: mid(q('.spin').getBoundingClientRect()), words: mid(box(q('.what'))), secs: mid(tens?.textContent ? box(tens) : box(ones), box(last)), text: (tens?.textContent || '') + ones?.textContent + last.textContent, page: innerWidth / 2 };
      }, s);
      assert.equal(r.text, text); for (const k of ['ring', 'words', 'secs']) assert.ok(Math.abs(r[k] - r.page) < 1.2, `${width} px wide, at ${text}: the ${k} stand at ${r[k].toFixed(1)}, the middle is ${r.page}`);
    }
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}_${width}.png` }); await page.close();
  }
});

test('orbit view: never under the ground, however it is turned, zoomed and pushed', { timeout: 150000 }, async (t) => {
  // Explode, zoomed in on the pointer and then turned all the way flat: the camera was under the ground, and the lower half of the picture black (owner, 2026-12-26)
  const rig = await openRig(FEW, { width: 900, height: 600 }); t.after(() => rig.close()); const { page } = rig, m = page.mouse;
  await page.evaluate(() => { const a = window.__app, step = a.composer.render, low = (window.__low = { eye: 9, point: 9, jump: 0 }); let was = null;
    a.composer.render = function (...z) { const p = a.camera.position, now = p.clone(); low.eye = Math.min(low.eye, p.y); low.point = Math.min(low.point, a.orbit.target.y); if (was) low.jump = Math.max(low.jump, now.distanceTo(was)); was = now; return step.apply(this, z); }; });
  const drag = async (x0, y0, x1, y1, button = 'left') => { await m.move(x0, y0); await m.down({ button }); for (let i = 1; i <= 12; i++) { await m.move(x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12); await wait(16); } await m.up({ button }); await wait(150); };
  const low = async (name) => { const r = await page.evaluate(() => { const a = window.__app, r = { ...window.__low }; r.eye = Math.min(r.eye, a.camera.position.y); r.point = Math.min(r.point, a.orbit.target.y); window.__low.eye = window.__low.point = 9; window.__low.jump = 0; return r; }); assert.ok(r.eye > 0.149, `${name}: the camera came down to ${r.eye.toFixed(3)} m`); assert.ok(r.point > -0.001, `${name}: the point one turns round to ${r.point.toFixed(3)} m`); assert.ok(r.jump < 4, `${name}: the picture jumped by ${r.jump.toFixed(1)} m`); return r; };
  for (const how of ['exterior', 'explode']) {
    await page.evaluate(async (h) => { const a = window.__app; a.setView('exterior'); if (h === 'explode') { await a.explode.toggle(); a.explode.set(1); } }, how); await wait(1200); await page.evaluate(() => { Object.assign(window.__low, { eye: 9, point: 9, jump: 0 }); });
    await drag(450, 200, 450, 560); for (let i = 0; i < 14; i++) { await m.move(300 + 20 * i, 520); await m.wheel(0, -240); await wait(30); } await wait(300); await low(`${how}: zoomed in on the ground`);
    await drag(450, 560, 450, 60); await drag(450, 560, 450, 60); await low(`${how}: turned all the way flat`); const level = async (name) => { const tilt = () => page.evaluate(() => { const a = window.__app, p = a.camera.position; return (a.orbit.target.y - p.y) / p.distanceTo(a.orbit.target); }); let y = await tilt(); for (let was = 9, i = 0; i < 40 && Math.abs(y - was) > 1e-4; i++) { was = y; await wait(150); y = await tilt(); }      // it glides to a stop
      assert.ok(Math.abs(y) < 0.03, `${name}: one still looks down (${y.toFixed(3)})`); }; await level(how);
    await drag(450, 560, 450, 60, 'right'); await drag(450, 560, 450, 60, 'right'); await drag(450, 560, 430, 60); await drag(450, 560, 450, 60); await low(`${how}: pushed down`); await level(`${how}, pushed down`);
    for (let i = 0; i < 20; i++) { await m.wheel(0, 300); await wait(20); } await drag(450, 560, 450, 60); await low(`${how}: far away and flat`);
  }
  assert.deepEqual(rig.errors, []);
});
