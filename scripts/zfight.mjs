// Find z-fighting (coplanar overlapping faces) across the whole rig.
//   node scripts/zfight.mjs [--only=camperInterior,camperExterior] [--samples=24]
// Prints mesh pairs (module: path) with hit counts and a world position; writes shots/zfight.json.
// Exit code 1 if any pairs are found.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const s = a.slice(2), i = s.indexOf('='); return i < 0 ? [s, true] : [s.slice(0, i), s.slice(i + 1)]; }));
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(`${url}?nohud&q=low&noao${opt.only ? '&only=' + opt.only : ''}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
const res = await page.evaluate(async (samples) => {
  const { zfightCheck } = await import('/src/core/zfight.js');
  return zfightCheck(window.__app, { samplesPerMesh: samples });
}, +(opt.samples || 24));
console.log(`${res.meshes} meshes, ${res.rays} probes → ${res.pairs.length} z-fighting pairs`);
for (const p of res.pairs.slice(0, 60)) console.log(`  ${String(p.hits).padStart(3)}× at [${p.at.join(', ')}]\n      ${p.a}\n   vs ${p.b}`);
fs.mkdirSync('shots', { recursive: true });
fs.writeFileSync('shots/zfight.json', JSON.stringify(res, null, 1));
await browser.close(); await server.close();
process.exit(res.pairs.length ? 1 : 0);
