// What does a frame cost? Guards against getting slower.
//   node scripts/frametime.mjs [DIR] [--views=kitchen,bed] [--save]      DIR: a finished build (default dist/)
// Per view: milliseconds per frame with the graphics chip run to the end (median of 3 rounds), draw calls and triangles of the usual frame (now and then one also draws a mirror anew: in an
// average that moved the numbers by 5 %, depending on what was measured before). Calls and
// triangles are exact and do not depend on the machine's load, milliseconds do: a first load-independent sign and a second honest one.
// --save writes docs/bench/frames.json; without it the numbers are compared with it, and more than 3 % more calls or triangles, or 15 % more time
// (measured again once before it counts), gives exit code 1.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

process.chdir(new URL('..', import.meta.url).pathname);
const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const dir = path.resolve(args.find((a) => !a.startsWith('--')) || 'dist'), FILE = 'docs/bench/frames.json', port = 20000 + Math.floor(Math.random() * 20000);
const VIEWS = { exterior: '6.5,1.7,6@1.5,1.6,0', stern: '-6,1.7,-3@-2,1.8,0', nose: '9,1.8,-3@4,1.4,0', kitchen: '-1.2,2.35,0.05@0.4,2.0,0.6', aisle: '-1.9,2.55,0@1.5,2.2,0', bed: '1.75,2.95,0.1@-1,2.35,0.3', cab: '2.2,1.75,-0.4@4,1.5,-0.3', night: '-1.2,2.35,0.05@0.4,2.0,0.6:0.95' };
const want = opt.views ? String(opt.views).split(',') : Object.keys(VIEWS), old = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : null;
const server = spawn('python3', ['scripts/serve.py', String(port), dir, '--bind', '127.0.0.1'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 600));
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); await p.goto(`http://127.0.0.1:${port}/?nohud&q=high`); await p.waitForFunction(() => window.__ready && window.__photoReady && window.__giReady && (window.__app.batch?.sorted ?? true), null, { timeout: 400000 });
const load = () => +fs.readFileSync('/proc/loadavg', 'utf8').split(' ')[0];
async function measure(v) {
  const [cam, time = '0.5'] = VIEWS[v].split(':');
  return p.evaluate(async ({ cam, time }) => {
    const a = window.__app, r = a.renderer, gl = r.getContext(), px = new Uint8Array(4), [e, t] = cam.split('@').map((q) => q.split(',').map(Number)), raf = () => new Promise((k) => requestAnimationFrame(k));
    a._governRes = () => {}; if (a.still) a.still.on = false; r.setPixelRatio(1);                                                                      // the resolution stays put, and every frame is drawn (still.js)
    a.setTimeOfDay(+time); a.setMode('orbit', { pos: e, target: t }); a.orbit.update(); const end = performance.now() + 1500; while (performance.now() < end) await raf();
    r.info.autoReset = false; const I = r.info.render, rounds = [], calls = [], tris = [], mid = (l) => l.sort((x, y) => x - y)[l.length >> 1];
    for (let k = 0; k < 3; k++) { const N = 24; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t0 = performance.now(); for (let i = 0; i < N; i++) { const c = I.calls, t = I.triangles; await raf(); calls.push(I.calls - c); tris.push(I.triangles - t); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); rounds.push((performance.now() - t0) / N); }
    const out = { ms: +rounds.sort((x, y) => x - y)[1].toFixed(1), calls: mid(calls), ktris: Math.round(mid(tris) / 1000) }; r.info.autoReset = true; return out;
  }, { cam, time });
}
const out = {}; let bad = 0; console.log(`load of the machine ${load()}\n${'view'.padEnd(10)}   ms/frame   calls   thousand triangles`);
for (const v of want) {
  let q = await measure(v); const o = old?.views[v]; let note = '';
  if (o && !opt.save) {
    if (q.ms > o.ms * 1.15 + 0.5) { const again = await measure(v); if (again.ms < q.ms) q = again; }
    if (q.ms > o.ms * 1.15 + 0.5) note += `  SLOWER than ${o.ms} ms`; if (q.calls > o.calls * 1.03 + 2) note += `  MORE CALLS than ${o.calls}`; if (q.ktris > o.ktris * 1.03 + 5) note += `  MORE TRIANGLES than ${o.ktris}`;
    if (q.calls < o.calls / 3 || q.ktris < o.ktris / 3) note += '  NOT COUNTED: something else uses the counter (report.js did)';       // once every view after the fourth said 0 calls, and nobody was warned
    if (/MORE|NOT/.test(note) || (note && load() < 6)) bad++;                               // on a busy computer the milliseconds say nothing: only calls and triangles count then
    if (!note) note = `  (was ${o.ms} ms, ${o.calls}, ${o.ktris})`;
  }
  out[v] = q; console.log(`${v.padEnd(10)} ${String(q.ms).padStart(10)} ${String(q.calls).padStart(7)} ${String(q.ktris).padStart(9)}${note}`);
}
await b.close(); server.kill();
if (opt.save) { fs.mkdirSync('docs/bench', { recursive: true }); fs.writeFileSync(FILE, JSON.stringify({ made: new Date().toISOString().slice(0, 10), views: { ...(old?.views || {}), ...out } }, null, 1) + '\n'); console.log('saved', FILE); }
process.exit(bad ? 1 : 0);
