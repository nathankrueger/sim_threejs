// Detail culling: skip drawing meshes that would cover less than ~1.5 px on screen.
// The rig has ~850 parts under 5 cm (screws, LEDs, switches, labels); from a few metres away
// they are sub-pixel but each still costs a draw call. Hooks three's per-object frustum test,
// so it applies to every render pass (main, shadows, mirrors) using the main camera's distance.
import * as THREE from 'three';

// And what can't be seen from here at all. The rig is a set of closed rooms: from outside, the camper's 650 pieces of furniture only show, dimly,
// through tinted glass; the engine is under its hood; a compartment's contents are behind its door. Every mesh belongs to a room, and each room has
// its own size limit, set anew every frame from where you stand and what is open: Infinity = not drawn.
const ROOM = { open: 0, camper: 1, cab: 2, engine: 3, truck: 4 };
const cull = { on: true, k: 1000, cam: new THREE.Vector3(), min: new Float64Array(32).fill(0.75), rooms: null };
const _s = new THREE.Sphere();

/** One pass over the rig: which room each mesh is in. Compartments get numbers of their own from 8 up. */
function assignRooms(app) {
  const boxes = [], inBox = new Map(), up = (o, f) => { for (let p = o; p && p !== app.root; p = p.parent) if (f(p)) return p; return null; };
  app.root.traverse((o) => { if (!o.isMesh) return;
    const box = up(o, (p) => /^hatchBox\./.test(p.name) && !/fridgeAccess|waterHeater|shower/.test(p.name));      // louvred or open to view: always drawn
    if (box) { if (!inBox.has(box)) { inBox.set(box, 8 + boxes.length); boxes.push(box); } o.userData.room = inBox.get(box); return; }
    o.userData.room = up(o, (p) => p.name === 'camperInterior') ? ROOM.camper : up(o, (p) => p.name === 'engineBay') ? ROOM.engine : up(o, (p) => p.name === 'truckInterior') ? ROOM.cab : up(o, (p) => p.name === 'truck') ? ROOM.truck : ROOM.open; });
  return boxes;
}

export function installDetailCulling(app, { minPx = 0.75 } = {}) {
  const orig = THREE.Frustum.prototype.intersectsObject;
  THREE.Frustum.prototype.intersectsObject = function (object) {
    const m = cull.on ? cull.min[object.userData.room | 0] : 0; if (m === Infinity) return false;
    if (!orig.call(this, object)) return false;
    if (!cull.on || object.isInstancedMesh || object.isSkinnedMesh || object.userData.noDetailCull) return true;
    const g = object.geometry;
    if (!g || !g.boundingSphere) return true;
    _s.copy(g.boundingSphere).applyMatrix4(object.matrixWorld);
    return _s.radius * cull.k > _s.center.distanceTo(cull.cam) * m;   // projected radius > the room's limit in pixels
  };
  const p = new THREE.Vector3(), ajar = (a) => !!a && (a.raw > 0 || a.moving); let boxes = null, door = 0;
  app.onUpdate((dt) => {
    const c = app.camera, h = app.renderer.domElement.height;      // drawing-buffer pixels
    cull.k = (h / 2) / Math.tan(THREE.MathUtils.degToRad(c.fov) / 2);
    cull.cam.setFromMatrixPosition(c.matrixWorld);
    boxes ||= assignRooms(app); const M = cull.min; M.fill(minPx); if (app.explode?.active) return;                         // taken apart, everything shows
    const zone = app.zoneOf ? app.zoneOf(c.position) : 0, hood = ajar(app.parts.truck?.controls?.hoodAct); app.root.worldToLocal(p.copy(c.position));
    door = app.devices['door.entry']?.isOpen?.() ? 2 : Math.max(0, door - dt);                                                  // still ajar for a moment after closing
    // from outside: how near the camper's wall are you? With your nose at a window small things count again
    const near = Math.max(0, Math.max(Math.abs(p.z) - 1.22, p.x - 3.4, -2.2 - p.x)), cab = Math.max(0, Math.max(Math.abs(p.z) - 1.05, p.x - 4.2, 1.4 - p.x));
    if (zone !== 1) M[ROOM.camper] = zone === 2 ? 16 : door > 0 && p.x < -1.5 ? 1.5 : near < 0.9 ? 2.5 : near < 2.2 ? 8 : 20;
    if (zone !== 2) M[ROOM.cab] = zone === 1 ? 24 : cab < 1.3 ? 1 : cab < 3 ? 3 : 9;
    if (zone === 1) M[ROOM.truck] = 14;
    if (!hood) M[ROOM.engine] = Infinity; else if (zone) M[ROOM.engine] = 20;
    boxes.forEach((b, i) => { const id = b.name.slice(9), H = b.userData.hatch; if (H ? !ajar(H) : false) M[8 + i] = Infinity; });
  });
  return cull;
}
