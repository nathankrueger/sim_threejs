// Which of a part's lists of triangles will do from here? Asked for every big part in every picture (batch.js, patches.js); the lists themselves are made once, by lod.js, where it says why.
import * as THREE from 'three';

const TOL = 0.30;                                                           // pixels a part may differ by from its full shape
/** How far is the eye from the nearest point of the part's box? In metres of the world. */
function reach(q, e, eye) { // q: { box, inv, s, fresh } of the part; e: its place
  if (!q.fresh) { q.fresh = true; const i = q.inv.fromArray(e).invert().elements; q.s = Math.hypot(e[0], e[1], e[2]); q.i = i; }
  const i = q.i, b = q.box, x = i[0] * eye.x + i[4] * eye.y + i[8] * eye.z + i[12], y = i[1] * eye.x + i[5] * eye.y + i[9] * eye.z + i[13], z = i[2] * eye.x + i[6] * eye.y + i[10] * eye.z + i[14];
  const dx = Math.max(b.min.x - x, 0, x - b.max.x), dy = Math.max(b.min.y - y, 0, y - b.max.y), dz = Math.max(b.min.z - z, 0, z - b.max.z); return Math.sqrt(dx * dx + dy * dy + dz * dz) * q.s;
}
/** The simplest list that will do: { patches } or { piece }, or null for the full one. k: pixels per metre at one metre */
export function simplest(q, e, eye, k) { const may = TOL * reach(q, e, eye) / k, L = q.levels; for (let i = L.length - 1; i >= 0; i--) if (L[i].err <= may) return L[i]; return null; }
/** what `simplest` needs to know of a part: its box, its lists (each with its error `err` in metres), and room for its place */
export const notes = (g, levels) => { g.boundingBox || g.computeBoundingBox(); return { box: g.boundingBox, inv: new THREE.Matrix4(), i: null, s: 1, fresh: false, levels }; };
