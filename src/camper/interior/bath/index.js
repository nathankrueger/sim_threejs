// Wet bath, driver-rear corner (3072–3075, 3093, 3094, brochure p.10):
// molded white fiberglass enclosure on a raised shower pan, SLIDING wood door
// with a full-length mirror on its aisle face hung from a track hidden under a
// black padded valance (slides REARWARD to open), tall narrow spice pantry just
// forward of it (hinged door, wire baskets inside), toilet at the rear, corner
// sink with single-lever faucet whose hose feeds the hand shower on a wall clip,
// mirrored medicine cabinet with 3 shelves. The dinette-facing wall is wallpaper (controls in panels.js).
import * as THREE from 'three';
import { mat, matTiled } from '../../../core/materials.js';
import { Actuator, ease, Smoother } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { getLight } from '../../../core/lights.js';
import { playSfx, noiseLoop } from '../../../core/audio.js';
import { sys, requestWater, stopWater, waterTempF } from '../../../core/systems.js';
import { K, lmat, wood, makeRun, faceFrame, hingedDoor, hollowBox, slab, solid, walkable, meshBox, boxGeo } from '../kit.js';
import { valance } from '../soft.js';
import { hangValance } from '../bed.js';
import { buildToilet } from './toilet.js';
import { buildSpiceRack } from './spicerack.js';

export const BATH = { x0: K.xR, x1: K.bathX1 - 0.025, z0: K.zL, z1: -0.295, door: [K.bathX1 - 0.66, K.bathX1 - 0.235], doorTop: 3.16, pantry: [K.bathX1 - 0.225, K.bathX1 - 0.002] };   // door parks rearward over the wall toward the entry
const BZ = -K.basement;

export function buildBath(ctx) {
  const { app, root } = ctx;
  const G = 'Bath';
  const B = BATH, FY = K.bathFloor;
  const fg = mat('fiberglassBath');
  const wp = matTiled('wallpaper', 1, 1);

  // ---------------------------------------------------------------- walls (low parts stay inside the basement)
  const wall2 = (x0, x1, z0, z1, m, y0, y1) => {          // split at the wing floor outboard of the basement
    if (y0 < K.W && z0 < BZ) { slab(root, [x0, y0, Math.max(z0, BZ)], [x1, Math.min(y1, K.W), z1], m, { tile: 0.9, grain: 'y' }); slab(root, [x0, K.W, z0], [x1, y1, z1], m, { tile: 0.9, grain: 'y' }); }
    else slab(root, [x0, y0, z0], [x1, y1, z1], m, { tile: 0.9, grain: 'y' });
  };
  const zP = K.dinetteAisleZ;                                          // pantry face = bench aisle face
  wall2(B.x1 + 0.013, K.bathX1, K.zL, zP - 0.003, wp, K.F + 0.006, K.CEIL - 0.003);      // dinette-facing wallpaper face, out to the pantry's front edge
  slab(root, [B.x1, FY, K.zL], [B.x1 + 0.013, K.CEIL, B.z1], fg);
  const seg = (xa, xb, ya, yb) => { slab(root, [xa, ya, B.z1 + 0.012], [xb, yb, K.bathZ], wp, { tile: 0.9, grain: 'y' }); slab(root, [xa, Math.max(ya, FY), B.z1], [xb, yb, B.z1 + 0.012], fg); };
  seg(B.x0, B.door[0], K.F, K.CEIL);
  seg(B.door[1], B.pantry[0], K.F, K.CEIL);
  seg(B.door[0], B.door[1], B.doorTop, K.CEIL);
  slab(root, [B.door[0], K.F, B.z1], [B.door[1], FY, K.bathZ], new THREE.MeshStandardMaterial({ color: 0x8f8a83, roughness: 0.7 }));
  slab(root, [B.door[0] - 0.008, FY - 0.004, B.z1 - 0.01], [B.door[1] + 0.008, FY + 0.008, K.bathZ + 0.012], mat('trimAluminum'));
  for (const [xa, xb] of [[B.door[0] - 0.04, B.door[0]], [B.door[1], B.door[1] + 0.012]]) slab(root, [xa, FY, K.bathZ], [xb, B.doorTop, K.bathZ + 0.012], wood(), { grain: 'y' });
  // liners + pan
  slab(root, [B.x0, FY, B.z0], [B.x1, K.CEIL - 0.003, B.z0 + 0.022], fg);
  slab(root, [B.x0, FY, B.z0 + 0.022], [B.x0 + 0.008, K.CEIL - 0.003, B.z1], fg);
  const panM = new THREE.MeshPhysicalMaterial({ color: 0xe9e8e3, roughness: 0.45, clearcoat: 0.4 });
  slab(root, [B.x0, K.F, BZ], [B.x1, K.W, B.z1], panM);
  slab(root, [B.x0, K.W, B.z0], [B.x1, FY, B.z1], panM);
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.004, 24), mat('satinNickel'));
  drain.position.set(-1.40, FY + 0.002, -0.40); root.add(drain);
  walkable(app, [B.x0, K.F, B.z0], [B.x1, FY, B.z1]);
  solid(app, [B.x0, K.F, B.z1], [B.door[0], K.CEIL, K.bathZ]);
  solid(app, [B.door[1], K.F, B.z1], [B.pantry[0], K.CEIL, K.bathZ]);
  solid(app, [B.pantry[0], K.F, BZ], [K.bathX1, K.CEIL, zP]);
  solid(app, [B.x1, K.F, K.zL], [K.bathX1, K.CEIL, K.bathZ]);

  // ---------------------------------------------------------------- sliding door (mirror outside) under a black padded valance
  const dW = B.door[1] - B.door[0] + 0.03, dH = B.doorTop - FY - 0.01;
  const slider = new THREE.Group(); root.add(slider);
  const leaf = meshBox(dW, dH, 0.028, wood(), [0, 0, 0], { r: 0.004, grain: 'y' }); slider.add(leaf);
  const mh = dH * 0.60, my0 = dH / 2 - 0.075 - mh / 2, fz = 0.0175;
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(dW - 0.115, mh), mat('mirror')); mirror.position.set(0, my0, 0.0155); slider.add(mirror);
  // applied frame: stiles, three rails (3093)
  for (const s of [-1, 1]) slider.add(meshBox(0.056, dH - 0.004, 0.008, wood(), [s * (dW / 2 - 0.0285), 0, fz], { r: 0.002, grain: 'y' }));
  for (const [y, h] of [[dH / 2 - 0.0395, 0.075], [my0 - mh / 2 - 0.032, 0.062], [-dH / 2 + 0.05, 0.096]]) slider.add(meshBox(dW - 0.115, h, 0.008, wood(), [0, y, fz], { r: 0.002, grain: 'x' }));
  slider.add(meshBox(dW - 0.02, dH - 0.02, 0.003, lmat('whitePlastic'), [0, 0, -0.0145], { cast: false }));
  const latch = meshBox(0.02, 0.05, 0.02, mat('chrome'), [dW / 2 - 0.028, -0.22, 0.028], { r: 0.004 }); slider.add(latch);
  const pull = meshBox(0.012, 0.14, 0.014, lmat('pull'), [dW / 2 - 0.028, -0.05, 0.028]); slider.add(pull);
  const doorZ = K.bathZ + 0.03;
  const closedX = (B.door[0] + B.door[1]) / 2, openX = closedX - (B.door[1] - B.door[0]) + 0.04;   // slides REARWARD to open, parks over the bath wall clear of the entry frame
  const doorY = FY + 0.005 + dH / 2;
  { const x0 = K.xR + 0.012, x1 = B.pantry[0] - 0.002, vg = hangValance(root, valance(x1 - x0, { depth: 0.098, hEnd: 0.235, hMid: 0.165, flat: 0.05 }), [(x0 + x1) / 2, K.CEIL - 0.004, K.bathZ + 0.0005], 0, 'bathDoorValance'); vg.userData.static = true; }
  const slide = new Actuator({
    duration: 0.9, ease: ease.inOutCubic,
    apply: (t) => slider.position.set(closedX + (openX - closedX) * t, doorY, doorZ),
    onStart: () => playSfx('drawer', slider, { zone: 'camper', volume: 0.5 }),
    onArrive: (t) => playSfx(t ? 'click' : 'latch', slider, { zone: 'camper', volume: 0.5 }),
  });
  slider.userData.entry = registerInteractable([leaf, mirror, pull, latch], { id: 'bath.door', label: 'Bathroom sliding door', group: G, action: () => slide.toggle(), state: () => (slide.target > 0.5 ? 'Open' : 'Closed'), verb: () => (slide.target > 0.5 ? 'Slide closed' : 'Slide open') });
  solid(app, [B.door[0], FY, B.z1], [B.door[1], B.doorTop, K.bathZ], { enabled: () => slide.value < 0.4 });

  // ---------------------------------------------------------------- tall spice pantry forward of the bath door (3072, 3094)
  const pr = makeRun(root, '+z', zP);
  const [px0, px1] = B.pantry, pDepth = Math.abs(BZ - zP) - 0.005, pTop = B.doorTop;
  // plain face to the floor; proud two-panel overlay door from 0.25 m up, the opening's sill just above that (3094, 3072)
  const po = [px0 + 0.041, px1 - 0.033, K.F + 0.27, pTop - 0.018];
  hollowBox(pr, po[0] - 0.010, po[1] + 0.010, po[2] - 0.010, po[3] + 0.010, pDepth, { mat: wp });
  faceFrame(pr, px0, px1 + 0.0015, K.F + 0.006, K.CEIL - 0.003, [po]).name = 'spicePantryFace';
  slab(root, [px0, K.F + 0.006, BZ], [px0 + 0.016, K.CEIL - 0.003, zP - 0.0195], wood(), { grain: 'y' }).name = 'spicePantrySide';
  // step 1: the door swings ~100° clear; step 2: the wire rack behind it glides straight out (user, 3072)
  let rack; const pw = po[1] - po[0] + 0.026, ph = pTop - po[2] + 0.018, pMid = 2.08 - (pTop + po[2] - 0.018) / 2;
  const spDoor = hingedDoor({ run: pr, x0: po[0] - 0.013, x1: po[1] + 0.013, y0: po[2] - 0.018, y1: pTop, hinge: 'left', rail: 0.048, mid: pMid, maxAngle: THREE.MathUtils.degToRad(100), id: 'bath.spicePantry', label: 'Spice cabinet door (by the bath)', group: 'Kitchen', pull: { len: 0.128, vertical: true, x: pw - 0.024, y: pMid }, enabled: () => (rack && (rack.act.target > 0.5 || rack.act.value > 0.02) ? 'Push the spice rack back in first' : true) });
  for (const hy of [ph / 2 - 0.11, pMid + 0.03, -ph / 2 + 0.11]) {                    // chrome cup hinges on the back of the door
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.003, 24), mat('chrome')); cup.rotation.x = Math.PI / 2; cup.position.set(0.036, hy, -0.0016); spDoor.pivot.add(cup);
    spDoor.pivot.add(meshBox(0.026, 0.013, 0.009, mat('chrome'), [0.029, hy, -0.0076]));
  }
  rack = buildSpiceRack(ctx, { run: pr, x0: po[0] + 0.0105, x1: po[1] - 0.006, zf: -0.030, depth: 0.352, y: [po[2] + 0.055, po[2] + 0.29, po[2] + 0.73], yFloor: po[2] + 0.0003, yTop: po[3] - 0.03, doorOpen: () => spDoor.act.target > 0.5 && spDoor.act.value > 0.9 });
  slab(root, [px0 - 0.004, FY, BZ - 0.012], [px1 - 0.026, K.CEIL - 0.004, B.z1 + 0.002], fg);   // moulded pantry bump-out seen from inside the bath

  // ---------------------------------------------------------------- toilet (rear wall)
  buildToilet(ctx, { x: B.x0 + 0.26, z: -0.66, floorY: FY });
  solid(app, [B.x0, FY, -0.88], [B.x0 + 0.62, FY + 0.42, -0.44]);

  // ---------------------------------------------------------------- corner sink + single-lever faucet (outer wall, forward)
  const sx = K.bathX1 - 0.29, sz = K.zL + 0.14, sy = FY + 0.80;
  const vanity = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 40, 1, false, -Math.PI / 2, Math.PI), fg);
  vanity.position.set(sx, sy - 0.025, K.zL); vanity.scale.set(1.15, 1, 1); vanity.castShadow = true; root.add(vanity);
  const basin = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('porcelain').clone());
  basin.material.side = THREE.DoubleSide; basin.scale.set(1.2, 0.6, 0.85); basin.position.set(sx, sy + 0.001, sz); root.add(basin);
  const fau = new THREE.Group(); fau.position.set(sx + 0.12, sy + 0.01, K.zL + 0.04); root.add(fau);
  fau.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.08, 24), mat('chrome')).translateY(0.04));
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 12), mat('chrome')); spout.rotation.x = Math.PI / 2; spout.position.set(0, 0.07, 0.045); fau.add(spout);
  const handleB = meshBox(0.012, 0.012, 0.06, mat('chrome'), [0, 0.095, -0.005], { r: 0.005 }); fau.add(handleB);
  const sinkSt = { on: false, hot: 0.5, flow: new Smoother(0, 9) };
  const sinkStream = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 1, 10, 1, true), mat('waterBlue')); sinkStream.userData.noPick = true; sinkStream.visible = false; sinkStream.scale.y = 0.01; sinkStream.position.set(sx, sy, sz); root.add(sinkStream);
  const sinkSnd = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 2100, Q: 0.7 }], gain: 0.4, object: fau, zone: 'camper', refDistance: 0.5 });
  registerInteractable([handleB, spout], {
    id: 'bath.sinkFaucet', label: 'Bathroom faucet', group: G,
    action: () => { sinkSt.on = !sinkSt.on; if (sinkSt.on) sh.on = false; playSfx('click', fau, { zone: 'camper', volume: 0.4 }); if (!sinkSt.on) stopWater('bath.sink'); },
    state: () => (!sinkSt.on ? 'Off' : sinkSt.flow.value < 0.05 ? 'On — no water' : `Running ${Math.round(waterTempF(sinkSt.hot))}°F`),
    verb: () => (sinkSt.on ? 'Turn off' : 'Turn on'),
    extra: [{ label: 'Hot', action: () => { sinkSt.on = true; sinkSt.hot = 1; } }, { label: 'Cold', action: () => { sinkSt.on = true; sinkSt.hot = 0; } }],
  });

  // ---------------------------------------------------------------- medicine cabinet (mirrored door, 3 shelves, 3075)
  const mc = makeRun(root, '+z', K.zL + 0.115);
  const mx = [K.bathX1 - 0.46, K.bathX1 - 0.12], my = [FY + 0.98, FY + 1.48];
  hollowBox(mc, mx[0], mx[1], my[0], my[1], 0.1, { mat: lmat('whitePlastic'), shelves: [my[0] + 0.125, my[0] + 0.25, my[0] + 0.375] });
  const mcDoor = hingedDoor({ run: mc, x0: mx[0], x1: mx[1], y0: my[0], y1: my[1], hinge: 'left', t: 0.012, geo: boxGeo(mx[1] - mx[0], my[1] - my[0], 0.012, { r: 0.006 }), material: mat('mirror'), id: 'bath.medicineCabinet', label: 'Medicine cabinet', group: G, pull: false });
  const frame = meshBox(mx[1] - mx[0] + 0.02, my[1] - my[0] + 0.02, 0.008, lmat('whitePlastic'), [0, 0, -0.008]); frame.position.x = (mx[1] - mx[0]) / 2; mcDoor.pivot.add(frame);
  [[0x2f6db5, 0.1], [0xe8e4da, 0.08], [0xc0392b, 0.06], [0x3e8e5a, 0.1], [0xf1c40f, 0.07], [0xe8e4da, 0.05]].forEach(([c, h], i) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, h, 12), new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 })); b.position.set(mx[0] + 0.05 + (i % 3) * 0.09, my[0] + [0.013, 0.138, 0.263][Math.floor(i / 2)] + h / 2, -0.05); mc.add(b); });

  // ---------------------------------------------------------------- hand shower on a wall clip; hose runs to the sink faucet (3073, 3074)
  const swX = B.x1 - 0.006, swZ = -0.98;
  const clip = meshBox(0.03, 0.05, 0.03, mat('chrome'), [swX - 0.015, FY + 1.62, swZ]); root.add(clip);
  const headG = new THREE.Group(); headG.position.set(swX - 0.05, FY + 1.66, swZ); headG.rotation.z = 0.45; root.add(headG);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.18, 16), mat('chrome')); handle.position.y = -0.07; headG.add(handle);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.03, 28), mat('chrome')); face.position.y = 0.03; face.rotation.z = -0.4; headG.add(face);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(swX - 0.05, FY + 1.56, swZ), new THREE.Vector3(swX - 0.07, FY + 1.1, swZ + 0.02), new THREE.Vector3(sx + 0.2, sy + 0.12, K.zL + 0.07), new THREE.Vector3(sx + 0.12, sy + 0.06, K.zL + 0.05)]), 40, 0.006, 8), mat('chrome'));
  root.add(hose);
  const NP = 160;
  const drops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0025, 0.035, 0.0025), new THREE.MeshPhysicalMaterial({ color: 0xe8f4fb, roughness: 0.02, transparent: true, opacity: 0.55, depthWrite: false }), NP);
  drops.frustumCulled = false; drops.userData.noPick = true; drops.userData.qaIgnore = true; root.add(drops);
  { const z0 = new THREE.Matrix4().compose(new THREE.Vector3(-1.2, FY + 1.0, -0.8), new THREE.Quaternion(), new THREE.Vector3(0, 0, 0)); for (let i = 0; i < NP; i++) drops.setMatrixAt(i, z0); drops.instanceMatrix.needsUpdate = true; drops.computeBoundingBox?.(); drops.computeBoundingSphere?.(); }
  const Pp = Array.from({ length: NP }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), alive: false }));
  const steamMat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const steam = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(steamMat.clone()); s.userData.noPick = true; root.add(s); s.position.set(-1.25, FY + 0.3, -0.7); return { s, life: Math.random() }; });
  const showerSnd = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 2600, Q: 0.5 }, { type: 'lowshelf', frequency: 300, gain: 6 }], gain: 0.6, object: drain, zone: 'camper', refDistance: 0.8 });
  const sh = { on: false, hot: 0.65, flow: new Smoother(0, 6), warned: false };
  registerInteractable([face, handle, clip], {
    id: 'bath.shower', label: 'Shower (faucet diverter → hand shower)', group: G,
    action: () => { sh.on = !sh.on; sh.warned = false; if (sh.on) { sinkSt.on = false; stopWater('bath.sink'); } playSfx('click', fau, { zone: 'camper', volume: 0.5 }); if (!sh.on) stopWater('bath.shower'); },
    state: () => (!sh.on ? 'Off' : sh.flow.value < 0.05 ? 'On — no water' : `Running ${Math.round(waterTempF(sh.hot))}°F`),
    verb: () => (sh.on ? 'Turn off' : 'Turn on'),
    extra: [{ label: 'Hot', action: () => { sh.on = true; sh.hot = 0.9; } }, { label: 'Warm', action: () => { sh.on = true; sh.hot = 0.6; } }, { label: 'Cold', action: () => { sh.on = true; sh.hot = 0; } }],
  });

  // ---------------------------------------------------------------- per-frame water
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), up = new THREE.Vector3(0, 1, 0);
  const headPos = new THREE.Vector3(), spoutPos = new THREE.Vector3(), tmp = new THREE.Vector3();
  app.onUpdate((dt) => {
    let a = 0;
    if (sinkSt.on) a = requestWater('bath.sink', 1.0, { hotFrac: sinkSt.hot, drain: 'grey' });
    sinkSt.flow.target = a; sinkSt.flow.tick(dt);
    spout.getWorldPosition(spoutPos);
    sinkStream.visible = sinkSt.flow.value > 0.03;
    if (sinkStream.visible) { const top = spoutPos.y - 0.01, bot = sy - 0.07; sinkStream.position.set(spoutPos.x, (top + bot) / 2, spoutPos.z + 0.04); sinkStream.scale.set(sinkSt.flow.value, top - bot, sinkSt.flow.value); }
    sinkSnd.setLevel(sinkSt.flow.value);
    handleB.rotation.x = sinkSt.on || sh.on ? -0.5 : 0;
    let av = 0;
    if (sh.on) { av = requestWater('bath.shower', 2.0, { hotFrac: sh.hot, drain: 'grey' }); if (!av && !sh.warned) { sh.warned = true; flash(sys.fresh <= 0.05 ? 'Fresh tank is empty' : 'No water pressure — turn on the water pump'); } }
    sh.flow.target = av; sh.flow.tick(dt);
    face.getWorldPosition(headPos);
    const f = sh.flow.value;
    for (let i = 0; i < NP; i++) {
      const d = Pp[i];
      if (!d.alive && f > 0.1 && Math.random() < f * 0.5) {
        d.alive = true; d.p.copy(headPos);
        const angl = Math.random() * Math.PI * 2, spread = Math.random() * 0.35;
        d.v.set(-0.9 - Math.random() * 0.4 + Math.cos(angl) * spread, -0.6 - Math.random() * 0.3, Math.sin(angl) * spread);
      }
      if (d.alive) {
        d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt);
        if (d.p.y < FY + 0.01 || d.p.x < B.x0 + 0.02) d.alive = false;
        q.setFromUnitVectors(up, tmp.copy(d.v).normalize()); m4.compose(d.p, q, s1);
      } else m4.compose(zero, q.identity(), zero);
      drops.setMatrixAt(i, m4);
    }
    drops.instanceMatrix.needsUpdate = true;
    const hot = waterTempF(sh.hot) > 100 && f > 0.2;
    for (const s of steam) {
      s.life += dt * 0.25;
      if (s.life > 1) { s.life = 0; s.s.position.set(-1.2 + (Math.random() - 0.5) * 0.5, FY + 0.3, -0.72 + (Math.random() - 0.5) * 0.4); }
      s.s.position.y = Math.min(K.CEIL - 0.15, s.s.position.y + dt * 0.18);
      s.s.scale.setScalar(0.25 + s.life * 0.5);
      s.s.material.opacity = hot ? Math.sin(s.life * Math.PI) * 0.18 : Math.max(0, s.s.material.opacity - dt * 0.2);
    }
    showerSnd.setLevel(f);
  });
  return { slide };
}

/** Interpret a device-bus state() of unknown shape as on/off. */
export function deviceOn(d) {
  if (!d || !d.state) return false;
  const st = d.state();
  if (st && typeof st === 'object') return !!(st.on ?? st.running ?? (st.speed > 0) ?? st.open);
  if (typeof st === 'boolean') return st;
  if (typeof st === 'number') return st > 0;
  return /\b(on|low|med|medium|high|running|speed [123])\b/i.test(String(st)) && !/\boff\b/i.test(String(st));
}
