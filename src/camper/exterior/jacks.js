// HappiJac electric jacks (4): white square outer tubes on corner brackets,
// inner legs drive down to the ground (foot pads), motor whine while moving.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { toneLoop, playSfx } from '../../core/audio.js';
import { labelPlane } from './util.js';
import { markDynamic } from './merge.js';
import { rearJack } from './jack-rear.js';
import { frontJack } from './front-jack.js';

const C = CAMPER;

export function buildJacks(app, group) {
  const white = mat('powderWhite');
  const JZ = 1.122, JX = 0.188;      // front posts: a good hand ahead of the front wall, outer face about flush with the camper's side (5546, 2824, 1370, 9458)
  const defs = [
    { id: 'FL', label: 'Front left (driver) jack', x: C.frontWallX + JX, z: -JZ, bottom: C.caboverUndersideY - 1.55 },
    { id: 'FR', label: 'Front right (passenger) jack', x: C.frontWallX + JX, z: JZ, bottom: C.caboverUndersideY - 1.55 },
    // the driver's rear jack hangs 1.7 cm higher and 2.5 cm further out than the other one (5813 and 5597 agree)
    { id: 'RL', label: 'Rear left (driver) jack', x: C.rearWallX - 0.0685, z: -1.142, head: 1.891, bottom: 0.659, post: [-1.0635, 1.608], rear: true },
    { id: 'RR', label: 'Rear right (passenger) jack', x: C.rearWallX - 0.0685, z: 1.1165, head: 1.874, bottom: 0.659, post: [1.0390, 1.5965], rear: true },
  ];
  const jacks = [];
  for (const d of defs) {
    const g = new THREE.Group(); g.name = 'jack.' + d.id;
    group.add(g);
    const rear = d.rear, s = Math.sign(d.z), { outer, head } = rear ? rearJack(g, d) : frontJack(g, d);
    if (rear) { const lbl = labelPlane(0.05, 0.08, (c, W, H) => { c.fillStyle = '#f3f3f0'; c.fillRect(0, 0, W, H); c.fillStyle = '#d48a12'; c.beginPath(); c.arc(W / 2, H * 0.45, W * 0.3, 0, 7); c.fill(); c.fillStyle = '#222'; c.font = `bold ${H * 0.13}px Arial`; c.textAlign = 'center'; c.fillText('HAPPIJAC', W / 2, H * 0.9); c.fillText('4220', W / 2, H * 0.16); }, { pxPerM: 2000 });
      lbl.position.set(d.x, d.head - 0.25, d.z + s * 0.0270);
      if (d.z < 0) lbl.rotation.y = Math.PI; g.add(lbl); }
    // inner leg + foot
    const leg = new THREE.Group();
    g.add(leg);
    const inner = rear ? rbox(0.046, 1.0, 0.046, mat('trimAluminum'), { r: 0.004 }) : rbox(0.05, 1.0, 0.05, mat('trimAluminum'), { r: 0.006 });
    inner.position.set(d.x, 0, d.z); leg.add(inner);
    const foot = new THREE.Mesh(rear ? new THREE.LatheGeometry([[0, 0.0105], [0.030, 0.0105], [0.034, 0.0030], [0.0555, 0.0025], [0.0560, 0.0010], [0.0560, -0.0025], [0, -0.0025]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 28) : new THREE.CylinderGeometry(0.07, 0.075, 0.02, 20), rear ? white : mat('steelGalv'));      // rear: a thin round plate, 11 cm across, close under the sleeve (5813, 5911)
    foot.position.set(d.x, -0.5, d.z); leg.add(foot);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 24), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.9 }));
    pad.position.set(d.x, -0.53, d.z); pad.visible = false; leg.add(pad);
    const groundY = 0.03;
    const retractedFoot = d.bottom - (rear ? 0.0125 : 0.022), deployedFoot = groundY + 0.02;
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
      id: 'jack.' + j.d.id, label: j.d.label, group: 'Jacks',
      action: () => j.act.toggle(),
      state: () => (j.act.moving ? 'Moving' : j.act.raw > 0.99 ? 'Down' : j.act.raw < 0.01 ? 'Up' : `${Math.round(j.act.raw * 100)}%`),
      verb: () => (j.act.target > 0.5 ? 'Retract' : 'Extend'),
      extra: [{ label: 'All down', action: api.extendAll }, { label: 'All up', action: api.retractAll }],
    });
  }
  return api;
}
