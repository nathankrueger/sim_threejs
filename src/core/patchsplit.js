// How patches.js sorts the triangles of a big part into patches. On its own, without three.js, because it runs on another core.
export const PATCH = 1600, F = 10;                                          // triangles per patch at most; numbers per patch: start, count, ball (4), axis (3), cut

/** pos: corners, ix: triangles (three numbers each). → { ix: the same triangles in the new order, list: F numbers per patch } */
export function split(pos, ix, most = PATCH) {
  const n = ix.length / 3 | 0, f = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(n)), [CX, CY, CZ, NX, NY, NZ] = f, order = new Uint32Array(n), out = new ix.constructor(ix.length), list = [];
  for (let t = 0; t < n; t++) {
    const a = ix[t * 3] * 3, b = ix[t * 3 + 1] * 3, c = ix[t * 3 + 2] * 3, ax = pos[a], ay = pos[a + 1], az = pos[a + 2], ux = pos[b] - ax, uy = pos[b + 1] - ay, uz = pos[b + 2] - az, vx = pos[c] - ax, vy = pos[c + 1] - ay, vz = pos[c + 2] - az;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z); order[t] = t; CX[t] = ax + (ux + vx) / 3; CY[t] = ay + (uy + vy) / 3; CZ[t] = az + (uz + vz) / 3; if (l > 0) { NX[t] = x / l; NY[t] = y / l; NZ[t] = z / l; }
  }
  const S = [0.45, 0.45, 0.45, 0.30, 0.30, 0.30], least = most / 6;          // how far apart is far apart: 0.45 m, or 0.3 of a direction
  let done = 0;
  const leaf = (a, b) => {
    const L = order.subarray(a, b).sort(); let x0 = 1 / 0, y0 = 1 / 0, z0 = 1 / 0, x1 = -1 / 0, y1 = -1 / 0, z1 = -1 / 0, sx = 0, sy = 0, sz = 0; const start = done * 3;      // in their old order, which the chip's memory of corners likes
    for (const t of L) { for (let k = 0; k < 3; k++) { const v = ix[t * 3 + k], p = v * 3, x = pos[p], y = pos[p + 1], z = pos[p + 2]; out[done * 3 + k] = v; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } done++; sx += NX[t]; sy += NY[t]; sz += NZ[t]; }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l; let r = 0, d = 1;
    for (const t of L) { for (let k = 0; k < 3; k++) { const p = ix[t * 3 + k] * 3; r = Math.max(r, (pos[p] - cx) ** 2 + (pos[p + 1] - cy) ** 2 + (pos[p + 2] - cz) ** 2); } if (NX[t] || NY[t] || NZ[t]) d = Math.min(d, NX[t] * sx + NY[t] * sy + NZ[t] * sz); }      // (a triangle without a surface paints nothing, whichever way)
    list.push(start, L.length * 3, cx, cy, cz, Math.sqrt(r) * 1.0001 + 1e-5, sx, sy, sz, d <= 0.02 ? 9 : Math.sqrt(1 - d * d) + 1e-4);
  };
  const cut = (a, b, deep) => {
    const n = b - a; if (n <= least || deep > 40) return leaf(a, b); let best = -1, wide = 0, at = 0;
    for (let q = 0; q < 6; q++) { const v = f[q]; let s = 0, s2 = 0; for (let i = a; i < b; i++) { const x = v[order[i]]; s += x; s2 += x * x; } const m = s / n, w = Math.sqrt(Math.max(0, s2 / n - m * m)) / S[q]; if (w > wide) { wide = w; best = q; at = m; } }
    if (best < 0 || (n <= most && wide < 0.75)) return n <= most ? leaf(a, b) : halves(a, b, deep, Math.max(0, best)); const v = f[best]; let i = a, j = b - 1;
    while (i <= j) { if (v[order[i]] < at) i++; else { const x = order[i]; order[i] = order[j]; order[j--] = x; } } if (i - a < least / 3 || b - i < least / 3) return n <= most ? leaf(a, b) : halves(a, b, deep, best); cut(a, i, deep + 1); cut(i, b, deep + 1);
  };
  const halves = (a, b, deep, q) => { const v = f[q]; order.subarray(a, b).sort((x, y) => v[x] - v[y] || x - y); const m = (a + b) >> 1; cut(a, m, deep + 1); cut(m, b, deep + 1); };
  cut(0, n, 0); return { ix: out, list: new Float32Array(list) };
}
