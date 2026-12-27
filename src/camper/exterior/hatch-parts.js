// Parts of the moulded compartment doors, from the photos of the open ones: 5662 (battery: white frame with a recessed
// ledge, screws, black rubber on the inner lip; door back with white rim, black seal and bare aluminium), 3128/3129
// (fridge vent: louvres pressed out of the bare sheet), 3063/3064 and 3058 (flat doors: white sheet, zinc cam latches); 6070, 2824 and 3060 (shut: paint,
// the pressed line inside the edge, hinges, latches).
import * as THREE from 'three';
import { roundedRectShape, mergeGeometries } from '../../core/geom.js';
import { mat } from '../../core/materials.js';
import { labelPlane } from './util.js';
import { pipe } from './plumbing-parts.js';
import { bareAluMat, boxMat } from './hatch-light.js';
import { skinMat, skinOf, toned, satin, bandV, pressV, creaseV, louvreV, LIP, PLAIN } from './hatch-skin.js';

/** Outline of a rounded rectangle: points with outward normals, counter-clockwise. step: extra points on the straight sides, at most so far apart. */
function outline(w, h, r, arc = 10, step = 0) {
  const P = [], C = [[w / 2 - r, h / 2 - r], [-w / 2 + r, h / 2 - r], [-w / 2 + r, -h / 2 + r], [w / 2 - r, -h / 2 + r]];
  C.forEach(([x, y], k) => { for (let i = 0; i <= arc; i++) { const a = (k + i / arc) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); P.push([x + c * r, y + s * r, c, s]); }
    if (step) { const a = P[P.length - 1], [nx, ny] = C[(k + 1) % 4], b = [nx + a[2] * r, ny + a[3] * r], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step); for (let i = 1; i < n; i++) P.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, a[2], a[3]]); } });
  return P;
}
/**
 * Moulding round a rounded rectangle. profile = [d, z, v] points, d outward from the rectangle's edge, listed from the
 * inside round the front to the outside (faces point to the left of the walking direction turned toward +z), v = place in the picture of
 * hatch-skin.js. Edges stay crisp; where two strips meet at less than `smooth` (radians) they are shaded as one round surface.
 */
export function ringSweep(w, h, r, profile, arc = 10, smooth = 0) {
  const O = outline(w, h, r, arc), n = O.length, pos = [], nor = [], uv = [], idx = [], S = [];
  for (let k = 0; k + 1 < profile.length; k++) { const [d0, z0] = profile[k], [d1, z1] = profile[k + 1], L = Math.hypot(d1 - d0, z1 - z0); if (L > 1e-7) S.push({ a: profile[k], b: profile[k + 1], n: [-(z1 - z0) / L, (d1 - d0) / L], L }); }
  const meet = (p, q) => { if (!p || !smooth || p.n[0] * q.n[0] + p.n[1] * q.n[1] < Math.cos(smooth)) return q.n; const x = p.n[0] * p.L + q.n[0] * q.L, y = p.n[1] * p.L + q.n[1] * q.L, l = Math.hypot(x, y); return [x / l, y / l]; };      // the wider strip counts for more, so that flat faces stay flat
  S.forEach((s, k) => {
    const n0 = meet(S[k - 1], s), n1 = meet(S[k + 1], s), b = pos.length / 3;
    for (const [x, y, c, q] of O) for (const [[d, z, v], [nd, nz]] of [[s.a, n0], [s.b, n1]]) { pos.push(x + c * d, y + q * d, z); nor.push(c * nd, q * nd, nz); uv.push(0.5, v ?? PLAIN); }
    for (let i = 0; i < n; i++) { const a = b + i * 2, e = b + ((i + 1) % n) * 2; idx.push(a, a + 1, e, e, a + 1, e + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
/** Round rubber bead of radius q, its centre d outside the rectangle's edge at height z. */
export const beadGeometry = (w, h, r, d, z, q) => ringSweep(w, h, r, Array.from({ length: 9 }, (_, i) => { const a = Math.PI - i / 8 * 2 * Math.PI; return [d + Math.cos(a) * q, z + Math.sin(a) * q]; }), 8, 1);
/** One half (s = -1 left, 1 right) of such a bead that stops short of the middle, `split` [top, bottom] away from it (5662). */
function openBead(w, h, r, d, z, q, s, [top, bot]) {
  const P = outline(w, h, r, 8).filter(([x]) => x * s > Math.min(top, bot)).map(([x, y, c, n]) => new THREE.Vector3(x + c * d, y + n * d, z)).sort((a, b) => b.y - a.y || (a.x - b.x) * s), T = P[0], B = P[P.length - 1];
  return pipe([new THREE.Vector3(s * top, T.y, z), ...P, new THREE.Vector3(s * bot, B.y, z)], q, 10);
}
/** Hand-smoothed strip of sealant round a part (3060, 3061, 5662): `band` wide and a millimetre high, its outer edge a hair uneven (twice as much read as a wavy joint in low light: 6070 shows an even line), a shade darker than the paint. */
export function sealantRing(w, h, r, { band = 0.0038, high = 0.0010, seed = 1, arc = 10 } = {}) {
  const O = outline(w, h, r, arc, 0.018), n = O.length, pos = [], nor = [], idx = []; let s = 0;
  O.forEach(([x, y, c, q], i) => { const p = O[(i + n - 1) % n]; s += i ? Math.hypot(x - p[0], y - p[1]) : 0; const k = 1 + 0.07 * Math.sin(s * 118 + seed) + 0.05 * Math.sin(s * 187 + seed * 2.7), out = band * k;
    for (const [d, z, nz] of [[-0.0004, high, 0.96], [out * 0.55, high * 0.72, 0.93], [out, -0.0003, 0.90]]) { const l = Math.sqrt(1 - nz * nz); pos.push(x + c * d, y + q * d, z); nor.push(c * l, q * l, nz); } });
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, e = ((i + 1) % n) * 3 + k; idx.push(a, a + 1, e, e, a + 1, e + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(toned(g), skinOf(0xc9c6bc)); m.name = 'sealantBead'; m.receiveShadow = true; m.userData.noCast = true; return m;
}

const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (name) o.name = name; return o; };
/** several shapes with place, direction and picture → one */
export const joined = (list) => mergeGeometries(list.map((q) => { const f = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(f.attributes)) if (!['position', 'normal', 'uv'].includes(k)) f.deleteAttribute(k); return f; }));

/** heights of the moulded kind, from the skin of the wall: the closed door's face, the crest of the frame's inner bead, the floor of the gap between them */
export const FACE = 0.0130, CREST = 0.0104, GAP = 0.0038, FLOOR = 0.0068;
const LIP_T = 0.0045, PEBBLE = 0.16;                                         // thickness of the frame's inner lip; one tile of the pebbled plate (its lumps are 3 to 5 mm across: 5662)
/**
 * White frame on the wall: a flat face `fw` wide, rounded off outside, with a fine groove along the opening (3129, 6070, 9458), sealant round it; behind the door a jamb down to a ledge the closed
 * door rests on, with black rubber on the ledge's inner lip; in two pieces (`split`) it is drawn over the lip's edge, which shows only between them (5662). Local z 0 = wall skin. front: always to be seen, inner: only with the door open. joint: where its ends meet, with a screw.
 */
export function mouldedFrame(w, h, r, { fw, ledge, joint = false, split = null, seed = 1, rubber = Math.min(0.0055, ledge * 0.60) }) {
  const front = [], inner = [], zL = -0.014, q = rubber, seat = split ? -ledge - 0.0003 : -ledge + q + 0.0012, zSeat = split ? zL - LIP_T * 0.45 : zL + q * 0.55, skin = skinMat();
  front.push(mesh(satin(joined([ringSweep(w, h, r, [...[[0, 0.0070], [0, 0.0088], [0.0012, CREST], [0.0040, CREST], [0.0056, CREST - 0.0004], [0.0072, CREST], [0.0092, CREST]].map(([d, z]) => [d, z, bandV(d)]), [0.0092, CREST], [fw - 0.0085, CREST - 0.0006], [fw - 0.0040, CREST - 0.0026], [fw - 0.0012, 0.0045], [fw, 0.0008], [fw, -0.0010]], 9, 0.75),
    ...(joint ? [toned(new THREE.BoxGeometry(0.0007, fw - 0.006, 0.0006).translate(0, -h / 2 - fw / 2 - 0.0005, 0.0106), creaseV(1))] : [])]), 0.2), skin, 'hatchFlange'), sealantRing(w + 2 * fw, h + 2 * fw, r + fw, { seed }));
  if (joint) front.push(mesh(new THREE.CylinderGeometry(0.0030, 0.0036, 0.0016, 10).rotateX(Math.PI / 2).translate(0.0085, -h / 2 - fw * 0.55, 0.0113), mat('steelGalv')));
  inner.push(mesh(satin(ringSweep(w, h, r, [[-ledge, zL - LIP_T], [-ledge, zL], [0, zL], [0, 0.0086]], 9)), skin, 'hatchJamb'));      // the lip's edge is a narrow white line inside the rubber (3129, 3058, 3063)
  inner.push(mesh(joined([ringSweep(w, h, r, [[-ledge, zL - 0.0085], [-ledge, zL - LIP_T]], 9), ...(split ? [-1, 1].map((s) => openBead(w, h, r, seat, zSeat, q, s, split)) : [beadGeometry(w, h, r, seat, zSeat, q)])]), mat('rubberBlack')));      // behind it dark, back to the box
  if (ledge > 0.0075) for (const [x, y] of [[-w * 0.22, h / 2], [w * 0.22, h / 2], [-w * 0.22, -h / 2], [w * 0.22, -h / 2], [-w / 2, h * 0.2], [w / 2, -h * 0.2]]) {   // screws through the jamb
    const s = mesh(new THREE.CylinderGeometry(0.0032, 0.0036, 0.0016, 12), mat('steelGalv')), sx = Math.abs(x) > w / 2 - 1e-6;
    if (sx) s.rotation.z = Math.PI / 2; s.position.set(sx ? x - Math.sign(x) * 0.0007 : x, sx ? y : y - Math.sign(y) * 0.0007, -0.007); inner.push(s);
  }
  return { front, inner };
}
/** The gap round a closed door: a shallow channel whose picture is one unbroken dark line, soft at both sides (2824, 3060). */
export const gapGeometry = (w, h, r) => ringSweep(w, h, r, [[-GAP - 0.0006, FACE - 0.0010], [-GAP + 0.0003, FACE - 0.0032], [-GAP + 0.0006, FLOOR], [-0.0006, FLOOR], [-0.0002, 0.0088], [0.0006, 0.0100]].map(([d, z]) => [d, z, bandV(d)]), 10);

/**
 * A column of louvres pressed out of the sheet: each a bulge that ends in an open lip, the slot under it dark, a soft shadow on the sheet below (6070, 2824). Seen from
 * outside; `back` gives the hollows of the bare inside (3129). lip = height of the first lip, p = from lip to lip, hood = height of a bulge, d = how far it stands out. z 0 = sheet.
 */
function louvreColumn({ x, lip, w, n, p, hood, d = 0.0045 }, back = false) {
  const E = back ? [0, 0.0025, 0.0060, 0.0105, 0.0160] : [0, 0.0030, 0.0085], F = back ? [0, 0.34, 0.78, 0.96, 1] : [0, 0.62, 1], us = [...E, ...E.map((e) => w - e).reverse()], fs = [...F, ...[...F].reverse()], nu = us.length, pos = [], uv = [], idx = [];
  const sh = Math.min(LEAD, p - hood), strips = [[[hood, 0, 0.42], [hood * 0.55, 0.62, 0.55], [hood * 0.22, 0.93, 0.74], [0, 1, LIP]], [[0, 1, LIP + 0.004], [0, 0, 0.96]], [[0, 0, 0], [-sh, 0, 0.30]], [[-sh, 0, 0.30], [hood - p, 0, 0.42]]];
  for (let i = 0; i < n; i++) strips.forEach((rows, q) => { if (q === 3 && (i === n - 1 || p - hood - sh < 1e-5)) return; const b = pos.length / 3;
    for (const [dy, z, t] of rows) us.forEach((u, k) => { pos.push(x - w / 2 + u, lip - i * p + dy, d * z * fs[k]); uv.push(0.5, louvreV(fs[k] > 0 ? t : 0.6)); });
    for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k + 1 < nu; k++) { const a = b + j * nu + k, c = a + nu; idx.push(a, c, a + 1, a + 1, c, c + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const LEAD = 0.0055, columnHole = (c) => { const t = c.lip + c.hood, b = c.lip - (c.n - 1) * c.p - Math.min(LEAD, c.p - c.hood); return holePath(c.x, (t + b) / 2, c.w, t - b); };
const flip = (g) => { const i = g.index; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k + 1); i.setX(k + 1, i.getX(k + 2)); i.setX(k + 2, a); } const n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k)); return g; };
const holePath = (x, y, w, h) => new THREE.Path([new THREE.Vector2(x - w / 2, y - h / 2), new THREE.Vector2(x - w / 2, y + h / 2), new THREE.Vector2(x + w / 2, y + h / 2), new THREE.Vector2(x + w / 2, y - h / 2)]);

const RIM = 0.0215, Z1 = 0.012, Z0 = -0.012;                                 // the frame of the door from outside, front and back of the door
export const SHEET = Z1 - 0.0011;                                            // the panel inside it
/**
 * Front of a door: a frame of drawn aluminium, the sheet a millimetre lower inside it (the line 2 cm inside the edge in 3060, 6070 and 2824), louvres pressed out of the
 * sheet. W × H = outside size, z 0 = middle of its thickness, zB = where its edge ends behind. cols: [{ x, lip, w, n, p, hood }].
 */
export function doorFront(W, H, r, cols = [], zB = Z0 + 0.002) {
  const e = RIM + 0.0055, s = roundedRectShape(W - 2 * e, H - 2 * e, Math.max(0.006, r - e)), M = -RIM + 0.0004, line = (d, z) => [d, z, pressV(d - M)], edge = (d, z) => [d, z, bandV(d - GAP)]; for (const c of cols) s.holes.push(columnHole(c));
  return mesh(joined([ringSweep(W, H, r, [line(-e, SHEET), line(-RIM - 0.0022, SHEET), line(-RIM - 0.0004, SHEET), line(-RIM + 0.0008, SHEET + 0.0004), line(-RIM + 0.0036, Z1), line(-RIM + 0.0066, Z1), [-RIM + 0.0066, Z1], [-0.0095, Z1], edge(-0.0095, Z1), edge(-0.0032, Z1), edge(-0.0011, Z1 - 0.0007), edge(0, Z1 - 0.0028), edge(0, zB)], 9, 0.75),
    toned(new THREE.ShapeGeometry(s, 9).translate(0, 0, SHEET)), ...cols.map((c) => louvreColumn(c).translate(0, 0, SHEET))]), skinMat());
}
/** Back of a louvred door: white rim, black bulb seal, the bare sheet with its deep hollows, a small dark hole at each end of every slot (3129, 5662). plate: [y0, y1] pebbled white sheet across it (5662). */
export function stampedBack(W, H, r, cols, { plate = null, plateMat = null } = {}) {
  const rim = 0.0155, ri = Math.max(0.006, r - rim), zp = SHEET - 0.0009, out = [];
  out.push(mesh(satin(toned(ringSweep(W, H, r, [[0, Z0 + 0.002], [-0.002, Z0], [-rim, Z0], [-rim, zp]], 9))), skinMat()));
  const s = roundedRectShape(W - 2 * rim + 0.002, H - 2 * rim + 0.002, ri); const deep = cols.map((c) => ({ ...c, d: 0.0043 }));      // never deeper than they stand out on the other side of the sheet
  for (const c of deep) s.holes.push(columnHole(c));
  const bare = joined([flip(new THREE.ShapeGeometry(s, 9)).translate(0, 0, zp), ...deep.map((c) => flip(louvreColumn(c, true)).translate(0, 0, zp))]);
  { const p = bare.attributes.position, uv = bare.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.4, p.getY(i) / 0.4); }
  out.push(mesh(bare, boxMat(bareAluMat())));
  const holes = cols.flatMap((c) => Array.from({ length: c.n }, (_, i) => [-1, 1].map((k) => new THREE.CircleGeometry(0.0011, 8).rotateY(Math.PI).scale(1.3, 0.8, 1).translate(c.x + k * (c.w / 2 - 0.0032), c.lip - i * c.p + 0.0012, zp - 0.0003))).flat());
  out.push(mesh(joined([beadGeometry(W - 2 * rim, H - 2 * rim, ri, -0.0062, Z0 + 0.0036, 0.0058), ringSweep(W - 2 * rim, H - 2 * rim, ri, [[0, Z0 + 0.001], [-0.0125, Z0 + 0.004], [-0.0125, zp - 0.001]], 9), ...holes]), mat('rubberBlack')));      // hollow bulb seal
  if (plate) { const q = 2 * (W / 2 - rim), g = new THREE.BoxGeometry(q, plate[1] - plate[0], 0.003).translate(0, (plate[0] + plate[1]) / 2, Z0 + 0.0022), u = g.attributes.uv, P = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, P.getX(i) / PEBBLE, P.getY(i) / PEBBLE); out.push(mesh(g, plateMat)); }
  out.push(mesh(joined([-1, 1].map((s) => new THREE.CylinderGeometry(0.0021, 0.0026, 0.0014, 10).rotateX(-Math.PI / 2).translate(s * 0.012, H / 2 - rim * 0.5, Z0 - 0.0005))), mat('steelGalv')));   // rivets at the joint of the frame
  return out;
}
/** Hinge along one edge of a door: a white drawn strip round the pin, covering the gap and the groove in the frame beside it (2824, 6070): with the groove half covered its line broke into dashes. Lies along x, pin at the origin, leaf toward -y (into the door), whose face is `up` above the pin. */
export function hingeStrip(len, up) {
  return mesh(joined([toned(new THREE.CylinderGeometry(0.0078, 0.0078, len, 16, 1).rotateZ(Math.PI / 2)), toned(new THREE.BoxGeometry(len, 0.0075, 0.0012).translate(0, -0.0088, up + 0.0004)), ...[-1, 1].map((s) => toned(new THREE.CircleGeometry(0.0028, 8).rotateY(s * Math.PI / 2).translate(s * (len / 2 + 0.0002), 0, 0), creaseV(1)))]), skinMat(), 'hatchHinge');
}

/** Back of a flat door: white trim round the edge, plain or pebbled sheet inside it (3064, 3058). z = back face of the slab. */
export function flatBack(W, H, r, z, sheetMat) {
  const t = 0.02, out = [];
  out.push(mesh(satin(toned(ringSweep(W, H, r, [[-t, z + 0.002], [-t, z - 0.0012], [-t + 0.0012, z - 0.0022], [-0.0035, z - 0.0022], [-0.0012, z - 0.0012], [0, z + 0.002]].reverse(), 9))), skinMat()));
  const g = new THREE.ShapeGeometry(roundedRectShape(W - 2 * t + 0.002, H - 2 * t + 0.002, Math.max(0.006, r - t)), 9); flip(g); g.translate(0, 0, z - 0.0006);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.12, uv.getY(i) / 0.12);
  out.push(mesh(sheetMat === skinMat() ? satin(toned(g)) : g, sheetMat)); return out;
}

/** Lettering raised out of a moulding or pressed out of sheet, without colour of its own: a light upper and a dark lower edge (3061, 3060). */
export function pressedText(t, w, h) {      // w × h: the capitals themselves
  const px = 7000, m = 0.0060, e = 0.0015, o = labelPlane(w + 2 * m, h + 2 * m, (g) => { const X = w * px, Y = h * px, d0 = Math.max(1.2, Y * 0.055); g.font = `600 ${Y / 0.72}px Arial, "Helvetica Neue", Helvetica, sans-serif`; const k = X / g.measureText(t).width, at = (d) => { g.setTransform(k, 0, 0, 1, m * px + d * 0.5, m * px + Y + d); g.fillText(t, 0, 0); };
    for (const [d, c] of [[-d0, 'rgba(255,255,255,0.62)'], [d0, 'rgba(30,32,34,0.55)']]) { g.fillStyle = c; at(d); } g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,0.92)'; at(0); }, { pxPerM: px });
  const W = w + 2 * m, H = h + 2 * m, uv = o.geometry.attributes.uv, p = o.geometry.attributes.position; for (let i = 0; i < 4; i++) { const x = Math.sign(p.getX(i)) * (w / 2 + e), y = Math.sign(p.getY(i)) * (h / 2 + e); p.setXY(i, x, y); uv.setXY(i, x / W + 0.5, y / H + 0.5); }      // the clear margin of the picture stays outside the shape: labels share one picture, and its small copies would show the neighbour's edge
  return o;
}

let _steel = null;
/** Steel of the locks: polished, but dull enough not to mirror the forest in green and gold (3060, 6070). */
export const lockSteel = () => (_steel ||= Object.assign(new THREE.MeshStandardMaterial({ color: 0xb2b4b6, roughness: 0.30, metalness: 0.55 }), { name: 'lockSteel' }));
/**
 * Keyed cam latch. Outside: a steel barrel on a flat rounded field, with a key slot or (tee) a flat bar across it, turned by `turn` from upright (2824, 3060). Inside: nut, washer
 * and the cam on its screw (3058, 3064), pointing down or, `level`, to the viewer's left. zf / zb = faces of the door there.
 */
export function camLatch(zf, zb, { pad = true, tee = false, turn = 0, level = false } = {}) {
  const front = new THREE.Group(), back = new THREE.Group(), zinc = mat('steelGalv'), steel = lockSteel();
  if (pad) { const w = 0.0400, h = 0.0420, r = 0.0130; front.add(mesh(joined([ringSweep(w, h, r, [[-0.0030, zf + 0.0012], [-0.0008, zf + 0.0009, creaseV(0)], [0, zf - 0.0002, creaseV(1)]], 5), toned(new THREE.ShapeGeometry(roundedRectShape(w - 0.006, h - 0.006, r - 0.003), 5).translate(0, 0, zf + 0.0012))]), skinMat())); }
  const zq = zf + (pad ? 0.0012 : 0);
  front.add(mesh(new THREE.LatheGeometry([[0.0122, 0], [0.0122, 0.0032], [0.0112, 0.0050], [0.0088, 0.0058], [0.0080, 0.0048], [0, 0.0048]].map((p) => new THREE.Vector2(...p)), 22).rotateX(Math.PI / 2).translate(0, 0, zq), steel));
  if (tee) { const s = new THREE.Shape([[-0.0215, -0.0026], [-0.0205, -0.0034], [-0.0070, -0.0024], [0.0070, -0.0024], [0.0205, -0.0034], [0.0215, -0.0026], [0.0215, 0.0026], [0.0205, 0.0034], [0.0070, 0.0024], [-0.0070, 0.0024], [-0.0205, 0.0034], [-0.0215, 0.0026]].map((p) => new THREE.Vector2(...p)));      // thicker toward its ends
    front.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0070, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0006, bevelSegments: 1 }).rotateZ(Math.PI / 2 + turn).translate(0, 0, zq + 0.0055), steel)); }
  else front.add(mesh(new THREE.BoxGeometry(0.0016, 0.0076, 0.0006).translate(0, 0, zq + 0.0050), mat('plasticBlack')));
  back.add(mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.0012, 22).rotateX(Math.PI / 2).translate(0, 0, zb - 0.0006), zinc));
  back.add(mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.0042, 6).rotateX(Math.PI / 2).translate(0, 0, zb - 0.0033), zinc));
  back.add(mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0045, 18).rotateX(Math.PI / 2).translate(0, 0, zb - 0.0072), zinc));
  const s = new THREE.Shape(); s.absarc(0, 0, 0.0082, 0, Math.PI, false); s.lineTo(-0.0068, -0.030); s.absarc(0, -0.034, 0.0068, Math.PI, Math.PI * 2, false); s.closePath();
  const cam = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0022, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, zb - 0.0112), zinc); if (level) cam.rotation.z = -Math.PI / 2; back.add(cam);      // one only sees it unlocked: a quarter turn away from the edge it holds
  back.add(mesh(new THREE.CylinderGeometry(0.0048, 0.0052, 0.0028, 6).rotateX(Math.PI / 2).translate(0, 0, zb - 0.0126), steel));
  return { front, back };
}

/** Inside of a box seen from the opening (+z): four walls and a back, uv in metres. x0…y1 in the opening frame, from z0 back to z1. `notch` { x, y, z }: something of the room behind reaches into its far upper corner at x0: there the walls step back to x, y, z. */
export function boxInside(x0, x1, y0, y1, z0, z1, notch = null) {
  const pos = [], nor = [], uv = [], idx = [], quad = (p, n, f) => { const b = pos.length / 3; for (const q of p) { pos.push(...q); nor.push(...n); uv.push(...f(q)); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const n = notch || { x: x0, y: y1, z: z1 }, B = (a, b, c, d, z) => quad([[a, c, z], [b, c, z], [b, d, z], [a, d, z]], [0, 0, 1], (q) => [q[0], q[1]]), U = (a, b, c, d, y) => quad([[a, y, c], [b, y, c], [b, y, d], [a, y, d]], [0, -1, 0], (q) => [q[0] + 0.62, q[2] + 0.43]), S = (a, b, c, d, x) => quad([[x, c, b], [x, c, a], [x, d, a], [x, d, b]], [1, 0, 0], (q) => [q[2] + 0.11, q[1] + 0.71]);
  if (notch) { B(x0, x1, y0, n.y, z1); B(n.x, x1, n.y, y1, z1); B(x0, n.x, n.y, y1, n.z); U(n.x, x1, z1, z0, y1); U(x0, n.x, n.z, z0, y1); U(x0, n.x, z1, n.z, n.y); S(z1, z0, y0, n.y, x0); S(n.z, z0, n.y, y1, x0); S(z1, n.z, n.y, y1, n.x); }
  else quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], (q) => [q[0], q[1]]);
  quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, 1, 0], (q) => [q[0] + 0.31, q[2] + 0.17]);
  if (!notch) quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, -1, 0], (q) => [q[0] + 0.62, q[2] + 0.43]);
  if (!notch) quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [1, 0, 0], (q) => [q[2] + 0.11, q[1] + 0.71]);
  quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [-1, 0, 0], (q) => [q[2] + 0.53, q[1] + 0.29]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
/** The wall seen round a box narrower than its opening: up to four strips at depth z. */
export function throatFace(ow, oh, x0, x1, y0, y1, z) {
  const X0 = -ow / 2, X1 = ow / 2, Y0 = -oh / 2, Y1 = oh / 2, a = Math.max(X0, x0), b = Math.min(X1, x1), c = Math.max(Y0, y0), d = Math.min(Y1, y1), pos = [], uv = [], nor = [], idx = [];
  for (const [p, q, s, t] of [[X0, a, Y0, Y1], [b, X1, Y0, Y1], [a, b, Y0, c], [a, b, d, Y1]]) if (q - p > 1e-4 && t - s > 1e-4) { const k = pos.length / 3; for (const [x, y] of [[p, s], [q, s], [q, t], [p, t]]) { pos.push(x, y, z); uv.push(x, y); nor.push(0, 0, 1); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
