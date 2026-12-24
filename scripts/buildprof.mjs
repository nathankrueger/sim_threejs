// Where does the time go that the page itself spends before it opens? Compares builds that are being served, taking turns, so that a busy or slow computer hurts all alike.
//   node scripts/buildprof.mjs [--kind=pc|phone] [--runs=3] [--slow=1] [--upto=programs] [--top=40] [--all] URL [URL…]
// Without --all it stops where the shader programs would be waited for (they are measured by scripts/loadtime.mjs), so the numbers are the page's own work.
// Two numbers per stage: the time on the clock, and behind it the time the page's own thread really worked (Chrome notes it with every mark). On a computer that is busy with other
// things only the second one says anything about the code; what the clock says on top is waiting, for others or for the graphics chip.
// --top=N adds the N busiest functions (needs a build with --minify false to be readable), --save=NAME keeps the profile for the browser's own tools. Prints the median of the runs, in ms.
import { chromium, devices } from 'playwright-core'; import fs from 'node:fs';
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d, all = process.argv.includes('--all');
const urls = process.argv.slice(2).filter((a) => !a.startsWith('--')), kind = opt('kind', 'pc'), runs = +opt('runs', 3), slow = +opt('slow', 1), top = +opt('top', 0);
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const once = async (url) => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-webgl'] });
  try {
    const p = await (await b.newContext(kind === 'phone' ? { ...devices['Pixel 7'] } : { viewport: { width: 1280, height: 720 } })).newPage(), c = await p.context().newCDPSession(p); if (slow > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: slow });
    p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 200)));
    await p.addInitScript((all) => { window.__long = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch { /* */ }
      if (!all) { let app; Object.defineProperty(window, '__app', { get: () => app, set(a) { app = a; a.precompile = () => { window.__stop = true; return new Promise(() => {}); }; } }); } }, all);
    if (top) { await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 }); await c.send('Profiler.start'); }
    const cdp = await b.newBrowserCDPSession(), work = new Map(); cdp.on('Tracing.dataCollected', ({ value }) => { for (const e of value) if (e.name.startsWith('lap ') && e.tts) work.set(e.name.slice(4), e.tts / 1000); else if (e.name === 'navigationStart' && e.args?.data?.documentLoaderURL?.startsWith(url.split('?')[0])) work.set('', e.tts / 1000); });
    if (!top) await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['blink.user_timing'] }, transferMode: 'ReportEvents' });
    await p.goto(url); await p.waitForFunction((all) => (all ? window.__ready : window.__stop), all, { timeout: 100000, polling: 200 });
    const r = await p.evaluate(() => ({ laps: performance.getEntriesByType('mark').filter((m) => m.name.startsWith('lap ')).map((m) => [m.name.slice(4), m.startTime]), long: window.__long }));
    if (!top) { const over = new Promise((ok) => cdp.once('Tracing.tracingComplete', ok)); await cdp.send('Tracing.end'); await over; r.laps.forEach((l) => { l[2] = work.get(l[0]) - (work.get('') || 0); }); }
    if (top) r.profile = (await c.send('Profiler.stop')).profile; return r;
  } finally { await b.close(); }
};
const got = urls.map(() => []); for (let i = 0; i < runs; i++) for (let j = 0; j < urls.length; j++) { const k = (i & 1) ? urls.length - 1 - j : j; got[k].push(await once(urls[k])); }
const names = [...new Set(got.flat().flatMap((r) => r.laps.map((l) => l[0])))], took = (r, n, c = 1) => { const i = r.laps.findIndex((l) => l[0] === n); return i < 0 ? 0 : r.laps[i][c] - (i ? r.laps[i - 1][c] : 0); };
const line = (n, v, w = []) => console.log(n.padEnd(20), ...v.map((x) => String(Math.round(x)).padStart(8)), w.length ? '   |' : '', ...w.map((x) => String(Math.round(x)).padStart(8))), two = (n, f) => line(n, got.map((g) => med(g.map((r) => f(r, 1)))), top ? [] : got.map((g) => med(g.map((r) => f(r, 2)))));
console.log(''.padEnd(20), 'clock, ms'.padStart(8 * urls.length), top ? '' : '      worked, ms'); for (const n of names) two(n, (r, c) => took(r, n, c));
two('ALL', (r, c) => r.laps.at(-1)[c]); two('without download', (r, c) => r.laps.at(-1)[c] - took(r, 'download', c)); if (runs > 1) for (const [t, c] of [['clock', 1], ['worked', 2]].slice(0, top ? 1 : 2)) console.log(`single runs, ${t}:`, got.map((g) => g.map((r) => Math.round(r.laps.at(-1)[c])).join(' ')).join('  |  '));
line('blocks > 200 ms', got.map((g) => med(g.map((r) => r.long.filter((l) => l[1] > 200).length)))); line('longest block', got.map((g) => med(g.map((r) => Math.max(0, ...r.long.map((l) => l[1])))))); console.log('the longest:'); got.forEach((g, i) => console.log(` ${i}:`, g[0].long.sort((x, y) => y[1] - x[1]).slice(0, 8).map((l) => `${Math.round(l[1])} at ${Math.round(l[0])}`).join(', ')));
if (top) got.forEach((g, i) => { const { profile } = g[0]; if (opt('save')) fs.writeFileSync(opt('save') + (i || '') + '.cpuprofile', JSON.stringify(profile)); const N = new Map(profile.nodes.map((n) => [n.id, n])), up = new Map(), self = new Map(), sum = new Map(), key = (f) => `${f.functionName || '(anon)'} ${f.url.split('/').pop().replace(/-[\w-]{8}\.js/, '')}:${f.lineNumber + 1}`;
  for (const n of profile.nodes) for (const ch of n.children || []) up.set(ch, n.id);
  const stack = new Map(), stackOf = (id) => { let s = stack.get(id); if (!s) { s = new Set(); for (let k = id; k !== undefined; k = up.get(k)) s.add(key(N.get(k).callFrame)); stack.set(id, s); } return s; };
  profile.samples.forEach((id, j) => { const dt = profile.timeDeltas[j] / 1000; self.set(key(N.get(id).callFrame), (self.get(key(N.get(id).callFrame)) || 0) + dt); for (const k of stackOf(id)) sum.set(k, (sum.get(k) || 0) + dt); });
  console.log(`\n${urls[i]}: busiest by themselves`); for (const [k, v] of [...self].sort((x, y) => y[1] - x[1]).slice(0, top)) console.log(String(Math.round(v)).padStart(6), k);
  console.log(`\n${urls[i]}: with everything they call`); for (const [k, v] of [...sum].sort((x, y) => y[1] - x[1]).slice(0, top * 3)) console.log(String(Math.round(v)).padStart(6), k); });
