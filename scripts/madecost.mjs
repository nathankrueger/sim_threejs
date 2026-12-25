// What would it bring to have a shape ready-made (src/core/made.js)? Per function: calls, time saved, size. Worth it is what takes long and is small.
//   node scripts/madecost.mjs URL [--phone]
import { chromium, devices } from 'playwright-core'; import zlib from 'node:zlib'; import { pack } from './shapes.mjs';
const url = process.argv.slice(2).find((q) => !q.startsWith('--')), phone = process.argv.includes('--phone');
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-webgl'] });
try {
  const p = await (await b.newContext(phone ? { ...devices['Pixel 7'] } : { viewport: { width: 1280, height: 720 } })).newPage(); p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 300)));
  await p.addInitScript(() => { window.__tape = []; }); await p.goto(url); await p.waitForFunction(() => window.__ready, null, { timeout: 110000 });
  const { takeTape } = await import('./shapes.mjs'), tape = await takeTape(p), by = new Map(); for (const e of tape) { const k = e.key.split(' ')[0], q = by.get(k) || by.set(k, { n: 0, ms: 0, list: [], bad: '' }).get(k); q.n++; q.ms += e.ms; if (e.bad) q.bad = e.bad; else q.list.push(e); }
  let ms = 0, kb = 0; for (const [k, q] of [...by].sort((a, b) => b[1].ms - a[1].ms)) { const z = q.list.length ? zlib.gzipSync(pack(q.list).body, { level: 9 }).length / 1e3 : 0; if (!q.bad) { ms += q.ms; kb += z; } console.log(`${k.padEnd(28)} ${String(q.n).padStart(4)} calls ${q.ms.toFixed(0).padStart(6)} ms ${z.toFixed(0).padStart(7)} kB   ${(q.ms / Math.max(z, 0.1) * 1000).toFixed(0).padStart(6)} ms per MB  ${q.bad}`); }
  console.log(`ALL ${tape.length} results, ${ms.toFixed(0)} ms, ${kb.toFixed(0)} kB`);
} finally { await b.close(); }
