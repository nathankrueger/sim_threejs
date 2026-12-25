// The cabover's nose is rounded in plan and slopes back above the tip; interior parts are mostly built from
// square boxes, whose corners stuck out through the fiberglass there (user, twice). This shapes every
// interior piece to the INSIDE of the shell: triangles crossing the corner are sliced so they can bend, then
// any vertex beyond the inner skin is moved back onto it.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { bodyHalfWidth, roofRise, BODY } from '../exterior/contour.js';

const N = CAMPER.noseProfile, WALL = 0.034, R = BODY.rNose - WALL + 0.012;
const SLICES = [2.70, 2.95, 3.08, 3.16, 3.215, 3.255, 3.285, 3.31];

/** furthest forward the inner skin reaches at height y (of the side edge: the middle of the roof and nose stands higher by roofRise) */
function frontX(y) {
  const t = y >= N.tip.y ? (y - N.tip.y) / (N.upperFront.y - N.tip.y) * (N.upperFront.x - N.tip.x) : (N.tip.y - y) / (N.tip.y - N.lowerFront.y) * (N.lowerFront.x - N.tip.x);
  return N.tip.x + t - WALL * 1.25;
}
function topY(x) { return x <= N.roofMeet.x ? 9 : N.roofMeet.y + (N.upperFront.y - N.roofMeet.y) * (x - N.roofMeet.x) / (N.upperFront.x - N.roofMeet.x) - WALL; }

function clamp(v) { // rig-space point -> nearest allowed point; returns true if moved
  const x0 = v.x, y0 = v.y, z0 = v.z;
  const up = v.x > 2.6 ? roofRise(v.x, v.z) : 0; if (v.x > 2.6) v.y = Math.min(v.y, topY(v.x) + up);
  const fx = frontX(v.y - up); v.x = Math.min(v.x, fx);
  const hw = bodyHalfWidth(v.x, v.y) - WALL, s = Math.sign(v.z) || 1; let z = Math.min(Math.abs(v.z), hw);
  const cx = fx - R, cz = hw - R, dx = v.x - cx, dz = z - cz;
  if (dx > 0 && dz > 0) { const d = Math.hypot(dx, dz); if (d > R) { v.x = cx + dx / d * R; z = cz + dz / d * R; } }
  v.z = s * z;
  return Math.abs(v.x - x0) + Math.abs(v.y - y0) + Math.abs(v.z - z0) > 1e-5;
}

/** split triangles (non-indexed attribute arrays) along the planes x = SLICES in rig space */
function slice(geo, M) {
  const names = Object.keys(geo.attributes), src = names.map((n) => geo.attributes[n]), size = src.map((a) => a.itemSize), stride = size.reduce((a, b) => a + b, 0), v = new THREE.Vector3();
  let tris = []; const P = geo.attributes.position;
  for (let i = 0; i < P.count; i += 3) { const t = []; for (let k = 0; k < 3; k++) { const q = []; src.forEach((a) => { for (let c = 0; c < a.itemSize; c++) q.push(a.getComponent(i + k, c)); }); v.fromBufferAttribute(P, i + k).applyMatrix4(M); q.x = v.x; t.push(q); } tris.push(t); }
  const mix = (a, b, f) => { const q = a.map((w, i) => w + (b[i] - w) * f); q.x = a.x + (b.x - a.x) * f; return q; };
  for (const X of SLICES) {
    const out = [];
    for (const t of tris) {
      const lo = Math.min(t[0].x, t[1].x, t[2].x), hi = Math.max(t[0].x, t[1].x, t[2].x); if (hi <= X + 1e-4 || lo >= X - 1e-4) { out.push(t); continue; }
      for (const side of [1, -1]) { const poly = []; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], da = (a.x - X) * side, db = (b.x - X) * side; if (da >= 0) poly.push(a); if (da * db < 0) poly.push(mix(a, b, da / (da - db))); } for (let k = 1; k + 1 < poly.length; k++) out.push([poly[0], poly[k], poly[k + 1]]); }
    }
    tris = out;
  }
  const g = new THREE.BufferGeometry(), n = tris.length * 3; let off = 0;
  names.forEach((name, ai) => { const arr = new Float32Array(n * size[ai]); let o = 0; for (const t of tris) for (const q of t) for (let c = 0; c < size[ai]; c++) arr[o++] = q[off + c]; g.setAttribute(name, new THREE.BufferAttribute(arr, size[ai])); off += size[ai]; });
  void stride; return g;
}

export function fitToNose(root) {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3(), w = new THREE.Vector3(), inv = new THREE.Matrix4(), box = new THREE.Box3(); let parts = 0;
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes?.position || Array.isArray(o.material) || o.geometry.morphAttributes?.position || o.userData.fitted) return;
    o.geometry.computeBoundingBox(); if (box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).max.x < 2.62) return;
    const P0 = o.geometry.attributes.position; let out = false; for (let i = 0; i < P0.count && !out; i++) out = clamp(w.fromBufferAttribute(P0, i).applyMatrix4(o.matrixWorld)); if (!out) return;
    if (o.userData.dynamicGeometry) return;
    const g = slice(o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, o.matrixWorld), P = g.attributes.position; inv.copy(o.matrixWorld).invert();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (clamp(v)) { v.applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z); } }
    g.computeBoundingBox(); g.computeBoundingSphere(); o.geometry = g; parts++;
  });
  return parts;
}
