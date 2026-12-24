// patches.js on another core
import { split } from './patchsplit.js';
self.onmessage = ({ data: { pos, ix } }) => { const r = split(pos, ix); self.postMessage(r, [r.ix.buffer, r.list.buffer]); };
