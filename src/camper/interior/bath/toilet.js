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
  // its own cream white, warmer than the moulded walls (3073, 3074: blue to green 0.84 where the wall beside it has 1.00)
  const cream = (m, name) => Object.assign(m.clone(), { name }), porcelain = cream(mat('porcelain'), 'toiletBody'), plastic = cream(lmat('whitePlastic'), 'toiletSeat'); porcelain.color.multiply(new THREE.Color(0xfffbf0)); plastic.color.multiply(new THREE.Color(0xfffaee));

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
    oval(0.126, 0.158, 0.3500, 0.040), oval(0.119, 0.151, 0.3470, 0.040), oval(0.116, 0.148, 0.338, 0.040), oval(0.112, 0.143, 0.300, 0.036), oval(0.098, 0.124, 0.250, 0.026), oval(0.072, 0.090, 0.205, 0.008), oval(0.050, 0.054, 0.1815, -0.010), oval(0.0435, 0.0440, 0.1762, -0.012), oval(0.0425, 0.0425, 0.1735, -0.012), oval(0.0425, 0.0425, 0.1640, -0.012),
  ]), porcelain);
  ped.castShadow = ped.receiveShadow = true;
  g.add(ped);
  // ball valve (3074): closed, a white dished disc fills the round outlet with a thin black seal round it; the pedal swings it
  // out of the way and the whole outlet is one round black hole
  const OY = 0.1700, OZ = -0.012, OR = 0.0425, PY = 0.112;
  const well = new THREE.Mesh(new THREE.LatheGeometry([[OR, 0.1642], [OR + 0.0015, 0.160], [0.062, 0.146], [0.0665, 0.118], [0.058, 0.084], [0.034, 0.066], [0, 0.062]].map(([r, y]) => new THREE.Vector2(r, y)), 56), new THREE.MeshBasicMaterial({ color: 0x020202, side: THREE.DoubleSide }));
  well.name = 'toiletOutlet'; well.position.z = OZ; g.add(well);
  const seal = new THREE.Mesh(new THREE.TorusGeometry(OR - 0.0008, 0.0016, 10, 72).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'toiletSeal', color: 0x0b0b0c, roughness: 0.55 })); seal.position.set(0, OY + 0.0006, OZ); g.add(seal);
  const ballPivot = new THREE.Group(); ballPivot.position.set(0, PY, OZ); ballPivot.userData.dynamic = true; g.add(ballPivot);
  const by = OY - PY, ball = new THREE.Mesh(new THREE.LatheGeometry([[0, by - 0.0045], [0.018, by - 0.0040], [0.032, by - 0.0020], [0.0385, by - 0.0002], [0.0400, by - 0.0012], [0.0406, by - 0.0040], [0.0400, by - 0.012], [0, by - 0.013]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 56), porcelain); ball.name = 'toiletBall'; ball.receiveShadow = true; ballPivot.add(ball);
  // the bit of water that stands on the ball
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.0375, 48).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xc8dde6, roughness: 0.02, transparent: true, opacity: 0.35, depthWrite: false })); water.position.set(0, OY - 0.0008, OZ); water.userData.noPick = true; water.userData.noMerge = true; g.add(water);
  // rinse: a sheet of water circling down the bowl from under the rim
  const film = (() => {
    const rows = [[0.1145, 0.1460, 0.334, 0.040], [0.1125, 0.1435, 0.312, 0.038], [0.1100, 0.1400, 0.292, 0.035], [0.1030, 0.1305, 0.266, 0.030], [0.0945, 0.1195, 0.244, 0.024], [0.0820, 0.1030, 0.220, 0.014], [0.0690, 0.0860, 0.2035, 0.006], [0.0560, 0.0660, 0.1885, -0.004], [0.0470, 0.0500, 0.1800, -0.010], [0.0425, 0.0425, 0.1745, -0.012]], M = 72, pos = [], uv = [], idx = [];
    rows.forEach(([rx, rz, y, dz], r) => { for (let i = 0; i <= M; i++) { const a = i / M * Math.PI * 2, k = 0.985; pos.push(rx * k * Math.sin(a), y + 0.0012, rz * k * Math.cos(a) + dz); uv.push(i / M * 3, r / (rows.length - 1)); if (r && i) { const c = r * (M + 1) + i, d = c - M - 1; idx.push(d - 1, c - 1, d, d, c - 1, c); } } });
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fg.setIndex(idx); fg.computeVertexNormals();
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x2 = c.getContext('2d'); x2.fillStyle = '#000'; x2.fillRect(0, 0, 256, 256);
    let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { const x0 = R() * 256, y0 = R() * 256, len = 60 + R() * 130, w = 1 + R() * 6; x2.strokeStyle = `rgba(255,255,255,${0.10 + R() * 0.30})`; x2.lineWidth = w; x2.lineCap = 'round'; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { x2.beginPath(); x2.moveTo(x0 + ox, y0 + oy); x2.quadraticCurveTo(x0 + ox + len * 0.6, y0 + oy + len * 0.10, x0 + ox + len, y0 + oy + len * 0.34); x2.stroke(); } }
    const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    const m = new THREE.Mesh(fg, new THREE.MeshPhysicalMaterial({ name: 'toiletRinse', color: 0xe6f1f5, alphaMap: tx, transparent: true, opacity: 0, roughness: 0.08, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.userData.noPick = true; m.userData.noMerge = true; g.add(m); return m;
  })();

  // seat + lid (hinged at the back)
  const HZ = -0.176, sh = (r) => r.map(([a, b, c]) => [a, b, c - HZ]);
  const seatGeo = loft([oval(0.116, 0.147, 0.0015, 0.042), oval(0.1125, 0.1435, 0.006, 0.042), oval(0.1125, 0.1435, 0.013, 0.042), oval(0.117, 0.148, 0.0185, 0.042), oval(0.124, 0.156, 0.0205, 0.041), egg(0.965, 0.0205), egg(0.990, 0.0185), egg(1.002, 0.0135), egg(1.002, 0.005), egg(0.990, 0.0008), oval(0.116, 0.147, 0.0015, 0.042)].map(sh));
  const lidGeo = loft([egg(0.90, 0.0045), egg(0.965, 0.0035), egg(0.985, 0.0002), egg(1.000, 0.0012), egg(1.007, 0.006), egg(1.006, 0.013), egg(0.994, 0.0185), egg(0.965, 0.0212), egg(0.80, 0.0232), egg(0.45, 0.0248), egg(0.12, 0.0252)].map(sh), { capStart: true, capEnd: true });
  const seatPivot = new THREE.Group(); seatPivot.position.set(0, 0.3515, HZ); g.add(seatPivot);
  const seat = new THREE.Mesh(seatGeo, plastic); seat.castShadow = seat.receiveShadow = true; seatPivot.add(seat);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.3708, HZ); g.add(lidPivot);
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
    const open = seg(press, 0, 1), turn = open * open * (3 - 2 * open);
    ballPivot.position.y = PY - 0.013 * Math.min(1, turn * 5); ballPivot.rotation.x = -turn * 2.0; ball.visible = turn < 0.93;      // drops off its seal, swings back out of the outlet
    water.visible = turn < 0.02; water.material.opacity = 0.35 * seg(f, 2.0, 3.0);
    const flow = rinse ? Math.sin(seg(f, 0.12, 2.5) * Math.PI) ** 0.6 : 0; film.visible = flow > 0.01; film.material.opacity = flow * 0.75; film.material.alphaMap.offset.set(-t * 1.9, t * 0.55);
    if (f > 3.1) { flushing = 0; pedalPivot.rotation.x = 0; ballPivot.rotation.x = 0; ballPivot.position.y = PY; ball.visible = water.visible = true; water.material.opacity = 0.35; film.visible = false; }
  });
  return { group: g };
}
