// Seam / gap check (everything closed). Usage:
//   node scripts/seams.mjs truck            → checks the truck group
//   node scripts/seams.mjs camperExterior   → checks the camper shell
//   [--step=0.03 --jump=0.09 --out=shots/seams --shots]  (--shots saves marked screenshots per side)
// Exit code 1 if any seams/holes are found. Fix until it reports 0.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const s = a.slice(2), i = s.indexOf('='); return i < 0 ? [s, true] : [s.slice(0, i), s.slice(i + 1)]; }));
const part = args.find((a) => !a.startsWith('--')) || 'truck';
const OUT = opt.out || 'shots/seams';
fs.mkdirSync(OUT, { recursive: true });

const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 700 }, ignoreHTTPSErrors: true });
const logs = [];
page.on('pageerror', (e) => logs.push(e.message));
await page.goto(`${url}?nohud&q=low&noao&only=${part}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
const res = await page.evaluate(async ({ part, step, jump }) => {
  const { seamCheck, showSeamMarkers } = await import('/src/core/seamcheck.js');
  const app = window.__app;
  const target = app.parts[part]?.group || app.root.getObjectByName(part);
  if (!target) return { error: 'part not found: ' + part };
  // Per-part scoping: skin only. Mechanical underbody / wheels legitimately have gaps,
  // and the truck bed is open-topped.
  const { TRUCK, CAMPER } = await import('/src/layout.js');
  const mech = /wheel|tire|chassis|frame|axle|exhaust|underbody|engine|fastgun|tiedown|mudflap|interior/i;
  const exclude = (o) => { for (let p = o; p && p !== target; p = p.parent) if (mech.test(p.name || '')) return true; return false; };
  const cfg = part === 'truck'
    ? { sides: ['+z', '-z', '+x', '-x'], minY: TRUCK.rockerY + 0.04, exclude }
    : part === 'camperExterior'
      ? { sides: ['+z', '-z', '+x', '-x', '+y'], minY: CAMPER.yB - 0.05, exclude }
      : { exclude };
  const r = seamCheck(app, { target, step, jump, ...cfg });
  showSeamMarkers(app, r.clusters);
  return r;
}, { part, step: +(opt.step || 0.03), jump: +(opt.jump || 0.09) });
if (res.error) { console.error(res.error); process.exit(2); }
console.log(JSON.stringify(res.sides));
console.log(`${res.clusters.length} seam/hole clusters`);
for (const c of res.clusters.slice(0, 40)) console.log(`  ${c.kind.padEnd(5)} side ${c.side} cells ${String(c.cells).padStart(3)} at [${c.at.join(', ')}]`);
fs.writeFileSync(path.join(OUT, `${part}.json`), JSON.stringify(res, null, 1));
if (opt.shots) {
  const views = { '+z': [[0.8, 1.3, 12], [0.8, 1.3, 0]], '-z': [[0.8, 1.3, -12], [0.8, 1.3, 0]], '+x': [[14, 1.4, 0], [0, 1.4, 0]], '-x': [[-12, 1.6, 0], [0, 1.6, 0]] };
  for (const [s, [p, t]] of Object.entries(views)) {
    await page.evaluate(({ p, t }) => { const a = window.__app; a.setMode('orbit', { pos: p, target: t }); a.camera.position.set(...p); a.orbit.target.set(...t); a.camera.fov = 30; a.camera.updateProjectionMatrix(); a.orbit.update(); }, { p, t });
    const f0 = await page.evaluate(() => window.__app._frames);
    await page.waitForFunction((f) => window.__app._frames > f + 2, f0, { timeout: 120000 });
    const file = path.join(OUT, `${part}_${s.replace('+', 'p').replace('-', 'm')}.png`);
    await page.screenshot({ path: file }); console.log('saved', file);
  }
}
if (logs.length) console.log('page errors:', logs.slice(0, 5).join('\n'));
await browser.close(); await server.close();
process.exit(res.clusters.length ? 1 : 0);
