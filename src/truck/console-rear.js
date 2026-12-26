// The back of the centre console as the rear seats see it. No photo of the owner shows it: built after the drawing on p. 32 of Ford's 2025 owner's manual (and p. 169, 172: USB ports, 12 V and 120 V outlet
// "on the rear of the center console"); its sizes come from that drawing, scaled by the console's known width of 291 mm. A satin frame with cut lower corners round two air vents and a panel with
// two USB ports over the 12 V socket; below it the cover of the 120 V outlet.
import * as THREE from 'three';
import { roundedRectShape } from '../core/geom.js';
import { TM } from './mats.js';
import { slab, shapeFrom } from './body-cab.js';
import { DM, label, labelMesh, vent } from './dash-kit.js';
import { boxN } from './console-flank.js';
import { fillet, lerp } from './sculpt.js';

const TOP = 1.1540, FOOT = 0.8000;                               // the board's upper and lower edge; at its sides it follows the tan flanks, which spread toward the floor (a straight board left a black wedge there)
const FRAME = { a: 0.1375, b0: 1.0290, b1: 1.1330, cut: 0.0220 }, HOLE = { a: 0.1235, b0: 1.0470, b1: 1.1185, cut: 0.0200 };      // half width, heights, corners cut off at the foot
const six = ({ a, b0, b1, cut }, r) => fillet([[-a + cut, b0], [a - cut, b0], [a, b0 + cut], [a, b1], [-a, b1], [-a, b0 + cut]], r, 4);
const path = (P) => new THREE.Path(P.map((p) => new THREE.Vector2(...p)));

/** x: the plane of the board's face; everything is authored looking forward from the back seat: a = right, b = up, c = toward the seat */
export function buildConsoleRear(parent, x, board) {
  const g = new THREE.Group(); g.name = 'consoleRear'; g.position.x = x; g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0))); parent.add(g);
  const put = (o, name, a = 0, b = 0, c = 0) => { o.position.set(a, b, c); o.name = name; o.receiveShadow = true; g.add(o); return o; }, plate = (shape, c, d, bevel, m, name) => put(slab(shape, d, bevel, m, 2), name, 0, 0, c), box = (a, b, w, h, r) => roundedRectShape(w, h, r, { cx: a, cy: b });
  const ys = Array.from({ length: 12 }, (_, i) => lerp(FOOT, TOP, i / 11)), back = shapeFrom([...ys.map((y) => [boxN(y) - 0.0006, y]), ...ys.slice().reverse().map((y) => [0.0006 - boxN(y), y])]); back.holes.push(path(six(HOLE, 0.005).reverse())); plate(back, 0, 0.012, 0.0030, board, 'consoleRearEnd');
  const ring = shapeFrom(six(FRAME, 0.006)); ring.holes.push(path(six(HOLE, 0.005).reverse())); plate(ring, 0.0042, 0.006, 0.0018, DM.frame(), 'consoleRearFrame');
  // the vents end at the panel between them; outside they follow the frame's cut corner
  for (const s of [-1, 1]) { const a0 = 0.0545, a1 = HOLE.a, edge = (b) => { const out = a1 - Math.max(0, HOLE.b0 + HOLE.cut - b) + 0.001; return s > 0 ? [a0, out] : [-out, -a0]; }; vent(g, { a0: s > 0 ? a0 : -a1, a1: s > 0 ? a1 : -a0, b0: HOLE.b0, b1: HOLE.b1, n: 6, c: -0.0010, tab: 0.032, tabAt: [s * 0.0880, 1.0820], edge, ends: false }); }
  plate(box(0, (HOLE.b0 + HOLE.b1) / 2, 0.1086, HOLE.b1 - HOLE.b0 - 0.0010, 0.0020), 0.0012, 0.010, 0.0012, DM.satin(), 'consoleRearPanel');
  // two USB-C ports side by side, each a dark slot with its tongue
  plate(box(0, 1.1035, 0.0470, 0.0125, 0.0020), 0.0021, 0.003, 0.0006, DM.piano(), 'rearUsb'); for (const s of [-1, 1]) { plate(box(s * 0.0115, 1.1035, 0.0098, 0.0040, 0.0019), 0.0023, 0.001, 0, DM.cavity(), 'rearUsbPort'); plate(box(s * 0.0115, 1.1035, 0.0068, 0.0009, 0.0004), 0.0024, 0.001, 0, DM.silver(), 'rearUsbTongue'); }
  { const cap = new THREE.Mesh(new THREE.LatheGeometry([[0.0156, -0.001], [0.0154, 0.0016], [0.0146, 0.0024], [0, 0.0024]].map((p) => new THREE.Vector2(...p)), 36).rotateX(Math.PI / 2), DM.key()); put(cap, 'rearOutlet12', 0, 1.0745, 0.0012); put(labelMesh(label('rear12', 76, 40, (c, w, h) => { c.font = '600 30px Arial'; c.fillText('12 V', w / 2, h / 2); }, false), 0.0118, 0.0062), 'rearOutlet12Label', 0, 1.0745, 0.0039); }
  // the cover of the 120 V outlet: a plate with a raised field in its middle
  plate(box(0, 0.9830, 0.0820, 0.0500, 0.0070), 0.0034, 0.008, 0.0022, DM.key(), 'rearOutlet120'); plate(box(0.0010, 0.9830, 0.0440, 0.0460, 0.0060), 0.0052, 0.006, 0.0018, DM.key(), 'rearOutlet120Field');
  return g;
}
