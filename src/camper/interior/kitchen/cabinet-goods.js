// What stands in the kitchen-side cabinets in the photos: wardrobe (3071), pantry (3108), the middle and over-hood uppers (3091).
// Plain colours instead of brands. Run-local frame: x to the viewer's right, y up, the cabinet runs back from z = 0 toward −z.
import * as THREE from 'three';
import { makeNoise, rng } from '../../../core/noise.js';
import { matTiled } from '../../../core/materials.js';
import { K, boxGeo, lmat, mergeAt, meshBox } from '../kit.js';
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
/** soft zipped fabric bag: a box with full, slightly slumped sides; e: how boxy */
function softBag(w, h, d, seed, e = 6) {
  const g = new THREE.BoxGeometry(w, h, d, 18, 18, 12), P = g.attributes.position, n = makeNoise(seed);
  for (let i = 0; i < P.count; i++) { const u = P.getX(i) / w * 2, v = P.getY(i) / h * 2, t = P.getZ(i) / d * 2, k = 1 / Math.pow(Math.pow(Math.abs(u), e) + Math.pow(Math.abs(v), e) + Math.pow(Math.abs(t), e), 1 / e) * Math.max(Math.abs(u), Math.abs(v), Math.abs(t)), q = 1 + 0.05 * n(u * 1.4 + 20, v * 1.4 + t + 20) - 0.05 * (v > 0 ? v : 0); P.setXYZ(i, P.getX(i) * k * q, P.getY(i) * k * (1 - 0.03 * u * u), P.getZ(i) * k * q); }
  g.computeVertexNormals(); return g;
}
/** slotted black hanging rail across the top of the wardrobe (3071): a flat bar with a row of rounded notches */
function hangRail(w) {
  const h = 0.030, s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map((p) => new THREE.Vector2(...p))), n = 17, p = w / n;
  for (let i = 0; i < n; i++) { const c = -w / 2 + (i + 0.5) * p, r = p * 0.33, q = new THREE.Path(); q.moveTo(c - r, 0.006); q.lineTo(c - r, 0.013); q.absarc(c, 0.013, r, Math.PI, 0, true); q.lineTo(c + r, 0.006); q.closePath(); s.holes.push(q); }
  return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 8 });
}

/** a printed sheet on the wall: a heading, a table, paragraphs, all of them only grey lines (3071 shows one; what it says does not matter) */
function printedSheet(w, h) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 300; const g = c.getContext('2d'), R = rng(3); g.fillStyle = '#e9e8e3'; g.fillRect(0, 0, 128, 300); g.fillStyle = '#5b5b5b'; g.fillRect(22, 10, 84, 5);
  for (let y = 26; y < 288; y += 5) { if (R() < 0.10) y += 6; const table = y < 130; g.fillStyle = `rgba(70,70,70,${table ? 0.75 : 0.55})`; for (let x = 8; x < 118;) { const l = table ? 14 + 8 * R() : 90 + 20 * R(); g.fillRect(x, y, Math.min(l, 120 - x), 2); x += l + (table ? 12 : 200); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ name: 'printedSheet', map: t, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}

/** Everything in the wardrobe as in 3071, whose camera gave the places: two equal bins, the left one across, the right one lengthwise; behind them a black cooler bag and a small hand vacuum on a cordless
 * drill's battery; a loose board under the left half. In the far right corner a narrow papered panel stands across. */
export function wardrobeGoods(run, x0, x1, y0, y1, depth) {
  const y = y0 + 0.0005, top = y + 0.0100, grey = std('binGrey', 0x5d6063, 0.55), black = std('bagBlack', 0x1a1a1c, 0.92), zb = -depth + 0.012, roof = (z) => K.ceil(0, K.KF - z) - 0.018;
  put(run, hangRail(x1 - x0 + 0.0004).translate((x0 + x1) / 2, y1 - 0.052, -0.16), lmat('black'), 'wardrobeRail');
  { const a = [x1 - 0.0270, zb + 0.0002], b = [x1 - 0.0002, -0.4350], n = 3, P = [], U = [], len = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; P.push(x, y0, z, x, roof(z), z); U.push(y0 / 0.9, len * t / 0.9, roof(z) / 0.9, len * t / 0.9); }
    const g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < n; i++) { const p = 2 * i; I.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); put(run, g, matTiled('wallpaper', 1, 1), 'wardrobeCorner').castShadow = false; }
  { const s = printedSheet(0.115, 0.270); s.rotation.y = -Math.PI / 2; s.position.set(x1 - 0.0004, 3.0700, -0.0890); s.receiveShadow = true; s.name = 'wardrobeSheet'; run.add(s); }
  run.add(meshBox(0.290, 0.009, depth - 0.07, lmat('birch'), [x0 + 0.153, y + 0.005, -depth / 2 - 0.012]));            // loose plywood board under the left half of the things
  const LONG = 0.200, SHORT = 0.155, HIGH = 0.115, L = [x0 + 0.108, -0.1760], Q = [x1 - 0.1200, -0.1540];
  put(run, bin(LONG, HIGH, SHORT).translate(L[0], top, L[1]), grey, 'wardrobeBin0'); put(run, bin(SHORT, HIGH, LONG).translate(Q[0], y, Q[1]), grey, 'wardrobeBin1');
  put(run, coil(L[0], top + 0.0098, L[1], 0.078, 0.052, 0.105, 9, 0.0052, 5), std('cordOrange', 0xd9551d, 0.5), 'extensionCord');
  // in the right bin a crumpled bag of tan net, grey cable round it, black cable on top
  put(run, softBag(0.112, 0.120, 0.150, 17).translate(Q[0] - 0.006, y + 0.0645, Q[1] - 0.004), std('netTan', 0x9a8068, 0.95), 'netBag');
  put(run, coil(Q[0], y + 0.090, Q[1], 0.064, 0.086, 0.026, 4, 0.0030, 9), grey, 'cableGrey'); put(run, coil(Q[0] + 0.012, y + 0.126, Q[1] + 0.030, 0.030, 0.034, 0.022, 4, 0.0042, 13), black, 'cordBlack');
  // cooler bag: a boxy black cloth case, its handle on the front
  const bx = x0 + 0.158, by = top + 0.1605, bz = -0.4120; put(run, softBag(0.300, 0.322, 0.250, 3, 12).translate(bx, by, bz), black, 'coolerBag');
  put(run, mergeAt([[new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.078, 0.004, -0.003], [-0.068, 0.002, 0.014], [0, -0.005, 0.021], [0.068, 0.002, 0.014], [0.078, 0.004, -0.003]].map(([a, b, c]) => V(bx + a, by + b, bz + 0.1230 + c))), 24, 0.0080, 8)], ...[-1, 1].map((s) => [boxGeo(0.036, 0.036, 0.0040, { r: 0.0015, tile: 1 }), [bx + s * 0.094, by + 0.006, bz + 0.1235]])]), std('webbing', 0x3a3a3d, 0.9), 'coolerHandle');      // padded, sewn on with a square patch at either end
  // the vacuum: battery on the floor, a grey grip up to the round motor, whose black cover with its pale badge is turned toward whoever stands before the open doors, beside that the clear dust cup
  const vx = x1 - 0.0350, vz = -0.0560, dk = 0x1b1b1d, hx = vx - 0.0120, hy = y + 0.2540, hz = vz - 0.0340, turn = -0.65, head = (g, along) => g.rotateX(Math.PI / 2).translate(0, 0, along).rotateY(turn).translate(hx, hy, hz);
  put(run, join([tint(at(boxGeo(0.064, 0.050, 0.085, { r: 0.006, tile: 1 }), vx, y + 0.0252, vz - 0.030), dk), tint(at(boxGeo(0.062, 0.034, 0.080, { r: 0.007, tile: 1 }), vx, y + 0.0650, vz - 0.030), 0xe0a91c), tint(at(boxGeo(0.048, 0.022, 0.084, { r: 0.004, tile: 1 }), vx, y + 0.0650, vz - 0.030), dk), tint(at(boxGeo(0.052, 0.026, 0.070, { r: 0.008, tile: 1 }), vx, y + 0.0940, vz - 0.030), dk),
    tint(at(new THREE.CapsuleGeometry(0.0135, 0.110, 4, 14), vx - 0.004, y + 0.1620, vz - 0.034, 0, 0, 0.13), 0x77797b), tint(head(lathe([[0, 0], [0.0300, 0], [0.0340, 0.004], [0.0340, 0.054], [0.0315, 0.060], [0, 0.060]], 32), -0.030), 0x6a6c6f), tint(head(new THREE.CylinderGeometry(0.0300, 0.0300, 0.0020, 28), 0.0306), 0x141416), tint(head(new THREE.CylinderGeometry(0.0095, 0.0095, 0.0012, 24), 0.0318), 0xc4c6c7)]), goods(), 'handVacuum');
  put(run, at(lathe([[0, 0], [0.0250, 0], [0.0265, 0.003], [0.0265, 0.072], [0.0245, 0.076], [0, 0.076]], 28), hx - 0.0560, y + 0.2140, hz - 0.0160), new THREE.MeshPhysicalMaterial({ name: 'zipBag', color: 0x7d8285, roughness: 0.16, clearcoat: 0.8, transparent: true, opacity: 0.5 }), 'dustCup');
  put(run, join([tint(at(boxGeo(0.190, 0.026, 0.075, { r: 0.010, tile: 1 }), x1 - 0.150, top + 0.2020, -0.3400, 0.05, 0, 0.09), 0x2b8a7c), tint(at(boxGeo(0.040, 0.0264, 0.0755, { r: 0.010, tile: 1 }), x1 - 0.045, top + 0.2115, -0.3345, 0.05, 0, 0.09), 0xc2356f), tint(at(boxGeo(0.200, 0.186, 0.110, { r: 0.020, tile: 1 }), x1 - 0.130, y + 0.0935, -0.3450), 0x202124)]), goods(), 'tealCase');
}

export function pantryGoods(run, x0, x1, y0, y1, depth) {
  const y = y0 + 0.0005, black = std('bagBlack2', 0x161618, 0.92), cx = (x0 + x1) / 2;
  run.add(meshBox(x1 - x0 - 0.02, 0.004, depth - 0.06, std('linerGrey', 0x55575a, 0.9), [cx, y + 0.0025, -depth / 2 - 0.012]));                           // grey liner on the cabinet floor
  put(run, softBag(0.082, 0.430, 0.300, 7).translate(x0 + 0.054, y + 0.222, -0.235), black, 'daypack');
  const strap = (pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal'), 40, 0.0085, 6).scale(1, 1, 1);
  put(run, join([strap([[x0 + 0.090, y + 0.400, -0.180], [x0 + 0.112, y + 0.300, -0.140], [x0 + 0.112, y + 0.170, -0.130], [x0 + 0.095, y + 0.050, -0.150], [x0 + 0.120, y + 0.012, -0.180]]), strap([[x0 + 0.090, y + 0.390, -0.290], [x0 + 0.110, y + 0.260, -0.300], [x0 + 0.105, y + 0.100, -0.290], [x0 + 0.150, y + 0.014, -0.260]])]), std('strap', 0x232326, 0.95), 'daypackStraps');
  put(run, at(boxGeo(0.012, 0.300, 0.200, { r: 0.004 }), x0 + 0.112, y + 0.155, -0.400), std('panelWhite', 0xd8d8d4, 0.5), 'whitePanel');
  put(run, join([coil(x1 - 0.074, y + 0.0075, -0.190, 0.062, 0.070, 0.047, 5, 0.0032, 21), coil(x1 - 0.070, y + 0.0067, -0.300, 0.050, 0.055, 0.034, 4, 0.0024, 27)]), std('cables', 0x111113, 0.6), 'cables');
  put(run, new THREE.SphereGeometry(0.031, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.95, 0.95, 1.5).translate(x1 - 0.064, y + 0.0055, -0.110), std('mouse', 0x17181a, 0.4), 'mouse');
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

/**
 * Behind the front door of the dinette's upper cabinet (3109): two big cream bowls in each other (the same one stands on the counter in 5576: 27 cm wide, 13 high), a white
 * speckled cup lying on its side, a stack of shallow bowls that fans out toward the front wall, a straight stack beside it, a small black lid behind them. What the photo hides (the cup's
 * mouth, the bowls' far sides) is inferred. y0: the cabinet's floor, zf, zb: its front and back. The rear door is shut in 2340, 1488, 3077 and 3103: nothing stands behind it
 */
export function dinetteUpperGoods(run, y0, zf, zb) {
  const list = [], add = (g, c) => list.push(tint(g, c)), N = 9, big = [];
  { // big bowl: steep sides that round in to a small foot, a bead along the rim; the upper one shows only its band and its inside
    const H = 0.128, R = 0.1310, foot = 0.052, r = (h) => foot + (R - foot) * (1 - (1 - h) ** 1.7) ** 0.588; big.push([0, 0], [foot - 0.004, 0]); for (let i = 0; i <= N; i++) { const h = (i / N) ** 1.6; big.push([r(h), 0.0008 + h * (H - 0.0088)]); }
    big.push([0.1344, H - 0.0070], [0.1352, H - 0.0040], [0.1346, H - 0.0008], [0.1336, H + 0.0010], [0.1346, H + 0.0030], [0.1346, H + 0.0125], [0.1335, H + 0.0140], [0.1310, H + 0.0138]); for (let i = N; i >= 0; i -= 3) { const h = (i / N) ** 1.6; big.push([r(h) - 0.0060, 0.0150 + h * (H - 0.0060)]); } big.push([0, 0.0148]);
    add(at(lathe(big, 56), 0.678, y0, zf - 0.1360), 0xf3efdf); }
  { const R = 0.0365, L = 0.160, cup = [[R - 0.0022, 0.004], [R - 0.0022, L - 0.0008], [R - 0.0010, L], [R, L - 0.0010], [R, 0.036], [R - 0.0012, 0.0245], [R - 0.0048, 0.0140], [R - 0.0110, 0.0060], [R - 0.0195, 0.0014], [R - 0.0260, 0], [0, 0]].reverse(); cup.push([0, 0.0035]); add(at(lathe(cup, 36), 0.588, y0 + R + 0.0002, zf - 0.0425, 0, 0, Math.PI / 2), 0xf4f5f6); }
  // shallow bowl, rim radius R: its foot at 0, its rim at h
  const dish = (R, h, seg = 36) => lathe([[0, 0], [R * 0.50, 0], [R * 0.66, h * 0.10], [R * 0.86, h * 0.42], [R * 0.965, h * 0.80], [R, h], [R - 0.0013, h], [R * 0.948, h * 0.80], [R * 0.80, h * 0.36], [R * 0.60, h * 0.13], [0, h * 0.10]], seg);
  { const x = 0.912, z = zf - 0.1200, R = 0.100; add(at(dish(R, 0.046, 40), x, y0, z), 0xf4f5f6);
    [0x565857, 0x727473, 0x858786, 0x9a9c9b, 0xe9e1bb].forEach((c, i) => { const k = 0.10 + i * 0.225, h = i ? 0.024 : 0.036; add(dish(R - 0.0006 - 0.0016 * i, h, 60).translate(0, -h, 0).rotateX(-0.20 * k).rotateZ(0.265 * k).translate(x, y0 + 0.0545 + i * 0.0140 - 0.030 * k, z), c); }); }
  { const x = 1.196, z = zf - 0.1080, R = 0.092; let y = y0; [[0x8f9a9d, 0.045], [0x474a4a, 0.012], [0x474a4a, 0.014], [0xe9e1bb, 0.017], [0xf2f2f4, 0.0125], [0x2b2c2f, 0.0150]].forEach(([c, up], i) => { y += up; const h = i ? 0.030 : 0.045; add(at(dish(R - (i % 2) * 0.001, h), x, y - h, z), c); }); }
  for (const [pts, c] of [[[[0, 0], [0.0690, 0], [0.0694, 0.0010], [0.0694, 0.0030], [0.0670, 0.0036], [0, 0.0036]], 0x141416], [[[0.0692, 0.0008], [0.0700, 0.0014], [0.0700, 0.0028], [0.0692, 0.0034]], 0xb4b3ac]]) add(at(lathe(pts, 40), 1.140, y0 + 0.0712, zb + 0.0085, 0, Math.PI / 2 - 0.10, 0), c);
  return put(run, join(list), std('dishes', 0xffffff, 0.32, { vertexColors: true }), 'dinetteDishes');
}
