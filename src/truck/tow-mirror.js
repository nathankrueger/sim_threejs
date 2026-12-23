// PowerScope tow mirrors (6271, 2772, 7811, 7875, 5490, 6810). Two arms leave a foot on the door's black sail. Each arm is a
// fixed sleeve with a slimmer tube sliding out of it; the tubes end in collars moulded into the head, so head, collars and
// tubes travel as one piece (`tele`) and the tubes always reach back into the sleeves. Everything folds about one pin (`fold`).
// Right-side convention: +x forward, +y up, +z outboard; origin on the door sail. Glass faces rearward (−x).
import * as THREE from 'three';
import { TM } from './mats.js';
import { D } from './dims.js';

export const TRAVEL = 0.088;                                   // how far the head telescopes: 5 cm of tube shows when in (7875), about 14 cm when out (6271)
const PIN = 0.045, SLEEVE = 0.100, INNER = 0.148;              // fold frame: pin's distance from the sail, sleeve end, head's inner face when in
const ARM_Y = [0.050, -0.083], HEAD_Y = 0.065;                 // measured on 6271 and 6810, from the door's belt line up
const HW = 0.130, HT = 0.175, SPLIT = 0.075;                   // head: half width, half height, seam under the glossy cap

let _matte = null, _bezel = null, _cap = null;
const matte = () => (_matte ||= Object.assign(new THREE.MeshStandardMaterial({ color: 0x191a1c, roughness: 0.66 }), { name: 'mirrorPlastic' }));
const bezel = () => (_bezel ||= Object.assign(new THREE.MeshStandardMaterial({ color: 0x101112, roughness: 0.6 }), { name: 'mirrorBezel' }));
const glossCap = () => (_cap ||= Object.assign(new THREE.MeshPhysicalMaterial({ color: 0x040405, roughness: 0.09, specularIntensity: 0.5 }), { name: 'mirrorCap' }));   // black first, shine second (6271)

// ---- the head's outline seen from the front, [z, y], and the same outline pulled in by d (each edge at its own rate)
const CORNERS = [[-HW, -HT, 0.032], [HW, -HT, 0.045], [HW, 0.085, 0.050], [0.045, HT, 0.045], [-HW, HT, 0.034]];   // big chamfer on the upper outer corner
const RATE = [1, 1.35, 1.15, 1, 0.7];                          // edges: bottom, outer, chamfer, top, inner
function outline(d, n = 7) {
  const N = CORNERS.length, lines = CORNERS.map(([z, y], i) => { const [z1, y1] = CORNERS[(i + 1) % N], l = Math.hypot(z1 - z, y1 - y), nz = -(y1 - y) / l, ny = (z1 - z) / l; return [nz, ny, nz * z + ny * y + d * RATE[i]]; });   // inward normal · p = c
  const out = [];
  for (let i = 0; i < N; i++) {
    const [a, b, c] = lines[(i + N - 1) % N], [e, f, g] = lines[i], w = a * f - b * e, P = [(c * f - b * g) / w, (a * g - c * e) / w];
    const r = Math.max(CORNERS[i][2] - d * 0.8, 0.006), cs = a * e + b * f, ang = Math.acos(cs), C = [P[0] + (a + e) * r / (1 + cs), P[1] + (b + f) * r / (1 + cs)];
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
/** Cut a mesh at height y into [below, above], keeping its smooth normals. */
function splitAt(g, y) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, sides = [[], []];
  const v = (i) => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)], cut = (a, b) => { const t = (y - a[1]) / (b[1] - a[1]); return a.map((q, k) => q + (b[k] - q) * t); };
  for (let i = 0; i < I.length; i += 3) {
    const t = [v(I[i]), v(I[i + 1]), v(I[i + 2])];
    [0, 1].forEach((s) => { const inS = (p) => (s ? p[1] >= y : p[1] <= y), poly = []; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if (inS(a)) poly.push(a); if ((a[1] < y && b[1] > y) || (a[1] > y && b[1] < y)) poly.push(cut(a, b)); } for (let k = 1; k + 1 < poly.length; k++) sides[s].push(poly[0], poly[k], poly[k + 1]); });
  }
  return sides.map((s) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(s.flatMap((p) => p.slice(0, 3)), 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(s.flatMap((p) => p.slice(3)), 3)); return q; });
}
// front of the head, station by station: [x, how far the outline has pulled in]
const FRONT = [[-0.070, 0.0085], [-0.0685, 0.0040], [-0.065, 0.0012], [-0.058, 0], [-0.030, 0], [0.005, 0.0004], [0.025, 0.0022], [0.043, 0.0062], [0.058, 0.0130], [0.070, 0.0225], [0.079, 0.0350], [0.0845, 0.0500], [0.0872, 0.0670], [0.0882, 0.0850]];
const BACK = [[-0.070, 0.0085], [-0.0702, 0.0125], [-0.0690, 0.0165], [-0.0660, 0.0185], [-0.0340, 0.0200]];

/** A band wrapped round the head's outer front edge at height y0..y1, standing `out` proud of it (turn lamp). */
function wrap(y0, y1, out, { from = -0.034, zIn = 0.046, sink = 0.004, r = 0.0016 } = {}) {
  const raw = FRONT.filter(([x]) => x > from + 1e-3).map(([x, d]) => [x, HW - RATE[1] * d]); raw.unshift([from, HW]);
  const path = []; for (let i = 0; i + 1 < raw.length; i++) for (let k = 0; k < 4; k++) { const t = k / 4, p = [raw[i][0] + (raw[i + 1][0] - raw[i][0]) * t, raw[i][1] + (raw[i + 1][1] - raw[i][1]) * t]; if (p[1] >= zIn) path.push(p); }
  const n = path.map((_, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });   // outward
  const sec = [[-sink, y0], [out - r, y0], [out, y0 + r], [out, y1 - r], [out - r, y1], [-sink, y1]], m = sec.length, pos = [], idx = [];
  path.forEach(([x, z], i) => { for (const [o, y] of sec) pos.push(x + n[i][0] * o, y, z + n[i][1] * o); if (i) for (let k = 0; k + 1 < m; k++) { const a = (i - 1) * m + k, b = a + 1, c = a + m, e = c + 1; idx.push(a, b, c, b, e, c); } });
  for (const [i, f] of [[0, 1], [path.length - 1, 0]]) for (let k = 1; k + 1 < m; k++) { const a = i * m; if (f) idx.push(a, a + k + 1, a + k); else idx.push(a, a + k, a + k + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal; let s = 0; for (let i = 0; i < P.count; i++) s += (P.getX(i) + 0.02) * N.getX(i) + (P.getZ(i) - 0.02) * N.getZ(i);
  if (s < 0) { const a = P.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) [a[i + 3 + k], a[i + 6 + k]] = [a[i + 6 + k], a[i + 3 + k]]; g.computeVertexNormals(); }
  return g;
}
/** Rounded bar along z: [z, half depth (x), half height (y), corner radius] stations, ends closed. */
function bar(st, y = 0, x = 0) {
  const ring = ([z, a, b, r]) => { const o = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 4; k++) { const t = (a0 + k / 4) * Math.PI / 2; o.push([x + sx * (a - r) + r * Math.cos(t), y + sy * (b - r) + r * Math.sin(t), z]); } return o; };
  const R = st.map(ring), n = R[0].length, pos = R.flat(2), idx = [];
  for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  for (const [j, f] of [[0, 0], [R.length - 1, 1]]) for (let i = 1; i + 1 < n; i++) { const a = j * n; if (f) idx.push(a, a + i, a + i + 1); else idx.push(a, a + i + 1, a + i); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const soft = (z0, z1, a, b, r, e = 0.004) => [[z0, a - e, b - e, r], [z0 + e * 0.4, a - e * 0.35, b - e * 0.35, r], [z0 + e, a, b, r], [z1 - e, a, b, r], [z1 - e * 0.4, a - e * 0.35, b - e * 0.35, r], [z1, a - e, b - e, r]];   // bar with softened ends

export function buildTowMirror(key) {
  const add = (parent, geo, m, name, shadow = true) => { const q = new THREE.Mesh(geo, m); q.name = name; q.castShadow = shadow; q.receiveShadow = true; parent.add(q); return q; };
  const mount = new THREE.Group(), P = matte(), toe = key === 'fl' ? -0.24 : -0.30, yaw = toe * 0.45;      // glass is toed in at the driver's eye: part of it by the head, the rest by the glass inside it

  // foot: one moulding on the sail that carries both arms, lying in the leaned plane of the door frame
  const foot = add(mount, bar([[-0.020, 0.054, 0.112, 0.020], [0.012, 0.053, 0.110, 0.020], [0.022, 0.050, 0.106, 0.019], [0.028, 0.045, 0.100, 0.017], [0.0305, 0.038, 0.092, 0.014]]), P, 'mirrorFoot');
  foot.position.y = (ARM_Y[0] + ARM_Y[1]) / 2 - 0.004; foot.rotation.x = -D.tumble;

  const fold = new THREE.Group(); fold.position.z = PIN; mount.add(fold);
  const tele = new THREE.Group(); fold.add(tele);
  for (const y of ARM_Y) {
    add(fold, new THREE.CylinderGeometry(0.0365, 0.0365, 0.074, 28), P, 'mirrorKnuckle').position.y = y;                                  // round about the fold pin
    add(fold, bar(soft(-0.010, 0.052, 0.036, 0.038, 0.009, 0.003), y), P, 'mirrorSleeve');
    add(fold, bar(soft(0.0535, SLEEVE, 0.0375, 0.0395, 0.010, 0.004), y), P, 'mirrorSleeveCap');                                         // its outer half is a separate cover (6271)
    add(fold, bar([[0.048, 0.033, 0.035, 0.008], [0.058, 0.033, 0.035, 0.008]], y), bezel(), 'mirrorSleeveGap', false);
    add(tele, bar([[-0.022, 0.0235, 0.0265, 0.007], [INNER + 0.030, 0.0235, 0.0265, 0.007]], y), P, 'mirrorTube');                       // slides in the sleeve: 3.4 cm still inside it when fully out, its end hidden in the knuckle when fully in (user)
    add(tele, bar(soft(INNER - 0.020, INNER + 0.034, 0.0320, 0.0350, 0.010, 0.005), y), P, 'mirrorCollar');
  }

  const head = new THREE.Group(); head.rotation.y = yaw; head.position.set(HW * Math.sin(yaw), HEAD_Y, INNER + HW * Math.cos(yaw)); tele.add(head);
  const [low, cap] = splitAt(skin(FRONT.map(([x, d]) => [x, outline(d)]), true), SPLIT);
  add(head, low, P, 'mirrorHousing'); add(head, cap, glossCap(), 'mirrorCap');
  add(head, skin(BACK.map(([x, d]) => [x, outline(d)])), bezel(), 'mirrorBezel', false).material.side = THREE.DoubleSide;
  { const o = outline(0.019), s = new THREE.ShapeGeometry(new THREE.Shape(o.map(([z, y]) => new THREE.Vector2(z, y)))); s.rotateY(-Math.PI / 2); const b = add(head, s, bezel(), 'mirrorBack', false); b.position.x = -0.0345; }
  add(head, bar([[-0.112, 0.0085, 0.0052, 0.003], [0.108, 0.0085, 0.0052, 0.003]], -0.0495, -0.0590), bezel(), 'mirrorDivider', false);   // between the flat glass and the wide-angle one

  // glass: the upper one is made a real reflector by core/mirrors.js, which lays a rectangle on it; give that the glass's own outline
  const pivot = new THREE.Group(); pivot.position.x = -0.0545; pivot.rotation.y = toe - yaw; head.add(pivot);
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xe8eef2, metalness: 1, roughness: 0.02 });
  const pane = (x0, x1, y0, y1, c, m, name) => { // x runs outboard; c: size of the chamfer on the outer top corner
    const w = x1 - x0, h = y1 - y0, a = w / 2, b = h / 2, r = 0.012, s = new THREE.Shape();
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - Math.max(c, r)); if (c) { s.lineTo(a, b - c); s.lineTo(a - c, b); } else s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
    const g = new THREE.ShapeGeometry(s, 6), q = add(pivot, g, m, name, false); q.rotation.y = -Math.PI / 2; q.position.set(0, (y0 + y1) / 2, (x0 + x1) / 2); return q;
  };
  const up = mirrorMat.clone(); up.name = 'mirror'; up.userData.unique = true;
  const glassUp = pane(-0.108, 0.100, -0.043, 0.150, 0.070, up, 'towMirrorGlass'); glassUp.userData.noMerge = true;
  glassUp.addEventListener('childadded', ({ child }) => { if (child.isReflector || child.name === 'mirrorReflector') { child.geometry.dispose(); child.geometry = glassUp.geometry; } });
  const glassLo = pane(-0.108, 0.100, -0.153, -0.056, 0, mirrorMat, 'mirrorWideGlass'); glassLo.rotation.order = 'YXZ'; glassLo.rotation.x = 0.06;

  // turn lamp round the outer front edge: bright housing, two amber light bars, clear lens over them (2772 lit, 6271 unlit)
  const y0 = -0.068, y1 = -0.008;
  add(head, wrap(y0, y1, 0.0020), TM.reflector(), 'mirrorLampHousing', false);
  const lamps = [[-0.053, -0.0445], [-0.0315, -0.023]].map(([a, b]) => add(head, wrap(a, b, 0.0044, { from: -0.030, zIn: 0.054, r: 0.001 }), null, 'mirrorLampBar', false));
  add(head, wrap(y0 - 0.001, y1 + 0.001, 0.0062, { from: -0.0355, zIn: 0.044, r: 0.0022 }), TM.lensClear(), 'mirrorLampLens', false);

  // underside: oval puddle lamp in a rim, the small round-view camera nearer the door (7811)
  const rim = add(head, new THREE.TorusGeometry(0.021, 0.0028, 8, 36), bezel(), 'puddleRim', false); rim.rotation.x = Math.PI / 2; rim.scale.set(0.75, 1.5, 1); rim.position.set(0.004, -HT - 0.0005, 0.040);
  const puddle = add(head, new THREE.CircleGeometry(0.0205, 28), null, 'puddleLens', false); puddle.rotation.x = Math.PI / 2; puddle.scale.set(0.75, 1.5, 1); puddle.position.set(0.004, -HT - 0.0012, 0.040);
  add(head, new THREE.BoxGeometry(0.020, 0.005, 0.024), bezel(), 'mirrorCamera', false).position.set(0.004, -HT - 0.001, -0.035);
  add(head, new THREE.SphereGeometry(0.0055, 14, 8), TM.gloss(), 'mirrorCameraLens', false).position.set(0.004, -HT - 0.0035, -0.035);
  return { mount, fold, tele, head, lamps, puddle, puddleAt: [0.004, -HT - 0.006, 0.040] };
}
