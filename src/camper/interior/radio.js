// FURRION wall stereo on the rear-facing bulkhead at the forward end of the
// kitchen counter, just right of the wood-framed bed opening (photos 3085, 4465):
// glossy black body, FURRION logo + CD slot + eject, SEL/1·MENU, AUX/2, BT/3·RDM,
// AM/FM/4·RPT, DISC/USB/5, ⏏/6 button column, round control: silver VOLUME ring
// around a white pad (ZONE 1 / ZONE 2 / ZONE 3, ◀◀ ▶▶, ▶II, ■, mute), round power
// button, bottom strip AUX · headphone · HDMI IN · USB · RESET · MIC. Below: black
// 120 V outlet (left) and the USB/12 V "Station"; a small wooden holder box sits
// on the counter under them. Plays a generative station; ZONE 1 = the two round
// speakers in the rear dinette bench (3095), ZONE 2 = the exterior speakers on
// the passenger side, ZONE 3 = the speaker in the cabover ledge (3083).
import * as THREE from 'three';
import { registerInteractable, flash } from '../../core/interact.js';
import { audioCtx, Source, noiseBuffer, playSfx } from '../../core/audio.js';
import { has12V, setLoad } from '../../core/systems.js';
import { mat } from '../../core/materials.js';
import { K, lmat, meshBox, plate, lcd, wood, slab } from './kit.js';
import { ZONES, OPENINGS } from '../../layout.js';

const SOURCES = [
  { name: 'FM 98.3', label: 'KMMS COUNTRY', bpm: 104, key: 43, prog: [0, 7, 9, 5], hiss: 0.012 },
  { name: 'BT AUDIO', label: 'PHONE', bpm: 92, key: 45, prog: [0, 5, 7, 5], hiss: 0 },
  { name: 'AUX', label: 'AUX IN', bpm: 118, key: 40, prog: [0, 3, 5, 7], hiss: 0 },
  { name: 'USB', label: 'TRACK 01', bpm: 98, key: 47, prog: [0, 9, 5, 7], hiss: 0 },
];

function txt(parent, s, x, y, { w = 0.02, size = 16, color = '#cfcfcf', z = 0.0006, align = 'center', bold = true } = {}) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext('2d'); g.fillStyle = color; g.font = `${bold ? 'bold ' : ''}${size}px sans-serif`; g.textAlign = align; g.fillText(s, align === 'center' ? 64 : 4, 22);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.set(x, y, z); m.userData.noPick = true; parent.add(m); return m;
}

export function buildRadio(ctx) {
  const { app, root } = ctx;
  const G = 'Media';
  // mount frame on the bulkhead face (x = K.bulkX, facing the dinette): local +x = world +z
  // (toward the passenger wall), +y up, +z out of the wall (world -x)
  const RADIO = ctx.radioMount || { z: 0.95, y: K.CT + 0.255 };
  const mount = new THREE.Group(); mount.name = 'radioMount'; mount.userData.static = true;
  mount.position.set(K.bulkX - 0.001, RADIO.y, RADIO.z);
  mount.rotation.y = -Math.PI / 2;
  root.add(mount);
  const S9 = 0.93;                                  // body ≈ 0.28 × 0.144 m (outlet plate for scale, 4465)
  const g = new THREE.Group(); g.name = 'radio'; g.userData.mergeKids = true; g.scale.setScalar(S9); mount.add(g);
  const gloss = new THREE.MeshPhysicalMaterial({ color: 0x080809, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06 });
  const W = 0.30, H = 0.155;
  const body = plate(W, H, 0.04, 0.006, gloss); body.position.z = 0.04; body.name = 'radioBody'; g.add(body);
  const F = 0.0405;                                // just proud of the body face (plate face at z 0.04)
  // flat details are decals (polygonOffset) so nothing is coplanar with the glossy face
  const decal = (color, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: metal ? 0.35 : 0.85, metalness: metal, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const dBlack = decal(0x0b0b0c), dSteel = decal(0x9da0a3, 1);
  const flat = (w, h, m, x, y, z = F) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.userData.noPick = true; return q; };
  // top strip: logo, CD slot, eject
  txt(g, 'FURRION', -0.105, 0.064, { w: 0.06, size: 22, color: '#d8d8d8', z: F });
  g.add(flat(0.17, 0.003, dBlack, 0.0, 0.062), flat(0.012, 0.006, dBlack, 0.12, 0.062));
  g.add(flat(W - 0.01, 0.0015, dSteel, 0, 0.052), flat(W - 0.01, 0.0015, dSteel, 0, -0.048));
  // display (left area of the main face)
  const disp = lcd(0.09, 0.03, 270, 90, { glow: 0.8 }); disp.mesh.position.set(-0.085, 0.015, F + 0.001); g.add(disp.mesh);
  // button column (6 rows × 2)
  const COL = [['SEL', '1/MENU'], ['AUX', '2'], ['BT', '3/RDM'], ['AM/FM', '4/RPT'], ['DISC/USB', '5'], ['⏏', '6']];
  const btn = {};
  COL.forEach(([a, b], r) => {
    const y = 0.038 - r * 0.014;
    for (const [i, lbl] of [[0, a], [1, b]]) {
      const m = meshBox(0.024, 0.009, 0.003, new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.35 }), [0.0 + i * 0.026, y, F + 0.002], { cast: false });
      g.add(m); btn[lbl] = m;
      txt(g, lbl, i * 0.026, y, { w: 0.022, size: 14, z: F + 0.0037 });
    }
  });
  // round control: silver volume ring, white pad with zones/transport, power
  const cx = 0.098, cy = 0.002;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.012, 48).rotateX(Math.PI / 2), mat('satinNickel')); ring.position.set(cx, cy, F + 0.0065); ring.userData.noMerge = true; g.add(ring);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.004, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xeeeeec, roughness: 0.35 })); pad.position.set(cx, cy, F + 0.0135); g.add(pad);
  const center = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.002, 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf6f6f4, roughness: 0.3 })); center.position.set(cx, cy, F + 0.0175); g.add(center);
  [['ZONE 1', -0.024, 0.016], ['ZONE 2', 0.0, 0.028], ['ZONE 3', 0.024, 0.016], ['◀◀', -0.026, -0.002], ['▶▶', 0.026, -0.002], ['▶II', 0, 0.01], ['■', 0, -0.012], ['🔇', 0, -0.027]].forEach(([s, dx, dy]) => txt(g, s, cx + dx, cy + dy, { w: 0.022, size: 14, color: '#444', z: F + 0.016 }));
  txt(g, '−  VOLUME  +', cx, -0.057, { w: 0.05, size: 14, z: F });
  const pwr = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.005, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd0d0d0, roughness: 0.3, metalness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 }));
  pwr.position.set(0.133, 0.058, F + 0.003); g.add(pwr);
  // bottom strip jacks
  [['AUX', -0.055, 'jack'], ['🎧', -0.04, 'jack'], ['HDMI IN', -0.015, 'hdmi'], ['USB', 0.015, 'usb'], ['RESET', 0.04, 'pin'], ['MIC', 0.055, 'pin']].forEach(([s, x, k]) => {
    txt(g, s, x, -0.056, { w: 0.02, size: 13, z: F });
    g.add(k === 'hdmi' ? flat(0.014, 0.005, dBlack, x, -0.066) : k === 'usb' ? flat(0.011, 0.004, dSteel, x, -0.066) : (() => { const c = new THREE.Mesh(new THREE.CircleGeometry(k === 'jack' ? 0.0025 : 0.0008, 12), dBlack); c.position.set(x, -0.066, F); return c; })());
  });
  // 120 V outlet (black, left) + USB/12 V "Station" under the radio (4465), unscaled on the mount
  const rw = W * S9, rh = H * S9;
  const out = new THREE.Group(); out.name = 'outlet120'; out.userData.static = true; out.position.set(-rw / 2 - 0.013, -rh / 2 - 0.006 - 0.062, 0); mount.add(out);
  out.add(plate(0.078, 0.124, 0.006, 0.004, gloss));
  out.add(meshBox(0.04, 0.07, 0.004, new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.4 }), [0, 0, 0.003], { cast: false }));
  for (const oy of [0.018, -0.018]) for (const sx of [-0.006, 0.006]) out.add(flat(0.002, 0.008, dBlack, sx, oy + 0.004, 0.0052));
  const st = new THREE.Group(); st.name = 'usbStation'; st.userData.static = true; st.position.set(-rw / 2 + 0.112, -rh / 2 - 0.039, 0); mount.add(st);
  st.add(plate(0.118, 0.047, 0.006, 0.008, gloss));
  const usbRing = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 8, 24), mat('stainlessDark')); usbRing.position.set(-0.026, 0.002, 0.003); st.add(usbRing);
  for (const uy of [0.006, -0.004]) st.add(flat(0.01, 0.003, dBlack, -0.026, uy, 0.0006));
  const sock = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 8, 24), mat('chrome')); sock.position.set(0.026, 0.002, 0.003); st.add(sock);
  st.add(new THREE.Mesh(new THREE.CircleGeometry(0.009, 20), dBlack).translateZ(0.0006).translateX(0.026).translateY(0.002));
  for (const cxp of [-0.026, 0.026]) st.add(meshBox(0.018, 0.014, 0.012, lmat('black'), [cxp, 0.033, 0.007], { r: 0.004 }));
  txt(st, 'Station', -0.012, -0.019, { w: 0.022, size: 14, z: 0.0006 });
  // small wooden holder box on the counter under the outlet/Station (3085, 4465): open top, 2 dowel heads
  {
    const hx0 = -rw / 2 + 0.034, hx1 = Math.min(rw / 2 + 0.075, K.zR - 0.004 - RADIO.z), hy0 = K.CT + 0.0002 - RADIO.y, hy1 = hy0 + 0.088, hd = 0.085, t = 0.009;
    const hb = new THREE.Group(); hb.name = 'radioHolderBox'; hb.userData.static = true; mount.add(hb);
    const wm = wood();
    slab(hb, [hx0, hy0, 0.003], [hx1, hy0 + t, hd], wm);                       // bottom
    slab(hb, [hx0, hy0 + t, hd - t], [hx1, hy1, hd], wm);                        // front
    slab(hb, [hx0, hy0 + t, 0.003], [hx1, hy1 - 0.012, 0.003 + t], wm);          // back (lower, against the wall)
    slab(hb, [hx0, hy0 + t, 0.003 + t], [hx0 + t, hy1, hd - t], wm, { grain: 'z' });
    slab(hb, [hx1 - t, hy0 + t, 0.003 + t], [hx1, hy1, hd - t], wm, { grain: 'z' });
    for (const dx of [hx0 + 0.05, hx1 - 0.05]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3330, roughness: 0.6 })); d.position.set(dx, (hy0 + hy1) / 2 - 0.01, hd + 0.002); hb.add(d); }
  }

  // ---- speakers per zone (real places in the photos)
  const zone1 = ctx.dinetteSpeakers;                       // two round speakers on the front bench's table side (3095)
  const zone2 = OPENINGS.speakers.map((s) => { const o = new THREE.Object3D(); o.position.set(s.x, s.y, 1.26); root.add(o); return o; });
  const zone3 = [ctx.bedSpeaker || (() => { const o = new THREE.Object3D(); o.position.set(1.7, K.PLAT + 0.16, -0.75); root.add(o); return o; })()];

  const S = { on: false, vol: 6, src: 0, zones: [true, false, false], step: 0, next: 0, hiss: null };
  let bus = null, zoneGain = [], timer = null;
  function ensureAudio() {
    if (bus) return;
    const c = audioCtx();
    bus = c.createGain(); bus.gain.value = 0;
    [[zone1, 'camper', 1.0], [zone2, 'outside', 2.0], [zone3, 'camper', 0.8]].forEach(([objs, zone, ref], i) => {
      const zg = c.createGain(); zg.gain.value = S.zones[i] ? 1 : 0; bus.connect(zg); zoneGain[i] = zg;
      for (const o of objs) zg.connect(new Source({ object: o, zone, refDistance: ref, rolloff: 1.1 }).input);
    });
    const n = c.createBufferSource(); n.buffer = noiseBuffer('white'); n.loop = true;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000;
    S.hiss = c.createGain(); S.hiss.gain.value = 0; n.connect(hp).connect(S.hiss).connect(bus); n.start();
  }
  function scheduler() {
    const c = audioCtx(), src = SOURCES[S.src], spb = 60 / src.bpm / 4;
    // queue 0.5 s ahead on the audio clock; if the page stalled longer than that, drop the
    // missed steps and stay on the beat grid (restarting from "now" made laggy frames slow the song down)
    if (S.next < c.currentTime) {
      const missed = Math.ceil((c.currentTime - S.next) / spb);
      if (S.next === 0 || missed > 64) S.next = c.currentTime + 0.05; else { S.next += missed * spb; S.step += missed; }
    }
    while (S.next < c.currentTime + 0.5) { playStep(c, bus, S.step, S.next, src); S.next += spb; S.step++; }
  }
  const power = (on) => {
    if (on && !has12V()) { flash('No 12V power'); return; }
    S.on = on; playSfx('click', g, { zone: 'camper', volume: 0.5 });
    ensureAudio();
    bus.gain.setTargetAtTime(on ? (S.vol / 10) * 0.55 : 0, audioCtx().currentTime, 0.08);
    if (on && !timer) { S.next = 0; timer = setInterval(scheduler, 40); }
    if (!on && timer) { clearInterval(timer); timer = null; }
    draw();
  };
  const setVol = (v) => { S.vol = Math.max(0, Math.min(10, v)); ring.rotation.z = -S.vol * 0.25; if (bus && S.on) bus.gain.setTargetAtTime((S.vol / 10) * 0.55, audioCtx().currentTime, 0.05); draw(); };
  const setZone = (i) => { S.zones[i] = !S.zones[i]; if (zoneGain[i]) zoneGain[i].gain.setTargetAtTime(S.zones[i] ? (i === 1 ? 1.4 : 1) : 0, audioCtx().currentTime, 0.1); playSfx('beep', g, { zone: 'camper', volume: 0.2 }); draw(); };
  app.devices.radio = { power, isOn: () => S.on };
  registerInteractable([body, ring, pad, center, pwr, ...Object.values(btn)], {
    id: 'media.radio', label: 'Furrion stereo', group: G,
    action: () => power(!S.on),
    state: () => (S.on ? `${SOURCES[S.src].name} · vol ${S.vol} · zones ${S.zones.map((z, i) => (z ? i + 1 : '')).join('') || '—'}` : 'Off'),
    verb: () => (S.on ? 'Turn off' : 'Turn on'),
    extra: [
      { label: 'Vol +', action: () => setVol(S.vol + 1) },
      { label: 'Vol −', action: () => setVol(S.vol - 1) },
      { label: 'Source', action: () => { S.src = (S.src + 1) % SOURCES.length; S.step = 0; draw(); } },
      { label: 'Zone 1', action: () => setZone(0) },
      { label: 'Zone 2 (ext)', action: () => setZone(1) },
      { label: 'Zone 3 (bed)', action: () => setZone(2) },
    ],
  });
  function draw() {
    const x = disp.ctx, w = 270, h = 90;
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    if (S.on) {
      const src = SOURCES[S.src];
      x.fillStyle = '#9fd8ff'; x.font = 'bold 34px monospace'; x.textAlign = 'left'; x.fillText(src.name, 8, 38);
      x.font = '18px monospace'; x.fillText(src.label, 8, 70);
      x.textAlign = 'right'; x.fillText(`VOL ${String(S.vol).padStart(2, '0')}`, w - 8, 38);
      x.fillText(`Z${S.zones.map((z, i) => (z ? i + 1 : '-')).join('')}`, w - 8, 70);
    }
    disp.update();
    disp.mat.emissiveIntensity = S.on ? 0.8 : 0;
    pwr.material.emissiveIntensity = S.on ? 0.6 : 0;
  }
  draw();
  app.onUpdate(() => {
    if (S.on && !has12V()) power(false);
    setLoad('radio', S.on ? 1.5 + S.vol * 0.3 : 0);
    if (S.hiss) S.hiss.gain.value = S.on ? SOURCES[S.src].hiss : 0;
  });
  return { power };
}

// ---------------------------------------------------------------- generative band
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
let melodyIdx = 3;
function playStep(c, out, step, t, S) {
  const bar = Math.floor(step / 16) % S.prog.length, s16 = step % 16;
  const root = S.key + S.prog[bar];
  const third = S.prog[bar] === 9 || S.prog[bar] === 3 ? 3 : 4;
  const env = (node, a, d, peak) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0005, t + a + d); node.connect(g).connect(out); return g; };
  if (s16 === 0 || s16 === 8 || (s16 === 14 && bar % 2)) { const o = c.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); o.start(t); o.stop(t + 0.25); env(o, 0.002, 0.2, 0.9); }
  if (s16 === 4 || s16 === 12) { const n = c.createBufferSource(); n.buffer = noiseBuffer('white'); const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 1900; b.Q.value = 0.8; n.connect(b); n.start(t, Math.random(), 0.2); env(b, 0.001, 0.14, 0.5); }
  if (s16 % 2 === 0) { const n = c.createBufferSource(); n.buffer = noiseBuffer('white'); const b = c.createBiquadFilter(); b.type = 'highpass'; b.frequency.value = 7000; n.connect(b); n.start(t, Math.random(), 0.06); env(b, 0.001, 0.035, s16 % 4 === 2 ? 0.22 : 0.12); }
  if (s16 === 0 || s16 === 8 || s16 === 6 || s16 === 14) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(root - 12 + (s16 === 8 ? 7 : 0)); o.start(t); o.stop(t + 0.4); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600; o.connect(f); env(f, 0.005, 0.3, 0.55); }
  if (s16 === 2 || s16 === 6 || s16 === 10 || s16 === 14) [0, third, 7, 12].forEach((iv, k) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(root + 12 + iv); const tt = t + k * 0.008; o.start(tt); o.stop(tt + 0.25); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1700; o.connect(f); env(f, 0.003, 0.18, 0.06); });
  if (s16 % 2 === 0 && Math.random() < 0.62) {
    melodyIdx = Math.max(0, Math.min(PENTA.length - 1, melodyIdx + Math.round((Math.random() - 0.5) * 3)));
    const o = c.createOscillator(); o.type = 'square'; o.frequency.value = mtof(S.key + 24 + PENTA[melodyIdx]);
    o.start(t); o.stop(t + 0.4); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200; o.connect(f); env(f, 0.01, 0.3, 0.07);
  }
}
