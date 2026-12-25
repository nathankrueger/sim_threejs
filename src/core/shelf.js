// Fetches the finished shapes (made.js, scripts/shapes.mjs) in a thread of its own.
import Shelfworker from './shelfworker.js?worker&inline';
import { fill, wanted } from './made.js';

/** The promise is kept when the first ones lie ready (the rest follows while the rig is being built), or when it is clear that they will not come */
export function openShelf(kind, stamp) {
  if (!wanted() || new URLSearchParams(location.search).has('only') || typeof Worker !== 'function') return Promise.resolve(false);
  return new Promise((ok) => {
    let w; const end = (yes) => { w?.terminate(); ok(yes); };
    try { w = new Shelfworker(); w.onerror = () => end(false); w.onmessage = ({ data }) => { if (data) fill(data); if (data?.more) ok(true); else end(!!data); }; w.postMessage([new URL(`/shapes/${kind}.json`, location.href).href, stamp]); } catch { end(false); }
  });
}
