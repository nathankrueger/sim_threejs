// Draw-call reduction: after the interior is built, every STATIC mesh that shares a
// look with others (same material, or an identical-looking material) is baked into
// one merged mesh per look. A mesh counts as static only if every ancestor up to the
// interior root is the root itself or a group marked `userData.static` (run frames,
// carcass groups). Anything that moves, toggles visibility, animates its geometry,
// is transparent, or can be clicked (userData.interactable) is left alone.
import * as THREE from 'three';
import { mergeGeometries } from '../../core/geom.js';

const KEYS = ['type', 'side', 'flatShading', 'vertexColors', 'wireframe'];
const NUMS = ['roughness', 'metalness', 'clearcoat', 'clearcoatRoughness', 'sheen', 'envMapIntensity', 'emissiveIntensity', 'opacity', 'normalScale', 'aoMapIntensity'];
const TEX = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'bumpMap', 'alphaMap'];

function signature(m) {
  const parts = KEYS.map((k) => String(m[k]));
  for (const k of NUMS) { const v = m[k]; parts.push(v == null ? '-' : v.isVector2 ? `${v.x.toFixed(3)},${v.y.toFixed(3)}` : Number(v).toFixed(4)); }
  for (const k of ['color', 'emissive', 'sheenColor']) parts.push(m[k]?.isColor ? m[k].getHexString() : '-');
  for (const k of TEX) parts.push(m[k] ? `${m[k].uuid}:${m[k].repeat?.x},${m[k].repeat?.y}:${m[k].offset?.x},${m[k].offset?.y}` : '-');
  return parts.join('|');
}

function mergeableMat(m) {
  return m && !Array.isArray(m) && !m.transparent && !m.vertexColors && !(m.emissive && m.emissive.getHex() !== 0);
}

function isStaticPath(o, root) {
  for (let p = o.parent; p && p !== root; p = p.parent) if (!p.userData.static || !p.visible) return false;
  return true;
}

const _inv = new THREE.Matrix4(), _ray = new THREE.Ray();
function partRaycast(parts) {
  const base = THREE.Mesh.prototype.raycast;
  return function (raycaster, intersects) {
    const g = this.geometry;
    _inv.copy(this.matrixWorld).invert();
    _ray.copy(raycaster.ray).applyMatrix4(_inv);
    if (!_ray.intersectsBox(g.boundingBox)) return;
    const dr = g.drawRange, s0 = dr.start, c0 = dr.count;
    try {
      for (const p of parts) {
        if (!_ray.intersectsBox(p.box)) continue;
        g.setDrawRange(p.start, p.count);
        base.call(this, raycaster, intersects);
      }
    } finally { g.setDrawRange(s0, c0); }
  };
}

export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  let before = 0;
  root.traverse((o) => { if (o.isMesh) before++; });
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible) return;
    const u = o.userData;
    if (u.interactable || u.noMerge || u.qaIgnore) return;
    const m = o.material;
    if (!mergeableMat(m) || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return;
    const g = o.geometry;
    if (!g?.attributes?.position || g.morphAttributes?.position) return;
    if (!isStaticPath(o, root)) return;
    const rel = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    if (rel.determinant() <= 0) return;                                 // mirrored transforms would flip winding
    const key = `${signature(m)}#${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    let e = groups.get(key);
    if (!e) groups.set(key, (e = { mat: m, cast: o.castShadow, recv: o.receiveShadow, items: [] }));
    e.items.push({ o, rel });
  });
  let merged = 0;
  for (const e of groups.values()) {
    if (e.items.length < 2) continue;
    const geos = [];
    for (const { o, rel } of e.items) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.morphAttributes = {};
      g.clearGroups();
      g.applyMatrix4(rel);
      geos.push(g);
    }
    const mg = mergeGeometries(geos, false);
    if (!mg) continue;
    mg.computeBoundingBox(); mg.computeBoundingSphere();
    // per-part boxes so picking rays only test the triangles of parts they actually cross
    const parts = []; let start = 0;
    for (const g of geos) { g.computeBoundingBox(); const n = g.attributes.position.count; parts.push({ box: g.boundingBox.clone().expandByScalar(0.001), start, count: n }); start += n; }
    const mesh = new THREE.Mesh(mg, e.mat);
    mesh.raycast = partRaycast(parts);
    mesh.name = `merged/${e.mat.name || e.mat.type}`;
    mesh.castShadow = e.cast; mesh.receiveShadow = e.recv;
    mesh.userData.static = true;
    root.add(mesh);
    for (const { o } of e.items) { o.removeFromParent(); merged++; }
    for (const g of geos) g.dispose();
  }
  // sibling merge: containers whose children never move relative to them (door pivots, drawer
  // slides, appliance bodies, control panels) get same-look children baked in their own frame;
  // interactable children merge only with siblings of the SAME entry, and the entry keeps the result
  const kids = [];
  root.traverse((o) => { if (o.userData.mergeKids) kids.push(o); });
  for (const P of kids) {
    const sg = new Map();
    for (const o of P.children) {
      if (!o.isMesh || o.isInstancedMesh || !o.visible || o.userData.noMerge || o.userData.qaIgnore) continue;
      if (!mergeableMat(o.material) || !o.geometry?.attributes?.position) continue;
      o.updateMatrix();
      if (o.matrix.determinant() <= 0) continue;
      const ent = o.userData.interactable;
      const key = `${signature(o.material)}#${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}#${ent ? ent.id : ''}`;
      let e = sg.get(key);
      if (!e) sg.set(key, (e = { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, ent, items: [] }));
      e.items.push({ o, rel: o.matrix.clone() });
    }
    for (const e of sg.values()) {
      if (e.items.length < 2) continue;
      const geos = e.items.map(({ o, rel }) => {
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        if (!g.attributes.normal) g.computeVertexNormals();
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        g.morphAttributes = {}; g.clearGroups(); g.applyMatrix4(rel);
        return g;
      });
      const mg = mergeGeometries(geos, false);
      if (!mg) continue;
      mg.computeBoundingBox(); mg.computeBoundingSphere();
      const mesh = new THREE.Mesh(mg, e.mat);
      mesh.name = `mergedKids/${e.mat.name || e.mat.type}`;
      mesh.castShadow = e.cast; mesh.receiveShadow = e.recv;
      if (e.ent) {
        mesh.userData.interactable = e.ent;
        const gone = new Set(e.items.map((i) => i.o));
        if (e.ent.targets.some((t) => gone.has(t))) { e.ent.targets = e.ent.targets.filter((t) => !gone.has(t)); e.ent.targets.push(mesh); }   // clickable extras (drawer box, rails) stay out of the highlight
      }
      P.add(mesh);
      for (const { o } of e.items) { o.removeFromParent(); merged++; }
      for (const g of geos) g.dispose();
    }
  }
  // drop static groups left empty
  const empties = [];
  root.traverse((o) => { if (o !== root && o.userData.static && !o.isMesh && o.children.length === 0) empties.push(o); });
  for (const o of empties) o.removeFromParent();
  let after = 0;
  root.traverse((o) => { if (o.isMesh) after++; });
  return { before, after, merged };
}
