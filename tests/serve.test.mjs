// The server of the finished page (scripts/serve.py), asked over one connection that stays open, as browsers and the way in from the internet do it. No browser.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import zlib from 'node:zlib'; import { spawn } from 'node:child_process';
const YEAR = /max-age=31536000, immutable/;
async function serve(t, ...more) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'serve-')), port = 20000 + Math.floor(Math.random() * 20000), code = 'export const here = 1;\n'.repeat(200); fs.mkdirSync(`${dir}/www/assets`, { recursive: true }); fs.mkdirSync(`${dir}/www/shapes`);
  fs.writeFileSync(`${dir}/www/index.html`, '<p>hello</p>'); fs.writeFileSync(`${dir}/www/assets/main-Ab3_-9xY.js`, code); fs.writeFileSync(`${dir}/www/assets/main-Ab3_-9xY.js.gz`, zlib.gzipSync(code)); fs.writeFileSync(`${dir}/www/shapes/high.json`, '{}'); fs.writeFileSync(`${dir}/www/shapes/high-0123456789.bin`, 'xx');
  const p = spawn('python3', ['scripts/serve.py', String(port), `${dir}/www`, '--bind', '127.0.0.1', ...more.map((q) => q.replace('DIR', dir))], { stdio: ['ignore', 'pipe', 'inherit'] }), agent = new http.Agent({ keepAlive: true, maxSockets: 1 }); t.after(() => { agent.destroy(); p.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  await new Promise((ok, no) => { p.stdout.once('data', ok); p.once('exit', () => no(new Error('the server did not start'))); });
  const ask = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, no) => { const q = http.request({ port, host: '127.0.0.1', path: url, method, headers, agent }, (r) => { const parts = []; r.on('data', (d) => parts.push(d)); r.on('end', () => ok({ status: r.statusCode, h: r.headers, body: Buffer.concat(parts), again: q.reusedSocket })); }); q.on('error', no); q.end(body); });
  return { ask, dir, code };
}
test('files with a stamp in their name are kept for a year, all others are asked for again', async (t) => {
  const { ask, code } = await serve(t); assert.equal((await ask('/')).h['cache-control'], 'no-cache'); assert.equal((await ask('/shapes/high.json')).h['cache-control'], 'no-cache'); assert.match((await ask('/shapes/high-0123456789.bin')).h['cache-control'], YEAR);
  const a = await ask('/assets/main-Ab3_-9xY.js', { headers: { 'accept-encoding': 'gzip' } }); assert.ok(a.again, 'the connection stays open'); assert.match(a.h['cache-control'], YEAR); assert.equal(a.h['content-encoding'], 'gzip'); assert.equal(+a.h['x-full-length'], code.length); assert.equal(zlib.gunzipSync(a.body).toString(), code);
  assert.equal((await ask('/assets/main-Ab3_-9xY.js', { headers: { 'accept-encoding': 'gzip', 'if-none-match': a.h.etag } })).status, 304); const plain = await ask('/assets/main-Ab3_-9xY.js'); assert.equal(plain.h['content-encoding'], undefined); assert.equal(plain.body.toString(), code); assert.equal((await ask('/assets/gone-Ab3_-9xY.js')).status, 404);
});
test('a shared copy opens only with its key, and the browser may still keep its files', async (t) => {
  const { ask, dir } = await serve(t, '--key-file', 'DIR/key'), key = fs.readFileSync(`${dir}/key`, 'utf8').trim(); assert.ok(key.length > 20); assert.equal((await ask('/')).status, 404); assert.equal((await ask('/?key=wrong')).status, 404); assert.equal((await ask('/', { headers: { cookie: 'rig_key=wrong' } })).status, 404);
  const r = await ask(`/?key=${key}`); assert.equal(r.status, 302); assert.equal(r.h.location, '/'); assert.equal(r.h['cache-control'], 'no-store'); const cookie = r.h['set-cookie'][0].split(';')[0];
  const a = await ask('/assets/main-Ab3_-9xY.js', { headers: { cookie } }); assert.ok(a.again, 'over the same connection'); assert.match(a.h['cache-control'], YEAR, 'every file of the first visit was fetched again at the next one'); assert.match(a.h['cache-control'], /^private/);
});
test('the time log is kept only where it is asked for, and nothing else can be written', async (t) => {
  const without = await serve(t), post = (s, body, url = '/report') => s.ask(url, { method: 'POST', body, headers: { 'content-length': Buffer.byteLength(body) } }); let r = await post(without, '{"a":1}'); assert.equal(r.status, 204); assert.equal(r.h['x-kept'], undefined);
  const s = await serve(t, '--reports', 'DIR/log'); r = await post(s, '{"when":"open"}'); assert.equal(r.status, 204); assert.equal(r.h['x-kept'], '1'); assert.equal((await post(s, 'no json')).status, 204); assert.equal((await post(s, '{"b":2}', '/other')).status, 404); assert.equal((await post(s, `{"c":"${'x'.repeat(40000)}"}`).catch(() => ({ status: 404 }))).status, 404);
  const log = fs.readFileSync(`${s.dir}/log`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)); assert.equal(log.length, 1); assert.deepEqual(Object.keys(log[0]), ['time', 'when']);
});
test('the scripts get their build from a server that really stands (scripts/lib.mjs)', async (t) => {
  const { fromBuild } = await import('../scripts/lib.mjs'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'serve-')); fs.writeFileSync(`${dir}/index.html`, 'this very build'); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const s = await fromBuild(dir); t.after(() => s.close()); assert.equal(await (await fetch(s.url)).text(), 'this very build', 'at once, without waiting');
});
