// The trees along the road, as shapes: a trunk and boughs hung round it, each a bent card that carries the picture of a whole bough (scripts/world/trees.page.js lays it out of hundreds of twigs). The same
// function makes the trees one drives past and the ones that scripts/world/trees.mjs photographs from eight sides for the distance, so that the one goes over into the other without a jump. Plain
// arithmetic, no page, no three.
//   treeShape(kind) → { pos, nrm, uv, shade, index, height, radius }      metres, foot at the origin; uv.x < 0: bark (−1 − x round the trunk), else a place in the bough's picture; shade: how much light gets there
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const cone = (e, foot = 0.6) => (t) => (1 - t) ** e * (foot + (1 - foot) * Math.min(1, t * 6));
export const BOUGHS = 4;      // pictures side by side: spruce, pine, leaves, bare

/** bough: which picture · from: where the crown begins · full: how wide it is at which height (share of the crown, 0 its foot) · per: boughs round the trunk · gap: metres between them · droop, rise: how a bough
 *  bends · wild: how uneven the crown is · share: how many of the dark crowns in the photo are of this kind */
export const KINDS = [
  { name: 'spruce', bough: 0, height: 18.5, radius: 2.5, trunk: 0.19, from: 0.04, full: cone(0.82), per: 5, gap: 0.50, droop: 0.55, rise: 0.10, wild: 0.35, wide: 0.62, bark: [0.105, 0.084, 0.066], seed: 5, share: 0.20 },
  { name: 'spruceThin', bough: 0, height: 15.5, radius: 1.75, trunk: 0.15, from: 0.10, full: cone(0.70, 0.45), per: 4, gap: 0.52, droop: 0.75, rise: 0.05, wild: 0.6, wide: 0.6, bark: [0.120, 0.100, 0.082], seed: 71, share: 0.18 },
  { name: 'spire', bough: 0, height: 13, radius: 1.35, trunk: 0.13, from: 0.03, full: cone(0.60, 0.7), per: 5, gap: 0.40, droop: 0.62, rise: 0.02, wild: 0.4, wide: 0.68, bark: [0.150, 0.135, 0.115], seed: 17, share: 0.18 },
  { name: 'young', bough: 0, height: 4.8, radius: 1.15, trunk: 0.055, from: 0.02, full: cone(0.88, 0.85), per: 5, gap: 0.26, droop: 0.28, rise: 0.22, wild: 0.4, wide: 0.66, bark: [0.120, 0.100, 0.078], seed: 41, share: 0.13 },
  { name: 'lodgepole', bough: 1, height: 17, radius: 1.75, trunk: 0.15, from: 0.45, full: (t) => Math.sin(Math.PI * (0.10 + 0.86 * t)) ** 0.7 * (1 - 0.35 * t), per: 4, gap: 0.46, droop: 0.12, rise: 0.40, wild: 0.6, wide: 0.72, bark: [0.175, 0.128, 0.094], seed: 29, share: 0.18 },
  { name: 'lodgepoleThin', bough: 1, height: 13.5, radius: 1.25, trunk: 0.10, from: 0.58, full: (t) => Math.sin(Math.PI * (0.14 + 0.82 * t)) ** 0.8 * (1 - 0.3 * t), per: 3.4, gap: 0.48, droop: 0.10, rise: 0.45, wild: 0.7, wide: 0.72, bark: [0.190, 0.140, 0.105], seed: 97, share: 0.09 },
  { name: 'snag', bough: 3, height: 12, radius: 1.1, trunk: 0.13, from: 0.16, full: cone(0.75, 0.5), per: 2.6, gap: 0.55, droop: 0.35, rise: 0.10, wild: 0.9, wide: 0.55, bark: [0.250, 0.235, 0.215], seed: 113, share: 0.04 },
  { name: 'aspen', bough: 2, height: 9, radius: 1.9, trunk: 0.085, from: 0.32, full: (t) => Math.sin(Math.PI * (0.14 + 0.82 * t)) ** 0.7, per: 4, gap: 0.42, droop: 0.06, rise: 0.60, wild: 0.6, wide: 0.75, bark: [0.40, 0.39, 0.33], seed: 53, share: 0 },
];

export function treeShape(kind) {
  const K = typeof kind === 'number' ? KINDS[kind] : kind, R = rng(K.seed), pos = [], nrm = [], uv = [], shade = [], index = [], H = K.height;
  const put = (x, y, z, nx, ny, nz, u, v, s) => { const l = Math.hypot(nx, ny, nz) || 1; pos.push(x, y, z); nrm.push(nx / l, ny / l, nz / l); uv.push(u, v); shade.push(s); return pos.length / 3 - 1; };
  // trunk: seven-sided, leaning a little
  const lean = [(R() - 0.5) * 0.04 * H, (R() - 0.5) * 0.04 * H], mid = (y) => { const t = y / H; return [lean[0] * t * t, lean[1] * t * t]; }, thick = (y) => K.trunk * (1 - 0.94 * y / H) * (1 + 0.38 * Math.exp(-y / (0.03 * H))), rows = [0, 0.02, 0.09, 0.35, 0.65, 1].map((t) => t * H);
  rows.forEach((y, r) => { const [mx, mz] = mid(y), dark = y < K.from * H * 1.02 ? 1 : 0.42; for (let i = 0; i <= 7; i++) { const a = i / 7 * Math.PI * 2, w = thick(y); put(mx + Math.cos(a) * w, y - (r ? 0 : 0.5), mz + Math.sin(a) * w, Math.cos(a), 0, Math.sin(a), -1 - i / 7, y * 0.5, dark); if (r && i) { const c = r * 8 + i, d = c - 8; index.push(d - 1, c - 1, d, d, c - 1, c); } } });
  // the crown's own unevenness: a few directions and heights where it grew better
  const lumps = Array.from({ length: 7 }, () => [R() * 6.283, R(), 0.5 + R()]), good = (a, t) => lumps.reduce((s, [b, h, k]) => s + k * Math.max(0, Math.cos(a - b)) * Math.exp(-(((t - h) / 0.16) ** 2)), 0);
  const y0 = K.from * H, crown = H - y0; for (let y = y0, turn = R() * 6; y < H - 0.2; y += K.gap * (0.6 + 0.8 * R()) * (0.45 + 0.65 * (1 - (y - y0) / crown))) {
    const t = (y - y0) / crown, n = Math.max(2, Math.round(K.per * (0.7 + 0.6 * R()) * (t > 0.88 ? 0.7 : 1))); turn += 1.1 + R(); for (let i = 0; i < n; i++) {
      const a = turn + (i + 0.7 * (R() - 0.5)) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), L = Math.max(Math.min(0.55, K.height * 0.034), K.radius * K.full(t) * (1 - K.wild * 0.45 + K.wild * (0.55 * R() + 0.5 * good(a, t)))); if (R() < K.wild * 0.10) continue;
      const w = Math.max(0.30, L * K.wide * (0.85 + 0.35 * R())), yb = y + (R() - 0.5) * K.gap * 0.6, [mx, mz] = mid(yb), up = K.rise * (0.4 + 1.3 * t) + 0.22 * (R() - 0.5), low = K.droop * (1 - 0.75 * t) * (0.7 + 0.6 * R());
      const at = (q) => [mx + c * L * q, yb + L * (up * q - low * q * q * (1 - 0.35 * q)), mz + s * L * q], sag = K.bough === 0 ? 0.55 : 0.2, inside = 0.34, skew = (R() - 0.5) * 0.5;
      // a sheet that hangs a little to both sides of its stem, in three pieces along it; and a second one, narrower, standing on edge
      const base = pos.length / 3; for (const q of [0, 0.35, 0.7, 1]) { const p = at(0.02 + q); for (const e of [-1, 0, 1]) { const k = e * w * 0.5, d = -Math.abs(e) * sag * w * 0.28 + e * skew * w * 0.35; put(p[0] - s * k, p[1] + d, p[2] + c * k, c * (0.35 + 0.5 * q) - s * e * 0.35, 0.85 - 0.25 * q, s * (0.35 + 0.5 * q) + c * e * 0.35, (e + 1) / 2, q, (inside + (1 - inside) * q ** 0.75) * (0.66 + 0.34 * t)); } }
      for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) { const o = base + r * 3 + k; index.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); }
      if (K.bough !== 3 && L > 0.5) { const b2 = pos.length / 3, h = w * 0.62; for (const q of [0.12, 0.6, 1]) { const p = at(q); for (const e of [-1, 1]) put(p[0] + c * 0.02 * e, p[1] + e * h * 0.5 - h * 0.16, p[2] + s * 0.02 * e, c * 0.4 - s * 0.6 * (i % 2 ? 1 : -1), 0.55, s * 0.4 + c * 0.6 * (i % 2 ? 1 : -1), (e + 1) / 2, q, (inside + (1 - inside) * q) * (e < 0 ? 0.62 : 0.95) * (0.66 + 0.34 * t)); } index.push(b2, b2 + 1, b2 + 2, b2 + 1, b2 + 3, b2 + 2, b2 + 2, b2 + 3, b2 + 4, b2 + 3, b2 + 5, b2 + 4); }
    }
  }
  if (K.bough < 2) for (const a of [0, 2.1, 4.2]) { const [mx, mz] = mid(H), c = Math.cos(a), s = Math.sin(a), b = pos.length / 3, w = 0.20, h = 0.95; for (const q of [0, 1]) for (const e of [-1, 1]) put(mx + c * w * e, H - 0.62 + h * q, mz + s * w * e, s, 0.6, -c, (e + 1) / 2, 0.45 + 0.55 * q, 1); index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }      // the tip
  const f = Float32Array, m = pos.length / 3; let r = 0; for (let i = 0; i < m; i++) r = Math.max(r, Math.hypot(pos[i * 3], pos[i * 3 + 2])); return { pos: new f(pos), nrm: new f(nrm), uv: new f(uv), shade: new f(shade), index: new Uint16Array(index), height: H + 0.4, radius: r };
}
