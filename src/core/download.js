// Downloads. Files are read as they arrive, so the loading screen can say how much is there, a broken connection is picked up again,
// and the page opens as soon as the first picture is complete: small files first (the "opening set"), full quality right behind it.
//   opening set   half-size wood on phones, the 2k forest, 1k ground, daylight              then the rig is shown
//   after that    every lamp's bounced light; on computers the 8k forest and the 2k ground   and swapped in where they belong
// On a quick connection everything is there before the rig is built, and the small copies are never used.
const files = []; let lastByte = performance.now();

/** bytes so far and expected, for the files the page is waiting for */
export function progress() { let got = 0, total = 0, known = true; for (const f of files) if (f.opening) { got += f.got; total += f.total || f.got; if (!f.total && !f.done) known = false; } return { got, total, known, idle: performance.now() - lastByte }; }

/** one file; tries again when the line drops */
export async function get(url, { opening = false, tries = 4, init } = {}) {
  const rec = { url, opening, got: 0, total: 0, done: false, t0: performance.now() }; files.push(rec);
  for (let n = 1; ; n++) try {
    const r = await fetch(url, init); if (!r.ok) throw Object.assign(new Error(`${url}: ${r.status}`), { final: r.status === 404 });
    if (/text\/html/.test(r.headers.get('content-type') || '')) throw Object.assign(new Error(`${url}: not there`), { final: true });           // the dev server answers a missing file with the page
    rec.total = Number(r.headers.get('x-full-length') || (r.headers.get('content-encoding') ? 0 : r.headers.get('content-length'))) || 0; rec.got = 0;
    const type = r.headers.get('content-type') || ''; let blob;
    if (!r.body?.getReader) blob = await r.blob();
    else { const rd = r.body.getReader(), parts = []; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); rec.got += value.length; lastByte = performance.now(); } blob = new Blob(parts, { type }); }
    rec.got = rec.total = blob.size; rec.done = true; lastByte = performance.now(); return blob;
  } catch (e) { if (e.final || n >= tries) { rec.done = true; rec.total = rec.got; throw e; } await new Promise((w) => setTimeout(w, 700 * n)); }
}
export const getJSON = (url, o) => get(url, o).then((b) => b.text()).then(JSON.parse);
export const getBytes = (url, o) => get(url, o).then((b) => b.arrayBuffer()).then((b) => new Uint8Array(b));
// A picture as an <img> is unpacked once more when it goes to the graphics chip, in the middle of the page's own work: 0.6 s for the forest, 1 s for the wood. As a bitmap it is unpacked
// by the browser's other threads, and already upside down, the way the chip wants it. The pixels are the same. Asked first: does this browser really turn it over (red over blue)?
// Safari does all of it on the page's own thread anyway, so it keeps the <img>.
const UPLOAD = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, turns = (async () => {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function' || !('chrome' in window || 'mozInnerScreenX' in window)) return false;
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAACCAIAAAAW4yFwAAAAEElEQVR42mP4z8DAwMDwHwAIAAH/72AS3AAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
  const g = new OffscreenCanvas(1, 2).getContext('2d', { willReadFrequently: true }); g.drawImage(await createImageBitmap(new Blob([png], { type: 'image/png' }), UPLOAD), 0, 0); const d = g.getImageData(0, 0, 1, 2).data; return d[2] > 200 && d[4] > 200;
})().catch(() => false);
/** textures made from such a bitmap must not be turned over again */
export const isTurned = (i) => typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap;

/** a picture, unpacked and ready to upload; `chip`: only for the graphics chip, never drawn on a canvas (computers; phones shrink theirs on canvases) */
export async function getImage(url, { chip = false, ...o } = {}) {
  const file = await get(url, o); if (chip && await turns) try { return await createImageBitmap(file, UPLOAD); } catch { /* the plain way */ }
  const src = URL.createObjectURL(file), im = new Image();
  try { await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error(`${url}: cannot be read`)); im.src = src; }); await im.decode?.().catch(() => {}); } finally { URL.revokeObjectURL(src); }
  return im;
}
const watch = (p) => { const r = { promise: p, here: false }; p.then(() => { r.here = true; }, () => {}); return r; };

/** Starts everything but the wood (core/textures.js needs that first, for building). `full`: a computer, `photo`/`gi`: wanted at all */
export function startDownloads({ full, photo = true, gi = true }) {
  const D = {}, first = { opening: true }, ground = ['forrest_ground_03', 'forest_ground_04'].flatMap((b) => ['Diffuse', 'nor_gl'].map((m) => `${b}_${m}`));
  const all = (o) => Promise.all(Object.values(o)).then((v) => Object.fromEntries(Object.keys(o).map((k, i) => [k, v[i]])));
  // a quick line (measured on the wood): skip the small copies, the full ones are here before the rig is built
  const t = files.filter((f) => f.done && f.opening), rate = t.reduce((m, f) => m + f.got, 0) / Math.max(1, lastByte - Math.min(...t.map((f) => f.t0))) * 1000, quick = full && rate > 6e6;
  const forest = (res, big, o) => all({ info: getJSON('/env/forest.json', { init: { cache: 'no-cache' }, ...o }).then((j) => j[res]), image: getImage(`/env/${big}`, { ...o, chip: full }), hi: getBytes(`/env/forest_${res}.hi`, o) });
  const fine = (o) => Promise.all(ground.map((n) => getImage(`/tex/${n}_2k.jpg`, { ...o, chip: true }))).then((v) => Object.fromEntries(ground.map((n, i) => [n, v[i]])));
  if (photo && quick) { D.photo = D.photoFull = watch(forest('4k', 'forest_slope_8k.webp', first)); D.ground = D.groundFull = watch(fine(first)); }
  else if (photo) { D.photo = watch(forest('2k', 'forest_2k.webp', first)); D.ground = watch(Promise.all(ground.map((n) => getImage(`/tex/${n}_1k.webp`, { ...first, chip: full }).catch(() => getImage(`/tex/${n}_2k.jpg`, first)))).then((v) => Object.fromEntries(ground.map((n, i) => [n, v[i]])))); }
  if (gi) { D.giMeta = getJSON('/gi/gi.json', { opening: true, init: { cache: 'no-cache' } }); D.giOpen = D.giMeta.then((m) => getBytes(`/gi/gi_open.bin?${m.stamp}`, first)); D.giOpen.catch(() => {}); }
  const opening = Promise.allSettled([D.photo?.promise, D.ground?.promise, D.giOpen]);
  if (gi) { D.giRest = opening.then(() => D.giMeta).then((m) => getBytes(`/gi/gi_rest.bin?${m.stamp}`)); D.giRest.catch(() => {}); }
  if (photo && full && !quick) {
    const big = opening.then(() => forest('4k', 'forest_slope_8k.webp')); D.photoFull = watch(big);
    D.groundFull = watch(Promise.allSettled([big, D.giRest]).then(() => fine()));
  }
  return D;
}

/** waits for the promise as long as data keeps coming; false when nothing at all has arrived for `patience` ms */
export async function whileArriving(promise, patience, tell) {
  let state = 0; promise.then(() => { state = 1; }, () => { state = 1; });
  await Promise.race([promise.catch(() => {}), new Promise((r) => setTimeout(r, 30))]);
  while (!state) { const p = progress(); if (p.idle > patience) return false; tell?.(p); await Promise.race([promise.catch(() => {}), new Promise((r) => setTimeout(r, 200))]); }
  return true;
}
