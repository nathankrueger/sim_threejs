// Writes down the shader programs of a finished build, for a computer and a phone, so the page can compile them early (src/core/preheat.js).
//   node scripts/shaders.mjs DIR        after every build that is going to be served; without it the page still works, it only opens later
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { devices } from 'playwright-core';
import { chrome, fromBuild } from './lib.mjs';
import { shrink } from './glsl-shrink.mjs';
import { fingerprint } from '../src/core/fingerprint.js';
import { recorder } from './drawstates.mjs';

const dir = path.resolve(process.argv[2] || 'dist'); process.chdir(new URL('..', import.meta.url).pathname);
const server = await fromBuild(dir);
fs.mkdirSync(path.join(dir, 'shaders'), { recursive: true }); for (const f of fs.readdirSync(path.join(dir, 'shaders'))) fs.unlinkSync(path.join(dir, 'shaders', f));
let bad = 0;
await Promise.all([['high', { viewport: { width: 1280, height: 720 } }], ['mobile', { ...devices['Pixel 7'] }]].map(async ([kind, o]) => {
  const b = await chrome();
  try {
    const p = await (await b.newContext(o)).newPage();
    await p.addInitScript(recorder); await p.addInitScript(() => { window.__asked = []; let main; globalThis.__readyProgram = (gl, v, f, a) => { if ((main ||= gl) === gl) window.__asked.push([v, f, a]); return undefined; }; });
    await p.goto(server.url); await p.waitForFunction(() => window.__ready && window.__photoReady && window.__giReady, null, { timeout: +(process.env.PATIENCE || 110000) }); await p.waitForTimeout(6000);      // the reflections, too, are drawn once
    // Then once round the rig and through every view: a program that only shows up there belongs into the list too, or the picture stands still when somebody turns round to it (owner, 2026-12-29)
    const base = await p.evaluate(async () => { const n = window.__asked.length, a = window.__app, T = a.orbit.target, c = a.camera.position, wait = (ms) => new Promise((r) => setTimeout(r, ms)), look = async (ms = 130) => { a.orbit.update?.(); await wait(ms); };
      a.setView('exterior'); await wait(300); const mid = T.clone(); for (const [far, up] of [[9, 1.6], [6, 0.9], [4, 1.9]]) for (let k = 0; k < 14; k++) { const w = k / 14 * Math.PI * 2; c.set(mid.x + far * Math.cos(w), up, mid.z + far * Math.sin(w)); T.set(mid.x, 1.5, mid.z); await look(); }
      for (const b of document.querySelectorAll('#hud .views button')) { b.click(); await wait(700); if (a.mode === 'orbit') continue; for (let k = 0; k < 6; k++) { a.setMode(a.mode, { pos: c.toArray(), target: [c.x + Math.cos(k * 1.05), c.y - 0.15, c.z + Math.sin(k * 1.05)] }); await wait(160); } } return n; });
    // the second set, which knows how to bend (core/bend.js), for whoever drives off: in the same list, apart from the others
    const first = await p.evaluate(async () => { const n = window.__asked.length; await window.__app.bendAhead?.({ hurry: true }); return n; });
    const { asked, build, states } = await p.evaluate(() => ({ asked: window.__asked, build: window.__build, states: [...window.__states].map(([k, s]) => [k, [...s]]) })); if (!asked.length) throw new Error('three.js did not ask (vite.config.js: is the hook still there?)');
    // text as runs of lines in one long list: programs share nearly all of it
    let before = 0, after = 0; const lines = [], at = new Map(), pack = (s) => { const out = [], L = s.split('\n'); for (let i = 0; i < L.length;) { let best = -1, len = 0; for (const j of at.get(L[i]) || []) { let k = 0; while (i + k < L.length && lines[j + k] === L[i + k]) k++; if (k > len) { len = k; best = j; } }
      if (best < 0) { best = lines.length; len = 1; (at.get(L[i]) || at.set(L[i], []).get(L[i])).push(best); lines.push(L[i]); } i += len; const n = out.length; if (n && out[n - 2] + out[n - 1] === best) out[n - 1] += len; else out.push(best, len); } return out; };
    const drawn = new Map(states), table = [];      // the states each is drawn in (drawstates.mjs)
    // the first few are needed at once; then the big ones, the small ones last: the page waits for the last one, and when that was a big one it opened 0.7 s later (2026-12-31)
    const size = new Map(), seen = new Set(), own = asked.map(([v, f, a], i) => [fingerprint(v, f, a), v, f, a, i]).filter(([k]) => (seen.has(k) ? false : seen.add(k))), later = own.filter((q) => q[4] >= base && q[4] < first).length, bends = new Set(own.filter((q) => q[4] >= first).map((q) => q[0])), programs = own.map(([k, v, f, a]) => { const [sv, sf] = [v, f].map(shrink); before += v.length + f.length; after += sv.length + sf.length; size.set(k, sv.length + sf.length); return [k, pack(sv), pack(sf), a, (drawn.get(v + '\u0000' + f) || drawn.get(f + '\u0000' + v) || []).map((s) => { let i = table.indexOf(s); if (i < 0) i = table.push(s) - 1; return i; })]; });
    const bent = programs.filter((q) => bends.has(q[0])); for (const q of bent) programs.splice(programs.indexOf(q), 1); if (!bent.length && asked.length > first) throw new Error('the shaders that bend are the same as the others');
    for (const L of [bent, programs]) L.push(...L.splice(L === bent ? 0 : 4).sort((a, b) => Math.round(size.get(b[0]) / 6000) - Math.round(size.get(a[0]) / 6000)));
    const file = path.join(dir, 'shaders', `${kind}.json`), json = JSON.stringify({ build, lines, programs, bent: bent.map((q) => q.slice(0, 4)), states: table.map((s) => JSON.parse(s)) }); fs.writeFileSync(file, json); fs.writeFileSync(file + '.gz', zlib.gzipSync(json, { level: 9 }));
    console.log(`${kind}: ${programs.length} programs (${later} of them only in other views), ${(before / 1e6).toFixed(1)} → ${(after / 1e6).toFixed(1)} MB of text, ${lines.length} lines, ${(fs.statSync(file + '.gz').size / 1e3).toFixed(0)} kB compressed; ${programs.reduce((n, q) => n + q[4].length, 0)} drawing states, ${programs.filter((q) => !q[4].length).length} programs never drawn; ${bent.length} that bend`);
  } catch (e) { console.log(kind, 'FAILED', e.message.split('\n')[0]); bad = 1; } finally { await b.close(); }
}));
server.close(); process.exit(bad);
