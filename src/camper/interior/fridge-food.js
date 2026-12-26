// What was in the fridge in IMG_6518, shelf by shelf (own plain labels instead of the brands).
// Local frame: x left → right as you look in, y up, z toward you. Origin of every item: the middle of its footprint.
import * as THREE from 'three';
import { mergeVertices } from '../../core/geomfast.js';
import { makeNoise, rng } from '../../core/noise.js';
import { boxGeo, mergeAt } from './kit.js';

const V2 = THREE.Vector2;
const std = (color, roughness = 0.5, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, ...extra });
const clear = (color, opacity, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.08, transparent: true, opacity, depthWrite: false, ...extra });
const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new V2(r, y)), seg);
const tube = (r0, r1, y0, y1) => lathe([[r0 * 0.94, y0], [r0, y0 + 0.002], [r1, y1]]);
function label(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
/** a soft crumpled bag: ellipsoid pushed about by noise, sharp little ridges like thin film */
function bag(rx, ry, rz, seed, { crumple = 0.16, seg = 40 } = {}) {
  let g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-5); const n = makeNoise(seed), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = (f, o) => n(x * f + 40 + o, y * f + z * f * 0.7 + 40), k = 1 + crumple * (q(2.2, 0) + 0.7 * (1 - 2 * Math.abs(q(5, 7))) * 0.5 + 0.35 * (1 - 2 * Math.abs(q(11, 3)))); P.setXYZ(i, x * rx * k, Math.max(-ry * 0.82, y * ry * k) + ry * 0.82, z * rz * k); }
  g.computeVertexNormals(); return g;
}

export function stockFridge({ x0, x1, shelves, z = -0.24 }) {
  const root = new THREE.Group(); root.name = 'fridgeFood'; const R = rng(77), w = x1 - x0, [low, mid, top] = shelves;
  const put = (x, y, dz, parts, rotY = 0) => { const g = new THREE.Group(); g.position.set(x0 + x * w, y + 0.0013, z + dz);      // on the shelf's wires
    g.rotation.y = rotY; for (const [geo, m, p = [0, 0, 0], r] of parts) { const o = new THREE.Mesh(geo, m); o.position.set(...p); if (r) o.rotation.set(...r); o.castShadow = !m.transparent; o.receiveShadow = true; g.add(o); } root.add(g); return g; };
  const white = std(0xf4f3ee, 0.45);

  // ---- top shelf: two dip tubs, the yellow camping egg box, a glass box, half & half
  const dip = std(0xd9c7a4, 0.7), film = std(0xa9c873, 0.25, { clearcoat: 0.6 });
  for (const x of [0.078, 0.268]) put(x, top, 0.09, [[tube(0.034, 0.0425, 0, 0.040), clear(0xe9e4d6, 0.5)], [new THREE.CylinderGeometry(0.039, 0.033, 0.034, 32).translate(0, 0.018, 0), dip], [new THREE.CylinderGeometry(0.0445, 0.0445, 0.003, 32).translate(0, 0.0415, 0), film]]);
  { const y = std(0xf0b310, 0.32, { clearcoat: 0.4 }), cup = new THREE.SphereGeometry(0.0255, 20, 12), parts = [[boxGeo(0.166, 0.020, 0.116, { r: 0.008 }), [0, 0.046, 0]], [boxGeo(0.176, 0.004, 0.126, { r: 0.0018 }), [0, 0.040, 0]]];
    for (const i of [-1, 0, 1]) for (const k of [-1, 1]) parts.push([cup, [i * 0.053, 0.0275, k * 0.028]], [cup, [i * 0.053, 0.0700, k * 0.028]]); parts.push([boxGeo(0.030, 0.012, 0.010, { r: 0.003 }), [0.05, 0.040, 0.066]]); put(0.50, top, 0.04, [[mergeAt(parts), y]], 0.12); }
  put(0.745, top, 0.055, [[boxGeo(0.086, 0.055, 0.080, { r: 0.010 }), clear(0xdfeadf, 0.35), [0, 0.0275, 0]], [boxGeo(0.074, 0.034, 0.066, { r: 0.012 }), std(0xe2dcae, 0.8), [0, 0.020, 0]], [boxGeo(0.092, 0.009, 0.086, { r: 0.004 }), clear(0xbfe0d2, 0.7), [0, 0.058, 0]]]);
  { const s = 0.070, H = 0.120, print = label(512, 440, (g, W, Hh) => { g.fillStyle = '#f7f5ef'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#3f2559'; g.fillRect(0, 0, W, 60); g.fillStyle = '#9fc64c'; g.fillRect(0, Hh - 34, W, 34); g.fillStyle = '#b32430'; g.font = 'bold 44px Georgia'; g.textAlign = 'center'; g.fillText('DAIRY', 128, 130); g.fillStyle = '#4a2b66'; g.font = 'bold 58px Georgia'; g.fillText('Half', 128, 220); g.fillText('& Half', 128, 284); g.strokeStyle = g.fillStyle = '#222'; g.lineWidth = 3; g.strokeRect(286, 84, 196, 300); g.font = 'bold 22px Arial'; g.fillText('Nutrition Facts', 384, 112); for (let i = 0; i < 12; i++) g.fillRect(296, 128 + i * 20, 120 + (i * 37) % 60, i % 4 ? 5 : 9); });
    const side = new THREE.BoxGeometry(s, H, s), uv = side.attributes.uv; for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setX(i, uv.getX(i) * 0.5 + (f === 4 || f === 5 ? 0 : 0.5)); }
    const roof = new THREE.BufferGeometry(), a = s / 2, h = 0.030; roof.setAttribute('position', new THREE.Float32BufferAttribute([-a, 0, a, a, 0, a, a, h, 0, -a, 0, a, a, h, 0, -a, h, 0, a, 0, -a, -a, 0, -a, -a, h, 0, a, 0, -a, -a, h, 0, a, h, 0, a, 0, a, a, 0, -a, a, h, 0, -a, 0, -a, -a, 0, a, -a, h, 0], 3)); roof.computeVertexNormals();
    const purple = std(0x3f2559, 0.5, { side: THREE.DoubleSide }); put(0.90, top, 0.02, [[side, new THREE.MeshPhysicalMaterial({ map: print, roughness: 0.5 }), [0, H / 2, 0]], [roof, purple, [0, H, 0]], [boxGeo(s, 0.016, 0.003), purple, [0, H + h + 0.006, 0]], [new THREE.CylinderGeometry(0.014, 0.014, 0.010, 24), white, [-0.010, H + 0.021, 0.021], [0.72, 0, 0]]], -0.42); }

  // ---- middle shelf: gingham jar, bag of grapes, tall butter tub, two trays
  { const g = label(64, 64, (c) => { c.fillStyle = '#f5efe9'; c.fillRect(0, 0, 64, 64); c.fillStyle = 'rgba(190,24,34,0.55)'; c.fillRect(0, 0, 32, 64); c.fillRect(0, 0, 64, 32); }); g.wrapS = g.wrapT = THREE.RepeatWrapping; g.repeat.set(12, 6);
    put(0.10, mid, 0.05, [[lathe([[0.030, 0], [0.036, 0.004], [0.037, 0.066], [0.031, 0.078], [0.031, 0.084]]), clear(0xe8ecea, 0.35)], [new THREE.CylinderGeometry(0.034, 0.033, 0.060, 28), std(0x8d8a5c, 0.8), [0, 0.033, 0]], [new THREE.CylinderGeometry(0.035, 0.035, 0.017, 32), new THREE.MeshPhysicalMaterial({ map: g, roughness: 0.35 }), [0, 0.088, 0]]]); }
  { const berry = new THREE.IcosahedronGeometry(0.0125, 2), gr = []; for (let i = 0; i < 62; i++) { const a = R() * 6.28, q = Math.sqrt(R()), y = 0.012 + R() * 0.085; const k = 1 - 0.45 * (y / 0.1); gr.push([berry, [Math.cos(a) * q * 0.070 * k, y, Math.sin(a) * q * 0.056 * k]]); }
    put(0.33, mid, 0.06, [[mergeAt(gr), std(0x6e2030, 0.35, { clearcoat: 0.5 })], [bag(0.088, 0.072, 0.072, 5, { crumple: 0.22 }), clear(0xf3f3f5, 0.20, { roughness: 0.12 })], [bag(0.075, 0.016, 0.045, 9, { crumple: 0.5 }), std(0x7d8f3a, 0.35, { clearcoat: 0.8 }), [0.005, 0.100, -0.01], [0.3, 0.2, 0.12]]], 0.2); }
  { const t = label(768, 256, (g, W, H) => { g.fillStyle = '#f0a81c'; g.fillRect(0, 0, W, H); g.strokeStyle = g.fillStyle = '#2f6b33'; g.lineWidth = 5; for (const ox of [120, 500]) { g.beginPath(); g.moveTo(ox, 210); g.quadraticCurveTo(ox - 26, 130, ox + 18, 46); g.stroke(); for (let i = 0; i < 9; i++) { g.save(); g.translate(ox - 10 + i * 3, 196 - i * 17); g.rotate(i % 2 ? 0.8 : -0.8); g.beginPath(); g.ellipse(0, -14, 7, 17, 0, 0, 7); g.fill(); g.restore(); } } g.fillStyle = '#573a10'; g.font = 'bold 30px Georgia'; g.fillText('BUTTER SPREAD', 210, 120); });
    put(0.615, mid, 0.055, [[lathe([[0.046, 0], [0.050, 0.003], [0.057, 0.122]], 48), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.4 })], [new THREE.CylinderGeometry(0.0605, 0.0595, 0.012, 48), white, [0, 0.127, 0]], [new THREE.CylinderGeometry(0.052, 0.052, 0.002, 48), std(0xf0a81c, 0.4), [0, 0.1335, 0]]]); }
  put(0.855, mid, 0.05, [[lathe([[0.040, 0], [0.046, 0.003], [0.052, 0.040]]), clear(0xf6e9e4, 0.55)], [new THREE.CylinderGeometry(0.047, 0.042, 0.034, 32), std(0xe6c9ae, 0.8), [0, 0.019, 0]], [new THREE.CylinderGeometry(0.054, 0.054, 0.006, 40), std(0xe2476f, 0.35), [0, 0.043, 0]], [boxGeo(0.10, 0.018, 0.075, { r: 0.008 }), std(0x2a2523, 0.4), [0, 0.056, 0]], ...[-0.027, -0.009, 0.009, 0.027].map((x) => [new THREE.CapsuleGeometry(0.0085, 0.045, 6, 12), std(0x9a5a2c, 0.35, { clearcoat: 0.6 }), [x, 0.069, 0], [Math.PI / 2, 0, 0]])]);

  // ---- lower shelf: strawberries, a pink bottle, the blue-lid bowl with a bottle lying on it, bags of salad
  { // strawberries lying any way round, each with its green cap
    const berry = lathe([[0, 0], [0.0050, 0.0014], [0.0106, 0.0080], [0.0142, 0.0170], [0.0138, 0.0235], [0.0095, 0.0280], [0, 0.0290]], 16), leaves = new THREE.ConeGeometry(0.0125, 0.0050, 7, 1).translate(0, 0.0300, 0), red = [], green = [];
    for (let i = 0; i < 9; i++) { const p = [((i % 3) - 1) * 0.027 + (R() - 0.5) * 0.006, 0.010 + (i > 5 ? 0.024 : 0), (((i / 3) | 0) % 2 - 0.5) * 0.045 + 0.010], r = [1.1 + R() * 1.4, R() * 6.28, (R() - 0.5) * 0.8]; red.push([berry, p, r]); green.push([leaves, p, r]); }
    put(0.10, low, 0.10, [[mergeAt(red), std(0xc3221f, 0.35, { clearcoat: 0.4 })], [mergeAt(green), std(0x4f7a2c, 0.6)], [boxGeo(0.095, 0.070, 0.100, { r: 0.010 }), clear(0xeef4f2, 0.22), [0, 0.035, 0]]]); }
  put(0.24, low, -0.06, [[lathe([[0.027, 0], [0.031, 0.004], [0.031, 0.125], [0.015, 0.150], [0.015, 0.160]]), std(0xd96a86, 0.3, { clearcoat: 0.5 })], [new THREE.CylinderGeometry(0.0315, 0.0315, 0.060, 32, 1, true), std(0xf3eef0, 0.5), [0, 0.070, 0]], [new THREE.CylinderGeometry(0.017, 0.017, 0.018, 28), white, [0, 0.168, 0]]]);
  put(0.455, low, 0.04, [[lathe([[0.050, 0], [0.066, 0.006], [0.079, 0.062]], 48), clear(0xe6efe9, 0.3)], [bag(0.070, 0.036, 0.070, 21, { crumple: 0.12, seg: 32 }), std(0xdcdca6, 0.85), [0, 0.003, 0]], [lathe([[0.0800, 0.058], [0.0835, 0.0585], [0.0835, 0.066], [0.0780, 0.0695], [0.0700, 0.0690], [0, 0.0690]], 48), std(0x1f43a8, 0.42)]]);
  { const lab = label(512, 128, (g, W, H) => { g.fillStyle = '#f2e6d6'; g.fillRect(0, 0, W, H); g.fillStyle = '#d9772f'; g.fillRect(0, 0, W, 34); g.beginPath(); g.arc(120, 80, 26, 0, 7); g.arc(170, 88, 22, 0, 7); g.fill(); g.fillStyle = '#8c2f1c'; g.font = 'bold 40px Arial'; g.fillText('PEACH', 240, 92); });
    put(0.46, low + 0.071, 0.05, [[lathe([[0, 0], [0.026, 0.001], [0.029, 0.006], [0.029, 0.120], [0.014, 0.150], [0.014, 0.158]]), std(0xe8bf95, 0.35, { clearcoat: 0.4 }), [-0.07, 0.030, 0], [0, 0, -Math.PI / 2]], [new THREE.CylinderGeometry(0.0295, 0.0295, 0.075, 36, 1, true), new THREE.MeshPhysicalMaterial({ map: lab, roughness: 0.4 }), [-0.005, 0.030, 0], [0, 0, -Math.PI / 2]], [new THREE.CylinderGeometry(0.016, 0.016, 0.016, 28), std(0xb9bbbd, 0.35, { metalness: 0.6 }), [0.095, 0.030, 0], [0, 0, -Math.PI / 2]]], -0.55); }
  { const leaf = std(0x4d7a35, 0.6, { clearcoat: 0.5, clearcoatRoughness: 0.25 }), dark = std(0x27482a, 0.3, { clearcoat: 0.9, clearcoatRoughness: 0.15 }); put(0.80, low, 0.02, [[boxGeo(0.125, 0.060, 0.110, { r: 0.012 }), clear(0xdbe6d8, 0.3), [0, 0.030, 0]], [bag(0.056, 0.030, 0.048, 31, { crumple: 0.4 }), leaf, [0, 0.002, 0]], [bag(0.084, 0.030, 0.062, 35, { crumple: 0.30 }), dark, [-0.004, 0.060, 0.006], [0.10, 0.25, -0.10]], [bag(0.050, 0.012, 0.040, 37, { crumple: 0.35 }), std(0xb9c67a, 0.4, { clearcoat: 0.8 }), [-0.012, 0.094, 0.018], [0.18, 0.25, -0.10]]]); }
  return root;
}

/** Door bins: three red cans and a teal one in the middle bin, mustard upside down in the top bin. w = door width, ys = bin floors (low … top). */
export function stockDoor({ w, ys, z = -0.052 }) {
  const root = new THREE.Group(); root.name = 'fridgeDoorFood';
  const can = (col, ink) => { const t = label(512, 256, (g, W, H) => { g.fillStyle = col; g.fillRect(0, 0, W, H); g.fillStyle = ink; for (const x of [40, 296]) { g.save(); g.translate(x, 150); g.rotate(-0.14); g.font = 'italic bold 66px Georgia'; g.fillText('Soda', 0, 0); g.fillRect(4, 14, 150, 7); g.restore(); } }); return new THREE.MeshPhysicalMaterial({ map: t, metalness: 0.45, roughness: 0.28, clearcoat: 0.5 }); };
  const red = can('#8f1622', '#f4ecec'), teal = can('#1d8f97', '#f1f7f5'), alu = new THREE.MeshStandardMaterial({ color: 0xc9cbce, metalness: 1, roughness: 0.3 });
  const body = lathe([[0.0325, 0.008], [0.0330, 0.012], [0.0330, 0.106]]), ends = mergeAt([[lathe([[0, 0.006], [0.022, 0.004], [0.025, 0], [0.0325, 0.008]]), [0, 0, 0]], [lathe([[0.0330, 0.106], [0.0275, 0.1165], [0.0272, 0.1195], [0.0255, 0.1195], [0.0245, 0.1160], [0, 0.1160]]), [0, 0, 0]]]);
  for (const s of [body, ends]) for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(s, s === ends ? alu : i === 3 ? teal : red); o.position.set(-w + 0.115 + i * 0.071, ys[1], z); o.rotation.y = 0.5 + i * 0.4; o.castShadow = o.receiveShadow = true; root.add(o); }
  const must = new THREE.Mesh(lathe([[0.014, 0], [0.016, 0.012], [0.017, 0.022], [0.029, 0.045], [0.031, 0.085], [0.028, 0.140], [0, 0.146]]).scale(1, 1, 0.72), std(0xf2b40c, 0.35, { clearcoat: 0.4 })), cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0165, 0.020, 28), std(0xf6f2e6, 0.4)), tag = new THREE.Mesh(new THREE.CylinderGeometry(0.0318, 0.0318, 0.046, 32, 1, true, -0.9, 1.8).scale(1, 1, 0.73), std(0xf7f1df, 0.5));
  must.position.set(-w + 0.12, ys[2], z); cap.position.set(-w + 0.12, ys[2] + 0.010, z); tag.position.set(-w + 0.12, ys[2] + 0.092, z); tag.rotation.y = Math.PI; root.add(must, cap, tag);
  return root;
}
