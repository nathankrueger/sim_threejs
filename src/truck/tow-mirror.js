// PowerScope tow mirrors (6271, 9575, 7811, 9458, 2772, 5490, 7875). Two brackets leave a foot on the door's black sail. Each one is a
// chunky angular sleeve with an inset cover plate, and a slimmer tube slides out of it; the tubes end in collars moulded into the head,
// so head, collars and tubes travel as one piece (`tele`) and the tubes always reach back into the sleeves. Everything folds about one
// pin (`fold`). The passenger's mirror stands swept back by `rest`: in every photo of it (6271, 2772, 7811, 9458, 5490) it faces the driver
// that way, the driver's own stands straight (9575, 7875).
// Right-side convention: +x forward, +y up, +z outboard; origin on the door sail. Glass faces rearward (−x).
import * as THREE from 'three';
import { TM, outdoors } from './mats.js';
import { D } from './dims.js';
import { fillet } from './sculpt.js';

export const TRAVEL = 0.088;                                   // how far the head telescopes: a few cm of tube show when in (7875), about 12 cm when out (6271, 9575)
const PIN = 0.045, SLEEVE = 0.095, INNER = 0.161;              // fold frame: pin's distance from the sail, sleeve end, head's inner face when in
const ARM_Y = [0.055, -0.0665], HEAD_Y = 0.0695;               // tube axes and the head's middle, from the door's belt line up (9575, camera at mirror height)
const HW = 0.124, HT = 0.150, SPLIT = 0.0495, TILT = 0.045;    // head: half width, half height, seam under the glossy cap, rising a little outboard

// `outdoors`: the brackets reach into the cab's light zone, and would show its light on one half
let _matte = null, _bezel = null;
const matte = () => (_matte ||= outdoors(new THREE.MeshStandardMaterial({ name: 'mirrorPlastic', color: 0x262523, roughness: 0.62 })));
const bezel = () => (_bezel ||= outdoors(new THREE.MeshStandardMaterial({ name: 'mirrorBezel', color: 0x101112, roughness: 0.6 })));

// ---- the head's outline seen from the front, [z, y, corner radius], and the same outline with every edge pulled in by its own amount. The corners keep at least 55 % of their
// radius all the way to the front face (6271, 2772: soft like a pillow; sharper ones met in mitres, and the glossy cap mirrored a picture frame)
const CORNERS = [[-HW, -HT, 0.034], [HW, -HT, 0.050], [HW, 0.064, 0.036], [0.040, HT, 0.036], [-HW, HT, 0.022]];   // big chamfer on the upper outer corner
function outline(d, n = 7) {
  const N = CORNERS.length, D5 = typeof d === 'number' ? [d, d, d, d, d] : d, lines = CORNERS.map(([z, y], i) => { const [z1, y1] = CORNERS[(i + 1) % N], l = Math.hypot(z1 - z, y1 - y), nz = -(y1 - y) / l, ny = (z1 - z) / l; return [nz, ny, nz * z + ny * y + D5[i]]; });   // inward normal · p = c; edges: bottom, outer, chamfer, top, inner
  const out = [];
  for (let i = 0; i < N; i++) {
    const [a, b, c] = lines[(i + N - 1) % N], [e, f, g] = lines[i], w = a * f - b * e, P = [(c * f - b * g) / w, (a * g - c * e) / w];
    const r = CORNERS[i][2] - Math.min((D5[i] + D5[(i + N - 1) % N]) * 0.4, CORNERS[i][2] * 0.45), cs = a * e + b * f, ang = Math.acos(cs), C = [P[0] + (a + e) * r / (1 + cs), P[1] + (b + f) * r / (1 + cs)];
    const a0 = Math.atan2(-b, -a); for (let k = 0; k <= n; k++) { const t = a0 + ang * k / n; out.push([C[0] + r * Math.cos(t), C[1] + r * Math.sin(t)]); }
  }
  return out;
}
/** Skin through rings of equal point count: [x, outline]. `close` caps the last ring. */
function skin(rings, close = false) {
  const n = rings[0][1].length, pos = [], idx = [];
  for (const [x, o] of rings) for (const [z, y] of o) pos.push(x, y, z);
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, e = b + n; idx.push(a, c, b, b, c, e); }
  if (close) { const [x, o] = rings.at(-1), m = pos.length / 3, base = (rings.length - 1) * n; pos.push(x, o.reduce((s, p) => s + p[1], 0) / n, o.reduce((s, p) => s + p[0], 0) / n); for (let i = 0; i < n; i++) idx.push(base + i, m, base + (i + 1) % n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal; let s = 0; for (let i = 0; i < n; i++) s += P.getY(i) * N.getY(i) + P.getZ(i) * N.getZ(i);
  if (s < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
/** Cut a mesh along the slanted plane y = h + k·z into [below, above], keeping its smooth normals. */
function splitAt(g, h, tilt) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, sides = [[], []], f = (p) => p[1] - h - tilt * p[2];
  const v = (i) => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)], cut = (a, b) => { const t = f(a) / (f(a) - f(b)); return a.map((q, k) => q + (b[k] - q) * t); };
  for (let i = 0; i < I.length; i += 3) {
    const t = [v(I[i]), v(I[i + 1]), v(I[i + 2])];
    [0, 1].forEach((s) => { const poly = []; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], fa = f(a), fb = f(b); if (s ? fa >= 0 : fa <= 0) poly.push(a); if (fa * fb < 0) poly.push(cut(a, b)); } for (let k = 1; k + 1 < poly.length; k++) sides[s].push(poly[0], poly[k], poly[k + 1]); });
  }
  return sides.map((s) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(s.flatMap((p) => p.slice(0, 3)), 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(s.flatMap((p) => p.slice(3)), 3)); return q; });
}
// front of the head, station by station: [x, how far bottom, outer, chamfer, top and inner edge have pulled in]. A ring of 3 cm behind a faint crease, a
// broad soft corner outboard and below, a fairly crisp one inboard, where the side leans in toward the front (6271, 7811)
const FRONT = [[-0.070, 0.0070, 0.0085, 0.0070, 0.0070, 0.0070], [-0.0685, 0.0030, 0.0040, 0.0030, 0.0030, 0.0030], [-0.0655, 0.0008, 0.0012, 0.0008, 0.0008, 0.0008], [-0.060, 0, 0, 0, 0, 0], [-0.044, 0, 0, 0, 0, 0.0004], [-0.042, 0.0006, 0.0014, 0.0008, 0.0006, 0.0012], [-0.005, 0.0012, 0.0024, 0.0016, 0.0012, 0.0062], [0.020, 0.0026, 0.0045, 0.0034, 0.0024, 0.0098],
  [0.038, 0.0055, 0.0078, 0.0066, 0.0046, 0.0120], [0.052, 0.0102, 0.0132, 0.0110, 0.0080, 0.0138], [0.063, 0.0162, 0.0202, 0.0168, 0.0124, 0.0154], [0.072, 0.0240, 0.0290, 0.0242, 0.0182, 0.0174], [0.079, 0.0335, 0.0396, 0.0332, 0.0256, 0.0206], [0.0835, 0.0440, 0.0510, 0.0430, 0.0340, 0.0250], [0.0862, 0.0560, 0.0630, 0.0540, 0.0440, 0.0318], [0.0875, 0.0690, 0.0770, 0.0670, 0.0560, 0.0420], [0.0882, 0.0830, 0.0920, 0.0810, 0.0700, 0.0560]];
const BACK = [[-0.070, 0.0070, 0.0085, 0.0070, 0.0070, 0.0070], [-0.0702, 0.0125], [-0.0690, 0.0165], [-0.0660, 0.0185], [-0.0200, 0.0200]];
const ringOf = ([x, ...d]) => [x, outline(d.length > 1 ? d : d[0])];

const LAMP = [-0.0405, 0.046];                                  // turn lamp: from just ahead of the crease on the side, round the corner, to this z on the front face (6271, 7811, 9575)
const LAMPPATH = (() => {                                      // points of the head's outer front edge with outward normals and the distance along it
  const raw = FRONT.map(([x, , d]) => new THREE.Vector3(x, 0, HW - d)), c = new THREE.CatmullRomCurve3(raw.slice(4)), all = c.getSpacedPoints(260).filter((p) => p.x >= LAMP[0] && p.z >= LAMP[1]);
  let l = 0; return all.map((p, i) => { const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)], w = Math.hypot(b.x - a.x, b.z - a.z); if (i) l += p.distanceTo(all[i - 1]); return { x: p.x, z: p.z, nx: -(b.z - a.z) / w, nz: (b.x - a.x) / w, l }; });
})();
const LAMPLEN = LAMPPATH.at(-1).l;
/** Bands wrapped round the head's outer front edge. bands: polylines of [height y, how far proud], each smooth in itself, crisp against the next;
 *  a, b: ends as distances along the path; end: radius by which the band's height rounds off at both ends (about its own middle). */
function wrap(bands, { a = 0, b = LAMPLEN, end = 0, step = 0.006 } = {}) {
  const at = (l) => { let i = LAMPPATH.findIndex((p) => p.l >= l - 1e-9); if (i < 1) i = 1; const p = LAMPPATH[i - 1], q = LAMPPATH[i], t = Math.min(1, Math.max(0, (l - p.l) / (q.l - p.l))), m = (k) => p[k] + (q[k] - p[k]) * t; return [m('x'), m('z'), m('nx'), m('nz')]; };
  const n = Math.max(2, Math.round((b - a) / step)), L = []; for (let i = 0; i <= n; i++) L.push(a + (b - a) * i / n); if (end) for (const f of [0, 0.03, 0.12, 0.30, 0.55]) L.push(a + end * f, b - end * f);
  L.sort((p, q) => p - q); const S = L.filter((l, i) => !i || l - L[i - 1] > 1e-5), ys = bands.flat().map((p) => p[0]), y0 = Math.min(...ys), y1 = Math.max(...ys), mid = (y0 + y1) / 2, H = (y1 - y0) / 2, pos = [], idx = [];
  const lim = S.map((l) => { const e = Math.min(l - a, b - l); return e >= end ? H : H - end + Math.sqrt(Math.max(0, end * end - (end - e) ** 2)); });
  for (const B of bands) { const o = pos.length / 3, m = B.length; S.forEach((l, i) => { const [x, z, nx, nz] = at(l), h = lim[i]; for (const [y, d] of B) pos.push(x + nx * d, mid + Math.max(-h, Math.min(h, y - mid)), z + nz * d); if (i) for (let k = 0; k + 1 < m; k++) { const p = o + (i - 1) * m + k; idx.push(p, p + 1, p + m, p + 1, p + m + 1, p + m); } }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal; let s = 0; for (let i = 0; i < P.count; i++) s += (P.getX(i) + 0.02) * N.getX(i) + (P.getZ(i) - 0.02) * N.getZ(i);
  if (s < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
/** Body lofted along z through polygon sections [z, [[x, y, corner radius], …]] with equal corner counts: flat sides, small round edges, closed ends. */
function prism(secs, seg = 3) {
  const R = secs.map(([z, P]) => fillet(P.map(([x, y]) => [x, y]), P.map((q) => q[2] ?? 0.003), seg).map(([x, y]) => [x, y, z])), n = R[0].length, pos = R.flat(2), idx = [];
  for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  for (const [j, f] of [[0, 0], [R.length - 1, 1]]) { const c = pos.length / 3; pos.push(...R[j].reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n, p[2]], [0, 0, 0])); for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; if (f) idx.push(c, a, b); else idx.push(c, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Rounded bar along z: [z, half depth (x), half height (y), corner radius] stations, ends closed. */
function bar(st, y = 0, x = 0) {
  const ring = ([z, a, b, r]) => { const o = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 4; k++) { const t = (a0 + k / 4) * Math.PI / 2; o.push([x + sx * (a - r) + r * Math.cos(t), y + sy * (b - r) + r * Math.sin(t), z]); } return o; };
  const R = st.map(ring), n = R[0].length, pos = R.flat(2), idx = [];
  for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  for (const [j, f] of [[0, 0], [R.length - 1, 1]]) for (let i = 1; i + 1 < n; i++) { const a = j * n; if (f) idx.push(a, a + i, a + i + 1); else idx.push(a, a + i + 1, a + i); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildTowMirror(key) {
  const add = (parent, geo, m, name, shadow = true) => { const q = new THREE.Mesh(geo, m); q.name = name; q.castShadow = shadow; q.receiveShadow = true; parent.add(q); return q; };
  const left = key === 'fl', mount = new THREE.Group(), P = matte(), yaw = left ? -0.108 : -0.010, rest = left ? 0 : 0.47, toe = left ? -0.27 : -0.44;      // head against the arms; arms swept back; where the glass has to point for the driver

  // foot: one moulding on the sail that carries both arms, lying in the leaned plane of the door frame
  const foot = add(mount, bar([[-0.020, 0.054, 0.112, 0.020], [0.012, 0.053, 0.110, 0.020], [0.022, 0.050, 0.106, 0.019], [0.028, 0.045, 0.100, 0.017], [0.0305, 0.038, 0.092, 0.014]]), P, 'mirrorFoot');
  foot.position.y = (ARM_Y[0] + ARM_Y[1]) / 2 - 0.004; foot.rotation.x = -D.tumble;

  const fold = new THREE.Group(); fold.position.z = PIN; fold.rotation.y = -rest; mount.add(fold);
  const tele = new THREE.Group(); fold.add(tele);
  // bracket: flat top and front, undercut below, deeper toward the door; its outer part is a separate cover with a slanted end, let in flush front and back (6271, 9575, 5490)
  const bracket = (y, z, top, face, bot, d) => [z, [[d * 0.62, y - bot, 0.006], [d, y - face, 0.004], [d, y + top, 0.004], [-d, y + top, 0.004], [-d, y - face, 0.004], [-d * 0.62, y - bot, 0.006]]];
  for (const y of ARM_Y) {
    { const b = new THREE.CylinderGeometry(0.0355, 0.0355, 0.0860, 24).translate(0, y - 0.0063, PIN); add(mount, b, P, 'mirrorKnuckle'); }                                // round about the pin, and the block that carries it: the foot leans, so the upper one is longer (the lower one came out through the door's inner side)
    add(mount, prism([[y > 0 ? -0.045 : -0.008, 0.030, 0.040], [PIN, 0.0367, 0.0493]].map(([z, t, b]) => [z, [[0.022, y - b, 0.006], [0.0355, y - 0.014, 0.004], [0.0355, y + t, 0.004], [-0.0355, y + t, 0.004], [-0.0355, y - 0.014, 0.004], [-0.022, y - b, 0.006]]])), P, 'mirrorKnuckle');
    add(fold, prism([bracket(y, -0.012, 0.030, 0.012, 0.040, 0.028), bracket(y, 0.000, 0.0375, 0.014, 0.050, 0.0365), bracket(y, 0.030, 0.0375, 0.013, 0.050, 0.0375), bracket(y, SLEEVE - 0.004, 0.0375, 0.012, 0.033, 0.0375), bracket(y, SLEEVE - 0.001, 0.0365, 0.0115, 0.032, 0.0365), bracket(y, SLEEVE, 0.0345, 0.010, 0.030, 0.0345)]), P, 'mirrorSleeve');
    for (const s of [1, -1]) {
      const plate = (g, x, m, n) => { const q = [[SLEEVE - 0.0800 - g, y + 0.0315 + g], [SLEEVE - 0.0690 - g * 0.4, y - 0.0095 - g], [SLEEVE - 0.0030 + g, y - 0.0095 - g], [SLEEVE - 0.0030 + g, y + 0.0315 + g]], o = fillet(q, 0.0022, 3), w = 0.0009, ring = (i, u) => { const a = [o.reduce((t, p) => t + p[0], 0) / o.length, y + 0.011]; return o.map(([z, v]) => [s * (x + u), v + (a[1] - v) * i, z + (a[0] - z) * i]); };
        const R = [ring(0, -0.002), ring(0, w * 0.2), ring(0.03, w)], k = o.length, pos = R.flat(2), idx = []; for (let j = 0; j < 2; j++) for (let i = 0; i < k; i++) { const a = j * k + i, b = j * k + (i + 1) % k; idx.push(a, b, a + k, b, b + k, a + k); } const c = pos.length / 3; pos.push(s * (x + w), y + 0.011, SLEEVE - 0.045); for (let i = 0; i < k; i++) idx.push(c, 2 * k + i, 2 * k + (i + 1) % k); if (s > 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); add(fold, geo, m, n, false); };
      plate(0.0013, 0.0371, TM.blackOut(), 'mirrorSleeveGap'); plate(0, 0.0378, P, 'mirrorSleeveCap');
    }
    add(tele, prism([[-0.022], [INNER + 0.030]].map(([z]) => [z, [[0.019, y - 0.0235, 0.003], [0.025, y - 0.0125, 0.003], [0.025, y + 0.0165, 0.003], [0.0185, y + 0.0235, 0.003], [-0.0185, y + 0.0235, 0.003], [-0.025, y + 0.0165, 0.003], [-0.025, y - 0.0125, 0.003], [-0.019, y - 0.0235, 0.003]]])), P, 'mirrorTube');      // slides in the sleeve: 4 cm still inside it when fully out, its end hidden in the bracket when fully in (user)
    const collar = (z, k, b = 0.0255) => [z, [[0.026 + k, y - b, 0.005], [0.031 + k, y - Math.min(0.012, b - 0.006), 0.005], [0.031 + k, y + 0.032 + k, 0.007], [-0.031 - k, y + 0.032 + k, 0.007], [-0.031 - k, y - Math.min(0.012, b - 0.006), 0.005], [-0.026 - k, y - b, 0.005]]];      // the lower one runs into the head just above its bottom edge
    add(tele, prism([collar(INNER - 0.024, -0.003, 0.0245), collar(INNER - 0.0225, -0.0008), collar(INNER - 0.020, 0), collar(INNER - 0.004, 0.0008, 0.0215), collar(INNER + 0.034, 0.010, 0.0060)]), P, 'mirrorCollar');
  }
  // rounded cover of the fold pin, hanging under the lower bracket (6271, 9458, 7811)
  { const y = ARM_Y[1] - 0.030, b = (z0, z1, d, h) => fillet([[d, z0], [d, z1], [-d, z1], [-d, z0]], Math.min(d, 0.022), 5).map(([x, z]) => [x, h, z]), R = [b(0.008, 0.0905, 0.0345, y), b(0.010, 0.0890, 0.0340, y - 0.018), b(0.018, 0.0850, 0.0320, y - 0.033), b(0.027, 0.0790, 0.0280, y - 0.0445), b(0.038, 0.0720, 0.0200, y - 0.0515), b(0.048, 0.0630, 0.0100, y - 0.0535)], k = R[0].length, idx = [];
    for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < k; i++) { const a = j * k + i, c = j * k + (i + 1) % k; idx.push(a, c, a + k, c, c + k, a + k); } const pos = R.flat(2), c = pos.length / 3; pos.push(0, y - 0.0537, 0.0555); for (let i = 0; i < k; i++) idx.push((R.length - 1) * k + i, (R.length - 1) * k + (i + 1) % k, c);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getX(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); } add(fold, g, P, 'mirrorPinCover'); }

  const head = new THREE.Group(); head.rotation.y = yaw; head.position.set(HW * Math.sin(yaw), HEAD_Y, INNER + HW * Math.cos(yaw)); tele.add(head);
  const [low, cap] = splitAt(skin(FRONT.map(ringOf), true), SPLIT, TILT);
  add(head, low, P, 'mirrorHousing'); add(head, cap, TM.mirrorCap(), 'mirrorCap');
  add(head, skin(BACK.map(ringOf)), bezel(), 'mirrorBezel', false).material.side = THREE.DoubleSide;
  { const o = outline(0.019), s = new THREE.ShapeGeometry(new THREE.Shape(o.map(([z, y]) => new THREE.Vector2(z, y)))); s.rotateY(-Math.PI / 2); const b = add(head, s, bezel(), 'mirrorBack', false); b.position.x = -0.0205; }
  add(head, bar([[-0.106, 0.0085, 0.0052, 0.003], [0.102, 0.0085, 0.0052, 0.003]], -0.0420, -0.0590), bezel(), 'mirrorDivider', false);   // between the flat glass and the wide-angle one

  // glass: the upper one is made a real reflector by core/mirrors.js, which lays a rectangle on it; give that the glass's own outline
  const pivot = new THREE.Group(); pivot.position.x = -0.0480; pivot.rotation.set(0, toe + rest - yaw, left ? -0.070 : -0.050, 'YXZ'); head.add(pivot);      // turned and tipped up toward the driver's eye, 35 cm above it: the horizon stands in the upper part
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xe8eef2, metalness: 1, roughness: 0.02 });
  const pane = (x0, x1, y0, y1, c, m, name) => { // x runs outboard; c: size of the chamfer on the outer top corner
    const w = x1 - x0, h = y1 - y0, a = w / 2, b = h / 2, r = 0.012, s = new THREE.Shape();
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - Math.max(c, r)); if (c) { s.lineTo(a, b - c); s.lineTo(a - c, b); } else s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
    const g = new THREE.ShapeGeometry(s, 6), q = add(pivot, g, m, name, false); q.rotation.y = -Math.PI / 2; q.position.set(0, (y0 + y1) / 2, (x0 + x1) / 2); return q;
  };
  const up = mirrorMat.clone(); up.name = 'mirror'; up.userData.unique = true;
  const glassUp = pane(-0.103, 0.095, -0.0355, 0.1255, 0.066, up, 'towMirrorGlass'); glassUp.userData.noMerge = true;
  glassUp.addEventListener('childadded', ({ child }) => { if (child.isReflector || child.name === 'mirrorReflector') { child.geometry.dispose(); child.geometry = glassUp.geometry; } });
// the lower one is convex (owner, 768): it bulges by 6 mm, and shows a wide view, small (core/mirrors.js; a phone, which has no real mirrors, sees the woods in it as a curved glass shows them)
  const R = 0.55, glassLo = pane(-0.103, 0.095, -0.129, -0.0485, 0, mirrorMat, 'mirrorWideGlass'); glassLo.rotation.order = 'YXZ'; glassLo.rotation.x = 0.06; glassLo.userData.convex = { w: 0.198, h: 0.0805, R };
  glassLo.geometry.dispose(); glassLo.geometry = new THREE.PlaneGeometry(0.198, 0.0805, 32, 14);
  { const p = glassLo.geometry.attributes.position, m = glassLo.geometry.attributes.normal, v = new THREE.Vector3(), r = 0.012, A = 0.099 - r, B = 0.04025 - r; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); const dx = Math.abs(x) - A, dy = Math.abs(y) - B; if (dx > 0 && dy > 0) { const k = Math.max(dx, dy) / Math.hypot(dx, dy); x = Math.sign(x) * (A + dx * k); y = Math.sign(y) * (B + dy * k); p.setXY(i, x, y); }      // rounded corners
      const z = Math.sqrt(R * R - x * x - y * y); p.setZ(i, z - R + 0.0055); v.set(x, y, z).normalize(); m.setXYZ(i, v.x, v.y, v.z); } }

  // turn lamp round the outer front edge (2772 lit; 6271, 7811, 9575 unlit): a slim clear lens with rounded ends in a dark seam; behind it a bright shelf above and
  // below, two light bars, and between them bright fields on the side, a dark window with fine ribs on the front
  const y0 = -0.0815, y1 = -0.0285, ym = (y0 + y1) / 2, front = LAMPLEN - 0.078;
  add(head, wrap([[[y0 - 0.0016, -0.003], [y0 - 0.0016, 0.0006], [y1 + 0.0016, 0.0006], [y1 + 0.0016, -0.003]]], { a: -0.0016, b: LAMPLEN + 0.0016, end: 0.008 }), TM.blackOut(), 'mirrorLampSeam', false);
  const bright = [wrap([[[y0, 0.0008], [y0 + 0.002, 0.0044], [y0 + 0.010, 0.0014]], [[y1 - 0.010, 0.0014], [y1 - 0.002, 0.0044], [y1, 0.0008]]], { a: 0.001, b: LAMPLEN - 0.001, end: 0.008 }), wrap([[[ym - 0.0095, 0.0022], [ym, 0.0010], [ym + 0.0095, 0.0022]]], { a: 0.002, b: front }), wrap([[[ym - 0.011, 0.0010], [ym - 0.011, 0.0040], [ym + 0.011, 0.0040], [ym + 0.011, 0.0010]]], { a: front, b: front + 0.004, step: 0.002 })];
  for (const k of [-1.5, -0.5, 0.5, 1.5]) bright.push(wrap([[[ym + k * 0.0042 - 0.0008, 0.0019], [ym + k * 0.0042, 0.0025], [ym + k * 0.0042 + 0.0008, 0.0019]]], { a: front + 0.006, b: LAMPLEN - 0.004 }));
  for (const g of bright) add(head, g, TM.reflector(), 'mirrorLampHousing', false);
  add(head, wrap([[[ym - 0.010, 0.0018], [ym + 0.010, 0.0018]]], { a: front, b: LAMPLEN - 0.002 }), TM.blackOut(), 'mirrorLampWindow', false);
  const lamps = [ym + 0.0135, ym - 0.0135].map((y) => add(head, wrap([[[y - 0.0032, 0.0014], [y - 0.0024, 0.0042], [y, 0.0050], [y + 0.0024, 0.0042], [y + 0.0032, 0.0014]]], { a: 0.007, b: LAMPLEN - 0.006, end: 0.003 }), null, 'mirrorLampBar', false));
  add(head, wrap([[[y0, 0.0004], [y0 + 0.0004, 0.0044], [y0 + 0.0024, 0.0068], [y0 + 0.007, 0.0080], [ym, 0.0084], [y1 - 0.007, 0.0080], [y1 - 0.0024, 0.0068], [y1 - 0.0004, 0.0044], [y1, 0.0004]]], { end: 0.008 }), TM.lampLens(), 'mirrorLampLens', false);

  // underside: puddle lamp in the middle of a long dark hollow, the small square round-view camera nearer the door (7811, 6271)
  const slot = (rings) => { const n = 28, pos = [], idx = []; for (const [k, y] of rings) for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, c = Math.cos(t), q = Math.sin(t); pos.push(Math.sign(c) * Math.max(0, 0.0245) + c * (0.0155 - k), y, q * (0.0155 - k)); } for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); } const m = pos.length / 3, l = (rings.length - 1) * n; pos.push(0, rings.at(-1)[1], 0); for (let i = 0; i < n; i++) idx.push(l + i, m, l + (i + 1) % n); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const PZ = 0.053, PX = -0.012, sg = slot([[0, 0.004], [0, -0.0008], [0.0008, -0.0014], [0.0020, -0.0014], [0.0030, 0]]), sp = sg.attributes.position; for (let i = sp.count - 1; i >= sp.count - 29; i--) sp.setY(i, -0.0004); sg.computeVertexNormals();
  add(head, sg, TM.gloss(), 'puddleHollow', false).position.set(PX, -HT, PZ);
  const puddle = add(head, new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.0150, 0.0030, 0.0095), null, 'puddleLens', false); puddle.position.set(PX, -HT - 0.0006, PZ);
  add(head, new THREE.BoxGeometry(0.022, 0.006, 0.020), bezel(), 'mirrorCamera', false).position.set(PX, -HT + 0.0014, -0.027);
  add(head, new THREE.SphereGeometry(0.0055, 14, 8), TM.gloss(), 'mirrorCameraLens', false).position.set(PX, -HT - 0.0010, -0.027);
  return { mount, fold, tele, head, lamps, puddle, rest, puddleAt: [PX, -HT - 0.007, PZ] };
}
