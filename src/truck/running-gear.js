// What moves under the truck: both axles, the wheels on them, the springs, shocks, shafts and steering links between axle and frame. The parts themselves are built in underbody.js and wheels.js, in the
// rig's own coordinates, each into the group here that carries it; pose() puts all of them where the physics (drive/vehicle.js) says the axles are. At rest everything stands as it was built.
//   runningGear(truck)                                   makes the two axles' groups
//   gear.link(parent, name, from, to)                    a group that turns about `from` so that what was at `to` stays on a point that moves
//   gear.pose({ lift: [front, rear], tilt, steer, spin: [FL, FR, RL, RR], shaft })      metres, radians
import * as THREE from 'three';
import { D } from './dims.js';

const V = (p) => new THREE.Vector3(...p), KING = 0.80;                         // how far out the front wheels' steering axis stands (guess)
/** a group whose contents are written in the coordinates of its parent, but that turns about `at` */
export function pivot(parent, at, name) { const turn = new THREE.Group(), inner = new THREE.Group(); turn.name = name; turn.position.set(...at); inner.position.set(-at[0], -at[1], -at[2]); inner.name = name + 'Parts'; turn.add(inner); parent.add(turn); return { turn, inner, at: V(at) }; }

export function runningGear(root) {
  const g = new THREE.Group(); g.name = 'wheels'; root.add(g); const FX = D.frontAxleX, WY = D.wheelY, moving = [], links = [], squeezed = [], halves = [], spins = [];
  const front = pivot(g, [FX, WY, 0], 'frontAxle'), rear = pivot(g, [0, WY, 0], 'rearAxle'), knuckles = [1, -1].map((s) => pivot(front.inner, [FX, WY, s * KING], s > 0 ? 'steerRight' : 'steerLeft')), tieRod = new THREE.Group(); tieRod.name = 'tieRodAxle'; front.inner.add(tieRod);
  moving.push(front.turn, rear.turn, tieRod, ...knuckles.map((k) => k.turn));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), last = { key: '' };
  /** where a point of an axle is now, for how far it has come up and tilted */
  const carried = (p, axle, s, out) => { const t = s.tilt[axle], up = s.lift[axle]; out.set(p.x, WY + up + (p.y - WY) * Math.cos(t) - p.z * Math.sin(t), (p.y - WY) * Math.sin(t) + p.z * Math.cos(t)); return out; };
  const gear = {
    group: g, front: front.inner, rear: rear.inner, knuckles, tieRod, moving, wheels: [],
    /** side: +1, or −1 when `parent` is a mirrored group (z turned round), to which `from` and `to` belong as well. axleEnd: which end rides on the axle ('from', 'to' or both) */
    link(parent, name, from, to, axle, { side = 1, ends = 'to', spin = false } = {}) { const p = pivot(parent, from, name); moving.push(p.turn); links.push({ ...p, to: V(to), rest: V(to).sub(p.at).normalize(), axle, side, ends, spin, home: p.turn.position.clone() }); return p.inner; },
    /** a coil: its upper end stays, its length follows the axle at z */
    coil(parent, name, top, foot, z, axle, side) { const p = pivot(parent, [0, top, 0], name); moving.push(p.turn); squeezed.push({ ...p, length: top - foot, z, axle, side }); return p.inner; },
    /** one half of a leaf spring, hinged at its eye; its inner end rides with the axle */
    leaf(parent, name, eye, z, axle, side) { const p = pivot(parent, eye, name); moving.push(p.turn); halves.push({ ...p, reach: -eye[0], z, axle, side }); return p.inner; },
    /** wheel: 0 front left … 3 rear right; dir: +1 if its outer face looks to the passenger's side */
    wheel(spin, wheel, dir) { moving.push(spin); spins.push({ spin, wheel, dir }); },
    pose(s) {
      const key = `${s.lift[0].toFixed(5)} ${s.lift[1].toFixed(5)} ${s.tilt[0].toFixed(5)} ${s.tilt[1].toFixed(5)} ${s.steer.toFixed(5)}`;
      for (const w of spins) { const r = -w.dir * s.spin[w.wheel]; if (Math.abs(r - w.spin.rotation.z) > 1e-5) w.spin.rotation.z = r; }
      if (key === last.key && !s.turning) return false; last.key = key;
      for (const [k, x] of [[0, front], [1, rear]]) { x.turn.position.y = WY + s.lift[k]; x.turn.rotation.x = s.tilt[k]; }
      const L = FX, tn = Math.tan(s.steer); knuckles.forEach((k, i) => { const z = i ? -KING : KING; k.turn.rotation.y = -Math.atan(tn / (1 - z / L * tn)); }); tieRod.position.z = -0.175 * Math.sin(s.steer);
      for (const l of links) {
        a.copy(l.at); b.copy(l.to); if (l.ends !== 'to') { a.z *= l.side; carried(a, l.axle, s, a); a.z *= l.side; } if (l.ends !== 'from') { b.z *= l.side; carried(b, l.axle, s, b); b.z *= l.side; } if (l.spin === 'tie') b.z += tieRod.position.z;
        l.turn.position.copy(a); l.turn.quaternion.setFromUnitVectors(l.rest, b.sub(a).normalize()); if (l.spin === true) l.turn.quaternion.multiply(q.setFromAxisAngle(l.rest, s.shaft || 0));
      }
      for (const c of squeezed) c.turn.scale.y = Math.max(0.3, (c.length - s.lift[c.axle] + c.z * c.side * Math.sin(s.tilt[c.axle])) / c.length);
      for (const h of halves) h.turn.rotation.z = Math.atan((s.lift[h.axle] - h.z * h.side * Math.sin(s.tilt[h.axle])) / h.reach);
      return true;
    },
  };
  return gear;
}
