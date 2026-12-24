// How long does a first visit take, at several link speeds, on a phone and on a computer?
//   node scripts/loadtime.mjs [DIR] [--rates=2,10,50] [--devices=phone,pc] [--jobs=3] [--save] [--full]
// DIR is a finished build (default dist/). It is served by scripts/serve.py on a private port, the link is slowed down on the way
// between the two (a small relay: the browser's own brake does not reach downloads in workers, and neither does its byte counter), and every
// visit starts with an empty cache. Rates are in Mbit/s. Prints per visit: when the rig opens, how much was downloaded until then, when everything
// (full quality) is there, and how much that was. --full waits for that on slow links too (minutes); otherwise it is worked out from what is left.
// --save keeps the numbers in docs/bench/load.json; without it they are compared with the numbers there, and anything more than 15 % and 1.5 s slower,
// or 5 % bigger, is reported and gives exit code 1.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { chromium, devices } from 'playwright-core';

process.chdir(new URL('..', import.meta.url).pathname);
const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const dir = path.resolve(args.find((a) => !a.startsWith('--')) || 'dist'), FILE = 'docs/bench/load.json';
const LINKS = { 1.6: [150, 'slow mobile'], 3.5: [60, 'the public share link, measured'], 10: [50, 'ordinary mobile'], 50: [20, 'good home line'], 1000: [1, 'same house'] };
const rates = (opt.rates ? String(opt.rates).split(',') : Object.keys(LINKS)).map(Number).sort((a, b) => b - a), kinds = String(opt.devices || 'phone,pc').split(',');
const port = 20000 + Math.floor(Math.random() * 20000), server = spawn('python3', ['scripts/serve.py', String(port), dir, '--bind', '127.0.0.1'], { stdio: 'ignore' });
const launch = () => chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-webgl', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });

/** A line of so many Mbit/s and ms there and back, shared by all connections, that counts what comes through */
async function line(rate, ms) {
  const link = { bytes: 0 }, perByte = 8 / (rate * 1e3), sockets = new Set(); let free = 0;                      // ms a byte takes; when the line is free again
  const relay = net.createServer((a) => { const b = net.connect(port, '127.0.0.1'); for (const q of [a, b]) { sockets.add(q); q.setNoDelay(true); q.on('error', () => { a.destroy(); b.destroy(); }); q.on('close', () => sockets.delete(q)); }
    a.on('data', (d) => setTimeout(() => b.writable && b.write(d), ms)); a.on('end', () => setTimeout(() => b.end(), ms));                      // the way there: short messages, only the delay
    let last = Promise.resolve(); b.on('data', (d) => { link.bytes += d.length; const now = performance.now(), at = Math.max(now, free) + d.length * perByte; free = at; if (at - now > 60) b.pause(); last = last.then(() => new Promise((r) => setTimeout(() => { if (a.writable) a.write(d); b.resume(); r(); }, Math.max(0, at - performance.now())))); });
    b.on('end', () => last.then(() => a.end())); });
  await new Promise((r) => relay.listen(0, '127.0.0.1', r)); link.port = relay.address().port; link.close = () => { for (const q of sockets) q.destroy(); relay.close(); }; return link;
}

async function visit(kind, rate) {
  const b = await launch(), limit = 170000, link = await line(rate, LINKS[rate]?.[0] ?? 40); try {
    const ctx = await b.newContext(kind === 'phone' ? { ...devices['Pixel 7'] } : { viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(), c = await ctx.newCDPSession(p);
    let files = 0; await c.send('Network.enable'); c.on('Network.requestWillBeSent', () => { files++; });
    await p.goto(`http://localhost:${port}/favicon.svg`); await p.waitForTimeout(300); const b0 = link.bytes, got = () => link.bytes - b0; files = 0;             // come from another site, like a visitor: leaving the browser's own blank page holds up the graphics
    const t0 = Date.now(), at = () => (Date.now() - t0) / 1000; await p.goto(`http://127.0.0.1:${link.port}/`, { waitUntil: 'commit', timeout: limit });
    await p.waitForFunction(() => window.__ready, null, { timeout: limit, polling: 100 }); const open = at(), openMB = got() / 1e6;
    const all = p.waitForFunction(() => window.__photoReady && window.__giReady, null, { timeout: limit, polling: 200 }).then(() => ({ t: at(), mb: got() / 1e6 }), () => null);
    let full = await Promise.race([all, opt.full || rate >= 40 ? new Promise(() => {}) : new Promise((r) => setTimeout(r, 1500))]), guess = false;
    if (!full) { full = { t: null, mb: null }; guess = true; }
    return { kind, rate, open: +open.toFixed(1), openMB: +openMB.toFixed(1), full: full.t && +full.t.toFixed(1), fullMB: full.mb && +full.mb.toFixed(1), files };
  } catch (e) { return { kind, rate, error: e.message.split('\n')[0].slice(0, 90) }; } finally { await b.close(); link.close(); }
}

await new Promise((r) => setTimeout(r, 700));
const jobs = kinds.flatMap((k) => rates.map((r) => [k, r])), out = [], quick = jobs.filter(([, r]) => r >= 40), slow = jobs.filter(([, r]) => r < 40);
for (const j of quick) out.push(await visit(...j));                                            // the computer's own speed counts here: one at a time
await Promise.all(Array.from({ length: Math.min(+opt.jobs || 3, slow.length) }, async () => { while (slow.length) out.push(await visit(...slow.shift())); }));
server.kill();
for (const r of out) if (!r.error && r.full == null) { const f = out.find((q) => q.kind === r.kind && q.fullMB); if (f) { r.fullMB = f.fullMB; r.full = Math.round(r.open + Math.max(0, f.fullMB - r.openMB) * 8 / r.rate); r.worked = true; } }
out.sort((a, b) => a.kind.localeCompare(b.kind) || b.rate - a.rate);
const old = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : null; let bad = 0;
console.log(`${'link'.padEnd(46)} opens in   after      full quality`);
for (const r of out) {
  const o = old?.visits.find((q) => q.kind === r.kind && q.rate === r.rate), name = `${r.kind}, ${r.rate} Mbit/s (${LINKS[r.rate]?.[1] ?? 'custom'})`.padEnd(46);
  if (r.error) { console.log(name, 'FAILED', r.error); bad++; continue; }
  let note = ''; if (o && !opt.save) { if (r.open > o.open * 1.15 + 1.5) note += `  SLOWER than ${o.open} s`; if (r.openMB > o.openMB * 1.05 + 0.2) note += `  BIGGER than ${o.openMB} MB`; if (note) bad++; else note = `  (was ${o.open} s)`; }
  console.log(`${name} ${String(r.open).padStart(6)} s  ${String(r.openMB).padStart(5)} MB  ${r.worked ? '~' : ' '}${String(r.full ?? '?').padStart(5)} s  ${String(r.fullMB ?? '?').padStart(5)} MB${note}`);
}
if (opt.save) { fs.mkdirSync('docs/bench', { recursive: true }); fs.writeFileSync(FILE, JSON.stringify({ made: new Date().toISOString().slice(0, 10), visits: [...(old?.visits || []).filter((o) => !out.some((q) => q.kind === o.kind && q.rate === o.rate)), ...out.filter((q) => !q.error)] }, null, 1) + '\n'); console.log('saved', FILE); }
process.exit(bad ? 1 : 0);
