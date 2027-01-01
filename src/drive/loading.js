// Taking the camper off the truck and putting it back on, as one does it: four turnbuckles off (pin out, handle open, unhooked at both ends, laid on the ground), front jacks swung out, legs down, lift until it
// is clear of the bed, drive the truck out from under it. And all of it backwards. Every step says no with a reason when it is not its turn.
//   installLoading(app, D)       called by drive.js. Gives it D.loose (where the camper stands when it is off), D.hold (may this gear go in?), D.tie (turnbuckles, truck/tiedowns.js), D.steps (the list on the panel)
// Where things on the ground are kept: app.site, a group that stays with the ground when the truck drives off.
import * as THREE from 'three';
import { playSfx } from '../core/audio.js';
import { flash } from '../core/interact.js';
import { LOAD } from './spec.js';

const CLEAR = 0.05, TIME = [0.45, 0.6, 1.35], clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t), cm = (m) => `${Math.round(Math.abs(m) * 100)} cm`;
export function installLoading(app, D) {
  const v = D.vehicle, c = v.camper, J = app.devices.jacks, T = app.parts.truck.parts.chassis.tiedowns, site = app.site = new THREE.Group(); site.name = 'onTheGround'; app.root.add(site); const M = () => new THREE.Matrix4(), V = () => new THREE.Vector3();
  app.camper.add(T.tabs); const side = { 1: new THREE.Group(), [-1]: new THREE.Group() }; side[-1].scale.z = -1; site.add(side[1], side[-1]);

  // ------------------------------------------------------------------ the four turnbuckles. at: 0 tight, 1 pin out, 2 handle open, 3 on the ground
  const guns = T.guns; for (const g of guns) { g.at = 0; g.to = 0; g.p0 = g.gun.position.clone(); g.q0 = g.gun.quaternion.clone(); g.up = V().set(0, 1, 0).applyQuaternion(g.q0); }
  const flat = new THREE.Quaternion().setFromRotationMatrix(M().makeBasis(V().set(0, 0, 1), V().set(1, 0, 0), V().set(0, 1, 0))), floor = (x, z) => (D.on ? D.floor(x, 0, z) : 0), a = V(), q = new THREE.Quaternion(), m = M(), m2 = M(), s1 = V();
  const pose = (g) => {
    const t = g.at, pin = ease(clamp(t, 0, 1)), open = ease(clamp(t - 1, 0, 1)), off = clamp(t - 2, 0, 1), home = off < 0.001; if ((g.gun.parent === g.home) !== home) (home ? g.home : side[g.s]).add(g.gun);
    g.pin.position.set(-0.046 * Math.sin(Math.PI * Math.min(1, pin * 0.5)) * (1 - 0.35 * off), -0.016 * pin, 0.012 * pin); g.pin.rotation.z = 0.5 * pin; g.handle.rotation.x = 2.35 * open * (1 - 0.8 * off);
    a.copy(g.p0).addScaledVector(g.up, -0.011 * open); q.copy(g.q0); if (home) { g.gun.position.copy(a); g.gun.quaternion.copy(q); return; }
    // from its hooks out to the side and down: the start is where the truck holds it now, seen from the ground
    m.compose(a, q, s1.set(1, 1, 1)); m2.copy(side[g.s].matrixWorld).invert().multiply(g.home.matrixWorld).multiply(m).decompose(a, q, s1); const x = g.end < 0 ? -0.74 : 1.46, z = 1.63, y = floor(x, z * g.s) + 0.020, k = ease(off), out = Math.min(1, off * 2.2); g.gun.position.set(a.x + (x - a.x) * k, a.y + (y - a.y) * ease(clamp((off - 0.18) / 0.82, 0, 1)), a.z + (z - a.z) * ease(out)); g.gun.quaternion.slerpQuaternions(q, flat, ease(clamp((off - 0.12) / 0.8, 0, 1)));
  };
  const down = () => J.list.some((j) => j.act.raw > 0.985), tight = () => guns.every((g) => g.at === 0), off = () => guns.every((g) => g.at === 3), busy = () => guns.some((g) => g.at !== g.to), NAMES = ['Tight, pin in', 'Pin out', 'Handle open, loose', 'Off, on the ground'];
  D.tie = {
    guns, may: (g) => (D.on && Math.abs(v.speed) > 0.1 ? 'Stop first.' : g.at === 3 && !c.tied && !seated() ? 'The camper does not lie on the bed yet: lower it onto the truck first.' : true),
    state: (g) => (g.at !== g.to ? 'Moving' : NAMES[g.at]), verb: (g) => (g.at === 3 ? 'Hook it on both ends' : g.back ? ['Pull the pin', 'Push the pin in', 'Close the handle'][g.at] : ['Pull the pin', 'Open the handle', 'Unhook, lay it down'][g.at]),
    next(g) { if (g.at !== g.to) return; if (g.at === 3) g.back = true; if (g.at === 0) g.back = false; const no = D.tie.may(g); if (no !== true) { flash(no); return; } g.to = g.back ? g.at - 1 : g.at + 1; wake(); },
    all(away) { if (!away && !c.tied && !seated()) { flash('Lower the camper onto the truck first.'); return; } for (const g of guns) { g.back = !away; g.to = away ? 3 : 0; } wake(); },
    get off() { return off(); }, get tight() { return tight(); },
  };
  const SOUND = ['click', 'latch', 'thunk'];
  const wake = () => { D.awake = true; };

  // ------------------------------------------------------------------ where the truck stands under the camper
  const rel = { x: 0, z: 0, turn: 0 }, where = () => { const R = c.R || v.R, dx = v.p[0] - c.at[0], dz = v.p[2] - c.at[2], l = Math.hypot(R[0], R[6]), ux = R[0] / l, uz = R[6] / l; rel.x = dx * ux + dz * uz; rel.z = -dx * uz + dz * ux; let t = v.heading - Math.atan2(R[6], R[0]); t -= Math.round(t / (2 * Math.PI)) * 2 * Math.PI; rel.turn = t; return rel; };
  const under = () => c.on && !c.tied && Math.hypot(rel.x, rel.z) < 3.6 && Math.abs(rel.turn) < 0.5, fits = () => { where(); return Math.abs(rel.x) < 0.07 && Math.abs(rel.z) < 0.035 && Math.abs(rel.turn) < 0.022; }, seated = () => c.tied || (fits() && v.lifted() < 0.004);
  /** bed walls, wheel wells and fenders against the camper's basement and its front legs: they push, they do not pass through */
  v.beside = (F, T3) => {
    if (c.tied || !c.on) return; where(); if (!under()) return; const R = c.R, l = Math.hypot(R[0], R[6]), ux = R[0] / l, uz = R[6] / l, high = v.lifted?.() ?? 0, p = [0, 0, 0], push = (x, z, deep, nx, nz) => { v.toWorld(x, 1.05, z, p); const rx = p[0] - v.c[0], ry = p[1] - v.c[1], rz = p[2] - v.c[2], X = nx * ux - nz * uz, Z = nx * uz + nz * ux, vn = (v.v[0] + v.w[1] * rz - v.w[2] * ry) * X + (v.v[2] + v.w[0] * ry - v.w[1] * rx) * Z, f = Math.max(0, 2.4e5 * deep - 2.2e4 * vn); v.shove(p[0], p[1], p[2], X * f, 0, Z * f, F, T3); if (deep > 0.002) D.rub = Math.max(D.rub || 0, Math.min(1, Math.abs(vn) * 3 + deep * 20)); };
    const wide = high < 0.30, t = rel.turn; if (wide) for (const x of [-0.53, 0.56, 1.36]) { const X = x + rel.x, z = rel.z + x * t; if (X > 1.35 || X < -0.6) continue; const room = x > 1 ? 0.880 : 0.643, a1 = 0.622 - (room + z), b1 = 0.622 - (room - z); if (a1 > 0) push(x, room, a1, 0, 1); if (b1 > 0) push(x, -room, b1, 0, -1); }
    for (const x of [-0.5, 0, 0.5]) for (const s of [1, -1]) { const j = J.list[s > 0 ? 1 : 0], [fx, fz] = spot(j), X = x + rel.x; if (Math.abs(X - fx) > 0.3) continue; const deep = 1.238 + s * (rel.z + x * t) - (Math.abs(fz) - 0.030); if (deep > 0) push(x, s * 1.238, Math.min(deep, 0.12), 0, -s); }
    const front = -0.022 - rel.x; if (front > 0 && front < 0.5 && Math.abs(rel.z) < 0.5) push(1.37, 0, front, 1, 0);
  };
  /** a leg's place, with its bracket swung out or not */
  const spot = (j) => { const { d } = j; if (!j.swing) return [d.x, d.z]; const { x: hx, z: hz } = j.arm.position, r = j.arm.rotation.y, dx = d.x - hx, dz = d.z - hz; return [hx + dx * Math.cos(r) + dz * Math.sin(r), hz - dx * Math.sin(r) + dz * Math.cos(r)]; };

  // ------------------------------------------------------------------ the jacks
  J.floor = (j) => { const [x, z] = spot(j); a.set(x, 0, z).applyMatrix4(app.camper.matrix); return D.on ? D.floor(a.x, a.y, a.z) : -a.y; };
  J.rule = (j, way) => {
    if (D.on && Math.abs(v.speed) > 0.1) return 'Stop first.'; if (way < 0) return null; if (j.act.raw < 0.98) return null;
    if (!off()) return 'The legs stand on the ground. To lift the camper, take off the four turnbuckles first (Tie-downs).'; if (J.list.slice(0, 2).some((q) => !q.swing.isOpen)) return 'Swing the two front jacks out first: the truck\'s wide rear fenders have to pass between them.'; return null;
  };
  J.stood = () => { if (J.list.every((j) => j.act.raw > 0.985)) flash(off() ? 'The legs stand. Go on with UP to lift the camper.' : 'The legs stand. To lift, take off the four turnbuckles first.', 6); };
  J.carrying = () => (!c.tied && c.load.some((f) => f > 500) ? (v.lifted() > 0.004 && v.lifted() < 9 ? `${cm(v.lifted())} above the bed` : under() ? 'still on the bed' : 'truck away') : '');
  J.drive = (j, dt) => {
    if (c.tied) return false; const i = j.index, [x, z] = spot(j); c.feet[i] = [x, z]; const heavy = c.load[i] > 400, want = j.run * (heavy ? J.LOADED : J.FREE); wake();
    const gap = v.lifted(), y = c.legs[i] + J.STAND; let stop = null; if (j.run > 0 && y < J.STAND - J.LIFT - (c.y < 0 ? c.y : 0)) stop = 'That is as far as the legs reach.'; if (j.run < 0 && y >= j.up) stop = '';
    if (j.run < 0 && heavy && !under() && c.y < -0.28) stop = 'Low enough: the rear steps would touch the ground.'; if (j.run < 0 && heavy && under() && gap < 0.03 && gap > 0.004 && !fits()) { const w = where(), say = [Math.abs(w.x) > 0.07 ? `${cm(w.x)} too far ${w.x > 0 ? 'forward' : 'back'}` : '', Math.abs(w.z) > 0.035 ? `${cm(w.z)} too far ${w.z > 0 ? 'right' : 'left'}` : '', Math.abs(w.turn) > 0.022 ? 'not straight' : ''].filter(Boolean).join(', '); stop = `Not onto the truck like this: it stands ${say}.`; }
    if (j.run > 0 && heavy && J.list.slice(0, 2).some((k) => !k.swing.isOpen)) stop = 'Swing the two front jacks out first: the truck\'s wide rear fenders have to pass between them.';
    if (stop !== null) { for (const k of stop ? J.list : [j]) { k.run = 0; c.run[k.index] = 0; } if (stop) flash(stop, 6); return true; } c.run[i] = want; void dt; return true;
  };

  // ------------------------------------------------------------------ every frame
  const own = M(), stood = M(), turn = M(), tilt = M(); let wasOff = false, thud = 0;
  D.siteAnchor = M();
  /** the camper's place as the physics has it, as a matrix in the world */
  const world = () => { const R = c.R, p = c.at, [gx, gy] = LOAD.cog; own.set(R[0], R[1], R[2], p[0], R[3], R[4], R[5], p[1], R[6], R[7], R[8], p[2], 0, 0, 0, 1); tilt.makeTranslation(gx, gy + c.y, 0); turn.makeRotationZ(c.pitch); tilt.multiply(turn).multiply(turn.makeRotationX(c.roll)).multiply(turn.makeTranslation(-gx, -gy, 0)); return own.multiply(tilt); };
  D.loose = (dt, back) => {
    // near the end of the way down the bed's own shape brings it to its place
    where(); if (under() && v.lifted() < 0.012 && fits()) { const k = 1 - Math.exp(-dt * 2.5); for (const i of [0, 2]) c.at[i] += (v.p[i] - c.at[i]) * k; if (rel.turn) { const s = Math.sin(rel.turn * k), o = Math.cos(rel.turn * k), R = c.R; for (const i of [0, 1, 2]) { const x = R[i], z = R[6 + i]; R[i] = x * o - z * s; R[6 + i] = x * s + z * o; } } }
    for (const j of J.list) { const y = c.legs[j.index] + J.STAND; if (Math.abs(y - j.y) > 1e-5) { j.y = Math.min(j.up, y); j.pose(); } if (!j.run) c.run[j.index] = 0; j.show(c.load[j.index] > 50 || j.act.raw > 0.985); }
    stood.multiplyMatrices(back, world()); stood.decompose(a, q, s1); const o = app.camper, moved = o.position.distanceToSquared(a) > 1e-10 || Math.abs(o.quaternion.dot(q)) < 1 - 1e-12; if (moved) { o.position.copy(a); o.quaternion.copy(q); } return moved;
  };
  app.onUpdate((dt) => {
    let stir = false; for (const g of guns) if (g.at !== g.to) { stir = true; const dir = Math.sign(g.to - g.at), was = g.at, piece = Math.min(2, Math.floor(g.at - (dir < 0 ? 1e-6 : 0))), next = clamp(g.at + dir * dt / TIME[piece], Math.min(g.at, g.to), Math.max(g.at, g.to)), edge = dir > 0 ? Math.floor(was) + 1 : Math.ceil(was) - 1; g.at = dir > 0 ? Math.min(next, edge) : Math.max(next, edge); if (Math.abs(g.at - Math.round(g.at)) < 1e-9 && g.at !== was) { g.at = Math.round(g.at); playSfx(SOUND[Math.max(0, Math.min(2, dir > 0 ? g.at - 1 : g.at))], g.gun, { zone: 'outside', volume: 0.6 }); } pose(g); }
    if (stir) { app._shadowDirty = true; app._pressed = true; if (off() && c.tied) { v.untie(); J.list.forEach((j, i) => { c.legs[i] = j.y - J.STAND; const s = spot(j); c.feet[i] = s; }); v.asleep = false; D.siteAnchor.copy(D.anchor); } if (!off() && !c.tied && guns.some((g) => g.at < 2.99)) { if (seated()) { v.camper.at = [...v.p]; v.tie(); D.snap?.(); } } }
    else if (!c.tied) for (const g of guns) if (g.at === 3 && D.stirred) pose(g);
    // what lies on the ground stays there when the truck drives off
    if (D.on) { m.copy(D.anchor).invert().multiply(D.siteAnchor); if (!c.tied && Math.hypot(rel.x, rel.z) > 0.001 || !sameAs(m, site)) { m.decompose(site.position, site.quaternion, s1); } } else if (site.position.lengthSq()) { site.position.set(0, 0, 0); site.quaternion.identity(); }
    app.camperOff = !c.tied && (Math.hypot(rel.x, rel.z) > 0.6 || v.lifted() > 0.2); if (app.camperOff !== wasOff) { wasOff = app.camperOff; if (wasOff) app.devices.truck && null; } thud = Math.max(0, thud - dt); if (D.rub > 0.12 && !thud) { thud = 0.5; playSfx('thunk', app.truck, { zone: 'any', volume: Math.min(1, D.rub * 1.4) }); } D.rub = 0;
  });
  const sameAs = (mm, o) => { const e = mm.elements; return Math.abs(e[12] - o.position.x) + Math.abs(e[13] - o.position.y) + Math.abs(e[14] - o.position.z) < 1e-6; };
  /** parked anew: things on the ground belong to this place, unless a camper stands somewhere already */
  let parkedAt = [1e9, 0, 0]; D.parked = () => { if (!c.tied || Math.hypot(v.p[0] - parkedAt[0], v.p[2] - parkedAt[2]) < 0.02) return; parkedAt = [...v.p]; D.siteAnchor.copy(D.anchor); };      // (getting out or in changes what stands still on the screen's side, not where the turnbuckles lie)

  // ------------------------------------------------------------------ may it drive? and the list on the panel
  D.hold = (g) => {
    if (c.tied) { if (busy() || !tight()) return 'The turnbuckles are not fastened: hook on all four, close the handles, push the pins in.'; if (down()) return 'The jacks stand on the ground: raise the legs first.'; if (J.list.some((j) => j.act.raw > 0.6)) return 'Raise the jacks first.'; if (J.list.some((j) => j.swing?.isOpen)) return 'Fold the front jacks in first.'; const o = D.unready(); return o.length ? `Close up first: ${o.slice(0, 4).join(', ')}.` : true; }
    where(); if (!under()) return true; const h = v.lifted(); if (h < CLEAR) return h < 0.004 ? 'The camper stands loose on the bed: fasten the four turnbuckles, or lift it clear.' : `Lift the camper clear of the bed first (${cm(h)} so far, ${cm(CLEAR)} needed).`; return g === 'R' && rel.x < 0.03 ? 'It is all the way in. Lower the camper.' : true;
  };
  const each = (f) => J.list.forEach(f), out = () => J.list.slice(0, 2).every((j) => j.swing.isOpen), up = () => J.list.every((j) => j.act.raw < 0.02);
  D.steps = () => {
    where(); const lift = c.tied ? 0 : v.lifted(), away = !c.tied && !under(), S = (label, done, act, note = '') => ({ label, done, act, note });
    return { away, off: [S('Turnbuckles off: pins, handles, hooks', off(), () => D.tie.all(true)), S('Swing the front jacks out', out(), () => each((j) => j.swing?.open())), S('Legs down to the ground', down() || away, () => J.extendAll()), S(`Lift it clear of the bed${lift > 0.004 && lift < 9 ? ` (${cm(lift)})` : ''}`, away || lift >= CLEAR + 0.03, () => { if (off() && out()) J.extendAll(); else flash('First the steps above.'); }), S('Drive out from under it: D, slowly and straight', away, null)],
      on: [S('Back under it until it bumps: R, slowly and straight', c.tied || (!away && fits()), null), S('Lower it onto the bed', c.tied || seated(), () => J.retractAll()), S('Turnbuckles on: hooks, handles, pins', tight() && c.tied, () => D.tie.all(false)), S('Legs up', up(), () => J.retractAll()), S('Fold the front jacks in', !J.list.slice(0, 2).some((j) => j.swing.isOpen), () => each((j) => j.swing?.close()))] };
  };
  /** everything as it was: camper on the truck, fastened, legs up */
  D.together = () => { for (const g of guns) { g.at = g.to = 0; g.back = false; pose(g); } each((j) => { j.run = 0; j.swing?.set(0, { instant: true }); j.act.set(0, { instant: true }); j.show(false); }); if (!c.tied) { c.tied = true; v.fit(); } c.run.fill(0); app.camperOff = false; site.position.set(0, 0, 0); site.quaternion.identity(); D.siteAnchor.copy(D.anchor); };
}
