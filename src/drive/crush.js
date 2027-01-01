// How metal gives way. A cage of points runs through a body (truck, camper). Whatever stands in the way — a trunk, the ground, a log — pushes the points it reaches out of itself, and they push the ones behind
// them once the metal between is squeezed or stretched as far as it goes: a nose folds up to a third of its length before the cab behind it moves, the cab hardly at all. Nothing springs back. The drawing
// (core/bend.js) carries every corner of every part along with the points round it. Plain arithmetic, no page: tests/driving.test.mjs.
//   new Cage({ min, max, n: [x, y, z], give(x, y, z), heavy(x, y, z) })    give: how much shorter metal can get there (0…1); heavy: how unwilling the point is to move (0…1)
//   .trunk(x, z, r, dir, y0, y1)   an upright trunk that has come in along dir (rig's axes)     .plane(px, py, pz, nx, ny, nz)   ground    .log(ax, ay, az, bx, by, bz, r, dir)
//   .settle(rounds)                passes it on; true if anything moved      .at(x, y, z, out)   how far a place has moved      .data: x, y, z, how crumpled, for the picture on the chip     .deepest
export class Cage {
  constructor({ min, max, n, give, heavy, stretch = 0.05 }) {
    this.min = min; this.max = max; this.n = n; this.stretch = stretch; const N = this.count = n[0] * n[1] * n[2]; this.step = [0, 1, 2].map((i) => (max[i] - min[i]) / (n[i] - 1)); this.rest = new Float32Array(N * 3); this.p = new Float32Array(N * 3); this.w = new Float32Array(N); this.data = new Float32Array(N * 4); this.least = new Float32Array(N); this.held = new Uint8Array(N); this.dirty = false; this.any = false; this.deepest = 0;
    let k = 0; for (let c = 0; c < n[2]; c++) for (let b = 0; b < n[1]; b++) for (let a = 0; a < n[0]; a++, k++) { const x = min[0] + a * this.step[0], y = min[1] + b * this.step[1], z = min[2] + c * this.step[2]; this.rest.set([x, y, z], k * 3); this.least[k] = 1 - give(x, y, z); this.w[k] = 1 - heavy(x, y, z); } this.p.set(this.rest);
    // neighbours: along the axes and across the squares between them, with the length they had
    const L = []; for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1]]) L.push([a + (b + c * n[1]) * n[0], a, b, c, Math.hypot(a * this.step[0], b * this.step[1], c * this.step[2])]); this.links = L; this.lo = [n[0], n[1], n[2]]; this.hi = [-1, -1, -1];
  }
  reset() { this.p.set(this.rest); this.data.fill(0); this.lo = [...this.n]; this.hi = [-1, -1, -1]; this.dirty = true; this.any = false; this.deepest = 0; }
  touch(k) { const [X, Y] = this.n, a = k % X, b = Math.floor(k / X) % Y, c = Math.floor(k / (X * Y)), v = [a, b, c]; for (let i = 0; i < 3; i++) { if (v[i] < this.lo[i]) this.lo[i] = v[i]; if (v[i] > this.hi[i]) this.hi[i] = v[i]; } this.held[k] = 1; this.moved = true; }
  trunk(x, z, r, dir, y0 = -9, y1 = 9) {
    const { p } = this, R = r + 0.03, along = Math.abs(dir[0]) > Math.abs(dir[2]), s = Math.sign(along ? dir[0] : dir[2]); if (x < this.min[0] - R || x > this.max[0] + R || z < this.min[2] - R || z > this.max[2] + R) return;
    // column by column from the side it comes from: the first point stays on the trunk's face, each one behind it keeps at least the length that squeezed metal has
    const [X, Y, Z] = this.n, m = along ? X : Z, u = along ? Y : X, v = along ? Z : Y, ax = along ? 0 : 2, tight = this.step[ax]; for (let j = 0; j < v; j++) for (let i = 0; i < u; i++) { let lim = null; for (let q = 0; q < m; q++) {
      const d = s < 0 ? m - 1 - q : q, k = along ? d + (i + j * Y) * X : i + (j + d * Y) * X, o = k * 3; if (lim === null) { const py = p[o + 1], off = along ? p[o + 2] - z : p[o] - x; if (py < y0 || py > y1 || off < -R || off > R) break; lim = (along ? x : z) + s * Math.sqrt(R * R - off * off); if ((lim - p[o + ax]) * s <= 0 || (lim - p[o + ax]) * s > 2.4) break; }
      if ((lim - p[o + ax]) * s <= 0) break; p[o + ax] = lim; this.touch(k); lim += s * this.least[k] * tight; } }
  }
  /** everything below a plane through P with direction n up out of it, at most `most` metres deep and `wide` metres round P */
  plane(px, py, pz, nx, ny, nz, most = 0.5, wide = 1e9) { const { p, count } = this; for (let k = 0; k < count; k++) { const o = k * 3, d = (p[o] - px) * nx + (p[o + 1] - py) * ny + (p[o + 2] - pz) * nz; if (d >= 0 || d < -most || Math.hypot(p[o] - px, p[o + 1] - py, p[o + 2] - pz) > wide) continue; p[o] -= d * nx; p[o + 1] -= d * ny; p[o + 2] -= d * nz; this.touch(k); } }
  log(ax, ay, az, bx, by, bz, r, dir) {
    const { p, count } = this, ux = bx - ax, uy = by - ay, uz = bz - az, l2 = ux * ux + uy * uy + uz * uz || 1, R = r + 0.05; for (let k = 0; k < count; k++) { const o = k * 3, x = p[o] - ax, y = p[o + 1] - ay, z = p[o + 2] - az, t = Math.min(1, Math.max(0, (x * ux + y * uy + z * uz) / l2)), dx = x - t * ux, dy = y - t * uy, dz = z - t * uz, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= R * R) continue; const al = dx * dir[0] + dy * dir[1] + dz * dir[2], need = -al + Math.sqrt(Math.max(0, al * al - d2 + R * R)); if (need <= 0 || need > 0.6) continue; p[o] += dir[0] * need; p[o + 1] += dir[1] * need; p[o + 2] += dir[2] * need; this.touch(k); }
  }
  settle(rounds = 8) {
    if (!this.moved) return false; this.moved = false; const { p, w, least, held, n, links, lo, hi } = this, [X, Y, Z] = n;
    for (let q = 0; q < rounds; q++) { for (let i = 0; i < 3; i++) { lo[i] = Math.max(0, lo[i] - 1); hi[i] = Math.min(n[i] - 1, hi[i] + 1); } let any = false; const back = q & 1;
      for (let cc = lo[2]; cc <= hi[2]; cc++) { const c = back ? hi[2] + lo[2] - cc : cc; for (let bb = lo[1]; bb <= hi[1]; bb++) { const b = back ? hi[1] + lo[1] - bb : bb; for (let aa = lo[0]; aa <= hi[0]; aa++) { const a = back ? hi[0] + lo[0] - aa : aa, k = a + (b + c * Y) * X;
        for (let e = 0; e < 9; e++) { const L = links[e], a2 = a + L[1], b2 = b + L[2], c2 = c + L[3]; if (a2 >= X || b2 < 0 || b2 >= Y || c2 < 0 || c2 >= Z) continue; const j = k + L[0], o = k * 3, u = j * 3, dx = p[u] - p[o], dy = p[u + 1] - p[o + 1], dz = p[u + 2] - p[o + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, r0 = L[4], min = r0 * (least[k] + least[j]) * 0.5, max = r0 * (1 + this.stretch), want = l < min ? min : l > max ? max : l; if (want === l) continue;
          const wk = held[k] ? 0.02 : w[k], wj = held[j] ? 0.02 : w[j], s = (l - want) / l / (wk + wj + 1e-6) * 0.9; if (Math.abs(l - want) > 0.002) any = true; const fk = s * wk, fj = s * wj; p[o] += dx * fk; p[o + 1] += dy * fk; p[o + 2] += dz * fk; p[u] -= dx * fj; p[u + 1] -= dy * fj; p[u + 2] -= dz * fj; } } } }
      if (!any && q > 1) break; }
    // for the picture: how far each point has gone, and how much shorter the metal round it is than it was
    const { rest, data } = this; this.any = true; for (let c = lo[2]; c <= hi[2]; c++) for (let b = lo[1]; b <= hi[1]; b++) for (let a = lo[0]; a <= hi[0]; a++) { const k = a + (b + c * Y) * X, o = k * 3, x = p[o] - rest[o], y = p[o + 1] - rest[o + 1], z = p[o + 2] - rest[o + 2], d = Math.hypot(x, y, z); if (d > this.deepest) this.deepest = d; let s = 0; for (const [j, i, ok] of [[k + 1, 0, a + 1 < X], [k + X, 1, b + 1 < Y], [k + X * Y, 2, c + 1 < Z]]) { if (!ok) continue; const u = j * 3, l = Math.hypot(p[u] - p[o], p[u + 1] - p[o + 1], p[u + 2] - p[o + 2]) / this.step[i]; s = Math.max(s, Math.abs(1 - l)); } const e = k * 4; data[e] = x; data[e + 1] = y; data[e + 2] = z; data[e + 3] = Math.max(data[e + 3], Math.min(1, s)); }
    held.fill(0); this.dirty = true; return true;
  }
  at(x, y, z, out) {
    const { n, step, min, data } = this, f = [x, y, z].map((v, i) => Math.min(n[i] - 1.0001, Math.max(0, (v - min[i]) / step[i]))), i = f.map(Math.floor), t = f.map((v, k) => v - i[k]); out[0] = out[1] = out[2] = 0; for (let c = 0; c < 2; c++) for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const k = (i[0] + a + (i[1] + b + (i[2] + c) * n[1]) * n[0]) * 4, w = (a ? t[0] : 1 - t[0]) * (b ? t[1] : 1 - t[1]) * (c ? t[2] : 1 - t[2]); out[0] += data[k] * w; out[1] += data[k + 1] * w; out[2] += data[k + 2] * w; } return out;
  }
}
const N = [32, 12, 12], ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** nose soft, cab a stiff box, bed between; the camper a thin shell that gives everywhere, its floor less */
export const truckCage = () => new Cage({ min: [-1.42, 0.30, -1.14], max: [5.56, 2.16, 1.14], n: N, give: (x, y) => (x > 3.75 ? 0.56 - 0.12 * ss(4.4, 3.75, x) : x > 1.40 ? (y > 1.45 ? 0.30 : 0.14) : 0.38), heavy: (x, y) => (x > 3.75 ? 0.05 : x > 1.4 ? (y > 1.5 ? 0.55 : 0.90) : 0.35), stretch: 0.03 });
export const camperCage = () => new Cage({ min: [-2.35, 0.92, -1.32], max: [3.55, 3.75, 1.32], n: N, give: (x, y) => (y < 1.5 ? 0.22 : 0.50), heavy: (x, y) => (y < 1.5 ? 0.6 : 0.2), stretch: 0.08 });
