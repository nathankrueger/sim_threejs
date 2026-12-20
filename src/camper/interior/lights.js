// Interior LED fixtures — only what the photos show, each switchable on its own
// lens/touch switch, all OFF at load:
//   6 aisle ceiling pancakes (3076, 3103) · kitchen under-cabinet double dome (2338, 6178)
//   dinette under-cabinet double dome (2340) + 2 swivel readers at the cabinet ends (3077, 3109)
//   cabover oval double dome (3088) + 2 gooseneck readers at the nose end of the side windows (3079, 3083)
//   bath tall oval double dome (3074, 3075)
// Hood, oven and fridge lights live with their appliances. Everything dies with 12V.
import * as THREE from 'three';
import { createLight, allLights } from '../../core/lights.js';
import { has12V, setLoad } from '../../core/systems.js';
import { mat } from '../../core/materials.js';
import { K, lmat, meshBox } from './kit.js';
import { OPENINGS } from '../../layout.js';
import { tube as gtube } from '../../core/geom.js';

const GLOW = 1.4;

export function buildLights(ctx) {
  const { app, root } = ctx;
  const chrome = mat('chrome');
  const white = lmat('whitePlastic');

  const pancake = (id, label, x, y, z, { r = 0.085, group = 'Lights', intensity = 1.0, distance = 3.8 } = {}) => {
    const g = new THREE.Group(); g.position.set(x, y, z); root.add(g);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.012, r + 0.016, 0.018, 40), chrome); ring.position.y = -0.009; g.add(ring);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 8, 0, Math.PI * 2, Math.PI * 0.72, Math.PI * 0.28), new THREE.MeshStandardMaterial());
    lens.scale.y = 0.6; lens.position.y = -0.006; g.add(lens);
    return createLight({ id, label, group, parent: g, position: [0, -0.08, 0], kind: 'point', color: 0xffecd2, intensity, distance, lenses: [lens], lensGlow: GLOW, clickTargets: [lens, ring] });
  };
  const ovalDome = (id, label, x, y, z, { rotY = 0, intensity = 0.9, distance = 3.5, group = 'Lights', tall = false } = {}) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; root.add(g);
    const base = meshBox(tall ? 0.12 : 0.3, 0.016, tall ? 0.32 : 0.1, white, [0, -0.008, 0], { r: 0.008 }); g.add(base);
    const offs = tall ? [[0, -0.08], [0, 0.08]] : [[-0.085, 0], [0.085, 0]];
    const lenses = offs.map(([dx, dz]) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.055, 28, 8, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.4), new THREE.MeshStandardMaterial()); l.scale.set(tall ? 0.9 : 1.2, 0.45, tall ? 1.2 : 0.8); l.position.set(dx, -0.016, dz); g.add(l); return l; });
    const sw = meshBox(0.014, 0.008, 0.024, lmat('black'), [0, -0.019, 0], { cast: false }); g.add(sw);
    return createLight({ id, label, group, parent: g, position: [0, -0.06, 0.02], kind: 'point', color: 0xffecd2, intensity, distance, lenses, lensGlow: GLOW, clickTargets: [...lenses, base, sw] });
  };
  const reader = (id, label, pos, target, group = 'Lights') => {
    const g = new THREE.Group(); g.position.set(...pos); root.add(g);
    const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.012, 24), mat('satinNickel')); puck.position.y = -0.006; g.add(puck);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 8), mat('satinNickel')); stem.position.y = -0.035; g.add(stem);
    const dir = new THREE.Vector3(...target).sub(new THREE.Vector3(...pos)).normalize();
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.045, 18), mat('satinNickel'));
    head.position.set(0, -0.065, 0); head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); g.add(head);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.016, 18), new THREE.MeshStandardMaterial());
    lens.position.copy(head.position).addScaledVector(dir, 0.0235); lens.lookAt(lens.position.clone().add(dir)); g.add(lens);
    const local = new THREE.Vector3(...target).sub(new THREE.Vector3(...pos));
    return createLight({ id, label, group, parent: g, position: [lens.position.x, lens.position.y, lens.position.z], kind: 'spot', target: [local.x, local.y, local.z], angle: 0.5, penumbra: 0.7, color: 0xfff0dc, intensity: 0.6, distance: 3, lenses: [lens], lensGlow: GLOW, clickTargets: [lens, head, puck] });
  };
  const gooseneck = (id, label, base, tip, target) => {
    const g = new THREE.Group(); root.add(g);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.012, 18), lmat('black')); b.position.set(...base); b.rotation.x = Math.PI / 2; g.add(b);
    const mid = [(base[0] + tip[0]) / 2, Math.max(base[1], tip[1]) + 0.06, (base[2] + tip[2]) / 2];
    const neck = gtube([base, mid, tip], 0.0045, lmat('black'), { segments: 24, radial: 6 }); g.add(neck);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.04, 14), mat('satinNickel')); head.position.set(...tip);
    const dir = new THREE.Vector3(...target).sub(new THREE.Vector3(...tip)).normalize();
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); g.add(head);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.011, 14), new THREE.MeshStandardMaterial());
    lens.position.copy(head.position).addScaledVector(dir, 0.021); lens.lookAt(lens.position.clone().add(dir)); g.add(lens);
    return createLight({ id, label, group: 'Bed', parent: g, position: lens.position.toArray(), kind: 'spot', target, angle: 0.45, penumbra: 0.7, color: 0xfff0dc, intensity: 0.6, distance: 2.5, lenses: [lens], lensGlow: GLOW, clickTargets: [lens, head, neck, b] });
  };

  const L = {};
  const aisleX = [-1.90, -1.45, -0.95, -0.62, 0.38, 0.80];
  aisleX.forEach((x, i) => { L['aisle' + i] = pancake(`int.ceiling${i + 1}`, `Ceiling light ${i + 1} (${['entry', 'pantry', 'fridge', 'range', 'sink', 'front'][i]})`, x, K.CEIL, 0.08); });
  L.kitchenUnder = ovalDome('int.kitchenUnder', 'Kitchen under-cabinet light', 0.12, K.upperBot - 0.012, 1.02, { intensity: 0.6, distance: 2.6 });
  const DU = ctx.dinetteUppers || { x: [-0.62, 0.43], bottom: 2.992 };
  const du = DU.x, duY = DU.bottom - 0.001;
  const dw = DU.window || [-0.60, 0.41];                    // readers flank the EXIT window, dome over its centre (2340, 3077)
  L.dinetteUnder = ovalDome('int.dinetteUnder', 'Dinette under-cabinet light', (dw[0] + dw[1]) / 2, duY, -1.02, { intensity: 0.6, distance: 2.6 });
  L.dinetteReaderRear = reader('int.dinetteReaderRear', 'Dinette reading light (rear)', [dw[0] - 0.06, duY, -0.97], [dw[0] + 0.15, K.tableTop, -0.7]);
  L.dinetteReaderFront = reader('int.dinetteReaderFront', 'Dinette reading light (front)', [dw[1] + 0.06, duY, -0.97], [dw[1] - 0.1, K.tableTop, -0.7]);
  L.cabover = ovalDome('int.cabover', 'Cabover ceiling light', 2.05, 3.27, 0.0, { group: 'Bed', rotY: Math.PI / 2, intensity: 0.8, distance: 3.5 });
  for (const [key, side] of [['caboverLeft', -1], ['caboverRight', 1]]) {
    const w = OPENINGS.windows[key];
    const bx = w.x[1] + 0.045, by = w.y[1] - 0.035, bz = side * 1.172;
    L['gooseneck' + side] = gooseneck(side < 0 ? 'int.readerBedLeft' : 'int.readerBedRight', `Bed reading light (${side < 0 ? 'driver' : 'passenger'})`, [bx, by, bz], [bx - 0.03, by + 0.035, side * 1.06], [bx - 0.45, K.PLAT + 0.2, side * 0.45]);
  }
  L.bath = ovalDome('int.bath', 'Bathroom light', -1.42, K.CEIL, -0.52, { tall: true, intensity: 0.8, distance: 3 });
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
