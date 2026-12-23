// Headless screenshots for visual verification.
//   node scripts/shot.mjs exterior:0.55 kitchen:0.9:kitchen.glass.cover+kitchen.burner.0 [--w=1600 --h=900 --q=high --out=shots]
// Spec: view[:timeOfDay[:id+id+…]]  — ids are interactables to activate (in order) before the shot.
// Custom camera: cam=x,y,z@tx,ty,tz instead of a view name (seat=… looks any way, also up).
// Starts its own Vite dev server; uses the system Chrome via playwright-core.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const s = a.slice(2), i = s.indexOf('='); return i < 0 ? [s, true] : [s.slice(0, i), s.slice(i + 1)]; }));
const specs = args.filter((a) => !a.startsWith('--'));
if (!specs.length) specs.push('exterior:0.6');
const W = +(opt.w || 1600), H = +(opt.h || 900), Q = opt.q || 'high', OUT = opt.out || 'shots';
const settle = +(opt.settle || 2500);
fs.mkdirSync(OUT, { recursive: true });

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  executablePath: opt.chrome || '/usr/bin/google-chrome',
  args: [...(opt.cpu ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-gl=angle', '--use-angle=gl-egl', '--enable-gpu']), '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, ignoreHTTPSErrors: true });
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));

await page.goto(`${url}?nohud&q=${Q}${opt.qs ? "&" + opt.qs : ""}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
if (opt.photo) await page.waitForFunction(() => window.__photoReady, null, { timeout: 400000 }).catch(() => console.warn('photo env not ready'));
// --eval=js: run in the page once it is ready (app = window.__app)
if (opt.eval) await page.evaluate(`(async (app) => { ${opt.eval} })(window.__app)`);
await page.waitForFunction(() => window.__giReady === undefined || window.__giReady, null, { timeout: 60000 }).catch(() => console.warn('gi not ready'));

for (const spec of specs) {
  const [view, time, acts] = spec.split(':');
  const name = spec.replace(/[^a-z0-9.+-]+/gi, '_').slice(0, 120);
  await page.evaluate(async ({ view, time, acts }) => {
    const app = window.__app;
    const { activate } = await import('/src/core/interact.js');
    if (time) app.setTimeOfDay(parseFloat(time));
    if (view.startsWith('cam=')) {
      const [p, t] = view.slice(4).split('@').map((s) => s.split(',').map(Number));
      app.setMode('orbit', { pos: p, target: t }); app.camera.position.set(...p); app.orbit.target.set(...t); app.orbit.update();
    } else if (view.startsWith('seat=')) {                       // stand or sit there and look anywhere, also straight up
      const [p, t] = view.slice(5).split('@').map((s) => s.split(',').map(Number)); app.setMode('seat', { pos: p, target: t });
    } else app.setView(view);
    if (acts) for (const id of acts.split('+')) { if (!activate(id)) console.warn('activate failed: ' + id); }
  }, { view, time, acts });
  // let actuators run to completion and frames accumulate
  await page.waitForTimeout(settle);
  const frames0 = await page.evaluate(() => window.__app._frames);
  await page.waitForFunction((f0) => window.__app._frames > f0 + 3, frames0, { timeout: 120000 });
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, timeout: 300000 });
  console.log('saved', file);
}
const stats = await page.evaluate(() => { const r = window.__app.renderer.info; return { calls: r.render.calls, tris: r.render.triangles, geos: r.memory.geometries, tex: r.memory.textures }; });
console.log('render stats', JSON.stringify(stats));
if (logs.length) { console.log('--- console ---'); console.log(logs.slice(0, 60).join('\n')); }
await browser.close();
await server.close();
