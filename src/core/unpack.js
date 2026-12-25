// The packed shapes of scripts/shapes.mjs, back into arrays, in a thread of its own (made.js). Every number is the one that was written down, bit for bit.
// numbers with a point: a tag per number says how many corners back the same one stood in its column; 0: a new one, stored as the difference to the one before
// triangles: how far behind the newest corner. Whole numbers: as they are
export function unpacker(head, B) {
  const u32 = ([at, n]) => { let i = 0; const b = at + n, c = b + n, d = c + n; return () => { const v = (B[at + i] | B[b + i] << 8 | B[c + i] << 16 | B[d + i] << 24) >>> 0; i++; return v; }; };
  const R = u32(head.R), X = u32(head.X); let t = head.T[0], w = head.W[0], k = 0;
  /** the next one */
  return () => {
    const [kind, s, n] = head.arrays[k++];
    if (kind === 'i') { const a = s === 2 ? new Uint16Array(n) : new Uint32Array(n); let hi = 0; for (let i = 0; i < n; i++) { const z = X(), v = hi - ((z >>> 1) ^ -(z & 1)); a[i] = v; if (v >= hi) hi = v + 1; } return a; }
    if (kind !== 'f') { const C = { Uint8Array, Uint8ClampedArray, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float64Array }[kind], q = B.slice(w, w += n * C.BYTES_PER_ELEMENT); return new C(q.buffer, q.byteOffset, n); }
    const u = new Uint32Array(n), m = n / s; for (let c = 0; c < s; c++) { let p = 0; for (let i = 0, o = c; i < m; i++, o += s) { const d = B[t++]; if (d) p = u[o - d * s]; else { const z = R(); p = (p + ((z >>> 1) ^ -(z & 1))) >>> 0; } u[o] = p; } } return new Float32Array(u.buffer);
  };
}
export const unpack = (head, B) => { const next = unpacker(head, B); return head.arrays.map(() => next()); };
