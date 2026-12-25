// Draw-call reduction for the camper exterior: after everything is built,
// meshes that never move on their own are merged per material into one mesh
// under their nearest moving ancestor (the "anchor"), so hinged doors, sashes,
// trays, fans etc. still carry their merged contents with them.
//
// What stays separate (never merged):
//   - anything marked with markDynamic() and the subtree under it gets its own
//     anchor (the marked node itself is kept; its static children merge into it)
//   - meshes that are invisible at build time (they get toggled later) — the
//     same for anything under an invisible group
//   - meshes with custom raycast / depth materials (cut-volume shell skins),
//     morph/skinned/instanced meshes, multi-material meshes
//   - subtrees listed in SKIP (owned by someone else)
// Picking survives: meshes only merge with others of the same interactable
// entry, and the merged mesh takes over userData.interactable and its place in
// entry.targets (outline highlight).
import * as THREE from 'three';
import { mergeGeometries } from '../../core/geom.js';
import { allLights } from '../../core/lights.js';

const SKIP = new Set(); // names of subtrees to leave alone

/** Mark objects whose transform, visibility or material changes at runtime. */
export function markDynamic(...objs) {
  for (const o of objs.flat(Infinity)) if (o) o.userData.dyn = true;
  return objs[0];
}

// Identical materials created separately (inline `new MeshStandardMaterial`)
// share one bucket. Materials changed at runtime (glow, colour flags) must be
// marked with markDynamic(material) so they are never shared with look-alikes.
const SIG_KEYS = ['color', 'emissive', 'emissiveIntensity', 'roughness', 'metalness', 'opacity', 'transparent', 'side', 'alphaTest', 'depthWrite', 'depthTest',
  'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'envMapIntensity', 'clearcoat', 'clearcoatRoughness', 'transmission', 'thickness', 'ior', 'sheen',
  'specularIntensity', 'flatShading', 'vertexColors', 'wireframe', 'toneMapped', 'fog', 'blending', 'bumpScale', 'normalScale', 'aoMapIntensity', 'lightMapIntensity'];
const MAP_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'bumpMap', 'emissiveMap', 'aoMap', 'clearcoatNormalMap', 'envMap', 'lightMap', 'displacementMap'];
// the core light-zone patch (lightzones.js) wraps every standard material the
// same way, so it does not make a material special; our cut-volume shader does
const plainShader = (m) => !m.userData.cutMat && (m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile || m.userData.lzPatched);
export function materialSignature(m) {
  if (m.userData.dyn || !plainShader(m) || m.isShaderMaterial) return m.uuid;
  const v = [m.type];
  for (const k of SIG_KEYS) { const x = m[k]; if (x === undefined) continue; v.push(x?.isColor ? x.getHexString() : x?.isVector2 ? x.x + ',' + x.y : x); }
  for (const k of MAP_KEYS) v.push(m[k] ? m[k].uuid : '');
  return v.join(';');
}

// Plain colour-only standard materials (no maps, opaque, not glowing) all
// collapse into one "uber" material per side: colour goes into vertex colours
// and roughness/metalness into a per-vertex attribute read by the shader.
function uberEligible(m) {
  return m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && !m.userData.dyn && !m.transparent && m.opacity === 1 && m.alphaTest === 0 &&
    MAP_KEYS.every((k) => !m[k]) && !m.vertexColors && !m.flatShading && !m.wireframe && !m.polygonOffset && m.depthWrite && m.depthTest &&
    (m.emissiveIntensity === 0 || m.emissive.getHex() === 0) && plainShader(m) &&
    m.blending === THREE.NormalBlending && m.toneMapped && m.fog;
}
const uberMats = new Map();
function uberMaterial(side, envI) {
  const k = side + '|' + envI;
  let m = uberMats.get(k);
  if (m) return m;
  m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side, envMapIntensity: envI });
  m.name = 'exteriorUber';
  m.onBeforeCompile = (sh) => {
    // directions are read inside the part of the pixel a triangle covers: beyond the edge of one narrower than a pixel they pointed anywhere, and fine rolls and grooves came out as dashes
    for (const [k, q] of [['vertexShader', 'normal_pars_vertex'], ['fragmentShader', 'normal_pars_fragment']]) sh[k] = sh[k].replace(`#include <${q}>`, THREE.ShaderChunk[q].replace('varying vec3 vNormal', 'centroid varying vec3 vNormal'));
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rm;\nvarying vec2 vRM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = rm;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;')
      .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n#define noSun ( vRM.x > 5.0 ? 1.0 : 0.0 )')      // parts that want no direct sun (core/lightzones.js) carry a mark on their roughness
      .replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replace('float roughnessFactor = roughness;', 'float roughnessFactor = vRM.x > 5.0 ? vRM.x - 10.0 : vRM.x;'))
      .replace('#include <metalnessmap_fragment>', THREE.ShaderChunk.metalnessmap_fragment.replace('float metalnessFactor = metalness;', 'float metalnessFactor = vRM.y;'));
  };
  m.customProgramCacheKey = () => 'exteriorUber';
  uberMats.set(k, m);
  return m;
}

function anchorOf(m, root) {
  let a = root;
  const chain = [];
  for (let p = m.parent; p && p !== root; p = p.parent) chain.push(p);
  // nearest dynamic / invisible ancestor wins
  for (const p of chain) if (p.userData.dyn || !p.visible) { a = p; break; }
  return a;
}

function mergeable(m) {
  if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh) return false;
  if (m.userData.dyn || !m.visible) return false;
  if (Array.isArray(m.material) || !m.material) return false;
  if (m.raycast !== THREE.Mesh.prototype.raycast) return false;
  if (m.customDepthMaterial || m.customDistanceMaterial) return false;
  if (m.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return false;
  const g = m.geometry;
  if (!g?.attributes?.position || g.morphAttributes?.position?.length) return false;
  if (g.drawRange.count !== Infinity || g.drawRange.start !== 0) return false;
  return true;
}

function bake(m, toAnchor, withUv, uber) {
  let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (withUv && !g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!withUv && g.attributes.uv) g.deleteAttribute('uv');
  if (uber) {
    const n = g.attributes.position.count, c = m.material.color, col = new Float32Array(n * 3), rm = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; rm[i * 2] = m.material.roughness + (m.material.userData.noSun ? 10 : 0); rm[i * 2 + 1] = m.material.metalness; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('rm', new THREE.BufferAttribute(rm, 2));
  }
  const mat = new THREE.Matrix4().multiplyMatrices(toAnchor, m.matrixWorld);
  g.applyMatrix4(mat);
  if (mat.determinant() < 0) { // mirrored: restore front-face winding
    for (const name of Object.keys(g.attributes)) {
      const { array: a, count, itemSize: n } = g.attributes[name];
      for (let t = 0; t + 2 < count; t += 3) for (let c = 0, p = (t + 1) * n; c < n; c++, p++) { const v = a[p]; a[p] = a[p + n]; a[p + n] = v; }
    }
  }
  // Zero-area triangles and zero-length normals turn into NaN pixels in the
  // shader (black flashes once bloom spreads them): drop / repair them here.
  { const P = g.attributes.position, p = P.array, N = g.attributes.normal.array, keep = [];
    for (let t = 0; t + 2 < P.count; t += 3) {
      const o = t * 3, ax = p[o], ay = p[o + 1], az = p[o + 2], ux = p[o + 3] - ax, uy = p[o + 4] - ay, uz = p[o + 5] - az, vx = p[o + 6] - ax, vy = p[o + 7] - ay, vz = p[o + 8] - az, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      const L = Math.sqrt(x * x + y * y + z * z); if (!(L > 1e-11)) continue;
      const s = 1 / L; keep.push(t);
      for (let k = o; k < o + 9; k += 3) if (!(N[k] * N[k] + N[k + 1] * N[k + 1] + N[k + 2] * N[k + 2] > 1e-6)) { N[k] = x * s; N[k + 1] = y * s; N[k + 2] = z * s; }
    }
    if (keep.length * 3 < P.count) for (const name of Object.keys(g.attributes)) {
      const s = g.attributes[name], n = s.itemSize, out = new Float32Array(keep.length * 3 * n);
      keep.forEach((t, i) => { for (let q = 0; q < 3 * n; q++) out[i * 3 * n + q] = s.array[t * n + q]; });
      g.setAttribute(name, new THREE.BufferAttribute(out, n));
    } }
  g.morphAttributes = {};
  g.groups = [];
  return g;
}

// Static labelPlane() decals each own a canvas texture; pack them into shared
// atlas pages so they can merge like everything else.
function atlasLabels(meshes) {
  const MAXW = 4096, MAXH = 4096, PAD = 6;
  const mats = [...new Set(meshes.map((o) => o.material))].filter((m) => !m.userData.dyn && m.userData.labelCanvas);
  const items = mats.map((m) => ({ m, c: m.userData.labelCanvas })).sort((a, b) => b.c.height - a.c.height);
  const pages = [];
  let page = null, x = 0, y = 0, rowH = 0;
  for (const it of items) {
    const w = it.c.width + 2 * PAD, h = it.c.height + 2 * PAD;
    if (w > MAXW || h > MAXH) continue;
    if (page && x + w > MAXW) { x = 0; y += rowH; rowH = 0; }
    if (!page || y + h > MAXH) { page = { items: [], W: 0, H: 0 }; pages.push(page); x = 0; y = 0; rowH = 0; }
    Object.assign(it, { page, x: x + PAD, y: y + PAD });
    page.items.push(it); x += w; rowH = Math.max(rowH, h);
    page.W = Math.max(page.W, x); page.H = Math.max(page.H, y + h);
  }
  const byMat = new Map();
  for (const p of pages) {
    if (p.items.length < 2) { for (const it of p.items) it.page = null; continue; }
    const cv = document.createElement('canvas'); cv.width = Math.ceil(p.W / 4) * 4; cv.height = Math.ceil(p.H / 4) * 4;
    const g = cv.getContext('2d');
    for (const { c, x: ix, y: iy } of p.items) {
      const w = c.width, h = c.height;
      g.drawImage(c, ix, iy);
      // clamp-to-edge padding so mip levels do not bleed neighbours in
      g.drawImage(c, 0, 0, 1, h, ix - PAD, iy, PAD, h); g.drawImage(c, w - 1, 0, 1, h, ix + w, iy, PAD, h);
      g.drawImage(c, 0, 0, w, 1, ix, iy - PAD, w, PAD); g.drawImage(c, 0, h - 1, w, 1, ix, iy + h, w, PAD);
    }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const shared = new Map();
    for (const it of p.items) {
      const src = it.m;
      const k = materialSignature(Object.assign(src.clone(), { map: null, emissiveMap: null }));
      let am = shared.get(k);
      if (!am) {
        am = src.clone(); am.map = tex; if (src.emissiveMap) am.emissiveMap = tex;
        am.name = 'labelAtlas'; delete am.userData.labelCanvas; shared.set(k, am);
      }
      byMat.set(src, { am, it, W: cv.width, H: cv.height });
    }
  }
  for (const o of meshes) {
    const e = byMat.get(o.material);
    if (!e) continue;
    const { it, W, H } = e, w = it.c.width, h = it.c.height;
    o.geometry = o.geometry.clone();
    const uv = o.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (it.x + uv.getX(i) * w) / W, 1 - (it.y + (1 - uv.getY(i)) * h) / H);
    o.material = e.am;
  }
  for (const [src] of byMat) { src.map?.dispose(); }
}

/**
 * Merge static meshes under `root`. With { dryRun: true } nothing changes and
 * the plan is returned ([{ anchor, meshes }]) — used by the headless checker.
 */
export function mergeStatic(root, { dryRun = false } = {}) {
  root.updateMatrixWorld(true);
  for (const f of allLights()) if (f.lensMat) f.lensMat.userData.dyn = true; // fixture lenses glow independently
  const buckets = new Map();
  if (!dryRun) {
    const labels = [];
    const find = (o) => { if (SKIP.has(o.name)) return; if (mergeable(o) && o.material.userData.labelCanvas && o.geometry.attributes.uv) labels.push(o); for (const c of o.children) find(c); };
    find(root);
    atlasLabels(labels);
  }
  const found = [];
  const walk = (o) => {
    if (SKIP.has(o.name)) return;
    if (mergeable(o)) found.push({ o, anchor: anchorOf(o, root) });
    for (const c of o.children) walk(c);
  };
  walk(root);
  // Inside a moving part (anchor ≠ root) that belongs to a single interactable,
  // its unregistered bits (latch knob, inner skin…) join that interactable:
  // they move with it anyway, so clicking them operating it is natural.
  const anchorEnt = new Map();
  for (const { o, anchor } of found) {
    if (anchor === root) continue;
    const e = o.userData.interactable;
    const cur = anchorEnt.get(anchor);
    if (cur === undefined) anchorEnt.set(anchor, e || null);
    else if (e && cur && cur !== e) anchorEnt.set(anchor, false); // several entries: keep strict
    else if (e && !cur && cur !== false) anchorEnt.set(anchor, e);
  }
  for (const { o, anchor } of found) {
    const own = o.userData.interactable, shared = anchorEnt.get(anchor);
    const ent = own || (shared && !o.userData.noPick ? shared : undefined);
    const uber = uberEligible(o.material);
    const lab = dryRun && o.material.userData.labelCanvas && !o.material.userData.dyn; // dry run: as if atlased
    const key = [anchor.uuid, uber ? 'uber|' + o.material.side + '|' + o.material.envMapIntensity.toFixed(2) : lab ? 'label' : materialSignature(o.material), o.castShadow, o.receiveShadow, o.renderOrder, o.frustumCulled, o.layers.mask, ent ? ent.id : '', !!o.userData.noPick].join('|');
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = { anchor, meshes: [], ent, uber }));
    b.meshes.push(o);
  }
  const plan = [...buckets.values()].filter((b) => b.meshes.length > 1);
  if (dryRun) return plan;
  let before = 0, after = 0;
  for (const b of plan) {
    const inv = new THREE.Matrix4().copy(b.anchor.matrixWorld).invert();
    const withUv = b.meshes.some((m) => m.geometry.attributes.uv);
    let geo;
    try { geo = mergeGeometries(b.meshes.map((m) => bake(m, inv, withUv, b.uber))); } catch (e) { geo = null; }
    if (!geo) continue;
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    const src = b.meshes[0];
    const mm = new THREE.Mesh(geo, b.uber ? uberMaterial(src.material.side, +src.material.envMapIntensity.toFixed(2)) : src.material);
    mm.name = 'merged:' + (b.uber ? 'uber' : src.material.name || src.name || src.material.type);
    mm.castShadow = src.castShadow; mm.receiveShadow = src.receiveShadow;
    mm.renderOrder = src.renderOrder; mm.frustumCulled = src.frustumCulled; mm.layers.mask = src.layers.mask;
    if (b.ent) mm.userData.interactable = b.ent;
    if (src.userData.noPick) mm.userData.noPick = true;
    b.anchor.add(mm);
    const gone = new Set(b.meshes);
    for (const m of b.meshes) m.removeFromParent();
    if (b.ent) { if (b.ent.targets.some((t) => gone.has(t))) { b.ent.targets = b.ent.targets.filter((t) => !gone.has(t)); b.ent.targets.push(mm); } }
    before += b.meshes.length; after++;
  }
  return { merged: before, into: after };
}
