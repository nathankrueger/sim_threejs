// Front jack with its swing-out bracket, from 3061, 3062 and 5683 (driver's side), 9458 and 2824 (the other): the same tube and cast head as at the rear, its high side
// outward; crank stub toward the cab. Behind the tube a panel flush with its outer face, ending in a rolled edge over a long hinge: white and yellow zinc knuckles in turn, a
// disc and bolt above, disc, spring and nut below; ribs between a side plate and the plate on the leaning front wall, which is one bent sheet that wraps round under the camper (user).
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, roundedRectShape } from '../../core/geom.js';
import { jackHead, REAR_TUBE } from './jack-rear.js';
import { pipe } from './plumbing-parts.js';
import { labelPlane } from './util.js';
import { BODY, frontXAt } from './contour.js';

const C = CAMPER, V = (x, y) => new THREE.Vector2(x, y);
const Y0 = 1.5075, Y1 = 1.9165;                                                  // foot and top of the hinge

export function frontJack(g, d) {
  const white = mat('powderWhite'), steel = mat('steelGalv'), zinc = new THREE.MeshStandardMaterial({ color: 0x94875c, roughness: 0.42, metalness: 0.35 }), s = Math.sign(d.z), hw = BODY.seamHalf - 0.008;
  const put = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, block = (x0, x1, y0, y1, z0, z1, m = white, r = 0.002) => { const o = rbox(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0), m, { r }); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const disc = (r, h, m, x, y, z, n = 24) => put(new THREE.CylinderGeometry(r, r, h, n), m, x, y, z), bolt = (x, y, z, axis, r = 0.0075) => { const o = disc(r, 0.0070, steel, x, y, z, 6); o.rotation[axis === 'x' ? 'z' : 'x'] = Math.PI / 2; return o; };
  const HEAD = d.head, h = REAR_TUBE / 2, zo = d.z + s * h;
  const outer = rbox(REAR_TUBE, HEAD + 0.010 - d.bottom, REAR_TUBE, white, { r: 0.005 }); outer.position.set(d.x, (HEAD + 0.010 + d.bottom) / 2, d.z); g.add(outer);
  block(d.x - 0.0295, d.x + 0.0295, d.bottom - 0.0005, d.bottom + 0.0355, d.z - 0.0295, d.z + 0.0295, white, 0.003);
  const head = jackHead(g, d.x, HEAD, d.z, -s * Math.PI / 2);
  { const o = put(new THREE.LatheGeometry([[0.0135, 0], [0.0135, 0.0220], [0.0163, 0.0230], [0.0163, 0.0520], [0.0150, 0.0535], [0, 0.0535]].map((p) => V(...p)), 20), white, d.x + h, HEAD - 0.0465, d.z); o.rotation.z = -Math.PI / 2; }      // hand crank's stub on its front
  bolt(d.x + 0.0140, HEAD - 0.0130, zo + s * 0.0040, 'z', 0.0092); disc(0.0120, 0.0010, mat('rubberBlack'), d.x + 0.0140, HEAD - 0.0130, zo + s * 0.0005, 18).rotation.x = Math.PI / 2;
  put(new THREE.SphereGeometry(0.0072, 14, 8).scale(1, 1, 0.8), white, d.x + 0.0090, HEAD - 0.0450, zo + s * 0.0030);
  if (s < 0) put(pipe([new THREE.Vector3(d.x + 0.0090, HEAD - 0.0450, zo - 0.0060), new THREE.Vector3(d.x + 0.0200, HEAD - 0.0290, zo - 0.0120), new THREE.Vector3(d.x + 0.0330, HEAD - 0.0110, zo - 0.0130)], 0.0040, 8), white);      // its short lever, on the driver's side only (3062, 5683)
  { const a = new THREE.CatmullRomCurve3([[0.0240, -0.0040, 0.0030], [0.0290, -0.0110, 0.0060], [0.0100, -0.0085, 0.0085], [-0.0240, -0.0035, 0.0070], [-0.0560, 0.0010, 0.0020], [-0.0800, 0.0000, -0.0120]].map(([x, y, z]) => new THREE.Vector3(d.x + x, HEAD + y, zo + s * z)), false, 'centripetal'); put(new THREE.TubeGeometry(a, 40, 0.0026, 8), white); }      // the motor's white cable, over the panel's upper edge (3062, 2824)
  // panel between tube and hinge, its rear edge rolled into a rib that covers half the hinge
  const hx = C.frontWallX + 0.0485, hz = s * 1.1620, column = (x0, x1, z0, z1, r) => put(new THREE.ExtrudeGeometry(roundedRectShape(x1 - x0, z1 - z0, r), { depth: Y1 - Y0 - 0.0040, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2), white, (x0 + x1) / 2, Y0 + 0.0020, s * (z0 + z1) / 2);
  column(hx + 0.0060, d.x - h + 0.0040, 1.1500, 1.1772, 0.0040); column(hx - 0.0100, hx + 0.0140, 1.1755, 1.1860, 0.0050);
  // on the panel's inner side, seen when the jack is swung out: a tall white label, red heading, two red bars and small print nobody can read in the photo, the maker's mark at its foot (8450)
  { const l = labelPlane(0.0400, 0.3000, (c, W, H) => { c.fillStyle = '#e9e8e5'; c.fillRect(0, 0, W, H); c.fillStyle = '#b8322c'; c.font = `bold ${W * 0.17}px Arial, sans-serif`; c.textAlign = 'center'; c.fillText('CAUTION', W / 2, H * 0.036, W * 0.80); c.fillRect(W * 0.06, H * 0.075, W * 0.88, H * 0.012); c.fillRect(W * 0.06, H * 0.110, W * 0.88, H * 0.012);
      c.fillStyle = 'rgba(60,62,66,0.62)'; for (let i = 0; i < 46; i++) if (i % 9 !== 8) for (let x = 0.07, k = i; x < 0.90; k++) { const w = Math.min(0.93 - x, 0.06 + 0.05 * ((k * 7 + i * 3) % 5) / 4); c.fillRect(W * x, H * (0.140 + i * 0.0172), W * w, H * 0.0068); x += w + 0.025; }
      c.fillStyle = '#b8322c'; c.fillRect(W * 0.08, H * 0.952, W * 0.12, H * 0.016); c.fillStyle = '#4a4c50'; c.fillRect(W * 0.25, H * 0.953, W * 0.62, H * 0.014); }, { pxPerM: 2600 });
    l.position.set((hx + 0.0060 + d.x - h) / 2 + 0.0060, (Y0 + Y1) / 2 + 0.006, s * 1.1497); if (s > 0) l.rotation.y = Math.PI; g.add(l); }
  // hinge
  const n = 5, L = (Y1 - Y0) / n; for (let i = 0; i < n; i++) disc(0.0125, L - 0.0012, i % 2 ? zinc : white, hx, Y0 + (i + 0.5) * L, hz, 20);
  disc(0.0055, Y1 - Y0 + 0.0630, zinc, hx, (Y0 + Y1) / 2 - 0.0195, hz, 14); disc(0.0255, 0.0055, zinc, hx + 0.0040, Y1 + 0.0032, hz); disc(0.0130, 0.0085, zinc, hx, Y1 + 0.0100, hz, 6); disc(0.0265, 0.0055, zinc, hx + 0.0020, Y0 - 0.0032, hz);
  { const h = new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => { const a = i / 8 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 0.0098, Y0 - 0.0070 - i / 48 * 0.0290, Math.sin(a) * 0.0098); })); put(new THREE.TubeGeometry(h, 96, 0.0017, 6), steel, hx, 0, hz); } disc(0.0125, 0.0030, zinc, hx, Y0 - 0.0380, hz); disc(0.0115, 0.0110, steel, hx, Y0 - 0.0450, hz, 6);
  block(hx - 0.0235, hx - 0.0115, Y0 + 0.0010, Y1 - 0.0010, hz, hz - s * 0.0120, zinc, 0.001);      // the leaf on the wall's side
  { // side plate that closes the space between hinge and wall; it reaches down below the camper, its rear corner cut off (3061, 5683, 2824 and 9458 agree within 1 cm)
    const z = s * 1.1400, X = (y) => frontXAt(Math.max(y, C.wingBottomY), hz) + 0.002, sh = new THREE.Shape([V(hx - 0.0130, Y1 - 0.0010), V(hx - 0.0130, 1.4830), V(1.2650, 1.4830), V(1.2400, 1.5080), V(1.2400, C.wingBottomY - 0.0075), V(X(0), C.wingBottomY - 0.0075), V(X(1.75), 1.75), V(X(Y1), Y1 - 0.0010)]);
    put(new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: false }), white, 0, 0, z - 0.0025); }
  // plate on the wall and ribs: the wall leans back toward its foot, the pin stands upright
  const zp = s * (hw - 0.052), xF = frontXAt(Y1 + 0.030, zp), wallX = (y, z = zp) => frontXAt(Math.max(y, C.wingBottomY), z) - xF, ym = (Y0 + 0.04 + Y1) / 2;
  for (const y of [1.5690, 1.6755, 1.8030]) block(xF + wallX(y) + 0.001, xF + wallX(y) + 0.0160, y - 0.0060, y + 0.0060, s * 1.1420, s * 1.1960, white, 0.0045);      // welded stubs: only their rounded ends look out beside the wall's edge (3061)
  { // it ends under the camper with the side plate, ahead of the tie-down's tab
    const T = 0.006, R = 0.052, yB = C.wingBottomY - 0.0015, yT = Y1 + 0.030, xO = xF + 0.0015, back = xO + wallX(0) - 1.2400, arc = (r) => Array.from({ length: 13 }, (_, i) => { const t = i / 12 * Math.PI / 2; return V(xO - R + r * Math.cos(t), yB + R - r * Math.sin(t)); });
    const lean = (q) => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + wallX(p.getY(i))); q.computeVertexNormals(); return q; };
    const sh = new THREE.Shape([V(xO, yT), V(xO, ym), ...arc(R), V(xO - back, yB), V(xO - back, yB - T), ...arc(R + T).reverse(), V(xO + T, yT)]);
    put(lean(new THREE.ExtrudeGeometry(sh, { depth: 0.108, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelOffset: -0.001, bevelSegments: 2 })), white, 0, 0, s * (1.1380 - 0.0550) - 0.054).name = 'jackPlate'; }
  for (const y of [Y1 + 0.0140, Y1 - 0.0040, ym + 0.0350, ym - 0.1050]) bolt(xF + wallX(y) + 0.0112, y, s * 1.1100, 'x');      // on the plate, which leans with the wall where its own middle is
  return { outer, head };
}
