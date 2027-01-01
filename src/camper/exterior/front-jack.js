// Front jack with its swing-out bracket, from 3061, 3062 and 5683 (driver's side), 9458 and 2824 (the other): the same tube and cast head as at the rear, its high side
// outward; crank stub toward the cab. Behind the tube a panel flush with its outer face, ending in a rolled edge over a long hinge: white and yellow zinc knuckles in turn, a
// disc and bolt above, disc, spring and nut below; ribs between a side plate and the plate on the leaning front wall, which is one bent sheet that wraps round under the camper (user).
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, roundedRectShape, mergeGeometries } from '../../core/geom.js';
import { jackHead, REAR_TUBE } from './jack-rear.js';
import { pipe } from './plumbing-parts.js';
import { labelPlane, flipWinding } from './util.js';
import { BODY, frontXAt } from './contour.js';

const C = CAMPER, V = (x, y) => new THREE.Vector2(x, y);
const Y0 = 1.5075, Y1 = 1.9165;                                                  // foot and top of the hinge

export function frontJack(g, d) {
  // `arm`: tube, head and panel, which swing out about the hinge so that a dually's wide fenders pass between the legs; the rest is bolted to the camper. to: where the next part goes
  const HX = C.frontWallX + 0.0485, HZ = Math.sign(d.z) * 1.1620, arm = new THREE.Group(), inner = new THREE.Group(); arm.name = 'jackArm'; arm.position.set(HX, 0, HZ); inner.position.set(-HX, 0, -HZ); arm.add(inner); g.add(arm); let to = inner;
  const white = mat('powderWhite'), steel = mat('steelGalv'), zinc = new THREE.MeshStandardMaterial({ color: 0x94875c, roughness: 0.42, metalness: 0.35 }), s = Math.sign(d.z), hw = BODY.seamHalf - 0.008;
  let bracket = null;      // what one takes hold of to swing it out: panel, hinge and plates (owner, 2026-12-31); tube, head and leg are for up and down
  const put = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); if (bracket) bracket.push(o); return o; }, block = (x0, x1, y0, y1, z0, z1, m = white, r = 0.002) => { const o = rbox(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0), m, { r }); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.castShadow = o.receiveShadow = true; to.add(o); if (bracket) bracket.push(o); return o; };
  const disc = (r, h, m, x, y, z, n = 24) => put(new THREE.CylinderGeometry(r, r, h, n), m, x, y, z), bolt = (x, y, z, axis, r = 0.0075) => { const o = disc(r, 0.0070, steel, x, y, z, 6); o.rotation[axis === 'x' ? 'z' : 'x'] = Math.PI / 2; return o; };
  const HEAD = d.head, h = REAR_TUBE / 2, zo = d.z + s * h;
  const outer = rbox(REAR_TUBE, HEAD + 0.010 - d.bottom, REAR_TUBE, white, { r: 0.005 }); outer.position.set(d.x, (HEAD + 0.010 + d.bottom) / 2, d.z); to.add(outer);
  block(d.x - 0.0295, d.x + 0.0295, d.bottom - 0.0005, d.bottom + 0.0355, d.z - 0.0295, d.z + 0.0295, white, 0.003);
  const head = jackHead(to, d.x, HEAD, d.z, -s * Math.PI / 2);
  { const o = put(new THREE.LatheGeometry([[0.0135, 0], [0.0135, 0.0220], [0.0163, 0.0230], [0.0163, 0.0520], [0.0150, 0.0535], [0, 0.0535]].map((p) => V(...p)), 20), white, d.x + h, HEAD - 0.0465, d.z); o.rotation.z = -Math.PI / 2; }      // hand crank's stub on its front
  bolt(d.x + 0.0140, HEAD - 0.0130, zo + s * 0.0040, 'z', 0.0092); disc(0.0120, 0.0010, mat('rubberBlack'), d.x + 0.0140, HEAD - 0.0130, zo + s * 0.0005, 18).rotation.x = Math.PI / 2;
  put(new THREE.SphereGeometry(0.0072, 14, 8).scale(1, 1, 0.8), white, d.x + 0.0090, HEAD - 0.0450, zo + s * 0.0030);
  if (s < 0) put(pipe([new THREE.Vector3(d.x + 0.0090, HEAD - 0.0450, zo - 0.0060), new THREE.Vector3(d.x + 0.0200, HEAD - 0.0290, zo - 0.0120), new THREE.Vector3(d.x + 0.0330, HEAD - 0.0110, zo - 0.0130)], 0.0040, 8), white);      // its short lever, on the driver's side only (3062, 5683)
  { const a = new THREE.CatmullRomCurve3([[0.0240, -0.0040, 0.0030], [0.0290, -0.0110, 0.0060], [0.0100, -0.0085, 0.0085], [-0.0240, -0.0035, 0.0070], [-0.0560, 0.0010, 0.0020], [-0.0800, 0.0000, -0.0120]].map(([x, y, z]) => new THREE.Vector3(d.x + x, HEAD + y, zo + s * z)), false, 'centripetal'); put(new THREE.TubeGeometry(a, 40, 0.0026, 8), white); }      // the motor's white cable, over the panel's upper edge (3062, 2824)
  // panel between tube and hinge, its rear edge rolled into a rib that covers half the hinge
  bracket = [];
  const hx = C.frontWallX + 0.0485, hz = s * 1.1620, column = (x0, x1, z0, z1, r) => put(new THREE.ExtrudeGeometry(roundedRectShape(x1 - x0, z1 - z0, r), { depth: Y1 - Y0 - 0.0040, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2), white, (x0 + x1) / 2, Y0 + 0.0020, s * (z0 + z1) / 2);
  column(hx + 0.0060, d.x - h + 0.0040, 1.1500, 1.1772, 0.0040); column(hx - 0.0100, hx + 0.0140, 1.1755, 1.1860, 0.0050);
  // on the panel's inner side, seen when the jack is swung out: a tall white label, red heading, two red bars and small print nobody can read in the photo, the maker's mark at its foot (8450)
  { const l = labelPlane(0.0400, 0.3000, (c, W, H) => { c.fillStyle = '#e9e8e5'; c.fillRect(0, 0, W, H); c.fillStyle = '#b8322c'; c.font = `bold ${W * 0.17}px Arial, sans-serif`; c.textAlign = 'center'; c.fillText('CAUTION', W / 2, H * 0.036, W * 0.80); c.fillRect(W * 0.06, H * 0.075, W * 0.88, H * 0.012); c.fillRect(W * 0.06, H * 0.110, W * 0.88, H * 0.012);
      c.fillStyle = 'rgba(60,62,66,0.62)'; for (let i = 0; i < 46; i++) if (i % 9 !== 8) for (let x = 0.07, k = i; x < 0.90; k++) { const w = Math.min(0.93 - x, 0.06 + 0.05 * ((k * 7 + i * 3) % 5) / 4); c.fillRect(W * x, H * (0.140 + i * 0.0172), W * w, H * 0.0068); x += w + 0.025; }
      c.fillStyle = '#b8322c'; c.fillRect(W * 0.08, H * 0.952, W * 0.12, H * 0.016); c.fillStyle = '#4a4c50'; c.fillRect(W * 0.25, H * 0.953, W * 0.62, H * 0.014); }, { pxPerM: 2600 });
    l.position.set((hx + 0.0060 + d.x - h) / 2 + 0.0060, (Y0 + Y1) / 2 + 0.006, s * 1.1497); if (s > 0) l.rotation.y = Math.PI; to.add(l); bracket.push(l); }
  // hinge
  to = g;
  const n = 5, L = (Y1 - Y0) / n; for (let i = 0; i < n; i++) disc(0.0125, L - 0.0012, i % 2 ? zinc : white, hx, Y0 + (i + 0.5) * L, hz, 20);
  disc(0.0055, Y1 - Y0 + 0.0630, zinc, hx, (Y0 + Y1) / 2 - 0.0195, hz, 14); disc(0.0255, 0.0055, zinc, hx + 0.0040, Y1 + 0.0032, hz); disc(0.0130, 0.0085, zinc, hx, Y1 + 0.0100, hz, 6); disc(0.0265, 0.0055, zinc, hx + 0.0020, Y0 - 0.0032, hz);
  { const h = new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => { const a = i / 8 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 0.0098, Y0 - 0.0070 - i / 48 * 0.0290, Math.sin(a) * 0.0098); })); put(new THREE.TubeGeometry(h, 96, 0.0017, 6), steel, hx, 0, hz); } disc(0.0125, 0.0030, zinc, hx, Y0 - 0.0380, hz); disc(0.0115, 0.0110, steel, hx, Y0 - 0.0450, hz, 6);
  block(hx - 0.0235, hx - 0.0115, Y0 + 0.0010, Y1 - 0.0010, hz, hz - s * 0.0120, zinc, 0.001);      // the leaf on the wall's side
  { // side plate that closes the space between hinge and wall; it reaches down below the camper, its rear corner cut off (3061, 5683, 2824 and 9458 agree within 1 cm)
    const z = s * 1.1400, X = (y) => frontXAt(Math.max(y, C.wingBottomY), hz) + 0.002, sh = new THREE.Shape([V(hx - 0.0130, Y1 - 0.0010), V(hx - 0.0130, 1.4830), V(1.2650, 1.4830), V(1.2400, 1.5080), V(1.2400, C.wingBottomY - 0.0075), V(X(0), C.wingBottomY - 0.0075), V(X(1.75), 1.75), V(X(Y1), Y1 - 0.0010)]);
    put(new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: false }), white, 0, 0, z - 0.0025); }
  // plate on the wall and ribs: the wall leans back toward its foot, the pin stands upright. The plate goes on outside the side plate, bent back with the corner of the wall, and three triangular ribs stand between the two (9458: plate, ribs and bolts in full view; 3061, 2824: the ribs' ends beside the wall's edge)
  const zi = 1.1425, zp1 = 1.1680, zr = 1.1920, skin = (y, z) => frontXAt(Math.max(y, C.wingBottomY), s * z), top = Y1 + 0.030;
  { const P = [], I = [], ys = [1.5490, 1.62, 1.72, 1.82, top - 0.008, top], zs = [zi - 0.0045, zi + 0.012, 1.160, zp1], at = (y, z, d) => P.push(skin(y, z) + d, y, s * z); for (const d of [0.0050, 0.0005]) for (const y of ys) zs.forEach((z, i) => at(y, y === top && i === zs.length - 1 ? z - 0.006 : z, d));
    const n = zs.length, m = ys.length, q = (a, b, c, e) => I.push(...(s > 0 ? [a, c, b, b, c, e] : [a, b, c, b, e, c])); for (let j = 0; j + 1 < m; j++) { for (let i = 0; i + 1 < n; i++) q(j * n + i, j * n + i + 1, (j + 1) * n + i, (j + 1) * n + i + 1); const e = j * n + n - 1; q(e, e + n * m, e + n, e + n + n * m); } for (let i = 0; i + 1 < n; i++) { const e = (m - 1) * n + i; q(e, e + 1, e + n * m, e + 1 + n * m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const f = g.toNonIndexed(); f.computeVertexNormals(); put(f, white).name = 'jackPlateOuter'; }
  for (const y of [1.5690, 1.6755, 1.8030]) { const x0 = skin(y, zi) + 0.004, x1 = skin(y, zr) + 0.004, r = new THREE.Shape([V(x0, 0), V(x0 + 0.042, 0), V(x0 + 0.040, 0.006), V(x1 + 0.013, zr - zi), V(x1, zr - zi)]);
    const o = put(new THREE.ExtrudeGeometry(r, { depth: 0.0070, bevelEnabled: true, bevelThickness: 0.0022, bevelSize: 0.0022, bevelOffset: -0.0010, bevelSegments: 2 }).rotateX(Math.PI / 2).scale(1, 1, s), white, 0, y + 0.0035, s * zi); o.name = 'jackRib'; if (s < 0) flipWinding(o.geometry).computeVertexNormals(); }
  const xF = frontXAt(Y1 + 0.030, s * (hw - 0.052)), zp = s * (hw - 0.052), wallX = (y, z = zp) => frontXAt(Math.max(y, C.wingBottomY), z) - xF, ym = (Y0 + 0.04 + Y1) / 2;
  { // it ends under the camper with the side plate, ahead of the tie-down's tab
    const T = 0.006, R = 0.052, yB = C.wingBottomY - 0.0015, yT = Y1 + 0.030, xO = xF + 0.0015, back = xO + wallX(0) - 1.2400, arc = (r) => Array.from({ length: 13 }, (_, i) => { const t = i / 12 * Math.PI / 2; return V(xO - R + r * Math.cos(t), yB + R - r * Math.sin(t)); });
    const lean = (q) => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + wallX(p.getY(i))); q.computeVertexNormals(); return q; };
    const sh = new THREE.Shape([V(xO, yT), V(xO, ym), ...arc(R), V(xO - back, yB), V(xO - back, yB - T), ...arc(R + T).reverse(), V(xO + T, yT)]);
    put(lean(new THREE.ExtrudeGeometry(sh, { depth: 0.108, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelOffset: -0.001, bevelSegments: 2 })), white, 0, 0, s * (1.1380 - 0.0550) - 0.054).name = 'jackPlate'; }
  for (const y of [1.9270, 1.9025, 1.7525, 1.6145]) { bolt(xF + wallX(y) + 0.0112, y, s * 1.1000, 'x'); bolt(skin(y, 1.1560) + 0.0080, y, s * 1.1560, 'x'); }      // the same four on both halves (8450, 9458)
  to = inner; const swings = bracket, tube = bracket = [];      // (welded to the tube: goes up and down with it, not with the bracket)
  // backing plate on the tube's rear face, down to 1.145, with a hole near its round end and short weld spots along its outer edge (3061, 3062, 2824)
  { const w = 0.0225, y0 = 1.1450, r = 0.010, sh = new THREE.Shape(); sh.moveTo(-w, 1.90); sh.lineTo(-w, y0 + r); sh.quadraticCurveTo(-w, y0, -w + r, y0); sh.lineTo(w - r, y0); sh.quadraticCurveTo(w, y0, w, y0 + r); sh.lineTo(w, 1.90); sh.closePath();
    const x = d.x - h, parts = [new THREE.ExtrudeGeometry(sh, { depth: 0.0050, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 1, curveSegments: 4 }).rotateY(-Math.PI / 2).translate(x + 0.0010, 0, 0).toNonIndexed(), ...[1.7050, 1.5735, 1.4510, 1.2860, 1.1590].map((y) => new THREE.CapsuleGeometry(0.0030, 0.0170, 2, 7).translate(x - 0.0022, y, s * (w + 0.0006)).toNonIndexed())];
    put(mergeGeometries(parts.map((q) => { q.deleteAttribute('uv'); return q; })), white, 0, 0, d.z).name = 'jackBacking'; disc(0.0036, 0.0008, mat('plasticBlack'), x - 0.0052, y0 + 0.0170, d.z + s * 0.0020, 12).rotation.z = Math.PI / 2; }
  return { outer, head, arm, inner, bracket: swings, tube };
}
