// The hood from below, as it is on a 2023 to 2026 Super Duty: inner panel in body colour with its stamped channels, a black felt blanket with the Ford oval pressed into it and ten clips, the wire
// striker over its window, the rubber seal along the nose, two pairs of rubber buffers, hinge straps, gas struts, a label. No photo of this truck shows it. Every place was worked out from
// two pictures of the same hood (owners' forum, a white F-250): both cameras, the opening angle and 22 parts solved together, most of them within 5 pixels (6 mm).
// Coordinates: X along the truck, z across (+ passenger), h = depth below the hood's skin.
import * as THREE from 'three';
import { mergeGeometries } from '../core/geomfast.js';
import { addStay } from '../core/stays.js';
import { decalTexture } from '../core/textures.js';
import { D, HOOD, NOSE, bowX, hoodRear, hoodSkin, noseX } from './dims.js';
import { drawFordScript } from './ford-oval.js';
import { TM } from './mats.js';
import { Bay } from './engine-bay-kit.js';
import { bayLit, bayMaterials } from './engine-bay-mats.js';
import { patch } from './loft.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, FRONT = 5.215, X0 = D.hoodRearX, Y0 = D.hoodRearY;
const rear = (z) => hoodRear(z) + 0.024, half = (X) => HOOD.shut.zu(X) - 0.007, at = (X, y, z) => [bowX(X, z) - X0, y - Y0, z];
/** The skin with its grooves filled in, smoothed, from a table (2 x 1 cm). Going under everything within 5 cm instead pulled the panel 4 cm down along the sides, into the struts, and copied each groove five times. */
const TABLE = { x: 3.96, z: 0, dx: 0.02, dz: 0.01, nx: 68, nz: 100, h: null };
function table() {
  const { x, dx, dz, nx, nz } = TABLE; let T = new Float32Array(nx * nz); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) T[i * nz + k] = hoodSkin(Math.min(5.235, x + i * dx), Math.min(0.90, k * dz));
  const pass = (f, r) => { const q = new Float32Array(nx * nz); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { let v = f === 'min' ? 1e9 : f === 'max' ? -1e9 : 0, n = 0; for (let d = -r; d <= r; d++) { const m = Math.min(nz - 1, Math.abs(k + d)), t = T[i * nz + m]; if (f === 'mean') { v += t; n++; } else v = Math[f](v, t); } q[i * nz + k] = f === 'mean' ? v / n : v; } T = q; };
  pass('max', 5); pass('min', 5); pass('mean', 2); pass('mean', 2); return (TABLE.h = T);
}
export const flat = (X, z) => {
  const T = TABLE.h || table(), { x, dx, dz, nx, nz } = TABLE, u = Math.max(1, Math.min(nx - 2.001, (X - x) / dx)), v = Math.min(nz - 2.001, Math.abs(z) / dz), i = u | 0, k = v | 0, w = (t) => [((2 - t) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2, ((4 - 3 * t) * t + 1) * t / 2, (t - 1) * t * t / 2], a = w(u - i), b = w(v - k);
  let h = 0; for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) h += a[m] * b[n] * T[(i + m - 1) * nz + Math.abs(k + n - 1)]; return h;
};
const point = (X, z, h) => at(X, flat(X, z) - h, z);

// ---- outline of the blanket: rear edge with two tabs, front edge that comes forward beside the middle
const PAD = { w: (X) => 0.628 + (X - 4.345) * 0.130, back: (a) => 4.352 + 0.016 * ss(0.10, 0.45, a) - 0.030 * Math.exp(-(((a - 0.44) / 0.040) ** 4)), front: (a) => 4.812 + 0.034 * ss(0.17, 0.36, a) - 0.022 * ss(0.46, 0.68, a), r: 0.058 };
const CLIPS = [[4.799, 0.323], [4.690, 0.539], [4.690, 0.135], [4.457, 0.544], [4.441, 0.179]].flatMap(([X, z]) => [[X, z], [X, -z]]), OVAL = [4.565, 0.0510, 0.1500];
/** how far inside the blanket's outline (negative: outside) */
const inPad = (X, a) => { const u = Math.min(X - PAD.back(a), PAD.front(a) - X), s = PAD.w(X) - a, r = PAD.r; return u < r && s < r ? r - Math.hypot(r - u, r - s) : Math.min(u, s); };
// ---- stamped channels of the inner panel: [X, z, X, z, half width, height (+ toward you)], the same on both sides
const BEADS = [[5.150, 0.187, 5.022, 0.187, 0.011, -0.007], [5.004, 0.262, 5.004, 0.128, 0.012, -0.007], [5.004, 0.165, 4.925, 0.165, 0.011, -0.007], [5.150, 0, 5.050, 0, 0.010, -0.006],
  [5.150, 0.385, 5.075, 0.380, 0.012, 0.006], [5.150, 0.470, 5.075, 0.462, 0.012, 0.006], [5.140, 0.735, 5.010, 0.735, 0.012, 0.006], [4.985, 0.655, 4.985, 0.800, 0.013, 0.007], [4.700, 0.735, 4.700, 0.815, 0.011, -0.006], [4.560, 0.722, 4.560, 0.800, 0.011, -0.006], [4.870, 0.735, 4.870, 0.805, 0.011, -0.006],
  ...[0.150, 0.225, 0.300, 0.560, 0.640].map((z) => [hoodRear(z) + 0.034, z, hoodRear(z) + 0.085, z, 0.009, -0.006]), [hoodRear(0) + 0.030, 0.030, hoodRear(0) + 0.090, 0, 0.020, -0.006], [4.888, 0.560, 4.868, 0.420, 0.012, 0.005], [4.300, 0.560, 4.318, 0.300, 0.012, 0.004]];
const seg = (X, a, [p, q, r, s]) => { const dx = r - p, dz = s - q, t = Math.min(1, Math.max(0, ((X - p) * dx + (a - q) * dz) / (dx * dx + dz * dz))); return Math.hypot(X - p - dx * t, a - q - dz * t); };
/** depth of the inner panel below the skin */
export const depth = (X, z) => {
  const a = Math.abs(z), rim = half(X) - a; let h = 0.014 + 0.020 * ss(0.016, 0.042, rim);                                         // the hem lies on the skin, inside it a hollow frame
  h -= 0.012 * ss(-0.014, 0.012, inPad(X, a));                                                                                                                             // the bay the blanket lies in
  const bu = X - 4.889, bs = (0.342 + (X - 4.9) * 0.16 - a) * 0.95, br = 0.055, box = bu < br && bs < br ? br - Math.hypot(br - bu, br - bs) : Math.min(bu, bs); h += 0.015 * ss(0, 0.030, box) * ss(0, 0.03, rim);                                                 // the raised field round the striker
  for (const b of BEADS) { if (Math.abs(X - (b[0] + b[2]) / 2) > 0.12 || Math.abs(a - (b[1] + b[3]) / 2) > 0.12) continue; h += b[5] * ss(b[4], b[4] * 0.3, seg(X, a, b)); }
  return h;
};
/** (not among the ready-made shapes: 0.03 s to work out, 0.4 MB to fetch) */
function panelNow() {
  const g = patch((u, v) => { const zu = half(4.03 + (FRONT - 4.03) * u), z = (v - 0.5) * 2 * zu, a = rear(z), X = a + (FRONT - a) * u; return point(X, z, depth(X, z)); }, 128, 226);
  g.deleteAttribute('uv'); return g;
}
/** the blanket: soft, thin at its edge, drawn in at the clips, the oval's rim and lettering pressed into it (`press`: 0 … 1 at a place of the oval, or null) */
function padNow(oval = null) {
  const top = (X, z) => { const a = Math.abs(z), e = inPad(X, a); let h = 0.024 + 0.013 * ss(0, 0.016, e) + 0.0030 * Math.sin(X * 23 + z * 9) * Math.sin(z * 17 - X * 5) * ss(0.02, 0.10, e); for (const [cx, cz] of CLIPS) { const d = Math.hypot(X - cx, z - cz); if (d < 0.09) h -= 0.0070 * Math.exp(-((d / 0.030) ** 2)); } return h; };
  if (oval) { const { w, h: H, data } = oval, [cx, a, b] = OVAL, px = (u, v) => data[Math.min(H - 1, Math.max(0, Math.round(v * (H - 1)))) * w + Math.min(w - 1, Math.max(0, Math.round(u * (w - 1))))];
    return patch((u, v) => { const X = cx + (u - 0.5) * 2.2 * a, z = -(v - 0.5) * 2.2 * b, q = Math.hypot((X - cx) / a, z / b), s = 0.5 + (X - cx) / (2 * a), r = 0.5 - z / (2 * b), let1 = q < 0.93 ? px(r, 1 - s) : 0; return point(X, z, top(X, z) + 0.0004 * ss(1.10, 1.04, q) - 0.0030 * Math.exp(-(((q - 1) / 0.045) ** 2)) + 0.0022 * let1); }, 60, 170, { flip: true }); }
  return patch((u, v) => { const t = v * 2 - 1, b0 = PAD.back(0.3), X1 = PAD.front(0.3), zu = PAD.w(b0 + (X1 - b0) * u), a = Math.abs(t) * zu, B = PAD.back(a), F = PAD.front(a), X = B + (F - B) * u, d = Math.min(X - B, F - X), r = PAD.r, k = d < r ? r - Math.sqrt(Math.max(0, r * r - (r - d) ** 2)) : 0, z = t * (PAD.w(X) - k); return point(X, z, top(X, z)); }, 74, 150);
}

/** Everything under the skin, in the frame of the hood's pivot. root: the truck, for the struts' feet. Gives { group, pose(angle) }. */
export function buildHoodUnder(pivot, root, nose) {
  // the light of the open engine bay falls on it (engine-bay-mats.js): less of it far back in the wedge between hood and cowl. One mesh per material, every piece with its own colour
  const group = new THREE.Group(); group.name = 'hoodUnder'; pivot.add(group); const M = bayMaterials(), B = new Bay(), PAINT = 0x1c2d4d;
  // corners are shared (an index for every piece): written out one by one the panel alone took 8 MB of a phone's memory
  const bare = (g) => { const q = g; if (!q.index) q.setIndex(Array.from({ length: q.attributes.position.count }, (_, i) => i)); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); return q; }, join = (L) => mergeGeometries(L.map(bare));
  const put = (m, g, tint, open = 1) => { const q = B.put(m, bare(g), tint, { free: true }), P = q.attributes.position, c = q.userData.c; for (let i = 0; i < P.count; i++) c[i * 4 + 3] = open * (0.42 + 0.58 * ss(-0.05, 0.75, P.getX(i))); return q; };
  // a frame on the panel: x toward the driver, y toward the nose, z out of the panel toward you
  const frame = (X, z, h, spin = 0) => { const e = 0.004, v = (p) => new THREE.Vector3(...p), a = v(point(X + e, z, h)).sub(v(point(X - e, z, h))).normalize(), b = v(point(X, z + e, h)).sub(v(point(X, z - e, h))).normalize(), n = a.clone().cross(b).normalize(), r = b.negate(), u = n.clone().cross(r).normalize(); return new THREE.Matrix4().makeBasis(r, u, n).setPosition(...point(X, z, h)).multiply(new THREE.Matrix4().makeRotationZ(spin)); };
  const on = (g, X, z, h = depth(X, z), spin = 0) => g.applyMatrix4(frame(X, z, h, spin)), disc = (r, t, seg = 20) => new THREE.CylinderGeometry(r * 0.86, r, t, seg).rotateX(Math.PI / 2).translate(0, 0, t / 2), slot = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return s; };
  const both = (f) => [f(1), f(-1)].flat();
  put(M.paint, panelNow(), PAINT); put(M.paint, nose, PAINT);
  // blanket, its oval, its clips
  put(M.fleece, padNow(), 0x3b3c3f);
  { const w = 384, h = 130, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); drawFordScript(g, w, h); const p = g.getImageData(0, 0, w, h).data, data = new Float32Array(w * h); for (let i = 0; i < data.length; i++) data[i] = p[i * 4 + 3] / 255;
    put(M.fleece, padNow({ w, h, data }), 0x3b3c3f); }
  put(M.mould, join(CLIPS.map(([X, z]) => on(new THREE.SphereGeometry(0.0145, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.30), X, z, 0.0305))), 0x1c1c1e);
  // windows and holes in the panel: what lies behind them is dark
  const holes = [on(new THREE.ShapeGeometry(slot(0.100, 0.074, 0.010), 5), 4.987, 0, depth(4.987, 0) + 0.0007), ...both((s) => [on(new THREE.ShapeGeometry(slot(0.066, 0.021, 0.003), 4), 4.214, s * 0.464, depth(4.214, 0.464) + 0.0009, s * 0.12), on(new THREE.ShapeGeometry(slot(0.030, 0.022, 0.002), 3), 4.603, s * 0.784, depth(4.603, 0.784) + 0.0009), on(new THREE.CircleGeometry(0.0085, 18), 4.860, s * 0.117, depth(4.860, 0.117) + 0.0009), on(new THREE.CircleGeometry(0.0065, 14), 5.135, s * 0.690, depth(5.135, 0.690) + 0.0009), on(new THREE.CircleGeometry(0.0050, 12), 4.130, s * 0.760, depth(4.130, 0.760) + 0.0009)])]; put(M.mould, join(holes), 0x020202, 0.05);
  // the striker: one bent wire, flattened and bolted at both ends, its loop hanging down over the window
  { const h0 = depth(4.987, 0.09), P = [[5.020, 0.112, 0.0050], [5.020, 0.030, 0.0055], [5.018, 0.010, 0.0110], [5.012, 0.004, 0.0360], [4.995, 0.002, 0.0480], [4.975, -0.002, 0.0480], [4.962, -0.004, 0.0360], [4.956, -0.010, 0.0110], [4.955, -0.030, 0.0055], [4.955, -0.100, 0.0050]].map(([X, z, n]) => new THREE.Vector3(...point(X, z, h0 + n)));
    const wire = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, 'centripetal'), 70, 0.0048, 10), feet = [[5.020, 0.118], [4.955, -0.106]].flatMap(([X, z]) => [on(new THREE.CylinderGeometry(0.0125, 0.0125, 0.0040, 22).rotateX(Math.PI / 2), X, z, h0 + 0.0030), on(new THREE.CylinderGeometry(0.0070, 0.0070, 0.0065, 6).rotateX(Math.PI / 2), X, z, h0 + 0.0075)]); put(M.gloss, join([wire, ...feet]), 0x17181a); }
  // rubber: the seal along the inside of the nose, a fat lip with a square foot, and two buffers near each front corner
  { const Zs = Array.from({ length: 41 }, (_, i) => -0.640 + 0.032 * i), line = (dx, dy) => Zs.map((z) => { const y = Math.max(1.300, NOSE.lampTop + 0.045); return new THREE.Vector3(...at(noseX(y) - 0.047 + dx, y + dy, z)); }), tube = (L, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L), 80, r, 10);
    const cone = () => new THREE.CylinderGeometry(0.0100, 0.0135, 0.0240, 20).rotateX(Math.PI / 2).translate(0, 0, 0.0120), tip = () => new THREE.CylinderGeometry(0.0045, 0.0045, 0.0010, 12).rotateX(Math.PI / 2).translate(0, 0, 0.0246);
    put(M.mould, join([tube(line(-0.002, 0), 0.0125), tube(line(0.007, 0.0130), 0.0075), ...both((s) => [[5.085, 0.712], [5.100, 0.759]].flatMap(([X, z]) => [on(cone(), X, s * z), on(tip(), X, s * z)]))]), 0x161719); }
  // hinge: a strap in body colour with a raised rib, two nuts on it, its arm running down into the corner between cowl and fender
  { const strap = (s) => { const on2 = [[4.262, 0.8165], [4.180, 0.8190], [4.100, 0.8230]].map(([X, z]) => { const q = point(X, z, depth(X, z) + 0.0025); q[2] = s * z; return new THREE.Vector3(...q); }), free = [[0.0850, -0.0500, 0.8260], [0.0350, -0.0600, 0.8300], [-0.0050, -0.0830, 0.8330], [-0.0420, -0.1130, 0.8340]].map(([x, y, z]) => new THREE.Vector3(x, y, s * z)), W = [0.017, 0.0215, 0.0215, 0.0190, 0.0160, 0.0150, 0.0140], C = new THREE.CatmullRomCurve3([...on2, ...free], false, 'centripetal');
      return patch((u, v) => { const p = C.getPoint(u), t = C.getTangent(u), k = u * (W.length - 1), i = Math.min(W.length - 2, Math.floor(k)), w = W[i] + (W[i + 1] - W[i]) * (k - i), a = (v - 0.5) * 2, n = new THREE.Vector3(-t.y, t.x, 0).normalize(); if (n.y > 0 && u < 0.5) n.negate(); if (u >= 0.5 && n.x < 0 && n.y > 0) n.negate(); const lip = 0.0050 * ss(0.80, 0.98, Math.abs(a)) + 0.0030 * ss(0.34, 0.10, Math.abs(a)); return [p.x + n.x * lip, p.y + n.y * lip, p.z + a * w]; }, 44, 26); };
    const back = (g) => { const q = g.clone(), I = q.index.array, n = q.attributes.normal; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; return q; };
    put(M.paint, join(both(strap).flatMap((g) => [g, back(g)])), PAINT); put(M.steel, join(both((s) => [[4.218, 0.819], [4.079, 0.827]].flatMap(([X, z]) => [on(disc(0.0130, 0.0022, 22), X, s * z, depth(X, z) + 0.0060), on(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0085, 6).rotateX(Math.PI / 2).translate(0, 0, 0.0045), X, s * z, depth(X, z) + 0.0078)]))), 0x9fa1a3); }
  // label, passenger side
  { const m = bayLit(new THREE.MeshStandardMaterial({ name: 'hoodLabel', roughness: 0.5, normalMap: M.print.normalMap, roughnessMap: M.print.roughnessMap, map: decalTexture('truck_hoodLabel', 256, 640, (g, w, h) => { g.fillStyle = '#e9e9e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#26282b'; g.font = 'bold 30px Arial'; g.fillText('Ford', 18, 40); g.font = '15px Arial'; g.fillText('IMPORTANT VEHICLE INFORMATION', 18, 70, w - 36); for (let i = 0; i < 15; i++) g.fillRect(18, 92 + i * 22, (w - 40) * (0.55 + ((i * 7919) % 41) / 100), 5); for (let i = 0; i < 6; i++) g.strokeRect(18, 440 + i * 28, w - 36, 28); for (let i = 0, x = 60; x < 180; i++) { const d = 2 + (i * 31) % 4; g.fillRect(x, 612, d, 20); x += d + 3; } }) }));
    m.map.userData.own = true; B.put(m, on(new THREE.PlaneGeometry(0.0560, 0.1500), 4.405, 0.7470, depth(4.405, 0.747) + 0.0035, -0.13), 0xffffff, { free: true, ao: 0.75 }); }
  // gas struts: the tube on the folded rail of the inner fender (engine-bay-pass.js), the rod up to a ball on the hood. 24.5 cm shut, 44.5 cm open, as in the picture; shut they lie under the hood's frame
  const TUBE = 0.2140, ROD = 0.2335, BALL = 0.0205, black = TM.satinBlack(), axis = (a, b, r0, r1) => new THREE.CylinderGeometry(r1, r0, b - a, 18).translate(0, (a + b) / 2, 0);
  const stays = [1, -1].map((s) => { const A = new THREE.Vector3(4.180, 1.405, s * 0.835), sit = new THREE.Vector3(...point(4.420, 0.8160, depth(4.420, 0.816))), tip = new THREE.Vector3(...point(4.420, 0.8160, depth(4.420, 0.816) + BALL)); sit.z *= s; tip.z *= s;
    const E = new THREE.Vector3(), g = new THREE.Group(), slide = new THREE.Group(); g.name = 'hoodStrut'; slide.name = 'hoodStrutSlide'; g.position.copy(A); root.add(g); g.add(slide);      // tube and rod slide in each other: two moving parts for merge.js
    const head = () => new THREE.SphereGeometry(0.0072, 14, 10), tube = new THREE.Mesh(join([head(), axis(0.004, 0.024, 0.0058, 0.0080), axis(0.022, TUBE - 0.006, 0.0095, 0.0095), axis(TUBE - 0.006, TUBE, 0.0095, 0.0078)]), black), rod = new THREE.Mesh(join([head(), axis(-0.024, -0.004, 0.0052, 0.0072), axis(-ROD, -0.020, 0.0041, 0.0041)]), black);
    tube.name = 'hoodStrutTube'; rod.name = 'hoodStrutRod'; tube.castShadow = rod.castShadow = true; g.add(tube); slide.add(rod);
    put(M.gloss, on(new THREE.CylinderGeometry(0.0042, 0.0100, BALL, 16).rotateX(Math.PI / 2).translate(0, 0, BALL / 2), 4.420, s * 0.8160), 0x17181a);
    const stud = new THREE.Mesh(join([new THREE.CylinderGeometry(0.0045, 0.0045, 0.0265, 12).translate(0, -0.0133, 0), new THREE.CylinderGeometry(0.0110, 0.0125, 0.0060, 6).translate(0, -0.0238, 0)]), black); stud.name = 'hoodStrutStud'; stud.position.copy(A); root.add(stud);
    return { s, g, slide, tube, rod, A, B: E, tip, sit, stud }; });
  // one mesh per material (merge.js would drop the pieces' own colours, and without them they are black)
  for (const [m, list] of B.bins) { for (const g of list) { g.setAttribute('color', new THREE.BufferAttribute(Uint16Array.from(g.userData.c, (v) => Math.min(1, Math.max(0, v)) * 65535 + 0.5), 4, true)); g.userData = {}; } const g = list.length > 1 ? mergeGeometries(list) : list[0]; if (g.index.array instanceof Uint32Array && g.attributes.position.count < 65536) g.setIndex(new THREE.BufferAttribute(Uint16Array.from(g.index.array), 1));
    const o = new THREE.Mesh(g, m); o.name = 'hoodUnder_' + m.name; o.receiveShadow = true; o.userData.noMerge = true; group.add(o); }
  const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), pose = () => { pivot.updateMatrix(); for (const q of stays) { q.B.copy(q.tip).applyMatrix4(pivot.matrix); d.copy(q.B).sub(q.A); q.slide.position.y = d.length(); q.g.quaternion.setFromUnitVectors(up, d.normalize()); } };
  pose(); const held = stays.map((q) => addStay({ name: `hood ${q.s < 0 ? 'driver' : 'passenger'}`, space: root, a: q.A, b: q.B, foot: [q.A.x, q.A.y - 0.0266, q.A.z], move: pivot, tip: q.sit.toArray(), tube: q.tube, rod: q.rod, radius: 0.0095, own: ['bayGloss', 'satinBlack'] }));      // act: controls.js
  return { group, held, moving: [group, ...stays.flatMap((q) => [q.g, q.slide])], pose, show: (on) => { group.visible = on; for (const q of stays) q.g.visible = q.stud.visible = on; } };
}
