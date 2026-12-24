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
import { BODY, frontXAt } from './contour.js';

const C = CAMPER;

export function buildJacks(app, group) {
  const hw = BODY.seamHalf - 0.008;
  const white = mat('powderWhite');
  const JZ = 1.122, JX = 0.171;      // front posts: a good hand ahead of the front wall, outer face about flush with the camper's side (5546, 2824, 1370, 9458)
  const defs = [
    { id: 'FL', label: 'Front left (driver) jack', x: C.frontWallX + JX, z: -JZ, top: C.caboverUndersideY - 0.262, bottom: C.caboverUndersideY - 1.55 },
    { id: 'FR', label: 'Front right (passenger) jack', x: C.frontWallX + JX, z: JZ, top: C.caboverUndersideY - 0.262, bottom: C.caboverUndersideY - 1.55 },
    { id: 'RL', label: 'Rear left (driver) jack', x: C.rearWallX - 0.098, z: -1.13, top: C.seam.rearY - 0.195, bottom: C.bumper.topY - 0.129 - 0.165 },
    { id: 'RR', label: 'Rear right (passenger) jack', x: C.rearWallX - 0.098, z: 1.13, top: C.seam.rearY - 0.195, bottom: C.bumper.topY - 0.129 - 0.165 },
  ];
  const jacks = [];
  for (const d of defs) {
    const g = new THREE.Group(); g.name = 'jack.' + d.id;
    group.add(g);
    const len = d.top - d.bottom;
    const outer = rbox(0.065, len, 0.065, white, { r: 0.008 });
    outer.position.set(d.x, (d.top + d.bottom) / 2, d.z);
    g.add(outer);
    { const col = rbox(0.078, 0.040, 0.078, white, { r: 0.007 }); col.position.set(d.x, d.bottom + 0.018, d.z); g.add(col); }     // short sleeve round the bottom of the tube, all four (8489, 5683, 1370, 2824)
    // flared collar + round motor can on top (photo 1370)
    const head = rbox(0.09, 0.1, 0.09, white, { r: 0.018 }); head.position.set(d.x, d.top + 0.03, d.z); g.add(head);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.17, 24), white); cap.position.set(d.x, d.top + 0.15, d.z); g.add(cap);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.034, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), white); crown.scale.y = 0.25; crown.position.set(d.x, d.top + 0.235, d.z); g.add(crown);
    // bolted mounting plates between tube and body
    const rear = d.id[0] === 'R', s = Math.sign(d.z);
    if (!rear) { // swing-out bracket (3061): a channel on the post, a long hinge pin with its spring at the bottom, a tall plate on the front wall's corner
      const y0 = C.wingBottomY + 0.020, y1 = C.wingBottomY + 0.330, ym = (y0 + y1) / 2, zp = s * (hw - 0.052), xF = frontXAt(y1 + 0.030, zp), wallX = (y, z = zp) => frontXAt(Math.max(y, C.wingBottomY), z) - xF;      // the wall leans back toward its foot (9458): the pin stands upright, the plate lies on the wall, ribs bridge the gap
      const arm = rbox(d.x - xF - 0.020, y1 - y0, 0.026, white, { r: 0.004 }); arm.position.set((d.x + xF) / 2, ym, zp); g.add(arm);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, y1 - y0 + 0.055, 18), mat('brass')); pin.position.set(xF + 0.006, ym, zp - s * 0.012); g.add(pin);
      for (const y of [y0 + 0.012, ym - 0.030, y1 - 0.075]) { const a = xF + wallX(y) + 0.004, rib = rbox(xF + 0.010 - a, 0.007, 0.070, white, { r: 0.002 }); rib.position.set((a + xF + 0.010) / 2, y, zp); g.add(rib); }
      for (let i = 0; i < 5; i++) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, (y1 - y0) / 5 - 0.004, 20), i % 2 ? mat('steelGalv') : white); k.position.set(xF + 0.006, y0 + (i + 0.5) * (y1 - y0) / 5, zp - s * 0.012); g.add(k); }
      for (const y of [y1 + 0.014, y0 - 0.012]) { const n = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.008, 6), mat('steelGalv')); n.position.set(xF + 0.006, y, zp - s * 0.012); g.add(n); }
      { // the plate it hangs on is one bent sheet: down the front wall, round the bottom edge and back under the camper (3061; user)
        const T = 0.006, R = 0.052, yB = C.wingBottomY - 0.0015, yT = y1 + 0.030, xO = xF + 0.0015, back = 0.150, V = (x, y) => new THREE.Vector2(x, y), arc = (r) => Array.from({ length: 13 }, (_, i) => { const t = i / 12 * Math.PI / 2; return V(xO - R + r * Math.cos(t), yB + R - r * Math.sin(t)); });
        const lean = (q) => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + wallX(p.getY(i))); q.computeVertexNormals(); return q; };
        const sh = new THREE.Shape([V(xO, yT), V(xO, ym),  ...arc(R), V(xO - back, yB), V(xO - back, yB - T), ...arc(R + T).reverse(), V(xO + T, yT)]);
        const pg = new THREE.ExtrudeGeometry(sh, { depth: 0.108, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelOffset: -0.001, bevelSegments: 2 }), wallP = new THREE.Mesh(lean(pg), white); wallP.name = 'jackPlate'; wallP.position.z = s * (hw - 0.064) - 0.054; wallP.castShadow = wallP.receiveShadow = true; g.add(wallP);
        const gus = new THREE.Shape([V(xO - 0.030, yB - T), V(xO - back + 0.004, yB - T), V(xO - back + 0.004, yB - 0.016), V(xO - back + 0.030, yB - 0.040), V(xO - 0.046, yB - 0.040)]);      // low stiffening flange along its outer edge, rear corner clipped
        const gg = new THREE.ExtrudeGeometry(gus, { depth: 0.005, bevelEnabled: false }), gm = new THREE.Mesh(lean(gg), white); gm.position.z = s * (hw - 0.012) - 0.0025; gm.castShadow = true; g.add(gm); }
      for (const dy of [-0.095, -0.01, 0.075, 0.150]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.007, 6).rotateZ(Math.PI / 2), mat('steelGalv')); b.position.set(xF + wallX(ym + dy, hw - 0.100) + 0.0105, ym + dy, s * (hw - 0.100)); g.add(b); }
    }
    if (rear) for (const by of rear ? [d.top - 0.16, C.yB + 0.12] : [d.top - 0.1, C.wingBottomY + 0.14]) {
      const p = rear ? rbox(0.05, 0.26, 0.012, white, { r: 0.003 }) : rbox(0.012, 0.22, 0.05, white, { r: 0.003 });
      p.position.set(d.x + (rear ? 0.032 : 0), by, d.z - s * (rear ? 0.02 : 0.036)); g.add(p);
      const w = rear ? rbox(0.008, 0.28, 0.12, white, { r: 0.002 }) : rbox(0.12, 0.24, 0.008, white, { r: 0.002 });
      w.position.set(rear ? C.rearWallX - 0.021 : d.x - 0.02, by, rear ? d.z - s * 0.06 : s * (hw + 0.004)); g.add(w);
      for (const dy of [-0.1, 0, 0.1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.007, 6), mat('steelGalv')); if (rear) { b.rotation.z = Math.PI / 2; b.position.set(C.rearWallX - 0.028, by + dy, d.z - s * 0.095); } else { b.rotation.x = Math.PI / 2; b.position.set(d.x - 0.055, by + dy, s * (hw + 0.011)); } g.add(b); }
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
    const retractedFoot = d.bottom - 0.022, deployedFoot = groundY + 0.02;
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
