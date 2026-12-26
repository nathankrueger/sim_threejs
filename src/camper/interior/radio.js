// FURRION wall stereo on the rear-facing bulkhead at the forward end of the
// kitchen counter, just right of the wood-framed bed opening (photos 3085, 4465):
// three layers of black (glossy bar with a framed badge, disc slot and eject key; middle with the clock and six rows of
// double keys; lower bar with AUX · headphone · HDMI IN · USB · RESET · MIC), one bright line, a big round control: silver
// VOLUME ring round six silver keys (ZONE 1 / 2 / 3, phone, mute, light/OK) and a pad with play, stop, back, forward; a round
// power key over it. Below: black
// 120 V outlet (left) and the USB/12 V "Station"; a small wooden holder box sits
// on the counter under them. Plays a generative station; ZONE 1 = the two round
// speakers in the rear dinette bench (3095), ZONE 2 = the exterior speakers on
// the passenger side, ZONE 3 = the speaker in the cabover ledge (3083).
import * as THREE from 'three';
import { registerInteractable, flash } from '../../core/interact.js';
import { audioCtx, Source, noiseBuffer, playSfx } from '../../core/audio.js';
import { has12V, setLoad } from '../../core/systems.js';
import { mat } from '../../core/materials.js';
import { K, lmat, meshBox, boxGeo, mergeAt, plate, lcd, wood, slab } from './kit.js';
import { furrion } from './kitchen/furrion.js';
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
  const g = new THREE.Group(); g.name = 'radio'; g.userData.mergeKids = true; mount.add(g);
  const gloss = new THREE.MeshPhysicalMaterial({ color: 0x080809, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06 });
  const decal = (color, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: metal ? 0.35 : 0.85, metalness: metal, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const dBlack = decal(0x0b0b0c), flat = (w, h, m, x, y, z) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.userData.noPick = true; return q; };
  // face 265 × 125 mm, square corners, 1 cm off the wall. Every place below was read off 4465, in millimetres from the upper left corner: X, Y give metres from the middle
  const W = 0.265, H = 0.125, X = (x) => x / 1000 - W / 2, Y = (y) => H / 2 - y / 1000, box = (x0, x1, y0, y1, z0, z1) => [boxGeo((x1 - x0) / 1000, (y1 - y0) / 1000, z1 - z0, { tile: 0.5 }), [(X(x0) + X(x1)) / 2, (Y(y0) + Y(y1)) / 2, (z0 + z1) / 2]];
  const solidOf = (list, m, name) => { const o = new THREE.Mesh(mergeAt(list), m); o.name = name; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // glossy bar on top, 2.5 mm proud of the rest, notched for the disc slot and the eject key; glass-black middle; dull lower bar
  const body = solidOf([box(0, 265, 0, 98, 0, 0.0100), box(0, 265, 0, 13.4, 0.0100, 0.0125), box(0, 68.7, 13.4, 18, 0.0100, 0.0125), box(201, 213.5, 13.4, 18, 0.0100, 0.0125), box(225.5, 265, 13.4, 18, 0.0100, 0.0125), box(213.9, 225.1, 13.8, 17.8, 0.0100, 0.0121)], gloss, 'radioBody');
  const low = solidOf([box(0, 265, 98, 125, 0, 0.0108), ...Array.from({ length: 6 }, (_, r) => [120.8, 141.3].map((x) => box(x, x + 20.1, 29.6 + r * 9.97, 34.9 + r * 9.97, 0.0100, 0.0106))).flat()], lmat('black'), 'radioKeys');
  { const [slotG, at] = box(68.7, 201, 13.4, 17.9, 0.0100, 0.0102), slot = new THREE.Mesh(slotG, lmat('blackMatte')); slot.position.set(...at); slot.name = 'radioSlot'; g.add(slot); }
  const cx = X(216.4), cy = Y(76), px = X(241.2), py = Y(35);                          // wheel, power button
  solidOf([box(0, 184, 97.4, 99.2, 0.0100, 0.0113), box(248, 265, 97.4, 99.2, 0.0100, 0.0113)], mat('chromeIndoor'), 'radioLine');      // one bright line that runs into the wheel
  // clock and station: blue characters that glow through the black glass, no window to be seen while they are off (3101, 3091)
  const disp = lcd(0.09, 0.03, 270, 90, { glow: 0.8 }); disp.mat.roughness = 0.12; disp.mesh.position.set(X(58), Y(52), 0.0103); g.add(disp.mesh);
  // all print in one picture, 6 dots to the millimetre; the badge is cut out of it for the bar on top
  { const c = document.createElement('canvas'); c.width = 1590; c.height = 750; const q = c.getContext('2d'); q.scale(6, 6); q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round';
    const T = (t, x, y, h, col = '#777a7d', k = 1.28) => { q.save(); q.translate(x, y); q.scale(k, 1); q.fillStyle = col; q.font = `400 ${h}px Arial, Helvetica, sans-serif`; q.fillText(t, 0, 0); q.restore(); };
    [['SEL', '1/MENU'], ['AUX', '2'], ['BT', '3/RDM'], ['AM/FM', '4/RPT'], ['DISC/USB', '5'], ['', '6']].forEach(([a, b], r) => { const y = 32.4 + r * 9.97; T(a, 130.8, y, 3.0); T(b, 151.3, y, 3.0); });
    q.strokeStyle = q.fillStyle = '#777a7d'; q.lineWidth = 0.32; q.beginPath(); q.moveTo(129.3, 83.1); q.quadraticCurveTo(129.8, 82.6, 129.8, 81.7); q.quadraticCurveTo(129.9, 80.7, 130.8, 80.7); q.quadraticCurveTo(131.7, 80.7, 131.8, 81.7); q.quadraticCurveTo(131.8, 82.6, 132.3, 83.1); q.closePath(); q.stroke(); q.fillRect(130.4, 83.4, 0.8, 0.5);      // the bell on the sixth key
    [['AUX', 81.8], ['HDMI IN', 116.3], ['USB', 141.5], ['RESET', 160.2], ['MIC', 173]].forEach(([t, x]) => T(t, x, 103.9, 2.3)); T('−  VOLUME  +', 210, 115.8, 2.2, '#8a8d90', 1.35);
    q.strokeStyle = '#8e9194'; q.lineWidth = 0.4; q.beginPath(); q.arc(96.5, 103.6, 1.1, Math.PI, 0); q.stroke(); q.fillStyle = '#8e9194'; q.fillRect(95.0, 103.5, 0.7, 1.1); q.fillRect(97.3, 103.5, 0.7, 1.1);
    const hole = (x, r, rim) => { q.fillStyle = '#020202'; q.beginPath(); q.arc(x, 108.6, r, 0, 7); q.fill(); if (rim) { q.strokeStyle = rim; q.lineWidth = 0.55; q.stroke(); } }; hole(81.8, 2.5, '#3a3c3e'); hole(96.5, 2.9, '#c3c6c8'); q.fillStyle = '#c3c6c8'; hole(96.5, 1.3, '#6c6f71'); hole(160.2, 0.8); hole(173, 0.8);
    for (const [x, w, kind] of [[116.3, 15.4, 'hdmi'], [141.5, 13.4, 'usb']]) { q.beginPath(); if (kind === 'hdmi') { q.moveTo(x - w / 2, 106); q.lineTo(x + w / 2, 106); q.lineTo(x + w / 2, 109.4); q.lineTo(x + w / 2 - 2.4, 111.6); q.lineTo(x - w / 2 + 2.4, 111.6); q.lineTo(x - w / 2, 109.4); q.closePath(); } else q.rect(x - w / 2, 106, w, 5.6); q.fillStyle = '#050505'; q.fill(); q.strokeStyle = '#c3c6c8'; q.lineWidth = 0.6; q.stroke(); q.fillStyle = '#26282a'; q.fillRect(x - w / 2 + 2, kind === 'hdmi' ? 108.4 : 107.2, w - 4, 1.5); }
    q.fillStyle = '#8e9194'; q.beginPath(); q.moveTo(217.7, 16.9); q.lineTo(221.3, 16.9); q.lineTo(219.5, 14.7); q.fill();
    q.fillStyle = '#3f4244'; q.fillRect(13.4, 3.8, 47.6, 9.2); q.strokeStyle = '#191b1c'; q.lineWidth = 0.7; q.strokeRect(13.4, 3.8, 47.6, 9.2); furrion(q, 15.4, 6.1, 4.75, '#0f1011'); furrion(q, 15.2, 5.8, 4.75, '#c9cccd');
    q.strokeStyle = '#6d7073'; q.lineWidth = 0.55; q.beginPath(); q.arc(241.2, 35.2, 1.9, -0.95, Math.PI + 0.95); q.moveTo(241.2, 32.6); q.lineTo(241.2, 35); q.stroke();      // the sign on the power key
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const cut = (x0, x1, y0, y1, z) => { const p = new THREE.PlaneGeometry((x1 - x0) / 1000, (y1 - y0) / 1000), uv = p.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / 265, 1 - (y1 - uv.getY(i) * (y1 - y0)) / 125); return [p, [(X(x0) + X(x1)) / 2, (Y(y0) + Y(y1)) / 2, z]]; };
    const m = new THREE.Mesh(mergeAt([cut(12, 63, 3, 13.4, 0.0126), cut(213, 226, 13.8, 17.8, 0.0122), cut(118, 164, 27, 88, 0.0107), cut(76, 262, 101, 119, 0.0109), cut(238, 244.4, 31.8, 38.2, 0.0127)]), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.name = 'radioPrint'; m.userData.noPick = true; g.add(m); }
  // the wheel stands 2.5 cm out of the face (3091, 2338): black drum, silver volume ring, inside it six silver keys and a round pad, all in one disc
  const turn = (pts, m, name) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), 64).rotateX(Math.PI / 2), m); o.position.set(cx, cy, 0.0100); o.name = name; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const drum = turn([[0.0345, 0], [0.0341, 0.0145], [0.0330, 0.0150]], lmat('black'), 'radioDrum'), ring = turn([[0.0322, 0.0150], [0.0330, 0.0156], [0.0330, 0.0228], [0.0322, 0.0240], [0.0286, 0.0246], [0.0279, 0.0240], [0.0278, 0.0225]], mat('satinNickel'), 'radioVolume'); ring.userData.noMerge = true;
  const pad = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const q = c.getContext('2d'), k = 512 / 0.0558 / 1000, ink = '#8a8c8e'; q.translate(256, 256); q.scale(k, k); q.fillStyle = '#e3e4e4'; q.fillRect(-29, -29, 58, 58); q.strokeStyle = '#1c1d1e'; q.lineWidth = 0.55; q.beginPath(); q.arc(0, 0, 19.2, 0, 7); q.stroke(); q.beginPath(); q.arc(0, 0, 27.6, 0, 7); q.stroke();
    for (const d of [-28, 28, 90, 151, 209, 270]) { const s = Math.sin(d * Math.PI / 180), o = -Math.cos(d * Math.PI / 180); q.beginPath(); q.moveTo(s * 19.2, o * 19.2); q.lineTo(s * 27.6, o * 27.6); q.stroke(); }
    q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = q.strokeStyle = ink; const on = (deg, turned, f) => { q.save(); q.rotate(deg * Math.PI / 180); q.translate(0, -23.4); if (turned) q.rotate(Math.PI); f(); q.restore(); }, T = (t, h) => () => { q.scale(1.2, 1); q.font = `400 ${h}px Arial, Helvetica, sans-serif`; q.fillText(t, 0, 0); };
    on(-59, false, T('ZONE 1', 3.3)); on(0, false, T('ZONE 2', 3.3)); on(59, false, T('ZONE 3', 3.3)); on(240, true, T('OK', 2.6)); q.lineWidth = 0.4;
    on(232, true, () => { q.beginPath(); q.arc(0, 0, 0.9, 0, 7); q.stroke(); for (let i = 0; i < 8; i++) { q.rotate(Math.PI / 4); q.beginPath(); q.moveTo(0, 1.4); q.lineTo(0, 2.1); q.stroke(); } }); on(120, true, () => { q.lineWidth = 0.9; q.beginPath(); q.arc(-1.8, -1.6, 2.6, 0.1, 1.5); q.stroke(); q.lineWidth = 0.35; q.beginPath(); q.arc(0.6, -0.6, 1.7, -1.5, 0); q.stroke(); });
    on(180, true, () => { q.beginPath(); q.moveTo(-2.4, -0.8); q.lineTo(-1.4, -0.8); q.lineTo(-0.1, -1.9); q.lineTo(-0.1, 1.9); q.lineTo(-1.4, 0.8); q.lineTo(-2.4, 0.8); q.fill(); q.lineWidth = 0.35; q.beginPath(); q.moveTo(1.0, -0.8); q.lineTo(2.6, 0.8); q.moveTo(2.6, -0.8); q.lineTo(1.0, 0.8); q.stroke(); });
    const tri = (x, y, s) => { q.beginPath(); q.moveTo(x - s * 1.1, y - 1.35); q.lineTo(x + s * 1.1, y); q.lineTo(x - s * 1.1, y + 1.35); q.fill(); }; tri(-1.8, -13.6, 1); q.fillRect(0.2, -14.9, 0.9, 2.6); q.fillRect(1.8, -14.9, 0.9, 2.6); for (const s of [-1, 1]) { tri(s * 11.8, 0, s); tri(s * 13.9, 0, s); } q.fillRect(-1.4, 12.4, 2.8, 2.8);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const o = new THREE.Mesh(new THREE.CircleGeometry(0.0279, 64), new THREE.MeshStandardMaterial({ name: 'radioPad', map: t, metalness: 0.35, roughness: 0.42 })); o.position.set(cx, cy, 0.0328); o.receiveShadow = true; o.name = 'radioPad'; g.add(o); return o; })();
  // round power key over the wheel: silver, a red glow while the radio waits, white when it plays (4465, 3101, 3091)
  const pwr = new THREE.Mesh(new THREE.LatheGeometry([[0.0088, 0], [0.0088, 0.0022], [0.0080, 0.0031], [0.0048, 0.0032], [0.0044, 0.0026], [0, 0.0024]].map((q) => new THREE.Vector2(...q)), 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd0d0d0, roughness: 0.3, metalness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 }));
  pwr.position.set(px, py, 0.0100); g.add(pwr);
  // 120 V outlet (black, left) + USB/12 V "Station" under the radio (4465), unscaled on the mount
  const rw = W, rh = H;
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
  registerInteractable([body, low, drum, ring, pad, pwr], {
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
    disp.mat.emissiveIntensity = S.on ? 0.8 : 0; disp.mesh.visible = S.on;
  }
  draw();
  app.onUpdate(() => {
    if (S.on && !has12V()) power(false);
    pwr.material.emissive.setHex(S.on ? 0xffffff : 0xff1c10); pwr.material.emissiveIntensity = has12V() ? (S.on ? 0.6 : 0.30) / Math.max(0.6, app.renderer.toneMappingExposure) : 0;
    setLoad('radio', S.on ? 1.5 + S.vol * 0.3 : 0);
    if (S.hiss) S.hiss.gain.value = S.on ? SOURCES[S.src].hiss : 0;
  });
  return { power };
}

// ---------------------------------------------------------------- generative band
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
let melodyIdx = 3;
export function playStep(c, out, step, t, S) {      // the truck plays with the same band (truck/cabin-keys.js)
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
