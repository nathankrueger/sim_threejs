// Furrion 12V range hood under the over-hood cabinet (6178): stainless shell,
// underside sloping down to the wall with its slotted filter, strip light behind the front lip, two push buttons (fan / light), fan sound.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Smoother } from '../../../core/anim.js';
import { registerInteractable } from '../../../core/interact.js';
import { createLight } from '../../../core/lights.js';
import { playSfx, noiseLoop, toneLoop } from '../../../core/audio.js';
import { has12V, setLoad } from '../../../core/systems.js';
import { K, meshBox, boxGeo, mergeAt } from '../kit.js';
import { KITCHEN } from './plan.js';
import { furrion } from './furrion.js';

export function buildHood(ctx) {
  const { app, root } = ctx;
  const G = 'Kitchen';
  // Measured in 6178 and 3091 together (the maker's name, a button and two corners, apart by 1.4 mm at most): the steel lies 7 mm behind the face of the cabinets' frame, from close beside the wood to the
  // partition. It had stood out by 2 cm, 5 mm short of the wood and open at its end: one looked into it (user, 2026-12-25)
  const x0 = KITCHEN.uppers.U3[0] + 0.0008, x1 = 0.1862;
  const y0 = ctx.hoodTop - 0.0552, h = 0.0405;                     // the lip's lower edge and its height
  const z0 = K.UF + 0.0075, z1 = K.zR - 0.002, wallY = y0 - 0.073;    // the underside falls 7.3 cm from the lip to the wall, down to the bottom of the cabinet beside it
  const g = new THREE.Group();
  g.name = 'hood';
  root.add(g);
  const steel = mat('stainless');
  const w = x1 - x0, cx = (x0 + x1) / 2, inner = z0 + 0.020;
  // stainless front lip with a rolled lower edge
  const band = new THREE.Shape([[0, 0], [0.0215, 0], [0.0215, 0.004], [0.004, 0.0052], [0.0052, 0.012], [0.0060, h], [0.0035, h], [0.0010, 0.008]].map(([z, y]) => new THREE.Vector2(z, y))), bandG = new THREE.ExtrudeGeometry(band, { depth: w, bevelEnabled: false }).rotateY(-Math.PI / 2);   // profile (z, y) swept along x
  const shell = new THREE.Mesh(mergeAt([[bandG, [x1, y0, z0]], [boxGeo(w, 0.0015, 0.0400, { tile: 0.5 }), [cx, y0 + h - 0.0010, z0 + 0.0230]], ...[x0 + 0.0005, x1 - 0.0005].map((x) => [boxGeo(0.0010, h - 0.0010, 0.0200, { tile: 0.5 }), [x, y0 + h / 2, z0 + 0.0125]])]), steel);      // folded back under the cabinet at the top (lamplight fell through behind it) and closed at both ends
  shell.castShadow = shell.receiveShadow = true; g.add(shell);
  // underside: a light painted sheet that slopes down to the wall. In its own frame x runs along the hood, z down the slope, −y looks out of it (6178: every place below)
  const paint = new THREE.MeshPhysicalMaterial({ name: 'hoodPanel', color: 0xbfbcb3, roughness: 0.42, specularIntensity: 0.6 }), tilt = Math.atan2(y0 + 0.002 - wallY, z1 - inner), pd = Math.hypot(y0 + 0.002 - wallY, z1 - inner), pan = new THREE.Group(); pan.position.set(cx, y0 + 0.002, inner); pan.rotation.x = tilt; g.add(pan);
  const S = [], hw = w / 2 - 0.0012, sheet = (pts, y) => { const P = pts.map(([x, z]) => new THREE.Vector2(x, z)), q = new THREE.ShapeGeometry(new THREE.Shape(P)).rotateX(Math.PI / 2); return [q, [0, y, 0]]; };
  const fold = (s2, d, lift) => [[s2 * hw, d], [s2 * (w / 2 - 0.054), 0.050], [s2 * (w / 2 - 0.006), pd], [s2 * hw, pd]].map(([x, z]) => [x, z, lift]);
  // the sheet lies 3 mm higher than its frame: a flat border 26 mm deep behind the lip, folds at both sides that run out toward the wall
  S.push([boxGeo(2 * hw, 0.003, 0.0260, { r: 0.0012 }), [0, 0.0015, 0.0130]], sheet([[-hw, 0], [hw, 0], [hw, pd], [-hw, pd]], 0.0032));
  for (const s2 of [-1, 1]) { const P = fold(s2, 0.024), v = new THREE.BufferGeometry(), A = [P[0][0], 0.0004, 0.024], B = [P[1][0], 0.0030, P[1][1]], C = [P[2][0], 0.0030, pd], D = [P[3][0], 0.0004, pd], q = s2 > 0 ? [A, D, B, D, C, B] : [A, B, D, D, B, C]; v.setAttribute('position', new THREE.Float32BufferAttribute(q.flat(), 3)); v.computeVertexNormals(); v.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2)); S.push([v]); }
  for (const s2 of [-1, 1]) { // two shallow creases pressed into the sheet: 0.7 mm deep over 14 mm, only the light tells them from the sheet (a raised strip drew a dark hairline)
    const a = [s2 * 0.229, 0.098], b = [s2 * 0.135, 0.380], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L * 0.007, nz = -(b[0] - a[0]) / L * 0.007, v = new THREE.BufferGeometry(), P = [-1, 0, 1].flatMap((k) => [a, b].map(([x, z]) => [x + k * nx, k ? 0.00315 : 0.0025, z + k * nz])), q = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4];
    v.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap((i) => P[i]), 3)); v.computeVertexNormals(); if (v.attributes.normal.getY(0) > 0) { v.setAttribute('position', new THREE.Float32BufferAttribute([...q].reverse().flatMap((i) => P[i]), 3)); v.computeVertexNormals(); } v.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(24), 2)); S.push([v]); }
  // latches of the filter panel near its front corners, each a square plate with a dark slot
  for (const s2 of [-1, 1]) S.push([boxGeo(0.0400, 0.0022, 0.0400, { r: 0.0010 }), [s2 * 0.172, 0.0024, 0.0800]], [boxGeo(0.0170, 0.0026, 0.0030, { r: 0.0008 }), [s2 * 0.172, 0.0002, 0.0775]]);
  const under = new THREE.Mesh(mergeAt(S), paint); under.name = 'hoodUnderside'; under.castShadow = under.receiveShadow = true; pan.add(under);
  { // the hexagon of 17 rows of slots in three fields; the ribs between the fields are bent like its sides. A picture: cut as triangles the rows broke up into dashes from the aisle
    const N = 17, half = 0.1285, zc = 0.283, W = 0.250, H = 0.264, G = 0.0045, rib = (v) => 0.0225 + 0.0185 * (1 - v), end = (v) => 0.0635 + 0.0590 * (1 - v), c = document.createElement('canvas'), q = c.getContext('2d'); c.width = c.height = 512; q.fillStyle = '#060606';
    const X = (x) => (x / W + 0.5) * 512, Y = (y) => (y / H + 0.5) * 512, cut = (xa, xb, ya, yb) => { q.beginPath(); q.moveTo(X(xa[0]), Y(ya)); q.lineTo(X(xb[0]), Y(ya)); q.lineTo(X(xb[1]), Y(yb)); q.lineTo(X(xa[1]), Y(yb)); q.fill(); };
    for (let i = 0; i < N; i++) { const m = (i - (N - 1) / 2) * 2 * half / N, a = m - 0.0033, b = m + 0.0033, va = Math.min(1, Math.abs(a) / half), vb = Math.min(1, Math.abs(b) / half), R = [rib(va), rib(vb)], E = [end(va), end(vb)];
      cut(R.map((r) => G - r), R.map((r) => r - G), a, b); cut(E.map((r) => -r), R.map((r) => -(r + G)), a, b); cut(R.map((r) => r + G), E, a, b); }
    // the joint behind the lip: darkest at the border's step, gone after 5 mm (6178), painted into the hexagon's empty corner. As a black strip 1.6 mm wide it broke up into dots
    const soft = q.createLinearGradient(0, 6, 0, 30); [0.55, 0.42, 0.16, 0.04, 0].forEach((k, i) => soft.addColorStop(i / 4, `rgba(6, 6, 6, ${k})`)); q.fillStyle = soft; q.fillRect(430, 0, 82, 30);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const joint = new THREE.PlaneGeometry(2 * hw - 0.050, 0.0060).rotateX(Math.PI / 2), ju = joint.attributes.uv, jp = joint.attributes.position; for (let i = 0; i < 4; i++) ju.setXY(i, jp.getX(i) < 0 ? 0.89 : 0.95, 1 - (jp.getZ(i) < 0 ? 6 : 30) / 512);
    const solid = (g) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.5); return g; }, dark = [[new THREE.PlaneGeometry(W, H).rotateX(Math.PI / 2), [0, 0.0026, zc]], [joint, [0, 0.0028, 0.0292]], ...[-1, 1].map((s2) => [solid(boxGeo(0.0230, 0.0005, 0.0110)), [s2 * 0.172, 0.0011, 0.0815]])];      // the latches' slots take the black of the middle slot
    const m = new THREE.Mesh(mergeAt(dark), new THREE.MeshStandardMaterial({ name: 'hoodSlots', map: t, transparent: true, roughness: 0.9, depthWrite: false })); m.name = 'hoodSlots'; pan.add(m); }
  // warning label, rear corner beside the wall
  { const c0 = document.createElement('canvas'); c0.width = 340; c0.height = 200; const q = c0.getContext('2d'); q.fillStyle = '#f2f1ee'; q.fillRect(0, 0, 340, 200); q.fillStyle = '#b3261e'; q.fillRect(0, 0, 340, 46); q.fillStyle = '#fff'; q.font = 'bold 32px Arial'; q.textAlign = 'center'; q.fillText('\u26a0 DANGER', 170, 35); q.fillStyle = '#444'; for (let i = 0; i < 9; i++) q.fillRect(14, 58 + i * 15, 300 - (i * 37) % 60, 6);
    const t0 = new THREE.CanvasTexture(c0); t0.colorSpace = THREE.SRGBColorSpace; t0.anisotropy = 8; const m0 = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.040).rotateX(Math.PI / 2).rotateY(Math.PI), new THREE.MeshStandardMaterial({ map: t0, roughness: 0.6 })); m0.position.set(-(w / 2 - 0.060), 0.0018, pd - 0.052); m0.userData.noPick = true; pan.add(m0); }
  // the light: one long milky strip right behind the front lip (user; 6178: 20 cm)
  const lens = meshBox(0.200, 0.0085, 0.0200, new THREE.MeshPhysicalMaterial({ name: 'hoodLens', color: 0xf0ece2, roughness: 0.45 }), [0, 0.0005, 0.0400], { cast: false, r: 0.004 }); lens.name = 'hoodLightStrip'; pan.add(lens);
  // the maker's name in the middle of the lip, 72 × 8 mm
  const c = document.createElement('canvas'); c.width = 608; c.height = 80; furrion(c.getContext('2d'), 16, 8, 64, '#191b1c');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.0760, 0.0100), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const lean = 0.0025 / (h - 0.008), onLip = (q, x, y, off) => { q.rotation.set(Math.atan(lean), Math.PI, 0); q.position.set(x, y0 + y, z0 + 0.0010 + (y - 0.008) * lean - off); return q; };      // the lip leans back a little
  onLip(logo, cx, h * 0.50, 0.0003).userData.noPick = true;
  g.add(logo);
  // two push buttons at the front right (viewer's right = -x), side by side, alike and silver, 1.2 cm across; under each a small sign: fan, lamp (3091, 6178; user). The clear
  // field that carries the sign belongs to its button: 2 x 3.8 cm to aim at
  const by = h * 0.52, signs = (() => { const c2 = document.createElement('canvas'); c2.width = 256; c2.height = 256; const q = c2.getContext('2d'); q.fillStyle = q.strokeStyle = '#1b1d1f'; q.lineWidth = 4; q.save(); q.translate(64, 206); for (let i = 0; i < 3; i++) { q.rotate(Math.PI * 2 / 3); q.beginPath(); q.ellipse(0, -9, 5.5, 9, 0.5, 0, 7); q.fill(); } q.restore(); q.translate(192, 206); q.beginPath(); q.arc(0, -4, 10, 0.7 * Math.PI, 0.3 * Math.PI); q.stroke(); q.fillRect(-5, 9, 10, 6);
    const t2 = new THREE.CanvasTexture(c2); t2.colorSpace = THREE.SRGBColorSpace; t2.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t2, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); })();
  const button = (x, half) => {
    const b0 = new THREE.Mesh(new THREE.LatheGeometry([[0.0061, 0], [0.0061, 0.0012], [0.0056, 0.0018], [0.0053, 0.0014], [0.0051, 0.0036], [0.0045, 0.0043], [0, 0.0046]].map((q) => new THREE.Vector2(...q)), 30).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc8cacc, metalness: 0.9, roughness: 0.28, emissive: 0x3b7bff, emissiveIntensity: 0 })); onLip(b0, x, by, 0);
    const pg = new THREE.PlaneGeometry(0.0200, 0.0380), uv = pg.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, (half + uv.getX(i)) / 2); const sign = new THREE.Mesh(pg, signs); sign.name = 'hoodButtonSign'; g.add(b0, onLip(sign, x, by, 0.0003)); return [b0, sign]; };
  const [fanBtn, fanSign] = button(x0 + 0.125, 0), [lightBtn, lightSign] = button(x0 + 0.105, 1);

  const light = createLight({
    id: 'int.hoodLight', label: 'Range hood light', group: 'Lights', parent: g, position: [cx, y0 - 0.018, inner + 0.040],
    kind: 'spot', target: [cx, K.CT, inner + 0.052], angle: 1.12, penumbra: 0.9, color: 0xffd9a3, intensity: 0.55, distance: 2.2,      // warm-white fluorescent, yellower than the ceiling LEDs (user)
    lenses: [lens], lensGlow: 1.4, clickTargets: [lens, lightBtn, lightSign],
  });
  const st = { fan: 0 };
  const rpm = new Smoother(0, 2.5);
  const whoosh = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 1400 }, { type: 'peaking', frequency: 380, Q: 2, gain: 5 }], gain: 0.5, object: g, zone: 'camper', refDistance: 0.8 });
  const motor = toneLoop({ type: 'triangle', frequency: 118, gain: 0.04, object: g, zone: 'camper', filter: { type: 'lowpass', frequency: 500 } });
  registerInteractable([fanBtn, fanSign], {      // each button by itself, like the lamp's; the hood itself does nothing (user)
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
