// Real mirrors. A mirror made from mat('mirror') only reflects the outdoor
// environment map, so the bathroom mirror showed the forest. installMirrors()
// finds every mesh using the 'mirror' material and puts a planar Reflector on
// its +Z face, parented to the mesh so it follows doors as they swing or
// slide. Each mirror re-renders the scene from the reflected camera at most
// once per frame, only when it is on screen and the camera is close.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

export const mirrorState = { frozen: false, depth: 0, list: [] };

/**
 * A planar mirror w × h (local XY plane, reflective side toward +Z).
 * The reflection is sampled by SCREEN position (the reflected camera sees what the main camera would),
 * so its texture has to match the screen's resolution, whatever the mirror's own size. Only the part of
 * the screen the mirror covers is actually drawn (scissor), which keeps small mirrors cheap.
 */
export function makeMirror(app, w, h, { tint = 0x7a8080, maxDist = 3.5 } = {}) {
  const m = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: 64, textureHeight: 64, color: tint, clipBias: 0.002, multisample: 4 });
  m.name = 'mirrorReflector';
  const render = m.onBeforeRender, rt = m.getRenderTarget(), wp = new THREE.Vector3(), c = new THREE.Vector3();
  let lastFrame = -1;
  m.onBeforeRender = function (renderer, scene, camera) {
    // once per frame (outline passes render the scene again), never recursively, never while the probes
    // capture, and only when close enough to matter
    if (mirrorState.frozen || mirrorState.depth > 0) return;
    const f = app._frames || 0;
    if (f === lastFrame) return;
    this.getWorldPosition(wp);
    if (wp.distanceTo(camera.position) > maxDist) return;
    if (occluded(app, camera.position, wp)) return;   // e.g. medicine cabinet behind the closed bath door
    lastFrame = f;
    const buf = app.composer.readBuffer, W = buf.width, H = buf.height;
    if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
    let x1 = 0, y0 = 1, y1 = -1, wide = false;         // mirror's extent on screen; the reflected camera is flipped left-right
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.set(sx * w / 2, sy * h / 2, 0).applyMatrix4(this.matrixWorld).applyMatrix4(camera.matrixWorldInverse); if (c.z > -camera.near) wide = true; c.applyMatrix4(camera.projectionMatrix); x1 = Math.max(x1, Math.abs(c.x)); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y); }
    if (wide) { x1 = 1; y0 = -1; y1 = 1; }
    const px = (v, n) => Math.min(n, Math.max(0, Math.round((v * 0.5 + 0.5) * n))), X0 = Math.max(0, px(-x1, W) - 2), Y0 = Math.max(0, px(y0, H) - 2);
    rt.scissorTest = true; rt.scissor.set(X0, Y0, Math.min(W, px(x1, W) + 2) - X0, Math.min(H, px(y1, H) + 2) - Y0);
    mirrorState.depth++;
    try { render.call(this, renderer, scene, camera); } finally { mirrorState.depth--; }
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
