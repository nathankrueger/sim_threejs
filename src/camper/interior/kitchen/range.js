// Furrion 21" 3-burner gas range with oven (photos 2817, 6178, 7879, 5576).
// Knobs, viewer's left → right (user-confirmed): IGNITER (spring-return, sparks),
// rear-left burner, front burner, rear-right burner, OVEN temperature.
// Real sequence: turn a burner/oven knob → gas flows (red LED ring, hiss, no
// flame) → twist the igniter → sparks at every electrode → flames light where
// gas is flowing. ctx.range.leakTime counts seconds of unlit gas.
// The 2-piece glass cover (middle hinge) must be FULLY raised before burners
// can be used; it can't be lowered while any burner is on.
import { RANGE_BOTTOM } from './range-dims.js';
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease, seg, Smoother } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { createLight, lampDaylight } from '../../../core/lights.js';
import { selfGain } from '../../../core/outgain.js';
import { playSfx, noiseLoop } from '../../../core/audio.js';
import { sys, hasPropane, has12V, setPropaneDraw } from '../../../core/systems.js';
import { roundedRectShape } from '../../../core/geom.js';
import { K, lmat, meshBox, boxGeo, mergeAt, slab } from '../kit.js';
import { KITCHEN } from './cabinets.js';
import { grateGeometry, castIron, GRATE, WELLS } from './grate.js';
import { burnerMeshes, HEAD_R, PORT_Y, IGNITER } from './burner.js';
import { burnerFlames } from './flames.js';
import { buildPan, buildFrame } from './cooktop-pan.js';
import { ovenHandle, footStrip, doorInside, ovenHinges } from './oven-front.js';
import { ovenTowels } from './towels.js';
import { ovenInside, TUBE } from './oven-inside.js';
import { pizza } from './pizza.js';

const W = 0.533, HW = W / 2;       // 21" wide
const DEPTH = 0.50;
// Drop-in cooktop: the black frame is basically flush with the counter (user: "it's
// basically flush when closed"), burners + grate sit recessed in a tub below it and
// the closed 2-pane glass cover lies inside the frame, level with its top.
const TOP = 0.006;                  // frame / closed-glass top above the counter surface
const PAN = -0.052;                 // floor of the burner pan, 50 mm under the grate top (3100)
const GRATE_Y = -0.002;             // grate top, just under the glass
const COVER_Y = TOP;
const PANE_D = 0.2;
const OVEN = { w: 0.458, h: 0.232, d: 0.420, y: RANGE_BOTTOM + 0.128 }, OVEN_Z = -0.021;      // clear cavity: 458 × 232 mm at the mouth (3101), its floor 12.8 cm above the range's underside
const HOLE = { x: 0.2435, z0: -0.436, z1: -0.032 };   // frame opening (local): 23 mm side rails, 40 mm front band (3098 rectified)
const BACK = -0.4135;               // back edge of the grate

const at = ({ x, d }, s) => ({ x: s * x / 1000, z: BACK + d / 1000, r: HEAD_R });   // burners sit where the grate's fingers point
const DIRECT = 9;             // layer of what only the eye sees, not the reflection probes (core/lightzones.js), which know nothing of what stands in between
const BURNERS = [
  { key: 'rearLeft', label: 'Rear-left burner', ...at(WELLS.rear, -1), btu: 6500 },
  { key: 'front', label: 'Front burner', ...at(WELLS.front, 1), btu: 8000 },
  { key: 'rearRight', label: 'Rear-right burner', ...at(WELLS.rear, 1), btu: 6500 },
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

  const steel = mat('stainless');
  const knobMetal = new THREE.MeshStandardMaterial({ color: 0xc9cbcd, metalness: 0.95, roughness: 0.32 });

  // ---------------------------------------------------------------- body
  // hollow: walls round the oven's cavity, a black enamel frame round its mouth (3101)
  { const y0 = RANGE_BOTTOM + 0.0015, y1 = PAN - 0.026, cx = OVEN.w / 2 + 0.002, cy0 = OVEN.y - 0.002, cy1 = OVEN.y + OVEN.h + 0.002, blk = lmat('black'), zb = -0.022 - OVEN.d - 0.004;
    for (const [a, b] of [[[-HW, y0, -DEPTH], [-cx, y1, -0.02]], [[cx, y0, -DEPTH], [HW, y1, -0.02]], [[-cx, y0, -DEPTH], [cx, cy0, -0.02]], [[-cx, cy1, -DEPTH], [cx, y1, -0.02]], [[-cx, cy0, -DEPTH], [cx, cy1, zb]]]) slab(g, a, b, blk, { cast: false }).name = 'rangeBody';
    // the range stands 4 cm proud of the wood beside it (2338, 3101): black cheeks close it there from the body up to the top frame and forward to the knob panel
    for (const [a, b] of [[[-HW, -0.0865, -0.02], [HW, -0.0205, 0.0004]], [[-HW, y1, -0.06], [0.018 - HW, -0.0205, -0.02]], [[HW - 0.018, y1, -0.06], [HW, -0.0205, -0.02]]]) slab(g, a, b, blk, { cast: false, tile: 0.5 }).name = 'rangeCheek'; }
  // black top frame (one piece): front band over the knob panel, side rails, slotted vent rail at the back; the burner pan inside it
  buildFrame(g, { hole: HOLE, half: HW, back: BACK, z0: -DEPTH, z1: 0.008, top: TOP });
  buildPan(g, { hole: HOLE, pan: PAN, burners: BURNERS, back: BACK });

  // sloped knob panel (brushed stainless)
  const panel = new THREE.Group();
  panel.position.set(0, -0.052, 0.012);
  panel.rotation.x = -0.15;          // near-vertical stainless band (3101); knobs point at the aisle
  g.add(panel);
  slab(panel, [-HW, -0.035, -0.006], [HW, 0.035, 0.0], steel, { tile: 0.4 }); slab(panel, [-HW, -0.034, -0.0135], [HW, 0.034, -0.006], lmat('black'), { cast: false, tile: 0.5 }).name = 'rangeCheek';

  // ---------------------------------------------------------------- grate (one piece cast iron)
  const gg = grateGeometry(); gg.translate(0, GRATE_Y, BACK + GRATE.D / 2);
  const grate = new THREE.Mesh(gg, castIron()); grate.name = 'cooktopGrate';
  grate.castShadow = true; grate.receiveShadow = true;
  g.add(grate);

  // ---------------------------------------------------------------- burners, flames, electrodes
  app.camera.layers.enable(DIRECT);
  const fire = burnerFlames(BURNERS, { y: PAN + PORT_Y, r: BURNERS[0].r + 0.0005, tube: { x: 0, y: OVEN.y + (TUBE.y + 2) / 1000, z0: OVEN_Z + TUBE.z0 / 1000, z1: OVEN_Z + TUBE.z1 / 1000, n: 24, r: TUBE.r / 1000 } }); g.add(fire.mesh);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xdfe9ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = [];
  const state = { burners: [], oven: null, coverT: 0, coverMoving: false, leakTime: 0, igniting: 0, lit: 0 };
  ctx.range = state;

  BURNERS.forEach((b, i) => {
    for (const m of burnerMeshes()) { m.position.set(b.x, PAN + m.position.y, b.z); g.add(m); }
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), sparkMat.clone());
    sp.position.set(b.x + IGNITER.x - 0.006, PAN + IGNITER.y - 0.001, b.z); sp.userData.noPick = true; g.add(sp);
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
    ring.layers.set(DIRECT);      // not in the picture the room's gloss mirrors: the red rings shone from the oven's walls, its open door and the fridge's edge (user)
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
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.025), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.position.set(x + 0.034, 0.016, 0.0005); m.userData.noPick = true;
    panel.add(m);
  };
  legend(knobXs[0], 'ign'); legend(knobXs[1], 'rearLeft'); legend(knobXs[2], 'front'); legend(knobXs[3], 'rearRight'); legend(knobXs[4], 'oven');
  app.onUpdate(() => { olRock.rotation.x = ovenLightRef.on ? -0.3 : 0.3; });
  const igniter = knobs[0];
  const ovenKnob = knobs[4];
  state.burners.forEach((b, i) => { b.knob = knobs[i + 1]; });

  // ---------------------------------------------------------------- glass cover (2 panes, middle hinge)
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0c0d0e, roughness: 0.04, transparent: true, opacity: 0.58, specularIntensity: 0.6, clearcoat: 0, side: THREE.DoubleSide, depthWrite: false });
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
  for (const s of [-1, 1]) rearHinge.add(meshBox(0.024, 0.012, 0.016, lmat('black'), [s * 0.2303, -0.0025, -0.0055]));   // in the corner notches of the vent rail (3098)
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
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.033), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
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
  const ovenTop = -0.105, ovenBot = RANGE_BOTTOM + 0.010, oh = ovenTop - ovenBot - 0.055;
  // cavity
  const inside = ovenInside({ w: OVEN.w, h: OVEN.h, d: OVEN.d }); inside.position.set(0, OVEN.y, OVEN_Z); g.add(inside); inside.traverse((o) => { if (o.isMesh) o.userData.noMerge = true; });
  { // the row of round holes in the sill below the mouth (3101)
    const c = [], hole = new THREE.CircleGeometry(0.0085, 24); for (let i = 0; i < 10; i++) c.push([hole, [(i - 4.5) * 0.0425, OVEN.y - 0.022, -0.0194]]); const m = new THREE.Mesh(mergeAt(c), new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 1 })); m.name = 'ovenSillHoles'; m.userData.noPick = true; g.add(m); }
  // a pepperoni pizza on the rack (user; 5576 shows one coming out of this oven). It stays in there, door open or shut (user): the lamp shows it through the window.
  const shelf = new THREE.Group(); shelf.name = 'ovenShelf'; shelf.userData.noMerge = true; inside.add(shelf); if (inside.userData.rack) shelf.add(inside.userData.rack);
  { const pie = pizza({ r: 0.145 }); pie.position.set(0.004, inside.userData.rackY, -0.168); pie.rotation.y = 0.4; pie.traverse((o) => { if (o.isMesh) o.userData.noMerge = true; }); shelf.add(pie); shelf.userData.pie = pie; }
  const ovenSpark = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), sparkMat.clone()); ovenSpark.position.set(0.007, OVEN.y + 0.027, OVEN_Z - 0.056);      // at the igniter's holder in front of the burner
   g.add(ovenSpark); sparks.push(ovenSpark);
  // drop-down door: black glass with window + stainless bar handle
  const doorPivot = new THREE.Group(); doorPivot.position.set(0, ovenBot, 0.0); g.add(doorPivot);
  const dh = ovenTop - ovenBot;
  // a real window: the door is open there behind two tinted panes, so the lit oven shows and the dark one looks black
  const WIN = { w: 0.350, h: 0.206, y: dh * 0.52 + 0.012 };
  const bodyG = (() => { const e = 0.0025, s = roundedRectShape(W - 0.006, dh, 0.004); s.holes.push(roundedRectShape(WIN.w, WIN.h, 0.012, { path: true, cx: 0, cy: WIN.y - dh / 2 })); const q = new THREE.ExtrudeGeometry(s, { depth: 0.03 - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 3, curveSegments: 8 }); q.translate(0, 0, -0.015 + e);
    // seen along the door's side, its rounded rear edges and corners mirrored the bright room in a line thinner than a pixel, drawn as dashes: they are shaded like the side they belong to
    const N = q.attributes.normal, P = q.attributes.position; for (let i = 0; i < N.count; i++) { const x = N.getX(i), y = N.getY(i), z = P.getZ(i) < 0 ? 0 : N.getZ(i), side = Math.hypot(x, y); if (side < 0.05) continue; const k = side / Math.hypot(side, z), up = Math.abs(y) > Math.abs(x); N.setXYZ(i, up ? 0 : Math.sign(x) * k, up ? Math.sign(y) * k : 0, z / Math.hypot(side, z)); }
    return q; })();
  const doorBody = new THREE.Mesh(bodyG, mat('glassBlack'));
  doorBody.position.set(0, dh / 2, 0.0); doorPivot.add(doorBody);
  const winMat = new THREE.MeshPhysicalMaterial({ name: 'ovenWindow', color: 0x040405, roughness: 0.05, transparent: true, opacity: 0.44, clearcoat: 1, depthWrite: false });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(WIN.w + 0.012, WIN.h + 0.012), winMat);
  win.position.set(0, WIN.y, 0.0146); doorPivot.add(win);
  const HY = dh - 0.034, HZ = 0.039;                       // bar: its middle 34 mm under the top of the door, its back 24 mm off the glass (6178)
  const handle = ovenHandle({ w: W - 0.030 }); handle.position.set(0, HY, HZ); doorPivot.add(handle);
  doorPivot.add(footStrip({ w: W - 0.008, z: 0.015 }), doorInside({ w: W - 0.008, h: dh, z: -0.015 }));
  const towels = ovenTowels(); towels.position.set(0, HY + 0.001, HZ + 0.0100); doorPivot.add(towels);
  const hinges = ovenHinges({ foot: ovenBot, face: -0.02 }); g.add(hinges.g);
  const ovenLightRef = { on: false };
  // The lamp stands inside the oven and shines to the back and down only. As a bare point of light it shone through the oven's walls and lit the
  // cabinets, the floor and the towels around it (user). It burns only when the switch is on (user), not when the door opens.
  const ovenLight = createLight({ id: 'kitchen.ovenLamp', label: 'Oven light', group: 'Lights', parent: g, position: [0.09, OVEN.y + OVEN.h - 0.012, -0.050], kind: 'spot', target: [-0.03, OVEN.y + 0.05, -0.34], angle: 1.02, penumbra: 0.65, color: 0xffe2b8, intensity: 0.020, distance: 0.62, lenses: [], register: false });
  const ovenBulb = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffe0a0, emissiveIntensity: 0 }));
  ovenBulb.position.set(0.205, OVEN.y + OVEN.h - 0.030, -0.385); g.add(ovenBulb);
  let ovenLightManual = false; const knobLights = { on: false };
  const setOvenLight = (on) => { ovenLight.set(on); ovenLightRef.on = on; ovenBulb.material.emissiveIntensity = on ? 1.5 : 0; };
  const ovenDoor = new Actuator({
    duration: 0.8, ease: ease.inOutCubic,
    apply: (t) => { doorPivot.rotation.x = t * Math.PI * 0.5; hinges.pose(t * Math.PI * 0.5); towels.rotation.x = -doorPivot.rotation.x; },      // towels keep hanging straight down (3101)
    onStart: (tg) => { playSfx('click', g, { zone: 'camper' }); },
    onArrive: (tg) => { if (tg === 0) playSfx('thunk', g, { zone: 'camper' }); },
  });
  doorPivot.userData.entry = registerInteractable([doorBody, ...handle.children], {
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
    action: () => { rockPos = (rockPos + 1) % 3; knobLights.on = rockPos === 1; ovenLightManual = rockPos === 2; olRock.rotation.x = [0, 0.22, -0.22][rockPos]; playSfx('switch', g, { zone: 'camper' }); setOvenLight(ovenLightManual); },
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
    let lit = 0, unlitGas = 0, i = 0; const led = 1.1 / Math.max(0.5, app.renderer.toneMappingExposure);      // the rings look the same to the opened eye of a dark room as by day: red is red, not white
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
      b.knob.ringMat.emissiveIntensity = has12V() ? (b.gas ? led : knobLights.on ? led * 0.8 : 0) : 0;
      fire.set(i, f);
      i++;
    }
    fire.tick(t);
    state.lit = lit;
    // oven
    if (oven.lit && !lp) oven.lit = false;
    if (oven.gas && !oven.lit && lp) unlitGas++;
    const ovenBurning = oven.lit && oven.tempF < oven.setF + 5;          // thermostat cycling
    oven.tempF += ((ovenBurning ? 520 : 70) - oven.tempF) * dt * (ovenBurning ? 0.05 : 0.02);
    oven.glow.target = ovenBurning ? 1 : 0; oven.glow.tick(dt);         // full while it heats up, low once the thermostat holds
    { // with its lamp on the whole oven is softly lit, brightest where the enamel is open to the lamp, and the picture looks the same by day and by night
      const w = inside.userData.wall, k = Math.pow(2.2 / Math.max(0.5, app.renderer.toneMappingExposure), 0.55), f = oven.glow.value, blue = inside.userData.blue;
      w.emissiveIntensity = ovenLightRef.on ? 0.085 * k : 0; if (ovenLightRef.on) ovenLight.light.intensity = 0.024 * k;
      // alight it shows no red at all, only a faint blue from the small flames under the baffle (user)
      fire.set(state.burners.length, f * 0.3); blue.visible = f > 0.02; if (blue.visible) blue.material.color.setRGB(0.045, 0.13, 0.60).multiplyScalar(1.1 * f * (1 + 0.04 * Math.sin(t * 21) + 0.03 * Math.sin(t * 34)) * selfGain.value); }
    setPropaneDraw('oven', oven.gas && lp ? (ovenBurning || !oven.lit ? 7100 : 0) : 0);
    ovenKnob.knob.rotation.y += ((oven.gas ? -(Math.PI * 0.4 + (oven.setF / 500) * Math.PI) : 0) - ovenKnob.knob.rotation.y) * Math.min(1, dt * 10);
    ovenKnob.ringMat.emissive.setHex(oven.gas ? 0xff1a1a : 0x2a5cff);
    ovenKnob.ringMat.emissiveIntensity = has12V() ? (oven.gas ? led : knobLights.on ? led * 0.8 : 0) : 0;
    igniter.ringMat.emissive.setHex(0x2a5cff);
    igniter.ringMat.emissiveIntensity = has12V() && knobLights.on ? led * 0.8 : 0;
    // unlit-gas timer (seconds)
    state.leakTime = unlitGas > 0 ? state.leakTime + dt : 0;
    // light + sound
    { // the light comes from the burners that burn: under their caps, so it falls on the pan and up through the grate, weak against daylight (user)
      let sx = 0, sz = 0, sw = 0; for (const b of state.burners) { const w = b.flame.value; sx += b.x * w; sz += b.z * w; sw += w; }
      if (sw > 0.01) glow.light.position.set(sx / sw, PAN + PORT_Y + 0.004, sz / sw);
      glow.light.intensity = (Math.min(1.6, sw) * 0.0085 + (state.igniting > 0 ? 0.002 : 0)) * lampDaylight(); }
    hiss.setLevel(Math.min(1, unlitGas * 0.6 + lit * 0.12));
    roar.setLevel(Math.min(1, lit * 0.45));
    ovenRoar.setLevel(ovenBurning ? 0.5 : 0);
  });

  return { group: g, state, cover };
}
