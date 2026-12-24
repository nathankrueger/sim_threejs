// What stands in the kitchen-side cabinets in the photos: wardrobe (3071), pantry (3108), the middle and over-hood uppers (3091).
// Plain colours instead of brands. Run-local frame: x to the viewer's right, y up, the cabinet runs back from z = 0 toward −z.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { makeNoise, rng } from '../../../core/noise.js';
import { boxGeo, lmat, meshBox } from '../kit.js';
import { tint, join, lathe, at, loft } from '../bath/parts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (name, color, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ name, color, roughness, ...extra });
const put = (run, g, m, name) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = q.receiveShadow = true; run.add(q); return q; };
let _goods; const goods = () => (_goods ||= new THREE.MeshStandardMaterial({ name: 'cabinetGoods', vertexColors: true, roughness: 0.62 }));
const rrect = (w, d, r, y, n = 6) => { const p = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * Math.PI / 2; p.push([sx * (w / 2 - r) + Math.cos(a) * r, y, sz * (d / 2 - r) + Math.sin(a) * r]); } return p; };

/** grey plastic storage bin: tapered, rolled rim, a slot in the front to pull it by */
function bin(w, h, d) {
  const g = loft([rrect(w * 0.84, d * 0.84, 0.018, 0.004), rrect(w * 0.86, d * 0.86, 0.020, 0), rrect(w * 0.975, d * 0.975, 0.024, h - 0.010), rrect(w, d, 0.026, h - 0.009), rrect(w, d, 0.026, h), rrect(w * 0.955, d * 0.955, 0.022, h), rrect(w * 0.83, d * 0.83, 0.018, 0.005)], { capStart: true, capEnd: true });
  return join([g, at(boxGeo(w * 0.34, 0.014, 0.0016, { r: 0.0007 }), 0, h - 0.030, d * 0.484, 0, -0.06)]);
}
/** a cord thrown together in loose loops; it begins at height cy, on what it lies on */
function coil(cx, cy, cz, rx, rz, hgt, turns, r, seed) {
  const R = rng(seed), pts = []; let k = 1; for (let i = 0; i <= turns * 9; i++) { if (i % 9 === 0) k = 0.62 + 0.38 * R(); const a = i / 9 * Math.PI * 2; pts.push(V(cx + Math.cos(a) * rx * k + (R() - 0.5) * 0.012, cy + (i / (turns * 9)) * hgt + 0.010 * R() * Math.min(1, i / 9), cz + Math.sin(a) * rz * k + (R() - 0.5) * 0.012)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), turns * 36, r, 6, false);
}
/** soft zipped fabric bag: a box with full, slightly slumped sides */
function softBag(w, h, d, seed) {
  const g = new THREE.BoxGeometry(w, h, d, 18, 18, 12), P = g.attributes.position, n = makeNoise(seed);
  for (let i = 0; i < P.count; i++) { const u = P.getX(i) / w * 2, v = P.getY(i) / h * 2, t = P.getZ(i) / d * 2, e = 6, k = 1 / Math.pow(Math.pow(Math.abs(u), e) + Math.pow(Math.abs(v), e) + Math.pow(Math.abs(t), e), 1 / e) * Math.max(Math.abs(u), Math.abs(v), Math.abs(t)), q = 1 + 0.05 * n(u * 1.4 + 20, v * 1.4 + t + 20) - 0.05 * (v > 0 ? v : 0); P.setXYZ(i, P.getX(i) * k * q, P.getY(i) * k * (1 - 0.03 * u * u), P.getZ(i) * k * q); }
  g.computeVertexNormals(); return g;
}
/** slotted black hanging rail across the top of the wardrobe (3071): a flat bar with a row of rounded notches */
function hangRail(w) {
  const h = 0.030, s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map((p) => new THREE.Vector2(...p))), n = 17, p = w / n;
  for (let i = 0; i < n; i++) { const c = -w / 2 + (i + 0.5) * p, r = p * 0.33, q = new THREE.Path(); q.moveTo(c - r, 0.006); q.lineTo(c - r, 0.013); q.absarc(c, 0.013, r, Math.PI, 0, true); q.lineTo(c + r, 0.006); q.closePath(); s.holes.push(q); }
  return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 8 });
}

export function wardrobeGoods(run, x0, x1, y0, y1, depth) {
  const w = x1 - x0, y = y0 + 0.0005, grey = std('binGrey', 0x5d6063, 0.55), black = std('bagBlack', 0x1a1a1c, 0.92);
  put(run, hangRail(w + 0.0004).translate((x0 + x1) / 2, y1 - 0.052, -0.16), lmat('black'), 'wardrobeRail');
  run.add(meshBox(w - 0.03, 0.009, depth - 0.07, lmat('birch'), [(x0 + x1) / 2, y + 0.005, -depth / 2 - 0.012]));            // loose plywood board on the floor
  const top = y + 0.0100, bw = w * 0.46;
  for (const [i, x] of [[0, x0 + 0.022 + bw / 2], [1, x1 - 0.020 - bw / 2]]) put(run, bin(bw, 0.105, 0.235).translate(x, top, -0.155), grey, 'wardrobeBin' + i);
  put(run, join([coil(x0 + 0.022 + bw / 2, top + 0.0098, -0.150, bw * 0.375, 0.088, 0.092, 10, 0.0052, 5)]), std('cordOrange', 0xd9551d, 0.5), 'extensionCord');
  put(run, coil(x1 - 0.020 - bw / 2, top + 0.0106, -0.158, bw * 0.37, 0.088, 0.086, 8, 0.0060, 9), std('ropeTan', 0x8d7356, 0.95), 'rope');
  put(run, coil(x1 - 0.028 - bw / 2, top + 0.0935, -0.170, bw * 0.26, 0.062, 0.024, 3, 0.0042, 13), black, 'cordBlack');
  // black cooler bag behind the left bin, its handle on the front
  const bx = x0 + 0.024 + w * 0.27, bg = softBag(w * 0.54, 0.250, 0.165, 3).translate(bx, top + 0.1246, -0.372); put(run, bg, black, 'coolerBag');
  put(run, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(bx - 0.055, top + 0.147, -0.292), V(bx - 0.050, top + 0.125, -0.276), V(bx, top + 0.119, -0.270), V(bx + 0.050, top + 0.125, -0.276), V(bx + 0.055, top + 0.147, -0.292)]), 24, 0.0062, 8), std('webbing', 0x3a3a3d, 0.9), 'coolerHandle');
  // cordless drill standing on its battery behind the right bin
  const dx = x1 - 0.070, dz = -0.335, dy = top, yl = 0xe0a91c, bk = 0x1b1b1d;
  put(run, join([tint(at(boxGeo(0.072, 0.045, 0.110, { r: 0.008 }), dx, dy + 0.023, dz), bk), tint(at(boxGeo(0.066, 0.010, 0.100, { r: 0.004 }), dx, dy + 0.050, dz), yl), tint(at(boxGeo(0.034, 0.105, 0.044, { r: 0.012 }), dx, dy + 0.100, dz - 0.012, 0, 0.12), bk), tint(at(boxGeo(0.056, 0.062, 0.135, { r: 0.016 }), dx, dy + 0.178, dz + 0.004), yl), tint(new THREE.CylinderGeometry(0.0215, 0.0265, 0.055, 24).rotateX(Math.PI / 2).translate(dx, dy + 0.180, dz + 0.098), bk)]), goods(), 'drill');
  put(run, at(boxGeo(0.150, 0.016, 0.070, { r: 0.006 }), x1 - 0.120, top + 0.205, -0.420, 0.15, 0, 0.05), std('tealCase', 0x2b9a8c, 0.5), 'tealCase');
  put(run, at(boxGeo(0.150, 0.195, 0.070, { r: 0.004 }), x1 - 0.120, top + 0.0985, -0.425), std('boxDark', 0x26282b, 0.8), 'toolBox');
}

export function pantryGoods(run, x0, x1, y0, y1, depth) {
  const y = y0 + 0.0005, black = std('bagBlack2', 0x161618, 0.92), cx = (x0 + x1) / 2;
  run.add(meshBox(x1 - x0 - 0.02, 0.004, depth - 0.06, std('linerGrey', 0x55575a, 0.9), [cx, y + 0.0025, -depth / 2 - 0.012]));                           // grey liner on the cabinet floor
  put(run, softBag(0.082, 0.430, 0.300, 7).translate(x0 + 0.054, y + 0.222, -0.235), black, 'daypack');
  const strap = (pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal'), 40, 0.0085, 6).scale(1, 1, 1);
  put(run, join([strap([[x0 + 0.090, y + 0.400, -0.180], [x0 + 0.112, y + 0.300, -0.140], [x0 + 0.112, y + 0.170, -0.130], [x0 + 0.095, y + 0.050, -0.150], [x0 + 0.120, y + 0.012, -0.180]]), strap([[x0 + 0.090, y + 0.390, -0.290], [x0 + 0.110, y + 0.260, -0.300], [x0 + 0.105, y + 0.100, -0.290], [x0 + 0.150, y + 0.014, -0.260]])]), std('strap', 0x232326, 0.95), 'daypackStraps');
  put(run, at(boxGeo(0.012, 0.300, 0.200, { r: 0.004 }), x0 + 0.112, y + 0.155, -0.400), std('panelWhite', 0xd8d8d4, 0.5), 'whitePanel');
  put(run, join([coil(x1 - 0.095, y + 0.0075, -0.190, 0.062, 0.070, 0.047, 5, 0.0032, 21), coil(x1 - 0.085, y + 0.0067, -0.300, 0.050, 0.055, 0.034, 4, 0.0024, 27)]), std('cables', 0x111113, 0.6), 'cables');
  put(run, new THREE.SphereGeometry(0.031, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.95, 0.95, 1.5).translate(x1 - 0.075, y + 0.0055, -0.110), std('mouse', 0x17181a, 0.4), 'mouse');
}

/** colour-block box fronts: popcorn, crackers, a pale box (no lettering) */
let _fronts;
function fronts() {
  if (_fronts) return _fronts; const c = document.createElement('canvas'); c.width = 768; c.height = 256; const g = c.getContext('2d'), R = rng(5);
  g.fillStyle = '#1f55a4'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#e9c23c'; g.fillRect(0, 0, 256, 88); g.fillStyle = '#f7f1dc'; for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(20 + R() * 216, 78 + R() * 62, 9 + R() * 11, 0, 7); g.fill(); } g.fillStyle = '#ffffff'; g.fillRect(40, 176, 176, 34);
  g.fillStyle = '#1d6fb4'; g.fillRect(256, 0, 256, 256); g.fillStyle = '#f2f4f6'; g.fillRect(276, 40, 96, 26); for (let i = 0; i < 5; i++) { const x = 420 + (i % 3) * 34 - (i > 2 ? 12 : 0), y = i > 2 ? 176 : 126; g.fillStyle = '#d9a955'; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.strokeStyle = '#b98737'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#a8772c'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + Math.cos(k) * 15, y + Math.sin(k) * 15, 2.4, 0, 7); g.fill(); } }
  g.fillStyle = '#eceae2'; g.fillRect(512, 0, 256, 256); g.fillStyle = '#e2bd3a'; g.fillRect(512, 0, 256, 74); g.fillStyle = '#7e858c'; for (let i = 0; i < 5; i++) g.fillRect(540, 104 + i * 24, 150 - i * 14, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (_fronts = new THREE.MeshStandardMaterial({ name: 'boxFronts', map: t, roughness: 0.45 }));
}
function carton(w, h, d, k) { const g = boxGeo(w, h, d, { r: 0.0015 }), U = g.attributes.uv, P = g.attributes.position; for (let i = 0; i < U.count; i++) U.setXY(i, (k + 0.02 + 0.96 * (P.getX(i) / w + 0.5)) / 3, P.getY(i) / h + 0.5); return g; }

export function midUpperGoods(run, x0, x1, y0) {
  const w = x1 - x0, y = y0 + 0.0005;
  put(run, bin(w * 0.50, 0.155, 0.27).translate(x0 + 0.018 + w * 0.25, y, -0.185), std('binGrey2', 0x767b80, 0.55), 'upperBin');
  const X = (f) => x0 + w * f, z = -0.120, it = [tint(at(boxGeo(0.085, 0.080, 0.055, { r: 0.0015 }), X(0.68), y + 0.040, z), 0xe9e4da), tint(at(boxGeo(0.040, 0.080, 0.0008), X(0.735), y + 0.040, z + 0.0280), 0xb3222c)];
  for (const [f, c, dz] of [[0.835, 0x7c9a4b, 0], [0.905, 0x9a9da0, -0.012], [0.87, 0xa86f3b, -0.070]]) it.push(tint(at(lathe([[0, 0], [0.028, 0], [0.0290, 0.003], [0.0290, 0.066], [0.0280, 0.069], [0, 0.068]], 30), X(f), y, z + dz), c));
  const jar = (x, dz) => [tint(at(lathe([[0, 0], [0.036, 0], [0.038, 0.004], [0.038, 0.105], [0.031, 0.118]], 30), x, y + 0.080, z + dz), 0x31568f), tint(at(lathe([[0.0305, 0.1178], [0.034, 0.118], [0.034, 0.142], [0, 0.143]], 30), x, y + 0.080, z + dz), 0xb8242b)];
  it.push(tint(at(boxGeo(0.095, 0.079, 0.085, { r: 0.002 }), X(0.66), y + 0.0400, z - 0.080), 0xc9b896), ...jar(X(0.66), -0.080));
  put(run, join(it), goods(), 'upperGoods');
  const b = softBag(0.120, 0.050, 0.090, 11).translate(X(0.80), y + 0.106, z - 0.005); put(run, b, new THREE.MeshPhysicalMaterial({ name: 'zipBag', color: 0xe6b9c6, roughness: 0.16, clearcoat: 0.8, transparent: true, opacity: 0.86 }), 'zipBag');
}

export function hoodUpperGoods(run, x0, x1, y0) {
  const w = x1 - x0, y = y0 + 0.0005, X = (f) => x0 + w * f;
  put(run, join([at(carton(0.115, 0.115, 0.060, 0), X(0.16), y + 0.0577, -0.110, 0.10), at(carton(0.215, 0.082, 0.062, 1), X(0.50), y + 0.0415, -0.100, -0.03), at(carton(0.150, 0.060, 0.120, 2), X(0.54), y + 0.1130, -0.135, 0.06, 0, 0.10)]), fronts(), 'hoodBoxes');
  put(run, join([tint(at(lathe([[0, 0], [0.024, 0], [0.026, 0.004], [0.026, 0.080], [0.012, 0.104], [0.012, 0.116]], 28), X(0.84), y, -0.115), 0x9b1f22), tint(at(lathe([[0.0115, 0.1118], [0.0145, 0.112], [0.0145, 0.134], [0, 0.135]], 24), X(0.84), y, -0.115), 0xe7e5df)]), goods(), 'hoodBottle');
}
