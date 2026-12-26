// 2025 Super Duty Lariat instrument panel, from photos 7875, 7874, 5806, 5490, 5488, 7664, 1524, 1527, 0119 and 0111. Sizes and
// places were triangulated from those photos (docs/photo-cameras.json), most of them to 2 or 3 mm.
// The pod: a satin frame with a bright inner line stands round cluster, SYNC screen and two tall vents, a soft spine running
// back from it to the windshield (dash-top.js). Beside it a soft pad rolls over the brushed door of the upper glovebox. One
// brushed band makes the shelf under both (SUPER DUTY), comes forward round the foot of the screen, and curls up round each
// end vent, where a chrome clasp holds it. Under the band: the black centre stack and the tan knee panels (dash-low.js).
// Face parts are authored in a frame with a = right, b = up the face, c = toward the seats. Everything is made where it ends up.
import * as THREE from 'three';
import { TM, decalMat } from './mats.js';
import { roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { fillet, relief } from './sculpt.js';
import { buildDashTop } from './dash-top.js';
import { buildDashEnds } from './dash-end.js';
import { buildKnee } from './dash-low.js';
import { DM, ss, lerp, label, labelMat, labelMesh, lamp, fold, skin, sweepRows, knob, vent, std, toFront, threadRibbon } from './dash-kit.js';
import { ICON, superDuty } from './dash-icons.js';
export { label, labelMesh } from './dash-kit.js';
export { buildWheel, buildColumn } from './dash-wheel.js';

const TAU = 0.12, FX = 3.457, FY = 1.322, sT = Math.sin(TAU), cT = Math.cos(TAU);   // face plane: 7° rake, origin on the centreline
const toW = (a, b, c) => [FX + b * sT - c * cT, FY + b * cT + c * sT, a];
const rr = (w, h, r, cx = 0, cy = 0, n = 8) => fillet([[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]], r, n);
/** piecewise linear through [x, v] points */
const lin = (P) => Object.assign((x) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) return lerp(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); return P[P.length - 1][1]; }, { P });
// The faces are not flat across: between cluster and screen they fall back into a shallow valley, and the stack's outlets turn toward the passenger.
// Left of the stack its face goes on as a narrow panel turned 18 degrees toward the driver, up to the tan block (corners, legends, levers and knob triangulated from 7875, 5806, 5490 and 0119, 1 to 3 mm).
const SIDE_A = -0.1450, SIDE_K = 0.32, sideFall = (a) => { const d = SIDE_A - a; return SIDE_K * (d + Math.hypot(d, 0.0018)) / 2; };
const VALLEY = lin([[-0.600, 0], [-0.300, -0.021], [-0.240, -0.026], [-0.232, -0.026], [-0.140, 0]]), TURN = lin([[0.120, 0], [0.210, -0.0170]]);

export function buildDash(root, screens, out) {
  const g = new THREE.Group(); g.name = 'dash'; root.add(g);
  const add = (m, parent, x = 0, y = 0, z = 0, name = '') => { m.position.set(x, y, z); if (name) m.name = name; m.receiveShadow = true; parent.add(m); return m; };
  const frame = (x, y, z, tau) => {
    const f = new THREE.Group(), s = Math.sin(tau), c = Math.cos(tau);
    f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(s, c, 0), new THREE.Vector3(-c, s, 0)));
    f.position.set(x, y, z); g.add(f); return f;
  };
  const F = frame(FX, FY, 0, TAU);
  const box = (a0, a1, b0, b1, r) => roundedRectShape(a1 - a0, b1 - b0, r, { cx: (a0 + a1) / 2, cy: (b0 + b1) / 2 });
  const hole = (a0, a1, b0, b1, r) => roundedRectShape(a1 - a0, b1 - b0, r, { cx: (a0 + a1) / 2, cy: (b0 + b1) / 2, path: true });
  const poly = (pts) => new THREE.Path(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  /** face slab: outer face at c, thickness d, bevel b */
  const plate = (shape, c, d, b, m, name, parent = F, seg = 2) => add(slab(shape, d, b, m, seg), parent, 0, 0, c, name);
  const decal = (m, w, h, a, b, c, name, parent = F) => add(labelMesh(m, w, h), parent, a, b, c, name);
  const surf = (rows, out3, m, name, parent = F, opt) => { const o = add(new THREE.Mesh(skin(rows, out3, opt), m), parent, 0, 0, 0, name); o.castShadow = true; return o; };
  const keys = out.keys = {};                                      // every key and knob by its name, for cabin-keys.js
  /** push button with its legend; lights: its lamps as [name, colour, a, b, width, height] */
  const key = (parent, a, b, w, h, c, id, draw, { m = DM.key(), size = 0.82, r = 0.0012, lw = 0, lh = 0, d = 0.006, x = 0, y = 0, lights = [] } = {}) => {
    const k = keys[id] = new THREE.Group(); k.name = id + 'Key'; k.position.set(a, b, c); parent.add(k); plate(roundedRectShape(w, h, r), 0, d, 0.0007, m, id + 'Cap', k);
    if (draw) { const W = lw || w * size, H = lh || h * size, px = 6400; decal(label(id, Math.round(W * px), Math.round(H * px), draw), W, H, x, y, 0.0004, id + 'Icon', k); }
    for (const [name, colour, la, lb, lampW, lampH] of lights) add(lamp(name, colour, lampW, lampH), k, la, lb, 0.0004, 'keyLamp'); return k;
  };
  /** fold everything in `list` (children of F) along the kinks of f(a) */
  const bend = (list, f) => { for (const o of list) o.traverse((m) => { if (!m.isMesh) return; m.updateMatrix(); let ax = 0; for (let p = m; p !== F && p !== K; p = p.parent) ax += p.position.x; m.geometry = fold(m.geometry, f.P.map(([x, v]) => [x - ax, v])); }); };
  let K = null;

  // ================================================================== the pod
  const IN = fillet([[-0.640, 0.030], [-0.640, 0.2475], [0.2085, 0.2475], [0.2085, 0.030]], [0, 0.080, 0.068, 0], 14, false);
  const outward = (p) => [p[0] - Math.max(-0.52, Math.min(0.09, p[0])), Math.max(0, p[1] - 0.12), 0.02];
  surf(sweepRows(IN, [[0.0036, -0.004], [0.0036, 0.0048], [0.0040, 0.0066], [0.0060, 0.0084], [0.0100, 0.0084], [0.0140, 0.0066], [0.0175, 0.0026], [0.0192, -0.0030], [0.0200, -0.0100], [0.0203, -0.0300], [0.0205, -0.0640], [0.0200, -0.0652], [0.0170, -0.0655]]), (p) => { const o = outward(p); return [o[0], o[1], 0.05]; }, DM.frame(), 'podFrame');
  surf(sweepRows(IN, [[-0.0014, -0.008], [-0.0014, 0.0030], [-0.0004, 0.0047], [0.0012, 0.0052], [0.0028, 0.0047], [0.0037, 0.0030], [0.0037, -0.004]]), [0, 0, 1], TM.chrome(), 'podAccent');
  // between the bright line and the face: a dark glossy channel (5488)
  surf(sweepRows(IN, [[-0.0014, 0.0010], [-0.0020, -0.0100], [-0.0050, -0.0150], [-0.0090, -0.0165], [-0.0110, -0.0400]]), (p) => { const o = outward(p); return [-o[0], -o[1], 0.05]; }, DM.piano(), 'podReveal');
  // soft spine: a stitched band behind the frame, up to the seam where dash-top.js goes on
  const D0 = 0.0186, C0 = -0.1125;
  surf(sweepRows(IN, [[0.0160, -0.0655], [D0 - 0.0010, -0.0664], [D0, -0.0680], [D0 + 0.0002, -0.0900], [D0, C0 + 0.0016], [D0 - 0.0012, C0 + 0.0002], [D0 - 0.0060, C0]]), outward, DM.pad(), 'podSpine');
  surf(sweepRows(IN, [[D0 - 0.0040, C0 + 0.001], [D0 - 0.0042, C0 - 0.004]]), outward, DM.seam(), 'podSpineSeam');                                    // the dark ground of the seam
  { const rows = sweepRows(IN, [[D0 + 0.0006, C0 + 0.0024], [D0 + 0.0005, C0 + 0.0060]]).filter((_, i) => i); const fineR = []; rows.forEach((r, i) => { if (i) { const p = rows[i - 1], n = Math.max(1, Math.ceil(Math.hypot(r[0][0] - p[0][0], r[0][1] - p[0][1]) / 0.03)); for (let k = 1; k <= n; k++) fineR.push(r.map((q, j) => q.map((v, m) => lerp(p[j][m], v, k / n)))); } else fineR.push(r); }); add(new THREE.Mesh(threadRibbon(fineR, outward, 0.0034), DM.thread()), F, 0, 0, 0, 'spineStitch'); }

  buildDashTop(g, { FX, FY, sT, cT, d: D0, c: C0, IN, label, labelMesh });

  // ------------------------------------------------------------- pod faces
  const valley = [], put = (o) => { valley.push(o); return o; };
  const OPEN = fillet([[-0.619, 0.093], [-0.281, 0.093], [-0.281, 0.180], [-0.316, 0.221], [-0.596, 0.221], [-0.619, 0.200]], [0.032, 0.028, 0.030, 0.030, 0.024, 0.024], 7), CF = -0.0085;
  {
    // the cluster's face, cut away round the column below the opening (7664)
    const o = sweepRows(IN, [[-0.0090, 0]]).map((r) => r[0].slice(0, 2)).filter((p) => p[0] < -0.2368); const s = shapeFrom([...o, [-0.2362, o[o.length - 1][1]], [-0.2362, 0.0468], [-0.338, 0.0468], [-0.338, 0.062], [-0.350, 0.0830], [-0.565, 0.0830], [-0.578, 0.062], [-0.578, 0.030]].reverse()); s.holes.push(poly(OPEN));
    put(plate(s, CF, 0.012, 0.0014, DM.satin(), 'dashFace'));
    // a deep moulded hood, wider toward the driver, its rim a faint bright line; with the cluster on it is lit from inside (0119, 5490)
    const BACK = fillet([[-0.5975, 0.0810], [-0.3045, 0.0810], [-0.3045, 0.1920], [-0.3200, 0.2150], [-0.5835, 0.2150], [-0.5975, 0.2020]], [0.006, 0.006, 0.016, 0.012, 0.012, 0.012], 7);      // where it meets the display's glass, point for point like OPEN: straight walls between the two, closed in the corners
    const ds = [[0, CF - 0.0004], [0.045, CF - 0.0016], [0.13, CF - 0.0080], [0.37, -0.0450], [0.65, -0.0800], [0.93, -0.1130], [1, -0.1310]], mid = [(OPEN[0][0] + OPEN[OPEN.length >> 1][0]) / 2, 0.152];
    const inset = ds.map(([t]) => OPEN.map((p, i) => [lerp(p[0], BACK[i][0], t), lerp(p[1], BACK[i][1], t)])); for (const L of inset) L.push(L[0]);
    const hood = put(surf(inset[0].map((_, i) => ds.map(([, c], j) => [...inset[j][i], c])), (p) => [mid[0] - p[0], mid[1] - p[1], 0], clusterHood(), 'clusterTunnel')); { const uv = hood.geometry.attributes.uv, P = hood.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, Math.min(1, Math.max(0, -P.getZ(i) / 0.125))); }
    screens.lit(clusterHood());
    put(surf(inset[0].map((_, i) => [[0.10, CF + 0.0002], [-0.10, CF + 0.0010], [-0.55, CF + 0.0010], [-0.75, CF]].map(([k, c]) => { const p = inset[0][i], q = inset[2][i]; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, c]; })), [0, 0, 1], std('clusterLip', { color: 0x6b6e73, roughness: 0.35, metalness: 0.7 }), 'clusterLip'));
  }
  const cc = [3.6035, 1.4445, -0.4515], C = frame(cc[0], cc[1], cc[2], 0.21);
  plate(roundedRectShape(0.360, 0.150, 0.030), 0, 0.006, 0.001, DM.piano(), 'clusterGlass', C);
  out.clusterScreen = add(new THREE.Mesh(new THREE.PlaneGeometry(0.292, 0.108), screens.clusterMat), C, 0, -0.0010, 0.0016, 'clusterScreen');

  // centre surround: one raised panel holding the two tall vents, the screen, the switch bar above it and the release plate under the right-hand vent
  const VL = { a0: -0.2050, a1: -0.1625, b0: 0.0985, b1: 0.2070, n: 9 }, VR = { a0: 0.1250, a1: 0.1915, b0: 0.1060, b1: 0.2085, n: 9 };
  {
    const top = 0.2475 - 0.0072, o = fillet([[-0.2345, 0.0265], [0.2000, 0.0265], [0.2000, top], [-0.2310, top]], [0, 0, 0.0600, 0.002], 12), s = shapeFrom(o); for (const v of [VL, VR]) s.holes.push(hole(v.a0, v.a1, v.b0, v.b1, 0.004));
    const bar = fillet([[-0.1430, 0.2175], [0.1200, 0.2175], [0.1375, 0.2392], [-0.1435, 0.2392]].reverse(), 0.0016, 3); s.holes.push(poly(bar), hole(0.1340, 0.2005, 0.0385, 0.1030, 0.007)); put(plate(s, -0.0015, 0.014, 0.0026, DM.frame(), 'podSurround', F, 3));
    // the bar's floor: falling away from its top edge, then a flat strip that carries the switches
    surf([[-0.1445, -0.1445, 0], [-0.1375, -0.1375, 1], [0.1160, 0.1265, 1], [0.1215, 0.1390, 0]].map(([lo, hi, k]) => [[hi, 0.2410, -0.0030], [lerp(lo, hi, 0.55), lerp(0.2300, 0.2300, k), -0.0030 - 0.0085 * k], [lerp(lo, hi, 0.50), 0.2292, -0.0030 - 0.0090 * k], [lo, 0.2160, -0.0030 - 0.0078 * k]]), [0, 0, 1], clusterHood(), 'podBar').geometry.attributes.uv.array.fill(0.22);      // catches a little of the displays' light (0119)
    // release plate: a flush panel in a fine dark joint, with the dished button of the upper glovebox (7874, 7875)
    plate(box(0.1340, 0.2005, 0.0385, 0.1030, 0.007), -0.0100, 0.002, 0.0002, DM.seam(), 'releaseJoint');
    const dish = [0.1660, 0.0722], rp = box(0.1346, 0.1999, 0.0391, 0.1024, 0.0064); rp.holes.push(hole(dish[0] - 0.0260, dish[0] + 0.0260, dish[1] - 0.0155, dish[1] + 0.0155, 0.0060)); plate(rp, -0.0022, 0.010, 0.0010, DM.frame(), 'releasePlate', F, 2);
    const ds = [[0, -0.0036], [0.0014, -0.0066], [0.0040, -0.0082], [0.0046, -0.0120]], L = ds.map(([d]) => { const p = rr(0.0520 - 2 * d, 0.0310 - 2 * d, 0.0060 - d * 0.6, ...dish, 6); p.push(p[0]); return p; });
    surf(L[0].map((_, i) => ds.map(([, c], j) => [...L[j][i], c])), [0, 0, 1], DM.frame(), 'releaseDish');
    out.controls.upperBoxBtn = key(F, dish[0], dish[1], 0.0415, 0.0225, -0.0034, 'upperBox', ICON.glovebox, { m: DM.satin(), r: 0.003, lw: 0.0180, lh: 0.0132 });
  }
  { const V = new THREE.Group(); F.add(V); vent(V, { ...VL, c: 0.0012, tab: 0.024, tabAt: [-0.1838, 0.1530] }); put(V); }
  vent(F, { ...VR, c: -0.0005, tab: 0.032, tabAt: [0.1590, 0.1600] });
  // switch pair over the screen with its bright lip (5490, 7875): the exhaust brake ("the button above the touchscreen", manual p. 258) and hill descent control, each with its lamp over the sign (0119)
  { const P = new THREE.Group(); P.position.set(0.0010, 0.2290, -0.0085); P.rotation.x = -0.10; F.add(P);
    plate(shapeFrom(fillet([[-0.0305, -0.0092], [0.0205, -0.0092], [0.0290, 0.0092], [-0.0285, 0.0092]], 0.0020, 4)), 0.0050, 0.014, 0.0016, DM.piano(), 'podSwitchBase', P);
    for (const [i, id] of [[-1, 'exh'], [1, 'descent']]) key(P, -0.0022 + i * 0.0128, -0.0020, 0.0246, 0.0112, 0.0076, id, ICON[id], { lw: 0.0096, lh: 0.0080, y: -0.0010, lights: [[id, 'amber', -0.0012, 0.0042, 0.0062, 0.0013]] }); out.controls.exhaustBrake = keys.exh;
    plate(roundedRectShape(0.0540, 0.0030, 0.0012, { cx: 0.0004, cy: 0.0068 }), 0.0086, 0.006, 0.0010, DM.silver(), 'podSwitchLip', P); }

  // -------------------------------------------------------- 12" SYNC screen
  plate(box(-0.1370, 0.1270, 0.0310, 0.2090, 0.0060), 0.0012, 0.01, 0.0014, DM.piano(), 'syncGlass');
  out.syncScreen = add(new THREE.Mesh(new THREE.PlaneGeometry(0.2500, 0.1570), screens.syncMat), F, -0.0050, 0.1205, 0.0026, 'syncScreen');
  // trailer backup knob below the narrow vent (5806, 7875)
  { const k = knob(0.0205, 0.0230, { grip: DM.dull(), rim: DM.dull(), face: DM.dull(), slots: 12, bevel: 0.16 }); k.position.set(-0.1735, 0.0745, -0.0110); k.name = 'backupKnob'; F.add(k); keys.backup = k; decal(label('ptba', 120, 120, ICON.trailerKnob, false), 0.0260, 0.0260, -0.1735, 0.0745, 0.0123, 'backupKnobIcon'); }
  bend(valley, VALLEY);
  { const a = std('podApron', { color: 0x46484d, roughness: 0.34, metalness: 0.35 }), P = [[-0.232, 0.0560, -0.0290, 0.0398, -0.0122], [-0.205, 0.0480, -0.0215, 0.0346, -0.0046], [-0.175, 0.0385, -0.0110, 0.0274, 0.0024], [-0.146, 0.0315, -0.001, 0.0217, 0.0072], [-0.110, 0.0315, 0.0006, 0.0200, 0.0115], [0, 0.0315, 0.0006, 0.0205, 0.0140], [0.090, 0.0315, 0.0006, 0.0218, 0.0145], [0.126, 0.0315, 0.0002, 0.0240, 0.0110], [0.150, 0.0315, -0.0010, 0.0262, 0.0040], [0.175, 0.0312, -0.0020, 0.0285, -0.0010], [0.192, 0.0308, -0.0024, 0.0300, -0.0030]];
    const Q = Array.from({ length: 57 }, (_, i) => { const x = lerp(-0.232, 0.192, i / 56); return [x, ...[1, 2, 3, 4].map((k) => lin(P.map((p) => [p[0], p[k]]))(x))]; });
    surf(Q.map(([x, b1, c1, b0, c0]) => Array.from({ length: 7 }, (_, j) => { if (j > 5) return [x, b0 - 0.0120, c0 - 0.0010]; const t = j / 5, u = t * t; return [x, lerp(b0, b1, u * 0.75 + t * 0.25), lerp(c0, c1, 1 - (1 - t) * (1 - t))]; })), [0, 0.3, 1], a, 'podApron'); }       // the satin sill that swings from the foot of the screen down to the band (5488)

  buildBand({ F, surf, add, plate, out });

  // ----------------------------------------------- upper glovebox (door hinged under the pad; the bin behind it is inferred)
  {
    const a0 = 0.2170, a1 = 0.6060, hb = 0.1600, hc = -0.0260, pivot = new THREE.Group(), D = new THREE.Group(); pivot.name = 'upperGlovebox'; pivot.position.set(0, hb, hc); D.position.set(0, -hb, -hc); pivot.add(D); F.add(pivot);
    const S = [[0.1640, -0.0360], [0.1620, -0.0300], [0.1580, -0.0262], [0.1480, -0.0212], [0.1340, -0.0166], [0.1180, -0.0135], [0.1010, -0.0125], [0.0850, -0.0133], [0.0700, -0.0160], [0.0560, -0.0202], [0.0460, -0.0246], [0.0400, -0.0290], [0.0390, -0.0340]];
    const stA = [[a0, 1], [a0 + 0.0006, 0.45], [a0 + 0.0022, 0.12], [a0 + 0.0055, 0], [a0 + 0.12, 0], [a1 - 0.12, 0], [a1 - 0.0045, 0], [a1 - 0.0018, 0.12], [a1 - 0.0005, 0.45], [a1, 1]];
    const door = surf(stA.map(([a, e]) => S.map(([b, c]) => [a, b, c - 0.0055 * e])), [0, 0, 1], DM.panel(), 'upperBoxDoor', D);
    const back = surf([a0 + 0.001, a1 - 0.001].map((a) => S.map(([b, c]) => [a, b, c - 0.0105])), [0, 0, -1], DM.dull(), 'upperBoxBack', D);
    // slim chrome strip along the foot of the door, thinning to a point at the left, a short upturned tab at the right (7874)
    const cS = (b) => { for (let i = 1; i < S.length; i++) if (S[i][0] <= b) return lerp(S[i - 1][1], S[i][1], (b - S[i - 1][0]) / (S[i][0] - S[i - 1][0])); return -0.03; };
    const strip = surf([[0.2655, 0.0650, 0.05], [0.2760, 0.0580, 1], [0.41, 0.0568, 1], [0.528, 0.0556, 1], [0.5340, 0.0560, 1.5], [0.5595, 0.0575, 1.5]].map(([a, b, k]) => [[0.0026, 0], [0.0022, 0.0024], [0.0004, 0.0032], [-0.0020, 0.0027], [-0.0028, 0]].map(([v, c]) => [a, b + v * k, cS(b + v * k) + 0.0002 + c * k])), [0, 0, 1], TM.chrome(), 'upperBoxStrip', D);
    for (const m of [door, back, strip]) m.userData.noMerge = true;
    const bx = { a0: 0.2400, a1: 0.6000, b0: 0.0470, b1: 0.1540, c0: -0.0400, c1: -0.2000 }, loopA = [[bx.a0, bx.b0], [bx.a1, bx.b0], [bx.a1, bx.b1], [bx.a0, bx.b1], [bx.a0, bx.b0]], liner = DM.liner();
    surf(loopA.map(([a, b]) => [[a, b, bx.c0], [a, b, bx.c1], [(bx.a0 + bx.a1) / 2, (bx.b0 + bx.b1) / 2, bx.c1]]), [0, 0, 1], liner, 'upperBoxBin');
    const rim = box(0.2200, 0.6090, 0.0300, 0.1640, 0.004); rim.holes.push(hole(bx.a0, bx.a1, bx.b0, bx.b1, 0.006)); plate(rim, -0.0385, 0.004, 0.0008, DM.satin(), 'upperBoxRim');
    out.upperGlovebox = pivot;
  }

  // ---------------------------------------------------------- end vents
  for (const s of [-1, 1]) {
    const G = new THREE.Group(); if (s < 0) { G.scale.x = -1; } F.add(G);
    // the opening follows the ring's curve on its outer side; a dark joint and a bright edge stand toward the glovebox door
    const O = fillet([[0.6440, 0.0530], [0.7060, 0.0530], [0.7285, 0.0850], [0.7285, 0.1585], [0.6440, 0.1585]], [0.005, 0.022, 0.050, 0.024, 0.005], 7), pl = shapeFrom(fillet([[s < 0 ? 0.6400 : 0.6088, 0.026], [0.7400, 0.026], [0.7400, 0.170], [s < 0 ? 0.6400 : 0.6088, 0.170]], 0.002, 2)); pl.holes.push(poly(O));
    const right = (b) => { let r = 0.70; O.forEach((p, i) => { const q = O[(i + 1) % O.length]; if ((p[1] - b) * (q[1] - b) <= 0 && p[1] !== q[1]) r = Math.max(r, p[0] + (q[0] - p[0]) * (b - p[1]) / (q[1] - p[1])); }); return [0.6430, r + 0.001]; };
    plate(pl, -0.0275, 0.012, 0.0022, DM.satin(), 'endVentFace', G, 3);
    vent(G, { a0: 0.6440, a1: 0.7285, b0: 0.0530, b1: 0.1585, n: 7, c: -0.0305, tab: 0.033, tabAt: [0.6900, 0.1195], sill: 0.0145, edge: right });
  }

  // ========================================================== centre stack (7875, 7874, 5488, 5806)
  // One satin panel parallel to the pod's face, 27 mm in front of it: two shallow troughs hold the knobs and their rows of keys, a flute runs outboard from TUNE.
  K = new THREE.Group(); K.position.set(0, 0, 0.0270); F.add(K); const turn = [], tk = (o) => { turn.push(o); return o; };
  const COVERS = [['o12', -0.0470, -0.0132, ['12 V']], ['o110', -0.1180, -0.0620, ['AC 120V', '400W MAX']]], sunk = ([, b0, b1]) => rr(0.0490, b1 - b0 - 0.0050, 0.0030, 0.16775, (b0 + b1) / 2, 3);      // the two outlets: lower and upper edge of their covers, and the well behind each
  const YU = -0.0270, YL = -0.0740, KV = [-0.0540, 0.0380], KD = [-0.0940, 0.0785];
  {
    const seg = (a, b, x0, x1, y) => Math.hypot(a - Math.max(x0, Math.min(x1, a)), b - y), trough = (d, r, w) => ss(r + w, r, d);
    const nf = (a, b) => { const u = trough(seg(a, b, KV[0] - 0.003, KV[1] + 0.003, YU + 0.001), 0.0175, 0.0075), l = trough(seg(a, b, KD[0], KD[1], YL + 0.001), 0.0210, 0.0065), f = ss(0.0535, 0.0600, a) * ss(0.0930, 0.0860, a) * Math.max(0, 1 - Math.abs(b - (YU - 0.0035)) / 0.0052) ** 0.8 * ss(0.095, 0.062, a) * 1.6, field = ss(-0.1440, -0.1330, a + (b < -0.045 ? (b + 0.045) * -0.55 : 0)) * ss(0.1260, 0.1160, a - (b < -0.050 ? (b + 0.050) * 0.55 : 0)) * ss(-0.098, -0.092, b); return -0.0045 * Math.max(u, l) - 0.0016 * field - 0.0045 * Math.min(1, f) * (1 - u) - sideFall(a); };
    const o = fillet([[-0.2012, -0.1355], [-0.1470, -0.1375], [-0.1190, -0.1060], [0.0900, -0.1060], [0.1260, -0.1340], [0.2060, -0.1340], [0.2060, -0.0050], [0.1200, -0.0062], [-0.1420, -0.0050], [-0.2012, 0.0010]], [0.010, 0.006, 0.012, 0.012, 0.012, 0.010, 0.002, 0, 0.010, 0.002], 6);      // the side panel reaches lower than the stack: a slanting edge joins the two (7875, 668). Its top tucks under the band's lower edge, whose whole front shows (7874, 7875)
    tk(add(new THREE.Mesh(toFront(relief(o, COVERS.map(sunk), nf, { cell: 0.0105, k: 3, roll: 0.0030, rollOuter: 0.0030, holeSkirt: () => -0.0080, skirt: (a) => (a < -0.152 ? -0.078 : -0.030), fine: (a, b) => (a < 0.125 && a > -0.135 && b > -0.106) || Math.abs(a - SIDE_A) < 0.006 })), DM.satin()), K, 0, 0, 0, 'stackPanel'));
  }
  const KC = 0.0002;                                              // key faces
  const kn = (a, b, r, id, draw) => { const k = keys[id] = knob(r, 0.0240, { bevel: 0.13 }); k.position.set(a, b, -0.0040); k.name = 'hvacKnob'; K.add(k); decal(label(id, 160, 160, draw), r * 1.66, r * 1.66, a, b, 0.0199, 'knobCap', K); return k; };
  kn(KV[0], YU, 0.0168, 'kVol', ICON.vol); kn(KV[1], YU, 0.0168, 'kTune', ICON.tune); kn(KD[0], YL, 0.0214, 'kDrv', ICON.dualL); kn(KD[1], YL, 0.0214, 'kPas', ICON.dualR); add(lamp('dual', 'amber'), K, KD[1], YL - 0.0125, 0.0201, 'keyLamp');
  { // upper cluster: camera / hazard / traction over track keys, a bright bar between them
    const w = 0.0186, x0 = -0.0080 - w - 0.0005; ['camera', 'hazard', 'traction'].forEach((id, i) => { const k = key(K, x0 + i * (w + 0.0005), YU + 0.0080, w, 0.0128, KC, id, ICON[id], { lw: 0.0104, lh: 0.0060 }); if (id === 'hazard') out.controls.hazard = k; });
    ['prev', 'play', 'next'].forEach((id, i) => key(K, x0 + i * (w + 0.0005), YU - 0.0080, w, 0.0118, KC, id, ICON[id], { lw: 0.0090, lh: 0.0056 }));
    const line = (a0, a1, b) => surf([a0, a1].map((a) => [[0.00125, -0.0020], [0.00125, 0.0006], [0.0009, 0.0010], [-0.0009, 0.0010], [-0.00125, 0.0006], [-0.00125, -0.0020]].map(([d, c]) => [a, b + d, c])), [0, 0, 1], DM.silver(), 'keyLine', K);
    line(-0.0365, 0.0205, YU + 0.0002);
    // lower cluster: seven climate keys, bright bar, seat keys either side of the silver fan rocker. Their lamps as in 7875 and 0119: one over the legend, three over AUTO, three beside each seat on the side of the fan rocker
    const u = 0.0177, y0 = -0.0078 - 3 * (u + 0.0004); ['maxdef', 'reardef', 'airdir', 'auto', 'recirc', 'ac', 'maxac'].forEach((id, i) => key(K, y0 + i * (u + 0.0004), YL + 0.0092, u, 0.0152, KC, id, ICON[id], { lw: 0.0128, lh: 0.0064, y: -0.0022, lights: id === 'airdir' ? [] : id === 'auto' ? [-1, 0, 1].map((q) => ['auto' + (q + 2), 'amber', q * 0.0043, 0.0038]) : [[id, 'amber', 0, 0.0038]] }));
    line(-0.0715, 0.0560, YL);
    [['heatwheel', 0, 1], ['seatheat', 1, 1], ['seatvent', 2, 1], ['seatvent2', 5, -1], ['seatheat2', 6, -1]].forEach(([id, i, s]) => key(K, y0 + i * (u + 0.0004), YL - 0.0088, u, 0.0142, KC, id, ICON[id], { lw: 0.0088, lh: 0.0072, x: -s * 0.0024, lights: i ? [1, 2, 3].map((n) => [id + n, id.startsWith('seatheat') ? 'red' : 'blue', s * 0.0053, (n - 2) * 0.0036]) : [[id, 'amber', 0.0053, 0.0040]] }));
    const fx = y0 + 3.5 * (u + 0.0004) - 0.0002; keys.fan = surf([[-0.0166, 0.7], [-0.0156, 1], [0.0156, 1], [0.0166, 0.7]].map(([dx, k]) => [[-0.0020, 0.0005], [-0.0024, 0.0020], [-0.0092, 0.0036], [-0.0130, 0.0100], [-0.0146, 0.0118], [-0.0164, 0.0106], [-0.0162, -0.0040]].map(([b, c]) => [fx + dx, YL + b, c * k])), [0, 0, 1], DM.silver(), 'fanRocker', K);
    const fl = decal(label('fan', 230, 60, ICON.fan), 0.0240, 0.0063, fx, YL - 0.0058, 0.0033, 'fanIcon', K); fl.rotation.x = -0.22;
  }
  // two outlets behind hinged covers in one recessed surround (5806, 7875). The covers swing up about their upper edge (12 V open in 7874 and 7875, with its collar and bright barrel); the 120 V receptacle is inferred from its rating
  {
    const s = box(0.1340, 0.2010, -0.1260, -0.0072, 0.007), f = box(0.1346, 0.2004, -0.1254, -0.0078, 0.0064); for (const q of COVERS) for (const h of [s, f]) h.holes.push(poly(sunk(q)));
    tk(plate(s, 0.0006, 0.004, 0.0003, DM.seam(), 'outletSurround', K)); tk(plate(f, 0.0009, 0.004, 0.0003, DM.satin(), 'outletField', K)); out.outlets = {};
    for (const q of COVERS) {
      const [id, b0, b1, t] = q, a = 0.16775, b = (b0 + b1) / 2, L = sunk(q), H = out.outlets[id] = new THREE.Group(); H.name = id + 'Cover'; H.position.set(a, b1, 0.0010); K.add(H); L.push(L[0]);
      tk(plate(box(-0.02775, 0.02775, b0 - b1, 0, 0.0040), 0.0036, 0.0060, 0.0026, DM.key(), 'outletCover', H, 3)); tk(decal(label(id, 230, 100, (c, W, h) => { c.fillStyle = '#c6c9cd'; c.font = '600 32px Arial'; t.forEach((w, i) => c.fillText(w, W / 2, h / 2 + (i - (t.length - 1) / 2) * 38)); }, false), 0.0330, 0.0143, 0, b - b1 - 0.001, 0.0039, 'outletLabel', H));
      tk(surf(L.map(([x, y]) => [[x, y, 0.0004], [x, y, -0.0130], [a, b, -0.0130]]), [0, 0, 1], DM.key(), 'outletWell', K));
      const turned = (P, m, name) => { const g = new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(...p)), 32); g.rotateX(Math.PI / 2); tk(add(new THREE.Mesh(g, m), K, a, b, -0.0130, name)); };
      if (id === 'o12') { turned([[0.0146, 0], [0.0146, 0.0086], [0.0138, 0.0094], [0.0114, 0.0094]], DM.satin(), 'socket12'); turned([[0.0114, 0.0094], [0.0108, 0.0088], [0.0108, 0.0006]], TM.chrome(), 'socket12Barrel'); turned([[0.0108, 0.0006], [0, 0.0006]], DM.cavity(), 'socket12Floor'); turned([[0.0022, 0.0006], [0.0022, 0.0020], [0, 0.0024]], DM.silver(), 'socket12Contact'); }
      else { tk(plate(roundedRectShape(0.0350, 0.0290, 0.0060, { cx: a, cy: b }), -0.0092, 0.0036, 0.0012, DM.satin(), 'socket120', K)); for (const [x, y, w, h, r] of [[-0.0064, 0.0036, 0.0019, 0.0082, 0.0004], [0.0064, 0.0036, 0.0019, 0.0068, 0.0004], [0, -0.0074, 0.0046, 0.0050, 0.0021]]) tk(plate(roundedRectShape(w, h, r, { cx: a + x, cy: b + y }), -0.0089, 0.0006, 0, DM.cavity(), 'socket120Slot', K)); }
    }
  }
  bend(turn, TURN);
  // where a plug goes in: the mouth of the 12 V barrel, and the way it faces on the turned part of the stack (camera-monitor.js)
  { const k = (TURN.P[1][1] - TURN.P[0][1]) / (TURN.P[1][0] - TURN.P[0][0]), a = 0.16775; K.updateWorldMatrix(true, false); out.socket12 = { p: K.localToWorld(new THREE.Vector3(a, (COVERS[0][1] + COVERS[0][2]) / 2, -0.0036 + TURN(a))).toArray(), n: new THREE.Vector3(-k, 0, 1).transformDirection(K.matrixWorld).toArray() }; }
  // sides of the stack, running back under the band to the panel's lower edge; below that one foot goes all round it, drawn in by 2 cm, and down into the console (7874, 5806)
  {
    const R = [[0.2060, -0.0125], [0.2110, -0.0170], [0.2160, -0.0260], [0.2215, -0.0450], [0.2280, -0.0900], [0.2330, -0.1500]], top = -0.0058; surf(R.map(([a, c]) => [top, -0.0600, -0.1200, -0.1345].map((b) => [a, b, c])), [1, 0, 0.4], DM.satin(), 'stackSide', K);
    surf(R.map(([a, c]) => [[a, top, c], [0.1980, top, c]]), [0, 1, 0], DM.satin(), 'stackSide', K);      // the ledge between the stack's upper corner and the band's underside
    const P = [[-0.1720, -0.1100, -0.1345], [-0.1660, -0.0600, -0.1345], [-0.1580, -0.0350, -0.1345], [-0.1460, -0.0285, -0.1345], [-0.1180, -0.0270, -0.1060], [0.0900, -0.0270, -0.1060], [0.1260, -0.0270, -0.1340], [0.2060, -0.0250, -0.1345], [0.2150, -0.0265, -0.1345], [0.2215, -0.0450, -0.1345], [0.2280, -0.0900, -0.1345], [0.2330, -0.1500, -0.1345]], Q = [[-0.1600, -0.1100], [-0.1550, -0.0680], [-0.1450, -0.0520], [-0.1360, -0.0490], [-0.1100, -0.0490], [0.0900, -0.0490], [0.1260, -0.0490], [0.1840, -0.0490], [0.1935, -0.0530], [0.1995, -0.0640], [0.2060, -0.0960], [0.2110, -0.1500]];      // its outline at the top and further down
    surf(P.map(([a, c, b0], i) => [[0.0020, 0], [0, 0.02], [-0.0060, 0.22], [-0.0200, 0.86], [-0.0260, 1], [-0.2000 - b0, 1.08]].map(([db, k]) => [lerp(a, Q[i][0], k), b0 + db, lerp(c, Q[i][1], k)])), (p) => [p[0] - 0.03, 0, p[2] + 0.12], DM.satin(), 'stackFoot', K);
    // behind it the dark front of the tunnel: nothing shows between stack, console and glovebox
    const w = new THREE.Mesh(skin([1.19, 0.985].map((y) => [[3.632, y, -0.2300], [3.632, y, 0.2300]]), [-1, 0, 0]), DM.dull()); w.name = 'stackBack'; w.receiveShadow = true; g.add(w);
  }
  // on that panel: the trailer brake's controller, a frame with two levers standing out of it over its - and + keys, and below it a square plate of four keys round the drive mode knob, a legend in each corner: 2H, 4H, 4L and the rear axle's locker (drawing on p. 235 of the manual)
  // (5490, 0119, 7875, 5806; both seen square on in 668). Read in the photos: +, 2H, 4H with its amber lamp, 4L, DRIVE MODE. Hidden behind wheel and knob: the - and the locker's key
  {
    const S = new THREE.Group(), e = new THREE.Vector3(1, 0, SIDE_K).normalize(), A0 = -0.157, mid = -0.0176, loop = (x0, x1, y0, y1, r, n) => rr(x1 - x0, y1 - y0, r, (x0 + x1) / 2, (y0 + y1) / 2, n), frameOf = (x0, x1, y0, y1, r, n = 2) => shapeFrom(loop(x0, x1, y0, y1, r, n)); S.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-e.z, 0, e.x))); S.position.set(A0, 0, -sideFall(A0)); K.add(S);
    plate(frameOf(-0.0437, 0.0085, -0.1275, -0.0050, 0.0045, 4), 0.0008, 0.003, 0.0007, DM.satin(), 'sideSwitchPlate', S);
    const ring = frameOf(-0.0437, 0.0085, -0.0487, -0.0050, 0.0045, 5); ring.holes.push(poly(loop(-0.0393, 0.0041, -0.0443, -0.0094, 0.0036, 4))); plate(ring, 0.0034, 0.005, 0.0013, DM.frame(), 'brakeGainFrame', S, 2);
    plate(frameOf(-0.0400, 0.0048, -0.0450, -0.0087, 0.0036), 0.0010, 0.002, 0.0002, DM.seam(), 'brakeGainWell', S);
    keys.brakeLever = []; for (const x of [-0.0332, -0.0048]) { const t = plate(shapeFrom(fillet([[0.0002, -0.0278], [0.0126, -0.0242], [0.0100, -0.0150], [0.0002, -0.0130]], [0, 0.0020, 0.0020, 0], 4)), 0, 0.0075, 0.0013, DM.frame(), 'brakeGainTab', S, 3); t.rotation.y = -Math.PI / 2; t.position.x = x - 0.00375; keys.brakeLever.push(t); }
    for (const [x, id, draw] of [[-0.0106, 'tbcMinus', (c, W, H) => c.fillRect(W * 0.34, H / 2 - 2, W * 0.32, 4)], [0.0106, 'tbcPlus', (c, W, H) => { c.fillRect(W * 0.32, H / 2 - 2.5, W * 0.36, 5); c.fillRect(W / 2 - 2.5, H * 0.32, 5, H * 0.36); }]]) { keys[id] = plate(frameOf(mid + x - 0.0103, mid + x + 0.0103, -0.0434, -0.0322, 0.0022, 3), 0.0026, 0.004, 0.0007, DM.key(), id + 'Cap', S); decal(label(id, 38, 38, draw), 0.0060, 0.0060, mid + x, -0.0378, 0.0030, id + 'Icon', S); }
    // four keys fill the square between plate edge and knob, a hair apart
    const KX = -0.0198, KY = -0.0900, KR = 0.0192, y0 = -0.0885, X = [-0.0412, 0.0060], Y = [-0.1217, -0.0555], gap = 0.00022;
    plate(frameOf(X[0] - 0.0007, X[1] + 0.0007, Y[0] - 0.0007, Y[1] + 0.0007, 0.0036), 0.0010, 0.002, 0.0002, DM.seam(), 'driveKeysWell', S);
    for (const [id, sx, sy, draw, lx, ly] of [['k2h', -1, 1, ICON.h2, -0.0358, -0.0655], ['k4h', 1, 1, ICON.h4, -0.0014, -0.0655], ['k4l', 1, -1, ICON.l4, -0.0020, -0.1140], ['locker', -1, -1, ICON.locker, -0.0350, -0.1140]]) {
      const x0 = mid + sx * gap, yk = y0 + sy * gap, xe = X[(sx + 1) / 2], ye = Y[(sy + 1) / 2], a0 = Math.atan2(sy * Math.sqrt(KR * KR - (x0 - KX) ** 2), x0 - KX), a1 = Math.atan2(yk - KY, sx * Math.sqrt(KR * KR - (yk - KY) ** 2)), turnBy = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), ark = Array.from({ length: 9 }, (_, i) => { const a = a0 + turnBy * i / 8; return [KX + KR * Math.cos(a), KY + KR * Math.sin(a)]; });
      const P = [...ark, [xe, yk], [xe, ye], [x0, ye]], pts = fillet(P, P.map((_, i) => (i === 10 ? 0.0030 : 0)), 4); if (sx * sy > 0) pts.reverse();
      const k = keys[id] = new THREE.Group(); k.name = id + 'Key'; S.add(k); plate(shapeFrom(pts), 0.0026, 0.003, 0.0006, DM.key(), id + 'Cap', k); decal(label(id, 74, 48, draw), 0.0110, 0.0072, lx, ly, 0.0030, id + 'Icon', k);
    }
    // their lamps between legend and knob: seen under 4H (0119, lit) and over 4L (dark); under 2H and at the locker's key inferred
    for (const [id, x, y] of [['k2h', -0.0366, -0.0750], ['k4h', -0.0030, -0.0750], ['k4l', -0.0030, -0.1058], ['locker', -0.0366, -0.1058]]) add(lamp(id, 'amber', 0.0042, 0.0026), keys[id], x, y, 0.0030, 'keyLamp');
    const k = knob(0.0175, 0.0140, { grip: DM.dull(), rim: DM.dull(), face: DM.dull(), slots: 12, bevel: 0.14 }); k.position.set(KX, KY, 0.0014); k.name = 'driveModeKnob'; S.add(k); keys.driveMode = k; decal(label('dmode', 120, 120, ICON.driveMode), 0.0220, 0.0220, KX, KY, 0.0153, 'driveModeLabel', S);
  }
  // black panel beside the column with the start button: a little behind the dash's face, whose lower edge it meets in a fine dark joint; its own top edge, straight and hardly rounded, catches the light (7875, 5806, 5488).
  // Its place is the photos' (0119, 7875 and 5806 meet within 2 mm), its depth is not: there the button lies 1 cm deeper, so that the end of the band covers a third of the ring from the passenger's side; the owner wants to see all of it (669)
  plate(shapeFrom(fillet([[-0.3440, -0.0240], [-0.2240, -0.0240], [-0.2240, 0.0436], [-0.3250, 0.0436]], [0.010, 0.002, 0.002, 0.0015], 4)), -0.0375, 0.010, 0.0016, DM.satin(), 'columnPanel', F, 3);
  decal(DM.seam(), 0.1030, 0.0270, -0.2765, 0.0485, -0.0445, 'columnPanelJoint');
  const start = new THREE.Group(); start.position.set(-0.2864, 0.0141, -0.0373); start.name = 'startButton'; F.add(start);
  { const ring = new THREE.Mesh(new THREE.LatheGeometry([[0.0205, 0], [0.0203, 0.0030], [0.0192, 0.0044], [0.0180, 0.0046], [0.0170, 0.0036], [0.0168, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 48), TM.chromeDS()); ring.rotation.x = Math.PI / 2; ring.name = 'startRing'; start.add(ring); }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0166, 0.0166, 0.006, 40), DM.piano()); cap.rotation.x = Math.PI / 2; start.add(cap);
  const capMat = decalMat('startBtn', 128, 128, (c) => { c.fillStyle = '#e8e8e8'; c.textAlign = 'center'; c.font = 'bold 21px Arial'; c.fillText('ENGINE', 64, 50); c.fillText('START', 64, 74); c.fillText('STOP', 64, 97); c.fillRect(38, 54, 52, 2); }, { emissive: 0x8eedff });
  const face2 = new THREE.Mesh(new THREE.CircleGeometry(0.0158, 32), capMat); face2.position.z = 0.0033; start.add(face2); out.controls.start = start; out.startCapMat = capMat;

  // ================================================ tan knee panels + glovebox, the ends at the doors
  buildKnee(g, { frame, plate, surf, add, decal, key, poly, out });
  buildDashEnds(g);

  out.labelMat = labelMat();                                    // legends: backlit with the ignition on (controls.js)
  const anchor = new THREE.Object3D(); anchor.position.set(3.43, 1.32, -0.2); g.add(anchor); out.dashAnchor = anchor;
  return g;
}

/** The cluster's hood: satin black; `emissiveMap` is the glow the display throws on it, falling off toward the driver (0119). */
function clusterHood() {
  const m = std('clusterHood', { color: 0x101113, roughness: 0.80, metalness: 0.05, emissive: 0x4a7093, emissiveIntensity: 0 });
  if (!m.emissiveMap) { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const q = c.getContext('2d'), f = q.createLinearGradient(0, 64, 0, 0); f.addColorStop(0, '#000'); f.addColorStop(0.12, '#141414'); f.addColorStop(0.75, '#7a7a7a'); f.addColorStop(1, '#fff'); q.fillStyle = f; q.fillRect(0, 0, 4, 64); m.emissiveMap = new THREE.CanvasTexture(c); }
  return m;
}

/**
 * The brushed band. Its section is a list of ten points [d, c] (d = outward from the front inner crease): five flat faces (points
 * 0-1, 2-3, 4-5, 6-7, 8-9) joined by bevels a good millimetre wide, whose rounding catches the light as fine bright lines. It
 * changes along the way: a ring round the end vents, a sill with a wide sloping bevel under them, a flat shelf under the upper
 * glovebox, a slim lip in front of the screen. Front crease and lower edge of sill and shelf are one straight line (7874, 7875).
 */
const SIDE = [[-0.0050, -0.045], [-0.0037, -0.0086], [-0.0029, -0.0070], [0.0030, -0.0006], [0.0048, 0], [0.0200, -0.0010], [0.0212, -0.0020], [0.0258, -0.0088], [0.0266, -0.0104], [0.0290, -0.060]];
const TOP = [[-0.0050, -0.045], [-0.0037, -0.0084], [-0.0029, -0.0068], [0.0030, -0.0002], [0.0048, -0.0009], [0.0190, -0.0125], [0.0202, -0.0140], [0.0265, -0.0380], [0.0272, -0.0404], [0.0355, -0.1180]];
const SILL = [[-0.0150, -0.0800], [-0.0033, -0.0178], [-0.0027, -0.0164], [0.0012, 0.0029], [0.0028, 0.0024], [0.0315, -0.0163], [0.0328, -0.0176], [0.0350, -0.0230], [0.0354, -0.0248], [0.0355, -0.0720]];
const SHELF = [[-0.0150, -0.062], [-0.0012, -0.0034], [-0.0010, -0.0026], [0.0002, -0.0003], [0.0018, -0.0008], [0.0305, -0.0195], [0.0318, -0.0208], [0.0340, -0.0262], [0.0344, -0.0280], [0.0345, -0.075]];
const LIP = [[-0.0050, -0.0150], [-0.0016, -0.0030], [-0.0012, -0.0022], [0.0003, -0.0004], [0.0020, 0], [0.0195, -0.0015], [0.0207, -0.0025], [0.0232, -0.0070], [0.0238, -0.0085], [0.0240, -0.055]];
const TIP = [[-0.0145, -0.0085], [-0.0018, -0.0020], [-0.0012, -0.0014], [0.0003, -0.0004], [0.0020, 0], [0.0215, -0.0008], [0.0225, -0.0014], [0.0238, -0.0030], [0.0242, -0.0042], [0.0243, -0.050]];
function buildBand({ F, surf, add, plate }) {
  const mix = (A, B, t) => A.map((p, i) => [lerp(p[0], B[i][0], t), lerp(p[1], B[i][1], t)]), arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]; }), H = Math.PI / 2;
  const row = ([a, b, c, nx, ny, S, cut = 0]) => S.map(([d, e]) => [a + nx * d + cut * Math.max(0, -d), b + ny * d, c + e]);      // cut: how far the cut end leans inward
  // round the end vent (right-hand side; mirrored for the left), from the end beside the roll of the pad to the start of the shelf
  const ring = (a0) => {
    const A = 0.7305, r1 = 0.026, r2 = 0.044, bT = 0.1655, bB = 0.0290, o = [];
    for (let i = 0; i <= 6; i++) { const a = lerp(a0, A - r1, i / 6); o.push([a, bT, lerp(-0.0225, -0.0090, ss(0.62, 0.72, a)), 0, 1, TOP]); }
    for (const [x, y, nx, ny] of arc(A - r1, bT - r1, r1, H, 0, 14).slice(1)) o.push([x, y, lerp(-0.0040, -0.0090, ny * ny), nx, ny, mix(SIDE, TOP, ss(0.1, 0.95, ny)).map(([d, c], j) => [d, c - (j === 9) * 0.012 * (1 - ss(0.6, 0.95, ny))])]);      // at the pad's corner its side runs on under the narrow strip of tan beside it: it used to stop short, and one saw in (691)
    for (const b of [0.125, 0.110, 0.095, 0.082]) o.push([A, b, -0.0040, 1, 0, SIDE]);
    for (const [x, y, nx, ny] of arc(A - r2, bB + r2, r2, 0, -H, 16)) o.push([x, y, lerp(-0.0040, 0, ny * ny), nx, ny, mix(SIDE, SILL, ss(0.15, 1, -ny))]);
    return o;
  };
  const R = ring(0.6000); for (const a of [0.650, 0.6125]) R.push([a, 0.0290, 0, 0, -1, SILL]);
  // the wide bevel ends in a kink; from there the flat top of the shelf reaches out to the front crease (7874, 7875)
  const Sh = [[0.5935, 0.0280, 0.0032, 0], [0.560, 0.0280, 0.0032, 0], [0.45, 0.0280, 0.0032, 0], [0.33, 0.0280, 0.0034, 0], [0.250, 0.0278, 0.0034, 0], [0.225, 0.0272, 0.0036, 0], [0.210, 0.0266, 0.0050, 0.06], [0.196, 0.0258, 0.0085, 0.18], [0.182, 0.0246, 0.0135, 0.36], [0.168, 0.0230, 0.0190, 0.58], [0.155, 0.0212, 0.0235, 0.78], [0.143, 0.0194, 0.0270, 0.92], [0.131, 0.0178, 0.0288, 1], [0.117, 0.0165, 0.0290, 1], [0.095, 0.0156, 0.0280, 1], [0.050, 0.0148, 0.0268, 1], [0, 0.0145, 0.0262, 1], [-0.050, 0.0145, 0.0258, 1], [-0.085, 0.0145, 0.0250, 1], [-0.106, 0.0148, 0.0245, 1], [-0.122, 0.0151, 0.0234, 1], [-0.136, 0.0157, 0.0218, 1], [-0.150, 0.0167, 0.0193, 1], [-0.165, 0.0180, 0.0156, 1], [-0.180, 0.0195, 0.0114, 1], [-0.195, 0.0212, 0.0070, 1], [-0.210, 0.0231, 0.0026, 1], [-0.224, 0.0250, -0.0014, 1], [-0.2337, 0.0263, -0.0042, 1]];
  // toward the driver it rises, follows the turned panel below it and ends beside the start button, its top face there broad and steep (triangulated from 7875, 5806, 5488)
  for (const [a, b, c, k] of Sh) R.push([a, b, c, 0, -1, a < -0.125 ? mix(LIP, TIP, ss(-0.125, -0.225, a)) : mix(SHELF, LIP, k), 0.96 * Math.max(0, (-0.195 - a) / 0.0387)]);
  const up = (p) => (p[1] > 0.10 ? [Math.sign(p[0]) * 0.4, 0.6, 1] : [Math.sign(p[0]) * 0.2 * (Math.abs(p[0]) > 0.66), -0.2, 1]);
  // every face is flat right up to its bevel, and the bevel turns from one face's normal to the next: that is what glints. The two inner bevels are polished (7874)
  const band = (rows) => {
    const V = (p, q) => new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), N = rows.map((r, i) => r.map((_, j) => { const k = j & ~1; return V(rows[Math.max(0, i - 1)][j], rows[Math.min(rows.length - 1, i + 1)][j]).cross(V(r[k], r[k + 1])).normalize(); }));
    for (const [m, cols, keep] of [[DM.brushed(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], (j) => j !== 1 && j !== 3], [DM.silver(), [1, 2, 3, 4], (j) => j !== 1]]) {
      const o = surf(rows.map((r) => cols.map((j) => r[j])), up, m, 'dashBand'), g = o.geometry, n = g.attributes.normal, C = cols.length, I = g.index.array, idx = [], f = N[20][4].z < 0 ? -1 : 1;      // row 20 stands upright beside the vent and looks at the seats
      for (let q = 0; q < I.length; q += 6) if (keep((q / 6) % (C - 1))) for (let k = 0; k < 6; k++) idx.push(I[q + k]);
      rows.forEach((_, i) => cols.forEach((j, k) => { const v = N[i][j]; n.setXYZ(i * C + k, v.x * f, v.y * f, v.z * f); })); g.setIndex(idx);
    }
  };
  band(R.map(row));
  const L = ring(0.6560); for (const [a, c] of [[0.650, 0], [0.600, 0], [0.5830, -0.0010], [0.5765, -0.0050], [0.5735, -0.0130]]) L.push([a, 0.0290, c, 0, -1, SILL]);
  band(L.map(row).map((r) => r.map(([a, b, c]) => [-a, b, c])));
  // its cut ends, closed with a flat cap of the same metal
  const cap = (r, dir, name) => { const n = r.length, m = [0, 1, 2].map((k) => r.reduce((s, p) => s + p[k], 0) / n), q = new THREE.BufferGeometry(), pos = [], N = new THREE.Vector3(...dir), t = [...r, r[0]]; for (let i = 0; i < n; i++) { const u = new THREE.Vector3(...t[i]), v = new THREE.Vector3(...t[i + 1]), w = new THREE.Vector3(...m), f = v.clone().sub(u).cross(w.clone().sub(u)).dot(N) > 0; for (const p of f ? [u, v, w] : [v, u, w]) pos.push(p.x, p.y, p.z); } q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 ? [] : [pos[i] * 2, pos[i + 1] * 8])), 2)); q.computeVertexNormals(); add(new THREE.Mesh(q, DM.brushed()), F, 0, 0, 0, name); };
  cap(row(R[0]), [-1, 0, 0], 'dashBandEnd'); cap(row(R[R.length - 1]), [-1, 0, 0], 'dashBandEnd'); cap(row(L[0]).map(([a, b, c]) => [-a, b, c]), [1, 0, 0], 'dashBandEnd'); cap(row(L[L.length - 1]).map(([a, b, c]) => [-a, b, c]), [1, 0, 0], 'dashBandEnd');
  // chrome clasp on each end: a mirror face between two raised bars; round the side its field is dark, with five bright ribs, two short and three long (7874, 5490). On the
  // inside it ends right behind the slope of the ring (7664), at the door just under the edge of the tan flank, which slants (7874)
  for (const s of [-1, 1]) {
    const lift = [[0.1335, 0.0002], [0.1331, 0.0016], [0.1297, 0.0016], [0.1290, 0.0007], [0.1290, 0.0007], [0.1042, 0.0007], [0.1042, 0.0007], [0.1035, 0.0016], [0.1001, 0.0016], [0.0997, 0.0002]], X = 0.7305, C = -0.0040, CL = [[-0.0010, -0.0116], [-0.0038, -0.0112], ...SIDE.slice(1)];
    const rows = (I, J) => lift.slice(...I).map(([b, h]) => J.map((i) => { const [d, c0] = CL[i], c = i > 9 ? lerp(-0.0507, -0.0594, (b - 0.0997) / 0.0338) : c0, inn = i > 0 && i < 4; return [s * (X + d + (inn ? -h : i > 7 ? h : 0)), b, C + c + (i < 4 || i > 9 ? 0 : h * (i > 7 ? 0.4 : 1))]; })), all = CL.map((_, i) => i);
    const o = (p) => [s * (Math.abs(p[0]) > 0.752 ? 1 : 0.05), 0, 0.5];
    surf(rows([0, 5], all), o, TM.chrome(), 'bandClasp'); surf(rows([5, 10], all), o, TM.chrome(), 'bandClasp'); surf(rows([4, 6], all.slice(0, 9)), o, TM.chrome(), 'bandClasp'); surf(rows([4, 6], [8, 9, 10]), [s, 0, 0], DM.piano(), 'claspField');
    for (let i = 0; i < 5; i++) { const b = 0.1262 - i * 0.0046, c1 = i < 2 ? -0.0300 : -0.0400, a = X + 0.0274; add(new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.0018, c1 * -1 - 0.0160), DM.silver()), F, s * (a + 0.0006), b, C + (c1 - 0.0160) / 2, 'claspRib'); }
  }
  // SUPER DUTY, engraved in outline on the shelf, which rises a little toward the door: 32.5 cm long, 24 mm deep (7874, 7875 seen square on)
  { const t = 0.0140 / 0.0594, m = -0.0133, o = add(labelMesh(label('sdLine', 1690, 132, (c, w, h) => superDuty(c, w, h, { line: 4 }), false), 0.3250, 0.0254), F, 0.4025, 0.0280 + 0.0010 + (-m - 0.0026 + 0.0033) * t + 0.0003, m, 'dashSuperDuty'); o.rotation.x = -Math.PI / 2 + Math.atan(t); }
}
