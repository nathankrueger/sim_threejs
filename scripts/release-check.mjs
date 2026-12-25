// Nothing is published that has not passed this. It looks at a finished build the way a visitor gets it (served by scripts/serve.py, with everything that
// only a build has: compressed files, early shader programs), on a computer, a phone, and devices that can do less:
//   node scripts/release-check.mjs DIR [--only=computer,phone,…] [--keep=FOLDER]        exit code 0: fit to publish. ONE=1: one device after the other, for a computer short of memory
//   1. it opens; no error on the page or in the console, no missing file, no message that something cannot be drawn
//   2. the graphics driver accepted every shader program and reports no error
//   3. what is on the picture is right: every view is drawn a second time by the plain way (no early programs, no batches, no culling, nothing rested),
//      on a second page, and the two may differ by no more than two loads of the same page do. A shortcut that fails on this build shows here.
//   4. pointing at things is quick (it happens with every move of the mouse)
//   5. the hood, a door, the lamps and Explode open and shut without an error, and afterwards the picture is the same as before
//   8. while nobody moves nothing is drawn
//   7. a phone with 2 GB of memory ("phone-small") starts with small pictures at once and passes all of this too; a browser without 3D graphics says so instead of waiting for ever; the light pictures a slow
//      graphics chip gets (governor.js) come and go without a trace; no picture is asked for again after it was sent to the chip and let go (slim.js)
//   6. with everything running that can run (stove, oven, engine, every lamp), by day and by night, no pixel is an invalid number (scripts/invalid.mjs)
// "apple" draws in the order used on Apple's chips (app.js, tiled). "strict" runs take optional abilities away that some phones and browsers lack; "safari" uses WebKit when Playwright has it installed.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { chromium, webkit, devices } from 'playwright-core';
import { invalidPixels } from './invalid.mjs';

process.chdir(new URL('..', import.meta.url).pathname);
const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; })), dir = path.resolve(args.find((a) => !a.startsWith('--')) || 'dist');
const port = 20000 + Math.floor(Math.random() * 20000), server = spawn('python3', ['scripts/serve.py', String(port), dir, '--bind', '127.0.0.1'], { stdio: 'ignore' }), out = path.resolve(typeof opt.keep === 'string' ? opt.keep : 'shots/release'); fs.mkdirSync(out, { recursive: true });
const PC = { viewport: { width: 1000, height: 640 } }, PHONE = { ...devices['Pixel 7'], viewport: { width: 844, height: 390 } }, GPU = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-webgl', '--disable-gpu-shader-disk-cache'];
const RUNS = { computer: [PC], phone: [PHONE], 'computer-strict': [PC, ['WEBGL_multi_draw', 'KHR_parallel_shader_compile', 'EXT_disjoint_timer_query_webgl2']], 'phone-strict': [PHONE, ['WEBGL_multi_draw', 'KHR_parallel_shader_compile']], apple: [PC, null, null, '?tiled=1'], safari: [{ viewport: { width: 480, height: 300 } }, null, 'webkit'], 'phone-small': [{ ...PHONE, memory: 2 }], 'no-graphics': [PC] };      // WebKit on Linux paints on the processor: small, and without the second page
const VIEWS = { outside: ['6.5,1.7,6@1.5,1.6,0', 0.5], driver: ['-1.4,2.2,-8@1,1.7,0', 0.5], rear: ['-6,1.7,-3@-2,1.8,0', 0.5], kitchen: ['-1.2,2.35,0.05@0.4,2.0,0.6', 0.5], bed: ['1.75,2.95,0.1@-1,2.35,0.3', 0.5], cab: ['2.2,1.75,-0.4@4,1.5,-0.3', 0.5], hood: ['6.35,1.95,0.75@4.45,1.05,-0.05', 0.5, 'truck.hood'], night: ['-1.2,2.35,0.05@0.4,2.0,0.6', 0.95, 'int.ceiling1+int.ceiling2'] };
const problems = [], bad = (run, what) => { if (problems.includes(`${run}: ${what}`)) return; problems.push(`${run}: ${what}`); console.log(`  ✗ ${run}: ${what}`); }, wait = +(opt.wait || process.env.PATIENCE || 240000);      // PATIENCE=900000 when the computer is very busy

const jolt = (n) => { // the timers of the page come a little later each time: what only works because two things happen to come in the same order is found here (a drawing refused in one start out of six)
  const own = window.setTimeout; let k = n; window.setTimeout = (f, ms = 0, ...a) => own(f, ms + (k = (k * 1103515245 + 12345) % 2147483648) % (1 + n * 9), ...a); };
async function open(browser, run, [{ memory, ...ctxOpts }, without], query, late = 0) {
  const page = await (await browser.newContext(ctxOpts)).newPage(); if (memory) await page.addInitScript((m) => Object.defineProperty(navigator, 'deviceMemory', { get: () => m }), memory);
  page.on('pageerror', (e) => bad(run, 'error on the page: ' + e.message.slice(0, 200))); page.on('console', (m) => { if (/GL_INVALID|WebGL: (INVALID|CONTEXT)/.test(m.text())) bad(run, 'graphics message: ' + m.text().replace(/\[\.WebGL-\w+\] /, '').slice(0, 200)); else if (m.type() === 'error') bad(run, 'console: ' + m.text().slice(0, 240)); }); page.on('response', (r) => { if (r.status() >= 400) bad(run, `${r.status()} for ${new URL(r.url()).pathname}`); });
  // a picture smaller than the room it was given on the chip covers only a corner of it, and the rest keeps the old one: phones had a quarter of the sky lying on the ground, and
  // comparing a phone with itself could not show it
  await page.addInitScript(() => { const P = window.WebGL2RenderingContext?.prototype; if (!P) return; const bound = new Map(), room = new Map(), wrong = new Map(); let unit = 0; const hook = (n, f) => { const o = P[n]; P[n] = function (...a) { f(a); return o.apply(this, a); }; }, at = () => bound.get(unit);
    hook('activeTexture', (a) => { unit = a[0]; }); hook('bindTexture', (a) => { if (a[0] === 0x0DE1) bound.set(unit, a[1]); }); hook('texStorage2D', (a) => { if (a[0] === 0x0DE1) { room.set(at(), [a[3], a[4]]); wrong.delete(at()); } }); hook('deleteTexture', (a) => { room.delete(a[0]); wrong.delete(a[0]); });
    hook('texSubImage2D', (a) => { const t = at(), r = room.get(t); if (a[0] !== 0x0DE1 || a[1] || a[2] || a[3] || !r) return; const s = a[a.length - 1], [w, h] = a.length > 7 ? [a[4], a[5]] : [s.width, s.height]; if (w < r[0]) wrong.set(t, `${w}x${h} in ${r.join('x')}`); else wrong.delete(t); }); window.__corner = () => [...wrong.values()]; });
  await page.addInitScript((without) => { localStorage.setItem('helpSeen', '1'); if (!without) return; for (const P of [window.WebGL2RenderingContext?.prototype]) { const g = P.getExtension, s = P.getSupportedExtensions; P.getExtension = function (n) { return without.includes(n) ? null : g.call(this, n); }; P.getSupportedExtensions = function () { return s.call(this).filter((n) => !without.includes(n)); }; } }, without || null);
  if (late) await page.addInitScript(jolt, late); await page.goto(`http://127.0.0.1:${port}/${query}`); await page.waitForFunction(() => window.__ready && window.__photoReady && window.__giReady && (window.__app.batch?.sorted ?? true), null, { timeout: wait }); return page;
}
const look = (page, [cam, time, ids = '']) => page.evaluate(async ({ cam, time, ids, limit }) => {
  const a = window.__app, [e, t] = cam.split('@').map((q) => q.split(',').map(Number)), press = (id, on) => a.press?.(id, on); a._governRes = () => {}; a.renderer.setPixelRatio(1); a.composer.setPixelRatio?.(1); a.setTimeOfDay(time); for (const i of ids.split('+').filter(Boolean)) press(i, true); a.setMode('seat', { pos: e, target: t }); const sky = a.photoEnv?.sky; if (sky) { sky.userData.centre.set(0, 0); sky.position.x = sky.position.z = 0; }                  // the forest comes along a little when you move: start it from the same place
  const t0 = performance.now(); let last = 0, calm = 0; while (performance.now() - t0 < limit && calm < (window.__few || 40)) { await new Promise((r) => requestAnimationFrame(r)); const x = a.renderer.toneMappingExposure; calm = Math.abs(x / last - 1) < 0.0015 && !a.moving && !a.probes?.busy?.() && performance.now() - t0 > 2000 ? calm + 1 : 0; last = x; }      // everything has come to rest
  const c = a.renderer.domElement, o = document.createElement('canvas'); o.width = 500; o.height = Math.round(500 * c.height / c.width); const g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, o.width, o.height); const png = o.toDataURL('image/png'); for (const i of ids.split('+').filter(Boolean)) press(i, false); return png;
}, { cam, time, ids, limit: Math.max(40000, wait / 5) });
const compare = (a, b) => execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageChops, ImageFilter, ImageStat
a, b = [Image.open(p).convert('RGB').filter(ImageFilter.BoxBlur(2)) for p in sys.argv[1:3]]
k = [x / max(1, y) for x, y in zip(ImageStat.Stat(a).mean, ImageStat.Stat(b).mean)]; k = sum(k) / 3
d = ImageChops.difference(a, b.point(lambda v: min(255, v * k))).convert('L'); h = d.histogram(); n = sum(h)
print(round(100 * sum(h[13:]) / n, 2), round(100 * (k - 1), 1), max(ImageStat.Stat(a).mean))`, a, b]).toString().trim().split(' ').map(Number);      // share of the picture that clearly differs, difference in brightness, brightness

// two pages with the whole rig need up to 6 GB: on a full computer the system stops one of them (it happened), so wait until there is room
const room = async () => { for (let i = 0; i < 120; i++) { let free = 99; try { free = +fs.readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s+(\d+)/)[1] / 1048576; } catch { return; } if (free > 6.5) return; await new Promise((r) => setTimeout(r, 5000)); } };
/** without WebGL 2: a plain message and a button within a few seconds, nothing that goes on turning */
async function noGraphics(run) {
  const start = Date.now(), browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--disable-gpu', '--disable-software-rasterizer', '--disable-3d-apis'] });
  try { const page = await (await browser.newContext(RUNS[run][0])).newPage(); await page.goto(`http://127.0.0.1:${port}/`); await page.waitForFunction(() => /3D graphics/.test(document.querySelector('#loading .why')?.textContent || '') && document.querySelector('#loading button') && !document.querySelector('#loading .spin'), null, { timeout: 60000 });
    console.log(`  ✓ ${run}: says so and offers to try again (${((Date.now() - start) / 1000).toFixed(0)} s)`); } catch { bad(run, 'no message that this browser cannot show 3D graphics'); } finally { await browser.close(); }
}
async function check(run) {
  if (run === 'no-graphics') return noGraphics(run);
  const [ctxOpts, without, engine, query = ''] = RUNS[run], start = Date.now(); let browser;
  try { browser = engine === 'webkit' ? await webkit.launch() : await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: GPU }); } catch (e) { if (engine) { console.log(`  – ${run}: not checked, WebKit is not installed (npx playwright-core install webkit)`); return; } throw e; }
  try {
    const page = await open(browser, run, [ctxOpts, without], query); if (engine === 'webkit') await page.evaluate(() => { window.__few = 6; });
    const state = await page.evaluate(() => { const a = window.__app, r = a.renderer, gl = r.getContext(), P = r.info.programs; return { programs: P.length, refused: P.filter((p) => gl.isProgram(p.program) && !gl.getProgramParameter(p.program, gl.LINK_STATUS)).map((p) => `${p.name}: ${(gl.getProgramInfoLog(p.program) + gl.getShaderInfoLog(p.vertexShader) + gl.getShaderInfoLog(p.fragmentShader)).replace(/\s+/g, ' ').slice(0, 160)}`), said: a.refused || '', error: gl.getError(), parts: a.batch?.parts, toast: [...document.querySelectorAll('.toasts *')].map((e) => e.textContent).join(' ').slice(0, 200) }; });
    // things that fall back to a stand-in with only a warning (once a comment in the middle of a line had swallowed a `return`, and the forest was gone)
    const world = await page.evaluate(() => { const a = window.__app; return [window.__photoReady !== true && `the photo world: ${window.__photoReady}`, !a.photoEnv?.envTex && 'no light from the photo', a.scenery && 'the drawn meadow stands in for the photo', window.__giReady !== true && `the baked light: ${window.__giReady}`, !a.batch && 'no batches', a.quality !== 'low' && !a.detailCull && 'no culling', !a.fast && 'no fast path', !a.flat && 'no flat lists', !a.still && 'the page never rests'].filter(Boolean); });
    if (world.length) bad(run, 'missing: ' + world.join(', '));
    // the ready-made shapes (core/made.js) have come and each was the right one; Safari's sines differ in the last digit, so a few may be computed there after all
    const shelf = await page.evaluate(() => window.__app.loadNotes?.shelf); if (!shelf?.here) bad(run, 'the ready-made shapes did not come'); else if (shelf.wrong > (engine ? 9 : 0) || shelf.left > shelf.late + shelf.wrong) bad(run, `ready-made shapes: ${shelf.had} used, ${shelf.wrong} not the right ones, ${shelf.left} never asked for`);
    if (ctxOpts.memory) { const l = await page.evaluate(() => JSON.parse(localStorage.getItem('sim.attempt') || '{}').level); if (l !== 2) bad(run, `a phone with ${ctxOpts.memory} GB starts at level ${l}, not 2`); }
    const again2 = await page.evaluate(() => window.__late?.() || 0); if (again2) bad(run, `${again2} pictures were let go before the graphics chip had their last state`);
    const corner = await page.evaluate(() => window.__corner?.() || []); if (corner.length) bad(run, `${corner.length} pictures cover only a corner of their place: ${corner.slice(0, 3).join(', ')}`);
    if (state.refused.length || state.said) bad(run, `${state.refused.length} of ${state.programs} shader programs refused: ${state.refused[0] || state.said}`); if (state.error) bad(run, 'graphics error ' + state.error); if (state.toast) bad(run, 'the page says: ' + state.toast);
    // you stand on the ground where you start, also after a while, and can walk
    const feet = await page.evaluate(async () => { const a = window.__app, w = (ms) => new Promise((r) => setTimeout(r, ms)), y = () => +a.camera.position.y.toFixed(2), out = [a.mode, y()]; await w(2500); out.push(y()); a.walk.keys.KeyW = true; await w(1500); a.walk.keys.KeyW = false; out.push(y(), +a.camera.position.x.toFixed(1)); return out; });
    if (feet[0] !== 'walk' || [feet[1], feet[2], feet[3]].some((y) => y < 0.9 || y > 4)) bad(run, `at the start: ${feet[0]}, eyes at ${feet.slice(1, 4).join(', ')} m`);
    // nobody moves, nothing runs: the page keeps its picture and the graphics chip has nothing to do (core/still.js). It once drew on for a day, and a MacBook ran hot
    const rest = await page.evaluate(async () => { const a = window.__app, st = a.still; if (!st) return { share: 0, why: 'still.js is not there' }; let best = { share: -1 }; for (let k = 0; k < 8 && best.share < 0.85; k++) { await new Promise((r) => setTimeout(r, 2500)); const own = st.rest, why = {}; let n = 0, kept = 0; st.rest = function () { st.why = ''; const x = own.call(this); n++; if (x) kept++; else if (st.why) why[st.why] = (why[st.why] || 0) + 1; return x; }; await new Promise((r) => setTimeout(r, 2500)); st.rest = own; const share = kept / Math.max(1, n); if (n > 20 && share > best.share) best = { share, why: JSON.stringify(why) }; } return best; });
    if (engine !== 'webkit' && rest.share < 0.85) bad(run, `the page does not come to rest: only ${Math.round(rest.share * 100)} % of the pictures kept while nothing moves (${rest.why})`);
    // pointing at things: asked with every move of the mouse. A batch must not answer (its parts do); once one did, and every move cost seconds
    const point = await page.evaluate(() => { const a = window.__app, ms = [], P = []; a.setMode('orbit', { pos: [6.5, 1.7, 6], target: [1.5, 1.6, 0] }); a.orbit?.update(); a.camera.updateMatrixWorld(true); a.scene.updateMatrixWorld(); for (let i = 0; i < 9; i++) P.push([(i % 3 - 1) * 0.35, ((i / 3 | 0) - 1) * 0.35]);
      for (const [x, y] of P) { let best = 1e9; for (let k = 0; k < 3; k++) { const t = performance.now(); a.picker.pick(x, y); best = Math.min(best, performance.now() - t); } ms.push(best); } const answers = (a.batch?.batches || []).filter((b) => { const L = []; let asked = 0; const g = b.geometry, bs = g.boundingSphere; g.boundingSphere = { center: bs.center, get radius() { asked++; return bs.radius; }, clone: () => (asked++, bs.clone()), copy: bs.copy }; try { b.raycast(a.picker.ray, L); } catch { asked++; } g.boundingSphere = bs; return asked || L.length; }).length; return { ms: ms.sort((p, q) => p - q)[4], answers }; });
    if (point.answers) bad(run, `${point.answers} batches answer the mouse`); if (point.ms > 150) bad(run, `pointing at the rig takes ${point.ms.toFixed(0)} ms each time`);
    if (engine === 'webkit') { // it opens, the shaders are accepted, the views are not black
      const seen = []; for (const n of ['outside', 'kitchen', 'cab']) { const f = `${out}/${run}_${n}.png`; fs.writeFileSync(f, Buffer.from((await look(page, VIEWS[n])).split(',')[1], 'base64')); const [, , mean] = compare(f, f); seen.push(`${n} ${mean.toFixed(0)}`); if (mean < 12) bad(run, `${n}: the picture is black (${f})`); }
      console.log(`  ${problems.some((q) => q.startsWith(run)) ? '✗' : '✓'} ${run}: ${state.programs} programs accepted, brightness ${seen.join(', ')} (${((Date.now() - start) / 1000).toFixed(0)} s)`); return;
    }
    const plain = await open(browser, run + ' (plain)', [ctxOpts, without], '?noheat&nobatch&nocull&nofast&nostill&nosplit&noone&nomade'), seen = [];
    for (const [n, v] of Object.entries(VIEWS)) {
      const [a, b] = await Promise.all([look(page, v), look(plain, v)]), fa = `${out}/${run}_${n}.png`, fb = `${out}/${run}_${n}_plain.png`; fs.writeFileSync(fa, Buffer.from(a.split(',')[1], 'base64')); fs.writeFileSync(fb, Buffer.from(b.split(',')[1], 'base64'));
      const [share, light, mean] = compare(fa, fb); seen.push(`${n} ${share}%`); if (mean < 4) bad(run, `${n}: the picture is black`); if (share > 1.2) bad(run, `${n}: ${share} % of the picture differs from the plain drawing (${fa}, ${fb})`); if (Math.abs(light) > 12) bad(run, `${n}: brightness differs by ${light} %`);
    }
    await plain.close();
    if (run === 'computer' || run === 'phone') for (const n of [1, 2, 4]) { const p = await open(browser, `${run}, start ${n}`, [ctxOpts, without], n === 1 ? '?made=check' : query, n), [e, apart] = await p.evaluate(() => [window.__app.renderer.getContext().getError(), window.__app.loadNotes?.shelf?.apart]); if (apart) bad(run, `${apart.length} ready-made shapes are not what the page computes: ${apart.slice(0, 3).join('; ')}`); if (e) bad(run, `graphics error ${e} at a start with later timers (${n})`); await p.close(); }
    const before = `${out}/${run}_before.png`, after = `${out}/${run}_after.png`; fs.writeFileSync(before, Buffer.from((await look(page, VIEWS.outside)).split(',')[1], 'base64'));
    // batches (batch.js) keep a table of places: each row has to agree with the mesh it stands for
    await page.evaluate(() => { window.__where = () => { const B = window.__app.batch; if (!B) return ''; const L = [], T = B.table.data; for (const b of B.batches) for (const q of b.parts) { if (q.off) continue; const e = q.o.matrixWorld.elements, k = q.row * 24; let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(T[k + i] - e[i])); let on = true; for (let o = q.o; o; o = o.parent) on &&= o.visible; if (d > 1e-3 && on && !q.o._cull?.dirty) L.push(`${q.o.name} by ${d.toFixed(2)}`); } return L.length ? `${L.length}: ${L.slice(0, 3).join(', ')}` : ''; }; });
    await page.evaluate(async () => { const a = window.__app, w = (ms) => new Promise((r) => setTimeout(r, ms)); for (const id of ['truck.door.fl', 'door.entry']) { a.press?.(id); await w(1500); a.press?.(id); await w(1500); } const x = a.explode; await x.toggle(); x.set(1); await w(1500); x.set(0); a.press?.('truck.hood'); await w(3000); window.__stray = window.__where(); a.press?.('truck.hood'); await w(3000); x.set(0.4); await w(700); x.hold = false; x.to = 0; x.k = 0.02; await w(2500); });
    const stray = await page.evaluate(() => [window.__stray, window.__where()]); if (stray[0] || stray[1]) bad(run, `parts drawn where they are not: ${stray[0] || stray[1]}`);
    if (await page.evaluate(() => window.__app.explode.active)) bad(run, 'Explode does not close'); fs.writeFileSync(after, Buffer.from((await look(page, VIEWS.outside)).split(',')[1], 'base64')); const [again] = compare(before, after); if (again > 1.2) bad(run, `after doors and Explode the picture is not the same: ${again} %`);
    if (run === 'computer' || run === 'phone-small') { // the light pictures (governor.js)
      const f = `${out}/${run}_light.png`, g = `${out}/${run}_full.png`; await page.evaluate(() => window.__app.setLight(true)); fs.writeFileSync(f, Buffer.from((await look(page, VIEWS.outside)).split(',')[1], 'base64')); await page.evaluate(() => window.__app.setLight(false)); fs.writeFileSync(g, Buffer.from((await look(page, VIEWS.outside)).split(',')[1], 'base64'));
      const [share, light] = compare(f, before), [back] = compare(g, before); if (share > 12 || Math.abs(light) > 12) bad(run, `the light pictures look different: ${share} %, brightness ${light} % (${f})`); if (back > 1.2) bad(run, `after the light pictures the full ones are not the same: ${back} % (${g})`);
    }
    const late = await page.evaluate(() => { const a = window.__app, gl = a.renderer.getContext(); return [gl.getError(), a.renderer.info.programs.filter((p) => gl.isProgram(p.program) && !gl.getProgramParameter(p.program, gl.LINK_STATUS)).length]; }); if (late[0] || late[1]) bad(run, `after use: graphics error ${late[0]}, ${late[1]} programs refused`);
    const inv = await page.evaluate(invalidPixels, { quick: run !== 'computer' }); if (inv.bad.length) bad(run, `${inv.bad.length} of ${inv.looked} pictures hold invalid pixels: ${inv.bad.slice(0, 3).map(([s, p, d, n, w]) => `${s}, ${p} → ${d}: ${n} (${w})`).join('; ')}`); for (const d of inv.dark) bad(run, d);
    console.log(`  ${problems.some((q) => q.startsWith(run)) ? '✗' : '✓'} ${run}: ${state.programs} programs accepted, pointing ${point.ms.toFixed(0)} ms, differences ${seen.join(', ')}, after use ${again}%, invalid pixels in ${inv.bad.length} of ${inv.looked} pictures (${((Date.now() - start) / 1000).toFixed(0)} s)`);
  } catch (e) { bad(run, 'did not get through: ' + e.message.split('\n')[0].slice(0, 200)); } finally { await browser.close(); }
}
await new Promise((r) => setTimeout(r, 700)); console.log('release check of', dir);
const runs = opt.only ? String(opt.only).split(',') : Object.keys(RUNS), LIMIT = Math.max(9 * 60e3, wait * 2.5), two = async (i) => { if (i) await new Promise((r) => setTimeout(r, 45000)); while (runs.length) { await room(); const n = runs.shift(); if (!n) break; let clock; await Promise.race([check(n), new Promise((r) => { clock = setTimeout(() => { bad(n, 'takes too long'); r(); }, LIMIT); })]); clearTimeout(clock); } };      // the clock stops when the run is through: once it went off half an hour after a run that had passed
 await Promise.all(process.env.ONE ? [two(0)] : [two(0), two(1)]);
server.kill(); console.log(problems.length ? `NOT FIT TO PUBLISH: ${problems.length} problem(s)` : 'fit to publish'); process.exit(problems.length ? 1 : 0);
