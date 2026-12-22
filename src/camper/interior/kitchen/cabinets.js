// Passenger-side casework, rebuilt to the photo inventory (3068–3072, 3091,
// 3092, 3096, 3108, 3122, 5576, 6178, 6518), rear → front:
//  1. rear-corner unit: double-door wardrobe (rod + shelf) over a flat control
//     panel (controls live in panels.js) with a small cubby near the floor
//  2. pantry column: one upper door (hinged on its rear edge, 2 shelves) over 3 drawers
//  3. tall black-glass fridge (fridge.js) with one drawer below
//  4. range + drawer below (range.js)
//  5. base: tilt-out sponge tray over double doors (under sink), WH switches beside it · wide forward drawer, fixed panel below
//  6. uppers: exactly three lift-ups from the bed bulkhead to the end of the
//     range — microwave (fwd) · storage (mid) · small over the Furrion hood (rear)
//  7. bulkhead at the bed with the TV plate (tv.js)
// Nothing below the wing floor may poke outside the basement walls (|z| ≤ 0.582
// + wall thickness), so carcasses are split: shallow below CAMPER.wingFloorY.
import * as THREE from 'three';
import { mat, matTiled } from '../../../core/materials.js';
import { K, lmat, wood, makeRun, faceFrame, hollowBox, hingedDoor, liftDoor, tipDoor, drawer, slab, solid, meshBox, boxGeo, mergeAt } from '../kit.js';
import { worldUV } from '../soft.js';

const L = (a, b) => [-b, -a];               // world x range → kitchen run local x range
export const LOW_DEPTH = K.basement - K.KF - 0.004;   // max carcass depth below the wing floor (stays inside the basement wall)

// Rear → front (3076, 3091, 5576, 6178): wardrobe · pantry · fridge | wallpapered partition | 4.5 cm of
// counter · range · sink base (doors, drawer over them, WH switch beside the drawer) · wide forward drawer
export const KITCHEN = {
  ctlX: [K.xR, -1.474],
  pantryX: [-1.474, -1.118],                // ~14"
  fridgeX: [-1.118, K.partX[0]],            // 22" body
  stripX: [K.partX[1], -0.500],             // sliver of counter between the partition and the range (2817, 3098)
  rangeX: [-0.500, 0.033],                  // Furrion 21"
  sinkSecX: [0.033, 0.505],
  sinkX: [0.115, 0.525],                    // bowl cutout; faucet lines up with the window's forward edge (3091, 3096)
  sinkZ: [0.640, 1.010],
  stileX: [0.408, 0.492],                   // water-heater switch panel, beside the sink drawer (2338, 6178)
  fwdX: [0.545, K.bulkX],
  ctlTopY: K.F + 1.02,                      // ~40" control panel
  cubby: { x: [-1.845, -1.585], y: [K.W + 0.01, K.W + 0.26] },
  uppers: { U3: [K.partX[1], 0.049], U2: [0.049, 0.572], U1: [0.572, K.bulkX] },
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
  const [bx0, bx1] = L(KITCHEN.rangeX[1] + 0.002, K.bulkX - 0.001);
  const [sx0, sx1] = L(KITCHEN.sinkSecX[0] + 0.02, KITCHEN.sinkSecX[1] - 0.012);
  const [sd0, sd1] = L(KITCHEN.sinkSecX[0] + 0.02, KITCHEN.stileX[0] - 0.012);     // the drawer is narrower than the doors: WH switches sit beside it
  const [fx0, fx1] = L(KITCHEN.fwdX[0] + 0.02, KITCHEN.fwdX[1] - 0.045);
  const drawerY = [yUnder - 0.125, yUnder - 0.02];
  const doorY = [yKick + 0.03, drawerY[0] - 0.03];
  faceFrame(base, bx0, bx1, yKick, yUnder, [
    [sd0, sd1, drawerY[0], drawerY[1]], [sx0, sx1, doorY[0], doorY[1]],
    [fx0, fx1, drawerY[0], drawerY[1]],
  ]);   // forward column: drawer only, fixed panel below (docs/CABINETS.md)
  carcass(base, sx0, sx1, doorY[0], drawerY[1], depth, [], { noTop: true, dip: { z: KITCHEN.sinkZ[0] - K.KF - 0.012, y: K.CT - 0.192 } });   // open top, sides notched: the sink bowl hangs in it
  // the propane locker (exterior, world x 0.924–1.244) stands behind the forward half of this column, up to the counter: box and carcass keep rearward of it
  const [lx0] = L(0, 0.912);
  carcass(base, lx0, fx1, drawerY[0], drawerY[1], depth);
  // under-sink plumbing: trap + red/blue PEX (above the wing floor)
  { const abs = lmat('black'), px = -(KITCHEN.sinkX[0] + KITCHEN.sinkX[1]) / 2, pz = -((KITCHEN.sinkZ[0] + KITCHEN.sinkZ[1]) / 2 + 0.015 - K.KF), top = K.CT - 0.240, low = K.CT - 0.385, r = 0.034;
    const pts = [[0, top, 0], [0, low, 0], ...Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return [0, low - Math.sin(a) * r, -r + Math.cos(a) * r]; }), [0, low + 0.03, -2 * r], [0, low + 0.045, -2 * r - 0.015], [0, low + 0.045, -(depth - 0.015) - pz]];
    const path = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(px, pts[i - 1][1], pz + pts[i - 1][2]), new THREE.Vector3(px, pts[i][1], pz + pts[i][2])));
    const trap = new THREE.Mesh(new THREE.TubeGeometry(path, 90, 0.019, 14, false), abs); trap.name = 'sinkTrap'; base.add(trap);
    for (const [y, z] of [[top - 0.02, 0], [low + 0.012, 0], [low + 0.018, -2 * r]]) { const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.0255, 0.0255, 0.018, 12), abs); nut.position.set(px, y, pz + z); base.add(nut); } }
  for (const [dx, c] of [[-0.06, 0xc0392b], [0.06, 0x2e6fb5]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 8), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
    p.position.set((sx0 + sx1) / 2 + dx, K.W + 0.2, -0.5); base.add(p);
  }
  // not a drawer: a tilt-out sink front, hinged along its bottom edge, with a sponge tray on its back (user, 3107)
  const tilt = tipDoor({ run: base, x0: sd0 - 0.012, x1: sd1 + 0.012, y0: drawerY[0] - 0.012, y1: drawerY[1] + 0.012, id: 'kitchen.sinkDrawer', label: 'Sink tilt-out tray (sponge)', group: G, maxAngle: THREE.MathUtils.degToRad(40), pull: { len: 0.128, centered: true } });
  spongeTray(tilt.pivot, drawerY[1] - drawerY[0] + 0.024, sd1 - sd0);
  const sw = (sx1 - sx0) / 2, dh = doorY[1] - doorY[0];
  hingedDoor({ run: base, x0: sx0 - 0.012, x1: sx0 + sw - 0.002, y0: doorY[0] - 0.012, y1: doorY[1] + 0.012, hinge: 'left', id: 'kitchen.sinkDoorL', label: 'Under-sink door (left)', group: G, pull: { len: 0.096, vertical: true, y: dh / 2 - 0.07 } });
  hingedDoor({ run: base, x0: sx0 + sw + 0.002, x1: sx1 + 0.012, y0: doorY[0] - 0.012, y1: doorY[1] + 0.012, hinge: 'right', id: 'kitchen.sinkDoorR', label: 'Under-sink door (right)', group: G, pull: { len: 0.096, vertical: true, y: dh / 2 - 0.07 } });
  drawer({ run: base, x0: fx0 - 0.012, x1: fx1 + 0.012, y0: drawerY[0] - 0.012, y1: drawerY[1] + 0.012, depth: 0.5, boxX: [lx0 + 0.016, fx1 - 0.013], id: 'kitchen.drawerFwd', label: 'Forward drawer', group: G, contents: utensils });
  slab(base, [bx0, K.F, -0.035], [bx1, yKick, -0.02], lmat('blackMatte'), { cast: false });

  // range bay: frame + drawer below the oven (shallow — below the wing floor)
  const [rx0, rx1] = L(...KITCHEN.rangeX);
  const rangeBottom = K.F + 0.31;
  faceFrame(base, rx0, rx1, yKick, rangeBottom, [[rx0 + 0.02, rx1 - 0.02, yKick + 0.02, rangeBottom - 0.015]]);
  carcass(base, rx0 + 0.02, rx1 - 0.02, yKick + 0.02, rangeBottom - 0.015, 0.5);
  slab(base, [rx0, K.F, -0.035], [rx1, yKick, -0.02], lmat('blackMatte'), { cast: false });
  drawer({ run: base, x0: rx0 + 0.008, x1: rx1 - 0.008, y0: yKick + 0.008, y1: rangeBottom - 0.003, depth: 0.48, room: LOW_DEPTH - 0.012, id: 'kitchen.drawerOven', label: 'Drawer under oven', group: G });
  // narrow stile between the range and the partition
  const st = L(...KITCHEN.stripX);
  faceFrame(base, st[0] + 0.002, st[1] - 0.001, yKick, yUnder, []);
  slab(base, [st[0], K.F, -0.035], [st[1], yKick, -0.02], lmat('blackMatte'), { cast: false });

  // ================================================================== tall column: rear unit · pantry · fridge
  const col = makeRun(root, '-z', K.KF);
  const [cx0, cx1] = L(K.xR, KITCHEN.fridgeX[1]);
  const colTop = K.CEIL - 0.003, doorTop = 3.17;                   // plain fascia from the door tops to the ceiling (3092, 3108)
  const [fbx0, fbx1] = L(...KITCHEN.fridgeX);
  const [px0, px1] = L(...KITCHEN.pantryX);
  const [qx0, qx1] = L(...KITCHEN.ctlX);
  const [cb0, cb1] = L(...KITCHEN.cubby.x);
  const fridgeY = [K.W + 0.035, 3.14];
  const fDrawerY = [yKick + 0.02, K.W + 0.015];
  const pDrawers = [[yKick + 0.02, K.W - 0.01], [K.W + 0.01, K.F + 0.52], [K.F + 0.54, K.F + 0.77]];
  const pUpperY = [K.F + 0.80, doorTop - 0.02];
  const wardY = [KITCHEN.ctlTopY + 0.03, doorTop - 0.02];
  faceFrame(col, cx0, cx1, yKick, colTop, [
    [fbx0 + 0.006, fbx1 - 0.006, fridgeY[0] - 0.004, doorTop - 0.02],
    [fbx0 + 0.02, fbx1 - 0.02, fDrawerY[0], fDrawerY[1]],
    [px0 + 0.015, px1 - 0.015, pUpperY[0], pUpperY[1]],
    ...pDrawers.map(([a, b]) => [px0 + 0.015, px1 - 0.015, a, b]),
    [qx0 + 0.015, qx1 - 0.02, wardY[0], wardY[1]],
    [cb0, cb1, KITCHEN.cubby.y[0], KITCHEN.cubby.y[1]],
  ]);
  slab(col, [cx0, K.F, -0.035], [cx1, yKick, -0.02], lmat('blackMatte'), { cast: false });
  // black trim above the fridge so the black glass reads floor-to-ceiling (3108)
  slab(col, [fbx0 + 0.008, fridgeY[1] + 0.004, -0.02], [fbx1 - 0.008, doorTop - 0.02, 0.004], lmat('black'));
  carcass(col, fbx0 + 0.02, fbx1 - 0.02, fDrawerY[0], fDrawerY[1], depth);
  carcass(col, px0 + 0.015, px1 - 0.015, pUpperY[0], pUpperY[1], depth, [pUpperY[0] + 0.38, pUpperY[0] + 0.75]);
  pDrawers.forEach(([a, b]) => carcass(col, px0 + 0.015, px1 - 0.015, a, b, depth));
  carcass(col, qx0 + 0.015, qx1 - 0.02, wardY[0], wardY[1], depth, [wardY[1] - 0.25]);
  carcass(col, cb0, cb1, K.W + 0.004, KITCHEN.cubby.y[1], 0.22, [], { mat: lmat('birch') });
  pantryGoods(col, px0 + 0.015, px1 - 0.015, pUpperY[0], depth);
  wardrobeStuff(col, qx0 + 0.015, qx1 - 0.02, wardY[0], wardY[1], depth);

  drawer({ run: col, x0: fbx0 + 0.008, x1: fbx1 - 0.008, y0: fDrawerY[0] - 0.012, y1: fDrawerY[1] + 0.012, depth: 0.48, room: LOW_DEPTH - 0.012, id: 'kitchen.drawerFridge', label: 'Drawer under fridge', group: G });
  // pantry: upper door hinged on its rear edge (viewer's right) + 3 Baltic-birch drawers
  hingedDoor({ run: col, x0: px0 + 0.004, x1: px1 - 0.004, y0: pUpperY[0] - 0.01, y1: pUpperY[1] + 0.012, hinge: 'right', id: 'entry.pantryUpper', label: 'Pantry door', group: 'Entry', pull: { len: 0.16, vertical: true, x: -(px1 - px0 - 0.05), y: -(pUpperY[1] - pUpperY[0]) / 2 + 0.2 } });
  pDrawers.forEach(([a, b], i) => {
    const low = b <= K.W + 0.01;
    drawer({ run: col, x0: px0 + 0.004, x1: px1 - 0.004, y0: a - 0.01, y1: b + 0.01, depth: low ? 0.48 : 0.5, room: low ? LOW_DEPTH - 0.012 : undefined, id: `entry.pantryDrawer${i + 1}`, label: `Pantry drawer ${['(bottom)', '(middle)', '(top)'][i]}`, group: 'Entry', pull: { len: 0.128 } });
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
  const u1 = L(U.U1[0] + 0.005, U.U1[1] - 0.10), u2 = L(U.U2[0] + 0.005, U.U2[1] - 0.005), u3 = L(U.U3[0] + 0.01, U.U3[1] - 0.005);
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
  slab(up, [ux0, K.upperBot - 0.012, -uDepth + 0.003], [u2[1] + 0.005, K.upperBot, 0], wood());
  slab(up, [u2[1] + 0.005, hoodTop - 0.012, -uDepth + 0.003], [ux1, hoodTop, 0], wood());
  // papered underside behind the wood front edge; the twin dome light hangs on it (2338)
  slab(up, [ux0 + 0.002, K.upperBot - 0.0145, -uDepth + 0.004], [u2[1] + 0.003, K.upperBot - 0.0122, -0.026], matTiled('wallpaper', 1, 1), { tile: 0.9, cast: false }).name = 'upperUnderside';
  slab(up, [u2[1] + 0.003, K.upperBot, -uDepth + 0.003], [u2[1] + 0.012, hoodTop - 0.012, -0.0195], wood(), { grain: 'y' });   // exposed end beside the hood
  // the microwave's own door swings through this one's plane, so each waits for the other
  ctx.microwaveLid = liftDoor({ run: up, x0: u1[0], x1: u1[1], y0: K.upperBot, y1: K.upperTop, id: 'kitchen.upperMicrowave', label: 'Microwave cabinet (forward upper)', group: G, pull: { len: 0.128, fromBottom: 0.035 }, enabled: () => (ctx.microwaveDoorOut?.() ? 'Close the microwave door first' : true) });
  liftDoor({ run: up, x0: u2[0], x1: u2[1], y0: K.upperBot, y1: K.upperTop, id: 'kitchen.upperMid', label: 'Upper cabinet (middle)', group: G });
  liftDoor({ run: up, x0: u3[0], x1: u3[1], y0: hoodTop, y1: K.upperTop, id: 'kitchen.upperHood', label: 'Upper cabinet (over hood)', group: G });
  // end panels: upper at the bulkhead, upper at the fridge column

  // ================================================================== partition beside the range (5576, 2817, 3091)
  // wallpapered on the counter side, floor to ceiling, wood edge toward the aisle, mosaic strip along the counter
  const wp = matTiled('wallpaper', 1, 1);
  slab(root, [K.partX[0] + 0.001, K.W, K.KF + 0.02], [K.partX[1], K.CEIL - 0.003, K.zR - 0.003], wp, { tile: 0.9 }).name = 'partition';
  slab(root, [K.partX[0] - 0.004, K.CT - 0.034, K.KF - 0.004], [K.partX[1] + 0.003, K.CEIL - 0.003, K.KF + 0.02], wood(), { grain: 'y' }).name = 'partitionEdge';
  mosaicStrip(root);
  ctx.radioMount = { z: 1.005, y: K.CT + 0.255 };

  buildCounter(root);
  paperTowel(root);

  solid(app, [K.partX[1], K.F, K.KF - 0.03], [K.bulkX, K.CT, K.zR]);
  solid(app, [K.xR, K.F, K.KF - 0.02], [K.partX[1], K.CEIL, K.zR]);
  return { base, col, up };
}

// -------------------------------------------------------------------- counter
// One piece of laminate from the partition to the front wall, notched around the drop-in range (3098),
// laminate front edge with the thin wood line along its top corner (2338, 3107).
function buildCounter(root) {
  const front = K.KF - 0.028, back = K.zR - 0.002, th = 0.036;
  const x0 = K.partX[1] + 0.0005, x1 = K.bulkX - 0.0005, g0 = 0.0015;
  const r0 = KITCHEN.rangeX[0] - g0, r1 = KITCHEN.rangeX[1] + g0, rb = K.KF + 0.495 + g0;
  const s = new THREE.Shape();
  [[x0, front], [r0, front], [r0, rb], [r1, rb], [r1, front], [x1, front], [x1, back], [x0, back]].forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  const [sx0, sx1] = [KITCHEN.sinkX[0] - 0.003, KITCHEN.sinkX[1] + 0.003], [sz0, sz1] = [KITCHEN.sinkZ[0] - 0.003, KITCHEN.sinkZ[1] + 0.003];   // the bowl hangs in it, rim covers the edge
  const hole = new THREE.Path(), r = 0.03;
  hole.moveTo(sx0 + r, -sz0); hole.lineTo(sx1 - r, -sz0); hole.quadraticCurveTo(sx1, -sz0, sx1, -sz0 - r);
  hole.lineTo(sx1, -sz1 + r); hole.quadraticCurveTo(sx1, -sz1, sx1 - r, -sz1); hole.lineTo(sx0 + r, -sz1);
  hole.quadraticCurveTo(sx0, -sz1, sx0, -sz1 + r); hole.lineTo(sx0, -sz0 - r); hole.quadraticCurveTo(sx0, -sz0, sx0 + r, -sz0);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 6 });
  g.rotateX(-Math.PI / 2); g.translate(0, K.CT - th, 0);
  worldUV(g, 0.36);
  const counter = new THREE.Mesh(g, mat('counterMontanaDusk')); counter.name = 'counter';
  counter.castShadow = true; counter.receiveShadow = true;
  root.add(counter);
  const line = lmat('birchEdge');
  for (const [a, b] of [[x0, r0], [r1, x1]]) slab(root, [a, K.CT - 0.0042, front - 0.0012], [b, K.CT + 0.0012, front + 0.0022], line, { cast: false });
}

// mosaic strip: 1" courses of black / grey / brushed tiles along the counter on the partition (2817, 3098)
function mosaicStrip(root) {
  const h = 0.128, z0 = K.KF + 0.022, z1 = K.zR - 0.004;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, h), mat('mosaic').clone());
  for (const k of ['map', 'normalMap', 'roughnessMap']) if (m.material[k]) { m.material[k] = m.material[k].clone(); m.material[k].wrapS = m.material[k].wrapT = THREE.RepeatWrapping; m.material[k].repeat.set((z1 - z0) / 0.4, h / 0.4); m.material[k].needsUpdate = true; }
  m.rotation.y = Math.PI / 2; m.position.set(K.partX[1] + 0.0062, K.CT + h / 2, (z0 + z1) / 2); m.receiveShadow = true; m.name = 'mosaicStrip'; root.add(m);
  slab(root, [K.partX[1] - 0.001, K.CT, z0], [K.partX[1] + 0.005, K.CT + h, z1], lmat('blackMatte'), { cast: false });
  slab(root, [K.partX[1] - 0.001, K.CT + h, z0], [K.partX[1] + 0.0075, K.CT + h + 0.004, z1], mat('stainless'), { cast: false });
}

// -------------------------------------------------------------------- sink tilt-out: white tray + sponge + scissor hinges (3107)
function spongeTray(pivot, h, w) {
  const L = Math.min(0.275, w - 0.05), D = 0.05, H = 0.07, t = 0.0025, y0 = h / 2 - H / 2 - 0.004, white = lmat('whitePlastic');
  const m = new THREE.Mesh(mergeAt([
    [boxGeo(L, t, D, { r: 0.001 }), [0, y0 + t / 2, -D / 2]],
    [boxGeo(L, H, t, { r: 0.001 }), [0, y0 + H / 2, -t / 2 - 0.0005]], [boxGeo(L, H * 0.72, t, { r: 0.001 }), [0, y0 + H * 0.36, -D + t / 2]],
    [boxGeo(t, H * 0.86, D - t, { r: 0.001 }), [-L / 2 + t / 2, y0 + H * 0.43, -D / 2]], [boxGeo(t, H * 0.86, D - t, { r: 0.001 }), [L / 2 - t / 2, y0 + H * 0.43, -D / 2]],
    [boxGeo(L + 0.004, 0.003, 0.006, { r: 0.001 }), [0, y0 + H * 0.72, -D]],                       // rolled lip
  ]), white); m.name = 'sinkTiltTray'; m.castShadow = m.receiveShadow = true; pivot.add(m);
  const sp = meshBox(0.112, 0.068, 0.026, new THREE.MeshStandardMaterial({ name: 'sponge', color: 0x3f8fc4, roughness: 1 }), [-0.045, y0 + 0.039, -0.027], { r: 0.006 }); sp.rotation.set(0.12, 0, 0.05); pivot.add(sp);
  for (const s of [-1, 1]) {                                                                       // scissor hinge arms at both ends
    const x = s * (w / 2 - 0.012), st = mat('stainless');
    const a = meshBox(0.0022, 0.074, 0.010, st, [x, 0.047, -0.020], { cast: false }); a.rotation.x = 0.55; const b = meshBox(0.0022, 0.066, 0.010, st, [x - s * 0.003, 0.050, -0.022], { cast: false }); b.rotation.x = -0.5;
    pivot.add(a, b, meshBox(0.004, 0.012, 0.03, st, [x, 0.012, -0.015], { cast: false }));
  }
}

// -------------------------------------------------------------------- props
function utensils(g, w, h, d) {
  g.add(meshBox(w * 0.9, 0.04, d * 0.8, new THREE.MeshStandardMaterial({ color: 0x2e2e2e, roughness: 0.6 }), [0, 0.02, 0]));
  const steel = mat('stainless');
  for (let i = 0; i < 9; i++) g.add(meshBox(0.012, 0.004, 0.17 + (i % 3) * 0.02, steel, [w * (-0.38 + 0.095 * i), 0.045, (i % 2) * 0.05], { cast: false }));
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
  // wall-mounted under the cabinet, forward of the window: two wood plates, bronze arms, wood dowel (2338, 6178)
  const x0 = 0.615, x1 = 1.015, y = K.upperBot - 0.095, wz = K.zR - 0.001, z = wz - 0.075;
  for (const x of [x0, x1]) {
    slab(root, [x - 0.022, y - 0.055, wz - 0.016], [x + 0.022, y + 0.055, wz], wood(), { grain: 'y', r: 0.003 });
    root.add(meshBox(0.018, 0.03, 0.064, lmat('pull'), [x, y, wz - 0.047], { r: 0.006 }));
  }
  const cyl = (r, l, m, seg = 28) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2), m); c.position.set((x0 + x1) / 2, y, z); c.castShadow = c.receiveShadow = true; root.add(c); return c; };
  cyl(0.011, x1 - x0, wood(), 14); cyl(0.056, 0.279, new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.95 }), 40);
  cyl(0.02, 0.286, lmat('birchEdge'), 20);
}
