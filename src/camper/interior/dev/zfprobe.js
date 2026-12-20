// Dev-only: interior z-fight probe (same test as core/zfight.js) that also reports
// whether the two faces point the same way (visible flicker) or face each other
// (touching), plus world boxes so each pair can be traced back to code.
import * as THREE from 'three';

const modOf = (o) => { for (let p = o; p; p = p.parent) if (['truck', 'camperExterior', 'camperInterior'].includes(p.name)) return p.name; return '?'; };
const bx = (bb) => [bb.min.toArray(), bb.max.toArray()].map((v) => v.map((x) => +x.toFixed(3)));

// mode 'zfight': true face normal → finds same-facing coplanar overlaps (visible flicker)
// mode 'touch' : flipped normal (what core/zfight.js currently computes) → back-to-back touching faces
export function zfProbe(app, { samples = 24, gap = 0.003, tol = 0.0007, mode = 'zfight', withExterior = true } = {}) {
  app.root.updateMatrixWorld(true);
  const meshes = [];
  app.root.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position || o.isInstancedMesh || o.isSkinnedMesh) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || (m.transparent && m.opacity < 0.35) || m.polygonOffset) return;
    o.geometry.computeBoundingBox();
    meshes.push({ o, box: o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld), mod: modOf(o) });
  });
  const ray = new THREE.Raycaster();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3();
  const pairs = new Map();
  for (const A of meshes) {
    if (A.mod !== 'camperInterior' && !(withExterior && A.mod === 'camperExterior')) continue;
    const g = A.o.geometry, pos = g.attributes.position, idx = g.index;
    const triCount = idx ? idx.count / 3 : pos.count / 3;
    const q = A.box.clone().expandByScalar(gap * 2);
    const cand = meshes.filter((B) => B !== A && (A.mod === 'camperInterior' || B.mod === 'camperInterior') && B.box.intersectsBox(q)).map((B) => B.o);
    if (!cand.length) continue;
    const step = Math.max(1, Math.floor(triCount / samples));
    for (let t = 0; t < triCount; t += step) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(A.o.matrixWorld); b.fromBufferAttribute(pos, i1).applyMatrix4(A.o.matrixWorld); c.fromBufferAttribute(pos, i2).applyMatrix4(A.o.matrixWorld);
      n.subVectors(b, a).cross(c.clone().sub(a));
      if (n.length() / 2 < 4e-5) continue;
      if (mode === 'touch') n.negate();
      n.normalize(); p.copy(a).add(b).add(c).multiplyScalar(1 / 3);
      ray.set(p.clone().addScaledVector(n, gap), n.clone().negate()); ray.far = gap + tol;
      for (const h of ray.intersectObjects(cand, false)) {
        if (Math.abs(h.distance - gap) > tol || !h.face) continue;
        const d = h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(n);
        if (Math.abs(d) < 0.995) continue;
        const key = [A.o.uuid, h.object.uuid].sort().join('');
        let e = pairs.get(key);
        if (!e) pairs.set(key, (e = { a: A.o.name, b: h.object.name, amod: A.mod, bmod: modOf(h.object), mode, hits: 0, at: p.toArray().map((v) => +v.toFixed(3)), n: n.toArray().map((v) => +v.toFixed(2)), abox: bx(A.box), bbox: bx(new THREE.Box3().setFromObject(h.object)) }));
        e.hits++;
        break;
      }
    }
  }
  return [...pairs.values()].sort((x, y) => y.hits - x.hits);
}
