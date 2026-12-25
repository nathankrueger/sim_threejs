// made.js: fetches and unpacks the finished shapes beside the page's own thread
import { unpack } from './unpack.js';
onmessage = async ({ data: [url, stamp] }) => {
  try {
    const list = await (await fetch(url, { cache: 'no-cache' })).json(); if (list.build !== stamp) throw new Error('another build');
    const r = await fetch(new URL(list.file, url)); if (!r.ok) throw new Error(r.status); const arrays = unpack(list, new Uint8Array(await r.arrayBuffer())); postMessage({ items: list.items, arrays }, arrays.map((a) => a.buffer));
  } catch { postMessage(null); }
};
