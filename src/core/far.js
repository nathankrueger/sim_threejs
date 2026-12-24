// Work for the other cores. A second and a half of the building was painting: grain, carpet, tyre tread, the pizza, a million pixels of sums each, while the page could do nothing
// else. These recipes (recipes.js: numbers in, pixels out) now go to two or three helpers as soon as they are asked for, and the page goes on building. The pictures are filled in
// when they come back, long before anything is drawn: main.js waits for `arrived()`. Without helpers (an old browser, a helper that fails) the page does the sums itself.
import { RECIPES } from './recipes.js';

const crew = [], jobs = new Map(); let count = 0, able = typeof Worker === 'function';
const finish = (j, out) => { if (j.done) return; jobs.delete(j.id); if (j.by) j.by.load -= j.size; j.done = true; j.value = out; j.take?.(out); j.ok(out); };
const alone = (j) => { if (!j.done) finish(j, RECIPES[j.recipe](...j.args)); };
const lost = (w) => { able = false; crew.splice(crew.indexOf(w), 1); w.terminate(); for (const j of [...jobs.values()]) if (j.by === w) alone(j); };
function hire() {
  const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 2));
  try { while (crew.length < n) { const w = new Worker(new URL('./farworker.js', import.meta.url), { type: 'module' }); w.load = 0; w.onmessage = ({ data }) => { const j = jobs.get(data.id); if (j) finish(j, data.out); }; w.onerror = w.onmessageerror = (e) => { console.warn('[far]', e.message || 'helper lost'); lost(w); }; crew.push(w); } } catch (e) { console.warn('[far]', e.message); able = false; }
}
const SIZE = { pizza: 12, carpet: 6, tread: 3 };                         // how long they take, roughly: the helper with the least to do gets the next one

const soon = (p, ms) => { let t; return Promise.race([p, new Promise((r) => { t = setTimeout(r, ms); })]).finally(() => clearTimeout(t)); };

/** Has recipe(...args) worked out elsewhere. `take(out)` is called when it is here; .now() is the result at once, worked out on the spot if need be; await .ready() first */
export function far(recipe, args = [], take = null) {
  const j = { id: ++count, recipe, args, take, size: SIZE[recipe] || 1, by: null, done: false, value: undefined, now() { alone(j); return j.value; }, ready: (patience = 6000) => soon(j.promise, patience).then(() => j.now()) }; j.promise = new Promise((ok) => { j.ok = ok; }); jobs.set(j.id, j);
  if (able && !crew.length) hire(); const w = crew.reduce((a, b) => (!a || b.load < a.load ? b : a), null);
  if (w) try { w.postMessage({ id: j.id, recipe, args }); j.by = w; w.load += j.size; } catch (e) { console.warn('[far]', e.message); }
  if (!j.by) alone(j); return j;
}

/** everything ordered so far is here (a helper that does not answer for 6 s is not waited for) */
export async function arrived(patience = 6000) {
  while (jobs.size) { const n = jobs.size; await soon(Promise.race([...jobs.values()].map((j) => j.promise)), patience); if (jobs.size === n) for (const j of [...jobs.values()]) alone(j); }
}
/** loading is over: the helpers and their memory go; whoever asks later gets new ones */
export function dismiss() { if (!jobs.size) for (const w of crew.splice(0)) w.terminate(); }
