// Wet bath, driver-rear corner (3072–3075, 3093, 3094): the molded fiberglass unit (mold.js), its fixtures
// (fixtures.js) and toilet (toilet.js) behind a wood-panelled wall. The SLIDING wood door runs on a
// wood sill one steps over, mirror in its upper part, under a black padded valance; it slides REARWARD to
// open. The tall spice cabinet is just forward of it. The dinette-facing wall is wallpaper (controls in panels.js).
import * as THREE from 'three';
import { mat, matTiled } from '../../../core/materials.js';
import { Actuator, ease, Smoother } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { playSfx, noiseLoop } from '../../../core/audio.js';
import { sys, requestWater, stopWater, waterTempF } from '../../../core/systems.js';
import { K, lmat, wood, ply, makeRun, faceFrame, hingedDoor, hollowBox, slab, solid, walkable, meshBox, boxGeo, mergeAt, ceilWall } from '../kit.js';
import { valance, hangValance } from '../soft.js';
import { buildToilet } from './toilet.js';
import { buildSpiceRack } from './spicerack.js';
import { buildMold, M, DOORWAY } from './mold.js';
import { buildFixtures } from './fixtures.js';
import { OPENINGS } from '../../../layout.js';

// Door opening from the photo fit, 51.5 cm wide: 0.11 m of plain wood stile between it and the spice cabinet (3072, 3093, 3094)
export const BATH = { x0: K.xR, x1: M.xR, z0: K.zL, z1: M.zD, door: [K.bathX1 - 0.859, K.bathX1 - 0.344], doorTop: 3.249, pantry: [K.bathX1 - 0.225, K.bathX1 - 0.002] };
const BZ = -K.basement;

export function buildBath(ctx) {
  const { app, root } = ctx;
  const G = 'Bath';
  const B = BATH, FY = M.pan, SILL = M.sill, TRACK = 1.489, zF = K.dinetteAisleZ - 0.012;      // the sill's inner rail and the board the door runs on (solved from 3074, 3092 and 3094); zF: the strip and post in front of the door, a centimetre behind the spice cabinet's frame (3094)
  const wp = matTiled('wallpaper', 1, 1);

  // ---------------------------------------------------------------- walls (low parts stay inside the basement)
  const zP = K.dinetteAisleZ + 0.011;                                  // the pantry's frame stands 11 mm out of the bench's face: its edge shows as an upright board (3104 and 3102 agree; 3094)
  slab(root, [K.bathX1 - 0.012, K.F + 0.006, BZ], [K.bathX1, K.W, zP - 0.003], wp, { tile: 0.9, grain: 'y' }); ceilWall(root, [K.bathX1 - 0.012, K.W, K.zL], [K.bathX1, zP - 0.003], wp);      // dinette-facing wallpaper face, out to the pantry's front edge
  // aisle wall: dark wood panels either side of the opening and over it (3072, 3093)
  const zw = [B.z1 + 0.002, K.bathZ], woodWall = (xa, xb, ya, yb) => slab(root, [xa, ya, zw[0]], [xb, yb, zw[1]], ply(), { grain: 'y' });
  const top = K.ceil(0, K.bathZ) + 0.005, IN = 0.0015; woodWall(B.x0, B.door[0] - IN, K.F, top); woodWall(B.door[1] + IN, B.pantry[0], K.F, top); woodWall(B.door[0], B.door[1], B.doorTop, top);
  slab(root, [B.door[1] + 0.036, K.F, K.bathZ], [B.pantry[0] + 0.001, top, zF], ply(), { grain: 'y' }).name = 'bathStrip';      // plain strip in front of the door, up to the spice cabinet
  slab(root, [B.door[0] - 0.03, TRACK, K.bathZ], [B.door[0] + 0.004, B.doorTop, K.bathZ + 0.003], wood(), { grain: 'y' });
  // the doorway's sides, from the white unit to the door: a flat strip, a slim bead standing out, a wider strip, all of oak (3073: 1.4, 0.9 and 2.3 cm; 3074, 3094)
  { const zi = B.z1 + DOORWAY.back, y0 = SILL, h = B.doorTop - y0; for (const [x, q] of [[B.door[0], 1], [B.door[1], -1]]) { const strips = [[0, 0.014, 0.0012], [0.014, 0.023, 0.0040], [0.023, K.bathZ - zi, 0.0020]].map(([a, b, out]) => [boxGeo(out + IN, h, b - a, { grain: 'y', r: out > 0.003 ? 0.0014 : 0 }), [x + q * (out - IN) / 2, y0 + h / 2, zi + (a + b) / 2]]), m = new THREE.Mesh(mergeAt(strips), wood()); m.name = 'bathJamb'; m.castShadow = m.receiveShadow = true; root.add(m); } }
  // the front post, with the groove the door's edge runs into behind a thin lip (3094)
  const zPost = zF - 0.004, lip = 0.0045;
  slab(root, [B.door[1] + 0.010, K.F, K.bathZ], [B.door[1] + 0.036, top, zPost - lip], wood(), { grain: 'y' }).name = 'bathPost'; slab(root, [B.door[1], K.F, K.bathZ], [B.door[1] + 0.0102, top, K.bathZ + 0.0008], lmat('edgeDark'), { tile: 1, cast: false }).name = 'bathPost'; slab(root, [B.door[1] - 0.002, K.F, zPost - lip], [B.door[1] + 0.036, top, zPost], wood(), { grain: 'y' }).name = 'bathPost';      // sharp-edged: a round edge left a slit beside the plain strip (test joints)
  // The sill one steps over (3072, 3074, 3092, 3094; owner, 797: the pan's floor lies lower than what the door runs on): between the pan and the aisle a step of oak. Its inner rail stands 15 cm over the
  // aisle's floor and 13 over the pan's, with the same strip, bead and strip on top as the doorway's sides; outside it, 6 cm lower, the board the door runs on, whose face goes straight down to the floor.
  // Only beside the doorway, where the open door stands, a board as high as the inner rail keeps it in; it ends 3 cm into the doorway
  const sx0 = B.x0 + 0.004, zi = B.z1 + DOORWAY.back;
  slab(root, [B.door[0], K.F, zi - 0.001], [B.door[1], SILL - 0.0068, K.bathZ + 0.0002], wood()).name = 'bathSillInner';
  { const strips = [[-0.0055, 0.014, 0.0000], [0.014, 0.023, 0.0028], [0.023, K.bathZ - zi + 0.0002, 0.0008]].map(([a, b, up]) => [boxGeo(B.door[1] - B.door[0], 0.0075 + up, b - a, { r: up > 0.002 ? 0.0014 : 0.0008 }), [(B.door[0] + B.door[1]) / 2, SILL + up - (0.0075 + up) / 2, zi + (a + b) / 2]]), m = new THREE.Mesh(mergeAt(strips), wood()); m.name = 'bathSillInner'; m.castShadow = m.receiveShadow = true; root.add(m); }
  slab(root, [sx0, K.F, K.bathZ + 0.0003], [B.door[1] - 0.0002, TRACK, zF], wood(), { r: 0.0016 }).name = 'bathSillTrack';
  slab(root, [sx0, K.F + 0.0062, zF + 0.0030], [B.door[0] + 0.031, SILL, zF + 0.0215], wood(), { r: 0.0020 }).name = 'bathSillGuard';

  // ---------------------------------------------------------------- the molded unit and everything mounted on it
  const RF = OPENINGS.roof.bathFan;
  buildMold(ctx, { door: B.door, doorTop: B.doorTop, fan: { x: RF.x, z: RF.z, half: 0.181 } });
  const fx = buildFixtures(ctx), drain = fx.drain;
  walkable(app, [M.panX0, K.F, M.panZ0], [M.xR, M.pan, -0.292]); walkable(app, [B.door[0], K.F, -0.292], [B.door[1], SILL, zF]);      // shower pan; the sill
  walkable(app, [M.xL, K.F, M.zB], [M.panX0, M.ledge, M.zD]); walkable(app, [M.panX0, K.F, M.zB], [M.xR, M.ledge, M.panZ0]);   // platform: toilet leg, ledge
  solid(app, [B.x0, K.F, B.z1], [B.door[0], K.CEIL, K.bathZ]);
  solid(app, [B.door[1], K.F, B.z1], [B.pantry[0], K.CEIL, K.bathZ]);
  solid(app, [B.pantry[0], K.F, BZ], [K.bathX1, K.CEIL, zP]);
  solid(app, [M.xR, K.F, K.zL], [K.bathX1, K.CEIL, K.bathZ]);
  solid(app, [B.x0, K.F, K.zL], [M.xL, K.CEIL, B.z1]); solid(app, [M.xL, K.F, K.zL], [M.xR, K.CEIL, M.zB]);
  solid(app, [-1.44, M.ledge, M.zB], [M.xR, M.counter, -0.800]); solid(app, [M.xL, M.ledge, M.zB], [-1.44, M.counter, -1.045]);   // vanity, soap ledge

  // ---------------------------------------------------------------- sliding door (mirror outside) under a black padded valance
  const dW = B.door[1] - B.door[0] + 0.025, doorBot = TRACK + 0.003, dH = B.doorTop - doorBot - 0.004;
  const slider = new THREE.Group(); root.add(slider);
  const leaf = meshBox(dW, dH, 0.030, wood(), [0, 0, -0.001], { r: 0.004, grain: 'y' }); slider.add(leaf);      // wood on the inside too (owner, 811); no photo shows that side: plain, without a frame, is a guess
  const mLow = 2.565 - (doorBot + dH / 2), mh = dH / 2 - 0.010 - mLow, my0 = mLow + mh / 2, fz = 0.0175;      // the mirror ends 1.17 m over the floor, its upper end is behind the valance: no rail above it (3093, 3092)
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(dW - 0.115, mh), mat('mirror')); mirror.position.set(0, my0, 0.0155); slider.add(mirror);
  // applied frame: stiles, a rail right under the mirror and one at the foot (3093)
  for (const s of [-1, 1]) slider.add(meshBox(0.056, dH - 0.004, 0.008, wood(), [s * (dW / 2 - 0.0285), 0, fz], { r: 0.002, grain: 'y' }));
  for (const [y, h] of [[dH / 2 - 0.0055, 0.010], [my0 - mh / 2 - 0.020, 0.038], [-dH / 2 + 0.05, 0.096]]) slider.add(meshBox(dW - 0.115, h, 0.008, wood(), [0, y, fz], { r: 0.002, grain: 'x' }));
  // its only hardware: a small nickel turn latch on the forward stile, 3 cm lower than the mirror's edge, catching a keeper on the post (3093); no handle
  const latchY = my0 - mh / 2 - 0.030, nickel = lmat('hingeNickel'), latch = new THREE.Group(); latch.position.set(dW / 2 - 0.020, latchY, fz + 0.004); slider.add(latch);
  const BUMP = [dW / 2, latchY - 0.012];      // a round pale bumper let into the door's front edge, held by a screw (3073, 3074)
  { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0082, 0.0086, 0.0024, 24).rotateZ(-Math.PI / 2).translate(BUMP[0] + 0.0004, BUMP[1], 0), lmat('whitePlastic')); m.name = 'bathDoorBumper'; m.receiveShadow = true; slider.add(m); }
  const lp = new THREE.Mesh(mergeAt([[new THREE.CylinderGeometry(0.0030, 0.0030, 0.0008, 12).rotateZ(Math.PI / 2), [0.0200 + 0.0017, BUMP[1] - latchY, -fz - 0.004]], [boxGeo(0.026, 0.052, 0.0020, { r: 0.0008 }), [0, 0, 0.0010]], [boxGeo(0.021, 0.024, 0.0110, { r: 0.0022 }), [0.0005, 0.013, 0.0070]], [boxGeo(0.018, 0.010, 0.0050, { r: 0.0012 }), [0.0085, 0.013, 0.0120]], ...[-0.0205, 0.0215].map((y) => [new THREE.SphereGeometry(0.0026, 12, 8).scale(1, 1, 0.5), [-0.007, y + 0.0002, 0.0022]])]), nickel); lp.castShadow = true; latch.add(lp);
  const turn = new THREE.Group(); turn.position.set(-0.0030, -0.0085, 0.0030); latch.add(turn);
  const knob = new THREE.Mesh(mergeAt([[new THREE.CylinderGeometry(0.0085, 0.0098, 0.0080, 28).rotateX(Math.PI / 2), [0, 0, 0.0045]], [new THREE.CylinderGeometry(0.0066, 0.0074, 0.0040, 28).rotateX(Math.PI / 2), [0, 0, 0.0102]], [boxGeo(0.0042, 0.026, 0.0050, { r: 0.0018 }), [0, -0.0070, 0.0126], [0.18, 0, 0]]]), nickel); knob.castShadow = true; turn.add(knob);
  { const c = document.createElement('canvas'); c.width = 640; c.height = 170; const g = c.getContext('2d'); g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, 640, 170); g.fillStyle = '#b3211c'; g.textAlign = 'center'; g.font = 'bold 118px Arial'; g.fillText('SLIDE', 320, 127); for (const s2 of [-1, 1]) { g.beginPath(); g.moveTo(320 + s2 * 300, 86); g.lineTo(320 + s2 * 238, 46); g.lineTo(320 + s2 * 238, 126); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const sg = new THREE.PlaneGeometry(0.128, 0.034), st = new THREE.Mesh(mergeAt([-1, 1].map((k) => [sg, [k * (dW / 2 - 0.0585 - 0.066), 0, 0]])), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); st.name = 'slideSticker'; st.position.set(0, my0 - mh / 2 + 0.0185, 0.0187); st.userData.noPick = true; slider.add(st); }      // one in either lower corner (3093), in front of the glass: mirrors.js puts its picture 2 mm before the pane, and the sticker had been behind it
  const doorZ = K.bathZ + 0.0195;
  const closedX = B.door[1] - 0.003 - dW / 2, openX = K.xR + 0.020 + dW / 2;   // slides REARWARD to open, parks over the bath wall clear of the entry frame
  const doorY = doorBot + dH / 2;
  { const x0 = K.xR + 0.012, x1 = B.door[1] + 0.036, vg = hangValance(root, valance(x1 - x0, { depth: 0.056, hEnd: 0.126, hMid: 0.063, flat: 0.020, straight: true, drop: 0.155, back: 0.040, roll: 0.0115, buttons: [[-1.503 - (x0 + x1) / 2, -0.020], [x0 + 0.030 - (x0 + x1) / 2, -0.020]] }), [(x0 + x1) / 2, K.ceil(0, K.bathZ) + 0.005, K.bathZ + 0.0005], 0, 'bathDoorValance', mat('valanceLeather')); vg.userData.static = true; }      // from the rear wall to the door's post, only as deep as the spice cabinet beside it, 6 cm high in the middle and 12.5 at the ends; a thick roll in the board's own leather, a straight board behind it, covered buttons at its upper edge: two are on a photo (3067, 3093, measured in both within 5 mm)
  const slide = new Actuator({
    duration: 0.9, ease: ease.inOutCubic,
    apply: (t) => { slider.position.set(closedX + (openX - closedX) * t, doorY, doorZ); turn.rotation.z = Math.min(1, t * 9) * 1.35; },
    onStart: () => playSfx('drawer', slider, { zone: 'camper', volume: 0.5 }),
    onArrive: (t) => playSfx(t ? 'click' : 'latch', slider, { zone: 'camper', volume: 0.5 }),
  });
  { const kp = new THREE.Mesh(mergeAt([[boxGeo(0.0145, 0.040, 0.0018, { r: 0.0007 }), [0, 0, 0.0009]], [boxGeo(0.0030, 0.016, 0.0130, { r: 0.0010 }), [-0.0045, 0.012, 0.0070]], [new THREE.SphereGeometry(0.0026, 12, 8).scale(1, 1, 0.5), [0.0015, -0.012, 0.0019]]]), nickel); kp.name = 'bathKeeper'; kp.position.set(closedX + dW / 2 + 0.0090, doorY + latchY, zF - 0.0038); kp.userData.static = true; root.add(kp); }
  root.userData.bathDoor = slide;      // shut: nothing in here is drawn for an eye in the cabin (core/detailcull.js)
  slider.userData.entry = registerInteractable([leaf, mirror, lp, knob], { id: 'bath.door', label: 'Bathroom sliding door', group: G, action: () => slide.toggle(), state: () => (slide.target > 0.5 ? 'Open' : 'Closed'), verb: () => (slide.target > 0.5 ? 'Slide closed' : 'Slide open') });
  solid(app, [B.door[0], K.F, B.z1], [B.door[1], B.doorTop, K.bathZ], { enabled: () => slide.value < 0.4 });

  // ---------------------------------------------------------------- tall spice pantry forward of the bath door (3072, 3094)
  const pr = makeRun(root, '+z', zP);
  const [px0, px1] = B.pantry, pDepth = Math.abs(BZ - zP) - 0.005, pTop = B.doorTop;
  // plain face to the floor; proud two-panel overlay door from 0.25 m up, the opening's sill just above that (3094, 3072)
  const po = [px0 + 0.041, px1 - 0.033, K.F + 0.27, pTop - 0.018];
  hollowBox(pr, po[0] - 0.010, po[1] + 0.010, po[2] - 0.010, po[3] + 0.010, pDepth, { mat: wp });
  faceFrame(pr, px0, px1 + 0.0010, K.F + 0.006, K.ceil(0, zP) + 0.005, [po]).name = 'spicePantryFace';
  slab(root, [px1 - 0.004, K.F + 0.006, zP - 0.0125], [px1 + 0.0042, K.ceil(0, zP) + 0.004, zP + 0.0006], wood(), { grain: 'y', r: 0.002 }).name = 'clockWallEdge';      // a dark strip of solid oak, 1.2 cm wide, covers the paper's edge toward the aisle, from the ceiling down (3065, 3066)
  slab(root, [K.bathX1 - 0.001, 2.040, -1.1762], [K.bathX1 + 0.0032, 2.930, -1.1645], lmat('jointBead'), { r: 0.0012, cast: false }).name = 'clockWallBead';      // and a slim white bead the outer corner, up to the cabinet (3065, 3077)
  ceilWall(root, [px0, K.F + 0.006, BZ], [px0 + 0.016, zP - 0.0195], ply()).name = 'spicePantrySide';      // its top follows the ceiling, or its back corner comes through the roof
  // step 1: the door swings ~100° clear; step 2: the wire rack behind it glides straight out (user, 3072)
  let rack; const pw = po[1] - po[0] + 0.026, ph = pTop - po[2] + 0.018, pMid = 2.17 - (pTop + po[2] - 0.018) / 2;
  const spDoor = hingedDoor({ run: pr, x0: po[0] - 0.013, x1: po[1] + 0.013, y0: po[2] - 0.018, y1: pTop, hinge: 'left', rail: 0.048, mid: pMid, maxAngle: THREE.MathUtils.degToRad(100), id: 'bath.spicePantry', label: 'Spice cabinet door (by the bath)', group: 'Kitchen', pull: { len: 0.128, vertical: true, x: pw - 0.024, y: pMid }, enabled: () => (rack && (rack.act.target > 0.5 || rack.act.value > 0.02) ? 'Push the spice rack back in first' : true) });
  { const h = pTop - po[2] + 0.018, m = (pTop + po[2] - 0.018) / 2, d = h / 2 - Math.min(0.085, h * 0.22); for (const y of [m - d, m + d]) slab(pr, [po[0] - 0.0098, y - 0.017, -0.0680], [po[0] + 0.0002, y + 0.017, -0.0188], ply(), { grain: 'y', cast: false }).name = 'spiceHingeBlock'; }      // the box is a centimetre wider than the opening: the hinges' plates sit on blocks (until now they touched nothing but the rack's post)
  rack = buildSpiceRack(ctx, { run: pr, x0: po[0] + 0.0105, x1: po[1] - 0.006, zf: -0.030, depth: 0.352, y: [0.165, 0.470, 0.870].map((k) => po[2] + k), yFloor: po[2] + 0.0003, yTop: po[3] - 0.006, yLid: po[3] + 0.0096, doorOpen: () => spDoor.act.target > 0.5 && spDoor.act.value > 0.9 });

  // ---------------------------------------------------------------- toilet on the platform's rear leg, facing forward (3073, 3074)
  buildToilet(ctx, { x: -1.642, z: -0.505, floorY: M.ledge });
  solid(app, [M.xL, M.ledge, -0.70], [-1.37, M.ledge + 0.47, -0.35]);

  // ---------------------------------------------------------------- faucet (its hose feeds the hand shower) and water
  const fau = fx.faucet.group, SK = M.sink, sinkBot = M.counter - 0.108;
  const sinkSt = { on: false, hot: 0.5, flow: new Smoother(0, 9) };
  const sinkStream = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0048, 1, 10, 1, true), mat('waterBlue')); sinkStream.userData.noPick = true; sinkStream.visible = false; sinkStream.scale.y = 0.01; sinkStream.position.set(SK.x, M.counter, SK.z); root.add(sinkStream);
  const sinkSnd = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 2100, Q: 0.7 }], gain: 0.4, object: fau, zone: 'camper', refDistance: 0.5 });
  registerInteractable([fx.faucet.body, ...fx.faucet.knobs.flatMap((k) => k.children)], {
    id: 'bath.sinkFaucet', label: 'Bathroom faucet', group: G,
    action: () => { sinkSt.on = !sinkSt.on; if (sinkSt.on) sh.on = false; playSfx('click', fau, { zone: 'camper', volume: 0.4 }); if (!sinkSt.on) stopWater('bath.sink'); },
    state: () => (!sinkSt.on ? 'Off' : sinkSt.flow.value < 0.05 ? 'On — no water' : `Running ${Math.round(waterTempF(sinkSt.hot))}°F`),
    verb: () => (sinkSt.on ? 'Turn off' : 'Turn on'),
    extra: [{ label: 'Hot', action: () => { sinkSt.on = true; sinkSt.hot = 1; } }, { label: 'Cold', action: () => { sinkSt.on = true; sinkSt.hot = 0; } }],
  });
  const NP = 160;
  const drops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0025, 0.035, 0.0025), new THREE.MeshPhysicalMaterial({ color: 0xe8f4fb, roughness: 0.02, transparent: true, opacity: 0.55, depthWrite: false }), NP);
  drops.frustumCulled = false; drops.userData.noPick = true; drops.userData.qaIgnore = true; root.add(drops);
  { const z0 = new THREE.Matrix4().compose(fx.shower.face, new THREE.Quaternion(), new THREE.Vector3(0, 0, 0)); for (let i = 0; i < NP; i++) drops.setMatrixAt(i, z0); drops.instanceMatrix.needsUpdate = true; drops.computeBoundingBox?.(); drops.computeBoundingSphere?.(); }
  const Pp = Array.from({ length: NP }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), alive: false }));
  const steamMat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const steam = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(steamMat.clone()); s.userData.noPick = true; root.add(s); s.position.set(-1.19, M.ledge + 0.2, -0.6); return { s, life: Math.random() }; });
  const showerSnd = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 2600, Q: 0.5 }, { type: 'lowshelf', frequency: 300, gain: 6 }], gain: 0.6, object: drain, zone: 'camper', refDistance: 0.8 });
  const sh = { on: false, hot: 0.65, flow: new Smoother(0, 6), warned: false };
  registerInteractable(fx.shower.targets, {
    id: 'bath.shower', label: 'Shower (faucet diverter → hand shower)', group: G,
    action: () => { sh.on = !sh.on; sh.warned = false; if (sh.on) { sinkSt.on = false; stopWater('bath.sink'); } playSfx('click', fau, { zone: 'camper', volume: 0.5 }); if (!sh.on) stopWater('bath.shower'); },
    state: () => (!sh.on ? 'Off' : sh.flow.value < 0.05 ? 'On — no water' : `Running ${Math.round(waterTempF(sh.hot))}°F`),
    verb: () => (sh.on ? 'Turn off' : 'Turn on'),
    extra: [{ label: 'Hot', action: () => { sh.on = true; sh.hot = 0.9; } }, { label: 'Warm', action: () => { sh.on = true; sh.hot = 0.6; } }, { label: 'Cold', action: () => { sh.on = true; sh.hot = 0; } }],
  });

  // ---------------------------------------------------------------- per-frame water
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), up = new THREE.Vector3(0, 1, 0);
  const headPos = fx.shower.face, spoutPos = fx.faucet.tip, tmp = new THREE.Vector3(), knobTurn = fx.faucet.knobs.map(() => new Smoother(0, 10));
  let wasWet = false;
  app.onUpdate((dt) => {
    let a = 0;
    if (sinkSt.on) a = requestWater('bath.sink', 1.0, { hotFrac: sinkSt.hot, drain: 'grey' });
    sinkSt.flow.target = a; sinkSt.flow.tick(dt);
    sinkStream.visible = sinkSt.flow.value > 0.03;
    if (sinkStream.visible) { const top = spoutPos.y; sinkStream.position.set(spoutPos.x, (top + sinkBot) / 2, spoutPos.z); sinkStream.scale.set(sinkSt.flow.value, top - sinkBot, sinkSt.flow.value); }
    sinkSnd.setLevel(sinkSt.flow.value);
    // left knob hot, right knob cold: each turns with its share of the mix
    const mix = sinkSt.on ? sinkSt.hot : sh.on ? sh.hot : null;
    fx.faucet.knobs.forEach((k, i) => { knobTurn[i].target = mix == null ? 0 : i ? 1 - mix : mix; k.rotation.y = -knobTurn[i].tick(dt) * 2.4; });
    let av = 0;
    if (sh.on) { av = requestWater('bath.shower', 2.0, { hotFrac: sh.hot, drain: 'grey' }); if (!av && !sh.warned) { sh.warned = true; flash(sys.fresh <= 0.05 ? 'Fresh tank is empty' : 'No water pressure — turn on the water pump'); } }
    sh.flow.target = av; sh.flow.tick(dt);
    const f = sh.flow.value;
    const wet = f > 0.1 || Pp.some((d) => d.alive), spray = wet || wasWet; wasWet = wet;      // shut and dry: nothing is written, the picture may rest (still.js)
    if (spray) for (let i = 0; i < NP; i++) {
      const d = Pp[i];
      if (!d.alive && f > 0.1 && Math.random() < f * 0.5) {
        d.alive = true; d.p.copy(headPos);
        const angl = Math.random() * Math.PI * 2, spread = Math.random() * 0.35;
        const sp = 1.15 + Math.random() * 0.35, D = fx.shower.dir; d.v.set(D.x * sp + Math.cos(angl) * spread, D.y * sp + Math.sin(angl) * spread * 0.6, D.z * sp * 0.7 + Math.sin(angl + 1) * spread);
      }
      if (d.alive) {
        d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt);
        if (d.p.y < (d.p.x < M.panX0 || d.p.z < M.panZ0 ? M.ledge : M.pan) + 0.01 || d.p.x < M.xL + 0.06 || d.p.z > M.zD - 0.02) d.alive = false;
        q.setFromUnitVectors(up, tmp.copy(d.v).normalize()); m4.compose(d.p, q, s1);
      } else m4.compose(zero, q.identity(), zero);
      drops.setMatrixAt(i, m4);
    }
    if (spray) drops.instanceMatrix.needsUpdate = true;
    const hot = waterTempF(sh.hot) > 100 && f > 0.2;
    for (const s of steam) {
      if (!hot && !s.s.material.opacity) continue;      // nothing to be seen: it stands still (still.js)
      s.life += dt * 0.25;
      if (s.life > 1) { s.life = 0; s.s.position.set(-1.24 + (Math.random() - 0.5) * 0.5, M.ledge + 0.2, -0.65 + (Math.random() - 0.5) * 0.4); }
      s.s.position.y = Math.min(M.ceil - 0.20, s.s.position.y + dt * 0.18);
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
