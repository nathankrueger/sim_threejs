// lod.js on another core: simpler lists of triangles for one shape, each made from the full one so that its error is really what it says
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';
import { split } from './patchsplit.js';
const BIG = 2500;      // triangles: from here on a list is sorted into patches, as in patches.js
self.onmessage = async ({ data: { id, pos, attr, width, weights, ix, scale, levels } }) => {
  await S.ready; const out = [], give = []; let last = ix.length;
  for (const e of levels) {
    if (last < 90) break; const [r] = S.simplifyWithAttributes(ix, pos, 3, attr, width, weights, null, 0, e / scale, ['ErrorAbsolute', 'Prune']); if (r.length > last * 0.78) continue; last = r.length;      // a list that saves little is not worth its memory
    const s = r.length >= BIG * 3 ? split(pos, r) : { ix: r.slice(), list: null }; out.push({ err: e, ix: s.ix, list: s.list }); give.push(s.ix.buffer); if (s.list) give.push(s.list.buffer);
  }
  self.postMessage({ id, out }, give);
};
