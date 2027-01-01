// White RV toilet, the low kind (Thetford Aqua-Magic V: rim 13.5 in over the floor, 38 cm wide, 45 long; the sticker in its lid names the maker): two tiers over a stubby pedestal, scoop-shaped foot pedal under the
// bowl, a seat with a straight rear edge, in front of it the plate that covers the hinges. Heights: the plate's corner in 3074 and 3092 (their rays miss each other by 5 mm) lies 34 cm over the ledge, and 3073 seen
// through its solved camera gives rim 0.346, step between the tiers 0.262, foot of the lower tier 0.145; 3072 shows how short the pedestal is. (Until then it stood 9 cm too tall: two different corners had been taken for
// one.) Seat + lid hinge; pedal press → ball valve opens, rinse swirl, water drains to black tank, bowl refills. Needs water pressure for the rinse (pump/city water).
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease, seg } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { playSfx } from '../../../core/audio.js';
import { sys, has12V, addToTank, useFresh } from '../../../core/systems.js';
import { lmat, meshBox, boxGeo, mergeAt } from '../kit.js';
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

  // the points round every ring lie at the same angles from the front, close together where the seat's rear corners are
  const HALF = [0, 6, 12, 18, 24, 30, 36, 42, 48, 54, 60, 66, 72, 78, 84, 90, 97, 104, 111, 118, 125, 131, 136, 140, 143, 146, 148.5, 151, 153.5, 156, 159, 163, 168, 174], TURN = [...HALF, 180, ...HALF.slice(1).reverse().map((q) => 360 - q)].map((q) => q * Math.PI / 180);
  // the bowl's plan: round in front, squarer and narrower toward the rear. dz shifts it, k scales it
  const bowl = (k, y, { dz = 0, W = 0.189, F = 0.215, B = 0.210, kz = k } = {}) => TURN.map((a) => {
    const c = Math.cos(a), q = Math.sin(a); if (c >= 0) return [W * k * q, y, F * kz * c + dz];
    const b = -c; return [W * k * Math.sign(q) * Math.abs(q) ** 0.80 * (1 - 0.30 * b ** 1.6), y, -B * kz * b ** 0.72 + dz]; });
  // the plan of rim, seat and lid: its sides draw in from 38 cm to 30 toward a straight rear edge with round corners (3073, 3074)
  const plan = (() => { const F = 0.215, B = 0.234, W = 0.189, WR = 0.148, R = 0.030, side = (z) => WR + (W - WR) * THREE.MathUtils.smoothstep(z, -B, -0.02), line = [];
    for (let i = 0; i <= 40; i++) line.push([side(-(B - R) * i / 40), -(B - R) * i / 40]); const [x0] = line.at(-1); for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 2; line.push([x0 - R * (1 - Math.cos(a)), -B + R - R * Math.sin(a)]); } line.push([0, -B]);
    const at = (a) => { const c = Math.cos(a), q = Math.sin(a), h = Math.abs(q); if (c >= 0) return [W * q, F * c]; for (let i = 1; i < line.length; i++) { const [x1, z1] = line[i - 1], [x2, z2] = line[i], d1 = x1 * c - z1 * h, d2 = x2 * c - z2 * h; if (d1 <= 1e-9 && d2 >= -1e-9) { const t = d1 / (d1 - d2 || 1); return [Math.sign(q) * (x1 + (x2 - x1) * t), z1 + (z2 - z1) * t]; } } return [0, -B]; };
    const P = TURN.map(at); return (k, y) => P.map(([px, pz]) => [px * k, y, pz * k]); })();
  const oval = (rx, rz, y, dz) => TURN.map((a) => [rx * Math.sin(a), y, rz * Math.cos(a) + dz]);
  const foot = (k, y) => TURN.map((a) => { const c = Math.cos(a), q = Math.sin(a), p = (v, e) => Math.sign(v) * Math.abs(v) ** e; return [0.100 * k * p(q, 0.62), y, 0.135 * k * p(c, 0.72) - 0.060]; });
  const ped = new THREE.Mesh(loft([
    foot(1.10, 0), foot(1.10, 0.006), foot(1.0, 0.012), foot(0.985, 0.060), foot(0.99, 0.126), foot(1.03, 0.137),
    bowl(0.665, 0.1425, { dz: -0.012 }), bowl(0.715, 0.1480, { dz: -0.010 }), bowl(0.780, 0.1720, { dz: -0.007 }), bowl(0.838, 0.2080, { dz: -0.004 }), bowl(0.872, 0.2400, { dz: -0.002 }), bowl(0.882, 0.2565, { dz: -0.002 }), bowl(0.883, 0.2592, { dz: -0.002 }),    // lower tier
    bowl(0.905, 0.2622), bowl(0.916, 0.2665), bowl(0.950, 0.3000),                                                                                                               // upper tier, up to the rim
    plan(0.976, 0.3250), plan(0.986, 0.3380), plan(0.980, 0.3440), plan(0.962, 0.3465),
    oval(0.134, 0.153, 0.3465, 0.015), oval(0.127, 0.146, 0.3440, 0.015), oval(0.124, 0.143, 0.338, 0.015), oval(0.119, 0.138, 0.300, 0.013), oval(0.103, 0.121, 0.250, 0.008), oval(0.074, 0.088, 0.205, -0.002), oval(0.050, 0.054, 0.1815, -0.010), oval(0.0435, 0.0440, 0.1762, -0.012), oval(0.0425, 0.0425, 0.1735, -0.012), oval(0.0425, 0.0425, 0.1640, -0.012),
  ]), porcelain);
  ped.castShadow = ped.receiveShadow = true;
  g.add(ped);
  // in shade: a slot in the pedestal's side toward the aisle, right under the bowl (3072, 3073, 3092), and the seam round the plate over the hinges (3074)
  const slot = new THREE.Mesh(mergeAt([[boxGeo(0.0030, 0.056, 0.036, { tile: 1 }), [-0.0983, 0.082, -0.050]], [boxGeo(0.2352, 0.0010, 0.0688, { tile: 1 }), [0, 0.3668, -0.1948]]]), cream(lmat('whitePlastic'), 'toiletShade')); slot.material.color.setHex(0x7b7972); slot.name = 'toiletShade'; slot.receiveShadow = true; g.add(slot);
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
    const rows = [[0.1228, 0.1418, 0.334, 0.015], [0.1203, 0.1393, 0.312, 0.014], [0.1168, 0.1357, 0.292, 0.0125], [0.1082, 0.1267, 0.266, 0.0097], [0.0990, 0.1170, 0.244, 0.0067], [0.0840, 0.1000, 0.220, 0.0014], [0.0705, 0.0840, 0.2035, -0.0026], [0.0565, 0.0650, 0.1885, -0.0075], [0.0470, 0.0500, 0.1800, -0.010], [0.0425, 0.0425, 0.1745, -0.012]], M = 72, pos = [], uv = [], idx = [];
    rows.forEach(([rx, rz, y, dz], r) => { for (let i = 0; i <= M; i++) { const a = i / M * Math.PI * 2, k = 0.985; pos.push(rx * k * Math.sin(a), y + 0.0012, rz * k * Math.cos(a) + dz); uv.push(i / M * 3, r / (rows.length - 1)); if (r && i) { const c = r * (M + 1) + i, d = c - M - 1; idx.push(d - 1, c - 1, d, d, c - 1, c); } } });
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fg.setIndex(idx); fg.computeVertexNormals();
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x2 = c.getContext('2d'); x2.fillStyle = '#000'; x2.fillRect(0, 0, 256, 256);
    let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { const x0 = R() * 256, y0 = R() * 256, len = 60 + R() * 130, w = 1 + R() * 6; x2.strokeStyle = `rgba(255,255,255,${0.10 + R() * 0.30})`; x2.lineWidth = w; x2.lineCap = 'round'; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { x2.beginPath(); x2.moveTo(x0 + ox, y0 + oy); x2.quadraticCurveTo(x0 + ox + len * 0.6, y0 + oy + len * 0.10, x0 + ox + len, y0 + oy + len * 0.34); x2.stroke(); } }
    const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    const m = new THREE.Mesh(fg, new THREE.MeshPhysicalMaterial({ name: 'toiletRinse', color: 0xe6f1f5, alphaMap: tx, transparent: true, opacity: 0, roughness: 0.08, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.userData.noPick = true; m.userData.noMerge = true; g.add(m); return m;
  })();

  // seat + lid (hinged at the back)
  const HZ = -0.230, sh = (r) => r.map(([a, b, c]) => [a, b, c - HZ]);
  // the opening as 3074 shows it, solved together with the seat's outline and the plate (6 px): 25 by 29 cm, its middle 1.5 cm ahead of the origin, so the ring is 57 mm wide in front and 64 at the sides (owner)
  const seatGeo = loft([oval(0.125, 0.143, 0.0015, 0.015), oval(0.1215, 0.1395, 0.006, 0.015), oval(0.1215, 0.1395, 0.013, 0.015), oval(0.126, 0.144, 0.0185, 0.015), oval(0.133, 0.152, 0.0205, 0.0148), plan(0.965, 0.0205), plan(0.990, 0.0185), plan(1.002, 0.0135), plan(1.002, 0.005), plan(0.990, 0.0008), oval(0.125, 0.143, 0.0015, 0.015)].map(sh));
  const lidGeo = loft([plan(0.90, 0.0045), plan(0.965, 0.0035), plan(0.985, 0.0002), plan(1.000, 0.0012), plan(1.007, 0.006), plan(1.006, 0.013), plan(0.994, 0.0185), plan(0.965, 0.0212), plan(0.80, 0.0232), plan(0.45, 0.0248), plan(0.12, 0.0252)].map(sh), { capStart: true, capEnd: true });
  const seatPivot = new THREE.Group(); seatPivot.position.set(0, 0.3465, HZ); g.add(seatPivot);
  const seat = new THREE.Mesh(seatGeo, plastic); seat.castShadow = seat.receiveShadow = true; seatPivot.add(seat);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.3658, HZ); g.add(lidPivot);
  const lid = new THREE.Mesh(lidGeo, plastic); lid.castShadow = lid.receiveShadow = true; lidPivot.add(lid);
  { // the plate over the hinges, let into the seat, and the maker's round sticker inside the lid, its words upright while the lid is up (3074)
    const bar = meshBox(0.232, 0.0233, 0.0672, plastic, [0, 0.35615, -0.1956], { r: 0.0015, tile: 1 }); bar.name = 'toiletHingeBar'; g.add(bar);      // through the seat down to the bowl: it carries both
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#f7f7f4'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill(); x.textAlign = 'center'; x.fillStyle = '#17181b'; x.font = 'italic 900 34px Arial'; x.fillText('THETFORD', 128, 76); x.fillStyle = '#3a3b3e'; x.font = '700 14px Arial'; x.fillText('Learn more about your new', 128, 112); x.fillText('Thetford toilet!', 128, 134); for (const [y, w] of [[92, 188], [146, 176], [212, 104]]) x.fillRect(128 - w / 2, y, w, 2);
    let q = 9; for (let i = 0; i < 144; i++) { q = (q * 16807) % 2147483647; if (q % 2) x.fillRect(104 + (i % 12) * 4, 156 + Math.floor(i / 12) * 4, 4, 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const st = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.125).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'toiletSticker', map: t, transparent: true, alphaTest: 0.5, roughness: 0.6 })); st.position.set(0, 0.0036, 0.235); st.name = 'toiletSticker'; lidPivot.add(st); }
  const seatAct = new Actuator({ duration: 0.6, ease: ease.inOutCubic, apply: (t) => { seatPivot.rotation.x = -t * 1.30; }, onArrive: (t) => playSfx(t ? 'click' : 'thunk', g, { zone: 'camper', volume: 0.5 }) });
  const lidAct = new Actuator({ duration: 0.6, ease: ease.inOutCubic, value: 1, apply: (t) => { lidPivot.rotation.x = -t * 1.41; }, onArrive: (t) => playSfx(t ? 'click' : 'thunk', g, { zone: 'camper', volume: 0.5 }) });
  registerInteractable(lid, { id: 'bath.toiletLid', label: 'Toilet lid', group: G, action: () => { if (lidAct.target < 0.5 && seatAct.target > 0.5) seatAct.open(); lidAct.toggle(); }, state: () => (lidAct.target > 0.5 ? 'Up' : 'Down'), verb: () => (lidAct.target > 0.5 ? 'Close lid' : 'Lift lid') });
  registerInteractable(seat, { id: 'bath.toiletSeat', label: 'Toilet seat', group: G, action: () => { if (lidAct.target < 0.5) lidAct.open(); seatAct.toggle(); }, state: () => (seatAct.target > 0.5 ? 'Up' : 'Down'), verb: () => (seatAct.target > 0.5 ? 'Lower seat' : 'Lift seat') });

  // foot pedal: a rounded white scoop right under the bowl, driver side (3073)
  const pedalPivot = new THREE.Group(); pedalPivot.position.set(0.004, 0.078, 0.050); g.add(pedalPivot);
  const po = (k, y, l = 1) => Array.from({ length: 32 }, (_, i) => { const a = i / 32 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); return [0.047 * k * Math.sign(q) * Math.abs(q) ** 0.8, y, (c > 0 ? 0.062 : 0.040) * l * k * Math.sign(c) * Math.abs(c) ** 0.85 + 0.048]; });
  const pedal = new THREE.Mesh(join([loft([po(0.35, -0.034, 0.8), po(0.72, -0.028, 0.95), po(0.93, -0.012), po(1.0, 0.002), po(0.985, 0.0075), po(0.93, 0.0095), po(0.80, 0.0065), po(0.3, 0.0045)], { capStart: true, capEnd: true })]), plastic); pedal.castShadow = pedal.receiveShadow = true;
  pedal.rotation.x = 0.10; pedalPivot.add(pedal);

  let flushing = 0, rinse = false;
  registerInteractable([pedal, ped], {
    id: 'bath.flush', label: 'Toilet flush pedal', group: G, around: [ball, seal, well],      // the outline goes round the outlet's flap too: left out, a half circle ran across it (owner, 796)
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
