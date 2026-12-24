// See-through things with two sides (window panes, fan blades, clear covers) are drawn twice, first the far side, then the near one. three does that by
// turning one material round and back in every frame and looking its shader up again each time: with 40 such parts that took as long as drawing 300
// ordinary ones. Here each of them has a second mesh for the far side, with a material that is the first one in everything but its side. Same two
// passes, same order, same picture; nothing is looked up.
import * as THREE from 'three';

export function splitTwoSided(app) {
  const users = new Map(), skip = new Set(), backs = new Map(); let n = 0;
  const can = (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && !Array.isArray(o.material) && (o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender || o.userData.notInOverride);
  app.scene.traverse((o) => { for (const m of [].concat(o.material || [])) { if (!(m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass)) continue; if (can(o)) (users.get(m) || users.set(m, []).get(m)).push(o); else skip.add(m); } });
  for (const [m, list] of users) {
    if (skip.has(m)) continue;
    const back = Object.create(m); Object.defineProperties(back, { uuid: { value: THREE.MathUtils.generateUUID() }, id: { value: m.id + 0.5 }, side: { value: THREE.BackSide, writable: true }, farSide: { value: true }, version: { value: m.version, writable: true } }); backs.set(m, back);                  // everything else is read from the first one, also later
    if (m.shadowSide === null) m.shadowSide = THREE.DoubleSide; m.side = THREE.FrontSide; m.needsUpdate = true;
    for (const o of list) {
      const b = new THREE.Mesh(undefined, back); b.name = o.name + ' (far side)'; b.userData.twin = o; b.castShadow = false; b.receiveShadow = o.receiveShadow; b.matrixAutoUpdate = false; b.raycast = () => {}; b.layers.mask = o.layers.mask;
      Object.defineProperties(b, { geometry: { get: () => o.geometry, set() {} }, frustumCulled: { get: () => o.frustumCulled, set() {} }, renderOrder: { get: () => o.renderOrder, set() {} } });
      if (o.userData.notInOverride) { b.onBeforeRender = o.onBeforeRender; b.onAfterRender = o.onAfterRender; }
      const ray = o.raycast; o.raycast = function (r, hits) { m.side = THREE.DoubleSide; try { ray.call(this, r, hits); } finally { m.side = THREE.FrontSide; } };           // a click still finds both sides
      o.add(b); n++;
    }
  }
  const id = (x) => x.object.userData.twin?.id ?? x.id;
  app.renderer.setTransparentSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || b.z - a.z || id(a) - id(b) || (b.object.userData.twin ? 1 : 0) - (a.object.userData.twin ? 1 : 0));
  console.info(`[twosided] ${n} see-through parts with a mesh for their far side`); return n;
}
