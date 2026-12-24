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
import { K, lmat, wood, woodDark, ply, makeRun, faceFrame, hollowBox, hingedDoor, liftDoor, tipDoor, drawer, slab, walkable, solid, meshBox, boxGeo, mergeAt, layTiles } from './kit.js';
import { valance, duvet, pillow, clothMat, worldUV, vnoise } from './soft.js';
import { ZONES, OPENINGS, IN } from '../../layout.js';
import { DINETTE } from './dinette.js';

/** inner face of the sloped nose at height y (exterior noseUpper, measured), minus a hair */
const noseX = (y) => (y <= 2.5 ? 3.262 : 3.262 - 0.8435 * (y - 2.5));

/** upholstered valance group: black board, grey liner behind the arch, grey piping */
export function hangValance(root, v, pos, ry, name) {
  const vg = new THREE.Group(); vg.name = name; vg.userData.static = true; vg.position.set(...pos); vg.rotation.y = ry; root.add(vg);
  for (const [g, m] of [[v.board, mat('valanceLeather')], [v.liner, mat('valanceLining')], [v.piping, mat('valancePiping')]]) { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; vg.add(q); }
  return vg;
}

export function buildBed(ctx) {
  const { app, root } = ctx;
  const G = 'Bed';
  const E = K.bedEdgeX, WX = K.bulkX, P = K.PLAT, zW = K.zR;
  const mW = 60 * IN, mT = ZONES.mattress.thickness;
  const mx0 = E + 0.018, mx1 = noseX(P + 0.1) - 0.03;
  const zIn = mW / 2 + 0.02;                     // inner face of the side ledges
  const mTop = P + mT;
  const wp = matTiled('wallpaper', 1, 1), felt = mat('ceilingFelt'), vinyl = matTiled('vinylPlank', 1, 1);
  const add = (g, m, name) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; if (name) q.name = name; root.add(q); return q; };

  // ================================================================== front wall (3085, 3107, 3119)
  const [oz0, oz1] = K.bedOpenZ, oT = K.bedOpenTop, oB = P + 0.012, nz = K.bedNotch.z, nl = K.bedNotch.zl, nY = P + K.bedNotch.y;
  const ct = OPENINGS.windows.cabThru, czc = (ct.z[0] + ct.z[1]) / 2;
  const T = 0.040;                                // trim width
  const rr = (z0, z1, y0, y1, r) => { const p = new THREE.Path(); p.moveTo(z0 + r, y0); p.lineTo(z1 - r, y0); p.quadraticCurveTo(z1, y0, z1, y0 + r); p.lineTo(z1, y1 - r); p.quadraticCurveTo(z1, y1, z1 - r, y1); p.lineTo(z0 + r, y1); p.quadraticCurveTo(z0, y1, z0, y1 - r); p.lineTo(z0, y0 + r); p.quadraticCurveTo(z0, y0, z0 + r, y0); return p; };
  {
    const s = new THREE.Shape(); s.moveTo(-zW - 0.006, K.W); s.lineTo(zW + 0.006, K.W); s.lineTo(zW + 0.006, K.CEIL + 0.006); s.lineTo(-zW - 0.006, K.CEIL + 0.006); s.closePath();     // into the ceiling: no daylight over the top
    const h = new THREE.Path(), k = T - 0.012;    // the hole edge hides under the trim
    [[oz0 - k, nY - k], [nl - k, nY - k], [nl - k, oB - k], [nz + k, oB - k], [nz + k, nY - k], [oz1 + k, nY - k], [oz1 + k, oT + k], [oz0 - k, oT + k]].forEach(([z, y], i) => (i ? h.lineTo(z, y) : h.moveTo(z, y))); h.closePath();
    s.holes.push(h, rr(ct.z[0] - 0.012, ct.z[1] + 0.012, ct.y[0] - 0.012, ct.y[1] + 0.012, 0.055));
    const g = new THREE.ExtrudeGeometry(s, { depth: E - WX, bevelEnabled: false, curveSegments: 8 });
    g.rotateY(-Math.PI / 2); g.translate(E, 0, 0); worldUV(g, 0.9); add(g, wp, 'frontWall');
  }
  // wood trim around the opening: flat boards wrapping face and jamb, butt-jointed like the real one
  const tx0 = WX - 0.011, tx1 = E + 0.004;
  const board = (z0, z1, y0, y1, grain) => slab(root, [tx0, y0, z0], [tx1, y1, z1], woodDark(), { grain, r: 0.002 });
  board(oz0 - T, oz1 + T, oT, oT + T, 'z');                                 // head
  board(oz0 - T, oz0, nY - T, oT, 'y'); board(oz1, oz1 + T, nY - T, oT, 'y'); // posts
  slab(root, [tx0 - 0.004, P - 0.085, nl], [tx1, oB, nz], woodDark(), { grain: 'z', r: 0.002 }).name = 'bedRail';   // deeper rail across the foot of the bed
  board(nz, nz + T, P - 0.085, nY - T, 'y'); board(nz, oz1, nY - T, nY, 'z');
  board(nl - T, nl, P - 0.085, nY - T, 'y'); board(oz0, nl, nY - T, nY, 'z');                                     // the step over the counter end
  solid(app, [WX, P, -zW], [E, K.CEIL, oz0]); solid(app, [WX, P, oz1], [E, K.CEIL, zW]);
  // passenger side of the opening: first a strip of wallpaper, then a wood box from the bed base to the ceiling that stands 11 cm proud of the wall.
  // The TV's plate bolts to its front, so the arm folds in FRONT of the drape (3086, 3087, 3089, 3090). One screw cap in its side.
  const tvBox = ctx.tvBox = { x: E + 0.110, z: 0.865 };
  { const xb = tvBox.x, zb = tvBox.z, top = K.CEIL + 0.004;
    slab(root, [E + 0.0005, P, zb], [xb, top, zb + 0.012], ply(), { grain: 'y', r: 0.0012 }).name = 'tvBoxSide'; slab(root, [xb - 0.012, P, zb + 0.0006], [xb + 0.0004, top, zW - 0.003], ply(), { grain: 'y', r: 0.0012 }).name = 'tvBoxFront';
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0062, 0.0014, 22).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'screwCap', color: 0x8d8678, roughness: 0.6 })); cap.position.set(E + 0.030, P + 0.625, zb - 0.0006); cap.scale.x = 1.25; cap.receiveShadow = true; root.add(cap);
    solid(app, [E, P, zb], [xb, K.CEIL, zW]); }

  // ---------------------------------------------------------------- cab-thru window: black rubber frame, bronze track, two tied-back curtains (3105, 3107)
  const rubber = mat('rubberBlack');
  {
    const o = 0.043, sh = new THREE.Shape(rr(ct.z[0] - o, ct.z[1] + o, ct.y[0] - o + 0.012, ct.y[1] + o, 0.075).getPoints(10)); sh.holes.push(rr(ct.z[0] - 0.002, ct.z[1] + 0.002, ct.y[0] - 0.002, ct.y[1] + 0.002, 0.05));
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.007, bevelOffset: -0.007, bevelSegments: 4, curveSegments: 10 });
    g.rotateY(-Math.PI / 2); g.translate(WX - 0.002, 0, 0); add(g, rubber, 'cabThruFrame');
    const q = new THREE.Shape(rr(ct.z[0] - 0.013, ct.z[1] + 0.013, ct.y[0] - 0.013, ct.y[1] + 0.013, 0.056).getPoints(10)); q.holes.push(rr(ct.z[0] - 0.003, ct.z[1] + 0.003, ct.y[0] - 0.003, ct.y[1] + 0.003, 0.051));
    const sleeve = new THREE.ExtrudeGeometry(q, { depth: K.xF - WX - 0.002, bevelEnabled: false, curveSegments: 10 });
    sleeve.rotateY(-Math.PI / 2); sleeve.translate(K.xF - 0.001, 0, 0); add(sleeve, rubber);
    const n = 6; for (let i = 0; i < n; i++) for (const y of [ct.y[0] - 0.018, ct.y[1] + 0.024]) { const sc = new THREE.Mesh(new THREE.SphereGeometry(0.004, 10, 6), lmat('blackMatte')); sc.position.set(WX - 0.0205, y, ct.z[0] + 0.02 + ((ct.z[1] - ct.z[0] - 0.04) * i) / (n - 1)); root.add(sc); }
  }
  const stepTop = K.W + 0.005, half = (ct.z[1] - ct.z[0]) / 2 + 0.115, rodY = Math.min(ct.y[1] + 0.066, P - 0.1), tieY = (rodY + stepTop) / 2 - 0.05;
  slab(root, [WX - 0.024, rodY - 0.008, czc - half], [WX - 0.001, rodY + 0.012, czc + half], lmat('pull'), { r: 0.003, cast: false }).name = 'cabThruTrack';
  const curt = [-1, 1].map((s) => curtainPanel(root, { x: WX - 0.036, yTop: rodY - 0.004, yBot: stepTop + 0.012, zEdge: czc + s * half, zMeet: czc - s * 0.012, tieY }));
  const ties = [-1, 1].map((s) => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.010, 8, 22).rotateX(Math.PI / 2).scale(0.9, 1.5, 1.15), mat('curtainBlack')); t.position.set(WX - 0.036, tieY, czc + s * (half - 0.036)); root.add(t); return t; });
  const cabAct = new Actuator({ duration: 1.0, ease: ease.inOutCubic, value: 0, apply: (t) => { curt.forEach((c) => c.pose(t)); for (const tie of ties) tie.visible = t < 0.05; }, onStart: () => playSfx('whoosh', curt[0].mesh, { zone: 'camper', volume: 0.2 }) });
  registerInteractable([...curt.map((c) => c.mesh), ...ties], { id: 'bed.cabThruCurtain', label: 'Cab-thru window curtains', group: G, action: () => cabAct.toggle(), state: () => (cabAct.target > 0.5 ? 'Closed' : 'Open (tied back)'), verb: () => (cabAct.target > 0.5 ? 'Tie back' : 'Close') });

  // ================================================================== raised vinyl step between bench face and kitchen face (2796, 3103–3107)
  const sx = DINETTE.front.x0, sz = [K.dinetteAisleZ + 0.001, K.KF - 0.001];
  // seven rows of tiles ACROSS the camper, joints where 3105 has them (scripts/tex/gen.mjs plank)
  layTiles(slab(root, [sx - 0.012, K.W - 0.006, sz[0]], [WX - 0.001, stepTop, sz[1]], vinyl, { tile: 2.4, r: 0.002 }), 'z', [sx - 0.012, sz[0]]).name = 'stepTop';
  // the drawer front covers the middle 71% of the riser, with a strip of plain wood on either side (2796); it lies on that face, under the tiles' edge
  const sw = sz[1] - sz[0], dm = sw * 0.145, d0 = sz[0] + dm, d1 = sz[1] - dm, dy0 = K.F + 0.034, dy1 = K.W - 0.016, fa = sx + 0.0200, fb = fa + 0.012;
  slab(root, [fa, K.F + 0.001, sz[0]], [fb, K.W - 0.0065, d0 + 0.020], ply(), { grain: 'y', cast: false }).name = 'stepFace'; slab(root, [fa, K.F + 0.001, d1 - 0.020], [fb, K.W - 0.0065, sz[1]], ply(), { grain: 'y', cast: false }).name = 'stepFace';
  slab(root, [fa, K.F + 0.001, d0 + 0.020], [fb, dy0 + 0.012, d1 - 0.020], ply(), { grain: 'z', cast: false }).name = 'stepFace'; slab(root, [fa, dy1 - 0.012, d0 + 0.020], [fb, K.W - 0.0065, d1 - 0.020], ply(), { grain: 'z', cast: false }).name = 'stepFace';
  drawer({ run: makeRun(root, '-x', sx), x0: d0, x1: d1, y0: dy0, y1: dy1, z: -0.0195, depth: 0.42, travel: 0.36, id: 'bed.stepDrawer', label: 'Step drawer', group: G, pull: {} });
  walkable(app, [sx, K.F, sz[0]], [WX + 0.03, stepTop, sz[1]]);

  // ================================================================== platform, mattress, duvet, pillows
  slab(root, [E, P - 0.06, -zW + 0.002], [3.255, P, zW - 0.002], lmat('birch'), { cast: false });
  const mattress = new THREE.Mesh(boxGeo(mx1 - mx0, mT - 0.004, mW, { r: 0.045, tile: 1 }), clothMat('sheet'));   // light mauve-grey fitted sheet (3085, 3103)
  mattress.position.set((mx0 + mx1) / 2, P + mT / 2, 0); mattress.castShadow = mattress.receiveShadow = true; root.add(mattress);
  // rumpled striped cover, spilling over the foot inside the opening (scripts/cloth/duvet.mjs)
  const dv = duvet({ x0: mx0, top: mTop }), stripe = clothMat('stripe'); add(dv.geo, stripe, 'duvet');
  { // its buttoned end is the hem at the foot: grey shell buttons, visible on the driver half (3085)
    const btn = new THREE.LatheGeometry([[0.0072, 0], [0.0074, 0.0014], [0.0066, 0.0030], [0.0052, 0.0028], [0.0042, 0.0017], [0, 0.0017]].map(([r, y]) => new THREE.Vector2(r, y)), 20), up = new THREE.Vector3(0, 1, 0), geos = [];
    for (let k = 0; k < 6; k++) { const { p, n } = dv.at(3, 14 + k * 14); if (n.x > 0.3) n.negate(); const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, n)); p.addScaledVector(n, 0.0016); geos.push([btn, p.toArray(), [e.x, e.y, e.z]]); }
    add(mergeAt(geos), new THREE.MeshStandardMaterial({ name: 'duvetButton', color: 0x8f8a8a, roughness: 0.35 }), 'duvetButtons');
  }
  // two plump black shams, plain cloth inside a loose flat border (user: a seam round the edge, no pleats), leaning back on two cream
  // sleeping pillows that lie flat against the nose (3083, 3085: cream shows in the gap between them)
  const black = clothMat('black'), cream = clothMat('cream');
  [[-0.350, 4, 0.03], [0.345, 9, -0.04]].forEach(([z, seed, yaw]) => { const q = add(pillow(0.44, 0.66, 0.165, { seed, rest: 0.8 }), cream, 'pillowBack'); q.rotation.set(0, yaw, 0.05); q.position.set(3.005, mTop + 0.072, z); });
  [[-0.366, 3, 0.03], [0.372, 8, -0.04]].forEach(([z, seed, yaw]) => { const q = add(pillow(0.50, 0.70, 0.185, { seed, flange: 0.042, rest: 0.2 }), black, 'pillow'); q.rotation.set(0, yaw, 0.74); q.position.set(2.815, mTop + 0.232, z); });

  // ---------------------------------------------------------------- nose: felt wall under the slope, base strip, arched black valance across the top (3083, 3085)
  slab(root, [3.262, P, -zW + 0.003], [3.27, 2.505, zW - 0.003], felt, { tile: 0.5, cast: false }).name = 'noseFelt';
  slab(root, [3.246, P + 0.002, -zW + 0.003], [3.261, P + 0.30, zW - 0.003], ply(), { grain: 'z', cast: false });
  { const y1 = 3.19, dy = y1 - 2.5, L = Math.hypot(dy, 0.8435 * dy), m = meshBox(0.004, L, 2 * zW - 0.006, felt, [(noseX(2.5) + noseX(y1)) / 2 - 0.004, (2.5 + y1) / 2 - 0.003, 0], { tile: 0.5, cast: false }); m.rotation.z = Math.atan(0.8435); m.name = 'noseFeltSlope'; root.add(m); }
  hangValance(root, valance(2 * zW - 0.012, { depth: 0.15, hEnd: 0.185, hMid: 0.095, flat: 0.10 }), [2.80, 3.222, 0], -Math.PI / 2, 'noseValance');
  for (const [key, side] of [['caboverLeft', -1], ['caboverRight', 1]]) {
    const w = OPENINGS.windows[key];
    const va = w.x[0] - 0.085, vb = Math.min(w.x[1] + 0.085, 2.65 - 0.030);        // stops 3 cm short of the nose valance (its front board stands at x 2.65), wallpaper shows between them (3079)
    hangValance(root, valance(vb - va, { depth: 0.125, hEnd: 0.155, hMid: 0.075 }), [(va + vb) / 2, w.y[1] + 0.128, side * (zW - 0.001)], side > 0 ? Math.PI : 0, 'windowValance');
  }
  // Two low padded ribs under the ceiling (3079 rectified with the lamp and the valance; 3085, 8408): from the bed opening to 14 cm before
  // the valance, where they end round. A steep inner side, a crest 7 cm further out, then a long soft slope back into the ceiling.
  for (const s of [-1, 1]) {
    const x0 = E + 0.002, x1 = 2.512, NX = 60, prof = [[0, 0], [0.004, 0.0035], [0.010, 0.0120], [0.017, 0.0195], [0.027, 0.0235], [0.042, 0.0258], [0.058, 0.0272], [0.069, 0.0275], [0.078, 0.0262], [0.090, 0.0218], [0.104, 0.0155], [0.120, 0.0092], [0.138, 0.0042], [0.158, 0.0012], [0.176, 0]], pos = [], uv = [], idx = [], M1 = prof.length;
    for (let i = 0; i <= NX; i++) {
      const x = x0 + (x1 - x0) * (1 - (1 - i / NX) ** 1.8), u = Math.min(1, (x1 - x) / 0.075), end = Math.sqrt(Math.max(0, 1 - (1 - u) ** 2)), zc = 0.069, y = app._ceilingAt(x) + 0.0024;
      prof.forEach(([d, h], j) => { const z = s * (0.608 + zc + (d - zc) * (0.30 + 0.70 * end)); pos.push(x, y - 0.0008 - h * end * 0.94, z); uv.push(x / 0.8, z / 0.8); if (i && j) { const A = (i - 1) * M1 + j - 1, B = A + 1, C = i * M1 + j - 1, D = C + 1; if (s > 0) idx.push(A, C, B, B, C, D); else idx.push(A, B, C, B, D, C); } });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    add(g, matTiled('ceilingFelt', 1, 1), 'cabCeilingRib').castShadow = false;       // the ceiling's own cloth, same scale
  }

  // ================================================================== side ledges under the windows, 2 lift lids each (3079, 3083)
  // Lids sit flush in a wood top, hinged on the WALL side a few cm off the wall: they swing up and
  // lean back on the window trim (~92°). Both open the same papered cavity, down to the platform.
  const nsTop = P + 0.225, nsX = [1.812, 3.245], lids = [[2.035, 2.555], [2.62, 3.088]];
  for (const side of [-1, 1]) {
    const zi = side * zIn, zf = zi + side * 0.019, zh = side * (zW - 0.05), zwall = side * (zW - 0.003);
    const lo = (a, b) => [Math.min(a, b), Math.max(a, b)], tb = nsTop - 0.02;
    const [fz0, fz1] = lo(zi, zf), [dz0, dz1] = lo(zf, zh + side * 0.002), [rz0, rz1] = lo(zh + side * 0.002, zwall), [cz0, cz1] = lo(zf, zh);
    slab(root, [nsX[0], P, fz0], [nsX[1], nsTop, fz1], ply(), { grain: 'x' }).name = 'ledgeFace';
    slab(root, [nsX[0], nsTop - 0.03, rz0], [nsX[1], nsTop, rz1], ply(), { grain: 'x' }).name = 'ledgeWallRail';
    // fixed top between / beside the lids (the plain stretch next to the cubby in 3083)
    for (const [a, b] of [[nsX[0], lids[0][0]], [lids[0][1], lids[1][0]], [lids[1][1], nsX[1]]]) slab(root, [a, tb, dz0], [b, nsTop, dz1], ply(), { grain: 'x' }).name = 'ledgeTop';
    const holder = new THREE.Group(); holder.userData.static = true; holder.position.set(0, nsTop, zh); root.add(holder);            // hinge line on the top surface
    holder.rotation.set(-Math.PI / 2, 0, side > 0 ? Math.PI : 0);   // local y: hinge → bed is -y, local z up; local x = world x (driver) / -world x (passenger)
    const lidDepth = Math.abs(zh - zf) - 0.003;
    { // one open space under both lids, no partition (user, 2026-12-23): papered floor, ends and long sides; the wood between the lids is only a top
      const t = 0.01, x0 = lids[0][0], x1 = lids[1][1], yb = P + t, yt = tb - 0.002, w = x1 - x0, d = cz1 - cz0, cx = (x0 + x1) / 2, cz = (cz0 + cz1) / 2;
      const m = new THREE.Mesh(mergeAt([
        [boxGeo(w + 2 * t, t, d, { tile: 0.9 }), [cx, P + t / 2, cz]],
        [boxGeo(t, yt - yb, d, { tile: 0.9 }), [x0 - t / 2, (yb + yt) / 2, cz]], [boxGeo(t, yt - yb, d, { tile: 0.9 }), [x1 + t / 2, (yb + yt) / 2, cz]],
        [boxGeo(w, yt - yb, t, { tile: 0.9 }), [cx, (yb + yt) / 2, cz0 + t / 2]], [boxGeo(w, yt - yb, t, { tile: 0.9 }), [cx, (yb + yt) / 2, cz1 - t / 2]],
      ]), wp); m.name = 'ledgeCavity'; m.receiveShadow = true; root.add(m);
    }
    lids.forEach(([x0, x1], i) => { // the front one opens as far as the sloping felt wall at its front corner allows
      const w = x1 - x0;
      const a = x0 + 0.002, b = x1 - 0.002;
      const lid = liftDoor({ run: holder, x0: side > 0 ? -b : a, x1: side > 0 ? -a : b, y0: -lidDepth, y1: 0, t: 0.02, z: 0, hingeOnFace: true, strut: false, id: `bed.ledge${side > 0 ? 'R' : 'L'}${i + 1}`, label: `Cabover ledge lid (${side > 0 ? 'passenger' : 'driver'} ${i ? 'front' : 'rear'})`, group: G, maxAngle: i ? Math.asin(Math.min(0.98, (2.5 + (3.262 - (b + 0.012)) / 0.8435 - nsTop - 0.014) / lidDepth)) : THREE.MathUtils.degToRad(92), pull: { len: 0.128, fromBottom: 0.045 } });
      for (const hx of [0.16, w - 0.16]) lid.pivot.add(meshBox(0.034, 0.016, 0.006, mat('satinNickel'), [hx - w / 2, -0.012, -0.022], { cast: false }));   // hinge leaves under the lid (3083)
      const [sz0, sz1] = lo(zi, zwall);
      solid(app, [x0, P, sz0], [x1, nsTop, sz1], { enabled: () => lid.act.value < 0.05 });
    });
  }

  // ---------------------------------------------------------------- cubby under the TV (passenger, 3083, 3089, 3090): stands above the mattress,
  // drop-front: hinged at its bottom edge, opens toward the bed and rests just ABOVE the bedding, almost flat (the pull is
  // underneath then) — user, repeatedly. Cable tray on top, papered side with a round speaker facing the nose
  const cx0 = E + 0.012, cx1 = 1.806, bx = tvBox.x + 0.001, tvRun = makeRun(root, '-z', zIn);      // the cubby starts at the front of the TV's box
  const tvx = [-cx1 + 0.022, -bx - 0.022], cb0 = mTop + 0.088, cb1 = P + 0.385, tvDepth = zW - zIn - 0.004;
  faceFrame(tvRun, -cx1, -bx, P, cb1 + 0.014, [[tvx[0], tvx[1], cb0, cb1]]).name = 'tvCubbyFace';
  hollowBox(tvRun, tvx[0], tvx[1], P + 0.004, cb1, tvDepth);              // the inside goes down to the bed base, well below the door (user)
  slab(root, [cx1 - 0.012, P, zIn + 0.0195], [cx1, cb1 + 0.014, zW - 0.003], wp, { tile: 0.9 }).name = 'tvCubbySide';
  slab(root, [bx, cb1 + 0.014, zIn - 0.012], [cx1 + 0.008, cb1 + 0.032, zW - 0.003], ply(), { grain: 'x', r: 0.002 }).name = 'tvCubbyTop';
  for (const [a, b, gr] of [[[bx, zIn - 0.012], [cx1 + 0.008, zIn + 0.002], 'x'], [[cx1 - 0.006, zIn + 0.002], [cx1 + 0.008, zW - 0.003], 'z']]) slab(root, [a[0], cb1 + 0.032, a[1]], [b[0], cb1 + 0.058, b[1]], ply(), { grain: gr, r: 0.002 });
  tipDoor({ run: tvRun, x0: tvx[0] - 0.009, x1: tvx[1] + 0.009, y0: cb0 - 0.009, y1: cb1 + 0.006, id: 'bed.tvCabinet', label: 'Cubby under the TV (drop-front)', group: G, maxAngle: THREE.MathUtils.degToRad(84), pull: {} });
  ctx.tvCubbyTop = cb1 + 0.058;
  { const sp = new THREE.Group(); sp.userData.static = true; sp.rotation.y = Math.PI / 2; sp.position.set(cx1 + 0.001, (nsTop + cb1) / 2 + 0.008, (zIn + zW) / 2 - 0.02); root.add(sp);
    sp.add(new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.006, 10, 48), lmat('black')));
    sp.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 40, 8, 0, Math.PI * 2, 0, Math.asin(0.4)).rotateX(Math.PI / 2).translate(0, 0, -0.16 * Math.cos(Math.asin(0.4)) + 0.002), lmat('blackMatte')));
    ctx.bedSpeaker = sp; }

  // ---------------------------------------------------------------- closet on the driver side inside the bed opening (3081, 3085)
  const clRun = makeRun(root, '+z', -zIn), clTop = 3.285;
  const clx = [cx0 + 0.046, cx1 - 0.022], cl0 = mTop + 0.17, cl1 = 3.12, clDepth = zW - zIn - 0.004;
  const face = faceFrame(clRun, cx0, cx1, P, clTop, [[clx[0], clx[1], cl0, cl1]]); face.name = 'closetFace';
  // it runs right up to the ceiling and follows its slope, with the pale bead along the joint (3081, 3085; user)
  const upTo = (m, wx) => { const p = m.geometry.attributes.position, u = m.geometry.attributes.uv, y = m.position.y; for (let i = 0; i < p.count; i++) if (p.getY(i) + y > clTop - 0.004) { const d = app._ceilingAt(wx(p.getX(i))) + 0.003 - clTop; p.setY(i, p.getY(i) + d); } p.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); };
  upTo(face, (x) => x);
  hollowBox(clRun, clx[0], clx[1], P + 0.004, cl1, clDepth, { mat: wp });   // one open space, no shelves; its floor is the bed base, well below the opening (user)
  { const sd = slab(root, [cx1 - 0.014, P, -zW + 0.003], [cx1, clTop, -zIn - 0.0195], ply(), { grain: 'y' }); sd.name = 'closetSide'; upTo(sd, (x) => x + cx1 - 0.007); }
  { const b = new THREE.MeshStandardMaterial({ name: 'jointBead', color: 0xd9d5ca, roughness: 0.5 }), h = 0.0075, bar = (len, x, z, along, tilt) => { const m = slab(root, [x - (along ? len / 2 : h / 2), 0, z - (along ? h / 2 : len / 2)], [x + (along ? len / 2 : h / 2), h, z + (along ? h / 2 : len / 2)], b, { r: 0.002, cast: false }); m.position.y = app._ceilingAt(x) - h / 2 + 0.001; m.rotation.z = tilt; m.name = 'ceilingBead'; };
    const t = Math.atan((app._ceilingAt(cx1) - app._ceilingAt(cx0)) / (cx1 - cx0)); bar(cx1 - cx0, (cx0 + cx1) / 2, -zIn + h / 2, true, t); bar(zW - zIn - 0.004, cx1 + h / 2, -(zW + zIn) / 2, false, t); }
  hingedDoor({ run: clRun, x0: clx[0] - 0.010, x1: clx[1] + 0.010, y0: cl0 - 0.010, y1: cl1 + 0.010, hinge: 'right', id: 'bed.closet', label: 'Cabover closet (driver side)', group: G, pull: { vertical: true } });

  // ---------------------------------------------------------------- ONE accordion drape across the opening (3119, 3081)
  const trackY = oT - 0.002;
  // bed side of the wall above the opening (2802): a wood rail with its screw holes, the drape's ivory track along its lower edge, one short
  // post from the rail up to the ceiling, three screws in the wallpaper, and the pale bead where wall and ceiling meet. All placed by working out
  // where 2802 was taken from: post 48 mm wide on the driver side of the middle, holes every 35 cm, rail 30 mm above a 25 mm track
  { const ivory = new THREE.MeshPhysicalMaterial({ name: 'trackIvory', color: 0xe2ddcf, roughness: 0.42, specularIntensity: 0.6 }), za = oz0 - 0.080, zb = tvBox.z - 0.002, yR = oT + 0.0185, yT = yR + 0.030;
    slab(root, [E - 0.003, yR, za], [E + 0.0190, yT, zb], woodDark(), { grain: 'z', r: 0.002 }).name = 'drapeRail';
    slab(root, [E - 0.003, yT - 0.002, -0.159], [E + 0.0185, K.CEIL + 0.004, -0.111], woodDark(), { grain: 'y', r: 0.0015 }).name = 'headerPost';
    const tr = new THREE.Shape([[0, 0.0185], [0.021, 0.0185], [0.021, 0.0155], [0.0245, 0.0142], [0.0245, -0.0050], [0.0215, -0.0065], [0.0215, 0.0030], [0.0145, 0.0030], [0.0145, -0.0055], [0, -0.0055]].map(([x, y]) => new THREE.Vector2(x, y)));
    const tg = new THREE.ExtrudeGeometry(tr, { depth: zb - za - 0.004, bevelEnabled: false }), tm = new THREE.Mesh(tg, ivory); tm.name = 'drapeTrack'; tm.position.set(E + 0.0010, oT, za + 0.002); tm.castShadow = tm.receiveShadow = true; root.add(tm);
    // sunk screws: a shallow brown hole, shaded at the top, with a dull screw at the bottom; small round-head screws in the wallpaper, no brighter than the paper
    const hc = document.createElement('canvas'); hc.width = hc.height = 64; const hq = hc.getContext('2d'), lg = hq.createLinearGradient(0, 0, 0, 64);
    lg.addColorStop(0, '#2c221a'); lg.addColorStop(0.45, '#4a3b2f'); lg.addColorStop(1, '#7d6a58'); hq.fillStyle = lg; hq.fillRect(0, 0, 64, 64); hq.fillStyle = '#5d554c'; hq.beginPath(); hq.arc(34, 38, 13, 0, 7); hq.fill(); hq.strokeStyle = '#30281f'; hq.lineWidth = 4; hq.beginPath(); hq.moveTo(28, 44); hq.lineTo(40, 32); hq.stroke();
    const ht = new THREE.CanvasTexture(hc); ht.colorSpace = THREE.SRGBColorSpace;
    const hole = new THREE.CircleGeometry(0.0043, 20).rotateY(Math.PI / 2), head = new THREE.SphereGeometry(0.0028, 14, 8).scale(0.42, 1, 1), hz = [-0.700, -0.354, -0.006, 0.349, 0.696], sz = [0.040, 0.274, 0.475];
    root.add(new THREE.Mesh(mergeAt(hz.map((z) => [hole, [E + 0.0194, yR + 0.016, z]])), new THREE.MeshStandardMaterial({ name: 'screwHole', map: ht, roughness: 0.9 })));
    root.add(new THREE.Mesh(mergeAt(sz.map((z) => [head, [E + 0.0004, yT + 0.006, z]])), new THREE.MeshStandardMaterial({ name: 'wallScrew', color: 0x8a857b, roughness: 0.5, metalness: 0.4 }))); }
  { const bead = new THREE.MeshStandardMaterial({ name: 'jointBead', color: 0xd9d5ca, roughness: 0.5 }), b = 0.0105; for (const [x0, x1] of [[E - 0.003, E + b], [WX - b, WX + 0.003]]) slab(root, [x0, K.CEIL - 0.0095, -zW + 0.004], [x1, K.CEIL + 0.006, zW - 0.004], bead, { r: 0.003, cast: false }).name = 'ceilingBead'; }
  const drape = accordion(root, { x: E + 0.018, yTop: trackY - 0.0015, yBot: P + 0.185, zStow: oz0 - 0.078, zFull: oz1 + 0.056 });   // closes past the trim, onto the strip of wall; parks behind the left trim, only its white stile shows (3085)
  const drapeAct = new Actuator({ duration: 1.6, ease: ease.inOutCubic, value: 0, apply: (t) => drape.pose(t), onStart: () => playSfx('whoosh', drape.mesh, { zone: 'camper', volume: 0.25 }), onArrive: (t) => { if (t) playSfx('latch', drape.mesh, { zone: 'camper', volume: 0.4 }); } });
  registerInteractable([drape.mesh, drape.stack, drape.stile, drape.knob], { id: 'bed.drape', label: 'Bedroom privacy drape', group: G, action: () => { drapeAct.toggle(); }, state: () => (drapeAct.target > 0.5 ? 'Closed' : 'Open (stowed left)'), verb: () => (drapeAct.target > 0.5 ? 'Open' : 'Pull closed') });

  return { drapeAct, cabAct };
}

/** Pleated blind: crisp zig-zag folds (unshared vertices), rigid white leading stile with a brass knob. */
function accordion(root, { x, yTop, yBot, zStow, zFull }) {
  const H = yTop - yBot, N = 34;
  const g = new THREE.PlaneGeometry(1, H, N * 2, 1).toNonIndexed();
  g.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'drapeCream', color: 0xece5d2, roughness: 0.85, side: THREE.DoubleSide })); mesh.material.userData.pleated = true;      // lampshadows.js
  mesh.castShadow = mesh.receiveShadow = true;
  // pushed together it is a stack of 34 folds in 10 cm: far too fine to be drawn fold by fold (every shadow edge across it broke up into dots, 3081). Then one smooth
  // body stands in for it, and the folds are a picture that fades with distance
  const PW = 0.10, D = 0.028, px = new Uint8Array(16 * 4); for (let i = 0; i < 16; i++) { const v = 255 * (0.80 + 0.20 * Math.sin((i + 0.5) / 16 * Math.PI) ** 0.6); px.set([v, v, v * 0.985, 255], i * 4); }
  const lines = new THREE.DataTexture(px, 16, 1); lines.colorSpace = THREE.SRGBColorSpace; lines.wrapS = THREE.RepeatWrapping; lines.minFilter = THREE.LinearMipmapLinearFilter; lines.magFilter = THREE.LinearFilter; lines.generateMipmaps = true; lines.anisotropy = 8; lines.needsUpdate = true;
  const pg = new THREE.BoxGeometry(D, H, PW), stack = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ name: 'drapeParked', color: 0xf4eddb, map: lines, roughness: 0.85 })); stack.castShadow = stack.receiveShadow = true; stack.position.set(x, (yTop + yBot) / 2, zStow + PW / 2);
  { const n = pg.attributes.normal, uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, Math.abs(n.getX(i)) > 0.5 ? uv.getX(i) * N : 0.5); }
  const base = g.attributes.position.array.slice(); g.attributes.position.setUsage(THREE.DynamicDrawUsage);      // it moves corner by corner: weld.js must leave it alone, or every second pleat is missing and one sees through
  const stile = meshBox(0.018, H + 0.006, 0.026, mat('plasticWhite'), [x, (yTop + yBot) / 2, zStow], { r: 0.003 });
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.009, 14, 10), mat('brass'));
  root.add(mesh, stack, stile, knob);
  const full = zFull - zStow - 0.026, pleat = full / N;
  function pose(t) {
    const pos = g.attributes.position; stack.visible = t < 0.01; mesh.visible = !stack.visible;
    const width = PW + (full - PW) * t, seg = width / (N * 2);
    const depth = Math.min(0.03, Math.sqrt(Math.max(0, (pleat * 0.56) ** 2 - seg ** 2)) + 0.003);
    for (let i = 0; i < pos.count; i++) {
      const u = base[i * 3 + 2] + 0.5, y = base[i * 3 + 1], k = Math.round(u * N * 2);
      pos.setXYZ(i, x + (k % 2 ? depth : -depth) * 0.5, (yTop + yBot) / 2 + y, zStow + u * width);
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
    stile.position.z = zStow + width + 0.013; knob.position.set(x - 0.016, (yTop + yBot) / 2, stile.position.z);
  }
  pose(0);
  return { mesh, stack, stile, knob, pose };
}

/** One black curtain: hangs from the track at zEdge, gathered at the tie when open, drawn to zMeet when closed. */
function curtainPanel(root, { x, yTop, yBot, zEdge, zMeet, tieY }) {
  const nu = 120, nv = 26, H = yTop - yBot, dir = Math.sign(zMeet - zEdge);
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), mesh = new THREE.Mesh(g, mat('curtainBlack'));
  mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
  const pos = g.attributes.position, folds = 4.5;
  function pose(t) {
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, y = yTop - v * H;
      const waist = (1 - t) * Math.exp(-(((y - tieY) / 0.055) ** 2));              // pinched by the tie-back
      const w = THREE.MathUtils.lerp(0.075 + 0.018 * v, Math.abs(zMeet - zEdge), t) * (1 - 0.42 * waist);
      const off = 0.017 * waist, amp = THREE.MathUtils.lerp(0.015, 0.008, t) * (1 - 0.35 * waist) * (0.75 + 0.35 * v) * (0.7 + 0.6 * vnoise(u * 4 + zEdge * 9, 1));
      const ph = u * Math.PI * 2 * folds + 1.6 * vnoise(u * 3 + zEdge * 5, v * 1.8);
      pos.setXYZ(j * (nu + 1) + i, x + Math.sin(ph) * amp + 0.004 * (vnoise(u * 9, v * 5) - 0.5), y, zEdge + dir * (off + u * w));
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
  }
  pose(0);
  return { mesh, pose };
}
