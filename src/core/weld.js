// Shared corners. Most shapes arrive as loose triangles: every corner is stored, sent and worked out again for each triangle that touches it, up to six
// times. Corners that are equal in everything (place, direction, picture position, colour), bit for bit, become one, and an index says which triangle
// uses which. The triangles and their order stay the same, so does the picture; the graphics chip has a third of the corners to work on, and the
// shapes need about half the memory.
import * as THREE from 'three';

const usable = (g) => { const A = Object.values(g.attributes); return !g.index && g.attributes.position?.count > 30 && !Object.keys(g.morphAttributes).length && A.every((a) => a.isBufferAttribute && !a.isInterleavedBufferAttribute && a.array.BYTES_PER_ELEMENT === 4 && a.usage === THREE.StaticDrawUsage && a.array.length === a.count * a.itemSize); };
let table = new Int32Array(1 << 16), all = new Uint32Array(0);

export function weld(g) {
  if (!usable(g)) return 0;
  const names = Object.keys(g.attributes), A = names.map((k) => g.attributes[k]), n = A[0].count, size = A.map((a) => a.itemSize), U = A.map((a) => new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length));
  let cap = 1 << 16; while (cap < n * 2) cap <<= 1; if (table.length < cap) table = new Int32Array(cap); const mask = cap - 1, T = table; T.fill(-1, 0, cap);
  const ix = new Uint32Array(n), first = new Uint32Array(n), S = size.reduce((a, b) => a + b, 0); let m = 0;
  if (all.length < n * S) all = new Uint32Array(n * S); const W = all; { let at = 0; for (let k = 0; k < U.length; k++) { const u = U[k], s = size[k]; for (let i = 0, a = 0, o = at; i < n; i++, o += S) for (let c = 0; c < s; c++) W[o + c] = u[a++]; at += s; } }      // each corner's numbers side by side
  next: for (let i = 0, o = 0; i < n; i++, o += S) {
    // half of all corners are one of the last six (the second triangle of a square, the next square of a strip): seen at once, without a trip through the big table
    for (let b = i < 6 ? i : 6, p = o - S; b > 0; b--, p -= S) if (W[o] === W[p] && W[o + 2] === W[p + 2]) { let c = 1; while (c < S && W[o + c] === W[p + c]) c++; if (c === S) { ix[i] = ix[p / S]; continue next; } }
    let h = 0; for (let c = 0; c < S; c++) h = Math.imul(h ^ W[o + c], 0x9e3779b1) ^ (h >>> 15); h ^= h >>> 13; h &= mask;
    for (;;) {
      const j = T[h]; if (j < 0) { T[h] = m; first[m] = i; ix[i] = m++; break; }
      const f = first[j] * S; let c = 0; while (c < S && W[o + c] === W[f + c]) c++;
      if (c === S) { ix[i] = j; break; } h = (h + 1) & mask;
    }
  }
  const per = S * 4; if (m * per + n * (m > 65535 ? 4 : 2) > n * per * 0.92) return 0;                     // hardly anything shared: leave it
  names.forEach((k, q) => { const s = size[q], u = U[q], a = new A[q].array.constructor(m * s), w = new Uint32Array(a.buffer); for (let v = 0; v < m; v++) for (let c = 0, o = first[v] * s; c < s; c++) w[v * s + c] = u[o + c]; const b = new THREE.BufferAttribute(a, s, A[q].normalized); b.name = A[q].name; b.gpuType = A[q].gpuType; g.setAttribute(k, b); });
  g.setIndex(new THREE.BufferAttribute(m > 65535 ? ix : new Uint16Array(ix), 1)); return n - m;
}

export function weldAll(root) {
  const t = performance.now(), seen = new Set(); let before = 0, saved = 0;
  root.traverse((o) => { const g = o.geometry; if (!o.isMesh || !g || seen.has(g) || o.isSkinnedMesh || o.userData.noWeld) return; seen.add(g); before += g.attributes.position?.count || 0; saved += weld(g); });
  table = new Int32Array(1 << 10); all = new Uint32Array(0); console.info(`[weld] ${(before / 1e6).toFixed(2)} million corners -> ${((before - saved) / 1e6).toFixed(2)} in ${(performance.now() - t).toFixed(0)} ms`);
}
