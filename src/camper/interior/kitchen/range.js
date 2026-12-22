// Furrion 21" 3-burner gas range with oven (photos 2817, 6178, 7879, 5576).
// Knobs, viewer's left → right (user-confirmed): IGNITER (spring-return, sparks),
// rear-left burner, front burner, rear-right burner, OVEN temperature.
// Real sequence: turn a burner/oven knob → gas flows (red LED ring, hiss, no
// flame) → twist the igniter → sparks at every electrode → flames light where
// gas is flowing. ctx.range.leakTime counts seconds of unlit gas.
// The 2-piece glass cover (middle hinge) must be FULLY raised before burners
// can be used; it can't be lowered while any burner is on.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease, seg, Smoother } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { createLight } from '../../../core/lights.js';
import { playSfx, noiseLoop } from '../../../core/audio.js';
import { sys, hasPropane, has12V, setPropaneDraw } from '../../../core/systems.js';
import { K, lmat, meshBox, boxGeo, mergeAt, slab } from '../kit.js';
import { roundedRectShape } from '../../../core/geom.js';
import { KITCHEN } from './cabinets.js';

const W = 0.533, HW = W / 2;       // 21" wide
const DEPTH = 0.50;
// Drop-in cooktop: the black frame is basically flush with the counter (user: "it's
// basically flush when closed"), burners + grate sit recessed in a tub below it and
// the closed 2-pane glass cover lies inside the frame, level with its top.
const TOP = 0.006;                  // frame / closed-glass top above the counter surface
const PAN = -0.048;                 // burner pan surface (recessed)
const GRATE_Y = -0.006;             // grate top, just under the glass
const COVER_Y = TOP;
const PANE_D = 0.2;
const HOLE = { x: 0.2525, z0: -0.454, z1: -0.05 };   // frame opening (local)

const BURNERS = [
  { key: 'rearLeft', label: 'Rear-left burner', x: -0.125, z: -0.335, r: 0.040, btu: 6500 },
  { key: 'front', label: 'Front burner', x: 0.0, z: -0.165, r: 0.050, btu: 8000 },
  { key: 'rearRight', label: 'Rear-right burner', x: 0.125, z: -0.335, r: 0.040, btu: 6500 },
];
const LEVELS = { off: 0, low: 0.35, med: 0.65, high: 1 };

export function buildRange(ctx) {
  const { app, root } = ctx;
  const G = 'Kitchen';
  const xc = (KITCHEN.rangeX[0] + KITCHEN.rangeX[1]) / 2;
  const g = new THREE.Group();
  g.name = 'range'; g.userData.mergeKids = true;   // body parts never move relative to the range
  g.rotation.y = Math.PI;            // local +z faces the aisle (world -z)
  g.position.set(xc, K.CT, K.KF - 0.005);
  root.add(g);

  const blackEnamel = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const steel = mat('stainless');
  const knobMetal = new THREE.MeshStandardMaterial({ color: 0xc9cbcd, metalness: 0.95, roughness: 0.32 });

  // ---------------------------------------------------------------- body
  slab(g, [-HW, -0.595, -DEPTH], [HW, PAN - 0.012, -0.02], lmat('black'), { cast: false }).name = 'rangeBody';
  // black top frame (one piece): front band over the knob panel, side rails, rear vent band (6178, 3098)
  const frameRingGeo = (outer, hole, y0, y1) => {
    const sh = new THREE.Shape();
    sh.moveTo(outer.x0, -outer.z1); sh.lineTo(outer.x1, -outer.z1); sh.lineTo(outer.x1, -outer.z0); sh.lineTo(outer.x0, -outer.z0); sh.closePath();
    const hp = new THREE.Path();
    hp.moveTo(-hole.x, -hole.z1); hp.lineTo(-hole.x, -hole.z0); hp.lineTo(hole.x, -hole.z0); hp.lineTo(hole.x, -hole.z1); hp.closePath();
    sh.holes.push(hp);
    const eg = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false });
    eg.rotateX(-Math.PI / 2); eg.translate(0, y0, 0); eg.computeVertexNormals();
    return eg;
  };
  const frame = new THREE.Mesh(frameRingGeo({ x0: -HW, x1: HW, z0: -DEPTH, z1: 0.008 }, HOLE, -0.02, TOP), lmat('black'));
  frame.name = 'cooktopFrame'; frame.castShadow = frame.receiveShadow = true; g.add(frame);
  // recessed tub walls + burner pan (1 mm inside the frame opening so no faces coincide)
  const tub = new THREE.Mesh(frameRingGeo({ x0: -HOLE.x - 0.004, x1: HOLE.x + 0.004, z0: HOLE.z0 - 0.004, z1: HOLE.z1 + 0.004 }, { x: HOLE.x - 0.001, z0: HOLE.z0 + 0.001, z1: HOLE.z1 - 0.001 }, PAN - 0.01, -0.017), blackEnamel);
  tub.name = 'cooktopTub'; g.add(tub);
  slab(g, [-HOLE.x, PAN - 0.008, HOLE.z0], [HOLE.x, PAN, HOLE.z1], blackEnamel, { cast: false }).name = 'cooktopPan';
  // rear vent slots on the frame's back band (decals)
  const slotM = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const slotG = new THREE.PlaneGeometry(0.009, 0.028).rotateX(-Math.PI / 2);
  for (let i = 0; i < 24; i++) { const sl = new THREE.Mesh(slotG, slotM); sl.position.set(-0.22 + i * 0.0191, TOP + 0.0002, -0.477); sl.userData.noPick = true; g.add(sl); }

  // sloped knob panel (brushed stainless)
  const panel = new THREE.Group();
  panel.position.set(0, -0.052, 0.012);
  panel.rotation.x = -0.15;          // near-vertical stainless band (3101); knobs point at the aisle
  g.add(panel);
  slab(panel, [-HW, -0.035, -0.006], [HW, 0.035, 0.0], steel, { tile: 0.4 });

  // ---------------------------------------------------------------- grate (one piece cast iron)
  const gs = roundedRectShape(0.505, 0.395, 0.018);
  const cols = 7, rows = 6, cw = 0.505 / cols, ch = 0.395 / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const cx = -0.2525 + cw * (i + 0.5), cy = -0.1975 + ch * (j + 0.5);
    gs.holes.push(roundedRectShape(cw - 0.014, ch - 0.014, 0.008, { path: true, cx, cy }));
  }
  const gg = new THREE.ExtrudeGeometry(gs, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 4 });
  gg.rotateX(-Math.PI / 2);
  gg.translate(0, GRATE_Y - 0.014, -0.255);
  const grate = new THREE.Mesh(gg, mat('castIron'));
  grate.castShadow = true; grate.receiveShadow = true;
  g.add(grate);
  { const fy0 = PAN - 0.002, fy1 = GRATE_Y - 0.012; for (const [fx, fz] of [[-0.23, -0.08], [0.23, -0.08], [-0.23, -0.43], [0.23, -0.43]]) g.add(meshBox(0.016, fy1 - fy0, 0.016, mat('castIron'), [fx, (fy0 + fy1) / 2, fz])); }

  // ---------------------------------------------------------------- burners, flames, electrodes
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0x0d0d0d, roughness: 0.3, clearcoat: 0.5 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x8f9194, metalness: 0.8, roughness: 0.45 });
  const flameGeo = new THREE.ConeGeometry(0.0042, 0.022, 6, 1, true); flameGeo.translate(0, 0.011, 0);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x3d6dff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xa8c8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const N = 22;
  const flames = new THREE.InstancedMesh(flameGeo, flameMat, BURNERS.length * N);
  const cores = new THREE.InstancedMesh(flameGeo, coreMat, BURNERS.length * N);
  flames.frustumCulled = cores.frustumCulled = false;
  flames.userData.noPick = cores.userData.noPick = true;
  g.add(flames, cores);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xdfe9ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = [];
  const state = { burners: [], oven: null, coverT: 0, coverMoving: false, leakTime: 0, igniting: 0, lit: 0 };
  ctx.range = state;

  BURNERS.forEach((b, i) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(b.r + 0.006, b.r + 0.01, 0.012, 28), baseMat);
    base.position.set(b.x, PAN + 0.0055, b.z); g.add(base);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(b.r - 0.004, b.r, 0.008, 28), capMat);
    cap.position.set(b.x, PAN + 0.0155, b.z); g.add(cap);
    // electrode (ceramic + tip)
    const el = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.02, 8), new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.4 }));
    el.position.set(b.x + b.r + 0.012, PAN + 0.014, b.z); g.add(el);
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), sparkMat.clone());
    sp.position.set(b.x + b.r + 0.006, PAN + 0.026, b.z); sp.userData.noPick = true; g.add(sp);
    sparks.push(sp);
    state.burners.push({ ...b, level: 0, gas: false, lit: false, flame: new Smoother(0, 7), knob: null, ring: null });
  });

  // ---------------------------------------------------------------- knobs (LED rings)
  const knobXs = [-0.218, -0.133, -0.048, 0.037, 0.122];
  const knobGeo = mergeAt([
    [new THREE.CylinderGeometry(0.019, 0.021, 0.014, 32), [0, 0.007, 0]],
    [new THREE.CylinderGeometry(0.016, 0.019, 0.006, 32), [0, 0.017, 0]],
    [boxGeo(0.011, 0.022, 0.036, { r: 0.004 }), [0, 0.028, 0]],
  ]);
  const ringGeo = new THREE.TorusGeometry(0.0215, 0.0018, 8, 40);
  const knobs = knobXs.map((x, i) => {
    const holder = new THREE.Group();
    holder.position.set(x, 0, 0);
    panel.add(holder);
    holder.rotation.x = Math.PI / 2;  // knob axis along panel normal (+z of panel)
    const knob = new THREE.Mesh(knobGeo, knobMetal);
    knob.castShadow = true;
    holder.add(knob);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xd9dde0, emissive: 0x2a5cff, emissiveIntensity: 0, roughness: 0.25 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.001;
    holder.add(ring);
    return { holder, knob, ring, ringMat };
  });
  // panel legends: OFF ticks / dot-position marks (small dark decals)
  const legend = (x, kind) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const x2 = c.getContext('2d');
    x2.fillStyle = '#222'; x2.font = 'bold 15px sans-serif'; x2.textAlign = 'center';
    if (kind === 'ign') { x2.fillText('⚡', 64, 22); x2.fillText('IGNITE', 64, 54); }
    else if (kind === 'oven') { x2.fillText('OVEN', 64, 54); x2.fillText('OFF', 64, 20); }
    else { x2.fillText('OFF', 64, 20); const dots = { rearLeft: [[40, 40], [56, 40], [48, 52]], front: [[48, 40], [64, 40], [56, 52]], rearRight: [[56, 40], [72, 40], [64, 52]] }[kind]; dots.forEach(([dx, dy], k) => { x2.beginPath(); x2.arc(dx + 8, dy, 4, 0, 7); if (k === (kind === 'front' ? 2 : kind === 'rearLeft' ? 0 : 1)) x2.fill(); else x2.stroke(); }); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.025), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.position.set(x + 0.034, 0.016, 0.0005); m.userData.noPick = true;
    panel.add(m);
  };
  legend(knobXs[0], 'ign'); legend(knobXs[1], 'rearLeft'); legend(knobXs[2], 'front'); legend(knobXs[3], 'rearRight'); legend(knobXs[4], 'oven');
  app.onUpdate(() => { olRock.rotation.x = ovenLightRef.on ? -0.3 : 0.3; });
  const igniter = knobs[0];
  const ovenKnob = knobs[4];
  state.burners.forEach((b, i) => { b.knob = knobs[i + 1]; });

  // ---------------------------------------------------------------- glass cover (2 panes, middle hinge)
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1c1f22, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.62, clearcoat: 1, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false });
  const rearHinge = new THREE.Group(); rearHinge.position.set(0, COVER_Y, HOLE.z0 + 0.002); g.add(rearHinge);
  const paneW = 2 * HOLE.x - 0.004, th = 0.005;
  const mkPane = () => {
    const pg = new THREE.Group();
    const p = new THREE.Mesh(new THREE.BoxGeometry(paneW, th, PANE_D - 0.002), glass);   // 2 mm gap at the middle hinge
    p.position.set(0, -th / 2, PANE_D / 2); p.renderOrder = 2;
    pg.add(p);
    return { pg, p };
  };
  const rear = mkPane(); rearHinge.add(rear.pg);
  // back hinge knuckles
  for (const s of [-1, 1]) rearHinge.add(meshBox(0.04, 0.012, 0.016, lmat('black'), [s * 0.17, -0.0025, -0.0055]));
  const midHinge = new THREE.Group(); midHinge.position.set(0, 0, PANE_D); rearHinge.add(midHinge);
  const front = mkPane(); midHinge.add(front.pg);
  for (const s of [-1, 1]) midHinge.add(meshBox(0.03, 0.012, 0.014, lmat('black'), [s * 0.17, 0.003, 0]));
  // warning label on the rear pane (7879)
  {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64;
    const x2 = c.getContext('2d');
    x2.fillStyle = 'rgba(235,235,235,0.85)'; x2.textAlign = 'center';
    x2.font = 'bold 18px sans-serif'; x2.fillText('WARNING', 256, 20);
    x2.font = '14px sans-serif'; x2.fillText('DO NOT PLACE PANS ONTO GLASS SURFACE.', 256, 38); x2.fillText('RAISE COVER INTO FULL OPEN POSITION BEFORE USING BURNERS', 256, 56);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.033), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    lbl.rotation.x = -Math.PI / 2; lbl.position.set(0, 0.0006, 0.04); lbl.userData.noPick = true;
    rear.pg.add(lbl);
  }
  const cover = new Actuator({
    duration: 2.4, ease: ease.linear,
    apply: (t) => {
      const a = ease.inOutCubic(seg(t, 0, 0.47)), b = ease.inOutCubic(seg(t, 0.53, 1));
      midHinge.rotation.x = -Math.PI * a * 0.985;   // front pane folds back onto the rear pane
      rearHinge.rotation.x = -Math.PI / 2 * b;      // pair stands upright against the backsplash
      state.coverT = t;
    },
    onStart: () => playSfx('click', g, { zone: 'camper', volume: 0.5 }),
    onArrive: (t) => { playSfx('latch', g, { zone: 'camper', volume: 0.5 }); },
  });
  const coverUp = () => cover.value === 1 && !cover.moving;
  const anyBurnerOn = () => state.burners.some((b) => b.gas);
  rearHinge.userData.entry = registerInteractable([rear.p, front.p], {
    id: 'kitchen.glassCover', label: 'Glass stove cover', group: G,
    action: () => cover.set(cover.target >= 0.5 ? 0 : 1),
    state: () => (cover.value === 0 ? 'Down' : cover.value === 1 ? 'Up (open)' : cover.value <= 0.5 ? 'Front folded' : 'Moving'),
    verb: () => (cover.target >= 0.5 ? 'Lower cover' : 'Fold & raise cover'),
    enabled: () => (cover.target >= 0.5 && anyBurnerOn() ? 'Turn all burners off before lowering the glass cover' : true),
    extra: [
      { label: 'Fold front', action: () => { if (!anyBurnerOn()) cover.set(0.5); } },
      { label: 'Raise', action: () => cover.set(1) },
    ],
  });

  // ---------------------------------------------------------------- oven
  const oven = { gas: false, lit: false, setF: 0, tempF: 70, glow: new Smoother(0, 1.2) };
  state.oven = oven;
  const ovenTop = -0.105, ovenBot = -0.585;
  // cavity
  const cav = new THREE.Mesh(mergeAt([
    [boxGeo(0.47, 0.42, 0.012), [0, (ovenTop + ovenBot) / 2, -0.47]],
    [boxGeo(0.012, 0.42, 0.44), [-0.235, (ovenTop + ovenBot) / 2, -0.25]],
    [boxGeo(0.012, 0.42, 0.44), [0.235, (ovenTop + ovenBot) / 2, -0.25]],
    [boxGeo(0.47, 0.012, 0.44), [0, ovenTop - 0.03, -0.25]],
    [boxGeo(0.47, 0.012, 0.44), [0, ovenBot + 0.05, -0.25]],
  ]), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.55, emissive: 0xff5a10, emissiveIntensity: 0 }));
  g.add(cav);
  // rack
  const rackMat = mat('satinNickel');
  for (const ry of [-0.4, -0.27]) {  // 2 racks (3101)
    for (let i = 0; i < 9; i++) g.add(meshBox(0.004, 0.004, 0.4, rackMat, [-0.2 + i * 0.05, ry, -0.25], { cast: false }));
    for (const rz of [-0.05, -0.45]) g.add(meshBox(0.44, 0.005, 0.005, rackMat, [0, ry, rz], { cast: false }));
  }
  // oven burner flame strip (visible through the bottom slots when lit)
  const ovenFlame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.006, 0.02), new THREE.MeshBasicMaterial({ color: 0x3d6dff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  ovenFlame.position.set(0, ovenBot + 0.06, -0.25); ovenFlame.userData.noPick = true; g.add(ovenFlame);
  const ovenSpark = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), sparkMat.clone()); ovenSpark.position.set(0.17, ovenBot + 0.065, -0.25); g.add(ovenSpark); sparks.push(ovenSpark);
  // drop-down door: black glass with window + stainless bar handle
  const doorPivot = new THREE.Group(); doorPivot.position.set(0, ovenBot, 0.0); g.add(doorPivot);
  const dh = ovenTop - ovenBot;
  const doorBody = new THREE.Mesh(boxGeo(W - 0.006, dh, 0.03, { r: 0.004 }), mat('glassBlack'));
  doorBody.position.set(0, dh / 2, 0.0); doorPivot.add(doorBody);
  const winMat = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: 0.05, transparent: true, opacity: 0.5, clearcoat: 1, depthWrite: false });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.2), winMat);
  win.position.set(0, dh * 0.55, 0.0165); doorPivot.add(win);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.44, 16), mat('satinNickel'));
  handle.rotation.z = Math.PI / 2; handle.position.set(0, dh - 0.03, 0.055); doorPivot.add(handle);
  for (const s of [-1, 1]) doorPivot.add(meshBox(0.014, 0.014, 0.04, mat('satinNickel'), [s * 0.2, dh - 0.03, 0.035]));
  const ovenLightRef = { on: false };
  const ovenLight = createLight({ id: 'int.ovenLight', label: 'Oven light', group: 'Lights', parent: g, position: [0, ovenTop - 0.06, -0.2], kind: 'point', color: 0xffd9a0, intensity: 0.15, distance: 0.9, lenses: [], register: false });
  const ovenBulb = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffe0a0, emissiveIntensity: 0 }));
  ovenBulb.position.set(0.19, ovenTop - 0.05, -0.4); g.add(ovenBulb);
  let ovenLightManual = false; const knobLights = { on: false };
  const setOvenLight = (on) => { ovenLight.set(on); ovenLightRef.on = on; ovenBulb.material.emissiveIntensity = on ? 1.5 : 0; };
  const ovenDoor = new Actuator({
    duration: 0.8, ease: ease.inOutCubic,
    apply: (t) => { doorPivot.rotation.x = t * Math.PI * 0.5; },
    onStart: (tg) => { playSfx('click', g, { zone: 'camper' }); if (tg > 0) setOvenLight(true); },
    onArrive: (tg) => { if (tg === 0) { playSfx('thunk', g, { zone: 'camper' }); setOvenLight(ovenLightManual); } },
  });
  doorPivot.userData.entry = registerInteractable([doorBody, handle], {
    id: 'kitchen.ovenDoor', label: 'Oven door', group: G,
    action: () => ovenDoor.toggle(), state: () => (ovenDoor.target > 0.5 ? 'Open' : 'Closed'), verb: () => (ovenDoor.target > 0.5 ? 'Close' : 'Open'),
  });
  // round oven-light rocker at the far right of the knob panel (3101)
  const olr = new THREE.Group(); olr.position.set(0.21, 0, 0.002); panel.add(olr);
  olr.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.006, 24).rotateX(Math.PI / 2), lmat('black')));
  const olRock = meshBox(0.012, 0.016, 0.006, lmat('blackMatte'), [0, 0, 0.004], { cast: false }); olr.add(olRock);
  // three positions, like the real one: I = knob lights, O = off, II = oven light. The knob rings are dark otherwise (3098, 3101).
  let rockPos = 0;
  registerInteractable([win, olr], {
    id: 'int.ovenLight', label: 'Range light switch (I knobs · II oven)', group: 'Lights',
    action: () => { rockPos = (rockPos + 1) % 3; knobLights.on = rockPos === 1; ovenLightManual = rockPos === 2; olRock.rotation.x = [0, 0.22, -0.22][rockPos]; playSfx('switch', g, { zone: 'camper' }); setOvenLight(ovenLightManual || ovenDoor.target > 0.5); },
    state: () => ['Off', 'I · knob lights', 'II · oven light'][rockPos], verb: () => ['Knob lights', 'Oven light', 'Turn off'][rockPos],
  });

  // ---------------------------------------------------------------- glow light + sounds
  const glow = createLight({ id: 'kitchen.burnerGlow', parent: g, position: [0, 0.07, -0.25], kind: 'point', color: 0x6d8cff, intensity: 0.35, distance: 1.4, register: false });
  glow.set(true); glow.light.intensity = 0;
  const hiss = noiseLoop({ type: 'white', filters: [{ type: 'highpass', frequency: 2600 }, { type: 'lowpass', frequency: 9000 }], gain: 0.12, object: g, zone: 'camper', refDistance: 0.6 });
  const roar = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 700 }, { type: 'peaking', frequency: 220, Q: 1.2, gain: 6 }], gain: 0.5, object: g, zone: 'camper', refDistance: 0.8 });
  const ovenRoar = noiseLoop({ type: 'brown', filters: [{ type: 'lowpass', frequency: 420 }], gain: 0.6, object: doorPivot, zone: 'camper', refDistance: 0.6 });

  // ---------------------------------------------------------------- controls
  const coverReason = 'Raise the glass cover into the full open position before using the burners';
  const knobAngle = (level) => (level > 0 ? -(Math.PI * 0.5 + (1 - level) * Math.PI * 0.6) : 0);
  function setBurner(b, levelName) {
    const lvl = LEVELS[levelName];
    if (lvl > 0 && !coverUp()) { flash(coverReason); return; }
    const wasGas = b.gas;
    b.level = lvl;
    b.gas = lvl > 0;
    if (!b.gas) b.lit = false;
    playSfx('click', b.knob.holder, { zone: 'camper', volume: 0.6 });
    if (b.gas && !wasGas && !hasPropane()) flash('No propane — check the tank valves in the propane compartment');
  }
  state.burners.forEach((b, i) => {
    registerInteractable([b.knob.knob], {
      id: `kitchen.burner.${b.key}`, label: `${b.label} knob`, group: G,
      action: () => setBurner(b, b.gas ? 'off' : 'high'),
      state: () => (!b.gas ? 'Off' : b.lit ? `Lit · ${levelName(b.level)}` : 'Gas ON — not lit'),
      verb: () => (b.gas ? 'Turn off' : 'Turn to HIGH (gas on)'),
      enabled: () => (!b.gas && !coverUp() ? coverReason : true),
      extra: [{ label: 'Hi', action: () => setBurner(b, 'high') }, { label: 'Med', action: () => setBurner(b, 'med') }, { label: 'Lo', action: () => setBurner(b, 'low') }, { label: 'Off', action: () => setBurner(b, 'off') }],
    });
  });
  const levelName = (l) => (l >= 0.99 ? 'High' : l >= 0.6 ? 'Med' : 'Low');

  function setOven(f) {
    oven.setF = f;
    oven.gas = f > 0;
    if (!oven.gas) oven.lit = false;
    playSfx('click', ovenKnob.holder, { zone: 'camper', volume: 0.6 });
  }
  registerInteractable([ovenKnob.knob], {
    id: 'kitchen.ovenKnob', label: 'Oven temperature knob', group: G,
    action: () => setOven(oven.gas ? 0 : 350),
    state: () => (!oven.gas ? 'Off' : oven.lit ? `Lit · ${oven.setF}°F (oven ${Math.round(oven.tempF)}°F)` : `Gas ON ${oven.setF}°F — not lit`),
    verb: () => (oven.gas ? 'Turn off' : 'Turn to 350°F'),
    extra: [{ label: '250°', action: () => setOven(250) }, { label: '350°', action: () => setOven(350) }, { label: '450°', action: () => setOven(450) }, { label: 'Off', action: () => setOven(0) }],
  });

  // igniter: spring-return twist, sparks at every electrode for ~0.8 s
  let twist = 0;
  registerInteractable([igniter.knob], {
    id: 'kitchen.igniter', label: 'Igniter knob', group: G,
    action: () => { twist = 0.0001; state.igniting = 0.85; playSfx('igniter', igniter.holder, { zone: 'camper' }); },
    state: () => (state.igniting > 0 ? 'Sparking' : 'Ready'),
    verb: () => 'Twist to spark',
  });

  // ---------------------------------------------------------------- per-frame
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const tilt = new THREE.Quaternion();
  let sparkClock = 0;
  app.onUpdate((dt, t) => {
    const lp = hasPropane();
    // igniter knob spring animation
    if (twist > 0) { twist += dt; const k = twist < 0.12 ? twist / 0.12 : Math.max(0, 1 - (twist - 0.7) / 0.25); igniter.knob.rotation.y = -0.9 * k; if (twist > 0.95) { twist = 0; igniter.knob.rotation.y = 0; } }
    // sparks
    if (state.igniting > 0) {
      state.igniting -= dt; sparkClock += dt;
      const on = Math.floor(sparkClock / 0.14) % 2 === 0 && (sparkClock % 0.14) < 0.05;
      for (const s of sparks) s.material.opacity = on ? 1 : 0;
      if (on && lp) {
        if (coverUp()) for (const b of state.burners) if (b.gas && !b.lit) { b.lit = true; playSfx('whoosh', b.knob.holder, { zone: 'camper', volume: 0.35 }); }
        if (oven.gas && !oven.lit) { oven.lit = true; playSfx('whoosh', doorPivot, { zone: 'camper', volume: 0.4 }); }
      }
      if (state.igniting <= 0) for (const s of sparks) s.material.opacity = 0;
    }
    // burners
    let lit = 0, unlitGas = 0, i = 0;
    for (const b of state.burners) {
      if (b.lit && !lp) b.lit = false; // flame-out when propane runs out
      b.flame.target = b.lit ? b.level : 0;
      b.flame.tick(dt);
      const f = b.flame.value;
      if (b.lit) lit += b.level; else if (b.gas && lp) unlitGas++;
      setPropaneDraw('burner.' + b.key, b.gas && lp ? b.btu * Math.max(0.3, b.level) : 0);
      // knob rotation + LED ring
      b.knob.knob.rotation.y += (knobAngle(b.level) - b.knob.knob.rotation.y) * Math.min(1, dt * 12);
      b.knob.ringMat.emissive.setHex(b.gas ? 0xff1a1a : 0x2a5cff);
      b.knob.ringMat.emissiveIntensity = has12V() ? (b.gas ? 2.0 : knobLights.on ? 0.9 : 0) : 0;
      // flames
      for (let k = 0; k < N; k++) {
        const a = (k / N) * Math.PI * 2;
        const rr = b.r + 0.0015;
        const flick = 0.85 + 0.25 * Math.sin(t * 31 + k * 2.3 + i * 5) * Math.sin(t * 17 + k);
        const h = f * flick;
        pos.set(b.x + Math.cos(a) * rr, PAN + 0.014, b.z + Math.sin(a) * rr);
        tilt.setFromAxisAngle(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), -0.9 + 0.3 * (1 - f));
        if (h > 0.01) scl.set(1, 0.5 + h * 0.9, 1); else scl.setScalar(0);          // off = gone (a flattened flame still glowed as a dot)
        m4.compose(pos, tilt, scl); flames.setMatrixAt(i * N + k, m4);
        if (h > 0.01) scl.set(0.55, 0.25 + h * 0.4, 0.55); else scl.setScalar(0);
        m4.compose(pos, tilt, scl); cores.setMatrixAt(i * N + k, m4);
      }
      i++;
    }
    flames.instanceMatrix.needsUpdate = true; cores.instanceMatrix.needsUpdate = true;
    state.lit = lit;
    // oven
    if (oven.lit && !lp) oven.lit = false;
    if (oven.gas && !oven.lit && lp) unlitGas++;
    const ovenBurning = oven.lit && oven.tempF < oven.setF + 5;          // thermostat cycling
    oven.tempF += ((ovenBurning ? 520 : 70) - oven.tempF) * dt * (ovenBurning ? 0.05 : 0.02);
    oven.glow.target = oven.lit ? Math.min(1, (oven.tempF - 70) / 300) : 0; oven.glow.tick(dt);
    cav.material.emissiveIntensity = oven.glow.value * 0.35;
    ovenFlame.material.opacity = ovenBurning ? 0.8 + Math.sin(t * 40) * 0.1 : 0;
    setPropaneDraw('oven', oven.gas && lp ? (ovenBurning || !oven.lit ? 7100 : 0) : 0);
    ovenKnob.knob.rotation.y += ((oven.gas ? -(Math.PI * 0.4 + (oven.setF / 500) * Math.PI) : 0) - ovenKnob.knob.rotation.y) * Math.min(1, dt * 10);
    ovenKnob.ringMat.emissive.setHex(oven.gas ? 0xff1a1a : 0x2a5cff);
    ovenKnob.ringMat.emissiveIntensity = has12V() ? (oven.gas ? 2.0 : knobLights.on ? 0.9 : 0) : 0;
    igniter.ringMat.emissive.setHex(0x2a5cff);
    igniter.ringMat.emissiveIntensity = has12V() && knobLights.on ? 0.9 : 0;
    // unlit-gas timer (seconds)
    state.leakTime = unlitGas > 0 ? state.leakTime + dt : 0;
    // light + sound
    glow.light.intensity = lit * 0.07 + (state.igniting > 0 ? 0.02 : 0);
    hiss.setLevel(Math.min(1, unlitGas * 0.6 + lit * 0.12));
    roar.setLevel(Math.min(1, lit * 0.45));
    ovenRoar.setLevel(ovenBurning ? 0.5 : 0);
  });

  return { group: g, state, cover };
}
