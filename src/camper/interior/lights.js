// Interior LED fixtures — only what the photos show, each switchable on its own lens, OFF at load:
//   4 twin domes on the aisle line (3076) · 2 in the cabover (3079, 3085, 3089) · 1 under the kitchen
//   uppers (2338, 6178) · 1 under the dinette uppers (2340) · 1 in the bath (3073–3075)
//   2 swivel readers flanking the dinette window (3077) · 2 goosenecks at the nose end of the cabover windows (3079, 3083)
// Hood, oven and fridge lights live with their appliances. Everything dies with 12V.
import * as THREE from 'three';
import { createLight, allLights } from '../../core/lights.js';
import { has12V, setLoad } from '../../core/systems.js';
import { mat } from '../../core/materials.js';
import { K, lmat } from './kit.js';
import { twinDome, lensTextures } from './soft.js';
import { OPENINGS } from '../../layout.js';
import { tube as gtube } from '../../core/geom.js';

const GLOW = 1.4;

export function buildLights(ctx) {
  const { app, root } = ctx;
  const white = lmat('whitePlastic');

  // Every dome in the camper is the same product: one white pillow with a clear checkered lens on each half and a
  // push button on the white strip between them (3076, 3079, 3093, 2338). Long axis along local x.
  const dome = (id, label, pos, { rotY = 0, tilt = 0, group = 'Lights', intensity = 1.0, distance = 3.8 } = {}) => {
    const g = new THREE.Group(); g.name = 'twinDome'; g.userData.static = true; g.position.set(...pos); g.rotation.set(0, rotY, tilt, 'ZYX'); root.add(g);
    const p = twinDome();
    const base = new THREE.Mesh(p.base, white), bar = new THREE.Mesh(p.button, white); base.receiveShadow = true; g.add(base, bar);
    const lenses = p.lenses.map((q) => { const l = new THREE.Mesh(q, new THREE.MeshStandardMaterial()); g.add(l); return l; });
    const fx = createLight({ id, label, group, parent: g, position: [0, -0.075, 0], kind: 'point', color: 0xf3f6ff, intensity, distance, lenses, lensGlow: GLOW, soft: true, clickTargets: [...lenses, bar, base] });
    if (fx.lensMat) { const t = lensTextures(); Object.assign(fx.lensMat, { name: 'domeLens', map: t.map, emissiveMap: t.glow, bumpMap: t.bump, bumpScale: 0.35, roughness: 0.22, needsUpdate: true }); }
    return fx;
  };
  const reader = (id, label, pos, target, group = 'Lights') => {
    const g = new THREE.Group(); g.userData.static = true; g.position.set(...pos); root.add(g);
    const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.012, 24), mat('satinNickel')); puck.position.y = -0.006; g.add(puck);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 8), mat('satinNickel')); stem.position.y = -0.035; g.add(stem);
    const dir = new THREE.Vector3(...target).sub(new THREE.Vector3(...pos)).normalize();
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.045, 18), mat('satinNickel'));
    head.position.set(0, -0.065, 0); head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); g.add(head);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.016, 18), new THREE.MeshStandardMaterial());
    lens.position.copy(head.position).addScaledVector(dir, 0.0235); lens.lookAt(lens.position.clone().add(dir)); g.add(lens);
    const local = new THREE.Vector3(...target).sub(new THREE.Vector3(...pos));
    return createLight({ id, label, group, parent: g, position: [lens.position.x, lens.position.y, lens.position.z], kind: 'spot', target: [local.x, local.y, local.z], angle: 0.5, penumbra: 0.7, color: 0xfff0dc, intensity: 0.6, distance: 3, lenses: [lens], lensGlow: GLOW, clickTargets: [lens, head] });
  };
  const gooseneck = (id, label, base, tip, target) => {
    const g = new THREE.Group(); g.userData.static = true; root.add(g);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.012, 18), lmat('black')); b.position.set(...base); b.rotation.x = Math.PI / 2; g.add(b);
    const mid = [(base[0] + tip[0]) / 2, Math.max(base[1], tip[1]) + 0.06, (base[2] + tip[2]) / 2];
    const neck = gtube([base, mid, tip], 0.0045, lmat('black'), { segments: 24, radial: 6 }); g.add(neck);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.04, 14), mat('satinNickel')); head.position.set(...tip);
    const dir = new THREE.Vector3(...target).sub(new THREE.Vector3(...tip)).normalize();
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); g.add(head);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.011, 14), new THREE.MeshStandardMaterial());
    lens.position.copy(head.position).addScaledVector(dir, 0.021); lens.lookAt(lens.position.clone().add(dir)); g.add(lens);
    return createLight({ id, label, group: 'Bed', parent: g, position: lens.position.toArray(), kind: 'spot', target, angle: 0.45, penumbra: 0.7, color: 0xfff0dc, intensity: 0.6, distance: 2.5, lenses: [lens], lensGlow: GLOW, clickTargets: [lens, head] });
  };

  const L = {};
  // exactly 4 on the main ceiling, on one line near the aisle centre, long axis across (3076): one ahead of
  // the AC shroud, three between it and the entry door; the MaxxFan sits between the 3rd and 4th
  [[1.08, 'front, by the bed'], [-0.28, 'galley'], [-0.85, 'mid'], [-1.92, 'entry']].forEach(([x, nm], i) => { L['aisle' + i] = dome(`int.ceiling${i + 1}`, `Ceiling light ${i + 1} (${nm})`, [x, K.CEIL - 0.001, 0.03], { rotY: Math.PI / 2 }); });
  L.kitchenUnder = dome('int.kitchenUnder', 'Kitchen under-cabinet light', [0.585, K.upperBot - 0.0155, 0.865], { intensity: 0.6, distance: 2.6 });
  const DU = ctx.dinetteUppers;
  const du = DU.x, duY = DU.bottom - 0.001;
  const dw = DU.window || [-0.60, 0.41];                    // readers flank the EXIT window, dome over its centre (2340, 3077)
  L.dinetteUnder = dome('int.dinetteUnder', 'Dinette under-cabinet light', [(dw[0] + dw[1]) / 2, duY, -0.955], { intensity: 0.6, distance: 2.6 });
  L.dinetteReaderRear = reader('int.dinetteReaderRear', 'Dinette reading light (rear)', [dw[0] - 0.06, duY, -0.97], [dw[0] + 0.15, K.tableTop, -0.7]);
  L.dinetteReaderFront = reader('int.dinetteReaderFront', 'Dinette reading light (front)', [dw[1] + 0.06, duY, -0.97], [dw[1] - 0.1, K.tableTop, -0.7]);
  // two in the cabover, one over each side window, long axis across (3079, 3085, 3089)
  for (const [k, side, nm] of [['L', -1, 'driver'], ['R', 1, 'passenger']]) L['cabover' + k] = dome(k === 'L' ? 'int.caboverL' : 'int.cabover', `Cabover ceiling light (${nm})`, [2.2, 3.2605, side * 0.86], { rotY: Math.PI / 2, tilt: -0.085, group: 'Bed', intensity: 0.7, distance: 3.2 });
  for (const [key, side] of [['caboverLeft', -1], ['caboverRight', 1]]) {
    const w = OPENINGS.windows[key];
    const bx = w.x[1] + 0.045, by = w.y[1] - 0.035, bz = side * 1.172;
    L['gooseneck' + side] = gooseneck(side < 0 ? 'int.readerBedLeft' : 'int.readerBedRight', `Bed reading light (${side < 0 ? 'driver' : 'passenger'})`, [bx, by, bz], [bx - 0.03, by + 0.035, side * 1.06], [bx - 0.45, K.PLAT + 0.2, side * 0.45]);
  }
  L.bath = dome('int.bath', 'Bathroom light', [-1.238, K.CEIL - 0.0095, -0.80], { rotY: Math.PI / 2, intensity: 0.8, distance: 3 });
  ctx.lights = L;

  let had = true;
  app.onUpdate(() => {
    const p = has12V();
    let n = 0;
    for (const f of allLights()) if (f.id.startsWith('int.') && f.on) n++;
    setLoad('interiorLights', p ? n * 0.5 : 0);
    if (p === had) return;
    had = p;
    for (const f of allLights()) if (f.id.startsWith('int.')) f.setDim(p ? 1 : 0);
  });
  return L;
}
