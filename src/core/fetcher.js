// Fetching and unpacking files, away from the page: loadworker.js runs this on another core, so files keep arriving and are unpacked while the page builds the rig. (On the page a
// file only came further whenever the page took a breath, half a megabyte at a time.) Where there are no helpers, download.js runs the same code itself.
import { giUnpack } from './packed.js';

const now = () => performance.timeOrigin + performance.now();
/** how a picture for the graphics chip is unpacked: upside down, as the chip wants it, its numbers untouched */
export const UPLOAD = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };

/** one file, read as it arrives; tries again when the line drops. tell(bytes so far, bytes expected or 0, when) */
async function bring(url, { tries = 4, init } = {}, tell) {
  for (let n = 1; ; n++) try {
    const r = await fetch(url, init); if (!r.ok) throw Object.assign(new Error(`${url}: ${r.status}`), { final: r.status === 404 });
    if (/text\/html/.test(r.headers.get('content-type') || '')) throw Object.assign(new Error(`${url}: not there`), { final: true });           // the dev server answers a missing file with the page
    const total = Number(r.headers.get('x-full-length') || (r.headers.get('content-encoding') ? 0 : r.headers.get('content-length'))) || 0, type = r.headers.get('content-type') || ''; let blob, got = 0;
    if (!r.body?.getReader) blob = await r.blob();
    else { const rd = r.body.getReader(), parts = []; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; tell(got, total, now()); } blob = new Blob(parts, { type }); }
    tell(blob.size, blob.size, now()); return blob;
  } catch (e) { if (e.final || n >= tries) throw e; await new Promise((w) => setTimeout(w, 700 * n)); }
}

/** every half float there is, as a number: the baked light stays in halves in the page's memory (14 MB instead of 28), and is looked up here while it is added up */
let table = null; export const halves = () => { if (table) return table; const real = (h) => { const e = (h >> 10) & 31, m = h & 1023, s = h & 0x8000 ? -1 : 1; return e === 31 ? (m ? NaN : s * Infinity) : e ? s * (1 + m / 1024) * 2 ** (e - 15) : s * m * 2 ** -24; }; table = new Float32Array(65536); for (let h = 0; h < 65536; h++) table[h] = real(h); return table; };
/** the baked light as the page adds it up (gi.js): per lamp its numbers, and how bright a typical spot is by it */
function light(meta, part, bytes) {
  const out = [], T = halves();
  for (const { volume, basis, half } of giUnpack(meta, part, bytes)) {
    const f = half.byteLength === half.buffer.byteLength ? half : half.slice(); let m = 0; for (let i = 0; i < f.length; i += 12) m += Math.log(1e-4 + Math.max(0, 0.2126 * T[f[i]] + 0.7152 * T[f[i + 4]] + 0.0722 * T[f[i + 8]]));
    out.push({ volume, basis, f, typ: Math.exp(m / (f.length / 12)) });      // typ: typical (geometric-mean) level, for metering
  }
  return out;
}

/** `file`: it has arrived already and only needs unpacking (download.js: hold). `as`: 'blob', 'json', 'bytes', 'bitmap' (or the file itself if it cannot be unpacked here), 'light' with { meta, part } */
export async function fetched({ url, as, meta, part, file: here, ...o }, tell) {
  const file = here || await bring(url, o, tell); if (as === 'blob') return file; if (as === 'json') return JSON.parse(await file.text());
  if (as === 'bitmap') return createImageBitmap(file, UPLOAD).catch(() => file);
  const bytes = new Uint8Array(await file.arrayBuffer()); return as === 'light' ? light(meta, part, bytes) : bytes;
}
/** what a result can hand over instead of copying it */
export const handed = (r) => (Array.isArray(r) ? r.filter((q) => q?.f).map((q) => q.f.buffer) : r instanceof Uint8Array ? [r.buffer] : typeof ImageBitmap !== 'undefined' && r instanceof ImageBitmap ? [r] : []);
