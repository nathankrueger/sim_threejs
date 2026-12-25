// Wall controls.
//  • Door wall (photo 5603, on the closet stile beside the entry): tank/battery
//    monitor panel with water-pump switch, exterior-light switch panel, AWNING
//    SIDE/REAR switch panel, fire extinguisher, red BATTERY DISCONNECT key.
//  • Bath front wall facing the dinette: clock, fan remote, tank monitor, thermostat (wall-devices.js).
//  • Ceiling smoke detector by the bed opening (smoke-alarm.js).
//  Only items that can be pointed to in a photo; the user removed the invented
//  LP/CO detector and the dinette-wall outlet.
import * as THREE from 'three';
import { registerInteractable, flash } from '../../core/interact.js';
import { getLight } from '../../core/lights.js';
import { playSfx } from '../../core/audio.js';
import { sys, has12V } from '../../core/systems.js';
import { K, lmat, meshBox, lcd, mergeAt, ceilStops, wood, slab } from './kit.js';
import { solarPlate, twinPlate, awningPlate, disconnectPlate, digits } from './wall-plates.js';
import { buildRemoteCubby } from './remote-cubby.js';
import { buildExtinguisher } from './extinguisher.js';
import { mat } from '../../core/materials.js';
import { worldUV } from './soft.js';
import { KITCHEN } from './kitchen/cabinets.js';
import { OPENINGS } from '../../layout.js';
import { buildWallDevices } from './wall-devices.js';
import { buildSmokeAlarm } from './smoke-alarm.js';


export function buildPanels(ctx) {
  const { app, root } = ctx;
  doorWall(ctx);
  buildWallDevices(ctx);
  buildSmokeAlarm(ctx);
}

// =====================================================================================
// Door-side wall (3122, 3069, 3070, 3071): flat Greystokes panel under the wardrobe.
function doorWall(ctx) {
  const { app, root } = ctx;
  const z = K.KF - 0.002;
  const mount = (x, y) => { const g = new THREE.Group(); g.userData.static = g.userData.mergeKids = true; g.position.set(x, y, z); g.rotation.y = Math.PI; root.add(g); return g; };

  // Go Power! 30 A solar controller
  const sc = mount(-1.6831, 2.1760), sp0 = solarPlate(sc);
  const scl = lcd(sp0.w, sp0.h, 248, 136, { glow: 0 }); Object.assign(scl.mat, { map: scl.tex, emissiveMap: null, roughness: 0.42 }); scl.mat.color.setHex(0xffffff); scl.mat.emissive.setHex(0);      // a grey LCD lit by the room only, like the clock (3122; user)
  scl.mesh.position.set(...sp0.screen); sc.add(scl.mesh);
  const SCREENS = ['battery', 'solar', 'charge', 'soc'];
  let scr = 0;
  registerInteractable([sp0.body, sp0.face, scl.mesh, sp0.keys], {
    id: 'power.solarController', label: 'Go Power! solar controller', group: 'Power',
    action: () => { scr = (scr + 1) % SCREENS.length; playSfx('beep', sc, { zone: 'camper', volume: 0.25 }); },
    state: () => `Solar ${Math.round(sys.solarWatts)} W · battery ${sys.battery.volts.toFixed(1)} V · ${Math.round(sys.battery.soc * 100)}%`,
    verb: () => 'Next screen',
    enabled: () => (has12V() ? true : 'Controller is dark — battery disconnected'),
  });
  // Carefree "Awning Control" (ON/OFF + EXTEND/RETRACT) → side awning
  const ac = mount(-1.8771, 2.1728), [acPow, acDir] = twinPlate(ac, 'control');
  let awnPower = false;
  const side = (fn) => { const d = app.devices['awning.side']; if (!d) { flash('Side awning not available yet'); return; } if (!awnPower && fn !== 'stop') { flash('Turn the Awning Control power switch ON first'); return; } d[fn]?.(); acDir.rocker.rotation.x = fn === 'retract' ? 0.3 : -0.3; setTimeout(() => { acDir.rocker.rotation.x = 0; }, 600); playSfx('switch', ac, { zone: 'camper' }); };
  registerInteractable(acPow.group, { id: 'awnings.sidePower', label: 'Awning Control — power', group: 'Awnings', action: () => { awnPower = !awnPower; acPow.set(awnPower); playSfx('switch', ac, { zone: 'camper' }); }, state: () => (awnPower ? 'ON' : 'OFF'), verb: () => 'Flip power' });
  registerInteractable(acDir.group, {
    id: 'awnings.sideSwitch', label: 'Awning Control — EXTEND/RETRACT (side)', group: 'Awnings',
    action: () => side('toggle'), state: () => devState(app, 'awning.side'), verb: () => 'Run side awning',
    extra: [{ label: 'Extend', action: () => side('extend') }, { label: 'Retract', action: () => side('retract') }, { label: 'Stop', action: () => side('stop') }],
  });
  acPow.set(false);
  // AWNING IN/OUT (rear awning)
  const ra = mount(-1.9417, 2.1749), raR = awningPlate(ra);
  const rear = (fn) => { const d = app.devices['awning.rear']; if (!d) { flash('Rear awning not available yet'); return; } d[fn]?.(); raR.rocker.rotation.x = fn === 'retract' ? 0.3 : -0.3; setTimeout(() => { raR.rocker.rotation.x = 0; }, 600); playSfx('switch', ra, { zone: 'camper' }); };
  registerInteractable(raR.group, {
    id: 'awnings.rearSwitch', label: 'AWNING IN/OUT (rear awning)', group: 'Awnings',
    action: () => rear('toggle'), state: () => devState(app, 'awning.rear'), verb: () => 'Run rear awning',
    extra: [{ label: 'Out', action: () => rear('extend') }, { label: 'In', action: () => rear('retract') }, { label: 'Stop', action: () => rear('stop') }],
  });
  // AWNING LIGHTS SIDE / REAR
  const al = mount(-1.8760, 2.1011);
  twinPlate(al, 'lights').forEach((r, i) => {
    const [id, nm] = [['ext.awningLed.side', 'SIDE'], ['ext.awningLed.rear', 'REAR']][i];
    registerInteractable(r.group, {
      id: `awnings.light${nm[0]}${nm.slice(1).toLowerCase()}`, label: `Awning lights — ${nm}`, group: 'Awnings',
      action: () => { playSfx('switch', al, { zone: 'camper' }); const l = getLight(id); if (!l) { flash('Awning light not available yet'); return; } l.toggle(); },
      state: () => (getLight(id)?.on ? 'On' : 'Off'), verb: () => 'Flip switch',
    });
    app.onUpdate(() => r.set(!!getLight(id)?.on));
  });
  // HappiJac jack remote lying in the cubby (3070)
  if (ctx.cubby) {
    const remote = buildRemoteCubby(ctx).shell;
    const jcall = (fn) => { playSfx('beep', remote, { zone: 'camper', volume: 0.3 }); const d = app.devices.jacks; if (!d) { flash('Jacks not available yet'); return; } d[fn]?.(); };
    registerInteractable(remote, {
      id: 'jacks.remote', label: 'HappiJac jack remote (in cubby)', group: 'Jacks',
      action: () => { if (app.devices.jacks?.state() === 'Moving') jcall('stop'); else flash('Press one of its keys: UP and DOWN are the way the camper goes'); }, state: () => devState(app, 'jacks'), verb: () => (app.devices.jacks?.state() === 'Moving' ? 'Stop the jacks' : 'Look at its keys'),
      extra: [{ label: 'Extend', action: () => jcall('extendAll') }, { label: 'Retract', action: () => jcall('retractAll') }, { label: 'Stop', action: () => jcall('stop') }],
    });
  }
  // red battery disconnect key (low) + extinguisher standing on the floor
  const bd = mount(-1.7256, 1.6086), dp = disconnectPlate(bd);
  registerInteractable([dp.grip, dp.collar], {
    id: 'power.batteryDisconnect', label: 'Battery disconnect', group: 'Power',
    action: () => { sys.batteryDisconnect = !sys.batteryDisconnect; playSfx('latch', bd, { zone: 'camper' }); if (sys.batteryDisconnect) flash('House battery disconnected — all 12V systems off'); },
    state: () => (sys.batteryDisconnect ? 'OFF (disconnected)' : 'ON'), verb: () => (sys.batteryDisconnect ? 'Reconnect battery' : 'Disconnect battery'),
  });
  app.onUpdate(() => { const off = sys.batteryDisconnect; dp.key.rotation.z = off ? Math.PI / 2 : 0; dp.cords[0].visible = !off; dp.cords[1].visible = off; });
  buildExtinguisher(root);
  let acc = 0, shown = null;
  app.onUpdate((dt) => {
    acc += dt; if (acc < 0.3) return; acc = 0;
    const c = scl.ctx, on = has12V(), S = SCREENS[scr], big = S === 'battery' ? sys.battery.volts.toFixed(1) : S === 'solar' ? String(Math.round(sys.solarWatts)) : S === 'charge' ? (sys.solarWatts / 13.6).toFixed(1) : String(Math.round(sys.battery.soc * 100)), shows = on ? S + big : ''; if (shows === shown) return; shown = shows;      // a new picture only when it shows something else (still.js)
    c.fillStyle = '#8b8d80'; c.fillRect(0, 0, 248, 136);
    if (on) {
      c.fillStyle = c.strokeStyle = '#1b2019'; digits(c, big, 200, 60, 46); c.textAlign = 'left'; c.font = '700 21px Arial'; c.fillText({ battery: 'V', solar: 'W', charge: 'A', soc: '%' }[S], 212, 78);
      c.font = '700 15px Arial'; c.fillText({ battery: 'BATT', solar: 'PV', charge: 'CHG', soc: 'SOC' }[S], 52, 82); c.fillRect(8, 118, 232, 1.5);
      c.fillStyle = '#22264a'; c.fillRect(12, 86, 34, 24); c.fillRect(17, 80, 8, 6); c.fillRect(33, 80, 8, 6);      // the battery sign, lower left
    }
    scl.update();
  });

  // CAMERA / LIGHT switch plate above the entry door (3071, 3093)
  { // felt-covered panel from the ceiling down to where the door frame starts to curve, cut out round it, four felt-grey buttons (3092, 3093, 5603)
    const D = OPENINGS.entryDoor, zc = (D.z[0] + D.z[1]) / 2, W2 = (D.z[1] - D.z[0]) / 2 + 0.013, H = D.y[1] + 0.013, r = 0.112, z0 = K.bathZ + 0.001, z1 = K.KF - 0.024, yb = H - r - 0.012, top = K.ceil(K.xR, 0.3) + 0.004, a0 = zc - W2, a1 = zc + W2;
    const sh = new THREE.Shape(); ceilStops(z0, z1).reverse().forEach((z, i) => sh[i ? 'lineTo' : 'moveTo'](z, K.ceil(K.xR, z) + 0.004)); sh.lineTo(z0, yb); if (a0 > z0 + 0.004) sh.lineTo(a0, yb); else sh.lineTo(z0, yb); sh.lineTo(Math.max(a0, z0 + 0.0005), H - r); sh.quadraticCurveTo(a0, H, a0 + r, H); sh.lineTo(a1 - r, H); sh.quadraticCurveTo(a1, H, a1, H - r); sh.lineTo(a1, yb); sh.lineTo(z1, yb); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 4, curveSegments: 22 }); g.rotateY(-Math.PI / 2); g.translate(K.xR + 0.0110, 0, 0); worldUV(g, 0.5);
    const felt = new THREE.Mesh(g, mat('ceilingFelt')); felt.name = 'doorFelt'; felt.castShadow = felt.receiveShadow = true; root.add(felt);
    const btn = new THREE.SphereGeometry(0.0085, 20, 12).scale(0.45, 1, 1), bm = new THREE.MeshStandardMaterial({ name: 'feltButton', color: 0x5d5b58, roughness: 0.38 });
    root.add(new THREE.Mesh(mergeAt([[0.280, 3.312], [0.390, 3.203], [-0.051, 3.325], [-0.157, 3.216]].map(([z, y]) => [btn, [K.xR + 0.0146, y, z]])), bm));      // places: 3092 and 3093 agree within 1 cm
    // on the bath side the door's flange stands against a post of raw, honey-coloured oak, from the floor up to the felt (3126, 3123, 3092, 3093)
    const raw = Object.assign(wood().clone(), { name: 'rawOak' }); raw.color.setRGB(2.05, 1.62, 0.98); slab(root, [K.xR - 0.001, K.F, K.bathZ - 0.002], [K.xR + 0.0145, yb + 0.004, D.z[0] - 0.0188], raw, { grain: 'y' }).name = 'rawOakPost'; }
  // pale rounded bead in the corner between the wood and the strip of wallpaper beside the door, from floor to ceiling (3069, 3122, 5576)
  { const y0 = K.F + 0.018, y1 = K.ceil(K.xR, K.KF) - 0.003, m = meshBox(0.010, y1 - y0, 0.013, lmat('jointBead'), [K.xR + 0.005, (y0 + y1) / 2, K.KF - 0.0055], { r: 0.003, cast: false }); m.name = 'cornerBead'; root.add(m); }
  const sp = new THREE.Group(); sp.position.set(K.xR + 0.0196, 3.244, 0.044); sp.rotation.y = Math.PI / 2; sp.userData.static = sp.userData.mergeKids = true; root.add(sp);
  const [cam, lit] = twinPlate(sp, 'camera');      // 7.5 cm square, on top of the felt (3067, 3071, 3092)
  let camOn = false;
  registerInteractable(cam.group, { id: 'entry.cameraSwitch', label: 'Backup camera power', group: 'Entry', action: () => { camOn = !camOn; playSfx('switch', sp, { zone: 'camper' }); app.devices.backupCamera?.power?.(camOn); }, state: () => (camOn ? 'On' : 'Off'), verb: () => 'Flip switch' });
  registerInteractable(lit.group, { id: 'entry.porchSwitch', label: 'Porch light switch (rear)', group: 'Entry', action: () => { playSfx('switch', sp, { zone: 'camper' }); const l = getLight('ext.porch.rear'); if (!l) { flash('Porch light not available yet'); return; } l.toggle(); }, state: () => (getLight('ext.porch.rear')?.on ? 'On' : 'Off'), verb: () => 'Flip switch' });
  app.onUpdate(() => { cam.set(camOn); lit.set(!!getLight('ext.porch.rear')?.on); });
}

function devState(app, id) { const d = app.devices[id]; if (!d) return 'n/a'; const s = d.state?.(); return s && typeof s === 'object' ? (s.label || s.state || JSON.stringify(s)) : String(s ?? ''); }
