// Face-to-face dinette, driver side (2340, 2818, 3077, 3095, 3102–3106, 3109–3117, 5576):
// all-wood bench boxes standing on the wing-height vinyl platform, black / grey channel-stitched
// cushions, a round-cornered table on ONE cream folding leg, rear-bench aisle face = flush drawer +
// round register, front-bench aisle face = one black converter faceplate (furnace grille left,
// breakers behind a drop-down cover right) + round vent, two round speakers on the front bench's
// table side, front seat lifts to the water-heater bay, Greystokes panel around the EXIT window,
// arched black valance, two identical thin lift-up uppers wall to wall, and the animated
// conversion to the 40×75 bed (leg folds flat, table drops onto cleats, cushions crosswise, 3103).
import * as THREE from 'three';
import { mat, matTiled } from '../../core/materials.js';
import { Actuator, ease, seg, lerp } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { K, lmat, wood, makeRun, faceFrame, hollowBox, liftDoor, drawer, slab, solid, walkable, meshBox, boxGeo, mergeAt, plate } from './kit.js';
import { channelCushion, valance, worldUV } from './soft.js';
import { ZONES, OPENINGS } from '../../layout.js';

export const DINETTE = {
  rear: { x0: ZONES.rearBench.x[0], x1: ZONES.rearBench.x[1] },     // [-0.696, -0.087]
  front: { x0: ZONES.frontBench.x[0], x1: ZONES.frontBench.x[1] },  // [0.675, 1.275]
  zW: K.zL, zA: K.dinetteAisleZ,
};
const BZ = -K.basement;                    // basement wall line (inner face)

// thread dashes for the channel seams (3105)
let _thread = null;
function threadMat() {
  if (_thread) return _thread;
  const c = document.createElement('canvas'); c.width = 8; c.height = 32; const g = c.getContext('2d');
  g.clearRect(0, 0, 8, 32); g.fillStyle = '#fff'; g.fillRect(0, 3, 8, 21);
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 6);
  _thread = new THREE.MeshStandardMaterial({ name: 'cushionThread', color: 0x605e63, roughness: 0.8, map: t, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  return _thread;
}
/** three-band channel cushion as a group; `turn` rotates the puffed face (about z) from +y */
export function cushion(parent, w, h, len, { channels, turn = 0 }) {
  const g = new THREE.Group(); g.userData.mergeKids = true;
  const { bands, thread } = channelCushion(w, h, len, { channels });
  const M = [mat('leatherBlack'), mat('leatherSteelGrey'), mat('leatherBlack')];
  bands.forEach((b, i) => { b.rotateZ(turn); const m = new THREE.Mesh(b, M[i]); m.castShadow = m.receiveShadow = true; g.add(m); });
  thread.rotateZ(turn); const t = new THREE.Mesh(thread, threadMat()); t.userData.noPick = true; g.add(t);
  parent.add(g); return g;
}

export function buildDinette(ctx) {
  const { app, root } = ctx;
  const G = 'Dinette';
  const zW = K.zL, zA = DINETTE.zA;
  const zMid = (zW + zA) / 2, zLen = zA - zW;
  const R = DINETTE.rear, Fr = DINETTE.front;
  const base = K.seatBase, X1 = K.bulkX - 0.001, deckY = K.W + 0.005;
  const tableX = [R.x1 + 0.005, Fr.x0 - 0.005], tcx = (tableX[0] + tableX[1]) / 2;
  const vinyl = matTiled('vinylPlank', 1, 1);
  ctx.breakers = { main: true, converter: true, kitchen: true, fridge: true, wh: true, ac: true };

  // ---------------------------------------------------------------- vinyl platform between the benches, level from the wall to the aisle (3095, 3104)
  slab(root, [R.x1, K.W, zW + 0.002], [Fr.x0, deckY, zA], vinyl, { tile: 2.4, cast: false }).name = 'dinettePlatform';
  slab(root, [R.x1, K.W - 0.048, zA - 0.02], [Fr.x0, K.W, zA], vinyl, { tile: 2.4, cast: false }).name = 'dinettePlatformLip';     // vinyl wraps over the front edge
  slab(root, [R.x1, K.F + 0.006, zA - 0.075], [Fr.x0, K.W - 0.0485, zA - 0.055], wood(), { grain: 'x' });                       // recessed kick board
  walkable(app, [R.x1, K.F, zW], [Fr.x0, deckY, zA]);

  // ---------------------------------------------------------------- bench boxes: all Greystokes wood
  const aisle = makeRun(root, '+z', zA);
  const rDrawer = [R.x0 + 0.055, R.x0 + 0.375, K.F + 0.205, base - 0.035];
  faceFrame(aisle, R.x0 + 0.001, R.x1, K.F + 0.006, base, [rDrawer]).name = 'rearBenchFace';
  faceFrame(aisle, Fr.x0, X1, deckY, base, []).name = 'frontBenchFace';
  for (const [b, x1] of [[R, R.x1], [Fr, X1]]) {
    const isR = b === R, tx = isR ? b.x1 - 0.019 : b.x0;                                    // table-facing panel
    slab(root, [tx, deckY, zW], [tx + 0.019, base, zA - 0.019], wood(), { grain: 'z' });
    slab(root, [tx, K.F + 0.006, BZ], [tx + 0.019, deckY, zA - 0.019], wood(), { grain: 'z' });
    // seat deck between the table panel and the back (finished wood: it shows in the gaps between cushions)
    const dx0 = isR ? b.x0 + 0.001 : Fr.x1 - 0.13, dx1 = isR ? b.x1 - 0.019 : x1 - 0.001;
    slab(root, [dx0, base - 0.018, zW + 0.002], [dx1, base, zA - 0.019], wood(), { cast: false, grain: 'z' });
    solid(app, [b.x0, K.F, zW], [x1, K.seatTop, zA]);
  }

  // ---------------------------------------------------------------- rear bench aisle face: flush drawer (2818); its round register is in furnace.js
  drawer({ run: aisle, x0: rDrawer[0] + 0.002, x1: rDrawer[1] - 0.002, y0: rDrawer[2] + 0.002, y1: rDrawer[3] - 0.002, depth: 0.36, z: -0.0205, id: 'dinette.benchDrawer', label: 'Dinette bench drawer', group: G });

  // ---------------------------------------------------------------- front bench, table side: two round speakers stacked by the aisle corner + small lit socket (3095)
  const tside = makeRun(root, '-x', Fr.x0);                                                 // local x = world z
  ctx.dinetteSpeakers = [0.064, 0.176].map((dy) => {
    const sp = new THREE.Group(); sp.userData.static = true; sp.position.set(zA - 0.085, deckY + dy, 0.001); tside.add(sp);
    sp.add(new THREE.Mesh(new THREE.TorusGeometry(0.0475, 0.0055, 10, 44), lmat('black')));
    const cone = new THREE.Mesh(new THREE.LatheGeometry([[0.0465, 0.005], [0.023, 0.0024], [0.014, 0.0066], [0, 0.007]].map(([r, z]) => new THREE.Vector2(r, z)), 36).rotateX(Math.PI / 2), lmat('blackMatte')); sp.add(cone);
    return sp;
  });
  { const p = plate(0.036, 0.062, 0.006, 0.003, lmat('black')); p.position.set(zA - 0.185, deckY + 0.17, 0.006); tside.add(p);
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.0014, 10), new THREE.MeshStandardMaterial({ color: 0x0a2a10, emissive: 0x4dff6a, emissiveIntensity: 1.2 })); led.position.set(zA - 0.185, deckY + 0.153, 0.0066); tside.add(led); }

  // ---------------------------------------------------------------- front bench aisle face: ONE black converter faceplate (3104–3106)
  const PW = 0.336, PH = 0.184, PZ = 0.010;
  const cp = new THREE.Group(); cp.name = 'converterPlate'; cp.userData.static = true; cp.position.set(Fr.x0 + 0.255, deckY + 0.125, 0); cp.scale.set(1.06, 1, 1); aisle.add(cp);
  const plateBlack = new THREE.MeshStandardMaterial({ name: 'converterBlack', color: 0x151517, roughness: 0.5 });
  const face = plate(PW, PH, 0.012, 0.006, plateBlack); face.position.z = PZ; cp.add(face);
  // raised rim around the plate
  { const rim = new THREE.Shape(); const w2 = PW / 2, h2 = PH / 2; rim.moveTo(-w2, -h2); rim.lineTo(w2, -h2); rim.lineTo(w2, h2); rim.lineTo(-w2, h2); rim.closePath();
    const hp = new THREE.Path(), a = w2 - 0.011, b = h2 - 0.011; hp.moveTo(-a, -b); hp.lineTo(-a, b); hp.lineTo(a, b); hp.lineTo(a, -b); hp.closePath(); rim.holes.push(hp);
    const rg = new THREE.ExtrudeGeometry(rim, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelOffset: -0.002, bevelSegments: 2 }); rg.translate(0, 0, PZ - 0.001); cp.add(new THREE.Mesh(rg, plateBlack)); }
  // grille: louvers across a dark opening
  const grille = new THREE.Group(); grille.name = 'furnaceGrille'; grille.userData.static = true; grille.position.set(-0.084, 0, PZ); cp.add(grille);
  grille.add(meshBox(0.136, 0.148, 0.004, lmat('blackMatte'), [0, 0, 0.0015], { cast: false }));
  for (let k = 0; k < 13; k++) { const v = meshBox(0.13, 0.004, 0.006, lmat('black'), [0, -0.066 + k * 0.011, 0.005], { cast: false }); v.rotation.x = -0.45; grille.add(v); }
  ctx.furnaceGrille = grille;
  // breaker section
  const bp = new THREE.Group(); bp.name = 'breakerPanel'; bp.position.set(0.082, 0, PZ); cp.add(bp);
  bp.add(meshBox(0.142, 0.156, 0.004, new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: 0.6 }), [0, 0, 0.0015], { cast: false }));
  const brk = [['main', '30 MAIN'], ['converter', '15 CONV'], ['kitchen', '15 KITCHEN/MICRO'], ['fridge', '15 FRIDGE'], ['wh', '15 WTR HTR'], ['ac', '20 A/C']];
  let coverAct;
  brk.forEach(([k, nm], i) => {
    const bx = -0.052 + (i % 2) * 0.024, by = 0.05 - Math.floor(i / 2) * 0.045;
    const t = meshBox(0.02, 0.04, 0.006, new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.4 }), [bx, by, 0.0055], { cast: false }); bp.add(t);
    const toggle = meshBox(0.008, 0.012, 0.004, new THREE.MeshStandardMaterial({ color: 0x2c2c2e, roughness: 0.4 }), [bx, by + 0.005, 0.010], { cast: false }); toggle.userData.noMerge = true; bp.add(toggle);
    registerInteractable([t, toggle], {
      id: `power.breaker.${k}`, label: `Breaker ${nm}`, group: 'Power',
      action: () => { ctx.breakers[k] = !ctx.breakers[k]; playSfx('latch', bp, { zone: 'camper' }); },
      state: () => (ctx.breakers[k] ? 'ON' : 'OFF (tripped)'), verb: () => (ctx.breakers[k] ? 'Switch off' : 'Reset'),
      enabled: () => (coverAct.value > 0.6 ? true : 'Open the breaker panel cover first'),
    });
    app.onUpdate(() => { toggle.position.y = by + (ctx.breakers[k] ? 0.008 : -0.008); });
  });
  for (let i = 0; i < 8; i++) bp.add(meshBox(0.006, 0.012, 0.006, new THREE.MeshStandardMaterial({ color: [0x3a8ee6, 0xe0c020, 0xd03030, 0x30a050][i % 4], roughness: 0.4 }), [0.005 + i * 0.008, -0.056, 0.0065], { cast: false }));
  bp.add(meshBox(0.056, 0.075, 0.002, new THREE.MeshStandardMaterial({ color: 0xf0eee8, roughness: 0.6 }), [0.036, 0.03, 0.0045], { cast: false }));
  const coverPivot = new THREE.Group(); coverPivot.position.set(0, -0.078, 0.014); bp.add(coverPivot);
  const cover = meshBox(0.143, 0.157, 0.006, new THREE.MeshStandardMaterial({ color: 0x121213, roughness: 0.45 }), [0, 0.079, 0.003], { r: 0.003 }); coverPivot.add(cover);
  coverPivot.add(meshBox(0.115, 0.125, 0.002, new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.6 }), [0, 0.079, -0.0005], { cast: false }));   // breaker table sticker inside the cover (3106)
  coverAct = new Actuator({ duration: 0.6, ease: ease.inOutCubic, apply: (t) => { coverPivot.rotation.x = t * 1.75; }, onArrive: (tg) => playSfx(tg ? 'click' : 'thunk', bp, { zone: 'camper', volume: 0.4 }) });
  registerInteractable(cover, { id: 'power.breakerCover', label: 'Breaker / converter panel cover', group: 'Power', action: () => coverAct.toggle(), state: () => (coverAct.target > 0.5 ? 'Open' : 'Closed'), verb: () => (coverAct.target > 0.5 ? 'Close' : 'Open') });

  // ---------------------------------------------------------------- cushions (3102–3105, 5576): channels run the length of the bench,
  // black / grey / black along it; seats puff up, backs puff toward the table
  const SH = K.seatTop - base, BH = 0.385, BT = 0.105;
  const seatW = R.x1 + 0.004 - (R.x0 + BT + 0.012);
  const rs = cushion(root, seatW, SH, zLen - 0.006, { channels: 7 }); rs.position.set(R.x1 + 0.004 - seatW / 2, base + SH / 2 + 0.001, zMid); rs.userData.static = true;
  const frontSeat = new THREE.Group(); const hingeX = Fr.x1 - 0.13; frontSeat.position.set(hingeX, base, 0); root.add(frontSeat);   // hinge at the backrest
  const fsW = X1 - BT - 0.012 - (Fr.x0 - 0.004);
  const fs = cushion(frontSeat, fsW, SH, zLen - 0.006, { channels: 7 }); fs.position.set(Fr.x0 - 0.004 + fsW / 2 - hingeX, SH / 2 + 0.001, zMid);
  const lid = slab(frontSeat, [Fr.x0 + 0.021 - hingeX, -0.018, zW + 0.02], [0, 0.0, zA - 0.021], wood(), { grain: 'z' });
  const backs = [cushion(root, BH, BT, zLen - 0.012, { channels: 6, turn: -Math.PI / 2 }), cushion(root, BH, BT, zLen - 0.012, { channels: 6, turn: Math.PI / 2 })];
  const upY = K.seatTop + BH / 2 - 0.012;
  const up = [{ x: R.x0 + 0.078, y: upY, rz: 0.11 }, { x: X1 - 0.078, y: upY, rz: -0.11 }];
  const tableW = tableX[1] - tableX[0];
  const bed = [{ x: tableX[0] + tableW * 0.25, y: base + BT / 2, rz: Math.PI / 2 }, { x: tableX[0] + tableW * 0.75, y: base + BT / 2, rz: -Math.PI / 2 }];

  // ---------------------------------------------------------------- water-heater bay under the front seat (3115–3117)
  const wb = new THREE.Group(); wb.userData.static = true; root.add(wb);
  const bx = (Fr.x0 + Fr.x1) / 2 - 0.05;
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.36, 28), new THREE.MeshStandardMaterial({ color: 0xd9dad6, roughness: 0.5, metalness: 0.2 }));
  tank.rotation.x = Math.PI / 2; tank.position.set(bx, K.F + 0.21, -0.39); wb.add(tank);
  for (const [dz, c] of [[-0.06, 0xc0392b], [0.06, 0x2e6fb5]]) {
    const pm = new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 });
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 8), pm); p.rotation.z = Math.PI / 2; p.position.set(bx, K.F + 0.385, -0.39 + dz); wb.add(p);
    wb.add(meshBox(0.03, 0.03, 0.03, mat('brass'), [Fr.x0 + 0.12, K.F + 0.385, -0.39 + dz]), meshBox(0.04, 0.006, 0.012, pm, [Fr.x0 + 0.12, K.F + 0.405, -0.39 + dz]));
  }
  const duct = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 10, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0xb8b8b4, metalness: 0.7, roughness: 0.4 }));
  duct.position.set(Fr.x1 - 0.22, K.F + 0.17, -0.36); duct.rotation.y = Math.PI / 2; wb.add(duct);
  let conv;
  const seatAct = new Actuator({ duration: 0.9, ease: ease.inOutCubic, apply: (t) => { frontSeat.rotation.z = -t * 1.2; }, onArrive: (tg) => playSfx(tg ? 'click' : 'thunk', frontSeat, { zone: 'camper', volume: 0.5 }) });
  registerInteractable([lid, ...fs.children.slice(0, 3)], {
    id: 'dinette.frontSeatLid', label: 'Front bench seat (lift for water-heater bay)', group: G,
    action: () => { if (conv.value > 0) return; seatAct.toggle(); },
    state: () => (seatAct.target > 0.5 ? 'Lifted' : 'Down'), verb: () => (seatAct.target > 0.5 ? 'Lower seat' : 'Lift seat'),
    enabled: () => (conv.value > 0 ? 'Convert the bed back to a dinette first' : true),
  });

  // ---------------------------------------------------------------- table: round aisle corners, dark edge band, inlaid border line (2340, 3077, 5576)
  const tW = tableW - 0.02, tD = 0.965, tz0 = zW + 0.014, tz1 = tz0 + tD, tzc = (tz0 + tz1) / 2, TT = 0.03;
  const table = new THREE.Group(); root.add(table);
  const outline = (inset, r, r2) => { const s = new THREE.Shape(), a = tW / 2 - inset, b = tD / 2 - inset; s.moveTo(-a, b - r2); s.quadraticCurveTo(-a, b, -a + r2, b); s.lineTo(a - r2, b); s.quadraticCurveTo(a, b, a, b - r2); s.lineTo(a, -b + r); s.absarc(a - r, -b + r, r, 0, -Math.PI / 2, true); s.lineTo(-a + r, -b); s.absarc(-a + r, -b + r, r, -Math.PI / 2, -Math.PI, true); s.closePath(); return s; };
  const tg = new THREE.ExtrudeGeometry(outline(0, 0.105, 0.015), { depth: TT - 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelOffset: -0.003, bevelSegments: 3, curveSegments: 20 });
  tg.rotateX(-Math.PI / 2); tg.translate(0, -TT / 2 + 0.003, 0);
  { const p = tg.attributes.position, n = tg.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const side = Math.abs(n.getY(i)) < 0.6; uv[i * 2] = (side ? p.getX(i) + p.getZ(i) : p.getZ(i)) / 0.9; uv[i * 2 + 1] = (side ? p.getY(i) : p.getX(i)) / 0.9; } tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  const top = new THREE.Mesh(tg, [lmat('tableTop'), lmat('edgeDark')]); top.castShadow = top.receiveShadow = true; table.add(top);
  { const o = outline(0.062, 0.05, 0.012); o.holes.push(new THREE.Path(outline(0.0642, 0.048, 0.01).getPoints(16)));
    const ln = new THREE.Mesh(new THREE.ShapeGeometry(o, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3029, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); ln.position.y = TT / 2 + 0.0002; ln.userData.noPick = true; table.add(ln); }
  // wall side: wood cap over a cream bracket frame (seen when the table is down, 3102, 3110)
  const cream = new THREE.MeshStandardMaterial({ name: 'tableCream', color: 0xe6dcc4, roughness: 0.45, metalness: 0.3 });
  const by = K.tableTop - TT - 0.001, wallZ = zW + 0.0105;
  slab(root, [tcx - 0.19, by - 0.022, wallZ], [tcx + 0.19, by, wallZ + 0.05], wood(), { grain: 'x', r: 0.003 }).name = 'tableWallCap';
  for (const [a, b, c, d] of [[-0.155, 0.155, -0.045, -0.024], [-0.155, -0.137, -0.16, -0.045], [0.137, 0.155, -0.16, -0.045]]) slab(root, [tcx + a, by + c, wallZ], [tcx + b, by + d, wallZ + 0.022], cream);
  // light plywood board on the wall below it with a black pocket (3095)
  slab(root, [tcx - 0.11, deckY, wallZ], [tcx + 0.11, by - 0.16, wallZ + 0.016], lmat('birch'), { grain: 'y' }).name = 'tableBracketBoard';
  root.add(meshBox(0.12, 0.1, 0.006, lmat('blackMatte'), [tcx, deckY + 0.075, wallZ + 0.02]));
  // hinge plate, release bar with black grips, and the single leg down to the platform at the foot of the wall
  const hz = tz0 + 0.38 - tzc, hy = -TT / 2 - 0.012;
  table.add(meshBox(0.11, 0.005, 0.16, cream, [0, -TT / 2 - 0.0026, hz], { cast: false }), meshBox(0.036, 0.022, 0.04, cream, [0, hy - 0.004, hz], { r: 0.003 }));
  const barC = new THREE.CatmullRomCurve3([[-0.03, hy, hz], [-0.032, hy, hz + 0.26], [-0.022, hy, hz + 0.3], [0.022, hy, hz + 0.3], [0.032, hy, hz + 0.26], [0.03, hy, hz]].map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.15);
  table.add(new THREE.Mesh(new THREE.TubeGeometry(barC, 60, 0.005, 8), cream));
  for (const sx of [-0.03, 0.03]) { const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.05, 14).rotateX(Math.PI / 2), lmat('black')); grip.position.set(sx, hy, hz + 0.235); table.add(grip); }
  const legPivot = new THREE.Group(); legPivot.position.set(0, hy - 0.004, hz); table.add(legPivot);
  const footW = new THREE.Vector3(tcx, deckY, tz0 + 0.10), hingeW = new THREE.Vector3(tcx, K.tableTop - TT / 2 + hy - 0.004, hz + tzc);
  const legLen = hingeW.distanceTo(footW), legAng = Math.atan2(hingeW.z - footW.z, hingeW.y - footW.y);
  legPivot.add(meshBox(0.03, legLen, 0.014, cream, [0, -legLen / 2, 0], { r: 0.003 }), meshBox(0.036, 0.012, 0.02, lmat('black'), [0, -legLen + 0.006, 0]));
  const tablePose = (y) => table.position.set(tcx, y - TT / 2, tzc);
  tablePose(K.tableTop);
  // cleats on the bench panels carry the table as a bed (3104)
  for (const x of [tableX[0] + 0.006, tableX[1] - 0.006]) slab(root, [x - 0.011, base - TT - 0.022, zW + 0.02], [x + 0.011, base - TT - 0.001, zA - 0.03], wood(), { cast: false, grain: 'z' });
  const tableCollider = { on: true };
  // reaches into both benches so there is no pocket to fall into at the wall; as a bed the same span is solid at deck height
  solid(app, [R.x1 - 0.05, deckY + 0.01, zW - 0.02], [Fr.x0 + 0.05, K.tableTop + 0.01, tz1], { enabled: () => tableCollider.on });
  solid(app, [R.x1 - 0.05, K.F, zW - 0.02], [Fr.x0 + 0.05, K.seatTop, zA], { enabled: () => !tableCollider.on });

  conv = new Actuator({
    duration: 5.0, ease: ease.linear,
    apply: (t) => {
      const a = ease.inOutCubic(seg(t, 0, 0.32)), b = ease.inOutCubic(seg(t, 0.25, 0.45)), c = ease.inOutCubic(seg(t, 0.64, 1));
      backs.forEach((bk, i) => {
        const u = up[i], d = bed[i], midY = K.tableTop + 0.16;
        bk.position.set(lerp(u.x, d.x, a), c > 0 ? lerp(midY, d.y, c) : lerp(u.y, midY, a), zMid);
        bk.rotation.set(0, 0, lerp(u.rz, d.rz, a));
      });
      legPivot.rotation.x = lerp(legAng, -Math.PI / 2, b);              // leg swings flat under the table, toward the aisle
      tablePose(lerp(K.tableTop, base, ease.inOutCubic(seg(t, 0.45, 0.66))) + Math.sin(seg(t, 0.4, 0.45) * Math.PI) * 0.02);
      tableCollider.on = t < 0.3;
    },
    onStart: () => playSfx('whoosh', table, { zone: 'camper', volume: 0.4 }),
    onArrive: () => playSfx('thunk', table, { zone: 'camper', volume: 0.6 }),
  });
  conv.apply(0, 0);
  registerInteractable([...backs.flatMap((b) => b.children.slice(0, 3)), top], {
    id: 'dinette.bed', label: 'Dinette ↔ bed conversion', group: G,
    action: () => { if (seatAct.value > 0) seatAct.close(); conv.toggle(); },
    state: () => (conv.value === 0 ? 'Dinette' : conv.value === 1 ? 'Bed (40×75)' : 'Converting…'),
    verb: () => (conv.target > 0.5 ? 'Make dinette' : 'Make into bed'),
  });

  // ---------------------------------------------------------------- exactly TWO identical lift-up uppers, wall to wall (user, 2340, 3077):
  // short doors (~9") tucked under the soffit, carcass ~12" deep, papered underside
  const UT = 3.230, UB = 3.003, UFz = K.DUF;
  const win = OPENINGS.windows.dinetteExit;
  const fx0 = K.bathX1 + 0.002, fx1 = K.bulkX - 0.002, mid = (fx0 + fx1) / 2;
  const ux = [[fx0 + 0.014, mid - 0.014], [mid + 0.014, fx1 - 0.014]];
  const up6 = makeRun(root, '+z', UFz);
  faceFrame(up6, fx0, fx1, UB - 0.010, UT, ux.map(([a, b]) => [a + 0.012, b - 0.012, UB + 0.014, UT - 0.014]));
  const uDepth = UFz - K.zL - 0.032;                                      // stops short of the window's trim frame
  ux.forEach(([a, b], i) => {
    hollowBox(up6, a + 0.012, b - 0.012, UB + 0.014, UT - 0.014, uDepth, { shelves: [] });
    liftDoor({ run: up6, x0: a, x1: b, y0: UB, y1: UT, id: `dinette.upper${i + 1}`, label: `Dinette upper cabinet ${['(rear)', '(front)'][i]}`, group: G, pull: { len: 0.16, fromBottom: 0.032 } });
  });
  slab(up6, [fx0, UB - 0.022, -uDepth], [fx1, UB - 0.010, 0], wood());
  slab(up6, [fx0 + 0.002, UB - 0.0245, -uDepth + 0.001], [fx1 - 0.002, UB - 0.0222, -0.026], matTiled('wallpaper', 1, 1), { tile: 0.9, cast: false }).name = 'upperUnderside';
  dishes(up6, ux[0][0] + 0.03, UB + 0.026, uDepth);   // 3109: bowls + plates in the dinette upper
  ctx.dinetteUppers = { x: [fx0, fx1], bottom: UB - 0.0245, top: UT, face: UFz, window: win.x };

  // ---------------------------------------------------------------- Greystokes wall panel around the EXIT window, platform to uppers (3104, 3110)
  const px0 = K.bathX1 + 0.001, px1 = K.bulkX - 0.001, py0 = deckY, py1 = K.CEIL - 0.004;
  const shp = new THREE.Shape([new THREE.Vector2(px0, py0), new THREE.Vector2(px1, py0), new THREE.Vector2(px1, py1), new THREE.Vector2(px0, py1)]);
  const wo = 0.045;                          // the window's trim flange (~65 mm) laps over the panel edge
  shp.holes.push(new THREE.Path([new THREE.Vector2(win.x[0] - wo, win.y[0] - wo), new THREE.Vector2(win.x[0] - wo, win.y[1] + wo), new THREE.Vector2(win.x[1] + wo, win.y[1] + wo), new THREE.Vector2(win.x[1] + wo, win.y[0] - wo)]));
  const pg = new THREE.ExtrudeGeometry(shp, { depth: 0.003, bevelEnabled: false });
  pg.translate(0, 0, zW + 0.0015); pg.computeVertexNormals();
  const ppos = pg.attributes.position, puv = new Float32Array(ppos.count * 2);
  for (let i = 0; i < ppos.count; i++) { puv[i * 2] = ppos.getY(i) / 0.6; puv[i * 2 + 1] = ppos.getX(i) / 0.6; }
  pg.setAttribute('uv', new THREE.BufferAttribute(puv, 2));
  const wallPanel = new THREE.Mesh(pg, wood()); wallPanel.name = 'dinetteWallPanel'; wallPanel.receiveShadow = true; root.add(wallPanel);

  // ---------------------------------------------------------------- arched black valance between the cabinet and the window (2340, 3077, 3112)
  const v = valance(win.x[1] - win.x[0] + 0.19, { depth: 0.125, hEnd: 0.16, hMid: 0.078 });
  const vg = new THREE.Group(); vg.name = 'dinetteValance'; vg.userData.static = true; vg.position.set((win.x[0] + win.x[1]) / 2, UB - 0.0255, zW + 0.0105); root.add(vg);
  for (const [g, m] of [[v.board, mat('leatherBlack')], [v.liner, mat('leatherSteelGrey')], [v.piping, mat('leatherSteelGrey')]]) { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; vg.add(q); }

  return { conv, table, seatAct };
}

function dishes(run, x0, y0, depth) {
  const plateM = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.25 });
  const pg = new THREE.CylinderGeometry(0.12, 0.1, 0.012, 28);
  for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(pg, plateM); p.position.set(x0 + 0.14, y0 + 0.01 + i * 0.013, -depth / 2); run.add(p); }
  const bg = new THREE.CylinderGeometry(0.075, 0.045, 0.06, 20, 1, true);
  const bm = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.3, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(bg, bm); b.position.set(x0 + 0.36, y0 + 0.035 + i * 0.03, -depth / 2); run.add(b); }
}
