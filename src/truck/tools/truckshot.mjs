// Truck-builder verification harness (not part of the app bundle).
//   node src/truck/tools/truckshot.mjs <qs> <jobs.json>
// jobs: [{ out, pos:[x,y,z], target:[x,y,z], fov, time, w, h, eval }]
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const [qs = 'only=truck', jobsFile] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
const W = jobs[0].w || 1280, H = jobs[0].h || 720;
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('console', (m) => { const t = m.text(); if (!t.includes('[vite]') && (m.type() === 'error' || m.type() === 'warning' || t.includes('[diesel]'))) console.log(`[${m.type()}] ${t}`); });
page.on('pageerror', (e) => console.log(`[pageerror] ${e.message}`));
await page.goto(`${url}?nohud&q=${process.env.Q || 'high'}&${qs}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
for (const j of jobs) {
  if (j.w && (j.w !== W || j.h !== H)) await page.setViewportSize({ width: j.w, height: j.h });
  const r = await page.evaluate(async (j) => {
    const app = window.__app;
    if (j.time != null) app.setTimeOfDay(j.time);
    if (j.eval) await (0, eval)(j.eval);
    if (j.pos) { app.setMode('orbit', { pos: j.pos, target: j.target }); app.camera.position.set(...j.pos); app.orbit.target.set(...j.target); app.orbit.update(); }
    if (j.fov) { app.camera.fov = j.fov; app.camera.updateProjectionMatrix(); }
    return 'ok';
  }, j);
  if (j.probe) { const v = await page.evaluate(async (src) => (0, eval)(src), j.probe); console.log(JSON.stringify(v, null, 1)); if (!j.out) continue; }
  await page.waitForTimeout(j.settle || 2500);
  if (j.fov) await page.evaluate((f) => { const c = window.__app.camera; c.fov = f; c.updateProjectionMatrix(); }, j.fov);   // the resize handler resets it
  const f0 = await page.evaluate(() => window.__app._frames);
  await page.waitForFunction((f0) => window.__app._frames > f0 + 3, f0, { timeout: 60000 });
  await page.screenshot({ path: j.out, timeout: 300000 }); console.log('saved', j.out, r);
}
await browser.close(); await server.close();
