// Small geometry helpers shared by the bath fixtures and the spice rack.
import * as THREE from 'three';

/** colour a geometry with one flat vertex colour so mixed-colour goods merge into one mesh */
export function tint(g, hex) { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export function join(list) {
  const pos = [], nor = [], uv = [], col = []; let hasC = false;
  const push = (to, from) => { for (let i = 0; i < from.length; i++) to.push(from[i]); };
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; push(pos, g.attributes.position.array); push(nor, g.attributes.normal.array); push(uv, g.attributes.uv.array); if (g.attributes.color) { hasC = true; push(col, g.attributes.color.array); } }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (hasC) m.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return m;
}
export const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
export const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => { g.rotateY(ry); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };

/** Skin through closed rings (arrays of [x,y,z], same count). caps: close the first / last ring with a fan. */
export function loft(rings, { capStart = false, capEnd = false } = {}) {
  const n = rings[0].length, pos = [], uv = [], idx = [];
  rings.forEach((r, j) => { for (let i = 0; i <= n; i++) { const p = r[i % n]; pos.push(p[0], p[1], p[2]); uv.push(i / n, j / (rings.length - 1)); } });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const cap = (r, flip) => { const c = r.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]), k = pos.length / 3; pos.push(...c); uv.push(0.5, 0.5); for (const p of r) { pos.push(p[0], p[1], p[2]); uv.push(0.5, 0.5); } for (let i = 0; i < n; i++) { const a = k + 1 + i, b = k + 1 + ((i + 1) % n); if (flip) idx.push(k, b, a); else idx.push(k, a, b); } };
  if (capStart) cap(rings[0], false); if (capEnd) cap(rings[rings.length - 1], true);
  // rings may run either way round: turn the skin so it faces outward (positive enclosed volume)
  let vol = 0, c0 = [0, 1, 2].map((k) => { let s = 0; for (let i = k; i < pos.length; i += 3) s += pos[i]; return s / (pos.length / 3); });
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]].map((q) => [pos[q * 3] - c0[0], pos[q * 3 + 1] - c0[1], pos[q * 3 + 2] - c0[2]]); vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  if (vol < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal;                                    // weld the wrap seam's normals
  for (let j = 0; j < rings.length; j++) { const a = j * (n + 1), b = a + n, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
