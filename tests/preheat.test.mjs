// The build's list of shader programs (core/preheat.js), handed to a graphics driver that only counts. No browser.
import test from 'node:test'; import assert from 'node:assert/strict'; import './fake-page.mjs';
globalThis.HTMLCanvasElement ||= class { getContext() {} }; globalThis.__BUILD_STAMP__ = 'build 1'; globalThis.localStorage ||= { getItem: () => null, setItem() {} };
const LIST = { build: 'build 1', lines: ['void main() {}'], programs: [['k1', [0, 1], [0, 1], 'position', []], ['k2', [0, 1], [0, 1], 'position', []]] };
let arrive; globalThis.fetch = () => new Promise((ok) => { arrive = (list) => ok(new Response(JSON.stringify(list), { headers: { 'content-type': 'application/json' } })); });
const driver = () => { const calls = {}; return { calls, gl: new Proxy({}, { get: (_, k) => (k === 'getExtension' ? () => null : k === 'getQueryParameter' ? () => true : typeof k === 'string' && /^[A-Z_0-9]+$/.test(k) ? k : (...a) => { calls[k] = (calls[k] || 0) + 1; return { k, a }; }) }) }; };
const { preheat, heat } = await import('../src/core/preheat.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** one visit: `when` is called when the list has been asked for, before it is there */
const visit = async (list, when = () => {}) => { delete globalThis.__readyProgram; Object.assign(heat, { compiling: false, listed: 0, done: null }); const { calls, gl } = driver(), p = preheat({ quality: 'high', renderer: { getContext: () => gl, resetState() {} } }); await wait(20); when(); arrive(list); await p; await heat.done; await wait(20); return calls; };
test('every program of the list is handed over', async () => { const c = await visit(LIST); assert.equal(c.linkProgram, 2); assert.equal(heat.listed, 2); });
test('a list of another build is left alone', async () => assert.equal((await visit({ ...LIST, build: 'build 2' })).linkProgram, undefined));
test('a list that comes when three compiles by itself already is not compiled a second time', async () => assert.equal((await visit(LIST, () => { heat.compiling = true; })).linkProgram, undefined));
