// The cab inside, built in plain node (no browser, 5 s). Nothing of it may stand out of the cab: a ledge in the knee panel once began 0.2 mm beside the opening it follows and got a corner 9 m up, a tan pole through dash and
// roof (2026-12-25). And its keys do what Ford's manual says: every one is pressed, the climate's and the transfer case's rules are gone through one by one.
import test from 'node:test';
import assert from 'node:assert/strict';
import './fake-page.mjs';
import * as THREE from 'three';
const { buildCab } = await import('../src/truck/body-cab.js'), { buildInterior } = await import('../src/truck/interior.js'), { D } = await import('../src/truck/dims.js'), { buildCabinKeys } = await import('../src/truck/cabin-keys.js'), { cabinState, degrees, FAN } = await import('../src/truck/cabin-state.js'), { allInteractables } = await import('../src/core/interact.js');
const inside = new THREE.Group(), app = { devices: {}, quality: 'high', root: inside, camera: new THREE.PerspectiveCamera(), renderer: { toneMappingExposure: 1 } }, cab = buildCab(new THREE.Group()), cabin = await buildInterior(app, inside, { cab }); inside.updateMatrixWorld(true);

test('nothing of the cab\'s inside stands out of the cab, no corner is missing', () => {
  const out = [], b = new THREE.Box3(), metal = /^(sillPainted|hingePost|bPost|latchPost)$/; let n = 0;      // metal: the painted openings, which go on down to the rocker
  inside.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position?.count) return; n++; b.setFromObject(o); const [x0, y0, z0, x1, y1, z1] = [...b.min, ...b.max]; if (![x0, y0, z0, x1, y1, z1].every(Number.isFinite)) out.push(`${o.name}: a corner is no number`); else if (y1 > D.roofY || (y0 < D.rideHeight.cabFloor - 0.05 && !metal.test(o.name)) || x0 < D.cabBackX - 0.02 || x1 > 4.05 || Math.max(-z0, z1) > D.cabHalfW + 0.03) out.push(`${o.name}: x ${x0.toFixed(2)} to ${x1.toFixed(2)}, y ${y0.toFixed(2)} to ${y1.toFixed(2)}, z ${z0.toFixed(2)} to ${z1.toFixed(2)}`); });
  assert.ok(n > 600, `only ${n} parts looked at`); assert.deepEqual(out, []);
});
test('climate, seats and transfer case follow the manual', () => {
  const S = cabinState(), C = S.climate; S.turn(0, 3); assert.equal(C.right, C.left, 'one temperature for both until DUAL'); S.turn(1, 5); assert.ok(C.dual, 'the passenger\'s knob switches DUAL on'); S.dual(); assert.equal(C.right, C.left);
  S.maxDefrost(); assert.deepEqual([C.fan, C.rearDefrost, C.recirc], [FAN, true, false]); assert.equal(S.recirc(), false, 'no recirculation while the windshield is defrosted'); S.maxDefrost(); assert.ok(C.auto, 'and back to where it was');
  S.maxAc(); assert.ok(C.recirc && C.ac && C.fan === FAN); S.maxAc(); assert.ok(C.ac && !C.maxAc, 'the cooling stays on'); S.power(); assert.equal(S.blower(60), 0); S.fan(1); assert.ok(C.on, 'any key wakes it');
  for (let i = 0; i < 40; i++) S.turn(0, 1); assert.equal(degrees(C.left), 'HI'); for (let i = 0; i < 40; i++) S.turn(0, -1); assert.equal(degrees(C.left), 'LO');
  S.seat('heat', 1); assert.deepEqual(C.heat, [0, 3], 'the passenger\'s key warms the passenger\'s seat, highest step first'); S.seat('cool', 1); assert.deepEqual([C.heat[1], C.cool[1]], [0, 3], 'heating or cooling, not both');
  assert.match(S.fourWheel('4L', 'P'), /N/); assert.equal(S.drive, '2H'); assert.equal(S.fourWheel('4H', 'D'), ''); assert.equal(S.fourWheel('4L', 'N'), ''); assert.match(S.fourWheel('2H', 'D'), /N/, 'low range is left in neutral only');
});
test('every key and knob of the cab does something and says so', () => {
  let on = false; const keys = buildCabinKeys(app, { interior: cabin, cab, engine: { ignition: () => on, running: () => on, gear: () => 'N' } }), all = allInteractables(), shown = (e) => `${e.state()} ${JSON.stringify({ ...keys.state.climate, kept: 0 })} ${keys.state.drive} ${keys.state.mode} ${keys.state.gain} ${keys.state.dim} ${keys.state.page} ${keys.state.locked} ${keys.state.locker} ${keys.state.descent}`;
  assert.ok(all.length > 38, `only ${all.length} controls`); for (const e of all) assert.ok(e.targets.length, `${e.id} has nothing to press`);
  on = true; let idle = all.filter((e) => e.enabled() === true); for (let round = 0; round < 2; round++) idle = idle.filter((e) => { const was = shown(e); e.action(); keys.update(0.05); return shown(e) === was; });      // twice: what stood at its end already (2H, the brightest light) works the second time
  assert.deepEqual(idle.map((e) => e.id), [], 'pressed without any effect'); keys.update(9);
  const known = new Set(all.flatMap((e) => e.targets)), dead = Object.entries({ ...cabin.keys, ...cabin.steering.userData.keys }).filter(([k, p]) => ![p].flat().some((q) => { let hit = false; q.traverse((o) => { hit ||= known.has(o); }); return hit; })).map(([k]) => k);
  assert.deepEqual(dead.sort(), ['backup', 'camera', 'cargoLamp', 'exh', 'hazard', 'spotLeft', 'spotRight', 'tailgate', 'upperBox', 'w_acc', 'w_gap', 'w_lane', 'w_phone', 'w_setm', 'w_setp', 'w_voice', 'w_xo'].sort(), 'keys nobody has wired; cargoLamp, exh, hazard, spotLeft, spotRight, tailgate and upperBox belong to controls.js. The wheel\'s cruise and phone keys need a road and a phone, backup and camera a trailer and a view');
});
