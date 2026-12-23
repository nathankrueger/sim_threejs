// ~24" Jensen LED TV on a double-jointed articulating arm mounted on the
// forward face of the kitchen bulkhead (photos 2796, 2802, 6178): stowed flat
// facing the bed, pulled out & angled at the bed, or swung around into the
// aisle facing the dinette. Wall plate → arm 1 → elbow → arm 2 → swivel/tilt head.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { Actuator, ease, lerp } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { playSfx, noiseLoop, toneLoop } from '../../core/audio.js';
import { has12V, setLoad } from '../../core/systems.js';
import { K, lmat, meshBox, boxGeo, lcd } from './kit.js';
import { ZONES } from '../../layout.js';

const D2R = Math.PI / 180;
const POSES = {
  opening: { a0: 70 * D2R, a1: 78 * D2R, psi: 180 * D2R, tilt: 0, label: 'In the bed opening (facing the aisle)' },   // 3085, 2796, 3086
  stowed:  { a0: 90 * D2R, a1: -90 * D2R, psi: 0, tilt: 0, label: 'Stowed flat against the wall' },
  bed:     { a0: 20 * D2R, a1: 70 * D2R, psi: 45 * D2R, tilt: -0.08, label: 'Out — angled at bed' },
  dinette: { a0: 70 * D2R, a1: 128 * D2R, psi: 145 * D2R, tilt: -0.05, label: 'Swung out — facing dinette' },
};

export function buildTV(ctx) {
  const { app, root } = ctx;
  const G = 'Media';
  const L1 = 0.24, L2 = 0.18;
  const J0 = new THREE.Vector3(K.bedEdgeX + 0.018, K.PLAT + 0.64, 0.80);  // plate on the cabover side of the radio bulkhead next to the opening (3086), TV clears the cubby below (3089)
  const black = lmat('black'), dark = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.45, metalness: 0.3 });

  // wall plate
  const plate = meshBox(0.012, 0.2, 0.09, dark, [J0.x - 0.006, J0.y, J0.z]);
  root.add(plate);
  const base = new THREE.Group(); base.position.copy(J0); root.add(base);
  const knuckle = (r = 0.018, h = 0.05) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), dark);
  base.add(knuckle(0.02, 0.07));
  // arm 1
  const arm1 = new THREE.Group(); base.add(arm1);
  arm1.add(meshBox(L1, 0.032, 0.028, dark, [L1 / 2, 0.018, 0], { r: 0.008 }));
  const elbow = new THREE.Group(); elbow.position.set(L1, 0, 0); arm1.add(elbow);
  elbow.add(knuckle(0.019, 0.075));
  // arm 2 (stacked lower)
  const arm2 = new THREE.Group(); elbow.add(arm2);
  arm2.add(meshBox(L2, 0.03, 0.026, dark, [L2 / 2, -0.018, 0], { r: 0.008 }));
  const head = new THREE.Group(); head.position.set(L2, 0, 0); arm2.add(head);
  head.add(knuckle(0.017, 0.06));
  const tilt = new THREE.Group(); head.add(tilt);
  tilt.add(meshBox(0.03, 0.1, 0.1, dark, [0.02, 0, 0]));
  // TV
  const tv = new THREE.Group(); tv.position.set(0.06, 0.0, 0); tilt.add(tv);
  const W = 0.556, H = 0.335;
  const body = new THREE.Mesh(boxGeo(0.04, H, W, { r: 0.006 }), mat('plasticBlackGloss'));
  body.castShadow = true;
  tv.add(body);
  tv.add(meshBox(0.03, H * 0.6, W * 0.6, black, [-0.03, 0, 0]));
  const scr = lcd(W - 0.02, H - 0.028, 512, 300, { glow: 0.9 });
  scr.mesh.rotation.y = Math.PI / 2;
  scr.mesh.position.set(0.0215, 0.004, 0);
  tv.add(scr.mesh);
  const logo = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 24; const g = c.getContext('2d'); g.fillStyle = '#bbb'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.fillText('JENSEN', 64, 19); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.009), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.rotation.y = Math.PI / 2; m.position.set(0.0212, -H / 2 + 0.008, 0); m.userData.noPick = true; return m; })();
  tv.add(logo);
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.002, 8), new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff2000, emissiveIntensity: 1.2 }));
  led.rotation.y = Math.PI / 2; led.position.set(0.0215, -H / 2 + 0.008, W / 2 - 0.03); tv.add(led);

  // ---- pose blending
  const cur = { ...POSES.stowed };                                       // starts stowed (user)
  let from = { ...cur }, to = { ...cur }, poseName = 'stowed';
  const applyPose = (p) => {
    arm1.rotation.y = p.a0;
    arm2.rotation.y = p.a1 - p.a0;
    head.rotation.y = p.psi - p.a1;
    tilt.rotation.z = p.tilt;
  };
  applyPose(cur);
  const move = new Actuator({
    duration: 1.9, ease: ease.inOutCubic,
    apply: (t) => {
      // swing arm1 first, then arm2/head catch up — reads like a hand pulling it out
      const a = Math.min(1, t * 1.25), b = Math.max(0, t * 1.25 - 0.25);
      cur.a0 = lerp(from.a0, to.a0, a); cur.a1 = lerp(from.a1, to.a1, b); cur.psi = lerp(from.psi, to.psi, b); cur.tilt = lerp(from.tilt, to.tilt, t);
      applyPose(cur);
    },
    onArrive: () => playSfx('click', tv, { zone: 'camper', volume: 0.4 }),
  });
  const goPose = (name) => {
    if (name === poseName && !move.moving) return;
    from = { ...cur }; to = { ...POSES[name] }; poseName = name;
    move.set(0, { instant: true }); move.set(1);
    playSfx('drawer', tv, { zone: 'camper', volume: 0.3 });
  };
  registerInteractable([plate, arm1.children[0], arm2.children[0], body], {
    id: 'tv.arm', label: 'TV swing arm', group: G,
    action: () => goPose(poseName === 'stowed' ? 'opening' : 'stowed'),
    state: () => POSES[poseName].label + (move.moving ? ' (moving)' : ''),
    verb: () => (poseName === 'stowed' ? 'Swing out' : 'Stow against the wall'),
    extra: [{ label: 'Stow', action: () => goPose('stowed') }, { label: 'In opening', action: () => goPose('opening') }, { label: 'Face bed', action: () => goPose('bed') }, { label: 'Face dinette', action: () => goPose('dinette') }],
  });

  // ---- power / screen content / sound
  const st = { on: false, ch: 0, boot: 0 };
  const channels = ['Montana Outdoors', 'Weather', 'Trail Cam'];
  const pad = toneLoop({ type: 'sine', frequency: 196, gain: 0.04, object: tv, zone: 'camper', refDistance: 0.8 });
  const pad2 = toneLoop({ type: 'sine', frequency: 247, gain: 0.03, object: tv, zone: 'camper', refDistance: 0.8 });
  const wind = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 600, Q: 0.4 }], gain: 0.12, object: tv, zone: 'camper', refDistance: 0.8 });
  const power = (on) => {
    if (on && !has12V()) { flash('No 12V power'); return; }
    st.on = on; st.boot = on ? 2.2 : 0;
    playSfx('beep', tv, { zone: 'camper', volume: 0.3 });
  };
  app.devices.tv = { power, isOn: () => st.on };
  registerInteractable([scr.mesh, led], {
    id: 'tv.power', label: 'TV power', group: G,
    action: () => power(!st.on),
    state: () => (st.on ? `On · ${channels[st.ch]}` : 'Off'),
    verb: () => (st.on ? 'Turn off' : 'Turn on'),
    extra: [{ label: 'Ch +', action: () => { if (st.on) st.ch = (st.ch + 1) % channels.length; } }],
  });

  const g = scr.ctx, w = scr.canvas.width, h = scr.canvas.height;
  let acc = 0;
  app.onUpdate((dt, t) => {
    if (st.on && !has12V()) st.on = false;
    led.material.emissive.setHex(st.on ? 0x30a0ff : 0xff2000);
    led.material.emissiveIntensity = has12V() ? 1.5 : 0;
    scr.mat.emissiveIntensity = st.on ? 0.9 : 0;
    setLoad('tv', st.on ? 2.5 : 0);
    const vol = st.on && st.boot <= 0 ? 1 : 0;
    pad.setLevel(vol * (0.6 + 0.4 * Math.sin(t * 0.3))); pad2.setLevel(vol * (0.5 + 0.5 * Math.sin(t * 0.21 + 1)));
    pad.setFreq([196, 220, 174.6, 196][Math.floor(t / 4) % 4]); pad2.setFreq([247, 277, 220, 294][Math.floor(t / 4) % 4]);
    wind.setLevel(vol * (st.ch === 0 ? 0.8 : 0.2));
    if (!st.on) return;
    st.boot -= dt;
    acc += dt;
    if (acc < 1 / 15) return;
    acc = 0;
    if (st.boot > 0) {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      g.fillStyle = `rgba(220,230,240,${Math.min(1, (2.2 - st.boot) * 1.2)})`; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.fillText('JENSEN', w / 2, h / 2 + 18);
      scr.update(); return;
    }
    drawChannel(g, w, h, st.ch, t, channels[st.ch]);
    scr.update();
  });
  return { goPose, power, pose: () => poseName };
}

function drawChannel(g, w, h, ch, t, name) {
  if (ch === 1) { // weather map
    g.fillStyle = '#123a6b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2c6e3f'; g.beginPath(); g.moveTo(40, 60); g.lineTo(470, 40); g.lineTo(480, 250); g.lineTo(60, 270); g.fill();
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(120,220,120,${0.25 + 0.15 * Math.sin(t + i)})`; g.beginPath(); g.ellipse(150 + i * 50 + Math.sin(t * 0.5 + i) * 20, 120 + (i % 3) * 40, 60, 30, 0.3, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.textAlign = 'left'; g.fillText('BOZEMAN  58°', 20, 290 - 12); g.fillText('WEST YELLOWSTONE  41°', 250, 290 - 12);
  } else if (ch === 2) { // trail cam: dim night-vision forest
    g.fillStyle = '#101810'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { const x = (i * 41 + 13) % w; g.fillStyle = `rgba(90,130,90,${0.4 + (i % 3) * 0.15})`; g.fillRect(x, 0, 10 + (i % 4) * 6, h); }
    const ex = (t * 30) % (w + 100) - 50; g.fillStyle = 'rgba(200,230,200,0.85)'; g.beginPath(); g.ellipse(ex, 210, 34, 18, 0, 0, 7); g.fill(); g.fillRect(ex + 22, 180, 8, 22);
    g.fillStyle = '#9f9'; g.font = '16px monospace'; g.textAlign = 'left'; g.fillText(`CAM 2  ${new Date().toLocaleTimeString()}`, 12, 22);
  } else { // mountain scenery with parallax + clouds
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#4f86c6'); sky.addColorStop(1, '#bcd4e8'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { const cx = ((t * (6 + i * 3) + i * 160) % (w + 200)) - 100; g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(cx, 50 + i * 18, 60, 16, 0, 0, 7); g.fill(); }
    const ridge = (yb, amp, col, sp, f) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, yb - amp * (0.5 + 0.5 * Math.sin((x + t * sp) * f) * Math.sin((x + t * sp) * f * 2.3 + 1))); g.lineTo(w, h); g.fill(); };
    ridge(170, 90, '#7a8ea6', 4, 0.012); ridge(205, 60, '#3f5f45', 10, 0.02); ridge(250, 40, '#24402a', 22, 0.035);
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = 'bold 16px sans-serif'; g.textAlign = 'left'; g.fillText(name.toUpperCase(), 14, h - 14);
  }
}
