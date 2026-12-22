// Contoure stainless RV microwave in the forward kitchen upper (photo 3091).
// Left-hinged black-glass door, green LED clock / countdown, keypad, interior
// light, rotating glass turntable, magnetron hum, 3 beeps when done. Needs
// 120 V (shore power or generator) — exactly like the real one.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { playSfx, toneLoop, noiseLoop } from '../../../core/audio.js';
import { has120V } from '../../../core/systems.js';
import { lmat, meshBox, boxGeo, lcd } from '../kit.js';

export function buildMicrowave(ctx) {
  const { app } = ctx;
  const bay = ctx.microwaveBay;
  if (!bay) return null;
  const run = bay.run;
  const W = 0.515, H = 0.27, D = Math.min(0.38, bay.depth - 0.02);
  const cx = (bay.x[0] + bay.x[1]) / 2 - 0.02, y0 = bay.y0 + 0.005;
  const g = new THREE.Group(); g.userData.mergeKids = true; g.position.set(cx, y0 + H / 2, -0.012); run.add(g);
  const steel = mat('stainless');
  // shell (open front) + cavity
  const shell = new THREE.Group(); g.add(shell);
  // shell panels butt together (top/bottom between the sides, back between all four): no shared faces
  shell.add(meshBox(W - 0.02, 0.01, D, steel, [0, H / 2 - 0.005, -D / 2]));
  shell.add(meshBox(W - 0.02, 0.01, D, steel, [0, -H / 2 + 0.005, -D / 2]));
  shell.add(meshBox(0.01, H, D, steel, [-W / 2 + 0.005, 0, -D / 2]));
  shell.add(meshBox(0.01, H, D, steel, [W / 2 - 0.005, 0, -D / 2]));
  shell.add(meshBox(W - 0.02, H - 0.02, 0.01, steel, [0, 0, -D + 0.005]));
  const cavW = W * 0.68, cavM = new THREE.MeshStandardMaterial({ color: 0xc9c7c0, roughness: 0.55, emissive: 0xffe9b0, emissiveIntensity: 0 });
  const cav = new THREE.Mesh(boxGeo(cavW, H - 0.04, D - 0.03), cavM);
  cav.material.side = THREE.BackSide; cav.position.set(-W / 2 + 0.012 + cavW / 2, 0, -D / 2 - 0.01); g.add(cav);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.006, 40), new THREE.MeshPhysicalMaterial({ color: 0xe6f0f2, roughness: 0.05, transparent: true, opacity: 0.55 }));
  plate.position.set(cav.position.x, -H / 2 + 0.03, cav.position.z); g.add(plate);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.032, 0.09, 18), new THREE.MeshStandardMaterial({ color: 0x8a2b2b, roughness: 0.4 }));
  mug.position.set(0.04, 0.05, 0); plate.add(mug);
  // control panel (right)
  const panelX = W / 2 - (W - cavW - 0.02) / 2 - 0.005;
  g.add(meshBox(W - cavW - 0.02, H - 0.01, 0.012, new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.3 }), [panelX, 0, 0.002]));
  const disp = lcd(0.075, 0.028, 150, 56, { glow: 0.9 }); disp.mesh.position.set(panelX, H / 2 - 0.04, 0.0095); g.add(disp.mesh);
  const keys = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) { const k = meshBox(0.022, 0.014, 0.003, new THREE.MeshStandardMaterial({ color: 0x9a9da1, metalness: 0.6, roughness: 0.35 }), [panelX - 0.028 + c * 0.028, H / 2 - 0.08 - r * 0.026, 0.009], { cast: false }); g.add(k); keys.push(k); }
  const startKey = keys[13], stopKey = keys[12];
  startKey.material = new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 0.35 });
  stopKey.material = new THREE.MeshStandardMaterial({ color: 0x8a2420, roughness: 0.35 });
  // door (black glass window in a stainless frame), hinged on the left
  const pivot = new THREE.Group(); pivot.position.set(-W / 2, 0, 0.004); g.add(pivot);
  const dW = cavW + 0.02;
  pivot.add(meshBox(dW, H - 0.006, 0.02, steel, [dW / 2, 0, 0.01]));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(dW - 0.06, H - 0.07), new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.05, transparent: true, opacity: 0.82, clearcoat: 1 }));
  glass.position.set(dW / 2 - 0.005, 0, 0.0215); pivot.add(glass);
  const logo = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 20; const x = c.getContext('2d'); x.fillStyle = '#ddd'; x.font = 'bold 15px serif'; x.textAlign = 'center'; x.fillText('CONTOURE', 64, 16); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.009), new THREE.MeshBasicMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.set(dW / 2, -H / 2 + 0.018, 0.0205); m.userData.noPick = true; return m; })();
  pivot.add(logo);
  const door = new Actuator({ duration: 0.55, ease: ease.out, apply: (t) => { pivot.rotation.y = -t * 1.75; }, onStart: (tg) => playSfx(tg ? 'latch' : 'click', g, { zone: 'camper', volume: 0.5 }), onArrive: (tg) => { if (!tg) playSfx('thunk', g, { zone: 'camper', volume: 0.4 }); } });

  const hum = toneLoop({ type: 'sawtooth', frequency: 120, gain: 0.05, object: g, zone: 'camper', filter: { type: 'lowpass', frequency: 420 } });
  const fan = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 900, Q: 0.6 }], gain: 0.25, object: g, zone: 'camper' });
  const st = { remaining: 0, running: false };
  const start = () => {
    if (!has120V()) { flash('Microwave needs 120 V — plug in shore power or start the generator'); return; }
    if (door.target > 0.5) { flash('Close the microwave door first'); playSfx('beep', g, { zone: 'camper', volume: 0.3 }); return; }
    st.remaining += 30; st.running = true; playSfx('beep', g, { zone: 'camper', volume: 0.35 });
  };
  const stop = () => { st.running = false; st.remaining = 0; playSfx('beep', g, { zone: 'camper', volume: 0.35 }); };
  registerInteractable([...keys, disp.mesh], {
    id: 'kitchen.microwave', label: 'Microwave (Contoure)', group: 'Kitchen',
    action: start,
    state: () => (!has120V() ? 'No 120 V' : st.running ? `Cooking ${fmt(st.remaining)}` : 'Ready'),
    verb: () => 'Start / +30 s',
    extra: [{ label: 'Stop', action: stop }],
  });
  pivot.userData.entry = registerInteractable([glass, pivot.children[0], logo], {
    id: 'kitchen.microwaveDoor', label: 'Microwave door', group: 'Kitchen',
    action: () => { if (door.target < 0.5 && st.running) { st.running = false; } door.toggle(); },
    state: () => (door.target > 0.5 ? 'Open' : 'Closed'), verb: () => (door.target > 0.5 ? 'Close' : 'Open'),
    enabled: () => (!ctx.microwaveLid || (ctx.microwaveLid.act.target > 0.5 && ctx.microwaveLid.act.value > 0.8) ? true : 'Open the microwave cabinet first'),
  });
  ctx.microwaveDoorOut = () => door.target > 0.5 || door.value > 0.02;
  let acc = 0;
  app.onUpdate((dt) => {
    const power = has120V();
    if (!power && st.running) st.running = false;
    if (st.running) {
      st.remaining -= dt;
      plate.rotation.y += dt * 0.9;
      if (st.remaining <= 0) { st.running = false; st.remaining = 0; [0, 450, 900].forEach((d) => setTimeout(() => playSfx('beep', g, { zone: 'camper', volume: 0.5 }), d)); }
    }
    const lit = power && (st.running || door.value > 0.05);
    cavM.emissiveIntensity = lit ? 0.6 : 0;
    hum.setLevel(st.running ? 1 : 0); fan.setLevel(st.running ? 1 : 0);
    acc += dt; if (acc < 0.25) return; acc = 0;
    const c = disp.ctx; c.fillStyle = '#000'; c.fillRect(0, 0, 150, 56);
    disp.mat.emissiveIntensity = power ? 0.9 : 0;
    if (power) { c.fillStyle = '#39ff6a'; c.font = 'bold 40px monospace'; c.textAlign = 'center'; c.fillText(st.running || st.remaining > 0 ? fmt(st.remaining) : clock(app), 75, 44); }
    disp.update();
  });
  return { start, stop };
}
const fmt = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`;
function clock(app) { const f = app.timeOfDay; const h = Math.floor(f * 24), m = Math.floor((f * 24 - h) * 60); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`; }
