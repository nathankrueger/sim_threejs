// The wet bath's molded fiberglass unit (3073, 3074, 3075, 3094): one continuous glossy surface.
// Sizes come from a joint camera fit of those three photos, scaled by the door opening:
//   recessed pan at aisle level by the door (the 49" basement) · an L-shaped platform one step up, over
//   the wing: the toilet's leg at the rear, a ledge along the vanity · the vanity bulging where the sink
//   sits and sweeping back in an S to a narrow soap ledge · tub walls to an aluminium strip just above
//   the counter · plain liner sheets with chamfered corners above it, coved into a white ceiling.
// The tub is modelled as a solid (distances, exact fillet radii) and its surface is meshed once.
import { made } from '../../../core/made.js';
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { K } from '../kit.js';
import { worldUV } from '../soft.js';
import { join } from './parts.js';

export const M = {
  xL: -1.870, xR: -0.865, zB: -1.145, zD: -0.312,       // liner faces: rear wall, front wall, driver wall, door wall
  chL: 0.130, chR: 0.120, rc: 0.055,                    // corner chamfers, corner radius
  pan: 1.411, ledge: 1.600, counter: 2.241, strip: 2.327,       // the pan lies at the aisle floor, the ledge over the wing: only 19 cm between them
  panX0: -1.440, panZ0: -0.572, sill: 1.429,
  ceil: 3.392, fall: 0.1914, cove: 0.055,               // the ceiling falls toward the driver wall with the roof's shoulder (3073, 3075): ceilAt()
  sink: { x: -1.202, z: -0.905, a: 0.180, b: 0.125 },
};
export const ceilAt = (z) => M.ceil - M.fall * Math.max(0, M.zD - z);

// ---- vanity front edge, z = g(x): soap ledge → S-curve → bulge at the sink (traced from three photos)
const EDGE = [[-2.040, -1.030], [-1.600, -1.030], [-1.545, -1.020], [-1.500, -0.985], [-1.462, -0.915], [-1.424, -0.832], [-1.370, -0.762], [-1.295, -0.714], [-1.202, -0.686], [-1.090, -0.672], [-0.940, -0.664], [-0.740, -0.663]];
const TAB = (() => {
  const n = EDGE.length, dx = [], d = [], m = [];
  for (let i = 0; i < n - 1; i++) { dx.push(EDGE[i + 1][0] - EDGE[i][0]); d.push((EDGE[i + 1][1] - EDGE[i][1]) / dx[i]); }
  m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); m.push(d[n - 2]);
  const N = 520, x0 = EDGE[0][0], x1 = EDGE[n - 1][0], z = new Float32Array(N + 1);
  for (let k = 0, i = 0; k <= N; k++) { const x = x0 + (x1 - x0) * k / N; while (i < n - 2 && x > EDGE[i + 1][0]) i++; const h = dx[i], t = (x - EDGE[i][0]) / h, t2 = t * t, t3 = t2 * t; z[k] = (2 * t3 - 3 * t2 + 1) * EDGE[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * EDGE[i + 1][1] + (t3 - t2) * h * m[i + 1]; }
  return { N, x0, s: N / (x1 - x0), z };
})();
export function edgeZ(x) { const u = Math.min(TAB.N - 1e-3, Math.max(0, (x - TAB.x0) * TAB.s)), i = u | 0; return TAB.z[i] + (TAB.z[i + 1] - TAB.z[i]) * (u - i); }
const edgeD = (x, z) => { const g = edgeZ(x), s = (edgeZ(x + 0.004) - edgeZ(x - 0.004)) / 0.008; return (z - g) / Math.sqrt(1 + s * s); };

// ---- distances, positive in the air. cove(): concave joint of radius r · round(): convex edge of radius r
const cove = (a, b, r) => { const u = r - a, v = r - b; return u > 0 && v > 0 ? Math.max(r, Math.min(a, b)) - Math.sqrt(u * u + v * v) : Math.min(a, b); };
const round = (a, b, r) => { const u = r + a, v = r + b; return u > 0 && v > 0 ? Math.min(-r, Math.max(a, b)) + Math.sqrt(u * u + v * v) : Math.max(a, b); };
const box2 = (x, z, x0, x1, z0, z1, r) => { const qx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, qz = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + r; return Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - r; };
const S2 = Math.SQRT1_2;
const smooth01 = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

// ---- the doorway: the white unit turns round its edges and runs on into it as far as the wood, which is only 4.5 cm deep between it and the door (3073, 3092, 3094)
export const DOORWAY = { back: 0.027, r: 0.006 };

/** `doorway`: how the unit goes on in the doorway, where it has no wall (its floor runs straight to the sill; only the pan rises to it in a hollow). Otherwise the door's wall is whole. */
export function tubDistance(x, y, z, door, doorway) {
  const low = Math.min(1, Math.max(0, (M.ledge + 0.05 - y) / (M.ledge + 0.052 - M.pan))), lean = 0.040 * low * low * (3 - 2 * low);          // the pan's front side slopes in
  // walls and chamfered corners
  const wl = x - M.xL, wr = (M.xR - lean - x), wb = z - M.zB, wd = M.zD - z;
  let w = cove(wl, wb, 0.02); w = cove(w, wr, 0.02);
  w = cove(w, (wl + wb - M.chL) * S2, M.rc * 0.26); w = cove(w, (wr + wb - M.chR) * S2, M.rc * 0.26);          // cove() is for square corners: 0.26 r gives the same fillet at 135°
  if (!doorway) w = cove(w, wd, M.rc);
  // floor: the pan inside the L-shaped platform
  const dn = Math.min(1, Math.max(0, (M.ledge - y) / (M.ledge - M.pan))), p = box2(x, z, M.panX0 + 0.024 * dn, -0.70, M.panZ0 + 0.016 * dn, -0.10, 0.062);
  const base = cove(round(y - M.ledge, -p, 0.024), y - M.pan, 0.034);
  // vanity: counter slab with a fat rolled lip over a skirt that drifts rearward toward its foot
  const t = Math.min(1, Math.max(0, (M.counter - y) / (M.counter - M.ledge)));
  const top = round(round(edgeD(x, z), y - M.counter, 0.024), M.counter - 0.062 - y, 0.022);
  const skirt = round(edgeD(x + 0.050 * t, z) + 0.015, y - M.counter + 0.03, 0.01);
  const f = cove(base, cove(top, skirt, 0.014), 0.055);       // (the sink hole is trimmed out of the mesh, see cutSink)
  if (doorway) return cove(cove(f, w, 0.040), Math.max(wd + DOORWAY.back, y - 1.436), 0.022);
  const beside = Math.max(door[0] - x, x - door[1]);      // the hollow between floor and door wall gets narrower toward the doorway
  return cove(f, w, 0.040 - 0.024 * smooth01((0.050 - wd) / 0.030) * (1 - smooth01(beside / 0.050)));
}

/** Mesh the zero surface of f: naive surface nets, only near the surface, vertices snapped onto it, exact normals. */
function meshSurface(f, lo, hi, h) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h)), [nx, ny, nz] = n, sx = nx + 1, sy = ny + 1, sz = nz + 1, V = new Float32Array(sx * sy * sz).fill(NaN);
  const id = (i, j, k) => i + sx * (j + sy * k), B = 4, cells = [];
  const val = (i, j, k) => { const q = id(i, j, k); if (V[q] !== V[q]) V[q] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); return V[q]; };
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    if (Math.abs(f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h)) > B * h * 1.35) continue;
    for (let c = k; c < Math.min(k + B, nz); c++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) cells.push(a, b, c);
  }
  const vid = new Int32Array(sx * sy * sz).fill(-1), pos = [], nor = [], idx = [], e = 0.0008;
  const grad = (x, y, z) => { const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l, l / (2 * e)]; };
  const EDG = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let q = 0; q < cells.length; q += 3) {
    const a = cells[q], b = cells[q + 1], c = cells[q + 2]; let neg = 0;
    for (let m = 0; m < 8; m++) { v[m] = val(a + (m & 1), b + ((m >> 1) & 1), c + (m >> 2)); if (v[m] < 0) neg++; }
    if (!neg || neg === 8) continue;
    let X = 0, Y = 0, Z = 0, w = 0;
    for (const [p, r] of EDG) { if ((v[p] < 0) === (v[r] < 0)) continue; const t = v[p] / (v[p] - v[r]); X += (p & 1) + t * ((r & 1) - (p & 1)); Y += ((p >> 1) & 1) + t * (((r >> 1) & 1) - ((p >> 1) & 1)); Z += (p >> 2) + t * ((r >> 2) - (p >> 2)); w++; }
    let x = lo[0] + (a + X / w) * h, y = lo[1] + (b + Y / w) * h, z = lo[2] + (c + Z / w) * h;
    for (let s = 0; s < 3; s++) { const d = f(x, y, z), g = grad(x, y, z), k = Math.max(-h, Math.min(h, d / Math.max(0.5, g[3]))) * 0.9; x -= g[0] * k; y -= g[1] * k; z -= g[2] * k; }
    const g = grad(x, y, z); vid[id(a, b, c)] = pos.length / 3; pos.push(x, y, z); nor.push(g[0], g[1], g[2]);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let q = 0; q < cells.length; q += 3) {
    const a = cells[q], b = cells[q + 1], c = cells[q + 2], v0 = val(a, b, c) < 0;
    if (b && c && v0 !== val(a + 1, b, c) < 0) quad(vid[id(a, b - 1, c - 1)], vid[id(a, b, c - 1)], vid[id(a, b, c)], vid[id(a, b - 1, c)], !v0);
    if (a && c && v0 !== val(a, b + 1, c) < 0) quad(vid[id(a - 1, b, c - 1)], vid[id(a - 1, b, c)], vid[id(a, b, c)], vid[id(a, b, c - 1)], !v0);
    if (a && b && v0 !== val(a, b, c + 1) < 0) quad(vid[id(a - 1, b - 1, c)], vid[id(a, b - 1, c)], vid[id(a, b, c)], vid[id(a - 1, b, c)], !v0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

/** Triangles as flat lists, nine numbers of place and nine of direction each. cutAt() divides them at a plane across `axis`: [this side, the far side]. */
const soup = (g) => { const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, out = []; for (let i = 0; i < I.length; i += 3) out.push([0, 1, 2].map((k) => { const q = I[i + k] * 3; return [P[q], P[q + 1], P[q + 2], N[q], N[q + 1], N[q + 2]]; })); return out; };
function cutAt(tris, axis, at) {
  const under = [], over = [];
  for (const t of tris) {
    const d = t.map((v) => v[axis] - at); if (d.every((x) => x <= 0)) { under.push(t); continue; } if (d.every((x) => x >= 0)) { over.push(t); continue; }
    const A = [], B = [];
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, a = t[i], b = t[j]; if (d[i] <= 0) A.push(a); if (d[i] >= 0) B.push(a); if (d[i] * d[j] < 0) { const k = d[i] / (d[i] - d[j]), v = a.map((x, c) => x + (b[c] - x) * k), l = Math.hypot(v[3], v[4], v[5]); v[axis] = at; for (let c = 3; c < 6; c++) v[c] /= l; A.push(v); B.push(v); } }
    for (const [poly, to] of [[A, under], [B, over]]) for (let i = 1; i + 1 < poly.length; i++) to.push([poly[0], poly[i], poly[i + 1]]);
  }
  return [under, over];
}
/** and back into a shape whose triangles share their corners */
function welded(tris) {
  const at = new Map(), pos = [], nor = [], idx = [];
  for (const t of tris) for (const v of t) { const k = v.map((x) => Math.round(x * 1e5)).join(); if (!at.has(k)) { at.set(k, pos.length / 3); pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); } idx.push(at.get(k)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

/**
 * The tub: the unit with its door wall whole, and in the doorway (cut in exactly at its edges) the floor that runs on to the wood. Meshed in one go, the thin edges beside the doorway fell
 * between the points of the grid and came out torn (3092, 3094; owner, 720). There the platform ends in an upright face with a round edge: beside the rear post one looks straight at it.
 */
function tubNow(door) {
  const H = 0.0155, E = 0.005, lo = [M.xL - 0.02, M.pan - 0.02, M.zB - 0.02], hi = [M.xR + 0.02, M.strip + 0.004, M.zD + 0.030], x0 = door[0] - DOORWAY.r, x1 = door[1] + DOORWAY.r, z0 = M.zD - 0.056, zE = M.zD + DOORWAY.back - 0.001;
  const [room, wall] = cutAt(soup(meshSurface((x, y, z) => tubDistance(x, y, z, door, false), lo, hi, H)), 2, z0), [rear, more] = cutAt(wall, 0, x0), front = cutAt(more, 0, x1)[1];
  const cell = (k, v) => lo[k] + Math.floor((v - lo[k]) / H - 2) * H;      // the doorway's piece lies on the same grid, or the two do not meet along z0
  const way = cutAt(cutAt(cutAt(soup(meshSurface((x, y, z) => tubDistance(x, y, z, door, true), [cell(0, x0), lo[1], cell(2, z0)], [x1 + 0.03, M.ledge + 0.03, zE + 0.03], H)), 2, z0)[1], 0, x0)[1], 0, x1)[0], floor = cutAt(way, 2, zE - E)[0];
  // the end: the cut's own line, rolled over by 5 mm and carried down behind the sill
  const line = [...new Map(floor.flat().filter((v) => v[2] === zE - E).map((v) => [Math.round(v[0] * 1e5), v])).values()].sort((a, b) => a[0] - b[0]), end = [];
  const rows = [0, 1, 2, 3].map((k) => { const a = k / 3 * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return line.map(([x, y, z, nx, ny]) => { const l = Math.hypot(nx, ny); return [x - nx / l * E * (1 - c), y - ny / l * E * (1 - c), z + E * s, nx / l * c, ny / l * c, s]; }); }); rows.push(line.map(([x]) => [x, M.pan - 0.007, zE, 0, 0, 1]));
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i + 1 < line.length; i++) { const [a, b, c, d] = [rows[k][i], rows[k][i + 1], rows[k + 1][i], rows[k + 1][i + 1]]; end.push([a, c, b], [b, c, d]); }
  // beside the doorway one looks at the end of the hollow between floor and wall: closed with a flat piece
  for (const [tris, x, side, y] of [[rear, x0, 1, M.ledge], [front, x1, -1, M.pan]]) {
    const c = [x, y - 0.001, M.zD + 0.0005], n = [side, 0, 0], ring = [...new Map(tris.flat().filter((v) => v[0] === x && v[1] < y + 0.05).map((v) => [Math.round(v[1] * 1e5) + ' ' + Math.round(v[2] * 1e5), v])).values()].map((v) => ({ v, a: Math.atan2(v[1] - c[1], c[2] - v[2]) })).sort((p, q) => (p.a - q.a) * side);
    for (let i = 0; i + 1 < ring.length; i++) end.push([c, ring[i].v, ring[i + 1].v].map((v) => [v[0], v[1], v[2], ...n]));
  }
  return cutSink(welded([...room, ...rear, ...front, ...floor, ...end]));
}

/** Cut the sink's oval out of the counter: drop the triangles inside, pull the edge onto one exact ellipse that the rim covers. */
function cutSink(g) {
  const P = g.attributes.position, I = g.index.array, k = 0.93, S = M.sink, inside = new Uint8Array(P.count), out = [];
  for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - M.counter) < 0.003) { const u = (P.getX(i) - S.x) / S.a, w = (P.getZ(i) - S.z) / S.b, l = Math.hypot(u, w); if (l < k) { inside[i] = 1; if (l > 0.2) P.setXYZ(i, S.x + u / l * k * S.a, M.counter, S.z + w / l * k * S.b); } }
  for (let i = 0; i < I.length; i += 3) if (!(inside[I[i]] && inside[I[i + 1]] && inside[I[i + 2]])) out.push(I[i], I[i + 1], I[i + 2]);
  g.setIndex(out); return g;
}

/** Plan of the liner, walked with the room on the left: front door corner → front → driver → rear → rear door corner → back along the door wall. */
function plan(door) {
  const c = [[M.xR, M.zD], [M.xR, M.zB + M.chR], [M.xR - M.chR, M.zB], [M.xL + M.chL, M.zB], [M.xL, M.zB + M.chL], [M.xL, M.zD]], out = [], n = c.length;
  for (let i = 0; i < n; i++) {
    const p = c[i], a = c[(i + n - 1) % n], b = c[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v); u[0] /= lu; u[1] /= lu; v[0] /= lv; v[1] /= lv;
    const ang = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))), t = M.rc * Math.tan(ang / 2), S = [p[0] - u[0] * t, p[1] - u[1] * t], k = Math.max(3, Math.ceil(ang / 0.13));
    // inward normal turns from the previous wall's to the next one's around the fillet centre
    const into = (d) => { const q = [-d[1], d[0]], m = [(M.xL + M.xR) / 2 - p[0], (M.zB + M.zD) / 2 - p[1]]; return q[0] * m[0] + q[1] * m[1] > 0 ? q : [-q[0], -q[1]]; };
    const na = into(u), nb = into(v), cx = S[0] + na[0] * M.rc, cz = S[1] + na[1] * M.rc;
    for (let s = 0; s <= k; s++) { const f = s / k, w0 = Math.sin((1 - f) * ang) / Math.sin(ang), w1 = Math.sin(f * ang) / Math.sin(ang), q = [na[0] * w0 + nb[0] * w1, na[1] * w0 + nb[1] * w1]; out.push({ x: cx - q[0] * M.rc, z: cz - q[1] * M.rc, nx: q[0], nz: q[1] }); }
  }
  // the door wall is split at the opening; there the sheet turns round the edge and runs on to the wood (`turns`: front, rear)
  const { r, back } = DOORWAY, flat = (x) => ({ x, z: M.zD, nx: 0, nz: -1 }), turn = (x, q) => [{ x, z: M.zD + back, nx: -q, nz: 0 }, ...[0, 1, 2, 3, 4].map((i) => { const a = i / 4 * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return { x: x + q * r * (1 - c), z: M.zD + r * (1 - s) - 0.0003 * s, nx: -q * c, nz: -s }; }), { x: x + q * (r + 0.004), z: M.zD - 0.0003, nx: 0, nz: -1 }];      // it lies over the wall's edge by 4 mm: two edges that only met showed a dotted line
  return { loop: out, wall: [flat(door[1] + r), ...out, flat(door[0] - r)], turns: [turn(door[1], 1), turn(door[0], -1).reverse()] };
}
/** Sweep a profile [[offset into the room, y], …] along plan points. */
function sweep(pts, prof, closed = false) {
  const L = closed ? [...pts, pts[0]] : pts, pos = [], nor = [], idx = [], m = prof.length, uv = [];
  const pn = prof.map((p, j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(m - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; });
  for (const p of L) prof.forEach(([o, y], j) => { pos.push(p.x + p.nx * o, y, p.z + p.nz * o); nor.push(p.nx * pn[j][0], pn[j][1], p.nz * pn[j][0]); uv.push(0, 0); });
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  // face the normals
  const P = g.attributes.position, A = new THREE.Vector3().fromBufferAttribute(P, idx[0]), Bv = new THREE.Vector3().fromBufferAttribute(P, idx[1]).sub(A), Cv = new THREE.Vector3().fromBufferAttribute(P, idx[2]).sub(A);
  if (Bv.cross(Cv).dot(new THREE.Vector3().fromArray(nor, idx[0] * 3)) < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  g.setIndex(idx); return g;
}

export function buildMold(ctx, { door, doorTop, fan }) {
  const { root } = ctx, fg = mat('fiberglassBath'), add = (g, m, name) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = false; q.receiveShadow = true; root.add(q); return q; };
  const tub = made('mold.tub', tubNow, [door]);
  // two meshes split at the wing floor: only the pan part goes down into the basement
  { const P = tub.attributes.position, I = tub.index.array, up = [], lo = []; for (let i = 0; i < I.length; i += 3) (Math.min(P.getY(I[i]), P.getY(I[i + 1]), P.getY(I[i + 2])) < K.W + 0.001 ? lo : up).push(I[i], I[i + 1], I[i + 2]);
    for (const [ix, name] of [[up, 'bathTub'], [lo, 'bathPan']]) { const m = new Map(), pos = [], nor = [], id = ix.map((q) => { if (!m.has(q)) { m.set(q, pos.length / 3); pos.push(P.getX(q), P.getY(q), P.getZ(q)); const N = tub.attributes.normal; nor.push(N.getX(q), N.getY(q), N.getZ(q)); } return m.get(q); }), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(id); add(worldUV(g, 1), fg, name); } }

  // liner sheets above the strip, coved into the ceiling
  const { loop, wall, turns } = plan(door), y0 = M.strip - 0.006, y1 = M.ceil - M.cove, arc = Array.from({ length: 7 }, (_, i) => { const a = i / 6 * Math.PI / 2; return [M.cove * (1 - Math.cos(a)), y1 + M.cove * Math.sin(a)]; });
  // everything near the ceiling leans with it: walls and coves are drawn for a level ceiling and pulled down toward the driver wall
  const lean = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (ceilAt(p.getZ(i)) - M.ceil) * Math.min(1, Math.max(0, (p.getY(i) - 2.9) / (M.ceil - 2.9)))); return g; };
  add(worldUV(lean(join([sweep(wall, [[0, y0], [0, 2.9], [0, doorTop]]), ...turns.map((t, i) => sweep(t, [[0, (i ? M.ledge : M.pan) - 0.006], [0, 2.9], [0, doorTop]]))])), 1), fg, 'bathLiner');
  add(worldUV(lean(sweep(loop, [[0, doorTop], ...arc], true)), 1), fg, 'bathLinerTop');
  const inner = loop.map((p) => new THREE.Vector2(p.x + p.nx * M.cove, -(p.z + p.nz * M.cove))).filter((p, i, a) => !i || p.distanceTo(a[i - 1]) > 1e-3), sh = new THREE.Shape(THREE.ShapeUtils.isClockWise(inner) ? inner.reverse() : inner), h = fan.half, fx = fan.x, fz = -fan.z;
  sh.holes.push(new THREE.Path([new THREE.Vector2(fx - h, fz - h), new THREE.Vector2(fx - h, fz + h), new THREE.Vector2(fx + h, fz + h), new THREE.Vector2(fx + h, fz - h)]));
  const cg = new THREE.ShapeGeometry(sh); cg.rotateX(Math.PI / 2); cg.scale(1, 1, -1); { const i = cg.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } } cg.translate(0, M.ceil, 0); lean(cg); cg.computeVertexNormals();
  if (cg.attributes.normal.getY(0) > 0) { const i = cg.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } cg.computeVertexNormals(); }
  add(worldUV(cg, 1), fg, 'bathCeiling');

  // screwed aluminium strip over the joint
  const st = M.strip, strip = sweep(wall, [[-0.001, st - 0.0125], [0.0026, st - 0.012], [0.0040, st - 0.006], [0.0044, st], [0.0040, st + 0.006], [0.0026, st + 0.012], [-0.001, st + 0.0125]]), heads = [];
  let run = 0.03; for (let i = 0; i < wall.length - 1; i++) { const a = wall[i], b = wall[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z); while (run < l) { const f = run / l; heads.push(new THREE.SphereGeometry(0.0042, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).rotateY(Math.atan2(-a.nz, a.nx)).translate(a.x + (b.x - a.x) * f + a.nx * 0.0032, st, a.z + (b.z - a.z) * f + a.nz * 0.0032)); run += 0.128; } run -= l; }
  add(join([strip, ...heads]), mat('trimAluminum'), 'bathStrip');

  // soap ribs molded into the narrow ledge
  const ribs = []; for (let i = 0; i < 5; i++) { const g = new THREE.CapsuleGeometry(0.0085, 0.052, 6, 12); g.rotateX(Math.PI / 2); g.scale(1.25, 0.62, 1); ribs.push(g.translate(-1.720 + i * 0.038, M.counter - 0.0006, -1.085)); }
  const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1.752, -1.127], [-1.640, -1.130], [-1.532, -1.127], [-1.528, -1.085], [-1.532, -1.045], [-1.640, -1.042], [-1.752, -1.045], [-1.756, -1.085]].map(([x, z]) => new THREE.Vector3(x, M.counter - 0.0012, z)), true, 'centripetal'), 72, 0.0038, 8, true); ribs.push(rim);
  add(worldUV(join(ribs), 1), fg, 'bathSoapRibs');

  // fine anti-slip texture on the pan's flat floor
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#404040'; x.fillRect(0, 0, 128, 128);
  for (let r = -1; r < 9; r++) for (let q = -1; q < 9; q++) { const cx = q * 16 + (r & 1 ? 8 : 0), cy = r * 16, gr = x.createRadialGradient(cx, cy, 0, cx, cy, 7.5); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#d0d0d0'); gr.addColorStop(1, 'rgba(64,64,64,0)'); x.fillStyle = gr; x.fillRect(cx - 8, cy - 8, 16, 16); }
  const bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(1 / 0.036, 1 / 0.036); bump.anisotropy = 8;
  const pm = fg.clone(); pm.name = 'fiberglassPan'; pm.bumpMap = bump; pm.bumpScale = 0.6; pm.roughness = 0.3; pm.clearcoat = 0.35;
  const [ax, bx, az, bz, r] = [-1.374, -0.986, -0.514, -0.362, 0.03], fs = new THREE.Shape(); fs.moveTo(ax + r, -bz); fs.lineTo(bx - r, -bz); fs.quadraticCurveTo(bx, -bz, bx, -bz + r); fs.lineTo(bx, -az - r); fs.quadraticCurveTo(bx, -az, bx - r, -az); fs.lineTo(ax + r, -az); fs.quadraticCurveTo(ax, -az, ax, -az - r); fs.lineTo(ax, -bz + r); fs.quadraticCurveTo(ax, -bz, ax + r, -bz);
  const pg = new THREE.ShapeGeometry(fs, 8); pg.rotateX(-Math.PI / 2); pg.translate(0, M.pan + 0.0007, 0); add(worldUV(pg, 1), pm, 'bathPanTexture');
}
