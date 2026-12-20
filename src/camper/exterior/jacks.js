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

const C = CAMPER;

export function buildJacks(app, group) {
  const hw = C.halfWidth;
  const white = mat('powderWhite');
  const defs = [
    { id: 'FL', label: 'Front left (driver) jack', x: C.frontWallX - 0.04, z: -(hw + 0.07), top: C.seam.rearY + 0.15, bottom: C.wingBottomY - 0.62 },
    { id: 'FR', label: 'Front right (passenger) jack', x: C.frontWallX - 0.04, z: hw + 0.07, top: C.seam.rearY + 0.15, bottom: C.wingBottomY - 0.62 },
    { id: 'RL', label: 'Rear left (driver) jack', x: C.rearWallX - 0.05, z: -(hw - 0.06), top: C.seam.rearY - 0.14, bottom: C.yB - 0.18 },
    { id: 'RR', label: 'Rear right (passenger) jack', x: C.rearWallX - 0.05, z: hw - 0.06, top: C.seam.rearY - 0.14, bottom: C.yB - 0.18 },
  ];
  const jacks = [];
  for (const d of defs) {
    const g = new THREE.Group(); g.name = 'jack.' + d.id;
    group.add(g);
    const len = d.top - d.bottom;
    const outer = rbox(0.065, len, 0.065, white, { r: 0.008 });
    outer.position.set(d.x, (d.top + d.bottom) / 2, d.z);
    g.add(outer);
    // motor head + bracket
    const head = rbox(0.09, 0.12, 0.1, white, { r: 0.015 }); head.position.set(d.x, d.top + 0.05, d.z); g.add(head);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.05, 16), white); cap.position.set(d.x, d.top + 0.13, d.z); g.add(cap);
    const bracketLen = Math.abs(d.z) - (d.id[0] === 'F' ? hw : hw - 0.12);
    for (const by of [d.top - 0.05, C.wingBottomY + 0.12]) {
      const b = rbox(0.06, 0.05, Math.max(0.04, bracketLen + 0.04), mat('trimAluminum'), { r: 0.004 });
      b.position.set(d.x + (d.id[0] === 'R' ? 0.03 : 0), by, Math.sign(d.z) * (Math.abs(d.z) - bracketLen / 2));
      g.add(b);
    }
    const lbl = labelPlane(0.05, 0.08, (c, W, H) => { c.fillStyle = '#f3f3f0'; c.fillRect(0, 0, W, H); c.fillStyle = '#d48a12'; c.beginPath(); c.arc(W / 2, H * 0.45, W * 0.3, 0, 7); c.fill(); c.fillStyle = '#222'; c.font = `bold ${H * 0.13}px Arial`; c.textAlign = 'center'; c.fillText('HAPPIJAC', W / 2, H * 0.9); c.fillText('4220', W / 2, H * 0.16); }, { pxPerM: 2000 });
    lbl.position.set(d.x, d.top - 0.25, d.z + Math.sign(d.z) * 0.0335);
    if (d.z < 0) lbl.rotation.y = Math.PI;
    g.add(lbl);
    // inner leg + foot
    const leg = new THREE.Group();
    g.add(leg);
    const inner = rbox(0.05, 1.0, 0.05, mat('trimAluminum'), { r: 0.006 });
    inner.position.set(d.x, 0, d.z); leg.add(inner);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.02, 20), mat('steelGalv'));
    foot.position.set(d.x, -0.5, d.z); leg.add(foot);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 24), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.9 }));
    pad.position.set(d.x, -0.53, d.z); pad.visible = false; leg.add(pad);
    const groundY = 0.03;
    const retractedFoot = d.bottom - 0.03, deployedFoot = groundY + 0.02;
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
