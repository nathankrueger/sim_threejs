// What can't be seen is not drawn, and the picture stays exactly the same (scripts/lossless.mjs proves it).
//
// 1. Too small: a mesh that would cover less than ~1.5 pixels. The rig has ~850 parts under 5 cm (screws, LEDs, switches, labels).
// 2. Shut away: every mesh belongs to a room. The engine is under its hood, a compartment's contents are behind its door.
// 3. Not in line with an opening: from outside, the camper's 800 pieces of furniture can only be seen through its windows, its door and its roof
//    openings, and from inside, the truck and everything mounted outside the walls can only be seen through those same holes. From where you stand each
//    hole is the mouth of a pyramid; what lies outside all of them is hidden by the walls. Only for the main picture: mirrors, light probes and the
//    sun's shadows look from elsewhere.
//
// All of it hooks three's per-object frustum test.
import * as THREE from 'three';
import { CAMPER } from '../layout.js';
import { cutList } from '../camper/exterior/util.js';

const ROOM = { open: 0, camper: 1, cab: 2, engine: 3, truck: 4, outer: 5 };
const cull = { on: true, exact: false, spare: -1, k: 1000, cam: new THREE.Vector3(), hidden: new Uint8Array(40), through: new Uint8Array(40), main: false, fr: null, cones: [] };
const _s = new THREE.Sphere(), _b = new THREE.Box3(), _m = new THREE.Matrix4();

/** One pass over the rig: which room each mesh is in. Compartments get numbers of their own from 8 up. */
function assignRooms(app) {
  const boxes = [], inBox = new Map(), up = (o, f) => { for (let p = o; p && p !== app.root; p = p.parent) if (f(p)) return p; return null; }, inv = app.root.matrixWorld.clone().invert(), C = CAMPER;
  // mounted wholly outside the camper's walls: jacks, ladder, awnings, roof gear
  const outside = (o) => { const g = o.geometry; if (!g?.attributes.position || o.isInstancedMesh) return false; g.boundingBox || g.computeBoundingBox(); if (g.boundingBox.isEmpty()) return false; _b.copy(g.boundingBox).applyMatrix4(_m.multiplyMatrices(inv, o.matrixWorld));
    return _b.min.y > C.roofY + 0.005 || _b.min.z > C.halfWidth + 0.005 || _b.max.z < -C.halfWidth - 0.005 || _b.max.x < C.rearWallX - 0.002; };
  app.root.traverse((o) => { if (!o.isMesh) return;
    const box = up(o, (p) => /^hatchBox\./.test(p.name) && !/propane|fridgeAccess|waterHeater|shower/.test(p.name));      // louvred or open to view: always drawn
    if (box) { if (!inBox.has(box)) { inBox.set(box, 8 + boxes.length); boxes.push(box); } o.userData.room = inBox.get(box); return; }
    o.userData.room = up(o, (p) => p.name === 'camperInterior') ? ROOM.camper : up(o, (p) => p.name === 'engineBay') ? ROOM.engine : up(o, (p) => p.name === 'truckInterior') ? ROOM.cab : up(o, (p) => p.name === 'truck') ? ROOM.truck : up(o, (p) => p.name === 'camperExterior') && outside(o) ? ROOM.outer : ROOM.open; });
  return boxes;
}

/** The holes in the camper's walls and roof, as four corners each (rig axes), a little larger than cut. */
function openings() {
  return cutList.filter((c) => /^(win\.|door$|heki$|fan\.)/.test(c.name)).map((c) => {
    const q = [...c.center], h = [...c.half], out = /heki|fan/.test(c.name) ? [0, 1, 0] : c.name === 'door' ? [-1, 0, 0] : c.name === 'win.cabThru' ? [1, 0, 0] : [0, 0, Math.sign(q[2])], n = out.findIndex((v) => v), [a, b] = [0, 1, 2].filter((k) => k !== n);
    const corner = (u, v) => { const p = q.slice(); p[a] += u * (h[a] + 0.05); p[b] += v * (h[b] + 0.05); return new THREE.Vector3(...p); };
    return { name: c.name, corners: [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], mid: new THREE.Vector3(...q), n, a, b, half: h, out: new THREE.Vector3(...out) };
  });
}
const lined = (sp) => { for (const c of cull.cones) { let in4 = true; for (let i = 0; i < 4 && in4; i++) { const n = c[i]; if (n.x * (sp.center.x - cull.cam.x) + n.y * (sp.center.y - cull.cam.y) + n.z * (sp.center.z - cull.cam.z) < -sp.radius) in4 = false; } if (in4) return true; } return false; };

export function installDetailCulling(app, { minPx = 0.75 } = {}) {
  const orig = THREE.Frustum.prototype.intersectsObject, r = app.renderer, render = r.render;
  r.render = function (scene, camera) { // three asks its own frustum about every object first; the shadow map asks another one later
    const was = cull.main, fr = cull.fr; cull.main = scene === app.scene && camera === app.camera; cull.fr = null; try { return render.call(this, scene, camera); } finally { cull.main = was; cull.fr = fr; } };
  THREE.Frustum.prototype.intersectsObject = function (object) {
    const room = object.userData.room | 0, on = cull.on && !cull.exact && room !== cull.spare; if (cull.main) cull.fr ||= this; if (on && cull.hidden[room]) return false;
    if (!orig.call(this, object)) return false;
    if (!cull.on || object.isInstancedMesh || object.isSkinnedMesh || object.userData.noDetailCull) return true;
    const g = object.geometry;
    if (!g || !g.boundingSphere) return true;
    _s.copy(g.boundingSphere).applyMatrix4(object.matrixWorld);
    if (_s.radius * cull.k <= _s.center.distanceTo(cull.cam) * minPx) return false;                         // projected radius below the limit in pixels
    return !(on && cull.main && this === cull.fr && cull.through[room] && !lined(_s));
  };
  const p = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Vector3(), ajar = (a) => !!a && (a.raw > 0 || a.moving); let boxes = null, holes = null;
  const pool = Array.from({ length: 12 }, () => Array.from({ length: 4 }, () => new THREE.Vector3()));
  app.onUpdate(() => {
    const c = app.camera, h = app.renderer.domElement.height, H = cull.hidden, T = cull.through;      // drawing-buffer pixels
    cull.k = (h / 2) / Math.tan(THREE.MathUtils.degToRad(c.fov) / 2);
    cull.cam.setFromMatrixPosition(c.matrixWorld);
    if (!boxes) { app.root.updateMatrixWorld(true); boxes = assignRooms(app); holes = openings(); } H.fill(0); T.fill(0); if (app.explode?.active) return;                         // taken apart, everything shows
    if (!ajar(app.parts.truck?.controls?.hoodAct)) H[ROOM.engine] = 1;
    boxes.forEach((b, i) => { const a = b.userData.hatch; if (a && !ajar(a)) H[8 + i] = 1; });
    const inside = (app.zoneOf ? app.zoneOf(c.position) : 0) === 1; app.root.worldToLocal(p.copy(cull.cam)); cull.cones.length = 0;
    for (const o of holes) { // pyramids from the eye through every hole that faces it
      const d = v.copy(p).sub(o.mid).dot(o.out); if (inside ? d > 0.02 : d < -0.02) continue;                                                // you are on its other side
      const q = v.toArray(); if (Math.abs(d) < 0.45 && Math.abs(q[o.a]) < o.half[o.a] + 0.5 && Math.abs(q[o.b]) < o.half[o.b] + 0.5) return;       // standing in it or right at it: everything counts
      const cone = pool[cull.cones.length]; for (let i = 0; i < 4; i++) cone[i].copy(o.corners[i]).applyMatrix4(app.root.matrixWorld).sub(cull.cam);
      e.copy(o.mid).applyMatrix4(app.root.matrixWorld).sub(cull.cam); const first = cone[0].clone(); for (let i = 0; i < 4; i++) { cone[i].cross(i < 3 ? cone[i + 1] : first).normalize(); if (cone[i].dot(e) < 0) cone[i].negate(); }
      cull.cones.push(cone);
    }
    if (inside) T[ROOM.truck] = T[ROOM.cab] = T[ROOM.engine] = T[ROOM.outer] = 1; else T[ROOM.camper] = 1;
  });
  return cull;
}
