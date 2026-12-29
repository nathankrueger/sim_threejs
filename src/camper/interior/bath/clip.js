// The catch of the medicine cabinet (the owner's three close-ups, 2026-12-29; 3075, 3073, 3074): one strip of white plastic, 27.5 mm high all along. A flat tab stuck on the face of the frame's right side; past the
// frame's edge the strip runs back in a tight hairpin, comes forward outside with a blunt corner, turns round in front and ends in a free arm that points back in. The mirror's edge pushes this arm aside and snaps in
// behind it. The section was read through the camera of 3075 and checked in the close-up from above; how far it gives is worked out from the door's edge.
import * as THREE from 'three';
import { toCreasedNormals } from '../../../core/geomfast.js';
import { lmat, mergeAt } from '../kit.js';

/** middle of the strip in mm: x from the frame's right edge, z from its face. The first part is fixed, the second one gives */
const TAB = [[-21.0, 1.0], [-14, 1.0], [-7, 1.0], [-1.6, 1.0], [0.8, 0.4], [2.2, -1.6], [3.3, -5.0], [4.4, -9.6]];
const HOOK = [[4.2, -8.8], [4.7, -11.0], [5.8, -12.7], [7.5, -13.2], [8.9, -12.0], [9.7, -9.4], [11.6, -1.2], [13.4, 6.8], [13.8, 9.4], [13.2, 12.2], [11.2, 18.4], [9.2, 24.6], [7.6, 27.8], [4.9, 28.9], [2.7, 26.8], [1.6, 21.6], [0.5, 16.8], [-0.1, 14.2]];
const T = 1.8, PIN = [7.0, -13.0];
/** how far the arm is turned aside (radians) while the door's edge is `e` metres out of its place: it rides up on the arm, over the turn in front, and is free */
const GIVE = [[0, 0], [0.0014, 0], [0.0026, 0.262], [0.0131, 0.252], [0.0160, 0.200], [0.0200, 0.144], [0.0240, 0.104], [0.0257, 0.076], [0.0270, 0.040], [0.0276, 0]];      // the least that keeps the arm clear of the edge, by a quarter of a millimetre
export const give = (e) => { for (let i = 1; i < GIVE.length; i++) if (e <= GIVE[i][0]) { const [a, x] = GIVE[i - 1], [b, y] = GIVE[i]; return x + (y - x) * (e - a) / (b - a); } return 0; };

/** the strip as a body: its middle line smoothed, half the thickness to either side, both ends round, `h` high from y = 0; origin in mm */
function strip(P, h, [ox, oz] = [0, 0]) {
  const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), n = P.length * 6, L = [], R = [], at = [];
  for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), d = c.getTangent(i / n); at.push([p, d]); L.push([p.x - d.z * T / 2, p.z + d.x * T / 2]); R.push([p.x + d.z * T / 2, p.z - d.x * T / 2]); }
  const round = ([p, d], s) => [1, 2, 3, 4].map((k) => { const a = k / 5 * Math.PI, u = Math.cos(a) * T / 2, v = Math.sin(a) * T / 2 * s; return [p.x - d.z * u * s + d.x * v, p.z + d.x * u * s + d.z * v]; });
  const o = [...L, ...round(at[n], 1), ...R.reverse(), ...round(at[0], -1)], g = new THREE.ExtrudeGeometry(new THREE.Shape(o.map(([x, z]) => new THREE.Vector2((x - ox) / 1000, -(z - oz) / 1000))), { depth: h, bevelEnabled: false });
  return toCreasedNormals(g.rotateX(-Math.PI / 2), 0.6);
}

/** run: the cabinet's frame of reference (z = 0: the frame's face), x: the frame's right edge, y: the strip's foot; angle(): how far the door stands open; reach: from its hinge to its edge */
export function medicineClip(app, run, { x, y, h = 0.0275, angle, reach, entry }) {
  const material = new THREE.MeshStandardMaterial({ name: 'clipPlastic', color: 0xdfe3ea, roughness: 0.40 });      // a cooler white than the frame's
  const tab = new THREE.Mesh(strip(TAB, h), material), arm = new THREE.Mesh(strip(HOOK, h, PIN), material), g = new THREE.Group(); tab.position.set(x, y, 0); tab.name = 'medicineClip'; run.add(tab);
  g.position.set(x + PIN[0] / 1000, y, PIN[1] / 1000); g.name = 'medicineClipArm'; arm.name = 'medicineClipArm'; g.add(arm); run.add(g); for (const m of [tab, arm]) m.castShadow = m.receiveShadow = true; tab.userData.entry = g.userData.entry = entry;
  // the tab lies on glue, a little bowed: a dark line under it, and behind its upper edge a slit 8 mm long
  { const line = (x0, x1, y0, y1) => new THREE.PlaneGeometry((x1 - x0) / 1000, (y1 - y0) / 1000).translate(x + (x0 + x1) / 2000, y + (y0 + y1) / 2000, 0.0003), H = h * 1000, q = new THREE.Mesh(mergeAt([[line(-21.2, -0.4, -0.55, 0.3), [0, 0, 0]], [line(-16.5, -8.5, H - 0.3, H + 0.50), [0, 0, 0]]]), lmat('edgeDark')); q.name = 'medicineClipGap'; q.receiveShadow = true; run.add(q); }
  app.onUpdate(() => { const r = give(reach * Math.sin(Math.min(1.5, Math.abs(angle())))); if (Math.abs(r - g.rotation.y) > 1e-5) g.rotation.y = r; });
  return { tab, arm: g };
}
