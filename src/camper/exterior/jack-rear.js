// What holds a rear jack and drives it (5813, 5911, 5597, 8489, 8330; every size through their solved cameras): the square tube with its cast head, motor can
// and crank stub, the bolted wall plates with their ribs, the junction box with its cable, and the white post that stands on the deck beside it.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox } from '../../core/geom.js';
import { labelPlane } from './util.js';
import { pipe, boltGeo } from './rear-fittings.js';
import { bead } from './rear-steps.js';

const V2 = (x, y) => new THREE.Vector2(x, y), V = (x, y, z) => new THREE.Vector3(x, y, z);
export const REAR_TUBE = 0.053;

/** The cast head, the same on all four: a square block with one low side, its top sweeping up in a quarter round to the high side (2824, 5683, 5813); out of the hollow stands the round motor can.
 *  y: underside. turn: 0 = high side toward +x (rear), a quarter turn either way = toward the camper's outside (front). */
export function jackHead(g, x, y, z, turn = 0) {
  const white = mat('powderWhite'), H = new THREE.Group(), add = (o, h = 0) => { o.position.y = h; o.castShadow = o.receiveShadow = true; H.add(o); return o; }; H.position.set(x, y, z); H.rotation.y = turn; g.add(H);
  const S = new THREE.Shape(); S.moveTo(-0.0385, 0.009); S.lineTo(-0.0385, 0.0555); S.bezierCurveTo(-0.0310, 0.0760, -0.0140, 0.0960, 0.0120, 0.1000); S.lineTo(0.0340, 0.1000); S.quadraticCurveTo(0.0385, 0.1000, 0.0385, 0.0950); S.lineTo(0.0385, 0.009); S.closePath();
  const head = add(new THREE.Mesh(new THREE.ExtrudeGeometry(S, { depth: 0.077, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelOffset: -0.003, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -0.0385), white));
  add(rbox(0.0785, 0.0085, 0.0785, white, { r: 0.002, seg: 1 }), 0.0043);
  add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0.1905], [0.0305, 0.1905], [0.0325, 0.1895], [0.0342, 0.1860], [0.0342, 0.0300]].map(([r, h]) => V2(r, h)).reverse(), 28), white));
  return head;
}
/** Grey label on the tube under the crank's stub: a small white field, an orange-red dot, a white line (2824, 8489, 1370, 9458); no word of it can be read. */
export const jackLabel = () => labelPlane(0.050, 0.074, (c, W, H) => { c.fillStyle = '#93979d'; c.fillRect(0, 0, W, H); c.fillStyle = '#e4e5e4'; c.fillRect(W * 0.32, H * 0.13, W * 0.36, H * 0.16); c.fillRect(W * 0.04, H * 0.55, W * 0.92, H * 0.12); c.fillStyle = '#b9502c'; c.beginPath(); c.arc(W / 2, H * 0.38, W * 0.13, 0, 7); c.fill(); }, { pxPerM: 2000 });

/** d: { x, z: middle of the tube, bottom, head: underside of the head, post: [z, top] }. Returns the parts that answer to a click. */
export function rearJack(g, d) {
  const white = mat('powderWhite'), steel = mat('steelGalv'), dark = new THREE.MeshStandardMaterial({ color: 0x7d7e77, metalness: 0.35, roughness: 0.5 }), s = Math.sign(d.z), wall = CAMPER.rearWallX - 0.018, B = CAMPER.bumper.topY, h = REAR_TUBE / 2;
  const add = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, M = (geo, m = white) => new THREE.Mesh(geo, m), box = (w, H, t, r = 0.002) => rbox(w, H, t, white, { r, seg: 1 }), bolt = (x, y, z, r = 0.0092) => add(M(boltGeo(r, 0.0085).rotateY(Math.PI), dark), x, y, z);
  const outer = add(rbox(REAR_TUBE, d.head - d.bottom + 0.01, REAR_TUBE, white, { r: 0.005 }), d.x, (d.head + 0.01 + d.bottom) / 2, d.z);
  add(rbox(0.059, 0.036, 0.059, white, { r: 0.003, seg: 1 }), d.x, d.bottom + 0.0175, d.z);                                           // sleeve round its lower end
  const head = jackHead(g, d.x, d.head, d.z);
  // crank stub on the outer side, one bolt under the head, the pin of the crank under it; on the driver side its lever
  add(M(new THREE.CylinderGeometry(0.0163, 0.0163, 0.036, 18).rotateX(Math.PI / 2)), d.x, d.head - 0.053, d.z + s * (h + 0.017));
  bolt(d.x - h, d.head - 0.016, d.z); add(M(new THREE.SphereGeometry(0.0068, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).rotateZ(Math.PI / 2)), d.x - h, d.head - 0.047, d.z);
  if (s < 0) add(M(pipe([V(0, 0, 0), V(-0.010, 0.002, 0.004), V(-0.014, 0.030, -0.030)], 0.0036, V(0, 0.7, 0.7).normalize(), { seg: 8, caps: true })), d.x - h - 0.003, d.head - 0.047, d.z);
  // the motor's white cable: out of the head, down the camper's side of the tube in two loose loops, a clip between them (1370, 2824); from behind the tube hides it (5813)
  { const c = new THREE.CatmullRomCurve3([[0.002, 0.004, -0.007], [0.007, 0.012, -0.007], [0.013, 0.050, -0.006], [0.024, 0.130, -0.005], [0.030, 0.205, -0.004], [0.025, 0.262, -0.005], [0.005, 0.312, -0.006], [0.006, 0.360, -0.007], [0.019, 0.408, -0.006], [0.026, 0.446, -0.005], [0.014, 0.490, -0.008], [-0.010, 0.515, -0.014]].map(([f, q, o]) => V(d.x + h + f, d.head - q, d.z + s * (h + o))), false, 'centripetal'); add(M(pipe(c.getPoints(30), 0.0027, V(0, 0, 1), { seg: 5 })), 0, 0, 0);
    add(box(0.0090, 0.0120, 0.0110, 0.0015), d.x + h + 0.0040, d.head - 0.336, d.z + s * (h - 0.007)); }
  // angle bracket: plate on the wall, flange along the tube with three bolts, two ribs between them
  const inner = d.z - s * 0.096, y1 = d.head - 0.004, y0 = y1 - 0.434, zf = d.z - s * (h + 0.0025);
  { const sh = new THREE.Shape(), a = Math.min(inner, zf + s * 0.028), b = Math.max(inner, zf + s * 0.028), r = 0.006; sh.moveTo(a + r, y0); sh.lineTo(b - r, y0); sh.quadraticCurveTo(b, y0, b, y0 + r); sh.lineTo(b, y1 - r); sh.quadraticCurveTo(b, y1, b - r, y1); sh.lineTo(a + r, y1); sh.quadraticCurveTo(a, y1, a, y1 - r); sh.lineTo(a, y0 + r); sh.quadraticCurveTo(a, y0, a + r, y0);
    add(M(new THREE.ExtrudeGeometry(sh, { depth: 0.0045, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 1, curveSegments: 3 }).rotateY(-Math.PI / 2)), wall + 0.0005, 0, 0); }
  add(box(wall - (d.x - h + 0.004), 0.430, 0.0050), (wall + d.x - h + 0.004) / 2, (y0 + y1) / 2, zf);
  for (const y of [-0.016, -0.200, -0.385]) add(M(boltGeo(0.0085, 0.0110).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2), steel), d.x, d.head + y, zf - s * 0.0025);
  for (const y of [-0.066, -0.251]) { const w = Math.abs(inner - zf) - 0.006, t = new THREE.Shape([V2(0, 0), V2(-0.062, 0), V2(0, -s * w)]); add(M(new THREE.ExtrudeGeometry(t, { depth: 0.0055, bevelEnabled: false }).rotateX(Math.PI / 2)), wall - 0.004, d.head + y, zf);
    g.add(bead([wall - 0.0055, d.head + y, zf - s * 0.004], [wall - 0.0055, d.head + y, inner + s * 0.010], 0.0034, white, { seed: y * 30 })); }
  for (const [y, q] of [[-0.028, 0.010], [-0.028, 0.035], [-0.125, 0.009], [-0.221, 0.010], [-0.221, 0.035], [-0.317, 0.009], [-0.413, 0.009], [-0.413, 0.033]]) bolt(wall - 0.0052, d.head + y, inner + s * q);
  // junction box beside the plate's lower corner, four small screws, a loop of white cable out of its bottom
  const zb = inner - s * 0.0135, yb = d.head - 0.3975;
  add(rbox(0.0140, 0.078, 0.0265, white, { r: 0.003, seg: 1 }), wall - 0.0068, yb, zb); for (const a of [-1, 1]) for (const b of [-1, 1]) add(M(new THREE.CylinderGeometry(0.0024, 0.0024, 0.002, 8).rotateZ(Math.PI / 2), dark), wall - 0.0142, yb + a * 0.0335, zb + b * 0.0085);
  { const c = new THREE.CubicBezierCurve3(V(wall - 0.007, yb - 0.038, zb - s * 0.003), V(wall - 0.009, yb - 0.075, zb), V(wall - 0.007, yb - 0.086, zb + s * 0.040), V(wall - 0.003, yb - 0.046, zb + s * 0.050)); add(M(pipe(c.getPoints(12), 0.0023, V(1, 0, 0), { seg: 7 })), 0, 0, 0); }
  // lower plate, down to the deck: rounded at the top, two columns of bolts
  { const a = d.z - s * 0.104, b = d.z - s * 0.030, H = 1.170, r = 0.014, sh = new THREE.Shape(); sh.moveTo(a, B + 0.002); sh.lineTo(b, B + 0.002); sh.lineTo(b, H); sh.lineTo(a + s * r, H); sh.quadraticCurveTo(a, H, a, H - r); sh.closePath();
    add(M(new THREE.ExtrudeGeometry(sh, { depth: 0.0045, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 1, curveSegments: 5 }).rotateY(-Math.PI / 2)), wall + 0.0005, 0, 0);
    for (const [y, o] of [[1.147, 0.018], [1.075, 0.018], [1.013, 0.018], [1.147, 0.054], [1.013, 0.054]]) bolt(wall - 0.0052, y, a + s * o); }
  // the post: square tube welded to the deck, bolted to the lower plate by a small angle, and by a second one to the jack
  const [zp, top] = d.post, xp = CAMPER.rearWallX - 0.069, P = 0.0425;
  add(rbox(P, top - B, P, white, { r: 0.0035 }), xp, (top + B) / 2, zp); { const w = P / 2 + 0.001; g.add(bead([xp - w, B + 0.0015, zp - w], [xp - w, B + 0.0015, zp + w], 0.0040, white), bead([xp - w, B + 0.0015, zp - s * w], [xp + w, B + 0.0015, zp - s * w], 0.0040, white)); }
  add(box(0.045, 0.080, 0.0050), xp + 0.0145, 1.080, zp + s * (P / 2 + 0.0035)); add(M(boltGeo(0.0095, 0.0100).rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2), steel), xp + 0.012, 1.092, zp + s * (P / 2 + 0.006)); add(M(boltGeo(0.0105, 0.0100).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2), steel), xp + 0.012, 1.092, zp - s * P / 2);
  return { outer, head };
}
