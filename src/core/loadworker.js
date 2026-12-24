// another core: fetches files and unpacks them (fetcher.js) for download.js
import { fetched, handed } from './fetcher.js';
self.onmessage = async ({ data: { id, what } }) => {
  let last = 0; const tell = (got, total, at) => { if (got === total || at - last > 40) { last = at; self.postMessage({ id, got, total, at }); } };
  try { const out = await fetched(what, tell); self.postMessage({ id, out }, handed(out)); } catch (e) { self.postMessage({ id, error: e.message }); }
};
