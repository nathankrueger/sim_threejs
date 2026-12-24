// Fittings for the plumbing bay, as 3063, 3064 and 2701 show them: white plastic PEX fittings with ribbed nuts, quarter-turn
// valves with slotted handles, crimp rings, black ABS drain pipe with hubs, slide gate valves with T-handles, zinc bolts.
// Lengths in metres. Geometry goes into a Kit, which makes one mesh per material.
import * as THREE from 'three';
import { mergeGeometries, roundedRectShape } from '../../core/geom.js';

const V = (p) => (p.isVector3 ? p.clone() : new THREE.Vector3(...p)), UP = new THREE.Vector3(0, 1, 0);
const std = (color, roughness, metalness = 0, more) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
export const M = {
  abs: std(0x131314, 0.15), absDull: std(0x222325, 0.50), greyPipe: std(0x4a4c4f, 0.5), caulk: std(0x222325, 0.72), glue: std(0x666638, 0.45), rubber: std(0x1c1d1e, 0.7),
  white: std(0xe9e7e0, 0.36), ring: std(0xc3c8bf, 0.5), blue: std(0x4a7da6, 0.42), red: std(0xa83a30, 0.42), blueKnob: std(0x2434a8, 0.4), redKnob: std(0xd03018, 0.38),
  zinc: std(0xb4b7b9, 0.36, 0.6), alu: std(0xa3a5a5, 0.48, 0.35), motor: std(0x8e9192, 0.40, 0.35), fuse: std(0xa8602c, 0.45), brass: std(0xc9a24a, 0.32, 0.9), tank: std(0x625f5a, 0.55), wood: std(0x2f3031, 0.66), post: std(0x4c4f52, 0.5),
  wRed: std(0xb81c1c, 0.42), wBlack: std(0x1c1d1f, 0.45), wGreen: std(0x168060, 0.42), wBlue: std(0x1f4fb0, 0.42), wYellow: std(0xb09a34, 0.5), wWhite: std(0xc9c8c2, 0.5), wMaroon: std(0x6a2018, 0.5),
  putty: std(0xd9d3c2, 0.8), coil: std(0xdedcd6, 0.42), probe: std(0x8b8e8c, 0.32),
};

/** Matrix that stands a part (built along +Y from its origin) at p, pointing along d, turned by `spin` about its own axis. */
export function stand(p, d = UP, spin = 0) {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, V(d).normalize());
  if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin));
  return new THREE.Matrix4().compose(V(p), q, new THREE.Vector3(1, 1, 1));
}
/** Without the zero-area triangles that crisp edges leave in turned parts. */
function solid(g) {
  const P = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), keep = [];
  for (let i = 0; i + 2 < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); if (b.cross(c).length() > 1e-11) keep.push(i); }
  if (keep.length * 3 < P.count) for (const [n, q] of Object.entries(g.attributes)) { const k = q.itemSize * 3, out = new Float32Array(keep.length * k); keep.forEach((i, j) => out.set(q.array.subarray(i * q.itemSize, i * q.itemSize + k), j * k)); g.setAttribute(n, new THREE.BufferAttribute(out, q.itemSize)); }
  return g;
}
export class Kit {
  constructor() { this.by = new Map(); }
  add(m, geo, mx) {
    let g = solid(geo.index ? geo.toNonIndexed() : geo.clone());
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (mx) g.applyMatrix4(mx.isMatrix4 ? mx : new THREE.Matrix4().setPosition(...mx));
    if (!this.by.has(m)) this.by.set(m, []); this.by.get(m).push(g); return this;
  }
  build(parent, name) {
    const out = [];
    for (const [m, gs] of this.by) { const o = new THREE.Mesh(mergeGeometries(gs), m); o.name = name; o.castShadow = o.receiveShadow = true; parent.add(o); out.push(o); }
    return out;
  }
}

// ---------------------------------------------------------------------------
/** Line of centres through the points with every corner rounded to radius R (one number, or one per inner point). */
export function route(pts, R = 0.03, seg = 7) {
  const P = pts.map(V), out = [P[0]];
  for (let i = 1; i + 1 < P.length; i++) {
    const a = P[i - 1].clone().sub(P[i]), b = P[i + 1].clone().sub(P[i]), la = a.length(), lb = b.length(); a.normalize(); b.normalize();
    const half = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1)) / 2; if (half > Math.PI / 2 - 0.02) { out.push(P[i]); continue; }
    let r = Array.isArray(R) ? R[i - 1] : R; const t = Math.min(r / Math.tan(half), la * 0.499, lb * 0.499); r = t * Math.tan(half);
    const c = P[i].clone().addScaledVector(a.clone().add(b).normalize(), r / Math.sin(half)), s = P[i].clone().addScaledVector(a, t).sub(c), e = P[i].clone().addScaledVector(b, t).sub(c), w = Math.PI - 2 * half;
    for (let k = 0; k <= seg; k++) { const f = k / seg; out.push(c.clone().addScaledVector(s, Math.sin((1 - f) * w) / Math.sin(w)).addScaledVector(e, Math.sin(f * w) / Math.sin(w))); }
  }
  out.push(P[P.length - 1]); return out;
}
/** Slack wire or hose: a smooth curve through the points. */
export const slack = (pts, n = 28) => new THREE.CatmullRomCurve3(pts.map(V), false, 'catmullrom', 0.5).getPoints(n);
/** Round pipe along a line of centres; r = radius or (distance, total) => radius. Ends closed. */
export function pipe(C, r, radial = 14) {
  C = C.map(V).filter((p, i, a) => !i || p.distanceTo(a[i - 1]) > 1e-6); const n = C.length, T = C.map((p, i) => C[Math.min(n - 1, i + 1)].clone().sub(C[Math.max(0, i - 1)]).normalize()), S = [0];
  for (let i = 1; i < n; i++) S.push(S[i - 1] + C[i].distanceTo(C[i - 1]));
  let u = Math.abs(T[0].y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const pos = [], uv = [], idx = [], W = radial + 1;
  C.forEach((c, i) => {
    u = u.clone().addScaledVector(T[i], -u.dot(T[i])).normalize(); const v = T[i].clone().cross(u), q = typeof r === 'function' ? r(S[i], S[n - 1]) : r;
    for (let k = 0; k <= radial; k++) { const a = k / radial * Math.PI * 2, x = Math.cos(a) * q, y = Math.sin(a) * q; pos.push(c.x + u.x * x + v.x * y, c.y + u.y * x + v.y * y, c.z + u.z * x + v.z * y); uv.push(k / radial, S[i]); }
    if (i) for (let k = 0; k < radial; k++) { const a = (i - 1) * W + k, b = i * W + k; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  { const N = g.attributes.normal; for (let i = 0; i < n; i++) { const a = i * W, b = a + radial, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } }   // no seam along the pipe
  const disc = (i, s) => { const q = typeof r === 'function' ? r(S[i], S[n - 1]) : r; return new THREE.CircleGeometry(q, radial).toNonIndexed().applyMatrix4(new THREE.Matrix4().compose(C[i], new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), T[i].clone().multiplyScalar(s)), new THREE.Vector3(1, 1, 1))); };
  return mergeGeometries([g.toNonIndexed(), disc(0, -1), disc(n - 1, 1)]);
}
/** Turned part along +Y from [radius, y] pairs; a repeated point keeps an edge crisp. */
export const turned = (profile, seg = 24) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-5), y)), seg);
/** Plain cylinder along +Y with small chamfers. */
export const rod = (r, L, seg = r < 0.004 ? 10 : 18, c = Math.min(r, L) * 0.12) => turned([[0, 0], [r - c, 0], [r - c, 0], [r, c], [r, c], [r, L - c], [r, L - c], [r - c, L], [r - c, L], [0, L]], seg);
/** Block with rounded vertical edges and a small bevel, standing on its origin (w along x, h up, d along z). */
export function slab(w, h, d, r = 0.004, b = 0.0012) {
  const g = new THREE.ExtrudeGeometry(roundedRectShape(w - 2 * b, d - 2 * b, Math.max(0.0004, r - b)), { depth: h - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: b > 0.0015 ? 2 : 1, curveSegments: r > 0.005 ? 5 : r > 0.0012 ? 2 : 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, b, 0); return g;
}
/** Part of a cylinder's skin round the X axis, for printed labels: angle 0 = front (+Z), 90° = top. up: the print's lines run round the pipe, upward. */
export function skin(r, a0, a1, L, { up = false, skew = 0, n = 14 } = {}) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= 2; j++) { const f = i / n, x = j / 2, a = a0 + (a1 - a0) * f + skew * (x - 0.5), s = Math.sin(a), c = Math.cos(a); pos.push(x * L, r * s, r * c); nor.push(0, s, c); uv.push(up ? f : x, up ? 1 - x : f); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 3; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

// ---- PEX, 1/2" (15.9 mm outside) --------------------------------------------------------------------------------------
export const PEX = 0.0079, LEG = 0.0375, HALF = 0.0305;   // LEG: centre of an elbow or tee to the open end of its nut; HALF: the same for a valve
const NUT = 0.022;
let nutG = null, swivelG = null;
/** Ribbed nut: the pipe goes in at the origin, the fitting's body follows at y = 22 mm. */
function ribbed(R, L, n, dip, y0, y1, mouth = 0.62) {      // mouth: how wide it is open where the pipe goes in, as a share of R
  const rows = [[0, mouth, 0], [0, 0.88, 0], [y0, 1, 0], [y0 + 0.0008, 1, 1], [y1, 1, 1], [y1 + 0.0008, 1, 0], [L, 0.92, 0], [L, 0.6, 0]], S = n * 4, pos = [], idx = [];
  for (const [y, k, d] of rows) for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2, q = R * k - (i % 4 < 2 ? 0 : dip * d); pos.push(Math.cos(a) * q, y, Math.sin(a) * q); }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S; idx.push(a, a + S, b, b, a + S, b + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const nut = (k, p, d) => k.add(M.white, (nutG ||= ribbed(0.0150, NUT, 12, 0.0009, 0.0038, 0.0168, (PEX - 0.0001) / 0.0150)), stand(p, d));
/** Swivel nut on the pump's ports: six deep grips (2701). */
export const swivel = (k, p, d) => k.add(M.white, (swivelG ||= ribbed(0.0165, 0.023, 9, 0.0024, 0.0016, 0.0186)), stand(p, d));
/** Straight or bent PEX between two points, the ends pushed 8 mm into their nuts. */
export function pex(k, m, pts, R = 0.035) {
  const P = pts.map(V), n = P.length; P[0].addScaledVector(P[1].clone().sub(P[0]).normalize(), -0.008); P[n - 1].addScaledVector(P[n - 2].clone().sub(P[n - 1]).normalize(), -0.008);
  k.add(m, pipe(route(P, R), PEX, 12));
}
/** Crimp ring round the pipe, centre at p. */
export function crimp(k, p, d) { const v = V(d).normalize(); k.add(M.ring, turned([[0.0078, 0], [0.0097, 0], [0.0097, 0], [0.0101, 0.0006], [0.0101, 0.0124], [0.0097, 0.013], [0.0097, 0.013], [0.0078, 0.013]], 16), stand(V(p).addScaledVector(v, -0.0065), v)); }
/** Elbow or tee: a nut on every leg (directions from the centre c); `first` = 'swivel' for the pump's ports. */
export function fitting(k, c, dirs, { first = 'nut', legs = [] } = {}) {
  const C = V(c), D = dirs.map((d) => V(d).normalize()), body = 0.0098;
  D.forEach((d, i) => { const e = C.clone().addScaledVector(d, legs[i] ?? LEG); (i === 0 && first === 'swivel' ? swivel : nut)(k, e, d.clone().negate()); });
  const back = (d, i) => C.clone().addScaledVector(d, (legs[i] ?? LEG) - NUT + 0.004);
  if (D.length === 2) k.add(M.white, pipe(route([back(D[0], 0), C, back(D[1], 1)], 0.0125, 8), body, 12));
  else { k.add(M.white, pipe([back(D[0], 0), back(D[1], 1)], body, 12)); k.add(M.white, pipe([C, back(D[2], 2)], body, 12)); }
  D.forEach((d, i) => k.add(M.white, rod(0.0118, 0.004, 16), stand(C.clone().addScaledVector(d, (legs[i] ?? LEG) - NUT - 0.0005), d)));   // shoulder behind each nut
}
/** Slotted handle of a quarter-turn valve, 55 mm long, built on the x axis with its stem along +Y (2701: a loop on each side of a domed hub). */
export function valveHandle(m) {
  const k = new Kit(), s = new THREE.Shape(), L = 0.0275, w = 0.0072;
  s.moveTo(-L + 0.004, -w * 0.62); s.quadraticCurveTo(-L, -w * 0.6, -L, 0); s.quadraticCurveTo(-L, w * 0.6, -L + 0.004, w * 0.62); s.lineTo(0, w); s.lineTo(L - 0.004, w * 0.62); s.quadraticCurveTo(L, w * 0.6, L, 0); s.quadraticCurveTo(L, -w * 0.6, L - 0.004, -w * 0.62); s.lineTo(0, -w); s.closePath();
  for (const q of [-1, 1]) { const h = new THREE.Path(); h.moveTo(q * 0.0085, -0.0036); h.lineTo(q * (L - 0.0045), -0.0021); h.lineTo(q * (L - 0.0045), 0.0021); h.lineTo(q * 0.0085, 0.0036); h.closePath(); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.0046, bevelEnabled: true, bevelThickness: 0.0009, bevelSize: 0.0009, bevelOffset: -0.0009, bevelSegments: 2, curveSegments: 5 }); g.rotateX(-Math.PI / 2); g.translate(0, 0.0009, 0);
  k.add(m, g); k.add(m, turned([[0.0078, 0], [0.0078, 0.0065], [0.0072, 0.0088], [0.0055, 0.0104], [0.003, 0.0112], [0, 0.0114]], 20));
  return k;
}
/** Quarter-turn valve at c in a line along d, handle on the side `up`. Returns the handle's group; turn it about its own +Y. */
export function ballValve(k, parent, c, d, up, m = M.white) {
  const C = V(c), D = V(d).normalize(), U = V(up).normalize();
  nut(k, C.clone().addScaledVector(D, -HALF), D); nut(k, C.clone().addScaledVector(D, HALF), D.clone().negate());
  k.add(M.white, rod(0.0118, 0.021, 16, 0.001), stand(C.clone().addScaledVector(D, -0.0105), D));
  k.add(M.white, turned([[0, -0.0175], [0.005, -0.0172], [0.0086, -0.0155], [0.0098, -0.0125], [0.0098, -0.0125], [0.0128, -0.0115], [0.0128, -0.0115], [0.0128, 0.0125], [0.0128, 0.0125], [0.0108, 0.0135], [0.0108, 0.0135], [0.0104, 0.0188], [0.0104, 0.0188], [0, 0.0188]], 18), stand(C, U));
  const h = new THREE.Group(), z = new THREE.Vector3().crossVectors(D, U); h.position.copy(C).addScaledVector(U, 0.0192); h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(D, U, z));
  const turn = new THREE.Group(); h.add(turn); turn.userData.parts = valveHandle(m).build(turn, 'pexHandle'); parent.add(h); return turn;
}

// ---- Drain: ABS pipe and slide valves -----------------------------------------------------------------------------------
/** T-handle, pulled along +Y: bar across x, its ends folded back, stem down to y = 0 (2701). w = straight part, e = folded ends. */
export function tHandle(w, stem, { e = 0.0175, fold = 0.0125, t = 0.0085, sw = 0.0068, deep = 0.0145 } = {}) {
  const a = w / 2, s = new THREE.Shape(), y = stem, P = [[-a - e, y - fold], [-a, y], [a, y], [a + e, y - fold], [a + e - 0.0055, y - fold - t * 0.72], [a - 0.0032, y - t], [sw, y - t], [sw, 0], [-sw, 0], [-sw, y - t], [-a + 0.0032, y - t], [-a - e + 0.0055, y - fold - t * 0.72]];
  P.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: deep - 0.0032, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0016, bevelOffset: -0.0016, bevelSegments: 2 }); g.translate(0, 0, -(deep - 0.0032) / 2); return g;
}
/** Zinc flange nut on the end of its stud, sitting on y = 0. */
export function stud(k, p, d, s = 1) {
  const m = stand(p, d).multiply(new THREE.Matrix4().makeScale(s, s, s)), th = [];
  k.add(M.zinc, turned([[0, 0], [0.0078, 0], [0.0078, 0.0009], [0.0062, 0.002], [0.0055, 0.002]], 18), m);
  { const h = new THREE.CylinderGeometry(0.0056, 0.0060, 0.0052, 6).toNonIndexed(); h.computeVertexNormals(); h.translate(0, 0.0044, 0); k.add(M.zinc, h, m); }
  for (let i = 0; i < 9; i++) th.push([i % 2 ? 0.0033 : 0.0028, 0.0068 + i * 0.00095]); k.add(M.zinc, turned([[0.0028, 0.006], ...th, [0.0024, 0.0152], [0, 0.0152]], 12), m);
}
/** Screw head with washer. */
export function screw(k, p, d = UP, r = 0.0042) { k.add(M.zinc, turned([[0, 0], [r * 1.55, 0], [r * 1.55, 0.0008], [r, 0.0009], [r * 0.92, 0.0024], [r * 0.5, 0.0033], [r * 0.42, 0.0024], [0, 0.0022]], 14), stand(p, d)); }
/** Rubber grommet where a pipe goes through a wall: p on the wall, d out of it. */
export const grommet = (k, p, d, r) => k.add(M.rubber, turned([[r + 0.0062, 0], [r + 0.0058, 0.002], [r + 0.0042, 0.0046], [r + 0.0012, 0.006], [r * 0.9, 0.0052]], 16), stand(p, d));
/** Wire along points. */
export const wire = (k, m, pts, r = 0.0016, n = 28) => k.add(m, pipe(slack(pts, Math.ceil(n * 0.75)), r, r > 0.0018 ? 6 : 5));
/** Coiled hose or ribbed loom: rings of `pitch` along a line of centres. */
export function ribbedHose(C, r, pitch, dip, radial = 9) {
  const c = new THREE.CatmullRomCurve3(C.map(V), false, 'catmullrom', 0.5), L = c.getLength(), rings = Math.round(L / pitch), n = rings * 4; c.arcLengthDivisions = 400; c.updateArcLengths();
  return pipe(c.getSpacedPoints(n), (s, all) => r - dip * (0.5 - 0.5 * Math.cos(s / all * rings * Math.PI * 2)), radial);
}
/** Moulding that has run: a ring of sealant round a pipe, uneven (3063). */
export function sealant(r, w, h, seed = 1) {
  const g = new THREE.TorusGeometry(10, 1, 8, 44), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(y, x), q = Math.hypot(x, y) - 10, f = 1 + 0.16 * Math.sin(a * 5 + seed) + 0.12 * Math.sin(a * 11 + seed * 2) + 0.08 * Math.sin(a * 23); P.setXYZ(i, Math.cos(a) * (r + q * w * f), Math.max(0, z * h * f), Math.sin(a) * (r + q * w * f)); }
  g.computeVertexNormals(); const I = g.index; for (let i = 0; i < I.count; i += 3) { const b = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, b); } g.computeVertexNormals(); return g;
}

// ---- Compartment light (3064): oval white housing, ribbed lens on two thirds of it, push button on the rest --------------
/** Faces +Z, long axis x, lens on the -x side. Returns { lens, base, button } geometries and the housing's half sizes. */
export function ovalLight({ a = 0.092, b = 0.0535, rim = 0.007, dome = 0.021 } = {}) {
  const cut = (y) => 0.010 + 0.024 * (y / b) ** 2, H = (x, y) => rim + dome * Math.sqrt(Math.max(0, 1 - (x / a) ** 2 - (y / b) ** 2));
  const half = (left, lift) => {
    const nx = 18, ny = 20, pos = [], uv = [], idx = [];
    for (let j = 0; j <= ny; j++) { const y = b * Math.sin((j / ny - 0.5) * Math.PI * 0.995), e = a * Math.sqrt(1 - (y / b) ** 2), c = THREE.MathUtils.clamp(cut(y), -e, e); for (let i = 0; i <= nx; i++) { const f = left ? 1 - Math.cos(i / nx * Math.PI / 2) : Math.sin(i / nx * Math.PI / 2), x = left ? -e + (c + e) * f : c + (e - c) * f; pos.push(x, y, H(x, y) + lift); uv.push((x + a) / (2 * a), (y + b) / (2 * b)); } }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + nx + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const skirt = new THREE.CylinderGeometry(1, 1, rim, 48, 1, true); skirt.rotateX(Math.PI / 2); skirt.scale(a, b, 1); skirt.translate(0, 0, rim / 2);
  const button = turned([[0.0074, 0], [0.0074, 0.0012], [0.0062, 0.0014], [0.0062, 0.0046], [0.0054, 0.0056], [0, 0.0058]], 20); button.rotateX(Math.PI / 2);
  return { lens: half(true, 0.0011), base: half(false, 0), skirt, button, buttonAt: [0.031, 0, H(0.031, 0) - 0.0008], a, b, height: rim + dome };
}
