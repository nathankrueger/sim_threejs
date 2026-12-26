// The oven of the Furrion range as one thing: cavity with rack and pizza, the enamelled front round its mouth, the drop-down door with handle and towels, its lamp and the switch that lights it.
// Frame of the range (range-dims.js). What the burner in it does, and the knob, stand with the other burners in range.js.
import * as THREE from 'three';
import { Actuator, ease, Smoother } from '../../../core/anim.js';
import { registerInteractable } from '../../../core/interact.js';
import { createLight } from '../../../core/lights.js';
import { playSfx } from '../../../core/audio.js';
import { MOUTH, DOOR } from './range-dims.js';
import { ovenHandle, footStrip, doorPane, doorInside, ovenHinges } from './oven-door.js';
import { ovenMouth } from './oven-mouth.js';
import { ovenInside } from './oven-inside.js';
import { ovenTowels } from './towels.js';
import { pizza } from './pizza.js';

/** the clear cavity, and how far behind the enamelled front it begins (3101) */
export const LIP = 0.012, OVEN = { w: MOUTH.w + 0.002, h: MOUTH.h, d: 0.385, y: MOUTH.foot }, OVEN_Z = MOUTH.z - LIP;
const BAR = { w: 0.503, y: DOOR.h - 0.034, z: DOOR.front + 0.024 };      // the handle: its middle 34 mm under the top of the door, its back 24 mm off the glass (6178)

/** cavity with its rack; on it a pepperoni pizza (user; 5576 shows one coming out of this oven) that stays in there, door open or shut (user): the lamp shows it through the window */
function cavity(g) {
  const inside = ovenInside({ w: OVEN.w, h: OVEN.h, d: OVEN.d }), shelf = new THREE.Group(), pie = pizza({ r: 0.145 }); inside.position.set(0, OVEN.y, OVEN_Z); g.add(inside);
  shelf.name = 'ovenShelf'; inside.add(shelf); shelf.add(inside.userData.rack, pie); pie.position.set(0.004, inside.userData.rackY, -0.168); pie.rotation.y = 0.4; shelf.userData.pie = pie;
  inside.traverse((o) => { if (o.isMesh || o === shelf) o.userData.noMerge = true; }); return inside;
}

/** the door on its pivot. Returns { pivot, pose(t), grips, window, sign, open, skirt }: open = what is only to be seen while it is not shut, skirt = what is only there while it is */
function door(g) {
  const pivot = new THREE.Group(); pivot.position.set(0, DOOR.foot, 0); g.add(pivot);
  const { pane, window } = doorPane(), back = doorInside(), handle = ovenHandle({ w: BAR.w }), towels = ovenTowels(), hinges = ovenHinges({ foot: DOOR.foot, face: MOUTH.z });
  handle.position.set(0, BAR.y, BAR.z); towels.position.set(0, BAR.y + 0.001, BAR.z + 0.0100); pivot.add(pane, window, handle, footStrip({ w: DOOR.w - 0.002, z: DOOR.front }), back.shut, back.open, back.skirt, towels); g.add(hinges.g);
  const pose = (t) => { const a = t * DOOR.open; pivot.rotation.x = a; hinges.pose(a); towels.rotation.x = -a; };      // the towels go on hanging straight down (3101)
  return { pivot, pose, window, sign: back.sign, grips: [pane, ...handle.children, back.pan], open: [back.open, hinges.g], skirt: back.skirt };
}

/** sw: the round switch { cap, rock } on the knob panel; spark: material of the igniter's spark */
export function buildOven(app, g, { spark, knobSwitch: sw }) {
  const G = 'Kitchen', inside = cavity(g), front = ovenMouth(g, LIP), D = door(g), zone = { zone: 'camper' };
  const state = { gas: false, lit: false, setF: 0, tempF: 70, glow: new Smoother(0, 1.2) };
  const sparkBall = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), spark.clone()); sparkBall.position.set(0.006, OVEN.y + 0.026, OVEN_Z - 0.053); g.add(sparkBall);      // at the igniter's holder in front of the burner

  // The lamp stands inside the oven and shines to the back and down only. As a bare point of light it shone through the oven's walls and lit the
  // cabinets, the floor and the towels around it (user). It burns only when the switch is on (user), not when the door opens.
  const lamp = createLight({ id: 'kitchen.ovenLamp', label: 'Oven light', group: 'Lights', parent: g, position: [0.082, OVEN.y + OVEN.h - 0.012, OVEN_Z - 0.028], kind: 'spot', target: [-0.027, OVEN.y + 0.045, OVEN_Z - 0.290], angle: 1.02, penumbra: 0.65, color: 0xffe2b8, intensity: 0.020, distance: 0.62, lenses: [], register: false });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffe0a0, emissiveIntensity: 0 })); bulb.position.set(OVEN.w / 2 - 0.024, OVEN.y + OVEN.h - 0.030, OVEN_Z - OVEN.d + 0.021); g.add(bulb);

  // behind the shut door nothing of its inner side and of the front is drawn (hidden from the start: core/headspace.js then knows that it comes and goes)
  const hidden = [...D.open, front]; for (const o of hidden) { o.visible = false; o.userData.bakeShow = true; }
  const act = new Actuator({
    duration: 0.8, ease: ease.inOutCubic, apply: (t) => { const ajar = t > 0.0005; D.pose(t); D.sign.scale.z = ajar ? -1 : 1; for (const o of hidden) o.visible = ajar; D.skirt.visible = !ajar; },
    onStart: () => playSfx('click', g, zone), onArrive: (to) => { if (to === 0) playSfx('thunk', g, zone); },
  });
  D.pivot.userData.entry = registerInteractable(D.grips, {
    id: 'kitchen.ovenDoor', label: 'Oven door', group: G,
    action: () => act.toggle(), state: () => (act.target > 0.5 ? 'Open' : 'Closed'), verb: () => (act.target > 0.5 ? 'Close' : 'Open'),
  });
  // three positions, like the real one: I = knob lights, O = off, II = oven light. The knob rings are dark otherwise (3098, 3101).
  const knobLights = { on: false }; let at = 0;
  registerInteractable([D.window, sw.group], {
    id: 'int.ovenLight', label: 'Range light switch (I knobs · II oven)', group: 'Lights',
    action: () => { at = (at + 1) % 3; knobLights.on = at === 1; lamp.set(at === 2); bulb.material.emissiveIntensity = at === 2 ? 1.5 : 0; sw.rock.rotation.x = [0, 0.16, -0.16][at]; playSfx('switch', g, zone); },
    state: () => ['Off', 'I · knob lights', 'II · oven light'][at], verb: () => ['Knob lights', 'Oven light', 'Turn off'][at],
  });
  return { state, inside, lamp, knobLights, doorPivot: D.pivot, spark: sparkBall };
}
