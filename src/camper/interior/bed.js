// Front wall and cabover bedroom (3079–3090, 3085, 3107, 3119–3121, 2796, 3105).
// The front wall is ONE plane: wood-trimmed bed opening (its lower right corner steps up over
// the counter end), radio wall, and the cab-thru window low between bench and kitchen.
// Raised vinyl step in front of it, level with the dinette platform; its whole front is one drawer.
// Behind it: 60×80 bed running fore-aft, rumpled striped duvet, black pillows at the nose, felt
// nose slope under an arched black valance, a ledge with 2 lift lids under each side window
// (arched valances over them), the TV cubby with its cable tray and side speaker (passenger),
// the closet (driver), and ONE cream accordion drape (stowed left, pulled right).
import * as THREE from 'three';
import { mat, matTiled } from '../../core/materials.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { boxProjectUV } from '../../core/geom.js';
import { toCreasedNormals } from '../../core/geomfast.js';
import { K, lmat, woodDark, ply, makeRun, faceFrame, flamePanel, hollowBox, hingedDoor, liftDoor, tipDoor, drawer, slab, walkable, solid, meshBox, boxGeo, mergeAt, layTiles, ceilWall, ceilBead, wallBead, ceilStops } from './kit.js';
import { valance, noseBand, duvet, pillow, clothMat, worldUV, vnoise, hangValance } from './soft.js';
import { ZONES, OPENINGS, CEIL, IN, NOSE_END, noseLean } from '../../layout.js';
import { DINETTE } from './dinette.js';

export const STEP_X = DINETTE.front.x0 + 0.028;      // the step before the bed ends 3 cm in front of the bench's corner (3095)

/** inner face of the sloped nose at height y (exterior noseUpper, measured), minus a hair */
const NX0 = 3.315, NXS = 0.92, noseX = (y) => (y <= 2.5 ? NX0 : NX0 - NXS * (y - 2.5));

export function buildBed(ctx) {
  const { app, root } = ctx;
  const G = 'Bed';
  const E = K.bedEdgeX, WX = K.bulkX, P = K.PLAT, zW = K.zR;
  const mW = 60 * IN, mT = ZONES.mattress.thickness;
  const mx0 = E + 0.018, mx1 = noseX(P + 0.1) - 0.03;
  const zIn = mW / 2 + 0.02;                     // inner face of the side ledges
  const mTop = P + mT;
  const wp = matTiled('wallpaper', 1, 1), felt = mat('ceilingFelt'), vinyl = matTiled('vinylPlank', 1, 1);
  const panel = (m, name) => { flamePanel(m).name = name; return m; };
  const add = (g, m, name) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; if (name) q.name = name; root.add(q); return q; };

  // ================================================================== front wall (3085, 3107, 3119)
  const [oz0, oz1] = K.bedOpenZ, oT = K.bedOpenTop, oB = P - 0.002, nz = K.bedNotch.z, nl = K.bedNotch.zl, nY = P + K.bedNotch.y;
  const ct = OPENINGS.windows.cabThru, czc = (ct.z[0] + ct.z[1]) / 2;
  const T = 0.014;                                // trim width: a slim casing (3119, 3109)
  const rr = (z0, z1, y0, y1, r) => { const p = new THREE.Path(); p.moveTo(z0 + r, y0); p.lineTo(z1 - r, y0); p.quadraticCurveTo(z1, y0, z1, y0 + r); p.lineTo(z1, y1 - r); p.quadraticCurveTo(z1, y1, z1 - r, y1); p.lineTo(z0 + r, y1); p.quadraticCurveTo(z0, y1, z0, y1 - r); p.lineTo(z0, y0 + r); p.quadraticCurveTo(z0, y0, z0 + r, y0); return p; };
  {
    // into the ceiling: no daylight over the top. Below the bed the camper's leaning front skin is right behind it: only a thin sheet there, its corners drawn in
    const yS = P - 0.09, top = ceilStops(-zW - 0.006, zW + 0.006).map((z) => [z, K.ceil(WX, z) + 0.006]).reverse(), s = new THREE.Shape([[-zW - 0.006, yS], [zW + 0.006, yS], ...top].map((q) => new THREE.Vector2(...q)));
    const low = new THREE.Shape([[-1.02, K.W], [1.02, K.W], [zW + 0.006, 1.87], [zW + 0.006, yS], [-zW - 0.006, yS], [-zW - 0.006, 1.87]].map((q) => new THREE.Vector2(...q)));
    const h = new THREE.Path(), k = T - 0.012;    // the hole edge hides under the trim
    [[oz0 - k, nY - k], [nl - k, nY - k], [nl - k, oB - k], [nz + k, oB - k], [nz + k, nY - k], [oz1 + k, nY - k], [oz1 + k, oT + k], [oz0 - k, oT + k]].forEach(([z, y], i) => (i ? h.lineTo(z, y) : h.moveTo(z, y))); h.closePath();
    s.holes.push(h); low.holes.push(rr(ct.z[0] - 0.012, ct.z[1] + 0.012, ct.y[0] - 0.012, ct.y[1] + 0.012, 0.055));
    for (const [q, d] of [[s, E - WX], [low, 0.006]]) { const g = new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false, curveSegments: 8 }); g.rotateY(-Math.PI / 2); g.translate(WX + d, 0, 0); worldUV(g, 0.9); add(g, wp, 'frontWall'); }
  }
  // wood trim around the opening: flat boards wrapping face and jamb, butt-jointed like the real one
  const tx0 = WX - 0.005, tx1 = E + 0.004, RL = P - 0.056;      // RL: lower edge of the slim rail and of the two posts beside it (3105, 3107)
  const board = (z0, z1, y0, y1, grain) => slab(root, [tx0, y0, z0], [tx1, y1, z1], woodDark(), { grain, r: 0.002 });
  board(oz0 - T, oz1 + T, oT, oT + T, 'z');                                 // head
  board(oz0 - T, oz0, nY - T, oT, 'y'); board(oz1, oz1 + T, nY - T, oT, 'y'); // posts
  slab(root, [tx0 - 0.004, RL, nl], [tx1, oB, nz], woodDark(), { grain: 'z', r: 0.002 }).name = 'bedRail';   // rail across the foot of the bed
  board(nz, nz + T, RL, nY - T, 'y'); board(nz, oz1, nY - T, nY, 'z');
  board(nl - T, nl, RL, nY - T, 'y'); board(oz0, nl, nY - T, nY, 'z');                                     // the step over the counter end
  solid(app, [WX, P, -zW], [E, K.CEIL, oz0]); solid(app, [WX, P, oz1], [E, K.CEIL, zW]);
  // passenger side of the opening: first a strip of wallpaper, then a wood box from the bed base to the ceiling that stands 9 cm proud of the wall.
  // The TV's plate bolts to its front, so the arm folds in FRONT of the drape (3086, 3087, 3089, 3090). One screw cap in its side.
  const tvBox = ctx.tvBox = { x: E + 0.093, z: 0.780 };      // z: 3086 and 3087 agree; flush with the cubby's face
  { const xb = tvBox.x, zb = tvBox.z, top = K.ceil(E, zb) + 0.004;
    slab(root, [E + 0.0005, P, zb], [xb, top, zb + 0.012], woodDark(), { grain: 'y', r: 0.0012 }).name = 'tvBoxSide'; panel(ceilWall(root, [xb - 0.012, P, zb + 0.0006], [xb + 0.0004, zW - 0.003], woodDark(), { tile: 0.6 }), 'tvBoxFront');
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0062, 0.0014, 22).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'screwCap', color: 0xb5ac9c, roughness: 0.6 })); cap.position.set(E + 0.030, P + 0.808, zb - 0.0006); cap.scale.x = 1.25; cap.receiveShadow = true; root.add(cap);
    solid(app, [E, P, zb], [xb, K.CEIL, zW]); }

  // ---------------------------------------------------------------- window toward the truck's cab (3105, 3107): a glossy black moulded frame in steps, a red-brown track, two black curtains tied back like bows
  const stepTop = K.stepTop, rodY = 2.0980;
  {
    const black = new THREE.MeshStandardMaterial({ name: 'cabWindowFrame', color: 0x101012, roughness: 0.30 }), oct = (o, r, low = 0) => rr(ct.z[0] - o, ct.z[1] + o, ct.y[0] - o + low, ct.y[1] + o, r).getPoints(10);
    const ring = (out, inn, d, bev) => { const sh = new THREE.Shape(out); sh.holes.push(new THREE.Path(inn)); const g = new THREE.ExtrudeGeometry(sh, { depth: d - bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 10 }); g.rotateY(-Math.PI / 2); g.translate(WX, 0, 0); return [g]; };
    const q = new THREE.Shape(oct(0.013, 0.056)); q.holes.push(new THREE.Path(oct(0.003, 0.051))); const sleeve = new THREE.ExtrudeGeometry(q, { depth: K.xF - WX + 0.0040, bevelEnabled: false, curveSegments: 10 }).rotateY(-Math.PI / 2).translate(K.xF - 0.001, 0, 0);
    // from the outside in: a rounded lip on the wall, its slope, a plain chamfer, running out on the flat part (an upright edge or the steep foot of a rounded one drew a dashed line there). A slope must be less than half as wide as its ring, or the whole window closes, the flat part with the screws, a second, higher lip round the opening
    add(mergeAt([ring(oct(0.043, 0.075, 0.012), oct(0.0340, 0.068, 0.012), 0.0100, 0.0042), ring(oct(0.038, 0.071, 0.012), oct(0.006, 0.052), 0.0060, 0.0010), ring(oct(0.012, 0.056), oct(-0.002, 0.048), 0.0120, 0.0060), [sleeve]]), black, 'cabThruFrame');
    const at = []; for (const y of [ct.y[0] - 0.0170, ct.y[1] + 0.0205]) for (let i = 0; i < 4; i++) at.push([y, ct.z[0] + 0.030 + (ct.z[1] - ct.z[0] - 0.060) * i / 3]); for (const z of [ct.z[0] - 0.0205, ct.z[1] + 0.0205]) for (let i = 0; i < 3; i++) at.push([ct.y[0] + 0.045 + (ct.y[1] - ct.y[0] - 0.090) * i / 2, z]);
    const track = [-0.095, 0.1666, 0.400].map((z) => [rodY + 0.0005, z]), head = new THREE.CylinderGeometry(0.0031, 0.0037, 0.0018, 14).rotateZ(Math.PI / 2), big = new THREE.CylinderGeometry(0.0044, 0.0050, 0.0020, 16).rotateZ(Math.PI / 2);
    add(mergeAt([...at.map(([y, z]) => [head, [WX - 0.0076, y, z]]), ...track.map(([y, z]) => [big, [WX - 0.0100, y, z]])]), new THREE.MeshStandardMaterial({ name: 'cabScrews', color: 0x8b8b88, roughness: 0.5 }), 'cabThruScrews').castShadow = false;
    slab(root, [WX - 0.0090, rodY - 0.0110, -0.125], [WX + 0.0005, rodY + 0.0110, 0.425], new THREE.MeshStandardMaterial({ name: 'curtainTrack', color: 0x3e2a20, roughness: 0.45 }), { r: 0.0022, cast: false }).name = 'cabThruTrack';
    slab(root, [WX - 0.0065, stepTop - 0.0005, K.dinetteAisleZ + 0.004], [WX + 0.0005, stepTop + 0.0115, K.KB - 0.002], lmat('birch'), { grain: 'z', cast: false }).name = 'cabThruSill';      // a strip of raw wood along the foot of the wall
  }
  // the curtains: small gathers on white gliders in the track, drawn in by a flat band of their own cloth at half the window's height, wide again below it, the hem cut straight. A tan loop on the wall holds the band
  const curt = [-1, 1].map((s) => curtainPanel(root, { side: s, x: WX - 0.0370, yTop: rodY - 0.0080, yBot: stepTop + 0.0135, zMeet: czc - s * 0.010, tieY: s < 0 ? 1.888 : 1.893 }));
  const ties = [];
  { const band = (s) => { const g = new THREE.CylinderGeometry(1, 1, 0.038, 28, 2, true), P = g.attributes.position, y = s < 0 ? 1.888 : 1.893, z = s < 0 ? -0.1000 : 0.3930; for (let i = 0; i < P.count; i++) { const f = 1 + 0.025 * vnoise(P.getX(i) * 3 + 5 + s, P.getZ(i) * 3 + 5); P.setXYZ(i, P.getX(i) * 0.0185 * f, P.getY(i) - s * 0.0045 * P.getZ(i), P.getZ(i) * 0.0365 * f); } g.computeVertexNormals(); return [g, [WX - 0.0350, y, z]]; };
    const bm = new THREE.Mesh(mergeAt([band(-1), band(1)]), mat('curtainBlack')); bm.name = 'curtainTies'; bm.castShadow = bm.receiveShadow = true; root.add(bm); ties.push(bm);
    const loop = (s) => { const z = s < 0 ? -0.1385 : 0.4315, y = s < 0 ? 1.888 : 1.893; return [[new THREE.BoxGeometry(0.0350, 0.0400, 0.0014), [WX - 0.0175, y, z]], [new THREE.BoxGeometry(0.0014, 0.0400, 0.0110), [WX - 0.0007, y, z + s * 0.0055]]]; };
    const lm = new THREE.Mesh(mergeAt([...loop(-1), ...loop(1)]), new THREE.MeshStandardMaterial({ name: 'backWebbing', color: 0xb0a274, roughness: 0.85 })); lm.name = 'curtainLoops'; lm.receiveShadow = true; root.add(lm); }
  const cabAct = new Actuator({ duration: 1.0, ease: ease.inOutCubic, value: 0, apply: (t) => { curt.forEach((c) => c.pose(t)); for (const tie of ties) tie.visible = t < 0.05; }, onStart: () => playSfx('whoosh', curt[0].mesh, { zone: 'camper', volume: 0.2 }) });
  registerInteractable([...curt.map((c) => c.mesh), ...ties], { id: 'bed.cabThruCurtain', label: 'Cab-thru window curtains', group: G, action: () => cabAct.toggle(), state: () => (cabAct.target > 0.5 ? 'Closed' : 'Open (tied back)'), verb: () => (cabAct.target > 0.5 ? 'Tie back' : 'Close') });

  // ================================================================== raised vinyl step between bench face and kitchen face (2796, 3103–3107)
  const sx = STEP_X, sz = [K.dinetteAisleZ + 0.001, K.KB - 0.001];
  // seven rows of tiles ACROSS the camper, joints where 3105 has them (scripts/tex/gen.mjs plank)
  layTiles(slab(root, [sx - 0.012, stepTop - 0.030, sz[0]], [WX - 0.001, stepTop, sz[1]], vinyl, { tile: 2.4, r: 0.0149 }), 'z', [sx - 0.012, sz[0]]).name = 'stepTop';
  // the drawer front covers the middle 71% of the riser, with a strip of plain wood on either side (2796); it lies on that face, under the tiles' edge
  const sw = sz[1] - sz[0], dm = sw * 0.145, d0 = sz[0] + dm, d1 = sz[1] - dm, dy0 = K.F + 0.034, dy1 = stepTop - 0.042, fa = sx + 0.0200, fb = fa + 0.012;
  slab(root, [fa, K.F + 0.001, sz[0]], [fb, stepTop - 0.0305, d0 + 0.020], ply(), { grain: 'y', cast: false }).name = 'stepFace'; slab(root, [fa, K.F + 0.001, d1 - 0.020], [fb, stepTop - 0.0305, sz[1]], ply(), { grain: 'y', cast: false }).name = 'stepFace';
  slab(root, [fa, K.F + 0.001, d0 + 0.020], [fb, dy0 + 0.012, d1 - 0.020], ply(), { grain: 'z', cast: false }).name = 'stepFace'; slab(root, [fa, dy1 - 0.012, d0 + 0.020], [fb, stepTop - 0.0305, d1 - 0.020], ply(), { grain: 'z', cast: false }).name = 'stepFace';
  drawer({ run: makeRun(root, '-x', sx), x0: d0, x1: d1, y0: dy0, y1: dy1, z: -0.0195, depth: 0.42, travel: 0.36, id: 'bed.stepDrawer', label: 'Step drawer', group: G, pull: {} });
  walkable(app, [sx, K.F, sz[0]], [WX + 0.03, stepTop, sz[1]]);

  // ================================================================== platform, mattress, duvet, pillows
  slab(root, [E, P - 0.06, -zW + 0.002], [3.262, P, zW - 0.002], lmat('birch'), { cast: false });
  const mattress = new THREE.Mesh(boxGeo(mx1 - mx0, mT - 0.004, mW, { r: 0.045, tile: 1 }), clothMat('sheet'));   // light mauve-grey fitted sheet (3085, 3103)
  mattress.position.set((mx0 + mx1) / 2, P + mT / 2, 0); mattress.castShadow = mattress.receiveShadow = true; root.add(mattress);
  // rumpled striped cover, spilling over the foot inside the opening (scripts/cloth/duvet.mjs)
  const dv = duvet({ x0: mx0, top: mTop }), stripe = clothMat('stripe'); add(dv.geo, stripe, 'duvet');
  { // its buttoned end is the hem at the foot: grey shell buttons, visible on the driver half (3085)
    const btn = new THREE.LatheGeometry([[0.0072, 0], [0.0074, 0.0014], [0.0066, 0.0030], [0.0052, 0.0028], [0.0042, 0.0017], [0, 0.0017]].map(([r, y]) => new THREE.Vector2(r, y)), 20), up = new THREE.Vector3(0, 1, 0), geos = [];
    for (let k = 0; k < 6; k++) { const { p, n } = dv.at(3, 14 + k * 14); if (n.x > 0.3) n.negate(); const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, n)); p.addScaledVector(n, 0.0002); geos.push([btn, p.toArray(), [e.x, e.y, e.z]]); }
    add(mergeAt(geos), new THREE.MeshStandardMaterial({ name: 'duvetButton', color: 0x8f8a8a, roughness: 0.35 }), 'duvetButtons');
  }
  // two plump black shams, plush with thin quilting seams inside a loose flat border (user: a seam round the edge, no pleats, but texture), leaning back on two cream
  // sleeping pillows that lie flat against the nose (3083, 3085: cream shows in the gap between them)
  const black = clothMat('black'), cream = clothMat('cream');
  [[-0.350, 4, 0.03], [0.345, 9, -0.04]].forEach(([z, seed, yaw]) => { const q = add(pillow(0.44, 0.66, 0.165, { seed, rest: 0.8 }), cream, 'pillowBack'); q.rotation.set(0, yaw, 0.05); q.position.set(3.058, mTop + 0.072, z); });
  [[-0.366, 3, 0.03], [0.372, 8, -0.04]].forEach(([z, seed, yaw]) => { const q = add(pillow(0.50, 0.70, 0.185, { seed, flange: 0.042, rest: 0.2, plush: true }), black, 'pillow'); q.rotation.set(0, yaw, 0.74); q.position.set(2.868, mTop + 0.232, z); });

  // ---------------------------------------------------------------- nose: felt wall under the slope, base strip, arched black valance across the top (3083, 3085)
  slab(root, [NX0, P + 0.045, -zW + 0.003], [NX0 + 0.008, 2.505, zW - 0.003], felt, { tile: 0.5, cast: false }).name = 'noseFelt';
  slab(root, [NX0 - 0.056, P + 0.002, -zW + 0.003], [NX0 - 0.041, P + 0.21, zW - 0.003], ply(), { grain: 'z', cast: false }); slab(root, [NX0 - 0.056, P + 0.20, -zW + 0.003], [NX0 - 0.001, P + 0.303, zW - 0.003], ply(), { grain: 'z', cast: false });
  { const y1 = 2.9995, dy = y1 - 2.5, L = Math.hypot(dy, NXS * dy), m = meshBox(0.004, L, 2 * zW - 0.006, felt, [(noseX(2.5) + noseX(y1)) / 2 - 0.004, (2.5 + y1) / 2 - 0.003, 0], { tile: 0.5, cast: false }); m.rotation.z = Math.atan(NXS); m.name = 'noseFeltSlope'; root.add(m); }      // ends behind the grey board: higher up it cut through the valance's rolled edge (owner, 662)
  // its upper edge lies straight along the ceiling at x 2.776 from wall to wall; from there it leans forward, 36 cm to the metre, until its tips rest on the nose's slope (in the photos up to 70:
  // the slope as built, taken from outside, leaves no more room). Black down to 3.08 in the middle, the grey board behind it ends level at 3.00 (3079, 3083, 3085, 8408)
  { const x = (y) => 2.776 + 0.36 * (3.157 - y), top = (z) => { const a = Math.min(Math.abs(z), NOSE_END.z); let y = 3.157; for (let i = 0; i < 8; i++) y = K.ceil(x(y), a) + 0.003; return y; };
    hangValance(root, noseBand({ hw: zW - 0.0015, end: NOSE_END.z, top, x }), [0, 0, 0], 0, 'noseValance').traverse((o) => { o.userData.fitted = true; }); }      // it already keeps inside the shell: nose.js would bend its ends into the room
  for (const [key, side] of [['caboverLeft', -1], ['caboverRight', 1]]) {
    const w = OPENINGS.windows[key];
    const va = w.x[0] - 0.061, vb = Math.min(w.x[1] + 0.043, 2.716);        // its front corner meets the nose valance's upper edge for the eye; lower down a wedge of wallpaper shows between the two (3079, 3083)
    hangValance(root, valance(vb - va, { depth: 0.125, hEnd: 0.113, hMid: 0.050, straight: true, roll: 0.0082 }), [(va + vb) / 2, w.y[1] + 0.077, side * (zW - 0.001)], side > 0 ? Math.PI : 0, 'windowValance', true);
  }
  // ================================================================== side ledges under the windows, 2 lift lids each (3079, 3083, 3088, 3089)
  // One board of the darker oak (measured in 3083: 0.46 of the lids' light, the same brown) from the cabinet at the foot of the bed to the nose, two openings in it, each edged with a strip of the same wood 8 mm wide and 34 mm deep. The two
  // light oak lids lie ON the board with their whole thickness, larger than the openings (user: no lid in this camper is recessed), and are exactly the same size. All
  // places from the four photos' cameras, which agree to 1 cm: lids 44.5 x 27 cm, 5 cm apart, 2 cm behind the board's front edge, 7.5 cm off the wall.
  // Two nickel cup hinges at the wall edge: open, a lid stands on the board behind its opening and leans a little to the wall. Rear and front one open equally far (user);
  // 95 degrees is where the front one's handle comes to the wall. In 3083 the rear one leans back to about 105, into the window's niche, where the front one has the wall behind it.
  const nsTop = P + 0.275, LW = 0.445, lids = [2.067, 2.564].map((x) => [x, x + LW]), cxc = 1.875, cx1 = 1.926, cubTop = P + 0.492;      // cxc, cx1: front sides of the closet (driver) and of the cubby under the TV (passenger)
  const LZ = [0.834, 1.104], HZ = [LZ[0] + 0.030, LZ[1] - 0.0165], holes = lids.map(([a, b]) => [a + 0.016, b - 0.028]), rim = 0.008, zLedge = 0.812;      // |z| of the lids and of the clear openings; the board's front edge
  const joint = (a, b) => { slab(root, [Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2])], [Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2])], lmat('jointBead'), { r: 0.002, cast: false }).name = 'jointBead'; };
  for (const side of [-1, 1]) {
    const nsX = [side < 0 ? cxc : cx1, NX0 - 0.057];      // the ledge runs tight against the cabinet at the foot of the bed (3083, 3088; user)
    const zi = side * zLedge, zwall = side * (zW - 0.003), lo = (a, b) => [Math.min(a, b), Math.max(a, b)], at = (x0, y0, z0, x1, y1, z1) => { const [p, q] = lo(side * z0, side * z1); return [[x0, y0, p], [x1, y1, q]]; };
    { // the board, its edges a little rounded: light catches the front one (3079, 3083). That edge runs on down to the bed base as the ledge's face, in one piece: a joint drew as a dashed line
      const e = 0.003, V = (x, z) => new THREE.Vector2(x, -side * z), sh = new THREE.Shape([V(nsX[0] - 0.001, zLedge + e), V(nsX[1], zLedge + e), V(nsX[1], zW - 0.004), V(nsX[0] - 0.001, zW - 0.004)]);
      for (const [a, b] of holes) sh.holes.push(new THREE.Path([V(a - rim, HZ[0] - rim), V(a - rim, HZ[1] + rim), V(b + rim, HZ[1] + rim), V(b + rim, HZ[0] - rim)]));
      const raw = new THREE.ExtrudeGeometry(sh, { depth: 0.0198 - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, nsTop - 0.0198 + e, 0), q = raw.attributes.position, keep = [];
      for (let i = 0; i < q.count; i += 3) { const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(q, i + k)), low = v.map((p) => p.y < nsTop - 0.0198 + e + 1e-5 && Math.abs(p.z) < zLedge + e + 1e-5); if (v.every((p) => p.y < nsTop - 0.0197) || low.every(Boolean)) continue; v.forEach((p, k) => { if (low[k]) p.set(p.x, P, side * zLedge); keep.push(p.x, p.y, p.z); }); }      // without its underside, which nobody sees
      const g = toCreasedNormals(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)), 0.7);
      const uv = boxProjectUV(g, 0.6, { offset: [-nsX[0], 0.1 - P, side < 0 ? 1.352 : -0.64] }).attributes.uv, fit = 1.19 / (nsX[1] - nsX[0] + 0.01); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * fit);      // from the wide panels of the oak picture, fitted to its length (kit.js, cutBoard)
      add(g, woodDark(), 'ledgeTop'); }
    for (const [a, b] of holes) for (const [q, grain] of [[at(a - rim, 0, HZ[0] - rim, b + rim, 0, HZ[0]), 'x'], [at(a - rim, 0, HZ[1], b + rim, 0, HZ[1] + rim), 'x'], [at(a - rim, 0, HZ[0], a, 0, HZ[1]), 'z'], [at(b, 0, HZ[0], b + rim, 0, HZ[1]), 'z']]) { q[0][1] = nsTop - 0.034; q[1][1] = nsTop; slab(root, ...q, woodDark(), { grain, cast: false }).name = 'ledgeRim'; }
    // pale bead in the three joints that meet in that corner: ledge and cabinet, ledge and wall, cabinet and wall (3079, 3083 on the passenger side)
    { const h = 0.0065, x = nsX[0], w = side * (zW + 0.002), c = side * (zW - h); joint([x, nsTop, zi], [x + h, nsTop + h, c]); joint([x, nsTop, c], [nsX[1], nsTop + h, w]); joint([x, nsTop + h, c], [x + h, side < 0 ? K.ceil(x, zW) : cubTop, w]); }
    { // one open space under both lids, no partition (user, 2026-12-23): papered floor, ends and long sides, flush with the openings; the wood between the lids is only a top
      const t = 0.01, x0 = holes[0][0], x1 = holes[1][1], yb = P + t, yt = nsTop - 0.0205, w = x1 - x0, [cz0, cz1] = lo(side * HZ[0], side * HZ[1]), d = cz1 - cz0 + 2 * t, cx = (x0 + x1) / 2, cz = (cz0 + cz1) / 2;
      const m = new THREE.Mesh(mergeAt([
        [boxGeo(w + 2 * t, t, d, { tile: 0.9 }), [cx, P + t / 2, cz]],
        [boxGeo(t, yt - yb, d, { tile: 0.9 }), [x0 - t / 2 - 0.0004, (yb + yt) / 2, cz]], [boxGeo(t, yt - yb, d, { tile: 0.9 }), [x1 + t / 2 + 0.0004, (yb + yt) / 2, cz]],
        [boxGeo(w, yt - yb, t, { tile: 0.9 }), [cx, (yb + yt) / 2, cz0 - t / 2 - 0.0004]], [boxGeo(w, yt - yb, t, { tile: 0.9 }), [cx, (yb + yt) / 2, cz1 + t / 2 + 0.0004]],
      ]), wp); m.name = 'ledgeCavity'; m.receiveShadow = true; root.add(m);
    }
    const holder = new THREE.Group(); holder.userData.static = true; holder.position.set(0, nsTop, side * LZ[1]); root.add(holder);            // hinge line: the lids' wall edge on the board
    holder.rotation.set(-Math.PI / 2, 0, side > 0 ? Math.PI : 0);   // local y: hinge → bed is -y, local z up; local x = world x (driver) / -world x (passenger)
    lids.forEach(([a, b], i) => {
      const lid = liftDoor({ run: holder, x0: side > 0 ? -b : a, x1: side > 0 ? -a : b, y0: LZ[0] - LZ[1], y1: 0, t: 0.02, drop: 0.009, hingeDeep: 0.016, strut: false, id: `bed.ledge${side > 0 ? 'R' : 'L'}${i + 1}`, label: `Cabover ledge lid (${side > 0 ? 'passenger' : 'driver'} ${i ? 'front' : 'rear'})`, group: G, maxAngle: THREE.MathUtils.degToRad(95), pull: { len: 0.140, fromBottom: 0.023 } });      // handle 15.6 cm over its feet, 2.3 cm behind the lid's edge (3079, 3088)
      solid(app, ...at(a, P, zLedge, b, nsTop + 0.022, zW - 0.003), { enabled: () => lid.act.value < 0.05 }); (ctx.ledgeLids ||= {})[side * (i + 1)] = lid;
    });
  }

  // ---------------------------------------------------------------- cubby under the TV (passenger, 3083, 3089, 3090): stands above the mattress,
  // drop-front: hinged at its bottom edge, opens toward the bed and rests just ABOVE the bedding, almost flat (the pull is
  // underneath then) — user, repeatedly. Cable tray on top, papered side with a round speaker facing the nose
  const cx0 = E + 0.012, bx = tvBox.x + 0.001, tvRun = makeRun(root, '-z', zIn);      // the cubby starts at the front of the TV's box
  const tvx = [-cx1 + 0.071, -bx - 0.022], cb0 = mTop + 0.140, cb1 = P + 0.458, topY = cubTop, tvDepth = zW - zIn - 0.004;
  panel(faceFrame(tvRun, -cx1, -bx, P, topY, [[tvx[0], tvx[1], cb0, cb1]], { material: woodDark() }), 'tvCubbyFace');
  hollowBox(tvRun, tvx[0], tvx[1], P + 0.004, cb1, tvDepth);              // the inside goes down to the bed base, well below the door (user)
  slab(root, [cx1 - 0.012, P, zIn + 0.0195], [cx1, topY, zW - 0.003], wp, { tile: 0.9 }).name = 'tvCubbySide';
  // its top is one dark board, 31 mm thick, 2 cm further out than the face, with a rounded lip along the end toward the nose only (3090, 3080, 3088)
  slab(root, [bx, topY, zIn - 0.021], [cx1 + 0.008, topY + 0.031, zW - 0.003], woodDark(), { grain: 'x', r: 0.003 }).name = 'tvCubbyTop';
  slab(root, [cx1 - 0.017, topY + 0.026, zIn - 0.020], [cx1 + 0.008, topY + 0.056, zW - 0.003], woodDark(), { grain: 'z', r: 0.0095 }).name = 'tvCubbyLip';
  tipDoor({ run: tvRun, x0: tvx[0] - 0.009, x1: tvx[1] + 0.009, y0: cb0 - 0.009, y1: cb1 + 0.006, id: 'bed.tvCabinet', label: 'Cubby under the TV (drop-front)', group: G, maxAngle: THREE.MathUtils.degToRad(84), over: 0.009, catches: true, onPose: (e) => ctx.tvStrapLift?.(e), pull: {} });      // hinges along its foot, a roller catch in either upper corner (3080)
  ctx.tvCubbyTop = topY + 0.031;
  // the round speaker in the cubby's end (3079, 3083, 3088), and the same black round a second time in the ledge's face just ahead of the cubby, half behind the bedding
  // (3083, 3080, 3090; what it is cannot be seen, only that it looks alike, and only this side of the bed is on a photo)
  { const sp = new THREE.Group(), g = speakerGeo(), mesh = speakerMesh(), at = [[[cx1 + 0.0006, 2.597, 0.9585], Math.PI / 2], [[2.003, 2.380, zLedge - 0.0006], Math.PI]]; sp.position.set(...at[0][0]); sp.userData.static = true; root.add(sp); ctx.bedSpeaker = sp;
    for (const [q, m, name] of [[mergeAt([[g.ring, [0, 0, 0]], [g.cone, [0, 0, 0]]]), mesh, 'speaker'], [g.screws, lmat('pull'), 'speakerScrews']]) add(mergeAt(at.map(([p, ry]) => [q, p, [0, ry, 0]])), m, name).castShadow = false; }

  // ---------------------------------------------------------------- closet on the driver side inside the bed opening (3081, 3085)
  // it stands 8 cm off the wall: in that slot the drape parks, its whole side in sight from the pillows (3081)
  const clRun = makeRun(root, '+z', -zIn), clTop = 3.250, clx0 = E + 0.078;
  ceilWall(root, [clx0, P, -zW + 0.003], [clx0 + 0.012, -zIn - 0.0195], woodDark(), { tile: 0.6 }).name = 'closetBack';
  const clx = [1.482, cxc - 0.026], cl0 = 2.655, cl1 = 3.222, clDepth = zW - zIn - 0.004;
  const face = panel(faceFrame(clRun, clx0, cxc, P, clTop, [[clx[0], clx[1], cl0, cl1]], { material: woodDark() }), 'closetFace');
  // it runs right up to the ceiling and follows its slope, with the pale bead along the joint (3081, 3085; user)
  const upTo = (m, wx) => { const p = m.geometry.attributes.position, u = m.geometry.attributes.uv, y = m.position.y; for (let i = 0; i < p.count; i++) if (p.getY(i) + y > clTop - 0.004) { const d = K.ceil(wx(p.getX(i)), zIn) + 0.003 - clTop; p.setY(i, p.getY(i) + d); } p.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); };
  upTo(face, (x) => x);
  hollowBox(clRun, clx[0], clx[1], P + 0.004, cl1, clDepth, { mat: wp, cap: (z) => K.ceil(clx[1], zIn - z) - 0.006 });   // one open space, no shelves; its floor is the bed base, well below the opening (user)
  ceilWall(root, [cxc - 0.014, P, -zW + 0.003], [cxc, -zIn - 0.0195], wp).name = 'closetSide';      // papered like the walls, up to the edge of the wood face (user; so is the cubby's side opposite: 3083, 3088)
  { const b = lmat('jointBead'), h = 0.0075, bar = (len, x, z, along, tilt) => { const m = slab(root, [x - (along ? len / 2 : h / 2), 0, z - (along ? h / 2 : len / 2)], [x + (along ? len / 2 : h / 2), h, z + (along ? h / 2 : len / 2)], b, { r: 0.002, cast: false }); m.position.y = K.ceil(x, z) - h / 2 + 0.001; if (along) m.rotation.z = tilt; else m.rotation.x = tilt; m.name = 'ceilingBead'; };
    bar(cxc - clx0, (clx0 + cxc) / 2, -zIn + h / 2, true, Math.atan((K.ceil(cxc, zIn) - K.ceil(clx0, zIn)) / (cxc - clx0))); bar(zW - zIn + h, cxc + h / 2, -(zW + zIn - h) / 2, false, -Math.atan(CEIL.side)); }
  hingedDoor({ run: clRun, x0: clx[0] - 0.010, x1: clx[1] + 0.010, y0: cl0 - 0.010, y1: cl1 + 0.010, hinge: 'right', over: 0.010, catches: 'side', id: 'bed.closet', label: 'Cabover closet (driver side)', group: G, pull: { vertical: true } });

  // ---------------------------------------------------------------- ONE accordion drape across the opening (3119, 3081)
  const trackY = oT - 0.002;
  // bed side of the wall above the opening (2802): a wood rail with its screw holes, the drape's ivory track along its lower edge, one short
  // post from the rail up to the ceiling, three screws in the wallpaper, and the pale bead where wall and ceiling meet. All placed by working out
  // where 2802 was taken from: post 48 mm wide on the driver side of the middle, holes every 35 cm, rail 30 mm above a 25 mm track
  { const ivory = new THREE.MeshPhysicalMaterial({ name: 'trackIvory', color: 0xe2ddcf, roughness: 0.42, specularIntensity: 0.6 }), za = oz0 - 0.138, zb = tvBox.z - 0.002, yR = oT + 0.0185, yT = yR + 0.030;
    slab(root, [E - 0.003, yR, za], [E + 0.0190, yT, zb], woodDark(), { grain: 'z', r: 0.002 }).name = 'drapeRail';
    slab(root, [E - 0.003, yT - 0.002, -0.159], [E + 0.0185, K.ceil(E, 0.135) + 0.004, -0.111], woodDark(), { grain: 'y', r: 0.0015 }).name = 'headerPost';
    const tr = new THREE.Shape([[0, 0.0185], [0.021, 0.0185], [0.021, 0.0155], [0.0245, 0.0142], [0.0245, -0.0050], [0.0215, -0.0065], [0.0215, 0.0030], [0.0145, 0.0030], [0.0145, -0.0055], [0, -0.0055]].map(([x, y]) => new THREE.Vector2(x, y)));
    const tg = new THREE.ExtrudeGeometry(tr, { depth: zb - za - 0.004, bevelEnabled: false }), tm = new THREE.Mesh(tg, ivory); tm.name = 'drapeTrack'; tm.position.set(E + 0.0010, oT, za + 0.002); tm.castShadow = tm.receiveShadow = true; root.add(tm);
    // sunk screws: a shallow brown hole, shaded at the top, with a dull screw at the bottom; small round-head screws in the wallpaper, no brighter than the paper
    const hc = document.createElement('canvas'); hc.width = hc.height = 64; const hq = hc.getContext('2d'), lg = hq.createLinearGradient(0, 0, 0, 64);
    lg.addColorStop(0, '#2c221a'); lg.addColorStop(0.45, '#4a3b2f'); lg.addColorStop(1, '#7d6a58'); hq.fillStyle = lg; hq.fillRect(0, 0, 64, 64); hq.fillStyle = '#5d554c'; hq.beginPath(); hq.arc(34, 38, 13, 0, 7); hq.fill(); hq.strokeStyle = '#30281f'; hq.lineWidth = 4; hq.beginPath(); hq.moveTo(28, 44); hq.lineTo(40, 32); hq.stroke();
    const ht = new THREE.CanvasTexture(hc); ht.colorSpace = THREE.SRGBColorSpace;
    const hole = new THREE.CircleGeometry(0.0043, 20).rotateY(Math.PI / 2), head = new THREE.SphereGeometry(0.0028, 14, 8).scale(0.42, 1, 1), hz = [-0.700, -0.354, -0.006, 0.349, 0.696], sz = [0.040, 0.274, 0.475];
    root.add(new THREE.Mesh(mergeAt(hz.map((z) => [hole, [E + 0.0194, yR + 0.016, z]])), new THREE.MeshStandardMaterial({ name: 'screwHole', map: ht, roughness: 0.9 })));
    root.add(new THREE.Mesh(mergeAt(sz.map((z) => [head, [E + 0.0004, yT + 0.006, z]])), new THREE.MeshStandardMaterial({ name: 'wallScrew', color: 0x8a857b, roughness: 0.5, metalness: 0.4 }))); }
  // and along both side walls: under the ceiling as far as the nose valance, and down the joint with the nose's slope to the ledge (3079, 3083; owner, 662)
  // Beside the nose the wall leans in and the cloth bends down, both in flat pieces: there the bead follows the pieces as they are, or the cloth swallowed bits of it (owner, 726)
  const corner = (() => {
    const L = { c: [], w: [] }, ray = new THREE.Raycaster(); app.root.updateMatrixWorld(true); app.root.traverse((o) => { if (o.isMesh && /^(innerWall(Nose|Right)|ceilingSlope)$/.test(o.name)) L[o.name[0] === 'c' ? 'c' : 'w'].push(o); });
    const hit = (k, p, d) => { ray.set(root.localToWorld(new THREE.Vector3(...p)), new THREE.Vector3(...d)); ray.far = 0.4; const h = ray.intersectObjects(L[k], false)[0]; return h && root.worldToLocal(h.point.clone()); }, wall = (x, y) => zW - (hit('w', [x, y, 0.90], [0, 0, 1])?.z ?? zW - noseLean(x, y)), at = new Map();
    return (x) => { if (!at.has(x)) { let y = K.ceil(x, zW - noseLean(x, 3.12) - 0.002) + 0.003; for (let k = 0; k < 3; k++) y = hit('c', [x, y - 0.10, zW - wall(x, y - 0.005) - 0.003], [0, 1, 0])?.y ?? y; const a = wall(x, y - 0.014), b = wall(x, y - 0.004); at.set(x, { y, lean: (v) => b + (b - a) * (v - y + 0.004) / 0.010 }); } return at.get(x); }; })();
  for (const side of [1, -1]) { const x0 = side > 0 ? E + 0.004 : cxc, n0 = 2.56, flat = Array.from({ length: 13 }, (_, i) => x0 + (n0 - x0) * i / 12), bend = Array.from({ length: 28 }, (_, i) => n0 + (2.776 - n0) * i / 27), ys = bend.map((x) => corner(x).y); for (let k = 0; k < 12; k++) for (let i = 1; i < 27; i++) ys[i] = (ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4;      // one calm line over the pieces
    wallBead(root, side, [...flat.map((x) => [x, K.ceil(x, zW - 0.002) + 0.003]), ...bend.slice(1).map((x, i) => [x, ys[i + 1]])], (x, y) => (x <= n0 + 0.004 ? 0 : corner(bend.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a))).lean(y))); wallBead(root, side, [2.985, 2.503].map((y) => [noseX(y) - 0.0095, y])); }
  ceilBead(root, E, 0.004, -zW + 0.004, zW - 0.004); ceilBead(root, WX - 0.0005, -0.0035, K.DUF - 0.010, K.UF + 0.010);
  const drape = accordion(root, { x: E + 0.018, yTop: trackY - 0.0015, yBot: 2.614, zStow: oz0 - 0.1305, zFull: oz1 + 0.056, trim: oz0 });      // closes past the trim, onto the strip of wall; parks in the slot behind the left trim, only the edge of its post shows (3085)
  const drapeAct = new Actuator({ duration: 1.6, ease: ease.inOutCubic, value: 0, apply: (t) => drape.pose(t), onStart: () => playSfx('whoosh', drape.mesh, { zone: 'camper', volume: 0.25 }), onArrive: (t) => { if (t) playSfx('latch', drape.mesh, { zone: 'camper', volume: 0.4 }); } });
  registerInteractable([drape.mesh, drape.stack, drape.stile, ...drape.straps], { id: 'bed.drape', label: 'Bedroom privacy drape', group: G, action: () => { drapeAct.toggle(); }, state: () => (drapeAct.target > 0.5 ? 'Closed' : 'Open (stowed left)'), verb: () => (drapeAct.target > 0.5 ? 'Open' : 'Pull closed') });

  ctx.drapeAct = drapeAct;                                                 // tv.js keeps the TV out of its way
  return { drapeAct, cabAct };
}

/**
 * Pleated blind: crisp zig-zag folds (unshared vertices). It ends a hand's breadth over the bed (3119 to 3121). Its leading edge is a cream post of two rounded profiles with a groove between
 * them, the front one a little longer, with three latch holes and the maker's sticker round its edge; brass eyelets sit in the folds along the top; a strap of clear film with a brass snap,
 * fixed behind the driver-side trim, lies over the folds, and round the whole stack when it is parked (3121, 3081).
 */
function accordion(root, { x, yTop, yBot, zStow, zFull, trim }) {
  const H = yTop - yBot, N = 34;
  const g = new THREE.PlaneGeometry(1, H, N * 2, 1).toNonIndexed();
  g.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'drapeCream', color: 0xece5d2, roughness: 0.85, side: THREE.DoubleSide })); mesh.material.userData.pleated = true;      // lampshadows.js
  mesh.castShadow = mesh.receiveShadow = true;
  // pushed together it is a stack of 34 folds in 6 cm (its white stile then stands 1 cm out of the trim: 3085, 3077): far too fine to be drawn fold by fold (every shadow edge across it broke up into dots, 3081). Then one smooth
  // body stands in for it, and the folds are a picture that fades with distance
  const PW = 0.085, D = 0.028, POST = 0.0505, px = new Uint8Array(16 * 4); for (let i = 0; i < 16; i++) { const v = 255 * (0.80 + 0.20 * Math.sin((i + 0.5) / 16 * Math.PI) ** 0.6); px.set([v, v, v * 0.985, 255], i * 4); }
  const lines = new THREE.DataTexture(px, 16, 1); lines.colorSpace = THREE.SRGBColorSpace; lines.wrapS = THREE.RepeatWrapping; lines.minFilter = THREE.LinearMipmapLinearFilter; lines.magFilter = THREE.LinearFilter; lines.generateMipmaps = true; lines.anisotropy = 8; lines.needsUpdate = true;
  const pg = new THREE.BoxGeometry(D, H, PW), stack = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ name: 'drapeParked', color: 0xf4eddb, map: lines, roughness: 0.85 })); stack.castShadow = stack.receiveShadow = true; stack.position.set(x, (yTop + yBot) / 2, zStow + PW / 2);
  { const n = pg.attributes.normal, uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, Math.abs(n.getX(i)) > 0.5 ? uv.getX(i) * N : 0.5); }
  const base = g.attributes.position.array.slice(); g.attributes.position.setUsage(THREE.DynamicDrawUsage);      // it moves corner by corner: weld.js must leave it alone, or every second pleat is missing and one sees through
  // the post, its middle at z = 0
  const ivory = new THREE.MeshStandardMaterial({ name: 'drapePost', color: 0xe9e3d4, roughness: 0.45 }), V2 = (a, b) => new THREE.Vector2(a, b), put = (geo, m, name) => { const q = new THREE.Mesh(geo, m); q.name = name; q.castShadow = q.receiveShadow = true; return q; };
  const half = (z0, z1, t, r0, r1) => { const s = new THREE.Shape(), h = t / 2; s.moveTo(-h + r0, z0); s.lineTo(h - r0, z0); s.quadraticCurveTo(h, z0, h, z0 + r0); s.lineTo(h, z1 - r1); s.quadraticCurveTo(h, z1, h - r1, z1); s.lineTo(-h + r1, z1); s.quadraticCurveTo(-h, z1, -h, z1 - r1); s.lineTo(-h, z0 + r0); s.quadraticCurveTo(-h, z0, -h + r0, z0); return s; };      // x across the post, z along the track
  const prof = (shape, y0, y1) => new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, y0, 0), mirror = (sh) => new THREE.Shape(sh.getPoints(6).map((p) => V2(p.x, -p.y)).reverse());
  const top = yTop + 0.003, stile = new THREE.Group(); stile.name = 'drapePost'; stile.userData.mergeKids = true; stile.position.set(x, 0, 0);
  stile.add(put(toCreasedNormals(mergeAt([[prof(mirror(half(-0.0250, -0.0010, 0.0250, 0.0040, 0.0070)), yBot - 0.004, top), [0, 0, 0]], [prof(mirror(half(0.0010, 0.0250, 0.0280, 0.0070, 0.0110)), yBot - 0.018, top), [0, 0, 0]], [new THREE.BoxGeometry(0.0150, H, 0.0060), [0, (yTop + yBot) / 2, 0]]]), 0.6), ivory, 'drapePostBody'));
  // holes: one near the top, three in a row 20 cm lower, seen from either side as flat dark rounds
  { const disc = (r) => new THREE.CircleGeometry(r, 16), at = [[0.0030, top - 0.014], [0.0021, 3.0775], [0.0030, 3.0635], [0.0021, 3.0495]];
    const holes = mergeAt(at.flatMap(([r, y]) => [-1, 1].map((s) => [disc(r), [s * 0.01415, y, 0.0125], [0, s * Math.PI / 2, 0]])));
    // the sticker goes round the front edge: grey print too small to read, a flag
    const c = document.createElement('canvas'); c.width = 128; c.height = 192; const q = c.getContext('2d'); q.fillStyle = '#e4e1da'; q.fillRect(0, 0, 128, 192); q.fillStyle = '#8f9194'; for (let i = 0; i < 9; i++) q.fillRect(26, 12 + i * 8, 60 + (i * 37) % 26, 3.4);
    for (let i = 0; i < 9; i++) { q.fillStyle = i % 2 ? '#e9e6e2' : '#b5474b'; q.fillRect(22, 100 + i * 8, 84, 8); } q.fillStyle = '#34487e'; q.fillRect(70, 100, 36, 36); q.fillStyle = '#55504a'; q.fillRect(118, 180, 10, 12);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const curve = [0, 0.25, 0.5, 0.75, 1].map((q) => [0.0146 - 0.0112 * q * q, 0.0140 + 0.0116 * (1 - (1 - q) ** 2)]), line = [[-0.0146, 0.0060], ...curve.map(([a, b]) => [-a, b]), ...curve.reverse(), [0.0146, 0.0060]], pg2 = new THREE.PlaneGeometry(1, 0.062, line.length - 1, 1), P = pg2.attributes.position;
    for (let i = 0; i < P.count; i++) { const [a, b] = line[i % line.length]; P.setXYZ(i, a, top - 0.058 + P.getY(i), b); } pg2.computeVertexNormals(); { const u = holes.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.98, 0.02); }      // the holes take a dark dot in the picture's corner
    const st = put(mergeAt([[pg2, [0, 0, 0]], [holes, [0, 0, 0]]]), new THREE.MeshStandardMaterial({ name: 'drapeSticker', map: t, roughness: 0.5 }), 'drapeSticker'); st.castShadow = false; stile.add(st); }
  // eyelets: one shape, its rings go along with the folds
  const E1 = new THREE.TorusGeometry(0.0030, 0.0008, 5, 12).rotateY(Math.PI / 2).toNonIndexed(), EN = [3, 11, 19, 27, 35, 43, 51, 59], eg = mergeAt(EN.map(() => [E1, [0, 0, 0]])), eb = E1.attributes.position; eg.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const eyes = put(eg, mat('brass'), 'drapeEyelets'); eyes.castShadow = false; eyes.userData.noPick = eyes.userData.noMerge = true;
  // strap: 17 mm of clear film; drawn, it lies on the folds of the room side; parked, it goes once round
  const film = new THREE.MeshStandardMaterial({ name: 'clearFilm', color: 0xf6f6f2, roughness: 0.18, transparent: true, opacity: 0.30, depthWrite: false, side: THREE.DoubleSide }), sy = 2.960;
  const ribbon = (pts, drop) => { const n = pts.length, pos = [], uv = [], ix = []; pts.forEach(([a, b], i) => { const y = sy - drop * i / (n - 1); pos.push(a, y - 0.0085, b, a, y + 0.0085, b); uv.push(i / n, 0, i / n, 1); if (i) { const k = i * 2; ix.push(k - 2, k, k - 1, k - 1, k, k + 1); } }); const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g2.setIndex(ix); g2.computeVertexNormals(); return g2; };
  const snap = new THREE.LatheGeometry([[0, 0.0044], [0.0030, 0.0043], [0.0052, 0.0036], [0.0064, 0.0022], [0.0064, 0.0012], [0.0050, 0.0006], [0.0050, 0]].reverse().map(([r, y]) => V2(r, y)), 20);
  const strap = (pts, drop, at, rot) => { const q = new THREE.Group(); q.userData.mergeKids = true; const f = put(ribbon(pts, drop), film, 'drapeStrap'); f.castShadow = false; f.renderOrder = 3; q.add(f, put(mergeAt([[snap, at, rot]]), mat('brass'), 'drapeSnap')); root.add(q); return q; };
  const xr = x - 0.0175, strapOpen = strap(Array.from({ length: 24 }, (_, i) => [xr + 0.0022 * Math.sin(i * 1.9), trim + 0.137 * i / 23]), 0.016, [xr - 0.0004, sy - 0.0150, trim + 0.131], [0, 0, Math.PI / 2]);
  const z0 = zStow - 0.0015, z1 = zStow + PW + POST + 0.0012, a0 = x - 0.0160, a1 = x + 0.0160, strapParked = strap([[a0, z1 - 0.045], [a0, z1 - 0.011], [a0 + 0.004, z1 - 0.003], [a0 + 0.011, z1], [a1 - 0.011, z1], [a1 - 0.004, z1 - 0.003], [a1, z1 - 0.011], [a1, z0 + 0.028]], 0.014, [a1 + 0.0002, sy - 0.0140, z0 + 0.034], [0, 0, -Math.PI / 2]);
  root.add(mesh, stack, stile, eyes);
  const full = zFull - zStow - POST, pleat = full / N;
  function pose(t) {
    const pos = g.attributes.position; stack.visible = strapParked.visible = t < 0.01; mesh.visible = eyes.visible = !stack.visible; strapOpen.visible = t > 0.12;
    const width = PW + (full - PW) * t, seg = width / (N * 2);
    const depth = Math.min(0.03, Math.sqrt(Math.max(0, (pleat * 0.56) ** 2 - seg ** 2)) + 0.003);
    for (let i = 0; i < pos.count; i++) {
      const u = base[i * 3 + 2] + 0.5, y = base[i * 3 + 1], k = Math.round(u * N * 2);
      pos.setXYZ(i, x + (k % 2 ? depth : -depth) * 0.5, (yTop + yBot) / 2 + y, zStow + u * width);
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
    stile.position.z = zStow + width + POST / 2;
    { const q = eg.attributes.position, n = eb.count; EN.forEach((k, j) => { const z = zStow + (k + 0.5) / (N * 2) * width, e = (k % 2 ? 1 : -1) * 0.0016; for (let i = 0; i < n; i++) q.setXYZ(j * n + i, x + e + eb.getX(i), yTop - 0.017 + eb.getY(i), z + eb.getZ(i)); }); q.needsUpdate = true; eg.computeBoundingSphere(); eg.computeBoundingBox(); }
  }
  pose(0);
  return { mesh, stack, stile, straps: [strapOpen, strapParked], pose };
}

/** The round black speaker: a glossy flange 2 cm wide with four sunk screws (three can be counted in 3079) round a domed grille of perforated metal. Faces +z. */
function speakerGeo() {
  const V = (r, y) => new THREE.Vector2(r, y), turn = (p, n) => new THREE.LatheGeometry(p.map(([r, y]) => V(r, y)), n).rotateX(Math.PI / 2);
  const ring = turn([[0.0530, 0.0006], [0.0532, 0.0030], [0.0545, 0.0042], [0.0700, 0.0046], [0.0728, 0.0036], [0.0740, 0.0014], [0.0740, 0]].reverse(), 44), cone = turn([[0, 0.0104], [0.0170, 0.0099], [0.0330, 0.0080], [0.0450, 0.0052], [0.0533, 0.0022]].reverse(), 32), uv = cone.attributes.uv, P = cone.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / 0.0168, P.getY(i) / 0.0168); { const u = ring.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5, 0.5); }      // the flange takes one dark dot of the sheet's picture
  const head = turn([[0, 0.0012], [0.0010, 0.0003], [0.0024, 0.0010], [0.0036, 0.0006], [0.0038, 0]].reverse(), 12); return { ring, cone, screws: mergeAt([0.18, 0.68, 1.18, 1.68].map((a) => [head, [Math.cos(a * Math.PI) * 0.0630, Math.sin(a * Math.PI) * 0.0630, 0.0043]])) };
}
/** its perforated sheet: staggered round holes 2.1 mm apart, a picture that turns even grey-black with distance */
function speakerMesh() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#151617'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#040404'; for (let j = 0; j < 9; j++) for (let i = -1; i < 9; i++) { g.beginPath(); g.arc((i + (j % 2 ? 0.5 : 0)) * 16, j * 16, 5.2, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ name: 'speakerMesh', map: t, roughness: 0.40 });
}

/** One black curtain on its gliders. `side`: -1 the driver's. Open (t = 0) it is a bow: gathered at the track, drawn in at the tie, wide at the hem, whose outer corner hangs higher; closed it runs evenly to zMeet. */
function curtainPanel(root, { side, x, yTop, yBot, zMeet, tieY }) {
  const nu = 96, nv = 30, H = yTop - yBot, g = new THREE.PlaneGeometry(1, 1, nu, nv), mesh = new THREE.Mesh(g, mat('curtainBlack')), smooth = (a, b, q) => { const k = Math.min(1, Math.max(0, (q - a) / (b - a))); return k * k * (3 - 2 * k); };
  mesh.name = 'cabCurtain'; mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
  // the rail runs past the last glider on both sides: 2 cm toward the driver, 4 cm toward the kitchen, where one of its screws shows beside the cloth (3105, 3107; owner, 712)
  // the outer edge's place at the track, at the tie, at the hem, and how wide it is there (3105, 3107)
  const [zt, zk, zh] = side < 0 ? [-0.1110, -0.133, -0.170] : [0.3900, 0.427, 0.482], [wt, wk, wh] = [0.0820, 0.064, 0.138], vk = (yTop - tieY) / H, dir = -side, full = Math.abs(zMeet - zt), pos = g.attributes.position;
  // the gliders are all alike (owner, 721): the cloth comes to them, not they to the cloth. Each stands 9 mm out of the track, and the top of the curtain runs through their ends
  const TIP = K.bulkX - 0.0180, rider = [0.05, 0.35, 0.65, 0.95], tab = new THREE.BoxGeometry(0.0105, 0.0024, 0.0085).translate(TIP + 0.0042, 0, 0).toNonIndexed(), tn = tab.attributes.position.count, gl = new THREE.Mesh(mergeAt(rider.map(() => [tab, [0, 0, 0]])), lmat('jointBead')), gp = gl.geometry.attributes.position, base = gp.array.slice(); gl.name = 'curtainGliders'; gl.receiveShadow = true; gl.userData.noMerge = true; root.add(gl);
  const mix = THREE.MathUtils.lerp;
  function pose(t) {
    const o = 1 - t, edge = (v) => mix(v < vk ? mix(zt, zk, smooth(0.02, vk - 0.02, v)) : mix(zk, zh, smooth(vk + 0.02, 1.0, v)), zt, t), wide = (v) => mix(v < vk ? mix(wt, wk, smooth(0.04, vk - 0.03, v)) : mix(wk, wh, smooth(vk + 0.02, 0.98, v)), full, t);
    const fold = (u, v, n) => Math.sin(u * Math.PI * 2 * 6 + 1.2 * n) * mix(0.0075, 0.0150, o) * (1 - smooth(0.05, 0.50, v) * 0.72 * o), rough = (u, v) => 0.0030 * (vnoise(u * 9 + 3, v * 6) - 0.5);
    const off = rider.map((u) => { const n = vnoise(u * 3.1 + side * 7 + 20, 0); return x + 0.010 + fold(u, 0, n) + rough(u, 0) - TIP; }), pull = (u) => { let k = 0; while (k < rider.length - 2 && u > rider[k + 1]) k++; return mix(off[k], off[k + 1], smooth(rider[k], rider[k + 1], u)); };      // how far the cloth would hang from each glider's end
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, pinch = o * Math.exp(-(((v - vk) / 0.10) ** 2)), low = smooth(vk, 1, v);
      const lift = o * low * (0.046 * smooth(0.36, 0, u) + 0.022 * smooth(0.78, 1, u)), y = yTop - v * H + lift;                       // u = 0: the outer edge
      const n = vnoise(u * 3.1 + side * 7 + 20, v * 1.6), fine = fold(u, v, n), broad = Math.sin(u * Math.PI * 2 * 2.5 + 2.2 * n + v * 1.4) * mix(0.0060, 0.0150, o);
      const d = (fine * (1 - 0.6 * low * o) + broad * smooth(0, 0.2, v)) * (1 - 0.62 * pinch) + rough(u, v), near = Math.exp(-((v / 0.09) ** 2)), X = x + 0.0060 * o * low + 0.010 * Math.exp(-((v / 0.05) ** 2)) + d - pull(u) * near, most = K.bulkX - 0.0125;      // it never goes into the track or the window's frame
      pos.setXYZ(j * (nu + 1) + i, X > most - 0.008 ? most - 0.008 * Math.exp(-(X - most + 0.008) / 0.008) : X, y, edge(v) + dir * u * wide(v));
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
    rider.forEach((u, k) => { for (let i = k * tn; i < (k + 1) * tn; i++) gp.setXYZ(i, base[i * 3], base[i * 3 + 1] + yTop + 0.0015, base[i * 3 + 2] + zt + dir * u * wide(0)); }); gp.needsUpdate = true; gl.geometry.computeBoundingSphere(); gl.geometry.computeBoundingBox();      // from the cloth into the track
  }
  pose(0);
  return { mesh, pose };
}
