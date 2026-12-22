// Furrion 12V range hood under the over-hood cabinet (6178): stainless shell,
// louvered grease filter, LED light, two push buttons (fan / light), fan sound.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Smoother } from '../../../core/anim.js';
import { registerInteractable } from '../../../core/interact.js';
import { createLight } from '../../../core/lights.js';
import { playSfx, noiseLoop, toneLoop } from '../../../core/audio.js';
import { has12V, setLoad } from '../../../core/systems.js';
import { K, lmat, meshBox, boxGeo } from '../kit.js';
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
  const shell = meshBox(w, h, d, steel, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], { tile: 0.5, r: 0.004 });
  g.add(shell);
  // underside: dark louvered filter panel + LED lens
  const under = meshBox(w - 0.04, 0.004, d - 0.06, new THREE.MeshStandardMaterial({ color: 0x8c8f92, metalness: 0.7, roughness: 0.5 }), [(x0 + x1) / 2, y0 - 0.001, (z0 + z1) / 2 + 0.01], { cast: false });
  g.add(under);
  const louver = new THREE.Group();
  for (let i = 0; i < 11; i++) louver.add(meshBox(0.012, 0.003, 0.11, lmat('blackMatte'), [(x0 + x1) / 2 - 0.08 + i * 0.016, y0 - 0.004, (z0 + z1) / 2 + 0.03], { cast: false }));
  g.add(louver);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 24), new THREE.MeshStandardMaterial());
  lens.rotation.x = Math.PI / 2; lens.position.set(x1 - 0.09, y0 - 0.004, z0 + 0.09);
  g.add(lens);
  // FURRION logo on the front lip
  const c = document.createElement('canvas'); c.width = 256; c.height = 40;
  const x2 = c.getContext('2d'); x2.fillStyle = '#3a3c3e'; x2.font = 'bold 26px sans-serif'; x2.textAlign = 'center'; x2.fillText('FURRION', 128, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.016), new THREE.MeshBasicMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  logo.rotation.y = Math.PI; logo.position.set((x0 + x1) / 2, y0 + h * 0.55, z0 - 0.0005); logo.userData.noPick = true;
  g.add(logo);
  // two buttons at the front right (viewer's right = -x)
  const btnMat = () => new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.4, emissive: 0x3b7bff, emissiveIntensity: 0 });
  const fanBtn = meshBox(0.016, 0.01, 0.008, btnMat(), [x0 + 0.06, y0 + h * 0.5, z0 - 0.003], { cast: false });
  const lightBtn = meshBox(0.016, 0.01, 0.008, btnMat(), [x0 + 0.035, y0 + h * 0.5, z0 - 0.003], { cast: false });
  g.add(fanBtn, lightBtn);

  const light = createLight({
    id: 'int.hoodLight', label: 'Range hood light', group: 'Lights', parent: g, position: [x1 - 0.09, y0 - 0.03, z0 + 0.09],
    kind: 'spot', target: [x1 - 0.09, K.CT, z0 + 0.1], angle: 0.9, penumbra: 0.7, color: 0xfff0d8, intensity: 0.5, distance: 2.2,
    lenses: [lens], lensGlow: 1.4, clickTargets: [lens, lightBtn],
  });
  const st = { fan: 0 };
  const rpm = new Smoother(0, 2.5);
  const whoosh = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 1400 }, { type: 'peaking', frequency: 380, Q: 2, gain: 5 }], gain: 0.5, object: g, zone: 'camper', refDistance: 0.8 });
  const motor = toneLoop({ type: 'triangle', frequency: 118, gain: 0.04, object: g, zone: 'camper', filter: { type: 'lowpass', frequency: 500 } });
  registerInteractable([fanBtn, shell], {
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
