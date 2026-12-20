// Face-to-face dinette, driver side (2340, 2818, 3077, 3095, 3102–3106, 3109–3117):
// all-wood bench boxes (low parts stay inside the basement walls), black /
// steel-grey channel-stitched cushions, table on a cream wall rail with ONE cream
// folding leg to the base of the footwell wall (no step under the table), rear-
// bench aisle face = flush drawer + 2 round speakers, front-bench aisle face = ONE
// black converter faceplate (furnace grille left, breakers behind a drop-down
// cover right) + round vent, front seat lifts to the water-heater bay, Greystokes
// wall panel around the EXIT window, black padded valance, TWO identical shallow
// lift-up uppers under the soffit, and the animated conversion to the 40×75 bed
// (leg folds flat, table drops onto cleats, 4 cushions laid crosswise, 3103).
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { Actuator, ease, seg, lerp } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { K, lmat, wood, makeRun, faceFrame, hollowBox, liftDoor, drawer, slab, solid, walkable, meshBox, boxGeo, mergeAt, plate } from './kit.js';
import { ZONES, OPENINGS } from '../../layout.js';

export const DINETTE = {
  rear: { x0: ZONES.rearBench.x[0], x1: ZONES.rearBench.x[1] },     // [-1.010, -0.401]
  front: { x0: ZONES.frontBench.x[0], x1: ZONES.frontBench.x[1] },  // [0.361, 0.996]
  zW: K.zL, zA: K.dinetteAisleZ,
};
const BZ = -K.basement;                    // basement wall line (inner face)

export function buildDinette(ctx) {
  const { app, root } = ctx;
  const G = 'Dinette';
  const zW = K.zL, zA = DINETTE.zA;
  const zMid = (zW + zA) / 2, zLen = zA - zW;
  const R = DINETTE.rear, Fr = DINETTE.front;
  const base = K.seatBase;
  const E19 = K.bedEdgeX - 0.019;                       // front face of the bed's fill panel: the front bench stops here
  const tableX = [R.x1 + 0.005, Fr.x0 - 0.005];
  ctx.breakers = { main: true, converter: true, kitchen: true, fridge: true, wh: true, ac: true };

  // ---------------------------------------------------------------- bench boxes: all Greystokes wood (3104–3106)
  // aisle faces are face frames; the rear bench drawer front sits INSIDE its frame, flush (user)
  const aisle = makeRun(root, '+z', zA);
  const rDrawer = [R.x0 + 0.05, R.x0 + 0.33, K.F + 0.05, base - 0.04];
  faceFrame(aisle, R.x0, R.x1, K.F, base, [rDrawer]).name = 'rearBenchFace';
  faceFrame(aisle, Fr.x0, E19, K.F, base, []).name = 'frontBenchFace';
  for (const [b, x1] of [[R, R.x1], [Fr, E19]]) {
    const isR = b === R;
    const tx = isR ? b.x1 - 0.019 : b.x0;                                                 // table-facing panel
    slab(root, [tx, K.F, BZ], [tx + 0.019, K.W, zA - 0.019], wood(), { grain: 'z' });
    slab(root, [tx, K.W, zW], [tx + 0.019, base, zA - 0.019], wood(), { grain: 'z' });
    // seat deck (hidden under the cushion): between the table panel and the back, behind the face frame
    const dx0 = isR ? b.x0 : Fr.x1 - 0.13, dx1 = isR ? b.x1 - 0.019 : x1 - 0.02;
    slab(root, [dx0, base - 0.018, zW], [dx1, base, zA - 0.019], lmat('birch'), { cast: false });
    solid(app, [b.x0, K.F, zW], [x1, K.seatTop, zA]);
  }
  // front bench back panel up to the bed overhang (2340), in front of the bed's fill panel
  slab(root, [E19 - 0.02, base, zW], [E19, K.CABUNDER - 0.02, zA], wood(), { grain: 'z' });

  // ---------------------------------------------------------------- footwell: aisle-level floor, no step (user).
  // The basement wall under the table is faced in the same wood; the wing top behind it stays
  // below the table so the table can drop to bed height.
  slab(root, [R.x1, K.F + 0.006, BZ], [Fr.x0, K.W, BZ + 0.012], wood(), { grain: 'x' }).name = 'footwellWall';
  walkable(app, [R.x1, K.F, BZ + 0.012], [Fr.x0, K.F + 0.006, zA]);                                 // footwell floor (aisle level)
  slab(root, [R.x1, K.W - 0.002, BZ - 0.035], [Fr.x0, K.W + 0.008, BZ + 0.014], wood(), { grain: 'x' }).name = 'footwellCap';   // caps the wing edge; clears the table in bed mode
  const tcx = (tableX[0] + tableX[1]) / 2;
  // light plywood bracket board on that wall under the table (3095) with a black pocket
  slab(root, [tcx - 0.11, K.F + 0.03, BZ + 0.012], [tcx + 0.11, K.W - 0.015, BZ + 0.03], lmat('birch'), { grain: 'y' }).name = 'tableBracketBoard';
  root.add(meshBox(0.12, 0.1, 0.006, lmat('blackMatte'), [tcx, K.F + 0.12, BZ + 0.034]));

  // ---------------------------------------------------------------- rear bench aisle face: flush drawer + 2 round speakers (3095, 2818)
  drawer({ run: aisle, x0: rDrawer[0] + 0.002, x1: rDrawer[1] - 0.002, y0: rDrawer[2] + 0.002, y1: rDrawer[3] - 0.002, depth: 0.36, z: -0.0205, id: 'dinette.benchDrawer', label: 'Dinette bench drawer', group: G });
  for (const sx of [R.x1 - 0.2, R.x1 - 0.08]) {
    const sp = new THREE.Group(); sp.position.set(sx, K.F + 0.16, 0.002); aisle.add(sp);
    sp.add(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 28), lmat('black')));
    sp.add(new THREE.Mesh(new THREE.CircleGeometry(0.045, 28), lmat('blackMatte')));
  }

  // ---------------------------------------------------------------- front bench aisle face: ONE black converter faceplate (3104–3106):
  // louvered furnace grille on its left half, breakers behind a bottom-hinged black cover on its right half
  const PW = 0.336, PH = 0.184, PZ = 0.010;
  const cp = new THREE.Group(); cp.name = 'converterPlate'; cp.position.set(0.663, K.F + 0.178, 0); aisle.add(cp);
  const plateBlack = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.5 });
  const face = plate(PW, PH, 0.012, 0.006, plateBlack); face.position.z = PZ; cp.add(face);
  // grille: louvers across a dark opening
  const grille = new THREE.Group(); grille.name = 'furnaceGrille'; grille.position.set(-0.084, -0.004, PZ); cp.add(grille);
  grille.add(meshBox(0.142, 0.15, 0.004, lmat('blackMatte'), [0, 0, 0.0015], { cast: false }));
  for (let i = 0; i < 13; i++) { const v = meshBox(0.13, 0.004, 0.006, lmat('black'), [0, -0.066 + i * 0.011, 0.005], { cast: false }); v.rotation.x = -0.45; grille.add(v); }
  ctx.furnaceGrille = grille;
  // breaker section
  const bp = new THREE.Group(); bp.name = 'breakerPanel'; bp.position.set(0.084, 0, PZ); cp.add(bp);
  bp.add(meshBox(0.148, 0.168, 0.004, new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: 0.6 }), [0, 0, 0.0015], { cast: false }));
  const brk = [['main', '30 MAIN'], ['converter', '15 CONV'], ['kitchen', '15 KITCHEN/MICRO'], ['fridge', '15 FRIDGE'], ['wh', '15 WTR HTR'], ['ac', '20 A/C']];
  let coverAct;
  brk.forEach(([k, nm], i) => {
    const bx = -0.052 + (i % 2) * 0.024, by = 0.05 - Math.floor(i / 2) * 0.045;
    const t = meshBox(0.02, 0.04, 0.006, new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.4 }), [bx, by, 0.0055], { cast: false }); bp.add(t);
    const toggle = meshBox(0.008, 0.012, 0.004, new THREE.MeshStandardMaterial({ color: 0x2c2c2e, roughness: 0.4 }), [bx, by + 0.005, 0.010], { cast: false }); bp.add(toggle);
    registerInteractable([t, toggle], {
      id: `power.breaker.${k}`, label: `Breaker ${nm}`, group: 'Power',
      action: () => { ctx.breakers[k] = !ctx.breakers[k]; playSfx('latch', bp, { zone: 'camper' }); },
      state: () => (ctx.breakers[k] ? 'ON' : 'OFF (tripped)'), verb: () => (ctx.breakers[k] ? 'Switch off' : 'Reset'),
      enabled: () => (coverAct.value > 0.6 ? true : 'Open the breaker panel cover first'),
    });
    app.onUpdate(() => { toggle.position.y = by + (ctx.breakers[k] ? 0.008 : -0.008); });
  });
  for (let i = 0; i < 8; i++) bp.add(meshBox(0.006, 0.012, 0.006, new THREE.MeshStandardMaterial({ color: [0x3a8ee6, 0xe0c020, 0xd03030, 0x30a050][i % 4], roughness: 0.4 }), [0.005 + i * 0.009, -0.06, 0.0065], { cast: false }));
  bp.add(meshBox(0.06, 0.075, 0.002, new THREE.MeshStandardMaterial({ color: 0xf0eee8, roughness: 0.6 }), [0.038, 0.035, 0.0045], { cast: false }));
  const coverPivot = new THREE.Group(); coverPivot.position.set(0, -0.084, 0.014); bp.add(coverPivot);
  const cover = meshBox(0.152, 0.17, 0.006, new THREE.MeshStandardMaterial({ color: 0x121213, roughness: 0.45 }), [0, 0.085, 0.003], { r: 0.003 }); coverPivot.add(cover);
  coverPivot.add(meshBox(0.12, 0.13, 0.002, new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.6 }), [0, 0.085, -0.0005], { cast: false }));   // breaker table sticker inside the cover (3106)
  coverAct = new Actuator({ duration: 0.6, ease: ease.inOutCubic, apply: (t) => { coverPivot.rotation.x = t * 1.75; }, onArrive: (tg) => playSfx(tg ? 'click' : 'thunk', bp, { zone: 'camper', volume: 0.4 }) });
  registerInteractable(cover, { id: 'power.breakerCover', label: 'Breaker / converter panel cover', group: 'Power', action: () => coverAct.toggle(), state: () => (coverAct.target > 0.5 ? 'Open' : 'Closed'), verb: () => (coverAct.target > 0.5 ? 'Close' : 'Open') });

  // ---------------------------------------------------------------- cushions: black / steel-grey / black, channel-stitched (3102–3105)
  const black = mat('leatherBlack'), grey = mat('leatherSteelGrey');
  const stitchM = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // kind 'seat': channels run front-to-back (lines across the width, spaced along the length) on top + front edge
  // kind 'back': channels run along the cushion length, stacked up its face (both faces)
  const banded = (w, h, len, kind, frontSign = 1) => {
    const g = new THREE.Group();
    const segs = [[0.36, black, 0], [0.28, grey, 0.001], [0.36, black, 0]];
    let z = -len / 2;
    for (const [f, m, inset] of segs) {
      const L = len * f, ov = inset ? 0.004 : 0;           // grey band tucks 1 mm inside the black ones where they overlap
      const c = new THREE.Mesh(boxGeo(w - 2 * inset, h - 2 * inset, L + ov, { r: Math.min(0.025, h / 2 - 0.002), tile: 0.5 }), m);
      c.position.z = z + L / 2; c.castShadow = c.receiveShadow = true; g.add(c);
      z += L;
    }
    const parts = [];
    if (kind === 'seat') {
      for (let zz = -len / 2 + 0.06; zz < len / 2 - 0.03; zz += 0.065) {
        parts.push([new THREE.PlaneGeometry(w - 0.06, 0.003).rotateX(-Math.PI / 2), [0, h / 2 + 0.0004, zz]]);
        parts.push([new THREE.PlaneGeometry(0.003, h - 0.05).rotateY(frontSign * Math.PI / 2), [frontSign * (w / 2 + 0.0004), 0, zz]]);
      }
    } else {
      for (let yy = -h / 2 + 0.05; yy < h / 2 - 0.03; yy += 0.065) for (const sx of [-1, 1]) parts.push([new THREE.PlaneGeometry(len - 0.06, 0.003).rotateY(sx * Math.PI / 2), [sx * (w / 2 + 0.0004), yy, 0]]);
    }
    const st = new THREE.Mesh(mergeAt(parts), stitchM); st.userData.noPick = true; st.renderOrder = 1; g.add(st);
    root.add(g);
    return g;
  };
  // seats
  const rs = banded(0.475, 0.11, zLen - 0.01, 'seat', 1); rs.position.set((R.x0 + 0.13 + R.x1 - 0.005) / 2, base + 0.055, zMid); rs.scale.x = (R.x1 - 0.005 - R.x0 - 0.13) / 0.475;
  const frontSeat = new THREE.Group(); frontSeat.position.set(Fr.x1 - 0.13, base, 0); root.add(frontSeat);   // hinge at the backrest
  const fsW = Fr.x1 - 0.13 - Fr.x0 - 0.005;
  const fs = banded(0.475, 0.11, zLen - 0.01, 'seat', -1); fs.position.set(-fsW / 2, 0.055, zMid); fs.scale.x = fsW / 0.475; frontSeat.add(fs);
  const lid = slab(frontSeat, [-(Fr.x1 - 0.13 - Fr.x0) + 0.021, -0.018, zW + 0.02], [0, 0.0, zA - 0.021], lmat('birch'));
  // backs (rear one against the bath wall, front one against the front bench back panel)
  const backs = [banded(0.10, 0.40, zLen - 0.02, 'back'), banded(0.10, 0.40, zLen - 0.02, 'back')];
  const up = [{ x: R.x0 + 0.08, y: base + 0.11 + 0.2, rz: 0.12 }, { x: E19 - 0.02 - 0.08, y: base + 0.11 + 0.2, rz: -0.12 }];
  const tableW = tableX[1] - tableX[0];
  const bed = [{ x: tableX[0] + tableW * 0.25, y: base + 0.05, rz: Math.PI / 2 }, { x: tableX[0] + tableW * 0.75, y: base + 0.05, rz: -Math.PI / 2 }];

  // ---------------------------------------------------------------- water-heater bay under the front seat (3115–3117)
  const wb = new THREE.Group(); root.add(wb);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.36, 28), new THREE.MeshStandardMaterial({ color: 0xd9dad6, roughness: 0.5, metalness: 0.2 }));
  tank.rotation.x = Math.PI / 2; tank.position.set((Fr.x0 + Fr.x1) / 2 - 0.05, K.F + 0.16, -0.39); wb.add(tank);
  for (const [dz, c] of [[-0.06, 0xc0392b], [0.06, 0x2e6fb5]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 8), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
    p.rotation.z = Math.PI / 2; p.position.set((Fr.x0 + Fr.x1) / 2 - 0.05, K.F + 0.29, -0.39 + dz); wb.add(p);
    const v = meshBox(0.03, 0.03, 0.03, mat('brass'), [Fr.x0 + 0.12, K.F + 0.29, -0.39 + dz]); wb.add(v);
    const h = meshBox(0.04, 0.006, 0.012, new THREE.MeshStandardMaterial({ color: dz < 0 ? 0xc0392b : 0x2e6fb5 }), [Fr.x0 + 0.12, K.F + 0.31, -0.39 + dz]); wb.add(h);
  }
  const duct = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 10, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0xb8b8b4, metalness: 0.7, roughness: 0.4 }));
  duct.position.set(Fr.x1 - 0.22, K.F + 0.12, -0.36); duct.rotation.y = Math.PI / 2; wb.add(duct);
  let conv;
  const seatAct = new Actuator({ duration: 0.9, ease: ease.inOutCubic, apply: (t) => { frontSeat.rotation.z = -t * 1.35; }, onArrive: (tg) => playSfx(tg ? 'click' : 'thunk', frontSeat, { zone: 'camper', volume: 0.5 }) });
  registerInteractable([lid, ...fs.children], {
    id: 'dinette.frontSeatLid', label: 'Front bench seat (lift for water-heater bay)', group: G,
    action: () => { if (conv.value > 0) return; seatAct.toggle(); },
    state: () => (seatAct.target > 0.5 ? 'Lifted' : 'Down'), verb: () => (seatAct.target > 0.5 ? 'Lower seat' : 'Lift seat'),
    enabled: () => (conv.value > 0 ? 'Convert the bed back to a dinette first' : true),
  });

  // ---------------------------------------------------------------- table on a cream wall rail + ONE cream folding leg (3095, 3110)
  const tW = tableW - 0.01, tD = 0.965;
  const tz0 = zW + 0.014, tz1 = tz0 + tD;
  const tzc = (tz0 + tz1) / 2;
  const table = new THREE.Group(); root.add(table);
  const top = new THREE.Mesh(boxGeo(tW, 0.03, tD, { r: 0.012, tile: 0.9, grain: 'z' }), lmat('tableTop'));
  top.castShadow = top.receiveShadow = true; table.add(top);
  for (const s of [-1, 1]) table.add(meshBox(tW + 0.004, 0.032, 0.008, lmat('edgeDark'), [0, 0, s * (tD / 2)], { cast: false }));
  for (const s of [-1, 1]) table.add(meshBox(0.008, 0.032, tD - 0.008, lmat('edgeDark'), [s * (tW / 2), 0, 0], { cast: false }));
  { const seam = new THREE.Mesh(new THREE.PlaneGeometry(tW - 0.1, 0.003).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3029, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); seam.position.set(0, 0.0152, tD / 2 - 0.12); seam.userData.noPick = true; table.add(seam); }
  const cream = new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.45, metalness: 0.3 });
  const rail = new THREE.Group(); rail.position.set(tcx, K.tableTop - 0.06, zW + 0.021); root.add(rail);
  rail.add(meshBox(0.34, 0.09, 0.02, new THREE.MeshStandardMaterial({ color: 0xece4d0, roughness: 0.5 }), [0, 0, 0]));
  rail.add(meshBox(0.26, 0.05, 0.004, new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.6 }), [0, -0.01, 0.011], { cast: false }));
  // hinge block + latch arm under the table, near its aisle edge; the leg runs diagonally to the base of the footwell wall
  const hz = tz1 - 0.13 - tzc, hy = -0.021;
  table.add(meshBox(0.05, 0.006, 0.05, cream, [0, -0.018, hz], { cast: false }));
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 10).rotateZ(Math.PI / 2), cream); arm.position.set(0.12, hy, hz); table.add(arm);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 8), lmat('black')); knob.position.set(0.225, hy, hz); table.add(knob);
  const legPivot = new THREE.Group(); legPivot.position.set(0, hy, hz); table.add(legPivot);
  const footW = new THREE.Vector3(tcx, K.F + 0.006, BZ + 0.05);
  const hingeW = new THREE.Vector3(tcx, K.tableTop - 0.015 + hy, tz0 + tD - 0.13);
  const legLen = hingeW.distanceTo(footW), legAng = Math.atan2(hingeW.z - footW.z, hingeW.y - footW.y);
  const leg = meshBox(0.024, legLen, 0.01, cream, [0, -legLen / 2, 0], { r: 0.003 }); legPivot.add(leg);
  legPivot.add(meshBox(0.03, 0.012, 0.016, lmat('black'), [0, -legLen + 0.006, 0]));                  // rubber foot
  const tablePose = (y) => table.position.set(tcx, y - 0.015, tzc);
  tablePose(K.tableTop);
  // cleats on the bench panels the table rests on as a bed (3102)
  for (const x of [tableX[0] + 0.01, tableX[1] - 0.01]) slab(root, [x - 0.01, base - 0.040, zW + 0.02], [x + 0.01, base - 0.03, zA - 0.03], wood(), { cast: false, grain: 'z' });   // stays above the wing floor
  const tableCollider = { on: true };
  solid(app, [tableX[0], K.tableTop - 0.05, zW], [tableX[1], K.tableTop + 0.01, tz1], { enabled: () => tableCollider.on });

  conv = new Actuator({
    duration: 5.0, ease: ease.linear,
    apply: (t) => {
      const a = ease.inOutCubic(seg(t, 0, 0.32)), b = ease.inOutCubic(seg(t, 0.25, 0.45)), c = ease.inOutCubic(seg(t, 0.64, 1));
      backs.forEach((bk, i) => {
        const u = up[i], d = bed[i], midY = K.tableTop + 0.16;
        bk.position.set(lerp(u.x, d.x, a), c > 0 ? lerp(midY, d.y, c) : lerp(u.y, midY, a), zMid);
        bk.rotation.set(0, 0, lerp(u.rz, d.rz, a));
      });
      legPivot.rotation.x = lerp(legAng, Math.PI / 2, b);              // leg folds flat under the table, toward the wall
      tablePose(lerp(K.tableTop, base, ease.inOutCubic(seg(t, 0.45, 0.66))) + Math.sin(seg(t, 0.4, 0.45) * Math.PI) * 0.02);
      tableCollider.on = t < 0.3;
    },
    onStart: () => playSfx('whoosh', table, { zone: 'camper', volume: 0.4 }),
    onArrive: () => playSfx('thunk', table, { zone: 'camper', volume: 0.6 }),
  });
  conv.apply(0, 0);
  registerInteractable([...backs, top], {
    id: 'dinette.bed', label: 'Dinette ↔ bed conversion', group: G,
    action: () => { if (seatAct.value > 0) seatAct.close(); conv.toggle(); },
    state: () => (conv.value === 0 ? 'Dinette' : conv.value === 1 ? 'Bed (40×75)' : 'Converting…'),
    verb: () => (conv.target > 0.5 ? 'Make dinette' : 'Make into bed'),
  });

  // ---------------------------------------------------------------- exactly TWO identical lift-up uppers, wall to wall (user, 2340, 3077):
  // the run spans from the bath front wall to the bed-opening wall and is split in half;
  // short doors (~9") tucked under the soffit, carcass ~12" deep
  const UB = 3.016, UT = K.upperTop, UFz = -0.875;
  const win = OPENINGS.windows.dinetteExit;
  const fx0 = K.bathX1 + 0.002, fx1 = K.bedEdgeX - 0.062;                // bath wall face → just shy of the bed-opening frame
  const mid = (fx0 + fx1) / 2, gap = 0.004;
  const ux = [[fx0 + 0.012, mid - gap / 2], [mid + gap / 2, fx1 - 0.012]];
  const up6 = makeRun(root, '+z', UFz);
  faceFrame(up6, fx0, fx1, UB - 0.012, UT, ux.map(([a, b]) => [a + 0.012, b - 0.012, UB + 0.014, UT - 0.014]));
  const uDepth = UFz - K.zL - 0.006;
  ux.forEach(([a, b], i) => {
    hollowBox(up6, a + 0.012, b - 0.012, UB + 0.014, UT - 0.014, uDepth, { shelves: [] });
    liftDoor({ run: up6, x0: a, x1: b, y0: UB, y1: UT, id: `dinette.upper${i + 1}`, label: `Dinette upper cabinet ${['(rear)', '(front)'][i]}`, group: G, pull: { len: 0.192, fromBottom: 0.03 } });
  });
  slab(up6, [fx0, UB - 0.024, -uDepth], [fx1, UB - 0.012, 0], wood());                                          // bottom, flush with the frame
  for (const ex of [fx0, fx1 - 0.018]) slab(up6, [ex, UB - 0.012, -uDepth], [ex + 0.018, UT, -0.019], wood(), { grain: 'y' });   // ends
  dishes(up6, ux[0][0] + 0.03, UB + 0.016, uDepth);   // 3109: bowls + plates in the dinette upper
  ctx.dinetteUppers = { x: [fx0, fx1], bottom: UB - 0.024, face: UFz, window: win.x };

  // ---------------------------------------------------------------- Greystokes wall panel around the EXIT window, up to the uppers (3104, 3110)
  const px0 = R.x0, px1 = K.bedEdgeX - 0.02, py0 = K.W, py1 = UB - 0.024;
  const shp = new THREE.Shape([new THREE.Vector2(px0, py0), new THREE.Vector2(px1, py0), new THREE.Vector2(px1, py1), new THREE.Vector2(px0, py1)]);
  const hole = new THREE.Path([new THREE.Vector2(win.x[0] - 0.04, win.y[0] - 0.04), new THREE.Vector2(win.x[0] - 0.04, win.y[1] + 0.04), new THREE.Vector2(win.x[1] + 0.04, win.y[1] + 0.04), new THREE.Vector2(win.x[1] + 0.04, win.y[0] - 0.04)]);
  shp.holes.push(hole);
  const pg = new THREE.ExtrudeGeometry(shp, { depth: 0.008, bevelEnabled: false });
  pg.translate(0, 0, zW + 0.002); pg.computeVertexNormals();
  const ppos = pg.attributes.position, puv = new Float32Array(ppos.count * 2);
  for (let i = 0; i < ppos.count; i++) { puv[i * 2] = ppos.getY(i) / 0.6; puv[i * 2 + 1] = ppos.getX(i) / 0.6; }
  pg.setAttribute('uv', new THREE.BufferAttribute(puv, 2));
  const wallPanel = new THREE.Mesh(pg, wood()); wallPanel.name = 'dinetteWallPanel'; wallPanel.receiveShadow = true; root.add(wallPanel);
  // black padded valance across the top of the window (3077, 3112)
  const val = meshBox(win.x[1] - win.x[0] + 0.14, 0.055, 0.12, lmat('padCharcoal'), [(win.x[0] + win.x[1]) / 2, win.y[1] + 0.03, zW + 0.072], { r: 0.026 });
  root.add(val);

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
