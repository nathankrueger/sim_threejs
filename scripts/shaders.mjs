// Writes down the shader programs of a finished build, for a computer and a phone, so the page can compile them early (src/core/preheat.js).
//   node scripts/shaders.mjs DIR        after every build that is going to be served; without it the page still works, it only opens later
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { chromium, devices } from 'playwright-core';
import { shrink } from './glsl-shrink.mjs';
import { fingerprint } from '../src/core/fingerprint.js';
import { recorder } from './drawstates.mjs';

const dir = path.resolve(process.argv[2] || 'dist'), port = 20000 + Math.floor(Math.random() * 20000); process.chdir(new URL('..', import.meta.url).pathname);
const server = spawn('python3', ['scripts/serve.py', String(port), dir, '--bind', '127.0.0.1'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 700));
fs.mkdirSync(path.join(dir, 'shaders'), { recursive: true }); for (const f of fs.readdirSync(path.join(dir, 'shaders'))) fs.unlinkSync(path.join(dir, 'shaders', f));
let bad = 0;
await Promise.all([['high', { viewport: { width: 1280, height: 720 } }], ['mobile', { ...devices['Pixel 7'] }]].map(async ([kind, o]) => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-webgl'] });
  try {
    const p = await (await b.newContext(o)).newPage();
    await p.addInitScript(recorder); await p.addInitScript(() => { window.__asked = []; let main; globalThis.__readyProgram = (gl, v, f, a) => { if ((main ||= gl) === gl) window.__asked.push([v, f, a]); return undefined; }; });
    await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => window.__ready && window.__photoReady && window.__giReady, null, { timeout: +(process.env.PATIENCE || 110000) }); await p.waitForTimeout(6000);      // the reflections, too, are drawn once
    const { asked, build, states } = await p.evaluate(() => ({ asked: window.__asked, build: window.__build, states: [...window.__states].map(([k, s]) => [k, [...s]]) })); if (!asked.length) throw new Error('three.js did not ask (vite.config.js: is the hook still there?)');
    // text as runs of lines in one long list: programs share nearly all of it
    let before = 0, after = 0; const lines = [], at = new Map(), pack = (s) => { const out = [], L = s.split('\n'); for (let i = 0; i < L.length;) { let best = -1, len = 0; for (const j of at.get(L[i]) || []) { let k = 0; while (i + k < L.length && lines[j + k] === L[i + k]) k++; if (k > len) { len = k; best = j; } }
      if (best < 0) { best = lines.length; len = 1; (at.get(L[i]) || at.set(L[i], []).get(L[i])).push(best); lines.push(L[i]); } i += len; const n = out.length; if (n && out[n - 2] + out[n - 1] === best) out[n - 1] += len; else out.push(best, len); } return out; };
    const drawn = new Map(states), table = [];      // the states each is drawn in (drawstates.mjs)
    const seen = new Set(), programs = asked.map(([v, f, a]) => [fingerprint(v, f, a), v, f, a]).filter(([k]) => (seen.has(k) ? false : seen.add(k))).map(([k, v, f, a]) => { const [sv, sf] = [v, f].map(shrink); before += v.length + f.length; after += sv.length + sf.length; return [k, pack(sv), pack(sf), a, (drawn.get(v + '\u0000' + f) || drawn.get(f + '\u0000' + v) || []).map((s) => { let i = table.indexOf(s); if (i < 0) i = table.push(s) - 1; return i; })]; });
    const file = path.join(dir, 'shaders', `${kind}.json`), json = JSON.stringify({ build, lines, programs, states: table.map((s) => JSON.parse(s)) }); fs.writeFileSync(file, json); fs.writeFileSync(file + '.gz', zlib.gzipSync(json, { level: 9 }));
    console.log(`${kind}: ${programs.length} programs, ${(before / 1e6).toFixed(1)} → ${(after / 1e6).toFixed(1)} MB of text, ${lines.length} lines, ${(fs.statSync(file + '.gz').size / 1e3).toFixed(0)} kB compressed; ${programs.reduce((n, q) => n + q[4].length, 0)} drawing states, ${programs.filter((q) => !q[4].length).length} programs never drawn`);
  } catch (e) { console.log(kind, 'FAILED', e.message.split('\n')[0]); bad = 1; } finally { await b.close(); }
}));
server.kill(); process.exit(bad);
