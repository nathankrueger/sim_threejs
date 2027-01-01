// The roads as lines of points 2 m apart, and what lies on them. Numbers only: used by the page, by the physics and by tests.
//   new Roads(meta, arrays)                    meta: world.json; arrays: the .bin files as Float32Array, five numbers a point: x, z, height, slant (rise to the right), bend (per metre, to the right)
//   .near(x, z, hint) → { r, i, t, side, out }  which road, between which points, how far to the right of its middle, how far beyond its edge (negative: on it); null when none is near
//   .height(q)                                 the surface there, also a little beyond the edge where the verge falls away
export const VERGE = 1.7;                     // how far the drawn road goes on beyond its edge
export class Roads {
  constructor(meta, arrays) {
    this.list = meta.roads.map((r, k) => ({ ...r, p: arrays[k], n: r.count })); this.step = meta.step; this.cell = 24; this.map = new Map();
    for (const [k, r] of this.list.entries()) for (let i = 0; i < r.n; i++) { const a = Math.floor(r.p[i * 5] / this.cell), b = Math.floor(r.p[i * 5 + 1] / this.cell); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const key = (a + u) * 65536 + b + v; let L = this.map.get(key); if (!L) this.map.set(key, L = []); L.push(k * 65536 + i); } }
  }
  /** the crown: a road is highest in its middle */
  static crown(r, o) { const a = Math.abs(o); return -0.018 * Math.min(a, r.half) - (a > r.half ? 0.085 * (a - r.half) : 0); }
  near(x, z, out = {}) {
    const L = this.map.get(Math.floor(x / this.cell) * 65536 + Math.floor(z / this.cell)); out.r = null; if (!L) return out; let best = 1e9;
    for (const c of L) { const k = c >> 16, r = this.list[k], i = c & 65535, d = Math.hypot(r.p[i * 5] - x, r.p[i * 5 + 1] - z) - r.half; if (d < best) { best = d; out.r = r; out.k = k; out.i = i; } }
    const { r } = out, p = r.p; let i = Math.min(r.n - 2, out.i); const at = (j) => { const ax = p[j * 5], az = p[j * 5 + 1], dx = p[j * 5 + 5] - ax, dz = p[j * 5 + 6] - az, l2 = dx * dx + dz * dz || 1; return [((x - ax) * dx + (z - az) * dz) / l2, dx, dz, Math.sqrt(l2), ax, az]; };
    let q = at(i); if (q[0] < 0 && i > 0) { i--; q = at(i); } out.i = i; out.end = q[0] < -0.6 || q[0] > 1.6; out.t = Math.min(1, Math.max(0, q[0]));
    // to the right of the way on: (−dz, dx) in x east, z south
    out.side = ((x - q[4]) * -q[2] + (z - q[5]) * q[1]) / q[3]; out.out = Math.abs(out.side) - r.half; out.dx = q[1] / q[3]; out.dz = q[2] / q[3]; if (out.end) out.out = Math.max(out.out, best); return out;
  }
  height(q) { const p = q.r.p, a = q.i * 5, y = p[a + 2] + (p[a + 7] - p[a + 2]) * q.t, b = p[a + 3] + (p[a + 8] - p[a + 3]) * q.t, h = q.r.half + VERGE; return y + b * Math.max(-h, Math.min(h, q.side)) + Roads.crown(q.r, q.side); }
}
