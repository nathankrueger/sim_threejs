// Top of the instrument panel, one moulded skin from the seam behind the pod's hood to the windshield (0111, 7664, 1527, 7875,
// 7874, 5490): a soft hump round the head-up display's opening in front of the driver, a raised pad with a finely ribbed top and
// the sun sensor in the middle, a leaf-shaped side demister in the driver's corner (7874 and 5490 show none on the other side), defroster slots along the glass, and on the passenger
// side the airbag's lid with one seam: along the front roll, round its corner and forward to the glass. The roll stands as far out
// as the vent's brushed band and closes its end. Only the left end of the defroster slots shows in a photo (1527); their length is inferred.
import * as THREE from 'three';
import { relief, wrapOn, fillet, dense } from './sculpt.js';
import { DM, ss, lerp } from './dash-kit.js';
import { indoors } from './mats.js';

/** Smooth monotone curve through [x, v] points. */
function mono(P) {
  const n = P.length, d = P.slice(1).map((p, i) => (p[1] - P[i][1]) / (p[0] - P[i][0])), m = P.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => { if (x <= P[0][0]) return P[0][1] + m[0] * (x - P[0][0]); if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, u = 1 - t; return (1 + 2 * t) * u * u * P[i][1] + t * u * u * h * m[i] + t * t * (3 - 2 * t) * P[i + 1][1] - t * t * u * h * m[i + 1]; };
}
const smax = (a, b, e) => 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + e * e));

/** o: the pod's frame { FX, FY, sT, cT }, the spine's offset d and depth c where the skin takes over. */
export function buildDashTop(g, { FX, FY, sT, cT, d: D0, c: C0, label, labelMesh }) {
  const add = (geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = o.receiveShadow = true; o.userData.fine = true; g.add(o); return o; };
  const pad = indoors(DM.pad()), dark = DM.cavity(), slat = DM.dull();
  // -------------------------------------------------------------- the height of the skin
  const flat = mono([[3.40, 1.5258], [3.50, 1.5254], [3.60, 1.5210], [3.70, 1.5166], [3.80, 1.5128], [3.96, 1.5075]]);
  const side = (x, z) => flat(x) - 0.010 * ss(0.80, 0.872, Math.abs(z)) * (1 - ss(3.55, 3.85, x));
  const yS = FY + (0.248 + D0) * cT + C0 * sT, xS = FX + (0.248 + D0) * sT - C0 * cT, spine = mono([[xS, yS], [xS + 0.03, yS - 0.0040], [3.62, yS - 0.0095], [3.70, yS - 0.0180], [3.79, yS - 0.0345], [3.87, yS - 0.0560], [3.96, yS - 0.0800]]);
  const RL = 0.082 + D0, RR = 0.060 + D0, ZL = -0.552, ZR = 0.180, shoulder = (z) => { const [t, r] = z < ZL ? [ZL - z, RL] : [z - ZR, RR]; return t <= 0 ? 0 : t < r * 0.97 ? r - Math.sqrt(r * r - t * t) : r * 0.757 + (t - r * 0.97) * 4; };
  const xStart = (z) => xS - shoulder(z) * sT;                    // where the skin begins behind the spine
  const HUD = { z: -0.425, w: 0.160, x0: 3.612, x1: 3.706 };
  const hump = (x, z) => { const dz = Math.max(0, Math.abs(z - HUD.z) - HUD.w) * 0.58, dx = x < HUD.x0 ? (HUD.x0 - x) * 0.34 : Math.max(0, x - HUD.x1) * 1.0, e = 0.010; return 1.5815 + 0.05 * (x - 3.60) - (Math.sqrt(dz * dz + dx * dx + e * e) - e); };
  const H = (x, z) => {
    const y0 = side(x, z), xs = xStart(z); if (x < xs - 0.010) return y0; const k = ss(0, 0.05, x - xs), y1 = smax(y0, spine(x) - shoulder(z) * cT, 0.0005 + 0.014 * k);
    return y1 + (smax(y1, hump(x, z), 0.012) - y1) * k;
  };
  // the front roll of the passenger side: the skin runs over it and back under, its right end rounded
  const X1 = 3.430, ROLL = new THREE.CatmullRomCurve3([[3.450, 1.52575], [X1, 1.5257], [3.4185, 1.5244], [3.4102, 1.5204], [3.4048, 1.5140], [3.4021, 1.5060], [3.4014, 1.4975], [3.4027, 1.4895], [3.4064, 1.4825], [3.4124, 1.4774], [3.4200, 1.4748], [3.4350, 1.4738], [3.4680, 1.4736]].map(([x, y]) => new THREE.Vector3(x, y, 0))).getSpacedPoints(120);
  const RS = [0]; for (let i = 1; i < ROLL.length; i++) RS.push(RS[i - 1] + ROLL[i].distanceTo(ROLL[i - 1])); const s1 = 0.020, LR = RS[120] - s1, rollAt = (s) => { let i = 1; while (i < 120 && RS[i] < s) i++; const t = (s - RS[i - 1]) / (RS[i] - RS[i - 1]); return [lerp(ROLL[i - 1].x, ROLL[i].x, t), lerp(ROLL[i - 1].y, ROLL[i].y, t)]; };
  const ZA = 0.2768, ZE = 0.6535, end = (z) => { const r = z > 0.5 ? 0.007 : 0.005, t = z > 0.5 ? z - (ZE - r) : ZA + r - z; return t <= 0 ? 0 : r - Math.sqrt(Math.max(0, r * r - t * t)); };
  const P = (z, x) => { if (x >= X1) return [x, H(x, z), z]; const [px, py] = rollAt(s1 + X1 - x), k = ss(X1, X1 - 0.03, x); return [px + end(z) * k * (px < 3.43 ? 1 : 0), py, z]; };
  const xEnd = (z) => { const a = Math.abs(z), f = a < 0.62 ? a : 0.62 + (a - 0.62) * 0.62; return 3.918 + 0.04 * (1 - (f / 0.805) ** 2) - 0.008; };      // under the glass, behind the cowl's black edge

  // ------------------------------------------------------------------- outlines (z, x)
  const foot = (x) => { let a = 0.20, b = 0.32; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (spine(x) - shoulder(m) * cT > side(x, m)) a = m; else b = m; } return a; };
  const XB = 3.470, SX = 3.489, G = 0.0008, xRear = (z) => xEnd(z) - 0.088;
  const zf0 = foot(xS + 0.004) + 0.0008, footL = Array.from({ length: 14 }, (_, i) => { const x = xStart(zf0) + 0.004 + (3.80 - xStart(zf0)) * i / 13; return [Math.max(foot(x) + 0.0012 + 0.003 * ss(3.53, 3.58, x), 0.262 + 0.02 * ss(3.60, 3.80, x)), x]; });
  const right = [[0.578, SX], [0.6380, 3.545], [0.6560, 3.68], [0.6660, xRear(0.666)]];
  const ZC = zf0 + 0.0006, lid = (o) => fillet([[ZC + o, SX + o], [right[0][0], SX + o], ...right.slice(1, 3).map(([z, x]) => [z - o, x]), [right[3][0] - o, right[3][1] - o], [0.45, xRear(0.45) - o], [footL[13][0] + o, xRear(footL[13][0]) - o], ...footL.slice(0, 13).reverse().filter((_, i) => i % 3 === 0 || i === 12).map(([z, x]) => [z + o, x])], [0.003, 0.040, 0.045, 0.10, 0.030, 0.2, 0.030, 0.05, 0.05, 0.05, 0.05, 0.002], 8);
  const cut = Array.from({ length: 60 }, (_, i) => { const z = -0.6690 + (zf0 + 0.6690) * i / 59; return [z, xStart(z)]; });
  const L0 = lid(-G), iA = L0.reduce((b, p, i) => (Math.hypot(p[0] - ZC, p[1] - SX) < Math.hypot(L0[b][0] - ZC, L0[b][1] - SX) ? i : b), 0), notch = [...L0.slice(iA), ...L0.slice(0, iA)].reverse();    // from the pod's corner back along the flank, round the lid, home along the roll
  const rear = Array.from({ length: 41 }, (_, i) => { const z = 0.872 - 1.744 * i / 40; return [z, xEnd(z)]; });
  const outline = [[-0.872, XB], [-0.6690, XB], ...cut, ...notch.filter((p) => p[1] > SX - 0.002), [ZC, SX - G], [ZC + 0.0004, SX - 0.006], [ZA, SX - 0.016], [ZA, X1 - LR], [ZE, X1 - LR], [ZE, XB], [0.872, XB], ...rear];

  const hud = fillet([[HUD.z - 0.146, 3.626], [HUD.z + 0.146, 3.626], [HUD.z + 0.139, 3.698], [HUD.z - 0.139, 3.698]], 0.009, 6);
  // side demister: a leaf lying across the corner, near tip outside; q: 0..1 along it, w: -1..1 across
  const leaf = (sd) => { const a = [0.842, 3.578], b = [0.706, 3.688], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = [dy / l, -dx / l]; return (q, w) => { const h = 0.0250 * Math.sin(Math.PI * Math.min(1, Math.max(0, q)) ** 0.85) ** 0.8, k = w * h + 0.008 * Math.sin(Math.PI * q); return [sd * (a[0] + dx * q + n[0] * k), a[1] + dy * q + n[1] * k]; }; };
  const leafLoop = (sd, k = 1) => { const f = leaf(sd), o = []; for (let i = 0; i <= 24; i++) o.push(f(0.012 + 0.976 * i / 24, k)); for (let i = 24; i >= 0; i--) o.push(f(0.012 + 0.976 * i / 24, -k)); return o; };
  const slotX = (z) => xEnd(z) - 0.052, slot = (sd, w = 0.0085) => { const Z = Array.from({ length: 21 }, (_, i) => sd * (0.055 + 0.625 * i / 20)); return [...Z.map((z) => [z, slotX(z) - w]), ...Z.reverse().map((z) => [z, slotX(z) + w])]; };
  const holes = [hud, leafLoop(-1), slot(1), slot(-1)], ccw = (L) => { let A = 0; L.forEach((p, i) => { const q = L[(i + 1) % L.length]; A += p[0] * q[1] - q[0] * p[1]; }); return A > 0 ? L : L.slice().reverse(); };
  const opt = { cell: 0.0165, k: 3, roll: 0.0022, step: 0.008, fine: (z, x) => x < 3.445 || (x < 3.88 && z > -0.72 && z < 0.31) };
  add(wrapOn(relief(ccw(outline), holes.map(ccw), () => 0, { ...opt, skirt: (z, x) => (x < X1 + 0.03 ? -0.030 : x < XB + 0.006 ? -0.045 : -0.016), holeSkirt: -0.014 }), P), pad, 'dashTop');
  add(wrapOn(relief(ccw(lid(G)), [], () => 0, { ...opt, skirt: -0.010 }), P), pad, 'airbagLid');
  // a dark strip under the seam, so nothing shows through it
  { const L = dense(lid(0), 0.012, true), pos = [], idx = [], n = L.length; L.forEach(([z, x], i) => { const a = L[(i - 1 + n) % n], b = L[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(b[1] - a[1]) / l * 0.010, -(b[0] - a[0]) / l * 0.010]; for (const s of [-1, 1]) { const q = P(z + m[0] * s, Math.max(X1, x + m[1] * s)); pos.push(q[0], Math.min(q[1], P(z, x)[1]) - 0.0062, q[2]); } }); for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); add(q, dark, 'airbagSeam').castShadow = false; }
  { const o = labelMesh(label('airbagPad', 260, 50, (c) => { c.font = '600 34px Arial'; c.fillStyle = 'rgba(8,8,9,0.8)'; c.letterSpacing = '4px'; c.fillText('AIRBAG', 130, 26); }), 0.034, 0.0065); o.name = 'airbagText'; o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, -0.03, 0).normalize(), new THREE.Vector3(0.03, 1, 0).normalize())); o.position.set(3.5035, H(3.5035, 0.555) + 0.0007, 0.555); g.add(o); }

  // ------------------------------------------------------------------- in the openings
  const floor = (loop, dy, m, name) => { const L = ccw(loop), pos = L.flatMap(([z, x]) => { const y = H(x, z); return [x, y - dy, z]; }), tri = THREE.ShapeUtils.triangulateShape(L.map(([z, x]) => new THREE.Vector2(z, x)), []), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(L.length * 2), 2)); q.setIndex(tri.flat()); q.computeVertexNormals(); if (q.attributes.normal.getY(0) < 0) { q.setIndex(tri.flatMap(([a, b, c]) => [a, c, b])); q.computeVertexNormals(); } const o = add(q, m, name); o.castShadow = false; return o; };
  const grow = (L, k) => { const c = L.reduce((a, p) => [a[0] + p[0] / L.length, a[1] + p[1] / L.length], [0, 0]); return L.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]); };
  { // the projector's well: walls going down to a dark glass that leans toward the windshield
    const at = (L, dy) => L.map(([z, x]) => [x, H(x, z) - dy - 0.10 * (x - 3.626), z]), A = at(hud, 0.0115), B = at(grow(hud, 0.97), 0.034), n = hud.length, pos = [...A, ...B].flat(), idx = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, j, n + i, j, n + j, n + i); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); add(q, dark, 'hudWell').castShadow = false;
    const o = floor(grow(hud, 0.99), 0.030, DM.piano(), 'hudGlass'); const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - 0.10 * (p.getX(i) - 3.626)); o.geometry.computeVertexNormals();
  }
  const bars = (list, h, w, m, name) => { const o = new THREE.InstancedMesh(new THREE.BoxGeometry(1, h, w), m, list.length), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(); list.forEach(([a, b], i) => { X.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = X.length(); X.multiplyScalar(1 / l); Z.crossVectors(X, Y).normalize(); const U = new THREE.Vector3().crossVectors(Z, X); M.makeBasis(X.clone().multiplyScalar(l), U, Z); M.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.setMatrixAt(i, M); }); o.name = name; o.receiveShadow = true; g.add(o); return o; };
  const fit = (z) => { const a = Math.abs(z); return a < 0.62 ? z : Math.sign(z) * (0.62 + (a - 0.62) * 0.62); };       // instances are not drawn in with the dash's ends (fitToBody), so they are placed there
  for (const sd of [1, -1]) {
    if (sd < 0) { floor(leafLoop(sd, 1.15), 0.0105, dark, 'demisterWell'); const f = leaf(sd), L = []; for (let i = 0; i < 27; i++) { const q = 0.045 + 0.91 * i / 26, a = f(q - 0.030, 1.0), b = f(q + 0.030, -1.0), y = (p) => H(p[1], p[0]) - 0.0024; L.push([[a[1], y(a), fit(a[0])], [b[1], y(b), fit(b[0])]]); } bars(L, 0.0040, 0.0014, slat, 'demisterSlats'); }
    floor(slot(sd, 0.0105), 0.0110, dark, 'defrostWell'); const V = []; for (let z = 0.063; z < 0.676; z += 0.0125) { const x = slotX(z); V.push([[x - 0.0090, H(x - 0.009, sd * z) - 0.0030, fit(sd * z)], [x + 0.0090, H(x + 0.009, sd * z) - 0.0030, fit(sd * z)]]); } bars(V, 0.0050, 0.0014, slat, 'defrostVanes');
  }

  // ------------------------------------------------------------------- the ribbed pad in the middle, sun sensor in its front edge
  {
    const zc = 0.030, xa = 3.596, xb = 3.706, o = fillet([[zc - 0.158, xa], [zc + 0.158, xa], [zc + 0.186, xb], [zc - 0.186, xb]], [0.022, 0.022, 0.034, 0.034], 8), T = (x, z) => 1.5830 - 0.055 * (x - 3.60) - 0.10 * Math.max(0, Math.abs(z - zc) - 0.10) ** 2, Q = (z, x) => [x, T(x, z), z];
    add(wrapOn(relief(ccw(o), [], () => 0, { cell: 0.02, k: 3, roll: 0.0085, step: 0.008, skirt: -0.040 }), Q), pad, 'dashTray');
    const xf = (z) => 3.6300 + 0.010 * ((z - zc) / 0.15) ** 2, half = (x) => 0.150 + 0.026 * (x - 3.61) / 0.09, L = [], zone = []; for (let i = 0; i <= 24; i++) { const z = zc - 0.158 + 0.316 * i / 24; zone.push([z, xf(z)]); } zone.push([zc + half(3.694), 3.694], [zc - half(3.694), 3.694]);
    const w = floor(zone, 0, dark, 'trayRibBase'); { const p = w.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, T(p.getX(i), p.getZ(i)) + 0.0004); w.geometry.computeVertexNormals(); }
    for (let z = zc - 0.168; z <= zc + 0.1681; z += 0.0040) { const u = Math.abs(z - zc), a = Math.max(xf(z), 3.61 + (u - 0.150) / 0.026 * 0.09); if (a < 3.688) L.push([[a, T(a, z) + 0.0007, z], [3.6945, T(3.6945, z) + 0.0007, z]]); } bars(L, 0.0014, 0.0027, pad, 'trayRibs');
    const sz = zc + 0.004, n = new THREE.Vector3(-0.72, 0.69, 0).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), c = new THREE.Vector3(xa + 0.0030, T(xa, sz) - 0.0024, sz);
    const collar = add(new THREE.CylinderGeometry(0.0130, 0.0140, 0.006, 40).rotateX(Math.PI / 2), pad, 'sunSensorCollar'), ring = add(new THREE.TorusGeometry(0.0112, 0.0013, 8, 40), DM.frame(), 'sunSensorRing'), eye = add(new THREE.SphereGeometry(0.0104, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.42), DM.piano(), 'sunSensor');
    for (const [o2, k] of [[collar, 0.0010], [ring, 0.0042], [eye, 0.0036]]) { o2.quaternion.copy(q); o2.position.copy(c).addScaledVector(n, k); }
  }
  return { H };
}
