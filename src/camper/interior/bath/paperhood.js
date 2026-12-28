// The toilet paper's splash cover on the bath's rear corner (3073, 3074; its sides, ribs and low screws from a magazine's close-up of the same cover in a 10-2 EX): one piece of white glossy plastic. A plate with
// rounded edges on the wall, four screws; a box whose level top bends over into its front; a thick lip round its foot; a slanting rib from each of the plate's upper corners and a tapered one on each side.
// It is fixed: nothing of it moves (owner). Open at the bottom, where the roll hangs behind it and the paper's torn end shows, 5 cm lower (3073, 3074 agree on it within a millimetre).
// Local frame: x across, y up from the plate's foot, z away from the wall.
import { made } from '../../../core/made.js';
import * as THREE from 'three';
import { meshSurface, refine } from './mold.js';

export const HOOD = { w: 0.166, h: 0.157, half: 0.059, d: 0.1205, screws: [[-0.0595, 0.1475], [0.0595, 0.1475], [-0.0735, 0.0270], [0.0735, 0.0270]] };
const smin = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; }, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const box = (x, y, x0, x1, y0, y1, r) => { const a = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, b = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - r; };
const both = (a, b, r) => { const u = r + a, v = r + b; return u > 0 && v > 0 ? Math.min(-r, Math.max(a, b)) + Math.hypot(u, v) : Math.max(a, b); };      // a and b, the edge between them rounded
// the side view, measured in the close-up, wall to foot: [z, y]
const SIDE = new THREE.SplineCurve([[-0.030, 0.1342], [0.020, 0.1341], [0.048, 0.1333], [0.066, 0.1296], [0.081, 0.1216], [0.0935, 0.1106], [0.1030, 0.0975], [0.1096, 0.0830], [0.1141, 0.0660], [0.1168, 0.0470], [0.1187, 0.0250], [0.1200, 0.0000], [0.1212, -0.0300]].map(([z, y]) => new THREE.Vector2(z, y))).getPoints(130).map((p) => [p.x, p.y]);
const side = (z, y) => { let d = 1e9, s = 1; for (let i = 0; i + 1 < SIDE.length; i++) { const [az, ay] = SIDE[i], [bz, by] = SIDE[i + 1], ez = bz - az, ey = by - ay, t = clamp(((z - az) * ez + (y - ay) * ey) / (ez * ez + ey * ey), 0, 1), q = Math.hypot(z - az - ez * t, y - ay - ey * t); if (q < d) { d = q; s = ez * (y - ay) - ey * (z - az) > 0 ? 1 : -1; } } return s * d; };
/** outside of the cover; `in`: how far inside it (its other face) */
function solid(x, y, z, inn) {
  const X = Math.abs(x), S = side(z, y);
  let f = both(both(S, X - HOOD.half - 0.0012 * (1 - y / HOOD.h), 0.0095), -z - 0.02, 0.001) + inn;
  if (!inn) {
    f = smin(f, both(both(S - 0.0042, X - HOOD.half - 0.0050, 0.0060), y - 0.0125, 0.0035), 0.0025);                              // the lip
    const t = clamp((z + 0.002) / 0.064, 0, 1), rib = both(Math.hypot((y - (0.0470 + 0.0030 * t)) , Math.max(0, z - 0.0560)) - (0.0195 - 0.0075 * t), X - HOOD.half - 0.0055, 0.0040); f = smin(f, rib, 0.0050);      // tapered rib on each side
    { const u = clamp((0.0790 - X) / 0.021, 0, 1), dy = y - (0.1515 - 0.0185 * u), dz = z - 0.026 * u; f = smin(f, Math.hypot(dy, dz, Math.max(0, X - 0.0790), Math.max(0, 0.0560 - X)) - 0.0052, 0.0070); }                        // slanting rib from the plate's corner
    f = smin(f, both(box(X, y, -0.1, HOOD.w / 2, -0.05, HOOD.h, 0.0110), z - 0.0042, 0.0026), 0.0065);                           // the plate, a fillet where the box leaves it
  }
  return f;
}
const below = (g, y0) => { const P = g.attributes.position.array, I = g.index.array, out = []; for (let i = 0; i < I.length; i += 3) if (Math.max(P[I[i] * 3 + 1], P[I[i + 1] * 3 + 1], P[I[i + 2] * 3 + 1]) > y0 && Math.max(P[I[i] * 3 + 2], P[I[i + 1] * 3 + 2], P[I[i + 2] * 3 + 2]) > 0) out.push(I[i], I[i + 1], I[i + 2]);
  const m = new Map(), pos = [], nor = [], N = g.attributes.normal.array, idx = out.map((q) => { if (!m.has(q)) { m.set(q, pos.length / 3); pos.push(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); nor.push(N[q * 3], N[q * 3 + 1], N[q * 3 + 2]); } return m.get(q); });
  // cut straight along the foot and the wall
  for (let i = 0; i < pos.length; i += 3) { pos[i + 1] = Math.max(pos[i + 1], y0); pos[i + 2] = Math.max(pos[i + 2], 0); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setIndex(idx); return o; };
/** the cover: outer face, inner face, and the narrow strip of its foot between them */
function hoodNow() {
  const W = HOOD.w / 2 + 0.006, th = 0.0026, f = (x, y, z) => solid(x, y, z, 0), k = (x, y, z) => solid(x, y, z, th);
  const outer = below(refine(meshSurface(f, [-W, -0.0091, -0.0047], [W, HOOD.h + 0.005, HOOD.d + 0.009], 0.0052), f, 0.28, 1), 0);
  const inner = below(refine(meshSurface(k, [-W, -0.0100, -0.0060], [W, HOOD.h, HOOD.d], 0.0100), k, 0.30, 1), 0.0006);
  const parts = [outer, inner], pos = [], nor = [], idx = []; parts.forEach((g, n) => { const o = pos.length / 3, q = n ? -1 : 1; pos.push(...g.attributes.position.array); for (const v of g.attributes.normal.array) nor.push(v * q); const I = g.index.array; for (let i = 0; i < I.length; i += 3) idx.push(...(n ? [I[i], I[i + 2], I[i + 1]] : [I[i], I[i + 1], I[i + 2]]).map((v) => v + o)); });
  // the foot, seen from below
  const X0 = HOOD.half + 0.0012 - th, D0 = 0.1200 - th, X1 = HOOD.half + 0.0050, D1 = 0.1242, ring = (X, D, r) => { const L = [[X, 0.0040]]; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; L.push([X - r + r * Math.cos(a), D - r + r * Math.sin(a)]); } return [...L, ...L.slice().reverse().map(([x, z]) => [-x, z])]; }, A = ring(X1, D1, 0.0060), B = ring(X0, D0, 0.0070), o = pos.length / 3;
  for (let i = 0; i < A.length; i++) for (const p of [A[i], B[i]]) { pos.push(p[0], 0.0003, p[1]); nor.push(0, -1, 0); }
  for (let i = 0; i + 1 < A.length; i++) { const a = o + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
export const hood = () => made('bath.paperHood', hoodNow, []);

/** The loose end of the paper: off the front of the roll (axis y, z; radius R), curling back under it as loose paper does; its end torn, one corner missing. */
export function sheet({ y, z, R, half, foot }) {
  const NX = 26, NY = 22, pos = [], uv = [], idx = [], len = y - foot; let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, tear = Array.from({ length: NX + 1 }, () => (rnd() - 0.5) * 0.0016);
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, x = (u * 2 - 1) * half, end = len - 0.0260 * Math.max(0, (x - (half - 0.0050)) / 0.0050) - 0.0030 * THREE.MathUtils.smoothstep(x, 0.030, half - 0.005) + tear[i], s = end * j / NY, k = s / len;
    pos.push(x, y - s, z + R + 0.0006 - 0.0330 * k * k + 0.0016 * k * Math.sin(x * 52 + 0.6) + 0.0007 * k * Math.sin(x * 160 + s * 90)); uv.push(u, 1 - k); }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
