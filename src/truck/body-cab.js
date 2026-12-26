// Crew cab: doors (open, power windows), greenhouse, windshield, roof with
// clearance lights, cab back wall + sliding rear window, tow mirrors.
// Left-side parts are built in right-side convention and mirrored with a
// negative Z scale on their group (three.js flips culling automatically).
import { made } from '../core/made.js';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from '../core/geomfast.js';
import { D, beltAt, fenderTopY, fenderR, roofTopY, SIDE, BAND, CR, bandY, ghZ, GH, GHO, skinY, backX, offPath } from './dims.js';
import { TM, outdoors, decalMat } from './mats.js';
import { drawFordScript, LINE } from './ford-oval.js';
import { patch } from './loft.js';
import { relief, fillet, dense, lerp, frameAt, wrapOn, gridOn, subdivide } from './sculpt.js';
import { powerStroke } from './badges.js';
import { roundedRectShape } from '../core/geom.js';
import { buildTowMirror } from './tow-mirror.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const shapeFrom = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

/** Extrude an XY outline along Z with smooth rounded edges; outer face at z=0, body toward -z. */
export function slab(shape, depth, bevel, material, segs = 3) {
  let g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-4, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segs, curveSegments: 12 });
  g.translate(0, 0, -depth + bevel);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ cab shell
// One painted surface runs from the door shut lines over the roof rail, the A-pillars and the rounded rear corners into
// the cab's back. shell(s, t): s = x along the side, then arc length round the rear corner and across the back; t = height
// up the side, then 10 cm of travel over the shoulder to the roof ditch (behind) or the windshield edge (in front).
const RC = 0.125, LS = 0.14, ZE = 0.611, WB = 0.105;           // rear corner radius (6810: the round starts right behind the door), travel over the shoulder, half width at the ditch, how far the roof's rear edge rounds in
const WS = D.windshield, HB = Math.PI / 2;
export const WSC = 0.024;                                     // the windshield's top corners sit this much below its middle (2772, 9575)
const wsX = (v) => WS.bx + (WS.tx - WS.bx) * v - 0.012 * Math.sin(v * Math.PI);
const wsV = (x) => { let v = 0; for (let i = 0; i < 6; i++) v = (WS.bx - x - 0.012 * Math.sin(Math.PI * Math.min(1, Math.max(0, v)))) / (WS.bx - WS.tx); return v; };
const polyAt = (P, x) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1][0] < P[i][0] ? [P[i - 1], P[i]] : [P[i], P[i - 1]]; if (x >= a[0] && x <= b[0] && b[0] > a[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return x < Math.min(P[0][0], P[P.length - 1][0]) ? (P[0][0] < P[P.length - 1][0] ? P[0][1] : P[P.length - 1][1]) : (P[0][0] > P[P.length - 1][0] ? P[0][1] : P[P.length - 1][1]); };
/** Roof panel between the ditches: Ford's side silhouette on the centre line, 5 cm lower at the sides, half that at the windshield, bending down over its last 20 cm. */
const frontBend = (x) => 0.012 * (x > 2.90 ? 1 - ((Math.min(x, WS.tx) - 2.90) / (WS.tx - 2.90)) ** 2 : ss(2.35, 2.90, x));
const cy = (x) => roofTopY(Math.min(WS.tx, Math.max(1.55, x))) + frontBend(x) - 0.140 * Math.max(0, x - WS.tx), CF = WSC * (ZE / WS.tw) ** 2, XC = 2.62, E0 = cy(XC) - 0.052, E1 = cy(WS.tx) - CF, S0 = (cy(XC + 0.02) - cy(XC - 0.02)) / 0.04;
const crownDrop = (x) => { if (x <= XC) return 0.052; if (x >= WS.tx) return CF; const h = WS.tx - XC, t = (x - XC) / h; return cy(x) - ((1 + 2 * t) * (1 - t) ** 2 * E0 + t * (1 - t) ** 2 * h * S0 + t * t * (3 - 2 * t) * E1 - t * t * (1 - t) * h * 2 * (E1 - E0) / h); };   // the edge falls steadily towards the pillar, never rises (6810, 5683)
const roofBase = (x, z) => cy(x) - crownDrop(x) * (z / ZE) ** 2;
/**
 * The rail runs into the pillar in one arc 40 cm long (6810, 5683, 9458, 2824). Its corner line — ditch behind, glass edge in front — is the two
 * straight runs averaged over ±20 cm; roof panel and glass come down (and the glass out) at their corners by the same amount.
 */
const ARC = 0.20, edgeRun = (s) => (s >= WS.tx ? [WS.by + (WS.ty - WS.by - WSC) * wsV(s), WS.bw + (WS.tw - WS.bw) * wsV(s)] : [roofBase(s, lerp(ZE, WS.tw, ss(2.58, WS.tx, s))), lerp(ZE, WS.tw, ss(2.58, WS.tx, s))]);
const A0 = WS.tx - 0.321, ARCS = Array.from({ length: 281 }, (_, i) => { const s = A0 + i * 0.0025, f = ss(A0, A0 + 0.12, s) * (1 - ss(A0 + 0.56, A0 + 0.68, s)), [y0, z0] = edgeRun(s); let y = 0, z = 0, w = 0; for (let k = -40; k <= 40; k++) { const q = 1 - Math.abs(k) / 41, e = edgeRun(s + ARC * k / 40); y += q * e[0]; z += q * e[1]; w += q; } return [f * (y0 - y / w), f * (z / w - z0)]; });
const arcAt = (s, j) => { const q = (s - A0) / 0.0025; if (q <= 0 || q >= 280) return 0; const i = Math.floor(q); return ARCS[i][j] + (ARCS[i + 1][j] - ARCS[i][j]) * (q - i); };
export const cornerDrop = (x, q) => arcAt(x, 0) * Math.min(1, Math.abs(q)) ** 6;       // q = 0 in the middle, ±1 at the ditch / the glass edge
export const roofTop = (x, z) => roofBase(x, z) - cornerDrop(x, z / lerp(ZE, WS.tw, ss(2.58, WS.tx, x)));
/**
 * Outer face of the glass, u: 0..1 across (−z → +z), v: 0..1 from its foot to where its plane meets the roof. It bulges far forward in plan: 16 cm at the foot, where
 * the cowl's rear edge and the dash's far edge follow the same curve (2772), 13 cm at the top, a little more in between (outline against the trees in 9458).
 */
export function glassPoint(u, v, inset = 0) {
  const c = Math.min(1, Math.max(0, v)), xe = wsX(c), zw = WS.bw + (WS.tw - WS.bw) * v + arcAt(xe, 1), z = (u - 0.5) * 2 * zw, q = z / zw;
  return [WS.bx + (WS.tx - WS.bx) * v + (0.165 - 0.035 * c + 0.026 * Math.sin(c * Math.PI)) * (1 - q * q) - 0.012 * Math.sin(v * Math.PI) - inset, WS.by + (WS.ty - WS.by - WSC * q * q) * v - cornerDrop(xe, q), z];
}
/**
 * The black joint between roof and glass, as v on column q (-1..1): its middle part lies 2.5 cm further down the glass than the outer ones, with a soft S between them at |z| 0.25 to 0.41. Rays from 9575 (low, from
 * the front) and 2772 (from above) put it at 0.81 to 0.85 in the middle, 0.86 to 0.88 outside: this is the mean of the two. The headliner's edge inside (`headRim`) runs parallel, 3 cm lower.
 */
const softS = (z) => ss(0.252, 0.408, z), jointV = (q) => 0.842 + 0.024 * softS(Math.abs(q) * glassPoint(1, 0.85)[2]);
/** The glass at z off the middle and height v, `inset` behind its outer face. */
export const glassAt = (z, v, inset = 0) => glassPoint(0.5 + z / (2 * glassPoint(1, v)[2]), v, inset);
/**
 * The pane is 5 mm thick. `paneAt`: the point d behind its outer face, straight through it, not along x: the glass lies so flat that 6 mm along x are only 3 through it, and the mirror's foot stood
 * out of it (user, 2026-12-24). What is printed on the inside lies a little less than PANE deep, whatever belongs to the cab at least PANE (tests/windshield-edge).
 */
export const PANE = 0.005;
export function paneNormal(u, v) { const e = 0.002, a = glassPoint(u - e, v), b = glassPoint(u + e, v), c = glassPoint(u, v - e), d = glassPoint(u, v + e), x = [0, 1, 2].map((k) => b[k] - a[k]), y = [0, 1, 2].map((k) => d[k] - c[k]), n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) * (n[0] < 0 ? -1 : 1); return n.map((q) => q / l); }
export const paneAt = (u, v, d) => { const p = glassPoint(u, v), n = paneNormal(u, v); return p.map((q, k) => q - n[k] * d); };
/** how deep p lies behind the outer face, and where on it: { d, u, v } */
export function behindPane(p) {
  let v = Math.min(1, Math.max(0, (p[1] - WS.by) / (WS.ty - WS.by))), u = 0.5, g, n; const e = 1e-3;
  for (let i = 0; i < 9; i++) { u = 0.5 + p[2] / (2 * glassPoint(1, v)[2]); g = glassPoint(u, v); n = paneNormal(u, v); const h = (p[0] - g[0]) * n[0] + (p[1] - g[1]) * n[1] + (p[2] - g[2]) * n[2], q = glassPoint(u, v + e), a = (q[0] - g[0]) / e, b = (q[1] - g[1]) / e, s = ((p[0] - g[0] - h * n[0]) * a + (p[1] - g[1] - h * n[1]) * b) / (a * a + b * b); if (Math.abs(s) < 1e-6) break; v += s; }
  return { d: -((p[0] - g[0]) * n[0] + (p[1] - g[1]) * n[1] + (p[2] - g[2]) * n[2]), u, v };
}
/** where the pillar trim ends on the glass at height v */
export const pillarRim = (v) => { const p = glassPoint(1, v, 0.007); return [p[0], p[1] - 0.003, p[2] - 0.022]; };
/**
 * The upper edge of the view through the windshield, [z, v] at t = 0 (middle) .. 1 (where the pillar trim takes over): one even curve that comes down 25 mm in the middle over a soft
 * S on either side and turns into the pillar with a 5 to 6 cm radius. Rays through the headliner's edge in 0111, 1524 and 1527, all three from the driver's seat, meet our glass 0 to 15 mm above it, those
 * from outside (2772) 30 mm below: the real glass stands a little differently, so it lies between the two.
 */
export const RIM_V = 0.75, RIM_T = 0.80;
const rimV = (z) => 0.808 + 0.027 * softS(z) - 0.0835 * Math.max(0, z - 0.30) ** 2, RIM = (() => { const Z = 0.55, V = rimV(Z), k = -0.167 * (Z - 0.30), P = (v) => [pillarRim(v)[2], v]; return [[Z, V], [Z + 0.05, V + 0.05 * k], P(0.79), P(RIM_V)]; })();
export function headRim(t) {
  if (t <= RIM_T) { const z = RIM[0][0] * t / RIM_T; return [z, rimV(z)]; }
  const q = Math.min(1, (t - RIM_T) / (1 - RIM_T)), u = 1 - q, w = [u ** 3, 3 * u * u * q, 3 * u * q * q, q ** 3]; return [0, 1].map((k) => RIM.reduce((a, p, i) => a + p[k] * w[i], 0));
}
/** the same curve moved d metres into the view, square to itself, as [z, v] */
export const rimOff = (t, d) => { const S = 0.92, [z, v] = headRim(t), [a, b] = headRim(Math.max(0, t - 0.002)), [e, f] = headRim(Math.min(1, t + 0.002)), dz = e - a, dv = (f - b) * S, m = Math.hypot(dz, dv) || 1; return [z + dv / m * d, v - dz / m * d / S]; };
/** how far the black border shows below the headliner: nothing along the top, 8 mm round the corners and down the pillars (5490) */
export const rimBlack = (t) => 0.008 * ss(0.82, 0.93, t);
/** outer edge of the black patch behind the sensor cover, half width at v: [solid black, dots] (0111, 5490, 7874) */
export const PATCH = { v0: 0.722, solid: (v) => lerp(0.142, 0.168, (v - 0.7425) / 0.0745), dots: (v) => lerp(0.172, 0.200, (v - 0.7255) / 0.092) };
/** Roof height as the headliner needs it: the panel, drawn down to the rail at the sides and the back. */
export function roofY(x, z) {
  const f = ss(D.roofRailHalfW + 0.004, D.roofHalfW - 0.03, Math.abs(z)) * ss(1.50, 1.60, x);
  return D.roofRailY + (roofTop(x, z) - D.roofRailY) * Math.sqrt(Math.max(0, f)) - 0.004 * Math.abs(z);
}
const RAIL = [...GHO.rear.cut.filter((p) => p[0] > 1.75).reverse(), ...GHO.front.cut.filter((p) => p[0] < 3.52)], RL = RAIL[RAIL.length - 1];
const upperEnd = (s) => {                                      // side only: the ditch, then the windshield's edge
  const [y, z] = edgeRun(s), dy = arcAt(s, 0), dz = arcAt(s, 1);
  return [y - dy + 0.004 * ss(2.90, WS.tx + 0.10, s) + 0.012 * ss(3.82, 3.91, s), z + dz + 0.010 * ss(2.58, WS.tx + 0.10, s)];
};
const CORNER = GHO.rear.cut.filter((p) => p[0] < 1.80 && p[1] > 1.88).reverse();                          // the rear door's rounded top corner
const section = (() => {
  const memo = new Map();
  return (s) => {
    let r = memo.get(s); if (r) return r;      // (by the exact number: rounded, the answer depended on who had asked first)
    const b = ss(2.85, 3.20, s), k = ss(1.74, 1.575, s), cut = s > 1.79 ? (s <= RL[0] ? polyAt(RAIL, s) : RL[1] - 0.65 * (s - RL[0])) : polyAt(CORNER, Math.max(1.576, s));
    const ys = cut + 0.004 + 0.010 * b + 0.002 * k, yk = ys + lerp(0.015, 0.030, b) + 0.045 * k; let zE = 0, ye = 0, w;
    if (s > 1.76) { [ye, zE] = upperEnd(s); w = skinY(yk, s) - zE; }
    else { // round the corner the shoulder follows the door's round and rolls in further
      w = lerp(skinY(yk) - ZE, WB, k); zE = skinY(yk) - w; const R = RC - w, a = Math.max(0, backX(yk) + RC - s), z = a < R * HB ? zE - R * (1 - Math.cos(a / R)) : zE - R - (a - R * HB); ye = roofTop(s, Math.max(0, z));
    }
    memo.set(s, r = { ys, yk, ye, zE, w }); return r;
  };
})();
const wallAt = (s, t) => {                                     // height, side plane, back plane and corner radius at (s, t)
  const q = section(s), u = (t - q.ys) / LS; if (u <= 0) return [t, skinY(t, s), backX(t), RC];
  const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u, w = Math.min(WB, q.w);
  return [a * q.ys + b * q.yk + c * q.ye, a * skinY(q.ys, s) + b * skinY(q.yk, s) + c * q.zE, a * backX(q.ys) + b * backX(q.yk) + c * (backX(q.yk) + w), RC - w * c];
};
export function shell(s, t) {
  const [y, zs, xb, R] = wallAt(s, t), xc = xb + R; if (s >= xc) return [s, y, zs];
  const a = xc - s, f = a / R; return f < HB ? [xc - R * Math.sin(f), y, zs - R * (1 - Math.cos(f))] : [xb, y, zs - R - (a - R * HB)];
}
/** s of the point z across the flat back at t */
const backS = (z, t) => { let s = 1.40; for (let i = 0; i < 4; i++) { const [, zs, xb, R] = wallAt(s, t); s = xb + R - R * HB - (zs - R) + z; } return s; };
export const topT = (s) => section(s).ys + LS;

/** Sheet metal cut out of the surface P along a flat outline in (s, t), every edge rolled in and flanged (relief, wrapped onto P). */
function sheet(...a) { return made('body-cab.sheet', sheetNow, a); }
function sheetNow(outline, P, { holes = [], skirt = 0.022, h = 0.0015, ...o } = {}) {
  const g = relief(outline, holes, () => 0, { cell: 0.018, roll: 0.0050, step: 0.018, ...o, skirt: typeof skirt === 'function' ? (x, y) => -skirt(x, y) : -skirt });
  return wrapOn(g, P, h);
}
/** Cuts the triangles that face the ground at the panel's lower edge out of g and returns them as a piece of their own: they lie in the shade and get a dark material (painted, they mirrored the sunlit ground as a golden line). */
function cutUnder(g, y1) {
  const p = g.attributes.position, n = g.attributes.normal, I = g.index.array, keep = [], cut = []; for (let t = 0; t < I.length; t += 3) { let low = true, ny = 0; for (let k = 0; k < 3; k++) { low &&= p.getY(I[t + k]) < y1; ny += n.getY(I[t + k]); } (low && ny < -1.8 ? cut : keep).push(I[t], I[t + 1], I[t + 2]); }
  const ids = new Map(), P = [], N = [], idx = cut.map((i) => { let j = ids.get(i); if (j === undefined) { ids.set(i, j = P.length / 3); P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); } return j; }), o = new THREE.BufferGeometry();
  g.setIndex(keep); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); o.setIndex(idx); return o;
}
/** Moulding: a profile [[across, out], ...] swept along a path; at(i) gives [point, across, out] in 3D. Ends capped. */
export function sweep(n, at, prof, m, name) {
  const pos = [], idx = [], k = prof.length, F = Array.from({ length: n }, (_, i) => at(i));
  for (const [p, a, o] of F) for (const [u, v] of prof) pos.push(p[0] + a[0] * u + o[0] * v, p[1] + a[1] * u + o[1] * v, p[2] + a[2] * u + o[2] * v);
  const V = (q) => new THREE.Vector3(...q), h = n >> 1, T = V(F[h][0]).sub(V(F[h - 1][0])), fl = T.cross(V(F[h][1])).dot(V(F[h][2])) * (prof[k - 1][0] - prof[0][0]) > 0;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = a + k; if (fl) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true;
  for (const [i, i2] of [[0, 1], [n - 1, n - 2]]) {
    const R = F[i], dir = V(R[0]).sub(V(F[i2][0])), q = [];
    const tri = THREE.ShapeUtils.triangulateShape(prof.map(([u, v]) => new THREE.Vector2(u, v)), []);
    const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pos.slice(i * k * 3, (i + 1) * k * 3), 3));
    for (const [x, y, z] of tri) { const A = V(pos.slice((i * k + x) * 3, (i * k + x) * 3 + 3)), B = V(pos.slice((i * k + y) * 3, (i * k + y) * 3 + 3)), C = V(pos.slice((i * k + z) * 3, (i * k + z) * 3 + 3)); if (B.sub(A).cross(C.sub(A)).dot(dir) > 0) q.push(x, y, z); else q.push(x, z, y); }
    c.setIndex(q); c.computeVertexNormals(); const e = new THREE.Mesh(c, m); e.name = name + 'End'; o.add(e);
  }
  return o;
}

export function buildCab(root) {
  const out = { doors: {}, mirrors: {}, lamps: { roof: [] }, glassClips: [] };
  const paint = TM.paintOut(), ditchMat = outdoors(TM.texBlackDS());
  const W = D.cabHalfW, Yp = D.beltY, ct = Math.cos(D.tumble);
  const ws = D.windshield, yR = 1.960;                    // top of the doors at the B-pillar
  const FX = D.frontDoor[1], BX = D.frontDoor[0], RX = D.rearDoor[1], CX = D.rearDoor[0], QX = CX - 0.004;   // 4 mm shut lines
  const blk = outdoors(TM.gloss()), jambMat = TM.satinBlack(), blkSatin = outdoors(TM.trim()), sailMat = outdoors(Object.assign(new THREE.MeshStandardMaterial({ color: 0x191a1c, roughness: 0.66 }), { name: 'mirrorPlastic' }));

  // ------------------------------------------------------------- body sides
  // One cross-section (dims.skinY) for fender → doors → quarter: tumblehome above
  // the shoulder crease (yS, at handle height), lower crease (yL), tuck to the rocker.
  // Above the belt the paint runs on parallel to the glass, 15 mm outside it (dims.skinY); glass, mouldings and
  // B-pillar panels lie in ONE greenhouse plane (dims.ghZ) leaned in by D.tumble about the belt.
  // Door handles (9458, 7811, 6810): a boxy strap 27 cm long over a black cup that shows above and below its middle.
  const handleY = 1.264, handleAt = { front: BX + 0.206, rear: CX + 0.198 };
  const cup = (hx, d = 0) => fillet([[-0.061 - d, -0.0475 - d], [0.061 + d, -0.0475 - d], [0.061 + d, 0.0475 + d], [-0.061 - d, 0.0475 + d]], 0.022 + d, 7).map(([x, y]) => [hx + x, handleY + y]);
  const strap = (hx) => {                                        // slightly crowned face between two bevels, long facet at the front end
    const L = 0.134, H = 0.0225, T = 0.026, prof = [[-1, -0.04], [-1, 0.60], [-0.94, 0.72], [-0.68, 0.985], [0, 1], [0.68, 0.985], [0.94, 0.72], [1, 0.60], [1, -0.04]];
    const st = [[-L, 0.94, 0.62], [-L + 0.0015, 0.985, 0.80], [-L + 0.006, 1, 1], [L - 0.031, 1, 1], [L - 0.002, 0.95, 0.60], [L, 0.93, 0.50]], pos = [], idx = [], n = prof.length;
    for (const [x, ky, kh] of st) for (const [a, b] of prof) { const y = handleY + a * H * ky; pos.push(hx + x, y, skinY(y) + T * b * (b > 0 ? kh : 1)); }
    for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    for (const [k, f] of [[0, 1], [st.length - 1, 0]]) for (let j = 1; j < n - 1; j++) { const a = k * n; f ? idx.push(a, a + j, a + j + 1) : idx.push(a, a + j + 1, a + j); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return toCreasedNormals(g, 0.30);
  };
  // ------------------------------------------------------------------ doors
  // Every outline below comes from the two traced lines in dims.GHO: the reveal moulding round the window and the shut line.
  // paint edge | moulding, 22 mm | glass. `o` = distance outside the moulding's centre line.
  const M = GHO.W, EYE = -0.0085, belt = (x0, x1, dy, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / n; return [x, beltAt(x) + dy]; });
  const upTo = (P, x, fwd) => { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[i + 1], k = (q) => (fwd ? q[0] >= x : q[0] <= x); if (k(a)) o.push(a); if (b && k(a) !== k(b)) o.push([x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])]); } return o; };   // part of a path beyond x
  const F = GHO.front, R = GHO.rear, fm = (o) => offPath(F.mould, o), rm = (o) => offPath(R.mould, -o);
  // front window: moulding on top, belt below, B-pillar panel behind, mirror sail in front
  const sailX = (y) => F.foot + (F.tip[0] - F.foot) * (y - 1.35) / (1.640 - 1.35);   // the glass's front edge
  const toSail = (P, dx) => { const o = []; for (let i = 0; i < P.length; i++) { const f = ([x, y]) => x - sailX(y) - dx; if (f(P[i]) > 0) { const a = P[i - 1], b = P[i], t = f(a) / (f(a) - f(b)); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); break; } o.push(P[i]); } return o; };
  const winF = (o, dx, dB, yb) => { const top = toSail(upTo(fm(o), F.x - dB, true), dx); return [...belt(F.x - dB, sailX(beltAt(F.foot)) + dx, yb), ...top.reverse()]; };
  const holeF = F.hole.filter((p) => p[1] > beltAt(p[0]) + 0.012), beltO = -M;
  const door = (x0, x1, up) => [...fillet([[x1, 1.30], [x1, D.doorBotY], [x0, D.doorBotY], [x0, 1.30]], [0, 0.035, 0.035, 0], 8, false).slice(1, -1), ...up];
  const XH = F.hole[F.hole.length - 1][0], hb = beltAt(XH) + beltO;
  const frontPaint = door(BX, FX, [...belt(BX, XH - 0.012, beltO), [XH - 0.0035, hb + 0.0035], [XH, hb + 0.012], ...holeF.slice(0, -1).reverse(), ...F.cut.slice(0, -1)]);
  const winR = (o, dB) => { const P = upTo(rm(o), R.x + dB, false); return P; };
  const holeR = rm(M), rearPaint = door(CX, RX, [...R.cut.slice(0, -1).reverse(), ...holeR]);
  const cutF = offPath(F.cut, -0.007), cutR = offPath(R.cut, 0.007);           // the black inner frame stays 7 mm inside the shut line

  const RIM = [[F.foot + 0.052, 1.352], [F.foot + 0.024, 1.650]];                    // the sail's raised slanted rim that catches the light (6810 and 5683 agree)
  const defs = {
    front: {
      hinge: FX, x0: BX, x1: FX, handle: handleAt.front, clipY: beltAt(FX) - 0.004, paint: frontPaint, glass: winF(0.004, 0.012, 0.012, -0.03), open: winF(EYE, 0, 0, M - 0.0025),
      inner: [...belt(BX + 0.006, FX - 0.010, -0.030), ...cutF.slice().reverse().filter((p) => p[1] > beltAt(FX - 0.01) - 0.02 && p[0] > BX + 0.006), [BX + 0.006, cutF[0][1]]],
      panel: [[F.x + 0.0005, beltAt(F.x) + 0.0085], ...upTo(offPath(F.hole, -0.0025), F.x + 0.0005, false).reverse().map(([x, y]) => [Math.max(BX + 0.0015, x), y]), [BX + 0.0015, beltAt(BX) + 0.0085]],
      mould: [toSail(upTo(F.mould, F.x - 0.003, true), 0.010), belt(BX + 0.0005, RIM[0][0], 0)], out: [1, -1],
    },
    rear: {
      hinge: RX, x0: CX, x1: RX, handle: handleAt.rear, clipY: D.beltF - 0.004, paint: rearPaint, glass: winR(0.004, 0.012), open: winR(EYE, 0),
      inner: [...belt(CX + 0.007, RX - 0.006, -0.030), [RX - 0.006, cutR[0][1]], ...cutR.slice(1).filter((p) => p[1] > beltAt(CX) - 0.02)],
      panel: [[R.x - 0.0005, beltAt(R.x) + 0.0085], ...upTo(rm(M - 0.0025), R.x - 0.0005, true).filter((p) => p[1] > 1.8).reverse().map(([x, y]) => [Math.min(RX - 0.0015, x), y]), [RX - 0.0015, beltAt(RX) + 0.0085]],
      mould: [[[R.x + 0.003, polyAt(R.mould.slice(0, 3), R.x)], ...R.mould.filter((p, i) => p[0] < R.x || i > 40)]], out: [-1],
    },
  };
  // the moulding's section: a flat satin strip, flush with the paint, with sharp edges, falling away to the glass (7811, 6810, 5683); 2 cm high along the belt, 13 mm
  // round the rest. It lies over the paint's rounded edge: a gap there read as a black line under the strip, and a bevel of its own as a dotted light one
  const PO = (skinY(1.7) - ghZ(1.7)) * ct, PROF = [[-0.0044, PO - 0.0004], [-0.0014, PO + 0.0005], [0.0138, PO + 0.0005], [0.0150, PO + 0.0001], [0.0156, PO - 0.0010], [0.0159, PO - 0.0110], [0.0162, -0.0040]].map(([e, z]) => [M - 0.0006 - e, z]);
  const plane = (hx) => (pts) => pts.map(([X, Y]) => [X - hx, (Y - Yp) / ct]);
  const dip = (Y, X = 2) => { const y = Yp + Y * ct; return (skinY(y, X) - ghZ(y) - (skinY(1.7) - ghZ(1.7))) * ct; };   // below the belt the door skin leaves the glass's plane: what lies on it follows (front window's dropped sill)
  const mould = (L, hx, sg, name) => { const P = plane(hx)(L), N = offPath(P, sg); return sweep(P.length, (i) => { const w = lerp(1.20, 0.84, ss(0.015, 0.110, L[i][1] - beltAt(L[i][0]))), a = [N[i][0] - P[i][0], N[i][1] - P[i][1]], o = (M - 0.0006) * (1 - w), z = dip(P[i][1], L[i][0]); return [[P[i][0] + a[0] * o, P[i][1] + a[1] * o, z], [a[0] * w, a[1] * w, (dip(P[i][1] + a[1] * 0.017, L[i][0]) - z) / 0.0142], [0, 0, 1]]; }, PROF, blkSatin, name); };      // w: width, its outer edge staying where it is
  const geo = {};                                               // left and right doors share their sheet metal
  // rows of points on the ridge and on the facet's upper line with its cove, so the paint breaks cleanly along them
  const yL = SIDE.yL, bw = BAND.w, tB = BAND.t, cv = BAND.cove, CREASE = [CR.rows, [yL - bw, yL, yL + bw], [tB - 0.005, tB, tB + cv * 0.33, tB + cv * 0.66, tB + cv]], onCrease = (t) => (t > CR.rows[0] - 0.008 && t < CR.rows[5] + 0.008) || Math.abs(t - yL) < 0.018 || Math.abs(t - tB - cv / 2) < 0.024;
  for (const k of ['front', 'rear']) { const d = defs[k], hx = d.handle; geo[k] = sheet(d.paint, (x, t) => { const y = bandY(x, t); return [x, y, skinY(y, x)]; }, { holes: [cup(hx)], holeSkirt: -0.024, rows: CREASE, fine: (x, t) => onCrease(t) || Math.abs(t - SIDE.yS) < 0.012 }); geo[k + 'Under'] = cutUnder(geo[k], D.doorBotY + 0.006); geo[k + 'Strap'] = strap(hx); geo[k + 'Cup'] = wrapOn(relief(cup(hx, 0.004), [], () => -0.0235, { cell: 0.02, roll: 0.001, skirt: -0.026 }), (x, y) => [x, y, skinY(y)]); }

  for (const [key, side, kind] of [['fl', -1, 'front'], ['fr', 1, 'front'], ['rl', -1, 'rear'], ['rr', 1, 'rear']]) {
    const def = defs[kind], s = side, hx = def.hinge;
    const hinge = new THREE.Group(); hinge.name = 'door_' + key; hinge.position.set(hx, 0, s * W); root.add(hinge);
    const door = new THREE.Group(); if (s < 0) door.scale.z = -1; hinge.add(door); // right-side convention
    const loc = new THREE.Group(); loc.position.set(-hx, 0, -W); door.add(loc);    // world X/Y/Z inside
    const up = plane(hx);
    // painted panel: lower skin, C-pillar panel and window header in one piece, with crisp creases and a recessed handle pocket
    const skin = new THREE.Mesh(geo[kind], paint); skin.name = 'doorSkin_' + key; skin.castShadow = skin.receiveShadow = true; loc.add(skin);
    const low = new THREE.Mesh(geo[kind + 'Under'], jambMat); low.name = 'doorUnder_' + key; loc.add(low);
    const handle = new THREE.Mesh(geo[kind + 'Strap'], paint); handle.name = 'doorHandle_' + key; handle.castShadow = true; loc.add(handle);
    const well = new THREE.Mesh(geo[kind + 'Cup'], TM.satinBlack()); well.name = 'doorHandleCup_' + key; loc.add(well);
    if (kind === 'front') {
      const pad = slab(roundedRectShape(0.0145, 0.0085, 0.002), 0.004, 0.0006, TM.satinBlack(), 2); pad.name = 'doorHandleLockPad_' + key; pad.position.set(def.handle + 0.071, handleY + 0.001, skinY(handleY) + 0.0273); loc.add(pad);   // touch pad (7811, 9458)
      for (const [g, m, n] of powerStroke((x, y) => [x, y, skinY(y, x)], s < 0)) { const b = new THREE.Mesh(g, m); b.name = n; b.receiveShadow = true; loc.add(b); }
    }
    if (key === 'fl') {                                           // entry keypad under the belt trim: five marks in a row; their print can't be read in any photo (6810, 5683)
      const kp = fillet([[2.585, 1.3850], [2.688, 1.3850], [2.688, 1.4150], [2.585, 1.4150]], 0.0065, 6), at = (x, y) => [x, y, skinY(y)], kx = (i) => 2.6365 + (i - 2) * 0.0172;
      loc.add(Object.assign(new THREE.Mesh(wrapOn(relief(kp, [], () => 0.0022, { cell: 0.012, k: 2, roll: 0.0010, skirt: -0.001 }), at), blk), { name: 'doorKeypad', castShadow: true, receiveShadow: true }));
      const m = []; for (let i = 0; i < 5; i++) for (const d of [-0.0031, 0.0031]) m.push(gridOn((a, b) => { const y = 1.3972 + 0.0056 * b, x = kx(i) + d - 0.0008 + 0.0016 * a; return [x, y, skinY(y) + 0.00245]; }, 1, 1)); loc.add(Object.assign(new THREE.Mesh(mergeGeometries(m), TM.badgeSilver()), { name: 'doorKeypadMarks', receiveShadow: true }));
    }
    // in the window plane: black inner frame, reveal moulding, gloss B-pillar panel, mirror sail, flush glass
    const upper = new THREE.Group(); upper.name = 'doorUpper_' + key; upper.position.set(0, Yp, GH.z0); upper.rotation.x = -D.tumble; door.add(upper);
    const frameShape = shapeFrom(up(def.inner)); frameShape.holes.push(new THREE.Path(up(def.open).map(([x, y]) => new THREE.Vector2(x, y))));
    const frame = slab(frameShape, 0.028, 0.0003, jambMat, 1); frame.name = 'doorSurround_' + key; frame.position.z = 0.004; upper.add(frame);
    def.mould.forEach((P, i) => upper.add(mould(P, hx, def.out[i], 'windowMoulding_' + key)));
    const pp = slab(shapeFrom(up(def.panel)), 0.018, 0.0003, blk, 1); pp.name = 'bPillarPanel_' + key; pp.position.z = PO - 0.0004; upper.add(pp);
    if (kind === 'front') {                                       // matte sail: front edge parallel to the shut line, carries the mirror (2772, 6271)
      const hl = holeF.length - 1, tipI = holeF.findIndex((p) => p[0] > F.tip[0] - 0.004), edge = offPath(holeF, -0.0035).slice(tipI, hl), X1 = F.hole[F.hole.length - 1][0] - 0.0025, yb = (x) => beltAt(x) - M + 0.0025;
      const xb = RIM[0][0], ya = (x) => beltAt(x) + M + 0.0010, sl = [[sailX(1.34), ya(F.foot)], [xb, ya(xb)], [xb, yb(xb)], [X1 - 0.012, yb(X1)], [X1 - 0.004, yb(X1) + 0.003], [X1, yb(X1) + 0.012], ...edge.reverse(), [sailX(1.655), Math.min(1.655, edge[edge.length - 1][1] - 0.004)]];
      const sail = slab(shapeFrom(up(sl)), 0.020, 0.0015, sailMat, 2); sail.name = 'mirrorSail_' + key; sail.position.z = PO - 0.0002; { const g = subdivide(sail.geometry, 0.020), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + dip(p.getY(i) + sail.position.y, hx + p.getX(i))); sail.geometry = toCreasedNormals(g, 0.5); } upper.add(sail);
      const rim = plane(hx)(RIM), rl = Math.hypot(rim[1][0] - rim[0][0], rim[1][1] - rim[0][1]), nx = [(rim[1][1] - rim[0][1]) / rl, (rim[0][0] - rim[1][0]) / rl, 0];
      upper.add(sweep(12, (i) => { const t = i / 11, p = [lerp(rim[0][0], rim[1][0], t), lerp(rim[0][1], rim[1][1], t)]; return [[p[0], p[1], PO + dip(p[1], hx + p[0])], nx, [0, 0, 1]]; }, [[-0.0090, -0.002], [-0.0086, 0.0030], [-0.0072, 0.0044], [0.0060, 0.0044], [0.0074, 0.0030], [0.0082, -0.002]], blkSatin, 'mirrorSailRim_' + key));
    }
    // rounded rubber seal between the pillar panel and the rear glass (6810, 5683, 7811)
    if (kind === 'rear') { const L = plane(hx)([[R.x - 0.0062, beltAt(R.x) + 0.0105], [R.x - 0.0062, 1.9120]]); upper.add(sweep(2, (i) => [[L[i][0], L[i][1], PO], [1, 0, 0], [0, 0, 1]], [[-0.0055, -0.014], [-0.0055, -0.0040], [-0.0040, -0.0018], [-0.0015, -0.0006], [0.0015, -0.0006], [0.0040, -0.0018], [0.0055, -0.0040]], blkSatin, 'rearGlassSeal_' + key)); }
    const glassMat = outdoors(kind === 'front' ? TM.glassSide() : TM.glassPrivacy());   // rear doors: darker factory privacy glass
    const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    glassMat.clippingPlanes = [clip];
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(shapeFrom(up(def.glass)), 16), glassMat);   // outline 12 mm larger than the opening: its edges sit in the frame
    glass.name = 'doorGlass_' + key; glass.position.z = -0.005; glass.renderOrder = 3;
    const gHolder = new THREE.Group(); upper.add(gHolder); gHolder.add(glass);
    const inner = new THREE.Group(); inner.name = 'doorInner'; door.add(inner);
    const H = (1.922 - def.clipY) / ct + 0.07;   // travel takes the top edge below the lowest belt point
    const cl = [[def.x0 - hx, (def.clipY - Yp) / ct], [def.x1 - hx, (def.clipY - Yp) / ct]];
    out.doors[key] = { hinge, door, upper, glass: gHolder, clip, inner, side: s, front: kind === 'front', len: def.x1 - def.x0, x0: def.x0, x1: def.x1, handle, H };
    out.glassClips.push({ upper, clip, line: cl });
  }

  // inner trim of the mirror sail (doorpanel.js): from the glass's front edge to the shut line, in window-plane coordinates
  { const e = offPath(F.cut, -0.014).filter((p) => p[1] > 1.45 && p[0] > F.tip[0] - 0.02).reverse(), pts = plane(FX)([[sailX(1.306) - 0.004, 1.306], [FX - 0.014, 1.306], ...e, [sailX(1.66) - 0.004, Math.min(1.66, e[e.length - 1][1] - 0.012)]]); out.doors.fl.sailPts = out.doors.fr.sailPts = pts; }

  // ------------------------------------------------------------ fixed body
  // Everything painted round the doors is one sheet: A-pillar with its foot on the fender, roof rail, C-pillar, rear corner
  // and the outer 13 cm of the cab's back (its edge runs under the rear glass and on over the corner to the roof ditch, 6810).
  const seamZ = (t) => { const [, zs] = wallAt(1.40, t); return zs - 0.135; };
  const tTop = topT(1.40), gap = 0.004, cutLine = [...offPath(R.cut, -gap).reverse(), ...offPath(F.cut, gap)];     // from the rear door's belt, over both doors, to the front door's belt
  const XT = 3.944;                                              // tip of the A-pillar's foot: at the glass's corner, 4 mm short of the hood (9458, 1957, 9575)
  const sideOutline = [
    [QX, D.doorBotY], ...cutLine, [FX + gap, 1.392], [XT, 1.392],
    ...Array.from({ length: 120 }, (_, i) => { const x = XT - (XT - 1.58) * i / 119; return [x, topT(x)]; }),
    ...Array.from({ length: 12 }, (_, i) => { const x = 1.57 + (backS(seamZ(tTop), tTop) - 1.57) * i / 11; return [x, topT(x)]; }),
    ...Array.from({ length: 24 }, (_, i) => { const t = tTop + (D.doorBotY - tTop) * (i + 1) / 24; return [backS(seamZ(t), t), t]; }),
  ];
  const nearCut = (x, y) => y < section(x).ys + 0.03 && x > 1.55 && x < FX + 0.02;
  const inset = (s, t) => (s > FX - 0.01 ? 0.0015 * ss(fenderTopY(s) - fenderR(s) + 0.002, fenderTopY(s) - fenderR(s) - 0.010, t) : 0);     // the pillar's foot slips under the fender's shoulder
  // Its mesh is laid out along the door's upper edge, not level: every line of the pillar's section then runs along a row of points (across the rows it broke up into small steps).
  const TA = 1.30, T0 = 2.00, tOf = (s, q) => { const y = section(s).ys; return q <= TA ? q : q >= T0 ? y + q - T0 : TA + (q - TA) * (y - TA) / (T0 - TA); }, qOf = ([s, t]) => { const y = section(s).ys; return [s, t <= TA ? t : t >= y ? T0 + t - y : TA + (t - TA) * (T0 - TA) / (y - TA)]; };
  const cabGeo = sheet(sideOutline.map(qOf), (s, q) => { const t = tOf(s, q), p = shell(s, t); p[2] -= inset(s, t); return p; }, {
    skirt: (x, q) => { const y = tOf(x, q); return nearCut(x, y) ? 0.034 : y > section(x).ys + 0.06 ? 0.012 : 0.020; }, h: 0.0015, step: 0.007, tuck: 0.0005,
    fine: (x, q) => { const y = tOf(x, q); return (x > 1.385 && x < 1.60) || y > section(x).ys - 0.02 || onCrease(y) || Math.abs(y - SIDE.yS) < 0.012; }, rows: CREASE,
  });
  const lipPath = (P, sg) => { const L = dense(P, 0.03), N = offPath(L, sg); return sweep(L.length, (i) => { const [x, y] = L[i], q = shell(x, y), f = frameAt(shell, x, y, 0.002); return [q, [f[0].x * (N[i][0] - x) + f[1].x * (N[i][1] - y), f[0].y * (N[i][0] - x) + f[1].y * (N[i][1] - y), f[0].z * (N[i][0] - x) + f[1].z * (N[i][1] - y)], [f[2].x, f[2].y, f[2].z]]; }, [[0.008, -0.052], [0.008, -0.030], [-0.005, -0.0285], [-0.0110, -0.0315], [-0.0135, -0.0380], [-0.0110, -0.0450], [-0.0040, -0.0500]], jambMat, 'openingSealTop'); };
  const cabUnder = cutUnder(cabGeo, D.doorBotY + 0.006);
  for (const s of [1, -1]) {
    const side = new THREE.Group(); side.name = 'cabSide_' + (s > 0 ? 'R' : 'L'); if (s < 0) side.scale.z = -1; root.add(side);
    const shellM = new THREE.Mesh(cabGeo, paint); shellM.name = 'cabShell'; shellM.castShadow = shellM.receiveShadow = true; side.add(shellM); side.add(Object.assign(new THREE.Mesh(cabUnder, jambMat), { name: 'cabShellUnder' }));
    // dark jambs behind each shut line (the gaps read as thin dark lines, never see-through)
    // (strips 3 cm behind the skin, so they lean and round in with it)
    for (const [x, y1] of [[D.bPillarX, D.beltF + 0.01], [D.fenderRearX - 0.002, 1.46], [CX - 0.002, 1.42]]) { const L = Array.from({ length: 80 }, (_, i) => [x, D.doorBotY + 0.012 + (y1 - D.doorBotY - 0.012) * i / 79]); side.add(sweep(L.length, (i) => { const [a, y] = L[i], f = frameAt(shell, a, y, 0.002); return [shell(a, y), [f[0].x, f[0].y, f[0].z], [f[2].x, f[2].y, f[2].z]]; }, [[0.015, -0.050], [0.015, -0.031], [-0.015, -0.031], [-0.015, -0.050]], jambMat, 'jamb')); }
    side.add(lipPath(offPath(F.cut, gap / 2), 1), lipPath(offPath(R.cut, -gap / 2), -1));
    const gh = new THREE.Group(); gh.position.set(0, Yp, W + GH.z0); gh.rotation.x = -D.tumble; side.add(gh);
    const bj = new THREE.Mesh(new THREE.BoxGeometry(0.03, (yR + 0.004 - D.beltF) / ct, 0.02), jambMat); bj.name = 'jambB';
    bj.position.set(D.bPillarX, ((D.beltF + yR + 0.004) / 2 - Yp) / ct, -0.040); gh.add(bj);
    // rocker under the doors (tucked in under the tuck-under)
    const rocker = slab(shapeFrom([[D.cabBackX + 0.035, D.rockerY + 0.015], [D.fenderRearX - 0.015, D.rockerY + 0.015], [D.fenderRearX - 0.015, D.doorBotY - 0.005], [D.cabBackX + 0.035, D.doorBotY - 0.005]]), 0.07, 0.015, jambMat);   // black, as under the doors in 0230 and 5484: painted, its bevel drew a golden line. Outline inset by the bevel
    rocker.name = 'rocker'; rocker.position.z = skinY(D.doorBotY) - 0.024; side.add(rocker);
  }

  // ------------------------------------------------------------- windshield
  const wsPoint = glassPoint, jV = (u) => jointV(2 * u - 1);
  const windshield = new THREE.Mesh(patch((u, v) => wsPoint(u, v * jV(u)), 48, 14, { flip: true }), outdoors(TM.glassFront()));
  windshield.renderOrder = 2;
  root.add(windshield);
  out.windshield = windshield; out.wsPoint = wsPoint;
  // edges: a slim dull black strip from the glass onto the pillars, the 5 mm joint to the painted roof, and the glass's black border
  {
    const gN = (u, v) => { const e = 0.01, a = wsPoint(u - e, v), b = wsPoint(u + e, v), c = wsPoint(u, v - e), d = wsPoint(u, v + e); const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2])).normalize(); return n.x < 0 ? n.negate() : n; };
    const PR = [[0.0085, -0.007], [0.0080, 0.0014], [0.0068, 0.0022], [-0.0050, 0.0018], [-0.0068, 0.0010], [-0.0074, -0.001]];
    for (const s of [1, -1]) root.add(sweep(33, (i) => { const v = -0.015 + 1.013 * i / 32, u = s > 0 ? 1 : 0, n = gN(u, v); return [wsPoint(u, v), [0, 0, s], [n.x, n.y, 0]]; }, PR, jambMat, 'windshieldMoulding'));
    const J = Array.from({ length: 121 }, (_, i) => i / 120), up = new THREE.Vector3(WS.tx - WS.bx, WS.ty - WS.by, 0).normalize();
    root.add(sweep(J.length, (i) => { const u = J[i], n = gN(u, jV(u)); return [wsPoint(u, jV(u)), [up.x, up.y, 0], [n.x, n.y, 0]]; }, [[0.0056, -0.004], [0.0054, 0.0002], [0.0040, 0.0009], [-0.0022, 0.0009], [-0.0036, 0.0002], [-0.0038, -0.004]], jambMat, 'roofGlassJoint'));
    const frit = Object.assign(new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.5, side: THREE.DoubleSide }), { name: 'glassFrit' }), w = 0.030;
    const back = (u, v, d = 0.0047) => paneAt(u, v, d), put = (g) => root.add(Object.assign(new THREE.Mesh(g, frit), { name: 'glassFrit' }));
    for (const s of [1, -1]) put(patch((a, b) => { const v = a, d = w / (2 * (ws.bw + (ws.tw - ws.bw) * v)); return back(s > 0 ? 1 - d * b : d * b, v); }, 30, 1));
    // along the top: from the joint down to the headliner's edge, the same curve, a little beyond it round the corners; the dots below it are in overhead.js
    { const T = [...Array.from({ length: 23 }, (_, i) => i / 22 * RIM_T), ...Array.from({ length: 10 }, (_, i) => RIM_T + (i + 1) / 10 * (1 - RIM_T))], A = [...T.slice(1).reverse().map((t) => -t), ...T], pos = [], idx = [];
      A.forEach((t, i) => { const [z, v] = rimOff(Math.abs(t), rimBlack(Math.abs(t))), sg = Math.sign(t) || 1, u = 0.5 + sg * Math.min(0.5, z / (2 * glassPoint(1, v)[2]) + 0.034 * ss(RIM_T, 1, Math.abs(t))); pos.push(...back(u, jV(u) + 0.006), ...back(0.5 + sg * z / (2 * glassPoint(1, v)[2]), v)); if (i) { const b = 2 * i; idx.push(b - 2, b - 1, b, b, b - 1, b + 1); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); put(g); }
    // behind the camera and the sensors, with the Ford oval on it (2772, 9575; its lower edge at the same height as from inside in 0111, 5490 and 7874)
    { const R = [], C = fillet([[-PATCH.solid(0.816), 0.816], [-PATCH.solid(0.7425), 0.7425], [-0.112, PATCH.v0], [0.112, PATCH.v0], [PATCH.solid(0.7425), 0.7425], [PATCH.solid(0.816), 0.816]].map(([z, v]) => [z, v * 0.92]), [0, 0.03, 0.02, 0.02, 0.03, 0], 5).map(([z, v]) => [z, v / 0.92]), n = C.length;
      for (let i = 0; i < n >> 1; i++) { const [a, b] = [C[i], C[n - 1 - i]]; R.push(Array.from({ length: 9 }, (_, k) => { return back(0.5 + lerp(a[0], b[0], k / 8) / (2 * glassPoint(1, a[1])[2]), a[1]); })); }
      const g = patch((a, b) => { const f = b * (R.length - 1), r = Math.min(R.length - 2, Math.floor(f)); return R[r][Math.round(a * 8)].map((x, k) => lerp(x, R[r + 1][Math.round(a * 8)][k], f - r)); }, 8, R.length - 1); put(g); }
    // Ford's oval, printed on the black: 115 × 45 mm, a centimetre below the joint, one thin ring, the lettering well inside it (2772; 9575 has it at the same distance from joint and camera window)
    const OV = [0.0575, 0.0225], mark = new THREE.Mesh(gridOn((a, b) => { const v = 0.802 - OV[1] * (1 - 2 * b) / 0.92; return back(0.5 + OV[0] * (1 - 2 * a) / (2 * glassPoint(1, v)[2]), v, 0.0042); }, 8, 4), decalMat('glassFordOval', 512, 200, (g, W, H) => { g.strokeStyle = '#aeb4b6'; g.lineWidth = LINE.w * W / 2 * 1.5; g.beginPath(); g.ellipse(W / 2, H / 2, (LINE.a - LINE.w) * W / 2, (LINE.b - LINE.w / 2) * W / 2, 0, 0, 7); g.stroke(); drawFordScript(g, W, H, '#aeb4b6'); }, { metal: 0, rough: 0.6 })); { const uv = mark.geometry.attributes.uv; for (let j = 0, k = 0; j <= 4; j++) for (let i = 0; i <= 8; i++, k++) uv.setXY(k, i / 8, j / 4); } mark.name = 'glassFordOval'; root.add(mark);
    // the window left clear for the camera below it: a wedge that widens downward, the lens's round shade in its lower edge, the grey funnel of the camera behind it (2772, 9575)
    { const S = shapeFrom([[0.010, 0.772], [-0.013, 0.772], [-0.040, 0.730], ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; return [-0.004 - 0.019 * Math.cos(a), 0.730 + 0.013 * Math.sin(a)]; }), [0.026, 0.730]].map(([z, v]) => [-z, v * 0.92])), g = subdivide(new THREE.ShapeGeometry(S), 0.03), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = P.getY(i) / 0.92; P.setXYZ(i, ...back(0.5 - P.getX(i) / (2 * glassPoint(1, v)[2]), v, 0.0043)); } g.computeVertexNormals(); root.add(Object.assign(new THREE.Mesh(g, TM.decalGrey()), { name: 'glassCameraWindow' })); }
  }
  // ------------------------------------------------------------------- roof
  // panel between the two ditches; behind, it carries on over the rear edge down to the rear window
  const hdrT = 1.895, half = (t) => seamZ(t) + 0.004;
  const onBack = (z, t) => shell(backS(Math.abs(z), t), t);
  const header = new THREE.Mesh(gridOn((a, b) => { const t = hdrT - 0.02 + (tTop - hdrT + 0.02) * b, z = (2 * a - 1) * half(t), p = onBack(z, t); return [p[0], p[1], Math.sign(z) * Math.abs(p[2])]; }, 48, 26), paint);
  header.name = 'roofRearEdge'; header.castShadow = header.receiveShadow = true; root.add(header);
  // Panel edge E: the painted shell's upper edge from the windshield back along the ditch, round the corner ("horn", its rearmost point) and
  // across the header. Side part: z(x). Back part: x(z). So the grid never folds; at the back the panel takes over the header's height and slope.
  const DITCH = 0.0080, E = []; { const sB = backS(0, tTop), n = 220; for (let i = 0; i <= n; i++) { const v = WS.tx - 1e-4 + (sB - WS.tx) * i / n, t = topT(v), p = shell(v, t), q = shell(v, t - 0.010), [, , N] = frameAt(shell, v, t - 0.004, 0.002), l = Math.hypot(N.x, N.z) || 1, d = v > 1.60 ? DITCH * ss(1.630, 1.720, v) : 0, h = Math.hypot(p[0] - q[0], p[2] - q[2]), ex = (p[0] - q[0]) / h, ez = (p[2] - q[2]) / h, w = 1 - ss(1.605, 1.680, v); E.push({ x: p[0] - N.x / l * d, z: p[2] - N.z / l * d, w, dy: w * (p[1] - roofTop(p[0], p[2])), m: w * ((p[1] - q[1]) / h - (roofTop(p[0] + ex * 0.01, p[2] + ez * 0.01) - roofTop(p[0], p[2])) / 0.01) }); } }
  const horn = E.reduce((b, e, i) => (e.z > 0.3 && e.x < E[b].x ? i : b), 0), at1 = (L, k, v, o) => { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; if ((a[k] - v) * (b[k] - v) <= 0 && a[k] !== b[k]) return a[o] + (b[o] - a[o]) * (v - a[k]) / (b[k] - a[k]); } return Math.abs(L[0][k] - v) < Math.abs(L[L.length - 1][k] - v) ? L[0][o] : L[L.length - 1][o]; };
  const sideE = E.slice(0, horn + 1), backE = E.slice(horn), zSide = (x) => at1(sideE, 'x', x, 'z'), rearOf = new Map(), xRear = (q) => { const k = Math.abs(q); let x = rearOf.get(k); if (x !== undefined) return x; x = 1.62; for (let i = 0; i < 12; i++) x = at1(backE, 'z', k * zSide(x), 'x'); rearOf.set(k, x); return x; };      // the grids ask for the same lines over and over
  const HR = 0.13, nearE = E.filter((e) => e.x < 1.90), blendY = (x, z) => { if (x > 1.85) return 0; const az = Math.abs(z); let bd = 9, S = 0, dy = 0, m = 0; for (const e of nearE) { const d = (e.x - x) ** 2 + (e.z - az) ** 2, w = (d + 2e-6) ** -1.5; if (d < bd) bd = d; S += w; dy += w * e.dy; m += w * e.m; } const u = Math.sqrt(bd) / HR; return u >= 1 ? 0 : ((1 + 2 * u) * (1 - u) ** 2 * dy + u * (1 - u) ** 2 * HR * m) / S; };
  // In front the panel bends over and runs on in the glass's own surface down to the black joint: on every column q a stretch of roof, a soft bend (L1 behind
  // the corner where roof and glass plane would meet, L2 below it, ending above the joint's highest place so that its S-shaped steps leave no ripple in the bend; none at the pillars, whose edge already is an arc) and the painted front of the glass plane.
  const bends = new Map(), bendAt = (q) => {
    let r = bends.get(q); if (r) return r; const u = 0.5 + q / 2, f = 1 - Math.abs(q) ** 8, V = (p) => new THREE.Vector3(...p);
    let lo = 0.80, hi = 1; for (let i = 0; i < 30; i++) { const v = (lo + hi) / 2, p = glassPoint(u, v); if (p[1] > roofTop(p[0], p[2])) hi = v; else lo = v; }
    const v1 = Math.abs(q) > 0.9999 ? 1 : (lo + hi) / 2, C = V(glassPoint(u, v1)), zT = q * zSide(WS.tx - 1e-3), z0 = (x) => (x < WS.tx - 1e-3 ? q * zSide(x) : zT + (C.z - zT) * Math.min(1, (x - WS.tx + 1e-3) / Math.max(0.004, C.x - WS.tx))), x0 = C.x - 0.130 * f - 0.004, top = (x) => { const z = z0(x); return V([x, roofTop(x, z) + blendY(x, z), z]); }, A = top(x0), a2 = v1 - (0.100 * f + 0.004) / 0.86 - 0.870, v2 = 0.870 + 0.5 * (a2 + Math.sqrt(a2 * a2 + 0.0004)), B = V(glassPoint(u, v2));
    const tA = top(x0 + 0.010).sub(top(x0 - 0.010)).normalize(), tB = V(glassPoint(u, v2 + 0.002)).sub(B).normalize(); r = { x0, z0, A, B, v2, vJ: jointV(q) + 0.004, u, P: [A, A.clone().addScaledVector(tA, A.distanceTo(C) / 2), C, B.clone().addScaledVector(tB, B.distanceTo(C) / 2), B] }; bends.set(q, r); return r;
  };
  const A1 = 0.72, A2 = 0.92, panelAt = (a, b, drop = 0) => {
    const q = 2 * b - 1, F = bendAt(q), x0 = xRear(q);
    if (a <= A1) { const x = x0 + (F.x0 - x0) * (a / A1) ** 1.35, z = F.z0(x); return [x, roofTop(x, z) + blendY(x, z) - drop, z]; }
    if (a <= A2) { const t = (a - A1) / (A2 - A1), u = 1 - t, w = [u ** 4, 4 * u ** 3 * t, 6 * u * u * t * t, 4 * u * t ** 3, t ** 4], p = [0, 0, 0]; F.P.forEach((v, i) => { p[0] += v.x * w[i]; p[1] += v.y * w[i]; p[2] += v.z * w[i]; }); p[1] -= drop; return p; }
    const t = (a - A2) / (1 - A2), p = glassPoint(F.u, F.v2 + (F.vJ - F.v2) * t); p[1] -= drop; return p;
  };
  /** Height of the finished roof skin at (x, z), front bend included: what stands on it asks here. */
  const roofAt = (x, z) => { let q = z / WS.tw; for (let k = 0; k < 4; k++) { let lo = 0, hi = 1; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (panelAt(m, 0.5 + q / 2)[0] < x) lo = m; else hi = m; } const p = panelAt(lo, 0.5 + q / 2); if (Math.abs(p[2] - z) < 1e-4) return p[1]; q += (z - p[2]) / WS.tw; } return panelAt(0.5, 0.5)[1]; };
  out.roofAt = roofAt;
  // a flange under the joint at the back, from the shell's edge 2 cm in under the panel: nothing shows through between the two
  { const sB = backS(0, tTop); for (const s of [1, -1]) { const u = new THREE.Mesh(gridOn((a, b1) => { const b = s > 0 ? 1 - b1 : b1, v = 1.690 + (sB - 0.004 - 1.690) * a, t = topT(v), k = 0.032 * b - 0.012, p = shell(v, t), q = shell(v, t - 0.010); if (k <= 0) { const r = shell(v, t + k), n = frameAt(shell, v, t + Math.min(k, -0.004), 0.002)[2]; return [r[0] - n.x * 0.0022, r[1] - n.y * 0.0022, s * (r[2] - n.z * 0.0022)]; } const h = Math.hypot(p[0] - q[0], p[2] - q[2]) || 1, x = p[0] + (p[0] - q[0]) / h * k, z = Math.max(0, p[2] + (p[2] - q[2]) / h * k); return [x, Math.min(p[1] + 0.3 * k, roofTop(x, z) + blendY(x, z)) - 0.0028, s * z]; }, 90, 12), paint); u.name = 'roofRearEdgeUnder'; root.add(u); } }
  const roof = new THREE.Mesh(gridOn((a, b) => panelAt(1 - a, b), 100, 64), paint);
  roof.name = 'roofPanel'; roof.castShadow = roof.receiveShadow = true; root.add(roof);
  for (const s of [1, -1]) {                                     // the ditch itself: black, 9 mm down
    const sA = 1.612, f = new THREE.Mesh(gridOn((a, b1) => { const b = s > 0 ? b1 : 1 - b1, v = sA + (WS.tx - sA) * a ** 1.6, t = topT(v), p = shell(v, t), [, T, N] = frameAt(shell, v, t - 0.004, 0.002), w = -0.006 + (DITCH + 0.018) * b, x = p[0] + T.x * w - N.x * 0.009, z = p[2] + T.z * w - N.z * 0.009; return [x, Math.min(p[1] + T.y * w - N.y * 0.009, roofTop(x, z) + blendY(x, z) - 0.007), s * z]; }, 90, 6), ditchMat); f.name = 'roofDitch'; root.add(f);
    const lip = new THREE.Mesh(gridOn((a, b) => panelAt(a, s > 0 ? 1 : 0, 0.012 * b), 100, 1), ditchMat); lip.name = 'roofDitchLip'; root.add(lip);      // dark: painted, this narrow wall drew a dashed line of its own along the roof
  }
  // five clearance lamps on the roof's front edge, three close together in the middle and two far out: clear stepped domes on a low black foot (9575, 2772)
  { const lathe = (P) => new THREE.LatheGeometry(P.map(([r, h]) => new THREE.Vector2(r, h)), 28), foot = lathe([[0.0325, -0.010], [0.0325, 0.0035], [0.0312, 0.0050], [0, 0.0050]]), dome = lathe([[0.0302, 0.0040], [0.0300, 0.0115], [0.0288, 0.0135], [0.0240, 0.0148], [0.0228, 0.0165], [0.0220, 0.0235], [0.0196, 0.0290], [0.0145, 0.0325], [0.0070, 0.0342], [0, 0.0345]]), pos = [], uv = [], idx = [], up = new THREE.Vector3(0, 1, 0);
    for (const z of [-0.500, -0.180, 0, 0.180, 0.500]) {
      const x = Math.abs(z) > 0.3 ? 3.18 : 3.26, y = roofAt(x, z), n = new THREE.Vector3(-(roofAt(x + 0.01, z) - roofAt(x - 0.01, z)) / 0.02, 1, -(roofAt(x, z + 0.01) - roofAt(x, z - 0.01)) / 0.02).normalize(), q = new THREE.Quaternion().setFromUnitVectors(up, n);
      const base = new THREE.Mesh(foot, TM.texBlack()), lens = new THREE.Mesh(dome, null); base.name = 'roofLampFoot'; lens.name = 'roofLampLens'; for (const m of [base, lens]) { m.position.set(x, y, z); m.quaternion.copy(q); m.castShadow = true; root.add(m); } out.lamps.roof.push(lens);
      const b0 = pos.length / 3, N = 8; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const px = x - 0.15 + 0.19 * i / N, pz = z - 0.115 + 0.23 * j / N; pos.push(px, roofAt(px, pz) + 0.0025, pz); uv.push(0.5 + (px - x) / 0.30, j / N); if (i < N && j < N) { const a = b0 + j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } }
    }
    const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = c.getContext('2d'), r = g2.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [t, v] of [[0, 1], [0.2, 0.72], [0.45, 0.30], [0.75, 0.07], [1, 0]]) r.addColorStop(t, `rgba(255,255,255,${v})`); g2.fillStyle = '#000'; g2.fillRect(0, 0, 64, 64); g2.fillStyle = r; g2.fillRect(0, 0, 64, 64);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const glow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ name: 'roofLampSpill', map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); glow.name = 'roofLampSpill'; glow.visible = false; glow.userData.noMerge = glow.userData.noPick = true; root.add(glow); out.lamps.roofGlow = glow; }

  // antenna pod near the roof's rear edge: rising gently in front, steep behind, 3 to 4 cm high (6810). Its width is not visible there: 12 cm, inferred
  {
    const pod = gridOn((a, b) => { const x = 1.870 - 0.208 * a, w = 0.060 * (1 - 0.30 * (1 - ss(0, 0.45, a)) ** 2 - 0.10 * ss(0.8, 1, a)), z = -w * Math.cos(Math.PI * b), h = 0.038 * ss(0, 0.52, a) ** 0.8 * (1 - 0.12 * ss(0.5, 0.86, a)) * Math.sqrt(Math.max(0, 1 - ((a - 0.86) / 0.14) ** 2 * (a > 0.86 ? 1 : 0))) * Math.max(0, Math.sin(Math.PI * b)) ** 0.42; return [x, roofTop(x, z) + blendY(x, z) - 0.002 + h, z]; }, 24, 22);
    const o = new THREE.Mesh(pod, blk); o.name = 'roofAntennaPod'; o.castShadow = o.receiveShadow = true; root.add(o);
  }

  // -------------------------------------------------------- cab back + window
  // the painted sheet ends 1 cm above the glass's lower edge: behind the glass the cab is open, and the slider really opens it (what is seen from inside: rear-wall.js)
  const back = new THREE.Mesh(gridOn((a, b) => { const t = D.bedBotY + (1.4780 - D.bedBotY) * b, z = (2 * a - 1) * (seamZ(t) + 0.012), p = onBack(z, t); return [p[0] + 0.0012, p[1], Math.sign(z) * Math.abs(p[2])]; }, 24, 26), paint);
  back.name = 'cabBackWall'; back.castShadow = back.receiveShadow = true; root.add(back);
  // rear glass: nearly the full width between the C-pillars, leaning with the cab's back (6810); fixed panes either side of the slider
  const TL = Math.atan(0.142), Y0 = 1.700, rw = new THREE.Group(); rw.name = 'rearWindow'; rw.position.set(backX(Y0) - 0.0035, Y0, 0); rw.rotation.z = -TL; root.add(rw);
  // the glass is 4 mm thick and glued on: the edge round a sheet's outline P, from depth a (outside) to b
  const edgeOf = (P, a, b) => { const pos = [], idx = [], n = P.length, ccw = P.reduce((s, p, i) => s + p[0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * p[1], 0) > 0; P.forEach(([x, y]) => pos.push(x, y, a, x, y, b)); for (let i = 0; i < n; i++) { const p = 2 * i, q = 2 * ((i + 1) % n); idx.push(...(ccw ? [p, p + 1, q, q, p + 1, q + 1] : [p, q, p + 1, q, q + 1, p + 1])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const hz = (y) => seamZ(Y0 + y * Math.cos(TL)) + 0.022, yb = -0.235, yt = 0.212, pane = (x0, x1, m, r, d = 0) => { const P = fillet([[x0(yb) + d, yb + d], [x1(yb) - d, yb + d], [x1(yt) - d, yt - d], [x0(yt) + d, yt - d]], r, 6), o = new THREE.Mesh(new THREE.ShapeGeometry(shapeFrom(P)), m); o.rotation.y = -Math.PI / 2; o.userData.edge = (a, b) => edgeOf(P, a, b); return o; };
  const rframe = pane((y) => -hz(y), hz, blk, 0.035), lights = [[(y) => -hz(y), () => -0.215, 0.0180], [() => -0.225, () => 0.225, 0.0340], [() => 0.215, hz, 0.0180]]; rframe.name = 'rearGlassBorder'; rw.add(rframe);
  { const s = shapeFrom(fillet([[-hz(yb), yb], [hz(yb), yb], [hz(yt), yt], [-hz(yt), yt]], 0.035, 6)); for (const [x0, x1, d] of lights) s.holes.push(new THREE.Path(fillet([[x0(yb) + d, yb + d], [x0(yt) + d, yt - d], [x1(yt) - d, yt - d], [x1(yb) - d, yb + d]], 0.016, 5).map((p) => new THREE.Vector2(...p)))); rframe.geometry = new THREE.ShapeGeometry(s); }      // black border and two bars, open where the panes are
  out.rearPanes = []; const tint = outdoors(TM.glassPrivacy());      // the privacy glass of the rear doors
  for (const [x0, x1, r, d] of [[(y) => -hz(y), () => -0.215, [0.024, 0.006, 0.006, 0.024], 0.014], [() => -0.225, () => 0.225, 0.02, 0.030], [() => 0.215, hz, [0.006, 0.024, 0.024, 0.006], 0.014]]) {
    const p = pane(x0, x1, tint, r, d); p.name = 'rearPane'; p.position.x = -0.004; rw.add(p); out.rearPanes.push(p);
  }
  rframe.geometry = mergeGeometries([rframe.geometry, rframe.userData.edge(0, -0.0062), ...[0, 2].map((i) => out.rearPanes[i].userData.edge(0.004, 0))]); { const e = new THREE.Mesh(out.rearPanes[1].userData.edge(0, -0.004), blk); e.name = 'rearSliderEdge'; out.rearPanes[1].add(e); } for (const p of [rframe, ...out.rearPanes]) delete p.userData.edge;
  out.rearWindow = rw; out.rearBorder = rframe; out.onBack = onBack;                    // body-bed.js sets the third brake lamp into the header above the glass

  // ----------------------------------------------------------- tow mirrors
  for (const key of ['fl', 'fr']) {
    const d = out.doors[key];
    const m = buildTowMirror(key);                               // on the door's black sail, ahead of the glass
    m.mount.position.set(-0.158, 1.47, ghZ(1.47) - W + 0.0145); d.door.add(m.mount);
    out.mirrors[key] = { ...m, side: d.side };
  }
  return out;
}

export function roundedBoxGeo(w, h, d, r) {
  const shape = roundedRectShape(w, h, r);
  let g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * r * 0.6, bevelEnabled: true, bevelThickness: r * 0.6, bevelSize: r * 0.3, bevelSegments: 3 });
  g.translate(0, 0, -(d - 2 * r * 0.6) / 2);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);
  g.computeVertexNormals();
  return g;
}

/** Keep each door glass's clipping plane on its (moving, sloped) beltline. Call per frame. */
export function updateGlassClips(cab) {
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), up = new THREE.Vector3(), n = new THREE.Vector3(), nz = new THREE.Vector3();
  for (const { upper, clip, line } of cab.glassClips) {
    upper.updateWorldMatrix(true, false);
    p0.set(line[0][0], line[0][1], 0).applyMatrix4(upper.matrixWorld);
    p1.set(line[1][0], line[1][1], 0).applyMatrix4(upper.matrixWorld);
    nz.set(0, 0, 1).transformDirection(upper.matrixWorld);            // glass plane normal
    up.set(0, 1, 0).transformDirection(upper.matrixWorld);
    n.subVectors(p1, p0).cross(nz).normalize();                          // in-plane, perpendicular to the belt
    if (n.dot(up) < 0) n.negate();                                       // keep the side above the belt
    clip.setFromNormalAndCoplanarPoint(n, p0);
  }
}
