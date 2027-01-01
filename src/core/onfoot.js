// Walking through this very rig: the floors, walls and rails you walk on and against, the room there is for the head, and one step for every picture. The rules of walking themselves are in
// walker.js (plain arithmetic), the map of everything that could be in the way in headspace.js; here both are handed what they need to know of the camper.
//   walk(app, dt)              every frame, by app.js: looks where walk.yaw and walk.pitch point, and on foot moves the camera
//   headSpaceBeside(app)       main.js, behind the loading screen: works out the map while the page only waits
import * as THREE from 'three';
import { CAMPER, OPENINGS, TRUCK, ZONES, ceilingYAt } from '../layout.js';
import { colliderBox } from './colliders.js';
import { HeadSpace } from './headspace.js';
import { pause } from './pace.js';
import { WALK, stepWalker } from './walker.js';

const _rigInv = new THREE.Matrix4(), _rigP = new THREE.Vector3();

/** Walk aids, added once (rig-local, so they follow the rig):
 *  - a floor under the whole camper interior, under the builders' own walkable boxes: a gap in
 *    those (e.g. the dinette footwell) must never drop the walker into the truck bed;
 *  - invisible side rails along the folding rear stairs (treads are only ~0.5 m wide: drifting
 *    sideways with a touch joystick stepped you off them onto the ground);
 *  - the cabover: platform + mattress you can climb onto ('climb' surfaces), the side walls and
 *    the nose so you can't crawl out through them. */
function addWalkAids(app) {
  if (app._walkAids) return;
  app._walkAids = true;
  const I = CAMPER.interior, C = CAMPER, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const add = (min, max, opts) => app.addCollider(new THREE.Box3(V(...min), V(...max)), { object: app.camper, ...opts });
  add([I.xRear, C.floorY - 0.06, I.zLeft], [I.xFront, C.floorY, I.zRight], { walkable: true, solid: false, name: 'camperFloorSafety' });
  // cabover: bed platform across the full width, mattress on top (ZONES.mattress), both climbable
  const M = ZONES.mattress, bx = Math.min(M.x[0], I.xFront - 0.02) /* overlaps the floor: no gap to fall into */, mTop = C.bedPlatformY + M.thickness, noseIn = C.noseProfile.tip.x - 0.12;
  add([bx, C.caboverUndersideY, I.zLeft], [noseIn, C.bedPlatformY, I.zRight], { walkable: true, solid: true, climb: true, name: 'caboverPlatform' });
  add([bx, C.bedPlatformY, M.z[0]], [Math.min(M.x[1], noseIn), mTop, M.z[1]], { walkable: true, solid: true, climb: true, name: 'caboverMattress' });
  // camper side walls (full length) and the cabover nose, so nobody walks/crawls out through them
  // (over the cab only from the cabover's floor up: below it somebody who stood up beside the truck was pushed into it)
  for (const z of [I.zLeft - 0.05, I.zRight]) for (const [x0, x1, y] of [[I.xRear, C.frontWallX, C.floorY], [C.frontWallX, noseIn + 0.1, C.caboverUndersideY]]) add([x0, y, z], [x1, C.roofY, z + 0.05], { walkable: false, solid: true, name: 'camperSideWall' });
  add([noseIn, C.caboverUndersideY, I.zLeft], [noseIn + 0.1, C.roofY, I.zRight], { walkable: false, solid: true, name: 'camperNose' });
  // rails along the folding stairs, derived from the stair tread colliders
  const dz = OPENINGS.entryDoor.z, inDoor = (b) => { const zc = (b.min.z + b.max.z) / 2; return zc > dz[0] && zc < dz[1]; };
  const treads = app.colliders.filter((c) => { if (c.name !== 'step' || !c.enabled) return false; const b = colliderBox(c); return b.max.y < 1.2 && b.max.z - b.min.z < 0.8 && inDoor(b); });
  const deck = app.colliders.find((c) => c.name === 'step' && !c.enabled && (colliderBox(c).max.z - colliderBox(c).min.z) > 1.5);
  if (treads.length) {
    const u = new THREE.Box3(); for (const c of treads) u.union(colliderBox(c));
    const x1 = deck ? colliderBox(deck).min.x + 0.02 : u.max.x - 0.6, on = () => treads.some((t) => t.enabled());
    for (const z of [u.min.z - 0.04, u.max.z]) app.addCollider(new THREE.Box3(V(u.min.x - 0.05, 0, z), V(x1, 2.2, z + 0.04)), { walkable: false, solid: true, enabled: on, name: 'stairRail' });
  }
}

/** Highest the camera may be at (x, z) inside the camper: clear of the ceiling, the valance across the nose and the sloping wall at the head of the bed. */
function headTopAt(x, z = 0) {
  let y = ceilingYAt(x, z) - 0.12;
  if (x > 2.50 && x < 3.00) y = Math.min(y, 3.02);                     // valance across the nose (bed.js)
  return Math.min(y, 2.5 + (3.315 - x) / 0.92 - 0.17);               // the felt slope (bed.js noseX): 11 cm square to it, more than the 7 cm near plane
}

/** The head-room maps (headspace.js): one of the camper, one of the truck, each with the ground round it and in its own axes, so that both hold when the camper stands by itself or lies somewhere. Empty until
 *  asked for, or worked out behind the loading screen by main.js. */
class Heads {
  constructor(app) {
    const I = CAMPER.interior, V = (x, y, z) => new THREE.Vector3(x, y, z), T = TRUCK;
    // walls that always stand and reach the ground keep the walker's middle 18 cm away: up to 5 cm in front of them no head can be, and nothing there needs to be marked. (Both bodies' for both maps: together they stand where they keep people out)
    const columns = (o) => app.colliders.filter((c) => c.solid && !c.walkable && !c.enabled && c.object === o && c.box.min.y < 1 && c.box.max.y > 1 && Math.min(c.box.max.x - c.box.min.x, c.box.max.z - c.box.min.z) > 0.5).map(({ box: { min, max } }) => ({ min: V(min.x - 0.05, 0, min.z - 0.05), max: V(max.x + 0.05, 0, max.z + 0.05) }));
    this.camper = new HeadSpace(app.camper, { min: V(I.xRear - 0.02, CAMPER.floorY + 0.25, -I.zRight - 0.02), max: V(CAMPER.noseTipX, CAMPER.ceilingY + 0.02, I.zRight + 0.02), below: { x: CAMPER.frontWallX, y: CAMPER.caboverUndersideY } }, app.pointInCut, { min: V(-4.2, 0.25, -2.1), max: V(3.9, 3.3, 2.1) }, columns(app.camper));
    this.truck = new HeadSpace(app.truck, { min: V(0, -9, 0), max: V(0.01, -8.99, 0.01) }, null, { min: V(-1.8, 0.25, -1.9), max: V(T.bumperFrontX ? T.bumperFrontX + 0.4 : 5.9, 2.4, 1.9) }, columns(app.truck)); this.both = [this.camper, this.truck];
  }
  get ready() { return this.both.every((h) => h.ready); }
  get movers() { return this.both.flatMap((h) => h.movers); }
  get ms() { return this.both.reduce((s, h) => s + (h.ms || 0), 0); }
  build() { for (const h of this.both) if (!h.ready) h.build(); return this; }
  async buildBeside(wait) { for (const h of this.both) if (!h.ready) await h.buildBeside(wait); return this; }
}
const headsOf = (app) => (app._heads ||= new Heads(app));
export async function headSpaceBeside(app) {
  const hs = headsOf(app); if (!hs.ready) { await hs.buildBeside(pause); console.info(`[headspace] ${hs.ms.toFixed(0)} ms beside other work, ${hs.movers.length} moving parts`); }
}
/** at once, if somebody walks in before it is there */
function prepareHeadSpace(app) {
  const hs = headsOf(app); if (!hs.ready) { hs.build(); console.info(`[headspace] ${hs.ms.toFixed(0)} ms, ${hs.movers.length} moving parts`); }
  return hs;
}

const _truckInv = new THREE.Matrix4();
/** Walker rules 6 to 8 in the walker's own (world) coordinates. `body` only outside: in the camper's narrow aisle an open drawer would lock you in. */
function headSpace(app, p, inv, inside, fresh) {
  const q = new THREE.Vector3(), hs = headsOf(app), maps = []; _truckInv.copy(app.truck.matrixWorld).invert();
  for (const [h, m, x0, x1] of [[hs.camper, inv, -7, 7], [hs.truck, _truckInv, -5, 8]]) { if (inside && h === hs.truck) continue; q.copy(p).applyMatrix4(m); if (inside || (q.x > x0 && q.x < x1 && Math.abs(q.z) < 5)) maps.push([h, m, q.x, q.y, q.z]); } if (!maps.length) return null;      // out in the forest
  prepareHeadSpace(app); for (const [h, , x, y, z] of maps) h.aim(x, y, z, fresh ? 3.6 : 1.9);
  const any = (fixed) => (x, y, z, r) => { for (const [h, m] of maps) { q.set(x, y, z).applyMatrix4(m); if (h.near(q.x, q.y, q.z, r, fixed)) return true; } return false; };
  const H = { near: any(false), nearFixed: any(true), clear: (x, y, z, r, lo, hi) => HeadSpace.prototype.clear.call(H, x, y, z, r, lo, hi) };
  if (!inside) H.body = (x, y0, y1, z, r) => maps.some(([h, m]) => { q.set(x, y0, z).applyMatrix4(m); return h.body(q.x, q.y, q.y + y1 - y0, q.z, r); }); return H;
}

export function walk(app, dt) {
  const w = app.walk, cam = app.camera;
  const look = new THREE.Euler(w.pitch, w.yaw, 0, 'YXZ');
  cam.quaternion.setFromEuler(look);
  if (app.mode !== 'walk') return;
  const k = w.keys;
  const run = k.ShiftLeft || k.ShiftRight ? 6.0 : 3.0; // m/s (walk 3, run 6)
  const fwd = new THREE.Vector3(-Math.sin(w.yaw), 0, -Math.cos(w.yaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const move = new THREE.Vector3();
  if (k.KeyW || k.ArrowUp) move.add(fwd);
  if (k.KeyS || k.ArrowDown) move.sub(fwd);
  if (k.KeyD || k.ArrowRight) move.add(right);
  if (k.KeyA || k.ArrowLeft) move.sub(right);
  if (move.lengthSq() > 0) move.normalize();
  if (w.joy) { // on-screen joystick (touch): analog, full deflection = walking pace, pushed past the rim = run
    move.addScaledVector(fwd, -w.joy.y).addScaledVector(right, w.joy.x);
    if (move.length() > 1) move.normalize();
  }
  move.multiplyScalar((w.joy?.run ? 6.0 : run) * dt);

  addWalkAids(app);
  if ((w.eyeNow ?? w.eye) < 1.2) move.multiplyScalar(0.45);            // crouching, or crawling on the cabover mattress
  const I = CAMPER.interior, C = CAMPER, inv = _rigInv.copy(app.camper.matrixWorld).invert(), local = (x, y, z) => _rigP.set(x, y, z).applyMatrix4(inv);
  const inCabin = (x, z) => { const p = local(x, 0, z); return p.x > I.xRear && p.x < I.xFront && Math.abs(p.z) < I.zRight; }, cabinNow = inCabin(cam.position.x, cam.position.z);
  const boxes = [];
  for (const c of app.colliders) {
    if (cabinNow && /^truck\.|Ext$/.test(c.name)) continue;            // the truck bed and basement shell are under the cabin floor
    if ((!c.solid && !c.walkable) || (c.enabled && !c.enabled())) continue;
    const b = colliderBox(c); boxes.push({ min: b.min, max: b.max, walkable: c.walkable, solid: c.solid, climb: c.climb });
  }
  const s = stepWalker({ x: cam.position.x, y: w.feet ?? cam.position.y - w.eye, z: cam.position.z, vy: w.vy, eyeNow: w.eyeNow, lag: w.lag, aside: w.aside, turn: w.turn, trail: w.trail }, move.x, move.z, {
    boxes, fresh: w.fresh, head: headSpace(app, cam.position, inv, cabinNow || w.feet > C.wingFloorY, w.fresh),
    floorAt: (x, z) => (inCabin(x, z) ? C.floorY : app.drive?.on ? app.drive.floor(x, w.feet ?? 0, z) : 0),
    topAt: (x, z) => { const p = local(x, 0, z); return p.x > I.xRear && p.x < C.noseTipX && Math.abs(p.z) < I.zRight && w.feet > C.floorY - 0.1 ? headTopAt(p.x, p.z) : Infinity; },
    // headroom: kneel under the cabover ceiling; crouching goes lower everywhere, on the bed down to lying flat
    eyeAt: (x, z, y) => { const p = local(x, y, z), up = p.x > I.xRear && p.x < C.noseTipX && Math.abs(p.z) < I.zRight && y > C.floorY - 0.1 ? THREE.MathUtils.clamp(headTopAt(p.x, p.z) - y, WALK.low, w.eye) : w.eye; return w.crouch ? Math.max(WALK.low, Math.min(WALK.crouch, up * 0.6)) : up; },
  }, dt, k.Space);
  w.fresh = false; w.aside = s.aside; w.turn = s.turn; w.feet = s.y; w.vy = s.vy; w.eyeNow = s.eyeNow; w.lag = s.lag;
  cam.position.set(s.x, s.y + s.eyeNow - s.lag, s.z);
}
