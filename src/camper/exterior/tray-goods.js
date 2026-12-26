// What lies in the long tray under the entry door (3059, 3058): at its outer end a black tool bag whose webbing handle hangs over the rim, further in an olive canvas bag with a black strap, and
// over it the thick black power cable in loops that stand above the rim, a white paper tag round it. (A dark blue thing between them can't be made out in the photo and is left out.)
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from '../../core/materials.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** cheap smooth wobble, the same every time */
const wob = (a, b, s = 0) => Math.sin(a * 3.1 + s) * Math.cos(b * 2.3 + s * 1.7) * 0.6 + Math.sin(a * 6.7 - b * 5.1 + s * 2.9) * 0.4;

/** A stuffed bag: `at(u, v, w)` gives the place on it for u, v, w in -1..1 (one of them ±1): a box w x h x l with soft edges, bulging and wrinkled; `top(w)` its height along the length. */
function bag({ w, l, r, top, bulge = 0.010, wrinkle = 0.0035, seed = 0 }) {
  const at = (u, v, k) => {
    const h = top(k), half = [w / 2, h / 2, l / 2], q = [u, v, k].map((t, i) => t * half[i]), c = q.map((t, i) => THREE.MathUtils.clamp(t, r - half[i], half[i] - r)), d = V(q[0] - c[0], q[1] - c[1], q[2] - c[2]), n = d.length() || 1; d.multiplyScalar(r / n);
    const p = V(c[0] + d.x, c[1] + d.y + h / 2, c[2] + d.z), out = d.clone().normalize();
    const fat = bulge * (1 - u * u * (Math.abs(u) < 1 ? 1 : 0)) * (1 - k * k * (Math.abs(k) < 1 ? 1 : 0)) * (v > -0.99 ? 1 : 0);
    return p.addScaledVector(out, Math.max(0, fat) + (v > -0.9 ? wrinkle * wob(u * 2 + v, k * 2.4 - v, seed) : 0));
  };
  const g = new THREE.BoxGeometry(2, 2, 2, 12, 8, 16), P = g.attributes.position, ease = (t) => Math.sin(t * Math.PI / 2); for (let i = 0; i < P.count; i++) { const p = at(ease(P.getX(i)), ease(P.getY(i)), ease(P.getZ(i))); P.setXYZ(i, p.x, p.y, p.z); }      // the points crowd toward the edges, where it bends
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); const m = mergeVertices(g, 1e-5); m.computeVertexNormals(); return { geo: m, at };
}
/** flat strap `wide` along the points, its width along `side` */
function strap(points, wide, side, off = 0.0012) {
  const c = new THREE.CatmullRomCurve3(points), N = points.length * 6, pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const p = c.getPoint(i / N), n = side.clone().cross(c.getTangent(i / N)).normalize(); for (const s of [-0.5, 0.5]) pos.push(...p.clone().addScaledVector(side, s * wide).addScaledVector(n, off).toArray()); if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a, a - 1, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const cord = (points, r, closed = false, per = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), points.length * per, r, 7, closed);
const joined = (list) => { const pos = [], nor = [], idx = []; for (const g of list) { const o = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(i + o); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g; };

/** x0: middle of the tray across; its outer end lies at z = -0.022, its floor at y = 0.005, its rim at y = `rim`. Nothing stands more than 6 cm over the rim: it has to pass under the hatch's frame. */
export function trayGoods({ x0, rim, web }) {
  const root = new THREE.Group(); root.name = 'trayGoods'; const X = V(1, 0, 0), Z = V(0, 0, 1);
  const put = (geo, m, name, x = 0, y = 0, z = 0, turn = 0) => { const q = new THREE.Mesh(geo, m); q.name = name; q.position.set(x, y, z); q.rotation.y = turn; q.castShadow = q.receiveShadow = true; root.add(q); return q; };
  const nylon = new THREE.MeshStandardMaterial({ name: 'bagNylon', color: 0x232425, roughness: 0.82 }), canvas = new THREE.MeshStandardMaterial({ name: 'bagCanvas', color: 0x3a3f31, roughness: 0.92 });
  // the tool bag fills the tray's width; its top falls from 5 cm over the rim to the rim at the outer end
  { const B = bag({ w: 0.385, l: 0.400, r: 0.030, top: (k) => THREE.MathUtils.lerp(rim + 0.034, rim - 0.012, THREE.MathUtils.smoothstep(k, -0.75, 1)), seed: 1.3 }), z = -0.262, E = 0.985, edge = [];
    for (let i = 0; i < 40; i++) { const s = (i / 40) * 4, a = s % 1 * 2 - 1, [u, w] = [[a, 1], [1, -a], [-a, -1], [-1, a]][s | 0]; edge.push(B.at(u * E, 1, w * E)); }
    put(B.geo, nylon, 'toolBag', x0, 0.005, z);
    const over = (k, u0, u1) => Array.from({ length: 13 }, (_, i) => B.at(THREE.MathUtils.lerp(u0, u1, i / 12), 1, k).add(V(0, 0.0008, 0)));
    put(joined([cord(edge, 0.0030, true, 3), cord(over(0.42, -0.94, 0.94), 0.0022), cord(over(-0.12, -0.94, 0.94), 0.0022)]), mat('rubberBlack'), 'toolBagPiping', x0, 0.005, z);
    // webbing: one handle lies across the top, the other runs to the rim and hangs over it (that part belongs to the tray's `strap`), one end hangs down inside
    const lie = (u, k, up = 0.004) => B.at(u, 1, k).add(V(0, up, 0)), ends = [-0.090, 0.090].map((dx) => { const u = dx / 0.1925; return strap([lie(u, 0.10, 0.001), lie(u, 0.45), lie(u, 0.80), V(dx, rim + 0.0025, 0.224), V(dx, rim + 0.0030, 0.239)], 0.028, X, 0); });
    put(joined([strap([lie(-0.55, -0.62, 0.001), lie(-0.42, -0.60, 0.010), lie(-0.1, -0.56, 0.021), lie(0.25, -0.58, 0.018), lie(0.55, -0.62, 0.001)], 0.026, Z), strap([lie(0.62, -0.70, 0.002), lie(0.72, -0.96, 0.004), V(0.140, 0.155, -0.224), V(0.146, 0.090, -0.236)], 0.026, X), ...ends]), web, 'toolBagWebbing', x0, 0.005, z); }
  // the olive bag on the passenger side, flat on its back, a strap across it
  { const B = bag({ w: 0.235, l: 0.560, r: 0.020, top: () => rim - 0.010, bulge: 0.006, seed: 4.1 }), x = x0 + 0.078, z = -0.900;
    put(B.geo, canvas, 'canvasBag', x, 0.005, z, 0.03); const lie = (u, k, up) => B.at(u, 1, k).add(V(0, up, 0));
    put(strap([lie(-0.2, 0.86, 0.001), lie(0, 0.70, 0.010), lie(0.16, 0.42, 0.017), lie(0.20, 0.10, 0.014), lie(0.1, -0.20, 0.001)], 0.028, X), web, 'canvasBagStrap', x, 0.005, z, 0.03); }
  // the cable: loops leaning on the driver-side wall, their far side over the rim, both ends down in the tray
  { const p = [], T = 3.4; for (let i = 0; i <= 80; i++) { const a = i / 80 * T * Math.PI * 2 + 2.2, e = 1 + 0.07 * Math.sin(a * 0.41 + 1) + 0.03 * Math.sin(a * 1.7), s = Math.cos(a); p.push(V(x0 - 0.020 + s * 0.150 * e, 0.155 - s * 0.062 + 0.010 * Math.sin(a * 0.53) + 0.004 * (i % 24) / 24, -0.880 + Math.sin(a) * 0.265 * e)); }
    p.push(V(x0 - 0.055, 0.110, -0.560), V(x0 - 0.020, 0.080, -0.520)); put(cord(p, 0.0088, false, 4), new THREE.MeshStandardMaterial({ name: 'powerCable', color: 0x18191a, roughness: 0.55 }), 'powerCable');
    const tag = new THREE.PlaneGeometry(0.052, 0.074, 4, 1), P = tag.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 0.006 * Math.sin(P.getX(i) * 50)); tag.translate(0, 0.0355, 0); tag.computeVertexNormals();      // its lower edge lies round the cable
    const m = put(tag, new THREE.MeshStandardMaterial({ name: 'cableTag', color: 0xe9e8e4, roughness: 0.8, side: THREE.DoubleSide }), 'cableTag', x0 - 0.055, 0.110, -0.560); m.rotation.set(-0.3, 0.9, 0.2); }
  return root;
}
