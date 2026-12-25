// Fetches the finished shapes (made.js, scripts/shapes.mjs) in a thread of its own.
import Shelfworker from './shelfworker.js?worker&inline';
import { fill, wanted } from './made.js';

/** The promise is kept when they are all here, or when it is clear that they will not come. (While a part is being built no parcel gets in: with only the first one in hand, a MacBook computed 242 of 316 again) */
export function openShelf(kind, stamp) {
  if (!wanted() || new URLSearchParams(location.search).has('only') || typeof Worker !== 'function') return Promise.resolve(false);
  return new Promise((ok) => {
    let w; const end = (yes) => { w?.terminate(); ok(yes); };
    try { w = new Shelfworker(); w.onerror = () => end(false); w.onmessage = ({ data }) => { if (data) fill(data); if (!data?.more) end(!!data); }; const ask = (early) => w.postMessage([new URL(`/shapes/${kind}.json`, location.href).href, stamp, early], early ? [early[1]] : []), first = window.__shelf; window.__shelf = null;
      if (first?.kind === kind) first.here.then((e) => ask(e && e[0].build === stamp ? e : null)); else ask(null); } catch { end(false); }      // (index.html has asked for them already)
  });
}
