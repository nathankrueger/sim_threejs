// What lies on the roof follows it. Parts are built flat, set on the plane that touches the roof at their middle, and then bent here: up to the height
// `full` above that plane every point keeps its height above the real surface, from there on less and less, and from `none` up nothing changes. Real
// flanges are thin and sit in a bed of sealant that runs with the roof, over its rounded edge too (5614, 6251). Before this the plumbing vents' round
// flanges hovered over the shoulders (user, 2026-12-24); tests/roof.test.mjs measures every part against the shell itself.
import * as THREE from 'three';
import { roofYAt } from './shell.js';

const STEP = 0.004;
/** The roof's cross-section at x as a path: how far along it from z0 → where that is and which way it runs. Walks round the edge instead of falling off it. */
function section(x, z0) {
  const y0 = roofYAt(x, z0), side = [1, -1].map((d) => ({ d, P: [[z0, y0, 0]] }));      // points [z, y, how far along], outward on both sides
  const grow = ({ d, P }) => { const [z, y, l] = P[P.length - 1], [z1, y1] = P[P.length - 2] || [z - d * STEP, roofYAt(x, z - d * STEP)], n = z + d * STEP * Math.max(0.12, Math.abs(z - z1) / Math.hypot(z - z1, y - y1)), h = roofYAt(x, n); P.push([n, h, l + Math.hypot(n - z, h - y)]); };      // shorter steps where it falls steeply
  return (s) => {
    const q = side[s < 0 ? 1 : 0], P = q.P, a = Math.abs(s); while (P[P.length - 1][2] < a || P.length < 2) grow(q);
    let i = 1, hi = P.length - 1; while (i < hi) { const m = (i + hi) >> 1; if (P[m][2] < a) i = m + 1; else hi = m; }
    const [z1, y1, l1] = P[i - 1], [z2, y2, l2] = P[i], l = l2 - l1, t = (a - l1) / l; return [z1 + (z2 - z1) * t, (y2 - y1) / l * q.d, (z2 - z1) / l * q.d]; };      // z there, and the direction toward +z
}

/** Bends all meshes of `obj` to the roof. `frame`: the object whose origin and axes (y = off the roof) the heights are measured in, usually obj itself. */
export function lieOnRoof(obj, { full = 0.012, none = 0.030, frame = obj, only = null } = {}) {
  const chain = (o) => { const m = new THREE.Matrix4(); for (let p = o; p && p.name !== 'camperExterior'; p = p.parent) { p.updateMatrix(); m.premultiply(p.matrix); } return m; };
  const F = chain(frame), O = new THREE.Vector3(), Q = new THREE.Quaternion(), one = new THREE.Vector3(); F.decompose(O, Q, one); F.compose(O, Q, one.set(1, 1, 1));
  const Fi = F.clone().invert(), ex = new THREE.Vector3(1, 0, 0).applyQuaternion(Q).x, path = section(O.x, O.z), v = new THREE.Vector3(), r = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(), Tx = new THREE.Vector3(), Tz = new THREE.Vector3();
  obj.traverse((o) => {
    if (!o.isMesh || (only && !only(o))) return; const M = chain(o), L = Fi.clone().multiply(M), Mi = M.clone().invert(); o.geometry.computeBoundingBox(); if (o.geometry.boundingBox.clone().applyMatrix4(L).min.y >= none) return;
    const g = o.geometry = o.geometry.clone(), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      r.fromBufferAttribute(P, i).applyMatrix4(L); const w = r.y <= full ? 1 : r.y >= none ? 0 : (none - r.y) / (none - full); if (!w) continue;
      const [z, dy, dz] = path(r.z), x = O.x + r.x * ex, y = roofYAt(x, z), s = (roofYAt(x + STEP, z) - roofYAt(x - STEP, z)) / (2 * STEP);
      Tz.set(0, dy, dz); Tx.set(1, s, 0).normalize(); up.crossVectors(Tz, Tx).normalize();
      v.copy(r).applyMatrix4(F).lerp(a.set(x, y, z).addScaledVector(up, r.y), w).applyMatrix4(Mi); P.setXYZ(i, v.x, v.y, v.z);
      if (N) { n.fromBufferAttribute(N, i).transformDirection(L); b.copy(n).transformDirection(F); a.set(0, 0, 0).addScaledVector(Tx, n.x).addScaledVector(up, n.y).addScaledVector(Tz, n.z); b.lerp(a, w).transformDirection(Mi); N.setXYZ(i, b.x, b.y, b.z); }
    }
    g.boundingBox = g.boundingSphere = null; P.needsUpdate = true;
  });
  return obj;
}
