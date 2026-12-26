// The switches of a door panel: window rockers, the mirror control and its fold key, seat memory and locks, on the bridge's deck and on the climbing part ahead of it (5490, 5491, 1524).
import * as THREE from 'three';
import { mergeGeometries } from '../core/geomfast.js';
import { roundedRectShape } from '../core/geom.js';
import { TM } from './mats.js';
import { slab, shapeFrom } from './body-cab.js';
import { boMark, label, labelMesh } from './dash-kit.js';
import { once, PM } from './door-mats.js';
import { ss, lerp, edge, fillet, loft, cap } from './sculpt.js';

/** Switch graphics (share the dash's backlit label atlas). */
const label1 = (k, w, h, f) => once('lab_' + k, () => label(k, w, h, f));
export const icon = {
  seat: (n) => label1('seat' + n, 64, 48, (c) => { c.font = 'bold 26px Arial'; c.fillText(String(n), 44, 26); c.lineWidth = 4; c.beginPath(); c.moveTo(10, 12); c.lineTo(16, 34); c.lineTo(30, 34); c.stroke(); }),
  lock: (open) => label1('lock' + open, 64, 64, (c) => { c.lineWidth = 5; c.fillRect(18, 30, 28, 20); c.beginPath(); c.arc(open ? 42 : 32, 28, 9, Math.PI, 0); c.stroke(); }),
  mirror: (k) => label1('mirror' + k, 64, 48, (c) => { c.lineWidth = 4; c.beginPath(); c.roundRect(k === 'R' ? 12 : 20, 10, 32, 24, 6); const x = k === 'R' ? 44 : 20, d = k === 'R' ? 1 : -1; c.moveTo(x, 30); c.lineTo(x + d * 9, 38); c.stroke(); if (k === 'fold') { c.beginPath(); c.moveTo(12, 14); c.lineTo(4, 22); c.lineTo(12, 30); c.stroke(); } if (k === 'heat') { c.beginPath(); c.moveTo(32, 16); c.lineTo(32, 28); c.moveTo(40, 16); c.lineTo(40, 28); c.stroke(); } }),
  key: () => label1('mirrorKey', 96, 48, (c) => { c.lineWidth = 4; c.beginPath(); c.roundRect(32, 12, 32, 24, 6); c.moveTo(22, 18); c.lineTo(14, 24); c.lineTo(22, 30); c.moveTo(74, 18); c.lineTo(82, 24); c.lineTo(74, 30); c.stroke(); }),
  pad: () => label1('mirrorPad', 96, 96, (c) => { c.lineWidth = 4; for (let k = 0; k < 4; k++) { c.save(); c.translate(48, 48); c.rotate((k * Math.PI) / 2); c.beginPath(); c.moveTo(-6, -22); c.lineTo(0, -29); c.lineTo(6, -22); c.stroke(); c.restore(); } }),
  bo: () => label1('bo', 256, 256, (c) => { c.fillStyle = c.strokeStyle = '#1b1c1e'; boMark(c, 256); }),
};

/** bright lip at a window switch's front edge and the small window on its top (1524), in one mesh: one drawing call per switch */
let _lip = null; const roundLip = () => (_lip ||= (() => {
  const lip = new THREE.CapsuleGeometry(0.0011, 0.0140, 3, 8).rotateX(Math.PI / 2).translate(0.0112, 0.0088, 0).toNonIndexed(), k = 0.0062 / 56, w = 0.00022, pos = [], P = [[12, 34], [12, 20], [24, 8], [44, 8], [44, 34], [12, 34], null, [12, 24], [44, 24]].map((p) => p && [(p[0] - 28) * k, (22 - p[1]) * k]);
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (!a || !b) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / l * w, y = (b[1] - a[1]) / l * w, q = [[a[0] - x + y, a[1] - y - x], [b[0] + x + y, b[1] + y - x], [b[0] + x - y, b[1] + y + x], [a[0] - x - y, a[1] - y + x]]; for (const m of [0, 1, 2, 0, 2, 3]) pos.push(...q[m], 0.0001); }
  const sign = new THREE.BufferGeometry(); sign.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sign.computeVertexNormals(); sign.rotateX(-Math.PI / 2 + 0.10).translate(-0.0020, 0.0049, 0); lip.deleteAttribute('uv'); return mergeGeometries([lip, sign]);
})()).clone();
/** key: which door; g: the panel's group; K: the panel's shapes (doorpanel.js), K.plate: the deck's place, height and slant; mesh(geometry, material, name, parent): adds a part. Sets d.windowSwitch, d.lockKeys and, on the driver's door, d.windowSwitches and d.mirrorFoldButton. */
export function addSwitches(key, d, g, K, mesh) {
  const kind = d.front ? 'front' : 'rear', S = K.S, driver = key === 'fl', { y: YB, lean: LEAN, climb: LEAN2 } = K.plate;
  // ---- controls on the bridge's deck. `spot`: a frame at (x, y, n): X = forward along the deck, Y = toward the cabin, Z = up out of the surface; tilt = climb of the bridge, all leaning with the deck
  const spot = (x, y, n, tilt = 0, lean = LEAN) => { const f = new THREE.Group(); f.position.set(x, y, -n); const t = new THREE.Vector3(Math.cos(tilt), Math.sin(tilt), 0), c = Math.cos(lean), up = new THREE.Vector3(-Math.sin(tilt) * c, Math.cos(tilt) * c, -Math.sin(lean)); f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, new THREE.Vector3().crossVectors(up, t), up)); g.add(f); return f; };
  const flip = d.side < 0;                                       // left doors are mirrored: turn the lettering back
  const mark = (l, w, h, parent, x, y, z) => { const m = labelMesh(l, w, h); m.position.set(x, y, z); if (flip) m.scale.y = -1; m.name = 'switchLabel'; parent.add(m); return m; };
  const { xa, xb } = K.plate, N0 = 0.092, deck = spot(0, YB - 0.0040 + Math.tan(LEAN) * (0.1245 - N0), N0), V = (n) => n - N0;   // the plate's upper face
  {
    // switch plate: fills the deck from the pod's round end to the bend (5490, 5491); the passenger's has a small tray ahead of the switch
    const w0 = kind === 'front' ? -0.036 : -0.0285, E = (x) => (V(K.plate.edge(x)) - 0.0004) / Math.cos(LEAN), xm = (xa + xb) / 2, sh = shapeFrom(fillet([[xa - 0.0098, w0], [xb + 0.0004, w0], [xb + 0.0004, E(xb)], [lerp(xm, xb, 0.5), E(lerp(xm, xb, 0.5))], [xm, E(xm)], [lerp(xm, xa, 0.5), E(lerp(xm, xa, 0.5))], [xa - 0.0098, E(xa)]], kind === 'front' ? [0.022, 0.001, 0.001, 0, 0, 0, 0.020] : [0.022, 0.012, 0.012, 0, 0, 0, 0.020], 8));
    const tray = kind === 'front' && !driver; if (tray) sh.holes.push(roundedRectShape(0.106, 0.030, 0.010, { cx: -0.3865, cy: -0.004, path: true }));
    const o = slab(sh, 0.0100, 0.0008, PM.satin(), 2); o.name = 'switchPlate'; deck.add(o);
    if (tray) { const f = slab(roundedRectShape(0.112, 0.036, 0.010, { cx: -0.3865, cy: -0.004 }), 0.002, 0.0004, PM.pocket(), 1); f.position.z = -0.0078; f.name = 'switchTray'; deck.add(f); }
  }
  const rocker = (x, n, name) => {
    const w = new THREE.Group(); w.name = name; w.position.set(x, V(n), 0); w.rotation.x = Math.PI / 2; deck.add(w);   // inside: X forward, Y up, Z away from the cabin
    const bed = slab(roundedRectShape(0.0275, 0.0215, 0.004), 0.004, 0.0008, PM.piano(), 2); bed.geometry.rotateX(-Math.PI / 2); bed.position.y = 0.0012; bed.name = 'windowSwitchBed'; w.add(bed);
    const rows = [], N = 14; for (let i = 0; i <= N; i++) { const t = i / N, X = (t - 0.5) * 0.0225, e = edge(Math.min(t, 1 - t) * 0.0225, 0.0022), top = 0.0052 + 0.0042 * ss(0.45, 1, t) - 0.0016 * Math.sin(Math.PI * ss(0.1, 0.7, t)) - e; rows.push([[X, 0.0, -0.0082], [X, top - 0.0018, -0.0082], [X, top - 0.0005, -0.0076], [X, top, -0.0060], [X, top, 0.0060], [X, top - 0.0005, 0.0076], [X, top - 0.0018, 0.0082], [X, 0.0, 0.0082]]); }
    mesh(loft(rows, { flip: true }), PM.piano(), 'windowSwitch', w);
    mesh(roundLip(), PM.strip(), 'windowSwitchLip', w);
    mesh(cap(rows[N], [1, 0, 0]), PM.piano(), 'windowSwitchTip', w); mesh(cap(rows[0], [-1, 0, 0]), PM.piano(), 'windowSwitchTip', w);
    return w;
  };
  if (driver) {
    // two rows of window switches with a gap between them, the front windows' ahead; each opens its own window (1524: rows at 3.27 and 3.31, mirror control at 3.37, key at 3.42)
    const x2 = -0.4815, x1 = -0.4415, own = 0.0805, far = 0.1035, a = rocker(x1, own, 'windowSwitch_fl'), b = rocker(x1, far, 'windowSwitch_fr'), c = rocker(x2, own, 'windowSwitch_rl'), e = rocker(x2, far, 'windowSwitch_rr');      // the row beside the door is for the driver's side, the inner one for the passenger's (owner, 717: they were the wrong way round)
    d.windowSwitch = a; d.windowSwitches = { fr: b, rl: c, rr: e };
    // mirror control: a shallow dial with four arrows in one plate, a key in each of its corners, a bright crescent round the dial
    const m = new THREE.Group(); m.position.set(-0.3850, V(0.0910), 0); deck.add(m); const W = 0.0262, H = 0.0200, R = 0.0172, G = 0.0006;
    const bed = slab(roundedRectShape(0.0545, 0.0420, 0.0090), 0.004, 0.0008, PM.pocket(), 1); bed.position.z = 0.0006; bed.name = 'mirrorPlate'; m.add(bed);
    for (const [sx, sy, k] of [[1, 1, 'R'], [1, -1, 'L'], [-1, 1, 'heat'], [-1, -1, 'fold']]) {
      const q = Math.sqrt(R * R - G * G), a0 = Math.atan2(G, q), P = [[G, q], ...fillet([[G, H], [W, H], [W, G]], [0, 0.0080, 0], 6, false), [q, G]]; for (let i = 1; i < 8; i++) { const t = lerp(a0, Math.PI / 2 - a0, i / 8); P.push([R * Math.cos(t), R * Math.sin(t)]); }
      const o = slab(shapeFrom((sx * sy > 0 ? P : P.slice().reverse()).map(([u, v]) => [u * sx, v * sy])), 0.004, 0.0007, PM.lever(), 2); o.position.z = 0.0018; o.name = 'mirrorCornerKey'; m.add(o); const t = mark(icon.mirror(k), 0.0074, 0.0056, m, sx * 0.0204, sy * 0.0148, 0.0022); t.rotation.z = Math.PI / 2;
    }
    const kn = new THREE.LatheGeometry([[0.0156, 0], [0.0156, 0.0016], [0.0148, 0.0026], [0.0120, 0.0024], [0.0070, 0.0014], [0, 0.0011]].map(([p, q]) => new THREE.Vector2(p, q)), 36); kn.rotateX(Math.PI / 2); mesh(kn, PM.satin(), 'mirrorKnob', m).position.z = 0.0010; mark(icon.pad(), 0.0190, 0.0190, m, 0, 0, 0.0036);
    const cr = new THREE.TorusGeometry(0.0163, 0.0008, 6, 30, 2.5); cr.rotateZ(-1.25); mesh(cr, TM.chrome(), 'mirrorCrescent', m).position.z = 0.0020; const c2 = new THREE.TorusGeometry(0.0163, 0.0006, 6, 24, 1.7); c2.rotateZ(Math.PI - 0.85); mesh(c2, TM.chrome(), 'mirrorCrescent', m).position.z = 0.0018;
    // flat key ahead of it that folds the mirrors
    const f = new THREE.Group(); f.position.set(-0.3325, V(0.0880), 0); deck.add(f); const bt = slab(roundedRectShape(0.0150, 0.0370, 0.0030), 0.004, 0.0007, PM.lever(), 2); bt.position.z = 0.0010; bt.name = 'mirrorFoldButton'; f.add(bt); { const q = mark(icon.key(), 0.0220, 0.0110, f, 0, 0, 0.0014); q.rotation.z = Math.PI / 2; }
    d.mirrorFoldButton = f;
  } else {
    d.windowSwitch = rocker(kind === 'front' ? -0.4665 : xb - 0.040, kind === 'front' ? 0.0885 : 0.0925, 'windowSwitch_' + key);
  }
  if (kind === 'front') {                                        // on the climbing part, in a bright frame: seat memory and locks on the driver's door (5491), a single narrow lock switch on the passenger's (5490)
    const [, r0, r1] = S.rim, tilt = Math.atan2(r1[1] - r0[1], r1[0] - r0[0]), y = S.cluster, n = 0.0875, off = 0.0035 - Math.tan(LEAN2) * (0.1245 - n), x = lerp(r0[0], r1[0], (y - r0[1]) / (r1[1] - r0[1])), c = spot(x + Math.sin(tilt) * off, y - Math.cos(tilt) * off, n, tilt, LEAN2); c.scale.setScalar(0.92);
    const [W, H] = driver ? [0.040, 0.039] : [0.044, 0.0195], bz = (dx, r) => [W - dx, H - dx, r], fr = roundedRectShape(...bz(0, 0.0080)); fr.holes.push(roundedRectShape(...bz(0.0032, 0.0064), { path: true })); const fm = slab(fr, 0.005, 0.0006, PM.strip(), 2); fm.position.z = 0.0022; fm.name = 'clusterFrame'; c.add(fm);
    const bk = slab(roundedRectShape(...bz(0.0022, 0.0070)), 0.004, 0.0004, PM.pocket(), 1); bk.position.z = 0.0010; bk.name = 'clusterBack'; c.add(bk);
    const key2 = (x, y, w, h, l, lw, lh) => { const b = slab(roundedRectShape(w, h, 0.0022), 0.0045, 0.0009, PM.piano(), 2); b.position.set(x, y, 0.0024); b.name = 'clusterButton'; c.add(b); const m = mark(l, lw, lh, c, x, y, 0.00285); m.rotation.z = Math.PI / 2; return b; };
    if (driver) { for (let k = 0; k < 3; k++) key2(0.0110 - k * 0.0110, 0.0080, 0.0102, 0.0152, icon.seat(k + 1), 0.0088, 0.0066); d.lockKeys = { unlock: key2(0.0083, -0.0080, 0.0156, 0.0152, icon.lock(true), 0.0092, 0.0092), lock: key2(-0.0083, -0.0080, 0.0156, 0.0152, icon.lock(false), 0.0092, 0.0092) }; }
    else d.lockKeys = { unlock: key2(0.0095, 0, 0.0178, 0.0120, icon.lock(true), 0.0084, 0.0084), lock: key2(-0.0095, 0, 0.0178, 0.0120, icon.lock(false), 0.0084, 0.0084) };
  }
}
