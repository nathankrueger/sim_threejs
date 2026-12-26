// Fuel door in the driver's bed side and what lies behind it. The door itself: 6810 and 5683 (26 x 21 cm, its middle at 1.01 m, almost flush, hinged in front).
// No photo of this truck shows it open. That the diesel inlet and the DEF tank's filler with its blue cap sit side by side behind this door is what Ford's diesel supplement for the
// F-350 says; their size, order and the shape of the recess are INFERRED. The recess is drawn only while the door is open.
import * as THREE from 'three';
import { bedZ, FILLER } from './bedside.js';
import { TM } from './mats.js';
import { fillet, relief, resample, wrapOn } from './sculpt.js';
import { mergeGeometries } from '../core/geomfast.js';

const HINGE = [1.322, 1.012], DOOR = { x0: -0.254, x1: -0.002, h: 0.101, r: 0.030 };                  // hinge in the world [x, y]; the door's outline from there
const DEEP = 0.062, once = {}, defBlue = () => (once.blue ||= new THREE.MeshStandardMaterial({ name: 'defCap', color: 0x1b4f9c, roughness: 0.55 }));

/** The bed side's sheet without the piece in the opening: the same points, a shorter list of triangles. */
export function withOpening(skin) {
  const g = new THREE.BufferGeometry(), P = skin.attributes.position, I = skin.index.array, e = 1e-4, [x0, x1, y0, y1] = FILLER, keep = [], inside = (i) => P.getX(i) > x0 - e && P.getX(i) < x1 + e && P.getY(i) > y0 - e && P.getY(i) < y1 + e;
  for (const k in skin.attributes) g.setAttribute(k, skin.attributes[k]);
  for (let t = 0; t < I.length; t += 3) if (!(inside(I[t]) && inside(I[t + 1]) && inside(I[t + 2]))) keep.push(I[t], I[t + 1], I[t + 2]);
  g.setIndex(keep); return g;
}

/** → { door (turns about its front edge), panel (what one clicks), recess (shown while it is open) }, all in `root`. */
export function buildFuelDoor(root) {
  const fz = bedZ(1.19, HINGE[1]), skin = (x, y) => [x, y, bedZ(HINGE[0] + x, HINGE[1] + y) - fz], outline = (g) => fillet([[DOOR.x0 - g, -DOOR.h - g], [DOOR.x1 + g, -DOOR.h - g], [DOOR.x1 + g, DOOR.h + g], [DOOR.x0 - g, DOOR.h + g]], DOOR.r + g, 8);
  const put = (parent, geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = o.receiveShadow = true; parent.add(o); return o; }, place = (name) => { const g = new THREE.Group(); g.name = name; g.position.set(HINGE[0], HINGE[1], -fz); root.add(g); return g; }, left = (parent) => { const g = new THREE.Group(); g.scale.z = -1; parent.add(g); return g; };
  /** Strips between outlines of equal point count, lying d outside the bed side's sheet. */
  const strips = (loops, d) => { const n = loops[0].length, p = [], idx = []; loops.forEach((L) => L.forEach(([x, y]) => { const q = skin(x, y); p.push(q[0], q[1], q[2] + d); })); for (let j = 0; j + 1 < loops.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const loop = (P) => resample([...P, P[0]], 73).slice(0, -1), toward = (L, c, k) => L.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k]);
  // the door, pressed to the bed side's own curve, with a black inner side
  const door = place('fuelDoorHinge'), D = left(door), panel = put(D, wrapOn(relief(outline(0), [], () => 0.0034, { cell: 0.016, k: 2, roll: 0.0012, skirt: -0.0040, step: 0.012 }), skin), TM.paint(), 'fuelDoor');
  { const L = loop(outline(-0.0006)), c = [(DOOR.x0 + DOOR.x1) / 2, 0]; put(D, strips([1, 0.66, 0.33, 0.001].map((k) => toward(L, c, k)), -0.0034), TM.texBlackDS(), 'fuelDoorInside'); }
  // round the opening a black frame, which also draws the dark line round the shut door
  const [x0, x1, y0, y1] = FILLER, mouth = fillet([[x0 + 0.003, y0 + 0.003], [x1 - 0.003, y0 + 0.003], [x1 - 0.003, y1 - 0.003], [x0 + 0.003, y1 - 0.003]].map(([x, y]) => [x - HINGE[0], y - HINGE[1]]), 0.022, 6);
  put(left(place('fuelFrame')), strips([loop(outline(0.005)), loop(outline(-0.004)), loop(mouth)], 0.0008), TM.satinBlack(), 'fuelPocket');
  // the recess: walls that draw in a little toward a flat back
  const recess = place('fuelRecess'), R = left(recess), mid = mouth.reduce((s, p) => [s[0] + p[0] / mouth.length, s[1] + p[1] / mouth.length], [0, 0]), n = mouth.length, pos = [], idx = [];
  mouth.forEach(([x, y]) => { const q = skin(x, y); pos.push(q[0], q[1], q[2] + 0.0004, x + (mid[0] - x) * 0.05, y + (mid[1] - y) * 0.06, -DEEP); });
  for (let i = 0; i < n; i++) { const a = 2 * i, b = 2 * ((i + 1) % n); idx.push(a, b, a + 1, b, b + 1, a + 1); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); put(R, g, TM.texBlackDS(), 'fuelRecessWall'); }
  const back = new THREE.ShapeGeometry(new THREE.Shape(mouth.map(([x, y]) => new THREE.Vector2(x + (mid[0] - x) * 0.05, y + (mid[1] - y) * 0.06)))).translate(0, 0, -DEEP); put(R, back, TM.texBlack(), 'fuelRecessBack');
  // side by side: the inlet for diesel, a collar with a funnel down to its shut flap, and the ribbed blue cap over the DEF filler
  const turned = (P, seg = 32) => new THREE.LatheGeometry(P.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2), at = (g, dx) => g.translate(mid[0] + dx, mid[1], -DEEP);
  put(R, at(turned([[0.0420, 0], [0.0420, 0.018], [0.0405, 0.022], [0.0375, 0.0232], [0.0345, 0.0220], [0.0290, 0.0120], [0.0270, 0.0040]]), -0.056), TM.texBlackDS(), 'dieselInlet'); put(R, at(turned([[0.0275, 0.0050], [0.0120, 0.0062], [0, 0.0066]]), -0.056), TM.texBlackDS(), 'dieselFlap');
  const ribs = Array.from({ length: 16 }, (_, i) => new THREE.BoxGeometry(0.0030, 0.0030, 0.0180).translate(0.0305, 0, 0.0170).rotateZ(i / 16 * Math.PI * 2));
  put(R, at(mergeGeometries([turned([[0.0360, 0], [0.0360, 0.0060], [0.0310, 0.0070], [0.0310, 0.0270], [0.0290, 0.0300], [0.0240, 0.0310], [0, 0.0312]]), ...ribs]), 0.056), defBlue(), 'defCap');
  recess.visible = false; return { door, panel, recess };
}
