// Plan outlines with a true radius at every corner, and walls with a rolled top edge lofted along them.
import * as THREE from 'three';

/** Closed polygon [[x, z, radius], …] → points with outward normals; every corner is a tangent arc, so walls shade smoothly. */
export function outline(poly, step = Math.PI / 14) {
  let area = 0; const n = poly.length; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const V = area < 0 ? [...poly].reverse() : poly, E = V.map((a, i) => { const b = V[(i + 1) % n], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return { x: x / l, z: z / l, l }; });
  const T = V.map((a, i) => { const p = E[(i + n - 1) % n], q = E[i], f = Math.atan2(p.x * q.z - p.z * q.x, p.x * q.x + p.z * q.z); return { f, t: (a[2] || 0) * Math.tan(Math.abs(f) / 2) }; });
  const fit = V.map(() => 1); for (let i = 0; i < n; i++) { const j = (i + 1) % n, s = T[i].t + T[j].t, k = 0.98 * E[i].l / s; if (k < 1) { fit[i] = Math.min(fit[i], k); fit[j] = Math.min(fit[j], k); } }   // two arcs never overlap on one side
  const out = [];
  V.forEach((a, i) => {
    const p = E[(i + n - 1) % n], { f, t } = T[i], r = (a[2] || 0) * fit[i], sx = a[0] - p.x * t * fit[i], sz = a[1] - p.z * t * fit[i], s = Math.sign(f) || 1, cx = sx - s * r * p.z, cz = sz + s * r * p.x, k = Math.max(1, Math.ceil(Math.abs(f) / step));
    for (let j = 0; j <= k; j++) { const g = f * j / k, c = Math.cos(g), q = Math.sin(g), nx = p.z * c + p.x * q, nz = -p.x * c + p.z * q; out.push([cx + s * r * nx, cz + s * r * nz, nx, nz]); }
  });
  return out;
}

/** Collects triangles with explicit normals. uv(x, y, z) → [u, v]. */
export class Solid {
  constructor(uv = (x, y, z) => [x, z]) { this.p = []; this.n = []; this.t = []; this.uv = uv; }
  tri(a, b, c, na, nb, nc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; if (Math.hypot(X, Y, Z) < 1e-13) return;
    const m = [na[0] + nb[0] + nc[0], na[1] + nb[1] + nc[1], na[2] + nb[2] + nc[2]]; if (X * m[0] + Y * m[1] + Z * m[2] < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; }   // face the way the normals point
    this.p.push(...a, ...b, ...c); this.n.push(...na, ...nb, ...nc); for (const q of [a, b, c]) this.t.push(...this.uv(...q));
  }
  /** Wall along outline O. rows: [inset from the outline into the material, y, horizontal, vertical part of the normal]. hole: the material is outside O. */
  wall(O, rows, hole) {
    const s = hole ? 1 : -1, at = (q, [o, y]) => [q[0] + s * q[2] * o, y, q[1] + s * q[3] * o], nr = (q, [, , c, v]) => [-s * q[2] * c, v, -s * q[3] * c];
    O.forEach((a, i) => { const b = O[(i + 1) % O.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-7 && a[2] * b[2] + a[3] * b[3] > 0.99999) return;
      for (let j = 0; j + 1 < rows.length; j++) { const u = rows[j], v = rows[j + 1], A = at(a, u), B = at(b, u), C = at(b, v), D = at(a, v), nA = nr(a, u), nB = nr(b, u), nC = nr(b, v), nD = nr(a, v); this.tri(A, B, C, nA, nB, nC); this.tri(A, C, D, nA, nC, nD); } });
    return this;
  }
  /** Flat face at height y between outline O and the holes H, all inset by o. */
  face(O, H, o, y, up = 1) {
    const ring = (L, s) => { const r = []; for (const q of L) { const x = q[0] + s * q[2] * o, z = q[1] + s * q[3] * o, l = r[r.length - 1]; if (!l || Math.hypot(l.x - x, l.y - z) > 2e-5) r.push(new THREE.Vector2(x, z)); } if (Math.hypot(r[0].x - r[r.length - 1].x, r[0].y - r[r.length - 1].y) < 2e-5) r.pop(); return r; };   // near-duplicate points would leave gaps
    const c = ring(O, -1), h = H.map((L) => ring(L, 1).reverse()), P = [...c, ...h.flat()], N = [0, up, 0];
    for (const f of THREE.ShapeUtils.triangulateShape(c, h)) { const [a, b, d] = f.map((i) => [P[i].x, y, P[i].y]); this.tri(a, b, d, N, N, N); }
    return this;
  }
  /** Adds an indexed or plain geometry. */
  add(g, uv = this.uv) { const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, N = q.attributes.normal; for (let i = 0; i < P.count; i++) { const a = [P.getX(i), P.getY(i), P.getZ(i)]; this.p.push(...a); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.t.push(...uv(...a)); } return this; }
  geometry() { const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.t, 2)); return g; }
}
/** Profile rows of a wall from yb up to yt whose top edge is rolled with radius r (draft: how much slimmer the foot is). */
export function rolled(yb, yt, r, draft = 0, n = 5) { const R = [[draft, yb, 1, 0]]; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; R.push([r * (1 - Math.cos(a)), yt - r + r * Math.sin(a), Math.cos(a), Math.sin(a)]); } return R; }
export const rect = (x0, z0, x1, z1, r) => [[x0, z0, r], [x1, z0, r], [x1, z1, r], [x0, z1, r]];

/** Normal map from a square height field (Float32Array, n × n, row 0 at the top of the picture). */
export function normalTexture(h, n, k, wrap = false) {
  const d = new Uint8Array(n * n * 4), at = wrap ? (x, y) => h[((y + n) % n) * n + (x + n) % n] : (x, y) => h[Math.min(n - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = -(at(x + 1, y) - at(x - 1, y)) * k, b = (at(x, y + 1) - at(x, y - 1)) * k, l = 127.5 / Math.hypot(a, b, 1), i = ((n - 1 - y) * n + x) * 4; d[i] = 127.5 + a * l; d[i + 1] = 127.5 + b * l; d[i + 2] = 127.5 + l; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** Tileable cast grain: noise smoothed to about `r` pixels, −1…1. */
export function grain(n, r, seed = 7) {
  let s = seed, h = new Float32Array(n * n); const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; for (let i = 0; i < h.length; i++) h[i] = rnd() - 0.5;
  for (let pass = 0; pass < 4; pass++) { // running sums: the width of the blur costs nothing
    const o = new Float32Array(n * n), st = pass % 2 ? n : 1, ln = pass % 2 ? 1 : n;
    for (let q = 0; q < n; q++) { let a = 0; for (let k = -r; k <= r; k++) a += h[q * ln + ((k + n) % n) * st]; for (let x = 0; x < n; x++) { o[q * ln + x * st] = a; a += h[q * ln + ((x + r + 1) % n) * st] - h[q * ln + ((x - r + n) % n) * st]; } }
    h = o;
  }
  let m = 0; for (const v of h) m = Math.max(m, Math.abs(v)); return h.map((v) => v / m);
}

/** Shades a sheet's narrow edges like its front (+z). One to six millimetres deep and seen almost along them they mirrored the bright window or a lamp in a line thinner than a pixel: a row of white dashes (user).
 *  A hair is left of their own directions, brushed grain needs it to lie on these faces. `ends`: only the two ends (±x), where two parts meet at a narrow joint. */
export function edgesLikeFront(g, ends = false) {
  const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (ends ? Math.abs(N.getX(i)) > 0.7 : N.getZ(i) < 0.5) N.setXYZ(i, N.getX(i) * 0.15, N.getY(i) * 0.15, 0.989); return g;
}
