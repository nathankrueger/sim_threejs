// Front of the oven door (3101, 3103, 6178, 2338, 2817, 5576): black glass with a stainless strip along its foot, and a silver bar handle:
// brushed bar with a flat top and back and a rounded front, on chunky end pieces whose outer corner is rounded. Inside: black enamel with a
// raised frame round the window, four screws and a row of slots in each side.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { roundedRectShape } from '../../../core/geom.js';
import { boxGeo, mergeAt } from '../kit.js';

/** handle for a door of width w. Origin: middle of the bar's back, +z away from the door. gap: bar's back to the door */
export function ovenHandle({ w, gap = 0.024 }) {
  const g = new THREE.Group(); g.name = 'ovenHandle';
  const brushed = mat('stainless').clone(); brushed.name = 'ovenHandleBar'; brushed.color.set(0xc4c6c9); brushed.roughness = 0.36; brushed.metalness = 0.88; const cap = brushed.clone(); cap.name = 'ovenHandleCap'; cap.map = cap.normalMap = cap.roughnessMap = null; cap.color.set(0xaeb1b5); cap.roughness = 0.42;
  const H = 0.0280, D = 0.0205, C = 0.0240, prof = (e) => { const s = new THREE.Shape(), h = H / 2 - e, d = D - e; s.moveTo(-e * 0, -h); s.lineTo(d * 0.46, -h); s.bezierCurveTo(d * 0.86, -h, d, -h * 0.42, d, h * 0.18); s.quadraticCurveTo(d, h, d * 0.66, h); s.lineTo(0, h); s.closePath(); return s; };   // (z, y)
  const bar = new THREE.ExtrudeGeometry(prof(0.0005), { depth: w - 2 * C + 0.004, bevelEnabled: false, curveSegments: 14 }); bar.rotateY(-Math.PI / 2); bar.scale(1, 1, 1); bar.translate(w / 2 - C + 0.002, 0, 0);
  { const p = bar.attributes.position, uv = bar.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.30, (p.getY(i) + p.getZ(i)) / 0.30); }
  g.add(new THREE.Mesh(bar, brushed));
  const ends = [-1, 1].map((s) => { // end piece in plan (x, z): an arm from the door, rounded at the outer front corner
    const q = new THREE.Shape(), X = w / 2, r = 0.0075; q.moveTo(s * (X - C), -gap); q.lineTo(s * X, -gap); q.lineTo(s * X, D - r); q.quadraticCurveTo(s * X, D, s * (X - r), D); q.lineTo(s * (X - C), D); q.closePath();
    const e = new THREE.ExtrudeGeometry(q, { depth: H - 0.0032, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0016, bevelOffset: -0.0016, bevelSegments: 4, curveSegments: 14 }); e.rotateX(Math.PI / 2); e.translate(0, H / 2 - 0.0016, 0); return [e, [0, 0, 0]]; });
  g.add(new THREE.Mesh(mergeAt(ends), cap));
  g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); return g;
}

/**
 * The two hinges of the drop-down door (3101): out of a slot in a zinc plate at either lower corner of the range's mouth comes a forked arm, a lever is riveted between its cheeks and
 * goes down into a slot in the door's inner face. Shut, all of it is hidden. Frame of the range; foot: height of the door's lower edge, face: the mouth's front (z). Returns the group and
 * pose(angle): the arm ends in the door and always runs through its slot, what is too long of it stays in the range.
 */
export const HINGE_X = 0.2490;
export function ovenHinges({ foot, face }) {
  const g = new THREE.Group(); g.name = 'ovenHinges'; const zinc = mat('satinNickel'), A = [foot + 0.0385, face], B = [0.0220, -0.0150], x3 = (f) => [-1, 1].flatMap((s) => f(s * HINGE_X)), L = 0.052, V = (p) => new THREE.Vector2(...p);
  const flat = (pts, t) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(V)), { depth: t, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-t / 2, 0, 0);      // side view: (forward, up)
  const cheek = flat([[-0.0170, -0.0050], [-0.0120, -0.0030], [-0.0120, 0.0035], [-0.0160, 0.0060], [-L, 0.0060], [-L, -0.0080], [-0.0300, -0.0080]].map(([a, b]) => [-a, b]), 0.0013), lever = flat([[0.0040, -0.0090], [0.0060, -0.0020], [-0.0060, 0.0100], [-0.0100, 0.0125], [-0.0145, 0.0125], [-0.0185, 0.0095], [-0.0195, 0.0050], [-0.0180, -0.0010], [-0.0060, -0.0090]].map(([a, b]) => [-a, b]), 0.0026);
  const arm = new THREE.Mesh(mergeAt(x3((x) => [[cheek, [x - 0.0032, 0, 0]], [cheek, [x + 0.0032, 0, 0]], [boxGeo(0.0077, 0.0013, 0.0320), [x, 0.0054, -0.0360]], [lever, [x, 0, 0]], [new THREE.CylinderGeometry(0.0026, 0.0026, 0.0100, 12).rotateZ(Math.PI / 2), [x, 0.0004, -0.0160]]])), zinc);
  const plate = new THREE.Mesh(mergeAt(x3((x) => [[boxGeo(0.0150, 0.0420, 0.0012), [x, A[0] + 0.0010, face + 0.0004]]])), zinc), slot = new THREE.Mesh(mergeAt(x3((x) => [[boxGeo(0.0098, 0.0280, 0.0004), [x, A[0] - 0.0010, face + 0.0011]]])), mat('plasticBlack'));
  for (const m of [arm, plate, slot]) { m.receiveShadow = true; m.userData.noPick = true; g.add(m); } arm.userData.noMerge = true; arm.name = 'ovenHingeArms';
  return { g, pose: (a) => { const c = Math.cos(a), s = Math.sin(a), y = foot + B[0] * c - B[1] * s, z = B[0] * s + B[1] * c; arm.position.set(0, y, z); arm.rotation.x = Math.atan2(A[0] - y, z - A[1]); } };
}

/** strip along the foot of the door, 45 mm high (measured on 3103), wrapped round its lower edge (3101). w: door width, z: door's front face. The sheet's own thickness is
 * shaded like its face: 1 mm of rounded, mirror-bright edge was narrower than a pixel and drew a dashed line above and below (user) */
export function footStrip({ w, z }) {
  const m = mat('stainless').clone(); m.name = 'ovenFootStrip'; m.roughness = 0.40;
  const g = boxGeo(w, 0.0480, 0.0060, { tile: 0.4 }), N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getZ(i) < 0.5) N.setXYZ(i, N.getX(i) * 0.15, N.getY(i) * 0.15, 0.989);      // a hair off the front's own direction: the brushed grain needs that much to lie on these faces, without it they turn to noise
  const o = new THREE.Mesh(g, m); o.position.set(0, 0.0236, z - 0.0011); o.castShadow = o.receiveShadow = true; o.name = 'ovenFootStrip'; return o;
}

/** inside of the door (3101): raised frame, dark blue window, screws, side slots. w × h: door, z: its inside face (looks toward −z) */
export function doorInside({ w, h, z }) {
  const g = new THREE.Group(); g.name = 'ovenDoorInside'; const enamel = new THREE.MeshPhysicalMaterial({ name: 'ovenEnamel', color: 0x0e131d, roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.18 }), cy = h * 0.52 + 0.012, fw = w * 0.80, fh = h * 0.70;
  const ringG = (W2, H2, t, d, r) => { const s = roundedRectShape(W2, H2, r); s.holes.push(roundedRectShape(W2 - 2 * t, H2 - 2 * t, Math.max(0.004, r - t), { path: true })); const e = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.0035, bevelSize: 0.0035, bevelOffset: -0.0035, bevelSegments: 5, curveSegments: 12 }); e.rotateY(Math.PI); return e; };
  const ps = roundedRectShape(w - 0.004, h - 0.004, 0.003); ps.holes.push(roundedRectShape(fw - 0.070, fh - 0.070, 0.010, { path: true, cx: 0, cy: cy - h / 2 }));
  const pan = new THREE.ExtrudeGeometry(ps, { depth: 0.004, bevelEnabled: false, curveSegments: 8 }); pan.translate(0, 0, -0.002);
  g.add(new THREE.Mesh(mergeAt([[pan, [0, h / 2, z - 0.001]], [ringG(fw, fh, 0.026, 0.004, 0.022), [0, cy, z - 0.002]], [ringG(fw - 0.052, fh - 0.052, 0.010, 0.001, 0.012), [0, cy, z - 0.002]]]), enamel));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(fw - 0.070, fh - 0.070).rotateY(Math.PI), new THREE.MeshPhysicalMaterial({ name: 'ovenWindowInside', color: 0x0a1420, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide })); glass.position.set(0, cy, z - 0.0042); g.add(glass);
  const screws = []; for (const sx of [-1, 1]) for (const y of [0.040, h - 0.022]) screws.push([new THREE.SphereGeometry(0.0062, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 0.42), [sx * (w / 2 - 0.045), y, z - 0.003]]);
  for (const s of [-1, 1]) screws.push([boxGeo(0.0056, 0.0440, 0.0006), [s * HINGE_X, 0.0350, z - 0.0034]]);      // the steel channel in either slot that the hinge's arm lies in
  g.add(new THREE.Mesh(mergeAt(screws), mat('stainlessDark')));
  const slots = []; for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) slots.push([boxGeo(0.0008, 0.0052, 0.0150, { r: 0.0003 }), [sx * (w / 2 - 0.0002), h - 0.060 - i * 0.0115, z + 0.013]]); for (const s of [-1, 1]) slots.push([boxGeo(0.0100, 0.0500, 0.0004), [s * HINGE_X, 0.0350, z - 0.0031]]);
  g.add(new THREE.Mesh(mergeAt(slots), mat('plasticBlack')));
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; }); return g;
}
