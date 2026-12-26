// Tan knee panels under the brushed band and the glovebox (7874, 7875, 5490, 5806). Both sides share one section: a rolled top
// under the band, a nearly upright face, a level crease, and below it the panel folds away toward the firewall. At the doors it
// turns the corner into a flank that ends beside the separate end piece (dash-end.js). On the driver's side the panel is cut out
// under the column: a tan ledge runs across to the block beside the stack, black behind it. On the passenger's side everything
// from the stack to a fine seam near the corner is the glovebox door: below the crease its edge draws in until it meets the console (7874, 7875, 5806). Hidden in every photo, so inferred: the glovebox bucket.
import * as THREE from 'three';
import { mat } from '../core/materials.js';
import { rbox, roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { TM } from './mats.js';
import { bead, cap as fan, dense, fillet, gridOn, lerp, loft, relief, sdf, ss } from './sculpt.js';
import { DM, knob, label, labelMesh, lamp, skin } from './dash-kit.js';
import { ICON } from './dash-icons.js';

const X0 = 3.5, YT = 1.3335, CREASE = 1.1745, LOW = { L: 1.066, R: 1.004 };                                     // panel's top, crease and lower edge
/** the greater of two, blended only where they are less than e apart: next to the crease both faces are exactly flat */
const smax = (a, b, e) => { const h = Math.max(0, e - Math.abs(a - b)) / e; return Math.max(a, b) + h * h * e * 0.25; };
/** x of the panel's face at height y; the driver's crease falls 12 mm per 10 cm toward the middle (5490) */
const xL = (y, yc = CREASE) => { const f = (q) => 3.455 + 0.111 * (1.285 - q + Math.hypot(1.285 - q, 0.028)), up = Math.max(0, y - 1.3150); return smax(f(y), f(yc) + 0.948 * (yc - y), 0.0042) + (up > 0 ? 0.0185 - Math.sqrt(Math.max(0, 0.0185 ** 2 - up * up)) : 0); };
const yCrease = (z) => CREASE - 0.122 * (z + 0.753);
/** half width where the panel turns the corner, and the line at the door where the end piece begins (dash-end.js); both measured in 7874 and 5490 */
const zCorner = (y) => lerp(0.7720, 0.7580, ss(1.3100, 1.3950, y)) - 0.0045 * ss(1.4500, 1.4660, y);      // at the very top it draws in with the vent's ring, or its corner looks out between ring and pad (691)
export const nearEdge = (() => { const c = new THREE.CatmullRomCurve3([[3.5525, 1.490], [3.5465, 1.4725], [3.5265, 1.420], [3.5030, 1.355], [3.4895, 1.325], [3.4825, 1.295], [3.4890, 1.262], [3.5140, 1.220], [3.5410, 1.176], [3.5900, 1.100], [3.6600, 1.003], [3.6690, 0.990]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(240); return (y) => { let i = 1; while (i < 240 && c[i].y > y) i++; const a = c[i - 1], b = c[i], t = Math.min(1, Math.max(0, (a.y - y) / (a.y - b.y || 1))); return lerp(a.x, b.x, t); }; })();
export const nearZ = (y) => lerp(0.7700, 0.7630, ss(1.320, 1.400, y)), FOOT = { L: 1.0500, R: 1.0020 };
/** heights at which flank and end piece both have their points, so that the joint between them stays even */
export const RUNGS = (low) => [1.4725, 1.4705, 1.462, 1.450, 1.438, 1.424, 1.405, 1.384, 1.370, 1.357, 1.346, 1.338, 1.331, 1.325, 1.319, 1.313, 1.306, 1.297, 1.287, 1.274, 1.262, 1.249, 1.236, 1.222, 1.205, 1.1865, 1.1745, 1.150, 1.120, 1.090, 1.070, 1.060].filter((y) => y > low + 0.009).concat(low > 1.03 ? [] : [1.036, 1.020], [low + 0.006, low + 0.003, low]);

/** x of the panel where it carries on behind the vent's ring: above its top it draws back, up to the pad */
const behind = (y, yc) => { const t = Math.max(0, y - 1.3120); return Math.min(xL(Math.min(y, 1.3120), yc) + 0.6 * t + 9 * t * t, nearEdge(y) - 0.0135); };

/** e: the helpers of dash.js */
export function buildKnee(g, { frame, plate, surf, add, decal, key, out }) {
  const tan = mat('dashTan'), put = (parent, geo, m, name, cast = false) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  // sculpt.js frame: x = -z, y = y, n = toward the seats
  const flat = (p, x, y, z) => { const f = new THREE.Group(); f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0))); f.position.set(x, y, z); p.add(f); return f; };
  /** the panel's outer corner: from |z| = from(y) forward round it and back along the flank to the end piece; `back` sets it behind the panel it continues */
  const corner = (s, from, yLow, yc, back, name) => {
    const r = 0.0110, ys = [...new Set([...RUNGS(yLow), yc + 0.012, yc + 0.004, yc, yc - 0.004, yc - 0.012, yLow + 0.0012])].sort((p, q) => q - p);
    const xc = (y) => behind(y, yc) + back;
    // F: beside the vent's ring the corner is no round but a slope up to a fine ridge, so that the ring's lower curve leaves it in one smooth line (7874, 5490)
    const P = (a, b) => { const f = b * (ys.length - 1), i = Math.min(ys.length - 2, Math.floor(f)), y = lerp(ys[i], ys[i + 1], f - i), Z = zCorner(y), x = xc(y), z0 = lerp(from(Math.min(y, YT)), 0.7280, ss(1.330, 1.350, y)), N = Math.max(nearEdge(y) + 0.0006, x + r + 0.001), c = a * 16, t = c < 1 ? c * 6 / 7 : (c + 5) / 7, F = 0.75 * ss(1.345, 1.370, y); return t < 1 ? [x, y, s * lerp(z0, Z - r, t)] : t < 2 ? [x + r * (1 - Math.cos((t - 1) * Math.PI / 2)), y, s * (Z - r + r * lerp(Math.sin((t - 1) * Math.PI / 2), 1 - Math.cos((t - 1) * Math.PI / 2), F))] : [lerp(x + r, N, t - 2), y, s * lerp(Z, nearZ(y), ss(0, 1, t - 2))]; };
    const q = gridOn(P, 16, 2 * ys.length - 2);      // (its flat front needs no columns)
    if (s < 0) { const I = q.index.array; for (let i = 0; i < I.length; i += 3) { const k = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = k; } const n = q.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    { const n = q.attributes.normal, I = q.index.array, k = 34 * 17 + 1; if (n.getX(k) > 0) { for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } } }
    put(g, q, tan, name, true);
    // the parting line between flank and end piece: a soft dark line printed over the joint. A real slit of 1 mm fell between the pixels from the open door and became a row of dots
    // (it lies on the end piece's rolled edge, which stays in sight over the flank from the seat as well as from the door)
    { const l = label('parting', 64, 24, (c, W, H) => { const g = c.createLinearGradient(0, 0, W, 0); for (const [q, a] of [[0, 0], [0.36, 0], [0.455, 0.76], [0.50, 0.90], [0.545, 0.76], [0.64, 0], [1, 0]]) g.addColorStop(q, `rgba(20,14,9,${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }, false);
      const o = skin(RUNGS(yLow).map((y) => { const x0 = xc(y) + r, e = nearEdge(y), x = Math.max(e - 0.0006, x0), z = nearZ(y); return [[x, y, s * (lerp(zCorner(y), z, ss(0, 1, (x - x0) / (e + 0.0006 - x0))) + 0.0002)], [e + 0.0006, y, s * (z + 0.0011)], [e + 0.0024, y, s * (z + 0.0024)]]; }), [-0.4, 0, s]), uv = o.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, lerp(l.u0, l.u1, [0.30, 0.50, 0.72][i % 3]), (l.v0 + l.v1) / 2); put(g, o, l.m, 'dashParting').receiveShadow = false; }
    // underneath: folded back, so the edge is never paper thin
    put(g, skin([0, 0.5, 1, 1.25, 1.5, 1.75, 2].map((k) => { const Z = zCorner(yLow), a = Math.max(0, k - 1) * Math.PI / 2, z = s * (k < 1 ? lerp(from(yLow), Z - r, k) : Z - r + (r - 0.0006) * Math.sin(a)), x = xL(yLow, yc) + back + r - r * Math.cos(a) + 0.0004; return [[x - 0.0010, yLow + 0.0020, z], [x, yLow, z], [x + 0.004, yLow - 0.0010, z], [x + 0.022, yLow + 0.0010, z], [x + 0.0235, yLow + 0.0120, z]]; }), [0, -1, 0]), tan, 'dashUnder');
  };

  // =============================================================== driver's side
  {
    const YM = 1.3290, F = flat(g, X0, 0, 0), zO = -0.7560, zI = -0.1580;
    const HB = [[-0.7440, -0.6160, 1.2480, 1.3260], [-0.7440, -0.7020, 1.1835, 1.2070], [-0.6870, -0.6565, 1.1690, 1.2105]];                      // lamp panel, parking brake, pedal rocker: each sits in a soft hollow
    const rect = HB.map(([a, b, c, d], i) => sdf([fillet([[-b - 0.0045, c - 0.0045], [-a + 0.0045, c - 0.0045], [-a + 0.0045, d + 0.0045], [-b - 0.0045, d + 0.0045]], i ? 0.006 : 0.011, 5)])), deep = [0.0052, 0.0050, 0.0045];
    // from the parking brake a shallow step runs down and toward the middle (5490)
    // beside the stack the block's face draws back a little and passes behind the panel with the four keys, which stands 1 to 2 cm in front of it (7875, 5806)
    const zS = -0.1836, drawn = (u, y) => 0.0060 * ss(0.270, 0.1900, u) * ss(1.140, 1.196, y);
    const nf = (u, y) => X0 - drawn(u, y) - (u > 0.700 && y > 1.305 ? lerp(xL(Math.min(y, YT), yCrease(-u)), behind(y, yCrease(-u)), ss(0.700, 0.716, u)) : xL(y, yCrease(-u))) - rect.reduce((m, f, i) => Math.max(m, deep[i] * ss(-0.0050, 0.0045, f(u, y))), 0);
    const hole = fillet([[0.5730, 1.352], [0.5730, 1.1990], [0.4300, 1.1870], [0.3520, 1.1800], [0.3140, 1.2120], [0.3185, 1.2760], [0.3060, 1.3030], [0.2200, 1.3090], [0.1400, 1.3110], [0.1400, 1.352]], [0, 0.014, 0.05, 0.030, 0.022, 0.018, 0.018, 0.02, 0, 0], 6);
    const outer = [[-zO, LOW.L], [-zI, LOW.L], [-zI, 1.1870], [-zS, 1.1960], [-zS, YM], [0.7120, YM], [0.7300, 1.3440], [0.7470, 1.3610], [-zO, 1.3420]];      // (its outer top stays inside the flat part of the corner piece behind it)
    const wall = (u, y) => X0 - (y < 1.205 && u > 0.325 ? 3.5600 : 3.5400);
    put(F, relief(outer, [hole], nf, { roll: 0.0065, rollOuter: 0, skirt: null, holeSkirt: wall, cell: 0.0135, step: 0.012, k: 4, skip: (u, y) => y > YM - 0.002, fine: (u, y) => Math.abs(y - yCrease(-u)) < 0.016 || rect.some((f) => Math.abs(f(u, y)) < 0.012) || (u < 0.200 && y < 1.33) || (u > 0.695 && y > 1.300) }), tan, 'lowerDashL', true);
    // its end beside that plate
    put(g, skin([1.1870, 1.1960, 1.2200, 1.2500, 1.2800, 1.3100, YM].map((y) => { const z = y < 1.19 ? zI : zS, x = xL(y, yCrease(z)) + drawn(-z, y); return [[x, y, z], [x + 0.0300, y, z + 0.0004], [3.5400, y, z + 0.0008]]; }), [0, 0, 1]), tan, 'dashPanelEnd');
    corner(-1, () => 0.7520, LOW.L, yCrease(-0.756), 0.00025, 'dashCornerL');
    put(g, skin([zO, -0.5, -0.33, zI].map((z) => { const x = xL(LOW.L, yCrease(z)) + 0.0002; return [[x - 0.0012, LOW.L + 0.0020, z], [x + 0.0002, LOW.L - 0.0002, z], [x + 0.004, LOW.L - 0.001, z], [x + 0.022, LOW.L + 0.001, z], [x + 0.0235, LOW.L + 0.012, z]]; }), [0, -1, 0]), tan, 'dashUnder');
    // from its hem a plain felt cover like the passenger's runs on to the toe board; the pedals' arms go up through it (nothing but black to be seen there in 5490, so inferred)
    put(g, skin([-0.768, -0.60, -0.42, -0.224].map((z) => { const x = xL(LOW.L, yCrease(z)); return [[x + 0.0215, LOW.L + 0.0060, z], [x + 0.034, LOW.L + 0.0085, z], [3.72, LOW.L + 0.0110, z], [3.932, LOW.L + 0.0190, z]]; }), [0, -1, 0]), DM.felt(), 'dashCoverL');
    // the ledge behind the lip, and the black space over it
    // (it begins inside the opening: 0.2 mm beside it there is no wall to follow, and its first point stood 9 m high, a tan pole through dash and roof)
    // the ledge goes on where the opening's own wall ends, in the same line: laid over that wall as a sheet of its own the two cut through each other in waves (owner, 732)
    { const floor = (u) => { let y = 9; for (let i = 0; i < hole.length; i++) { const a = hole[i], b = hole[(i + 1) % hole.length], k = (u - a[0]) / (b[0] - a[0]); if (k >= 0 && k <= 1) y = Math.min(y, a[1] + (b[1] - a[1]) * k); } return y; };
      put(g, skin(Array.from({ length: 25 }, (_, i) => { const u = lerp(0.5728, 0.3260, i / 24), y = floor(u); return [[3.5590, y, -u], [3.5680, y + 0.0004, -u], [3.5770, y + 0.0030, -u], [3.5850, y + 0.0085, -u], [3.5900, y + 0.0170, -u]]; }), [0, 1, 0]), tan, 'kneeLedge'); }
    const cav = DM.cavity(); put(g, skin([[-0.600, 0], [-0.590, 1], [-0.300, 1], [-0.160, 1]].map(([z, k]) => [[3.5880, 1.172, z], [3.605 + 0.025 * k, 1.198, z], [3.64, 1.36, z], [3.50, 1.362, z]]), [-1, 0, 0]), cav, 'kneeCavity');
    put(g, skin([1.19, 1.355].map((y) => [[3.53, y, -0.5950], [3.64, y, -0.5950]]), [0, 0, 1]), cav, 'kneeCavity'); put(g, skin([1.19, 1.355].map((y) => [[3.535, y, -0.3000], [3.64, y, -0.2900]]), [0, 0, -1]), cav, 'kneeCavity');

    // lamp switches: ribbed upper third, a glossy plate with knob and keys under it (5490)
    const H = frame(3.4580, 1.2870, -0.6800, -0.085), tilt = { lw: 0.0125, lh: 0.0096 };
    plate(roundedRectShape(0.1280, 0.0780, 0.0085), 0.0040, 0.012, 0.0024, DM.satin(), 'lampPanel', H, 3);
    // four low waves that run out flat at both ends (5490)
    surf([[-0.0600, 0], [-0.0565, 0.35], [-0.0500, 1], [0.0480, 1], [0.0560, 0.35], [0.0600, 0]].map(([x, k]) => Array.from({ length: 33 }, (_, i) => [x, 0.0355 - i * 0.00069, 0.00415 + k * 0.0004 * (1 - Math.cos((i / 32) * Math.PI * 8))])), [0, 0, 1], DM.satin(), 'lampRib', H);
    plate(roundedRectShape(0.1215, 0.0465, 0.0070, { cx: 0, cy: -0.0130 }), 0.0056, 0.006, 0.0012, DM.piano(), 'lampPlate', H);
    const hk = knob(0.0172, 0.0125, { grip: DM.dull(), slots: 44, bevel: 0.10 });      // black grip under a bright rim (5490)
    hk.position.set(-0.0145, -0.0150, 0.0054); hk.name = 'headlampKnob'; H.add(hk); out.controls.headlightKnob = hk;
    const fog = new THREE.Group(); fog.position.set(-0.0145, -0.0150, 0.0176); fog.name = 'fogButton'; H.add(fog); { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0112, 0.0116, 0.0024, 36), DM.piano()); c.rotation.x = Math.PI / 2; c.name = 'fogCap'; fog.add(c); } decal(label('fog', 110, 110, ICON.fog), 0.0120, 0.0120, 0, 0, 0.0014, 'fogIcon', fog); out.controls.fogBtn = fog;
    decal(label('lampSun', 70, 70, ICON.lampSun), 0.0080, 0.0080, -0.0330, 0.0030, 0.0060, 'lampSun', H);
    // which key is which (manual, p. 112; signs read in 5490): at the left the cargo lamp over the tailgate (pressed twice), at the right the spot lamp of the left mirror over that of the right one
    out.controls.cargoBtn = key(H, -0.0500, -0.0050, 0.0150, 0.0178, 0.0068, 'cargoLamp', ICON.cargoLamp, tilt); key(H, -0.0500, -0.0236, 0.0150, 0.0178, 0.0068, 'tailgate', ICON.tailgate, tilt);
    decal(label('lampPos', 90, 250, ICON.lampPos), 0.0128, 0.0356, 0.0142, -0.0130, 0.0060, 'lampPositions', H); ['off', 'parking', 'auto', 'on'].forEach((m, i) => add(lamp('head' + m, 'amber', 0.0027, 0.0016), H, 0.0086, -0.0130 + 0.0178 - (32 + i * 62) / 250 * 0.0356, 0.0061, 'lampPosition'));      // one lamp beside each position, lit where the knob stands: off, parking, auto, on
    key(H, 0.0312, -0.0045, 0.0158, 0.0178, 0.0068, 'dimUp', ICON.dimUp, tilt); key(H, 0.0312, -0.0230, 0.0158, 0.0178, 0.0068, 'dimDn', ICON.dimDn, tilt);
    key(H, 0.0505, -0.0040, 0.0158, 0.0178, 0.0068, 'spotLeft', ICON.spotLeft, tilt); key(H, 0.0505, -0.0225, 0.0158, 0.0178, 0.0068, 'spotRight', ICON.spotRight, tilt);
    // parking brake lever; the pedal rocker beside it, higher and nearer the middle
    { const P = frame(xL(1.1955), 1.1955, -0.7230, -0.215); out.keys.parkBrake = plate(shapeFrom(fillet([[-0.0205, -0.0118], [0.0200, -0.0118], [0.0215, 0.0118], [-0.0205, 0.0118]], 0.0026, 4)), 0.0046, 0.014, 0.0026, DM.key(), 'parkBrakeLever', P, 3); decal(label('epb', 230, 100, ICON.epb), 0.0310, 0.0135, 0, 0.0002, 0.0050, 'parkBrakeIcon', P); }
    { const P = frame(xL(1.1900) + 0.001, 1.1900, -0.6718, -0.28); out.keys.pedalRocker = plate(roundedRectShape(0.0290, 0.0390, 0.0045), 0.0042, 0.012, 0.0026, DM.key(), 'pedalRocker', P, 3); decal(label('pedal', 100, 190, ICON.pedal), 0.0140, 0.0266, 0, 0, 0.0046, 'pedalRockerIcon', P); }
  }

  // =============================================================== glovebox
  {
    const at = (P) => (y) => { let i = 1; while (i < P.length - 1 && P[i][0] > y) i++; const [a, b] = [P[i - 1], P[i]]; return lerp(a[1], b[1], (a[0] - y) / (a[0] - b[0])); };
    const zi = at([[1.334, 0.2600], [1.322, 0.2480], [1.306, 0.2385], [1.286, 0.2350], [1.262, 0.2400], [1.2365, 0.2530], [1.2000, 0.2645], [1.1745, 0.2690], [1.1580, 0.2660], [1.1400, 0.2592], [1.1200, 0.2508], [1.1000, 0.2432], [1.0800, 0.2380], [1.0600, 0.2356], [1.0400, 0.2358], [1.0200, 0.2385], [1.0040, 0.2420]]), zo = at([[1.334, 0.7220], [1.325, 0.7310], [1.300, 0.7440], [1.264, 0.7530], [1.187, 0.7640], [1.107, 0.7610], [1.004, 0.7450]]);
    corner(1, (y) => zo(y) + 0.0012, LOW.R, CREASE, 0, 'dashCornerR');
    // the seam to the corner and the slit beside the console end in the dark
    put(g, skin([1.334, 1.306, 1.264, 1.225, 1.187, 1.147, 1.107, 1.055, 1.0065].map((y) => [[xL(y) + 0.0172, y, zo(y) - 0.0016], [xL(y) + 0.0172, y, zo(y) + 0.0016], [xL(y) + 0.0172, y, zo(y) + 0.0016], [xL(y) + 0.0003, y, zo(y) + 0.0016]]), [-1, 0, -1]), DM.dull(), 'dashSeamBack');
    put(g, skin([1.000, 1.040, 1.075, 1.096, 1.117, 1.143, 1.1745, 1.2365, 1.262].map((y) => [[3.6485, y, 0.2200], [3.6485, y, zi(y) + 0.0020]]), [-1, 0, 0]), DM.dull(), 'dashGapBack');
    const hx = xL(LOW.R) + 0.001, hy = LOW.R + 0.004, zc = (0.2350 + 0.7640) / 2, hinge = new THREE.Group(); hinge.name = 'glovebox'; hinge.position.set(hx, hy, zc); g.add(hinge);
    const f = flat(hinge, X0 - hx, -hy, -zc), Y = [1.334, 1.322, 1.306, 1.286, 1.262, 1.2365, 1.20, 1.1745, 1.158, 1.140, 1.120, 1.100, 1.080, 1.060, 1.040, 1.020, LOW.R], G = 0.0010;
    const outline = [...Y.map((y) => [-zo(y) + G, y]), ...Y.slice().reverse().map((y) => [-zi(y), y])];
    // handle: a shallow recess with one well rounded corner; in its left two thirds the paddle, flush, with the lock in it; right of it an open finger pocket
    const rec = fillet([[-0.3000, 1.2305], [-0.4215, 1.2330], [-0.4110, 1.2665], [-0.3050, 1.2685]], [0.020, 0.004, 0.008, 0.009], 6), rs = sdf([rec]);
    const nd = (u, y) => X0 - xL(y);
    put(f, relief(outline, [rec], nd, { roll: 0.0022, holeSkirt: (u, y) => nd(u, y) - 0.0150, skirt: (u, y) => X0 - xL(y) - 0.016, cell: 0.019, k: 3, step: 0.016, fine: (u, y) => Math.abs(rs(u, y)) < 0.008 || (y > 1.158 && y < 1.186) || y > 1.300, rows: [[1.1683, 1.1724, 1.1766, 1.1807]] }), tan, 'gloveboxDoor', true);
    put(f, skin(Array.from({ length: 9 }, (_, i) => Array.from({ length: 7 }, (_, j) => { const u = lerp(-0.297, -0.426, i / 8), y = lerp(1.2275, 1.2715, j / 6); return [u, y, -(nd(u, y) - 0.0140 + 0.0050 * ss(-0.408, -0.420, u) + 0.0040 * (ss(1.236, 1.229, y) + ss(1.260, 1.268, y)))]; })), [0, 0, -1]), tan, 'gloveboxHandleWell');
    { const pad = fillet([[-0.3022, 1.2326], [-0.3765, 1.2336], [-0.3728, 1.2652], [-0.3066, 1.2664]], [0.0185, 0.003, 0.003, 0.0075], 6), nz = (u, y) => X0 - xL(y) + 0.0002; put(f, relief(pad, [], nz, { roll: 0.0014, skirt: (u, y) => nz(u, y) - 0.0125, cell: 0.012, step: 0.008 }), tan, 'gloveboxPaddle', true);
      const c = [-0.3205, 1.2495], n = nz(...c), L = new THREE.Group(); L.position.set(c[0], c[1], -n); L.rotation.x = -0.218; f.add(L); const disc = (r, z, m, name, r2 = r) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, 0.0020, 30), m); o.rotation.x = -Math.PI / 2; o.position.z = -z; o.name = name; L.add(o); };
      disc(0.0100, -0.0005, TM.chrome(), 'gloveboxLockRing'); disc(0.0094, -0.0003, DM.piano(), 'gloveboxLock'); const sl = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.0070, 0.0006), DM.silver()); sl.position.set(0, -0.0006, -0.0009); sl.rotation.z = 0.5; sl.name = 'gloveboxKeyway'; L.add(sl); }
    // the hole behind it: dark walls that follow the door's outline, closed at the back
    { const O = dense(outline, 0.05, true).map(([u, y]) => [-u, y]), rows = O.map(([z, y]) => { const e = z < 0.5 ? 0.0015 : -0.0015; return [[xL(y) + 0.0165, y, z - e], [3.80, Math.max(1.02, y), z - e]]; }); rows.push(rows[0]); put(g, skin(rows, (p) => [0, 1.17 - p[1], 0.5 - p[2]]), DM.liner(), 'gloveboxHousingBox'); put(g, fan(rows.slice(0, -1).map((r) => [r[1][0], r[1][1], -r[1][2]]), [-1, 0, 0]), DM.liner(), 'gloveboxHousingBack'); }
    // bucket, in the hinge's frame (x into the dash, y up): inner skin of the door, floor, back, cheeks. Everything stays within R of the hinge, so it clears the opening
    const lin = DM.liner(), R = 0.297, W = 0.196, W0 = 0.2420, dx = (y) => xL(hy + y) - hx, ZC = 0.5250 - zc;      // straight-sided, between the door's slanting edges
    const front = [0.312, 0.290, 0.250, 0.210, 0.175, 0.160, 0.130, 0.095, 0.060, 0.034].map((y) => [dx(y) + 0.0185, y]), sec = [...front, [dx(0.018) + 0.030, 0.0150], [0.040, 0.0085], [0.085, 0.0085], [0.104, 0.0120], [0.112, 0.0220], [0.112, 0.090], [0.111, 0.140]];
    const shellOf = (off, flip) => loft([-1, -0.5, 0, 0.5, 1].map((q) => sec.map(([x, y], i) => { const a = sec[Math.max(0, i - 1)], b = sec[Math.min(sec.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x + ((b[1] - a[1]) / l) * off, y - ((b[0] - a[0]) / l) * off, q * W - ZC]; })), { flip });
    put(hinge, shellOf(0, true), lin, 'gloveboxBucket'); put(hinge, shellOf(0.0028, false), lin, 'gloveboxBucketOuter', true);
    { const rows = Array.from({ length: 15 }, (_, i) => { const y = lerp(LOW.R + 0.003, YT - 0.002, i / 14); return [-zo(y) + 0.003, -zi(y) - 0.003].map((u) => [u, y, X0 - xL(y) - 0.0155]); }); put(f, loft(rows), lin, 'gloveboxDoorBack'); }      // closes the door's skin behind the bucket
    { const arc = [], a0 = Math.asin(0.142 / R), a1 = Math.PI / 2 + 0.36; for (let i = 0; i <= 16; i++) { const a = lerp(a0, a1, i / 16); arc.push([Math.min(0.1120, R * Math.cos(a)), R * Math.sin(a)]); } const pts = [[dx(0.012) + 0.020, 0.0060], [0.104, 0.0060], [0.1120, 0.014], ...arc.filter(([x, y]) => x > dx(Math.min(0.32, y)) + 0.016), ...front.map(([x, y]) => [x - 0.003, y]).filter(([, y]) => y < 0.285)], ck = shapeFrom(pts); for (const s of [-1, 1]) { const c = slab(ck, 0.0032, 0.001, lin, 1); c.position.z = ZC + s * W + 0.0016; c.name = 'gloveboxCheek'; hinge.add(c); } }
    put(hinge, bead([-1, 0, 1].map((q) => [0.1112, 0.1405, q * W - ZC]), 0.0022, { seg: 6 }), lin, 'gloveboxLip');
    { const m = rbox(0.070, 0.003, 2 * W - 0.03, lin, { r: 0.0012 }); m.position.set(0.064, 0.0102, ZC); m.name = 'gloveboxMat'; hinge.add(m); }
    contents(hinge, put, dx, ZC);
    out.glovebox = hinge;
  }
}

/** what lives in there: owner's manual wallet, registration envelope, a pen */
function contents(hinge, put, dx, ZC) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const q = c.getContext('2d');   // left half: manual cover, right half: envelope
  q.fillStyle = '#15171b'; q.fillRect(0, 0, 512, 512); q.strokeStyle = '#2b2e35'; q.lineWidth = 6; q.strokeRect(14, 14, 484, 484); q.fillStyle = '#c9ccd2'; q.textAlign = 'center'; q.font = '600 44px Arial'; q.fillText("OWNER'S", 256, 220); q.fillText('MANUAL', 256, 274); q.font = '26px Arial'; q.fillStyle = '#8b9099'; q.fillText('2025', 256, 330);
  q.fillStyle = '#c9c3b4'; q.fillRect(512, 0, 512, 512); q.strokeStyle = '#a9a292'; q.lineWidth = 3; q.beginPath(); q.moveTo(512, 0); q.lineTo(768, 190); q.lineTo(1024, 0); q.stroke(); q.fillStyle = '#3a3d42'; q.font = '600 30px Arial'; q.fillText('REGISTRATION', 768, 330); q.fillText('& INSURANCE', 768, 368);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const paper = new THREE.MeshStandardMaterial({ name: 'gloveboxPaper', roughness: 0.82, map: tx });
  const card = (w, h, d, u0, u1, name, x, y, z, tilt) => { const b = new THREE.BoxGeometry(w, h, d), uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) { const big = i >= 16; uv.setXY(i, big ? lerp(u1, u0, uv.getX(i)) : lerp(u0 + 0.01, u0 + 0.02, uv.getX(i)), big ? 1 - uv.getY(i) : 0.02); } b.rotateY(Math.PI / 2); const m = put(hinge, b, paper, name, true); m.position.set(x, y, ZC + z); m.rotation.z = tilt; };
  // both lie flat against the inner skin of the slanting door, their lower edge where that skin turns into the floor: so they rest on it with the door open too
  const lean = (h, d) => { const y0 = 0.0345, t = Math.atan(0.948), s = Math.sin(t), k = Math.cos(t), x0 = dx(y0) + 0.0185; return [x0 - s * h / 2 + k * (d / 2 + 0.0003), y0 + k * h / 2 + s * (d / 2 + 0.0003), t]; };
  { const [x, y, t] = lean(0.150, 0.024); card(0.205, 0.150, 0.024, 0, 0.5, 'ownersManual', x, y, -0.082, t); } { const [x, y, t] = lean(0.110, 0.0035); card(0.170, 0.110, 0.0035, 0.5, 1, 'registrationEnvelope', x, y, 0.098, t); }
  const pen = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.128, 4, 12), DM.piano()); pen.rotation.x = Math.PI / 2; pen.position.set(0.0850, 0.0165, ZC + 0.05); pen.name = 'pen'; hinge.add(pen);
}
