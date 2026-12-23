// Crew cab: doors (open, power windows), greenhouse, windshield, roof with
// clearance lights, cab back wall + sliding rear window, tow mirrors.
// Left-side parts are built in right-side convention and mirrored with a
// negative Z scale on their group (three.js flips culling automatically).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { D, beltAt, hoodTopY, roofTopY, sideS, SIDE, ghZ, GH, GHO, skinY, backX, offPath } from './dims.js';
import { TM } from './mats.js';
import { patch } from './loft.js';
import { relief, fillet, dense, lerp } from './sculpt.js';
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
const RC = 0.075, LS = 0.10, ZE = 0.835;                       // rear corner radius, travel over the shoulder, half width at the ditch
const WS = D.windshield, HB = Math.PI / 2;
export const WSC = 0.024;                                     // the windshield's top corners sit this much below its middle (2772, 9575)
const wsX = (v) => WS.bx + (WS.tx - WS.bx) * v - 0.012 * Math.sin(v * Math.PI);
const wsV = (x) => { let v = 0; for (let i = 0; i < 6; i++) v = (WS.bx - x - 0.012 * Math.sin(Math.PI * Math.min(1, Math.max(0, v)))) / (WS.bx - WS.tx); return v; };
const polyAt = (P, x) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1][0] < P[i][0] ? [P[i - 1], P[i]] : [P[i], P[i - 1]]; if (x >= a[0] && x <= b[0] && b[0] > a[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return x < Math.min(P[0][0], P[P.length - 1][0]) ? (P[0][0] < P[P.length - 1][0] ? P[0][1] : P[P.length - 1][1]) : (P[0][0] > P[P.length - 1][0] ? P[0][1] : P[P.length - 1][1]); };
/** Roof panel between the ditches: Ford's side silhouette on the centre line, 5 cm lower at the sides, half that at the windshield, bending down over its last 20 cm. */
const frontBend = (x) => 0.012 * (x > 2.90 ? 1 - ((Math.min(x, WS.tx) - 2.90) / (WS.tx - 2.90)) ** 2 : ss(2.35, 2.90, x));
export const roofTop = (x, z) => roofTopY(Math.min(WS.tx, Math.max(1.55, x))) + frontBend(x) - lerp(WSC * (ZE / WS.tw) ** 2, 0.052, ss(WS.tx, 2.70, x)) * (z / ZE) ** 2;
/** Roof height as the headliner needs it: the panel, drawn down to the rail at the sides and the back. */
export function roofY(x, z) {
  const f = ss(D.roofRailHalfW + 0.004, D.roofHalfW - 0.03, Math.abs(z)) * ss(1.50, 1.60, x);
  return D.roofRailY + (roofTop(x, z) - D.roofRailY) * Math.sqrt(Math.max(0, f)) - 0.004 * Math.abs(z);
}
const fenderTop = (x) => hoodTopY(D.hoodRearX) - 0.008 - (D.hoodRearX - x) * 0.25;   // the front clip's rear shoulder (body-front.js)
const RAIL = [...GHO.rear.cut.filter((p) => p[0] > 1.75).reverse(), ...GHO.front.cut.filter((p) => p[0] < 3.52)], RL = RAIL[RAIL.length - 1];
const upperEnd = (s) => {
  if (s >= WS.tx) { const v = wsV(s); return [WS.by + (WS.ty - WS.by - WSC) * v + 0.004 + 0.012 * ss(3.82, 3.91, s), WS.bw + (WS.tw - WS.bw) * v + 0.010]; }
  const zE = lerp(ZE, WS.tw + 0.010, ss(2.80, WS.tx, s)), xc = backX(1.985) + RC, a = Math.max(0, xc - s), R = RC - (skinY(1.985) - ZE), z = a < R * HB ? ZE - R * (1 - Math.cos(a / R)) : ZE - R - (a - R * HB);
  return [roofTop(s, a ? Math.max(0, z) : zE) + 0.004 * ss(3.0, WS.tx, s), zE];
};
const section = (() => {
  const memo = new Map();
  return (s) => {
    const key = Math.round(s * 1e5); let r = memo.get(key); if (r) return r;
    const b = ss(2.85, 3.20, s), cut = s <= RL[0] ? polyAt(RAIL, Math.max(1.76, s)) : RL[1] - 0.65 * (s - RL[0]);
    // upper end: the ditch behind, the glass's edge in front, the turn between them eased over 10 cm
    let zE = 0, ye = 0; const m = Math.abs(s - WS.tx) < 0.10 ? 6 : 0; for (let k = -m; k <= m; k++) { const [y, z] = upperEnd(s + 0.05 * k / Math.max(1, m)); ye += y / (2 * m + 1); zE += z / (2 * m + 1); }
    const ys = cut + 0.004 + 0.010 * b, yk = ys + lerp(0.015, 0.030, b);
    memo.set(key, r = { ys, yk, ye, zE, w: skinY(yk) - zE }); return r;
  };
})();
const wallAt = (s, t) => {                                     // height, side plane, back plane and corner radius at (s, t)
  const q = section(s), u = (t - q.ys) / LS; if (u <= 0) return [t, skinY(t), backX(t), RC];
  const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u, w = Math.min(0.06, q.w);
  return [a * q.ys + b * q.yk + c * q.ye, a * skinY(q.ys) + b * skinY(q.yk) + c * q.zE, a * backX(q.ys) + b * backX(q.yk) + c * (backX(q.yk) + w), RC - w * c];
};
export function shell(s, t) {
  const [y, zs, xb, R] = wallAt(s, t), xc = xb + R; if (s >= xc) return [s, y, zs];
  const a = xc - s, f = a / R; return f < HB ? [xc - R * Math.sin(f), y, zs - R * (1 - Math.cos(f))] : [xb, y, zs - R - (a - R * HB)];
}
/** s of the point z across the flat back at t */
const backS = (z, t) => { let s = 1.40; for (let i = 0; i < 4; i++) { const [, zs, xb, R] = wallAt(s, t); s = xb + R - R * HB - (zs - R) + z; } return s; };
const topT = (s) => section(s).ys + LS;

/** Frame of a surface P(s, t): point, unit tangent along s, unit tangent up, outward normal. */
function frameAt(P, s, t, h) {
  const a = P(s - h, t), b = P(s + h, t), c = P(s, t - h), d = P(s, t + h), S = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), T = new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2]), N = S.clone().cross(T).normalize();
  return [S, N.clone().cross(S), N];
}
/** Sheet metal cut out of the surface P along a flat outline in (s, t), every edge rolled in and flanged (relief, wrapped onto P). */
function sheet(outline, P, { skirt = 0.022, h = 0.0015, ...o } = {}) {
  const g = relief(outline, [], () => 0, { cell: 0.018, roll: 0.0035, step: 0.018, ...o, skirt: typeof skirt === 'function' ? (x, y) => -skirt(x, y) : -skirt });
  const p = g.attributes.position, n = g.attributes.normal, I = g.index.array;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i), t = p.getY(i), d = p.getZ(i), q = P(s, t), [S, T, N] = frameAt(P, s, t, h), a = n.getX(i), b = n.getY(i), c = -n.getZ(i);
    p.setXYZ(i, q[0] - N.x * d, q[1] - N.y * d, q[2] - N.z * d); n.setXYZ(i, S.x * a + T.x * b + N.x * c, S.y * a + T.y * b + N.y * c, S.z * a + T.z * b + N.z * c);
  }
  for (let i = 0; i < I.length; i += 3) { const k = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = k; }
  return g;
}
/** Regular grid over P(a, b), a and b in 0..1, with the surface's own normals; faces along Pa × Pb. */
function gridOn(P, na, nb) {
  const pos = [], nor = [], idx = [], e = 1e-3, c01 = (v) => Math.min(1, Math.max(0, v));
  for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) {
    const a = i / na, b = j / nb, q = P(a, b), A0 = P(c01(a - e), b), A1 = P(c01(a + e), b), B0 = P(a, c01(b - e)), B1 = P(a, c01(b + e));
    const N = new THREE.Vector3(A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]).cross(new THREE.Vector3(B1[0] - B0[0], B1[1] - B0[1], B1[2] - B0[2])).normalize(); pos.push(...q); nor.push(N.x, N.y, N.z);
  }
  for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, c = a + na + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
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

/**
 * Same material, lit as an outdoor surface on its front faces. The cab's light zone is a plain box that reaches past the
 * leaned-in greenhouse, which made its outside mirror the dark cabin instead of the sky and trees.
 */
function outdoors(m) {
  const c = m.clone(), pre = m.onBeforeCompile, key = m.customProgramCacheKey; c.userData = { ...m.userData, unique: true }; delete c.userData.lzPatched;
  c.onBeforeCompile = (sh, r) => { pre.call(c, sh, r); sh.fragmentShader = sh.fragmentShader.replace(/gl_FrontFacing/g, 'cabOuter').replace('void main() {', `#ifdef FLIP_SIDED
#define cabOuter false
#else
#define cabOuter gl_FrontFacing
#endif
#define lzZoneW( w ) ( cabOuter ? 0 : 2 )
void main() {`); };   // see-through double-sided glass is drawn in two passes; in the back-face pass three turns gl_FrontFacing round
  c.customProgramCacheKey = () => key.call(m) + '|outdoors'; return c;
}

export function buildCab(root, { badgePS }) {
  const out = { doors: {}, mirrors: {}, lamps: { roof: [] }, glassClips: [] };
  const paint = outdoors(TM.paint());
  const W = D.cabHalfW, Yp = D.beltY, ct = Math.cos(D.tumble);
  const ws = D.windshield, yR = 1.960;                    // top of the doors at the B-pillar
  const FX = D.frontDoor[1], BX = D.frontDoor[0], RX = D.rearDoor[1], CX = D.rearDoor[0], QX = CX - 0.004;   // 4 mm shut lines
  const blk = outdoors(TM.gloss()), jambMat = TM.satinBlack(), blkSatin = outdoors(TM.trim()), sailMat = outdoors(Object.assign(new THREE.MeshStandardMaterial({ color: 0x191a1c, roughness: 0.66 }), { name: 'mirrorPlastic' }));

  // ------------------------------------------------------------- body sides
  // One cross-section (dims.sideS) for fender → doors → quarter: tumblehome above
  // the shoulder crease (yS, at handle height), lower crease (yL), tuck to the rocker.
  // Above the belt the paint runs on parallel to the glass, 15 mm outside it (dims.skinY); glass, mouldings and
  // B-pillar panels lie in ONE greenhouse plane (dims.ghZ) leaned in by D.tumble about the belt.
  const handleY = 1.228;
  const handleAt = { front: BX + 0.215, rear: CX + 0.25 };
  const dish = (X, Y, hx) => {                                 // recessed handle pocket
    const rx = (X - hx) / 0.112, ry = (Y - (handleY - 0.002)) / 0.034;
    const r = Math.sqrt(rx * rx + ry * ry);
    return r >= 1 ? 0 : 0.013 * ss(1, 0.5, r);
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

  const defs = {
    front: {
      hinge: FX, x0: BX, x1: FX, handle: handleAt.front, clipY: beltAt(FX) - 0.004, paint: frontPaint, glass: winF(0.004, 0.012, 0.012, -0.03), open: winF(EYE, 0, 0, M - 0.0025),
      inner: [...belt(BX + 0.006, FX - 0.010, -0.030), ...cutF.slice().reverse().filter((p) => p[1] > beltAt(FX - 0.01) - 0.02 && p[0] > BX + 0.006), [BX + 0.006, cutF[0][1]]],
      panel: [[F.x + 0.0005, beltAt(F.x) + 0.0085], ...upTo(offPath(F.hole, -0.0025), F.x + 0.0005, false).reverse().map(([x, y]) => [Math.max(BX + 0.0015, x), y]), [BX + 0.0015, beltAt(BX) + 0.0085]],
      mould: [toSail(upTo(F.mould, F.x - 0.003, true), 0.010), belt(BX + 0.0005, F.foot + 0.012, 0)], out: [1, -1],
    },
    rear: {
      hinge: RX, x0: CX, x1: RX, handle: handleAt.rear, clipY: D.beltF - 0.004, paint: rearPaint, glass: winR(0.004, 0.012), open: winR(EYE, 0),
      inner: [...belt(CX + 0.007, RX - 0.006, -0.030), [RX - 0.006, cutR[0][1]], ...cutR.slice(1).filter((p) => p[1] > beltAt(CX) - 0.02)],
      panel: [[R.x - 0.0005, beltAt(R.x) + 0.0085], ...upTo(rm(M - 0.0025), R.x - 0.0005, true).filter((p) => p[1] > 1.8).reverse().map(([x, y]) => [Math.min(RX - 0.0015, x), y]), [RX - 0.0015, beltAt(RX) + 0.0085]],
      mould: [[[R.x + 0.003, polyAt(R.mould.slice(0, 3), R.x)], ...R.mould.filter((p, i) => p[0] < R.x || i > 40)]], out: [-1],
    },
  };
  // the moulding's section: a satin rubber bead standing 1 mm proud of the paint, falling away to the glass (7811)
  const PO = (skinY(1.7) - ghZ(1.7)) * ct, PROF = [[0, -0.008], [0, PO - 0.0030], [0.0010, PO - 0.0006], [0.0035, PO + 0.0011], [0.0090, PO + 0.0011], [0.0135, PO - 0.0010], [0.0165, PO - 0.0046], [0.0181, PO - 0.0110], [0.0196, -0.0040]].map(([e, z]) => [M - 0.0006 - e, z]);
  const plane = (hx) => (pts) => pts.map(([X, Y]) => [X - hx, (Y - Yp) / ct]);
  const mould = (P, sg, name) => { const N = offPath(P, sg); return sweep(P.length, (i) => [[P[i][0], P[i][1], 0], [N[i][0] - P[i][0], N[i][1] - P[i][1], 0], [0, 0, 1]], PROF, blkSatin, name); };
  const geo = {};                                               // left and right doors share their sheet metal
  for (const k of ['front', 'rear']) { const d = defs[k], hx = d.handle; geo[k] = sheet(d.paint, (x, y) => [x, y, skinY(y) - dish(x, y, hx)], { fine: (x, y) => Math.abs(y - SIDE.yL) < 0.012 || Math.abs(y - SIDE.yS) < 0.012 || (Math.abs(y - handleY) < 0.045 && Math.abs(x - hx) < 0.125) }); }

  for (const [key, side, kind] of [['fl', -1, 'front'], ['fr', 1, 'front'], ['rl', -1, 'rear'], ['rr', 1, 'rear']]) {
    const def = defs[kind], s = side, hx = def.hinge;
    const hinge = new THREE.Group(); hinge.name = 'door_' + key; hinge.position.set(hx, 0, s * W); root.add(hinge);
    const door = new THREE.Group(); if (s < 0) door.scale.z = -1; hinge.add(door); // right-side convention
    const loc = new THREE.Group(); loc.position.set(-hx, 0, -W); door.add(loc);    // world X/Y/Z inside
    const up = plane(hx);
    // painted panel: lower skin, C-pillar panel and window header in one piece, with crisp creases and a recessed handle pocket
    const skin = new THREE.Mesh(geo[kind], paint); skin.name = 'doorSkin_' + key; skin.castShadow = skin.receiveShadow = true; loc.add(skin);
    // body-colour handle on the pocket + (front) lock cylinder cap
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.16, 6, 16), paint);
    handle.name = 'doorHandle_' + key;
    handle.rotation.z = Math.PI / 2; handle.scale.set(1, 1, 0.7);
    handle.position.set(def.handle, handleY, W + sideS(handleY) + 0.004); handle.castShadow = true; loc.add(handle);
    for (const dx of [-0.075, 0.075]) {                       // handle stanchions into the pocket
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.02), paint); st.name = 'handlePost';
      st.position.set(def.handle + dx, handleY, W + sideS(handleY) - 0.006); loc.add(st);
    }
    if (kind === 'front') {
      const lockCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 20), TM.chrome());
      lockCyl.name = 'lockCylinder';
      lockCyl.rotation.x = Math.PI / 2; lockCyl.position.set(def.handle + 0.088, handleY, W + sideS(handleY) + 0.006); loc.add(lockCyl);
      if (badgePS) { // 6.7L POWER STROKE on the lower front of the front doors (photos 5484, 6810), on the tuck-under
        const by = 0.713, slope = (sideS(by + 0.01) - sideS(by - 0.01)) / 0.02;
        const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.042), badgePS);
        badge.name = 'badgePowerStroke';
        badge.position.set(FX - 0.2, by, W + sideS(by) + 0.003); badge.rotation.x = Math.atan(slope);
        if (s < 0) badge.scale.x = -1; loc.add(badge);
      }
    }
    // in the window plane: black inner frame, reveal moulding, gloss B-pillar panel, mirror sail, flush glass
    const upper = new THREE.Group(); upper.name = 'doorUpper_' + key; upper.position.set(0, Yp, GH.z0); upper.rotation.x = -D.tumble; door.add(upper);
    const frameShape = shapeFrom(up(def.inner)); frameShape.holes.push(new THREE.Path(up(def.open).map(([x, y]) => new THREE.Vector2(x, y))));
    const frame = slab(frameShape, 0.028, 0.002, TM.texBlack(), 2); frame.name = 'doorSurround_' + key; frame.position.z = 0.004; upper.add(frame);
    def.mould.forEach((P, i) => upper.add(mould(up(P), def.out[i], 'windowMoulding_' + key)));
    const pp = slab(shapeFrom(up(def.panel)), 0.018, 0.0015, blk, 2); pp.name = 'bPillarPanel_' + key; pp.position.z = PO - 0.0004; upper.add(pp);
    if (kind === 'front') {                                       // matte sail: front edge parallel to the shut line, carries the mirror (2772, 6271)
      const hl = holeF.length - 1, tipI = holeF.findIndex((p) => p[0] > F.tip[0] - 0.030), edge = offPath(holeF, -0.0035).slice(tipI, hl), X1 = F.hole[F.hole.length - 1][0] - 0.0025, yb = (x) => beltAt(x) - M + 0.0025;
      const sl = [[sailX(1.34), yb(F.foot)], [X1 - 0.012, yb(X1)], [X1 - 0.004, yb(X1) + 0.003], [X1, yb(X1) + 0.012], ...edge.reverse(), [sailX(1.655), Math.min(1.655, edge[edge.length - 1][1] - 0.004)]];
      const sail = slab(shapeFrom(up(sl)), 0.020, 0.0015, sailMat, 2); sail.name = 'mirrorSail_' + key; sail.position.z = PO - 0.0002; upper.add(sail);
    }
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
  const sideOutline = [
    [QX, D.doorBotY], ...cutLine, [FX + gap, 1.392], [3.982, 1.392],
    ...Array.from({ length: 120 }, (_, i) => { const x = 3.982 - (3.982 - 1.58) * i / 119; return [x, topT(x)]; }),
    ...Array.from({ length: 12 }, (_, i) => { const x = 1.57 + (backS(seamZ(tTop), tTop) - 1.57) * i / 11; return [x, topT(x)]; }),
    ...Array.from({ length: 24 }, (_, i) => { const t = tTop + (D.doorBotY - tTop) * (i + 1) / 24; return [backS(seamZ(t), t), t]; }),
  ];
  const nearCut = (x, y) => y < section(x).ys + 0.03 && x > 1.55 && x < FX + 0.02;
  const inset = (s, t) => (s > FX - 0.01 ? 0.0015 * ss(fenderTop(s) - 0.030, fenderTop(s) - 0.050, t) : 0);     // the pillar's foot slips under the fender's shoulder
  const cabGeo = sheet(sideOutline, (s, t) => { const p = shell(s, t); p[2] -= inset(s, t); return p; }, {
    skirt: (x, y) => (nearCut(x, y) ? 0.034 : y > section(x).ys + 0.06 ? 0.012 : 0.020), h: 0.0015,
    fine: (x, y) => (x > 1.385 && x < 1.60) || y > section(x).ys - 0.02 || Math.abs(y - SIDE.yL) < 0.012 || Math.abs(y - SIDE.yS) < 0.012,
  });
  const lipPath = (P, sg) => { const L = dense(P, 0.03), N = offPath(L, sg); return sweep(L.length, (i) => { const [x, y] = L[i], q = shell(x, y), f = frameAt(shell, x, y, 0.002); return [q, [f[0].x * (N[i][0] - x) + f[1].x * (N[i][1] - y), f[0].y * (N[i][0] - x) + f[1].y * (N[i][1] - y), f[0].z * (N[i][0] - x) + f[1].z * (N[i][1] - y)], [f[2].x, f[2].y, f[2].z]]; }, [[0.008, -0.052], [0.008, -0.030], [-0.005, -0.0285], [-0.0110, -0.0315], [-0.0135, -0.0380], [-0.0110, -0.0450], [-0.0040, -0.0500]], jambMat, 'openingSealTop'); };
  for (const s of [1, -1]) {
    const side = new THREE.Group(); side.name = 'cabSide_' + (s > 0 ? 'R' : 'L'); if (s < 0) side.scale.z = -1; root.add(side);
    const shellM = new THREE.Mesh(cabGeo, paint); shellM.name = 'cabShell'; shellM.castShadow = shellM.receiveShadow = true; side.add(shellM);
    // dark jambs behind each shut line (the gaps read as thin dark lines, never see-through)
    const jamb = (x, y0, y1, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, y1 - y0, 0.02), jambMat); m.name = 'jamb'; m.position.set(x, (y0 + y1) / 2, z); side.add(m); };
    jamb(D.bPillarX, D.doorBotY + 0.012, D.beltF - 0.02, W - 0.055);
    jamb(D.fenderRearX - 0.002, D.doorBotY + 0.012, beltAt(FX) + 0.03, W - 0.055);
    jamb(CX - 0.002, D.doorBotY + 0.012, D.beltR - 0.02, W - 0.055);
    side.add(lipPath(offPath(F.cut, gap / 2), 1), lipPath(offPath(R.cut, -gap / 2), -1));
    const gh = new THREE.Group(); gh.position.set(0, Yp, W + GH.z0); gh.rotation.x = -D.tumble; side.add(gh);
    const bj = new THREE.Mesh(new THREE.BoxGeometry(0.03, (yR + 0.004 - D.beltF) / ct, 0.02), jambMat); bj.name = 'jambB';
    bj.position.set(D.bPillarX, ((D.beltF + yR + 0.004) / 2 - Yp) / ct, -0.040); gh.add(bj);
    // rocker under the doors (tucked in under the tuck-under)
    const rocker = slab(shapeFrom([[D.cabBackX + 0.035, D.rockerY + 0.015], [D.fenderRearX - 0.015, D.rockerY + 0.015], [D.fenderRearX - 0.015, D.doorBotY - 0.005], [D.cabBackX + 0.035, D.doorBotY - 0.005]]), 0.07, 0.015, paint);   // outline inset by the bevel
    rocker.name = 'rocker'; rocker.position.z = W + sideS(D.doorBotY) - 0.009; side.add(rocker);
  }

  // ------------------------------------------------------------- windshield
  const wsPoint = (u, v, inset = 0) => { // u: 0..1 across (−z → +z), v: 0..1 base → top
    const zw = ws.bw + (ws.tw - ws.bw) * v;
    const z = (u - 0.5) * 2 * zw;
    const q = z / zw;
    return [ws.bx + (ws.tx - ws.bx) * v + 0.04 * (1 - q * q) - 0.012 * Math.sin(v * Math.PI) - inset, ws.by + (ws.ty - ws.by - WSC * q * q) * v, z];
  };
  const windshield = new THREE.Mesh(patch((u, v) => wsPoint(u, v), 24, 12, { flip: true }), outdoors(TM.glassFront()));
  windshield.renderOrder = 2;
  root.add(windshield);
  out.windshield = windshield; out.wsPoint = wsPoint;
  root.parent?.traverse((o) => { if (o.name === 'cowlSide' || o.name === 'cowlSideFront') o.visible = false; });   // body-front's old wedge: the A-pillar's foot is there now
  // edge mouldings: a slim gloss black strip from the glass onto the pillars and the roof's front edge, and the glass's black border
  {
    const gN = (u, v) => { const e = 0.01, a = wsPoint(u - e, v), b = wsPoint(u + e, v), c = wsPoint(u, v - e), d = wsPoint(u, v + e); const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2])).normalize(); return n.x < 0 ? n.negate() : n; };
    const PR = [[0.0105, -0.007], [0.0100, 0.0022], [0.0075, 0.0040], [0.0010, 0.0046], [-0.0080, 0.0036], [-0.0110, 0.0018], [-0.0118, -0.001]];
    for (const s of [1, -1]) root.add(sweep(33, (i) => { const v = -0.015 + 1.027 * i / 32, u = s > 0 ? 1 : 0, n = gN(u, v); return [wsPoint(u, v), [0, 0, s], [n.x, n.y, 0]]; }, PR, blk, 'windshieldMoulding'));
    root.add(sweep(33, (i) => { const u = i / 32, n = gN(u, 1), up = new THREE.Vector3(WS.tx - WS.bx, WS.ty - WS.by, 0).normalize(); return [wsPoint(u, 1), [up.x, up.y, 0], [n.x, n.y, 0]]; }, PR, blk, 'windshieldMoulding'));
    const frit = Object.assign(new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.5, side: THREE.DoubleSide }), { name: 'glassFrit' }), w = 0.030;
    const back = (u, v) => { const p = wsPoint(u, v, 0.004); p[1] -= 0.002; return p; };
    for (const s of [1, -1]) root.add(Object.assign(new THREE.Mesh(patch((a, b) => { const v = a, d = w / (2 * (ws.bw + (ws.tw - ws.bw) * v)); return back(s > 0 ? 1 - d * b : d * b, v); }, 30, 1), frit), { name: 'glassFrit' }));
    root.add(Object.assign(new THREE.Mesh(patch((a, b) => back(a, 1 - 0.045 * b), 30, 1), frit), { name: 'glassFrit' }));
  }
  // cowl + wipers
  // black cowl along the foot of the glass, tucked down between the pillars' feet
  const cowl = sweep(41, (i) => { const u = -0.004 + 1.008 * i / 40, p = wsPoint(u, 0), k = ss(0.80, 0.832, Math.abs(p[2])); return [[p[0], p[1] - 0.010 * k, p[2]], [1, 0, 0], [0, 1, 0]]; }, [[-0.052, 0.0335], [-0.046, 0.0375], [-0.034, 0.0320], [-0.012, 0.0165], [0.000, 0.0075], [0.006, 0.0030], [0.008, -0.004], [0.008, -0.020], [-0.030, -0.020]], TM.texBlack(), 'cowl'); root.add(cowl);
  for (const z of [-0.36, 0.2]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, 0.6), TM.gloss());
    arm.position.set(ws.bx - 0.02, ws.by + 0.022, z); arm.rotation.z = 0.62; root.add(arm);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.58), TM.rubber());
    blade.position.set(ws.bx - 0.03, ws.by + 0.027, z + 0.02); blade.rotation.z = 0.62; root.add(blade);
  }

  // ------------------------------------------------------------------- roof
  // panel between the two ditches; behind, it carries on over the rear edge down to the rear window
  const hdrT = 1.925, half = (t) => seamZ(t) + 0.004;
  const onBack = (z, t) => shell(backS(Math.abs(z), t), t);
  const header = new THREE.Mesh(gridOn((a, b) => { const t = hdrT - 0.02 + (tTop - hdrT + 0.02) * b, z = (2 * a - 1) * half(t), p = onBack(z, t); return [p[0], p[1], Math.sign(z) * Math.abs(p[2])]; }, 48, 26), paint);
  const under = new THREE.Mesh(gridOn((a, b) => { const t = tTop - 0.02 + 0.034 * b, z = (2 * a - 1) * half(t), p = onBack(z, t); return [p[0] + 0.0004, p[1] - 0.0012, Math.sign(z) * Math.abs(p[2])]; }, 48, 5), paint); under.name = 'roofRearEdgeUnder'; root.add(under);   // laps under the panel: no hairline between the two
  header.name = 'roofRearEdge'; header.castShadow = header.receiveShadow = true; root.add(header);
  // rear boundary of the panel from the centre line outward: along the header, round the corner, then the ditch
  const DITCH = 0.0080, sCorner = backX(1.985) + RC, rearEdge = (q) => { const zh = half(tTop), k = Math.abs(q), z0 = zh / (ZE - DITCH), sg = Math.sign(q) || 1; if (k <= z0) { const p = onBack(k * (ZE - DITCH), tTop); return [p[0], sg * p[2]]; } const s0 = backS(zh, tTop), s1 = s0 + (sCorner + 0.004 - s0) * (k - z0) / (1 - z0), p = shell(s1, topT(s1)), f = frameAt(shell, s1, topT(s1) - 0.004, 0.002)[2], l = Math.hypot(f.x, f.z) || 1; return [p[0] - f.x / l * DITCH, sg * (p[2] - f.z / l * DITCH)]; };
  const panelAt = (a, b, drop = 0) => {
    const q = 2 * b - 1, [x0, z0] = rearEdge(q), xF = WS.tx + 0.007 + 0.04 * Math.max(0, 1 - (q * 0.985) ** 2), x = x0 + (xF - x0) * a, zs = x >= sCorner ? section(Math.min(WS.tx - 1e-4, x)).zE - DITCH : ZE - DITCH, z = z0 * zs / (ZE - DITCH);
    return [x, roofTop(x, z) - drop, z];
  };
  const roof = new THREE.Mesh(gridOn((a, b) => panelAt(1 - a, b), 80, 48), paint);
  roof.name = 'roofPanel'; roof.castShadow = roof.receiveShadow = true; root.add(roof);
  for (const s of [1, -1]) {                                     // the ditch itself: black, 9 mm down
    const sA = backS(seamZ(tTop), tTop) - 0.004, f = new THREE.Mesh(gridOn((a, b) => { const v = sA + (WS.tx - sA) * a ** 1.6, t = topT(v), p = shell(v, t), [, T, N] = frameAt(shell, v, t - 0.004, 0.002), w = -0.006 + (DITCH + 0.018) * b; return [p[0] + T.x * w - N.x * 0.009, p[1] + T.y * w - N.y * 0.009, s * (p[2] + T.z * w - N.z * 0.009)]; }, 90, 1), TM.texBlackDS()); f.name = 'roofDitch'; root.add(f);
    const lip = new THREE.Mesh(gridOn((a, b) => { const p = panelAt(a, s > 0 ? 1 : 0, 0.012 * b); return p; }, 60, 1), paint); lip.name = 'roofDitchLip'; root.add(lip);
  }
  // 5 amber cab-roof clearance lights on the front edge (photos 1957, 2772)
  for (const z of [-0.42, -0.21, 0, 0.21, 0.42]) {
    const x = D.windshield.tx - 0.06, y = roofTop(x, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.016, 0.08), TM.gloss());
    base.position.set(x, y + 0.004, z); base.rotation.z = 0.42; root.add(base);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), null);
    lens.scale.set(0.85, 0.42, 1.1); lens.position.set(x + 0.003, y + 0.011, z); lens.rotation.z = 0.42;
    root.add(lens); out.lamps.roof.push(lens);
  }

  // -------------------------------------------------------- cab back + window
  const back = new THREE.Mesh(gridOn((a, b) => { const t = D.bedBotY + (hdrT - D.bedBotY) * b, z = (2 * a - 1) * (seamZ(t) + 0.012), p = onBack(z, t); return [p[0] + 0.0012, p[1], Math.sign(z) * Math.abs(p[2])]; }, 24, 40), paint);
  back.name = 'cabBackWall'; back.castShadow = back.receiveShadow = true; root.add(back);
  // rear glass: nearly the full width between the C-pillars, leaning with the cab's back (6810); fixed panes either side of the slider
  const TL = Math.atan(0.142), Y0 = 1.700, rw = new THREE.Group(); rw.name = 'rearWindow'; rw.position.set(backX(Y0) - 0.0035, Y0, 0); rw.rotation.z = -TL; root.add(rw);
  const hz = (y) => seamZ(Y0 + y * Math.cos(TL)) + 0.022, yb = -0.235, yt = 0.232, pane = (x0, x1, m, r, d = 0) => { const P = fillet([[x0(yb) + d, yb + d], [x1(yb) - d, yb + d], [x1(yt) - d, yt - d], [x0(yt) + d, yt - d]], r, 6), o = new THREE.Mesh(new THREE.ShapeGeometry(shapeFrom(P)), m); o.rotation.y = -Math.PI / 2; return o; };
  const rframe = pane((y) => -hz(y), hz, blk, 0.035); rframe.name = 'rearGlassBorder'; rw.add(rframe);
  out.rearPanes = []; const tint = outdoors(TM.glassTint());
  for (const [x0, x1, r, d] of [[(y) => -hz(y), () => -0.215, [0.024, 0.006, 0.006, 0.024], 0.014], [() => -0.225, () => 0.225, 0.02, 0.030], [() => 0.215, hz, [0.006, 0.024, 0.024, 0.006], 0.014]]) {
    const p = pane(x0, x1, tint, r, d); p.name = 'rearPane'; p.position.x = -0.004; rw.add(p); out.rearPanes.push(p);
  }
  // brow over the third brake lamp and cargo lamps (body-bed.js hangs them at the bed side of it)
  const wallX = (y) => 0.004 + (y < 1.97 ? backX(y) : polyAt([[1.97, 1.5035], [1.986, 1.5130], [2.000, 1.5280], [2.0205, 1.5600]], y));
  const brow = (z, k) => [[1.566, 2.0205], [1.515, 2.0085], [1.475, 1.9905], [1.448, 1.9720], [1.4405, 1.9620], [1.4405, 1.9120], [1.500, 1.9060]].map(([x, y0]) => { const y = y0 > 1.95 ? y0 : lerp(1.948, y0, Math.min(1, k * 1.6)), X = wallX(y); return [X + (x - X) * k, y - 0.052 * (z / ZE) ** 2 * (y > 1.95 ? 1 : 0), z]; });
  { const zs = [...Array.from({ length: 13 }, (_, i) => -0.370 + 0.007 * i), ...Array.from({ length: 13 }, (_, i) => -0.276 + 0.046 * i), ...Array.from({ length: 13 }, (_, i) => 0.286 + 0.007 * i)], ks = (z) => ss(0.370, 0.284, Math.abs(z));
    const rows = zs.map((z) => brow(z, ks(z))), n = rows[0].length, pos = rows.flat(2), idx = []; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, paint); m.name = 'brakeLampBrow'; m.castShadow = true; root.add(m); }
  out.rearWindow = rw;

  // ----------------------------------------------------------- tow mirrors
  for (const key of ['fl', 'fr']) {
    const d = out.doors[key];
    const m = buildTowMirror(key);                               // on the door's black sail, ahead of the glass
    m.mount.position.set(-0.092, 1.47, ghZ(1.47) - W + 0.0145); d.door.add(m.mount);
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
