// Front jack with its swing-out bracket, from 3061 (driver's side, solved camera), 9458 and 2824: motor can on a housing that bulges toward the wall, crank stub, the leg; between leg and
// wall a folded channel on a long hinge in plain view: white and yellow zinc knuckles in turn, a disc and bolt above, disc, spring and nut below; ribs from the hinge to a plate on the leaning
// front wall, which is one bent sheet that wraps round under the camper (user).
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, roundedRectShape } from '../../core/geom.js';
import { labelPlane } from './util.js';
import { BODY, frontXAt } from './contour.js';

const C = CAMPER, V = (x, y) => new THREE.Vector2(x, y);
const Y0 = 1.5195, Y1 = 1.9115, HEAD = 1.9150;                                   // foot and top of the hinge, underside of the motor's housing

export function frontJack(g, d) {
  const white = mat('powderWhite'), steel = mat('steelGalv'), zinc = new THREE.MeshStandardMaterial({ color: 0xa8925c, roughness: 0.42, metalness: 0.45 }), s = Math.sign(d.z), hw = BODY.seamHalf - 0.008;
  const put = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, block = (x0, x1, y0, y1, z0, z1, m = white, r = 0.002) => { const o = rbox(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0), m, { r }); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const disc = (r, h, m, x, y, z, n = 24) => put(new THREE.CylinderGeometry(r, r, h, n), m, x, y, z), bolt = (x, y, z, axis, r = 0.0075) => { const o = disc(r, 0.0070, steel, x, y, z, 6); o.rotation[axis === 'x' ? 'z' : 'x'] = Math.PI / 2; return o; };
  // leg, sleeve, motor
  const outer = rbox(0.065, HEAD - d.bottom, 0.065, white, { r: 0.006 }); outer.position.set(d.x, (HEAD + d.bottom) / 2, d.z); g.add(outer);
  block(d.x - 0.039, d.x + 0.039, d.bottom - 0.002, d.bottom + 0.038, d.z - 0.039, d.z + 0.039, white, 0.006);
  const hs = new THREE.Shape([V(-0.0820, 0), V(0.0480, 0), V(0.0480, 0.0720), V(0.0440, 0.0920), V(0.0360, 0.1040), V(-0.0420, 0.1040), V(-0.0520, 0.0860), V(-0.0700, 0.0560), V(-0.0815, 0.0240)]), hg = new THREE.ExtrudeGeometry(hs, { depth: 0.086, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 2 }).translate(0, 0, -0.043), head = put(hg, white, d.x, HEAD, d.z);
  block(d.x - 0.0810, d.x + 0.0470, HEAD - 0.0050, HEAD - 0.0005, d.z - 0.0470, d.z + 0.0470, white, 0.001);
  put(new THREE.LatheGeometry([[0.0440, 0], [0.0425, 0.0830], [0.0405, 0.0880], [0.0320, 0.0905], [0, 0.0915]].map((p) => V(...p)), 28), white, d.x, HEAD + 0.1000, d.z);
  { const o = put(new THREE.LatheGeometry([[0.0125, 0], [0.0125, 0.0300], [0.0165, 0.0310], [0.0165, 0.0420], [0.0110, 0.0425], [0.0105, 0.0360], [0, 0.0360]].map((p) => V(...p)), 20), white, d.x + 0.0320, HEAD - 0.0560, d.z); o.rotation.z = -Math.PI / 2; }      // hand crank's stub on its front (9458)
  bolt(d.x + 0.0080, HEAD - 0.0220, d.z + s * 0.0350, 'z', 0.0095); disc(0.0050, 0.0040, white, d.x + 0.0080, HEAD - 0.0530, d.z + s * 0.0340, 14).rotation.x = Math.PI / 2;
  // small grey label on the leg's front face; its print is too small in 9458 to be read
  { const l = labelPlane(0.0300, 0.0800, (c, W, H) => { c.fillStyle = '#8f9396'; c.fillRect(0, 0, W, H); c.fillStyle = '#d9dadb'; c.fillRect(W * 0.08, H * 0.40, W * 0.84, H * 0.24); c.fillStyle = '#26282b'; c.fillRect(W * 0.12, H * 0.10, W * 0.76, H * 0.26); c.fillRect(W * 0.40, H * 0.43, W * 0.20, H * 0.17); for (let i = 0; i < 5; i++) c.fillRect(W * 0.12, H * (0.70 + i * 0.05), W * (i === 4 ? 0.4 : 0.74), H * 0.018); }, { pxPerM: 2600 }); l.position.set(d.x + 0.0330, HEAD - 0.1500, d.z); l.rotation.y = Math.PI / 2; g.add(l); }
  // the channel between leg and hinge, its long edges rounded
  const hx = C.frontWallX + 0.0270, hz = s * 1.1720, ax0 = hx + 0.0080, ax1 = d.x - 0.0325;
  put(new THREE.ExtrudeGeometry(roundedRectShape(ax1 - ax0, 0.0560, 0.0120), { depth: Y1 - Y0 - 0.0040, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2), white, (ax0 + ax1) / 2, Y0 + 0.0020, s * (1.1800 - 0.0280));
  // hinge
  const n = 5, L = (Y1 - Y0) / n; for (let i = 0; i < n; i++) disc(0.0125, L - 0.0012, i % 2 ? zinc : white, hx, Y0 + (i + 0.5) * L, hz, 20);
  disc(0.0055, Y1 - Y0 + 0.0900, zinc, hx, (Y0 + Y1) / 2 - 0.0250, hz, 14); disc(0.0255, 0.0055, zinc, hx + 0.0040, Y1 + 0.0032, hz); disc(0.0130, 0.0085, zinc, hx, Y1 + 0.0100, hz, 6); disc(0.0265, 0.0055, zinc, hx + 0.0020, Y0 - 0.0032, hz);
  { const h = new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => { const a = i / 8 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 0.0098, Y0 - 0.0070 - i / 48 * 0.0290, Math.sin(a) * 0.0098); })); put(new THREE.TubeGeometry(h, 96, 0.0017, 6), steel, hx, 0, hz); } disc(0.0125, 0.0030, zinc, hx, Y0 - 0.0380, hz); disc(0.0115, 0.0110, steel, hx, Y0 - 0.0450, hz, 6);
  block(hx - 0.0290, hx - 0.0125, Y0 + 0.0010, Y1 - 0.0010, hz + s * 0.0080, hz - s * 0.0560, zinc, 0.001);      // the leaf on the wall's side
  { // side plate that closes the space between hinge and wall; it reaches down below the camper, its rear corner cut off (3061)
    const z = hz - s * 0.0500, X = (y) => frontXAt(Math.max(y, C.wingBottomY), hz) + 0.002, sh = new THREE.Shape([V(hx - 0.0130, Y1 - 0.0010), V(hx - 0.0130, Y0 - 0.0060), V(X(0) - 0.1060, Y0 - 0.0060), V(X(0) - 0.1300, Y0 + 0.0160), V(X(0) - 0.1300, C.wingBottomY - 0.0075), V(X(0), C.wingBottomY - 0.0075), V(X(1.75), 1.75), V(X(Y1), Y1 - 0.0010)]);
    put(new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: false }), white, 0, 0, z - 0.0025); }
  // plate on the wall and ribs: the wall leans back toward its foot, the pin stands upright
  const zp = s * (hw - 0.052), xF = frontXAt(Y1 + 0.030, zp), wallX = (y, z = zp) => frontXAt(Math.max(y, C.wingBottomY), z) - xF, ym = (Y0 + 0.04 + Y1) / 2;
  for (const y of [Y0 + 0.0560, ym - 0.0260, Y1 - 0.0880]) block(xF + wallX(y) + 0.004, hx - 0.0200, y - 0.0040, y + 0.0040, zp - 0.036, zp + 0.036);
  { const T = 0.006, R = 0.052, yB = C.wingBottomY - 0.0015, yT = Y1 + 0.030, xO = xF + 0.0015, back = 0.150, arc = (r) => Array.from({ length: 13 }, (_, i) => { const t = i / 12 * Math.PI / 2; return V(xO - R + r * Math.cos(t), yB + R - r * Math.sin(t)); });
    const lean = (q) => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + wallX(p.getY(i))); q.computeVertexNormals(); return q; };
    const sh = new THREE.Shape([V(xO, yT), V(xO, ym), ...arc(R), V(xO - back, yB), V(xO - back, yB - T), ...arc(R + T).reverse(), V(xO + T, yT)]);
    put(lean(new THREE.ExtrudeGeometry(sh, { depth: 0.108, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelOffset: -0.001, bevelSegments: 2 })), white, 0, 0, s * (hw - 0.064) - 0.054).name = 'jackPlate';
    const gus = new THREE.Shape([V(xO - 0.030, yB - T), V(xO - back + 0.004, yB - T), V(xO - back + 0.004, yB - 0.016), V(xO - back + 0.030, yB - 0.040), V(xO - 0.046, yB - 0.040)]);      // low stiffening flange along its outer edge, rear corner clipped
    put(lean(new THREE.ExtrudeGeometry(gus, { depth: 0.005, bevelEnabled: false })), white, 0, 0, s * (hw - 0.012) - 0.0025); }
  for (const y of [Y1 + 0.0140, Y1 - 0.0040, ym + 0.0350, ym - 0.1050]) bolt(xF + wallX(y, hw - 0.100) + 0.0105, y, s * (hw - 0.100), 'x');
  return { outer, head };
}
