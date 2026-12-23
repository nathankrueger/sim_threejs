// Truck exterior/interior lighting: fixtures, headlight switch logic, turn
// signals/hazards, brake/reverse, and the 7-pin harness to the camper
// (app.vehicleLights + ext.markers). 7 real lights: 2 headlamp spots, reverse,
// 2 puddle spots, dome, map.
import * as THREE from 'three';
import { createLight, getLight } from '../core/lights.js';
import { playSfx } from '../core/audio.js';

export function buildLighting(app, root, parts) {
  const { front, cab, bed } = parts;
  const byZ = (arr, s) => arr.filter((m) => Math.sign(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()).z) === s);   // baked parts sit at the origin: use bounds
  root.updateMatrixWorld(true);

  const L = {};
  const common = { group: 'Truck Lights', register: false };
  // Low beams (real spot lights) — lenses = low projectors
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    L['low' + k] = createLight({ ...common, id: 'truck.low' + k, parent: root, kind: 'spot', position: [5.36, 1.16, s * 0.72], target: [16, 0.2, s * 1.6], color: 0xf4f7ff, intensity: 90, distance: 70, angle: 0.42, penumbra: 0.55, decay: 1.6, lenses: byZ(front.lamps.low, s), lensColor: 0xeef4ff, lensGlow: 6, lensBase: 0x3a3f45 });
    L['high' + k] = createLight({ ...common, id: 'truck.high' + k, parent: root, kind: 'none', lenses: byZ(front.lamps.high, s), lensColor: 0xeef4ff, lensGlow: 7, lensBase: 0x2a2e33 });
    L['turnF' + k] = createLight({ ...common, id: 'truck.turnF' + k, parent: root, kind: 'none', lenses: [...byZ(front.lamps.turnF, s), cab.mirrors[s < 0 ? 'fl' : 'fr'].turn], lensColor: 0xff9a1a, lensGlow: 9, lensBase: 0x6a3a08 });
    L['turnR' + k] = createLight({ ...common, id: 'truck.turnR' + k, parent: root, kind: 'none', lenses: s < 0 ? bed.lamps.turnL : bed.lamps.turnR, lensColor: 0xff1a10, lensGlow: 8, lensBase: 0xc0141c });
    L['puddle' + k] = createLight({ ...common, id: 'truck.puddle' + k, parent: cab.mirrors[s < 0 ? 'fl' : 'fr'].head, kind: 'spot', position: [0, -0.18, 0.02], target: [0, -2, 0.25], color: 0xfff2dc, intensity: 6, distance: 4, angle: 0.75, penumbra: 0.8, lenses: [cab.mirrors[s < 0 ? 'fl' : 'fr'].puddle], lensGlow: 5 });
  }
  L.drl = createLight({ ...common, id: 'truck.drl', parent: root, kind: 'none', lenses: front.lamps.drl, lensColor: 0xf2f6ff, lensGlow: 2.1, lensBase: 0xcdc9c2 });   // frosted light guides
  L.fog = createLight({ ...common, id: 'truck.fog', parent: root, kind: 'none', lenses: front.lamps.fog, lensColor: 0xfff6e6, lensGlow: 2.0, lensBase: 0x2e3134 });   // modest: stays under the bloom threshold
  L.roof = createLight({ ...common, id: 'truck.clearance', parent: root, kind: 'none', lenses: [...cab.lamps.roof, ...(bed.lamps.markersFront || []), ...Object.values(cab.mirrors).map((m) => m.marker)], lensColor: 0xff9a1a, lensGlow: 6, lensBase: 0x7a4a10 });
  L.tail = createLight({ ...common, id: 'truck.tail', parent: root, kind: 'none', lenses: [...bed.lamps.tail, ...bed.lamps.markersRear], lensColor: 0xff1208, lensGlow: 3, lensBase: 0xb01018 });
  L.brake = createLight({ ...common, id: 'truck.brake', parent: root, kind: 'none', lenses: [...bed.lamps.brake, ...bed.lamps.chmsl], lensColor: 0xff1208, lensGlow: 10, lensBase: 0xa50e15 });
  L.cargo = createLight({ ...common, id: 'truck.cargo', parent: root, kind: 'none', lenses: bed.lamps.cargo || [], lensColor: 0xffffff, lensGlow: 7, lensBase: 0x3a3a3c });
  L.reverse = createLight({ ...common, id: 'truck.reverse', parent: root, kind: 'point', position: [-1.25, 1.1, 0], color: 0xffffff, intensity: 6, distance: 7, lenses: bed.lamps.reverse, lensColor: 0xffffff, lensGlow: 6, lensBase: 0x0b0a0b });

  // --------------------------------------------------------------- state
  const st = {
    headlights: 'auto',   // off | parking | on | auto
    high: false, fog: false,
    turn: null,           // 'left' | 'right' | null
    hazard: false,
    cargo: false,         // cargo lamp (switch on the headlight panel)
    blinkT: 0, phase: false,
  };
  let lastMarkers = null;

  const engine = () => app.devices.truck;
  function update(dt) {
    const running = engine()?.isRunning?.() ?? false;
    const ign = engine()?.ignitionOn?.() ?? false;
    const night = app.isNight;
    const lightsOn = st.headlights === 'on' || (st.headlights === 'auto' && night && ign);
    const parking = lightsOn || st.headlights === 'parking';
    L.lowL.set(lightsOn); L.lowR.set(lightsOn);
    const hi = lightsOn && st.high;
    L.highL.set(hi); L.highR.set(hi);
    for (const k of ['lowL', 'lowR']) { const l = L[k].light; if (l) { l.angle = hi ? 0.5 : 0.42; L[k].intensity = hi ? 160 : 90; L[k].set(lightsOn); } }
    L.drl.set(running || parking);
    L.fog.set(st.fog && lightsOn);
    L.roof.set(parking);
    L.tail.set(parking);
    const gear = engine()?.gear?.() ?? 'P';
    const throttle = engine()?.throttle?.() ?? 0;
    const brake = ign && (gear === 'D' || gear === 'R') && throttle < 0.05;
    L.brake.set(brake);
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
    L.turnFL.set(left); L.turnRL.set(left || (!blinking && false));
    L.turnFR.set(right); L.turnRR.set(right);
    // puddle lamps when any front door open or approach at night
    const doorsOpen = parts.doorsOpen?.() ?? false;
    L.puddleL.set(doorsOpen && night); L.puddleR.set(doorsOpen && night);
    // 7-pin harness → camper
    const vl = app.vehicleLights;
    vl.running = parking; vl.brake = brake; vl.left = left; vl.right = right; vl.reverse = ign && gear === 'R'; vl.hazard = st.hazard;
    if (parking !== lastMarkers) { const m = getLight('ext.markers'); if (m) { m.set(parking); lastMarkers = parking; } }
  }

  return {
    L, st, update,
    cycleHeadlights() { const order = ['off', 'parking', 'on', 'auto']; st.headlights = order[(order.indexOf(st.headlights) + 1) % 4]; },
    setHeadlights(m) { st.headlights = m; },
    toggleHigh() { st.high = !st.high; },
    toggleFog() { st.fog = !st.fog; },
    setTurn(dir) { st.turn = st.turn === dir ? null : dir; },
    toggleHazard() { st.hazard = !st.hazard; },
    toggleCargo() { st.cargo = !st.cargo; },
  };
}
