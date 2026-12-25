// Furrion 12V range hood under the over-hood cabinet (6178): stainless shell,
// slotted filter panel, strip light behind the front lip, two push buttons (fan / light), fan sound.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Smoother } from '../../../core/anim.js';
import { registerInteractable } from '../../../core/interact.js';
import { createLight } from '../../../core/lights.js';
import { playSfx, noiseLoop, toneLoop } from '../../../core/audio.js';
import { has12V, setLoad } from '../../../core/systems.js';
import { K, lmat, meshBox, boxGeo, mergeAt } from '../kit.js';
import { KITCHEN } from './cabinets.js';

export function buildHood(ctx) {
  const { app, root } = ctx;
  const G = 'Kitchen';
  const x0 = KITCHEN.uppers.U3[0] + 0.004, x1 = KITCHEN.uppers.U3[1] - 0.006;
  const y0 = K.upperBot, y1 = ctx.hoodTop - 0.012;
  const z0 = K.UF - 0.02, z1 = K.zR - 0.005;
  const g = new THREE.Group();
  g.name = 'hood';
  root.add(g);
  const steel = mat('stainless');
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const cx = (x0 + x1) / 2, inner = z0 + 0.020;
  // stainless shell, open below: front band with a rolled lower lip, sides, top (6178)
  const band = new THREE.Shape([[0, 0], [0.0215, 0], [0.0215, 0.004], [0.004, 0.0052], [0.0052, 0.012], [0.0100, h], [0.0075, h], [0.0012, 0.008]].map(([z, y]) => new THREE.Vector2(z, y))), bandG = new THREE.ExtrudeGeometry(band, { depth: w, bevelEnabled: false }).rotateY(-Math.PI / 2);   // profile (z, y) swept along x
  const shell = new THREE.Mesh(mergeAt([[bandG, [x1, y0, z0]], [boxGeo(w, 0.003, d - 0.012, { r: 0.001 }), [cx, y1 - 0.0015, (z0 + z1) / 2 + 0.006]], ...[x0 + 0.0015, x1 - 0.0015].map((x) => [boxGeo(0.003, h - 0.001, d - 0.010, { r: 0.001 }), [x, y0 + h / 2, (z0 + z1) / 2 + 0.005]])]), steel);
  shell.castShadow = shell.receiveShadow = true; g.add(shell);
  // underside: a light painted panel set up between the edges, with the hexagon of filter slots in three fields (6178, 2338)
  const paint = new THREE.MeshPhysicalMaterial({ name: 'hoodPanel', color: 0xbfbcb3, roughness: 0.42, specularIntensity: 0.6 }), yP = y0 + 0.0075, pd = z1 - inner, pz = (inner + z1) / 2;
  const under = new THREE.Mesh(mergeAt([[boxGeo(w - 0.008, 0.004, pd, { r: 0.0012 }), [cx, yP + 0.002, pz]], ...[-1, 1].map((s2) => [boxGeo(0.011, 0.006, pd, { r: 0.002 }), [cx + s2 * (w / 2 - 0.0095), yP - 0.001, pz]])]), paint); under.receiveShadow = true; g.add(under);
  { const rows = 16, pitch = 0.0088, hz = pz + 0.022, slots = []; for (let i = 0; i < rows; i++) { const v = Math.abs((i + 0.5) / rows * 2 - 1), half = 0.140 - 0.062 * Math.max(0, v - 0.08), rib = 0.039 + 0.020 * (1 - v), zz = hz + (i - (rows - 1) / 2) * pitch;
      for (const [a0, b0] of [[-half, -rib - 0.0045], [-rib + 0.0045, rib - 0.0045], [rib + 0.0045, half]]) slots.push([boxGeo(b0 - a0, 0.0012, 0.0046, { r: 0.0005 }), [cx + (a0 + b0) / 2, yP - 0.0002, zz]]); }
    g.add(new THREE.Mesh(mergeAt(slots), new THREE.MeshBasicMaterial({ color: 0x050505 }))); }
  // two spring latches of the filter panel, near its front corners
  for (const s2 of [-1, 1]) { const lx = cx + s2 * (w / 2 - 0.092); g.add(meshBox(0.040, 0.0022, 0.022, paint, [lx, yP - 0.0008, inner + 0.050], { cast: false, r: 0.0009 }), meshBox(0.022, 0.0010, 0.0085, lmat('blackMatte'), [lx, yP - 0.0021, inner + 0.049], { cast: false }), meshBox(0.018, 0.0022, 0.0030, paint, [lx, yP - 0.0026, inner + 0.0465], { cast: false, r: 0.0008 })); }
  // warning label, rear corner beside the wall
  { const c0 = document.createElement('canvas'); c0.width = 340; c0.height = 200; const q = c0.getContext('2d'); q.fillStyle = '#f2f1ee'; q.fillRect(0, 0, 340, 200); q.fillStyle = '#b3261e'; q.fillRect(0, 0, 340, 46); q.fillStyle = '#fff'; q.font = 'bold 32px Arial'; q.textAlign = 'center'; q.fillText('\u26a0 DANGER', 170, 35); q.fillStyle = '#444'; for (let i = 0; i < 9; i++) q.fillRect(14, 58 + i * 15, 300 - (i * 37) % 60, 6);
    const t0 = new THREE.CanvasTexture(c0); t0.colorSpace = THREE.SRGBColorSpace; t0.anisotropy = 8; const m0 = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.040).rotateX(Math.PI / 2).rotateY(Math.PI), new THREE.MeshStandardMaterial({ map: t0, roughness: 0.6 })); m0.position.set(x0 + 0.060, yP - 0.0006, z1 - 0.042); m0.userData.noPick = true; g.add(m0); }
  // the light: one long milky strip right behind the front lip (user; 6178)
  const lens = meshBox(0.262, 0.0085, 0.0185, new THREE.MeshPhysicalMaterial({ name: 'hoodLens', color: 0xf0ece2, roughness: 0.45 }), [cx, yP - 0.0022, inner + 0.0155], { cast: false, r: 0.004 }); lens.name = 'hoodLightStrip'; g.add(lens);
  // FURRION logo on the front lip
  const c = document.createElement('canvas'); c.width = 256; c.height = 40;
  const x2 = c.getContext('2d'); x2.fillStyle = '#3a3c3e'; x2.font = 'bold 26px sans-serif'; x2.textAlign = 'center'; x2.fillText('FURRION', 128, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.016), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const lean = 0.0063 / (h - 0.008), onLip = (o, x, y, off) => { o.rotation.set(Math.atan(lean), Math.PI, 0); o.position.set(x, y0 + y, z0 + 0.0012 + (y - 0.008) * lean - off); return o; };      // the band leans back
  onLip(logo, cx, h * 0.55, 0.0003).userData.noPick = true;
  g.add(logo);
  // two push buttons at the front right (viewer's right = -x), side by side, alike and silver, 1.2 cm across; under each a small sign: fan, lamp (3091, 6178; user). The clear
  // field that carries the sign belongs to its button: 2 x 3.8 cm to aim at
  const by = h * 0.52, signs = (() => { const c2 = document.createElement('canvas'); c2.width = 256; c2.height = 256; const q = c2.getContext('2d'); q.fillStyle = q.strokeStyle = '#1b1d1f'; q.lineWidth = 4; q.save(); q.translate(64, 206); for (let i = 0; i < 3; i++) { q.rotate(Math.PI * 2 / 3); q.beginPath(); q.ellipse(0, -9, 5.5, 9, 0.5, 0, 7); q.fill(); } q.restore(); q.translate(192, 206); q.beginPath(); q.arc(0, -4, 10, 0.7 * Math.PI, 0.3 * Math.PI); q.stroke(); q.fillRect(-5, 9, 10, 6);
    const t2 = new THREE.CanvasTexture(c2); t2.colorSpace = THREE.SRGBColorSpace; t2.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t2, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); })();
  const button = (x, half) => {
    const b0 = new THREE.Mesh(new THREE.LatheGeometry([[0.0061, 0], [0.0061, 0.0012], [0.0056, 0.0018], [0.0053, 0.0014], [0.0051, 0.0036], [0.0045, 0.0043], [0, 0.0046]].map((q) => new THREE.Vector2(...q)), 30).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc8cacc, metalness: 0.9, roughness: 0.28, emissive: 0x3b7bff, emissiveIntensity: 0 })); onLip(b0, x, by, 0);
    const pg = new THREE.PlaneGeometry(0.0200, 0.0380), uv = pg.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, (half + uv.getX(i)) / 2); const sign = new THREE.Mesh(pg, signs); sign.name = 'hoodButtonSign'; g.add(b0, onLip(sign, x, by, 0.0003)); return [b0, sign]; };
  const [fanBtn, fanSign] = button(x0 + 0.122, 0), [lightBtn, lightSign] = button(x0 + 0.102, 1);

  const light = createLight({
    id: 'int.hoodLight', label: 'Range hood light', group: 'Lights', parent: g, position: [cx, y0 - 0.012, inner + 0.018],
    kind: 'spot', target: [cx, K.CT, inner + 0.030], angle: 1.12, penumbra: 0.9, color: 0xffd9a3, intensity: 0.55, distance: 2.2,      // warm-white fluorescent, yellower than the ceiling LEDs (user)
    lenses: [lens], lensGlow: 1.4, clickTargets: [lens, lightBtn, lightSign],
  });
  const st = { fan: 0 };
  const rpm = new Smoother(0, 2.5);
  const whoosh = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 1400 }, { type: 'peaking', frequency: 380, Q: 2, gain: 5 }], gain: 0.5, object: g, zone: 'camper', refDistance: 0.8 });
  const motor = toneLoop({ type: 'triangle', frequency: 118, gain: 0.04, object: g, zone: 'camper', filter: { type: 'lowpass', frequency: 500 } });
  registerInteractable([fanBtn, fanSign, shell], {
    id: 'kitchen.hoodFan', label: 'Range hood fan', group: G,
    action: () => { st.fan = st.fan ? 0 : 2; playSfx('click', g, { zone: 'camper' }); },
    state: () => (st.fan === 0 ? 'Off' : st.fan === 1 ? 'Low' : 'High'),
    verb: () => (st.fan ? 'Turn off' : 'Turn on'),
    enabled: () => (has12V() ? true : 'No 12V power (battery disconnect?)'),
    extra: [{ label: 'Low', action: () => { st.fan = 1; } }, { label: 'High', action: () => { st.fan = 2; } }],
  });
  app.onUpdate((dt) => {
    const on = st.fan > 0 && has12V();
    rpm.target = on ? st.fan / 2 : 0; rpm.tick(dt);
    whoosh.setLevel(rpm.value * 0.9);
    motor.setLevel(rpm.value); motor.setFreq(70 + rpm.value * 60);
    fanBtn.material.emissiveIntensity = on ? 2 : 0;
    lightBtn.material.emissiveIntensity = light.on ? 2 : 0;
    setLoad('hoodFan', on ? 1.2 * st.fan : 0);
  });
  return { light, state: st };
}
