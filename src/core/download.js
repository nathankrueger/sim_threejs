// Downloads. Files are read as they arrive, so the loading screen can say how much is there, a broken connection is picked up again,
// and the page opens as soon as the first picture is complete: small files first (the "opening set"), full quality right behind it.
//   opening set   half-size wood on phones, the 2k forest, 1k ground, daylight              then the rig is shown
//   after that    every lamp's bounced light; on computers the 8k forest and the 2k ground   and swapped in where they belong
// On a quick connection everything is there before the rig is built, and the small copies are never used.
import Loader from './loadworker.js?worker&inline';      // inside the page's own file: no extra way to the server before the first picture
import { fetched, UPLOAD } from './fetcher.js';

const files = [], clock = () => performance.timeOrigin + performance.now(); let lastByte = clock();

/** bytes so far and expected, for the files the page is waiting for */
export function progress() { let got = 0, total = 0, known = true; for (const f of files) if (f.opening) { got += f.got; total += f.total || f.got; if (!f.total && !f.done) known = false; } return { got, total, known, idle: clock() - lastByte }; }

/** for the page's time log (report.js): every file's name, megabytes, begin and end in ms. The fetching happens in another thread, where the page's own list of downloads does not see it */
export const arrivals = () => files.map((f) => [f.url.split('/').pop(), +(f.got / 1e6).toFixed(2), Math.round(f.t0 - performance.timeOrigin), Math.round(f.t1 - performance.timeOrigin)]);

// the helper that does the fetching (fetcher.js); if it cannot be had or gives up, the page does it itself
let helper = null; const asked = new Map(); let count = 0;
const news = (rec, got, total, at) => { rec.got = got; rec.total = total; lastByte = rec.t1 = Math.max(at, rec.t1); };
const own = (q) => fetched(q.what, (got, total, at) => news(q.rec, got, total, at)).then(q.ok, q.no);
const alone = (why) => { console.warn('[download] without a helper:', why); try { helper?.terminate(); } catch { /* */ } helper = false; for (const q of asked.values()) own(q); asked.clear(); };
function hire() {
  try { helper = new Loader(); helper.onerror = (e) => alone(e.message || 'it did not start'); helper.onmessage = ({ data: { id, out, error, got, total, at } }) => { const q = asked.get(id); if (!q) return; if (got !== undefined) { news(q.rec, got, total, at); return; } asked.delete(id); if (error) q.no(new Error(error)); else q.ok(out); }; } catch (e) { alone(e.message); }
}
// every file has a second name with a stamp made of its content (vite.config.js): the browser may keep it for good, and nobody asks the server for it again
const FILES = typeof __FILES__ !== 'undefined' ? __FILES__ : {}, plain = (url) => url.split('?')[0].slice(1);
// Which of the big ones does this browser have? Noted when they have arrived. With them in hand the page takes the full pictures at once; and a line cannot be judged by files that came from the browser's own store
const BIG = ['env/forest_slope_8k.webp', 'env/forest_4k.hi', 'gi/gi_rest.bin', ...['forrest_ground_03', 'forest_ground_04'].flatMap((b) => ['Diffuse', 'nor_gl'].map((m) => `tex/${b}_${m}_2k.jpg`))], WOOD = Object.keys(FILES).filter((f) => /^mat\/[^/]+$/.test(f));
const mine = (() => { try { return new Set(JSON.parse(localStorage.getItem('files') || '[]')); } catch { return new Set(); } })(), have = (list) => list.length > 0 && list.every((f) => FILES[f] && mine.has(FILES[f]));
const noted = () => { try { localStorage.setItem('files', JSON.stringify(files.filter((f) => f.done && !f.failed).map((f) => FILES[plain(f.url)]).filter(Boolean).concat([...mine].filter((n) => Object.values(FILES).includes(n))))); } catch { /* private window */ } };

/** one file, as `as` (fetcher.js: blob, json, bytes, bitmap, light); tries again when the line drops. `hold`: a promise; the file arrives, but stays packed until then */
function get(url, as, { opening = false, hold, ...o } = {}) {
  const kept = FILES[plain(url)], rec = { url, opening, got: 0, total: 0, done: false, t0: clock(), t1: 0 }; files.push(rec); if (helper === null && typeof Worker === 'function') hire();
  const ask = (from, more) => new Promise((ok, no) => { const q = { what: { url: new URL(from, location.href).href, as, ...o, ...more }, rec, ok, no }; if (!helper) own(q); else { asked.set(++count, q); try { helper.postMessage({ id: count, what: q.what }); } catch (e) { alone(e.message); } } });
  const whole = hold && as !== 'json' ? as : ''; if (whole) as = 'blob';
  return (kept ? ask('/assets/' + kept, { init: undefined }).catch(() => ask(url)) : ask(url))                      // (a page of an older build may ask for a name that has gone)
    .then(async (r) => { if (!whole) return r; await hold; lastByte = clock(); as = whole; return ask(url, { file: r }); }).then((r) => { rec.done = true; rec.total = rec.got; return r; }, (e) => { rec.done = rec.failed = true; rec.total = rec.got; throw e; });
}
export const getJSON = (url, o) => get(url, 'json', o);
export const getBytes = (url, o) => get(url, 'bytes', o);
// A picture as an <img> is unpacked once more when it goes to the graphics chip, in the middle of the page's own work: 0.6 s for the forest, 1 s for the wood. As a bitmap it is
// unpacked by other threads, and already upside down, the way the chip wants it. The pixels are the same. Asked first: does this browser really turn it over (red over blue)?
// Safari does all of it on the page's own thread anyway, so it keeps the <img>.
export const turns = (async () => {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function' || !('chrome' in window || 'mozInnerScreenX' in window)) return false;
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAACCAIAAAAW4yFwAAAAEElEQVR42mP4z8DAwMDwHwAIAAH/72AS3AAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
  const g = new OffscreenCanvas(1, 2).getContext('2d', { willReadFrequently: true }); g.drawImage(await createImageBitmap(new Blob([png], { type: 'image/png' }), UPLOAD), 0, 0); const d = g.getImageData(0, 0, 1, 2).data; return d[2] > 200 && d[4] > 200;
})().catch(() => false);
/** textures made from such a bitmap must not be turned over again */
export const isTurned = (i) => typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap;
/** the same by hand, for the one that could not be unpacked that way */
export function turnOver(i) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = i.width; c.height = i.height; g.translate(0, c.height); g.scale(1, -1); g.drawImage(i, 0, 0); return c; }

/** a picture, unpacked and ready to upload; `chip`: only for the graphics chip, never drawn on a canvas (computers; phones shrink theirs on canvases) */
export async function getImage(url, { chip = false, hold, ...o } = {}) {
  const file = await get(url, chip && await turns ? 'bitmap' : 'blob', o); if (isTurned(file)) return file;
  await hold;
  const src = URL.createObjectURL(file), im = new Image();
  try { await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error(`${url}: cannot be read`)); im.src = src; }); await im.decode?.().catch(() => {}); } finally { URL.revokeObjectURL(src); }
  return im;
}
const watch = (p) => { const r = { promise: p, here: false }; p.then(() => { r.here = true; }, () => {}); return r; };

/** Starts everything but the wood (core/textures.js needs that first, for building). `full`: a computer, `photo`/`gi`: wanted at all. `hold`: a device with little memory; what arrives stays packed until the
 *  rig is built (unpacked, forest, ground and light are 150 MB on top of the most the building needs) */
export function startDownloads({ full, photo = true, gi = true, hold }) {
  const D = {}, first = { opening: true, hold }, ground = ['forrest_ground_03', 'forest_ground_04'].flatMap((b) => ['Diffuse', 'nor_gl'].map((m) => `${b}_${m}`));
  const all = (o) => Promise.all(Object.values(o)).then((v) => Object.fromEntries(Object.keys(o).map((k, i) => [k, v[i]])));
  // a quick line (measured on the wood): skip the small copies, the full ones are here before the rig is built
  const t = files.filter((f) => f.done && f.opening), rate = t.reduce((m, f) => m + f.got, 0) / Math.max(1, Math.max(...t.map((f) => f.t1)) - Math.min(...t.map((f) => f.t0))) * 1000, quick = full && (have(BIG) || (!have(WOOD) && rate > 6e6));
  const forest = (res, big, o) => all({ info: getJSON('/env/forest.json', { init: { cache: 'no-cache' }, ...o }).then((j) => j[res]), image: getImage(`/env/${big}`, { ...o, chip: full }), hi: getBytes(`/env/forest_${res}.hi`, o) });
  const fine = (o) => Promise.all(ground.map((n) => getImage(`/tex/${n}_2k.jpg`, { ...o, chip: true }))).then((v) => Object.fromEntries(ground.map((n, i) => [n, v[i]])));
  if (photo && quick) { D.photo = D.photoFull = watch(forest('4k', 'forest_slope_8k.webp', first)); D.ground = D.groundFull = watch(fine(first)); }
  else if (photo) { D.photo = watch(forest('2k', 'forest_2k.webp', first)); D.ground = watch(Promise.all(ground.map((n) => getImage(`/tex/${n}_1k.webp`, { ...first, chip: full }).catch(() => getImage(`/tex/${n}_2k.jpg`, first)))).then((v) => Object.fromEntries(ground.map((n, i) => [n, v[i]])))); }
  if (gi) { D.giMeta = getJSON('/gi/gi.json', { opening: true, init: { cache: 'no-cache' } }); D.giOpen = D.giMeta.then((m) => get(`/gi/gi_open.bin?${m.stamp}`, 'light', { ...first, meta: m, part: 'open' })); D.giOpen.catch(() => {}); }
  const opening = Promise.allSettled([D.photo?.promise, D.ground?.promise, D.giOpen]);
  if (gi) { D.giRest = opening.then(() => D.giMeta).then((m) => get(`/gi/gi_rest.bin?${m.stamp}`, 'light', { hold, meta: m, part: 'rest' })); D.giRest.catch(() => {}); }
  if (photo && full && !quick) {
    const big = opening.then(() => forest('4k', 'forest_slope_8k.webp')); D.photoFull = watch(big);
    D.groundFull = watch(Promise.allSettled([big, D.giRest]).then(() => fine()));
  }
  Promise.allSettled([opening, D.photoFull?.promise, D.groundFull?.promise, D.giRest]).then(noted);
  return D;
}

/** waits for the promise as long as data keeps coming; false when nothing at all has arrived for `patience` ms */
export async function whileArriving(promise, patience, tell) {
  let state = 0; promise.then(() => { state = 1; }, () => { state = 1; });
  await Promise.race([promise.catch(() => {}), new Promise((r) => setTimeout(r, 30))]);
  while (!state) { const p = progress(); if (p.idle > patience) return false; tell?.(p); await Promise.race([promise.catch(() => {}), new Promise((r) => setTimeout(r, 200))]); }
  return true;
}
