// Face-to-face dinette, driver side (2340, 2818, 3077, 3095, 3102–3106, 3109–3117, 5576):
// all-wood bench boxes standing on the wing-height vinyl platform, black / grey channel-stitched
// cushions, a round-cornered table that slides up and down a cream frame on the wall, one leg under it, rear-bench aisle face = drawer front lying on it +
// round register, front-bench aisle face = the converter's one-piece panel (converter.js) + round vent, a speaker over a vent on the front bench's table side, another vent opposite;
// the front bench's cushions come off and its loose birch panel slides back over the water heater (frontbay.js), Greystokes panel around the EXIT window,
// arched black valance, two identical thin lift-up uppers wall to wall, and the animated
// conversion to the 40×75 bed (the table slides down level with the benches, cushions crosswise, 3103).
import * as THREE from 'three';
import { mat, matTiled } from '../../core/materials.js';
import { Actuator, ease, seg, lerp } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { boxProjectUV } from '../../core/geom.js';
import { K, lmat, wood, woodDark, ply, makeRun, faceFrame, hollowBox, liftDoor, drawer, slab, solid, walkable, boxGeo, mergeAt, layTiles, roundVent } from './kit.js';
import { dinetteUpperGoods } from './kitchen/cabinet-goods.js';
import { channelCushion, cushionVinyl, valance, hangValance } from './soft.js';
import { ZONES, OPENINGS } from '../../layout.js';
import { converterPanel, CONVERTER } from './converter.js';
import { buildFrontBay } from './frontbay.js';
import { outlet } from './radio-wall.js';
import { speakerGeo, speakerMesh } from './speaker.js';

export const DINETTE = {
  rear: { x0: ZONES.rearBench.x[0], x1: ZONES.rearBench.x[1] },     // [-0.636, -0.040]
  front: { x0: ZONES.frontBench.x[0], x1: ZONES.frontBench.x[1] },  // [0.731, 1.305]
  zW: K.zL, zA: K.dinetteAisleZ,
};
const BZ = -K.basement;                    // basement wall line (inner face)

/** rounded rectangle as a Shape, lower left corner at x, y */
const roundedPath = (x, y, w, h, r) => { const p = new THREE.Shape(); p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h); p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); return p; };

let _tan = null, _cream = null;
/** Three-band channel cushion as a group; `turn` rotates the stitched face (about z) from +y. `under`: 'tan' = the seats' cloth underside, which shows as a band a centimetre high below the vinyl (3104, 3105, 3106); 'cream' = the plain back of the seat backs inside its black border (3112) */
export function cushion(parent, w, h, len, { channels, turn = 0, flip = false, seed = 1, under = null, rEnd, down }) {
  const g = new THREE.Group(); g.userData.mergeKids = true; const low = under === 'tan' ? 0.010 : 0;
  const { sheet, side } = channelCushion(w, h - low, len, { channels, flip, seed, rEnd, down });
  const tone = ['black', 'grey', 'black'], put = (geo, m) => { if (low) geo.translate(0, low / 2, 0); geo.rotateZ(turn); const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  if (low) { const b = boxGeo(w - 0.008, low + 0.010, len, { r: 0.0022, tile: 0.4 }), P = b.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < 0) P.setY(i, P.getY(i) + 0.0006 * Math.sin(P.getX(i) * 60) + 0.0006); put(b.translate(0, -h / 2 + 0.0050 - low / 2 + 0.0060, 0), _tan ||= new THREE.MeshStandardMaterial({ name: 'cushionUnderside', color: 0x574a37, roughness: 0.95 })).name = 'cushionUnderside'; }
  if (under === 'cream') { const b = boxGeo(w - 0.050, 0.0016, len - 0.050, { r: 0.0007, tile: 0.4 }).translate(0, -h / 2 - 0.0001, 0); g.userData.back = put(b, _cream ||= new THREE.MeshStandardMaterial({ name: 'cushionBack', color: 0xcbbd99, roughness: 0.55 })); g.userData.back.name = 'cushionBack'; g.userData.back.visible = false; }
  sheet.forEach((b, i) => put(b, cushionVinyl(tone[i]))); side.forEach((b, i) => put(b, cushionVinyl(tone[i])));
  parent.add(g); return g;
}

export function buildDinette(ctx) {
  const { app, root } = ctx;
  const G = 'Dinette';
  const zW = K.zL, zA = DINETTE.zA;
  const zMid = (zW + zA) / 2, zLen = zA - zW;
  const R = DINETTE.rear, Fr = DINETTE.front;
  const base = K.seatBase, X1 = K.bulkX - 0.001, deckY = K.dinPlat;
  const tableX = [R.x1 + 0.005, Fr.x0 - 0.005], tcx = (tableX[0] + tableX[1]) / 2;
  const vinyl = matTiled('vinylPlank', 1, 1);
  ctx.breakers = { main: true, converter: true, kitchen: true, fridge: true, wh: true, ac: true };

  // ---------------------------------------------------------------- vinyl platform between the benches, level from the wall to the aisle (3095, 3104)
  // a thin shelf with a full round nose, 4.4 cm lower than the step beside it and open underneath: the aisle's floor runs on below it (3104, 3095)
  layTiles(slab(root, [R.x1 - 0.015, deckY - 0.030, zW - 0.012], [Fr.x0 + 0.015, deckY, zA], vinyl, { tile: 2.4, r: 0.0149 }), 'x', [R.x1 - 0.3, zA - 0.208]).name = 'dinettePlatform';
  walkable(app, [R.x1, K.F, zW], [Fr.x0, deckY, zA]);
  // at either end it stands on a short upright board fixed to the bench, 3.3 cm behind the bench's face (3104, 3095: measured on the floor, 3.5 and 3.4 cm wide or a little more; 2818)
  const PROP = { w: 0.038, z: zA - 0.033, t: 0.019 }; for (const [x, q] of [[R.x1, 1], [Fr.x0, -1]]) slab(root, [Math.min(x, x + q * PROP.w), K.F + 0.0055, PROP.z - PROP.t], [Math.max(x, x + q * PROP.w), deckY - 0.0295, PROP.z], ply(), { grain: 'y' }).name = 'platformProp';

  // ---------------------------------------------------------------- bench boxes: all Greystokes wood
  const aisle = makeRun(root, '+z', zA);
  const rDrawer = [R.x0 + 0.069, R.x1 - 0.096, 1.707, 1.918];      // the opening: the front laps 12 mm over it all round
  faceFrame(aisle, R.x0 + 0.001, R.x1, K.F + 0.006, base, [rDrawer]).name = 'rearBenchFace';
  const LT = 0.018, LAP = 0.0006, ZS = -0.7000;                                                   // the front bench's lid lies on its box, its edge shows as a strip under the cushion (3104-3106, 3116; user), a hair proud of the box and over its upper edge: a joint left open drew a dotted line of light (owner's picture, 2026-12-29). ZS: behind it the deck is fixed (3115)
  faceFrame(aisle, Fr.x0, X1, K.stepTop - 0.025, base - LT - 0.0003, [CONVERTER.hole]).name = 'frontBenchFace';      // runs on behind the step's rounded edge: no dark slit there
  slab(aisle, [Fr.x0, K.F + 0.006, -0.019], [Fr.x0 + 0.050, K.stepTop - 0.025, 0], ply(), { grain: 'y' }).name = 'frontBenchCorner';      // it reaches the floor in the 3 cm between the bench's corner and the step (3095)
  for (const [b, x1] of [[R, R.x1], [Fr, X1]]) {
    const isR = b === R, tx = isR ? b.x1 - 0.019 : b.x0;                                    // table-facing panel
    slab(root, [tx, deckY, zW], [tx + 0.019, isR ? base : base - LT - 0.0003, zA - 0.019], ply(), { grain: 'y' });      // its grain stands upright (3095)
    slab(root, [tx, K.F + 0.006, BZ], [tx + 0.019, deckY, zA - 0.019], ply(), { grain: 'y' });
    // seat deck: raw birch on both benches, a wood edge on its table side (3110, 3115); behind the front bench's lid it is fixed
    slab(root, [isR ? b.x0 + 0.001 : b.x0 + 0.0020, base - LT, zW + 0.002], [isR ? b.x1 - 0.019 : x1 - 0.001, base, isR ? zA - 0.019 : ZS - 0.0010], lmat('birch'), { cast: false, grain: 'z' }).name = 'benchDeck';
    if (!isR) slab(root, [b.x0 - 0.0002, base - LT - 0.0014, zW + 0.002], [b.x0 + 0.0021, base - 0.0002, ZS - 0.0006], ply(), { cast: false, grain: 'z' });
    solid(app, [b.x0, K.F, zW], [x1, K.seatTop, zA]);
  }

  // ---------------------------------------------------------------- white beads in the joints, the moulding on the front wall, the strips that hold the seat backs, the bars that carry the table as a bed
  { const parts = [], seams = [], box = (a, b) => parts.push([new THREE.BoxGeometry(b[0] - a[0], b[1] - a[1], b[2] - a[2]), a.map((v, i) => (v + b[i]) / 2)]), BR = 0.0032, WX = K.bulkX, up = (x, z, y0, y1) => { parts.push([new THREE.CylinderGeometry(BR, BR, y1 - y0, 8, 1, true), [x, (y0 + y1) / 2, z]]); seams.push([[x, y0, z], [x, y1, z]]); };
    parts.push([boxGeo(0.0050, 0.0100, K.bedPostZ - zW - 0.0045, { r: 0.0018 }), [WX - 0.0021, 2.1750, (K.bedPostZ + zW + 0.0045) / 2]]);                 // moulding across the front wall above the seat, as far as the post of the bed opening (3104, 3105, 3109, 3115)
    box([WX - 0.0022, base, zW + 0.0045], [WX + 0.0005, 2.1702, zW + 0.0140]); box([K.bathX1 - 0.0005, base, zW + 0.0045], [K.bathX1 + 0.0022, 3.0640, zW + 0.0140]);      // corner strips: below the moulding (3109), and the wall with the clock up to the cabinet (3102, 3077)
    const end = (...q) => parts.push([new THREE.SphereGeometry(BR, 8, 6), q]), along = (a, b) => { parts.push([new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, BR, 8), [0, 0, 0]]); end(...a); end(...b); seams.push([a, b]); };
    const NR = 0.0149, nose = new THREE.Curve(); nose.getPoint = (t, v = new THREE.Vector3()) => { const a = Math.PI / 2 - t * 1.62; return v.set(0, Math.sin(a) * (NR + 0.0018), Math.cos(a) * (NR + 0.0018)); };      // over the platform's round front edge, down to the middle of its front (3104, 3095)
    along([Fr.x0 + 0.0170, K.stepTop + 0.0018, zA + 0.0020], [WX - 0.0010, K.stepTop + 0.0018, zA + 0.0020]);                                                                        // front bench on the step (3106)
    for (const [x, q] of [[R.x1, 1], [Fr.x0, -1]]) { const X = x + q * 0.0018; along([X, deckY + 0.0018, zW + 0.006], [X, deckY + 0.0018, zA - NR]); parts.push([new THREE.TubeGeometry(nose, 12, BR, 8), [X, deckY - NR, zA - NR]]); { const e = nose.getPoint(1); end(X, deckY - NR + e.y, zA - NR + e.z); } up(X, zW + 0.0062, deckY, base - 0.051); }      // both benches on the platform and in the corners at the wall (3095, 3104, 3110)
    for (const [x, q] of [[R.x1, 1], [Fr.x0, -1]]) { const X = x + q * 0.0018, Z = PROP.z + 0.0018, y = K.F + 0.0060; up(X, Z, y, deckY - 0.029); along([X, y + 0.0018, Z], [x + q * PROP.w, y + 0.0018, Z]); }      // in the corner beside the boards that carry the platform, and along their feet (3104, 3095)
    up(Fr.x0 + 0.0462, zA + 0.0018, K.F + 0.006, K.stepTop - 0.030); up(WX - 0.0020, zA + 0.0020, K.stepTop, base - LT);                                                              // beside the bench's corner from the floor to the step (3095); the bench's face at the front wall (3104)
    const m = new THREE.Mesh(mergeAt(parts), lmat('jointBead')); m.name = 'dinetteBeads'; DINETTE.beads = seams;      // from where to where each runs (tests/joints.test.mjs)
    m.receiveShadow = true; root.add(m);
    // short strips of tan webbing, stapled to both end walls behind the seat backs: they show when the backs lie in the bed (3102, 3109, 3105)
    const TX = [[K.bathX1, 1, -0.348, 2.3475], [K.bathX1, 1, -1.095, 2.3455], [WX, -1, -0.326, 2.3560], [WX, -1, -1.076, 2.3600]], tape = new THREE.Mesh(mergeAt(TX.map(([x, q, z, y]) => [new THREE.BoxGeometry(0.0016, 0.095, 0.025), [x + q * 0.0008, y, z]])), new THREE.MeshStandardMaterial({ name: 'backWebbing', color: 0xb0a274, roughness: 0.85 })); tape.name = 'backWebbing'; tape.receiveShadow = true; root.add(tape);
    const st = new THREE.Mesh(mergeAt(TX.flatMap(([x, q, z, y]) => [-0.037, 0.001, 0.038].map((d) => [new THREE.BoxGeometry(0.0006, 0.0013, 0.0150), [x + q * 0.0018, y + d, z]]))), mat('steelGalv')); st.receiveShadow = true; root.add(st);
    // an oak bar at the wall end of either bench: the table lies on them as a bed (3110). Seen from 2 to 11 cm off the wall; it no longer shows 55 cm off it in 3095: 30 cm long is inferred
    for (const [x0, x1] of [[R.x1 - 0.0005, R.x1 + 0.0280], [Fr.x0 - 0.0280, Fr.x0 + 0.0005]]) slab(root, [x0, base - 0.0510, zW + 0.020], [x1, base - 0.0315, zW + 0.320], wood(), { grain: 'z', r: 0.0015 }).name = 'tableCleat'; }

  // ---------------------------------------------------------------- rear bench aisle face: the drawer's front lies on the panel like the doors, all its thickness proud (3104; user); its round register is in furnace.js
  drawer({ run: aisle, x0: rDrawer[0] - 0.012, x1: rDrawer[1] + 0.012, y0: rDrawer[2] - 0.012, y1: rDrawer[3] + 0.012, depth: 0.36, id: 'dinette.benchDrawer', label: 'Dinette bench drawer', group: G });

  // ---------------------------------------------------------------- on the benches' table sides: a speaker, the same as by the bed, and below it a round vent of the kind in the aisle's faces, with screws; opposite them,
  // on the rear bench, another vent (owner, 2026-12-29; 3095 brightened shows the slats and three screws, 3104 the rear bench's shiny rim, 3116 speaker and vent from behind: no duct leads to that one)
  { const zs = zA - 0.112, y = 1.8765, SR = 0.0775 / 0.0740, g = speakerGeo(), sp = new THREE.Group(); sp.position.set(Fr.x0 - 0.0006, y, zs); sp.rotation.set(0, -Math.PI / 2, 0.07 * Math.PI); sp.scale.setScalar(SR); sp.name = 'dinetteSpeaker'; sp.userData.static = true;
    for (const [q, m] of [[mergeAt([[g.ring, [0, 0, 0]], [g.cone, [0, 0, 0]]]), speakerMesh()], [g.screws, mat('steelGalv')]]) { const k = new THREE.Mesh(q, m); k.receiveShadow = true; sp.add(k); } root.add(sp); ctx.dinetteSpeakers = [sp];
    for (const [x, s, h] of [[Fr.x0, -1, 1.7205], [R.x1, 1, 1.8765]]) { const v = roundVent(0.0705, { slant: -0.75, screws: [1 / 6, 5 / 6, 1.5], head: mat('steelGalv') }); v.name = 'benchVent'; v.position.set(x, h, zs); v.rotation.y = s * Math.PI / 2; root.add(v); } }
  const tside = makeRun(root, '-x', Fr.x0);                                                 // local x = world z
  outlet(app, tside, zA - 0.239, 1.8875, { id: 'outlet.dinette', label: 'Dinette outlet (GFCI)', group: G });

  // ---------------------------------------------------------------- front bench aisle face: the converter's one-piece black panel (converter.js)
  converterPanel(ctx, aisle);

  // ---------------------------------------------------------------- cushions (3102–3105, 3085): channels run the length of the bench,
  // black / light grey / black along it; the seats fill the whole bench and the backs stand on them
  const SH = K.seatTop - base, BH = 0.378, BT = 0.105;
  const seatW = R.x1 + 0.004 - (R.x0 + 0.003);
  const rs = cushion(root, seatW, SH, zLen - 0.006, { channels: 8, flip: true, seed: 2, under: 'tan' }); rs.position.set(R.x1 + 0.004 - seatW / 2, base + SH / 2 + 0.001, zMid); rs.userData.static = true;
  const fsW = X1 - 0.003 - (Fr.x0 - 0.004), fsAt = [Fr.x0 - 0.004 + fsW / 2, base + SH / 2 + 0.001, zMid];
  const fs = cushion(root, fsW, SH, zLen - 0.006, { channels: 8, seed: 5, under: 'tan' }); fs.position.set(...fsAt);
  // the loose birch panel over the opening, with its finger hole; its two outer edges are of the bench's dark wood (3115, 3116)
  const lidG = new THREE.Group(); lidG.name = 'frontSeat'; root.add(lidG); let lid;
  { const [lx0, lx1, lz0, lz1] = [Fr.x0 + 0.0020, X1 - 0.0010, ZS, zA - 0.0020], sh = new THREE.Shape([[lx0, -lz1], [lx1, -lz1], [lx1, -lz0], [lx0, -lz0]].map((q) => new THREE.Vector2(...q))); sh.holes.push(new THREE.Path().absarc(Fr.x0 + 0.034 + 0.030, -(ZS + 0.236), 0.0125, 0, Math.PI * 2, true));
    const g = new THREE.ExtrudeGeometry(sh, { depth: LT, bevelEnabled: false, curveSegments: 14 }).rotateX(-Math.PI / 2).translate(0, base - LT, 0); boxProjectUV(g, 0.6, { grainAxis: 'z' }); lid = new THREE.Mesh(g, lmat('birch')); lid.castShadow = lid.receiveShadow = true; lid.name = 'frontSeatLid'; lid.userData.lid = 'dinette.frontSeatLid'; lidG.add(lid);
    const edge = new THREE.Mesh(mergeAt([[boxGeo(X1 - 0.0007 - Fr.x0 + LAP, LT + 0.0016, 0.0140 + LAP, { grain: 'x' }), [(Fr.x0 + X1 - 0.0007 - LAP) / 2, base - LT / 2 - 0.0006, zA - 0.0070 + LAP / 2]], [boxGeo(0.0140 + LAP, LT + 0.0016, lz1 - lz0 - 0.0117, { grain: 'z' }), [Fr.x0 + 0.0070 - LAP / 2, base - LT / 2 - 0.0006, (lz0 + lz1) / 2 - 0.00615]]]), ply()); edge.castShadow = edge.receiveShadow = true; edge.name = 'frontSeatLidEdge'; lidG.add(edge); }
  { // the raw wood frame round the opening that carries it, 4.5 cm high, less over the breakers' bay (3115-3117)
    const y1 = base - LT, y0 = y1 - 0.045, [x0, x1, z0, z1] = [Fr.x0 + 0.0192, X1 - 0.0010, ZS - 0.0360, zA - 0.0192], [ix0, ix1, iz0, iz1] = [0.7640, 1.2660, ZS + 0.0020, -0.2360];
    for (const [a, b, lift] of [[[x0, z0], [x1, iz0], 0], [[x0, iz1], [x1, z1], 0.0165], [[x0, iz0], [ix0, iz1], 0], [[ix1, iz0], [x1, iz1], 0]]) slab(root, [a[0], y0 + lift, a[1]], [b[0], y1, b[1]], lmat('birch'), { cast: false }).name = 'frontSeatFrame'; }
  const BL = 0.945, backs = [cushion(root, BH, BT, BL, { channels: 5, turn: -Math.PI / 2, seed: 8, under: 'cream', rEnd: 0.038, down: 0.046 }), cushion(root, BH, BT, BL, { channels: 5, turn: Math.PI / 2, seed: 11, under: 'cream', rEnd: 0.038, down: 0.046 })];      // five channels each, their ends boxier than the seats': round at the front, then straight to the back (3102, 3104; owner, 2026-12-29: "this shape is looking pretty odd")
  const upY = K.seatTop + BH / 2 - 0.012;
  const up = [{ x: R.x0 + 0.078, y: upY, rz: 0.11 }, { x: X1 - 0.078, y: upY, rz: -0.11 }];
  const tableW = tableX[1] - tableX[0];
  const bed = [{ x: tableX[0] + 0.0030 + BH / 2, y: base + BT / 2, rz: Math.PI / 2, ry: 0.005 }, { x: tableX[1] - 0.0010 - BH / 2, y: base + BT / 2 + 0.0004, rz: -Math.PI / 2, ry: -0.004 }], bedZ = zW + 0.0735 + BL / 2;      // the two in the middle lie against the frame on the wall, end as far out as the table and 3 cm beyond the seats, with a gap between them, not quite straight (3102, 3104)

  // ---------------------------------------------------------------- equipment under the front seat (3115-3117): frontbay.js. As in the photos both cushions come off (here they are put on the table), then
  // the birch panel is lifted and pushed back onto the fixed part of the deck
  const bay = buildFrontBay(root, { x0: Fr.x0, x1: K.bulkX, zA, base });
  let conv;
  let t = 0, c = 0;      // how far the bench is open, how far the bed is made: as given to apply(), because headspace.js poses actuators without moving them
  const seatPose = () => { // both cushions and the panel for the two movements
    const e = (a, b) => ease.inOutCubic(seg(t, a, b)), a = ease.inOutCubic(seg(c, 0, 0.32)), d = ease.inOutCubic(seg(c, 0.64, 1)), midY = K.tableTop + 0.16;
    backs.forEach((bk, i) => { const u = up[i], q = bed[i]; bk.position.set(lerp(u.x, q.x, a), d > 0 ? lerp(midY, q.y, d) : lerp(u.y, midY, a), lerp(zMid, bedZ, a)); bk.rotation.set(0, lerp(0, q.ry, a), lerp(u.rz, q.rz, a)); bk.userData.back.visible = (c > 0.01 && c < 0.99) || t > 0.01; });
    if (t > 0) { const bk = backs[1], up1 = e(0, 0.18), over = e(0.12, 0.40), dn = e(0.58, 0.74), hi = K.tableTop + 0.36; bk.position.set(lerp(up[1].x, tcx, over), lerp(lerp(up[1].y, hi, up1), K.tableTop + SH + BT / 2 + 0.0040, dn), zMid - 0.004); bk.rotation.z = lerp(up[1].rz, -Math.PI / 2, over); }
    const s1 = e(0.24, 0.40), s2 = e(0.34, 0.58), s3 = e(0.54, 0.64); fs.position.set(lerp(fsAt[0], tcx, s2), lerp(lerp(fsAt[1], K.tableTop + 0.090 + SH / 2, s1), K.tableTop + SH / 2 + 0.0010, s3), zMid);
    const l1 = e(0.60, 0.72), l2 = e(0.68, 1); lidG.position.set(0, l1 * (LT + 0.0006), -l2 * 0.4760); bay.visible = t > 0.001;
  };
  let seatAct = null, bedNext = false;
  seatAct = new Actuator({ duration: 3.0, ease: ease.linear, apply: (k) => { t = k; seatPose(); }, onArrive: (tg) => { playSfx(tg ? 'click' : 'thunk', lidG, { zone: 'camper', volume: 0.5 }); if (!tg && bedNext) { bedNext = false; conv.toggle(); } } });
  registerInteractable([lid, ...fs.children], {
    id: 'dinette.frontSeatLid', label: 'Front bench (cushions off, panel back: water-heater bay)', group: G,
    action: () => { if (conv.value > 0) return; seatAct.toggle(); },
    state: () => (seatAct.target > 0.5 ? 'Open' : 'Closed'), verb: () => (seatAct.target > 0.5 ? 'Close' : 'Open'),
    enabled: () => (conv.value > 0 ? 'Convert the bed back to a dinette first' : true),
  });

  // ---------------------------------------------------------------- table: all four corners round (3077), edge of oak like the top, inlaid border line (2340, 3077, 5576)
  const tW = tableW - 0.02, tz0 = zW + 0.0725, tz1 = -0.158, tD = tz1 - tz0, tzc = (tz0 + tz1) / 2, TT = 0.03;      // its rear edge runs down in front of the frame on the wall, its front edge stands 3 cm over the benches (3077, 3104)
  const table = new THREE.Group(); root.add(table);
  const outline = (inset, r) => { const s = new THREE.Shape(), a = tW / 2 - inset, b = tD / 2 - inset; s.moveTo(-a, b - r); s.absarc(-a + r, b - r, r, Math.PI, Math.PI / 2, true); s.lineTo(a - r, b); s.absarc(a - r, b - r, r, Math.PI / 2, 0, true); s.lineTo(a, -b + r); s.absarc(a - r, -b + r, r, 0, -Math.PI / 2, true); s.lineTo(-a + r, -b); s.absarc(-a + r, -b + r, r, -Math.PI / 2, -Math.PI, true); s.closePath(); return s; };
  const tg = new THREE.ExtrudeGeometry(outline(0, 0.105), { depth: TT - 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelOffset: -0.003, bevelSegments: 3, curveSegments: 20 });
  tg.rotateX(-Math.PI / 2); tg.translate(0, -TT / 2 + 0.003, 0);
  { // the top: two flame-figured boards side by side (3115, 2340). The edge: the same oak, its grain running along it and round the corners (3095, 5576, 3104); the underside is a dark brown sheet (3095)
    const p = tg.attributes.position, n = tg.attributes.normal, uv = new Float32Array(p.count * 2), R = 0.105, a = tW / 2 - R, b = tD / 2 - R, arc = R * Math.PI / 2;
    const along = (x, z) => { const X = Math.max(-a, Math.min(a, x)), Z = Math.max(-b, Math.min(b, z)), q = Math.atan2(z - Z, x - X); // how far round the edge: x, z on the rounded outline
      if (z >= b + R - 0.004 && Math.abs(x) <= a) return a - x; if (x <= -a - R + 0.004 && Math.abs(z) <= b) return 2 * a + arc + b - z; if (z <= -b - R + 0.004 && Math.abs(x) <= a) return 2 * a + 2 * arc + 2 * b + x + a; if (x >= a + R - 0.004 && Math.abs(z) <= b) return 4 * a + 3 * arc + 2 * b + z + b;
      return x > 0 && z > 0 ? -R * (Math.PI / 2 - q) : x < 0 && z > 0 ? 2 * a + R * (q - Math.PI / 2) : x < 0 ? 2 * a + arc + 2 * b + R * (q + Math.PI) : 4 * a + 2 * arc + 2 * b + R * (q + Math.PI / 2); };
    for (let i = 0; i < p.count; i++) { const side = Math.abs(n.getY(i)) < 0.98; uv[i * 2] = side ? along(p.getX(i), p.getZ(i)) / 0.6 : (p.getZ(i) + 0.6) / 0.6; uv[i * 2 + 1] = side ? 0.31 + p.getY(i) / 0.6 : (p.getX(i) + 0.395) * 0.75 / 0.6; }
    for (let t = 0; t < p.count; t += 3) { const u = [0, 1, 2].map((k) => uv[(t + k) * 2]), m = Math.max(...u); if (m - Math.min(...u) > 2) for (let k = 0; k < 3; k++) if (m - u[k] > 2) uv[(t + k) * 2] += (4 * (a + b) + 4 * arc) / 0.6; }      // the triangle where the way round closes
    tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); const [lids, rim] = tg.groups; tg.clearGroups(); tg.addGroup(0, lids.count / 2, 1); tg.addGroup(lids.count / 2, lids.count / 2 + rim.count, 0); }      // the lower lid comes first
  const top = new THREE.Mesh(tg, [lmat('tableTop'), lmat('tableUnder')]); top.castShadow = top.receiveShadow = true; table.add(top);
  { // inlaid line: a rectangle with square corners (3077, 5576), drawn with soft sides so that it fades with distance instead of breaking up into dots
    const N = 64, d = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { const q = Math.abs((i + 0.5) / N - 0.5) * 0.016; d.set([255, 255, 255, 255 * THREE.MathUtils.smoothstep(0.0026 - q, 0, 0.0012)], i * 4); }
    const t = new THREE.DataTexture(d, N, 1); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 16; t.needsUpdate = true;
    const lm = new THREE.MeshStandardMaterial({ name: 'tableInlay', color: 0x33291f, map: t, transparent: true, opacity: 0.85, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), a = tW / 2 - 0.072, b = tD / 2 - 0.080;
    for (const [x, z, len, turn] of [[-a, 0, 2 * b, 0], [a, 0, 2 * b, 0], [0, -b, 2 * a, 1], [0, b, 2 * a, 1]]) { const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.016, len + 0.004).rotateX(-Math.PI / 2), lm); if (turn) ln.rotation.y = Math.PI / 2; ln.position.set(x, TT / 2 + 0.0004, z); ln.receiveShadow = true; ln.userData.noPick = true; table.add(ln); } }
  // ---- what carries it: a "Dream Dinette" by Cass Hudson Co. (sticker, 3110). On the wall a wooden box with a cap and on it an upright frame of cream steel, its sides
  // folded forward into channels. In them runs a plate that hangs under the table's rear edge: the table goes down with it in a straight line and stays level. Pushed
  // right down the plate stands on the platform (up it ends 1.977 above the ground, 35 cm higher; the way down to the benches is 35 cm, too). A leg from the frame's foot
  // to a slide under the table, held in its middle by a link from the plate's top, half as long as the leg: so the leg's end always stays right under the table and
  // travels outward in its rail while the table sinks (3095 shows all of it raised; owner: "the support slides down the part on the wall"). All places: 3095, 3102, 3104, 3110
  const cream = new THREE.MeshStandardMaterial({ name: 'tableCream', color: 0xd9caae, roughness: 0.45, metalness: 0.1 });
  const W0 = zW + 0.0045, BOX = W0 + 0.044, FT = 2.1625, FH = 0.1973, LIP = 0.022, put = (g, m, name, to = root) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; to.add(o); return o; };      // W0: the wall's panel; BOX: front of the wooden box; FT: top of the frame; FH: half its width
  const B3 = (x0, x1, y0, y1, z0, z1) => [new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]], sheet = (sh, z, t = 0.0015) => [new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 6 }), [0, 0, z]];
  slab(root, [tcx - 0.2525, deckY, W0], [tcx + 0.2525, 2.1995, BOX], ply(), { grain: 'y' }).name = 'tableWallBox';
  for (const q of [-1, 1]) slab(root, [tcx + q * 0.2525 - 0.0022, deckY, W0], [tcx + q * 0.2525 + 0.0022, 2.1995, BOX + 0.0004], wood(), { grain: 'y', tile: 0.12, cast: false }).name = 'tableWallBox';      // its edges are a little lighter (3110)
  slab(root, [tcx - 0.2575, 2.1990, W0], [tcx + 0.2575, 2.2195, W0 + 0.050], wood(), { grain: 'x', r: 0.0035 }).name = 'tableWallCap';
  slab(root, [tcx - 0.0145, 2.2190, W0 - 0.0005], [tcx - 0.0055, OPENINGS.windows.dinetteExit.inner.y[0] - 0.050, W0 + 0.0030], wood(), { grain: 'y', tile: 0.12, cast: false }).name = 'wallBatten';      // strip over the panel's joint, from the window's trim down to the cap (3104, 3110)
  { // frame: back sheet with its window and the small notch over it, sides and top folded forward, their edges once more inward
    const sh = roundedPath(tcx - FH, deckY, 2 * FH, FT - deckY, 0.002), w = 0.145, y0 = 1.680, y1 = 2.088, r = 0.018, h = new THREE.Path(); h.moveTo(tcx - w + r, y0); h.lineTo(tcx + w - r, y0); h.absarc(tcx + w - r, y0 + r, r, -Math.PI / 2, 0, false); h.lineTo(tcx + w, y1 - r); h.absarc(tcx + w - r, y1 - r, r, 0, Math.PI / 2, false);
    h.lineTo(tcx + 0.0075, y1); h.lineTo(tcx + 0.0075, y1 + 0.003); h.lineTo(tcx - 0.0075, y1 + 0.003); h.lineTo(tcx - 0.0075, y1); h.lineTo(tcx - w + r, y1); h.absarc(tcx - w + r, y1 - r, r, Math.PI / 2, Math.PI, false); h.lineTo(tcx - w, y0 + r); h.absarc(tcx - w + r, y0 + r, r, Math.PI, Math.PI * 1.5, false); sh.holes.push(h);
    put(mergeAt([sheet(sh, BOX - 0.0003), ...[-1, 1].flatMap((q) => { const o = tcx + q * FH, i = o - q * 0.0015, k = o - q * 0.0062; return [B3(Math.min(o, i), Math.max(o, i), deckY, FT, BOX, BOX + LIP), B3(Math.min(o, k), Math.max(o, k), deckY, FT, BOX + LIP - 0.0015, BOX + LIP)]; }),
      B3(tcx - FH, tcx + FH, FT - 0.0015, FT, BOX, BOX + LIP), B3(tcx - FH, tcx + FH, FT - 0.0100, FT, BOX + LIP - 0.0015, BOX + LIP + 0.0002), ...[-1, 1].map((q) => B3(tcx + q * 0.0120 - 0.0010, tcx + q * 0.0120 + 0.0010, deckY + 0.004, deckY + 0.040, BOX, W0 + 0.0850))]), cream, 'tableFrame');      // the last two: the ears the leg stands on
    const head = new THREE.CylinderGeometry(0.0034, 0.0046, 0.0022, 12).rotateX(Math.PI / 2), pin = new THREE.CylinderGeometry(0.0034, 0.0034, 0.034, 10).rotateZ(Math.PI / 2); put(mergeAt([...[-1, 1].map((q) => [head, [tcx + q * 0.1660, 2.0170, BOX + 0.0022]]), [pin, [tcx, deckY + 0.026, W0 + 0.0755]]]), mat('stainlessDark'), 'tableFrameScrews');
    // the maker's sticker above the window; what cannot be read on it stays lines
    const c = document.createElement('canvas'); c.width = 512; c.height = 220; const g = c.getContext('2d'), ink = '#2b3a86', T = (t, x, y, px, w, f = '700') => { g.font = `${f} ${px}px Arial, sans-serif`; g.fillText(t, x, y, w); }; g.fillStyle = g.strokeStyle = ink; g.lineWidth = 17; g.beginPath(); g.arc(62, 70, 37, 0.5, 5.6); g.stroke(); g.lineWidth = 9; g.beginPath(); g.arc(66, 70, 13, 0.6, 5.4); g.stroke();
    for (const x of [112, 154]) { g.beginPath(); g.moveTo(x + 12, 8); g.lineTo(x + 40, 8); g.lineTo(x + 22, 112); g.lineTo(x - 6, 112); g.closePath(); g.fill(); } g.fillRect(96, 38, 122, 10); T('Cass Hudson Co.', 238, 50, 34, 268); T('Elkhart, Indiana', 268, 76, 21, 190, '400'); for (const [x, y, w] of [[240, 96, 250], [270, 126, 176], [48, 196, 350]]) for (let q = x; q < x + w; q += 17) g.fillRect(q, y, 12, y === 96 ? 11 : 7); T('Dream Dinette™', 30, 178, 38, 400);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const st = new THREE.Mesh(new THREE.PlaneGeometry(0.0480, 0.0206), new THREE.MeshStandardMaterial({ name: 'dreamDinette', map: t, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); st.position.set(tcx + 0.0067, 2.1050, BOX + 0.0016); st.userData.noPick = true; st.receiveShadow = true; root.add(st); }
  // ---- what goes down with the table: the plate in the channels, the board under the table, on it the slide's rail, the release bar with its black grip and the black knob
  const lift = new THREE.Group(); lift.name = 'tableLift'; root.add(lift);
  const UN = K.tableTop - TT, BB = UN - 0.012, zP = W0 + 0.0755, zPL = W0 + 0.0595, CX = 0.185, CB = 1.977, RX = [zP + 0.49, tz1 - 0.042];      // underside of the table and of the board; the pins' line; the plate; the rail from … to
  { const sh = new THREE.Shape([[-CX, CB], [-0.0150, CB], [-0.0150, CB + 0.021], [0.0150, CB + 0.021], [0.0150, CB], [CX, CB], [CX, BB], [-CX, BB]].map(([x, y]) => new THREE.Vector2(tcx + x, y)));      // the notch in its lower edge goes over the leg's foot
    const u = (x0, x1, y0, y1, z0, z1) => B3(tcx + x0, tcx + x1, y0, y1, z0, z1), tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.004, zP + 0.500], [-0.040, zP + 0.505], [-0.062, zP + 0.525], [-0.064, zP + 0.60], [-0.064, tz1 - 0.066], [-0.058, tz1 - 0.040], [-0.038, tz1 - 0.032], [0.010, tz1 - 0.040], [0.080, tz1 - 0.056]].map(([x, z]) => new THREE.Vector3(tcx + x, BB - 0.0056, z)), false, 'centripetal'), 70, 0.0055, 8);
    put(mergeAt([sheet(sh, zPL - 0.0015), ...[-1, 1].map((q) => u(q * CX - 0.00075, q * CX + 0.00075, CB, BB, zPL - 0.0120, zPL)), u(-CX, CX, BB - 0.0015, BB, zPL - 0.001, zPL + 0.034), ...[-1, 1].map((q) => u(q * 0.0120 - 0.001, q * 0.0120 + 0.001, BB - 0.026, BB - 0.001, zPL - 0.001, zP + 0.010)),
      u(-0.0165, 0.0165, BB - 0.0020, BB, ...RX), ...[-1, 1].map((q) => u(q * 0.0155 - 0.001, q * 0.0155 + 0.001, BB - 0.0150, BB, ...RX)), u(-0.0165, 0.0165, BB - 0.0150, BB, RX[1] - 0.0015, RX[1]), [tube, [0, 0, 0]], u(-0.2180, -0.1420, BB - 0.0080, BB, tz1 - 0.147, tz1 - 0.133)]), cream, 'tableCarriage', lift);
    // the bar turns in two bright clips, each a strap over it with two screws; more screws in the knob's bracket and at the rail's front end (3095)
    const CLIPS = [tz1 - 0.14, zP + 0.66], head = new THREE.LatheGeometry([[0, 0.0022], [0.0024, 0.0019], [0.0040, 0.0008], [0.0043, 0]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 14).rotateX(Math.PI), screws = [...CLIPS.flatMap((z) => [-0.0775, -0.0505].map((x) => [x, BB - 0.0012, z])), ...[-0.2120, -0.1480].map((x) => [x, BB - 0.0080, tz1 - 0.140]), [0, BB - 0.0020, tz1 - 0.056]];
    put(mergeAt([...CLIPS.flatMap((z) => [u(-0.0820, -0.0460, BB - 0.0012, BB, z - 0.0050, z + 0.0050), [new THREE.CylinderGeometry(0.0072, 0.0072, 0.0100, 10, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), [tcx - 0.0640, BB - 0.0040, z]]]), ...screws.map(([x, y, z]) => [head, [tcx + x, y, z]])]), mat('steelGalv'), 'tableClips', lift); }
  { const sh = new THREE.Shape([[-0.238, W0 + 0.0668], [0.238, W0 + 0.0668], [0.238, tz1 - 0.140], [0.173, tz1 - 0.032], [-0.173, tz1 - 0.032], [-0.238, tz1 - 0.140]].map(([x, z]) => new THREE.Vector2(tcx + x, -z))), g = new THREE.ExtrudeGeometry(sh, { depth: 0.0122, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, BB, 0); boxProjectUV(g, 0.6); put(g, lmat('tableBoard'), 'tableBoard', lift); }      // plain and smooth, no figure (3095)
  put(mergeAt([[new THREE.CylinderGeometry(0.0078, 0.0078, 0.046, 14).rotateZ(Math.PI / 2).rotateY(0.228), [tcx + 0.093, BB - 0.0056, tz1 - 0.0590]], [new THREE.SphereGeometry(0.0160, 20, 14), [tcx - 0.180, BB - 0.0290, tz1 - 0.140]], [new THREE.CylinderGeometry(0.0070, 0.0085, 0.0120, 14), [tcx - 0.180, BB - 0.0120, tz1 - 0.140]]]), lmat('black'), 'tableGrips', lift);
  // ---- leg, link and the white slide: placed anew for every height
  const yF = deckY + 0.026, zF = zP, tY = BB - 0.0175, LEG = Math.hypot(0.52, tY - yF), chan = (w, d, y0, y1, t = 0.0018) => [B3(-w / 2, w / 2, y0, y1, d / 2 - t, d / 2), ...[-1, 1].map((q) => B3(q * (w / 2 - t / 2) - t / 2, q * (w / 2 - t / 2) + t / 2, y0, y1, -d / 2, d / 2))];
  const leg = put(mergeAt(chan(0.0340, 0.0200, -0.0100, LEG + 0.0060)), cream, 'tableLeg'), bolt = new THREE.LatheGeometry([[0, -0.0202], [0.0036, -0.0198], [0.0058, -0.0180], [0.0058, -0.0170], [0.0058, 0.0170], [0.0058, 0.0180], [0.0036, 0.0198], [0, 0.0202]].map(([x, y]) => new THREE.Vector2(x, y)), 12).rotateZ(Math.PI / 2), legPins = put(mergeAt([0, LEG / 2, LEG].map((y) => [bolt, [0, y, 0]])), mat('steelGalv'), 'tableLegPins', leg);
  const link = put(mergeAt([B3(-0.0095, 0.0095, -LEG / 2 - 0.0090, 0.0090, -0.0022, 0.0022)]), cream, 'tableLink'), slide = put(boxGeo(0.0260, 0.0300, 0.0340, { r: 0.003 }), lmat('whitePlastic'), 'tableSlide');
  for (const o of [leg, link, slide, legPins]) o.userData.noMerge = true;
  const tablePose = (y) => { const h = y - K.tableTop, dy = tY + h - yF, dz = Math.sqrt(LEG * LEG - dy * dy), a = Math.atan2(dz, dy); table.position.set(tcx, y - TT / 2, tzc); lift.position.y = h; leg.position.set(tcx, yF, zF); leg.rotation.x = a; link.position.set(tcx, tY + h, zF); link.rotation.x = -a; slide.position.set(tcx, tY + h, zF + dz); };
  tablePose(K.tableTop);
  const tableCollider = { on: true };
  // reaches into both benches so there is no pocket to fall into at the wall; as a bed the same span is solid at deck height
  solid(app, [R.x1 - 0.05, deckY + 0.01, zW - 0.02], [Fr.x0 + 0.05, K.tableTop + 0.01, tz1], { enabled: () => tableCollider.on });
  solid(app, [R.x1 - 0.05, K.F, zW - 0.02], [Fr.x0 + 0.05, K.seatTop, zA], { enabled: () => !tableCollider.on });

  conv = new Actuator({
    duration: 5.0, ease: ease.linear,
    apply: (t) => {
      c = t; seatPose();
      tablePose(lerp(K.tableTop, base, ease.inOutCubic(seg(t, 0.32, 0.66))));      // straight down
      tableCollider.on = t < 0.3;
    },
    onStart: () => playSfx('whoosh', table, { zone: 'camper', volume: 0.4 }),
    onArrive: () => playSfx('thunk', table, { zone: 'camper', volume: 0.6 }),
  });
  conv.apply(0, 0);
  // the light was baked with the table up: once it is down, its shadow has to leave the cushions (gi.js)
  app.giLift = () => (conv.value > 0.55 ? { x: [R.x1 - 0.12, Fr.x0 + 0.12], z: [zW - 0.1, zA + 0.05], y: [K.seatBase - 0.06, K.tableTop + 0.05] } : null);
  registerInteractable([...backs.flatMap((b) => b.children), top], {
    id: 'dinette.bed', label: 'Dinette ↔ bed conversion', group: G,
    action: () => { if (seatAct.value > 0) { bedNext = true; seatAct.close(); } else conv.toggle(); },      // the cushions go back to their places first
    state: () => (conv.value === 0 ? 'Dinette' : conv.value === 1 ? 'Bed (40×75)' : 'Converting…'),
    verb: () => (conv.target > 0.5 ? 'Make dinette' : 'Make into bed'),
  });

  // ---------------------------------------------------------------- exactly TWO identical lift-up uppers, wall to wall (user, 2340, 3077):
  // short doors (~9") tucked under the soffit, carcass ~12" deep, papered underside
  const UT = 3.288, UB = 3.088, UFz = K.DUF;
  const win = OPENINGS.windows.dinetteExit;
  const fx0 = K.bathX1 - 0.005, fx1 = K.bulkX + 0.005;
  // the doors stop 13 cm short of either wall (rear 12.5 to 13.5: 2340, 3103, 3077; front 13.8: 1488, 3077, 3109), with 11 cm of plain face between them; behind the face the
  // space runs wall to wall (user). The openings are cut 12 mm smaller than the doors on every side: a front door once shortened without its opening left a slit (user, 650)
  const uw = (fx1 - fx0 - 0.133 - 0.112 - 0.137) / 2, ux = [[fx0 + 0.133, fx0 + 0.133 + uw], [fx1 - 0.137 - uw, fx1 - 0.137]];
  const up6 = makeRun(root, '+z', UFz);
  faceFrame(up6, fx0, fx1, UB - 0.010, K.ceil(0, UFz) + 0.004, ux.map(([a, b]) => [a + 0.012, b - 0.012, UB + 0.014, UT - 0.014]), { material: woodDark(), oak: { mid: (ux[0][1] + ux[1][0]) / 2, top: K.ceil(0, UFz) + 0.004 } });      // dark brown oak, its grain lies down (2340)
  const uDepth = UFz - K.zL - 0.032;                                      // stops short of the window's trim frame
  // one open space from wall to wall behind both doors, dark ply inside (3109; user: no partition). Each door's strut is on the viewer's left like the
  // kitchen's (3109 shows the front one); there is no cabinet side behind it, so its foot sits on a cleat behind the frame's edge (inferred: hidden in the photo)
  hollowBox(up6, fx0 + 0.014, fx1 - 0.014, UB + 0.014, UT - 0.014, uDepth, { cap: (z) => K.ceil(0, UFz + z) - 0.006 });
  const lids = ux.map(([a, b], i) => liftDoor({ run: up6, x0: a, x1: b, y0: UB, y1: UT, catches: [0.030, 0.0182], id: `dinette.upper${i + 1}`, label: `Dinette upper cabinet ${['(rear)', '(front)'][i]}`, group: G, pull: { fromBottom: 0.032 } }));
  for (const [a] of ux) slab(up6, [a - 0.026, UB + 0.0145, -0.060], [a + 0.012, UB + 0.062, -0.0190], ply(), { grain: 'y' }).name = 'strutCleat';
  const toWall = UFz - K.zL - 0.003;      // the underside runs right to the wall panel: it used to end with the cabinet, 3 cm before it, a dark gap all along (owner, 779)
  slab(up6, [fx0, UB - 0.022, -toWall], [fx1, UB - 0.010, 0], woodDark());
  slab(up6, [fx0 + 0.002, UB - 0.0245, -toWall], [fx1 - 0.002, UB - 0.0222, -0.026], matTiled('wallpaper', 1, 1), { tile: 0.9, cast: false }).name = 'upperUnderside';
  // a thin pale bead closes the joint between the frame and the wall at both ends (3109, 5576, 3077)
  const bead = new THREE.Mesh(mergeAt([[K.bathX1, 1], [K.bulkX, -1]].map(([x, s]) => { const y0 = UB - 0.022, y1 = K.ceil(0, UFz) - 0.004; return [new THREE.BoxGeometry(0.0030, y1 - y0, 0.0024), [x + s * 0.0013, (y0 + y1) / 2, 0.0010]]; })), lmat('jointBead'));
  bead.name = 'upperEndBead'; bead.receiveShadow = true; up6.add(bead);
  const dishes = dinetteUpperGoods(up6, UB + 0.0142, -0.020, -uDepth + 0.0125); dishes.userData.noMerge = true; dishes.visible = false; app.onUpdate(() => { dishes.visible = lids.some((l) => l.act.raw > 0.001); });      // nothing to draw behind shut doors
  ctx.dinetteUppers = { x: [fx0, fx1], bottom: UB - 0.0245, top: UT, face: UFz, window: win.x };

  // ---------------------------------------------------------------- Greystokes wall panel around the EXIT window, platform to uppers (3104, 3110)
  const px0 = K.bathX1 - 0.004, px1 = K.bulkX + 0.004, py0 = deckY, py1 = K.ceil(0, zW) + 0.005;
  const wh = OPENINGS.compartments.waterHeater, notch = [[wh.x[0] + 0.015, py0], [wh.x[0] + 0.015, wh.y[1] - 0.010], [wh.x[1] - 0.015, wh.y[1] - 0.010], [wh.x[1] - 0.015, py0]].map((q) => new THREE.Vector2(...q));      // inside the front bench the water heater's pan comes through the wall
  const shp = new THREE.Shape([new THREE.Vector2(px0, py0), ...notch, new THREE.Vector2(px1 - 0.030, py0), new THREE.Vector2(px1, py0 + 0.160), new THREE.Vector2(px1, py1),      // behind the bench the front wall draws back toward the foot
    new THREE.Vector2(px0, py1)]);
  const wo = 0.012;                          // the window's trim laps over the panel's edge
  shp.holes.push(new THREE.Path([new THREE.Vector2(win.x[0] - wo, win.y[0] - wo), new THREE.Vector2(win.x[0] - wo, win.y[1] + wo), new THREE.Vector2(win.x[1] + wo, win.y[1] + wo), new THREE.Vector2(win.x[1] + wo, win.y[0] - wo)]));
  const pg = new THREE.ExtrudeGeometry(shp, { depth: 0.003, bevelEnabled: false });
  pg.translate(0, 0, zW + 0.0015); pg.computeVertexNormals();
  const ppos = pg.attributes.position, puv = new Float32Array(ppos.count * 2);
  for (let i = 0; i < ppos.count; i++) { puv[i * 2] = (ppos.getY(i) - 1.3) / 0.6; puv[i * 2 + 1] = (ppos.getX(i) + 0.9) / 0.6; }
  pg.setAttribute('uv', new THREE.BufferAttribute(puv, 2));
  const wallPanel = new THREE.Mesh(pg, ply()); wallPanel.name = 'dinetteWallPanel'; wallPanel.receiveShadow = true; root.add(wallPanel);

  // ---------------------------------------------------------------- arched black valance between the cabinet and the window (2340, 3077, 3112)
  // 3077, 3112: black leather board 14 cm high at the ends and 5 cm in the middle; sewn under its arched edge a roll 2 cm thick, behind it a board with a straight lower edge, both in the same
  // grey leather as over the bed (3065, 3112)
  hangValance(root, valance(win.x[1] - win.x[0] + 0.205, { depth: 0.122, hEnd: 0.122, hMid: 0.050, straight: true, roll: 0.0095 }), [(win.x[0] + win.x[1]) / 2, UB - 0.0255, zW + 0.0105], 0, 'dinetteValance', true);

  return { conv, table, seatAct };
}

