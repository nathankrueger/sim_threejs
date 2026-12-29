// Draw-call reduction: merge static truck meshes that share a material.
// The truck is split into "domains": the static body (domain root = truck group)
// and every independently moving part (doors, hood, mirror fold/tele, fuel door,
// running boards, console lid, visors, glovebox, pedal, fan, steering wheel...).
// Inside each domain, meshes with the same material + render state are baked
// (transforms relative to the domain root, winding fixed for mirrored parts) into
// one mesh. Kept separate: interactables (picking), instanced meshes, meshes with
// clipping planes / renderOrder / multi-materials / custom render hooks.
// Originals stay in the scene graph as invisible anchors (code uses some of them
// for sound positions), with their heavy geometry swapped for an empty one.
import * as THREE from 'three';
import { mergeGeometries } from '../core/geomfast.js';

const EMPTY = new THREE.BufferGeometry();
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });   // keeps children of absorbed meshes visible
const needsUV = (m) => !!(m.map || m.normalMap || m.roughnessMap || m.metalnessMap || m.bumpMap || m.alphaMap || m.emissiveMap || m.aoMap || m.clearcoatNormalMap || m.clearcoatRoughnessMap);

/** Signature of a material's look; identical-looking materials share one instance (emissive lenses excluded). */
function matSig(m) {
  if (m.emissive && m.emissive.getHex() !== 0) return null;        // lamp lenses / LEDs toggle per fixture
  if (m.userData?.unique) return null;
  if (m.clippingPlanes?.length) return null;                       // each door's glass is cut along its own window line: sharing one material cut the right doors along the left ones' plane
  const tex = (t) => (t ? t.uuid : '');
  const c = (x) => (x && x.isColor ? x.getHexString() : '');
  return JSON.stringify([m.type, c(m.color), m.roughness, m.metalness, c(m.emissive), m.emissiveIntensity, tex(m.map), tex(m.normalMap), m.normalScale?.toArray?.(), tex(m.roughnessMap), tex(m.metalnessMap), tex(m.bumpMap), m.bumpScale, tex(m.alphaMap), tex(m.emissiveMap),
    m.transparent, m.opacity, m.side, m.alphaTest, m.depthWrite, m.depthTest, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.clearcoat, m.clearcoatRoughness, tex(m.clearcoatNormalMap), m.transmission, m.envMapIntensity, m.flatShading, m.vertexColors, m.wireframe, m.toneMapped, m.visible, m.sheen, m.iridescence, m.ior, m.specularIntensity, (m.clippingPlanes || []).length]);
}

export function mergeStatic(root, dynamicRoots) {
  const dyn = new Set(dynamicRoots.filter(Boolean));
  root.updateMatrixWorld(true);
  // 1) de-duplicate identical materials (many parts were built with their own copies)
  const canon = new Map(); let deduped = 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    const k = matSig(o.material); if (!k) return;
    const c = canon.get(k);
    if (!c) canon.set(k, o.material); else if (c !== o.material) { o.material = c; deduped++; }
  });
  const domainOf = (o) => { for (let p = o.parent; p; p = p.parent) { if (dyn.has(p)) return p; if (p === root) return root; } return null; };
  const buckets = new Map();
  let before = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    before++;
    const m = o.material;
    if (!m || Array.isArray(m) || (o.isInstancedMesh && o.count > 40) ||   // small instanced sets (lug nuts, grille dashes) are baked too
      o.isSkinnedMesh || !o.visible || !m.visible || dyn.has(o)) return;
    if (o.userData.noMerge || o.renderOrder || (m.clippingPlanes && m.clippingPlanes.length)) return;
    if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (!p.visible) return;
    const dom = domainOf(o);
    if (!dom) return;
    const g = o.geometry;
    if (!g || !g.attributes.position || g.morphAttributes?.position) return;
    const ie = o.userData.interactable || null;                     // meshes of one control merge together and keep it pickable
    const key = `${dom.uuid}|${m.uuid}|${ie ? ie.id : ''}`;
    if (!buckets.has(key)) buckets.set(key, { dom, mat: m, cast: o.castShadow, recv: o.receiveShadow, ie, list: [] });
    const bk = buckets.get(key); bk.cast ||= o.castShadow; bk.recv ||= o.receiveShadow; bk.list.push(o);
  });
  const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
  let made = 0, removed = 0;
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const uv = needsUV(b.mat);
    inv.copy(b.dom.matrixWorld).invert();
    const geos = [];
    const parts = [];
    for (const o of b.list) {
      if (!o.isInstancedMesh) { parts.push([o, null]); continue; }
      for (let i = 0; i < o.count; i++) { const im = new THREE.Matrix4(); o.getMatrixAt(i, im); parts.push([o, im]); }
    }
    for (const [o, im] of parts) {
      let g = o.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      if (!uv) g.deleteAttribute('uv');
      else if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.index) { const n = g.attributes.position.count, idx = new (n > 65535 ? Uint32Array : Uint16Array)(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
      g.clearGroups();
      rel.multiplyMatrices(inv, o.matrixWorld); if (im) rel.multiply(im);
      g.applyMatrix4(rel);
      if (rel.determinant() < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    merged.computeBoundingSphere(); merged.computeBoundingBox();
    const mm = new THREE.Mesh(merged, b.mat);
    mm.name = `merged:${b.mat.name || b.mat.type}:${b.list.length}`;
    mm.castShadow = b.cast; mm.receiveShadow = b.recv;
    if (b.ie) { mm.userData.interactable = b.ie; b.ie.targets?.push?.(mm); }
    b.dom.add(mm);
    for (const o of b.list) { if (o.isInstancedMesh) { o.count = 0; o.visible = false; } o.material = HIDDEN; o.geometry = EMPTY; o.castShadow = false; o.userData.mergedInto = mm; }
    made++; removed += b.list.length;
  }
  let after = 0; root.traverse((o) => { if (o.isMesh && o.visible && o.material !== HIDDEN) { let v = true; for (let p = o.parent; p && p !== root; p = p.parent) if (!p.visible) v = false; if (v) after++; } });
  return { before, after, mergedMeshes: made, absorbed: removed, dedupedMaterials: deduped };
}

// ---------------------------------------------------------------------------------------
// Picking: three.js tests every triangle of a mesh whose bounding sphere the ray touches, so a
// merged body cost ~19 ms per hover pick. Large meshes get chunk boxes (~200 triangles each,
// contiguous in the index, hence compact) and only test the triangles of chunks the ray crosses.
const CHUNK = 192;
const _inv = new THREE.Matrix4(), _ray = new THREE.Ray(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _p = new THREE.Vector3(), _w = new THREE.Vector3();

function chunksOf(g) {
  if (g.userData.chunks) return g.userData.chunks;
  const pos = g.attributes.position, idx = g.index, n = (idx ? idx.count : pos.count) / 3, out = [];
  for (let s = 0; s < n; s += CHUNK) {
    const e = Math.min(n, s + CHUNK); let x0 = 1 / 0, y0 = 1 / 0, z0 = 1 / 0, x1 = -1 / 0, y1 = -1 / 0, z1 = -1 / 0;
    for (let t = s * 3; t < e * 3; t++) { const i = idx ? idx.getX(t) : t, x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    out.push([s, e, new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)).expandByScalar(1e-4)]);
  }
  return (g.userData.chunks = out);
}

function chunkedRaycast(raycaster, hits) {
  const g = this.geometry, m = this.material; if (!m || !g.attributes.position) return;
  _ray.copy(raycaster.ray).applyMatrix4(_inv.copy(this.matrixWorld).invert());
  const pos = g.attributes.position, idx = g.index, side = m.side;
  for (const [s, e, box] of chunksOf(g)) {
    if (!_ray.intersectsBox(box)) continue;
    for (let t = s; t < e; t++) {
      const i = idx ? idx.getX(t * 3) : t * 3, j = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, k = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      _a.fromBufferAttribute(pos, i); _b.fromBufferAttribute(pos, j); _c.fromBufferAttribute(pos, k);
      const h = side === THREE.BackSide ? _ray.intersectTriangle(_c, _b, _a, true, _p) : _ray.intersectTriangle(_a, _b, _c, side === THREE.FrontSide, _p);
      if (!h) continue;
      _w.copy(_p).applyMatrix4(this.matrixWorld); const distance = raycaster.ray.origin.distanceTo(_w);
      if (distance < raycaster.near || distance > raycaster.far) continue;
      const normal = new THREE.Vector3(); THREE.Triangle.getNormal(_a, _b, _c, normal);
      hits.push({ distance, point: _w.clone(), object: this, faceIndex: t, face: { a: i, b: j, c: k, normal, materialIndex: 0 } });
    }
  }
}

chunkedRaycast.ahead = chunksOf;      // raychunks.js makes them beforehand

/** Give every heavy mesh under root the chunked raycast. Safe for any static-geometry mesh. */
export function acceleratePicking(root, minTris = 400) {
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.raycast !== THREE.Mesh.prototype.raycast) return;
    const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position?.count || 0) / 3;
    if (n >= minTris && !g.morphAttributes?.position) o.raycast = chunkedRaycast;
  });
}
