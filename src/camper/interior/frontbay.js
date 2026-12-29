// What lies under the front bench of the dinette (3115, 3116, 3117), places solved from the three photos (2 to 3 cm): the back of the water heater in its white foam, its pipes with the red
// and the blue valve, the junction box, the converter's back, two foil ducts, the hoses along the front wall, the battery heater's black box, the socket's box, the speakers' backs.
// Hidden in the photos and inferred: where pipes, ducts and cables go once they leave the picture. Everything is one shape (plus foil and labels) and is drawn only while the bench is open.
import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { K, boxGeo, mergeAt } from './kit.js';
import { tint, join, at } from './bath/parts.js';
import { farSet } from '../../core/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), W = K.zL, FL = K.F + 0.006, WING = 1.5975;                   // WING: top of the plywood on the wing's floor
const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal');
const pipe = (pts, r, hex, n = 24, seg = 10) => tint(new THREE.TubeGeometry(curve(pts), n, r, seg), hex);
const box = (x0, x1, y0, y1, z0, z1, hex, r = 0) => tint(at(boxGeo(x1 - x0, y1 - y0, z1 - z0, { r }), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), hex);
/** corrugated hose: thick and thin rings; `hex2`: every other ring in a second colour (the drain hose with its green spiral) */
function ribbed(pts, r, hex, { n = 90, deep = 0.12, hex2 = null } = {}) {
  const g = new THREE.TubeGeometry(curve(pts), n, r, 10), P = g.attributes.position, c = curve(pts), a = new THREE.Color(hex), b = new THREE.Color(hex2 ?? hex), C = new Float32Array(P.count * 3), o = V(0, 0, 0), p = V(0, 0, 0);
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, o); for (let j = 0; j <= 10; j++) { const k = i * 11 + j; p.fromBufferAttribute(P, k).sub(o).multiplyScalar(i & 1 ? 1 : 1 - deep).add(o); P.setXYZ(k, p.x, p.y, p.z); (i % 4 < 2 ? a : b).toArray(C, k * 3); } }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g;
}
/** crumpled foil duct on its wire spiral */
function foil(pts, r, seed) {
  const n = 104, m = 34, g = new THREE.TubeGeometry(curve(pts), n, r, m), P = g.attributes.position, c = curve(pts), R = rng(seed), o = V(0, 0, 0), p = V(0, 0, 0);
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, o); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j, q = j === m ? null : (i % 6 === 0 ? 1.0 : 0.945) + (R() - 0.5) * 0.055; if (q === null) { const f = i * (m + 1); P.setXYZ(k, P.getX(f), P.getY(f), P.getZ(f)); continue; } p.fromBufferAttribute(P, k).sub(o).multiplyScalar(q).add(o); P.setXYZ(k, p.x, p.y, p.z); } }
  g.computeVertexNormals(); return g;
}

/** the foil's skin: crumpled all over, in creases of a few millimetres (3116, 3117), with the relief of the bedding's soft creases in small */
function foilSkin() {
  const n = farSet('clothCrumple', 256, 256, 'clothCrumple', [], { roughness: false }).normalMap.clone(); n.repeat.set(9, 4); n.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ name: 'foilDuct', color: new THREE.Color(1.25, 1.25, 1.22), metalness: 0.75, roughness: 0.30, normalMap: n }); m.normalScale.set(4, 4); return m;
}

export function buildFrontBay(root, { x0, x1, zA, base }) {
  const g = new THREE.Group(); g.name = 'frontBay'; g.userData.mergeKids = true; g.visible = false; root.add(g);
  const L = [], put = (geo, m, name) => { const q = new THREE.Mesh(geo, m); q.name = name; q.receiveShadow = true; g.add(q); return q; }, top = base - 0.018;
  const birch = 0xd6bd92, pale = 0xe3d0a8, xi = x0 + 0.0195, zi = zA - 0.0195, white = 0xe9e8e2, zinc = 0x9fa2a3;
  // ---- the inside of the bench: plywood on the wing's floor, its papered step down to the lower floor, birch panels with their battens
  L.push(box(xi, x1, WING - 0.012, WING, W + 0.006, -0.566, pale), box(xi, x1, FL, WING - 0.012, -0.5795, -0.5680, 0xb9b4a8), box(xi, xi + 0.0025, FL, top - 0.0008, -0.5670, zi, birch), box(xi, xi + 0.0025, WING, top - 0.0008, W + 0.006, -0.5670, birch));
  for (const z of [-0.655, -0.545, -0.452, -0.375]) L.push(box(xi + 0.0025, xi + 0.0205, FL + (z < -0.567 ? WING - FL : 0), top - 0.030, z - 0.019, z + 0.019, pale, 0.0012));
  for (const [y0, y1] of [[1.7360, 1.7560], [1.985 - 0.040, 1.985 - 0.031]]) L.push(box(xi + 0.02, x1, y0, y1, zi - 0.0180, zi, pale, 0.0012));
  // ---- water heater: a foam block with cut corners against the outer wall, two outlets
  { const cx = 0.955, hw = 0.195, y0 = WING + 0.0005, y1 = 1.947, c = 0.105, d = 0.075, s = new THREE.Shape([[cx - hw + d, y0], [cx + hw - d, y0], [cx + hw, y0 + c], [cx + hw, y1 - c], [cx + hw - d, y1], [cx - hw + d, y1], [cx - hw, y1 - c], [cx - hw, y0 + c]].map((q) => new THREE.Vector2(...q)));
    for (const [hx, hy] of [[0.930, 1.8340], [0.930, 1.6300]]) s.holes.push(new THREE.Path([[-0.021, -0.022], [0.021, -0.022], [0.021, 0.022], [-0.021, 0.022]].map(([a, b]) => new THREE.Vector2(hx + a, hy + b))));
    const f = new THREE.ExtrudeGeometry(s, { depth: 0.330, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelOffset: -0.008, bevelSegments: 2 }).translate(0, 0, -1.0830); L.push(tint(f, 0xeceae3), box(0.900, 0.965, 1.600, 1.870, -0.8000, -0.7980, 0x17171a)); }
  // ---- pipes: white fittings, the hot line on top with the red lever, the cold one with blue pieces and the blue lever, the mixer between them, and the red and blue pipes down to the floor
  const cuff = (p, q, r = 0.0165) => { const a = V(...p), b = V(...q), m = a.clone().lerp(b, 0.5), t = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 12); t.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); L.push(tint(t.translate(m.x, m.y, m.z), 0xf3f3f0)); }, run = (pts, hex, r = 0.0098) => { L.push(pipe(pts, r, hex, pts.length * 7)); };
  const hot = [[0.930, 1.834, -0.775], [0.930, 1.832, -0.705], [0.950, 1.830, -0.698], [1.060, 1.828, -0.700], [1.128, 1.825, -0.690], [1.146, 1.820, -0.640], [1.158, 1.815, -0.543], [1.205, 1.800, -0.505], [1.212, 1.770, -0.497]];
  run(hot, white); for (const [i, k] of [[0, 1], [3, 0.2], [4, 0.9]]) { const a = V(...hot[i]), b = V(...hot[i + 1]); cuff(a.clone().lerp(b, 0.5 * k).toArray(), a.clone().lerp(b, 0.5 * k + 0.32).toArray()); }
  cuff([0.930, 1.833, -0.720], [0.930, 1.831, -0.694]); cuff([0.965, 1.830, -0.699], [0.995, 1.829, -0.699]); cuff([1.050, 1.829, -0.700], [1.100, 1.827, -0.699], 0.019); cuff([1.144, 1.823, -0.665], [1.147, 1.821, -0.625]); cuff([1.150, 1.818, -0.605], [1.154, 1.817, -0.575], 0.019); cuff([1.165, 1.813, -0.536], [1.188, 1.806, -0.518]); cuff([1.208, 1.795, -0.503], [1.213, 1.762, -0.495], 0.018);
  run([[1.212, 1.770, -0.497], [1.130, 1.650, -0.430], [1.020, 1.490, -0.372], [0.985, 1.402, -0.352]], 0xa3322c);
  run([[0.930, 1.630, -0.775], [0.930, 1.630, -0.700], [0.955, 1.630, -0.694], [1.060, 1.630, -0.694], [1.135, 1.630, -0.686], [1.142, 1.626, -0.640], [1.150, 1.605, -0.560], [1.158, 1.570, -0.480]], 0x3a74b4);
  for (const [a, b, r] of [[[0.930, 1.630, -0.715], [0.930, 1.630, -0.690]], [[0.940, 1.630, -0.695], [0.975, 1.630, -0.694]], [[1.045, 1.630, -0.694], [1.095, 1.630, -0.693], 0.019], [[1.122, 1.630, -0.690], [1.143, 1.629, -0.670]], [[1.143, 1.624, -0.630], [1.147, 1.614, -0.595], 0.018], [[1.155, 1.585, -0.510], [1.160, 1.560, -0.470], 0.018]]) cuff(a, b, r);
  run([[1.158, 1.565, -0.475], [1.105, 1.480, -0.445], [1.050, 1.402, -0.420]], 0x3a74b4);
  run([[1.150, 1.817, -0.590], [1.146, 1.735, -0.588], [1.146, 1.612, -0.592]], white, 0.0105); cuff([1.147, 1.745, -0.588], [1.146, 1.695, -0.589], 0.021); cuff([1.147, 1.720, -0.588], [1.112, 1.722, -0.586], 0.013);
  for (const [y, z, c] of [[1.8280, -0.7000, 0xcf2a1f], [1.6300, -0.6940, 0x1f3fb5]]) L.push(box(1.0660, 1.0840, y - 0.0040, y + 0.0040, z + 0.0190, z + 0.0600, c, 0.0030), tint(new THREE.CylinderGeometry(0.0075, 0.0075, 0.012, 12).rotateX(Math.PI / 2).translate(1.0750, y, z + 0.0240), c));
  // ---- junction box on the plywood, its three blue clamps, the white cables, the socket's zinc box
  L.push(box(0.7760, 0.8760, WING, WING + 0.0420, -0.7400, -0.6400, zinc, 0.0015)); for (const [x, z] of [[0.8800, -0.7100], [0.8800, -0.6700], [0.7990, -0.6350]]) L.push(box(x - 0.0090, x + 0.0090, WING + 0.0060, WING + 0.0260, z - 0.0090, z + 0.0090, 0x3b86c4, 0.0015));
  L.push(box(xi + 0.0025, xi + 0.0545, 1.8340, 1.9360, -0.4640, -0.3900, zinc, 0.0012)); for (const [y, z] of [[1.862, -0.448], [1.862, -0.406], [1.908, -0.448], [1.908, -0.406]]) L.push(tint(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0012, 12).rotateZ(Math.PI / 2).translate(xi + 0.0550, y, z), 0x6a6d6e));
  const cable = (pts, c = 0xe8e6de, r = 0.0036) => L.push(pipe(pts, r, c, pts.length * 8, 7));
  cable([[0.888, 1.614, -0.710], [0.960, 1.606, -0.705], [1.010, 1.604, -0.720], [1.040, 1.610, -0.770]]); cable([[0.888, 1.614, -0.670], [0.970, 1.606, -0.664], [1.090, 1.604, -0.650], [1.180, 1.612, -0.700]]);
  cable([[0.799, 1.612, -0.626], [0.798, 1.602, -0.585], [0.795, 1.560, -0.556], [0.800, 1.500, -0.535], [0.835, 1.480, -0.480], [0.850, 1.520, -0.440], [0.820, 1.560, -0.455], [0.812, 1.600, -0.470], [0.840, 1.625, -0.440], [0.830, 1.660, -0.420], [0.802, 1.700, -0.420], [0.796, 1.780, -0.424], [0.790, 1.838, -0.426]]);
  // ---- the converter's back: a low deep box behind the louvres, the ribbed cooler, a high box, all black
  L.push(box(0.8350, 0.9280, 1.7720, 1.9450, -0.3450, -0.2130, 0x0c0c0e, 0.003), box(0.9280, 1.0030, 1.7740, 1.9300, -0.2920, -0.2230, 0x2b2c2f, 0.002), box(1.0030, 1.0960, 1.7740, 1.9450, -0.3180, -0.2230, 0x0a0a0b, 0.003), box(1.0180, 1.0300, 1.7800, 1.9400, -0.3360, -0.3180, 0x0e0e10, 0.002)); for (let i = 0; i < 6; i++) L.push(box(0.9300 + i * 0.0125, 0.9330 + i * 0.0125, 1.7800, 1.9240, -0.3080, -0.2900, 0x36373a));
  L.push(box(0.9200, 0.9460, 1.7900, 1.8120, -0.3500, -0.2980, 0x2f78b8, 0.003));
  { const from = [[0.935, 1.800, -0.350], [0.950, 1.805, -0.335], [0.965, 1.812, -0.330], [0.940, 1.818, -0.342]], to = [[0.930, 1.445, -0.500], [1.010, 1.430, -0.460], [0.980, 1.440, -0.520], [0.900, 1.440, -0.480]], R = rng(9);      // bundle of coloured wires and the coiled red and black leads
    [0x17171a, 0xd9791f, 0x1f9f83, 0xd8b22a, 0xb02a2a, 0x17171a, 0xe8e6de, 0x2a4f9a].forEach((c, i) => { const a = from[i % 4], b = to[(i * 3) % 4], j = () => (R() - 0.5) * 0.050; cable([a, [0.930 + j(), 1.700 + j(), -0.400 + j()], [0.940 + j(), 1.600 + j(), -0.440 + j()], b], c, 0.0026 + 0.0008 * (i % 3)); });
    for (const [c, r, y] of [[0xa8233a, 0.052, 1.640], [0x17171a, 0.046, 1.648], [0x17171a, 0.055, 1.632]]) L.push(tint(at(new THREE.TorusGeometry(r, 0.0038, 7, 34), 0.985, y, -0.430, 0.5, 1.15), c)); }
  L.push(box(0.900, 1.120, FL, 1.545, -0.5675, -0.5150, 0xe6e4dc, 0.002));                                                                                          // white box at the step
  // ---- along the front wall: the black corrugated hose in its clamp, the drain hose with the green spiral, the battery heater's two boxes, wires
  const XW = x1 - 0.001;
  L.push(ribbed([[1.250, 1.640, -1.020], [XW - 0.018, 1.740, -0.780], [XW - 0.018, 1.842, -0.594], [XW - 0.017, 1.905, -0.430], [XW - 0.018, 1.860, -0.290], [XW - 0.022, 1.720, -0.225]], 0.0140, 0x141415, { n: 150 }), tint(at(new THREE.TorusGeometry(0.0155, 0.0030, 8, 20), XW - 0.018, 1.842, -0.594, 0, 0.9), 0x8f9293));
  L.push(ribbed([[1.210, 1.640, -1.050], [1.215, 1.650, -0.780], [1.205, 1.640, -0.620], [1.165, 1.540, -0.520], [1.105, 1.420, -0.440]], 0.0150, 0xe9e9e4, { n: 120, deep: 0.05, hex2: 0x5fae98 }));
  L.push(box(XW - 0.0260, XW, 1.6700, 1.7700, -0.5500, -0.4640, 0x1b1b1d, 0.003), box(XW - 0.0180, XW, 1.7600, 1.7860, -0.6500, -0.5950, 0x19191b, 0.002)); for (const [y, z] of [[1.680, -0.542], [1.760, -0.542], [1.680, -0.472], [1.760, -0.472]]) L.push(tint(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0014, 10).rotateZ(Math.PI / 2).translate(XW - 0.0265, y, z), 0x8f9293));
  cable([[XW - 0.010, 1.770, -0.595], [XW - 0.012, 1.720, -0.575], [XW - 0.012, 1.690, -0.552]], 0x17171a, 0.0022); cable([[XW - 0.010, 1.785, -0.640], [XW - 0.014, 1.850, -0.660], [XW - 0.016, 1.880, -0.620], [XW - 0.014, 1.830, -0.570], [XW - 0.012, 1.790, -0.600]], 0x17171a, 0.0022);
  for (const [c, d] of [[0xd8b22a, 0], [0xc24a20, 0.007], [0x17171a, 0.014]]) cable([[XW - 0.010, 1.640 + d, -0.900], [XW - 0.010, 1.655 + d, -0.600], [XW - 0.010, 1.640 + d, -0.400], [XW - 0.012, 1.560 + d, -0.300]], c, 0.0024);
  // ---- the speaker from behind: black basket, silver can with a pale label; below it the vent, open at the back (3116)
  { const y = 1.8765, z = zA - 0.112, X = xi + 0.0025, cone = new THREE.CylinderGeometry(0.030, 0.064, 0.026, 28).rotateZ(-Math.PI / 2).translate(X + 0.013, y, z), mag = new THREE.LatheGeometry([[0, 0.0250], [0.0315, 0.0250], [0.0345, 0.0235], [0.0360, 0.0205], [0.0360, 0], [0.0285, 0]].map((q) => new THREE.Vector2(...q)).reverse(), 32).rotateZ(-Math.PI / 2).translate(X + 0.0255, y, z); L.push(tint(cone, 0x161618), tint(mag, 0x9b9da0), tint(new THREE.CylinderGeometry(0.0305, 0.0305, 0.0004, 32).rotateZ(-Math.PI / 2).translate(X + 0.0511, y, z), 0xc6c7c8));
    const Y = 1.7205, r = 0.0530; L.push(tint(new THREE.CylinderGeometry(r, r, 0.0016, 36).rotateZ(-Math.PI / 2).translate(xi + 0.0008, Y, z), 0x0b0b0c)); for (let i = 0; i < 6; i++) { const v = (i - 2.5) * r * 0.313, h = Math.sqrt(r * r - v * v) - 0.0020; L.push(box(xi + 0.0010, xi + 0.0030, Y + v - 0.0022, Y + v + 0.0022, z - h, z + h, 0x2d2e30, 0.0006)); } }
  // the baked light is too coarse to look into the open bench and takes it for a closed box: what lies in it gets half as much light again (3115 to 3117)
  const LIT = 1.55; put(join(L), new THREE.MeshStandardMaterial({ name: 'frontBayGoods', color: new THREE.Color(LIT, LIT, LIT), vertexColors: true, roughness: 0.55 }), 'frontBayGoods');
  put(mergeAt([[foil([[1.2035, 1.8680, zA - 0.0150], [1.2030, 1.8640, -0.285], [1.1950, 1.7900, -0.365], [1.1700, 1.6400, -0.395], [1.1300, 1.4900, -0.390], [1.0800, 1.4450, -0.370]], 0.0470, 3)], [foil([[0.7900, 1.4480, -0.4650], [0.8800, 1.4480, -0.4400], [0.9700, 1.4450, -0.3700], [1.0700, 1.4450, -0.3300]], 0.0440, 8)]]), foilSkin(), 'frontBayFoil');
  { // HOT and COLD, and the heater's small print, which cannot be read
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#eceae3'; q.fillRect(0, 0, 256, 256); q.textAlign = 'center'; for (const [x, col, t, f] of [[64, '#c4241c', 'HOT', 42], [192, '#2f72b8', 'COLD', 36]]) { q.fillStyle = col; q.beginPath(); q.arc(x, 64, 62, 0, 7); q.fill(); q.fillStyle = '#f4f3ee'; q.font = `600 ${f}px Arial`; q.fillText(t, x, 78); }
    q.fillStyle = '#8d8b85'; const R = rng(4); for (let y = 138; y < 250; y += 7) for (let x = 4; x < 252;) { const l = 6 + R() * 22; q.fillRect(x, y, Math.min(l, 252 - x), 3); x += l + 4; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const z = -0.7440, disc = (x, y, r, u) => { const d = new THREE.CircleGeometry(r, 28), U = d.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, u + (U.getX(i) - 0.5) * 0.48, 0.75 + (U.getY(i) - 0.5) * 0.48); return [d, [x, y, z]]; }, txt = new THREE.PlaneGeometry(0.088, 0.120), T = txt.attributes.uv; for (let i = 0; i < T.count; i++) T.setY(i, T.getY(i) * 0.47);
    put(mergeAt([disc(1.0050, 1.8380, 0.0205, 0.25), disc(0.9900, 1.6420, 0.0165, 0.75), [txt, [1.0100, 1.7400, z]]]), new THREE.MeshStandardMaterial({ name: 'heaterLabels', map: t, roughness: 0.6 }), 'frontBayLabels').userData.noPick = true; }
  return g;
}
