// Detail culling: skip drawing meshes that would cover less than ~1.5 px on screen.
// The rig has ~850 parts under 5 cm (screws, LEDs, switches, labels); from a few metres away
// they are sub-pixel but each still costs a draw call. Hooks three's per-object frustum test,
// so it applies to every render pass (main, shadows, mirrors) using the main camera's distance.
import * as THREE from 'three';

const cull = { on: true, k: 1000, cam: new THREE.Vector3() };
const _s = new THREE.Sphere();

export function installDetailCulling(app, { minPx = 0.75 } = {}) {
  const orig = THREE.Frustum.prototype.intersectsObject;
  THREE.Frustum.prototype.intersectsObject = function (object) {
    if (!orig.call(this, object)) return false;
    if (!cull.on || object.isInstancedMesh || object.isSkinnedMesh || object.userData.noDetailCull) return true;
    const g = object.geometry;
    if (!g || !g.boundingSphere) return true;
    _s.copy(g.boundingSphere).applyMatrix4(object.matrixWorld);
    return _s.radius * cull.k > _s.center.distanceTo(cull.cam);   // projected radius > minPx
  };
  app.onUpdate(() => {
    const c = app.camera, h = app.renderer.domElement.height;      // drawing-buffer pixels
    cull.k = (h / 2) / Math.tan(THREE.MathUtils.degToRad(c.fov) / 2) / minPx;
    cull.cam.setFromMatrixPosition(c.matrixWorld);
  });
  return cull;
}
