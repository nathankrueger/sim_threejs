// Fetches the finished shapes (made.js, scripts/shapes.mjs) in a thread of its own. index.html has started that thread already, before the program was there; if it could not, it starts here.
import Shelfworker from './shelfworker.js?worker&inline';
import file from './shelfworker.js?worker&url';      // makes the build write the file that index.html starts
import { fill, wanted } from './made.js';

/** The promise is kept when all shapes of the part that is built first are here (the others come in while it is being built and are taken in when it stands), or when it is clear that they will not come.
 *  (While a part is being built nothing gets in: with only a few in hand, a MacBook computed 242 of 316 again) */
export function openShelf(kind, stamp) {
  const early = window.__shelf; window.__shelf = null; if (early && early.kind !== kind) early.worker.terminate();
  if (!file || !wanted() || new URLSearchParams(location.search).has('only') || typeof Worker !== 'function') return Promise.resolve(false);
  return new Promise((ok) => {
    let w; const end = (yes) => { w?.terminate(); ok(yes); }, take = (data) => { if (data && data.build !== stamp) data = null; if (data) fill(data); if (!data?.more) end(!!data); else if (data.first) ok(true); };
    try {
      if (early?.kind === kind) w = early.worker; else w = new Shelfworker();
      w.onerror = () => end(false); w.onmessage = ({ data }) => take(data); if (early?.kind === kind) early.got.splice(0).forEach(take); else w.postMessage(new URL(`/shapes/${kind}.json`, location.href).href);
    } catch { end(false); }
  });
}
