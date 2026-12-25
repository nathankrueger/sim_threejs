// made.js: fetches and unpacks the finished shapes beside the page's own thread, and sends them in parcels in the order they are asked for: the first ones are there after a few hundredths of a second
import { unpacker } from './unpack.js';
onmessage = async ({ data: [url, stamp, early] }) => {
  try {
    const list = early?.[0] || await (await fetch(url, { cache: 'no-cache' })).json(); if (list.build !== stamp) throw new Error('another build');
    const load = async () => { const r = await fetch(new URL(list.file, url)); if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }, next = unpacker(list, new Uint8Array(early?.[1] || await load())); let k = 0, bytes = 0, items = [], arrays = [];
    const send = (more) => { postMessage({ items, arrays, more }, arrays.map(([, a]) => a.buffer)); items = []; arrays = []; bytes = 0; };
    for (const [key, check, q, upto] of list.items) { while (k < upto) { const a = next(); arrays.push([k++, a]); bytes += a.byteLength; } items.push([key, check, q]); if (bytes > 3e6) send(true); }
    send(false);
  } catch { postMessage(null); }
};
