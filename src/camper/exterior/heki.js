// Dometic Midi Heki FL (lever version) skylight over the bed: domed acrylic lid
// hinged at the FRONT edge, a push-bar raises it to 3 detents (15/30/45°). Inside: white frame, pleated
// blackout blind and pleated flyscreen that slide LEFT↔RIGHT (along Z) from
// opposite sides and clip together anywhere (e.g. half & half).
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { frameGeometry, roundedRectShape, rbox } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { addCut } from './util.js';
import { roofYAt, roofSlopeAt } from './shell.js';
import { markDynamic } from './merge.js';

const C = CAMPER;

/** Accordion pleat panel spanning width (along local Z) w, height (along X) h. */
class ZPleat {
  constructor(maxW, h, n, material) {
    this.maxW = maxW; this.h = h; this.n = n; this.foldW = (maxW / n) * 1.05;
    this.geo = new THREE.BufferGeometry();
    const rows = 2 * n + 1;
    this.pos = new Float32Array(rows * 2 * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const idx = [];
    for (let r = 0; r < rows - 1; r++) { const a = r * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.frustumCulled = false;
    this.set(0, 1);
  }
  /** width w extending from z=0 toward dir (±1). */
  set(w, dir) {
    const n = this.n, rows = 2 * n + 1;
    const span = Math.max(0.02, w) / (2 * n); // stowed stack ≈ 20 mm in the side channel
    const amp = Math.sqrt(Math.max(0, (this.foldW / 2) ** 2 - span ** 2));
    for (let r = 0; r < rows; r++) {
      const z = dir * r * span, y = -(r % 2) * amp;
      for (let c = 0; c < 2; c++) { const i = (r * 2 + c) * 3; this.pos[i] = (c - 0.5) * this.h; this.pos[i + 1] = y; this.pos[i + 2] = z; }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

export function buildHeki(app, group) {
  const H = OPENINGS.roof.heki;
  const x = H.x, z = H.z;
  const sx = H.sizeX, sz = H.sizeZ; // 0.5 (x) × 0.7 (z) cut-out
  const yR = roofYAt(x), slope = roofSlopeAt(x);
  addCut('heki', [x, (yR + C.ceilingY) / 2 - 0.02, z], [sx / 2, (yR - C.ceilingY) / 2 + 0.14, sz / 2], 0.04, 1);
  const root = new THREE.Group(); root.name = 'heki';
  root.position.set(x, yR, z);
  root.rotation.z = slope;
  group.add(root);
  // exterior frame (raised curb)
  const curb = new THREE.Mesh(frameGeometry(sz + 0.18, sx + 0.18, 0.11, 0.06, { r: 0.07, rIn: 0.03 }), mat('plasticWhite'));
  curb.rotation.x = -Math.PI / 2; curb.rotation.z = Math.PI / 2; curb.position.y = 0.027; curb.castShadow = true; curb.name = 'hekiCurb'; root.add(curb);
  // lid: domed acrylic, hinged at the FRONT edge (+x, toward the cab); lifts at the rear (photos 8408, 3078)
  const hinge = new THREE.Group(); hinge.position.set(sx / 2 + 0.07, 0.065, 0); root.add(hinge);
  const lidShape = roundedRectShape(sx + 0.13, sz + 0.13, 0.07);
  const lidGeo = new THREE.ExtrudeGeometry(lidShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 4, curveSegments: 12 });
  lidGeo.rotateX(-Math.PI / 2);
  // dome it
  { const p = lidGeo.attributes.position; for (let i = 0; i < p.count; i++) { const lx = p.getX(i) / ((sx + 0.13) / 2), lz = p.getZ(i) / ((sz + 0.13) / 2); p.setY(i, p.getY(i) + 0.035 * Math.max(0, 1 - lx * lx) * Math.max(0, 1 - lz * lz)); } lidGeo.computeVertexNormals(); }
  // smoked, double-glazed acrylic: from inside a closed dome reads as a tinted pane, not open sky
  const lidMat = new THREE.MeshPhysicalMaterial({ color: 0x6d6862, roughness: 0.05, transparent: true, opacity: 0.62, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3, depthWrite: false, side: THREE.DoubleSide });
  const lid = new THREE.Mesh(lidGeo, lidMat); lid.position.set(-(sx / 2 + 0.07), 0, 0); lid.renderOrder = 2;
  hinge.add(lid);
  // inner glazing: a flat acrylic sheet under the dome (lifts with it)
  const paneMat = new THREE.MeshPhysicalMaterial({ color: 0x9a9690, roughness: 0.04, transparent: true, opacity: 0.28, clearcoat: 1, envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(sx + 0.06, sz + 0.06), paneMat);
  pane.rotation.x = -Math.PI / 2; pane.position.set(-(sx / 2 + 0.07), -0.006, 0); pane.renderOrder = 2; pane.name = 'hekiInnerPane';
  hinge.add(pane);
  const lidFrame = new THREE.Mesh(frameGeometry(sz + 0.16, sx + 0.16, 0.035, 0.03, { r: 0.075, rIn: 0.045 }), mat('plasticWhite'));
  lidFrame.rotation.x = -Math.PI / 2; lidFrame.rotation.z = Math.PI / 2; lidFrame.position.set(-(sx / 2 + 0.07), 0.01, 0); hinge.add(lidFrame);
  // scissor stays (visible when open)
  const stays = [];
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), mat('plasticGrey')); root.add(st); stays.push({ st, s }); }

  // interior frame on the (sloped) ceiling
  const inner = new THREE.Group();
  const N = C.noseProfile, cx0 = N.roofMeet.x, cx1 = N.upperFront.x - 0.05, cy1 = N.upperFront.y - 0.076;
  const ceilAt = x <= cx0 ? C.ceilingY : C.ceilingY + (cy1 - C.ceilingY) * ((x - cx0) / (cx1 - cx0));
  inner.position.y = ceilAt - yR - 0.004;
  root.add(inner);
  const iframe = new THREE.Mesh(frameGeometry(sz + 0.16, sx + 0.16, 0.085, 0.05, { r: 0.05, rIn: 0.02 }), mat('plasticWhite'));
  iframe.rotation.x = -Math.PI / 2; iframe.rotation.z = Math.PI / 2; iframe.position.y = -0.03; iframe.name = 'hekiInnerFrame'; inner.add(iframe);
  // light-shaft lining: closes the cut through the roof sandwich between the inner frame and the
  // outer curb (without it you looked sideways out through the roof edge and the dome seemed open)
  {
    const y0 = inner.position.y - 0.02, y1 = 0.045, hh = y1 - y0, t = 0.006;
    const lining = mat('plasticWhite');
    for (const s2 of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.BoxGeometry(t, hh, sz - 0.006), lining); a.position.set(s2 * (sx / 2 - 0.004 - t / 2), y0 + hh / 2, 0); a.name = 'hekiShaft'; root.add(a);
      const b = new THREE.Mesh(new THREE.BoxGeometry(sx - 0.006, hh, t), lining); b.position.set(0, y0 + hh / 2, s2 * (sz / 2 - 0.004 - t / 2)); b.name = 'hekiShaft'; root.add(b);
    }
  }
  // push-bar lever on the rear member (Midi Heki FL lever version): swing it down
  // and push up to raise the lid; three detents (vent 15°, 30°, full 45°)
  const crank = new THREE.Group();
  crank.position.set(-(sx / 2 + 0.035), -0.045, 0); inner.add(crank);
  const pivots = []; for (const sz2 of [-1, 1]) { const pv = rbox(0.03, 0.025, 0.03, mat('plasticWhite'), { r: 0.006 }); pv.position.set(0, 0, sz2 * (sz * 0.32)); crank.add(pv); pivots.push(pv); }
  const bar = new THREE.Group(); crank.add(bar);
  const hub = rbox(0.022, 0.016, sz * 0.62, mat('plasticWhite'), { r: 0.006 }); hub.position.set(0.0, -0.02, 0); bar.add(hub);
  const handleArm = rbox(0.06, 0.014, 0.016, mat('plasticWhite'), { r: 0.004 }); handleArm.position.set(0.03, -0.02, sz * 0.3); bar.add(handleArm);
  const knob = rbox(0.06, 0.014, 0.016, mat('plasticWhite'), { r: 0.004 }); knob.position.set(0.03, -0.02, -sz * 0.3); bar.add(knob);
  // blinds: blackout from +Z side, flyscreen from -Z side
  const bh = sx - 0.02;
  const blackout = new ZPleat(sz - 0.01, bh, Math.round(sz / 0.022), new THREE.MeshStandardMaterial({ color: 0xe5ded0, roughness: 0.85, side: THREE.DoubleSide, flatShading: true }));
  blackout.mesh.position.set(0, -0.03, sz / 2 - 0.005); inner.add(blackout.mesh);
  const fly = new ZPleat(sz - 0.01, bh, Math.round(sz / 0.022), new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  fly.mesh.position.set(0, -0.036, -sz / 2 + 0.005); inner.add(fly.mesh);
  const railB = rbox(bh + 0.02, 0.014, 0.018, mat('plasticWhite'), { r: 0.004 }); inner.add(railB);
  const railF = rbox(bh + 0.02, 0.014, 0.018, mat('plasticGrey'), { r: 0.004 }); inner.add(railF);
  markDynamic(hinge, bar, blackout.mesh, fly.mesh, railB, railF, stays.map((q) => q.st));
  const st = { blind: 0, fly: 0 };
  const applyBlinds = () => {
    const W = sz - 0.012;
    blackout.set(st.blind * W, -1);
    fly.set(st.fly * W, 1);
    blackout.mesh.visible = st.blind > 0.012; fly.mesh.visible = st.fly > 0.012;
    railB.position.set(0, -0.032, sz / 2 - 0.006 - st.blind * W);
    railF.position.set(0, -0.038, -sz / 2 + 0.006 + st.fly * W);
  };
  const blindAct = new Actuator({ duration: 1.4, ease: ease.inOut, apply: (t) => { st.blind = t * 0.995; applyBlinds(); } });
  const flyAct = new Actuator({ duration: 1.4, ease: ease.inOut, apply: (t) => { st.fly = t * 0.995; applyBlinds(); } });
  const setBlind = (t) => { blindAct.set(t); if (flyAct.target + t > 1) flyAct.set(1 - t); };
  const setFly = (t) => { flyAct.set(t); if (blindAct.target + t > 1) blindAct.set(1 - t); };
  applyBlinds();
  const lidAct = new Actuator({
    duration: 1.6, ease: ease.linear,
    apply: (t) => {
      hinge.rotation.z = -THREE.MathUtils.degToRad(45) * ease.inOut(t);
      bar.rotation.z = -Math.min(1, t * 3) * 1.1; // bar swings down from the frame as you push the lid up
      for (const s of stays) {
        const tip = new THREE.Vector3(-sx * 0.55, 0, s.s * (sz / 2 + 0.03)).applyAxisAngle(new THREE.Vector3(0, 0, 1), hinge.rotation.z).add(hinge.position);
        const base = new THREE.Vector3(sx / 2 + 0.02, 0.05, s.s * (sz / 2 + 0.03));
        const mid = base.clone().lerp(tip, 0.5);
        s.st.position.copy(mid);
        s.st.scale.set(1, 1, 1);
        s.st.lookAt(tip.clone().applyMatrix4(root.matrixWorld));
        s.st.scale.z = base.distanceTo(tip) / 0.01;
        s.st.visible = t > 0.03;
      }
    },
  });
  const DET = [0, 1 / 3, 2 / 3, 1]; // 0°, 15°, 30°, 45°
  const detIdx = () => DET.reduce((b, v, i) => (Math.abs(v - lidAct.target) < Math.abs(DET[b] - lidAct.target) ? i : b), 0);
  const toDet = (i) => { lidAct.set(DET[i]); playSfx('click', inner, { zone: 'camper' }); setTimeout(() => playSfx('latch', inner, { zone: 'camper', volume: 0.5 }), 900); };
  registerInteractable([lid, lidFrame, hub, handleArm, knob, curb, ...pivots], {
    id: 'heki', label: 'Heki skylight (over bed)', group: 'Bed',
    action: () => { const i = detIdx(); toDet(i >= 3 ? 0 : i + 1); },
    state: () => `${lidAct.moving ? 'Moving…' : ['Closed', 'Vent 15°', '30°', 'Open 45°'][detIdx()]} · ${blindLabel()}`,
    verb: () => (detIdx() >= 3 ? 'Pull bar down — close' : 'Push bar up — next detent'),
    extra: [
      { label: 'Close', action: () => toDet(0) }, { label: '15°', action: () => toDet(1) }, { label: '30°', action: () => toDet(2) }, { label: '45°', action: () => toDet(3) },
      { label: 'Blackout', action: () => setBlind(blindAct.target > 0.5 ? 0 : 1) },
      { label: 'Screen', action: () => setFly(flyAct.target > 0.5 ? 0 : 1) },
      { label: '½ + ½', action: () => { blindAct.set(0.5); flyAct.set(0.5); } },
    ],
  });
  const blindLabel = () => {
    const b = blindAct.target, f = flyAct.target;
    if (b > 0.95) return 'blackout closed'; if (f > 0.95) return 'flyscreen closed';
    if (b > 0.05 && f > 0.05) return `${Math.round(b * 100)}% blackout / ${Math.round(f * 100)}% screen`;
    if (b > 0.05) return `blackout ${Math.round(b * 100)}%`; if (f > 0.05) return `screen ${Math.round(f * 100)}%`;
    return 'blinds open';
  };
  registerInteractable([blackout.mesh, railB], {
    id: 'heki.blackout', label: 'Heki blackout blind', group: 'Bed',
    action: () => setBlind(blindAct.target > 0.5 ? 0 : 1), state: () => `${Math.round(blindAct.target * 100)}% closed`,
    verb: () => (blindAct.target > 0.5 ? 'Slide open' : 'Slide closed'), extra: [{ label: 'Half', action: () => setBlind(0.5) }],
  });
  registerInteractable([fly.mesh, railF], {
    id: 'heki.screen', label: 'Heki flyscreen', group: 'Bed',
    action: () => setFly(flyAct.target > 0.5 ? 0 : 1), state: () => `${Math.round(flyAct.target * 100)}% closed`,
    verb: () => (flyAct.target > 0.5 ? 'Slide open' : 'Slide closed'), extra: [{ label: 'Half', action: () => setFly(0.5) }],
  });
  return { lidAct, blindAct, flyAct };
}
