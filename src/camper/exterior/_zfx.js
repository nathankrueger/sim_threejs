// Z-fighting detector: finds pairs of meshes with coplanar, overlapping faces
// (the flickering "checkerboard" when two surfaces occupy the same plane).
// For sampled points on every visible triangle, cast a short ray back along the
// face normal from +gap and look for ANOTHER mesh's face within ±tol of the
// surface with a (anti)parallel normal. Reports mesh pairs with hit counts and
// a sample world position. Run headlessly via scripts/zfight.mjs.
import * as THREE from 'three';

function path(o, stop) { const n = []; for (let p = o; p && p !== stop && n.length < 5; p = p.parent) n.push(p.name || p.type); return n.join(' < '); }
function moduleOf(o) { for (let p = o; p; p = p.parent) if (['truck', 'camperExterior', 'camperInterior'].includes(p.name)) return p.name; return '?'; }

export function zfightCheckX(app, { samplesPerMesh = 24, gap = 0.003, tol = 0.0007, minTriArea = 4e-5 } = {}) {
  app.root.updateMatrixWorld(true);
  const meshes = [];
  app.root.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position || o.isInstancedMesh || o.isSkinnedMesh) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || (m.transparent && m.opacity < 0.35) || m.polygonOffset) return;
    o.geometry.computeBoundingBox();
    meshes.push({ o, box: o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld) });
  });
  const ray = new THREE.Raycaster();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Box3();
  const pairs = new Map();
  let rays = 0;
  for (const A of meshes) {
    const g = A.o.geometry, pos = g.attributes.position, idx = g.index;
    const triCount = idx ? idx.count / 3 : pos.count / 3;
    if (!triCount) continue;
    // candidate neighbours: boxes touching A's box
    q.copy(A.box).expandByScalar(gap * 2);
    const cand = meshes.filter((B) => B !== A && B.box.intersectsBox(q)).map((B) => B.o);
    if (!cand.length) continue;
    const step = Math.max(1, Math.floor(triCount / samplesPerMesh));
    for (let t = 0; t < triCount; t += step) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(A.o.matrixWorld);
      b.fromBufferAttribute(pos, i1).applyMatrix4(A.o.matrixWorld);
      c.fromBufferAttribute(pos, i2).applyMatrix4(A.o.matrixWorld);
      n.subVectors(b, a).cross(c.clone().sub(a)); // outward face normal (same as THREE.Triangle.getNormal)
      const area = n.length() / 2;
      if (area < minTriArea) continue;
      n.normalize();
      p.copy(a).add(b).add(c).multiplyScalar(1 / 3);
      ray.set(p.clone().addScaledVector(n, gap), n.clone().negate());
      ray.far = gap + tol;
      rays++;
      for (const h of ray.intersectObjects(cand, false)) {
        if (Math.abs(h.distance - gap) > tol || !h.face) continue;
        const hn = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        if (Math.abs(hn.dot(n)) < 0.995) continue; // not parallel → just touching, not fighting
        const key = A.o.uuid < h.object.uuid ? A.o.uuid + h.object.uuid : h.object.uuid + A.o.uuid;
        let e = pairs.get(key);
        if (!e) pairs.set(key, (e = { A: A.o, B: h.object, a: `${moduleOf(A.o)}: ${path(A.o)}`, b: `${moduleOf(h.object)}: ${path(h.object)}`, hits: 0, at: p.toArray().map((v) => +v.toFixed(3)) }));
        e.hits++;
        break;
      }
    }
  }
  const list = [...pairs.values()].sort((x, y) => y.hits - x.hits);
  return { meshes: meshes.length, rays, pairs: list };
}
