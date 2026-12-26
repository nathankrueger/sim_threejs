// Suburban's water-heater switches on the panel between the sink's tray and the forward drawer: GAS ON, RESET, ELECTRIC ON, and the warning sticker under them (3096, 2338, 6178).
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { registerInteractable } from '../../../core/interact.js';
import { playSfx } from '../../../core/audio.js';
import { sys, hasPropane, has12V, has120V } from '../../../core/systems.js';
import { roundedRectShape } from '../../../core/geom.js';
import { K, lmat, boxGeo, mergeAt, rocker } from '../kit.js';
import { KITCHEN } from './plan.js';

export function buildWaterHeaterPanel(ctx) {
  const { app, root } = ctx;
  const G = 'Water';
  const [sx0, sx1] = KITCHEN.stileX;
  const g = new THREE.Group();
  g.rotation.y = Math.PI;
  const OUT = 0.0070; g.position.set((sx0 + sx1) / 2, 2.2625, K.KB - OUT);      // its top is level with the front beside it, the sticker sits between it and the door (3096, 2338)
  root.add(g);
  // plate 85 x 70 mm with a wide bevel, three raised bezels in one row, a round socket-head screw in each corner (3096)
  const face = new THREE.ExtrudeGeometry(roundedRectShape(0.0740, 0.0595, 0.0020), { depth: 0.0036, bevelEnabled: true, bevelThickness: 0.0036, bevelSize: 0.0055, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -0.0072), rim = (x) => [new THREE.ExtrudeGeometry(roundedRectShape(0.0144, 0.0236, 0.0006), { depth: 0.0010, bevelEnabled: true, bevelThickness: 0.0030, bevelSize: 0.0020, bevelSegments: 1, curveSegments: 2 }).scale(1, 1.14, 1).translate(0, 0, -0.0010), [x, -0.0012, 0]], at4 = [[-0.0255, 0.0245], [0.0255, 0.0245], [-0.0255, -0.0282], [0.0255, -0.0282]];
  const blacks = new THREE.Mesh(mergeAt([[face], rim(-0.0270), rim(0), rim(0.0270), ...at4.map(([x, y]) => [new THREE.CylinderGeometry(0.0017, 0.0017, 0.0006, 6).rotateX(Math.PI / 2), [x, y, 0.0024]])]), lmat('black')); blacks.castShadow = blacks.receiveShadow = true; g.add(blacks);
  g.add(new THREE.Mesh(mergeAt(at4.map(([x, y]) => [new THREE.LatheGeometry([[0.0043, 0], [0.0040, 0.0012], [0.0030, 0.0021], [0, 0.0025]].map((q) => new THREE.Vector2(...q)), 20).rotateX(Math.PI / 2), [x, y, 0]])), mat('stainlessDark')));
  { // all the print in one picture, 10 dots to the millimetre: names over and under the switches, the maker's S in its box, WATER HEATER, a silver line
    const c = document.createElement('canvas'); c.width = 740; c.height = 595; const q = c.getContext('2d'), T = (t, x, y, px, k = 1) => { q.save(); q.translate(370 + x * 10, 297 - y * 10); q.scale(k, 1); q.font = `600 ${px}px Arial, Helvetica, sans-serif`; q.fillText(t, 0, 0); q.restore(); }; q.fillStyle = '#d6d7d8'; q.textAlign = 'center'; q.textBaseline = 'middle';
    T('GAS', -27, 16.9, 36); T('ELECTRIC', 27, 16.9, 36, 0.96); T('ON', -27, -19.2, 34); T('RESET', 0, -19.2, 33); T('ON', 27, -19.2, 34); T('WATER HEATER', 8.2, -23.9, 34, 1.10);
    q.fillRect(158, 508, 126, 62); q.strokeStyle = '#0d0d0e'; q.lineWidth = 11; q.lineJoin = 'round'; q.beginPath(); q.moveTo(268, 522); q.lineTo(196, 522); q.quadraticCurveTo(180, 522, 184, 538); q.lineTo(258, 541); q.quadraticCurveTo(262, 557, 246, 557); q.lineTo(172, 557); q.stroke(); q.strokeStyle = '#b9bcbe'; q.lineWidth = 6; q.beginPath(); q.moveTo(30, 297 + 294); q.lineTo(710, 297 + 294); q.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.0740, 0.0595), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.z = 0.0002; m.userData.noPick = true; g.add(m); }
  const gas = rocker({ w: 0.0105, h: 0.0190, bezel: false }); gas.group.position.set(-0.0270, -0.0012, 0.0020); g.add(gas.group);
  const el = rocker({ w: 0.0105, h: 0.0190, bezel: false }); el.group.position.set(0.0270, -0.0012, 0.0020); g.add(el.group);
  const reset = new THREE.Mesh(boxGeo(0.0106, 0.0200, 0.0060, { r: 0.0020 }), new THREE.MeshStandardMaterial({ color: 0x7d2230, emissive: 0xff2010, emissiveIntensity: 0, roughness: 0.35 }));
  reset.position.set(0, -0.0012, 0.0038); g.add(reset);
  // white sticker right under the plate, on the panel: three lines, all in red
  const c = document.createElement('canvas'); c.width = 480; c.height = 220;
  const x2 = c.getContext('2d'); x2.fillStyle = '#f4f2ee'; x2.fillRect(0, 0, 480, 220);
  x2.fillStyle = x2.strokeStyle = '#b4142a'; x2.lineJoin = 'round'; x2.textAlign = 'center'; const red = (t, y, w, px, bold) => { x2.font = `900 ${px}px Arial, Helvetica, sans-serif`; x2.lineWidth = bold; x2.fillText(t, 240, y, w); x2.strokeText(t, 240, y, w); }; red('WARNING', 84, 336, 80, 6); red('TURN HOT WATER', 146, 344, 64, 4); red('OFF BEFORE DRIVING', 202, 398, 64, 4);
  const st = new THREE.CanvasTexture(c); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 8;
  const sg = new THREE.ShapeGeometry(roundedRectShape(0.0480, 0.0220, 0.0022), 4), su = sg.attributes.uv, sp = sg.attributes.position; for (let i = 0; i < su.count; i++) su.setXY(i, sp.getX(i) / 0.0480 + 0.5, sp.getY(i) / 0.0220 + 0.5);
  const sticker = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: st, roughness: 0.5 }));
  sticker.position.set(0.0035, -0.0538, 0.0006 - OUT); sticker.userData.noPick = true; g.add(sticker);

  const w = { gasSw: false, elecSw: false, lockout: false, noGasTime: 0 };
  ctx.waterHeaterPanel = w;
  const apply = () => {
    sys.waterHeater.gas = w.gasSw && !w.lockout;
    sys.waterHeater.electric = w.elecSw;
    gas.set(w.gasSw); el.set(w.elecSw);
    reset.material.emissiveIntensity = w.lockout ? 3 : 0;
  };
  registerInteractable(gas.group, {
    id: 'water.heater.gas', label: 'Water heater — GAS', group: G,
    action: () => { w.gasSw = !w.gasSw; w.noGasTime = 0; playSfx('switch', g, { zone: 'camper' }); apply(); },
    state: () => (!w.gasSw ? 'Off' : w.lockout ? 'LOCKOUT (press reset)' : sys.waterHeater.burning ? `Burning · ${Math.round(sys.waterHeater.tempF)}°F` : `On · ${Math.round(sys.waterHeater.tempF)}°F`),
    verb: () => (w.gasSw ? 'Turn off' : 'Turn on'),
  });
  registerInteractable(el.group, {
    id: 'water.heater.electric', label: 'Water heater — ELECTRIC', group: G,
    action: () => { w.elecSw = !w.elecSw; playSfx('switch', g, { zone: 'camper' }); apply(); },
    state: () => (!w.elecSw ? 'Off' : has120V() ? `On · ${Math.round(sys.waterHeater.tempF)}°F` : 'On — no 120V (shore/generator)'),
    verb: () => (w.elecSw ? 'Turn off' : 'Turn on'),
  });
  registerInteractable(reset, {
    id: 'water.heater.reset', label: 'Water heater — RESET', group: G,
    action: () => { playSfx('click', g, { zone: 'camper' }); w.lockout = false; w.noGasTime = 0; apply(); },
    state: () => (w.lockout ? 'Red — locked out' : 'OK'), verb: () => 'Press reset',
  });
  app.onUpdate((dt) => {
    // DSI ignition: 3 tries over ~6 s with no propane / no 12V → lockout
    if (w.gasSw && !w.lockout && (!hasPropane() || !has12V())) { w.noGasTime += dt; if (w.noGasTime > 6) { w.lockout = true; apply(); } }
    else w.noGasTime = 0;
  });
  apply();
}
