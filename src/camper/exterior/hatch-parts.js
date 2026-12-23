// Parts of the moulded compartment doors, from the photos of the open ones: 5662 (battery: white frame with a recessed
// ledge, screws, black rubber on the inner lip; door back with white rim, black seal and bare aluminium), 3128/3129
// (fridge vent: louvres pressed out of the bare sheet), 3063/3064 and 3058 (flat doors: white sheet, zinc cam latches).
import * as THREE from 'three';
import { roundedRectShape, mergeGeometries } from '../../core/geom.js';
import { mat } from '../../core/materials.js';
import { bareAluMat } from './hatch-light.js';

/** Outline of a rounded rectangle: points with outward normals, counter-clockwise. */
function outline(w, h, r, arc = 10) {
  const P = [], C = [[w / 2 - r, h / 2 - r], [-w / 2 + r, h / 2 - r], [-w / 2 + r, -h / 2 + r], [w / 2 - r, -h / 2 + r]];
  C.forEach(([x, y], k) => { for (let i = 0; i <= arc; i++) { const a = (k + i / arc) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); P.push([x + c * r, y + s * r, c, s]); } });
  return P;
}
/**
 * Moulding round a rounded rectangle. profile = [d, z] points, d outward from the rectangle's edge, listed from the
 * inside round the front to the outside (faces point to the left of the walking direction turned toward +z). Every
 * strip has its own normal, so edges stay crisp.
 */
export function ringSweep(w, h, r, profile, arc = 10) {
  const O = outline(w, h, r, arc), n = O.length, pos = [], nor = [], idx = [];
  for (let k = 0; k + 1 < profile.length; k++) {
    const [d0, z0] = profile[k], [d1, z1] = profile[k + 1], L = Math.hypot(d1 - d0, z1 - z0); if (L < 1e-7) continue;
    const nd = -(z1 - z0) / L, nz = (d1 - d0) / L, b = pos.length / 3;
    for (const [x, y, c, s] of O) for (const [d, z] of [[d0, z0], [d1, z1]]) { pos.push(x + c * d, y + s * d, z); nor.push(c * nd, s * nd, nz); }
    for (let i = 0; i < n; i++) { const a = b + i * 2, e = b + ((i + 1) % n) * 2; idx.push(a, a + 1, e, e, a + 1, e + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
/** Round rubber bead of radius q, its centre d outside the rectangle's edge at height z. */
export const beadGeometry = (w, h, r, d, z, q) => ringSweep(w, h, r, Array.from({ length: 11 }, (_, i) => { const a = Math.PI - i / 10 * 2 * Math.PI; return [d + Math.cos(a) * q, z + Math.sin(a) * q]; }));

const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (name) o.name = name; return o; };

/**
 * White frame on the wall: face `fw` wide with a thin bead along the opening, a jamb down to a ledge the closed door
 * rests on, then black rubber on the ledge's inner lip. Local z 0 = wall skin.
 */
export function mouldedFrame(w, h, r, { fw, ledge }) {
  const g = new THREE.Group(), zL = -0.014, q = Math.min(0.0045, ledge * 0.42);
  g.add(mesh(ringSweep(w, h, r, [[-ledge, zL - 0.012], [-ledge, zL], [0, zL], [0, 0.0085], [0.0008, 0.0098], [0.0032, 0.0108], [0.0055, 0.0098], [0.0062, 0.0088], [fw - 0.0045, 0.0082], [fw - 0.0015, 0.0066], [fw, 0.0035], [fw, -0.003]], 14), mat('hatchPlastic'), 'hatchFlange'));
  g.add(mesh(beadGeometry(w, h, r, -ledge + q * 0.7, zL + q * 0.55, q), mat('rubberBlack')));
  if (ledge > 0.0075) for (const [x, y] of [[-w * 0.22, h / 2], [w * 0.22, h / 2], [-w * 0.22, -h / 2], [w * 0.22, -h / 2], [-w / 2, h * 0.2], [w / 2, -h * 0.2]]) {   // screws through the jamb
    const s = mesh(new THREE.CylinderGeometry(0.0032, 0.0036, 0.0016, 12), mat('steelGalv')), sx = Math.abs(x) > w / 2 - 1e-6;
    if (sx) s.rotation.z = Math.PI / 2; s.position.set(sx ? x - Math.sign(x) * 0.0007 : x, sx ? y : y - Math.sign(y) * 0.0007, -0.007); g.add(s);
  }
  return g;
}

/** One louvre pressed outward from the sheet: closed at the top and the ends, open slit along the bottom. Local z 0 = sheet. */
function louvreGeometry(w, h, d, back) {
  const nu = 14, nv = 5, pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, e = Math.min(1, Math.min(u, 1 - u) * w / 0.011), end = Math.sin(e * Math.PI / 2), s = Math.sin(v * Math.PI / 2);
    pos.push((u - 0.5) * w, h / 2 - v * h, d * end * Math.pow(s, 0.8));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; back ? idx.push(a, b, c, b, e, c) : idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const holePath = (x, y, w, h) => new THREE.Path([new THREE.Vector2(x - w / 2, y - h / 2), new THREE.Vector2(x - w / 2, y + h / 2), new THREE.Vector2(x + w / 2, y + h / 2), new THREE.Vector2(x + w / 2, y - h / 2)]);
const flip = (g) => { const i = g.index; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k + 1); i.setX(k + 1, i.getX(k + 2)); i.setX(k + 2, a); } const n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k)); return g; };

/**
 * Door of stamped sheet in a white frame: louvres pressed outward, painted white outside, bare inside, black seal
 * behind the frame. W × H = outside size, z 0 = middle of its thickness. Returns { front: [meshes], back: [meshes] }.
 */
export function stampedDoor(W, H, r, louvres) {
  const rim = 0.0155, z0 = -0.012, z1 = 0.012, zp = 0.0082, white = mat('hatchPlastic'), front = [], back = [];
  front.push(mesh(ringSweep(W, H, r, [[-rim, zp - 0.001], [-rim, z1 - 0.0022], [-rim + 0.0018, z1 - 0.0004], [-rim + 0.004, z1], [-0.0042, z1], [-0.0014, z1 - 0.0014], [0, z1 - 0.0044], [0, z0 + 0.002], [-0.002, z0], [-rim, z0], [-rim, zp - 0.001]], 14), white));
  const cells = louvres.flatMap((L) => Array.from({ length: L.n }, (_, i) => ({ x: L.x ?? 0, y: (L.y ?? 0) + L.h / 2 - (i + 0.5) * L.h / L.n, w: L.w, h: Math.min(0.015, L.h / L.n * 0.62) })));
  const sheet = (z, flipIt) => { const s = roundedRectShape(W - 2 * rim + 0.002, H - 2 * rim + 0.002, Math.max(0.006, r - rim)); for (const c of cells) s.holes.push(holePath(c.x, c.y, c.w, c.h)); const g = new THREE.ShapeGeometry(s, 10); if (flipIt) flip(g); g.translate(0, 0, z); g.deleteAttribute('uv'); return g; };
  const lv = (z, b) => cells.map((c) => louvreGeometry(c.w, c.h, 0.0062, b).translate(c.x, c.y, z));
  front.push(mesh(mergeGeometries([sheet(zp, false), ...lv(zp, false)].map((g) => g.toNonIndexed())), white));
  const bare = mergeGeometries([sheet(zp - 0.0009, true), ...lv(zp - 0.0009, true)].map((g) => g.toNonIndexed()));
  { const p = bare.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / 0.4; uv[i * 2 + 1] = p.getY(i) / 0.4; } bare.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  back.push(mesh(bare, bareAluMat()));
  back.push(mesh(beadGeometry(W - 2 * rim, H - 2 * rim, Math.max(0.006, r - rim), -0.0062, z0 + 0.0036, 0.0058), mat('rubberBlack')));      // hollow bulb seal
  back.push(mesh(ringSweep(W - 2 * rim, H - 2 * rim, Math.max(0.006, r - rim), [[0, z0 + 0.001], [-0.0125, z0 + 0.004], [-0.0125, zp - 0.001]]), mat('rubberBlack')));
  for (const s of [-1, 1]) { const v = mesh(new THREE.CylinderGeometry(0.0021, 0.0026, 0.0014, 10).rotateX(-Math.PI / 2), mat('steelGalv')); v.position.set(s * 0.012, H / 2 - rim * 0.5, z0 - 0.0005); back.push(v); }   // rivets at the joint of the frame
  return { front, back };
}

/** Back of a flat door: white trim round the edge, plain or pebbled sheet inside it (3064, 3058). z = back face of the slab. */
export function flatBack(W, H, r, z, sheetMat) {
  const t = 0.02, out = [];
  out.push(mesh(ringSweep(W, H, r, [[-t, z + 0.002], [-t, z - 0.0012], [-t + 0.0012, z - 0.0022], [-0.0035, z - 0.0022], [-0.0012, z - 0.0012], [-0.0012, z + 0.002]].reverse()), mat('hatchPlastic')));
  const g = new THREE.ShapeGeometry(roundedRectShape(W - 2 * t + 0.002, H - 2 * t + 0.002, Math.max(0.006, r - t)), 10); flip(g); g.translate(0, 0, z - 0.0006);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.12, uv.getY(i) / 0.12);
  out.push(mesh(g, sheetMat)); return out;
}

/** Keyed cam latch. Outside: chrome barrel on a small raised pad. Inside: nut, washer and the cam on its screw (3058, 3064). zf / zb = faces of the door there. */
export function camLatch(zf, zb, { pad = true, dir = 1 } = {}) {
  const front = new THREE.Group(), back = new THREE.Group(), zinc = mat('steelGalv');
  if (pad) front.add(mesh(new THREE.ExtrudeGeometry(roundedRectShape(0.034, 0.038, 0.012), { depth: 0.0006, bevelEnabled: true, bevelThickness: 0.0009, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, zf + 0.0005), mat('hatchPlastic')));
  const zq = zf + (pad ? 0.0018 : 0);
  front.add(mesh(new THREE.LatheGeometry([[0.0118, 0], [0.0118, 0.003], [0.0108, 0.0048], [0.0084, 0.0055], [0.0078, 0.0046], [0, 0.0046]].map((p) => new THREE.Vector2(...p)), 28).rotateX(Math.PI / 2).translate(0, 0, zq), mat('chrome')));
  front.add(mesh(new THREE.BoxGeometry(0.0016, 0.0076, 0.0006).translate(0, 0, zq + 0.0048), mat('plasticBlack')));
  back.add(mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.0012, 22).rotateX(Math.PI / 2).translate(0, 0, zb - 0.0006), zinc));
  back.add(mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.0042, 6).rotateX(Math.PI / 2).translate(0, 0, zb - 0.0033), zinc));
  back.add(mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0045, 18).rotateX(Math.PI / 2).translate(0, 0, zb - 0.0072), zinc));
  const s = new THREE.Shape(); s.absarc(0, 0, 0.0082, 0, Math.PI, false); s.lineTo(-0.0068, -0.030); s.absarc(0, -0.034, 0.0068, Math.PI, Math.PI * 2, false); s.closePath();
  const cam = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0022, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, zb - 0.0112), zinc); cam.scale.y = dir; back.add(cam);
  back.add(mesh(new THREE.CylinderGeometry(0.0048, 0.0052, 0.0028, 6).rotateX(Math.PI / 2).translate(0, 0, zb - 0.0126), mat('chrome')));
  return { front, back };
}

/** Inside of a box seen from the opening (+z): four walls and a back, uv in metres. x0…y1 in the opening frame, from z0 back to z1. */
export function boxInside(x0, x1, y0, y1, z0, z1) {
  const pos = [], nor = [], uv = [], idx = [], quad = (p, n, f) => { const b = pos.length / 3; for (const q of p) { pos.push(...q); nor.push(...n); uv.push(...f(q)); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], (q) => [q[0], q[1]]);
  quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, 1, 0], (q) => [q[0] + 0.31, q[2] + 0.17]);
  quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, -1, 0], (q) => [q[0] + 0.62, q[2] + 0.43]);
  quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [1, 0, 0], (q) => [q[2] + 0.11, q[1] + 0.71]);
  quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [-1, 0, 0], (q) => [q[2] + 0.53, q[1] + 0.29]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
/** The wall seen round a box narrower than its opening: up to four strips at depth z. */
export function throatFace(ow, oh, x0, x1, y0, y1, z) {
  const X0 = -ow / 2, X1 = ow / 2, Y0 = -oh / 2, Y1 = oh / 2, a = Math.max(X0, x0), b = Math.min(X1, x1), c = Math.max(Y0, y0), d = Math.min(Y1, y1), pos = [], uv = [], nor = [], idx = [];
  for (const [p, q, s, t] of [[X0, a, Y0, Y1], [b, X1, Y0, Y1], [a, b, Y0, c], [a, b, d, Y1]]) if (q - p > 1e-4 && t - s > 1e-4) { const k = pos.length / 3; for (const [x, y] of [[p, s], [q, s], [q, t], [p, t]]) { pos.push(x, y, z); uv.push(x, y); nor.push(0, 0, 1); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
