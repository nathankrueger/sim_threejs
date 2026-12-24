// Top of the instrument panel (0111, 7664, 1527, 7875, 7874, 5490), in clean separate mouldings that meet in real joints:
// the hood that runs on from the pod's stitched seam to the windshield, flattening as it goes, with the head-up display's opening
// in a low hump and, rising out of a trough behind the seam, the ribbed grille of the middle speaker with its round B&O badge
// (0111); the passenger's airbag pad, rolled over at the front, with one seam that
// runs straight along the roll, turns the corner and goes forward; and lower down at each side the outer pad between the vent's
// brushed ring, the pillar and the glass, with the side demister on the driver's side (7874 and 5490 show none on the other).
// The defroster slot along the glass shows only at its left end (1527); its length is inferred.
import * as THREE from 'three';
import { relief, wrapOn, fillet, dense } from './sculpt.js';
import { DM, ss, lerp, grainUV, skin } from './dash-kit.js';
import { indoors } from './mats.js';
import { glassPoint } from './body-cab.js';
import { gridOn } from './sculpt.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Smooth monotone curve through [x, v] points. */
function mono(P) {
  const n = P.length, d = P.slice(1).map((p, i) => (p[1] - P[i][1]) / (p[0] - P[i][0])), m = P.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => { if (x <= P[0][0]) return P[0][1] + m[0] * (x - P[0][0]); if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, u = 1 - t; return (1 + 2 * t) * u * u * P[i][1] + t * u * u * h * m[i] + t * t * (3 - 2 * t) * P[i + 1][1] - t * t * u * h * m[i + 1]; };
}
/** where the pads meet the inside of the windshield, at about y 1.538 (7875 and 7874 together) */
const xEnd = (z) => { const a = Math.min(1.06, Math.abs(z) / 0.800); return 3.8745 + 0.04 * (1 - a * a); };
/** the airbag pad's top, and the outer pads: level with the ring where they meet it, then climbing to the pad's height (the kink shows in 1527) */
const padY = mono([[3.500, 1.5262], [3.560, 1.5325], [3.640, 1.5378], [3.740, 1.5388], [3.840, 1.5385], [3.920, 1.5375]]);
const outerL = mono([[3.500, 1.4990], [3.560, 1.5010], [3.598, 1.5045], [3.612, 1.5095], [3.648, 1.5305], [3.664, 1.5362], [3.700, 1.5372], [3.783, 1.5355], [3.840, 1.5350], [3.920, 1.5340]]);
/** on the passenger's side (s = 1) it stays lower, so that the airbag pad's side stands over it all the way to the glass (5490) */
export const outerY = (x, s = -1) => outerL(x) - (s > 0 ? 0.0130 * ss(3.615, 3.665, x) : 0);
/** half width at which the outer pads start to roll over toward the door (dash-end.js draws the roll) */
export const padEdge = (x) => lerp(0.7000, 0.7430, ss(3.575, 3.640, x)) - 0.0070 * ss(3.66, 3.86, x);

/** o: the pod's frame { FX, FY, sT, cT }, its outline IN, the spine's offset d and depth c where the hood takes over. */
export function buildDashTop(g, { FX, FY, sT, cT, d: D0, c: C0, IN, label, labelMesh }) {
  const pad = indoors(DM.pad()), dark = DM.cavity(), add = (geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = o.receiveShadow = true; if (m === pad) grainUV(geo); g.add(o); return o; };
  const ccw = (L) => { let A = 0; L.forEach((p, i) => { const q = L[(i + 1) % L.length]; A += p[0] * q[1] - q[0] * p[1]; }); return A > 0 ? L : L.slice().reverse(); };

  // ---------------------------------------------------------------- the hood
  // section = the pod's outline, by arc length s from the driver's side; q = 0..Q runs from the seam to the glass
  const path = (() => { const r = D0, L = []; IN.forEach((p, i) => { const a = IN[Math.max(0, i - 1)], b = IN[Math.min(IN.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; L.push([p[0] - (b[1] - a[1]) / l * r, p[1] + (b[0] - a[0]) / l * r]); }); const B = 0.178, o = L.filter((p) => p[1] > B); o.unshift([L[0][0], B]); o.push([L[L.length - 1][0], B]); return dense(o, 0.004, false); })();
  const S = [0]; for (let i = 1; i < path.length; i++) S.push(S[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); const T = S[S.length - 1], Q = 0.335, top = 0.2475 + D0;
  const at = (s) => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const t = (s - S[i - 1]) / (S[i] - S[i - 1]); return [lerp(path[i - 1][0], path[i][0], t), lerp(path[i - 1][1], path[i][1], t)]; };
  const ridge = mono([[3.560, 1.5752], [3.600, 1.5742], [3.660, 1.5738], [3.720, 1.5705], [3.780, 1.5625], [3.840, 1.5510], [3.920, 1.5425]]);
  const HUD = { z0: -0.540, z1: -0.325, x0: 3.660, x1: 3.722 };
  /** the low hump round the head-up display: highest at the opening's rear edge, gone 5 cm away from it */
  const hump = (x, z) => { const dz = Math.max(0, HUD.z0 - 0.012 - z, z - HUD.z1 - 0.012), dx = x < HUD.x0 - 0.012 ? (HUD.x0 - 0.012 - x) * 1.6 : Math.max(0, x - HUD.x1) * 1.1, e = Math.hypot(dz, dx); return 0.0078 * (1 - ss(0, 0.062, e)) + 0.0016 * (1 - ss(0, 0.010, e)); };
  /** the trough behind the seam that the speaker stands in: from the driver's side one looks over the seam down to its foot (0111) */
  const ZS = -0.0530, trough = (x, z) => 0.0205 * ss(3.6015, 3.6200, x) * (1 - ss(3.735, 3.800, x)) * ss(ZS - 0.170, ZS - 0.136, z) * (1 - ss(ZS + 0.150, ZS + 0.205, z));
  const hood = (s, q) => {
    const [a, b] = at(Math.min(T, Math.max(0, s))), xs = FX + b * sT - C0 * cT, ys = FY + b * cT + C0 * sT, z0 = a, x = xs + (xEnd(z0) - xs) * q / Q, k = ss(0, 0.9, q / Q), yT = FY + top * cT + C0 * sT;
    const z = a - 0.150 * ss(0, 1, q / Q) * ss(-0.10, 0.228, a), low = ys + (padY(x) - 0.004 - ys) * ss(0, 0.6, q / Q), f = (b - 0.178) / (top - 0.178), yq = low + (ridge(x) - low) * f ** lerp(1, 0.8, k);
    return [x, lerp(ys, yq, ss(0, 0.10, q / Q)) + (b > top - 0.03 ? hump(x, z) - trough(x, z) : 0) - (q < 0.0045 ? 0.0010 : 0), z]; };
  const sAt = (z) => { let lo = 0, hi = T; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (at(m)[0] < z) lo = m; else hi = m; } return lo; }, qAt = (s, x) => { let lo = 0, hi = Q; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (hood(s, m)[0] < x) lo = m; else hi = m; } return lo; };
  const onHood = ([z, x]) => { const s = sAt(z); return [s, qAt(s, x)]; };
  const under = fillet([[ZS - 0.116, 3.6330], [ZS + 0.106, 3.6330], [ZS + 0.128, 3.7320], [ZS - 0.128, 3.7320]], [0.018, 0.018, 0.030, 0.030], 5);      // nothing of the hood below the speaker
  const hud = fillet([[HUD.z0, HUD.x0], [HUD.z1, HUD.x0], [HUD.z1 - 0.006, HUD.x1], [HUD.z0 + 0.006, HUD.x1]], 0.007, 5);
  add(wrapOn(relief(ccw([[0, 0.0012], [T, 0.0012], [T, Q], [0, Q]]), [ccw(dense(hud, 0.012, true).map(onHood)), ccw(dense(under, 0.016, true).map(onHood))], () => 0, { cell: 0.021, k: 3, roll: 0.0018, step: 0.010, skirt: (s, q) => (q < 0.01 ? -0.006 : -0.002), holeSkirt: -0.012, fine: (s, q) => { const a = at(s)[0]; return a < -0.555 || a > 0.10 || (q < 0.16 && a < -0.28) || (q < 0.030 && a > -0.23); } }), hood), pad, 'dashTop');
  const H = (x, z) => { const s = sAt(z), p = hood(s, qAt(s, x)); return p[1]; };
  { // the projector's well, going down to a dark glass that leans toward the windshield
    const ring = (k, dy) => dense(hud, 0.03, true).map(([z, x]) => { const zc = (HUD.z0 + HUD.z1) / 2, xc = (HUD.x0 + HUD.x1) / 2, Z = zc + (z - zc) * k, X = xc + (x - xc) * k; return [X, H(X, Z) - dy, Z]; }), A = ring(1.0, 0.0095), B = ring(0.97, 0.034), n = A.length, pos = [...A, ...B].flat(), idx = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, j, n + i, j, n + j, n + i); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); add(q, dark, 'hudWell').castShadow = false;
    const xs = [HUD.x0 + 0.001, HUD.x1 - 0.001], o = skin([HUD.z0 + 0.002, HUD.z1 - 0.002].map((z) => xs.map((x) => [x, H(xs[0], z) - 0.026 - (x - xs[0]) * 0.12, z])), [0, 1, 0]); add(o, DM.piano(), 'hudGlass').castShadow = false;
  }

  // ------------------------------------------------- the passenger's airbag pad
  // section: under the roll, up its front, over the top (v = 0 at the seam, negative down the front, positive toward the glass)
  const ROLL = new THREE.CatmullRomCurve3([[3.5005, 1.52625], [3.4925, 1.5252], [3.4852, 1.5215], [3.4802, 1.5152], [3.4778, 1.5070], [3.4775, 1.4980], [3.4797, 1.4900], [3.4835, 1.4838], [3.4893, 1.4797], [3.4970, 1.4780], [3.5150, 1.4775]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal'), LR = ROLL.getLength(), rp = ROLL.getSpacedPoints(160);
  const ZR = (x) => 0.6110 + 0.033 * Math.min(1, Math.max(0, (x - 3.500) / 0.1145)), G = 0.0011;                            // its outer side
  const RE = 0.0095, P = (z, v) => { if (v >= 0) return [3.5005 + v, padY(3.5005 + v), z]; const f = Math.min(1, -v / LR) * 160, i = Math.min(159, Math.floor(f)), a = rp[i], b = rp[i + 1]; return [lerp(a.x, b.x, f - i), lerp(a.y, b.y, f - i), z]; };
  const vEnd = (z) => xEnd(z) - 3.5005, zL = 0.2300, zU = 0.165;
  const seamZ = (v) => ZR(3.5005 + v) - 0.0130, side = Array.from({ length: 6 }, (_, i) => { const v = 0.112 * i / 5; return [seamZ(v), v]; });
  const far = Array.from({ length: 9 }, (_, i) => { const v = lerp(0.120, 0.352, i / 8); return [ZR(3.5005 + v) - RE, v]; }), rim = (z, v) => z > ZR(3.5005 + v) - RE - 0.0004;      // where the round edge takes over
  const lid = (o) => [...fillet([[zU, o], [side[0][0] - o, o], ...side.slice(1).map(([z, v]) => [z - o, v])], [0, 0.016, 0.03, 0.03, 0.03, 0], 6, false), [ZR(3.6165) - RE, 0.1160], ...far, ...Array.from({ length: 7 }, (_, i) => { const z = lerp(far[8][0] - 0.02, -0.02, i / 6); return [z, vEnd(z)]; }), [0.03, 0.18], [0.10, 0.09]];
  const front = lid(0).slice(0, lid(0).findIndex((p) => p[1] > 0.1155));                                                  // the seam itself
  const L0 = lid(G), Lf = fillet([[zU, -G], [side[0][0] + G, -G], ...side.slice(1).map(([z, v]) => [z + G, v])], [0, 0.0166, 0.03, 0.03, 0.03, 0], 6, false);
  const opt = { cell: 0.018, k: 3, roll: 0.0016, step: 0.012 };
  add(wrapOn(relief(ccw(L0), [], () => 0, { ...opt, skip: (z, v) => v > 0.1165 && rim(z, v), skirt: -0.012, fine: (z, v) => z > ZR(3.5005 + v) - 0.030 }), P), pad, 'airbagLid');
  { // the roll below the seam and the narrow strip beside it, one piece; its left end goes in behind the pod's frame
    const o = [[zL, -LR + 0.002], [ZR(3.48) - RE, -LR + 0.002], [ZR(3.48) - RE, -0.02], ...Array.from({ length: 7 }, (_, i) => { const v = lerp(0, 0.1155, i / 6); return [ZR(3.5005 + v) - RE, v]; }), ...Lf.slice().reverse().filter((p) => p[1] < 0.115 && p[0] > zL), [zL, -G]];
    add(wrapOn(relief(ccw(o), [], () => 0, { cell: 0.0135, k: 3, roll: 0.0014, step: 0.010, skip: rim, skirt: (z, v) => (v < -0.05 ? -0.020 : -0.010), fine: (z, v) => v < -0.004 || z > 0.58 }), P), pad, 'airbagRoll'); }
  { // its outer edge, one quarter round from under the roll to the glass, and the side below it: flat, closing the end of the roll, standing over the ring and the outer pad, less and less toward the glass
    const vs = [...Array.from({ length: 13 }, (_, i) => lerp(-LR + 0.002, -0.004, i / 12)), 0, 0.012, 0.027, 0.042, 0.057, 0.072, 0.087, 0.102, 0.1155, 0.128, 0.142, 0.158, 0.18, 0.22, 0.27, 0.32, 0.36, 0.388], q4 = [0, 0.25, 0.5, 0.75, 1].map((k) => k * Math.PI / 2);
    add(skin(vs.map((v) => { const x0 = v < 0 ? 3.48 : 3.5005 + v, z = ZR(x0), p = P(z, v), a = P(z, v - 0.001), b = P(z, v + 0.001), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, at = (d, Z) => [p[0] - nx * d, p[1] - ny * d, Z];
      const e = at(RE, z), foot = v < 0 ? [3.5080, 1.4990] : [p[0], Math.min(outerY(p[0], 1) - 0.006, e[1] - 0.002)];
      return [at(0.00015, z - RE - 0.0030), ...q4.map((t) => at(RE * (1 - Math.cos(t)) + 0.00015 * Math.cos(t), z - RE + RE * Math.sin(t))), [lerp(e[0], foot[0], 0.5), lerp(e[1], foot[1], 0.5), z + 0.0002], [foot[0], foot[1], z + 0.0002]]; }), () => [0, 0.3, 1]), pad, 'airbagSide'); }
  { const x = 3.6163, z = ZR(x) + 0.0004; add(skin([x - 0.0006, x + 0.0006].map((X) => [[X, padY(X) - 0.0028, z - RE * 0.30], [X, padY(X) - RE * 0.5, z - RE * 0.13], [X, padY(X) - RE, z], [X, outerY(X, 1) - 0.002, z]]), [0, 0, 1]), dark, 'airbagSeam').castShadow = false; }      // the seam comes down over the side
  { // dark ground of the seam
    const pos = [], idx = []; front.forEach(([z, v], i) => { const a = front[Math.max(0, i - 1)], b = front[Math.min(front.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [-(b[1] - a[1]) / l * 0.004, (b[0] - a[0]) / l * 0.004]; for (const s of [-1, 1]) { const q = P(z + m[0] * s, v + m[1] * s), y = P(z, v)[1]; pos.push(q[0], Math.min(q[1], y) - 0.0030, q[2]); } if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); });
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); add(q, dark, 'airbagSeam').castShadow = false; }
  { const o = labelMesh(label('airbagPad', 260, 50, (c) => { c.font = '600 34px Arial'; c.fillStyle = 'rgba(8,8,9,0.8)'; c.letterSpacing = '4px'; c.fillText('AIRBAG', 130, 26); }, false), 0.034, 0.0065); o.name = 'airbagText'; const x = 3.5130, k = (padY(x + 0.005) - padY(x - 0.005)) / 0.010; o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, k, 0).normalize(), new THREE.Vector3(-k, 1, 0).normalize())); o.position.set(x, padY(x) + 0.0006, 0.545); g.add(o); }

  // ---------------------------------------------------------------- outer pads
  // from the ring's rear edge to the glass; at the door they roll over and come down to the tan end piece (dash-end.js draws that part)
  for (const sd of [-1, 1]) {
    const O = sd < 0 ? [[-0.6500, 3.562], [-0.690, 3.578], [-0.6990, 3.560]] : [[ZR(3.565) - 0.002, 3.565], [0.690, 3.578], [0.6990, 3.560]];
    const o = [...O, ...[3.570, 3.585, 3.595, 3.605, 3.615, 3.625, 3.640, 3.66, 3.70, 3.74, 3.78, 3.82, 3.86].map((x) => [sd * padEdge(x), x]), ...(sd < 0 ? [0.735, 0.690, 0.6500] : [0.735, 0.690, ZR(3.90) + 0.001]).map((z) => [sd * z, xEnd(z)]), ...(sd < 0 ? [] : [3.86, 3.82, 3.78, 3.74, 3.70, 3.66, 3.63, 3.60].map((x) => [ZR(x) + 0.0006, x]))];
    add(wrapOn(relief(ccw(o), [], () => 0, { cell: 0.024, k: 2, roll: 0.0016, rollOuter: 0, step: 0.014, fine: (z, x) => x < 3.675 }), (z, x) => [x, outerY(x, sd), z]), pad, 'outerPad');
  }
  { // side demister: a flush leaf in the pad's own colour with rows of small slanted slits, a thin rim round it (1527, 5490)
    const a = [-0.7020, 3.6480], b = [-0.6420, 3.7760], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = [dy / l, -dx / l], N = 22, pos = [], uv = [], idx = [], rim = [];
    const pt = (q, w) => { const h = 0.0245 * Math.sin(Math.PI * Math.min(1, q * 0.93 + 0.05)) ** 0.75, z = a[0] + dx * q + n[0] * (w * h + 0.004 * Math.sin(Math.PI * q)), x = a[1] + dy * q + n[1] * (w * h + 0.004 * Math.sin(Math.PI * q)); return [x, outerY(x) + 0.0007, z]; };
    for (let i = 0; i <= N; i++) for (let j = 0; j <= 6; j++) { const q = i / N, w = j / 3 - 1, p = pt(q, w); pos.push(...p); uv.push(q, (w + 1) / 2); if (i && j) { const k = i * 7 + j; idx.push(k, k - 1, k - 8, k, k - 8, k - 7); } }
    const l1 = label('leaf', 330, 128, (c, W, H2) => { c.fillStyle = '#0a0a0b'; for (let y = 6; y < H2; y += 11) for (let x = (y % 22) * 0.4; x < W; x += 13) { c.beginPath(); c.ellipse(x, y, 5.4, 2.2, -0.5, 0, 7); c.fill(); } }, false), q = new THREE.BufferGeometry(); for (let i = 0; i < uv.length; i += 2) { uv[i] = l1.u0 + (l1.u1 - l1.u0) * uv[i]; uv[i + 1] = l1.v0 + (l1.v1 - l1.v0) * uv[i + 1]; }
    q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); if (q.attributes.normal.getY(40) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; q.setIndex(idx); q.computeVertexNormals(); } add(q, l1.m, 'demisterLeaf').castShadow = false;
    for (let i = 0; i <= 2 * N; i++) { const u = i <= N ? i / N : 2 - i / N, w = i <= N ? 1 : -1, p = pt(u, w), m = pt(u, w * 1.09), o = pt(u, w * 1.18); rim.push([p, [m[0], m[1] + 0.0008, m[2]], [o[0], o[1] - 0.0008, o[2]]]); } rim.push(rim[0]); add(skin(rim, [0, 1, 0]), pad, 'demisterRim');
  }
  { // defroster slot: one thin even dark line in the shadow at the foot of the glass
    for (const sd of [1, -1]) add(skin(Array.from({ length: 23 }, (_, i) => { const z = sd * lerp(0.05, sd > 0 ? 0.62 : 0.66, i / 22), x = xEnd(z) - 0.034, y = (q) => Math.max(sd > 0 && z > 0.06 ? padY(q) : 0, Math.abs(z) > 0.56 && !(sd > 0 && z < 0.64) ? outerY(q, sd) : 0, Math.abs(z) < 0.57 && z < 0.2 ? H(q, Math.max(-0.6, z)) : 0) + 0.0006; return [[x - 0.0045, y(x - 0.0045), z], [x + 0.0045, y(x + 0.0045), z]]; }), [0, 1, 0]), dark, 'defrostSlot').castShadow = false;
  }

  // ------------------------------------------------- the far deck, a little lower behind the pads, up to the bulging glass (2772, seen from outside)
  // on it the long defroster with its slanted bars, a short one beside it, the light sensor between the two, and a speaker in the passenger's corner
  {
    const gx = (z) => glassPoint(0.5 + 0.5 * z / 0.800, 0.040, 0.006)[0], yD = (z) => 1.5338 - 0.0130 * ss(0.636, 0.648, z), X = (z, t) => lerp(xEnd(z) - 0.016, gx(z), t), on = (x, z, h) => [x, yD(z) + h, z];
    add(gridOn((a, b) => { const z = lerp(-0.785, 0.785, a); return on(X(z, b), z, 0); }, 96, 2), pad, 'dashFarDeck');
    const mid = (z) => gx(z) - 0.058, wells = [], bars = [];
    for (const [z0, z1, n] of [[0.036, 0.580, 18], [-0.184, -0.015, 8]]) {
      wells.push(gridOn((a, b) => { const z = lerp(z0, z1, a); return on(mid(z) - 0.016 + 0.032 * b, z, 0.0006); }, n, 1));
      for (let i = 1; i < n; i++) { const z = lerp(z0, z1, i / n); bars.push(gridOn((a, b) => { const q = z + (b - 0.5) * 0.017 + (a - 0.5) * 0.0032; return on(mid(q) - 0.016 + 0.032 * b, q, 0.0012); }, 1, 1)); }
    }
    const sp = (r, h) => { const O = fillet([[-0.0460, -0.0330], [0.0420, -0.0400], [0.0460, 0.0330], [-0.0400, 0.0390]], [0.022, 0.022, 0.022, 0.022], 6).map(([x, z]) => [3.8410 + x * r, 0.6920 + z * r]), pos = [3.8410, outerY(3.8410, 1) + h + 0.0010, 0.6920], idx = []; O.forEach(([x, z], i) => { pos.push(x, outerY(x, 1) + h, z); idx.push(0, 1 + (i + 1) % O.length, 1 + i); }); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); q.setIndex(idx); q.computeVertexNormals(); return q; };
    const faces = (L) => mergeGeometries(L.map((q) => { const o = q.index ? q.toNonIndexed() : q; if (o.attributes.normal.getY(0) < 0) { const p = o.attributes.position, N = o.attributes.normal; for (let i = 0; i < p.count; i += 3) { const b = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, ...b); } for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); } return o; }));
    const eye = new THREE.SphereGeometry(0.0055, 14, 6, 0, 7, 0, Math.PI / 2).translate(gx(-0.008) - 0.136, yD(0) + 0.0065, -0.008), nub = new THREE.BoxGeometry(0.024, 0.0065, 0.022).translate(gx(-0.008) - 0.136, yD(0) + 0.0030, -0.008);
    add(faces([...wells, sp(1, 0.0007), eye]), dark, 'defroster').castShadow = false; add(faces([...bars, sp(0.955, 0.0011), nub]), pad, 'defrosterBars').castShadow = false;
  }

  // ------------------------------------------------------------------- the middle speaker: a ribbed grille with a sloping front, in it the round badge
  {
    const zc = ZS, xa = 3.6190, xb = 3.7400, XF = 3.6460, o = fillet([[zc - 0.128, xa], [zc + 0.118, xa], [zc + 0.140, xb], [zc - 0.140, xb]], [0.022, 0.022, 0.034, 0.034], 8), T2 = (x, z) => { const f = 0.9 * (XF - x); return 1.5715 - 0.030 * (x - XF) - 0.5 * (f + Math.hypot(f, 0.004)) - 0.10 * Math.max(0, Math.abs(z - zc) - 0.08) ** 2; }, Qt = (z, x) => [x, T2(x, z), z];
    add(wrapOn(relief(ccw(o), [], () => 0, { cell: 0.022, k: 3, roll: 0.0060, step: 0.010, skirt: -0.030, fine: (z, x) => x < 3.664 }), Qt), pad, 'speakerGrille');
    // fine ribs across its top, one skin
    const xf = (z) => 3.6560 + 0.010 * ((z - zc) / 0.12) ** 2, rows = []; for (let z = zc - 0.118; z <= zc + 0.1181; z += 0.0040) { const u = Math.abs(z - zc), a = Math.max(xf(z), 3.632 + (u - 0.108) / 0.026 * 0.09); if (a < 3.722) for (const [dz, dy] of [[-0.0012, -0.0004], [-0.0006, 0.0009], [0.0006, 0.0009], [0.0012, -0.0004]]) rows.push([[a, T2(a, z) + dy, z + dz], [3.7280, T2(3.7280, z) + dy, z + dz]]); }
    add(skin(rows, [0, 1, 0]), pad, 'speakerRibs');
    // the badge: 23 mm across, a raised rim sloping in to a flat face with the letters (0111)
    const bx = 3.6365, bz = -0.0470, n = new THREE.Vector3(-(T2(bx + 0.002, bz) - T2(bx - 0.002, bz)) / 0.004, 1, 0).normalize(), B = new THREE.Group(); B.name = 'speakerBadge'; B.position.set(bx, T2(bx, bz), bz); B.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(n.y, -n.x, 0), n)); g.add(B);
    const turn = (Pr, m, name) => { const q = new THREE.LatheGeometry(Pr.map(([r, z]) => new THREE.Vector2(r, z)), 36); q.rotateX(Math.PI / 2); q.deleteAttribute('uv'); q.computeVertexNormals(); const t = new THREE.Mesh(q, m); t.name = name; t.receiveShadow = true; B.add(t); };
    turn([[0.0122, -0.0040], [0.0118, 0.0018], [0.0112, 0.0024], [0.0106, 0.0024], [0.0092, 0.0009]], DM.frame(), 'speakerBadgeRim'); turn([[0.0092, 0.0009], [0, 0.0009]], DM.piano(), 'speakerBadgeFace');
    const t = labelMesh(label('bando', 96, 96, (c) => { c.fillStyle = '#c4c9cd'; c.font = '600 42px Arial'; c.fillText('B', 30, 60); c.fillText('O', 65, 60); c.font = '600 24px Arial'; c.fillText('&', 49, 26); }, false), 0.0155, 0.0155); t.position.z = 0.0011; t.name = 'speakerBadgeText'; B.add(t);
  }
  return { H };
}
