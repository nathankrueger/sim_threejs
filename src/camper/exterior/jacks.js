// HappiJac electric jacks (4): white square outer tubes on corner brackets, inner legs that drive down to the ground on round feet, motor whine while they run. The two in front stand on hinged brackets and
// swing out, so that the truck's wide rear fenders pass between them (front-jack.js). A leg that stands on the ground and goes on lifts the camper: that is worked out by the physics (drive/loading.js, which
// also says when it may not: `rule`). Without it they only come down to the ground.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { rbox } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { toneLoop, playSfx } from '../../core/audio.js';
import { markDynamic } from './merge.js';
import { rearJack, jackLabel } from './jack-rear.js';
import { frontJack } from './front-jack.js';

const C = CAMPER, FREE = 0.076, LOADED = 0.036, STAND = 0.05, LIFT = 0.30;      // metres a second without and with the camper's weight (quicker than the real ones, which take two minutes); height of a foot on its pad; how far they lift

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
  for (const [index, d] of defs.entries()) {
    const g = new THREE.Group(); g.name = 'jack.' + d.id; group.add(g);
    const rear = d.rear, s = Math.sign(d.z), { outer, head, arm, bracket = [], tube = [], inner: carries = g } = rear ? rearJack(g, d) : frontJack(g, d);
    { const l = jackLabel(); rear ? l.position.set(d.x, d.label, d.z + s * 0.0270) : l.position.set(d.x + 0.0270, d.label, d.z); l.rotation.y = rear ? (s < 0 ? Math.PI : 0) : Math.PI / 2; carries.add(l); }      // rear: outer face, front: the side toward the cab
    // inner leg + foot
    const leg = new THREE.Group(); carries.add(leg);
    const inner = rbox(0.046, 1.0, 0.046, zinc, { r: 0.004 }); inner.position.set(d.x, 0, d.z); leg.add(inner);
    const foot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.0040], [0.0350, 0.0040], [0.0372, 0.0014], [0.0552, 0.0012], [0.0560, 0.0004], [0.0560, -0.0025], [0, -0.0025]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 28), zinc);      // a thin round plate, 11 cm across, close under the sleeve (5813, 5911, 9458), zinc-plated like the leg, its flange no more than 3 mm (5965, 8450)
    foot.position.set(d.x, -0.5, d.z); leg.add(foot);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.034, 24), new THREE.MeshStandardMaterial({ name: 'jackPad', color: 0x2a2a2a, roughness: 0.9 }));
    pad.position.set(d.x, -0.53, d.z); pad.visible = false; leg.add(pad);
    const up = d.foot ?? d.bottom - 0.0125, down = STAND;                                                // the foot's height, stowed and on the ground of a level place
    const j = { d, index, head, outer, arm, tube, legs: [inner, foot], y: up, run: 0, moving: false, up, down };
    const pose = () => { const top = d.bottom + 0.35, L = top - j.y; inner.scale.y = L; inner.position.y = (top + j.y) / 2; foot.position.y = j.y; pad.position.y = j.y - 0.0195; };
    j.pose = () => { pose(); app._shadowDirty = true; }; j.show = (on) => { if (pad.visible !== on) pad.visible = on; }; pose();
    /** the same words as an Actuator has: 0 stowed, 1 on the ground (or lifting) */
    j.act = {
      get raw() { return Math.min(1, Math.max(0, (up - j.y) / (up - down))); }, get value() { return this.raw; }, get target() { return j.run > 0 ? 1 : j.run < 0 ? 0 : this.raw; }, get moving() { return j.run !== 0; }, get isOpen() { return this.raw > 0.5; },
      set(t, { instant = false } = {}) { if (instant) { j.run = 0; if (Math.abs(t - this.raw) > 1e-6) { j.y = up + (down - up) * t; j.pose(); j.show(t > 0.985); } return this; } const no = api.rule?.(j, t > 0.5 ? 1 : -1); if (no) { flash(no, 6); return this; } j.run = t > 0.5 ? 1 : t < 0.5 ? -1 : 0; return this; },
      open() { return this.set(1); }, close() { return this.set(0); }, toggle() { return this.set(this.raw > 0.5 ? 0 : 1); }, stop() { j.run = 0; },
    };
    markDynamic(inner, foot, pad); if (arm) markDynamic(arm);
    if (arm) { // the bracket's hinge
      j.swing = new Actuator({ duration: 1.6, ease: ease.inOut, apply: (t) => { arm.rotation.y = -s * t * Math.PI / 2; app._shadowDirty = true; }, onArrive: () => playSfx('latch', head, { zone: 'outside', volume: 0.6 }) });
      registerInteractable(bracket, { id: 'jack.swing.' + d.id, label: `${d.name}: bracket`, group: 'Jacks', enabled: () => (j.act.raw > 0.96 ? 'Its foot stands on the ground: raise the leg first.' : true), action: () => { playSfx('click', head, { zone: 'outside' }); j.swing.toggle(); }, state: () => (j.swing.isOpen ? 'Swung out' : 'Folded in'), verb: () => (j.swing.isOpen ? 'Swing in' : 'Swing out') });
    }
    jacks.push(j);
  }
  const whine = toneLoop({ type: 'sawtooth', frequency: 210, gain: 0.06, filter: { type: 'bandpass', frequency: 1300, Q: 1.5 }, object: jacks[0].head, zone: 'outside', refDistance: 2 });
  let humming = false; app.onUpdate((dt) => {
    let moving = false, load = false; for (const j of jacks) {
      if (!j.run) continue; moving = true; if (api.drive?.(j, dt)) { load = true; continue; }                    // the physics moves it (drive/loading.js)
      const g = api.floor?.(j) ?? 0, end = j.run > 0 ? STAND + g : j.up, next = j.y - j.run * FREE * dt, there = j.run > 0 ? next <= end : next >= end; j.y = there ? end : next; if (there) { const was = j.run; j.run = 0; playSfx('thunk', j.head, { zone: 'outside', volume: 0.4 }); if (was > 0) api.stood?.(j); } j.show(j.run >= 0 && j.y < STAND + g + 0.012); j.pose();
    }
    if (moving !== humming || moving) { humming = moving; whine.setLevel(moving ? 1 : 0, 0.05); whine.setFreq?.(load ? 172 : 210); }
  });
  const all = (fn) => jacks.forEach((j) => fn(j.act));
  const api = {
    list: jacks, FREE, LOADED, STAND, LIFT, extendAll: () => all((a) => a.open()), retractAll: () => all((a) => a.close()), stop: () => all((a) => a.stop()),
    state: () => { const v = jacks.map((j) => j.act.raw), avg = v.reduce((a, b) => a + b, 0) / 4; return jacks.some((j) => j.run) ? 'Moving' : api.carrying?.() ? `Carrying the camper, ${api.carrying()}` : avg > 0.99 ? 'Down (on ground)' : avg < 0.01 ? 'Up (stowed)' : `${Math.round(avg * 100)}%`; },
    jack: (id) => jacks.find((j) => j.d.id === id)?.act,
  };
  app.devices.jacks = api;
  for (const j of jacks) {
    registerInteractable([j.outer, j.head, ...j.tube, ...j.legs], {
      id: 'jack.' + j.d.id, label: j.d.name, group: 'Jacks',
      action: () => (j.run ? j.act.stop() : j.act.toggle()),
      state: () => (j.run ? 'Moving' : j.act.raw > 0.99 ? 'Down' : j.act.raw < 0.01 ? 'Up' : `${Math.round(j.act.raw * 100)}%`),
      verb: () => (j.run ? 'Stop' : j.act.raw > 0.5 ? 'Retract' : 'Extend'),
      extra: [{ label: 'All down', action: api.extendAll }, { label: 'All up', action: api.retractAll }, ...(j.swing ? [{ label: 'Swing', action: () => { if (j.act.raw > 0.96) flash('Its foot stands on the ground: raise the leg first.'); else j.swing.toggle(); } }] : [])],
    });
  }
  return api;
}
