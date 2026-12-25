// Small moulded plastic parts: closed outlines, inset rings and rounded edges, made into one smooth-shaded shell with
// flat-projected UVs (wall devices, porch lamps, backup camera).
import { made } from './made.js';
import * as THREE from 'three';
import { toCreasedNormals } from './geomfast.js';

// ---------- outlines (metres, centred, counter-clockwise; `i` = inset) ----------
export const arcs = (C, n) => C.flatMap(([cx, cy, r, a0]) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + (k / n) * Math.PI / 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }));
export const rrect = (w, h, r, { cx = 0, cy = 0, n = 8, bow = 0 } = {}) => (i = 0) => {
  const W = w / 2 - i, H = h / 2 - i, q = Math.max(1e-4, r - i), p = arcs([[W - q, H - q, q, 0], [q - W, H - q, q, Math.PI / 2], [q - W, q - H, q, Math.PI], [W - q, q - H, q, Math.PI * 1.5]], n);
  return p.map(([x, y]) => [cx + x * (1 + bow * (1 - (y / H) ** 2)), cy + y * (1 + bow * 0.7 * (1 - (x / W) ** 2))]);
};
/** Any closed outline moved inward by i along its corner bisectors. */
export const inset = (P) => (i = 0) => (i === 0 ? P : P.map((p, k) => {
  const a = P[(k + P.length - 1) % P.length], b = P[(k + 1) % P.length], n = (u, v) => { const L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / L, (v[0] - u[0]) / L]; }, n1 = n(a, p), n2 = n(p, b), s = 1 + n1[0] * n2[0] + n1[1] * n2[1], m = i / Math.max(0.35, s);
  return [p[0] + (n1[0] + n2[0]) * m, p[1] + (n1[1] + n2[1]) * m];
}));
export const poly = (pts, r, n = 4) => { // rounded polygon from corner points, counter-clockwise
  const o = []; pts.forEach((p, k) => { const a = pts[(k + pts.length - 1) % pts.length], b = pts[(k + 1) % pts.length], to = (q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.min(r * 1.6, L / 2) / L; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }, s = to(a), e = to(b);
    for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; o.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]); } }); return inset(o);
};

/**
 * Moulded part: rings [z, inset] from the back to the front, the front face closed flat, with an optional well
 * (`hole` outline, `well` rings from the face down, `floor` closes its bottom). `warp` moves every point (tilted
 * fronts, tapers) before the normals are made; where it folds the face along a level line, `bend` is that height (the
 * outline needs points on it, and the hole lies below it). UVs lie flat over the face of `size` = [w, h] metres.
 */
export function moulded(...a) { return made('moulded.moulded', mouldedNow, a); }
function mouldedNow(outline, prof, size, { hole = null, well = [], at = [0, 0, 0], crease = 0.5, floor = false, warp = null, bend = null } = {}) {
  const pos = [], skin = (o, rows, flip) => { const R = rows.map(([z, i]) => o(i).map(([x, y]) => [x, y, z])); for (let j = 0; j < R.length - 1; j++) for (let k = 0, n = R[0].length; k < n; k++) { const a = R[j][k], b = R[j][(k + 1) % n], c = R[j + 1][(k + 1) % n], d = R[j + 1][k]; pos.push(...(flip ? [a, d, b, b, d, c] : [a, b, d, b, c, d]).flat()); } };
  const cap = (o, z, h) => { const c = o.map(([x, y]) => new THREE.Vector2(x, y)), H = h ? [h.map(([x, y]) => new THREE.Vector2(x, y)).reverse()] : [], all = [c, ...H].flat(); for (const f of THREE.ShapeUtils.triangulateShape(c, H)) { const [a, b, d] = f.map((q) => all[q]), up = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x) > 0; pos.push(...(up ? [a, b, d] : [a, d, b]).flatMap((v) => [v.x, v.y, z])); } };
  const [zf, inf] = prof[prof.length - 1], face = outline(inf); skin(outline, prof);
  if (bend == null) cap(face, zf, hole && hole(0)); else { cap(face.filter((p) => p[1] > bend - 2e-4), zf); cap(face.filter((p) => p[1] < bend + 2e-4), zf, hole && hole(0)); }
  if (hole) { skin(hole, [[zf, 0], ...well], false); if (floor) { const [z, i] = well[well.length - 1]; cap(hole(i), z); } }
  if (warp) for (let k = 0; k < pos.length; k += 3) { const q = warp(pos[k], pos[k + 1], pos[k + 2]); pos[k] = q[0]; pos[k + 1] = q[1]; pos[k + 2] = q[2]; }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.translate(...at);
  g = toCreasedNormals(g, crease); const P = g.attributes.position, uv = new Float32Array(P.count * 2); for (let k = 0; k < P.count; k++) { uv[k * 2] = P.getX(k) / size[0] + 0.5; uv[k * 2 + 1] = P.getY(k) / size[1] + 0.5; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/** Rounded front edge of radius r at depth d, as rings for moulded(). */
export const edge = (d, r, n = 4, from = 0) => [[from, 0], ...Array.from({ length: n + 1 }, (_, k) => { const a = (k / n) * Math.PI / 2; return [d - r + Math.sin(a) * r, r * (1 - Math.cos(a))]; })];
