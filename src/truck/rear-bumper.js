// Rear bumper of the 2025 Super Duty dually, traced on 5911 (square on from behind), 6070 (passenger corner) and 6810 (side), checked on
// 0232, 2824, 5683 and 9458: two separate chrome wings, low beside the black middle, rising on a slant to a shoulder that runs round the
// corner and 15 cm forward; a black pocket cut into each corner with a grained frame and a step pad standing out of its bottom; a bevelled
// black strip under the chrome; a black cover on top; plate, three red clearance lamps and the receiver with its chain plate in the middle.
// Everything lies on one plan curve: s = distance along it from the middle (z on the rear face), y = height, n = how far a part stands out.
import * as THREE from 'three';
import { TM, plateMat } from './mats.js';
import { dense, fillet, relief, wrapOn, sdf, ss } from './sculpt.js';
import { lkeys, patch } from './loft.js';
import { roundedRectShape } from '../core/geom.js';
import { D } from './dims.js';

const BX = D.rearBumper.backX - 0.004, BOW = 0.040, HW = 1.018, RC = 0.100;             // rear face at the middle, how far it bows forward to the corner, half width, corner radius
const L1 = HW - RC + 0.0087, A0 = Math.atan(2 * BOW / L1), L2 = RC * (Math.PI / 2 - A0), CX = BX + BOW + RC * Math.cos(A0), CZ = L1 - RC * Math.sin(A0);
/** Plan curve [x, z] at distance s, d further in. */
function plan(s, d = 0) {
  const a = Math.abs(s), g = Math.sign(s) || 1;
  if (a <= L1) { const m = 2 * BOW * a / L1 / L1, l = Math.hypot(1, m); return [BX + BOW * (a / L1) ** 2 + d / l, g * (a - d * m / l)]; }
  if (a <= L1 + L2) { const t = A0 + (a - L1) / RC; return [CX - Math.cos(t) * (RC - d), g * (CZ + Math.sin(t) * (RC - d))]; }
  return [CX + (a - L1 - L2), g * (CZ + RC - d)];
}
const sAt = (x) => L1 + L2 + x - CX;                                                    // s of a place x on the side
const crown = (y) => (y > 0.70 ? 0.0105 * ((y - 0.70) / 0.15) ** 2 : 0.0240 * ((0.70 - y) / 0.16) ** 2);     // the face tucks under toward the bottom and leans in a little at the top
const P = (s, y) => { const [x, z] = plan(s, crown(y)); return [x, y, z]; };
const on = (outline, nf, o) => wrapOn(relief(outline, [], nf, o), P);
const near = (L) => (x, y) => { let m = 1e9; for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], u = L[i][0] - a, v = L[i][1] - b, t = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v))); m = Math.min(m, Math.hypot(x - a - u * t, y - b - v * t)); } return m; };
/** Path moved by w(i) to its left, corners mitred. */
const inward = (L, w, closed) => { const n = L.length; return L.map((p, i) => { const a = L[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = L[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], f = (q, r) => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [-(r[1] - q[1]) / l, (r[0] - q[0]) / l]; }, u = i || closed ? f(a, p) : f(p, b), v = i < n - 1 || closed ? f(p, b) : u, k = Math.max(0.45, 1 + u[0] * v[0] + u[1] * v[1]), d = typeof w === 'function' ? w(i) : w; return [p[0] + (u[0] + v[0]) / k * d, p[1] + (u[1] + v[1]) / k * d]; }); };
/** Strip along a path (its left is inside) that follows it exactly (a grid made saw teeth on the slanted edges): prof(i) = [[distance to the left, height], …]; every facet has its own rows, so its edges are crisp. `lies`: the last facet lies on the surface and takes the surface's own shading, so that a sheet can begin anywhere on it unseen. */
export function ribbon(path, prof, Q, closed = false, soft = false, lies = false) {
  const n = path.length, pr = path.map((_, i) => prof(i)), K = pr[0].length, rows = pr[0].map((_, j) => inward(path, (i) => pr[i][j][0], closed)), pos = [], idx = [], R = soft ? K : 2 * (K - 1);
  const N = (s, t) => { const h = 0.002, a = Q(s - h, t), b = Q(s + h, t), c = Q(s, t - h), d = Q(s, t + h); return new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2])).normalize(); };
  for (let i = 0; i < n; i++) { const pt = rows.map((r, j) => { const [s, t] = r[i], q = Q(s, t), m = N(s, t), h = pr[i][j][1]; return [q[0] + m.x * h, q[1] + m.y * h, q[2] + m.z * h]; }); for (let j = 0; j < K; j++) { pos.push(...pt[j]); if (!soft && j && j < K - 1) pos.push(...pt[j]); } }
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j + 1 < R; j += soft ? 1 : 2) { const a = i * R + j, b = ((i + 1) % n) * R + j; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  if (lies) { const A = g.attributes.normal; for (let i = 0; i < n; i++) for (const j of [K - 2, K - 1]) { const [s, t] = rows[j][i], m = N(s, t); A.setXYZ(i * R + R - (K - j), m.x, m.y, m.z); } }
  return g;
}
const area = (L) => L.reduce((s, p, i) => { const q = L[(i + 1) % L.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, ccw = (L) => (area(L) > 0 ? L : L.slice().reverse());

const SF = sAt(-1.038), SC = sAt(-1.012);                                               // front edge of the chrome; of the cover and the strip
const TOP = [[0.371, 0.752], [0.560, 0.754], [0.842, 0.759], [0.876, 0.800], [0.910, 0.848], [SF, 0.849]];                   // chrome's top edge: low, slanted step, shoulder
const EDGE = [[SF, 0.678], [1.158, 0.678], [1.156, 0.819], [0.968, 0.820], [0.905, 0.735], [0.880, 0.670], [0.846, 0.577]];  // down the front leg, round the pocket, down the slanted rear edge
const LOW = [[0.800, 0.576], [0.752, 0.606], [0.540, 0.606], [0.428, 0.552], [0.345, 0.551]];

function sideParts() {
  const blk = TM.texBlack(), out = [], add = (g, m, n) => out.push([g, m, n]);
  // chrome wing: a narrow facet along the top catches the sky, the lower edge is turned under
  { const w = dense(ccw(fillet([...TOP, ...EDGE, ...LOW], [0.016, 0, 0.030, 0, 0.030, 0.0125, 0.0075, 0.0070, 0.040, 0.030, 0.050, 0, 0.0170, 0.030, 0.030, 0.030, 0.030, 0.0175], 7)), 0.012, true), dT = near(TOP), dL = near([EDGE[6], ...LOW]);
    const k = w.map(([s, y]) => [ss(0.012, 0.0005, dT(s, y)) * ss(0.374, 0.410, s), ss(0.012, 0.0005, dL(s, y)) * ss(0.348, 0.384, s)]), W = k.map(([t, l]) => 0.0045 + 0.0070 * t + 0.0115 * l), H = k.map(([t, l]) => 0.0014 + 0.0036 * t + 0.0060 * l), n0 = 0.0030;
    add(ribbon(w, (i) => [[0, -0.020], [0, n0 - H[i] - 0.0016], [0.0008, n0 - H[i] - 0.0004], [0.0024, n0 - H[i]], [W[i], n0], [W[i] + 0.006, n0 - 0.0001]], P, true, false, true), TM.chromeDS(), 'rearBumperChrome');
    add(on(inward(w, (i) => W[i] + 0.0012, true), () => n0, { cell: 0.030, k: 4, roll: 0, skirt: null, step: 0.02, fine: (s) => s > 0.89 && s < 1.10 }), TM.chromeDS(), 'rearBumperChrome'); }
  // pocket let into the corner, a grained frame round its front and top
  { const F = dense(fillet([[1.161, 0.590], [1.161, 0.823], [0.952, 0.824]], [0, 0.040, 0], 8, false), 0.012), r = near([[0.843, 0.565], [0.878, 0.670], [0.903, 0.737], [0.968, 0.823]]);
    add(ribbon(F, () => [[0.0015, -0.012], [0.0015, -0.0032], [0.0056, -0.0032], [0.0070, 0.0004], [0.0080, 0.0012], [0.0220, 0.0012], [0.0240, 0.0002], [0.0265, -0.046]], P), blk, 'bumperPocketFrame');      // a fine dark line between it and the chrome
    const pk = fillet([[1.150, 0.600], [1.146, 0.812], [0.955, 0.8235], [0.898, 0.735], [0.873, 0.670], [0.846, 0.600]], [0, 0.030, 0.030, 0.05, 0, 0], 7);
    add(on(pk, (s, y) => -0.002 - 0.036 * ss(0.004, 0.056, r(s, y)), { cell: 0.012, k: 2, roll: 0, skirt: null }), blk, 'bumperPocket'); }
  // strip under the chrome's front leg, bevelled along its top
  { const L = [[SC, 0.6765], ...dense([[SC - 0.0025, 0.6765], [SC - 0.110, 0.6765]], 0.012)], prof = [[0, -0.030], [0, 0.0010], [0.0235, 0.0120], [0.0250, 0.0125], [0.0620, 0.0125], [0.0645, 0.0110], [0.0645, -0.050]], g = ribbon(L, (i) => prof.map(([d, h]) => [d, h - (i ? 0 : 0.0025)]), P); add(g, blk, 'bumperStrip');
    const v = prof.map(([d, h]) => { const [x, z] = plan(SC, crown(0.6765 - d) - h + 0.0025); return new THREE.Vector2(z, 0.6765 - d); }), e = new THREE.ShapeGeometry(new THREE.Shape(v)); e.rotateY(Math.PI / 2); e.translate(plan(SC)[0], 0, 0); { const p = e.attributes.position; for (let q = 0; q < p.count; q++) p.setZ(q, -p.getZ(q)); const I = e.index.array; for (let q = 0; q < I.length; q += 3) [I[q + 1], I[q + 2]] = [I[q + 2], I[q + 1]]; } add(e, TM.texBlackDS(), 'bumperStripEnd'); }
  // step pad: rounded in plan, three grooves following its outer edge
  { const O = new THREE.CatmullRomCurve3([[-1.258, 0.864], [-1.290, 0.884], [-1.304, 0.935], [-1.301, 0.990], [-1.279, 1.031], [-1.238, 1.051], [-1.192, 1.052], [-1.146, 1.036], [-1.110, 1.013]].map(([x, z]) => new THREE.Vector3(z, x, 0)), false, 'centripetal').getSpacedPoints(44).map((p) => [p.x, p.y]), q = [...O, [0.955, -1.110], [0.930, -1.215], [0.862, -1.240]];
    const T = 0.6700, up = (z, x) => [x, T, z], edge = O.slice(1, -1);
    add(wrapOn(relief(q, [], () => 0, { cell: 0.02, k: 2, roll: 0.007, skirt: (z, x) => -0.058 + 0.020 * ss(-1.170, -1.110, x), step: 0.010 }), up), blk, 'bumperStep');
    for (const c of [0.017, 0.028, 0.039]) add(ribbon(edge, () => [[c, 0], [c + 0.0018, 0.0016], [c + 0.0052, 0.0016], [c + 0.0070, 0]], up), blk, 'bumperStepRib');
    const sh = new THREE.ShapeGeometry(new THREE.Shape(q.map(([z, x]) => new THREE.Vector2(x, z)))); sh.rotateX(Math.PI / 2); sh.translate(0, T - 0.0575, 0); add(sh, TM.texBlackDS(), 'bumperStepUnder'); }
  // round parking sensor: black ring with a silver disc
  { const [s, y] = [0.856, 0.727], a = P(s, y), b = P(s + 0.004, y), t = P(s, y + 0.004), n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(t[0] - a[0], t[1] - a[1], t[2] - a[2])).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n), M = new THREE.Matrix4().compose(new THREE.Vector3(...a).addScaledVector(n, 0.0025), q, new THREE.Vector3(1, 1, 1));
    const lathe = (p) => new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), 28).applyMatrix4(M);
    add(lathe([[0.0165, -0.002], [0.0163, 0.0016], [0.0150, 0.0026], [0.0128, 0.0026], [0.0116, 0.0012]]), blk, 'bumperSensorRing'); add(lathe([[0.0118, 0.0008], [0.0112, 0.0016], [0.0100, 0.0020], [0, 0.0022]]), TM.chromeDS(), 'bumperSensor'); }
  // dark core: nothing shows through between the parts, from behind or from below
  add(patch((u, v) => { const s = 0.30 + (SC - 0.012 - 0.30) * u, L = [[0.026, 0.765 + 0.095 * ss(0.860, 0.905, s)], [0.040, 0.640], [0.040, 0.612 - 0.045 * ss(0.50, 0.42, s)], [0.150, 0.612 - 0.045 * ss(0.50, 0.42, s)]], k = v * 3, i = Math.min(2, Math.floor(k)), t = k - i, d = L[i][0] + (L[i + 1][0] - L[i][0]) * t, y = L[i][1] + (L[i + 1][1] - L[i][1]) * t, q = plan(s, d + 0.0 * y); return [q[0], y, q[1]]; }, 60, 3), TM.texBlackDS(), 'bumperCore');
  return out;
}

export function buildRearBumper(body, out) {
  const root = new THREE.Group(); root.name = 'rearBumper'; body.add(root);
  const blk = TM.texBlack(), put = (g, m, n, p = root) => { const o = new THREE.Mesh(g, m); o.name = n; o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const parts = sideParts(); for (const s of [1, -1]) { const g = new THREE.Group(); g.name = 'rearBumper_' + (s > 0 ? 'R' : 'L'); if (s < 0) g.scale.z = -1; root.add(g); for (const [q, m, n] of parts) put(q, m, n, g); }
  // black middle: flush with the chrome, the plate in a shallow recess with soft sides, a hump over the receiver
  { const rec = sdf([fillet([[-0.262, 0.598], [0.262, 0.598], [0.300, 0.7590], [-0.300, 0.7590]], [0.045, 0.045, 0.02, 0.02], 6)]);
    const c = fillet([[-0.353, 0.549], [-0.105, 0.556], [-0.066, 0.568], [0.066, 0.568], [0.105, 0.556], [0.353, 0.549], [0.382, 0.762], [-0.382, 0.762]], [0.004, 0.02, 0.02, 0.02, 0.02, 0.004, 0, 0], 5);
    put(on(c, (s, y) => -0.034 * ss(-0.002, 0.030, rec(s, y)), { cell: 0.020, k: 2, roll: 0.005, skirt: -0.090, step: 0.016, fine: (s, y) => { const d = rec(s, y); return d > -0.01 && d < 0.036; } }), blk, 'bumperCentre'); }
  // cover on top: a rounded band above the chrome's edge, following its step, and the deck behind it with fore-and-aft ribs on the low part
  { const lift = [[0, 0.778], [0.560, 0.7785], [0.836, 0.784], [0.868, 0.824], [0.899, 0.874], [SC, 0.874]], hi = fillet(lift, [0, 0, 0.030, 0, 0.026, 0], 6, false), lo = fillet([[0, 0.748], [0.560, 0.750], [0.846, 0.754], [0.880, 0.796], [0.912, 0.843], [SC, 0.843]], [0, 0, 0.030, 0, 0.026, 0], 6, false), mir = (L) => L.slice(1).reverse().map(([s, y]) => [-s, y]);
    put(on([...mir(lo), ...lo, ...hi.slice().reverse(), ...mir(hi).reverse()], () => 0.0055, { cell: 0.020, k: 2, roll: 0.0060, skirt: -0.018, step: 0.018 }), TM.texBlackDS(), 'bumperCover');
    const yOf = lkeys(hi.filter((p, i) => !i || p[0] - hi[i - 1][0] > 1e-4)), zs = [], rib = (z) => (z < 0.80 ? 0.0024 * Math.abs(((z / 0.0125) % 1) * 2 - 1) : 0); for (let z = 0; z < 0.80; z += 0.00625) zs.push(z); for (let z = 0.80; z < 0.925; z += 0.007) zs.push(z); zs.push(0.94, 0.96, 0.975, 0.99, 1.0);
    const all = [...zs.slice(1).reverse().map((z) => -z), ...zs], xE = (z) => { const a = Math.abs(z); return a <= L1 ? BX + BOW * (a / L1) ** 2 : CX - Math.sqrt(Math.max(0, RC * RC - (a - CZ) ** 2)); }, rows = [0.012, 0.0215, 0.040, 0.043, 1], nr = rows.length, pos = [], idx = [];
    for (const z of all) for (const k of rows) { const a = Math.abs(z), x0 = xE(z), x1 = a > 0.90 ? -1.016 : D.bedSillX + 0.012; pos.push(k === 1 ? x1 : x0 + k, yOf(a) - 0.0012 - (k > 0.0405 ? 0.0024 - rib(a) : k < 0.02 ? 0.0040 : 0), z); }
    for (let i = 0; i + 1 < all.length; i++) for (let j = 0; j + 1 < nr; j++) { const a = i * nr + j, b = a + nr; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); put(f, TM.texBlackDS(), 'bumperDeck'); }      // deck and cover are two-sided: a one-sided sheet facing the sun throws no shadow, and the exhaust below lay in the sun
  // licence plate, and the three red clearance lamps over it
  { const x = BX + 0.004, y = 0.672, pl = put(new THREE.PlaneGeometry(0.305, 0.1525), plateMat('SIM 350'), 'rearPlate'); pl.rotation.y = -Math.PI / 2; pl.position.set(x, y, 0);
    put(new THREE.BoxGeometry(0.030, 0.135, 0.285).translate(x + 0.0165, y, 0), blk, 'rearPlateMount');
    for (const z of [-0.155, 0, 0.155]) { const m = put(on(fillet([[z - 0.0155, 0.7625], [z + 0.0155, 0.7625], [z + 0.0155, 0.7745], [z - 0.0155, 0.7745]], 0.003, 4), () => 0.0075, { cell: 0.010, k: 2, roll: 0.0020, skirt: 0, step: 0.006 }), null, 'bumperMarker'); out.lamps.markersRear.push(m); } }
  // hitch: receiver tube standing out of a black plate with a chain hole either side (cross tube and side plates: underbody.js)
  { const fb = TM.frameBlack(), ext = (sh, d, x, y, n) => { const g = new THREE.ExtrudeGeometry(sh, { depth: d - 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelOffset: -0.002, bevelSegments: 2, curveSegments: 6 }); g.rotateY(-Math.PI / 2); g.translate(x + d - 0.002, y, 0); return put(g, fb, n); };
    const ring = roundedRectShape(0.089, 0.089, 0.013), hole = new THREE.Path(); hole.setFromPoints(roundedRectShape(0.066, 0.066, 0.006).getPoints(5)); ring.holes.push(hole); ext(ring, 0.095, BX + 0.012, 0.501, 'hitchReceiver');
    put(new THREE.PlaneGeometry(0.068, 0.068).rotateY(-Math.PI / 2).translate(BX + 0.100, 0.501, 0), TM.linerBlack(), 'hitchReceiverInside');
    const pl = new THREE.Shape(fillet([[-0.188, 0.540], [0.188, 0.540], [0.188, 0.412], [-0.188, 0.412]], [0.004, 0.004, 0.020, 0.020], 6).map(([z, y]) => new THREE.Vector2(z, y - 0.476)));
    for (const s of [1, -1]) { const h = new THREE.Path(); h.setFromPoints(fillet([[s * 0.084, 0.429], [s * 0.172, 0.429], [s * 0.172, 0.476], [s * 0.084, 0.476]], 0.019, 6).map(([z, y]) => new THREE.Vector2(z, y - 0.476))); pl.holes.push(h); }
    ext(pl, 0.012, BX + 0.050, 0.476, 'hitchChainPlate'); }
}
