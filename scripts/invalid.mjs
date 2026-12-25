// Invalid pixels. A shader that takes the root or a power of a negative number, or divides by nothing, gives a pixel that is no number. The picture's last steps filter those out,
// so nobody sees one; but anything that keeps or blurs a picture spreads it, and everything around turns black (the stove was lit, the reflections were taken anew, and the kitchen went
// black but for the brightest things: user, 2026-12-24). So the scene is looked at before any filter, with everything running that can run, by day, at dusk and at night, from ten places
// in all directions, and with everything open. Not one invalid pixel is allowed. Each hour starts with new reflections, so the room must also stay as bright as it was.
//   node scripts/invalid.mjs [DIR] [--phone]       DIR: a finished build (default dist/). scripts/release-check.mjs runs the same on every device
import path from 'node:path';
import { spawn } from 'node:child_process';

/** runs in the page; gives { looked, bad: [[state, place, direction, pixels, what is to blame]], dark: [state] } */
export async function invalidPixels({ quick = false } = {}) {
  const a = window.__app, r = a.renderer, c = a.composer, scene = c.passes[0], draw = scene.render, wait = (ms) => new Promise((q) => setTimeout(q, ms)), frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((q) => requestAnimationFrame(q)); };
  a._governRes = () => {}; r.setPixelRatio(1); c.setPixelRatio?.(1);
  // right after the scene is drawn, before the first filter: how many pixels are no number, and how bright the rest is
  let want = null; const gl = r.getContext(), floats = (rt) => { const w = rt.width, h = rt.height, f = new Float32Array(w * h * 4), q = r.properties.get(rt).__webglFramebuffer; r.state.bindFramebuffer(gl.FRAMEBUFFER, q); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, f); r.state.bindFramebuffer(gl.FRAMEBUFFER, null); return f; };
  const count = (rt) => { const f = floats(rt); let n = 0, sum = 0; for (let i = 0; i < f.length; i += 4) { const x = f[i] + f[i + 1] + f[i + 2]; if (Number.isFinite(x)) sum += x; else n++; } return [n, sum / (f.length / 4 * 3)]; };
  const corner = () => { const rt = a.gtao?.pdRenderTarget; if (!rt) return 0; const f = floats(rt); let k = 0; for (let i = 0; i < f.length; i += 4) if (!Number.isFinite(f[i])) k++; return k; };      // the corner shadows come after the filter
  scene.render = function (rr, wb, rb, ...q) { draw.call(this, rr, wb, rb, ...q); if (want) { const t = want; want = null; t(count(rb)); } };
  const look = async (pos, target) => { a.setMode('seat', { pos, target }); await frames(1); a.still?.wake?.(); a._stirred = true; const p = new Promise((q) => { want = q; }); let i = 0; while (want && i++ < 200) { r.toneMappingExposure *= 1 + 1e-4; await frames(1); } return want ? (want = null, [0, 0]) : p; };
  const PLACES = { aisle: [-0.75, 2.9, 0.05], stove: [-0.35, 2.75, 0.3], bed: [1.75, 2.95, 0.1], entry: [-1.6, 2.85, 0], driver: [2.95, 1.95, -0.45], back: [2.0, 1.85, 0.4], outside: [6.5, 1.7, 6], left: [-1.4, 2.0, -5], behind: [-6, 1.8, -2], engine: [5.6, 2.1, 0.5] };
  const SIDES = quick ? [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0.05, -1, 0.05]] : [[1, 0, 0], [1, 0, 1], [0, 0, 1], [-1, 0, 1], [-1, 0, 0], [-1, 0, -1], [0, 0, -1], [1, 0, -1], [0.05, -1, 0.3], [0.05, 1, 0.3]], TO = { outside: [[1.5, 1.6, 0]], left: [[1, 1.7, 0], [-2, 1.4, 0]], behind: [[-2, 1.8, 0]], engine: [[4.4, 1.1, 0]] };
  const blame = async (pos, target) => { // hide half of what is drawn, again and again, until one part is left
    const all = []; a.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !o._inBatch) all.push(o); }); let L = all; const was = new Map(L.map((o) => [o, o.layers.mask]));
    try { for (const o of all) o.layers.mask = 0; if ((await look(pos, target))[0]) return 'no part of the scene: sky, or what a mirror shows'; for (const [o, m] of was) o.layers.mask = m; while (L.length > 1) { const half = L.slice(0, L.length >> 1); for (const o of half) o.layers.mask = 0; const [n] = await look(pos, target); for (const o of half) o.layers.mask = was.get(o); L = n ? L.slice(L.length >> 1) : half; } } finally { for (const [o, m] of was) o.layers.mask = m; }
    const o = L[0], m = [].concat(o?.material || [])[0]; return `${o?.name || o?.parent?.name} (${m?.name || m?.type})`; };
  const bad = [], dark = []; let looked = 0;
  const round = async (state, places) => { let light = 0, n = 0; for (const p of places) for (const s of TO[p] || SIDES.map((d) => PLACES[p].map((v, i) => v + d[i]))) { const [k, b] = await look(PLACES[p], s); looked++; n++; light += b; if (k) bad.push([state, p, s.map((v) => +v.toFixed(2)).join(), k, bad.length < 6 ? await blame(PLACES[p], s) : '']); const c2 = corner(); if (c2) bad.push([state, p, s.map((v) => +v.toFixed(2)).join(), c2, 'the corner shadows (ao.js)']); } return light / n; };
  const hour = async (t) => { a.setTimeOfDay(t > 0.5 ? t - 0.06 : t + 0.06); await wait(700); a.setTimeOfDay(t); a.setMode('seat', { pos: PLACES.aisle, target: [-0.05, 2.25, 0.6] }); await wait(1200); for (let i = 0; i < 100 && (a.probes?.probes || []).some((p) => p.todo > 0 || p.face >= 0); i++) await frames(2); };      // away and back: all reflections are taken anew
  const IN = ['aisle', 'stove', 'bed', 'entry'], ALL = Object.keys(PLACES), press = async (L, ms = 60) => { for (const id of L) { a.press(id); await wait(ms); } };
  try {
    await hour(0.62); const before = await round('at rest', quick ? IN.slice(0, 2) : ALL);
    await press(['kitchen.glassCover'], 2600); await press(['kitchen.burner.rearLeft', 'kitchen.burner.front', 'kitchen.burner.rearRight', 'kitchen.ovenKnob', 'kitchen.ovenDoor', 'truck.hood', 'truck.start', 'truck.hazard', 'truck.fog', 'truck.cargoLamp', 'truck.dome', 'truck.mapLights', 'tv.power', 'media.radio', 'water.pump', 'kitchen.faucet', 'bath.shower', 'water.extShower', 'kitchen.hoodFan', 'fan.main', 'fan.bath', 'climate.furnace', 'ac.ceiling', 'generator.honda', 'ext.plumbingBayLight', 'ext.awningLed.side', 'ext.awningLed.rear', 'ext.markers', 'ext.porch.rear', 'ext.porch.side', 'int.ovenLight', 'int.hoodLight', 'int.dinetteReaderRear', 'int.dinetteReaderFront', 'int.readerBedLeft', 'int.readerBedRight', 'kitchen.fridgeDoor', 'kitchen.freezerDoor', 'bath.door']);
    await press(['int.ceiling1', 'int.ceiling2', 'int.ceiling3', 'int.ceiling4', 'int.kitchenUnder', 'int.dinetteUnder', 'int.caboverL', 'int.cabover', 'int.bath']); await press(['kitchen.igniter'], 2500);
    let glow = null; a.scene.traverse((o) => { if (o.isPointLight && o.userData.fixtureId === 'kitchen.burnerGlow') glow = o; }); if (!(glow?.intensity > 0)) bad.push(['the stove does not burn, so this proved little', '', '', 0, '']);
    for (const [t, name] of quick ? [[0.62, 'day'], [0.95, 'night']] : [[0.62, 'day'], [0.79, 'dusk'], [0.95, 'night'], [0.27, 'dawn']]) { await hour(t); const b = await round('everything on, ' + name, quick ? IN.slice(0, 2) : ALL); if (name === 'day' && b < before * 0.6) dark.push(`everything on, by day: ${(100 * b / before).toFixed(0)} % of the light there was before`); }
    if (!quick) { await press(['hatch.propane', 'hatch.battery', 'hatch.generator', 'hatch.plumbing', 'hatch.waterHeater', 'hatch.shower', 'hatch.fridgeAccess', 'hatch.underStairs', 'truck.door.fl', 'truck.door.fr', 'truck.door.rl', 'truck.door.rr', 'door.entry', 'awning.side', 'awning.rear', 'heki', 'window.kitchen', 'window.dinetteExit'], 30); await wait(9000); await hour(0.62); await round('everything on and open', ALL); }
  } finally { scene.render = draw; }
  return { looked, bad, dark };
}

if (process.argv[1]?.endsWith('invalid.mjs')) {
  const { chromium, devices } = await import('playwright-core'), dir = path.resolve(process.argv.slice(2).find((q) => !q.startsWith('--')) || 'dist'), port = 20000 + Math.floor(Math.random() * 20000), server = spawn('python3', [new URL('serve.py', import.meta.url).pathname, String(port), dir, '--bind', '127.0.0.1'], { stdio: 'ignore' }); await new Promise((q) => setTimeout(q, 700));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-webgl'] });
  try {
    const page = await (await browser.newContext(process.argv.includes('--phone') ? { ...devices['Pixel 7'], viewport: { width: 844, height: 390 } } : { viewport: { width: 800, height: 600 } })).newPage(); page.on('pageerror', (e) => console.log('error on the page:', e.message)); await page.addInitScript(() => localStorage.setItem('helpSeen', '1'));
    await page.goto(`http://127.0.0.1:${port}/`); await page.waitForFunction(() => window.__ready && window.__photoReady && window.__giReady, null, { timeout: 240000 });
    const R = await page.evaluate(invalidPixels, { quick: process.argv.includes('--quick') }); for (const [s, p, d, n, w] of R.bad.slice(0, 20)) console.log(`  ✗ ${s}, ${p} → ${d}: ${n} invalid pixels ${w && '· ' + w}`); for (const d of R.dark) console.log('  ✗ ' + d);
    console.log(R.bad.length || R.dark.length ? `${R.bad.length} of ${R.looked} pictures hold invalid pixels` : `ok: ${R.looked} pictures, not one invalid pixel`); process.exitCode = R.bad.length || R.dark.length ? 1 : 0;
  } finally { await browser.close(); server.kill(); }
}
