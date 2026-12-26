// What lies on the camper's floor: the cut-pile carpet and the chenille door mat, as shapes whose shades say how the pile lies. Their pictures come from core/recipes.js, their places from trim.js.
import * as THREE from 'three';
import { vnoise } from './soft.js';

const lerp = THREE.MathUtils.lerp;

// ---------------------------------------------------------------- cut-pile carpet (3098, 3104, 3072)
/**
 * Carpet laid on y = base with the pile up to y = top. `outline` = [x, z] corners, counter-clockwise from above
 * (+x right, +z down), axis-aligned; the pile lies this way and that (vertex shades) and the cut edge is fuzzy. `under(x, z)`: how much light gets there beside something that lies on it.
 */
export function carpetGeo(outline, { base, top, tile = 0.42, wave = 0.0010, shade = 0.16, seed = 1, cell = 0.025, under = null }) {
  const xsO = outline.map((p) => p[0]), zsO = outline.map((p) => p[1]), inset = 0.009, pos = [], uv = [], col = [], idx = [];
  const inside = (x, z) => { let c = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const [xa, za] = outline[i], [xb, zb] = outline[j]; if ((za > z) !== (zb > z) && x < ((xb - xa) * (z - za)) / (zb - za) + xa) c = !c; } return c; };
  const lay = (x, z) => 1 + shade * (0.62 * (vnoise(x * 7.5 + seed, z * 8.5) - 0.5) + 0.5 * (vnoise(x * 19, z * 21 + seed) - 0.5) + 0.36 * (vnoise(x * 46 + seed, z * 43) - 0.5)) * 2;
  const put = (x, y, z, k = 1) => { const c = lay(x, z) * k * (under ? under(x, z) : 1); pos.push(x, y, z); uv.push(x / tile, z / tile); col.push(c, c, c); return pos.length / 3 - 1; };
  // field: a grid that has lines exactly on the inset outline
  const lines = (vals, lo) => { const e = [...new Set(vals)].sort((a, b) => a - b), out = []; for (let i = 0; i + 1 < e.length; i++) { const a = e[i], b = e[i + 1], n = Math.max(1, Math.round((b - a) / cell)); for (let k = 0; k < n; k++) out.push(lerp(a, b, k / n)); } out.push(e.at(-1)); return out; };
  const n = outline.length, inner = outline.map((p, i) => { const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n], d = [[p[0] - a[0], p[1] - a[1]], [b[0] - p[0], b[1] - p[1]]].map(([x, z]) => { const l = Math.hypot(x, z); return [z / l, -x / l]; }); return [p[0] - inset * (d[0][0] + d[1][0]), p[1] - inset * (d[0][1] + d[1][1])]; });   // normals point outward
  const X = lines(inner.map((p) => p[0])), Z = lines(inner.map((p) => p[1])), id = new Map();
  const pt = (i, j) => { const k = i * 4096 + j; if (!id.has(k)) id.set(k, put(X[i], top + wave * 2 * (vnoise(X[i] * 14, Z[j] * 14 + seed) - 0.5), Z[j])); return id.get(k); };
  const inIn = (x, z) => { const s = outline.slice(); outline.splice(0, n, ...inner); const r = inside(x, z); outline.splice(0, n, ...s); return r; };
  for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Z.length; j++) if (inIn((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2)) { const a = pt(i, j), b = pt(i, j + 1), c = pt(i + 1, j), d = pt(i + 1, j + 1); idx.push(a, b, c, b, d, c); }
  // cut edge: a straight line whose pile bends down over the pale backing (3101, 3103, 3104). It is divided where the field's grid lines meet it, so that the two share every
  // point: with single tufts at places of their own the edge drew black teeth and slivers of the floor below (user)
  for (let e = 0; e < n; e++) {
    const A = inner[e], B = inner[(e + 1) % n], Ao = outline[e], Bo = outline[(e + 1) % n], k = Math.abs(B[0] - A[0]) > Math.abs(B[1] - A[1]) ? 0 : 1, H = top - base;
    const T = [X, Z][k].map((v) => (v - A[k]) / (B[k] - A[k])).filter((t) => t > -1e-9 && t < 1 + 1e-9).sort((a, b) => a - b); let prev = null;
    for (const t of T) {
      const x = lerp(A[0], B[0], t), z = lerp(A[1], B[1], t), xo = lerp(Ao[0], Bo[0], t), zo = lerp(Ao[1], Bo[1], t), at = (f, y, c) => put(lerp(x, xo, f), y, lerp(z, zo, f), c);
      const row = [put(x, top + wave * 2 * (vnoise(x * 14, z * 14 + seed) - 0.5), z), at(0.62, top - H * 0.10, 1), at(1, top - H * 0.48, 1.03), at(0.94, base, 0.92)];
      if (prev) for (let j = 0; j < 3; j++) idx.push(prev[j], row[j], prev[j + 1], row[j], row[j + 1], prev[j + 1]);
      prev = row;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // light sinks into tufts from above and comes out at their sides: the cut edge is as light as the field, not a black line (2817, 3103)
  const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { const l = Math.hypot(N.getX(i), N.getY(i) + 1.6, N.getZ(i)); N.setXYZ(i, N.getX(i) / l, (N.getY(i) + 1.6) / l, N.getZ(i) / l); }
  return g;
}

/**
 * The chenille door mat (3122, 3069, 3070, 3108): fingers in even rows right up to the edge, no border. One skin: the field carries the finger pattern (textures.js chenille);
 * along the edge the same skin bulges round every finger of the outermost row, whose places come from the same list as the picture, and rolls down to the carpet. (A row of
 * single fingers in front of the field drew loose beads and dots: user.) x0…z1 = how far it reaches at most. A bit of the sewn hem peeps out at the corner by the cabinet.
 */
export function chenilleGeo([x0, x1], [z0, z1], { base, top, pitch: P, tile, cells, hem = true }) {
  const pos = [], uv = [], col = [], idx = [], C = Math.round(tile / P), ox = (x1 - 0.76 * P) % P - P / 2, oz = (z1 - 0.76 * P) % P - P / 2, put = (x, y, z, k, u = x, v = z) => { pos.push(x, y, z); uv.push((u - ox) / tile, -(v - oz) / tile); col.push(k, k, k); return pos.length / 3 - 1; };      // −z: the picture's rows count downward
  const lie = (x, z) => 1 + 0.24 * (vnoise(x * 9 + 5, z * 10) - 0.5) + 0.26 * (vnoise(x * 13 + z * 5, z * 36 - x * 9 + 5) - 0.5), up = (x, z) => top + 0.004 * (vnoise(x * 13, z * 13 + 5) - 0.5), H = top - base;      // how the pile lies: in short waves across it (3092, 3108)
  // the fingers of the two outermost rows all round, and the rectangle two rows further in where the field ends
  // (the pattern is shifted by ox, oz so that a full row ends at x1 and at z1, and at the very end everything is stretched by a hair, 1 % at most, so that one ends at x0 and z0 too)
  const i0 = Math.round((x0 - ox) / P + 0.26), i1 = Math.round((x1 - ox) / P - 1.26), j0 = Math.round((z0 - oz) / P + 0.26), j1 = Math.round((z1 - oz) / P - 1.26), F = [], mod = (i) => ((i % C) + C) % C;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (i < i0 + 2 || i > i1 - 2 || j < j0 + 2 || j > j1 - 2) { const c = cells[mod(i) + C * mod(j)]; F.push([(i + c.x) * P + ox, (j + c.y) * P + oz]); }
  const X0 = (i0 + 2.2) * P + ox, X1 = (i1 - 1.2) * P + ox, Z0 = (j0 + 2.2) * P + oz, Z1 = (j1 - 1.2) * P + oz, GX = 16, GZ = 24, id = [];
  for (let i = 0; i <= GX; i++) for (let j = 0; j <= GZ; j++) { const x = lerp(X0, X1, i / GX), z = lerp(Z0, Z1, j / GZ); id.push(put(x, up(x, z) - (i % GX && j % GZ ? 0 : 0.0012), z, lie(x, z))); }
  for (let i = 0; i < GX; i++) for (let j = 0; j < GZ; j++) { const a = i * (GZ + 1) + j, b = a + 1, c = a + GZ + 1, d = c + 1; idx.push(id[a], id[b], id[c], id[b], id[d], id[c]); }
  // the edge: at every step of the way round, how far the outermost finger reaches there, and how near its middle one is
  const reach = (x, z, dx, dz) => { let o = Math.min(dx ? ((dx > 0 ? i1 + 0.5 : i0 + 0.5) * P + ox - x) / dx : 9, dz ? ((dz > 0 ? j1 + 0.5 : j0 + 0.5) * P + oz - z) / dz : 9) + 0.10 * P, full = 0; for (const [fx, fz] of F) { const a = (fx - x) * dx + (fz - z) * dz, b = Math.abs((fz - z) * dx - (fx - x) * dz) / (0.60 * P); if (b < 1 && a > 0) { const e = Math.sqrt(1 - b * b), q = a + 0.62 * P * e; if (q > o) { o = q; full = e; } } } return [Math.min(o, dx ? ((dx > 0 ? x1 : (i0 - 0.26) * P + ox) - x) / dx : 9, dz ? ((dz > 0 ? z1 : (j0 - 0.26) * P + oz) - z) / dz : 9), full]; };
  const way = [], side = (ax, az, bx, bz, dx, dz) => { const n = Math.round(Math.hypot(bx - ax, bz - az) / P * 4); for (let i = 0; i <= n; i++) way.push([lerp(ax, bx, i / n), lerp(az, bz, i / n), dx, dz]); }, corner = (x, z, t0) => { for (let i = 1; i < 14; i++) { const t = t0 + i / 14 * Math.PI / 2; way.push([x, z, Math.cos(t), Math.sin(t)]); } };
  side(X1, Z0, X1, Z1, 1, 0); corner(X1, Z1, 0); side(X1, Z1, X0, Z1, 0, 1); corner(X0, Z1, Math.PI / 2); side(X0, Z1, X0, Z0, -1, 0); corner(X0, Z0, Math.PI); side(X0, Z0, X1, Z0, 0, -1); corner(X1, Z0, Math.PI * 1.5);
  let first = null, prev = null; for (const [x, z, dx, dz] of way) {
    const [o, full] = reach(x, z, dx, dz), y = up(x + dx * o, z + dz * o), dip = (1 - full) * 0.0022, k = lie(x + dx * o, z + dz * o), v = 0.74 + 0.26 * full, at = (t, h, s, m = t) => put(x + dx * t, h, z + dz * t, k * s, x + dx * m, z + dz * m), mid = o - 0.50 * P;      // the skin keeps the finger's own colour as it turns down
    const row = [at(-P, up(x, z) - 0.0016, 1), at(0.6 * P, up(x, z), 1), at(o - 0.52 * P, y - dip * 0.5, lerp(1, v, 0.5)), at(o - 0.17 * P, y - dip - 0.0032, v, mid + 0.10 * P), at(o, y - dip * 0.5 - H * 0.46, v, mid + 0.22 * P), at(o - 0.16 * P, base, v * 0.74, mid + 0.30 * P)];
    if (prev) for (let j = 0; j + 1 < row.length; j++) idx.push(prev[j], row[j], prev[j + 1], row[j], row[j + 1], prev[j + 1]); else first = row; prev = row; }
  for (let j = 0; j + 1 < first.length; j++) idx.push(prev[j], first[j], prev[j + 1], first[j], first[j + 1], prev[j + 1]);
  { const xn = (i0 - 0.26) * P + ox, zn = (j0 - 0.26) * P + oz, sx = (x1 - x0) / (x1 - xn), sz = (z1 - z0) / (z1 - zn); for (let i = 0; i < pos.length; i += 3) { pos[i] = x1 + (pos[i] - x1) * sx; pos[i + 2] = z1 + (pos[i + 2] - z1) * sz; } }
  if (hem) { // white tape folded over the backing, 5 cm of it (3122, 3069)
    const a = x1 - 0.056, b = x1 - 0.002, c = z1 - 0.0105, d = z1 - 0.0005, y = top - 0.0015, spot = [0.5 * P + ox, 0.5 * P + oz], q = [[a, y - 0.004, c], [b, y, c], [b, y + 0.0006, d], [a, y - 0.004, d], [b + 0.0014, base + H * 0.5, c], [b + 0.0014, base + H * 0.5, d], [a, y - 0.0065, c - 0.0010], [b, y - 0.0030, c - 0.0010]].map(([x, h, z], i) => put(x, h, z, i < 4 ? 1.75 : 1.35, ...spot)); idx.push(q[0], q[3], q[1], q[1], q[3], q[2], q[1], q[2], q[4], q[2], q[5], q[4], q[6], q[0], q[7], q[7], q[0], q[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
