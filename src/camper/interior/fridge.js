// Dometic-style 6.3 cu ft 2-way fridge (photo 6518, 5576): tall black unit,
// freezer over fridge, both doors hinged on the door-side (rear) edge and
// independent, white liner, evaporator fins, wire shelves, crispers, door
// bins, food, interior light that comes on with the fridge door, mode panel.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { createLight } from '../../core/lights.js';
import { playSfx } from '../../core/audio.js';
import { has12V, has120V, hasPropane, setLoad, setPropaneDraw } from '../../core/systems.js';
import { K, lmat, makeRun, meshBox, boxGeo, mergeAt, slab, plate } from './kit.js';
import { ZONES } from '../../layout.js';
import { KITCHEN } from './kitchen/cabinets.js';

export function buildFridge(ctx) {
  const { app, root } = ctx;
  const G = 'Kitchen';
  const run = makeRun(root, '-z', K.KF);
  const [wx0, wx1] = KITCHEN.fridgeX;
  const x0 = -wx1 + 0.008, x1 = -wx0 - 0.008;    // local x
  const yb = K.W + 0.037, yt = 3.138;     // tall 2-door, nearly to the soffit (3108)
  const D = 0.56;
  const split = yb + (yt - yb) * 0.66;             // freezer above
  const w = x1 - x0, cx = (x0 + x1) / 2;
  const black = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const frameM = lmat('black');
  const liner = lmat('linerWhite');

  // ---- cabinet body: frame + liner cavities (hollow, open to front)
  const T = 0.02;
  run.add(meshBox(w - 2 * T, T, D - 0.002, frameM, [cx, yt - T / 2, -D / 2 + 0.001]));
  run.add(meshBox(w - 2 * T, T, D - 0.002, frameM, [cx, yb + T / 2, -D / 2 + 0.001]));
  run.add(meshBox(w - 2 * T, 0.028, D - 0.002, frameM, [cx, split, -D / 2 + 0.001]));
  for (const sx of [x0 + T / 2, x1 - T / 2]) run.add(meshBox(T, yt - yb, D, frameM, [sx, (yt + yb) / 2, -D / 2]));
  const cav = (ya, yz) => {
    const parts = [
      [boxGeo(w - 2 * T, yz - ya, 0.01), [cx, (ya + yz) / 2, -D + 0.04]],
      [boxGeo(0.01, yz - ya, D - 0.05), [x0 + T + 0.005, (ya + yz) / 2, -D / 2 - 0.02]],
      [boxGeo(0.01, yz - ya, D - 0.05), [x1 - T - 0.005, (ya + yz) / 2, -D / 2 - 0.02]],
      [boxGeo(w - 2 * T, 0.01, D - 0.05), [cx, ya + 0.005, -D / 2 - 0.02]],
      [boxGeo(w - 2 * T, 0.01, D - 0.05), [cx, yz - 0.005, -D / 2 - 0.02]],
    ];
    const m = new THREE.Mesh(mergeAt(parts), liner); m.receiveShadow = true; run.add(m);
  };
  const fA = yb + T, fZ = split - 0.014, zA = split + 0.014, zZ = yt - T;
  cav(fA, fZ); cav(zA, zZ);
  // evaporator fins at the back top of the fridge (absorption fridge look)
  const fin = mat('trimAluminum');
  for (let i = 0; i < 22; i++) run.add(meshBox(0.002, 0.2, 0.05, fin, [x0 + 0.06 + i * ((w - 0.12) / 21), fZ - 0.13, -D + 0.08], { cast: false }));
  // wire shelves
  const shelfYs = [fA + 0.24, fA + 0.48];
  const wire = mat('satinNickel');
  for (const sy of shelfYs) {
    for (let i = 0; i < 12; i++) run.add(meshBox(0.003, 0.003, D - 0.1, wire, [x0 + 0.05 + i * ((w - 0.1) / 11), sy, -D / 2 - 0.01], { cast: false }));
    run.add(meshBox(w - 0.06, 0.006, 0.006, wire, [cx, sy, -0.06], { cast: false }));
  }
  // crisper bins
  for (const sx of [-1, 1]) {
    const bin = new THREE.Mesh(mergeAt([[boxGeo(w / 2 - 0.05, 0.12, 0.006), [0, 0, 0]], [boxGeo(w / 2 - 0.05, 0.006, 0.36), [0, -0.057, -0.18]]]), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.6 }));
    bin.position.set(cx + sx * (w / 4 - 0.005), fA + 0.07, -0.07); run.add(bin);
  }
  // food
  const food = new THREE.Group(); run.add(food);
  const item = (geo, color, x, y, z, rough = 0.5) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough })); m.position.set(x, y, z); m.castShadow = true; food.add(m); return m; };
  item(boxGeo(0.07, 0.19, 0.07, { r: 0.004 }), 0xf2f2ee, x0 + 0.1, shelfYs[1] + 0.1, -0.3);         // milk
  item(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 20), 0xe8c33a, cx, shelfYs[1] + 0.05, -0.32);      // yogurt tub
  item(boxGeo(0.1, 0.06, 0.12), 0x6f8e3a, x1 - 0.12, shelfYs[1] + 0.03, -0.2, 0.8);                    // salad bag
  item(boxGeo(0.15, 0.04, 0.1), 0xd9c9a8, cx - 0.05, shelfYs[0] + 0.022, -0.22);                       // eggs carton
  item(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 20), 0x2d6bb8, x1 - 0.1, shelfYs[0] + 0.045, -0.35, 0.3);
  item(boxGeo(0.12, 0.05, 0.16), 0xb0322b, x0 + 0.12, fA + 0.03, -0.3, 0.7);
  item(new THREE.SphereGeometry(0.035, 12, 10), 0xd23a1e, cx - 0.12, fA + 0.05, -0.12, 0.4);
  item(new THREE.SphereGeometry(0.035, 12, 10), 0x7aa83a, cx + 0.12, fA + 0.05, -0.12, 0.4);
  item(boxGeo(0.16, 0.06, 0.12), 0xe6e9ec, cx, zA + 0.04, -0.3, 0.6);                                   // freezer box
  item(boxGeo(0.14, 0.03, 0.22), 0x9bbbd4, x0 + 0.12, zA + 0.02, -0.25, 0.3);                          // ice tray

  // ---- doors (hinge on viewer's right = local +x, rear side)
  const mkDoor = (ya, yz, id, label, withBins) => {
    const pivot = new THREE.Group(); pivot.userData.mergeKids = true; pivot.position.set(x1, (ya + yz) / 2, 0.004); run.add(pivot);   // door rides 4 mm off the frame on its gasket
    const dh = yz - ya;
    const panel = new THREE.Mesh(boxGeo(w, dh, 0.04, { r: 0.006 }), black);
    panel.position.set(-w / 2, 0, 0.02); panel.castShadow = true; pivot.add(panel);
    const silver = mat('trimAluminum');
    for (const [fx, fy, fw, fh] of [[-w / 2, dh / 2 - 0.008, w - 0.032, 0.016], [-w / 2, -dh / 2 + 0.008, w - 0.032, 0.016], [-0.008, 0, 0.016, dh], [-w + 0.008, 0, 0.016, dh]]) pivot.add(meshBox(fw, fh, 0.008, silver, [fx, fy, 0.042], { cast: false }));
    // inner liner + gasket
    const inner = meshBox(w - 0.05, dh - 0.05, 0.02, liner, [-w / 2, 0, -0.008], { cast: false }); pivot.add(inner);
    const gasket = meshBox(w - 0.02, dh - 0.02, 0.004, new THREE.MeshStandardMaterial({ color: 0x5a5c5e, roughness: 0.8 }), [-w / 2, 0, -0.002], { cast: false }); pivot.add(gasket);
    // vertical grip on the free (left) edge
    const grip = meshBox(0.016, Math.min(0.3, dh * 0.5), 0.03, lmat('blackMatte'), [-w + 0.012, 0, 0.045]); pivot.add(grip);
    if (withBins) {
      const binM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.7 });
      for (const by of [-dh * 0.3, 0.0, dh * 0.3]) {
        pivot.add(meshBox(w - 0.09, 0.05, 0.006, binM, [-w / 2, by, -0.085], { cast: false }));
        pivot.add(meshBox(w - 0.09, 0.006, 0.07, binM, [-w / 2, by - 0.025, -0.05], { cast: false }));
      }
      // door items (cans / bottles)
      const cm = [0xb31e2a, 0xb31e2a, 0xb31e2a, 0x2c64b0];
      for (let i = 0; i < 4; i++) { const cn = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 14), new THREE.MeshStandardMaterial({ color: cm[i], metalness: 0.4, roughness: 0.35 })); cn.position.set(-w + 0.08 + i * 0.07, -dh * 0.3 + 0.04, -0.05); pivot.add(cn); }
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.2, 14), new THREE.MeshStandardMaterial({ color: 0xe9a23b, roughness: 0.3 }));
      bottle.position.set(-0.08, 0.08, -0.05); pivot.add(bottle);
    }
    let fridgeLightRef = null;
    const act = new Actuator({
      duration: 0.75, ease: ease.inOutCubic,
      apply: (e) => { pivot.rotation.y = e * THREE.MathUtils.degToRad(110); },
      onStart: (tg) => { playSfx(tg > 0 ? 'click' : 'whoosh', pivot, { zone: 'camper', volume: 0.4 }); if (tg > 0 && ctx.onFridgeDoor) ctx.onFridgeDoor(id, true); },
      onArrive: (tg) => { if (tg === 0) { playSfx('thunk', pivot, { zone: 'camper', volume: 0.55 }); ctx.onFridgeDoor?.(id, false); } },
    });
    pivot.userData.entry = registerInteractable([panel, grip], {
      id, label, group: G, action: () => act.toggle(),
      state: () => (act.target > 0.5 ? 'Open' : 'Closed'), verb: () => (act.target > 0.5 ? 'Close' : 'Open'),
    });
    return act;
  };
  const freezer = mkDoor(split + 0.004, yt, 'kitchen.freezerDoor', 'Freezer door', false);
  const fridge = mkDoor(yb, split - 0.004, 'kitchen.fridgeDoor', 'Fridge door', true);

  // ---- interior light (lens on the right inner wall, 6518)
  const lens = meshBox(0.012, 0.05, 0.03, new THREE.MeshStandardMaterial(), [x1 - T - 0.012, fZ - 0.1, -0.16], { cast: false });
  run.add(lens);
  const fl = createLight({ id: 'int.fridgeLight', label: 'Fridge light', group: 'Lights', parent: run, position: [cx, fZ - 0.1, -0.2], kind: 'point', color: 0xf4f8ff, intensity: 0.15, distance: 1.1, lenses: [lens], lensGlow: 1.2, register: false });
  ctx.onFridgeDoor = (id, open) => { if (id === 'kitchen.fridgeDoor') fl.set(open && has12V()); };

  // ---- mode panel strip at the top of the frame (Auto / LP / 120V / Off)
  const panelG = new THREE.Group(); panelG.position.set(cx, yt - 0.01, 0.002); run.add(panelG);
  const strip = plate(0.16, 0.016, 0.004, 0.004, lmat('blackMatte')); strip.position.z = 0.004; panelG.add(strip);
  const leds = ['AUTO', 'LP', 'AC'].map((_, i) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.0022, 10), new THREE.MeshStandardMaterial({ color: 0x0a1a0a, emissive: 0x30ff60, emissiveIntensity: 0 })); l.position.set(-0.05 + i * 0.025, 0, 0.0045); panelG.add(l); return l; });
  const mode = { m: 'auto' };
  registerInteractable(strip, {
    id: 'kitchen.fridgeMode', label: 'Fridge mode panel', group: G,
    action: () => { mode.m = { auto: 'lp', lp: 'ac', ac: 'off', off: 'auto' }[mode.m]; playSfx('beep', panelG, { zone: 'camper' }); },
    state: () => { const src = activeSource(); return mode.m === 'off' ? 'Off' : `${mode.m.toUpperCase()} · running on ${src || 'nothing (no power)'}`; },
    verb: () => 'Cycle mode',
  });
  function activeSource() {
    if (mode.m === 'off' || !has12V()) return null;
    if ((mode.m === 'auto' || mode.m === 'ac') && has120V()) return '120V';
    if ((mode.m === 'auto' || mode.m === 'lp') && hasPropane()) return 'propane';
    return null;
  }
  app.onUpdate(() => {
    const src = activeSource();
    leds[0].material.emissiveIntensity = mode.m === 'auto' && has12V() ? 2 : 0;
    leds[1].material.emissiveIntensity = src === 'propane' ? 2 : 0;
    leds[2].material.emissiveIntensity = src === '120V' ? 2 : 0;
    setPropaneDraw('fridge', src === 'propane' ? 1200 : 0);
    setLoad('fridgeBoard', src ? 0.4 : 0);
    if (!has12V() && fl.on) fl.set(false);
  });
  return { freezer, fridge };
}
