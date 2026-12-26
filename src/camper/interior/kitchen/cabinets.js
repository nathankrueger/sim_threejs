// Passenger-side casework, rebuilt to the photo inventory (3068–3072, 3091,
// 3092, 3096, 3108, 3122, 5576, 6178, 6518), rear → front:
//  1. rear-corner unit: double-door wardrobe (slotted hanging rail, no shelf) over a flat control
//     panel (controls live in panels.js) with a small cubby near the floor
//  2. pantry column: one upper door (hinged on its rear edge, no shelves) over 3 drawers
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
import { boxProjectUV } from '../../../core/geom.js';
import { K, lmat, wood, woodDark, charcoal, makeRun, faceFrame, hollowBox, hingedDoor, liftDoor, tipDoor, drawer, slab, solid, roundVent, meshBox, boxGeo, mergeAt, ceilWall } from '../kit.js';
import { worldUV } from '../soft.js';
import { RANGE_BOTTOM } from './range-dims.js';
import { wardrobeGoods, pantryGoods, midUpperGoods, hoodUpperGoods } from './cabinet-goods.js';

const L = (a, b) => [-b, -a];               // world x range → kitchen run local x range
export const LOW_DEPTH = K.basement - K.KF - 0.004;   // max carcass depth below the wing floor (stays inside the basement wall)

// Rear → front (3076, 3091, 5576, 6178): wardrobe · pantry · fridge | wallpapered partition | 4.5 cm of
// counter · range · sink base (doors, drawer over them, WH switch beside the drawer) · wide forward drawer
export const KITCHEN = {
  // places along the wall: docs/MEASURES.md
  hoodDoorL: 0.142,                         // left edge of the small door over the hood (6178)
  ctlX: [K.xR, -1.385],
  wardX: [-1.958, -1.385],                  // the wardrobe's doors end a hand's breadth in front of the rear wall
  pantryX: [-1.385, -1.057],                // 30 cm door and drawers
  fridgeX: [-1.057, K.partX[0]],            // 61 cm
  stripX: [K.partX[1], -0.365],             // sliver of counter between the partition and the range (2817, 3098)
  rangeX: [-0.365, 0.168],                  // Furrion 21": its photos make the frame 57 cm wide (-0.386 to 0.191); range.js draws 53, middle and all fronts are right
  // counter front, rear to front: door pair 52 cm, tray front 43, switch panel 8.5, forward drawer 45
  sinkDoorsX: [0.228, 0.729], sinkTrayX: [0.232, 0.640],
  sinkX: [0.254, 0.664],                    // bowl cutout; faucet lines up with the window's forward edge (3091, 3096)
  sinkZ: [0.640, 1.010],
  stileX: [0.662, 0.757],                   // water-heater switch panel, beside the sink drawer (2338, 6178)
  fwdX: [0.813, 1.238],                     // opening of the forward drawer
  ctlTopY: K.F + 0.828,                     // control panel; the wardrobe doors end 84 cm above the floor (3092, 5603)
  cubby: { x: [-1.632, -1.4146], y: [1.652, 1.936] },   // the hole in the panel; its oak edging leaves 20 x 26.6 cm (3070)
  uppers: { U3: [K.partX[1], 0.197], U2: [0.197, 0.705], U1: [0.705, K.bulkX] },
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
  const yFoot = K.F + 0.0015;                  // the panels run down to the floor, no toe kick (3101, 3103)
  const yUnder = K.CT - 0.032;
  const depth = K.zR - K.KF - 0.02, low = K.zR - K.KB - 0.02;      // how deep a box may be: behind the column, behind the low part

  // ================================================================== base run (range → bulkhead)
  const base = makeRun(root, '-z', K.KB);
  const [bx0, bx1] = L(KITCHEN.rangeX[1], K.bulkX + 0.005)          /* casework runs a few mm into the walls it meets: no slit at the joint */;
  const [sx0, sx1] = L(...KITCHEN.sinkDoorsX), [sd0, sd1] = L(...KITCHEN.sinkTrayX), [fx0, fx1] = L(...KITCHEN.fwdX);
  const drawerY = [2.162, yUnder - 0.02], trayY = [2.207, yUnder - 0.02];      // the forward drawer is 16 cm high, the sink's tilt-out front beside it 10.5 (6178, 2338)
  const doorY = [K.F + 0.212, trayY[0] - 0.037];                 // the doors end 20 cm above the floor, level with the drawer under the oven (3103)
  faceFrame(base, bx0, bx1, yFoot, yUnder, [
    [sd0, sd1, trayY[0], trayY[1]], [sx0, sx1, doorY[0], doorY[1]],
    [fx0, fx1, drawerY[0], drawerY[1]],
  ], { material: charcoal() });   // forward column: drawer only, fixed panel below (docs/CABINETS.md)
  // under the sink: one open space whose flat floor lies just above the camper's own floor (user), so it reaches below the wing
  // floor; its back stands where the truck's bed side begins. Open top, sides notched: the sink bowl hangs in it
  const sinkFloor = K.F + 0.020, sinkDeep = 0.872 - K.KB;
  const well = hollowBox(base, sx0, sx1, sinkFloor, trayY[1], sinkDeep, { noTop: true, dip: { z: KITCHEN.sinkZ[0] - K.KB - 0.012, y: K.CT - 0.192, back: K.CT - 0.256 } });   // the back stops below the drain, which hangs over it
  // forward drawer bay: a thin deck over the propane locker (compartments.js, top 2.151), closed in front below the drawer box
  hollowBox(base, fx0, fx1, 2.1560, drawerY[1], low, { t: 0.0045 });
  slab(base, [fx0 - 0.004, drawerY[0] - 0.008, -0.031], [fx1 + 0.004, 2.1512, -0.0200], lmat('cabInterior'), { cast: false });
  // under the sink: the trap (above the wing floor; no photo looks in here)
  { const abs = lmat('black'), px = -(KITCHEN.sinkX[0] + KITCHEN.sinkX[1]) / 2, pz = -((KITCHEN.sinkZ[0] + KITCHEN.sinkZ[1]) / 2 + 0.015 - K.KB), top = K.CT - 0.240, low = K.CT - 0.385, r = 0.034;
    const f = 0.008, pts = [[0, top, 0], [0, top - 0.040, f], [0, low, f], ...Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return [r - Math.cos(a) * r, low - Math.sin(a) * r, f]; }), [2 * r, low + 0.028, f], [2 * r, low + 0.045, f - 0.010], [2 * r, low + 0.045, -(sinkDeep - 0.013) - pz]];      // the bow lies along the back, which stands right behind it
    const path = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(px + pts[i - 1][0], pts[i - 1][1], pz + pts[i - 1][2]), new THREE.Vector3(px + pts[i][0], pts[i][1], pz + pts[i][2])));
    const trap = new THREE.Mesh(new THREE.TubeGeometry(path, 90, 0.019, 14, false), abs); trap.name = 'sinkTrap'; base.add(trap);
    for (const [x, y, z] of [[0, top - 0.02, 0.004], [0, low + 0.012, f], [2 * r, low + 0.014, f]]) { const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.0255, 0.0255, 0.018, 12), abs); nut.position.set(px + x, y, pz + z); base.add(nut); } }
  // not a drawer: a tilt-out sink front, hinged along its bottom edge, with a sponge tray on its back (user, 3107)
  const tilt = tipDoor({ run: base, x0: sd0 - 0.012, x1: sd1 + 0.012, y0: trayY[0] - 0.012, y1: trayY[1] + 0.012, id: 'kitchen.sinkDrawer', label: 'Sink tilt-out tray (sponge)', group: G, maxAngle: THREE.MathUtils.degToRad(40), flat: true, pull: { centered: true } });
  spongeTray(base, tilt.pivot, trayY[1] - trayY[0] + 0.024, sd1 - sd0, [(sd0 + sd1) / 2, trayY[0]]);
  const sw = (sx1 - sx0) / 2, dh = doorY[1] - doorY[0];
  const doorL = hingedDoor({ run: base, x0: sx0 - 0.012, x1: sx0 + sw - 0.002, y0: doorY[0] - 0.012, y1: doorY[1] + 0.012, hinge: 'left', over: 0.012, box: well, maxAngle: THREE.MathUtils.degToRad(80), id: 'kitchen.sinkDoorL', label: 'Under-sink door (left)', group: G, pull: { vertical: true, x: sw + 0.010 - 0.028, y: dh / 2 + 0.012 - 0.287 } });
  // the box reaches out under the wing, where from outside only the basement's flat wall shows (camper/exterior/shell.js): out there it is drawn only while one of its fronts is open
  const doorR = hingedDoor({ run: base, x0: sx0 + sw + 0.002, x1: sx1 + 0.012, y0: doorY[0] - 0.012, y1: doorY[1] + 0.012, hinge: 'right', over: 0.012, box: well, id: 'kitchen.sinkDoorR', label: 'Under-sink door (right)', group: G, pull: { vertical: true, x: -(sw + 0.010 - 0.028), y: dh / 2 + 0.012 - 0.287 } });
  well.userData.static = false; well.userData.bakeShow = true; app.onUpdate(() => { well.visible = [tilt, doorL, doorR].some((d) => d.act.raw > 0 || d.act.moving) || app.zoneOf?.(app.camera.position) === 1; });
  drawer({ run: base, x0: fx0 - 0.012, x1: fx1 + 0.012, y0: drawerY[0] - 0.027, y1: drawerY[1] + 0.012, depth: 0.43, boxX: [fx0 + 0.013, fx1 - 0.013], boxY: [2.1580, drawerY[1] - 0.004], id: 'kitchen.drawerFwd', label: 'Forward drawer', group: G });
  // range bay: the drawer under the oven and, in the panel below it, a round register (3101, 3103)
  const [rx0, rx1] = L(...KITCHEN.rangeX);
  const rangeBottom = K.CT + RANGE_BOTTOM, ovenY = [K.F + 0.206, rangeBottom - 0.016];
  // one board from the sink's to the partition: it carries the drawer and goes on up beside the range (3101, 5576). It meets the sink's board under the range's
  // forward edge: a fine dark seam, no gap (3103; user)
  const st = L(...KITCHEN.stripX);
  faceFrame(base, rx0, st[1] + 0.002, yFoot, yUnder, [[rx0 + 0.022, rx1 - 0.022, ovenY[0], ovenY[1]]], { material: charcoal(), step: [rx1 - 0.003, rangeBottom + 0.002] }).name = 'rangeBayFace';
  slab(base, [rx0 - 0.0009, yFoot, -0.004], [rx0 + 0.0009, rangeBottom, 0.0004], lmat('edgeDark'), { tile: 0.5, cast: false }).name = 'boardJoint';
  carcass(base, rx0 + 0.022, rx1 - 0.022, ovenY[0], ovenY[1], 0.44);
  drawer({ run: base, x0: rx0 + 0.010, x1: rx1 - 0.010, y0: ovenY[0] - 0.012, y1: ovenY[1] + 0.012, depth: 0.41, boxY: [Math.max(ovenY[0] + 0.006, K.W + 0.006 - 0.0), ovenY[1] - 0.006], id: 'kitchen.drawerOven', label: 'Drawer under oven', group: G });
  // two of the same 12.5 cm floor registers in the panel at the floor: under the oven's drawer, and under the left sink door near where the two
  // doors meet (measured on 3103 from the doors' corners: 12.9 cm wide, middle 24.5 cm behind the left door's front edge)
  for (const [x, y] of [[-(KITCHEN.rangeX[0] + KITCHEN.rangeX[1]) / 2 + 0.025, 0.104], [-(KITCHEN.sinkDoorsX[1] + 0.012 - 0.245), 0.104]]) { const v = roundVent(0.0625); v.position.set(x, K.F + y, 0); base.add(v); }
  // the panels' lower edge shows as a thin brown line: over the strip of floor in front of the low part (3101), over the carpet's pile along the column (3122, 3070)
  const footLine = (run, a, b, y) => { slab(run, [a, K.F + 0.004, -0.004], [b, y, 0.0008], wood(), { grain: 'x', cast: false }).name = 'footLine'; }; footLine(base, bx0, bx1, K.F + 0.0092); footLine(base, rx0, st[1], K.F + 0.0092);

  // ================================================================== tall column: rear unit · pantry · fridge
  const col = makeRun(root, '-z', K.KF);
  const [cx0, cx1] = L(K.xR - 0.008, KITCHEN.fridgeX[1] + 0.004);
  const colTop = K.ceil(0, K.KF) + 0.005, doorTop = 3.278;         // plain fascia, 11 cm, from the door tops to the ceiling (3092, 3108, 5576)
  const [fbx0, fbx1] = L(...KITCHEN.fridgeX);
  const [px0, px1] = L(...KITCHEN.pantryX);
  const [qx0, qx1] = L(...KITCHEN.wardX);
  const [cb0, cb1] = L(...KITCHEN.cubby.x);
  const fridgeY = [1.852, 3.274];                                  // the fridge stands on a high plain drawer: 16 cm, over a panel to the floor (6518)
  const fDrawerY = [1.648, 1.788];
  // three equal drawers, 32 cm each, under a door of 64 cm (3092)
  const pDrawers = [[1.638, 1.936], [1.974, 2.282], [2.320, 2.618]];
  const pUpperY = [2.660, doorTop - 0.02], capT = (z) => K.ceil(0, K.KF - z) - 0.006;
  const wardY = [KITCHEN.ctlTopY + 0.03, doorTop - 0.02];
  faceFrame(col, cx0, cx1, yFoot, colTop, [
    [fbx0 + 0.013, fbx1 - 0.013, fridgeY[0] + 0.010, doorTop - 0.02],      // the fridge's black surround covers its edge all round: no slot beside or under it
    [fbx0 + 0.02, fbx1 - 0.02, fDrawerY[0], fDrawerY[1]],
    [px0 + 0.015, px1 - 0.015, pUpperY[0], pUpperY[1]],
    ...pDrawers.map(([a, b]) => [px0 + 0.015, px1 - 0.015, a, b]),
    [qx0 + 0.015, qx1 - 0.02, wardY[0], wardY[1]],
    [cb0, cb1, KITCHEN.cubby.y[0], KITCHEN.cubby.y[1]],
  ]);
  footLine(col, cx0 + 0.001, -(K.xR + 0.497), K.F + 0.0145);      // it ends where the door mat begins (3122, 3069)
  // the band under the ceiling is three sheets: their joints stand over the rear edges of the fridge and of the pantry (5576, 3108)
  for (const x of [KITCHEN.fridgeX[0], KITCHEN.pantryX[0]]) slab(col, [-x - 0.0011, doorTop + 0.004, -0.002], [-x + 0.0011, colTop - 0.004, 0.0005], lmat('edgeDark'), { grain: 'y', cast: false }).name = 'bandJoint';
  carcass(col, fbx0 + 0.02, fbx1 - 0.02, fDrawerY[0], fDrawerY[1], depth);
  carcass(col, px0 + 0.015, px1 - 0.015, pUpperY[0], pUpperY[1], depth, [], { mat: matTiled('wallpaper', 1, 1), cap: capT });   // open from top to bottom: no cabinet in this camper has shelves (user; 3108)
  pDrawers.forEach(([a, b]) => carcass(col, px0 + 0.015, px1 - 0.015, a, b, depth));
  carcass(col, qx0 + 0.015, qx1 - 0.02, wardY[0], wardY[1], depth, [], { mat: matTiled('wallpaper', 1, 1), cap: capT });
  carcass(col, cb0, cb1, KITCHEN.cubby.y[0], KITCHEN.cubby.y[1], 0.24, [], { mat: matTiled('wallpaper', 1, 1) });
  // what stands behind a shut door is not drawn (hidden from the start: core/headspace.js then knows that it comes and goes)
  const shutAway = [], goodsIn = (parent) => { const g = new THREE.Group(); g.name = 'cabinetGoods'; g.userData.mergeKids = true; g.visible = false; parent.add(g); const o = { g, doors: [] }; shutAway.push(o); return o; };
  app.onUpdate(() => { for (const o of shutAway) o.g.visible = o.doors.some((d) => d.act.raw > 0.001 || d.act.moving); });
  const pantry = goodsIn(col), wardrobe = goodsIn(col); pantryGoods(pantry.g, px0 + 0.015, px1 - 0.015, pUpperY[0], pUpperY[1], depth); wardrobeGoods(wardrobe.g, qx0 + 0.015, qx1 - 0.02, wardY[0], wardY[1], depth);

  drawer({ run: col, x0: fbx0 + 0.008, x1: fbx1 - 0.008, y0: fDrawerY[0] - 0.012, y1: fDrawerY[1] + 0.012, depth: 0.48, id: 'kitchen.drawerFridge', label: 'Drawer under fridge', group: G });
  // pantry: upper door hinged on its rear edge (viewer's right) + 3 Baltic-birch drawers
  pantry.doors[0] = hingedDoor({ run: col, x0: px0 + 0.004, x1: px1 - 0.004, y0: pUpperY[0] - 0.01, y1: pUpperY[1] + 0.012, hinge: 'right', over: 0.011, catches: 'side', id: 'entry.pantryUpper', label: 'Pantry door', group: 'Entry', pull: { vertical: true, x: -(px1 - px0 - 0.008 - 0.030), y: -(pUpperY[1] - pUpperY[0]) / 2 + 0.325 } });
  pDrawers.forEach(([a, b], i) => drawer({ run: col, x0: px0 + 0.004, x1: px1 - 0.004, y0: a - 0.012, y1: b + 0.012, depth: 0.5, boxX: [px0 + 0.028, px1 - 0.028], boxY: [Math.max(a, K.W) + 0.008, b - 0.045], id: `entry.pantryDrawer${i + 1}`, label: `Pantry drawer ${['(bottom)', '(middle)', '(top)'][i]}`, group: 'Entry' }));
  // (the right one stops where its pull would touch the entry door: 3071)
  // wardrobe: double doors meeting in the middle, the same pulls as everywhere, side by side at the seam (3068, 3092)
  const cw = (qx1 - qx0) / 2;
  const wh = wardY[1] - wardY[0];
  wardrobe.doors[0] = hingedDoor({ run: col, x0: qx0 + 0.006, x1: qx0 + cw - 0.002, y0: wardY[0] - 0.012, y1: wardY[1] + 0.012, hinge: 'left', over: 0.009, catches: 'ends', id: 'entry.wardrobeL', label: 'Wardrobe door (left)', group: 'Entry', pull: { vertical: true, x: cw - 0.008 - 0.024, y: 2.757 - (wardY[0] + wardY[1]) / 2 } });      // the pulls' feet stand at 2.684 and 2.831 (3068, 3092)
  wardrobe.doors[1] = hingedDoor({ run: col, x0: qx0 + cw + 0.002, x1: qx1 - 0.004, y0: wardY[0] - 0.012, y1: wardY[1] + 0.012, hinge: 'right', over: 0.016, maxAngle: THREE.MathUtils.degToRad(66), catches: 'ends', id: 'entry.wardrobeR', label: 'Wardrobe door (right)', group: 'Entry', pull: { vertical: true, x: -(cw - 0.006 - 0.024), y: 2.757 - (wardY[0] + wardY[1]) / 2 } });
  // the cubby's door, 24 by 31 cm, upright like its panel (3122); open it stands a little past square (3070). A slim bead of solid oak covers the joint between the drawer column and the control panel (3122, 3068)
  const cd = hingedDoor({ run: col, x0: 1.4007, x1: 1.6420, y0: 1.632, y1: 1.9415, hinge: 'left', over: 0.0229, deep: 0.0210, maxAngle: THREE.MathUtils.degToRad(110), id: 'entry.cubby', label: 'Remote cubby door', group: 'Entry', pull: { vertical: true, x: 0.2413 - 0.0235, y: 0.002 } });
  slab(col, [1.3815, yFoot, -0.004], [1.3945, wardY[0] - 0.014, 0.0026], wood(), { grain: 'y', r: 0.002 }).name = 'columnBead';
  ctx.cubby = { run: col, x: [cb0, cb1], y: KITCHEN.cubby.y, door: cd };

  // ================================================================== uppers: exactly 3 lift-ups (3091)
  const up = makeRun(root, '-z', K.UF);
  const U = KITCHEN.uppers;
  const [ux0, ux1] = L(U.U3[0] - 0.004, U.U1[1] + 0.005);
  const uDepth = K.zR - K.UF - 0.01, cap = (z) => K.ceil(0, K.UF - z) - 0.006;      // the ceiling falls behind the doors
  const hoodTop = K.upperBot + 0.142;                              // lower edge of the small door; 1.7 cm under it the hood's steel begins (6178, 3091)
  ctx.hoodTop = hoodTop;
  const u1 = L(U.U1[0] + 0.005, U.U1[1] - 0.055), u2 = L(U.U2[0] + 0.005, U.U2[1] - 0.005), u3 = L(U.U3[0] + 0.01, KITCHEN.hoodDoorL);      // the small door over the hood begins 6 cm beside its neighbour (6178, 3091)
  const xh = u2[1] + 0.0145;                                       // where the frame steps up: over the hood it ends above the hood's steel
  const ut = K.ceil(0, K.UF) + 0.004;                              // the frame shows as a dark strip over the doors, up to the bead under the ceiling (3085, 5576)
  const oak = { mid: (u2[1] + u3[0]) / 2, top: ut };
  faceFrame(up, ux0, xh, K.upperBot, ut, [
    [u1[0] + 0.012, u1[1] - 0.012, K.upperBot + 0.02, K.upperTop - 0.02],
    [u2[0] + 0.012, u2[1] - 0.012, K.upperBot + 0.02, K.upperTop - 0.02],
  ], { material: woodDark(), oak });                                // dark brown oak, its grain lies down (6178, 2340, 5576)
  faceFrame(up, xh, ux1, hoodTop - 0.013, ut, [[u3[0] + 0.0045, u3[1] - 0.012, hoodTop + 0.013, K.upperTop - 0.02]], { material: woodDark(), oak });
  // a rounded edge moulding, 1 cm wide, runs round the corner beside and above the hood's steel (3091, 6178)
  { const r = new THREE.Shape([[0, 0], [0.0100, 0], [0.0100, 0.0012], [0.0088, 0.0026], [0.0062, 0.0034], [0.0038, 0.0034], [0.0012, 0.0026], [0, 0.0012]].map((q) => new THREE.Vector2(...q))), xa = xh, ya = hoodTop - 0.013, yb = K.upperBot - 0.010;
    const run = (len, m) => new THREE.ExtrudeGeometry(r, { depth: len, bevelEnabled: false }).applyMatrix4(m), B = (a, b, c, o) => new THREE.Matrix4().makeBasis(a, b, c).setPosition(...o), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const board = (q, along, across) => { const P = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, along(P, i) / 0.6, (1.2 - 0.1875 + across(P, i) + P.getZ(i)) / 0.6); return q; };      // from the middle of one of the straight-grained boards
    const g = mergeAt([[board(run(ya - yb, B(X, Z, Y.clone().negate(), [xa - 0.0100, ya, 0])), (P, i) => 0.3 + P.getY(i) - yb, (P, i) => P.getX(i) - xa), [0, 0, 0]], [board(run(ux1 - xa + 0.0100, B(Y, Z, X, [xa - 0.0100, ya, 0])), (P, i) => 0.3 + P.getX(i) - xa, (P, i) => P.getY(i) - ya), [0, 0, 0]]]); const m = new THREE.Mesh(g, woodDark()); m.name = 'hoodMoulding'; m.castShadow = m.receiveShadow = true; up.add(m); }
  hollowBox(up, u1[0] + 0.012, u1[1] - 0.012, K.upperBot + 0.02, K.upperTop - 0.02, uDepth, { mat: matTiled('wallpaper', 1, 1), cap });
  hollowBox(up, u2[0] + 0.012, u2[1] - 0.012, K.upperBot + 0.02, K.upperTop - 0.02, uDepth, { mat: matTiled('wallpaper', 1, 1), cap });
  hollowBox(up, u3[0] + 0.0045, u3[1] - 0.012, hoodTop + 0.013, K.upperTop - 0.02, uDepth, { mat: matTiled('wallpaper', 1, 1), cap });
  const mid = goodsIn(up), overHood = goodsIn(up); midUpperGoods(mid.g, u2[0] + 0.012, u2[1] - 0.012, K.upperBot + 0.02);
  hoodUpperGoods(overHood.g, u3[0] + 0.012, u3[1] - 0.012, hoodTop + 0.013);
  ctx.microwaveBay = { run: up, x: [u1[0] + 0.012, u1[1] - 0.012], y0: K.upperBot + 0.02, depth: uDepth };
  slab(up, [ux0, K.upperBot - 0.012, -uDepth + 0.003], [xh, K.upperBot, 0], woodDark());
  slab(up, [u2[1] + 0.005, hoodTop - 0.0120, -uDepth + 0.003], [ux1, hoodTop + 0.0015, -0.0195], wood());
  // papered underside behind the wood front edge; the twin dome light hangs on it (2338)
  slab(up, [ux0 + 0.002, K.upperBot - 0.0145, -uDepth + 0.004], [u2[1] + 0.003, K.upperBot - 0.0122, -0.026], matTiled('wallpaper', 1, 1), { tile: 0.9, cast: false }).name = 'upperUnderside';
  slab(up, [u2[1] + 0.003, K.upperBot, -uDepth + 0.003], [xh, hoodTop - 0.012, -0.0195], woodDark(), { grain: 'z' });   // exposed end beside the hood
  // the microwave's own door swings through this one's plane, so each waits for the other
  ctx.microwaveLid = liftDoor({ run: up, x0: u1[0], x1: u1[1], y0: K.upperBot, y1: K.upperTop, catches: [0.030, 0.018], id: 'kitchen.upperMicrowave', label: 'Microwave cabinet (forward upper)', group: G, strut: [-1, 1], enabled: () => (ctx.microwaveDoorOut?.() ? 'Close the microwave door first' : true) });
  mid.doors[0] = liftDoor({ run: up, x0: u2[0], x1: u2[1], y0: K.upperBot, y1: K.upperTop, catches: [0.030, 0.018], id: 'kitchen.upperMid', label: 'Upper cabinet (middle)', group: G });
  overHood.doors[0] = liftDoor({ run: up, x0: u3[0], x1: u3[1], lap: 0.0045, y0: hoodTop, y1: K.upperTop, catches: [0.030, 0.018], id: 'kitchen.upperHood', label: 'Upper cabinet (over hood)', group: G });
  // end panels: upper at the bulkhead, upper at the fridge column

  // ================================================================== partition beside the range (5576, 2817, 3091)
  // wallpapered on the counter side, floor to ceiling, wood edge toward the aisle, mosaic strip along the counter
  const wp = matTiled('wallpaper', 1, 1);
  // It stands 3 cm out in front of the low part: that strip of white paper and the wood on its edge both run down to the floor (5576, 2817, 3103; user).
  const zp = K.KF + 0.002, foot = new THREE.BoxGeometry(K.partX[1] - K.partX[0] - 0.001, K.W - yFoot, K.basement - 0.004 - zp).translate((K.partX[0] + 0.001 + K.partX[1]) / 2, (K.W + yFoot) / 2, (K.basement - 0.004 + zp) / 2);
  ceilWall(root, [K.partX[0] + 0.001, K.W, zp], [K.partX[1], K.zR - 0.003], wp).name = 'partition';
  boxProjectUV(foot, 0.9, { grainAxis: 'y' }); { const m = new THREE.Mesh(foot, wp); m.castShadow = m.receiveShadow = true; m.name = 'partitionFoot'; root.add(m); }      // below the wing floor only as deep as the basement
  slab(root, [K.partX[0] - 0.0005, yFoot, K.KF - 0.0065], [K.partX[1] + 0.0004, K.ceil(0, K.KF) + 0.005, K.KF + 0.0035], wood(), { grain: 'y' }).name = 'partitionEdge';      // 1 cm deep, as wide as the partition and flush with its paper (3101, 2817): the paper shows from every side but its own
  mosaicStrip(root);
  ctx.radioMount = { z: 0.970, y: K.CT + 0.292 };               // 3091: 0.831 to 1.104, 2.566 to 2.686

  buildCounter(root);
  paperTowel(root);

  solid(app, [K.partX[1], K.F, K.KB - 0.03], [K.bulkX, K.CT, K.zR]);
  solid(app, [K.xR, K.F, K.KF - 0.02], [K.partX[1], K.CEIL, K.zR]);
  return { base, col, up };
}

// -------------------------------------------------------------------- counter
// One piece of laminate from the partition to the front wall, notched around the drop-in range (3098),
// laminate front edge with the thin wood line along its top corner (2338, 3107).
function buildCounter(root) {
  const front = K.KB - 0.028, back = K.zR - 0.002, th = 0.036;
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
  worldUV(g, 0.40);
  const counter = new THREE.Mesh(g, mat('counterMontanaDusk')); counter.name = 'counter';
  counter.castShadow = true; counter.receiveShadow = true;
  root.add(counter);
  const line = lmat('birchEdge');
  for (const [a, b] of [[x0, r0], [r1, x1]]) slab(root, [a, K.CT - 0.0042, front - 0.0004], [b, K.CT + 0.0003, front + 0.0014], line, { cast: false });
}

// mosaic strip on the partition: 26 tiles of an inch from the wood trim to the wall, six courses, no profile on top, only a thin line of white caulk all round (5576, 7879)
function mosaicStrip(root) {
  const U = 0.0259, h = 0.1530, z0 = K.KF + 0.0050, z1 = Math.min(K.zR - 0.001, z0 + 26 * U), y = K.CT + 0.0028, x = K.partX[1], m = mat('mosaic').clone();
  for (const k of ['map', 'normalMap', 'roughnessMap']) { const t = m[k] = m[k].clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; const n = (z1 - z0) / U / 9; t.repeat.set(n, 1); t.offset.set(1 - n % 1, 0); t.needsUpdate = true; }      // counted from the aisle's end
  const s = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, h), m); s.rotation.y = Math.PI / 2; s.position.set(x + 0.0032, y + h / 2, (z0 + z1) / 2); s.receiveShadow = true; s.name = 'mosaicStrip'; root.add(s);
  slab(root, [x - 0.001, K.CT, z0], [x + 0.0030, y + h, z1], lmat('blackMatte'), { cast: false });
  const caulk = lmat('jointBead'), bead = (a, b) => slab(root, a, b, caulk, { cast: false, tile: 0.5 }); bead([x - 0.001, y + h, z0 - 0.0026], [x + 0.0036, y + h + 0.0030, z1]); bead([x - 0.001, K.CT - 0.001, z0 - 0.0026], [x + 0.0044, y, z1]); bead([x - 0.001, y - 0.001, z0 - 0.0026], [x + 0.0036, y + h + 0.001, z0]);
}

// -------------------------------------------------------------------- sink tilt-out: white tray as wide as the opening, in it a sponge and the sink's basket strainer; under each end a small steel hinge (3107)
function spongeTray(run, pivot, h, w, [cx, yLow]) {
  const L = w - 0.008, D = 0.052, H = 0.078, t = 0.0022, y0 = 0.0290, yT = y0 + H, white = new THREE.MeshStandardMaterial({ name: 'trayPlastic', color: 0xeef1f3, roughness: 0.32 });
  // one thin moulding: its back upright on the front's inner side, the bottom rounded into both walls, the inner wall lower and leaning out, a rolled lip all round; the ends are closed (owner, 722: as wide as the opening)
  const sec = [[-0.0008, yT], [-0.0008, y0 + 0.010], ...Array.from({ length: 6 }, (_, i) => { const a = (i + 1) / 6 * Math.PI / 2; return [-0.0008 - 0.010 * (1 - Math.cos(a)), y0 + 0.010 - 0.010 * Math.sin(a)]; }), ...Array.from({ length: 6 }, (_, i) => { const a = i / 5 * 1.25; return [-D + 0.016 - 0.010 * Math.sin(a), y0 + 0.010 - 0.010 * Math.cos(a)]; }), [-D - 0.002, y0 + H * 0.66]];
  const off = (k) => sec.map(([z, y], i) => { const a = sec[Math.max(0, i - 1)], b = sec[Math.min(sec.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [z + (b[1] - a[1]) / l * k, y - (b[0] - a[0]) / l * k]; }), ring = [...off(0), ...off(t).reverse()], sh = new THREE.Shape(ring.map(([z, y]) => new THREE.Vector2(z, y)));
  const skin = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }).rotateY(Math.PI / 2).scale(1, 1, -1), I = skin.index; if (I) skin.setIndex(I); skin.translate(-L / 2, 0, 0);
  { const p = skin.attributes.position; for (let i = 0; i < p.count; i += 3) { const v = [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]); p.setXYZ(i + 1, ...v[2]); p.setXYZ(i + 2, ...v[1]); } skin.computeVertexNormals(); }
  const endShape = new THREE.Shape(sec.map(([z, y]) => new THREE.Vector2(z, y))), end = (x) => { const g = new THREE.ExtrudeGeometry(endShape, { depth: t, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x + t / 2, 0, 0); return g; };
  const lip = (a, b, r = 0.0018) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CapsuleGeometry(r, A.distanceTo(B), 3, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); return g.translate(...A.add(B).multiplyScalar(0.5).toArray()); };
  const zB = -0.0012, zI = -D - 0.002, yI = y0 + H * 0.66, X = L / 2 - t / 2, at0 = [0, 0, 0];
  const m = new THREE.Mesh(mergeAt([[skin, at0], [end(-X), at0], [end(X), at0], [lip([-X, yT, zB], [X, yT, zB]), at0], [lip([-X, yI, zI], [X, yI, zI]), at0], [lip([-X, yT, zB], [-X, yI, zI]), at0], [lip([X, yT, zB], [X, yI, zI]), at0]]), white); m.name = 'sinkTiltTray'; m.castShadow = m.receiveShadow = true; pivot.add(m);
  // it hangs on two screws in slots near its upper corners
  const steel = mat('stainless'), dark = lmat('blackMatte'), pan = new THREE.SphereGeometry(0.0042, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).rotateX(-Math.PI / 2), slot = new THREE.CapsuleGeometry(0.0030, 0.009, 4, 10).scale(1, 1, 0.06);
  for (const s of [-1, 1]) pivot.add(new THREE.Mesh(mergeAt([[pan, [s * (L / 2 - 0.022), yT - 0.015, -0.0032]]]), steel), new THREE.Mesh(mergeAt([[slot, [s * (L / 2 - 0.022), yT - 0.0185, -0.0031]]]), dark));
  // sponge: a cellulose cloth full of holes, stood up against the back
  { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let q = 5; const rnd = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; }; g.fillStyle = '#58aee4'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1500; i++) { const r = 1 + 6.5 * rnd() ** 4, x = rnd() * 256, y = rnd() * 256, e = 0.6 + rnd() * 0.5, a = rnd() * 3; for (const [u, v] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { g.fillStyle = `rgba(20,70,125,${0.25 + 0.4 * rnd()})`; g.beginPath(); g.ellipse(x + u, y + v, r, r * e, a, 0, 7); g.fill(); g.strokeStyle = 'rgba(190,228,250,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(x + u, y + v + 0.7, r, r * e, a, 0.3, 2.6); g.stroke(); } }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
    const geo = new THREE.BoxGeometry(0.112, 0.070, 0.024, 28, 18, 6), P = geo.attributes.position, U = geo.attributes.uv, N = geo.attributes.normal; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = 0.006, k = [[x, 0.056], [y, 0.035], [z, 0.012]].map(([v, e]) => Math.max(0, Math.abs(v) - e + r) * Math.sign(v)), l = Math.hypot(...k), f = l > r ? r / l - 1 : 0; const nx = Math.abs(N.getX(i)) > 0.5, ny = Math.abs(N.getY(i)) > 0.5; U.setXY(i, (nx ? z : x) / 0.055, (ny ? z : y) / 0.055);
      P.setXYZ(i, x + k[0] * f, y + k[1] * f + 0.0015 * Math.sin(x * 60), z + k[2] * f + 0.0035 * Math.sin(x * 38 + 0.6) + 0.0012 * Math.sin(y * 90)); } geo.computeVertexNormals();
    const sp = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ name: 'sponge', map, roughness: 1 })); sp.name = 'sponge'; sp.position.set(0.062, y0 + 0.040, -0.024); sp.rotation.set(0.20, 0.05, 0.06); sp.castShadow = sp.receiveShadow = true; pivot.add(sp); }
  // the sink's basket strainer, put away beside it: a steel cup with slots round it, a wide flange, a black rubber washer on its foot and the pull knob on its post
  { const g = new THREE.Group(); g.name = 'spareStrainer'; const V2 = (p) => p.map(([r, y]) => new THREE.Vector2(r, y)), cup = new THREE.LatheGeometry(V2([[0, -0.0200], [0.0170, -0.0198], [0.0215, -0.0180], [0.0240, -0.0130], [0.0258, -0.0030], [0.0275, -0.0006], [0.0360, 0.0002], [0.0385, 0.0010], [0.0388, 0.0020], [0.0370, 0.0018], [0.0270, 0.0008], [0.0250, -0.0010], [0.0232, -0.0125], [0.0205, -0.0165], [0, -0.0180]]), 40), slots = Array.from({ length: 14 }, (_, i) => [new THREE.BoxGeometry(0.0010, 0.0095, 0.0012).rotateX(0.18).translate(0, -0.0082, 0.0250).rotateY(i / 14 * Math.PI * 2), at0]);
    const post = new THREE.LatheGeometry(V2([[0, 0.0200], [0.0055, 0.0195], [0.0068, 0.0170], [0.0055, 0.0145], [0.0024, 0.0130], [0.0022, -0.0180]]), 18), foot = new THREE.LatheGeometry(V2([[0.0022, -0.0200], [0.0022, -0.0300], [0.0050, -0.0305], [0.0050, -0.0330], [0, -0.0335]]).reverse(), 18), washer = new THREE.TorusGeometry(0.0165, 0.0032, 10, 36).rotateX(Math.PI / 2).translate(0, -0.0225, 0);
    const shiny = mat('satinNickel').clone(); shiny.side = THREE.DoubleSide; shiny.name = 'strainerSteel'; for (const [geo, mt] of [[mergeAt([[cup, at0], [post, at0], [foot, at0]]), shiny], [mergeAt([[washer, at0], ...slots]), dark]]) { const o = new THREE.Mesh(geo, mt); o.castShadow = o.receiveShadow = true; g.add(o); }
    g.position.set(-0.052, y0 + 0.0415, -0.0245); g.rotation.set(-1.30, 0, 0.10); pivot.add(g); }
  // the two hinges, seen when it is open: a bent steel strip under each end of the tray, one leaf on the front, one on the lower edge of the opening, two screws in each
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.026), a = new THREE.Mesh(mergeAt([[boxGeo(0.040, 0.0125, 0.0012, { r: 0.0004 }), [x, 0.0195, -0.0007]], ...[-1, 1].map((k) => [pan, [x + k * 0.0125, 0.0200, -0.0013]])]), steel), b = new THREE.Mesh(mergeAt([[boxGeo(0.040, 0.0012, 0.0150, { r: 0.0004 }), [0, 0.0007, -0.0095]], ...[-1, 1].map((k) => [new THREE.SphereGeometry(0.0034, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1), [k * 0.0125, 0.0012, -0.0100]])]), steel);
    a.name = b.name = 'tiltHinge'; pivot.add(a); b.position.set(cx + x, yLow, 0); b.receiveShadow = a.receiveShadow = true; run.add(b); }
}

// -------------------------------------------------------------------- props
function paperTowel(root) {
  // wall-mounted under the cabinet, forward of the window: two wood plates, bronze arms, wood dowel (2338, 6178)
  const x0 = 0.761, x1 = 1.177, y = 2.838, wz = K.zR + 0.0032, z = wz - 0.075;      // wz: the wall's paper
  for (const x of [x0, x1]) {
    slab(root, [x - 0.022, y - 0.055, wz - 0.016], [x + 0.022, y + 0.055, wz], wood(), { grain: 'y', r: 0.003 });
    root.add(meshBox(0.018, 0.03, 0.064, lmat('pull'), [x, y, wz - 0.047], { r: 0.006 }));
  }
  const cyl = (r, l, m, seg = 28) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2), m); c.position.set((x0 + x1) / 2, y, z); c.castShadow = c.receiveShadow = true; root.add(c); return c; };
  cyl(0.011, x1 - x0, wood(), 14); cyl(0.056, 0.279, new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.95 }), 40);
  cyl(0.02, 0.286, lmat('birchEdge'), 20);
}
