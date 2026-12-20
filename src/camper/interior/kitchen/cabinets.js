// Passenger-side casework, rebuilt to the photo inventory (3068–3072, 3091,
// 3092, 3096, 3108, 3122, 5576, 6178, 6518), rear → front:
//  1. rear-corner unit: double-door wardrobe (rod + shelf) over a flat control
//     panel (controls live in panels.js) with a small cubby near the floor
//  2. pantry column: one upper door (hinged on its rear edge, 2 shelves) over 3 drawers
//  3. tall black-glass fridge (fridge.js) with one drawer below
//  4. range + drawer below (range.js)
//  5. base: WH switch strip · tip-out over double doors (under sink) · drawer over door
//  6. uppers: exactly three lift-ups from the bed bulkhead to the end of the
//     range — microwave (fwd) · storage (mid) · small over the Furrion hood (rear)
//  7. bulkhead at the bed with the TV plate (tv.js)
// Nothing below the wing floor may poke outside the basement walls (|z| ≤ 0.582
// + wall thickness), so carcasses are split: shallow below CAMPER.wingFloorY.
import * as THREE from 'three';
import { mat, matTiled } from '../../../core/materials.js';
import { K, lmat, wood, makeRun, faceFrame, hollowBox, hingedDoor, liftDoor, tipDoor, drawer, slab, solid, meshBox, boxGeo } from '../kit.js';
import { OPENINGS } from '../../../layout.js';

const L = (a, b) => [-b, -a];               // world x range → kitchen run local x range
export const LOW_DEPTH = K.basement - K.KF - 0.004;   // max carcass depth below the wing floor (stays inside the basement wall)

export const KITCHEN = {
  ctlX: [K.xR, -1.788],
  pantryX: [-1.788, -1.432],                // ~14"
  fridgeX: [-1.432, -0.872],                // 22" body
  rangeX: [-0.872, -0.339],                 // Furrion 21"
  fillerX: [-0.339, -0.220],
  sinkSecX: [-0.220, 0.270],
  sinkX: [-0.180, 0.230],                   // bowl cutout; faucet sits at the window's forward edge (3096)
  sinkZ: [0.640, 1.010],
  stileX: [0.270, 0.360],
  fwdX: [0.360, K.bulkX],
  ctlTopY: K.F + 1.02,                      // ~40" control panel
  cubby: { x: [-1.985, -1.800], y: [K.W + 0.01, K.W + 0.26] },
  uppers: { U3: [-0.872, -0.339], U2: [-0.339, 0.300], U1: [0.300, K.bulkX] },
};

/** Carcass that stays inside the basement below the wing floor. */
function carcass(run, x0, x1, y0, y1, depth, shelves = [], opts = {}) {
  if (y0 < K.W) hollowBox(run, x0, x1, y0, Math.min(y1, K.W), LOW_DEPTH, opts);
  if (y1 > K.W) hollowBox(run, x0, x1, Math.max(y0, K.W), y1, depth, { shelves, ...opts });
}
const lowDepth = (y1) => (y1 <= K.W + 0.02 ? LOW_DEPTH - 0.012 : null);

export function buildKitchenCabinets(ctx) {
  const { app, root } = ctx;
  const G = 'Kitchen';
  const yKick = K.F + 0.035;
  const yUnder = K.CT - 0.032;
  const depth = K.zR - K.KF - 0.02;

  // ================================================================== base run (range → bulkhead)
  const base = makeRun(root, '-z', K.KF);
  const [bx0, bx1] = L(KITCHEN.rangeX[1], K.bulkX);
  const [sx0, sx1] = L(KITCHEN.sinkSecX[0] + 0.02, KITCHEN.sinkSecX[1] - 0.02);
  const [fx0, fx1] = L(KITCHEN.fwdX[0] + 0.02, KITCHEN.fwdX[1] - 0.025);
  const drawerY = [yUnder - 0.125, yUnder - 0.02];
  const doorY = [yKick + 0.03, drawerY[0] - 0.03];
  faceFrame(base, bx0, bx1, yKick, yUnder, [
    [sx0, sx1, drawerY[0], drawerY[1]], [sx0, sx1, doorY[0], doorY[1]],
    [fx0, fx1, drawerY[0], drawerY[1]],
  ]);   // forward column: drawer only, fixed panel below (docs/CABINETS.md)
  carcass(base, sx0, sx1, doorY[0], drawerY[1], depth);
  carcass(base, fx0, fx1, drawerY[0], drawerY[1], depth);
  // under-sink plumbing: trap + red/blue PEX (above the wing floor)
  const trap = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 8, 16, Math.PI), lmat('black'));
  trap.position.set((sx0 + sx1) / 2, doorY[1] - 0.15, -0.3); trap.rotation.y = Math.PI / 2; base.add(trap);
  for (const [dx, c] of [[-0.06, 0xc0392b], [0.06, 0x2e6fb5]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 8), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
    p.position.set((sx0 + sx1) / 2 + dx, K.W + 0.2, -0.5); base.add(p);
  }
  drawer({ run: base, x0: sx0 - 0.012, x1: sx1 + 0.012, y0: drawerY[0] - 0.012, y1: drawerY[1] + 0.012, depth: 0.2, id: 'kitchen.sinkDrawer', label: 'Sink base drawer', group: G });  // shallow: sink bowl behind it
  const sw = (sx1 - sx0) / 2, dh = doorY[1] - doorY[0];
  hingedDoor({ run: base, x0: sx0 - 0.012, x1: sx0 + sw - 0.002, y0: doorY[0] - 0.012, y1: doorY[1] + 0.012, hinge: 'left', id: 'kitchen.sinkDoorL', label: 'Under-sink door (left)', group: G, pull: { len: 0.096, vertical: true, y: dh / 2 - 0.07 } });
  hingedDoor({ run: base, x0: sx0 + sw + 0.002, x1: sx1 + 0.012, y0: doorY[0] - 0.012, y1: doorY[1] + 0.012, hinge: 'right', id: 'kitchen.sinkDoorR', label: 'Under-sink door (right)', group: G, pull: { len: 0.096, vertical: true, y: dh / 2 - 0.07 } });
  drawer({ run: base, x0: fx0 - 0.012, x1: fx1 + 0.012, y0: drawerY[0] - 0.012, y1: drawerY[1] + 0.012, depth: 0.5, id: 'kitchen.drawerFwd', label: 'Forward drawer', group: G, contents: utensils });
  slab(base, [bx0, K.F, -0.035], [bx1, yKick, -0.02], lmat('blackMatte'), { cast: false });

  // range bay: frame + drawer below the oven (shallow — below the wing floor)
  const [rx0, rx1] = L(...KITCHEN.rangeX);
  const rangeBottom = K.F + 0.31;
  faceFrame(base, rx0, rx1, yKick, rangeBottom, [[rx0 + 0.02, rx1 - 0.02, yKick + 0.02, rangeBottom - 0.015]]);
  carcass(base, rx0 + 0.02, rx1 - 0.02, yKick + 0.02, rangeBottom - 0.015, 0.5);
  slab(base, [rx0, K.F, -0.035], [rx1, yKick, -0.02], lmat('blackMatte'), { cast: false });
  drawer({ run: base, x0: rx0 + 0.008, x1: rx1 - 0.008, y0: yKick + 0.008, y1: rangeBottom - 0.003, depth: LOW_DEPTH - 0.012, travel: LOW_DEPTH - 0.02, id: 'kitchen.drawerOven', label: 'Drawer under oven', group: G });
  // (the filler between range and sink is part of the base face frame, which starts at the range)

  // ================================================================== tall column: rear unit · pantry · fridge
  const col = makeRun(root, '-z', K.KF);
  const [cx0, cx1] = L(K.xR, KITCHEN.fridgeX[1]);
  const colTop = K.upperTop;
  const [fbx0, fbx1] = L(...KITCHEN.fridgeX);
  const [px0, px1] = L(...KITCHEN.pantryX);
  const [qx0, qx1] = L(...KITCHEN.ctlX);
  const [cb0, cb1] = L(...KITCHEN.cubby.x);
  const fridgeY = [K.W + 0.035, 3.14];
  const fDrawerY = [yKick + 0.02, K.W + 0.015];
  const pDrawers = [[yKick + 0.02, K.W - 0.01], [K.W + 0.01, K.F + 0.52], [K.F + 0.54, K.F + 0.77]];
  const pUpperY = [K.F + 0.80, colTop - 0.02];
  const wardY = [KITCHEN.ctlTopY + 0.03, colTop - 0.02];
  faceFrame(col, cx0, cx1, yKick, colTop, [
    [fbx0 + 0.006, fbx1 - 0.006, fridgeY[0] - 0.004, colTop - 0.02],
    [fbx0 + 0.02, fbx1 - 0.02, fDrawerY[0], fDrawerY[1]],
    [px0 + 0.015, px1 - 0.015, pUpperY[0], pUpperY[1]],
    ...pDrawers.map(([a, b]) => [px0 + 0.015, px1 - 0.015, a, b]),
    [qx0 + 0.015, qx1 - 0.02, wardY[0], wardY[1]],
    [cb0, cb1, KITCHEN.cubby.y[0], KITCHEN.cubby.y[1]],
  ]);
  slab(col, [cx0, K.F, -0.035], [cx1, yKick, -0.02], lmat('blackMatte'), { cast: false });
  // black trim above the fridge so the black glass reads floor-to-ceiling (3108)
  slab(col, [fbx0 + 0.008, fridgeY[1] + 0.004, -0.02], [fbx1 - 0.008, colTop - 0.02, 0.004], lmat('black'));
  carcass(col, fbx0 + 0.02, fbx1 - 0.02, fDrawerY[0], fDrawerY[1], depth);
  carcass(col, px0 + 0.015, px1 - 0.015, pUpperY[0], pUpperY[1], depth, [pUpperY[0] + 0.38, pUpperY[0] + 0.75]);
  pDrawers.forEach(([a, b]) => carcass(col, px0 + 0.015, px1 - 0.015, a, b, depth));
  carcass(col, qx0 + 0.015, qx1 - 0.02, wardY[0], wardY[1], depth, [wardY[1] - 0.25]);
  carcass(col, cb0, cb1, K.W + 0.004, KITCHEN.cubby.y[1], 0.22, [], { mat: lmat('birch') });
  pantryGoods(col, px0 + 0.015, px1 - 0.015, pUpperY[0], depth);
  wardrobeStuff(col, qx0 + 0.015, qx1 - 0.02, wardY[0], wardY[1], depth);

  drawer({ run: col, x0: fbx0 + 0.008, x1: fbx1 - 0.008, y0: fDrawerY[0] - 0.012, y1: fDrawerY[1] + 0.012, depth: LOW_DEPTH - 0.012, travel: LOW_DEPTH - 0.02, id: 'kitchen.drawerFridge', label: 'Drawer under fridge', group: G });
  // pantry: upper door hinged on its rear edge (viewer's right) + 3 Baltic-birch drawers
  hingedDoor({ run: col, x0: px0 + 0.004, x1: px1 - 0.004, y0: pUpperY[0] - 0.01, y1: pUpperY[1] + 0.012, hinge: 'right', id: 'entry.pantryUpper', label: 'Pantry door', group: 'Entry', pull: { len: 0.16, vertical: true, x: -(px1 - px0 - 0.05), y: -(pUpperY[1] - pUpperY[0]) / 2 + 0.2 } });
  pDrawers.forEach(([a, b], i) => {
    const low = b <= K.W + 0.01;
    drawer({ run: col, x0: px0 + 0.004, x1: px1 - 0.004, y0: a - 0.01, y1: b + 0.01, depth: low ? LOW_DEPTH - 0.012 : 0.5, travel: low ? LOW_DEPTH - 0.02 : undefined, id: `entry.pantryDrawer${i + 1}`, label: `Pantry drawer ${['(bottom)', '(middle)', '(top)'][i]}`, group: 'Entry', pull: { len: 0.128 } });
  });
  // wardrobe: double doors meeting in the middle, long vertical bar pulls at the seam (3068, 3071)
  const cw = (qx1 - qx0) / 2;
  const wh = wardY[1] - wardY[0];
  hingedDoor({ run: col, x0: qx0 + 0.006, x1: qx0 + cw - 0.002, y0: wardY[0] - 0.012, y1: wardY[1] + 0.012, hinge: 'left', id: 'entry.wardrobeL', label: 'Wardrobe door (left)', group: 'Entry', pull: { len: 0.3, vertical: true, x: cw - 0.035, y: -wh / 2 + 0.3 } });
  hingedDoor({ run: col, x0: qx0 + cw + 0.002, x1: qx1 - 0.004, y0: wardY[0] - 0.012, y1: wardY[1] + 0.012, hinge: 'right', id: 'entry.wardrobeR', label: 'Wardrobe door (right)', group: 'Entry', pull: { len: 0.3, vertical: true, x: -(cw - 0.035), y: -wh / 2 + 0.3 } });
  hingedDoor({ run: col, x0: cb0 - 0.012, x1: cb1 + 0.012, y0: KITCHEN.cubby.y[0] - 0.012, y1: KITCHEN.cubby.y[1] + 0.012, hinge: 'left', id: 'entry.cubby', label: 'Remote cubby door', group: 'Entry', pull: { len: 0.096, vertical: true } });
  ctx.cubby = { run: col, x: [cb0, cb1], y: KITCHEN.cubby.y };

  // ================================================================== uppers: exactly 3 lift-ups (3091)
  const up = makeRun(root, '-z', K.UF);
  const U = KITCHEN.uppers;
  const [ux0, ux1] = L(U.U3[0], U.U1[1]);
  const uDepth = K.zR - K.UF - 0.01;
  const hoodTop = K.upperBot + 0.095;
  ctx.hoodTop = hoodTop;
  const u1 = L(U.U1[0] + 0.005, U.U1[1] - 0.01), u2 = L(U.U2[0] + 0.005, U.U2[1] - 0.005), u3 = L(U.U3[0] + 0.01, U.U3[1] - 0.005);
  faceFrame(up, ux0, ux1, K.upperBot, K.upperTop, [
    [u1[0] + 0.012, u1[1] - 0.012, K.upperBot + 0.02, K.upperTop - 0.02],
    [u2[0] + 0.012, u2[1] - 0.012, K.upperBot + 0.02, K.upperTop - 0.02],
    [u3[0] + 0.012, u3[1] - 0.012, hoodTop + 0.02, K.upperTop - 0.02],
  ]);
  hollowBox(up, u1[0] + 0.012, u1[1] - 0.012, K.upperBot + 0.02, K.upperTop - 0.02, uDepth);
  hollowBox(up, u2[0] + 0.012, u2[1] - 0.012, K.upperBot + 0.02, K.upperTop - 0.02, uDepth);
  hollowBox(up, u3[0] + 0.012, u3[1] - 0.012, hoodTop + 0.02, K.upperTop - 0.02, uDepth);
  storage(up, u2[0] + 0.012, u2[1] - 0.012, K.upperBot + 0.02, uDepth);
  snacks(up, u3[0] + 0.012, u3[1] - 0.012, hoodTop + 0.02, uDepth);
  ctx.microwaveBay = { run: up, x: [u1[0] + 0.012, u1[1] - 0.012], y0: K.upperBot + 0.02, depth: uDepth };
  slab(up, [u2[0] - 0.005, K.upperBot - 0.012, -uDepth + 0.003], [ux1, K.upperBot, 0], wood());
  slab(up, [ux0, hoodTop - 0.012, -uDepth + 0.003], [u2[0] - 0.005, hoodTop, 0], wood());
  liftDoor({ run: up, x0: u1[0], x1: u1[1], y0: K.upperBot, y1: K.upperTop, id: 'kitchen.upperMicrowave', label: 'Microwave cabinet (forward upper)', group: G, pull: { len: 0.128, fromBottom: 0.035 } });
  liftDoor({ run: up, x0: u2[0], x1: u2[1], y0: K.upperBot, y1: K.upperTop, id: 'kitchen.upperMid', label: 'Upper cabinet (middle)', group: G });
  liftDoor({ run: up, x0: u3[0], x1: u3[1], y0: hoodTop, y1: K.upperTop, id: 'kitchen.upperHood', label: 'Upper cabinet (over hood)', group: G });
  // end panels: upper at the bulkhead, upper at the fridge column
  slab(root, [U.U3[0] - 0.012, K.upperBot, K.UF], [U.U3[0], K.upperTop, K.zR], wood(), { grain: 'y' });

  // ================================================================== bulkhead at the bed + base end panel
  slab(root, [K.bulkX, K.F, K.KF], [K.bedEdgeX - 0.019, K.W, K.basement - 0.002], wood(), { grain: 'y' });   // stops at the bed's fill panel
  slab(root, [K.bulkX, K.W, K.KF], [K.bedEdgeX - 0.019, K.CT - 0.03, K.zR], wood(), { grain: 'y' });
  // the rear-facing wall right of the bed opening is wallpaper, counter to ceiling (3085): the radio,
  // outlet and USB station hang on it; it also closes the forward end of the microwave upper
  ctx.tvBulkhead = slab(root, [K.bulkX, K.CT - 0.02, K.bedOpenZ[1] + 0.05], [K.bedEdgeX, K.CEIL - 0.003, K.zR - 0.003], matTiled('wallpaper', 1, 1), { tile: 0.9 });
  ctx.tvBulkhead.name = 'radioBulkhead';
  ctx.radioMount = { z: 0.95, y: K.CT + 0.255 };

  buildCounter(root);
  // mosaic backsplash behind the range, rear of the window (3091, 2817)
  const ms = mat('mosaic').clone();
  for (const k of ['map', 'normalMap', 'roughnessMap']) { ms[k] = ms[k].clone(); ms[k].repeat.set(0.45, 1.2); ms[k].needsUpdate = true; }
  const bsW = OPENINGS.windows.kitchen.x[0] - KITCHEN.rangeX[0] - 0.02;
  const bs = new THREE.Mesh(new THREE.PlaneGeometry(bsW, 0.2), ms);
  bs.rotation.y = Math.PI; bs.position.set(KITCHEN.rangeX[0] + bsW / 2, K.CT + 0.1, K.zR - 0.004); bs.receiveShadow = true;
  root.add(bs);
  paperTowel(root);

  solid(app, [KITCHEN.rangeX[0], K.F, K.KF - 0.03], [K.bedEdgeX, K.CT, K.zR]);
  solid(app, [K.xR, K.F, K.KF - 0.02], [KITCHEN.rangeX[0], K.upperTop, K.zR]);
  return { base, col, up };
}

// -------------------------------------------------------------------- counter
function buildCounter(root) {
  const front = K.KF - 0.028, back = K.zR;
  const x0 = KITCHEN.rangeX[1], x1 = K.bulkX;
  const s = new THREE.Shape();
  s.moveTo(x0, -front); s.lineTo(x1, -front); s.lineTo(x1, -back); s.lineTo(x0, -back); s.lineTo(x0, -front);
  const [sx0, sx1] = KITCHEN.sinkX, [sz0, sz1] = KITCHEN.sinkZ;
  const hole = new THREE.Path(), r = 0.03;
  hole.moveTo(sx0 + r, -sz0); hole.lineTo(sx1 - r, -sz0); hole.quadraticCurveTo(sx1, -sz0, sx1, -sz0 - r);
  hole.lineTo(sx1, -sz1 + r); hole.quadraticCurveTo(sx1, -sz1, sx1 - r, -sz1); hole.lineTo(sx0 + r, -sz1);
  hole.quadraticCurveTo(sx0, -sz1, sx0, -sz1 + r); hole.lineTo(sx0, -sz0 - r); hole.quadraticCurveTo(sx0, -sz0, sx0 + r, -sz0);
  s.holes.push(hole);
  const th = 0.03;
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, K.CT - th, 0); g.computeVertexNormals();
  const pos = g.attributes.position, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / 0.9; uv[i * 2 + 1] = pos.getZ(i) / 0.9; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const counter = new THREE.Mesh(g, mat('counterMontanaDusk'));
  counter.castShadow = true; counter.receiveShadow = true;
  root.add(counter);
  slab(root, [KITCHEN.rangeX[0] + 0.001, K.CT - th, K.KF + 0.497], [KITCHEN.rangeX[1], K.CT + 0.002, K.zR - 0.003], mat('counterMontanaDusk'), { tile: 0.9 }).name = 'counterBehindRange';   // counter wraps behind the drop-in range (3098)
  slab(root, [x0, K.CT - 0.04, front - 0.012], [x1, K.CT + 0.001, front], wood(), { grain: 'x' });
  slab(root, [OPENINGS.windows.kitchen.x[1] + 0.02, K.CT, K.zR - 0.012], [x1, K.CT + 0.018, K.zR], mat('counterMontanaDusk'));
}

// -------------------------------------------------------------------- props
function utensils(g, w, h, d) {
  g.add(meshBox(w * 0.9, 0.04, d * 0.8, new THREE.MeshStandardMaterial({ color: 0x2e2e2e, roughness: 0.6 }), [0, 0.02, 0]));
  const steel = mat('stainless');
  for (let i = 0; i < 9; i++) g.add(meshBox(0.012, 0.004, 0.17 + (i % 3) * 0.02, steel, [-w * 0.36 + i * 0.045, 0.045, (i % 2) * 0.05], { cast: false }));
}
function pantryGoods(run, x0, x1, y0, depth) {
  const shelves = [y0 + 0.012, y0 + 0.38 + 0.006, y0 + 0.75 + 0.006];
  const items = [[0.07, 0.24, 0.17, 0xd8b14a], [0.06, 0.2, 0.14, 0xb5452f], [0.09, 0.28, 0.06, 0x3a6d9a], [0.05, 0.18, 0.05, 0x6c3a2f], [0.08, 0.12, 0.12, 0xe8e0cc]];
  const mats = items.map((it) => new THREE.MeshStandardMaterial({ color: it[3], roughness: 0.7 }));
  let k = 0;
  for (const sy of shelves) {
    let x = x0 + 0.03;
    while (x < x1 - 0.09) {
      const idx = k++ % items.length;
      const [w, h, d] = items[idx];
      const b = new THREE.Mesh(boxGeo(w, h, d), mats[idx]);
      b.position.set(x + w / 2, sy + h / 2, -depth + d / 2 + 0.05 + (k % 3) * 0.03); run.add(b);
      x += w + 0.012;
    }
  }
}
function storage(run, x0, x1, y0, depth) {
  run.add(meshBox(0.26, 0.14, 0.24, new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.5 }), [x1 - 0.17, y0 + 0.07, -depth / 2]));
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 14), new THREE.MeshStandardMaterial({ color: 0xb53a2f, roughness: 0.4 }));
  c.position.set(x0 + 0.12, y0 + 0.1, -depth / 2); run.add(c);
}
function snacks(run, x0, x1, y0, depth) {
  [[0.16, 0.1, 0.06, 0x2f5fa5], [0.12, 0.14, 0.05, 0xe0b33a], [0.1, 0.08, 0.08, 0xd8d2c4]].forEach(([w, h, d, c], i) => run.add(meshBox(w, h, d, new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }), [x0 + 0.1 + i * 0.16, y0 + h / 2, -depth / 2])));
}
function wardrobeStuff(run, x0, x1, y0, y1, depth) {
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, x1 - x0 - 0.02, 10), mat('satinNickel'));
  rod.rotation.z = Math.PI / 2; rod.position.set((x0 + x1) / 2, y1 - 0.31, -depth / 2); run.add(rod);
  run.add(meshBox(0.17, 0.12, 0.26, new THREE.MeshStandardMaterial({ color: 0x1d1e20, roughness: 0.6 }), [x0 + 0.1, y0 + 0.07, -depth / 2]));
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 20), new THREE.MeshStandardMaterial({ color: 0xe0601a, roughness: 0.6 }));
  cord.rotation.x = Math.PI / 2; cord.position.set(x1 - 0.08, y0 + 0.02, -depth / 2); run.add(cord);
  const cols = [0x3b4a5c, 0x7a3b2e, 0x2f2f33];
  cols.forEach((c, i) => run.add(meshBox(0.03, 0.5, 0.28, new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }), [x0 + 0.06 + i * 0.07, y1 - 0.58, -depth / 2])));
}
function paperTowel(root) {
  const g = new THREE.Group();
  const x0 = 0.12, x1 = 0.42, y = K.upperBot - 0.095, z = K.zR - 0.06;
  for (const x of [x0, x1]) g.add(meshBox(0.03, 0.09, 0.07, wood(), [x, y, K.zR - 0.035], { grain: 'y' }));
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, x1 - x0, 10), mat('satinNickel'));
  rod.rotation.z = Math.PI / 2; rod.position.set((x0 + x1) / 2, y, z); g.add(rod);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.27, 28), new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.95 }));
  roll.rotation.z = Math.PI / 2; roll.position.set((x0 + x1) / 2, y, z); roll.castShadow = true;
  g.add(roll);
  root.add(g);
}
