// Smoke alarm on the felt ceiling just aft of the bed opening (3085 top right, 3076). Measured in 3085: ring 140 mm across, 57 mm deep;
// a waisted neck with two rows of vent slots, eleven to the turn; below it a round shoulder that turns into a soft octagon toward the
// face. The face has a teardrop let in 2 mm deep, with seven sounder slots at its near end and a push button at its far end; to its
// right two short lines of raised lettering, and grey print on two of the bevels.
//   inferred: the wording (nothing can be read), the button's outline (only its near edge shows) and the status LED in the small dark
//   marks beside it.
// Local frame: origin on the ceiling, +z down into the room, +x to the passenger side, +y toward the rear: the face as 3085 sees it.
import { near } from '../../core/anim.js';
import * as THREE from 'three';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { inset, moulded } from '../../core/moulded.js';
import { K } from './kit.js';
import { CEIL } from '../../layout.js';

const mm = 0.001, DEEP = 57, FLOOR = 55, S = 130;
// depth, radius (mm)
const SIDE = [[0, 69], [0.5, 70.2], [2.5, 70.4], [4.8, 69.2], [6.1, 66.4], [6.1, 63], [5.2, 60.8], [5.2, 58.9], [7, 58.7], [12, 59.7], [18, 61.1], [25, 62.7], [26.2, 62.9], [26.6, 63.6], [28, 64.7], [30, 65.9], [33, 66.9], [37, 67.3], [44, 67.1], [48, 65.9], [51, 63.9], [53, 61.4], [54.4, 58.9], [FLOOR, 57.4]];
/** Radius factor of the soft octagon: corners at 28 + 45k degrees (3085), fully there at the face, gone at the vents. */
const facet = (a, h) => { const q = Math.PI / 4, f = ((((a - 0.489) / q) % 1) + 1) % 1 - 0.5, c = 0.5 - Math.sqrt((0.5 - Math.abs(f)) ** 2 + 0.0025), w = THREE.MathUtils.smoothstep(h, 27, 50); return 1 + w * (0.955 / Math.cos(c * q) - 1); };

function sheets() {
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }, tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }, WHITE = '#efede7';
  // side, unrolled: x to the viewer's right (angle falling), y down
  const W = 4096, H = 512, [cs, s] = mk(W, H), py = H / DEEP, ax = (deg) => (((360 - deg) % 360) + 360) % 360 / 360 * W, pitch = 360 / 11;
  const slot = (from, to, h, t) => { const x0 = ax(from), w = (from - to) / 360 * W; for (const o of [0, -W]) { s.fillStyle = '#17130f'; s.fillRect(x0 + o, (h - t / 2) * py, w, t * py); s.fillStyle = 'rgba(70,62,54,0.9)'; s.fillRect(x0 + o, (h + t / 2 - 0.55) * py, w, 0.55 * py); s.fillStyle = 'rgba(255,255,252,0.9)'; s.fillRect(x0 + o - 2, (h + t / 2) * py, w + 4, 0.35 * py); } };
  s.fillStyle = WHITE; s.fillRect(0, 0, W, H);
  { const g = s.createLinearGradient(0, 4.6 * py, 0, 10 * py); g.addColorStop(0, 'rgba(70,62,50,0.55)'); g.addColorStop(0.35, 'rgba(90,80,66,0.28)'); g.addColorStop(1, 'rgba(90,80,66,0)'); s.fillStyle = g; s.fillRect(0, 4.6 * py, W, 6 * py); s.fillStyle = 'rgba(80,72,60,0.35)'; s.fillRect(0, 26.1 * py, W, 0.5 * py); }
  for (let k = 0; k < 11; k++) { const a = 118.2 - k * pitch; slot(a, a - pitch + 5, 16, 2.5); slot(a, a - (pitch - 5) * (k === 1 ? 0.52 : 1), 21.2, 2.5); }   // one slot of the lower row is only half as long
  s.fillStyle = 'rgba(92,90,86,0.85)'; s.textAlign = 'center'; s.textBaseline = 'middle'; const pmm = W / (2 * Math.PI * 61), print = (txt, deg, h) => { s.save(); s.translate(ax(deg), h * py); s.scale(pmm / 10, py / 10); s.font = 'bold 26px Arial, "Liberation Sans", sans-serif'; s.fillText(txt, 0, 0, 230); s.restore(); };
  print('DO NOT PAINT', 54, 51.6); print('TEST WEEKLY', 6, 51.6);
  // face, seen straight on
  const P = 1300, [cf, f] = mk(P, P); f.scale(P / S, P / S); f.fillStyle = WHITE; f.fillRect(0, 0, S, S); f.translate(S / 2, S / 2); f.lineCap = 'round';
  for (const [a, b, y] of [[-31.5, -13.6, 43], [-36.5, -9.8, 36.3], [-35.8, -6.7, 29.4], [-32, -4, 22.3], [-28.8, -2, 15.6], [-22.7, -1, 9.4], [-12.9, -0.6, 3.6]]) { const l = (c, w, d) => { f.strokeStyle = c; f.lineWidth = w; f.beginPath(); f.moveTo(a, -y + d); f.lineTo(b, -y + d); f.stroke(); }; l('rgba(255,255,253,0.95)', 2.5, 0.25); l('#4a433b', 2.0, 0); l('#1b1714', 1.4, -0.2); }
  const emb = (txt, x, y, cap) => { f.font = `bold ${cap * 14}px Arial, "Liberation Sans", sans-serif`; f.textAlign = 'center'; for (const [c, dx, dy] of [['rgba(120,112,100,0.55)', 0.16, 0.18], ['rgba(255,255,255,0.95)', -0.12, -0.14], ['#edebe5', 0, 0]]) { f.save(); f.translate(x + dx, -y + dy); f.scale(0.1, 0.1); f.fillStyle = c; f.fillText(txt, 0, 0); f.restore(); } };
  emb('SMOKE', 27, -30, 3.2); emb('ALARM', 27, -37, 3.2);
  f.fillStyle = 'rgba(70,66,60,0.8)'; f.fillRect(-54, 3.2, 6, 0.8); f.fillRect(-53.4, 5.4, 4, 0.8); f.fillRect(-46.4, 12.2, 4.4, 0.8);
  return { side: tex(cs), face: tex(cf) };
}

export function buildSmokeAlarm({ app, root }) {
  const g = new THREE.Group(); g.name = 'smokeAlarm'; g.position.set(1.16, K.ceil(1.16, 0.35) - 0.0012, 0.35); g.rotation.x = Math.atan(CEIL.slope); root.add(g);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -1, 0)));
  const T = sheets(), sideM = new THREE.MeshStandardMaterial({ map: T.side, roughness: 0.42 }), faceM = new THREE.MeshStandardMaterial({ map: T.face, roughness: 0.42 }), add = (geo, m, to = g) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.userData.noMerge = true; to.add(o); return o; };
  // turned side; edges stay crisp because the profile has points close together there
  const N = 176, pos = [], uv = [], idx = []; SIDE.forEach(([h, r]) => { for (let i = 0; i <= N; i++) { const a = -(i / N) * Math.PI * 2, R = r * facet(a, h); pos.push(Math.cos(a) * R * mm, Math.sin(a) * R * mm, h * mm); uv.push(i / N, 1 - h / DEEP); } });
  for (let j = 0; j < SIDE.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(idx); sg.computeVertexNormals();
  { const n = sg.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3(); for (let j = 0; j < SIDE.length; j++) { const a = j * (N + 1), b = a + N; v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }   // no seam in the shading
  const body = add(sg, sideM), size = [S * mm, S * mm], rim = (deg) => { const a = deg * Math.PI / 180, R = 57.4 * facet(a, FLOOR) * mm; return [Math.cos(a) * R, Math.sin(a) * R]; };
  const floor = add(moulded(inset(Array.from({ length: 120 }, (_, i) => rim(i * 3))), [[(FLOOR - 0.4) * mm, 0.0004], [FLOOR * mm, 0]], size), faceM);
  // the raised right part of the face, cut out along the teardrop
  const a0 = -119, a1 = 105.5, tip = (a) => rim(a).map((v) => v / mm), curve = new THREE.CatmullRomCurve3([tip(a1), [-4.4, 41], [5.2, 17], [9.6, -3], [7.2, -22], [-2.6, -37], [-15, -45.6], tip(a0)].map(([x, y]) => new THREE.Vector3(x * mm, y * mm, 0)), false, 'centripetal').getPoints(44).map((p) => [p.x, p.y]).slice(1, -1);
  const plate = add(moulded(inset([...Array.from({ length: 77 }, (_, i) => rim(a0 + (a1 - a0) * i / 76)), ...curve]), [[(FLOOR - 0.2) * mm, 0], [(FLOOR + 0.3) * mm, 0.0001], [(FLOOR + 1.0) * mm, 0.0006], [(FLOOR + 1.6) * mm, 0.0013], [DEEP * mm, 0.0024]], size, { crease: 0.3 }), faceM);
  // push button in the far end of the teardrop, a dark gap round it
  const B = [[-43, -24.2], [-41.6, -31], [-36, -39.4], [-27, -44], [-17, -41.4], [-9.4, -34.4], [-11.6, -28.2]].map(([x, y]) => new THREE.Vector3(x * mm, y * mm, 0)), ring = (grow) => inset(inset(new THREE.CatmullRomCurve3(B, true, 'catmullrom', 0.35).getPoints(56).slice(0, 56).map((p) => [p.x, p.y]))(-grow * mm));
  add(moulded(ring(0.55), [[(FLOOR - 0.3) * mm, 0], [(FLOOR + 0.06) * mm, 0]], [1, 1]), new THREE.MeshStandardMaterial({ color: 0x3a352f, roughness: 0.9 }));
  const button = new THREE.Group(); g.add(button); const cap = add(moulded(ring(0), [[(FLOOR - 0.4) * mm, 0], [(FLOOR + 0.7) * mm, 0.0001], [(FLOOR + 1.1) * mm, 0.0006], [(FLOOR + 1.2) * mm, 0.0014]], size, { crease: 0.9 }), faceM, button);
  const led = add(new THREE.SphereGeometry(0.0014, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.6).translate(-0.0480, -0.0085, FLOOR * mm), new THREE.MeshStandardMaterial({ color: 0x5a2420, roughness: 0.25, emissive: 0xff2020, emissiveIntensity: 0 }));

  let test = 0, press = 0;
  registerInteractable([body, floor, plate, cap], { id: 'safety.smoke', label: 'Smoke detector', group: 'Bed', action: () => { test = 2; press = 0.45; playSfx('click', g, { zone: 'camper', volume: 0.35 }); }, state: () => 'OK', verb: () => 'Test' });
  app.onUpdate((dt, t) => {
    let on = (t % 40) < 0.15;
    if (press > 0) press -= dt;
    button.position.z = near(button.position.z, press > 0 ? -0.0011 : 0, dt * 25, 1e-6);                          // -z = into the housing
    if (test > 0) { test -= dt; if (Math.floor(test * 4) % 2 === 0) { on = true; if ((test * 4) % 1 < dt * 4) playSfx('beep', g, { zone: 'camper', volume: 1 }); } }
    led.material.emissiveIntensity = on ? 1.2 / Math.max(0.05, app.renderer.toneMappingExposure) : 0;
  });
}
