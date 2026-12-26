// Dometic Midi Heki (lever version) skylight over the bed: a lid with a bowed pane, hinged at the FRONT edge (heki-lid.js), opened by a bow handle in the shaft, above the blinds: a press on the round button
// frees it, pulled down it pushes the lid up to 15, 30 or 45 degrees (owner and their four pictures of 2026-12-26; how it moves: heki-motion.js, its shapes: heki-bow.js).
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
import { FREE, HINGE, JOINT, STOPS, WALL, bowAt } from './heki-motion.js';
import { BUTTON, TONGUE, barGeo, buttonGeo, catchGeo, lidRails, tongueGeo, wallPicture, wallPlates } from './heki-bow.js';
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
  const bar = part(barGeo(), 'hekiBar'), housing = part(catchGeo(), 'hekiCatch'), plates = part(wallPlates(), 'hekiPlates'), tongue = part(tongueGeo(), 'hekiTongue'), button = part(buttonGeo(), 'hekiButton'), walls = wallPicture(); root.add(walls, hekiWall(WALL, 0.0568));
  button.rotation.z = BUTTON.tilt; const rails = lidRails(), rail = lidAt(new THREE.Mesh(rails.light, mat('plasticWhite')), ...JOINT), railDark = lidAt(new THREE.Mesh(rails.dark, mat('plasticBlack')), ...JOINT); rail.name = 'hekiRails'; railDark.name = 'hekiRailsDark'; rail.castShadow = true;
  markDynamic(hinge, bar, button, tongue, moving);
  let locked = true, stop = 0, was = 0;      // is the bar held by the button? which of the STOPS is it on or on its way to, and from which?
  const hooked = (t) => Math.max(...[stop, was].map((i) => (i === 1 || i === 2 ? THREE.MathUtils.smoothstep(0.03 - Math.abs(t - STOPS[i]), 0, 0.03) : 0)));      // the pegs slip into their hook at the end of the way, and out of it at the beginning
  const buttonAct = new Actuator({ duration: 0.12, ease: ease.inOut, apply: (t) => { const d = -0.0035 * t; button.position.set(BUTTON.at[0] + d * Math.cos(BUTTON.tilt), BUTTON.at[1] + d * Math.sin(BUTTON.tilt), 0); }, onArrive: (t) => { if (t) buttonAct.set(0); } });
  const tongueAct = new Actuator({ duration: 0.10, ease: ease.inOut, apply: (t) => { tongue.position.x = -TONGUE * t; } });
  const lidAct = new Actuator({
    duration: 2.2, ease: ease.linear,
    apply: (t) => {
      const q = bowAt(t, hooked(t));
      hinge.rotation.z = -q.lid; bar.position.set(q.joint[0], q.joint[1], 0); bar.rotation.z = q.arm;
    },
    onArrive: (t) => { if (t > 0) return; locked = true; tongueAct.set(0); playSfx('latch', inner, { zone: 'camper', volume: 0.5 }); },      // pushed up again it snaps in over the tongue
  });
  const press = () => { buttonAct.set(1); playSfx('click', inner, { zone: 'camper' }); }, free = () => { press(); if (!locked) return; locked = false; tongueAct.set(1); stop = 0; lidAct.set(FREE); };
  const go = (i) => { if (locked && i) free(); if (i !== stop) was = stop; stop = i; lidAct.set(STOPS[i]); if (i) { playSfx('click', inner, { zone: 'camper' }); setTimeout(() => playSfx('latch', inner, { zone: 'camper', volume: 0.5 }), 900); } };
  const NAMES = ['Closed', 'Vent 15°', '30°', 'Open 45°'], next = () => (stop >= 3 ? 0 : stop + 1), how = () => (stop >= 3 ? 'Push the bar back up: closes' : `Pull the bar down: ${['15°', '30°', '45°'][stop]}`);
  registerInteractable([button, housing, tongue], {
    id: 'heki.button', label: 'Skylight: release button', group: 'Bed',
    action: () => { if (!locked && !stop) go(0); else free(); }, state: () => (locked ? 'Holds the bar' : stop ? 'The bar is down' : 'The bar is free'), verb: () => (locked ? 'Press: frees the bar' : stop ? 'Press' : 'Push the bar back in'),
  });
  registerInteractable([bar, plates, walls], {
    id: 'heki.bar', label: 'Skylight: bow handle', group: 'Bed', enabled: () => !locked || 'Press the round button first',
    action: () => go(next()), state: () => (locked ? 'Held by the button' : stop ? NAMES[stop] : 'Free'), verb: how,
  });
  registerInteractable([lid, lidFrame, pane, rim, curb, clips, rail, railDark, ...fixed], {      // the skylight as a whole: does both, the button too
    id: 'heki', label: 'Heki skylight (over bed)', group: 'Bed',
    action: () => go(next()), state: () => `${lidAct.moving ? 'Moving…' : NAMES[stop]} · ${blindLabel()}`, verb: () => (locked ? 'Press the button and pull the bar down: 15°' : how()),
    extra: [
      ...['Close', '15°', '30°', '45°'].map((label, i) => ({ label, action: () => go(i) })),
      { label: 'Blackout', action: () => setBlind(blindAct.target > 0.5 ? 0 : 1) },
      { label: 'Screen', action: () => setFly(flyAct.target > 0.5 ? 0 : 1) },
      { label: '½ + ½', action: () => { blindAct.set(0.5); flyAct.set(0.5); } },
    ],
  });
  return { lidAct, blindAct, flyAct };
}
