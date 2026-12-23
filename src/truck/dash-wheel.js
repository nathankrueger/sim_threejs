// Steering wheel, column shroud, column shifter and stalks (photos 5490, 7664, 1524, 5488, 5806).
// Wheel frame: x right, y up, z toward the driver. One satin carrier runs from the 9 and 3 o'clock wings into a wide
// lower loop with a brushed inner lip; a domed airbag cover stands proud of it between two black key pods.
import * as THREE from 'three';
import { TM } from './mats.js';
import { roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { fillet, relief } from './sculpt.js';
import { DM, ss, lerp, label, labelMesh, skin } from './dash-kit.js';
import { ICON } from './dash-icons.js';

/** sculpt.js reliefs face -z; turn one to face the driver */
function toFront(g) {
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index.array; for (let i = 0; i < p.count; i++) { p.setZ(i, -p.getZ(i)); n.setZ(i, -n.getZ(i)); }
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } return g;
}
/** round tube of varying radius: pts [x, y, z], r(t) → [side, up] half sizes */
function limb(pts, r, { seg = 28, sides = 20, e = 1 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), fr = c.computeFrenetFrames(seg), rows = [], P = new THREE.Vector3(), mid = new Map(); let U = null;
  for (let i = 0; i <= seg; i++) { const t = i / seg; c.getPointAt(t, P); const T = fr.tangents[i]; if (!U) { U = new THREE.Vector3(0, 0, 1).cross(T).normalize(); } else { U.addScaledVector(T, -U.dot(T)).normalize(); } const V = new THREE.Vector3().crossVectors(T, U), [a, b] = r(t), row = []; for (let k = 0; k <= sides; k++) { const q = (k / sides) * Math.PI * 2, cs = Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** e, sn = Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** e; const v = [P.x + (U.x * cs * a + V.x * sn * b), P.y + (U.y * cs * a + V.y * sn * b), P.z + (U.z * cs * a + V.z * sn * b)]; mid.set(v, P.clone()); row.push(v); } rows.push(row); }
  const flat = rows.flat(); return skin(rows, (p) => { let m = null, d = 1e9; for (let i = 0; i < flat.length; i += sides + 1) { const q = mid.get(flat[i]), e2 = (q.x - p[0]) ** 2 + (q.y - p[1]) ** 2 + (q.z - p[2]) ** 2; if (e2 < d) { d = e2; m = q; } } return [p[0] - m.x, p[1] - m.y, p[2] - m.z]; });
}

export function buildWheel(rimMat) {
  const w = new THREE.Group(), R = 0.184;
  const add = (m, x, y, z, name, parent = w) => { m.position.set(x, y, z); m.name = name; m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  // rim: fuller at ten-and-two and four-and-eight, where the hands go; leather joints at each change of section
  const rim = new THREE.TorusGeometry(R, 0.0160, 18, 112), p = rim.attributes.position, bump = (a) => { let k = 0; for (const c of [0.62, Math.PI - 0.62, -0.52, Math.PI + 0.52]) { let d = Math.abs(a - c); d = Math.min(d, Math.PI * 2 - d); k += 1 - ss(0.16, 0.42, d); } return k; };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), k = 1 + 0.10 * bump(a), rr = Math.hypot(x, y), q = R + (rr - R) * k; p.setXYZ(i, (x / rr) * q, (y / rr) * q, p.getZ(i) * 1.12 * k); } rim.computeVertexNormals();
  add(new THREE.Mesh(rim, rimMat), 0, 0, 0, 'wheelRim');
  for (const a of [1.02, Math.PI - 1.02, -0.30, Math.PI + 0.30, -1.02, Math.PI + 1.02]) { const t = add(new THREE.Mesh(new THREE.TorusGeometry(0.0169, 0.0006, 5, 28), DM.seam()), Math.cos(a) * R, Math.sin(a) * R, 0, 'wheelJoint'); t.rotation.set(Math.PI / 2, a, 0, 'ZYX'); t.rotation.set(0, 0, 0); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-Math.sin(a), Math.cos(a), 0)); t.scale.set(1.06, 1.06, 1); }
  { // baseball stitch round the inside of the grip
    const spans = [[0.24, Math.PI - 0.24], [-1.05, -0.36], [Math.PI + 0.36, Math.PI + 1.05]], N = 168, im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0005, 0.0005, 0.0058, 5, 1), DM.thread(), N), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tot = spans.reduce((s, [a, b]) => s + b - a, 0); let i = 0;
    for (const [a, b] of spans) { const n = Math.round((N * (b - a)) / tot); for (let k = 0; k < n && i < N; k++, i++) { const t = a + ((b - a) * (k + 0.5)) / n, s = k % 2 ? 1 : -1, rr = R - 0.0163 * (1 + 0.10 * bump(t)); m4.compose(new THREE.Vector3(Math.cos(t) * rr, Math.sin(t) * rr, 0.0030 + s * 0.0017), q.setFromUnitVectors(up, new THREE.Vector3(-Math.sin(t), Math.cos(t), 0).multiplyScalar(0.8).add(new THREE.Vector3(0, 0, s * 0.6)).normalize()), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); } }
    im.count = i; im.name = 'wheelStitch'; w.add(im);
  }
  // carrier
  const zc = (x, y) => { const r = Math.hypot(x, y); return 0.0275 - 0.25 * Math.max(0, r - 0.086) - (y < -0.08 ? 0.02 * ss(0.10, 0.17, r) * 0 : 0); };
  const half = [[0.050, 0.0880], [0.0790, 0.0660], [0.0960, 0.0470], [0.1500, 0.0440], [0.1755, 0.0400], [0.1755, -0.0360], [0.1560, -0.0500], [0.1080, -0.0560], [0.0860, -0.0680], [0.0800, -0.1120], [0.0860, -0.1470], [0.0880, -0.1560], [0.0600, -0.1690], [0.0300, -0.1775]];
  const outline = fillet([...half, ...half.map(([x, y]) => [-x, y]).reverse()], half.map(() => 0).concat(half.map(() => 0)).map((_, i) => [0.022, 0.030, 0.014, 0.020, 0, 0, 0.014, 0.020, 0.016, 0.040, 0.020, 0, 0, 0][i < 14 ? i : 27 - i]), 6);
  const hs = [[-0.0350, -0.0950], [0.0350, -0.0950], [0.0530, -0.1360], [0.0440, -0.1510], [-0.0440, -0.1510], [-0.0530, -0.1360]], hl = fillet(hs, [0.009, 0.009, 0.014, 0.012, 0.012, 0.014], 5);
  add(new THREE.Mesh(toFront(relief(outline, [hl], zc, { cell: 0.020, roll: 0.0048, skirt: (x, y) => zc(x, y) - 0.020, holeSkirt: (x, y) => zc(x, y) - 0.022, k: 3 })), DM.frame()), 0, 0, 0, 'wheelCarrier');
  { // brushed lip lining the loop
    const cx = 0, cy = -0.123, ring = [...hl, hl[0]], ds = [[1.115, 0.0004], [1.105, 0.0018], [1.030, 0.0014], [1.000, -0.0010], [0.975, -0.0060], [0.955, -0.0190]];
    add(new THREE.Mesh(skin(ring.map(([x, y]) => ds.map(([k, z]) => { const X = cx + (x - cx) * k, Y = cy + (y - cy) * k; return [X, Y, zc(X, Y) + z]; })), (q) => [cx - q[0], cy - q[1], 0.05]), DM.brushed()), 0, 0, 0, 'wheelLoopLip');
  }
  // airbag cover: grained, domed, breaking back above the brow line
  const po = fillet([[-0.0520, 0.0790], [0.0520, 0.0790], [0.0800, 0.0520], [0.0790, -0.0180], [0.0460, -0.0800], [-0.0460, -0.0800], [-0.0790, -0.0180], [-0.0800, 0.0520]], [0.030, 0.030, 0.026, 0.030, 0.022, 0.022, 0.030, 0.026], 8);
  const zp = (x, y) => 0.0470 + 0.0070 * (1 - (x / 0.085) ** 2) * (1 - (y / 0.095) ** 2) - 0.32 * Math.max(0, y - 0.045) * ss(0.045, 0.056, y);
  add(new THREE.Mesh(toFront(relief(po, [], zp, { cell: 0.016, roll: 0.0080, skirt: 0.0240, k: 2 })), padSkin()), 0, 0, 0, 'airbagPad');
  const oy = 0.0110, oz = zp(0, oy) + 0.0006, ov = new THREE.Mesh(new THREE.CircleGeometry(0.0305, 56), null); w.userData.oval = ov; add(ov, 0, oy, oz + 0.0016, 'wheelOval'); ov.scale.set(1, 0.42, 1);
  { const rO = new THREE.Mesh(new THREE.LatheGeometry([[0.0302, 0.0014], [0.0306, 0.0026], [0.0316, 0.0030], [0.0326, 0.0022], [0.0330, -0.0014]].map(([x, y]) => new THREE.Vector2(x, y)), 56), TM.chromeDS()); rO.rotation.x = Math.PI / 2; const o = new THREE.Group(); o.add(rO); o.scale.set(1, 0.43, 1); o.position.set(0, oy, oz - 0.0004); rO.name = 'wheelOvalRim'; w.add(o); }
  add(labelMesh(label('airbag', 220, 120, (c) => { c.strokeStyle = c.fillStyle = 'rgba(8,8,9,0.85)'; c.font = '600 30px Arial'; c.letterSpacing = '4px'; c.fillText('AIRBAG', 110, 30); c.lineWidth = 5; c.beginPath(); c.arc(110, 74, 20, 0.3, 2.84); c.stroke(); c.beginPath(); c.arc(110, 92, 6, 0, 7); c.stroke(); }), 0.0330, 0.0180), 0, -0.0300, zp(0, -0.03) + 0.0007, 'airbagText');
  // key pods
  for (const s of [-1, 1]) {
    const G = new THREE.Group(); G.position.set(s * 0.1215, -0.0015, zc(0.1215, 0) + 0.0016); G.rotation.y = s * 0.245; w.add(G);
    const mir = (P2) => (s > 0 ? P2 : P2.map(([x, y]) => [-x, y]).reverse()), plate = (P2, z, d, b, m, name) => add(slab(shapeFrom(mir(P2)), d, b, m, 2), 0, 0, z, name, G);
    plate(fillet([[-0.0405, 0.0325], [0.0200, 0.0355], [0.0370, 0.0220], [0.0390, -0.0140], [0.0250, -0.0370], [-0.0405, -0.0380]], [0.004, 0.008, 0.008, 0.010, 0.010, 0.004], 5), 0.0012, 0.008, 0.0016, DM.piano(), 'wheelPod');
    const cap = (P2, id, w0, h0, W, H) => { plate(fillet(P2, 0.0014, 3), 0.0032, 0.004, 0.0007, DM.key(), id + 'Cap'); let x = 0, y = 0; for (const q of P2) { x += q[0] / P2.length; y += q[1] / P2.length; } add(labelMesh(label('w_' + id, W, H, ICON[id]), w0, h0), s * x, y, 0.0036, id + 'Icon', G); };
    const q = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], T = -0.0072, Lb = -0.0142;
    // inner column, middle stack, outer column (cut corner), then the bright line and three keys under it
    if (s > 0) cap(q(-0.0385, -0.0162, T, 0.0310), 'back', 0.0160, 0.0140, 128, 112);
    else { cap(q(-0.0385, -0.0162, T + 0.0194, 0.0310), 'gap', 0.0130, 0.0130, 104, 104); cap(q(-0.0385, -0.0162, T, T + 0.0184), 'lane', 0.0130, 0.0130, 104, 104); }
    [['up', 'setp'], ['ok', 'xo'], ['down', 'setm']].forEach((id, i) => { const y1 = 0.0318 - i * 0.0130; cap(q(-0.0152, 0.0068, y1 - 0.0120, y1), id[s > 0 ? 0 : 1], s > 0 ? 0.0100 : 0.0145, 0.0075, s > 0 ? 80 : 116, 60); });
    cap([[0.0078, T], [0.0360, T], [0.0352, 0.0205], [0.0195, 0.0332], [0.0078, 0.0328]], s > 0 ? 'menu' : 'acc', s > 0 ? 0.0180 : 0.0165, s > 0 ? 0.0140 : 0.0165, s > 0 ? 144 : 128, s > 0 ? 112 : 128);
    plate(q(-0.0390, 0.0372, -0.0122, -0.0092), 0.0036, 0.004, 0.0010, DM.silver(), 'wheelPodLine');
    const lo = s > 0 ? ['phone', 'prev', 'next'] : ['voice', 'volp', 'volm']; cap(q(-0.0385, -0.0162, -0.0362, Lb), lo[0], 0.0140, 0.0110, 112, 88); cap(q(-0.0152, 0.0068, -0.0362, Lb), lo[1], 0.0140, 0.0110, 112, 88); cap([[0.0078, -0.0360], [0.0222, -0.0352], [0.0345, Lb], [0.0078, Lb]], lo[2], 0.0130, 0.0100, 104, 80);
  }
  return w;
}
let _pad = null;
const padSkin = () => { if (!_pad) { _pad = new THREE.MeshStandardMaterial({ name: 'airbagSkin', color: 0x232326, roughness: 0.62 }); } return _pad; };

/**
 * Column shroud, shifter and turn stalk, added to `gs` (seat frame) at the wheel pivot (x, y, z) tilted by `tilt`.
 * Fills controls.shifter and controls.turnStalk.
 */
export function buildColumn(gs, { x, y, z, tilt }, controls) {
  const f = new THREE.Group(), s = Math.sin(tilt), c = Math.cos(tilt); f.name = 'steeringColumn'; f.position.set(x, y, z);
  f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(s, c, 0), new THREE.Vector3(-c, s, 0))); gs.add(f);
  const add = (m, parent, name, px = 0, py = 0, pz = 0) => { m.name = name; m.castShadow = m.receiveShadow = true; m.position.set(px, py, pz); parent.add(m); return m; };
  const sec = (zz, hw, up, dn, e = 0.74) => Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 2, C = Math.cos(a), S = Math.sin(a); return [Math.sign(C) * Math.abs(C) ** e * hw, Math.sign(S) * Math.abs(S) ** e * (S > 0 ? up : dn), zz]; });
  const rad = (p) => [p[0], p[1], 0];
  add(new THREE.Mesh(skin([sec(-0.012, 0.046, 0.046, 0.050), sec(-0.046, 0.052, 0.046, 0.054)], rad), DM.dull()), f, 'columnGaiter');
  const RS = [[-0.0385, 0.060, 0.048, 0.058], [-0.0400, 0.0665, 0.0530, 0.0640], [-0.0450, 0.0690, 0.0550, 0.0670], [-0.0800, 0.0750, 0.0570, 0.0710], [-0.1300, 0.0820, 0.0560, 0.0760], [-0.1900, 0.0880, 0.0510, 0.0800], [-0.2500, 0.0920, 0.0440, 0.0830], [-0.3100, 0.0950, 0.0380, 0.0840]];
  add(new THREE.Mesh(skin(RS.map((r) => sec(...r)), rad), DM.satin()), f, 'columnShroud');
  add(new THREE.Mesh(skin([[0.0665, -0.0405], [0.046, -0.0386]].map(([hw, zz]) => sec(zz, hw, hw * 0.80, hw * 0.96)), [0, 0, 1]), DM.satin()), f, 'columnFace');
  for (const q of [-1, 1]) add(new THREE.Mesh(skin(RS.slice(1).map(([zz, hw]) => [-1, 1].map((k) => [q * (hw + 0.0004), -0.004 + k * 0.0007, zz])), [q, 0, 0]), DM.seam()), f, 'columnJoint');
  // boot in an oval recess on the right flank
  const B = new THREE.Group(); B.position.set(0.0850, 0.0080, -0.1420); B.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0.10, 0.02).normalize()); f.add(B);
  { const el = (k, d) => { const p = fillet([[-0.0310 * k, -0.0460 * k], [0.0310 * k, -0.0460 * k], [0.0310 * k, 0.0400 * k], [-0.0310 * k, 0.0400 * k]], 0.027 * k, 7); p.push(p[0]); return p.map(([u, v]) => [u, v, d]); }, prof = [[1.06, -0.006], [1.06, 0.0030], [1.03, 0.0056], [0.98, 0.0060], [0.92, 0.0044], [0.86, -0.0010], [0.80, -0.0060]].map(([k, d]) => el(k, d));
    add(new THREE.Mesh(skin(prof[0].map((_, i) => prof.map((r) => r[i])), [0, 0, 1]), DM.frame()), B, 'bootBezel');
    const n = 32, tilt2 = [0.0, 0.022], cone = [[0.026, 0.036, 0, 0.002], [0.0225, 0.031, 0.003, 0.010], [0.0175, 0.0225, 0.010, 0.020], [0.0135, 0.0150, 0.017, 0.030], [0.0105, 0.0105, 0.0215, 0.038], [0.0098, 0.0098, 0.0228, 0.041]].map(([a, b, dy, d], j) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * Math.PI * 2, fold = 1 + (j > 0 && j < 4 ? 0.075 * Math.cos(t * 5 + j) : 0); return [Math.cos(t) * a * fold + tilt2[0], Math.sin(t) * b * fold - 0.006 + dy, d]; }));
    add(new THREE.Mesh(skin(cone, (p) => [p[0], p[1] - 0.004, 0.02]), DM.dull()), B, 'shiftBoot'); }
  // shifter: slim stalk out of the boot, swelling into the grip; chrome-ringed M button on the end
  const sh = new THREE.Group(); sh.name = 'shifter'; f.add(sh); controls.shifter = sh;
  const Q = [[0.1210, 0.0220, -0.1410], [0.1320, 0.0420, -0.1360], [0.1440, 0.0680, -0.1210], [0.1600, 0.0980, -0.0960], [0.1760, 0.1270, -0.0660], [0.1810, 0.1360, -0.0560]].map(([a, b, d]) => [a, b, d]);
  add(new THREE.Mesh(limb(Q, (t) => { const k = ss(0.30, 0.62, t), e = 1 + 0.10 * ss(0.8, 1, t); return [lerp(0.0072, 0.0158, k) * e, lerp(0.0072, 0.0138, k) * e]; }, { seg: 26, sides: 20, e: 0.86 }), DM.satin()), sh, 'shiftGrip');
  { const E = new THREE.Vector3(...Q[5]), D = E.clone().sub(new THREE.Vector3(...Q[4])).normalize(), H = new THREE.Group(); H.position.copy(E); H.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), D); sh.add(H);
    const ringG = new THREE.LatheGeometry([[0.0150, -0.0030], [0.0176, -0.0024], [0.0184, 0.0010], [0.0180, 0.0040], [0.0164, 0.0056], [0.0134, 0.0058], [0.0128, 0.0040]].map(([a, b]) => new THREE.Vector2(a, b)), 40); ringG.rotateX(Math.PI / 2); add(new THREE.Mesh(ringG, TM.chromeDS()), H, 'shiftCap');
    add(slab(roundedRectShape(0.0240, 0.0220, 0.0080), 0.006, 0.0012, DM.satin(), 2), H, 'shiftButton', 0, 0, 0.0056); add(labelMesh(label('mbtn', 60, 60, (k) => { k.font = '600 34px Arial'; k.fillText('M', 30, 32); }), 0.010, 0.010), H, 'shiftButtonM', 0, 0, 0.0060); }
  { const a = new THREE.Vector3(...Q[3]), b = new THREE.Vector3(...Q[4]), D = b.clone().sub(a).normalize(), nz = new THREE.Vector3(-0.35, 0, 1).addScaledVector(D, -new THREE.Vector3(-0.35, 0, 1).dot(D)).normalize(), nx = new THREE.Vector3().crossVectors(D, nz), T = new THREE.Group(); T.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(nx, D, nz)); T.position.copy(a).lerp(b, 0.55).addScaledVector(nz, 0.0144); sh.add(T);
    add(slab(shapeFrom(fillet([[-0.0055, -0.0140], [0.0055, -0.0140], [0.0075, 0], [0.0055, 0.0140], [-0.0055, 0.0140], [-0.0075, 0]], 0.0015, 3)), 0.006, 0.0012, DM.key(), 2), T, 'gearRocker', 0, 0, 0.0020); add(labelMesh(label('pm', 60, 130, (k) => { k.font = '600 40px Arial'; k.fillText('+', 30, 30); k.fillText('−', 30, 98); }), 0.0085, 0.0184), T, 'gearRockerIcon', 0, 0, 0.0024); }
  // turn / high-beam / wiper stalk
  const ts = new THREE.Group(); ts.name = 'turnStalk'; f.add(ts); controls.turnStalk = ts;
  const K = [[-0.0700, 0.0180, -0.1060], [-0.1000, 0.0230, -0.1000], [-0.1300, 0.0270, -0.0930], [-0.1700, 0.0310, -0.0830]];
  add(new THREE.Mesh(limb(K, (t) => { const k = ss(0.15, 0.55, t); return [lerp(0.0090, 0.0150, k), lerp(0.0070, 0.0118, k)]; }, { seg: 18, sides: 20, e: 0.9 }), DM.satin()), ts, 'stalkBody');
  { const E = new THREE.Vector3(...K[3]), D = E.clone().sub(new THREE.Vector3(...K[2])).normalize(), H = new THREE.Group(); H.position.copy(E); H.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), D); ts.add(H); const e = new THREE.LatheGeometry([[0.0140, -0.0010], [0.0164, 0], [0.0168, 0.0120], [0.0158, 0.0150], [0.0130, 0.0162], [0, 0.0164]].map(([a, b]) => new THREE.Vector2(a, b)), 36); e.rotateX(Math.PI / 2); const m = add(new THREE.Mesh(e, DM.satin()), H, 'stalkEnd'); m.scale.set(1, 0.84, 1); m.material = DM.satin(); m.geometry.computeVertexNormals(); const nn = m.geometry.attributes.normal; let v = 0; for (let i = 0; i < nn.count; i++) v += nn.getZ(i); if (v < 0) { const ix = m.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } m.geometry.computeVertexNormals(); } }
  return f;
}
