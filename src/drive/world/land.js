// The shape of the land: squares of heights in four sizes, unpacked (scripts/world/build.mjs packs them), asked for heights, and turned into triangles without a gap where a fine square meets a coarse one.
// Numbers only: used by the page (terrain.js draws them), by the physics (ground.js) and by tests.
export const Q = 64, W = Q + 3, CELL = [2, 8, 32, 128], SIZE = CELL.map((c) => c * Q), N1 = Q + 1;
const keyOf = (level, x, z) => `${level},${x},${z}`;

export function unpack(bytes, at, base, unit) {
  const n = W * W, q = new Int32Array(n), h = new Float32Array(n); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const p = j * W + i, z = bytes[at + p] | (bytes[at + p + n] << 8), d = (z >>> 1) ^ -(z & 1), v = (d + (i ? q[p - 1] : 0) + (j ? q[p - W] : 0) - (i && j ? q[p - W - 1] : 0)) & 0xffff; q[p] = v; h[p] = base + v * unit; } return h;
}

export class Land {
  constructor(meta) { this.meta = meta; this.at = new Map(); this.known = new Set(); for (const t of [...meta.far, ...meta.tiles.flatMap((t) => t.parts)]) this.known.add(keyOf(t[0], t[1], t[2])); }
  has(level, x, z) { return this.known.has(keyOf(level, x, z)); }
  get(level, x, z) { return this.at.get(keyOf(level, x, z)); }
  put(level, x, z, h, more) { const s = { level, x, z, h, cell: CELL[level], size: SIZE[level], ...more }; this.at.set(keyOf(level, x, z), s); return s; }
  drop(level, x, z) { this.at.delete(keyOf(level, x, z)); }
  /** the finest square that is here for this place */
  square(x, z, from = 0) { for (let l = from; l < 4; l++) { const s = SIZE[l], q = this.at.get(keyOf(l, Math.floor(x / s) * s, Math.floor(z / s) * s)); if (q) return q; } return null; }
  /** height of the triangle that is drawn there; slope into out.nx, nz (not of length 1), cover (0…1 lay-by gravel) into out.pad */
  height(x, z, out, from = 0) {
    const s = this.square(x, z, from); if (!s) return NaN; const u = (x - s.x) / s.cell, v = (z - s.z) / s.cell, i = Math.min(Q - 1, Math.floor(u)), j = Math.min(Q - 1, Math.floor(v)), a = u - i, b = v - j, p = (j + 1) * W + i + 1, h = s.h, h00 = h[p], h10 = h[p + 1], h01 = h[p + W], h11 = h[p + W + 1]; let gx, gz, y;
    if (a + b < 1) { gx = h10 - h00; gz = h01 - h00; y = h00 + a * gx + b * gz; } else { gx = h11 - h01; gz = h11 - h10; y = h11 + (a - 1) * gx + (b - 1) * gz; }
    if (out) { out.nx = -gx / s.cell; out.nz = -gz / s.cell; out.pad = s.pad ? s.pad[Math.round(v) * N1 + Math.round(u)] / 255 : 0; } return y;
  }
  /** along an edge that meets a coarser square the fine points lie down on that one's straight lines */
  sew(s) {
    const up = s.level + 1, cell = CELL[up]; if (up > 3) return; for (const [side, dx, dz] of [['w', -1, 0], ['e', 1, 0], ['n', 0, -1], ['s', 0, 1]]) {
      if (this.has(s.level, s.x + dx * s.size, s.z + dz * s.size)) continue; for (let k = 0; k <= Q; k++) { const i = side === 'w' ? 0 : side === 'e' ? Q : k, j = side === 'n' ? 0 : side === 's' ? Q : k, x = s.x + i * s.cell, z = s.z + j * s.cell, y = this.edge(up, x, z, cell); if (y === y) s.h[(j + 1) * W + i + 1] = y; }
    }
  }
  /** height of a coarse square's grid lines (its neighbours share them) */
  edge(level, x, z) { const c = CELL[level], n = SIZE[level], at = (a, b) => { for (const e of [0, -1e-3]) for (const f of [0, -1e-3]) { const q = this.get(level, Math.floor((a + e) / n) * n, Math.floor((b + f) / n) * n); if (q) return q.h[(Math.round((b - q.z) / c) + 1) * W + Math.round((a - q.x) / c) + 1]; } return NaN; }; const X = Math.floor(x / c) * c, Z = Math.floor(z / c) * c, a = (x - X) / c, b = (z - Z) / c; return a > 1e-6 ? at(X, z) * (1 - a) + at(X + c, z) * a : b > 1e-6 ? at(x, Z) * (1 - b) + at(x, Z + c) * b : at(x, z); }
  /** which of its sixteen parts a finer square covers that is drawn already, as bits */
  holes(s) { if (!s.level) return 0; const n = s.size / 4; let m = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (this.get(s.level - 1, s.x + i * n, s.z + j * n)?.drawn) m |= 1 << (j * 4 + i); return m; }
}
