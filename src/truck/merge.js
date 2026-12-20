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
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const EMPTY = new THREE.BufferGeometry();
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });   // keeps children of absorbed meshes visible
const needsUV = (m) => !!(m.map || m.normalMap || m.roughnessMap || m.metalnessMap || m.bumpMap || m.alphaMap || m.emissiveMap || m.aoMap || m.clearcoatNormalMap || m.clearcoatRoughnessMap);

/** Signature of a material's look; identical-looking materials share one instance (emissive lenses excluded). */
function matSig(m) {
  if (m.emissive && m.emissive.getHex() !== 0) return null;        // lamp lenses / LEDs toggle per fixture
  if (m.userData?.unique) return null;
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
    if (!m || Array.isArray(m) || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || !m.visible || dyn.has(o)) return;
    if (o.userData.noMerge || o.renderOrder || (m.clippingPlanes && m.clippingPlanes.length)) return;
    if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (!p.visible) return;
    const dom = domainOf(o);
    if (!dom) return;
    const g = o.geometry;
    if (!g || !g.attributes.position || g.morphAttributes?.position) return;
    const ie = o.userData.interactable || null;                     // meshes of one control merge together and keep it pickable
    const key = `${dom.uuid}|${m.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${ie ? ie.id : ''}`;
    if (!buckets.has(key)) buckets.set(key, { dom, mat: m, cast: o.castShadow, recv: o.receiveShadow, ie, list: [] });
    buckets.get(key).list.push(o);
  });
  const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
  let made = 0, removed = 0;
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const uv = needsUV(b.mat);
    inv.copy(b.dom.matrixWorld).invert();
    const geos = [];
    for (const o of b.list) {
      let g = o.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      if (!uv) g.deleteAttribute('uv');
      else if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.index) { const n = g.attributes.position.count, idx = new (n > 65535 ? Uint32Array : Uint16Array)(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
      g.clearGroups();
      rel.multiplyMatrices(inv, o.matrixWorld);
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
    for (const o of b.list) { o.material = HIDDEN; o.geometry = EMPTY; o.castShadow = false; o.userData.mergedInto = mm; }
    made++; removed += b.list.length;
  }
  let after = 0; root.traverse((o) => { if (o.isMesh && o.visible && o.material !== HIDDEN) { let v = true; for (let p = o.parent; p && p !== root; p = p.parent) if (!p.visible) v = false; if (v) after++; } });
  return { before, after, mergedMeshes: made, absorbed: removed, dedupedMaterials: deduped };
}
