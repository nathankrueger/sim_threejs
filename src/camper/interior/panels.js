// Wall controls.
//  • Door wall (photo 5603, on the closet stile beside the entry): tank/battery
//    monitor panel with water-pump switch, exterior-light switch panel, AWNING
//    SIDE/REAR switch panel, fire extinguisher, red BATTERY DISCONNECT key.
//  • Bath front wall facing the dinette (photo 2340): clock/weather station,
//    HappiJac jack remote, roof-fan remote, thermostat (OFF/COOL/HEAT/FAN).
//  • Ceiling smoke detector by the bed opening (3085, 3076).
//  Only items that can be pointed to in a photo; the user removed the invented
//  LP/CO detector and the dinette-wall outlet.
import * as THREE from 'three';
import { registerInteractable, flash } from '../../core/interact.js';
import { getLight } from '../../core/lights.js';
import { playSfx } from '../../core/audio.js';
import { sys, level, has12V } from '../../core/systems.js';
import { K, lmat, meshBox, plate, lcd, rocker, boxGeo, mergeAt } from './kit.js';
import { mat } from '../../core/materials.js';
import { roundedRectShape } from '../../core/geom.js';
import { worldUV } from './soft.js';
import { KITCHEN } from './kitchen/cabinets.js';
import { OPENINGS } from '../../layout.js';
import { deviceOn } from './bath/index.js';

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
  bathWall(ctx);
  smokeDetector(ctx);
}

// =====================================================================================
// Door-side wall (3122, 3069, 3070, 3071): flat Greystokes panel under the wardrobe.
function doorWall(ctx) {
  const { app, root } = ctx;
  const z = K.KF - 0.002;
  const mount = (x, y) => { const g = new THREE.Group(); g.userData.static = g.userData.mergeKids = true; g.position.set(x, y, z); g.rotation.y = Math.PI; root.add(g); return g; };
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.4 });

  // Go Power! 30 A solar controller
  const sc = mount(-1.815, K.F + 0.752);
  sc.add(plate(0.165, 0.11, 0.012, 0.008, dark));
  label(sc, 'GO POWER!', -0.06, 0.044, { w: 0.03, size: 13, color: '#9ab' }); label(sc, '30 AMP SOLAR CONTROLLER', 0.02, 0.044, { w: 0.07, size: 11, color: '#bbb' });
  const scl = lcd(0.062, 0.034, 248, 136, { glow: 0.6 }); scl.mat.color = new THREE.Color(0x9fb094); scl.mesh.position.set(0, 0.012, 0.0012); sc.add(scl.mesh);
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
  const ac = mount(-2.035, K.F + 0.782);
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
  const ra = mount(-2.095, K.F + 0.782);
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
  const al = mount(-2.035, K.F + 0.668);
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
  const bd = mount(-1.905, K.F + 0.262);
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
  const fe = new THREE.Group(); fe.position.set(-2.075, K.F + 0.005, K.KF - 0.07); root.add(fe);
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.33, 24), new THREE.MeshPhysicalMaterial({ color: 0xf3f3f1, roughness: 0.25, clearcoat: 0.6 }));
  can.position.y = 0.165; fe.add(can);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0435, 0.0435, 0.13, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.4 })); band.position.y = 0.11; fe.add(band);
  fe.add(meshBox(0.03, 0.05, 0.03, lmat('black'), [0, 0.355, 0])); fe.add(meshBox(0.08, 0.008, 0.02, lmat('black'), [0.03, 0.385, 0]));
  registerInteractable([can, band], { id: 'entry.extinguisher', label: 'Fire extinguisher', group: 'Entry', action: () => flash('Gauge in the green — charged'), state: () => 'Charged', verb: () => 'Check gauge' });
  let acc = 0;
  app.onUpdate((dt) => {
    acc += dt; if (acc < 0.3) return; acc = 0;
    const c = scl.ctx, on = has12V();
    scl.mat.emissiveIntensity = on ? 0.6 : 0;
    c.fillStyle = on ? '#a9b99c' : '#222'; c.fillRect(0, 0, 248, 136);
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
    const D = OPENINGS.entryDoor, zc = (D.z[0] + D.z[1]) / 2, W2 = (D.z[1] - D.z[0]) / 2 + 0.040, H = D.y[1] + 0.040, r = 0.136, z0 = K.bathZ + 0.001, z1 = K.KF - 0.010, yb = H - r - 0.012, top = K.CEIL + 0.004, a0 = zc - W2, a1 = zc + W2, V = (u, v) => [u, v];
    const sh = new THREE.Shape(); sh.moveTo(...V(z1, top)); sh.lineTo(z0, top); sh.lineTo(z0, yb); if (a0 > z0 + 0.004) sh.lineTo(a0, yb); else sh.lineTo(z0, yb); sh.lineTo(Math.max(a0, z0 + 0.0005), H - r); sh.quadraticCurveTo(a0, H, a0 + r, H); sh.lineTo(a1 - r, H); sh.quadraticCurveTo(a1, H, a1, H - r); sh.lineTo(a1, yb); sh.lineTo(z1, yb); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 4, curveSegments: 22 }); g.rotateY(-Math.PI / 2); g.translate(K.xR + 0.0110, 0, 0); worldUV(g, 0.5);
    const felt = new THREE.Mesh(g, mat('ceilingFelt')); felt.name = 'doorFelt'; felt.castShadow = felt.receiveShadow = true; root.add(felt);
    const btn = new THREE.SphereGeometry(0.0085, 20, 12).scale(0.45, 1, 1), bm = new THREE.MeshStandardMaterial({ name: 'feltButton', color: 0x5d574c, roughness: 0.85 }), yh = (top + H) / 2;
    root.add(new THREE.Mesh(mergeAt([[zc + 0.225, yh + 0.045], [zc + 0.335, yh - 0.045], [zc - 0.185, yh + 0.045], [zc - 0.285, yh - 0.045]].map(([z, y]) => [btn, [K.xR + 0.0146, y, z]])), bm)); }
  const sp = new THREE.Group(); sp.position.set(K.xR + 0.0196, (K.CEIL + OPENINGS.entryDoor.y[1] + 0.04) / 2 + 0.004, (OPENINGS.entryDoor.z[0] + OPENINGS.entryDoor.z[1]) / 2 + 0.01); sp.rotation.y = Math.PI / 2; sp.userData.static = sp.userData.mergeKids = true; root.add(sp);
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

// =====================================================================================
// Bath front wall facing the dinette (3065, 3066).
function bathWall(ctx) {
  const { app, root } = ctx;
  const x = K.bathX1 + 0.002;
  const mount = (y, z) => { const g = new THREE.Group(); g.userData.static = g.userData.mergeKids = true; g.position.set(x, y, z); g.rotation.y = Math.PI / 2; root.add(g); return g; };
  const black = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.35 });

  // Northern Lite clock
  const ck = mount(2.86, -0.44);
  ck.add(plate(0.2, 0.15, 0.022, 0.014, black));
  label(ck, 'NORTHERN Lite', 0, 0.064, { w: 0.06, size: 14, color: '#ddd' });
  const cs = lcd(0.165, 0.098, 330, 196, { glow: 0.35 }); cs.mat.color = new THREE.Color(0x8e9a86); cs.mat.emissive = new THREE.Color(0xa3b098);
  cs.mesh.position.set(0, 0.008, 0.0012); ck.add(cs.mesh);
  ['SET', 'ALARM', 'UP', 'DOWN', 'SNZ/L'].forEach((t, i) => { ck.add(meshBox(0.026, 0.005, 0.004, mat0(0x9a9a9a), [-0.068 + i * 0.034, -0.054, 0.002], { cast: false })); label(ck, t, -0.068 + i * 0.034, -0.064, { w: 0.022, size: 14, color: '#ccc' }); });
  registerInteractable(ck.children[0], { id: 'dinette.clock', label: 'Northern Lite clock', group: 'Dinette', action: () => playSfx('beep', ck, { zone: 'camper', volume: 0.2 }), state: () => `${clockStr(app)} · ${(Math.round(sys.cabinF * 10) / 10).toFixed(1)}°F`, verb: () => 'Snooze / light' });
  let acc = 1;
  app.onUpdate((dt) => {
    acc += dt; if (acc < 1) return; acc = 0;
    const g = cs.ctx, w = 330;
    g.fillStyle = '#bfc8b5'; g.fillRect(0, 0, w, 196);
    g.fillStyle = '#1b2019'; g.font = 'bold 104px monospace'; g.textAlign = 'right'; g.fillText(clockStr(app, true), 262, 104, 252);                 // squeezed when the hour has two digits
    g.font = 'bold 34px monospace'; g.fillText(String(Math.floor((app.timeOfDay * 86400) % 60)).padStart(2, '0'), 318, 104);
    g.font = '15px sans-serif'; g.textAlign = 'left'; g.fillText('DATE  MONTH', 14, 128); g.fillText('DAY', 140, 128); g.fillText('TEMP', 236, 128);
    g.font = 'bold 36px monospace'; g.fillText('19-12', 10, 172); g.fillText('SAT', 130, 172); g.fillText((Math.round(sys.cabinF * 10) / 10).toFixed(1), 220, 172);
    g.fillRect(118, 140, 2, 40); g.fillRect(212, 140, 2, 40);
    cs.update();
  });

  // MaxxAir (Airxcel) fan remote in its holder → fan.main
  const fr = mount(2.5, -0.38);
  fr.add(plate(0.078, 0.19, 0.012, 0.03, black));
  const remote = plate(0.064, 0.165, 0.022, 0.02, new THREE.MeshStandardMaterial({ color: 0x1d1e20, roughness: 0.45 })); remote.position.set(0, 0.01, 0.022); fr.add(remote);
  label(fr, 'MAXXAIR', 0, 0.083, { w: 0.03, size: 15, color: '#ddd', z: 0.0232 }); label(fr, 'AIRXCEL', 0, -0.06, { w: 0.03, size: 15, color: '#ddd', z: 0.0232 });
  const fl = lcd(0.038, 0.03, 120, 96, { glow: 0.5 }); fl.mat.color = new THREE.Color(0x7d8a74); fl.mesh.position.set(0, 0.052, 0.0235); fr.add(fl.mesh);
  const fbtns = [[-0.017, 0.02], [0.0, 0.006], [-0.017, -0.008], [0.017, -0.008], [0.0, -0.022], [-0.017, -0.036], [0.0, -0.036], [0.017, -0.036]].map(([bx, by]) => { const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 14).rotateX(Math.PI / 2), mat0(0x6a6c70)); bb.position.set(bx, by, 0.0235); fr.add(bb); return bb; });
  const fan = () => app.devices['fan.main'];
  const fcall = (fn, arg) => { playSfx('beep', fr, { zone: 'camper', volume: 0.25 }); const d = fan(); if (!d) { flash('Roof fan not available yet'); return; } d[fn]?.(arg); };
  let spd = 1, lidOpen = false;
  registerInteractable([remote, fl.mesh, ...fbtns], {
    id: 'climate.fanRemote', label: 'MaxxAir fan remote (main roof fan)', group: 'Climate',
    action: () => fcall('toggle'), state: () => (fan() ? (deviceOn(fan()) ? 'On' : 'Off') : 'n/a'), verb: () => 'Fan on / off',
    extra: [{ label: 'Speed', action: () => { spd = (spd % 3) + 1; fcall('setSpeed', spd); } }, { label: 'Lid', action: () => { lidOpen = !lidOpen; fcall('setLid', lidOpen); } }],
  });

  // KIB Micro-Monitor + red WATER PUMP rocker
  const km = mount(2.52, -0.565);
  km.add(plate(0.075, 0.125, 0.01, 0.008, new THREE.MeshStandardMaterial({ color: 0x232427, roughness: 0.4 })));
  label(km, 'TANKS', -0.012, 0.044, { w: 0.022, size: 15, color: '#ccc' }); label(km, 'BATTERY', -0.014, -0.004, { w: 0.024, size: 14, color: '#e33' });
  label(km, 'Micro-Monitor', -0.012, -0.052, { w: 0.032, size: 14, color: '#ddd' }); label(km, 'KIB', 0.026, -0.03, { w: 0.012, size: 16, color: '#ddd' });
  const ledCols = [0x30ff50, 0x30ff50, 0xffc020, 0xff3020];
  const leds = ['F', '2/3', '1/3', 'E'].map((t, i) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.0022, 10), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: ledCols[i], emissiveIntensity: 0 })); l.position.set(-0.027, 0.034 - i * 0.0095, 0.0011); km.add(l); label(km, t, -0.016, 0.034 - i * 0.0095, { w: 0.01, size: 15, color: '#bbb' }); return l; });
  const pmpLed = new THREE.Mesh(new THREE.CircleGeometry(0.0018, 8), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: 0x30ff50, emissiveIntensity: 0 })); pmpLed.position.set(-0.012, -0.016, 0.0011); km.add(pmpLed);
  label(km, 'FLT 3-WAY PMP', -0.016, -0.022, { w: 0.03, size: 12, color: '#bbb' });
  const names = ['GRAY', 'BLACK', 'FRESH', 'BATTERY'];
  const kbtn = names.map((n, i) => { const bb = meshBox(0.018, 0.009, 0.004, mat0(0x9fa2a6), [0.02, 0.041 - i * 0.012, 0.002], { r: 0.003, cast: false }); km.add(bb); label(km, n, 0.02, 0.041 - i * 0.012, { w: 0.016, size: 13, color: '#111', z: 0.0042 }); return bb; });
  const pump = new THREE.Group(); pump.position.set(0.006, -0.04, 0.001); km.add(pump);
  pump.add(meshBox(0.022, 0.016, 0.004, lmat('black'), [0, 0, 0.001], { cast: false }));
  const pumpRk = meshBox(0.014, 0.01, 0.006, new THREE.MeshStandardMaterial({ color: 0xd8341e, roughness: 0.4, emissive: 0xff2000, emissiveIntensity: 0 }), [0, 0, 0.004], { cast: false }); pump.add(pumpRk);
  const mon = { show: null, until: 0 };
  ctx.monitor = mon;
  const keys = { GRAY: 'grey', BLACK: 'black', FRESH: 'fresh', BATTERY: 'battery' };
  names.forEach((n, i) => {
    const k = keys[n];
    registerInteractable(kbtn[i], {
      id: `water.monitor.${k}`, label: `KIB monitor — ${n}`, group: k === 'battery' ? 'Power' : 'Water',
      action: () => { mon.show = k; mon.until = app.time + 4; playSfx('click', km, { zone: 'camper', volume: 0.4 }); },
      state: () => (k === 'battery' ? `${batteryWord()} · ${sys.battery.volts.toFixed(1)} V (${Math.round(sys.battery.soc * 100)}%)` : `${tankWord(level(k))} (${sys[k].toFixed(1)} gal)`),
      verb: () => 'Press to check',
      enabled: () => (has12V() ? true : 'Monitor is dead — no 12V (battery disconnect?)'),
    });
  });
  registerInteractable(pump, {
    id: 'water.pump', label: 'Water pump switch (red rocker)', group: 'Water',
    action: () => { sys.pumpOn = !sys.pumpOn; playSfx('switch', km, { zone: 'camper' }); },
    state: () => (!sys.pumpOn ? 'Off' : sys.pumpRunning ? 'On · running' : has12V() ? 'On · pressurized' : 'On — no 12V'),
    verb: () => (sys.pumpOn ? 'Turn pump off' : 'Turn pump on'),
  });
  app.onUpdate(() => {
    const on = has12V();
    pumpRk.rotation.x = sys.pumpOn ? -0.3 : 0.3;
    pumpRk.material.emissiveIntensity = sys.pumpOn && on ? 1.2 : 0;
    pmpLed.material.emissiveIntensity = sys.pumpRunning ? 1.5 : 0;
    let lit = [0, 0, 0, 0];
    if (on && mon.show && app.time < mon.until) {
      if (mon.show === 'battery') { const sc = sys.battery.soc; lit = [sc > 0.8, sc > 0.55 && sc <= 0.8, sc > 0.3 && sc <= 0.55, sc <= 0.3].map(Number); }
      else { const f = level(mon.show); lit = [f > 0.83, f > 0.5, f > 0.17, 1].map(Number); }
    }
    leds.forEach((l, i) => { l.material.emissiveIntensity = lit[i] ? 2 : 0; });
  });

  // Coleman-Mach thermostat (blue LCD + knob)
  const th = mount(2.5, -0.83);
  th.add(plate(0.07, 0.1, 0.018, 0.014, black));
  label(th, 'Coleman Mach', 0, 0.043, { w: 0.035, size: 14, color: '#ccc' });
  const tl = lcd(0.044, 0.03, 176, 120, { glow: 0.9 }); tl.mesh.position.set(0, 0.018, 0.0012); th.add(tl.mesh);
  const tdial = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.014, 28).rotateX(Math.PI / 2), black); tdial.position.set(0, -0.022, 0.007); th.add(tdial);
  const MODES = ['off', 'cool', 'heat', 'fan'];
  registerInteractable([th.children[0], tl.mesh, tdial], {
    id: 'climate.thermostat', label: 'Thermostat (Coleman-Mach)', group: 'Climate',
    action: () => { const t = sys.thermostat; t.mode = MODES[(MODES.indexOf(t.mode) + 1) % MODES.length]; playSfx('click', th, { zone: 'camper', volume: 0.4 }); },
    state: () => { const t = sys.thermostat; return `${t.mode.toUpperCase()} · set ${t.setF}°F · room ${Math.round(sys.cabinF)}°F${sys.acRunning ? ' · AC running' : ''}${sys.furnaceRunning ? ' · furnace running' : ''}`; },
    verb: () => 'Press knob: mode',
    enabled: () => (has12V() ? true : 'Thermostat is dark — no 12V'),
    extra: [{ label: 'Temp +', action: () => { sys.thermostat.setF = Math.min(85, sys.thermostat.setF + 1); tdial.rotation.z -= 0.25; } }, { label: 'Temp −', action: () => { sys.thermostat.setF = Math.max(50, sys.thermostat.setF - 1); tdial.rotation.z += 0.25; } }],
  });
  let tacc = 0;
  app.onUpdate((dt) => {
    tacc += dt; if (tacc < 0.25) return; tacc = 0;
    const g = tl.ctx, t = sys.thermostat, on = has12V();
    g.fillStyle = on ? '#06101c' : '#000'; g.fillRect(0, 0, 176, 120);
    tl.mat.emissiveIntensity = on ? 0.9 : 0;
    if (on) {
      g.fillStyle = '#7fd0ff'; g.font = '13px sans-serif'; g.textAlign = 'center'; g.fillText('ROOM TEMPERATURE', 88, 16);
      g.font = 'bold 66px sans-serif'; g.fillText(t.mode === 'off' ? Math.round(sys.cabinF) : t.setF, 88, 82);
      g.font = 'bold 15px sans-serif'; g.textAlign = 'left'; g.fillText(t.mode === 'heat' ? '♨ Heat' : t.mode === 'cool' ? '❄ Cool' : t.mode === 'fan' ? '✣ Fan' : '⏻ Off', 8, 112);
      g.textAlign = 'right'; g.fillText(sys.acRunning || sys.furnaceRunning ? 'ON' : 'Off', 168, 112);
    }
    tl.update();
  });
}
const tankWord = (f) => (f > 0.83 ? 'F' : f > 0.5 ? '2/3' : f > 0.17 ? '1/3' : 'E');
const batteryWord = () => { const s = sys.battery.soc; return s > 0.8 ? 'C (charged)' : s > 0.55 ? 'G (good)' : s > 0.3 ? 'F (fair)' : 'L (low)'; };

// =====================================================================================
function smokeDetector(ctx) {
  const { app, root } = ctx;
  // smoke detector on the ceiling just aft of the bed opening (3085, 3076)
  const sd = new THREE.Group(); sd.position.set(1.13, K.CEIL - 0.005, 0.35); root.add(sd);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.035, 32), lmat('whitePlastic')); body.position.y = -0.0175; sd.add(body);
  const sled = new THREE.Mesh(new THREE.CircleGeometry(0.003, 8), new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff2020, emissiveIntensity: 0 })); sled.rotation.x = Math.PI / 2; sled.position.set(0.03, -0.0352, 0); sd.add(sled);
  let test = 0;
  registerInteractable(body, { id: 'safety.smoke', label: 'Smoke detector', group: 'Bed', action: () => { test = 2; }, state: () => 'OK', verb: () => 'Test' });
  app.onUpdate((dt, t) => {
    sled.material.emissiveIntensity = (t % 40) < 0.15 ? 3 : 0;
    if (test > 0) { test -= dt; if (Math.floor(test * 4) % 2 === 0) { sled.material.emissiveIntensity = 3; if ((test * 4) % 1 < dt * 4) playSfx('beep', sd, { zone: 'camper', volume: 1 }); } }
  });
}

function clockStr(app, short = false) {
  const f = app.timeOfDay; const h = Math.floor(f * 24), m = Math.floor((f * 24 - h) * 60);
  const hh = ((h + 11) % 12) + 1;
  return short ? `${hh}:${String(m).padStart(2, '0')}` : `${hh}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
