// The wet bath's molded fiberglass unit (3073, 3074, 3075, 3094): one continuous glossy surface.
// Sizes: six photos (3072 to 3075, 3092, 3094) solved together with one and the same lens (docs/MEASURES.md, "Wet bath"); before, each had a lens of its own, and everything near the floor was wrong.
//   a pan at the aisle's level by the door, sunk behind a sill one steps over · one step up, over the wing, an L-shaped ledge: the toilet's leg at the rear, a strip along the vanity · the vanity,
//   whose top rolls over into its front without a lip and runs down into the ledge in a wide hollow; it bulges where the sink sits and sweeps back in an S to a narrow soap ledge · a shallow tray
//   sunk into the ledge at the vanity's front end · tub walls to an aluminium strip just above the counter · plain liner sheets with chamfered corners above it, coved into a white ceiling.
// The tub is modelled as a solid (distances, exact fillet radii) and its surface is meshed once.
import { made } from '../../../core/made.js';
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { K } from '../kit.js';
import { worldUV } from '../soft.js';
import { join } from './parts.js';

export const M = {
  xL: -1.912, xR: -0.893, zB: -1.145, zD: -0.290,       // liner faces: rear wall, front wall, driver wall, door wall
  chL: 0.120, chR: 0.140, rc: 0.055,                    // corner chamfers, corner radius
  pan: 1.412, ledge: 1.625, counter: 2.268, strip: 2.322,       // the pan lies at the aisle floor, the ledge over the wing
  panX0: -1.527, panZ0: -0.756, footX: 0.046, footZ: 0.090,     // the pan's edge on the ledge, and how far its sides slope in down to its foot
  sill: 1.545, riser: -0.288,                                   // the wood one steps over (index.js); the white wall that rises to it from the pan
  ceil: 3.3962, fall: 0.1914, cove: 0.055,               // the ceiling falls toward the driver wall with the roof's shoulder (3073, 3075): ceilAt()
  drain: { x: -1.005, z: -0.361 },
  sink: { x: -1.258, z: -0.956, a: 0.178, b: 0.121 },         // its rim, traced in 3074 and 3075
};
export const ceilAt = (z) => M.ceil - M.fall * Math.max(0, M.zD - z);

// ---- the vanity's front, z = g(x): soap ledge → S-curve → straight; at the counter and at its foot, where the S has moved to the rear (traced in 3074 and 3075, which agree to a few millimetres, and 3073)
const smooth01 = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const table = (E) => {
  const n = E.length, dx = [], d = [], m = [];
  for (let i = 0; i < n - 1; i++) { dx.push(E[i + 1][0] - E[i][0]); d.push((E[i + 1][1] - E[i][1]) / dx[i]); }
  m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); m.push(d[n - 2]);
  const N = 520, x0 = E[0][0], x1 = E[n - 1][0], z = new Float32Array(N + 1);
  for (let k = 0, i = 0; k <= N; k++) { const x = x0 + (x1 - x0) * k / N; while (i < n - 2 && x > E[i + 1][0]) i++; const h = dx[i], t = (x - E[i][0]) / h, t2 = t * t, t3 = t2 * t; z[k] = (2 * t3 - 3 * t2 + 1) * E[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * E[i + 1][1] + (t3 - t2) * h * m[i + 1]; }
  return { N, x0, s: N / (x1 - x0), z };
};
const TOP = table([[-2.040, -1.041], [-1.610, -1.041], [-1.556, -1.038], [-1.528, -1.024], [-1.510, -0.994], [-1.479, -0.936], [-1.441, -0.871], [-1.397, -0.823], [-1.341, -0.794], [-1.281, -0.784], [-1.200, -0.783], [-0.740, -0.782]]);
const FOOT = table([[-2.040, -1.082], [-1.700, -1.082], [-1.640, -1.072], [-1.568, -0.992], [-1.478, -0.918], [-1.393, -0.876], [-1.308, -0.854], [-1.190, -0.844], [-1.000, -0.842], [-0.740, -0.842]]);
const at = (T, x) => { const u = Math.min(T.N - 1e-3, Math.max(0, (x - T.x0) * T.s)), i = u | 0; return T.z[i] + (T.z[i + 1] - T.z[i]) * (u - i); };
export const edgeZ = (x) => at(TOP, x);
/** its rounding: soft at the sink, tighter along the soap ledge (3074) */
const rollAt = (x) => 0.013 + 0.017 * smooth01((x + 1.540) / 0.120);
/** how far in front of the vanity, at t of the way from the counter (0) down to the ledge (1) */
const edgeD = (x, z, t) => { const g = (q) => at(TOP, q) * (1 - t) + at(FOOT, q) * t, s = (g(x + 0.004) - g(x - 0.004)) / 0.008; return (z - g(x)) / Math.sqrt(1 + s * s); };

// ---- distances, positive in the air. cove(): concave joint of radius r · round(): convex edge of radius r
const cove = (a, b, r) => { const u = r - a, v = r - b; return u > 0 && v > 0 ? Math.max(r, Math.min(a, b)) - Math.sqrt(u * u + v * v) : Math.min(a, b); };
const round = (a, b, r) => { const u = r + a, v = r + b; return u > 0 && v > 0 ? Math.min(-r, Math.max(a, b)) + Math.sqrt(u * u + v * v) : Math.max(a, b); };
const box2 = (x, z, x0, x1, z0, z1, r) => { const qx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, qz = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + r; return Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - r; };
const S2 = Math.SQRT1_2;

// ---- the doorway: the white unit turns round its edges and ends at the wood, which is 4.5 cm deep between it and the door (3073, 3092, 3094; no white strip shows beside the wood)
export const DOORWAY = { back: 0.005, r: 0.0045 };

/** two hollows that run into each other with a fillet of about k/4 */
const blend = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; };
/**
 * The soap dish in the narrow ledge (3074, 3075: they agree within 4 mm; the magazine's close-up of the same dish): a tray pressed in 6.5 mm deep, six rounded ribs across it that almost touch, and a gap in its front
 * rim through which it drains: the tray's own floor goes on through it and rolls over the ledge's edge. Nothing stands out there (owner, 805). It is pressed into the ledge itself, so it follows every hollow round it
 * (a ring laid on top had sunk into the wall: owner, 799). How deep, at x, z:
 */
const pressed = (x, z) => {
  const tray = box2(x, z, -1.7690, -1.5450, -1.1300, -1.0580, 0.016), way = box2(x, z, -1.5985, -1.5655, -1.0900, -0.9, 0.004), deep = 0.0065 * smooth01(0.5 - blend(tray, way, 0.024) / 0.0070);
  let up = 0; for (let i = 0; i < 6; i++) { const l = Math.hypot(x + 1.7490 - 0.0368 * i, Math.max(0, Math.abs(z + 1.0940) - 0.0150)) / 0.0200; if (l < 1) up = Math.max(up, (1 - l ** 2.3) ** 1.5); }
  return deep - 0.0053 * up * smooth01(0.5 - tray / 0.0070);
};
/**
 * The shallow tray at the ledge's front end, between the vanity and the front wall (3073, 3074; the magazine's picture of the 10-2 shows it without a shadow on it): the ledge steps down 3 mm, edge and all, and the tray's
 * floor lies a few millimetres lower still, with a rounded end toward the front wall; toward the vanity it is open. The dark band across it in 3073 and 3074 is the shadow of the shower hose's loop: it had been taken
 * for the side of a block (owner, 806). Depths: from the distance between the two lights on its rounded end, 1.8 cm. How deep, at x, z:
 */
const foot = (x, z) => {
  if (x < -1.040 || z < -0.95 || z > -0.60) return 0;
  const k = Math.min(1, Math.max(0, (x + 1.020) / 0.115)), qx = x + 0.908 + 0.022, qz = z + 0.7606 + 0.0160 * k + 0.022, t = Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - 0.022;
  return smooth01(0.5 + (x + 1.024) / 0.022) * (0.0030 + (0.0030 + 0.0035 * k) * smooth01(0.5 - t / 0.0150));
};
/** `doorway`: how the unit goes on in the doorway: no wall there, but the pan's own side, which rises to the sill's wood. Otherwise the door's wall is whole. */
export function tubDistance(x, y, z, door, doorway) {
  if (y > 2.215 && y < 2.300 && x < -1.535 && x > -1.780 && z < -1.010) y += pressed(x, z) * smooth01((y - 2.215) / 0.025); else if (y > 1.550 && y < 1.740 && x > -1.040) y += foot(x, z) * smooth01((y - 1.550) / 0.040) * smooth01((1.740 - y) / 0.050);
  const low = Math.min(1, Math.max(0, (M.ledge + 0.05 - y) / (M.ledge + 0.052 - M.pan))), lean = 0.052 * low * low * (3 - 2 * low);          // the pan's front side slopes in
  // walls and chamfered corners
  const wl = x - M.xL, wr = (M.xR - lean - x), wb = z - M.zB, wd = M.zD - z;
  let w = cove(wl, wb, 0.02); w = cove(w, wr, 0.02);
  w = cove(w, (wl + wb - M.chL) * S2, M.rc * 0.26); w = cove(w, (wr + wb - M.chR) * S2, M.rc * 0.26);          // cove() is for square corners: 0.26 r gives the same fillet at 135°
  if (!doorway) w = cove(w, wd, M.rc);
  // floor: the pan inside the L-shaped platform
  const dn = Math.min(1, Math.max(0, (M.ledge - y) / (M.ledge - M.pan))), p = box2(x, z, M.panX0 + M.footX * dn, -0.70, M.panZ0 + M.footZ * Math.sqrt(dn) * smooth01(dn / 0.16), -0.10, 0.040);      // toward the driver's side it flares near the top (beginning gently: a root alone has a kink there, which drew a fold across the ledge's front corner): under the wing the basement's wall is right behind it
  const base = cove(round(y - M.ledge, -p, 0.024), y - M.pan, 0.030);
  // the vanity: its top rolls over into its front, which runs down, leaning back a little, into the ledge
  const t = Math.min(1, Math.max(0, (M.counter - y) / (M.counter - M.ledge)));
  const body = round(edgeD(x, z, t), y - M.counter, rollAt(x));       // (the sink hole is trimmed out of the mesh, see cutSink)
  let f = cove(base, body, 0.024);      // (the wide band along it in 3073 and 3074 is the counter's shadow, not the hollow)
  if (doorway) return cove(cove(f, w, 0.040), M.riser - 0.006 * dn - z, 0.024);
  const beside = Math.max(door[0] - x, x - door[1]);      // the hollow between floor and door wall gets narrower toward the doorway
  const R = 0.040 - 0.014 * smooth01((y - M.ledge + 0.090) / 0.080);      // narrower on the ledge than down in the pan: two bright lines 3 cm apart in the rear corner (3074)
  return cove(f, w, (R - 0.024 * smooth01((0.050 - wd) / 0.030) * (1 - smooth01(beside / 0.050))) * (1 - 0.55 * smooth01((y - M.counter + 0.050) / 0.040)));      // tight over the counter, where the soap dish reaches up to the wall
}

/** Mesh the zero surface of f: naive surface nets, only near the surface, vertices snapped onto it, exact normals. */
export function meshSurface(f, lo, hi, h) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h)), [nx, ny, nz] = n, sx = nx + 1, sy = ny + 1, sz = nz + 1, V = new Float32Array(sx * sy * sz).fill(NaN);
  const id = (i, j, k) => i + sx * (j + sy * k), B = 4, cells = [];
  const val = (i, j, k) => { const q = id(i, j, k); if (V[q] !== V[q]) V[q] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); return V[q]; };
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    if (Math.abs(f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h)) > B * h * 2.4) continue;      // generous: where the pan's side flares, f grows faster than the distance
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

/**
 * Where the surface turns by more than `turn` along an edge, the edge is divided and its middle laid on the surface again, `passes` times: curves get points, flat parts none. Both triangles at an edge divide it alike,
 * so nothing opens. (An even grid of 15 mm drew the counter's edge and the pan's corners as ragged facets, with black slivers at the outline: owner, 805.)
 */
export function refine(g, f, turn, passes) {
  let pos = Array.from(g.attributes.position.array), nor = Array.from(g.attributes.normal.array), idx = Array.from(g.index.array); const c = Math.cos(turn), e = 0.0008;
  for (let pass = 0; pass < passes; pass++) {
    const mid = new Map(), out = [], n0 = pos.length / 3, half = (a, b) => {
      const k = a < b ? a * n0 + b : b * n0 + a; if (mid.has(k)) return mid.get(k); const A = a * 3, B = b * 3;
      if (nor[A] * nor[B] + nor[A + 1] * nor[B + 1] + nor[A + 2] * nor[B + 2] > c) { mid.set(k, -1); return -1; }
      let p = [0, 1, 2].map((i) => (pos[A + i] + pos[B + i]) / 2), n; const len = Math.hypot(pos[A] - pos[B], pos[A + 1] - pos[B + 1], pos[A + 2] - pos[B + 2]); if (len < 0.0015) { mid.set(k, -1); return -1; }
      const grad = () => { const [x, y, z] = p, v = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l, l / (2 * e)]; };
      for (let s = 0; s < 3; s++) { n = grad(); const d = Math.max(-len / 2, Math.min(len / 2, f(...p) / Math.max(0.5, n[3]))) * 0.9; p = p.map((v, i) => v - n[i] * d); } n = grad();
      const q = pos.length / 3; pos.push(...p); nor.push(n[0], n[1], n[2]); mid.set(k, q); return q; };
    for (let i = 0; i < idx.length; i += 3) {
      const t = [idx[i], idx[i + 1], idx[i + 2]], m = [half(t[0], t[1]), half(t[1], t[2]), half(t[2], t[0])], k = m.filter((v) => v >= 0).length;
      if (!k) out.push(...t); else if (k === 3) out.push(t[0], m[0], m[2], m[0], t[1], m[1], m[2], m[1], t[2], m[0], m[1], m[2]);
      else if (k === 1) { const j = m.findIndex((v) => v >= 0), [a, b, d] = [t[j], t[(j + 1) % 3], t[(j + 2) % 3]]; out.push(a, m[j], d, m[j], b, d); }
      else { const j = m.findIndex((v) => v < 0), [a, b, d] = [t[j], t[(j + 1) % 3], t[(j + 2) % 3]], bd = m[(j + 1) % 3], da = m[(j + 2) % 3]; out.push(a, b, bd, a, bd, da, da, bd, d); }
    }
    idx = out;
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setIndex(idx); return o;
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
 * The tub: the unit with its door wall whole, and in the doorway (cut in exactly at its edges) the pan's side that rises to the wood of the sill. Meshed in one go, the thin edges beside the doorway fell
 * between the points of the grid and came out torn (3092, 3094; owner, 720).
 */
function tubNow(door) {
  const fine = (f, ...a) => refine(meshSurface(f, ...a), f, 0.24, 3);      // a wide grid for the flat walls, divided up to three times where it curves
  const H = 0.0200, lo = [M.xL - 0.02, M.pan - 0.02, M.zB - 0.02], hi = [M.xR + 0.02, M.strip + 0.004, M.zD + 0.030], x0 = door[0] - DOORWAY.r, x1 = door[1] + DOORWAY.r, z0 = M.zD - 0.056;
  const [room, wall] = cutAt(soup(fine((x, y, z) => tubDistance(x, y, z, door, false), lo, hi, H)), 2, z0), [rear, more] = cutAt(wall, 0, x0), front = cutAt(more, 0, x1)[1];
  const cell = (k, v) => lo[k] + Math.floor((v - lo[k]) / H - 2) * H;      // the doorway's piece lies on the same grid, or the two do not meet along z0
  const way = cutAt(cutAt(cutAt(cutAt(soup(fine((x, y, z) => tubDistance(x, y, z, door, true), [cell(0, x0), lo[1], cell(2, z0)], [x1 + 0.03, M.sill + 0.05, M.riser + 0.04], H)), 2, z0)[1], 0, x0)[1], 0, x1)[0], 1, M.sill - 0.0065)[0], end = [];
  // beside the doorway one looks at the end of the hollow between floor and wall: closed with a flat piece
  const floorAt = (x, z) => { let a = M.pan - 0.02, b = M.sill; while (tubDistance(x, a, z, door, true) < 0 && a < b) a += 0.002; return a; };
  for (const [tris, x, side] of [[rear, x0, 1], [front, x1, -1]]) {
    const y = floorAt(x, M.zD - 0.045), c = [x, y - 0.003, M.zD + 0.0005], n = [side, 0, 0], ring = [...new Map(tris.flat().filter((v) => v[0] === x && v[1] < y + 0.06).map((v) => [Math.round(v[1] * 1e5) + ' ' + Math.round(v[2] * 1e5), v])).values()].map((v) => ({ v, a: Math.atan2(v[1] - c[1], c[2] - v[2]) })).sort((p, q) => (p.a - q.a) * side);
    for (let i = 0; i + 1 < ring.length; i++) end.push([c, ring[i].v, ring[i + 1].v].map((v) => [v[0], v[1], v[2], ...n]));
  }
  const all = finer([...room, ...rear, ...front, ...way, ...end], [[-1.055, 1.570, -0.880], [M.xR + 0.0045, 1.690, -0.700]], 0.0040, door);
  return cutSink(welded(finer(all, [[M.xL - 0.004, M.counter - 0.034, M.zB - 0.004], [-1.485, M.counter + 0.030, -1.010]], 0.0024, door)));
}

/** The surface inside `box` once more on a finer grid (small shapes are rounder than the tub's grid is fine): the coarse one is cut out, the fine one laps over the cut by 3 mm, a hair higher. */
function finer(tris, [a, b], h, door) {
  let out = [], inside = tris; for (const k of [0, 1, 2]) { const [low, r] = cutAt(inside, k, a[k] + 0.003), [mid, high] = cutAt(r, k, b[k] - 0.003); out.push(...low, ...high); inside = mid; }
  const f = (x, y, z) => tubDistance(x, y, z, door, false); let fine = soup(refine(meshSurface(f, a.map((v) => v - 2 * h), b.map((v) => v + 2 * h), h), f, 0.28, 1)); for (const k of [0, 1, 2]) fine = cutAt(cutAt(fine, k, a[k])[1], k, b[k])[0];
  for (const t of fine) out.push(t.map((v) => [v[0] + v[3] * 0.00015, v[1] + v[4] * 0.00015, v[2] + v[5] * 0.00015, v[3], v[4], v[5]])); return out;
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
/** Sweep a profile [[offset into the room, y], …] along plan points. A profile point may bring its own direction, [offset, y, out, up]: on a curve that ends level with its neighbour the mean of the pieces beside it is not good enough. */
function sweep(pts, prof, closed = false) {
  const L = closed ? [...pts, pts[0]] : pts, pos = [], nor = [], idx = [], m = prof.length, uv = [];
  const pn = prof.map((p, j) => { if (p.length > 2) return [p[2], p[3]]; const a = prof[Math.max(0, j - 1)], b = prof[Math.min(m - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; });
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
  const { loop, wall, turns } = plan(door), y0 = M.strip - 0.006, y1 = M.ceil - M.cove, arc = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI / 2; return [M.cove * (1 - Math.cos(a)), y1 + M.cove * Math.sin(a), Math.cos(a), -Math.sin(a)]; });      // in six flat pieces with the directions of the pieces it showed as stripes, with an edge along the ceiling (owner, 801)
  // everything near the ceiling leans with it: walls and coves are drawn for a level ceiling and pulled down toward the driver wall
  const lean = (g) => { const p = g.attributes.position, n = g.attributes.normal, H = M.ceil - 2.9; for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), w = Math.min(1, Math.max(0, (y - 2.9) / H)), G = ceilAt(p.getZ(i)) - M.ceil; p.setY(i, y + G * w); if (!n || !w) continue;
    const a = n.getX(i), b = n.getY(i) / (1 + G / H), c = n.getZ(i) - (G ? M.fall : 0) * w * b, l = Math.hypot(a, b, c) || 1; n.setXYZ(i, a / l, b / l, c / l); } return g; };      // the light's directions lean along
  add(worldUV(lean(join([sweep(wall, [[0, y0], [0, 2.9], [0, doorTop]]), ...turns.map((t) => sweep(t, [[0, M.pan - 0.006], [0, 2.9], [0, doorTop]]))])), 1), fg, 'bathLiner');
  add(worldUV(lean(sweep(loop, [[0, doorTop, 1, 0], ...arc], true)), 1), fg, 'bathLinerTop');
  const inner = loop.map((p) => new THREE.Vector2(p.x + p.nx * M.cove, -(p.z + p.nz * M.cove))).filter((p, i, a) => !i || p.distanceTo(a[i - 1]) > 1e-3), sh = new THREE.Shape(THREE.ShapeUtils.isClockWise(inner) ? inner.reverse() : inner), h = fan.half, fx = fan.x, fz = -fan.z;
  sh.holes.push(new THREE.Path([new THREE.Vector2(fx - h, fz - h), new THREE.Vector2(fx - h, fz + h), new THREE.Vector2(fx + h, fz + h), new THREE.Vector2(fx + h, fz - h)]));
  const cg = new THREE.ShapeGeometry(sh); cg.rotateX(Math.PI / 2); cg.scale(1, 1, -1); { const i = cg.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } } cg.translate(0, M.ceil, 0); lean(cg); cg.computeVertexNormals();
  if (cg.attributes.normal.getY(0) > 0) { const i = cg.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } cg.computeVertexNormals(); }
  add(worldUV(cg, 1), fg, 'bathCeiling');

  // screwed aluminium strip over the joint
  const st = M.strip, strip = sweep(wall, [[-0.001, st - 0.0125], [0.0026, st - 0.012], [0.0040, st - 0.006], [0.0044, st], [0.0040, st + 0.006], [0.0026, st + 0.012], [-0.001, st + 0.0125]]), heads = [];
  const GAP = 0.1524, S0 = (() => { let l = 0; for (let i = 0; i < wall.length - 1; i++) { const a = wall[i], b = wall[i + 1], d = Math.hypot(b.x - a.x, b.z - a.z); if (Math.abs(a.nz - 1) < 1e-3 && Math.abs(b.nz - 1) < 1e-3 && (a.x + 1.184) * (b.x + 1.184) <= 0) return l + Math.abs(a.x + 1.184); l += d; } return 0; })();      // every six inches; one of them 1.184 behind the axle (3073 to 3075)
  let run = S0 % GAP; for (let i = 0; i < wall.length - 1; i++) { const a = wall[i], b = wall[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z); while (run < l) { const f = run / l; heads.push(new THREE.SphereGeometry(0.0042, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).rotateY(Math.atan2(-a.nz, a.nx)).translate(a.x + (b.x - a.x) * f + a.nx * 0.0032, st, a.z + (b.z - a.z) * f + a.nz * 0.0032)); run += GAP; } run -= l; }
  add(join([strip, ...heads]), mat('trimAluminum'), 'bathStrip');

  // fine anti-slip texture on the pan's flat floor
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#404040'; x.fillRect(0, 0, 128, 128);
  for (let r = -1; r < 9; r++) for (let q = -1; q < 9; q++) { const cx = q * 16 + (r & 1 ? 8 : 0), cy = r * 16, gr = x.createRadialGradient(cx, cy, 0, cx, cy, 7.5); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#d0d0d0'); gr.addColorStop(1, 'rgba(64,64,64,0)'); x.fillStyle = gr; x.fillRect(cx - 8, cy - 8, 16, 16); }
  const bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(1 / 0.036, 1 / 0.036); bump.anisotropy = 8;
  const pm = fg.clone(); pm.name = 'fiberglassPan'; pm.bumpMap = bump; pm.bumpScale = 0.6; pm.roughness = 0.3; pm.clearcoat = 0.35;
  // it keeps 2 cm away from the pan's foot, and a finger's width from the drain in its corner (3074)
  const [ax, bx, az, bz, r] = [-1.392, -0.984, -0.638, -0.352, 0.03], D = M.drain, q = 0.056, fs = new THREE.Shape(); fs.moveTo(ax + r, -bz); fs.lineTo(D.x - q, -bz);
  { const a0 = Math.atan2(-bz + D.z, -q), a1 = Math.atan2(q, bx - D.x); for (let i = 0; i <= 14; i++) { const a = a0 + (a1 - a0) * i / 14; fs.lineTo(D.x + q * Math.cos(a), -D.z + q * Math.sin(a)); } }
  fs.lineTo(bx, -az - r); fs.quadraticCurveTo(bx, -az, bx - r, -az); fs.lineTo(ax + r, -az); fs.quadraticCurveTo(ax, -az, ax, -az - r); fs.lineTo(ax, -bz + r); fs.quadraticCurveTo(ax, -bz, ax + r, -bz);
  const pg = new THREE.ShapeGeometry(fs, 8); pg.rotateX(-Math.PI / 2); pg.translate(0, M.pan + 0.0007, 0); add(worldUV(pg, 1), pm, 'bathPanTexture');
}
