// 2025 Super Duty Lariat instrument panel, from photos 7875, 7874, 5806, 5490, 5488, 1524 and 0111.
// The pod: a thick satin frame with a bright inner line stands proud round cluster, SYNC screen and two tall vents, a soft
// spine running back from it to the windshield. Beside it a lower soft pad rolls over the brushed door of the upper
// glovebox. One brushed band makes the shelf under both (SUPER DUTY) and curls up round each end vent, where a chrome
// clasp holds it. Under the band: black centre stack and the tan knee panels.
// Face parts are authored in a frame with a = right, b = up the face, c = toward the seats.
import * as THREE from 'three';
import { TM, decalMat } from './mats.js';
import { mat } from '../core/materials.js';
import { roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { patch } from './loft.js';
import { fillet } from './sculpt.js';
import { buildGlovebox } from './bins.js';
import { DM, ss, lerp, label, labelMat, labelMesh, skin, sweepRows, knob, vent, std } from './dash-kit.js';
import { ICON } from './dash-icons.js';
export { label, labelMesh } from './dash-kit.js';
export { buildWheel, buildColumn } from './dash-wheel.js';

const HW = 0.870;                                               // half width: ends 1 cm inside the closed door panels
const TAU = 0.12, FX = 3.392, FY = 1.30, sT = Math.sin(TAU), cT = Math.cos(TAU);   // face plane: 7° rake, origin on the centreline
const toW = (a, b, c) => [FX + b * sT - c * cT, FY + b * cT + c * sT, a];
const rr = (w, h, r, cx = 0, cy = 0, n = 8) => fillet([[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]], r, n);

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
  const decal = (m, w, h, a, b, c, name, parent = F) => { const o = add(labelMesh(m, w, h), parent, a, b, c, name); return o; };
  const surf = (rows, out3, m, name, parent = F, opt) => { const o = add(new THREE.Mesh(skin(rows, out3, opt), m), parent, 0, 0, 0, name); o.castShadow = true; return o; };
  /** push button with its legend, one pickable group */
  const key = (parent, a, b, w, h, c, id, draw, { m = DM.key(), size = 0.82, r = 0.0016, lw = 0, lh = 0 } = {}) => {
    const k = new THREE.Group(); k.name = id + 'Key'; k.position.set(a, b, c); parent.add(k); plate(roundedRectShape(w, h, r), 0, 0.006, 0.0008, m, id + 'Cap', k);
    if (draw) { const W = lw || w * size, H = lh || h * size, px = 5200; decal(label(id, Math.round(W * px), Math.round(H * px), draw), W, H, 0, 0, 0.0004, id + 'Icon', k); } return k;
  };

  // ================================================================== the pod
  const IN = fillet([[-0.634, 0.036], [-0.634, 0.248], [0.240, 0.248], [0.240, 0.036]], [0, 0.082, 0.060, 0], 14, false);
  const outward = (p) => [p[0] - Math.max(-0.5, Math.min(0.1, p[0])), Math.max(0, p[1] - 0.12), 0.02];
  surf(sweepRows(IN, [[0.0036, -0.004], [0.0036, 0.0060], [0.0036, 0.0060], [0.0048, 0.0088], [0.0075, 0.0108], [0.0075, 0.0108], [0.0230, 0.0084], [0.0272, 0.0070], [0.0316, 0.0032], [0.0341, -0.0028], [0.0352, -0.0110], [0.0356, -0.0300], [0.0360, -0.0760]]), (p) => { const o = outward(p); return [o[0], o[1], 0.05]; }, DM.frame(), 'podFrame');
  surf(sweepRows(IN, [[-0.0014, -0.008], [-0.0014, 0.0030], [-0.0004, 0.0047], [0.0012, 0.0052], [0.0028, 0.0047], [0.0037, 0.0030], [0.0037, -0.004]]), [0, 0, 1], TM.chrome(), 'podAccent');
  surf(sweepRows(IN, [[-0.0014, 0.0010], [-0.0014, -0.0160]]), (p) => { const o = outward(p); return [-o[0], -o[1], 0]; }, DM.satin(), 'podReveal');
  // soft spine: a stitched band behind the frame, sinking into the pad toward the glass
  const SP = [[0.0335, -0.0725], [0.0362, -0.0732], [0.0386, -0.0762], [0.0394, -0.0815], [0.0394, -0.1000], [0.0390, -0.1300], [0.0370, -0.1650], [0.0310, -0.2100], [0.0200, -0.2600], [0.0050, -0.3100], [-0.0140, -0.3500], [-0.0300, -0.3750]];
  surf(sweepRows(IN, SP), outward, DM.pad(), 'podSpine');
  { const L = sweepRows(IN, [[0.0398, -0.0985]]).map((r) => r[0]), len = [0]; for (let i = 1; i < L.length; i++) len.push(len[i - 1] + Math.hypot(...L[i].map((v, k) => v - L[i - 1][k])));
    const at = (s) => { let i = 1; while (i < L.length - 1 && len[i] < s) i++; const t = (s - len[i - 1]) / (len[i] - len[i - 1]); return L[i].map((v, k) => lerp(L[i - 1][k], v, t)); }, T = len[len.length - 1], n = Math.round(T / 0.0078);
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.0050, 5, 1), DM.thread(), n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) { const a = new THREE.Vector3(...at((T * (i + 0.18)) / n)), b = new THREE.Vector3(...at((T * (i + 0.82)) / n)); m4.compose(a.clone().add(b).multiplyScalar(0.5), q.setFromUnitVectors(up, b.sub(a).normalize()), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); }
    im.name = 'spineStitch'; F.add(im); }

  // -------------------------------------------------- pads either side of it
  const gx = (z) => 3.916 + 0.04 * (1 - Math.min(1, (z / 0.83) ** 2));
  const BASE = [[3.80, 1.5125], [3.70, 1.5160], [3.60, 1.5200], [3.54, 1.5232]];
  const secEnd = (z) => { const e = 0.010 * ss(0.80, 0.872, Math.abs(z)); return [[gx(z), 1.509], ...BASE.map(([x, y]) => [x, y - e]), [3.505, 1.5248 - e], [3.492, 1.5254 - e], [3.4910, 1.5254 - e], [3.4895, 1.5254 - e], [3.4840, 1.5252 - e], [3.4760, 1.5243 - e], [3.4700, 1.5220 - e], [3.4665, 1.5185 - e], [3.4650, 1.5130 - e], [3.4650, 1.5000], [3.4660, 1.4850], [3.4680, 1.4760], [3.4860, 1.4720]]; };
  const secRoll = (z) => { const r = 0.004 * (1 - ss(0.225, 0.30, z)) + 0.004 * ss(0.635, 0.6549, z); return [[gx(z), 1.509], ...BASE, [3.505, 1.5250], [3.4905, 1.5264], [3.4893, 1.5247], [3.4880, 1.5266], [3.4740, 1.5262], [3.4600, 1.5236], [3.4480, 1.5176], [3.4412 + r, 1.5086], [3.4390 + r, 1.4980], [3.4406 + r, 1.4872], [3.4462, 1.4788], [3.4560, 1.4738], [3.4860, 1.4722]]; };
  const secMid = (z) => [[gx(z), 1.509], [3.80, 1.5125], [3.72, 1.5155], [3.68, 1.5160], ...Array.from({ length: 14 }, (_, i) => [3.665 - i * 0.0005, 1.508 - i * 0.002])];
  const rows = []; const st = (z, f) => rows.push(f(z).map(([x, y]) => [x, y, z]));
  for (const z of [-0.872, -0.850, -0.825, -0.80, -0.75, -0.70, -0.64, -0.605]) st(z, secEnd);
  for (let i = 0; i <= 12; i++) st(-0.604 + (0.808 * i) / 12, secMid);
  for (const z of [0.206, 0.25, 0.30, 0.38, 0.46, 0.54, 0.60, 0.635, 0.648, 0.6545]) st(z, secRoll);
  for (const z of [0.6555, 0.70, 0.75, 0.80, 0.825, 0.850, 0.872]) st(z, secEnd);
  surf(rows, [0, 1, 0], DM.pad(), 'dashPad', g);
  /** height of the upper surface at (x, z) */
  const line = (P, x) => { for (let i = 1; i < P.length; i++) if ((P[i - 1][0] - x) * (P[i][0] - x) <= 0) return lerp(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0] || 1)); return 1.51; };
  const spineTop = SP.slice(3).map(([d, c]) => toW(0, 0.248 + d, c));
  const top = (x, z) => Math.max(line([[gx(z), 1.509], ...BASE, [3.49, 1.5258]], x), z > -0.60 && z < 0.21 && x < 3.77 ? line(spineTop, x) : 0);
  const lay = (x, z, lift, yaw = 0) => { const h = new THREE.Group(), dy = (top(x + 0.04, z) - top(x - 0.04, z)) / 0.08; h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, dy, 0).normalize(), new THREE.Vector3(-dy, 1, 0).normalize())); h.rotateZ(yaw); h.position.set(x, top(x, z) + lift, z); g.add(h); return h; };
  // airbag lid seam on the passenger pad: along the roll, then back to the corner of the glass
  { const P = [[3.4892, 0.632], [3.4925, 0.645], [3.515, 0.676], [3.60, 0.742], [3.72, 0.800], [3.84, 0.826]], N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    surf(P.map(([x, z], i) => [-1, 1].map((s) => { const X = x + N[i][0] * 0.0009 * s, Z = z + N[i][1] * 0.0009 * s; return [X, top(X, Z) + 0.0005, Z]; })), [0, 1, 0], DM.seam(), 'airbagSeam', g); }
  { const o = add(labelMesh(label('airbagPad', 260, 50, (c) => { c.font = '600 34px Arial'; c.fillStyle = 'rgba(8,8,9,0.8)'; c.letterSpacing = '4px'; c.fillText('AIRBAG', 130, 26); }), 0.034, 0.0065), lay(3.525, 0.560, 0.0008), 0, 0, 0, 'airbagText'); o.receiveShadow = true; }
  // head-up display well in front of the driver, speaker / tray box in the middle (0111, 7664)
  {
    const trap = (w0, w1, d, r) => fillet([[-w0 / 2, -d / 2], [w0 / 2, -d / 2], [w1 / 2, d / 2], [-w1 / 2, d / 2]], r, 6), h = lay(3.612, -0.425, 0.009), W = trap(0.372, 0.320, 0.124, 0.022), I = trap(0.292, 0.262, 0.066, 0.010).map(([x, y]) => [x, y + 0.012]);
    const s = shapeFrom(W); s.holes.push(poly(I)); plate(s, 0, 0.024, 0.006, DM.satin(), 'hudFrame', h, 3);
    surf([...I, I[0]].map(([x, y]) => [[x, y, -0.004], [x * 0.985, y * 0.97, -0.020]]), (p) => [-p[0], -p[1], 0.3], DM.dull(), 'hudWell', h); plate(shapeFrom(trap(0.296, 0.266, 0.070, 0.008).map(([x, y]) => [x, y + 0.012])), -0.0155, 0.004, 0, DM.piano(), 'hudGlass', h);
  }
  {
    const h = lay(3.655, 0.028, 0.010), o = fillet([[-0.170, -0.056], [0.170, -0.056], [0.195, 0.052], [-0.195, 0.052]], [0.02, 0.02, 0.03, 0.03], 6); plate(shapeFrom(o), 0, 0.030, 0.007, DM.satin(), 'speakerBox', h, 3);
    add(labelMesh(label('perfTop', 760, 170, (c, W, H) => { c.beginPath(); c.moveTo(30, H - 14); c.lineTo(W - 30, H - 14); c.quadraticCurveTo(W, H / 2, W - 24, 10); c.lineTo(24, 10); c.quadraticCurveTo(0, H / 2, 30, H - 14); c.clip(); c.fillStyle = '#111214'; c.fillRect(0, 0, W, H); c.fillStyle = '#34363a'; for (let x = 0; x < W; x += 9) c.fillRect(x, 0, 3.2, H); }), 0.336, 0.062), h, 0, 0.012, 0.0006, 'speakerGrille');
    const sen = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 20, 8), DM.piano()); sen.scale.z = 0.55; add(sen, h, 0.028, -0.034, 0.0008, 'sunSensor'); const sr = new THREE.Mesh(new THREE.TorusGeometry(0.0105, 0.0011, 6, 28), DM.frame()); add(sr, h, 0.028, -0.034, 0.0008, 'sunSensorRing');
  }
  for (const s of [-1, 1]) add(labelMesh(label('demist' + s, 560, 150, (c, W, H) => { c.save(); if (s > 0) { c.translate(W, 0); c.scale(-1, 1); } c.beginPath(); c.moveTo(6, H * 0.72); c.quadraticCurveTo(W * 0.45, 0, W - 8, H * 0.16); c.quadraticCurveTo(W * 0.62, H, 6, H * 0.72); c.clip(); c.fillStyle = '#0c0c0d'; c.fillRect(0, 0, W, H); c.strokeStyle = '#3a3b3e'; c.lineWidth = 5; for (let x = 0; x < W + 80; x += 13) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x - 50, H); c.stroke(); } c.restore(); }), 0.180, 0.050), lay(3.690, s * 0.760, 0.0008, s * 0.22), 0, 0, 0, 'demisterGrille');

  // ------------------------------------------------------------- pod faces
  const CO = { a: -0.4240, b: 0.1430, w: 0.356, h: 0.166, r: 0.056 };
  {
    const o = sweepRows(IN, [[-0.0010, 0]]).map((r) => r[0].slice(0, 2)); o[0][1] = o[o.length - 1][1] = 0.030; const s = shapeFrom([...o].reverse()); s.holes.push(poly(rr(CO.w, CO.h, CO.r, CO.a, CO.b, 10)), poly(fillet([[-0.236, 0.034], [0.232, 0.034], [0.232, 0.2415], [-0.236, 0.2415]], [0.004, 0.004, 0.0535, 0.002], 10))); plate(s, -0.0090, 0.012, 0.0018, DM.satin(), 'dashFace');
    // the cluster sits at the back of a deep moulded opening with a faint bright lip
    const ds = [[0, -0.0092], [0.0012, -0.0104], [0.0034, -0.0170], [0.0056, -0.0340], [0.0068, -0.0640]], L = ds.map(([d]) => { const p = rr(CO.w - 2 * d, CO.h - 2 * d, CO.r - d, CO.a, CO.b, 10); p.push(p[0]); return p; });
    surf(L[0].map((_, i) => ds.map(([, c], j) => [...L[j][i], c])), (p) => [CO.a - p[0], CO.b - p[1], 0], DM.satin(), 'clusterTunnel');
    surf(L[0].map((_, i) => [[0.0006, -0.0094], [-0.0002, -0.0084], [-0.0014, -0.0082], [-0.0022, -0.0092]].map(([d, c]) => { const p = L[0][i], q = L[2][i], k = d / 0.0034; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, c]; })), [0, 0, 1], std('clusterLip', { color: 0x6b6e73, roughness: 0.35, metalness: 0.7 }), 'clusterLip');
  }
  const cc = toW(CO.a, CO.b, -0.034), C = frame(cc[0], cc[1], cc[2], 0.2);
  plate(roundedRectShape(0.352, 0.166, 0.040), 0, 0.01, 0.001, DM.piano(), 'clusterGlass', C);
  out.clusterScreen = add(new THREE.Mesh(new THREE.PlaneGeometry(0.306, 0.116), screens.clusterMat), C, 0, -0.002, 0.0020, 'clusterScreen');

  // centre surround: one raised panel holding the two tall vents, the screen and the trapezoid bar above it
  const VL = { a0: -0.231, a1: -0.186, b0: 0.096, b1: 0.222, n: 9 }, VR = { a0: 0.152, a1: 0.2215, b0: 0.106, b1: 0.2160, n: 7 };
  {
    const s = shapeFrom(fillet([[-0.241, 0.030], [0.2380, 0.030], [0.2380, 0.2462], [-0.236, 0.2462]], [0, 0, 0.0575, 0.002], 12)); for (const v of [VL, VR]) s.holes.push(hole(v.a0, v.a1, v.b0, v.b1, 0.007));
    const bar = fillet([[-0.170, 0.2080], [0.140, 0.2080], [0.118, 0.2400], [-0.156, 0.2400]], 0.002, 3); s.holes.push(poly(bar), hole(0.160, 0.220, 0.052, 0.094, 0.007)); plate(s, -0.0015, 0.014, 0.0030, DM.frame(), 'podSurround', F, 3);
    // sloped floor of the bar: high at the top edge, falling to a flat strip
    surf([[-0.172, -0.158], [0.142, 0.120]].map(([lo, hi]) => [[hi, 0.2418, -0.0030], [lerp(hi, lo, 0.28), 0.2305, -0.0115], [lerp(hi, lo, 0.28), 0.2305, -0.0115], [lo, 0.2060, -0.0105]]), [0, 0, 1], DM.satin(), 'podBar');
  }
  vent(F, { ...VL, c: -0.004, tab: 0.024 }); vent(F, { ...VR, c: -0.004, tab: 0.030 });
  // switch pair over the screen with its bright lip (5490, 7875); icons partly inferred
  { const P = new THREE.Group(); P.position.set(-0.017, 0.2245, -0.0085); P.rotation.x = -0.22; F.add(P);
    plate(shapeFrom(fillet([[-0.034, -0.0095], [0.030, -0.0095], [0.036, 0.0105], [-0.034, 0.0105]], 0.0022, 4)), 0.0050, 0.014, 0.0016, DM.piano(), 'podSwitchBase', P);
    for (const [i, id] of [[-1, 'hold'], [1, 'descent']]) key(P, i * 0.0158, -0.0015, 0.0300, 0.0128, 0.0078, id, ICON[id], { lw: 0.012, lh: 0.0105 });
    plate(roundedRectShape(0.0640, 0.0030, 0.0012, { cx: 0.0005, cy: 0.0072 }), 0.0086, 0.006, 0.0010, DM.silver(), 'podSwitchLip', P); }
  // release for the upper glovebox under the right-hand vent: a dished surround, embossed icon (7874, 7875)
  {
    const cx = 0.190, cy = 0.073, ds = [[0, -0.0040], [0.0020, -0.0090], [0.0050, -0.0110], [0.0050, -0.0150]], L = ds.map(([d]) => { const p = rr(0.060 - 2 * d, 0.042 - 2 * d, 0.0075 - d * 0.6, cx, cy, 6); p.push(p[0]); return p; });
    surf(L[0].map((_, i) => ds.map(([, c], j) => [...L[j][i], c])), [0, 0, 1], DM.frame(), 'releaseDish');
    out.controls.upperBoxBtn = key(F, cx, cy, 0.0485, 0.0305, -0.0040, 'upperBox', ICON.glovebox, { m: DM.satin(), r: 0.004, lw: 0.022, lh: 0.0165 });
  }

  // -------------------------------------------------------- 12" SYNC screen
  plate(box(-0.1700, 0.1380, 0.0375, 0.2030, 0.0070), 0.0012, 0.01, 0.0014, DM.piano(), 'syncGlass');
  out.syncScreen = add(new THREE.Mesh(new THREE.PlaneGeometry(0.2745, 0.1545), screens.syncMat), F, -0.016, 0.1203, 0.0026, 'syncScreen');
  // trailer backup knob below the narrow vent (5806, 7875)
  { const k = knob(0.0180, 0.0215, { grip: DM.dull(), face: DM.dull(), slots: 12, rimW: 0.14 }); k.position.set(-0.2095, 0.0665, -0.0015); k.name = 'backupKnob'; F.add(k); const n = label('ptba', 90, 90, ICON.trailerKnob); decal(n, 0.024, 0.024, -0.2095, 0.0665, 0.0205, 'backupKnobIcon'); }

  // ===================================================== the brushed band
  const SEC = [[-0.0060, -0.0600], [-0.0010, 0.0120], [0.0002, 0.0168], [0.0030, 0.0206], [0.0062, 0.0224], [0.0062, 0.0224], [0.0290, 0.0190], [0.0290, 0.0190], [0.0336, 0.0166], [0.0368, 0.0118], [0.0382, 0.0050], [0.0385, -0.0040], [0.0385, -0.0500]];
  const swoop = (P, c0) => P.map(([a, b]) => [a, b, c0(a, b)]);
  const dense = (P, st2) => { const o = [P[0]]; for (let i = 1; i < P.length; i++) { const k = Math.max(1, Math.ceil(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) / st2)); for (let j = 1; j <= k; j++) o.push([lerp(P[i - 1][0], P[i][0], j / k), lerp(P[i - 1][1], P[i][1], j / k)]); } return o; };
  {
    const R = [...fillet([[0.6555, 0.190], [0.832, 0.190], [0.832, 0.042], [0.300, 0.042]], [0, 0.036, 0.044, 0], 10, false), ...dense([[0.290, 0.0418], [0.262, 0.0384], [0.234, 0.0346], [0.215, 0.0340], [-0.196, 0.0340], [-0.236, 0.0340]], 0.05).map((p) => p)];
    const tail = [[-0.244, 0.034], [-0.250, 0.034], [-0.2545, 0.034], [-0.2570, 0.034], [-0.2580, 0.034]]; R.push(...tail);
    surf(sweepRows(swoop(R, (a, b) => (b > 0.06 ? 0 : 0.010 * ss(0.300, 0.225, a) - 0.070 * (1 - Math.sqrt(Math.max(0, 1 - ((-0.216 - Math.min(a, -0.216)) / 0.042) ** 2))))), SEC, 1), (p) => (p[1] > 0.12 ? [0, 0.2, 1] : [0, -0.2, 1]), DM.brushed(), 'dashBand');
    const Lp = fillet([[-0.6555, 0.190], [-0.832, 0.190], [-0.832, 0.042], [-0.560, 0.042]], [0, 0.036, 0.044, 0], 10, false); Lp.push([-0.540, 0.042], [-0.526, 0.042], [-0.517, 0.042], [-0.512, 0.042], [-0.5105, 0.042]);
    surf(sweepRows(swoop(Lp, (a, b) => (b > 0.06 ? 0 : -0.060 * (1 - Math.sqrt(Math.max(0, 1 - ((Math.max(a, -0.552) + 0.552) / 0.042) ** 2))))), SEC, -1), (p) => (p[1] > 0.12 ? [0, 0.2, 1] : [0, -0.2, 1]), DM.brushed(), 'dashBand');
  }
  // chrome clasp on each end: mirror face between two raised bars, five fine ribs round the side (7874, 5490)
  for (const s of [-1, 1]) {
    const lift = [[0.1390, 0.0002], [0.1386, 0.0020], [0.1346, 0.0020], [0.1338, 0.0009], [0.1338, 0.0009], [0.1010, 0.0009], [0.1010, 0.0009], [0.1002, 0.0020], [0.0962, 0.0020], [0.0958, 0.0002]];
    const rowsC = lift.map(([b, h]) => SEC.map(([n, c], i) => { const inn = i < 2, outr = i > 9; return [s * (0.832 + n + (inn ? -h : outr ? h : 0) ), b, c + (inn || i > 11 ? 0 : h)]; }));
    surf(rowsC, [0, 0, 1], TM.chrome(), 'bandClasp');
    for (let i = 0; i < 5; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.0018, 0.040), TM.chrome()), F, s * 0.8716, 0.1055 + i * 0.0060, -0.026, 'claspRib');
  }
  { const sd = decalMat('dashsdline', 1536, 120, (c, w, h) => { c.font = 'italic 900 92px "Arial Black", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.letterSpacing = '10px'; c.lineWidth = 7; c.strokeStyle = 'rgba(196,199,204,0.92)'; c.strokeText('SUPER DUTY', w / 2, h / 2 + 4); c.fillStyle = 'rgba(38,40,43,1)'; c.fillText('SUPER DUTY', w / 2, h / 2 + 4); }, { metal: 0.6, rough: 0.4 });
    const o = add(labelMesh(sd, 0.345, 0.027), F, 0.468, 0.0452, -0.0165, 'dashSuperDuty'); o.rotation.x = -Math.PI / 2 + Math.atan2(0.005, 0.072); }

  // ---------------------------------------------------------- end vents
  for (const s of [-1, 1]) {
    const m = (a0, a1) => (s > 0 ? [a0, a1] : [-a1, -a0]), [p0, p1] = m(0.6505, 0.842), [v0, v1] = m(0.690, 0.8225), pl = shapeFrom(fillet([[p0, 0.030], [p1, 0.030], [p1, 0.202], [p0, 0.202]], 0.004, 3)); pl.holes.push(hole(v0, v1, 0.058, 0.180, 0.016)); plate(pl, -0.0240, 0.012, 0.0025, DM.satin(), 'endVentFace', F, 3);
    vent(F, { a0: v0, a1: v1, b0: 0.058, b1: 0.180, n: 6, c: -0.026, tab: 0.048 });
  }

  // ----------------------------------------------- upper glovebox (door hinged under the pad; the bin behind it is inferred)
  {
    const a0 = 0.2795, a1 = 0.6465, hb = 0.1755, hc = -0.0500, pivot = new THREE.Group(), D = new THREE.Group(); pivot.name = 'upperGlovebox'; pivot.position.set(0, hb, hc); D.position.set(0, -hb, -hc); pivot.add(D); F.add(pivot);
    const S = [[0.1760, -0.0560], [0.1755, -0.0480], [0.1730, -0.0435], [0.1640, -0.0395], [0.1480, -0.0362], [0.1280, -0.0345], [0.1060, -0.0348], [0.0860, -0.0375], [0.0680, -0.0425], [0.0560, -0.0480], [0.0495, -0.0525], [0.0480, -0.0560], [0.0480, -0.0600]];
    const stA = [[a0, 1], [a0 + 0.0006, 0.45], [a0 + 0.0022, 0.12], [a0 + 0.0055, 0], [a0 + 0.12, 0], [a1 - 0.12, 0], [a1 - 0.0055, 0], [a1 - 0.0022, 0.12], [a1 - 0.0006, 0.45], [a1, 1]];
    const door = surf(stA.map(([a, e]) => S.map(([b, c]) => [a, b, c - 0.0055 * e])), [0, 0, 1], DM.panel(), 'upperBoxDoor', D);
    const back = surf([a0 + 0.001, a1 - 0.001].map((a) => S.map(([b, c]) => [a, b, c - 0.0105])), [0, 0, -1], DM.dull(), 'upperBoxBack', D);
    // slim chrome strip along the foot of the door, thinning to points
    const cS = (b) => { for (let i = 1; i < S.length; i++) if (S[i][0] <= b) return lerp(S[i - 1][1], S[i][1], (b - S[i - 1][0]) / (S[i][0] - S[i - 1][0])); return -0.05; };
    const strip = surf([[0.296, 0.0725, 0.05], [0.306, 0.0660, 1], [0.45, 0.0650, 1], [0.598, 0.0640, 1], [0.606, 0.0635, 1.35], [0.622, 0.0632, 1.35]].map(([a, b, k]) => [[0.0030, 0], [0.0026, 0.0026], [0.0004, 0.0036], [-0.0024, 0.0030], [-0.0032, 0]].map(([v, c]) => [a, b + v * k, cS(b + v * k) + 0.0002 + c * k])), [0, 0, 1], TM.chrome(), 'upperBoxStrip', D);
    for (const m of [door, back, strip]) m.userData.noMerge = true;
    const bx = { a0: 0.286, a1: 0.640, b0: 0.0520, b1: 0.1700, c0: -0.0610, c1: -0.2350 }, loopA = [[bx.a0, bx.b0], [bx.a1, bx.b0], [bx.a1, bx.b1], [bx.a0, bx.b1], [bx.a0, bx.b0]], liner = std('binLiner', { color: 0x232325, roughness: 0.96, side: THREE.DoubleSide });
    surf(loopA.map(([a, b]) => [[a, b, bx.c0], [a, b, bx.c1], [(bx.a0 + bx.a1) / 2, (bx.b0 + bx.b1) / 2, bx.c1]]), [0, 0, 1], liner, 'upperBoxBin');
    const rim = box(0.2790, 0.6485, 0.0440, 0.1765, 0.004); rim.holes.push(hole(bx.a0, bx.a1, bx.b0, bx.b1, 0.006)); plate(rim, -0.0585, 0.004, 0.0008, DM.satin(), 'upperBoxRim');
    out.upperGlovebox = pivot;
  }

  // ========================================================== centre stack
  // It leans: the foot of the panel comes out toward the seats and overhangs the phone tray (7875, 5488).
  const LEAN = 0.36, K = new THREE.Group(); K.rotation.x = -LEAN; K.position.set(0, -0.0110, 0.0000); F.add(K);
  {
    const X = [[-0.266, -0.160], [-0.2660, -0.0620], [-0.2630, -0.0555], [-0.2630, -0.0555], [-0.2080, -0.0035], [-0.2080, -0.0035], [-0.2010, 0], [-0.1520, 0], [-0.1520, 0], [-0.1500, 1], [0, 1], [0.1500, 1], [0.1520, 0], [0.1520, 0], [0.2440, 0], [0.2540, -0.0020], [0.2605, -0.0085], [0.2630, -0.0190], [0.2640, -0.1600]];
    const dn = (l, i = 0) => [-0.0960 - l * Math.cos(LEAN), -l * Math.sin(LEAN) - i], Y = [[0.0240, -0.030, 0], [0.0060, -0.0130, 0], [-0.0050, -0.0030, 0], [-0.0130, 0, 0], [-0.0930, 0, 0], [-0.0955, -0.0008, 0], [-0.0960, -0.0020, 0], [-0.0960, -0.0020, 0], [...dn(0.0004), 1], [...dn(0.0900), 1], [...dn(0.1060, 0.0040), 1], [...dn(0.1130, 0.0140), 1], [...dn(0.1150, 0.0340), 1]];
    surf(Y.map(([y, dc, low]) => X.map(([x, c]) => (c === 1 ? [x, y, low ? -0.075 : dc] : [x, y, Math.max(-0.160, c + (c > -0.159 ? dc : 0))]))), (p) => [p[0] > 0.255 ? 1 : p[0] < -0.262 ? -1 : 0, 0, 0.5], DM.satin(), 'stackBody', K);
  }
  plate(shapeFrom(fillet([[-0.196, -0.0905], [0.140, -0.0905], [0.156, -0.074], [0.156, -0.020], [0.120, 0.0010], [-0.160, 0.0010], [-0.196, -0.020]], [0.010, 0.012, 0.012, 0.014, 0.010, 0.010, 0.014], 5)), 0.0045, 0.012, 0.0035, DM.piano(), 'hvacPanel', K, 3);
  const KC = 0.0066;                                              // key faces
  const kn = (a, b, r, id, draw) => { const k = knob(r, r * 1.02, { grip: DM.alu() }); k.position.set(a, b, 0.0040); k.name = 'hvacKnob'; K.add(k); decal(label(id, 132, 132, draw), r * 1.62, r * 1.62, a, b, 0.0042 + r * 1.02, 'knobCap', K); return k; };
  kn(-0.0935, -0.0215, 0.0172, 'kVol', ICON.vol); kn(0.0530, -0.0215, 0.0172, 'kTune', ICON.tune); kn(-0.1445, -0.0660, 0.0218, 'kDrv', ICON.dualL); kn(0.1120, -0.0660, 0.0218, 'kPas', ICON.dualR);
  { // upper cluster: camera / hazard / traction over track keys
    const w = 0.0350, x0 = -0.0553; ['camera', 'hazard', 'traction'].forEach((id, i) => { const k = key(K, x0 + i * (w + 0.0006), -0.0130, w, 0.0140, KC, id, ICON[id], { lw: 0.0160, lh: 0.0112 }); if (id === 'hazard') out.controls.hazard = k; });
    ['prev', 'play', 'next'].forEach((id, i) => key(K, x0 + i * (w + 0.0006), -0.0300, w, 0.0140, KC, id, ICON[id], { lw: 0.0140, lh: 0.0090 }));
    plate(box(-0.0760, 0.0350, -0.0223, -0.0207, 0.0006), KC + 0.0006, 0.004, 0.0004, TM.chrome(), 'keyLine', K);
    // lower cluster: seven climate keys, chrome line, seat keys either side of the silver fan rocker
    const u = 0.0306, y0 = -0.1078 + 0.0021; ['maxdef', 'reardef', 'airdir', 'auto', 'recirc', 'ac', 'maxac'].forEach((id, i) => key(K, y0 + i * (u + 0.0006), -0.0570, u, 0.0150, KC, id, ICON[id], { lw: 0.0230, lh: 0.0118 }));
    plate(box(-0.1230, 0.0905, -0.0666, -0.0650, 0.0006), KC + 0.0006, 0.004, 0.0004, TM.chrome(), 'keyLine', K);
    [['heatwheel', 0], ['seatheat', 1], ['seatvent', 2], ['seatvent2', 5], ['seatheat2', 6]].forEach(([id, i]) => key(K, y0 + i * (u + 0.0006), -0.0752, u, 0.0142, KC, id, ICON[id], { lw: 0.0150, lh: 0.0112 }));
    const fx = y0 + 3.5 * (u + 0.0006); surf([[-0.0305, 0.7], [-0.0290, 1], [0.0290, 1], [0.0305, 0.7]].map(([dx, k]) => [[-0.0675, 0.0045], [-0.0680, 0.0085], [-0.0760, 0.0105], [-0.0815, 0.0160], [-0.0832, 0.0168], [-0.0842, 0.0156], [-0.0840, 0.0045]].map(([b, c]) => [fx + dx, b, 0.0040 + (c - 0.0040) * k])), [0, 0, 1], DM.silver(), 'fanRocker', K);
    const fl = decal(label('fan', 230, 60, ICON.fan), 0.0420, 0.0100, fx, -0.0720, 0.0102, 'fanIcon', K); fl.rotation.x = -0.22;
  }
  // two outlets behind hinged covers in one recessed surround (5806, 7875)
  {
    const s = box(0.1640, 0.2460, -0.1060, 0.0020, 0.010); s.holes.push(hole(0.1660, 0.2440, -0.1040, 0, 0.0085)); plate(s, 0.0004, 0.004, 0.0003, DM.seam(), 'outletSurround', K);
    for (const [b0, b1, id, t] of [[-0.0430, -0.0030, 'o12', ['12 V']], [-0.1010, -0.0480, 'o110', ['AC 120V', '400W MAX']]]) {
      plate(box(0.1700, 0.2400, b0, b1, 0.0050), 0.0052, 0.010, 0.0034, DM.satin(), 'outletCover', K, 3); decal(label(id, 210, 90, (c, W, H) => { c.font = '600 27px Arial'; t.forEach((q, i) => c.fillText(q, W / 2, H / 2 + (i - (t.length - 1) / 2) * 31)); }), 0.0420, 0.0180, 0.205, (b0 + b1) / 2, 0.0056, 'outletLabel', K);
    }
  }
  // switches on the flank that faces the driver: brake-gain squeeze tabs, 4x4, exhaust brake, drive mode (7875, 0119)
  {
    const e = new THREE.Vector3(0.055, 0, 0.052).normalize(), S = new THREE.Group(); S.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-e.z, 0, e.x))); S.position.set(-0.2355, 0, -0.0295); K.add(S);
    plate(box(-0.0330, 0.0330, -0.0960, -0.0020, 0.004), 0.0022, 0.004, 0.0010, DM.piano(), 'sideSwitchPlate', S);
    for (const [x, y, c] of [[-0.0060, -0.0090, 0.020], [0.0060, -0.0175, 0.024]]) plate(roundedRectShape(0.0270, 0.0100, 0.0028, { cx: x, cy: y }), c, 0.022, 0.0026, DM.frame(), 'brakeGainTab', S, 3);
    key(S, -0.0157, -0.0325, 0.0296, 0.0125, 0.0046, 'k2h', ICON.h2, { lw: 0.014, lh: 0.0095 }); key(S, 0.0157, -0.0325, 0.0296, 0.0125, 0.0046, 'k4h', ICON.h4, { lw: 0.014, lh: 0.0095 }); key(S, 0.0157, -0.0465, 0.0296, 0.0125, 0.0046, 'k4l', ICON.l4, { lw: 0.014, lh: 0.0095 });
    const eb = key(S, -0.0157, -0.0465, 0.0296, 0.0125, 0.0046, 'exh', ICON.exh, { lw: 0.0155, lh: 0.0095 }); out.controls.exhaustBrake = eb;
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.0080, 0.0010, 0.0006), new THREE.MeshStandardMaterial({ color: 0x113311, emissive: 0x33ff55, emissiveIntensity: 0 })); add(led, S, -0.0157, -0.0519, 0.0048, 'exhaustBrakeLed'); out.ebLed = led;
    const k = knob(0.0145, 0.0185, { grip: DM.dull(), face: DM.dull(), slots: 12, rimW: 0.14 }); k.position.set(-0.0040, -0.0735, 0.002); k.name = 'driveModeKnob'; S.add(k); decal(label('dmode', 110, 110, ICON.driveMode), 0.0200, 0.0200, -0.0040, -0.0735, 0.0207, 'driveModeLabel', S);
  }
  // black panel under the cluster, start button at its right end beside the column (0119, 5806)
  plate(shapeFrom(fillet([[-0.560, -0.026], [-0.2620, -0.026], [-0.2560, 0.0440], [-0.560, 0.0440]], [0.004, 0.012, 0.004, 0.004], 5)), 0.0090, 0.022, 0.005, DM.satin(), 'columnPanel', F, 3);
  const start = new THREE.Group(); start.position.set(-0.2920, 0.0100, 0.0092); start.name = 'startButton'; F.add(start);
  { const ring = new THREE.Mesh(new THREE.LatheGeometry([[0.0205, 0], [0.0203, 0.0030], [0.0192, 0.0044], [0.0180, 0.0046], [0.0170, 0.0036], [0.0168, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 48), TM.chromeDS()); ring.rotation.x = Math.PI / 2; ring.name = 'startRing'; start.add(ring); }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0166, 0.0166, 0.006, 40), DM.piano()); cap.rotation.x = Math.PI / 2; cap.position.z = 0.0000; start.add(cap);
  const capMat = decalMat('startBtn', 128, 128, (c) => { c.fillStyle = '#e8e8e8'; c.textAlign = 'center'; c.font = 'bold 21px Arial'; c.fillText('ENGINE', 64, 50); c.fillText('START', 64, 74); c.fillText('STOP', 64, 97); c.fillRect(38, 54, 52, 2); }, { emissive: 0xbfeaff });
  const face2 = new THREE.Mesh(new THREE.CircleGeometry(0.0158, 32), capMat); face2.position.z = 0.0033; start.add(face2); out.controls.start = start; out.startCapMat = capMat;

  // ================================================ tan lower dash + glovebox
  const tan = mat('dashTan');
  // profile of the lower dash (front edge of the knee panel, rolling under): one smooth curve for both sides
  const LP = new THREE.CatmullRomCurve3([[3.60, 1.331], [3.402, 1.330], [3.392, 1.321], [3.388, 1.300], [3.384, 1.240], [3.388, 1.180], [3.402, 1.125], [3.435, 1.078], [3.50, 1.045], [3.70, 1.025]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(720);
  const xL = (y) => { let i = 82; while (i < 718 && LP[i].y > y) i++; const p = LP[i - 1], q = LP[i], t = (p.y - y) / (p.y - q.y || 1); return p.x + (q.x - p.x) * Math.min(1, Math.max(0, t)); };
  const low = (z0, z1, name, yMax = 2) => {
    const P = LP.filter((p, i) => p.y <= yMax && (i % 24 === 0 || i === 720)); if (yMax < 2) P.unshift(new THREE.Vector3(xL(yMax), yMax, 0));
    const Z = [0, 0.004, 0.010, 0.020, 0.10, 0.30].filter((d) => d < (z1 - z0) / 2), zs = [...Z.map((d) => z0 + d), ...Z.reverse().map((d) => z1 - d)];
    return add(new THREE.Mesh(patch((u, v) => { const z = zs[Math.round(u * (zs.length - 1))], i = Math.min(P.length - 1, Math.round(v * (P.length - 1))), e = 0.012 * (1 - ss(z0, z0 + 0.02, z) * ss(z1, z1 - 0.02, z)); return [P[i].x + e, P[i].y, z]; }, zs.length - 1, P.length - 1), tanDS()), g, 0, 0, 0, name);
  };
  function tanDS() { const m = std('dashTanDS', {}); if (!m.userData.set) { m.copy(tan); m.name = 'dashTanDS'; m.side = THREE.DoubleSide; m.userData = { set: true }; } return m; }
  low(-HW, -0.250, 'lowerDashL');
  const Y_SEAM = 1.088; low(0.256, HW, 'lowerDashRUnder', Y_SEAM - 0.0006);
  // end panels: close the dash off at both doors; tan up to the pad with the side demister grille in it (7874, 5490)
  const endPanel = (pts, m, name) => { for (const sd of [-1, 1]) { const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), eg = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 8 }); add(new THREE.Mesh(eg, m), g, 0, 0, sd > 0 ? HW - 0.008 : -HW, name).castShadow = true; } };
  endPanel([[3.930, 1.506], [3.62, 1.507], [3.500, 1.513], [3.468, 1.508], [3.468, 1.476], [3.930, 1.470]], DM.pad(), 'dashEndUpper');
  endPanel([[3.930, 1.468], [3.470, 1.474], [3.450, 1.312], [3.404, 1.303], [3.396, 1.290], [3.392, 1.240], [3.396, 1.180], [3.410, 1.127], [3.442, 1.082], [3.505, 1.050], [3.705, 1.030], [3.930, 1.030]], tan, 'dashEndLower');
  for (const s of [-1, 1]) { const v = add(labelMesh(label('endvent' + s, 240, 300, (c, W, H) => { c.save(); if (s < 0) { c.translate(W, 0); c.scale(-1, 1); } c.beginPath(); c.moveTo(56, 12); c.lineTo(W - 8, 30); c.lineTo(W - 34, H - 10); c.lineTo(10, H - 26); c.closePath(); c.fillStyle = '#8f795f'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#6d5b46'; c.stroke(); c.clip(); c.fillStyle = '#0b0a09'; for (let i = 0; i < 8; i++) { c.beginPath(); const x = 30 + i * 25; c.moveTo(x + 30, 34); c.lineTo(x + 42, 36); c.lineTo(x + 8, H - 36); c.lineTo(x - 4, H - 38); c.fill(); } c.restore(); }), 0.072, 0.090), g, 3.560, 1.345, s * (HW + 0.0026), 'endVent'); v.rotation.y = s > 0 ? 0 : Math.PI; }
  // glovebox: the passenger's knee panel is cut open for it (bins.js)
  out.glovebox = buildGlovebox(g, { xL, z0: 0.256, z1: HW, yTop: 1.327, ySeam: Y_SEAM, tan });

  // ---------------------------------- lamp switches left of the wheel (5490)
  const H = frame(3.3810, 1.2300, -0.757, -0.02);
  plate(roundedRectShape(0.1560, 0.1040, 0.0120), 0.0050, 0.014, 0.0040, DM.satin(), 'lampPanel', H, 3);
  for (let i = 0; i < 4; i++) surf([-0.0720, -0.0690, 0.0690, 0.0720].map((x, q) => [[0.0024, 0], [0.0012, 0.0018], [-0.0012, 0.0018], [-0.0024, 0]].map(([v, c]) => [x, 0.0415 - i * 0.0072 + v, 0.0048 + c * (q % 3 ? 1 : 0.1)])), [0, 0, 1], DM.satin(), 'lampRib', H);
  plate(roundedRectShape(0.1480, 0.0560, 0.0090, { cx: 0, cy: -0.0190 }), 0.0068, 0.006, 0.0014, DM.piano(), 'lampPlate', H);
  const hk = knob(0.0215, 0.0150, { grip: DM.alu(), slots: 40, rimW: 0.10 }); hk.position.set(-0.0270, -0.0190, 0.0066); hk.name = 'headlampKnob'; H.add(hk); out.controls.headlightKnob = hk;
  const fog = new THREE.Group(); fog.position.set(-0.0270, -0.0190, 0.0214); fog.name = 'fogButton'; H.add(fog); { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0130, 0.0030, 36), DM.piano()); c.rotation.x = Math.PI / 2; c.name = 'fogCap'; fog.add(c); } decal(label('fog', 100, 100, ICON.fog), 0.0150, 0.0150, 0, 0, 0.0018, 'fogIcon', fog); out.controls.fogBtn = fog;
  key(H, -0.0632, -0.0080, 0.0175, 0.0195, 0.0084, 'truckLamp', ICON.truckLamp); key(H, -0.0632, -0.0290, 0.0175, 0.0195, 0.0084, 'trailer2x', ICON.trailer2x);
  decal(label('lampPos', 90, 250, ICON.lampPos), 0.0160, 0.0444, 0.0080, -0.0190, 0.0072, 'lampPositions', H);
  key(H, 0.0315, -0.0080, 0.0210, 0.0195, 0.0084, 'dimUp', ICON.dimUp); key(H, 0.0315, -0.0290, 0.0210, 0.0195, 0.0084, 'dimDn', ICON.dimDn);
  out.controls.cargoBtn = key(H, 0.0590, -0.0080, 0.0230, 0.0195, 0.0084, 'cargo', ICON.cargo); key(H, 0.0590, -0.0290, 0.0230, 0.0195, 0.0084, 'bedLamp', ICON.bedLamp);
  // parking brake lever and pedal-adjust rocker below it
  { const P = frame(3.3855, 1.1420, -0.757, -0.10); plate(shapeFrom(fillet([[-0.066, -0.012], [-0.008, -0.012], [-0.006, 0.013], [-0.066, 0.013]], 0.003, 4)), 0.0085, 0.014, 0.0030, DM.key(), 'parkBrakeLever', P, 3); decal(label('epb', 230, 100, ICON.epb), 0.0420, 0.0183, -0.0365, 0.0004, 0.0089, 'parkBrakeIcon', P);
    plate(roundedRectShape(0.0230, 0.0400, 0.0050, { cx: 0.030, cy: 0.004 }), 0.0075, 0.012, 0.0030, DM.key(), 'pedalRocker', P, 3); decal(label('pedal', 100, 190, ICON.pedal), 0.0145, 0.0275, 0.030, 0.004, 0.0079, 'pedalRockerIcon', P); }

  out.labelMat = labelMat();                                    // legends: backlit with the ignition on (controls.js)
  const anchor = new THREE.Object3D(); anchor.position.set(3.37, 1.3, -0.2); g.add(anchor); out.dashAnchor = anchor;
  return g;
}
