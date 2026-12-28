// What is at this spot of the picture? For the tools (scripts/match.mjs), not used by the page itself.
import * as THREE from 'three';

/** x, y: −1…1 on the screen. The nearest visible surface that is really there (cut-outs are skipped): its point in rig space and its name. solid: look through glass, smoked plastic and gauze */
export function pickAt(app, x, y, { solid = false } = {}) {
  const ray = new THREE.Raycaster(), c = app.camera; c.updateMatrixWorld(true); ray.setFromCamera(new THREE.Vector2(x, y), c); ray.far = 60;
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; }, cut = app.pointInCut, p = new THREE.Vector3();
  for (const h of ray.intersectObject(app.root, true)) {
    const m = [].concat(h.object.material)[h.face?.materialIndex ?? 0] || h.object.material; if (!h.object.isMesh || !shown(h.object) || m?.visible === false || (m?.transparent && (solid || m.opacity < 0.05))) continue;
    if (h.face && m.side === THREE.FrontSide && h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(ray.ray.direction) > 0) continue;
    app.root.worldToLocal(p.copy(h.point)); if (h.object.material?.userData?.cutMat && cut?.(p)) continue;
    const n = []; for (let o = h.object; o && n.length < 3; o = o.parent) if (o.name) n.push(o.name); return { point: p.toArray(), name: n.join(' < '), dist: h.distance };
  }
  return null;
}
