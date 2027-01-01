// Truck exterior/interior lighting: fixtures, headlight switch logic, turn
// signals/hazards, brake/reverse, and the 7-pin harness to the camper
// (app.vehicleLights + ext.markers). 7 real lights: 2 headlamp spots, reverse,
// 2 puddle spots, dome, map.
import * as THREE from 'three';
import { createLight, getLight } from '../core/lights.js';
import { signalGain } from '../core/outgain.js';
import { playSfx } from '../core/audio.js';
import { TM } from './mats.js';

export function buildLighting(app, root, parts) {
  const { front, cab, bed } = parts;
  const byZ = (arr, s) => arr.filter((m) => Math.sign(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()).z) === s);   // baked parts sit at the origin: use bounds
  root.updateMatrixWorld(true);

  const L = {}, LOW = 15, HIGH = 34;
  const common = { group: 'Truck Lights', register: false };
  // Low beams (real spot lights) — lenses = low projectors
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    L['low' + k] = createLight({ ...common, id: 'truck.low' + k, parent: root, kind: 'spot', position: [5.262, 1.107, s * 0.76], target: [16, 0.1, s * 1.2], color: 0xf1f5ff, intensity: LOW, distance: 70, angle: 0.86, penumbra: 1, decay: 1.0, lenses: byZ(front.lamps.low, s), lensColor: 0xeef4ff, lensGlow: 6, lensBase: 0x3a3f45 });
    L['high' + k] = createLight({ ...common, id: 'truck.high' + k, parent: root, kind: 'none', lenses: byZ(front.lamps.high, s), lensColor: 0xeef4ff, lensGlow: 7, lensBase: 0x2a2e33 });
    for (const n of ['turnF', 'turnSpot']) L[n + k] = createLight({ ...common, id: `truck.${n}${k}`, parent: root, kind: 'none', lenses: byZ(front.lamps[n], s), lensColor: 0xff8a10, signal: true, lensGlow: 2.6, lensBase: 0xa8560f });      // the lamp sits behind the middle of the strip: that part shines, the rest only glows
    L['mirror' + k] = createLight({ ...common, id: 'truck.mirrorLamp' + k, parent: root, kind: 'none', lenses: cab.mirrors[s < 0 ? 'fl' : 'fr'].lamps, lensColor: 0xff8a10, signal: true, lensGlow: 2.6, lensBase: 0xa9abad });   // clear when off, amber when lit (6271, 2772)
    L['turnR' + k] = createLight({ ...common, id: 'truck.turnR' + k, parent: root, kind: 'none', lenses: s < 0 ? bed.lamps.turnL : bed.lamps.turnR, lensColor: 0xff1a10, signal: true, lensGlow: 2.6, lensBase: 0xc0141c });
    L['puddle' + k] = createLight({ ...common, id: 'truck.puddle' + k, parent: cab.mirrors[s < 0 ? 'fl' : 'fr'].head, kind: 'spot', position: cab.mirrors[s < 0 ? 'fl' : 'fr'].puddleAt, target: [0, -2, 0.25], color: 0xfff2dc, intensity: 6, distance: 4, angle: 0.75, penumbra: 0.8, lenses: [cab.mirrors[s < 0 ? 'fl' : 'fr'].puddle], lensGlow: 5 });
  }
  L.drl = createLight({ ...common, id: 'truck.drl', parent: root, kind: 'none', lenses: front.lamps.drl, lensColor: 0xc4d8ff, lensGlow: 1.3, lensBase: 0xaeaeac });   // light guides: milky grey plastic when off, bluish white when lit (9575, 2772)
  L.fog = createLight({ ...common, id: 'truck.fog', parent: root, kind: 'none', lenses: front.lamps.fog, lensColor: 0xfff6e6, lensGlow: 2.0, lensBase: 0xa3a8ad });   // modest: stays under the bloom threshold
  L.fog.at = Object.fromEntries([['L', -1], ['R', 1]].map(([k, s]) => { const b = new THREE.Box3(); for (const m of byZ(front.lamps.fog, s)) b.expandByObject(m); return [k, root.worldToLocal(b.getCenter(new THREE.Vector3()))]; }));      // for the light they throw on the road (drive/world/beams.js)
  L.roof = createLight({ ...common, id: 'truck.clearance', parent: root, kind: 'none', lenses: [...cab.lamps.roof, ...(bed.lamps.markersFront || [])], lensColor: 0xff8a10, signal: true, lensGlow: 0.85, lensBase: 0xd2d5d4 });      // clear lenses, amber only when lit (9575, 2772, 7811)
  L.tail = createLight({ ...common, id: 'truck.tail', parent: root, kind: 'none', lenses: [...bed.lamps.tail, ...bed.lamps.markersRear], lensColor: 0xff0a05, signal: true, lensGlow: 0.34, lensBase: 0xc4131d });
  L.brake = createLight({ ...common, id: 'truck.brake', parent: root, kind: 'none', lenses: [...bed.lamps.brake, ...bed.lamps.chmsl], lensColor: 0xff1208, signal: true, lensGlow: 3.0, lensBase: 0xb8121b });
  L.cargo = createLight({ ...common, id: 'truck.cargo', parent: root, kind: 'none', lenses: bed.lamps.cargo || [], lensColor: 0xffffff, lensGlow: 7, lensBase: 0x3a3a3c });
  L.reverse = createLight({ ...common, id: 'truck.reverse', parent: root, kind: 'spot', position: [-2.85, 0.95, 0], target: [-6, 0.1, 0], angle: 1.3, penumbra: 1, color: 0xffffff, intensity: 6, distance: 7, lenses: bed.lamps.reverse, lensColor: 0xffffff, lensGlow: 6, lensBase: 0x0b0a0b });

  for (const k of ['tail', 'brake', 'turnRL', 'turnRR', 'drl', 'roof']) L[k].lensMat.roughness = 0.12;      // glossy lenses
  for (const k of ['tail', 'brake', 'turnRL', 'turnRR']) { const m = L[k].lensMat; m.map = m.emissiveMap = TM.tailInside(); m.color.setHex(0xe2202b); }      // the mirrors and hollows behind the red show, lit or not (6070)
  L.fog.lensMat.color.setHex(0x7a7e82); L.fog.lensMat.metalness = 0.65; L.fog.lensMat.roughness = 0.12;      // facets under glass: some mirror the sky, the rest stay dark (9575, 1957); evenly pale they looked like a grid of plastic
  L.roof.lensMat.metalness = 0.45; L.roof.lensMat.roughness = 0.07;      // clear plastic over a mirror: bright and dark by turns (9575)
  const CLEAR = [['roof', 0xd2d5d4, 0x7a3d08], ['mirrorL', 0xa9abad, 0x7a3d08], ['mirrorR', 0xa9abad, 0x7a3d08]];      // clear lenses with an amber lamp: white when off, and no white left over the amber when lit (2772)

  // --------------------------------------------------------------- state
  const st = {
    headlights: 'auto',   // off | parking | on | auto
    high: false, fog: false,
    turn: null,           // 'left' | 'right' | null
    hazard: false,
    cargo: false,         // cargo lamp (switch on the headlight panel)
    spot: { L: false, R: false },      // spot lamps in the mirrors, one key each beside it
    blinkT: 0, phase: false,
  };
  let lastMarkers = null;

  const engine = () => app.devices.truck;
  const level = (fx, g) => { if (g) fx.lensGlow = g; fx.set(g > 0); };
  const glow = (m, k) => { m.visible = k > 0; m.material.color.setRGB(0.90 * k, 0.95 * k, k); };
  function update(dt) {
    const running = engine()?.isRunning?.() ?? false;
    const ign = engine()?.ignitionOn?.() ?? false;
    const night = app.isNight;
    const lightsOn = st.headlights === 'on' || (st.headlights === 'auto' && night && ign);
    const parking = lightsOn || st.headlights === 'parking';
    L.lowL.set(lightsOn); L.lowR.set(lightsOn);
    const hi = lightsOn && st.high;
    L.highL.set(hi); L.highR.set(hi);
    for (const k of ['lowL', 'lowR']) { const l = L[k].light; if (l) { L[k].intensity = hi ? HIGH : LOW; L[k].set(lightsOn); } }
    const drl = running || parking;
    level(L.drl, drl ? (night ? 0.85 : 1.35) : 0);            // after dark the picture is exposed for the dark: full glow would burn to flat white
    front.lamps.glowLow.forEach((m) => glow(m, lightsOn ? 2.6 : drl ? 0.30 : 0)); front.lamps.glowHigh.forEach((m) => glow(m, hi ? 3.2 : lightsOn ? 0.7 : drl ? 0.30 : 0));   // both pockets light up (2772)
    L.fog.set(st.fog && lightsOn);
    L.roof.set(parking);
    { const m = cab.lamps.roofGlow; m.visible = parking; if (parking) m.material.color.setRGB(0.30, 0.115, 0.012).multiplyScalar(signalGain.value); }                     // their amber spill on the paint (2772)
    L.tail.set(parking);
    const gear = engine()?.gear?.() ?? 'P';
    const throttle = engine()?.throttle?.() ?? 0;
    const brake = (app.drive?.on ? app.drive.input.brake > 0.02 : ign && (gear === 'D' || gear === 'R') && throttle < 0.05) || !!app.devices.cab?.squeezed();      // or the trailer brake's levers (cabin-keys.js)
    L.brake.set(brake);
    { const l = L.reverse.light, x = app.camperOff ? -1.30 : -2.85; if (l && l.position.x !== x) { l.position.x = x; l.target.position.x = x - 3.15; } }      // both lamps in one, behind whatever hangs over the bumper: from inside the bed it shone through the camper onto its ladder and trim (2026-12-31)
    L.reverse.set(ign && gear === 'R');
    L.cargo.set(st.cargo);
    // blinkers ~ 85 flashes/min
    const blinking = st.hazard || st.turn;
    if (blinking) {
      st.blinkT += dt;
      const ph = (st.blinkT % 0.7) < 0.38;
      if (ph !== st.phase) { st.phase = ph; playSfx('click', parts.dashAnchor || null, { zone: 'cab', volume: 0.5 }); }
    } else { st.blinkT = 0; st.phase = false; }
    const left = blinking && st.phase && (st.hazard || st.turn === 'left');
    const right = blinking && st.phase && (st.hazard || st.turn === 'right');
    // front side markers and the mirrors' amber bars burn steadily with the parking lamps, and blink bright as turn signals (2772)
    for (const [k, on, turning] of [['L', left, blinking && (st.hazard || st.turn === 'left')], ['R', right, blinking && (st.hazard || st.turn === 'right')]]) for (const [n, w] of [['turnF', 0.38], ['turnSpot', 1.15], ['mirror', 0.5]]) level(L[n + k], w * (turning ? (on ? 2.6 : 0) : parking ? 0.7 : 0));
    L.turnRL.set(left); L.turnRR.set(right);
    for (const [k, off, lit] of CLEAR) L[k].lensMat.color.setHex(L[k].on ? lit : off);
    // puddle lamps when any front door open or approach at night
    const doorsOpen = parts.doorsOpen?.() ?? false;
    // each mirror's spot lamp lights up what lies ahead of it and beside the truck (manual, p. 112); it shares the lamp under the mirror, which then turns outward and shines five times as bright: where its own lens sits is not to be seen in any photo
    for (const k of ['L', 'R']) { const fx = L['puddle' + k], s = st.spot[k], p = fx.light; if (p && s !== p.userData.spot) { p.userData.spot = s; p.distance = s ? 14 : 4; fx.intensity = s ? 30 : 6; p.target.position.set(...(s ? [2.6, -1.7, 1.5] : [0, -2, 0.25])); } fx.set(s || (doorsOpen && night)); }
    // 7-pin harness → camper
    const vl = app.vehicleLights;
    vl.running = parking; vl.brake = brake; vl.left = left; vl.right = right; vl.reverse = ign && gear === 'R'; vl.hazard = st.hazard; if (app.camperOff) vl.running = vl.brake = vl.left = vl.right = vl.reverse = vl.hazard = false;      // unplugged: the truck has driven off
    if (parking !== lastMarkers) { const m = getLight('ext.markers'); if (m) { m.set(parking); lastMarkers = parking; } }
  }

  return {
    L, st, update,
    lit: () => L.lowL.on,
    cycleHeadlights() { const order = ['auto', 'on', 'parking', 'off']; st.headlights = order[(order.indexOf(st.headlights) + 1) % 4]; },   // the first turn from Auto lights them
    setHeadlights(m) { st.headlights = m; },
    toggleHigh() { st.high = !st.high; },
    toggleFog() { st.fog = !st.fog; },
    setTurn(dir) { st.turn = st.turn === dir ? null : dir; },
    toggleHazard() { st.hazard = !st.hazard; },
    toggleCargo() { st.cargo = !st.cargo; }, toggleSpot(k) { st.spot[k] = !st.spot[k]; },
  };
}
