// HappiJac electric jacks (4): white square outer tubes on corner brackets,
// inner legs drive down to the ground (foot pads), motor whine while moving.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { toneLoop, playSfx } from '../../core/audio.js';
import { markDynamic } from './merge.js';
import { rearJack, jackLabel } from './jack-rear.js';
import { frontJack } from './front-jack.js';

const C = CAMPER;

export function buildJacks(app, group) {
  const zinc = new THREE.MeshStandardMaterial({ name: 'jackZinc', color: 0x969b94, roughness: 0.45, metalness: 0.35 });      // yellowish grey, dull (5965, 8450, 5911)
  const JZ = 1.152, JX = 0.175;      // front tubes: solved from their edges in seven photos (3062, 5683, 8489, 9458, 2824, 5546, 1370; 2 to 4 mm off). The passenger's is stowed 4 cm lower
  const defs = [
    { id: 'FL', label: 1.790, name: 'Front left (driver) jack', x: C.frontWallX + JX, z: -JZ, head: 1.9180, bottom: 0.628, foot: 0.613 },
    { id: 'FR', label: 1.790, name: 'Front right (passenger) jack', x: C.frontWallX + JX, z: JZ, head: 1.9180, bottom: 0.605, foot: 0.569 },
    // the driver's rear jack hangs 1.7 cm higher and 2.5 cm further out than the other one (5813 and 5597 agree)
    { id: 'RL', name: 'Rear left (driver) jack', x: C.rearWallX - 0.0685, z: -1.142, head: 1.891, label: 1.752, bottom: 0.659, post: [-1.0635, 1.608], rear: true },
    { id: 'RR', name: 'Rear right (passenger) jack', x: C.rearWallX - 0.0685, z: 1.1165, head: 1.874, label: 1.761, bottom: 0.659, post: [1.0390, 1.5965], rear: true },
  ];
  const jacks = [];
  for (const d of defs) {
    const g = new THREE.Group(); g.name = 'jack.' + d.id;
    group.add(g);
    const rear = d.rear, s = Math.sign(d.z), { outer, head } = rear ? rearJack(g, d) : frontJack(g, d);
    { const l = jackLabel(); rear ? l.position.set(d.x, d.label, d.z + s * 0.0270) : l.position.set(d.x + 0.0270, d.label, d.z); l.rotation.y = rear ? (s < 0 ? Math.PI : 0) : Math.PI / 2; g.add(l); }      // rear: outer face, front: the side toward the cab
    // inner leg + foot
    const leg = new THREE.Group();
    g.add(leg);
    const inner = rbox(0.046, 1.0, 0.046, zinc, { r: 0.004 }); inner.position.set(d.x, 0, d.z); leg.add(inner);
    const foot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.0040], [0.0350, 0.0040], [0.0372, 0.0014], [0.0552, 0.0012], [0.0560, 0.0004], [0.0560, -0.0025], [0, -0.0025]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 28), zinc);      // a thin round plate, 11 cm across, close under the sleeve (5813, 5911, 9458), zinc-plated like the leg, its flange no more than 3 mm (5965, 8450)
    foot.position.set(d.x, -0.5, d.z); leg.add(foot);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 24), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.9 }));
    pad.position.set(d.x, -0.53, d.z); pad.visible = false; leg.add(pad);
    const groundY = 0.03;
    const retractedFoot = d.foot ?? d.bottom - 0.0125, deployedFoot = groundY + 0.02;
    const act = new Actuator({
      duration: 7.5, ease: ease.linear,
      apply: (t) => {
        const fy = THREE.MathUtils.lerp(retractedFoot, deployedFoot, t);
        // leg spans from inside the tube down to the foot
        const topIn = d.bottom + 0.35;
        const L = topIn - fy;
        inner.scale.y = L; inner.position.y = (topIn + fy) / 2;
        foot.position.y = fy; pad.position.y = groundY - 0.005; pad.visible = t > 0.98;
      },
      onArrive: () => { playSfx('thunk', head, { zone: 'outside', volume: 0.4 }); },
    });
    markDynamic(inner, foot, pad);
    jacks.push({ d, act, head, outer });
  }
  const whine = toneLoop({ type: 'sawtooth', frequency: 210, gain: 0.06, filter: { type: 'bandpass', frequency: 1300, Q: 1.5 }, object: jacks[0].head, zone: 'outside', refDistance: 2 });
  app.onUpdate(() => { const moving = jacks.some((j) => j.act.moving); whine.setLevel(moving ? 1 : 0, 0.05); });
  const all = (fn) => jacks.forEach((j) => fn(j.act));
  const api = {
    extendAll: () => all((a) => a.open()), retractAll: () => all((a) => a.close()),
    stop: () => all((a) => { a.set(a.raw, { instant: true }); }),
    state: () => { const v = jacks.map((j) => j.act.raw); const avg = v.reduce((a, b) => a + b, 0) / 4; return jacks.some((j) => j.act.moving) ? 'Moving' : avg > 0.99 ? 'Down (on ground)' : avg < 0.01 ? 'Up (stowed)' : `${Math.round(avg * 100)}%`; },
    jack: (id) => jacks.find((j) => j.d.id === id)?.act,
  };
  app.devices.jacks = api;
  for (const j of jacks) {
    registerInteractable([j.outer, j.head], {
      id: 'jack.' + j.d.id, label: j.d.name, group: 'Jacks',
      action: () => j.act.toggle(),
      state: () => (j.act.moving ? 'Moving' : j.act.raw > 0.99 ? 'Down' : j.act.raw < 0.01 ? 'Up' : `${Math.round(j.act.raw * 100)}%`),
      verb: () => (j.act.target > 0.5 ? 'Retract' : 'Extend'),
      extra: [{ label: 'All down', action: api.extendAll }, { label: 'All up', action: api.retractAll }],
    });
  }
  return api;
}
