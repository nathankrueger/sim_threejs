// Getting in and out of the truck on foot (key F, the button on phones): which door is near, its opening and shutting, and which seat you are in. Called by app.js; ui/touch.js asks for the door.
import { TRUCK, VIEWS } from '../layout.js';
import { activate, flash, getInteractable } from './interact.js';

/** in which of the truck's front seats is this eye? 'driver', 'passenger', or null: the view from the camper's bed is a seat too. However you came there: on foot, by a view's button, by loading the page again */
export const truckSeatAt = (p) => ['driver', 'passenger'].find((who) => { const [x, y, z] = VIEWS[`${who}Seat`].pos; return Math.hypot(p.x - x, p.y - y, p.z - z) < 0.4; }) ?? null;

function truckDoors() {
  const T = TRUCK, zf = T.bodyHalfWidthFront + 0.05;
  const fx = (T.frontDoorX + T.bPillarX) / 2, rx = (T.bPillarX + T.rearDoorX) / 2;
  return [
    { seat: 'driver', door: 'truck.door.fl', x: fx, z: -zf }, { seat: 'passenger', door: 'truck.door.fr', x: fx, z: zf },
    { seat: 'driver', door: 'truck.door.rl', x: rx, z: -zf }, { seat: 'passenger', door: 'truck.door.rr', x: rx, z: zf },
  ];
}
/** the door you could get in by from where you stand, or null: { seat, door, x, z } */
export function nearestTruckDoor(app, maxDist = 1.8) {
  const p = app.truck.worldToLocal(app.camera.position.clone());      // it may have rolled on since you got out
  if (app.zoneOf?.(app.camera.position) === 1 || (app.walk.feet ?? 0) > 0.9) return null;      // in the camper: its bed lies right above the truck's doors (user)
  let best = null, bd = maxDist;
  for (const d of truckDoors()) { const dist = Math.hypot(p.x - d.x, p.z - d.z); if (dist < bd) { bd = dist; best = d; } }
  return best;
}
/** opens a shut door, and shuts it behind you */
function openAndShut(id) {
  const e = getInteractable(id);
  if (!e) return;
  const st = String(e.state?.() || '').toLowerCase();
  if (st.startsWith('closed')) { activate(id); setTimeout(() => { if (String(e.state?.() || '').toLowerCase().startsWith('open')) activate(id); }, 1400); }
}
/** F: walk up to a truck door and get in; F again to get out on that side. */
export function toggleTruckSeat(app) {
  if (app.mode === 'seat' && app._seat) {
    const side = app._seat === 'passenger' ? 1 : -1;
    openAndShut(side > 0 ? 'truck.door.fr' : 'truck.door.fl');
    const x = TRUCK.bPillarX - 0.1;                                            // clear of the door, which shuts behind you: it reaches back almost to the post
    const pos = [x, app.walk.eye, side * (TRUCK.bodyHalfWidthFront + 0.75)];
    app.setMode('walk', { pos, target: [x - 3, 1.4, pos[2] + side * 0.5] });
    app.walk.feet = 0;
    return;
  }
  if (app.mode !== 'walk') { flash('Press 🚶 Walk (V) first, then walk up to a truck door and press F.'); return; }
  const d = nearestTruckDoor(app);
  if (!d) { flash('Walk up to one of the truck doors, then press F to get in.'); return; }
  openAndShut(d.door);
  const v = VIEWS[d.seat === 'driver' ? 'driverSeat' : 'passengerSeat'];
  setTimeout(() => { if (app.mode === 'walk') app.setMode('seat', { pos: v.pos, target: v.target }); }, 350);      // (not if you have gone to another view meanwhile)
}
