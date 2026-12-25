// made.js: fetches and unpacks the finished shapes beside the page's own thread, and sends them in the order they are asked for. They lie in some twenty files, each named after what is in it
// (scripts/shapes.mjs): a new version of the simulator brings only those that have changed, all others are in the browser's own store.
import { unpacker } from './unpack.js';
/** a file's arrays are counted from 0; on the shelf all lie together, so its results have to ask for theirs further on */
const moved = (q, by) => { if (q === null || typeof q !== 'object') return q; if (Array.isArray(q)) return q.map((v) => moved(v, by)); if (q.$ === 'a') return { ...q, a: q.a + by }; if (q.$ === 'things') return { ...q, of: q.of.map(([k, v]) => [k, moved(v, by)]) }; if (q.$ === 'shape') return { ...q, at: q.at.map(([k, a, ...z]) => [k, a + by, ...z]), ix: q.ix === null ? null : q.ix + by }; return q; };
onmessage = async ({ data: url }) => {
  try {
    const list = await (await fetch(url, { cache: 'no-cache' })).json(), files = list.files.map((f) => fetch(new URL(f, url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })); files.forEach((f) => f.catch(() => {})); let k = 0;
    for (let n = 0; n < files.length; n++) {
      const B = new Uint8Array(await files[n]), long = B[0] | B[1] << 8 | B[2] << 16 | B[3] << 24, head = JSON.parse(new TextDecoder().decode(B.subarray(4, 4 + long))), next = unpacker(head, B.subarray(4 + long)), arrays = [], base = k; for (let i = 0; i < head.arrays.length; i++) arrays.push([k++, next()]);
      postMessage({ build: list.build, items: head.items.map(([key, check, q]) => [key, check, moved(q, base)]), arrays, more: n + 1 < files.length, first: n + 1 >= list.first }, arrays.map(([, a]) => a.buffer));
    }
  } catch { postMessage(null); }
};
