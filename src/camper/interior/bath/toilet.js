// Low white RV toilet on the raised platform (3073, 3074): round-front bowl narrowing to a hinge bar, two
// stepped tiers over a slim pedestal, scoop-shaped foot pedal at the front. Seat + lid hinge; pedal press → ball valve opens, rinse swirl, water drains to black
// tank, bowl refills. Needs water pressure for the rinse (pump/city water).
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease, seg } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { playSfx } from '../../../core/audio.js';
import { sys, has12V, addToTank, useFresh } from '../../../core/systems.js';
import { lmat, meshBox } from '../kit.js';
import { loft, join } from './parts.js';

export function buildToilet(ctx, { x, z, floorY }) {
  const { app, root } = ctx;
  const G = 'Bath';
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = Math.PI / 2;      // local +z (front of bowl) → world +x; back/hinge toward the rear wall (3074)
  root.add(g);
  const porcelain = mat('porcelain');
  const plastic = lmat('whitePlastic');

  // plan outline: round in front, squarer and narrower toward the hinge. dz shifts it, k scales it
  const N = 72, egg = (k, y, { dz = 0, W = 0.172, F = 0.225, B = 0.205, kz = k } = {}) => Array.from({ length: N }, (_, i) => {
    const a = i / N * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); if (c >= 0) return [W * k * q, y, F * kz * c + dz];
    const b = -c; return [W * k * Math.sign(q) * Math.abs(q) ** 0.80 * (1 - 0.30 * b ** 1.6), y, -B * kz * b ** 0.72 + dz]; });
  const oval = (rx, rz, y, dz) => Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2; return [rx * Math.sin(a), y, rz * Math.cos(a) + dz]; });
  const foot = (k, y) => Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), p = (v, e) => Math.sign(v) * Math.abs(v) ** e; return [0.078 * k * p(q, 0.55), y, 0.112 * k * p(c, 0.6) - 0.035]; });
  const ped = new THREE.Mesh(loft([
    foot(1.10, 0), foot(1.10, 0.006), foot(1.0, 0.012), foot(0.985, 0.060), foot(1.0, 0.118), foot(1.06, 0.128),
    egg(0.70, 0.134, { dz: -0.012 }), egg(0.735, 0.142, { dz: -0.010 }), egg(0.790, 0.170, { dz: -0.007 }), egg(0.835, 0.196, { dz: -0.004 }), egg(0.840, 0.2005, { dz: -0.004 }),    // lower tier
    egg(0.868, 0.2035, { dz: -0.003 }), egg(0.880, 0.208, { dz: -0.003 }), egg(0.925, 0.250), egg(0.957, 0.298), egg(0.960, 0.3025),                                         // main bowl
    egg(0.976, 0.3050), egg(0.984, 0.310), egg(0.990, 0.340), egg(0.982, 0.3475), egg(0.962, 0.3500),                                                                       // rim
    oval(0.126, 0.158, 0.3500, 0.040), oval(0.119, 0.151, 0.3470, 0.040), oval(0.116, 0.148, 0.338, 0.040), oval(0.112, 0.143, 0.300, 0.036), oval(0.098, 0.124, 0.250, 0.026), oval(0.072, 0.090, 0.205, 0.008), oval(0.048, 0.058, 0.180, -0.008), oval(0.037, 0.043, 0.172, -0.014), oval(0.035, 0.041, 0.150, -0.014),
  ]), porcelain);
  ped.castShadow = ped.receiveShadow = true;
  g.add(ped);
  // a little water over the valve
  const WY = 0.182;
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.052, 32), new THREE.MeshPhysicalMaterial({ color: 0xc8dde6, roughness: 0.02, transparent: true, opacity: 0.7, depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.scale.set(1, 1.2, 1); water.position.set(0, WY, -0.010); water.userData.noPick = true;
  g.add(water);
  // ball valve (dark disc at the bottom of the bowl) — rotates open when flushing
  const ballPivot = new THREE.Group(); ballPivot.position.set(0, 0.158, -0.014); g.add(ballPivot);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.4), new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.4 }));
  ball.rotation.x = Math.PI; ballPivot.add(ball);
  // swirl (spiral texture spinning during rinse)
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sg = sc.getContext('2d'); sg.translate(64, 64);
  for (let i = 0; i < 6; i++) { sg.rotate(Math.PI / 3); sg.strokeStyle = 'rgba(255,255,255,0.8)'; sg.lineWidth = 5; sg.beginPath(); for (let a = 0; a < 3; a += 0.1) sg.lineTo(Math.cos(a) * a * 18, Math.sin(a) * a * 18); sg.stroke(); }
  const swirlTex = new THREE.CanvasTexture(sc);
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(0.085, 32), new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  swirl.rotation.x = -Math.PI / 2; swirl.position.set(0, 0.215, 0.010); swirl.userData.noPick = true; g.add(swirl);

  // seat + lid (hinged at the back)
  const HZ = -0.176, sh = (r) => r.map(([a, b, c]) => [a, b, c - HZ]);
  const seatGeo = loft([oval(0.116, 0.147, 0.0015, 0.042), oval(0.1125, 0.1435, 0.006, 0.042), oval(0.1125, 0.1435, 0.013, 0.042), oval(0.117, 0.148, 0.0185, 0.042), oval(0.124, 0.156, 0.0205, 0.041), egg(0.965, 0.0205), egg(0.990, 0.0185), egg(1.002, 0.0135), egg(1.002, 0.005), egg(0.990, 0.0008), oval(0.116, 0.147, 0.0015, 0.042)].map(sh));
  const lidGeo = loft([egg(0.90, 0.0045), egg(0.965, 0.0035), egg(0.985, 0.0002), egg(1.000, 0.0012), egg(1.007, 0.006), egg(1.006, 0.013), egg(0.994, 0.0185), egg(0.965, 0.0212), egg(0.80, 0.0232), egg(0.45, 0.0248), egg(0.12, 0.0252)].map(sh), { capStart: true, capEnd: true });
  const seatPivot = new THREE.Group(); seatPivot.position.set(0, 0.3515, HZ); g.add(seatPivot);
  const seat = new THREE.Mesh(seatGeo, plastic); seat.castShadow = seat.receiveShadow = true; seatPivot.add(seat);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.3735, HZ); g.add(lidPivot);
  const lid = new THREE.Mesh(lidGeo, plastic); lid.castShadow = lid.receiveShadow = true; lidPivot.add(lid);
  { // hinge bar across the back, and the maker's oval sticker inside the lid (3074)
    const bar = meshBox(0.205, 0.020, 0.036, plastic, [0, 0.3605, HZ - 0.024], { r: 0.007 }); bar.name = 'toiletHingeBar'; g.add(bar);
    const c = document.createElement('canvas'); c.width = 256; c.height = 320; const x = c.getContext('2d'); x.fillStyle = '#f4f4f1'; x.beginPath(); x.ellipse(128, 160, 124, 156, 0, 0, 7); x.fill(); x.fillStyle = '#1b1b1b'; x.textAlign = 'center'; x.font = 'italic 900 34px Arial'; x.fillText('THETFORD', 128, 92); x.fillStyle = '#8c8c88'; for (const [y, w] of [[118, 150], [132, 170], [146, 140], [232, 60], [246, 44]]) x.fillRect(128 - w / 2, y, w, 4); x.fillStyle = '#333'; let q = 9; for (let i = 0; i < 100; i++) { q = (q * 16807) % 2147483647; if (q % 2) x.fillRect(103 + (i % 10) * 5, 164 + Math.floor(i / 10) * 5, 5, 5); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const st = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.110).rotateX(Math.PI / 2).rotateY(Math.PI), new THREE.MeshStandardMaterial({ name: 'toiletSticker', map: t, transparent: true, alphaTest: 0.5, roughness: 0.6 })); st.position.set(0, 0.0036, 0.19); st.name = 'toiletSticker'; lidPivot.add(st); }
  const seatAct = new Actuator({ duration: 0.6, ease: ease.inOutCubic, apply: (t) => { seatPivot.rotation.x = -t * 1.30; }, onArrive: (t) => playSfx(t ? 'click' : 'thunk', g, { zone: 'camper', volume: 0.5 }) });
  const lidAct = new Actuator({ duration: 0.6, ease: ease.inOutCubic, value: 1, apply: (t) => { lidPivot.rotation.x = -t * 1.38; }, onArrive: (t) => playSfx(t ? 'click' : 'thunk', g, { zone: 'camper', volume: 0.5 }) });
  registerInteractable(lid, { id: 'bath.toiletLid', label: 'Toilet lid', group: G, action: () => { if (lidAct.target < 0.5 && seatAct.target > 0.5) seatAct.open(); lidAct.toggle(); }, state: () => (lidAct.target > 0.5 ? 'Up' : 'Down'), verb: () => (lidAct.target > 0.5 ? 'Close lid' : 'Lift lid') });
  registerInteractable(seat, { id: 'bath.toiletSeat', label: 'Toilet seat', group: G, action: () => { if (lidAct.target < 0.5) lidAct.open(); seatAct.toggle(); }, state: () => (seatAct.target > 0.5 ? 'Up' : 'Down'), verb: () => (seatAct.target > 0.5 ? 'Lower seat' : 'Lift seat') });

  // foot pedal: a rounded white scoop low at the front, driver side (3073)
  const pedalPivot = new THREE.Group(); pedalPivot.position.set(0.030, 0.082, 0.050); g.add(pedalPivot);
  const po = (k, y, l = 1) => Array.from({ length: 32 }, (_, i) => { const a = i / 32 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); return [0.047 * k * Math.sign(q) * Math.abs(q) ** 0.8, y, (c > 0 ? 0.050 : 0.040) * l * k * Math.sign(c) * Math.abs(c) ** 0.85 + 0.048]; });
  const pedal = new THREE.Mesh(join([loft([po(0.35, -0.034, 0.8), po(0.72, -0.028, 0.95), po(0.93, -0.012), po(1.0, 0.002), po(0.985, 0.0075), po(0.93, 0.0095), po(0.80, 0.0065), po(0.3, 0.0045)], { capStart: true, capEnd: true })]), plastic); pedal.castShadow = pedal.receiveShadow = true;
  pedal.rotation.x = 0.10; pedalPivot.add(pedal);

  let flushing = 0, rinse = false;
  registerInteractable([pedal, ped], {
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
    water.position.y = WY - drain * 0.016 + refill * 0.016;
    water.material.opacity = 0.7 * (1 - drain * 0.8 + refill * 0.8);
    swirl.material.opacity = rinse ? Math.sin(seg(f, 0.15, 1.9) * Math.PI) * 0.6 : 0;
    swirl.rotation.z = -t * 9;
    if (f > 3.1) { flushing = 0; pedalPivot.rotation.x = 0; ballPivot.rotation.x = 0; water.position.y = WY; water.material.opacity = 0.7; swirl.material.opacity = 0; }
  });
  return { group: g };
}
