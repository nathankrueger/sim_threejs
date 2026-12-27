// The bow that opens the skylight, as on the real Midi Heki with a lever (the owner's pictures, 2026-12-26; 3078 shows arm and guides through the flyscreen): a round bar bent to a U lies under the pane, its
// middle on a big oval knob that stands out of a long leaf-shaped housing on the rear wall. Pressed in, the knob lets the bar drop under it; pulled on, its two pegs run forward in a guide in each side
// wall, and its arms, hinged to the lid, push the lid up.
// Here are its shapes; how it moves: heki-motion.js. Lengths in the skylight's own frame: x forward, y off the roof, z to the passenger's side.
import * as THREE from 'three';
import { mergeGeometries, rbox } from '../../core/geom.js';
import { toCreasedNormals } from '../../core/geomfast.js';
import { insideMat } from './fan-parts.js';
import { ARM_LENGTH as ARM, BAR, FREE, KNOB, POCKETS, WALL, guideAt, hookAt } from './heki-motion.js';

// ------------------------------------------------------------------ shapes
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), plain = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; };

/** The bar with its pegs, origin on the axis of its joints, lying flat toward the rear. After the picture from above: at the joint each arm swings outward in a short S under the lid's rail, where it is flattened
 *  to an eye round the pin; the pegs grow out of the arms in a soft curve just before a tight bend; the middle dips toward the wall over the knob. */
const EYE = WALL.z - 0.0140, half = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
export function barGeo() {
  const E = ARM + BAR.end, dip = BAR.mid - BAR.end, z = BAR.z, B = 0.014, s = EYE - z, side = [[0, z + s], [0.007, z + s], [0.014, z + s * 0.95], [0.023, z + s * 0.72], [0.032, z + s * 0.36], [0.041, z + s * 0.10], [0.052, z], [0.075, z], [0.130, z], [ARM - 0.030, z]];
  for (let a = 0; a <= 6; a++) { const w = a / 6 * Math.PI / 2; side.push([E - B + B * Math.sin(w), z - B + B * Math.cos(w)]); } side.push([E, z - 0.050], [E, 0.180], [E, 0.145]);
  for (const w of [0.120, 0.100, 0.080, 0.060, 0.040, 0.020, 0]) side.push([E + dip * (0.5 + 0.5 * Math.cos(Math.PI * w / 0.121)), w]);
  const path = new THREE.CatmullRomCurve3([...side, ...side.slice(0, -1).reverse().map(([u, w]) => [u, -w])].map(([u, w]) => V3(-u, 0, w)), false, 'centripetal'); path.arcLengthDivisions = 900;
  const NS = 216, NR = 24, pos = [], idx = [], P = V3(), T = V3();
  for (let i = 0; i <= NS; i++) {
    const t = i / NS; path.getPointAt(t, P); path.getTangentAt(t, T); const k = half(-P.x, 0.006, 0.040), rw = THREE.MathUtils.lerp(0.0039, BAR.r, k), rh = THREE.MathUtils.lerp(0.0080, BAR.h, k);      // flat toward the eye, round from the S on
    for (let j = 0; j <= NR; j++) { const a = j / NR * Math.PI * 2, c = Math.cos(a) * rw; pos.push(P.x - T.z * c, Math.sin(a) * rh, P.z + T.x * c); }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }      // facing outward: turned round, one saw the tube's inside, and at the corner the arm's bore as a disc (owner, 795; tests/inside.test.mjs)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  { const n = g.attributes.normal, v = V3(); for (let i = 0; i <= NS; i++) { const a = i * (NR + 1), b = a + NR; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
  const turned = (pts, n) => new THREE.LatheGeometry(pts.map(([q, y]) => new THREE.Vector2(q, y)), n);      // [radius, height], bottom to top
  const more = [-1, 1].flatMap((q) => [turned([[0, 0.0042], [0.0080, 0.0042], [0.0092, 0.0036], [0.0098, 0.0024], [0.0098, -0.0024], [0.0092, -0.0036], [0.0080, -0.0042], [0, -0.0042]].reverse(), 36).rotateX(Math.PI / 2).translate(0, 0, q * EYE), peg(q)]);
  return mergeGeometries([g, ...more].map(plain));
}

/** A peg on the arm's side (q: which arm): its foot lies on the arm's round surface and leaves it without an edge, then it narrows to the pin that runs in the guide */
function peg(q) {
  const NP = 32, NK = 12, pin = 0.0042, foot = 0.0081, up = 0.0085, skin = (y) => BAR.r * Math.sqrt(1 - (y / BAR.h) ** 2), pos = [], idx = [], end = WALL.z - BAR.z + 0.004;
  for (let k = 0; k <= NK + 1; k++) { const t = Math.min(1, k / NK), rad = pin + (foot - pin) * (1 - t) ** 2.4; for (let i = 0; i <= NP; i++) { const a = i / NP * Math.PI * 2, y = rad * Math.sin(a); pos.push(-ARM + rad * Math.cos(a), y, q * (BAR.z + (k > NK ? end : skin(y) - 0.0001 + up * t ** 2.4))); } }
  for (let k = 0; k <= NK; k++) for (let i = 0; i < NP; i++) { const a = k * (NP + 1) + i, b = a + NP + 1; idx.push(...(q > 0 ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = g.attributes.normal; for (let k = 0; k <= NK + 1; k++) { const a = k * (NP + 1), b = a + NP, v = V3(m.getX(a) + m.getX(b), m.getY(a) + m.getY(b), m.getZ(a) + m.getZ(b)).normalize(); for (const c of [a, b]) m.setXYZ(c, v.x, v.y, v.z); }
  for (let i = 0; i <= NP; i++) { const a = i / NP * Math.PI * 2, y = foot * Math.sin(a), z = skin(y); const v = V3(0, y / BAR.h ** 2, q * z / BAR.r ** 2).normalize(); m.setXYZ(i, v.x, v.y, v.z); }      // at its foot it has the arm's own direction: no line between the two
  return g;
}

/** A body on the rear wall over an ellipse: rings of [how far inside the knob's outline, how far off], the last one closed if `lid`; its axis along x */
const ovalAt = (inset, a) => [Math.sin(a) * (KNOB.h - inset), Math.cos(a) * (KNOB.w - inset)];
function oval(rings, lid = false) {
  const N = 96, pos = [], idx = []; for (const [inset, x] of rings) for (let i = 0; i <= N; i++) pos.push(x, ...ovalAt(inset, i / N * Math.PI * 2));
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < N; i++) { const a = k * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  if (lid) { const c = pos.length / 3, l = (rings.length - 1) * (N + 1); pos.push(rings.at(-1)[1], 0, 0); for (let i = 0; i < N; i++) idx.push(l + i, c, l + i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return toCreasedNormals(plain(g), 0.7);
}
/** On the rear wall in the middle, along the wall: a leaf-shaped housing, pointed at both ends, that rises to a round collar about the knob. */
export function housingGeo() {
  const NZ = 60, NA = 28, L = 0.066, U = 0.0245, pos = [], idx = [];
  for (let i = 0; i <= NZ; i++) {
    const u = -Math.cos(i / NZ * Math.PI), k = Math.max(1e-3, 1 - u * u), h = U * k ** 0.68, d = 0.0190 * k ** 0.60;      // closer together toward the points
    for (let j = 0; j <= NA; j++) { const a = (j / NA - 0.5) * Math.PI; pos.push(d * Math.cos(a) ** 0.72, h * Math.sin(a), u * L); }
  }
  for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaf.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); leaf.setIndex(idx); leaf.computeVertexNormals();
  const top = KNOB.out - KNOB.travel - 0.0008, collar = oval([[-0.0060, 0.0120], [-0.0040, 0.0166], [-0.0030, 0.0200], [-0.0026, top - 0.0008], [-0.0018, top], [-0.0010, top - 0.0004], [-0.0007, top - 0.0014], [-0.0007, 0.0120]]);
  return mergeGeometries([leaf, collar].map(plain)).translate(-WALL.x, KNOB.y, 0);
}
/** the knob, its axis level, its face toward +x at the origin: a rounded edge and fine level ribs for the thumb */
export function knobGeo() {
  const cap = oval([[0, -0.0260], [0, -0.0024], [0.0003, -0.0010], [0.0012, -0.0002], [0.0022, 0], [0.0030, -0.0010]], true), H = KNOB.h - 0.0030, W2 = KNOB.w - 0.0030;
  const ribs = Array.from({ length: 8 }, (_, i) => (i - 3.5) * 0.0034).map((y) => rbox(0.0016, 0.0018, 2 * W2 * Math.sqrt(1 - (y / H) ** 2), null, { r: 0.0007, seg: 1 }).geometry.clone().translate(-0.0010, y, 0));
  return mergeGeometries([cap, ...ribs].map(plain));
}
/** On each side wall over the hooks a small oval plate on two legs, which reach down to the hooks' ends and close them when the lid is shut by hand. */
export function wallPlates() {
  const [a, b] = POCKETS, cx = (a[0] + b[0]) / 2, w = (b[0] - a[0]) / 2 + 0.002, h = 0.0095, cy = 0.0385, oval = new THREE.Shape(); oval.moveTo(-w + h, -h); oval.lineTo(w - h, -h); oval.absarc(w - h, 0, h, -Math.PI / 2, Math.PI / 2, false); oval.lineTo(-w + h, h); oval.absarc(-w + h, 0, h, Math.PI / 2, 1.5 * Math.PI, false);
  const one = (s) => { const face = s * (WALL.z - 0.0002), at = (g, x, y, out) => plain(g.translate(x, y, face - s * out)), low = Math.max(a[1], b[1]);
    return [at(new THREE.ExtrudeGeometry(oval, { depth: 0.0026, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -0.0013), cx, cy, 0.0022),
      at(rbox(2 * w - 0.022, 0.0085, 0.0016, null, { r: 0.0008, seg: 1 }).geometry.clone(), cx, cy, 0.0046), at(new THREE.CylinderGeometry(0.0012, 0.0012, b[0] - a[0], 8).rotateZ(Math.PI / 2), cx, low + 0.0095, 0.0020),
      ...[a, b].flatMap(([x, y]) => [at(rbox(0.0050, cy - y - 0.004, 0.0026, null, { r: 0.0008, seg: 1 }).geometry.clone(), x + 0.0075, (cy + y) / 2, 0.0020), at(new THREE.CylinderGeometry(0.0022, 0.0022, 0.004, 10).rotateX(Math.PI / 2), x + 0.0075, cy, 0.0042)])]; };
  return mergeGeometries([...one(-1), ...one(1)]);
}
/** On the lid the rails the arms are hinged to: a flat plate, on it the pin through the arm's eye, with a round head, and a spring from the pin to a post; origin on the joint's axis, shut */
export function lidRails() {
  const light = [], dark = [], cyl = (r, l, x, y, z, n = 20) => new THREE.CylinderGeometry(r, r, l, n).rotateX(Math.PI / 2).translate(x, y, z);
  for (const s of [-1, 1]) {
    const z = s * (WALL.z - 0.0070), face = z - s * 0.0025, eye = s * EYE; light.push(rbox(0.112, 0.024, 0.0050, null, { r: 0.0022 }).geometry.clone().translate(0.030, 0.0030, z), cyl(0.0036, 0.0150, 0, 0, (face + eye) / 2), cyl(0.0022, 0.0080, 0.0520, 0, face - s * 0.0040, 14),
      new THREE.LatheGeometry([[0.0058, 0], [0.0058, 0.0008], [0.0050, 0.0016], [0.0030, 0.0021], [0, 0.0023]].map(([r, y]) => new THREE.Vector2(r, y)), 28).rotateX(-s * Math.PI / 2).translate(0, 0, eye - s * 0.0042));
    dark.push(...[-0.018, 0.076].map((x) => cyl(0.0030, 0.0014, x, 0.0050, face - s * 0.0005, 14)));
    const n = 10, x0 = 0.0150, x1 = 0.0450, zc = face - s * 0.0044, wire = [[0.0098, 0, zc], [x0 - 0.0020, 0, zc]]; for (let i = 0; i <= n * 10; i++) { const a = i / 10 * Math.PI * 2; wire.push([x0 + i / (n * 10) * (x1 - x0), 0.0034 * Math.sin(a), zc + 0.0034 * Math.cos(a)]); } wire.push([x1 + 0.0025, 0, zc], [0.0520, 0, zc]);
    dark.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire.map((p) => V3(...p))), n * 14, 0.0006, 5));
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
  const draw = (f, n, dy) => { for (let i = 0; i <= n; i++) { const [x, y] = f(i / n); g[i ? 'lineTo' : 'moveTo'](px(x), py(y) + dy); } }, line = (dy) => { g.beginPath(); draw(guideAt, 120, dy); for (const i of [0, 1]) draw((k) => hookAt(i, k), 24, dy); g.stroke(); };
  g.lineCap = g.lineJoin = 'round'; for (const [w, dy, col] of [[10.6, 0.9, '#f7f0e2'], [10.2, -0.5, '#bdb3a0'], [9.0, 0, '#6b6355'], [6.6, 1.1, '#9d937f']]) { g.lineWidth = w * mm; g.strokeStyle = col; line(dy * mm); }
  // the slot straight down goes through the wall, and so do the hooks' ends: dark
  const [, y0] = guideAt(0), dark = g.createLinearGradient(0, py(y0), 0, py(guideAt(FREE)[1])); dark.addColorStop(0, '#1d1b18'); dark.addColorStop(0.7, '#2a2722'); dark.addColorStop(1, 'rgba(60,55,47,0)'); g.strokeStyle = dark; g.lineWidth = 8.6 * mm; g.beginPath(); draw((k) => guideAt(k * FREE), 20, 0); g.stroke();
  for (const [x, y] of POCKETS) { g.fillStyle = '#1f1d19'; g.beginPath(); g.arc(px(x), py(y), 4.6 * mm, 0, Math.PI * 2); g.fill(); }
  const hx = (z) => (z + Z) / (2 * Z) * W, hm = W / (2 * Z) / 1000; for (let i = 0; i < 63; i++) { if (i === 22 || i === 29 || i === 34) continue; const z = (i - 31) * 0.0097, y = SH + HH / 2 + (i % 2 ? 1 : -1) * 3.0 * hm, r = 3.0 * hm; g.fillStyle = '#6f685d'; g.beginPath(); g.moveTo(hx(z), y + 2.0 * r); g.quadraticCurveTo(hx(z) - r * 1.05, y + r * 0.5, hx(z) - r, y - r * 0.2); g.arc(hx(z), y - r * 0.2, r, Math.PI, 0); g.quadraticCurveTo(hx(z) + r * 1.05, y + r * 0.5, hx(z), y + 2.0 * r); g.fill(); g.strokeStyle = '#f7f0e2'; g.lineWidth = 0.5 * hm; g.beginPath(); g.arc(hx(z), y + r * 0.4, r * 1.2, 0.35, Math.PI - 0.35); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const V = (y) => 1 - y / (SH + HH), quad = (P, u, v) => { const q = new THREE.PlaneGeometry(1, 1), p = q.attributes.position, w = q.attributes.uv; P.forEach((c3, i) => p.setXYZ(i, ...c3)); [[u[0], v[0]], [u[1], v[0]], [u[0], v[1]], [u[1], v[1]]].forEach(([a, b], i) => w.setXY(i, a, b)); q.computeVertexNormals(); return q; };      // corners: upper left, upper right, lower left, lower right as seen from within the shaft
  const eps = 0.0005, side = (s) => quad([[s * X, Y1, s * (WALL.z - eps)], [-s * X, Y1, s * (WALL.z - eps)], [s * X, Y0, s * (WALL.z - eps)], [-s * X, Y0, s * (WALL.z - eps)]], s > 0 ? [1, 0] : [0, 1], [V(0), V(SH)]);
  const hh = HH / hm / 1000 / 2, holes = (s) => quad([[s * (WALL.x - eps), HY + hh, s * -Z], [s * (WALL.x - eps), HY + hh, s * Z], [s * (WALL.x - eps), HY - hh, s * -Z], [s * (WALL.x - eps), HY - hh, s * Z]], [0, 1], [V(SH), V(SH + HH)]);
  const m = new THREE.Mesh(mergeGeometries([side(-1), side(1), holes(-1), holes(1)]), insideMat('hekiWalls', { map: t, roughness: 0.45 })); m.name = 'hekiGuides'; m.receiveShadow = true; return m;
}
