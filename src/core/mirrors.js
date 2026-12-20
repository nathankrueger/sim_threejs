// Real mirrors. A mirror made from mat('mirror') only reflects the outdoor
// environment map, so the bathroom mirror showed the forest. installMirrors()
// finds every mesh using the 'mirror' material and puts a planar Reflector on
// its +Z face, parented to the mesh so it follows doors as they swing or
// slide. Each mirror re-renders the scene from the reflected camera at most
// once per frame, only when it is on screen and the camera is close.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

export const mirrorState = { frozen: false, depth: 0, list: [] };

/** A planar mirror w × h (local XY plane, reflective side toward +Z). */
export function makeMirror(app, w, h, { res = 640, tint = 0x7a8080, maxDist = 3.5 } = {}) {
  const a = w / h;
  const m = new Reflector(new THREE.PlaneGeometry(w, h), {
    textureWidth: Math.round(a >= 1 ? res : res * a),
    textureHeight: Math.round(a >= 1 ? res / a : res),
    color: tint, clipBias: 0.002, multisample: 0,
  });
  m.name = 'mirrorReflector';
  const render = m.onBeforeRender;
  const wp = new THREE.Vector3();
  let lastFrame = -1;
  m.onBeforeRender = function (renderer, scene, camera) {
    // once per frame (GTAO/outline passes render the scene again), never recursively,
    // never while the probes capture, and only when close enough to matter
    if (mirrorState.frozen || mirrorState.depth > 0) return;
    const f = app._frames || 0;
    if (f - lastFrame < 2) return;               // every other frame is plenty for a mirror
    this.getWorldPosition(wp);
    if (wp.distanceTo(camera.position) > maxDist) return;
    if (occluded(app, camera.position, wp)) return;   // e.g. medicine cabinet behind the closed bath door
    lastFrame = f;
    const sm = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;       // the sun shadow map from this frame is still valid
    mirrorState.depth++;
    try { render.call(this, renderer, scene, camera); } finally { mirrorState.depth--; renderer.shadowMap.autoUpdate = sm; }
  };
  mirrorState.list.push(m);
  return m;
}

// Line of sight against the walk colliders (walls, closed doors): ~100 box tests, far cheaper than a render.
const _ray = new THREE.Ray(), _hit = new THREE.Vector3(), _grow = new THREE.Box3();
function occluded(app, from, to) {
  const dist = from.distanceTo(to);
  _ray.origin.copy(from); _ray.direction.subVectors(to, from).normalize();
  for (const c of app.colliders || []) {
    if (!c.solid || (c.enabled && !c.enabled())) continue;
    const b = app._colliderBox(c);
    if (b.containsPoint(from)) continue;
    if (_grow.copy(b).expandByScalar(0.06).containsPoint(to)) continue;   // the wall the mirror hangs on
    if (_ray.intersectBox(b, _hit) && _hit.distanceTo(from) < dist - 0.1) return true;
  }
  return false;
}

/** Replace every mat('mirror') surface under root with a real mirror. */
export function installMirrors(app, root = app.root) {
  const found = [];
  root.traverse((o) => {
    if (!o.isMesh || o.name === 'mirrorReflector') return;
    const mm = Array.isArray(o.material) ? o.material : [o.material];
    if (mm.some((x) => x && x.name === 'mirror')) found.push(o);
  });
  let n = 0;
  for (const o of found) {
    const g = o.geometry; if (!g) continue;
    g.computeBoundingBox();
    const b = g.boundingBox, sz = b.getSize(new THREE.Vector3());
    if (sz.x < 0.05 || sz.y < 0.05) continue;
    const inset = sz.z > 0.004 ? 0.004 : 0;      // rounded edges of a slab mirror
    const r = makeMirror(app, sz.x - inset * 2, sz.y - inset * 2);
    r.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, b.max.z + 0.002);
    o.add(r);
    // the glass edge / backing: dark silvered glass instead of a forest-reflecting chrome
    o.material = new THREE.MeshStandardMaterial({ color: 0x5d6664, metalness: 0.6, roughness: 0.25, name: 'mirrorEdge' });
    // the reflector takes clicks for whatever the mirror belonged to
    if (o.userData.interactable) r.userData.interactable = o.userData.interactable;
    n++;
  }
  console.info(`[mirrors] ${n} mirror surface(s) made reflective`);
  return n;
}
