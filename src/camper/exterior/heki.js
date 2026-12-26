// Dometic Midi Heki (lever version) skylight over the bed: a lid with a bowed pane, hinged at the FRONT edge (heki-lid.js), opened by a bow handle in the shaft, above the blinds: it rests on a round
// knob; pressed in, that lets it drop under the knob, pulled on it pushes the lid up to 15, 30 or 45 degrees (owner and their pictures of 2026-12-26; how it moves: heki-motion.js, its shapes: heki-bow.js).
// What one sees of the skylight from the bed, frame, blackout blind and flyscreen: heki-inside.js.
import * as THREE from 'three';
import { OPENINGS, ceilingYAt } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { addCut } from './util.js';
import { roofYAt, roofSlopeAt } from './shell.js';
import { lieOnRoof } from './roof-bed.js';
import { hekiLid, hekiInner, hekiFoot, hekiRim, hekiWall } from './heki-lid.js';
import { FORKS, FREE, HINGE, JOINT, KNOB, WALL, bowAt, pushed } from './heki-motion.js';
import { barGeo, housingGeo, knobGeo, lidRails, wallPicture, wallPlates } from './heki-bow.js';
import { markDynamic } from './merge.js';
import { buildHekiInside } from './heki-inside.js';

export function buildHeki(app, group) {
  const H = OPENINGS.roof.heki;
  const x = H.x, z = H.z;
  const sx = H.sizeX, sz = H.sizeZ; // 0.5 (x) × 0.7 (z) cut-out
  const yR = roofYAt(x), slope = roofSlopeAt(x);
  const ceilAt = ceilingYAt(x, 0);
  addCut('heki', [x, (yR + ceilAt) / 2 - 0.02, z], [sx / 2, (yR - ceilAt) / 2 + 0.14, sz / 2], 0.04, 1);
  const root = new THREE.Group(); root.name = 'heki';
  root.position.set(x, yR, z);
  root.rotation.z = slope;
  group.add(root);
  // foot, lid and pane from outside: heki-lid.js. Hinged at the FRONT edge (+x, toward the cab), it lifts at the rear (8408, 3078)
  const { foot: curb, seal, clips } = hekiFoot(); root.add(curb, seal, clips); lieOnRoof(curb, { frame: root, full: 0.0045, none: 0.0240 });      // its top stays level across the ridge, its lower edge follows the roof down on both sides
  const hinge = new THREE.Group(); hinge.position.set(HINGE.x, HINGE.y, 0); root.add(hinge); const lidAt = (o, x2 = 0, y2 = 0, z2 = 0) => { o.position.set(x2 - HINGE.x, y2 - HINGE.y, z2); hinge.add(o); return o; };      // places in the skylight's frame, lid shut
  // clear, colourless acrylic, dome and inner sheet (user; 5614, 6251, 8408: sky and trees show in their own colours). A pane adds its mirror image and takes a little light: the blending
  // is 'picture behind x 0.96 + mirror image', not the usual mix, in which so clear a pane would mirror nothing. Through all three faces 88 % is left
  const lidMat = new THREE.MeshPhysicalMaterial({ name: 'hekiLid', color: 0x000000, roughness: 0.05, transparent: true, opacity: 0.04, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, specularIntensity: 1, clearcoat: 0.8, clearcoatRoughness: 0.04, depthWrite: false, side: THREE.DoubleSide });
  const { g: lidParts, frame: lidFrame, pane: lid } = hekiLid(lidMat); lidAt(lidParts);
  // inner glazing: a flat acrylic sheet under the bowed one (lifts with it)
  const pane = lidAt(hekiInner(lidMat, 0.059), 0, 0.059), rim = lidAt(hekiRim(0.0584));
  // frame, blinds and shaft under it: heki-inside.js. The shaft stands in front of the curb up to the glass: the curb's own inside is lit as outdoors and showed as a dark blue band (8408)
  const { inner, fixed, moving, blindAct, flyAct, setBlind, setFly, label: blindLabel } = buildHekiInside(app, root, { y: ceilAt - yR, yGlass: 0.0565 });
  // the bow and what holds it, all of the frame's cream plastic; the bow alone carries the open lid
  const cream = fixed[0].material, part = (geo, name, m = cream) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  const bar = part(barGeo(), 'hekiBar'), housing = part(housingGeo(), 'hekiHousing'), plates = part(wallPlates(), 'hekiPlates'), knob = part(knobGeo(), 'hekiKnob'), walls = wallPicture(); root.add(walls, hekiWall(WALL, 0.0568));
  knob.position.y = KNOB.y; const rails = lidRails(), rail = lidAt(new THREE.Mesh(rails.light, mat('plasticWhite')), ...JOINT), railDark = lidAt(new THREE.Mesh(rails.dark, mat('plasticBlack')), ...JOINT); rail.name = 'hekiRails'; railDark.name = 'hekiRailsDark'; rail.castShadow = true;
  markDynamic(hinge, bar, knob, moving);
  // The way of the bar: down under the knob, forward along the guide, and at 15 and 30 degrees back into a hook. `goal`: -1 hanging free under the knob, 0 shut, 1 and 2 the hooks, 3 the end.
  let locked = true, goal = 0, hook = 0, finger = 0, past = 0;      // does the bar lie on the knob? which hook do the pegs stand in, if any? how far do a finger and the bar on its way past press the knob in?
  const pose = (t, h = null) => { const q = bowAt(t, h); hinge.rotation.z = -q.lid; bar.position.set(q.joint[0], q.joint[1], 0); bar.rotation.z = q.arm; };
  const setKnob = () => { knob.position.x = -WALL.x + KNOB.out - KNOB.travel * Math.max(finger, past); };
  const latch = () => playSfx('latch', inner, { zone: 'camper', volume: 0.5 }), click = () => playSfx('click', inner, { zone: 'camper' });
  const lidAct = new Actuator({ duration: 2.6, ease: ease.linear, apply: (t) => { pose(t); past = pushed(t); setKnob(); }, onArrive: () => onward() });
  const hookAct = new Actuator({ duration: 0.45, apply: (k) => { if (hook) pose(0, [hook - 1, k]); }, onArrive: (k) => (k ? latch() : onward()) });
  const buttonAct = new Actuator({ duration: 0.13, apply: (k) => { finger = k; setKnob(); }, onArrive: (k) => { if (!k) return; if (locked && goal) { locked = false; onward(); } buttonAct.set(0); } });
  /** the next piece of the way to `goal` */
  function onward() {
    if (hook) { hookAct.set(hook === goal ? 1 : 0); if (hook === goal || hookAct.raw) return; hook = 0; }      // out of the hook first
    if (locked) { if (goal) buttonAct.set(1); return; }
    lidAct.set(goal < 0 ? FREE : goal === 0 ? 0 : FORKS[goal - 1] ?? 1); if (lidAct.moving) return;
    if (goal === 0) { locked = true; latch(); }      // pushed up again it lies on the knob, which comes out under it
    else if (goal === 1 || goal === 2) { hook = goal; hookAct.set(1); }
  }
  const go = (i) => { if (i === goal) return; goal = i; click(); onward(); };
  const press = () => { if (locked) go(-1); else { click(); buttonAct.set(1); } };
  const NAMES = ['Closed', 'Vent 15°', '30°', 'Open 45°'], free = () => goal < 0, next = () => (goal >= 3 ? 0 : Math.max(0, goal) + 1), how = () => (goal >= 3 ? 'Push the bar back up: closes' : `Pull the bar: opens to ${['15°', '30°', '45°'][Math.max(0, goal)]}`);
  registerInteractable([knob, housing], {
    id: 'heki.button', label: 'Skylight: release button', group: 'Bed',
    action: () => { if (free()) go(0); else press(); }, state: () => (locked ? 'Holds the bar' : free() ? 'The bar hangs under it' : 'The bar is down'), verb: () => (locked ? 'Press: the bar drops under it' : free() ? 'Push the bar back up onto it' : 'Press'),
  });
  registerInteractable([bar, plates, walls], {
    id: 'heki.bar', label: 'Skylight: bow handle', group: 'Bed', enabled: () => !locked || 'Press the round button first',
    action: () => go(next()), state: () => (locked ? 'Rests on the button' : free() ? 'Free, under the button' : NAMES[goal]), verb: how,
  });
  registerInteractable([lid, lidFrame, pane, rim, curb, clips, rail, railDark, ...fixed], {      // the skylight as a whole: does both, the button too
    id: 'heki', label: 'Heki skylight (over bed)', group: 'Bed',
    action: () => go(next()), state: () => `${lidAct.moving || hookAct.moving ? 'Moving…' : free() ? 'Closed, bar free' : NAMES[goal]} · ${blindLabel()}`, verb: () => (locked ? 'Press the button and pull the bar down: 15°' : how()),
    extra: [
      ...['Close', '15°', '30°', '45°'].map((label, i) => ({ label, action: () => go(i) })),
      { label: 'Blackout', action: () => setBlind(blindAct.target > 0.5 ? 0 : 1) },
      { label: 'Screen', action: () => setFly(flyAct.target > 0.5 ? 0 : 1) },
      { label: '½ + ½', action: () => { blindAct.set(0.5); flyAct.set(0.5); } },
    ],
  });
  return { lidAct, blindAct, flyAct };
}
