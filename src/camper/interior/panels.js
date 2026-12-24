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
import { K, lmat, meshBox, plate, lcd, rocker, boxGeo, mergeAt, ceilStops } from './kit.js';
import { mat } from '../../core/materials.js';
import { roundedRectShape } from '../../core/geom.js';
import { worldUV } from './soft.js';
import { KITCHEN } from './kitchen/cabinets.js';
import { OPENINGS } from '../../layout.js';
import { buildWallDevices } from './wall-devices.js';
import { buildSmokeAlarm } from './smoke-alarm.js';

function label(parent, text, x, y, { w = 0.03, size = 14, color = '#d8d8d8', z = 0.0012 } = {}) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext('2d'); g.fillStyle = color; g.font = `bold ${size}px sans-serif`; g.textAlign = 'center'; g.fillText(text, 64, 22);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.set(x, y, z); m.userData.noPick = true; parent.add(m); return m;
}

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
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.4 });

  // Go Power! 30 A solar controller
  const sc = mount(-1.685, K.F + 0.783);
  sc.add(plate(0.165, 0.11, 0.012, 0.008, dark));
  label(sc, 'GO POWER!', -0.06, 0.044, { w: 0.03, size: 13, color: '#9ab' }); label(sc, '30 AMP SOLAR CONTROLLER', 0.02, 0.044, { w: 0.07, size: 11, color: '#bbb' });
  const scl = lcd(0.062, 0.034, 248, 136, { glow: 0 }); Object.assign(scl.mat, { map: scl.tex, emissiveMap: null, roughness: 0.42 }); scl.mat.color.setHex(0xffffff); scl.mat.emissive.setHex(0);      // a grey LCD lit by the room only, like the clock (3122; user)
  scl.mesh.position.set(0, 0.012, 0.0012); sc.add(scl.mesh);
  const scBtns = ['▼', '▲', 'ENTER', 'BACK'].map((t, i) => { const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 14).rotateX(Math.PI / 2), mat0(0x2b2b2b)); bb.position.set(-0.03 + i * 0.02, -0.026, 0.002); sc.add(bb); label(sc, t, -0.03 + i * 0.02, -0.038, { w: 0.018, size: 13, color: '#aaa' }); return bb; });
  const SCREENS = ['battery', 'solar', 'charge', 'soc'];
  let scr = 0;
  registerInteractable([sc.children[0], scl.mesh, ...scBtns], {
    id: 'power.solarController', label: 'Go Power! solar controller', group: 'Power',
    action: () => { scr = (scr + 1) % SCREENS.length; playSfx('beep', sc, { zone: 'camper', volume: 0.25 }); },
    state: () => `Solar ${Math.round(sys.solarWatts)} W · battery ${sys.battery.volts.toFixed(1)} V · ${Math.round(sys.battery.soc * 100)}%`,
    verb: () => 'Next screen',
    enabled: () => (has12V() ? true : 'Controller is dark — battery disconnected'),
  });
  // Carefree "Awning Control" (ON/OFF + EXTEND/RETRACT) → side awning
  const ac = mount(-1.885, K.F + 0.783);
  ac.add(plate(0.065, 0.07, 0.006, 0.006, dark));
  label(ac, 'Carefree', 0, 0.027, { w: 0.03, size: 15, color: '#ccc' }); label(ac, 'Awning Control', 0, -0.028, { w: 0.04, size: 12, color: '#ccc' });
  const acPow = rocker({ w: 0.014, h: 0.026, ledColor: 0x30ff50 }); acPow.group.position.set(-0.014, 0, 0.001); ac.add(acPow.group);
  const acDir = rocker({ w: 0.014, h: 0.026 }); acDir.group.position.set(0.014, 0, 0.001); ac.add(acDir.group);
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
  const ra = mount(-1.960, K.F + 0.788);
  ra.add(plate(0.03, 0.06, 0.006, 0.005, dark));
  const raR = rocker({ w: 0.012, h: 0.024 }); raR.group.position.set(0, 0.004, 0.001); ra.add(raR.group);
  label(ra, 'IN', 0, 0.024, { w: 0.012, size: 14 }); label(ra, 'OUT', 0, -0.022, { w: 0.014, size: 14 });
  const rear = (fn) => { const d = app.devices['awning.rear']; if (!d) { flash('Rear awning not available yet'); return; } d[fn]?.(); raR.rocker.rotation.x = fn === 'retract' ? 0.3 : -0.3; setTimeout(() => { raR.rocker.rotation.x = 0; }, 600); playSfx('switch', ra, { zone: 'camper' }); };
  registerInteractable(raR.group, {
    id: 'awnings.rearSwitch', label: 'AWNING IN/OUT (rear awning)', group: 'Awnings',
    action: () => rear('toggle'), state: () => devState(app, 'awning.rear'), verb: () => 'Run rear awning',
    extra: [{ label: 'Out', action: () => rear('extend') }, { label: 'In', action: () => rear('retract') }, { label: 'Stop', action: () => rear('stop') }],
  });
  // AWNING LIGHTS SIDE / REAR
  const al = mount(-1.885, K.F + 0.690);
  al.add(plate(0.065, 0.065, 0.006, 0.006, dark));
  label(al, 'AWNING LIGHTS', 0, 0.025, { w: 0.045, size: 13 });
  [['ext.awningLed.side', 'SIDE', -0.014], ['ext.awningLed.rear', 'REAR', 0.014]].forEach(([id, nm, x]) => {
    const r = rocker({ w: 0.014, h: 0.026 }); r.group.position.set(x, -0.002, 0.001); al.add(r.group);
    label(al, nm, x, -0.026, { w: 0.02, size: 14 });
    registerInteractable(r.group, {
      id: `awnings.light${nm[0]}${nm.slice(1).toLowerCase()}`, label: `Awning lights — ${nm}`, group: 'Awnings',
      action: () => { playSfx('switch', al, { zone: 'camper' }); const l = getLight(id); if (!l) { flash('Awning light not available yet'); return; } l.toggle(); },
      state: () => (getLight(id)?.on ? 'On' : 'Off'), verb: () => 'Flip switch',
    });
    app.onUpdate(() => r.set(!!getLight(id)?.on));
  });
  // HappiJac jack remote lying in the cubby (3070)
  const cb = ctx.cubby;
  if (cb) {
    const remote = plate(0.06, 0.13, 0.02, 0.014, new THREE.MeshStandardMaterial({ color: 0xece9e2, roughness: 0.5 }));
    remote.rotation.x = -Math.PI / 2; remote.position.set((cb.x[0] + cb.x[1]) / 2, cb.y[0] + 0.024, -0.1); cb.run.add(remote);
    const jcall = (fn) => { playSfx('beep', remote, { zone: 'camper', volume: 0.3 }); const d = app.devices.jacks; if (!d) { flash('Jacks not available yet'); return; } d[fn]?.(); };
    registerInteractable(remote, {
      id: 'jacks.remote', label: 'HappiJac jack remote (in cubby)', group: 'Jacks',
      action: () => jcall('extendAll'), state: () => devState(app, 'jacks'), verb: () => 'Extend all jacks',
      extra: [{ label: 'Extend', action: () => jcall('extendAll') }, { label: 'Retract', action: () => jcall('retractAll') }, { label: 'Stop', action: () => jcall('stop') }],
    });
  }
  // red battery disconnect key (low) + extinguisher standing on the floor
  const bd = mount(-1.727, K.F + 0.212);
  bd.add(plate(0.06, 0.045, 0.006, 0.004, lmat('black')));
  label(bd, 'BATTERY', 0, 0.016, { w: 0.03, size: 15 }); label(bd, 'DISCONNECT', 0, 0.009, { w: 0.03, size: 12 });
  const key = new THREE.Group(); key.position.set(0, -0.008, 0.006); bd.add(key);
  key.add(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 16).rotateX(Math.PI / 2), mat0(0x777777)));
  const grip = meshBox(0.032, 0.012, 0.012, new THREE.MeshStandardMaterial({ color: 0xd8341e, roughness: 0.4 }), [0.008, -0.006, 0.012], { r: 0.004 }); key.add(grip);
  registerInteractable([grip, key], {
    id: 'power.batteryDisconnect', label: 'Battery disconnect', group: 'Power',
    action: () => { sys.batteryDisconnect = !sys.batteryDisconnect; playSfx('latch', bd, { zone: 'camper' }); if (sys.batteryDisconnect) flash('House battery disconnected — all 12V systems off'); },
    state: () => (sys.batteryDisconnect ? 'OFF (disconnected)' : 'ON'), verb: () => (sys.batteryDisconnect ? 'Reconnect battery' : 'Disconnect battery'),
  });
  app.onUpdate(() => { key.rotation.z = sys.batteryDisconnect ? 0.0 : -Math.PI / 2; });
  const fe = new THREE.Group(); fe.position.set(K.xR + 0.053, K.F + 0.005, K.KF - 0.07); root.add(fe);
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.33, 24), new THREE.MeshPhysicalMaterial({ color: 0xf3f3f1, roughness: 0.25, clearcoat: 0.6 }));
  can.position.y = 0.165; fe.add(can);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0435, 0.0435, 0.13, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.4 })); band.position.y = 0.11; fe.add(band);
  fe.add(meshBox(0.03, 0.05, 0.03, lmat('black'), [0, 0.355, 0])); fe.add(meshBox(0.08, 0.008, 0.02, lmat('black'), [0.03, 0.385, 0]));
  registerInteractable([can, band], { id: 'entry.extinguisher', label: 'Fire extinguisher', group: 'Entry', action: () => flash('Gauge in the green — charged'), state: () => 'Charged', verb: () => 'Check gauge' });
  let acc = 0;
  app.onUpdate((dt) => {
    acc += dt; if (acc < 0.3) return; acc = 0;
    const c = scl.ctx, on = has12V();
    c.fillStyle = '#8b8d80'; c.fillRect(0, 0, 248, 136);
    if (on) {
      const S = SCREENS[scr];
      const big = S === 'battery' ? sys.battery.volts.toFixed(1) : S === 'solar' ? String(Math.round(sys.solarWatts)) : S === 'charge' ? (sys.solarWatts / 13.6).toFixed(1) : String(Math.round(sys.battery.soc * 100));
      c.fillStyle = '#1a1f18'; c.textAlign = 'right'; c.font = 'bold 68px monospace'; c.fillText(big, 196, 92);
      c.font = 'bold 30px monospace'; c.fillText({ battery: 'V', solar: 'W', charge: 'A', soc: '%' }[S], 236, 92);
      c.textAlign = 'left'; c.font = '22px monospace'; c.fillText({ battery: 'BATT', solar: 'PV', charge: 'CHG', soc: 'SOC' }[S], 10, 30);
    }
    scl.update();
  });

  // CAMERA / LIGHT switch plate above the entry door (3071, 3093)
  { // felt-covered panel from the ceiling down to where the door frame starts to curve, cut out round it, four felt-grey buttons (3092, 3093, 5603)
    const D = OPENINGS.entryDoor, zc = (D.z[0] + D.z[1]) / 2, W2 = (D.z[1] - D.z[0]) / 2 + 0.013, H = D.y[1] + 0.013, r = 0.112, z0 = K.bathZ + 0.001, z1 = K.KF - 0.024, yb = H - r - 0.012, top = K.ceil(K.xR, 0.3) + 0.004, a0 = zc - W2, a1 = zc + W2;
    const sh = new THREE.Shape(); ceilStops(z0, z1).reverse().forEach((z, i) => sh[i ? 'lineTo' : 'moveTo'](z, K.ceil(K.xR, z) + 0.004)); sh.lineTo(z0, yb); if (a0 > z0 + 0.004) sh.lineTo(a0, yb); else sh.lineTo(z0, yb); sh.lineTo(Math.max(a0, z0 + 0.0005), H - r); sh.quadraticCurveTo(a0, H, a0 + r, H); sh.lineTo(a1 - r, H); sh.quadraticCurveTo(a1, H, a1, H - r); sh.lineTo(a1, yb); sh.lineTo(z1, yb); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 4, curveSegments: 22 }); g.rotateY(-Math.PI / 2); g.translate(K.xR + 0.0110, 0, 0); worldUV(g, 0.5);
    const felt = new THREE.Mesh(g, mat('ceilingFelt')); felt.name = 'doorFelt'; felt.castShadow = felt.receiveShadow = true; root.add(felt);
    const btn = new THREE.SphereGeometry(0.0085, 20, 12).scale(0.45, 1, 1), bm = new THREE.MeshStandardMaterial({ name: 'feltButton', color: 0x5d574c, roughness: 0.85 }), yh = (top + H) / 2;
    root.add(new THREE.Mesh(mergeAt([[zc + 0.225, yh + 0.045], [zc + 0.335, yh - 0.045], [zc - 0.185, yh + 0.045], [zc - 0.285, yh - 0.045]].map(([z, y]) => [btn, [K.xR + 0.0146, y, z]])), bm)); }
  // pale rounded bead in the corner between the wood and the strip of wallpaper beside the door, from floor to ceiling (3069, 3122, 5576)
  { const y0 = K.F + 0.018, y1 = K.ceil(K.xR, K.KF) - 0.003, m = meshBox(0.010, y1 - y0, 0.013, lmat('jointBead'), [K.xR + 0.005, (y0 + y1) / 2, K.KF - 0.0055], { r: 0.003, cast: false }); m.name = 'cornerBead'; root.add(m); }
  const sp = new THREE.Group(); sp.position.set(K.xR + 0.0196, 3.240, 0.045); sp.rotation.y = Math.PI / 2; sp.userData.static = sp.userData.mergeKids = true; root.add(sp);
  // 9 × 8.5 cm black plate on top of the felt, raised rim, two wide rockers, printed names under them (3071, 3092)
  sp.add(plate(0.092, 0.086, 0.009, 0.009, lmat('black')));
  { const rimM = new THREE.Mesh(new THREE.ExtrudeGeometry((() => { const q = roundedRectShape(0.090, 0.084, 0.008); q.holes.push(roundedRectShape(0.080, 0.074, 0.005, { path: true })); return q; })(), { depth: 0.0008, bevelEnabled: true, bevelThickness: 0.0009, bevelSize: 0.0009, bevelOffset: -0.0009, bevelSegments: 3, curveSegments: 10 }), lmat('black')); rimM.position.z = 0.0006; sp.add(rimM); }
  const cam = rocker({ w: 0.027, h: 0.041 }); cam.group.position.set(-0.0195, 0.006, 0.0008); sp.add(cam.group);
  const lit = rocker({ w: 0.027, h: 0.041 }); lit.group.position.set(0.0195, 0.006, 0.0008); sp.add(lit.group);
  label(sp, 'CAMERA', -0.0195, -0.0235, { w: 0.036, size: 24, color: '#f2f2f0' }); label(sp, 'LIGHT', 0.0195, -0.0235, { w: 0.036, size: 24, color: '#f2f2f0' });
  let camOn = false;
  registerInteractable(cam.group, { id: 'entry.cameraSwitch', label: 'Backup camera power', group: 'Entry', action: () => { camOn = !camOn; playSfx('switch', sp, { zone: 'camper' }); app.devices.backupCamera?.power?.(camOn); }, state: () => (camOn ? 'On' : 'Off'), verb: () => 'Flip switch' });
  registerInteractable(lit.group, { id: 'entry.porchSwitch', label: 'Porch light switch (rear)', group: 'Entry', action: () => { playSfx('switch', sp, { zone: 'camper' }); const l = getLight('ext.porch.rear'); if (!l) { flash('Porch light not available yet'); return; } l.toggle(); }, state: () => (getLight('ext.porch.rear')?.on ? 'On' : 'Off'), verb: () => 'Flip switch' });
  app.onUpdate(() => { cam.set(camOn); lit.set(!!getLight('ext.porch.rear')?.on); });
}

function devState(app, id) { const d = app.devices[id]; if (!d) return 'n/a'; const s = d.state?.(); return s && typeof s === 'object' ? (s.label || s.state || JSON.stringify(s)) : String(s ?? ''); }
function mat0(c) { return new THREE.MeshStandardMaterial({ color: c, metalness: 0.7, roughness: 0.4 }); }
