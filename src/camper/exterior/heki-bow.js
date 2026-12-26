// The bow that opens the skylight, as on the real Midi Heki with a lever (four pictures of the owner, 2026-12-26; 3078 shows arm and guides through the flyscreen): a round bar bent to a U lies under the
// pane, its middle caught over a round button on the rear wall. The button frees it; pulled down, its two pegs run forward in a guide in each side wall, and its arms, hinged to the lid, push the lid up.
// Here are its shapes; how it moves: heki-motion.js. Lengths in the skylight's own frame: x forward, y off the roof, z to the passenger's side.
import * as THREE from 'three';
import { mergeGeometries, rbox } from '../../core/geom.js';
import { insideMat } from './fan-parts.js';
import { ARM_LENGTH as ARM, BAR, HOOKED, HOOK_AT, WALL, guideAt } from './heki-motion.js';

// ------------------------------------------------------------------ shapes
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), plain = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; };

/** The bar with its pegs, origin on the axis of its joints, lying flat toward the rear: ends curling outward under the lid's rail, rounded corners, in the middle a soft bend over the button. */
export function barGeo() {
  const E = ARM + BAR.end, M = ARM + BAR.mid, z = BAR.z, half = [[0.002, z + 0.027], [0.010, z + 0.0255], [0.026, z + 0.018], [0.045, z + 0.006], [0.066, z + 0.0005], [0.110, z], [ARM - 0.020, z], [ARM + 0.004, z - 0.003], [E - 0.006, z - 0.013], [E, z - 0.034], [E, z - 0.070], [E, 0.150], [E + 0.0010, 0.105], [E + 0.0065, 0.060], [M - 0.0015, 0.022], [M, 0]];
  const path = new THREE.CatmullRomCurve3([...half, ...half.slice(0, -1).reverse().map(([u, w]) => [u, -w])].map(([u, w]) => V3(-u, 0, w)), false, 'centripetal'); path.arcLengthDivisions = 500;
  const NS = 132, NR = 14, pos = [], idx = [], P = V3(), T = V3();
  for (let i = 0; i <= NS; i++) {
    const u = i / NS; path.getPointAt(u, P); path.getTangentAt(u, T); const e = Math.min(u, 1 - u), k = Math.sqrt(1 - (1 - Math.min(1, e / 0.006)) ** 2), r = BAR.r * (0.80 + 0.20 * THREE.MathUtils.smoothstep(e, 0.01, 0.06)) * Math.max(0.02, k);      // a little thinner toward the joints, closed ends
    for (let j = 0; j <= NR; j++) { const a = j / NR * Math.PI * 2, c = Math.cos(a) * r; pos.push(P.x - T.z * c, Math.sin(a) * r * 0.92, P.z + T.x * c); }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  { const n = g.attributes.normal, v = V3(); for (let i = 0; i <= NS; i++) { const a = i * (NR + 1), b = a + NR; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
  const pegs = [-1, 1].flatMap((s) => [new THREE.CylinderGeometry(0.0042, 0.0088, 0.020, 14).rotateX(s * Math.PI / 2).translate(-ARM, 0, s * (z + 0.0165)), new THREE.CylinderGeometry(0.0042, 0.0042, 0.016, 12).rotateX(Math.PI / 2).translate(-ARM, 0, s * (WALL.z - 0.004))]);
  return mergeGeometries([g, ...pegs].map(plain));
}

/** On the rear wall in the middle: a drop-shaped housing. The button sits in it, round, ribbed, facing forward and down; over it a tongue comes out under the bar and holds it. */
export function catchGeo() {
  const dome = new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI), P = dome.attributes.position;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = y < 0 ? 1 - 0.28 * y * y : 1; P.setXYZ(i, Math.max(0, P.getX(i)) * 0.0215, y * 0.034 + 0.003, P.getZ(i) * 0.031 * k); } dome.computeVertexNormals();      // flat side to the wall, narrower below
  const collar = new THREE.CylinderGeometry(0.0168, 0.0185, 0.010, 32).rotateZ(-Math.PI / 2 - 0.35).translate(0.0190, -0.0050, 0);
  const block = rbox(0.0180, 0.0120, 0.046, null, { r: 0.0025 }).geometry.clone().translate(0.0090, 0.0245, 0), lip = rbox(0.0050, 0.0170, 0.046, null, { r: 0.0018 }).geometry.clone().translate(0.0110, 0.0335, 0);
  return mergeGeometries([dome, collar, block, lip].map(plain)).translate(-WALL.x, 0, 0);
}
/** the tongue under the bar; pressing the button draws it in by TONGUE metres */
export const TONGUE = 0.012, tongueGeo = () => plain(rbox(0.0220, 0.0070, 0.038, null, { r: 0.0022 }).geometry.clone().translate(-WALL.x + 0.0240, 0.0276, 0));
export const BUTTON = { at: [-WALL.x + 0.0250, -0.0072, 0], tilt: -0.35 };
/** the button, its face toward +x: a flat cap with a rounded edge and five ribs for the thumb */
export function buttonGeo() {
  const cap = new THREE.LatheGeometry([[0, 0.0050], [0.0108, 0.0050], [0.0128, 0.0042], [0.0138, 0.0026], [0.0138, -0.0060]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 32).rotateZ(-Math.PI / 2);
  const ribs = [-2, -1, 0, 1, 2].map((k) => rbox(0.0014, 0.0016, 2 * Math.sqrt(0.0104 ** 2 - (k * 0.0040) ** 2), null, { r: 0.0006, seg: 1 }).geometry.clone().translate(0.0052, k * 0.0040, 0));
  return mergeGeometries([cap, ...ribs].map(plain));
}
/** On each side wall between the hooks a small oval plate on two legs, which closes them when the lid is shut by hand; on the lid the rail the arms are hinged to, with a pin and a spring. */
export function wallPlates() {
  const oval = new THREE.Shape(); { const w = 0.026, h = 0.0095; oval.moveTo(-w + h, -h); oval.lineTo(w - h, -h); oval.absarc(w - h, 0, h, -Math.PI / 2, Math.PI / 2, false); oval.lineTo(-w + h, h); oval.absarc(-w + h, 0, h, Math.PI / 2, 1.5 * Math.PI, false); }
  const [a, b] = HOOKED, cx = (a[0] + b[0]) / 2, cy = Math.max(a[1], b[1]) + 0.0215;
  const one = (s) => { const face = s * (WALL.z - 0.0002), at = (g, x, y, out) => plain(g.translate(x, y, face - s * out));
    return [at(new THREE.ExtrudeGeometry(oval, { depth: 0.0026, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -0.0013), cx, cy, 0.0022),
      at(rbox(0.030, 0.0085, 0.0016, null, { r: 0.0008, seg: 1 }).geometry.clone(), cx, cy, 0.0046), ...[a, b].map(([x, y]) => at(rbox(0.0042, cy - y - 0.004, 0.0024, null, { r: 0.0008, seg: 1 }).geometry.clone(), x + 0.0015, (cy + y) / 2, 0.0018)),
      ...[-1, 1].map((k) => at(new THREE.CylinderGeometry(0.0022, 0.0022, 0.004, 10).rotateX(Math.PI / 2), cx + k * 0.0205, cy, 0.0042))]; };
  return mergeGeometries([...one(-1), ...one(1)]);
}
/** origin on the joint's axis, shut */
export function lidRails() {
  const light = [], dark = [];
  for (const s of [-1, 1]) {
    const z = s * (WALL.z - 0.0070); light.push(rbox(0.112, 0.024, 0.0050, null, { r: 0.0022 }).geometry.clone().translate(0.030, 0.0030, z), new THREE.CylinderGeometry(0.0068, 0.0068, 0.0130, 18).rotateX(Math.PI / 2).translate(0, 0, z - s * 0.0055));
    dark.push(new THREE.BoxGeometry(0.030, 0.0050, 0.0008).translate(0.040, 0.0030, z - s * 0.0027), ...[-0.018, 0.076].map((x) => new THREE.CylinderGeometry(0.0030, 0.0030, 0.0014, 12).rotateX(Math.PI / 2).translate(x, 0.0050, z - s * 0.0030)));
    const n = 9, coil = new THREE.CatmullRomCurve3(Array.from({ length: n * 8 + 1 }, (_, i) => { const a = i / 8 * Math.PI * 2; return V3(0.010 + i / (n * 8) * 0.026, 0.0030 + 0.0030 * Math.sin(a) - 0.004, z - s * 0.0070 + 0.0030 * Math.cos(a)); })); dark.push(new THREE.TubeGeometry(coil, n * 8, 0.0006, 4));
  }
  return { light: mergeGeometries(light.map(plain)), dark: mergeGeometries(dark.map(plain)) };
}

/**
 * What the walls show, as one picture: the guides in the side walls (a dark slot, its lower edge catching light), the staggered drop-shaped air holes along the top of front and rear wall. Its ground is
 * the frame's own colour, so that its edges cannot be seen.
 */
export function wallPicture() {
  const W = 1024, SH = 224, HH = 56, X = 0.216, Y0 = -0.042, Y1 = 0.054, Z = 0.316, HY = 0.0375, c = document.createElement('canvas'); c.width = W; c.height = SH + HH; const g = c.getContext('2d'); g.fillStyle = '#eae0cd'; g.fillRect(0, 0, W, SH + HH);
  const px = (x) => (x + X) / (2 * X) * W, py = (y) => (Y1 - y) / (Y1 - Y0) * SH, mm = W / (2 * X) / 1000;
  const line = (dy) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const [x, y] = guideAt(i / 60); g[i ? 'lineTo' : 'moveTo'](px(x), py(y) + dy); } for (const [i, [x, y]] of HOOKED.entries()) { const [ax, ay] = guideAt(HOOK_AT[i] + 0.035); g.moveTo(px(ax), py(ay) + dy); g.quadraticCurveTo(px(x + 0.001), py(ay) + dy, px(x), py(y) + dy); } g.stroke(); };
  g.lineCap = g.lineJoin = 'round'; for (const [w, dy, col] of [[10.4, 0.9, '#f7f0e2'], [10.0, -0.5, '#bdb3a0'], [8.8, 0, '#443f37'], [5.4, 1.2, '#6d6558']]) { g.lineWidth = w * mm; g.strokeStyle = col; line(dy * mm); }
  const hx = (z) => (z + Z) / (2 * Z) * W, hm = W / (2 * Z) / 1000; for (let i = 0; i < 63; i++) { if (i === 22 || i === 29 || i === 34) continue; const z = (i - 31) * 0.0097, y = SH + HH / 2 + (i % 2 ? 1 : -1) * 3.0 * hm, r = 3.0 * hm; g.fillStyle = '#6f685d'; g.beginPath(); g.moveTo(hx(z), y + 2.0 * r); g.quadraticCurveTo(hx(z) - r * 1.05, y + r * 0.5, hx(z) - r, y - r * 0.2); g.arc(hx(z), y - r * 0.2, r, Math.PI, 0); g.quadraticCurveTo(hx(z) + r * 1.05, y + r * 0.5, hx(z), y + 2.0 * r); g.fill(); g.strokeStyle = '#f7f0e2'; g.lineWidth = 0.5 * hm; g.beginPath(); g.arc(hx(z), y + r * 0.4, r * 1.2, 0.35, Math.PI - 0.35); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const V = (y) => 1 - y / (SH + HH), quad = (P, u, v) => { const q = new THREE.PlaneGeometry(1, 1), p = q.attributes.position, w = q.attributes.uv; P.forEach((c3, i) => p.setXYZ(i, ...c3)); [[u[0], v[0]], [u[1], v[0]], [u[0], v[1]], [u[1], v[1]]].forEach(([a, b], i) => w.setXY(i, a, b)); q.computeVertexNormals(); return q; };      // corners: upper left, upper right, lower left, lower right as seen from within the shaft
  const eps = 0.0005, side = (s) => quad([[s * X, Y1, s * (WALL.z - eps)], [-s * X, Y1, s * (WALL.z - eps)], [s * X, Y0, s * (WALL.z - eps)], [-s * X, Y0, s * (WALL.z - eps)]], s > 0 ? [1, 0] : [0, 1], [V(0), V(SH)]);
  const hh = HH / hm / 1000 / 2, holes = (s) => quad([[s * (WALL.x - eps), HY + hh, s * -Z], [s * (WALL.x - eps), HY + hh, s * Z], [s * (WALL.x - eps), HY - hh, s * -Z], [s * (WALL.x - eps), HY - hh, s * Z]], [0, 1], [V(SH), V(SH + HH)]);
  const m = new THREE.Mesh(mergeGeometries([side(-1), side(1), holes(-1), holes(1)]), insideMat('hekiWalls', { map: t, roughness: 0.45 })); m.name = 'hekiGuides'; m.receiveShadow = true; return m;
}
