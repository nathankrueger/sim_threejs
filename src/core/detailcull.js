// What can't be seen is not drawn, and the picture stays exactly the same (scripts/lossless.mjs proves it).
//
// 1. Too small: a mesh that would cover less than ~1.5 pixels. The rig has ~850 parts under 5 cm (screws, LEDs, switches, labels).
// 2. Shut away: every mesh belongs to a room. The engine is under its hood (and so are the hood's inner sheet and its blanket), a compartment's contents are behind its door.
// 3. Not in line with an opening: from outside, the camper's 800 pieces of furniture can only be seen through its windows, its door and its roof
//    openings, and from inside, the truck and everything mounted outside the walls can only be seen through those same holes. From where you stand each
//    hole is the mouth of a pyramid; what lies outside all of them is hidden by the walls. Only for the main picture: mirrors, light probes and the
//    sun's shadows look from elsewhere. The wet bath is a room in the room: from the cabin nothing in it is to be seen while its door is shut,
//    in the mirrors out there neither (the one on its own door drew the whole bath behind itself).
//
// All of it hooks three's per-object frustum test.
import * as THREE from 'three';
import { CAMPER, ZONES } from '../layout.js';
import { cutList } from '../camper/exterior/util.js';
import { mirrorState } from './mirrors.js';

const ROOM = { open: 0, camper: 1, cab: 2, engine: 3, truck: 4, outer: 5, louvred: 6, hood: 7, bath: 8 }, FIRST = 9;
const cull = { on: true, exact: false, spare: -1, k: 1000, cam: new THREE.Vector3(), hidden: new Uint8Array(64), through: new Uint8Array(64), shut: false, main: false, sun: false, fr: null, shot: 0, cones: [] };
const BATH_DOOR = -0.262;        // z of the sliding door's inner face (bath/index.js)
const LOW = /bayCastDark|bayPlastic|baySatin|bayBattery/;        // parts of the engine that show through the wheel arches and the grille with the hood shut
const _b = new THREE.Box3(), _m = new THREE.Matrix4();

/** What the test needs to know about an object, in one place. `dirty`: it has moved, its sphere in the world has to be worked out again (fastpath.js says when). */
export const note = (o) => (o._cull = { room: o.userData.room | 0, own: o.boundingSphere !== undefined || !o.geometry, keep: !!(o.isInstancedMesh || o.isSkinnedMesh || o.userData.noDetailCull), dirty: true, x: 0, y: 0, z: 0, r: 0, at: -1, ball: new THREE.Sphere() });

/** One pass over the rig: which room each mesh is in. Compartments get numbers of their own from FIRST up. */
function assignRooms(app) {
  const boxes = [], inBox = new Map(), up = (o, f) => { for (let p = o; p && p !== app.root; p = p.parent) if (f(p)) return p; return null; }, inv = app.root.matrixWorld.clone().invert(), C = CAMPER;
  // mounted wholly outside the camper's walls: jacks, ladder, awnings, roof gear
  const outside = (o) => { const g = o.geometry; if (!g?.attributes.position || o.isInstancedMesh) return false; if (/^camperShell$|^camperBasement$|^basementSkin$/.test(o.name)) return true;      // the fiberglass shows only its outer side: from the cabin it can be seen through an opening or not at all
    g.boundingBox || g.computeBoundingBox(); if (g.boundingBox.isEmpty()) return false; _b.copy(g.boundingBox).applyMatrix4(_m.multiplyMatrices(inv, o.matrixWorld));
    return _b.min.y > C.roofY + 0.005 || _b.min.z > C.halfWidth + 0.005 || _b.max.z < -C.halfWidth - 0.005 || _b.max.x < C.rearWallX - 0.002; };
  // wholly behind the inner face of the bath's walls and door. Merged parts count as one; what reaches out of the room stays with the cabin
  const W = ZONES.wetBath, inBath = (o) => { const g = o.geometry; if (!g?.attributes.position || o.isInstancedMesh || o.userData.noDetailCull) return false; g.boundingBox || g.computeBoundingBox(); if (g.boundingBox.isEmpty()) return false; _b.copy(g.boundingBox).applyMatrix4(_m.multiplyMatrices(inv, o.matrixWorld)); return _b.max.x < W.x[1] && _b.max.z < BATH_DOOR - 0.022; };
  app.root.traverse((o) => { if (!o.isMesh) return;
    const box = up(o, (p) => /^hatchBox\./.test(p.name) && p.userData.hatch);      // box, jamb and back of its door: only to be seen while it is open
    if (box) { if (!inBox.has(box)) { inBox.set(box, FIRST + boxes.length); boxes.push(box); } o.userData.room = inBox.get(box); return; }
    if (up(o, (p) => /^hatchBox\./.test(p.name))) { o.userData.room = ROOM.louvred; return; }                    // the water heater behind the wire mesh of its door: always to be seen from outside, from the cabin only through a window
    o.userData.room = up(o, (p) => p.name === 'camperInterior') ? (inBath(o) ? ROOM.bath : ROOM.camper) : up(o, (p) => p.name === 'engineBay') ? (LOW.test(o.name) ? ROOM.truck : ROOM.engine) : up(o, (p) => p.name === 'truckInterior') ? ROOM.cab : up(o, (p) => p.name === 'truck') ? (up(o, (p) => p.name === 'hoodUnder') ? ROOM.hood : ROOM.truck) : up(o, (p) => p.name === 'camperExterior') && outside(o) ? ROOM.outer : ROOM.open; });
  app.root.traverse((o) => { if (o._cull) note(o); });      // rooms are known now
  return boxes;
}

/** The holes in the camper's walls and roof, as four corners each (rig axes), 15 mm larger than cut: whatever is seen through one crosses the wall's middle inside it. */
function openings() {
  return cutList.filter((c) => /^(win\.|door$|heki$|fan\.)/.test(c.name)).map((c) => {
    const q = [...c.center], h = [...c.half], out = /heki|fan/.test(c.name) ? [0, 1, 0] : c.name === 'door' ? [-1, 0, 0] : c.name === 'win.cabThru' ? [1, 0, 0] : [0, 0, Math.sign(q[2])], n = out.findIndex((v) => v), [a, b] = [0, 1, 2].filter((k) => k !== n);
    const corner = (u, v) => { const p = q.slice(); p[a] += u * (h[a] + 0.015); p[b] += v * (h[b] + 0.015); return new THREE.Vector3(...p); };
    return { name: c.name, corners: [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], mid: new THREE.Vector3(...q), n, a, b, half: h, out: new THREE.Vector3(...out) };
  });
}
const linedAt = (x, y, z, r) => { x -= cull.cam.x; y -= cull.cam.y; z -= cull.cam.z; for (const c of cull.cones) { let in4 = true; for (let i = 0; i < 4 && in4; i++) { const n = c[i]; if (n.x * x + n.y * y + n.z * z < -r) in4 = false; } if (in4) return true; } return false; };
const lined = (sp) => { for (const c of cull.cones) { let in4 = true; for (let i = 0; i < 4 && in4; i++) { const n = c[i]; if (n.x * (sp.center.x - cull.cam.x) + n.y * (sp.center.y - cull.cam.y) + n.z * (sp.center.z - cull.cam.z) < -sp.radius) in4 = false; } if (in4) return true; } return false; };

export function installDetailCulling(app, { minPx = 0.75 } = {}) {
  cull.minPx = minPx; cull.bath = ROOM.bath; cull.linedAt = linedAt; const orig = THREE.Frustum.prototype.intersectsObject, r = app.renderer, render = r.render;
  r.render = function (scene, camera) { // three asks its own frustum about every object first; the shadow map asks another one later
    const was = cull.main, fr = cull.fr; cull.main = scene === app.scene && camera === app.camera; if (cull.main) cull.shot++; cull.fr = null; try { return render.call(this, scene, camera); } finally { cull.main = was; cull.fr = fr; } };
  THREE.Frustum.prototype.intersectsObject = function (object) {
    if (cull.given) return true;                                                                         // flatwalk.js has asked already
    const p = object._part; if (!p) { const s = seen.call(this, object); if (s && cull.main) object._cull.at = cull.shot; return s; }                                         // batch.js: a part that can be seen is drawn with its batch
    if (app.explode?.active) { const c = object._cull || note(object); if (c.dirty) app.batch.moved(p); return !app.batch.take(p, 0); }              // taken apart, everything shows; a hood shut meanwhile still moves (user)
    if (!seen.call(this, object)) return false; if (cull.main) object._cull.at = cull.shot; const c = object._cull, w = c.ball.center, e = cull.cam, on = cull.on && !cull.exact;
    return !app.batch.take(p, (w.x - e.x) ** 2 + (w.y - e.y) ** 2 + (w.z - e.z) ** 2, on ? this : null, on && !c.keep && cull.main && this === cull.fr && c.room !== cull.spare && cull.through[c.room] ? cull.cones : null, e);
  };
  const seen = function (object) {
    const c = object._cull || note(object), room = c.room, on = cull.on && !cull.exact && room !== cull.spare; if (cull.main) cull.fr ||= this; if (on && (cull.hidden[room] || (room === ROOM.bath && cull.shut && !cull.sun && (cull.main ? this === cull.fr : mirrorState.depth > 0)))) return false;
    if (c.own) return orig.call(this, object);
    const g = object.geometry, l = g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere), m = l.center, w = c.ball;
    if (c.dirty || c.x !== m.x || c.y !== m.y || c.z !== m.z || c.r !== l.radius || !app.fast || app.fast.off) { c.dirty = false; c.x = m.x; c.y = m.y; c.z = m.z; c.r = l.radius; w.copy(l).applyMatrix4(object.matrixWorld); if (object._part) app.batch.moved(object._part); else if (object._patches) object._patches.fresh = false; }
    if (!this.intersectsSphere(w)) return false;
    if (!cull.on || c.keep) return true;
    if (cull.sun) return w.radius > 0.003;                                                                 // the sun does not care where you stand: its shadows are drawn once and stay while you walk up to things
    if (w.radius * cull.k <= w.center.distanceTo(cull.cam) * minPx) return false;                         // projected radius below the limit in pixels
    return !(on && cull.main && this === cull.fr && cull.through[room] && !lined(w));
  };
  { const sm = r.shadowMap, sun = sm.render; sm.render = function (...a) { cull.sun = true; try { return sun.apply(this, a); } finally { cull.sun = false; } }; }
  const p = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Vector3(), ajar = (a) => !!a && (a.raw > 0 || a.moving); let boxes = null, holes = null, bathDoor = null;
  const pool = Array.from({ length: 12 }, () => Array.from({ length: 4 }, () => new THREE.Vector3()));
  app.onUpdate(() => {
    const c = app.camera, h = app.renderer.domElement.height, H = cull.hidden, T = cull.through;      // drawing-buffer pixels
    cull.k = (h / 2) / Math.tan(THREE.MathUtils.degToRad(c.fov) / 2);
    c.updateMatrixWorld(); cull.cam.setFromMatrixPosition(c.matrixWorld);                                 // where the camera is now, not where it was in the last picture
    if (!boxes) { app.root.updateMatrixWorld(true); boxes = assignRooms(app); holes = openings(); bathDoor = app.root.getObjectByName('camperInterior')?.userData.bathDoor; } H.fill(0); T.fill(0); cull.shut = false; if (app.explode?.active || app.wrecked) return;                         // taken apart, everything shows
    if (!ajar(app.parts.truck?.controls?.hoodAct)) { H[ROOM.engine] = 1; if (app.truck.worldToLocal(p.copy(cull.cam)).y > 1.5) H[ROOM.hood] = 1; }      // the hood's inside looks down: from above it nobody sees it; from below, through a wheel arch, one does
    boxes.forEach((b, i) => { const a = b.userData.hatch; if (a && !ajar(a)) H[FIRST + i] = 1; });
    const inside = (app.zoneOf ? app.zoneOf(c.position) : 0) === 1; app.camper.worldToLocal(p.copy(cull.cam)); cull.cones.length = 0;
    cull.shut = inside && !!bathDoor && !ajar(bathDoor) && !(p.x < ZONES.wetBath.x[1] + 0.02 && p.z < BATH_DOOR);
    for (const o of holes) { // pyramids from the eye through every hole that faces it
      const d = v.copy(p).sub(o.mid).dot(o.out); if (inside ? d > 0.02 : d < -0.02) continue;                                                // you are on its other side
      const q = v.toArray(); if (Math.abs(d) < 0.45 && Math.abs(q[o.a]) < o.half[o.a] + 0.5 && Math.abs(q[o.b]) < o.half[o.b] + 0.5) return;       // standing in it or right at it: everything counts
      const cone = pool[cull.cones.length]; for (let i = 0; i < 4; i++) cone[i].copy(o.corners[i]).applyMatrix4(app.camper.matrixWorld).sub(cull.cam);
      e.copy(o.mid).applyMatrix4(app.camper.matrixWorld).sub(cull.cam); const first = cone[0].clone(); for (let i = 0; i < 4; i++) { cone[i].cross(i < 3 ? cone[i + 1] : first).normalize(); if (cone[i].dot(e) < 0) cone[i].negate(); }
      cull.cones.push(cone);
    }
    if (inside) T[ROOM.truck] = T[ROOM.cab] = T[ROOM.engine] = T[ROOM.hood] = T[ROOM.outer] = T[ROOM.louvred] = 1; else T[ROOM.camper] = T[ROOM.bath] = 1;
  });
  /** the openings through which this can be seen in the main picture, or null: from anywhere (patches.js) */
  cull.holesFor = (o, cam) => (cull.on && !cull.exact && cull.main && cam === app.camera && o._cull && !o._cull.keep && o._cull.room !== cull.spare && cull.through[o._cull.room] ? cull.cones : null);
  /** was this on the last main picture, or would it be on the next one? (still.js) */
  const eye = new THREE.Frustum(), M = new THREE.Matrix4(); cull.watch = () => eye.setFromProjectionMatrix(M.multiplyMatrices(app.camera.projectionMatrix, app.camera.matrixWorldInverse));
  cull.inView = (o) => { const c = o._cull; if (!c || !o.geometry || c.at === cull.shot) return true; for (let q = o; q; q = q.parent) if (!q.visible) return false; const m = cull.main, f = cull.fr; cull.main = true; cull.fr = eye; try { return !o.frustumCulled || seen.call(eye, o); } finally { cull.main = m; cull.fr = f; } };
  return cull;
}
