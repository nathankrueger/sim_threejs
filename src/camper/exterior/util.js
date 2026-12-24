// Shared helpers for the camper exterior: openings ("cut volumes"), wall
// placement frames, rounded-slab body generator, profile sweeps and small
// hardware factories.
//
// CUT VOLUMES: the shell is one smooth closed surface; every opening (window,
// door, roof fan, compartment) registers an oriented rounded box. Shell
// materials discard fragments inside any cut box (outer gelcoat and inner
// wallpaper/felt alike), shadows respect the holes (sunbeams through windows),
// and raycasts through holes pass through. Rig-space coordinates.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { wallPoint } from './contour.js';

const CUT_MAX = 40;
const cutA = Array.from({ length: CUT_MAX }, () => new THREE.Vector4(0, -999, 0, 0));
const cutB = Array.from({ length: CUT_MAX }, () => new THREE.Vector4(0, 0, 0, 0));
export const cutList = [];
export const cutUniforms = {
  cutA: { value: cutA }, cutB: { value: cutB }, cutN: { value: 0 },
  cutRigInv: { value: new THREE.Matrix4() },
};

/**
 * Register an opening. axis: 0 = hole in a wall facing ±X (rear/front),
 * 1 = hole in a horizontal surface (roof/ceiling/floor), 2 = hole in a wall facing ±Z (sides).
 * center/half are in rig space; r = corner radius in the hole plane.
 */
export function addCut(name, center, half, r = 0.03, axis = 2) {
  const i = cutList.length;
  if (i >= CUT_MAX) { console.warn('cut budget exceeded', name); return; }
  cutA[i].set(center[0], center[1], center[2], r);
  cutB[i].set(half[0], half[1], half[2], axis);
  cutList.push({ name, center, half, r, axis });
  cutUniforms.cutN.value = cutList.length;
}

const CUT_GLSL = /* glsl */`
  for (int ci = 0; ci < ${CUT_MAX}; ci++) {
    if (ci >= cutN) break;
    vec4 ca = cutA[ci]; vec4 cb = cutB[ci];
    vec3 cp = vCutPos - ca.xyz;
    if (abs(cp.x) < cb.x && abs(cp.y) < cb.y && abs(cp.z) < cb.z) {
      vec2 q; vec2 hh; int ax = int(cb.w + 0.5);
      if (ax == 0) { q = cp.yz; hh = cb.yz; } else if (ax == 1) { q = cp.xz; hh = cb.xz; } else { q = cp.xy; hh = cb.xy; }
      vec2 dd = abs(q) - (hh - ca.w);
      float sd = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - ca.w;
      if (sd < 0.0) discard;
    }
  }
`;

function injectCuts(shader) {
  Object.assign(shader.uniforms, cutUniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform mat4 cutRigInv;\ncentroid varying vec3 vCutPos;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCutPos = (cutRigInv * modelMatrix * vec4(transformed - exOff, 1.0)).xyz;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform vec4 cutA[${CUT_MAX}];\nuniform vec4 cutB[${CUT_MAX}];\nuniform int cutN;\ncentroid varying vec3 vCutPos;`)
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CUT_GLSL);
}

const cutMatCache = new Map();
/** Clone a material so it respects the cut volumes. */
// `outdoors`: the rounded shell corners dip a centimetre into the cabin's light-zone
// box; this tells core/lightzones.js the surface always belongs to the outside.
const injectCutsOutdoors = (shader) => { injectCuts(shader); shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n#define lzZoneW( w ) 0'); };
export function cutMaterial(base, outdoors = false) {
  const key = base.uuid + (outdoors ? '|out' : '');
  if (cutMatCache.has(key)) return cutMatCache.get(key);
  const m = base.clone();
  const inject = outdoors ? injectCutsOutdoors : injectCuts, own = base.onBeforeCompile, ownKey = base.customProgramCacheKey();   // clone() drops the base's own shader hook (gelcoat gloss)
  m.onBeforeCompile = (sh, r) => { own.call(m, sh, r); inject(sh); }; m.userData.cutMat = true;
  m.customProgramCacheKey = () => (outdoors ? 'cut-out-' : 'cut-') + base.type + ownKey;
  cutMatCache.set(key, m);
  return m;
}
let cutDepth = null;
export function cutDepthMaterial() {
  if (!cutDepth) {
    cutDepth = new THREE.MeshDepthMaterial();
    cutDepth.onBeforeCompile = injectCuts;
    cutDepth.customProgramCacheKey = () => 'cut-depth';
  }
  return cutDepth;
}

const _inv = new THREE.Matrix4();
const _p = new THREE.Vector3();
/** True if a rig-space point lies inside any cut. */
export function pointInCut(p) {
  for (const c of cutList) {
    const dx = p.x - c.center[0], dy = p.y - c.center[1], dz = p.z - c.center[2];
    if (Math.abs(dx) >= c.half[0] || Math.abs(dy) >= c.half[1] || Math.abs(dz) >= c.half[2]) continue;
    let q, hh;
    if (c.axis === 0) { q = [dy, dz]; hh = [c.half[1], c.half[2]]; }
    else if (c.axis === 1) { q = [dx, dz]; hh = [c.half[0], c.half[2]]; }
    else { q = [dx, dy]; hh = [c.half[0], c.half[1]]; }
    const ddx = Math.abs(q[0]) - (hh[0] - c.r), ddy = Math.abs(q[1]) - (hh[1] - c.r);
    const sd = Math.hypot(Math.max(ddx, 0), Math.max(ddy, 0)) + Math.min(Math.max(ddx, ddy), 0) - c.r;
    if (sd < 0) return true;
  }
  return false;
}

/** Make a shell mesh cut-aware: material, shadow depth, raycast pass-through. */
export function makeCutMesh(mesh, rig, outdoors = false) {
  mesh.material = cutMaterial(mesh.material, outdoors);
  mesh.customDepthMaterial = cutDepthMaterial();
  const orig = THREE.Mesh.prototype.raycast;
  mesh.raycast = function (raycaster, intersects) {
    const tmp = [];
    orig.call(this, raycaster, tmp);
    _inv.copy(rig.matrixWorld).invert();
    for (const h of tmp) { _p.copy(h.point).applyMatrix4(_inv); if (!pointInCut(_p)) intersects.push(h); }
  };
  return mesh;
}
export function updateCutMatrix(rig) { cutUniforms.cutRigInv.value.copy(rig.matrixWorld).invert(); }

// ---------------------------------------------------------------------------
// Wall frames. Local coords for items built "as seen from outside":
// +X = viewer's right, +Y = up, +Z = outward normal.
// ---------------------------------------------------------------------------
const WALL_ROT = { right: 0, left: Math.PI, rear: -Math.PI / 2, front: Math.PI / 2 };
/**
 * Group placed on a wall surface. a = world coordinate along the wall (x for
 * sides, z for rear/front), y = world height, out = offset along the normal.
 * The group follows the molded contour (position and lean); `userData.plumb`
 * is the quaternion that turns a child back to true vertical (box liners,
 * inner window frames).
 */
export function onWall(wall, a, y, out = 0, surface = null) {
  const g = new THREE.Group();
  const { p, n } = wallPoint(wall, a, y);
  if (surface != null) { if (wall === 'right' || wall === 'left') { p.z = Math.sign(p.z) * surface; n.set(0, 0, Math.sign(p.z)); } else p.x = surface; }
  g.position.copy(p).addScaledVector(n, out);
  const Y = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize(), X = new THREE.Vector3().crossVectors(Y, n);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, n));
  g.userData.plumb = g.quaternion.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), WALL_ROT[wall]));
  return g;
}

// ---------------------------------------------------------------------------
// Rounded profile → rounded slab (side profile extruded across Z with filleted
// edges). corners: outer polygon in XY (CCW), radii: per-corner fillet radius.
// ---------------------------------------------------------------------------
function lineIntersect(p, d, q, e) {
  const den = d.x * e.y - d.y * e.x;
  if (Math.abs(den) < 1e-9) return p.clone();
  const t = ((q.x - p.x) * e.y - (q.y - p.y) * e.x) / den;
  return new THREE.Vector2(p.x + d.x * t, p.y + d.y * t);
}

/** Inset a sharp CCW polygon by r and fillet; returns dense outline with outward normals. */
export function filletedOutline(corners, radii, inset = 0, { arcSeg = 10, maxSeg = 0.12 } = {}) {
  const P = corners.map(([x, y]) => new THREE.Vector2(x, y));
  const n = P.length;
  const dirs = [], nrms = [];
  for (let i = 0; i < n; i++) {
    const d = P[(i + 1) % n].clone().sub(P[i]).normalize();
    dirs.push(d); nrms.push(new THREE.Vector2(d.y, -d.x)); // outward for CCW
  }
  // inset corners
  const I = [];
  for (let i = 0; i < n; i++) {
    const ip = (i - 1 + n) % n;
    const a = P[ip].clone().addScaledVector(nrms[ip], -inset), b = P[i].clone().addScaledVector(nrms[i], -inset);
    I.push(lineIntersect(a, dirs[ip], b, dirs[i]));
  }
  const pts = [], out = [];
  const pushSeg = (a, b, nr) => {
    const L = a.distanceTo(b), k = Math.max(1, Math.ceil(L / maxSeg));
    for (let s = 0; s < k; s++) { pts.push(a.clone().lerp(b, s / k)); out.push(nr.clone()); }
  };
  // fillet geometry per corner
  const F = [];
  for (let i = 0; i < n; i++) {
    const ip = (i - 1 + n) % n;
    const d0 = dirs[ip], d1 = dirs[i];
    const cross = d0.x * d1.y - d0.y * d1.x;
    const convex = cross > 0;
    const R = radii[i] ?? 0;
    const rho = convex ? Math.max(0.002, R - inset) : R + inset;
    const ang = Math.acos(THREE.MathUtils.clamp(d0.dot(d1), -1, 1));
    const t = rho * Math.tan(ang / 2);
    const A = I[i].clone().addScaledVector(d0, -t), B = I[i].clone().addScaledVector(d1, t);
    // center: from A along inward/outward normal of edge ip
    const nIn = nrms[ip].clone().multiplyScalar(-1);
    const C = convex ? A.clone().addScaledVector(nIn, rho) : A.clone().addScaledVector(nrms[ip], rho);
    F.push({ A, B, C, rho, convex, ang, ip });
  }
  for (let i = 0; i < n; i++) {
    const f = F[i];
    // arc from A to B
    const a0 = Math.atan2(f.A.y - f.C.y, f.A.x - f.C.x);
    let a1 = Math.atan2(f.B.y - f.C.y, f.B.x - f.C.x);
    let da = a1 - a0;
    if (f.convex) { while (da < 0) da += Math.PI * 2; if (da > Math.PI) da -= Math.PI * 2; }
    else { while (da > 0) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; }
    const segs = Math.max(2, Math.ceil(arcSeg * Math.abs(da) / (Math.PI / 2)));
    for (let s = 0; s < segs; s++) {
      const a = a0 + da * (s / segs);
      const p = new THREE.Vector2(f.C.x + Math.cos(a) * f.rho, f.C.y + Math.sin(a) * f.rho);
      const nr = new THREE.Vector2(Math.cos(a), Math.sin(a));
      if (!f.convex) nr.multiplyScalar(-1);
      pts.push(p); out.push(nr);
    }
    // straight segment to next corner's A
    const nx = F[(i + 1) % n];
    pushSeg(f.B, nx.A, nrms[i]);
  }
  return { pts, normals: out };
}

/**
 * Rounded slab geometry: profile (CCW corners/radii in XY) extruded across
 * z ∈ [-halfW, halfW] with every perimeter edge filleted by rEdge.
 */
export function roundedSlab(corners, radii, halfW, rEdge, { arcSeg = 10, edgeSeg = 6, bandSeg = 8, maxSeg = 0.12, zCenter = 0 } = {}) {
  const { pts, normals } = filletedOutline(corners, radii, rEdge, { arcSeg, maxSeg });
  const N = pts.length;
  const ring = [];
  // ring parameters: left fillet (θ 0→π/2), band, right fillet (θ π/2→0)
  for (let k = 0; k <= edgeSeg; k++) { const th = (k / edgeSeg) * Math.PI / 2; ring.push({ s: Math.sin(th), z: -(halfW - rEdge) - rEdge * Math.cos(th), nz: -Math.cos(th) }); }
  for (let k = 1; k < bandSeg; k++) { ring.push({ s: 1, z: -(halfW - rEdge) + (2 * (halfW - rEdge)) * (k / bandSeg), nz: 0 }); }
  for (let k = edgeSeg; k >= 0; k--) { const th = (k / edgeSeg) * Math.PI / 2; ring.push({ s: Math.sin(th), z: (halfW - rEdge) + rEdge * Math.cos(th), nz: Math.cos(th) }); }
  const M = ring.length;
  const pos = [], nor = [], idx = [];
  for (let i = 0; i < N; i++) {
    const p = pts[i], nr = normals[i];
    for (let k = 0; k < M; k++) {
      const r = ring[k];
      pos.push(p.x + nr.x * rEdge * r.s, p.y + nr.y * rEdge * r.s, r.z + zCenter);
      const len = Math.hypot(nr.x * r.s, nr.y * r.s, r.nz) || 1;
      nor.push((nr.x * r.s) / len, (nr.y * r.s) / len, r.nz / len);
    }
  }
  for (let i = 0; i < N; i++) {
    const i2 = (i + 1) % N;
    for (let k = 0; k < M - 1; k++) {
      const a = i * M + k, b = i2 * M + k, c = i2 * M + k + 1, d = i * M + k + 1;
      idx.push(a, b, d, b, c, d);
    }
  }
  const band = new THREE.BufferGeometry();
  band.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  band.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  band.setIndex(idx);
  // caps
  const shape = new THREE.Shape(pts);
  const capR = new THREE.ShapeGeometry(shape, 1);
  capR.translate(0, 0, halfW + zCenter);
  const capL = flipWinding(new THREE.ShapeGeometry(shape, 1)); // faces -Z
  capL.translate(0, 0, -halfW + zCenter);
  // ShapeGeometry normals are +Z; fix capL normals
  const nL = capL.attributes.normal; for (let i = 0; i < nL.count; i++) nL.setXYZ(i, 0, 0, -1);
  return { band, capR, capL, outline: { pts, normals } };
}

/** Fix winding of a geometry so it faces its normals (used after mirroring). */
export function flipWinding(geo) {
  const idx = geo.index;
  if (idx) { for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); } idx.needsUpdate = true; }
  else {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i += 3) for (let c = 0; c < 3; c++) { const t = p.array[(i + 1) * 3 + c]; p.array[(i + 1) * 3 + c] = p.array[(i + 2) * 3 + c]; p.array[(i + 2) * 3 + c] = t; }
    p.needsUpdate = true;
  }
  return geo;
}

/**
 * Sweep a 2D cross-section along a 3D path. frames[i] = { p, t, n } where n is
 * the cross-section's local +X (outward), and up = t × n gives local +Y.
 */
export function sweep(frames, cross, { closed = false } = {}) {
  const pos = [], idx = [];
  const C = cross.length;
  const _b = new THREE.Vector3();
  for (const f of frames) {
    _b.crossVectors(f.t, f.n).normalize();
    for (const [cx, cy] of cross) pos.push(f.p.x + f.n.x * cx + _b.x * cy, f.p.y + f.n.y * cx + _b.y * cy, f.p.z + f.n.z * cx + _b.z * cy);
  }
  const F = frames.length;
  const segs = closed ? F : F - 1;
  for (let i = 0; i < segs; i++) {
    const i2 = (i + 1) % F;
    for (let k = 0; k < C; k++) {
      const k2 = (k + 1) % C;
      idx.push(i * C + k, i2 * C + k, i * C + k2, i * C + k2, i2 * C + k, i2 * C + k2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Rounded rectangle cross-section points (for sweeps), CCW. */
export function roundRectPts(w, h, r, seg = 4) {
  const pts = [];
  const cx = [w / 2 - r, -w / 2 + r, -w / 2 + r, w / 2 - r], cy = [h / 2 - r, h / 2 - r, -h / 2 + r, -h / 2 + r];
  for (let c = 0; c < 4; c++) for (let s = 0; s <= seg; s++) { const a = (c * Math.PI) / 2 + (s / seg) * (Math.PI / 2); pts.push([cx[c] + Math.cos(a) * r, cy[c] + Math.sin(a) * r]); }
  return pts;
}

// ---------------------------------------------------------------------------
// Small hardware
// ---------------------------------------------------------------------------
const _hw = {};
export function hwMat(key, make) { return (_hw[key] ||= make()); }

export function screwHead(mat, r = 0.004) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  m.rotation.x = Math.PI / 2;
  return m;
}

/** Keyed compartment latch: round chrome barrel + key slot (as seen on Northern Lite hatches). */
export function keyLatch(chrome, black) {
  const g = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.012, 20), chrome);
  barrel.rotation.x = Math.PI / 2; barrel.position.z = 0.006; g.add(barrel);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.012, 0.002), black);
  slot.position.z = 0.0125; g.add(slot);
  return g;
}

/** Text drawn onto a transparent plane (stickers, labels). `pad`: clear margin in metres round the drawing that belongs to the picture but not to the plane:
 * lettering without a ground needs it, or its neighbours in the shared atlas show as a faint outline from far away. */
export function labelPlane(w, h, draw, { pxPerM = 1600, emissive = false, pad = 0 } = {}) {
  const c = document.createElement('canvas');
  const m0 = Math.round(pad * pxPerM); c.width = Math.max(16, Math.round(w * pxPerM)) + 2 * m0; c.height = Math.max(16, Math.round(h * pxPerM)) + 2 * m0;
  const g = c.getContext('2d'); g.translate(m0, m0);
  draw(g, c.width - 2 * m0, c.height - 2 * m0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.02, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (emissive) { m.emissiveMap = t; m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 0; }
  m.userData.labelCanvas = c; // static labels get packed into a shared atlas (merge.js)
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  if (m0) { const uv = mesh.geometry.attributes.uv, a = m0 / c.width, b = m0 / c.height; for (let i = 0; i < uv.count; i++) uv.setXY(i, a + uv.getX(i) * (1 - 2 * a), b + uv.getY(i) * (1 - 2 * b)); mesh.userData.uvPad = [a, b]; }
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Moulded covers (AC shroud, fridge vent, fan lids): stacked rounded-quad rings
// ---------------------------------------------------------------------------
/**
 * Rounded quad outline in XZ, seen from above: x0..x1, half width w0 at x0 and w1 at x1, corner radii r0/r1.
 * Always the same number of points, so rings stack.
 */
export function roundQuad(x0, x1, w0, w1, r0, r1, { arc = 8, side = 12, end = 8 } = {}) {
  const w = (x) => w0 + (w1 - w0) * (x - x0) / (x1 - x0), P = [];
  const corner = (cx, cz, r, a0) => { for (let i = 0; i <= arc; i++) { const a = a0 + (i / arc) * Math.PI / 2; P.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  const run = (a, b, n) => { for (let i = 1; i < n; i++) P.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
  const C4 = [[x1 - r1, w(x1 - r1) - r1, r1, 0], [x0 + r0, w(x0 + r0) - r0, r0, Math.PI / 2], [x0 + r0, -(w(x0 + r0) - r0), r0, Math.PI], [x1 - r1, -(w(x1 - r1) - r1), r1, Math.PI * 1.5]];
  C4.forEach((c, k) => { corner(...c); const n = C4[(k + 1) % 4], a = P[P.length - 1], b = [n[0] + Math.cos(n[3]) * n[2], n[1] + Math.sin(n[3]) * n[2]]; run(a, b, k % 2 ? end : side); });
  return P;
}
/** Closed skin over rings of [x, y, z] (bottom to top), closed at the top with `crown` metres of dome. */
export function ringLoft(rings, { crown = 0.01, capSteps = 5, capY = null } = {}) {
  const M = rings[0].length, all = rings.slice(), top = rings[rings.length - 1], c = top.reduce((a, p) => [a[0] + p[0] / M, a[1] + p[1] / M, a[2] + p[2] / M], [0, 0, 0]);
  for (let s = 1; s <= capSteps; s++) { const k = 1 - s / capSteps; all.push(top.map((p) => { const x = c[0] + (p[0] - c[0]) * k, z = c[2] + (p[2] - c[2]) * k; return [x, (capY ? capY(x, z) : c[1] + (p[1] - c[1]) * k) + crown * (1 - k * k), z]; })); }
  const pos = all.flat(2), idx = [];
  for (let j = 0; j < all.length - 1; j++) for (let i = 0; i < M; i++) { const a = j * M + i, b = j * M + (i + 1) % M; idx.push(a, a + M, b, b, a + M, b + M); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const bumpy = (a, seed) => 0.45 * Math.sin(a * 3 + seed) + 0.33 * Math.sin(a * 7 + seed * 2.3) + 0.22 * Math.sin(a * 13 + seed * 4.1);
/** grey self-levelling lap sealant, dust-stained (5614) */
export const sealantMat = () => hwMat('sealant', () => {
  const m = new THREE.MeshStandardMaterial({ color: 0x8f918d, roughness: 0.55 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSe;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSe = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSe;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 q = vSe.xz + 0.02 * sin( vSe.zx * vec2( 31.0, 27.0 ) + 1.0 ) + 0.006 * sin( vSe.zx * vec2( 173.0, 149.0 ) ); float v = sin( q.x * 37.0 + 1.3 ) * sin( q.y * 43.0 ) * 0.09 + sin( q.x * 118.0 + q.y * 31.0 ) * sin( q.y * 97.0 - q.x * 22.0 ) * 0.07; diffuseColor.rgb *= 0.92 + v; }`);
  };
  m.customProgramCacheKey = () => 'sealant';
  return m;
});
/**
 * Lap sealant: a hand-laid band `band` wide around an a x b fitting (rounded by r), uneven outer edge, a bump over
 * every screw. a = b = 0 gives a solid blob of radius `band`. Lies on +Y at the origin.
 */
export function sealant(a, b, r, band, { seed = 1, screws = 12, h = 0.005 } = {}) {
  const N = a + b > 0.1 ? 96 : 36, ring = (g, wob, y) => { const o = []; for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), hx = Math.max(1e-4, a / 2 + g), hz = Math.max(1e-4, b / 2 + g), rr = r + g, q = 1 / Math.max(Math.abs(c) / hx, Math.abs(s) / hz); let x = c * q, z = s * q; const dx = Math.abs(x) - (hx - rr), dz = Math.abs(z) - (hz - rr); if (dx > 0 && dz > 0) { const k = rr / Math.hypot(dx, dz); x = Math.sign(x) * (hx - rr + dx * k); z = Math.sign(z) * (hz - rr + dz * k); } const w = 1 + wob * (a ? bumpy(t, seed) : 0.7 * Math.sin(t * 2 + seed) + 0.3 * Math.sin(t * 3 + seed * 2)) / Math.hypot(x, z); o.push([x * w, y, z * w]); } return o; };
  const parts = [ringLoft([ring(band, band * 0.14, 0), ring(band * 0.93, band * 0.14, h * 0.55), ring(band * 0.72, band * 0.10, h), ring(0, 0, h * 0.9)], { crown: 0, capSteps: 1 })];
  for (let i = 0; i < screws; i++) { const p = ring(band * 0.42, 0, h * 0.7)[Math.floor(((i + 0.5) / screws) * N)], s = new THREE.SphereGeometry(0.0085, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2); s.scale(1, 0.6, 1); s.translate(...p); s.deleteAttribute('uv'); parts.push(s); }
  const flat = parts.map((g) => { const n = g.toNonIndexed(); n.deleteAttribute('uv'); return n; }), pos = [], nor = [];
  for (const g of flat) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(G, sealantMat()); m.receiveShadow = true; m.name = 'sealant'; return m;
}
