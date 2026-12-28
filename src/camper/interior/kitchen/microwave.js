// Contoure stainless RV microwave in the forward kitchen upper (photo 3091).
// Left-hinged door in one sheet of black glass, opened by the big push button; green LED countdown, printed keypad, interior
// light, rotating glass turntable, magnetron hum, 3 beeps when done. Needs
// 120 V (shore power or generator) — exactly like the real one.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { playSfx, toneLoop, noiseLoop } from '../../../core/audio.js';
import { has120V } from '../../../core/systems.js';
import { lmat, meshBox, boxGeo, mergeAt, lcd } from '../kit.js';

export function buildMicrowave(ctx) {
  const { app } = ctx;
  const bay = ctx.microwaveBay;
  if (!bay) return null;
  const run = bay.run, SET = 0.038;                                                 // stands a little back from the cabinet's face
  const W = 0.440, H = 0.240, D = Math.min(0.36, bay.depth - SET - 0.03), dW = W * 0.824, TK = 0.030, FOOT = 0.010;      // 44 x 24 cm: 4 cm of room on either side, where the door's struts are, 6 cm above it (3091)
  const cx = (bay.x[0] + bay.x[1]) / 2 + 0.002, y0 = bay.y0 + 0.0003 + FOOT;
  const g = new THREE.Group(); g.userData.mergeKids = true; g.position.set(cx, y0 + H / 2, -SET); run.add(g);
  const steel = mat('stainless').clone(), paint = lmat('blackMatte'), std = (o) => new THREE.MeshStandardMaterial(o);
  steel.name = 'mwSteel'; steel.metalness = 0.72; steel.color.setRGB(0.80, 0.79, 0.77);      // brushed, it scatters the lamps' light: pale strips above and below the black glass even in a dim cabinet (3091)
  // ---- body behind the front: black painted shell, light enamel cavity, glass plate on its ring
  const zb = -TK, bw = W - 0.008, bh = H - 0.008, cavW = W * 0.665, cavH = H - 0.050, cavX = -W / 2 + 0.026 + cavW / 2, cavD = D - TK - 0.03;
  for (const [w, h, d, x, y, z] of [[bw, 0.008, D - TK, 0, bh / 2 - 0.004, zb - (D - TK) / 2], [bw, 0.008, D - TK, 0, -bh / 2 + 0.004, zb - (D - TK) / 2], [0.008, bh - 0.016, D - TK, -bw / 2 + 0.004, 0, zb - (D - TK) / 2], [0.008, bh - 0.016, D - TK, bw / 2 - 0.004, 0, zb - (D - TK) / 2], [bw - 0.016, bh - 0.016, 0.008, 0, 0, -D + 0.004]]) g.add(meshBox(w, h, d, paint, [x, y, z], { r: 0.0015 }));
  for (const [x, z] of [[-1, -0.05], [1, -0.05], [-1, -D + 0.05], [1, -D + 0.05]]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, FOOT + 0.0046, 18), lmat('black')); f.position.set(x * (W / 2 - 0.045), -H / 2 - FOOT / 2 + 0.0021, z); g.add(f); }
  { // the mask round the cavity mouth that the door closes on
    const s = new THREE.Shape([[-bw / 2 + 0.008, -bh / 2 + 0.008], [bw / 2 - 0.008, -bh / 2 + 0.008], [bw / 2 - 0.008, bh / 2 - 0.008], [-bw / 2 + 0.008, bh / 2 - 0.008]].map((q) => new THREE.Vector2(...q))), x0 = cavX - cavW / 2 - 0.0006, x1 = cavX + cavW / 2 + 0.0006, yh = cavH / 2 + 0.0006;
    s.holes.push(new THREE.Path([[x0, -yh], [x0, yh], [x1, yh], [x1, -yh]].map((q) => new THREE.Vector2(...q)))); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false }), std({ name: 'mwMask', color: 0x3a3b3d, roughness: 0.5 })); m.position.z = zb - 0.006; g.add(m); }
  const cavM = std({ name: 'mwCavity', color: 0xc6c5c0, roughness: 0.45, emissive: 0xffe9b0, emissiveIntensity: 0, side: THREE.BackSide });
  const cav = new THREE.Mesh(boxGeo(cavW, cavH, cavD), cavM); cav.position.set(cavX, 0, zb - 0.002 - cavD / 2); g.add(cav);
  g.add(meshBox(0.003, 0.085, 0.105, std({ name: 'mwWaveguide', color: 0xa9a398, roughness: 0.8 }), [cavX + cavW / 2 - 0.0022, 0.01, cav.position.z], { cast: false }));      // mica cover on the right wall
  const glassy = new THREE.MeshPhysicalMaterial({ name: 'mwPlate', color: 0xe6f0f2, roughness: 0.05, transparent: true, opacity: 0.42, clearcoat: 1, side: THREE.DoubleSide });
  const plate = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.095, 0], [0.108, 0.003], [0.119, 0.009], [0.120, 0.011], [0.117, 0.011], [0.106, 0.0055], [0.094, 0.004], [0, 0.004]].map(([r, y]) => new THREE.Vector2(r, y)), 56), glassy); plate.position.set(cavX, -cavH / 2 + 0.013, cav.position.z); g.add(plate);
  const ring = new THREE.Mesh(mergeAt([[new THREE.TorusGeometry(0.078, 0.003, 8, 40).rotateX(Math.PI / 2), [0, 0, 0]], ...[0, 1, 2].map((k) => [new THREE.CylinderGeometry(0.0066, 0.0066, 0.007, 14).rotateX(Math.PI / 2).rotateY(k * Math.PI * 2 / 3), [Math.sin(k * Math.PI * 2 / 3) * 0.078, 0, Math.cos(k * Math.PI * 2 / 3) * 0.078]])]), std({ color: 0xd9d9d4, roughness: 0.5 })); ring.position.set(cavX, -cavH / 2 + 0.0065, cav.position.z);      // its three rollers stand on the floor and carry the plate (inferred)
  g.add(ring);

  // ---- control column: brushed surround, black membrane panel, the big door button under it (3091)
  const colW = W - dW - 0.002, colX = W / 2 - colW / 2, pw = colW * 0.72, py0 = H * 0.5 - H * 0.808, py1 = H * 0.5 - H * 0.107, bh2 = H * 0.112, by = -H / 2 + H * 0.090;
  g.add(meshBox(colW, H, TK, steel, [colX, 0, -TK / 2], { r: 0.004 }));
  const panelTex = (() => {
    const c = document.createElement('canvas'); c.width = 384; c.height = 960; const x = c.getContext('2d'), ink = '#a9adb0'; x.fillStyle = '#060607'; x.fillRect(0, 0, 384, 960); x.textAlign = 'center'; x.strokeStyle = x.fillStyle = ink; x.lineWidth = 3;
    const cols = [84, 192, 300];
    for (let r = 0; r < 2; r++) cols.forEach((cx2, i) => { const y = 262 + r * 82; x.globalAlpha = 0.85; x.beginPath(); if ((r + i) % 3 === 0) { x.moveTo(cx2 - 17, y + 13); x.lineTo(cx2 - 11, y - 12); x.lineTo(cx2 + 11, y - 12); x.lineTo(cx2 + 17, y + 13); x.closePath(); } else if ((r + i) % 3 === 1) x.ellipse(cx2, y, 20, 12, 0, 0, 7); else x.roundRect(cx2 - 18, y - 11, 36, 22, 6); x.stroke(); x.fillRect(cx2 - 24, y + 22, 48, 4); });
    x.font = '600 20px Arial'; [['TIME COOK', 'POWER', 'CLOCK'], ['TIMER', 'DEFROST', 'MEMORY']].forEach((row, r) => row.forEach((t, i) => { x.globalAlpha = 0.8; x.save(); x.translate(cols[i], 446 + r * 52); x.scale(0.72, 1); x.fillText(t, 0, 0); x.restore(); }));
    x.globalAlpha = 0.95; x.font = '500 46px Arial'; ['1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach((t, i) => x.fillText(t, cols[i % 3], 580 + Math.floor(i / 3) * 78)); x.fillText('0', cols[1], 580 + 234);
    x.font = '600 20px Arial'; x.fillText('STOP', cols[0], 806); x.fillText('START', cols[2], 806); x.globalAlpha = 0.5; x.strokeRect(cols[0] - 44, 776, 88, 48); x.strokeRect(cols[2] - 44, 776, 88, 48);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(pw, py1 - py0), new THREE.MeshPhysicalMaterial({ name: 'mwPanel', map: panelTex, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 })); panel.position.set(colX, (py0 + py1) / 2, 0.0006); g.add(panel);
  const disp = lcd(pw * 0.62, pw * 0.27, 150, 64, { glow: 0.9 }); disp.mesh.position.set(colX + pw * 0.05, py1 - pw * 0.27, 0.0012); g.add(disp.mesh);
  g.add(meshBox(pw + 0.003, bh2 + 0.003, 0.002, lmat('black'), [colX, by, 0.0002], { cast: false }));
  const push = meshBox(pw, bh2, 0.006, steel, [colX, by, 0.0018], { r: 0.0022 }); g.add(push);

  // ---- door: one sheet of black glass between a brushed top strip and a deeper bottom strip, hinged on the left
  const pivot = new THREE.Group(); pivot.position.set(-W / 2, 0, 0); g.add(pivot);
  const top = H * 0.085, bot = H * 0.135, gy0 = -H / 2 + bot, gy1 = H / 2 - top, gh = gy1 - gy0, wx = [dW * 0.180, dW * 0.835], wy = [gy0 + gh * 0.17, gy1 - gh * 0.17];
  const LAP = 0.0065;      // the strips run on behind the glass, so that it ends on flat steel: their rounded inner edge, a pixel wide, broke up into dashes (user). The black back lies 0.8 mm over them: in one plane with them it was torn along both edges (owner, 813)
  pivot.add(meshBox(dW, top + LAP, TK, steel, [dW / 2, H / 2 - (top + LAP) / 2, -TK / 2], { r: 0.004 }), meshBox(dW, bot + LAP, TK, steel, [dW / 2, -H / 2 + (bot + LAP) / 2, -TK / 2], { r: 0.004 }), meshBox(0.003, gh, TK - 0.001, steel, [0.0015, (gy0 + gy1) / 2, -TK / 2]));
  const frameShape = (z0, d, m, name) => { const x1 = dW - 0.0006, s = new THREE.Shape([[0.003, gy0], [x1, gy0], [x1, gy1], [0.003, gy1]].map((q) => new THREE.Vector2(...q))); s.holes.push(new THREE.Path([[wx[0], wy[0]], [wx[0], wy[1]], [wx[1], wy[1]], [wx[1], wy[0]]].map((q) => new THREE.Vector2(...q)))); const q = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), m); q.position.z = z0; q.name = name; pivot.add(q); return q; };
  const back = frameShape(-TK - 0.0008, 0.0268, std({ name: 'mwDoorBack', color: 0x2a2b2d, roughness: 0.55 }), 'mwDoorBack');
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(dW - 0.003, gh), new THREE.MeshPhysicalMaterial({ name: 'mwGlass', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, side: THREE.DoubleSide, map: (() => {
    // black all over; in the window the perforated screen shows faintly, and the lit oven shines through its holes
    const c = document.createElement('canvas'); c.width = 1536; c.height = Math.round(1536 * gh / (dW - 0.003)); const x = c.getContext('2d'), k = c.width / (dW - 0.003), X = (v) => (v - 0.003) * k, Y = (v) => (gy1 - v) * k; x.fillStyle = '#050506'; x.fillRect(0, 0, c.width, c.height);
    const [a, b2, w, h] = [X(wx[0]), Y(wy[1]), (wx[1] - wx[0]) * k, (wy[1] - wy[0]) * k]; x.clearRect(a, b2, w, h); x.fillStyle = 'rgba(16,16,17,0.90)'; x.fillRect(a, b2, w, h); const p = 8; x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,0.55)'; for (let j = 0; j * p < h; j++) for (let i = 0; i * p < w; i++) { x.beginPath(); x.arc(a + (i + (j % 2) / 2) * p + 3, b2 + j * p + 4, 2.5, 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#cfd2d3'; x.textAlign = 'center'; x.font = '700 50px "Times New Roman", serif'; x.fillText('CONTOURE', X(dW * 0.515), c.height - 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; })() }));
  sheet.position.set(0.003 + (dW - 0.003) / 2, (gy0 + gy1) / 2, 0.0006); sheet.name = 'mwGlass'; pivot.add(sheet);
  for (const y of [0.05, -0.05]) pivot.add(meshBox(0.004, 0.012, 0.016, lmat('black'), [dW - 0.012, y, -TK - 0.006], { cast: false }));                // the two latch hooks
  const door = new Actuator({ duration: 0.55, ease: ease.out, apply: (t) => { pivot.rotation.y = -t * 1.62; }, onStart: (tg) => playSfx(tg ? 'latch' : 'click', g, { zone: 'camper', volume: 0.5 }), onArrive: (tg) => { if (!tg) playSfx('thunk', g, { zone: 'camper', volume: 0.4 }); } });

  const hum = toneLoop({ type: 'sawtooth', frequency: 120, gain: 0.05, object: g, zone: 'camper', filter: { type: 'lowpass', frequency: 420 } });
  const fan = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 900, Q: 0.6 }], gain: 0.25, object: g, zone: 'camper' });
  const st = { remaining: 0, running: false };
  const start = () => {
    if (!has120V()) { flash('Microwave needs 120 V — plug in shore power or start the generator'); return; }
    if (door.target > 0.5) { flash('Close the microwave door first'); playSfx('beep', g, { zone: 'camper', volume: 0.3 }); return; }
    st.remaining += 30; st.running = true; playSfx('beep', g, { zone: 'camper', volume: 0.35 });
  };
  const stop = () => { st.running = false; st.remaining = 0; playSfx('beep', g, { zone: 'camper', volume: 0.35 }); };
  registerInteractable([panel, disp.mesh], {
    id: 'kitchen.microwave', label: 'Microwave (Contoure)', group: 'Kitchen',
    action: start,
    state: () => (!has120V() ? 'No 120 V' : st.running ? `Cooking ${fmt(st.remaining)}` : 'Ready'),
    verb: () => 'Start / +30 s',
    extra: [{ label: 'Stop', action: stop }],
  });
  pivot.userData.entry = registerInteractable([...pivot.children, push], {
    id: 'kitchen.microwaveDoor', label: 'Microwave door', group: 'Kitchen',
    action: () => { if (door.target < 0.5 && st.running) { st.running = false; } door.toggle(); },
    state: () => (door.target > 0.5 ? 'Open' : 'Closed'), verb: () => (door.target > 0.5 ? 'Close' : 'Open'),
    enabled: () => (!ctx.microwaveLid || (ctx.microwaveLid.act.target > 0.5 && ctx.microwaveLid.act.value > 0.8) ? true : 'Open the microwave cabinet first'),
  });
  ctx.microwaveDoorOut = () => door.target > 0.5 || door.value > 0.02;
  let acc = 0, shown = null;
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
    acc += dt; if (acc < 0.25) return; acc = 0; const shows = power ? fmt(st.remaining) : ''; if (shows === shown) return; shown = shows;      // a new picture only when it shows something else (still.js)
    const c = disp.ctx; c.fillStyle = '#000'; c.fillRect(0, 0, 150, 64);
    disp.mat.emissiveIntensity = power ? 0.9 : 0;
    if (power) { c.fillStyle = '#39ff6a'; c.font = 'italic bold 52px monospace'; c.textAlign = 'center'; c.fillText(shows, 75, 50); }                 // 0:00 when idle, as in 3091
    disp.update();
  });
  return { start, stop };
}
const fmt = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`;
