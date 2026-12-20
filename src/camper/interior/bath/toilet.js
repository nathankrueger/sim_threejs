// Porcelain RV toilet with foot-pedal flush (Dometic 310 style): seat + lid
// hinge, pedal press → ball valve opens, rinse swirl, water drains to black
// tank, bowl refills. Needs water pressure for the rinse (pump/city water).
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease, seg } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { playSfx } from '../../../core/audio.js';
import { sys, has12V, addToTank, useFresh } from '../../../core/systems.js';
import { lmat, meshBox } from '../kit.js';

export function buildToilet(ctx, { x, z, floorY }) {
  const { app, root } = ctx;
  const G = 'Bath';
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = Math.PI / 2;      // local +z (front of bowl) → world +x; back/hinge toward the rear wall (3074)
  root.add(g);
  const porcelain = mat('porcelain');
  const plastic = lmat('whitePlastic');

  // pedestal + bowl (lathe, squashed into an elongated oval)
  const ped = new THREE.Mesh(new THREE.LatheGeometry([[0.13, 0], [0.125, 0.02], [0.105, 0.08], [0.1, 0.2], [0.13, 0.3], [0.17, 0.36], [0.185, 0.39], [0.18, 0.405], [0.15, 0.405], [0.13, 0.36], [0.09, 0.3], [0.05, 0.26], [0.0, 0.255]].map(([r, y]) => new THREE.Vector2(r, y)), 40), porcelain);
  ped.scale.set(0.95, 1, 1.18);
  ped.castShadow = ped.receiveShadow = true;
  g.add(ped);
  // rear hood/tank-less back
  const back = meshBox(0.3, 0.32, 0.14, porcelain, [0, 0.21, -0.2], { r: 0.05 });
  g.add(back);
  // bowl water
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), new THREE.MeshPhysicalMaterial({ color: 0xc8dde6, roughness: 0.02, transparent: true, opacity: 0.7, depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.scale.set(1, 1.2, 1); water.position.y = 0.31; water.userData.noPick = true;
  g.add(water);
  // ball valve (dark disc at the bottom of the bowl) — rotates open when flushing
  const ballPivot = new THREE.Group(); ballPivot.position.set(0, 0.262, 0.0); g.add(ballPivot);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.4), new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.4 }));
  ball.rotation.x = Math.PI; ballPivot.add(ball);
  // swirl (spiral texture spinning during rinse)
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sg = sc.getContext('2d'); sg.translate(64, 64);
  for (let i = 0; i < 6; i++) { sg.rotate(Math.PI / 3); sg.strokeStyle = 'rgba(255,255,255,0.8)'; sg.lineWidth = 5; sg.beginPath(); for (let a = 0; a < 3; a += 0.1) sg.lineTo(Math.cos(a) * a * 18, Math.sin(a) * a * 18); sg.stroke(); }
  const swirlTex = new THREE.CanvasTexture(sc);
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  swirl.rotation.x = -Math.PI / 2; swirl.position.y = 0.335; swirl.userData.noPick = true; g.add(swirl);

  // seat + lid (hinged at the back)
  const ringShape = new THREE.Shape(); ringShape.absellipse(0, 0, 0.19, 0.225, 0, Math.PI * 2);
  const hole = new THREE.Path(); hole.absellipse(0, 0.01, 0.12, 0.15, 0, Math.PI * 2); ringShape.holes.push(hole);
  const seatGeo = new THREE.ExtrudeGeometry(ringShape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 32 });
  seatGeo.rotateX(-Math.PI / 2); seatGeo.translate(0, 0, 0.225);
  const lidShape = new THREE.Shape(); lidShape.absellipse(0, 0, 0.19, 0.225, 0, Math.PI * 2);
  const lidGeo = new THREE.ExtrudeGeometry(lidShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 32 });
  lidGeo.rotateX(-Math.PI / 2); lidGeo.translate(0, 0, 0.225);
  const seatPivot = new THREE.Group(); seatPivot.position.set(0, 0.408, -0.225); g.add(seatPivot);
  const seat = new THREE.Mesh(seatGeo, plastic); seat.castShadow = true; seatPivot.add(seat);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.438, -0.23); g.add(lidPivot);
  const lid = new THREE.Mesh(lidGeo, plastic); lid.castShadow = true; lidPivot.add(lid);
  const seatAct = new Actuator({ duration: 0.6, ease: ease.inOutCubic, apply: (t) => { seatPivot.rotation.x = -t * 1.46; }, onArrive: (t) => playSfx(t ? 'click' : 'thunk', g, { zone: 'camper', volume: 0.5 }) });
  const lidAct = new Actuator({ duration: 0.6, ease: ease.inOutCubic, value: 1, apply: (t) => { lidPivot.rotation.x = -t * 1.5; }, onArrive: (t) => playSfx(t ? 'click' : 'thunk', g, { zone: 'camper', volume: 0.5 }) });
  registerInteractable(lid, { id: 'bath.toiletLid', label: 'Toilet lid', group: G, action: () => { if (lidAct.target < 0.5 && seatAct.target > 0.5) seatAct.open(); lidAct.toggle(); }, state: () => (lidAct.target > 0.5 ? 'Up' : 'Down'), verb: () => (lidAct.target > 0.5 ? 'Close lid' : 'Lift lid') });
  registerInteractable(seat, { id: 'bath.toiletSeat', label: 'Toilet seat', group: G, action: () => { if (lidAct.target < 0.5) lidAct.open(); seatAct.toggle(); }, state: () => (seatAct.target > 0.5 ? 'Up' : 'Down'), verb: () => (seatAct.target > 0.5 ? 'Lower seat' : 'Lift seat') });

  // flush pedal (front right of the base)
  const pedalPivot = new THREE.Group(); pedalPivot.position.set(0.11, 0.06, 0.12); g.add(pedalPivot);
  const pedal = meshBox(0.05, 0.016, 0.12, new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.5 }), [0, 0, 0.05], { r: 0.006 });
  pedal.rotation.x = -0.25; pedalPivot.add(pedal);
  // supply line to the wall
  const pex = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.4 }));
  pex.position.set(0.16, 0.18, -0.24); g.add(pex);

  let flushing = 0, rinse = false;
  registerInteractable([pedal, ped, back], {
    id: 'bath.flush', label: 'Toilet flush pedal', group: G,
    action: () => {
      if (flushing > 0) return;
      flushing = 0.0001;
      rinse = sys.cityWater || (sys.pumpOn && has12V() && sys.fresh > 0.1);
      playSfx(rinse ? 'flush' : 'thunk', g, { zone: 'camper' });
      if (rinse) { useFresh(0.3); addToTank('black', 0.45); }
      else { addToTank('black', 0.15); flash('No water pressure for the rinse — turn on the water pump'); }
    },
    state: () => (flushing > 0 ? 'Flushing…' : 'Ready'),
    verb: () => 'Press pedal to flush',
  });

  app.onUpdate((dt, t) => {
    if (flushing <= 0) return;
    flushing += dt;
    const f = flushing;
    const press = f < 0.25 ? f / 0.25 : f < 1.6 ? 1 : Math.max(0, 1 - (f - 1.6) / 0.3);
    pedalPivot.rotation.x = press * 0.28;
    ballPivot.rotation.x = press * 1.3;                     // valve opens
    const drain = seg(f, 0.3, 1.2), refill = seg(f, 1.8, 3.0);
    water.position.y = 0.31 - drain * 0.04 + refill * 0.04;
    water.material.opacity = 0.7 * (1 - drain * 0.8 + refill * 0.8);
    swirl.material.opacity = rinse ? Math.sin(seg(f, 0.15, 1.9) * Math.PI) * 0.6 : 0;
    swirl.rotation.z = -t * 9;
    if (f > 3.1) { flushing = 0; pedalPivot.rotation.x = 0; ballPivot.rotation.x = 0; water.position.y = 0.31; water.material.opacity = 0.7; swirl.material.opacity = 0; }
  });
  return { group: g };
}
