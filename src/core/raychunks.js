// What does the mouse point at? three.js asks every triangle of a mesh whose ball the ray touches, and from inside the camper that is the whole shell: 30 ms
// for each look, fifteen looks a second. Big shapes get boxes round every 192 triangles in a row (neighbours, as a rule), and only the triangles in boxes
// that the ray crosses are asked, by three's own code. The answers are the same. One of the page's first imports: other code takes the function from here.
import * as THREE from 'three';

const CHUNK = 192, BIG = 700, plain = THREE.Mesh.prototype.raycast, inv = new THREE.Matrix4(), ray = new THREE.Ray(), store = new WeakMap(), at = new THREE.Vector3();
function boxes(g, n) {
  const P = g.attributes.position, I = g.index, old = store.get(g); if (old && old.P === P && old.v === P.version && old.I === I && old.n === n) return old.b;
  const m = Math.ceil(n / 3 / CHUNK), b = new Float64Array(m * 6);
  for (let c = 0; c < m; c++) { let x0 = 1 / 0, y0 = 1 / 0, z0 = 1 / 0, x1 = -1 / 0, y1 = -1 / 0, z1 = -1 / 0; for (let t = c * CHUNK * 3, e = Math.min(n, t + CHUNK * 3); t < e; t++) { const i = I ? I.getX(t) : t, x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const s = 1e-4 + 1e-5 * (Math.abs(x0) + Math.abs(x1) + Math.abs(y0) + Math.abs(y1) + Math.abs(z0) + Math.abs(z1)); b.set([x0 - s, y0 - s, z0 - s, x1 + s, y1 + s, z1 + s], c * 6); }
  store.set(g, { P, v: P.version, I, n, b }); return b;
}
const boxed = (o) => { const g = o.geometry, m = o.material, P = g?.attributes.position, n = g?.index ? g.index.count : P?.count || 0; return m && n >= BIG * 3 && !Array.isArray(m) && !o.isSkinnedMesh && !g.morphAttributes.position && P.usage === THREE.StaticDrawUsage && P.array?.length ? n : 0; };
/** All boxes made beforehand, a few milliseconds at a time (`pause` lets others have their turn). Made at the first look they stopped the picture just when the mouse moved for the first time */
export async function boxesAhead(root, pause) {
  const list = []; root.traverse((o) => { if (o.isMesh && (o.raycast.ahead ? o.geometry.attributes.position : boxed(o))) list.push(o); }); let t = performance.now(), made = 0;      // `ahead`: the merged shells have boxes of their own (truck/merge.js)
  for (const o of list) { if (o.raycast.ahead) o.raycast.ahead(o.geometry); else { const n = boxed(o); if (!n) continue; boxes(o.geometry, n); } if (o.geometry.boundingSphere === null) o.geometry.computeBoundingSphere(); made++; if (performance.now() - t > 6) { await pause(); t = performance.now(); } } return made;
}
THREE.Mesh.prototype.raycast = function (caster, hits) {
  const g = this.geometry, m = this.material, P = g?.attributes.position, n = g?.index ? g.index.count : P?.count || 0;
  if (!m || n < BIG * 3 || Array.isArray(m) || this.isSkinnedMesh || g.morphAttributes.position || P.usage !== THREE.StaticDrawUsage || !P.array?.length) return plain.call(this, caster, hits);
  if (g.boundingSphere === null) g.computeBoundingSphere(); { const s = g.boundingSphere, e = this.matrixWorld.elements, k = Math.sqrt(Math.max(e[0] ** 2 + e[1] ** 2 + e[2] ** 2, e[4] ** 2 + e[5] ** 2 + e[6] ** 2, e[8] ** 2 + e[9] ** 2 + e[10] ** 2)); at.copy(s.center).applyMatrix4(this.matrixWorld); if (caster.ray.distanceSqToPoint(at) > (s.radius * k) ** 2 * 1.0001 + 1e-9) return; }
  ray.copy(caster.ray).applyMatrix4(inv.copy(this.matrixWorld).invert()); const o = ray.origin, d = ray.direction, ix = 1 / d.x, iy = 1 / d.y, iz = 1 / d.z, B = boxes(g, n), R = g.drawRange, s0 = R.start, c0 = R.count, end = Math.min(n, s0 + c0); let from = -1, to = -1; const q0 = this.matrixWorld.elements, far = Math.abs(Math.hypot(q0[0], q0[1], q0[2]) - 1) < 1e-4 && Math.abs(Math.hypot(q0[4], q0[5], q0[6]) - 1) < 1e-4 && Math.abs(Math.hypot(q0[8], q0[9], q0[10]) - 1) < 1e-4 ? caster.far * 1.001 + 1e-4 : Infinity;
  const ask = () => { if (from < 0) return; R.start = from; R.count = to - from; plain.call(this, caster, hits); from = -1; };
  try { for (let c = Math.floor(s0 / (CHUNK * 3)), e = Math.ceil(end / (CHUNK * 3)); c < e; c++) {
    const q = c * 6, ax = (B[q] - o.x) * ix, bx = (B[q + 3] - o.x) * ix, ay = (B[q + 1] - o.y) * iy, by = (B[q + 4] - o.y) * iy, az = (B[q + 2] - o.z) * iz, bz = (B[q + 5] - o.z) * iz;
    const near = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz), 0); if (near > Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz)) || near > far) { ask(); continue; }      // (a doubt counts as crossed)
    const a = Math.max(s0, c * CHUNK * 3), b = Math.min(end, (c + 1) * CHUNK * 3); if (from < 0) from = a; to = b; } ask();
  } finally { R.start = s0; R.count = c0; }
};
