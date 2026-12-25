// Writes down the shapes a finished build computes (src/core/made.js), for a computer and a phone, so the page finds them ready.
//   node scripts/shapes.mjs DIR        after every build that is going to be served; without it the page still works, it only opens later
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { unpack } from '../src/core/unpack.js';

const zig = (d) => ((d << 1) ^ (d >> 31)) >>> 0;
/** results (key, check, r) → { head, body }: see unpack.js. An item: name and number, check, the result, how many arrays there are up to and with it */
export function pack(list) {
  const T = [], R = [], X = [], W = [], arrays = [];
  const add = (a, s, index) => { const n = a.length, kind = a.constructor.name;
    if (index && (kind === 'Uint16Array' || kind === 'Uint32Array')) { let hi = 0; for (const v of a) { X.push(zig(hi - v)); if (v >= hi) hi = v + 1; } arrays.push(['i', kind === 'Uint16Array' ? 2 : 4, n]); }
    else if (kind === 'Float32Array') { const u = new Uint32Array(a.slice().buffer), m = n / s; for (let c = 0; c < s; c++) { const last = new Map(); let p = 0; for (let i = 0; i < m; i++) { const v = u[i * s + c], j = last.get(v); if (j !== undefined && i - j < 256) T.push(i - j); else { T.push(0); R.push(zig((v - p) | 0)); } p = v; last.set(v, i); } } arrays.push(['f', s, n]); }
    else { W.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); arrays.push([kind, s, n]); }
    return arrays.length - 1; };
  const walk = (r) => { if (r === null || typeof r !== 'object') return r === undefined ? null : r; if (ArrayBuffer.isView(r)) return { $: 'a', a: add(r, 1) }; if (Array.isArray(r)) return r.map(walk); if (r.$ === 'things') return { ...r, of: r.of.map(([k, v]) => [k, walk(v)]) };
    return { ...r, at: r.at.map(([k, a, s, norm]) => [k, add(a, s), s, norm]), ix: r.ix ? add(r.ix, 1, true) : null }; };
  const items = list.map(({ key, check, r }) => [key, check, walk(r), arrays.length]);
  const planes = (u) => { const n = u.length, o = Buffer.alloc(n * 4); for (let i = 0; i < n; i++) { const z = u[i]; o[i] = z; o[n + i] = z >>> 8; o[2 * n + i] = z >>> 16; o[3 * n + i] = z >>> 24; } return o; };
  const t = Buffer.from(Uint8Array.from(T).buffer), r = planes(R), x = planes(X), w = Buffer.concat(W); return { head: { items, arrays, T: [0, T.length], R: [t.length, R.length], X: [t.length + r.length, X.length], W: [t.length + r.length + x.length, w.length] }, body: Buffer.concat([t, r, x, w]) };
}
/** what a page has written down (window.__tape), with its arrays */
export async function takeTape(p) {
  const n = await p.evaluate(() => { // one long text of all bytes: the only thing that comes out of a page quickly
    const parts = []; let at = 0; const put = (a) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); parts.push(b); at += b.length; return { $b: [a.constructor.name, at - b.length, a.length] }; };
    const walk = (r) => (r === null || typeof r !== 'object' ? r : ArrayBuffer.isView(r) ? put(r) : Array.isArray(r) ? r.map(walk) : Object.fromEntries(Object.entries(r).map(([k, v]) => [k, walk(v)])));
    window.__list = walk(window.__tape); const all = new Uint8Array(at); let o = 0; for (const b of parts) { all.set(b, o); o += b.length; } window.__bytes = all; return at; });
  const list = await p.evaluate(() => window.__list), S = 3e6, bufs = []; for (let i = 0; i < n; i += S) bufs.push(Buffer.from(await p.evaluate(([i, S]) => { const b = window.__bytes.subarray(i, i + S); let s = ''; for (let k = 0; k < b.length; k += 8192) s += String.fromCharCode(...b.subarray(k, k + 8192)); return btoa(s); }, [i, S]), 'base64'));
  const all = Buffer.concat(bufs), walk = (r) => { if (r === null || typeof r !== 'object') return r; if (r.$b) { const [t, at, len] = r.$b, C = globalThis[t]; return new C(new Uint8Array(all.subarray(at, at + len * C.BYTES_PER_ELEMENT)).buffer); } return Array.isArray(r) ? r.map(walk) : Object.fromEntries(Object.entries(r).map(([k, v]) => [k, walk(v)])); }; return walk(list);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { chromium, devices } = await import('playwright-core'), dir = path.resolve(process.argv[2] || 'dist'), port = 20000 + Math.floor(Math.random() * 20000), out = path.join(dir, 'shapes'); process.chdir(new URL('..', import.meta.url).pathname);
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); const server = spawn('python3', ['scripts/serve.py', String(port), dir, '--bind', '127.0.0.1'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 700)); let bad = 0;
  for (const [kind, o] of [['high', { viewport: { width: 1280, height: 720 } }], ['mobile', { ...devices['Pixel 7'] }]]) {
    const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-webgl'] });
    try {
      const p = await (await b.newContext(o)).newPage(); await p.addInitScript(() => { window.__tape = []; }); await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => window.__ready, null, { timeout: +(process.env.PATIENCE || 110000) });
      const build = await p.evaluate(() => window.__build), tape = await takeTape(p), odd = tape.filter((e) => e.bad); if (odd.length) throw new Error(`cannot be stored: ${odd.map((e) => e.key + ' (' + e.bad + ')').slice(0, 5).join(', ')}`);
      // In about twenty files, cut where the content says so (a shape's own numbers decide), not after so many bytes: when one shape changes, only its file does, and a visitor of the last version has all the others
      const cuts = [[]]; let size = 0; for (const [i, e] of tape.entries()) { cuts.at(-1).push(e); const p = pack([e]); size += p.body.length; const h = crypto.createHash('sha1').update(e.key).digest(); if (i + 1 < tape.length && size > 2.5e5 && (h[0] % 5 === 0 || size > 3e6)) { cuts.push([]); size = 0; } }
      const packs = cuts.map(pack), back = packs.flatMap(({ head, body }) => unpack(head, new Uint8Array(body))); let differ = 0; cuts.forEach((c, i) => { if (!pack(c.map((e) => ({ ...e }))).body.equals(packs[i].body)) differ++; });
      const orig = []; { const walk = (r) => { if (r === null || typeof r !== 'object') return; if (ArrayBuffer.isView(r)) { orig.push(r); return; } if (Array.isArray(r)) { r.forEach(walk); return; } if (r.$ === 'things') { r.of.forEach(([, v]) => walk(v)); return; } r.at.forEach(([, a]) => orig.push(a)); if (r.ix) orig.push(r.ix); }; tape.forEach((e) => walk(e.r)); }
      if (back.length !== orig.length) differ++; back.forEach((a, i) => { const q = orig[i]; if (a.constructor !== q.constructor || !Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(q.buffer, q.byteOffset, q.byteLength))) differ++; }); if (differ) throw new Error(`${differ} arrays come back different`);
      let bytes = 0; const files = packs.map(({ head, body }) => { const h = Buffer.from(JSON.stringify(head)), n = Buffer.alloc(4); n.writeUInt32LE(h.length); const all = Buffer.concat([n, h, body]), name = `c-${crypto.createHash('sha1').update(all).digest('hex').slice(0, 10)}.bin`, z = zlib.gzipSync(all, { level: 9 }); fs.writeFileSync(path.join(out, name), all); fs.writeFileSync(path.join(out, name + '.gz'), z); bytes += z.length; return name; });
      const part = tape[0].part, first = 1 + cuts.findLastIndex((c) => c.some((e) => e.part === part)); fs.writeFileSync(path.join(out, `${kind}.json`), JSON.stringify({ build, files, first }));
      console.log(`${kind}: ${tape.length} shapes ready-made, ${tape.reduce((n, e) => n + e.ms, 0).toFixed(0)} ms of computing, ${(orig.reduce((n, a) => n + a.byteLength, 0) / 1e6).toFixed(1)} → ${(bytes / 1e6).toFixed(2)} MB in ${files.length} files, the first ${first} for the ${part}`);
    } catch (e) { console.log(kind, 'FAILED', e.message.split('\n')[0]); bad = 1; } finally { await b.close(); }
  }
  server.kill(); process.exit(bad);
}
