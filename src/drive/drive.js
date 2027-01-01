// Driving, as far as the page is concerned: takes what hands and feet do (keys, fingers, gamepad, the cab's own switches), lets the physics (vehicle.js) work it out, and puts truck, axles, wheels, steering
// wheel, pedals and camera where they belong. The rig itself stands still on the screen's side and the world goes by (world/world.js): so all that was worked out for a standing rig, its light, its rooms, its
// batches, stays as it is.
//   installDrive(app) → app.drive           main.js, when the rig stands. Costs nothing until the engine runs, the camper is taken off or somebody sets off
//   .setOff()                               the button: closes what is open, seats you, loads the world, starts the engine      .goHome()   back to the clearing in the woods
//   .mayShift(gear) → true or a reason      asked by the shifter (truck/controls.js)
//   .look(dt)                               every frame after the camera has moved (app.js): the view from behind, the head in the seat, and the world's place
import * as THREE from 'three';
import { noiseLoop, playSfx, resumeAudio } from '../core/audio.js';
import { activate, flash, getInteractable } from '../core/interact.js';
import { typing } from '../core/input.js';
import { armBend } from '../core/precompile.js';
import { CAMPER, TRUCK, VIEWS } from '../layout.js';
import { MODES } from '../truck/cabin-state.js';
import { Autopilot } from './autopilot.js';
import { installDamage } from './damage.js';
import { installLoading } from './loading.js';
import { Trail } from './world/trail.js';
import { AXLE, MPH, RPM, STEER } from './spec.js';
import { Timber } from './felling.js';
import { Vehicle } from './vehicle.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), M = () => new THREE.Matrix4(), I = M(), Y = new THREE.Vector3(0, 1, 0), FAR = 11.5;
const camp = (x, z, o) => { o.h = 0; o.nx = 0; o.ny = 1; o.nz = 0; o.mu = 0.62; o.rough = 0.004; o.roll = 0.03; o.soft = 0; o.kind = 'grass'; return o; };      // the clearing in the photographed forest: flat

export function installDrive(app) {
  const T = app.parts?.truck; if (!T?.parts?.wheels?.pose) return null; const gear = T.parts.wheels, cabin = T.parts.interior, wheel = cabin.wheelPivot; wheel.rotation.order = 'ZYX';
  const stays = new URLSearchParams(location.search).has('noroad');      // tests of the standing rig: shifting out of P does not load the road (tests/rig.mjs)
  const inp = { throttle: 0, brake: 0, steer: 0, gear: 'P', drive: '2H', park: false, locker: false, traction: true, exhaustBrake: true, mode: 'Normal', manual: 0 };
  const hands = { gas: 0, brake: 0, steer: 0, touch: null };
  const D = { on: false, live: false, world: null, vehicle: new Vehicle(camp), input: inp, hands, auto: null, anchor: M(), view: 'seat', busy: false, onChange: null, get power() { return D.vehicle.power; }, get mph() { return D.vehicle.speed / MPH; } };
  app.drive = D; const v = D.vehicle, truck = app.truck, camper = app.camper, pose = M(), back = M(), local = M(), p3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), s1 = new THREE.Vector3();
  v.place(0, 0, 0); v.asleep = true;

  // ------------------------------------------------------------------ what hands and feet want
  const engaged = () => D.on && (app.mode === 'seat' || app.mode === 'chase');
  const pad = () => { for (const g of navigator.getGamepads?.() || []) if (g?.connected && g.axes.length >= 2) return g; return null; };
  const wish = (dt) => {
    const k = app.walk.keys, sit = engaged(), to = (now, want, up, down = up) => now + clamp(want - now, -down * dt, up * dt), g = sit ? pad() : null, t = hands.touch, cab = app.devices.cab;
    let gas = sit && (k.KeyW || k.ArrowUp) ? (k.ShiftLeft || k.ShiftRight ? 1 : 0.72) : 0, brake = sit && (k.KeyS || k.ArrowDown) ? 0.55 : 0, turn = sit ? (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) : 0, straight = null; if (sit && k.Space) brake = 1;
    if (g) { const dead = (a) => (Math.abs(a) < 0.08 ? 0 : (a - Math.sign(a) * 0.08) / 0.92); gas = Math.max(gas, g.buttons[7]?.value || 0); brake = Math.max(brake, g.buttons[6]?.value || 0); const a = dead(g.axes[0]); if (a) straight = Math.sign(a) * Math.abs(a) ** 1.6; }
    if (t && sit) { gas = Math.max(gas, t.gas); brake = Math.max(brake, t.brake); if (t.held) straight = Math.sign(t.steer) * Math.abs(t.steer) ** 1.5; }
    // nobody turns the wheel to its stop at 60: how far a key goes depends on how fast one drives. A tap is a gentle bend; held down it asks for two thirds of a g, which is more than this tall rig can take
    const s = Math.abs(v.speed), most = Math.min(1, Math.atan(AXLE.front.x * 6.4 / Math.max(s * s, 1)) / STEER.most), want = straight !== null ? straight * Math.min(1, most * 1.25) : turn * most, slow = turn || straight !== null ? 0.30 + Math.min(0.42, s * 0.022) : 0.16;
    hands.gas = to(hands.gas, gas, gas > 0.8 ? 3 : 1.5, 5); hands.brake = to(hands.brake, brake, brake > 0.9 ? 6 : 1.7, 5); hands.steer += (want - hands.steer) * (1 - Math.exp(-dt / slow)); if (Math.abs(hands.steer) < 1e-4 && !want) hands.steer = 0;
    if (D.auto) { const a = D.auto.drive(v, dt); if (gas > 0.05 || brake > 0.05 || turn || straight !== null) { D.auto = null; tell(); } else if (inp.gear !== 'D') { hands.gas = 0; hands.brake = 1; if (!(D.asked > app.time)) { D.asked = app.time + 1; const L = D.unready(); if (!L.length && app.devices.truck.isRunning()) shift('D'); else if (L.length && !D.told) { D.told = true; flash(`Off we go as soon as this is in: ${L.slice(0, 3).join(', ')}.`, 5); } } } /* an awning is still on its way in: wait for it */ else { hands.gas = a.gas; hands.brake = a.brake; hands.steer = a.steer; } }
    inp.brake = hands.brake; inp.steer = hands.steer; const E = T.controls.engine; inp.gear = E.gear; if (sit) app.devices.truck.setThrottle(inp.gear === 'P' || inp.gear === 'N' ? hands.gas : hands.gas); inp.throttle = E.throttle; inp.exhaustBrake = E.ebEnabled; if (cab) { inp.drive = cab.drive; inp.locker = cab.locker; inp.traction = cab.traction; inp.park = cab.parkBrake; inp.mode = MODES[cab.mode]; }
  };

  // ------------------------------------------------------------------ setting off
  const tell = () => D.onChange?.(D), wait = (ms) => new Promise((r) => setTimeout(r, ms)), state = (id) => String(getInteractable(id)?.state?.() ?? '');
  const STOW = [['door.entry', /^Open/], ['door.screen', /^Open/], ['bumper.thirdStep', /^Down/], ['rear.grabHandle', /^Out/], ['awning.side', /^(?!In)/], ['awning.rear', /^(?!In)/], ['power.shore', /^Plugged/], ['underStairs.tray', /^Out/], ['propane.tray', /^Out/], ...['propane', 'battery', 'fridgeAccess', 'generator', 'plumbing', 'waterHeater', 'shower', 'underStairs'].map((h) => ['hatch.' + h, /^Open/]), ['truck.hood', /^Open/], ['truck.fuelDoor', /^Open/], ...['fl', 'fr', 'rl', 'rr'].map((d) => ['truck.door.' + d, /^Open/]), ...['kitchen', 'dinetteExit', 'caboverRight', 'caboverLeft'].map((w) => ['window.' + w, /^(?!Closed)/])];
  /** what still stands open or out: their names */
  D.unready = () => D.wreck?.any ? [] : STOW.filter(([id, open]) => getInteractable(id) && open.test(state(id))).map(([id]) => getInteractable(id).label).concat(app.devices.honda?.away() ? ['Honda generator'] : []);
  /** closes up; what was open is remembered, for Leave (campAgain) */
  D.stow = () => { const honda = app.devices.honda, out = honda?.away(); if (out) { app.devices.shoreCord?.unplugged(); honda.in(); } for (const [id, open] of STOW) if (out && (id === 'hatch.generator' || id === 'power.shore')) continue; else if (getInteractable(id) && open.test(state(id))) { activate(id); if (!D.on) D.camp.push([id, open]); } };
  // Leave: the camp as one left it, steps down and hatches open
  D.camp = []; const campAgain = () => { for (const [id, open] of D.camp.splice(0).reverse()) if (getInteractable(id) && !open.test(state(id))) activate(id); };
  const pedestal = app.root.getObjectByName('sitePedestal');
  /** the world takes the place of the photographed clearing, the truck stands on a lay-by. site: its number */
  D.enter = async (site = 0) => {
    if (D.on || D.busy) return; app._stood = null; if (!v.camper.tied || !D.tie.tight) D.together(); D.busy = true; tell();
    try {
      D.say?.('Loading the road'); for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r)); const armed = armBend(app);      // the card first: both take a few seconds, side by side
      if (!D.world) { const { openWorld } = await import('./world/world.js'); D.world = await openWorld(app, (t) => D.say?.(t)); await D.world.lit; }
      const W = D.world, C = W.sites[site], x = C.x + C.n[0] * (C.from + 5.0), z = C.z + C.n[1] * (C.from + 5.0); D.say?.('Loading the land'); for (let i = 0; i < 2000 && (W.stream(x, z) > 0 || i < 5); i++) await wait(16);
      D.say?.('Getting the truck ready (only the first time)'); await armed; D.say?.('Loading the road'); v.ground = W.ground; v.place(x, z, Math.atan2(C.t[1], C.t[0])); D.settle(); if (pedestal) pedestal.visible = false; W.show(true); D.on = D.live = true; D.anchor.copy(where()); D.wreck.ready(); D.jumped(); D.siteAnchor.copy(D.anchor); for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r)); D.say?.('');      // the first pictures of the road take the chip a second or two: the card stays until they are there
    } catch (e) { console.error('[drive]', e); flash('The road could not be loaded. Is the server still there?', 8); D.say?.(''); } finally { D.busy = false; tell(); }
  };
  D.settle = () => { const was = inp.gear; for (let i = 0; i < 150; i++) v.step(1 / 60, { ...inp, gear: 'P', throttle: 0 }); inp.gear = was; };
  D.goHome = () => { if (!D.on) return; app.devices.shoreCord?.unplugged(); app.devices.honda?.home(); D.wreck.repair(); D.together(); D.auto = null; app._stood = null;      // a place on the road's slope lies under the clearing's floor: the walker put back there fell for ever (owner, 2026-12-31)
    T.controls.engine.gear = 'P'; D.world.show(false); D.on = false; wood.clear(); D.world.forest.heal(); v.ground = camp; v.place(0, 0, 0); v.wheels.angle.fill(0); v.asleep = true; if (pedestal) pedestal.visible = true; for (const f of [truck, camper]) { f.position.set(0, 0, 0); f.quaternion.identity(); f.updateMatrix(); } D.anchor.identity(); app.framesMoved(); pushOut(); app.setView('exterior'); campAgain(); tell(); };
  D.setOff = async (site = 0) => {
    resumeAudio(); const open = D.unready(); if (open.length) { D.stow(); flash(`Closing up first: ${open.slice(0, 4).join(', ')}${open.length > 4 ? ` and ${open.length - 4} more` : ''}.`, 5); }
    app.setView('driverSeat'); await D.enter(site); if (!D.on) return; const t = app.devices.truck; if (!t.isRunning()) t.start(); flash(app.isTouch ? 'Hold the brake, tap D, then the gas. The strip on the left steers.' : 'Step on the brake (S), shift to D (key 4), then W to go. C changes the view.' + (app.isNight ? ' U: high beams.' : ''), 8);
  };
  // trees that are run into: they hold, sway, snap, go over (felling.js)
  const wood = D.wood = new Timber({ around: (x, z, r, fn) => D.world.forest.around(x, z, r, fn), ground: (x, z, o) => D.world.ground(x, z, o), take: (tile, i) => D.world.forest.take(tile, i) });
  v.solid = (F, Q) => { if (!D.on) return; wood.solid(v, F, Q); const L = D.wreck?.load; if (L) for (let i = 0; i < 3; i++) { F[i] += L[i]; Q[i] += L[i + 3]; } }; v.onScrape = (p, vn, deep, n) => { if (D.on) D.wreck?.scrape(p, vn, deep, n); };
  wood.onBump = (b) => { // what one hears and sees of it
    const k = Math.min(1, b.speed / 14), t = b.tree, big = Math.min(1, t.r / 0.15), at = truck; if (b.down) { playSfx(b.slow ? 'creak' : 'crack', at, { zone: 'any', volume: 0.5 + 0.9 * big }); const W = D.trail, n = b.slow ? 5 : 12; if (W) for (let i = 0; i < n; i++) W.puff(t.x + (Math.random() - 0.5) * 2, t.y + 0.4 + Math.random() * (b.slow ? 1 : 4), t.z + (Math.random() - 0.5) * 2, v.v[0] * 0.3 + (Math.random() - 0.5) * 3, 0.6 + Math.random(), v.v[2] * 0.3 + (Math.random() - 0.5) * 3, 0.3, 0.16, 1.8 + Math.random() * 2); }
    if (!(D.hush > app.time) && b.speed > 0.6 && b.force > 2500) { D.hush = app.time + 0.18; playSfx(b.force > 6e4 && b.speed > 2 ? 'crash' : 'thunk', at, { zone: 'any', volume: (0.35 + 1.5 * k) * (0.4 + 0.6 * big) }); } if (b.speed > 3 && !b.log && t.cap > 4e4) D.auto = null; D.wreck.bump(b);
  };
  D.reset = () => { // back onto the road where one is, upright, and whole
    const W = D.world; if (!D.on) return; D.wreck.repair(); const q = W.roads.near(v.p[0], v.p[2], {}); let r = q.r, i = q.i; if (!r) { let b = 1e18; for (const c of W.roads.list) for (let k = 0; k < c.n; k += 4) { const d = (c.p[k * 5] - v.p[0]) ** 2 + (c.p[k * 5 + 1] - v.p[2]) ** 2; if (d < b) { b = d; r = c; i = k; } } }
    i = clamp(i, 3, r.n - 6); const a = i * 5, dx = r.p[a + 5] - r.p[a], dz = r.p[a + 6] - r.p[a + 1], l = Math.hypot(dx, dz), f = (dx * v.R[0] + dz * v.R[6]) >= 0 ? 1 : -1, o = r.half * 0.45 * f; v.place(r.p[a] - dz / l * o, r.p[a + 1] + dx / l * o, Math.atan2(dz * f, dx * f)); wood.clearAt(v.p[0] + v.R[0] * 1.7, v.p[2] + v.R[6] * 1.7, 5.0); hands.steer = 0; D.auto = null; D.jumped(); tell();
  };
  const where = () => { const R = v.R, p = v.p; return pose.set(R[0], R[1], R[2], p[0], R[3], R[4], R[5], p[1], R[6], R[7], R[8], p[2], 0, 0, 0, 1); };
  D.mayShift = (g) => {
    if (g === 'P' || g === 'N') return Math.abs(v.speed) > 1.2 && g === 'P' ? 'Stop first, then shift to P.' : true; if (!D.on) { if (stays) return true; if (!D.busy) D.setOff(); return 'The truck stands in the woods: the road is being loaded.'; }
    if (Math.abs(v.speed) > 1.2 && (g === 'R') !== (inp.gear === 'R')) return 'Stop first.'; return D.hold?.(g) ?? true;
  };

  // ------------------------------------------------------------------ poses
  const near = (m) => { const a = m.elements, b = I.elements; for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > (i > 11 ? 4e-4 : 1.5e-4)) return false; return true; };
  const put = (o, m) => { if (near(m)) { if (o.position.lengthSq() || o.quaternion.w !== 1) { o.position.set(0, 0, 0); o.quaternion.identity(); return true; } return false; } m.decompose(p3, q4, s1); if (o.position.distanceToSquared(p3) < 1e-10 && Math.abs(o.quaternion.dot(q4)) > 1 - 1e-12) return false; o.position.copy(p3); o.quaternion.copy(q4); return true; };
  const angles = [0, 0, 0, 0], axles = { lift: [0, 0], tilt: [0, 0], steer: 0, spin: angles, shaft: 0 };
  const pushOut = () => {
    for (const k of [0, 1]) { axles.lift[k] = Math.abs(v.axles[k].lift) < 2e-4 ? 0 : v.axles[k].lift; axles.tilt[k] = Math.abs(v.axles[k].tilt) < 1e-4 ? 0 : v.axles[k].tilt; } axles.steer = Math.abs(v.steer) < 1e-4 ? 0 : v.steer; for (let k = 0; k < 4; k++) angles[k] = v.wheels.angle[k]; axles.shaft = -(angles[2] + angles[3]) / 2 * 3.55; axles.turning = Math.abs(v.speed) > 0.01; gear.pose(axles);
    const hand = axles.steer * STEER.ratio; if (Math.abs(wheel.rotation.x - hand) > 1e-4) wheel.rotation.x = hand; const b = cabin.brakePedal, foot = -0.40 - (D.live ? inp.brake * 0.16 : 0); if (b && Math.abs(b.rotation.z - foot) > 1e-4) b.rotation.z = foot;
  };
  const o = {};
  D.jumped = () => { still = 0; D.free = true; D.trail?.lift(); };      // stood somewhere else at once: the world has to follow even if it is parked
  let still = 0, sway = new THREE.Vector3(), roar = null, wind = null;
  app.onUpdate((dt) => {
    const E = T.controls.engine, running = E.state === 'running'; D.live = D.on || running || v.power.w > 1 || !v.asleep || !v.camper.tied; if (!D.live) return; D.stirred = !v.asleep;
    wish(dt); if (running !== v.power.running) { if (running) v.power.start(520 * RPM); else v.power.stop(); } if (!running && E.state !== 'stopping') v.power.w = E.state === 'cranking' ? E.rpm * RPM : 0;
    if (D.on) { D.world.stream(v.p[0], v.p[2]); v.air = 1.225 * Math.exp(-v.p[1] / 8500); }
    // land that has not arrived yet: everything stands still for that moment, instead of the truck running into the coarse hills that stand there until then
    const lost = D.on && ![0, 25, 70].every((m) => D.world.ready(v.p[0] + v.v[0] / Math.max(1, Math.abs(v.speed)) * m, v.p[2] + v.v[2] / Math.max(1, Math.abs(v.speed)) * m)); if (lost !== !!D.waiting) { D.waiting = lost; D.note?.(lost ? 'Waiting for the land ahead…' : ''); if (!lost && Math.abs(v.p[1] - D.world.ground(v.p[0], v.p[2], o).h) > 0.8) { v.place(v.p[0], v.p[2], v.heading); D.jumped(); } }      // stood on the coarse land until now
    if (D.on) wood.gather(v); if (!lost) { v.step(dt, inp); if (D.on) wood.step(dt, v); }
    // the ground moves while one drives; once the truck is parked the ground stands still and the truck moves on its springs, so that one can get out and walk round it
    still = inp.gear === 'P' && Math.abs(v.speed) < 0.03 ? still + dt : 0;
    // What stands still on the screen's side? At the wheel and behind the truck the rig itself, inside it the part one is in; in the view from all round and on foot a level place: up is up there, whatever the
    // truck does. (It was the truck's own up for the walker too: beside one that lay on its side he stood in the sky; owner, 2026-12-31)
    if (D.on) { const kind = app.mode === 'orbit' ? 'level' : app.mode !== 'walk' ? 'rig' : aboard() || 'foot';
      if (kind === 'foot' && D.kind !== 'foot') { D.auto = null; if (inp.gear !== 'P' || Math.abs(v.speed) > 0.3) flash(`It is still in ${inp.gear}: it rolls on without you. F at a door gets you back in.`, 6); }
      if (kind !== D.kind || (still < 0.7 && kind !== 'foot')) { const next = target(kind); if (app.mode === 'walk' && D.kind && kind !== D.kind) carryOver(next, kind); D.kind = kind; D.free = true; D.anchor.copy(next); } else if (D.free) { D.free = false; D.parked(); } D.foot = kind === 'foot'; }
    else { D.anchor.identity(); D.kind = null; D.foot = false; }
    local.multiplyMatrices(back.copy(D.anchor).invert(), where()); const moved = put(truck, local); let also = false; if (v.camper.tied) also = put(camper, local); else if (!D.wreck.camper) also = D.loose?.(dt, back) ?? false; pushOut(); if (D.on && (D.wreck.any || wood.list.length)) { truck.updateMatrixWorld(); camper.updateMatrixWorld(); if (D.wreck.step(dt, back)) also = true; } if (moved || also) { truck.updateMatrixWorld(); camper.updateMatrixWorld(); app.framesMoved(); app._shadowDirty = true; }
    // tyres and wind
    if (D.on) { const s = Math.abs(v.speed), t = v.tyres, slide = t.reduce((m, q) => Math.max(m, q.on && q.over > 1.1 ? Math.min(1, Math.abs(q.slide) / 4) : 0), 0), loose = t[3].rough > 0.004; roar ||= noiseLoop({ type: 'brown', filters: [{ type: 'lowpass', frequency: 620 }], gain: 0.55, object: truck, zone: 'any', refDistance: 5 }); wind ||= noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 900, Q: 0.4 }], gain: 0.30, object: truck, zone: 'any', refDistance: 6 }); roar.setLevel(Math.min(1, s / 26) ** 1.2 * (loose ? 1 : 0.55) + slide * 0.5, 0.12); wind.setLevel(Math.min(1, s / 34) ** 2, 0.2); const d = D.world.sunAt(v.p[0] + v.R[0] * 1.5, v.p[1] + 2, v.p[2] + v.R[6] * 1.5); D.shade = (D.shade ?? 1) + (d - (D.shade ?? 1)) * Math.min(1, dt * 7); if (D.world.day) { const q = Math.round(3.0 * D.shade * 100) / 100; if (app.sun.intensity !== q) app.sun.intensity = q; } }
  });

  /** is the eye inside cab or camper? (each in its own axes: they may have rolled away) */
  const inside = new THREE.Vector3(), upright = (f) => s1.set(0, 1, 0).transformDirection(f.matrixWorld).transformDirection(D.anchor).y > 0.80, aboard = () => { const T = TRUCK, I = CAMPER.interior; if (upright(truck)) {      // (what lies on its side is no room to walk about in)
      inside.copy(app.camera.position).applyMatrix4(back.copy(truck.matrixWorld).invert()); if (inside.x > T.cabBackX && inside.x < T.windshieldBase.x && Math.abs(inside.z) < T.bodyHalfWidthFront && inside.y > T.rideHeight.cabFloor && inside.y < T.roofY) return 'rig'; } if (!upright(camper)) return null;
    inside.copy(app.camera.position).applyMatrix4(back.copy(camper.matrixWorld).invert()); return inside.x > I.xRear && inside.x < CAMPER.noseTipX && Math.abs(inside.z) < CAMPER.halfWidth && inside.y > CAMPER.floorY && inside.y < CAMPER.roofY ? 'camper' : null; };
  /** the nearest place by the truck where neither it, nor the camper, nor a trunk is: c in the axes of `level` */
  const beside = (c, level) => {
    const m = M(), q = new THREE.Vector3(), inBox = (f, x0, x1, w, y1) => { m.copy(f.matrixWorld).premultiply(D.anchor).invert(); for (const h of [0.3, 1.0, 1.7]) { q.set(at.x, o.h + h, at.z).applyMatrix4(m); if (q.x > x0 - 0.6 && q.x < x1 + 0.6 && Math.abs(q.z) < w + 0.6 && q.y > -0.5 && q.y < y1 + 0.5) return true; } return false; }; const want = c.clone(); let best = null;
    for (let r = 0; r <= 9; r += 0.6) for (let k = 0; k < (r ? 16 : 1); k++) { const a = k / 16 * Math.PI * 2, x = want.x + Math.cos(a) * r, z = want.z + Math.sin(a) * r; at.set(x, 0, z).applyMatrix4(level); D.world.ground(at.x, at.z, o); if (inBox(truck, -1.35, 5.5, 1.1, 2.1) || inBox(camper, -2.3, 3.5, 1.3, 3.5)) continue; let free = true; D.world.forest.around(at.x, at.z, 1.0, (a1, b1, c1, sc) => { if (sc) free = false; }); if (free) { best = [x, z]; r = 99; break; } }
    if (best) { c.x = best[0]; c.z = best[1]; }
  };
  const lvl = M(); const target = (kind) => (kind === 'rig' ? where() : kind === 'camper' ? lvl.multiplyMatrices(D.anchor, camper.matrixWorld) : lvl.makeRotationY(-v.heading).setPosition(v.p[0], v.p[1], v.p[2]));
  /** a walker goes from one of these into another: he stays where he is and looks the same way. Out of a truck that lies over he steps onto the ground beside it */
  const carryOver = (next, kind) => {
    const m = M().copy(next).invert().multiply(D.anchor), w = app.walk, c = app.camera.position, f = s1.set(-Math.sin(w.yaw), 0, -Math.cos(w.yaw)).transformDirection(m); w.yaw = Math.atan2(-f.x, -f.z); const tall = w.eyeNow ?? w.eye; c.applyMatrix4(m); w.vy = 0; w.lag = 0;
    if (kind === 'foot') { if (v.R[4] < 0.85 || D.wreck.any) beside(c, next); at.set(c.x, 0, c.z).applyMatrix4(next); D.world.ground(at.x, at.z, o); w.feet = o.h - next.elements[13]; c.y = w.feet + tall; } else w.feet = c.y - tall;
  };

  // ------------------------------------------------------------------ the eye
  let turn = 0, tall = 0; const at = new THREE.Vector3(), eye = new THREE.Vector3(), up = new THREE.Vector3(), rot = M();
  D.chase = () => { if (!D.on) return; turn = v.heading; tall = 0; app.setMode('chase'); app.walk.yaw = 0; app.walk.pitch = -0.17; app.zoom = 1; app._applyFov(); D.view = 'chase'; tell(); };
  D.nextView = () => { if (!D.on) return; if (app.mode === 'seat') D.chase(); else { app.setView('driverSeat'); D.view = 'seat'; tell(); } };
  D.look = (dt) => {
    if (app.mode === 'chase' && D.on) {
      let d = v.heading - turn; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; turn += d * (1 - Math.exp(-dt / 0.42)); const w = app.walk, a = turn - w.yaw, pt = clamp(w.pitch, -1.3, 0.25), dist = FAR / app.zoom; w.pitch = pt; at.set(...v.toWorld(1.4, 1.9, 0)); tall += (at.y - tall) * (tall ? 1 - Math.exp(-dt / 0.10) : 1); at.y = tall;
      const cp = Math.cos(pt); eye.set(at.x - Math.cos(a) * cp * dist, at.y - Math.sin(pt) * dist, at.z - Math.sin(a) * cp * dist); D.world.ground(eye.x, eye.z, o); eye.y = Math.max(eye.y, o.h + 0.5);
      back.copy(D.anchor).invert(); rot.lookAt(eye, at, up.set(0, 1, 0)); app.camera.quaternion.setFromRotationMatrix(rot).premultiply(q4.setFromRotationMatrix(back)); app.camera.position.copy(eye).applyMatrix4(back);
    } else if (app.mode === 'chase') app.setView('exterior');
    else if (app.mode === 'seat' && app._seat && D.live) { // the head leans a little against what pushes it
      const b = VIEWS[app._seat + 'Seat'].pos; sway.lerp(s1.set(-v.acc[0] * 0.0032, 0, -v.acc[2] * 0.0050), 1 - Math.exp(-dt / 0.16)); if (sway.lengthSq() < 1e-9) sway.set(0, 0, 0); app.camera.position.set(...b).add(sway).applyMatrix4(truck.matrix.compose(truck.position, truck.quaternion, truck.scale));
    }
    if (D.on) { D.world.place(D.anchor); (D.trail ||= new Trail(D.world)).step(dt, v); if (wood.list.length || wood.drawn) { wood.drawn = wood.list.length; D.world.forest.lay(wood.list, v.p[0], v.p[1], v.p[2]); } }
  };
  /** height of the ground on the screen's side, for walking (core/onfoot.js) */
  D.floor = (x, y, z) => { if (!D.on) return -Infinity; at.set(x, y, z).applyMatrix4(D.anchor); D.world.ground(at.x, at.z, o); return y + o.h - at.y; };

  installDamage(app, D);
  D.snap = () => { put(camper, local.multiplyMatrices(back.copy(D.anchor).invert(), where())); app.framesMoved(); }; installLoading(app, D);

  // ------------------------------------------------------------------ keys of the driver
  const shift = (g) => { const t = app.devices.truck; if (!t.ignitionOn() && g !== 'P' && g !== 'N') { flash('Start the engine first (key I).'); return; } t.setGear(g); tell(); };
  D.shift = shift; D.autopilot = () => { if (!D.on) return; D.auto = D.auto ? null : new Autopilot(D.world.roads, D.world.sites); if (D.auto && inp.gear !== 'D' && !app.devices.truck.isRunning()) app.devices.truck.start(); D.asked = 0; D.told = false; tell(); };
  window.addEventListener('keydown', (e) => {
    if (!engaged() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return; const k = e.code; const G = { Digit1: 'P', Digit2: 'R', Digit3: 'N', Digit4: 'D' }[k];
    if (G) shift(G); else if (k === 'KeyC') D.nextView(); else if (k === 'KeyI') app.devices.truck.start(); else if (k === 'Backspace') D.reset(); else if (k === 'KeyB') activate('truck.parkBrake'); else if (k === 'KeyH') activate('truck.horn'); else if (k === 'KeyL') activate('truck.headlights'); else if (k === 'KeyU') { const L = T.lighting; L.toggleHigh(); flash(!L.lit() ? 'High beams need the headlights on (key L).' : L.st.high ? 'High beams on.' : 'High beams off.', 2); }
  });
  window.addEventListener('keydown', (e) => { if (engaged() && (e.code === 'Space' || /^Arrow/.test(e.code)) && !typing(e)) e.preventDefault(); });
  return D;
}
