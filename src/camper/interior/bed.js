// Cabover bedroom per docs/CABINETS.md and photos 3079–3090, 3085, 3119–3121, 2796, 3105:
// 60×80 queen running FORE-AFT with two dark pillows at the nose, striped duvet,
// padded charcoal nose panel, a ledge under each side window with 2 lift-up lids
// (driver ledge face carries a round speaker, 3083), TV cabinet with a DROP-FRONT
// door under the TV (passenger, 3080), closet on the driver side inside the bed
// opening (3081), black curved padded valances over the side windows, wood-framed
// bed opening with ONE cream accordion drape (stowed left, pulled right), bed step
// with a drawer, black cab-thru curtain. Nothing over the bed (3085).
import * as THREE from 'three';
import { mat, matTiled } from '../../core/materials.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { makeNoise } from '../../core/noise.js';
import { K, lmat, wood, makeRun, faceFrame, hollowBox, hingedDoor, liftDoor, tipDoor, drawer, slab, walkable, solid, meshBox, boxGeo, mergeAt } from './kit.js';
import { ZONES, OPENINGS, IN } from '../../layout.js';

export function buildBed(ctx) {
  const { app, root } = ctx;
  const G = 'Bed';
  const E = K.bedEdgeX, P = K.PLAT, zW = 1.18;
  const noseX = 3.06;
  const mW = 60 * IN, mL = 80 * IN, mT = ZONES.mattress.thickness;
  const mx0 = E + 0.012, mx1 = mx0 + mL;
  const zIn = mW / 2 + 0.02;                     // inner face of the side ledges

  // ---------------------------------------------------------------- platform + front fascia
  slab(root, [E, P - 0.06, -zW], [noseX + 0.04, P, zW], lmat('birch'), { cast: false });
  slab(root, [E - 0.022, P - 0.09, -zW], [E, P + 0.025, K.bedOpenZ[1] + 0.05], wood(), { grain: 'z' });
  slab(root, [E, P - 0.075, -K.basement], [K.xF, P - 0.06, K.basement], lmat('cabInterior'), { cast: false });

  // ---------------------------------------------------------------- mattress, duvet, pillows at the nose (3085)
  const mattress = new THREE.Mesh(boxGeo(mL, mT, mW, { r: 0.035, tile: 1 }), lmat('sheet'));
  mattress.position.set((mx0 + mx1) / 2, P + mT / 2, 0); mattress.castShadow = mattress.receiveShadow = true;
  root.add(mattress);
  const mTop = P + mT;
  const duvet = wrinkled(mL * 0.8, 0.035, mW + 0.04, 11);
  duvet.material = lmat('bedding'); duvet.position.set(mx0 + mL * 0.4, mTop + 0.012, 0); root.add(duvet);
  const pillowM = new THREE.MeshStandardMaterial({ color: 0x26272a, roughness: 0.9 });
  for (const pz of [-0.37, 0.37]) { const p = wrinkled(0.34, 0.12, 0.62, 17 + pz * 10, 0.012); p.material = pillowM; p.position.set(mx1 - 0.22, mTop + 0.055, pz); p.rotation.z = 0.12; root.add(p); }
  const p0 = new THREE.Vector2(noseX - 0.02, P + 0.06), p1 = new THREE.Vector2(2.72, 3.15);
  const len = p0.distanceTo(p1), ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
  const pad = meshBox(len, 0.05, 2.1, lmat('padCharcoal'), [(p0.x + p1.x) / 2, (p0.y + p1.y) / 2, 0], { r: 0.02, tile: 0.6 });
  pad.rotation.z = ang; root.add(pad);

  // ---------------------------------------------------------------- side ledges under the windows, 2 lift lids each (3079, 3083)
  // Lids sit inset and flush in a wood top frame, hinged on the WALL-side edge a few cm off the
  // wall so they swing up and lean back on the window trim (~92°) without entering the wall.
  // Under each lid is a real hollow cavity down to the platform.
  const nsTop = P + 0.31, nsX = [1.53, noseX - 0.06];
  const cavM = lmat('cabInterior');
  for (const side of [-1, 1]) {
    const zi = side * zIn, zf = zi + side * 0.019;              // bed face, back of the wood face
    const zh = side * (zW - 0.05);                              // hinge line
    const zwall = side * (zW - 0.003);
    const lo = (a, b) => [Math.min(a, b), Math.max(a, b)];
    const mid = (nsX[0] + nsX[1]) / 2;
    const [fz0, fz1] = lo(zi, zf);
    slab(root, [nsX[0], P, fz0], [nsX[1], nsTop, fz1], wood(), { grain: 'x' }).name = 'ledgeFace';
    const [ez0, ez1] = lo(zi, zwall);
    slab(root, [nsX[0] - 0.019, P, ez0], [nsX[0], nsTop, ez1], wood(), { grain: 'z' }).name = 'ledgeEnd';
    const [rz0, rz1] = lo(zh + side * 0.002, zwall);
    slab(root, [nsX[0], nsTop - 0.03, rz0], [nsX[1], nsTop, rz1], wood(), { grain: 'x' }).name = 'ledgeWallRail';
    const [dz0, dz1] = lo(zf, zh + side * 0.002);
    slab(root, [mid - 0.004, P, dz0], [mid + 0.004, nsTop, dz1], wood(), { grain: 'y' }).name = 'ledgeDivider';
    // cavities: bottom + 4 walls, cabinet-interior finish
    const [cz0, cz1] = lo(zf, zh);
    const cavities = [[nsX[0], mid - 0.004], [mid + 0.004, nsX[1]]].map(([x0, x1]) => {
      const T = 0.012, yb = P + T, yt = nsTop - 0.022, w = x1 - x0, d = cz1 - cz0, cx = (x0 + x1) / 2, cz = (cz0 + cz1) / 2;
      const parts = [
        [boxGeo(w, T, d, { tile: 0.6 }), [cx, P + T / 2, cz]],
        [boxGeo(T, yt - yb, d - 2 * T), [x0 + T / 2, (yb + yt) / 2, cz]],
        [boxGeo(T, yt - yb, d - 2 * T), [x1 - T / 2, (yb + yt) / 2, cz]],
        [boxGeo(w, yt - yb, T), [cx, (yb + yt) / 2, cz0 + T / 2]],
        [boxGeo(w, yt - yb, T), [cx, (yb + yt) / 2, cz1 - T / 2]],
      ];
      const m = new THREE.Mesh(mergeAt(parts), cavM); m.name = 'ledgeCavity'; m.receiveShadow = true; root.add(m);
      return [x0, x1];
    });
    // holder frame: local y points from the hinge toward the bed, local z up; local x = world x (driver) / -world x (passenger)
    const holder = new THREE.Group(); holder.position.set(0, nsTop, zh); root.add(holder);            // hinge line on the top surface
    holder.rotation.set(-Math.PI / 2, 0, side > 0 ? Math.PI : 0);
    const lidDepth = Math.abs(zh - zf) - 0.003;
    cavities.forEach(([x0, x1], i) => {
      const a = x0 + 0.002, b = x1 - 0.002;
      const xa = side > 0 ? -b : a, xb = side > 0 ? -a : b;
      const lid = liftDoor({ run: holder, x0: xa, x1: xb, y0: -lidDepth, y1: 0, t: 0.02, z: 0, hingeOnFace: true, strut: false, id: `bed.ledge${side > 0 ? 'R' : 'L'}${i + 1}`, label: `Cabover ledge lid (${side > 0 ? 'passenger' : 'driver'} ${i ? 'front' : 'rear'})`, group: G, maxAngle: THREE.MathUtils.degToRad(92), pull: { len: 0.096, fromBottom: 0.035 } });
      const [sz0, sz1] = lo(zi, zwall);
      solid(app, [x0, P, sz0], [x1, nsTop, sz1], { enabled: () => lid.act.value < 0.05 });
    });
    if (side < 0) {
      const sp = new THREE.Group(); sp.position.set(nsX[0] + 0.16, P + 0.16, zi + 0.002); root.add(sp);
      sp.add(new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.009, 8, 28), lmat('black')));
      sp.add(new THREE.Mesh(new THREE.CircleGeometry(0.055, 28), lmat('blackMatte')));
      ctx.bedSpeaker = sp;
    }
  }

  // ---------------------------------------------------------------- cubby under the TV (passenger, 3080, 3089): sits ABOVE the mattress,
  // drop-front faces the bed and opens down over it
  const tvRun = makeRun(root, '-z', zIn);
  const tvx = [-1.497, -1.03], cb0 = mTop + 0.012, cb1 = P + 0.42;
  const tvDepth = zW - zIn - 0.02;
  faceFrame(tvRun, tvx[0] - 0.012, tvx[1] + 0.012, P, cb1 + 0.012, [[tvx[0], tvx[1], cb0, cb1]]).name = 'tvCubbyFace';
  hollowBox(tvRun, tvx[0], tvx[1], cb0, cb1, tvDepth);
  slab(tvRun, [tvx[0] - 0.012, cb1 + 0.012, -tvDepth - 0.01], [tvx[1] + 0.012, cb1 + 0.03, 0], wood()).name = 'tvCubbyTop';
  for (const ex of [tvx[0] - 0.012, tvx[1]]) slab(tvRun, [ex, P, -tvDepth - 0.01], [ex + 0.012, cb1 + 0.012, -0.019], wood(), { grain: 'y' });
  tipDoor({ run: tvRun, x0: tvx[0] - 0.008, x1: tvx[1] + 0.008, y0: cb0 - 0.008, y1: cb1 + 0.008, id: 'bed.tvCabinet', label: 'Cubby under the TV (drop-front)', group: G, maxAngle: Math.PI / 2, pull: { len: 0.096 } });
  ctx.tvCubbyTop = cb1 + 0.03;

  // ---------------------------------------------------------------- closet on the driver side inside the bed opening (3081)
  const clRun = makeRun(root, '+z', -zIn);
  const clx = [1.03, 1.50], clTop = K.CEIL - 0.1, clDepth = zW - zIn - 0.02;
  hollowBox(clRun, clx[0], clx[1], P + 0.01, clTop, clDepth, { shelves: [P + 0.45] });
  slab(clRun, [clx[0] - 0.012, P, -clDepth - 0.01], [clx[0], clTop, 0.02], wood(), { grain: 'y' });
  slab(clRun, [clx[1], P, -clDepth - 0.01], [clx[1] + 0.012, clTop, 0.02], wood(), { grain: 'y' });
  slab(clRun, [clx[0] - 0.012, clTop, -clDepth - 0.01], [clx[1] + 0.012, clTop + 0.014, 0.02], wood());
  hingedDoor({ run: clRun, x0: clx[0], x1: clx[1], y0: P + 0.02, y1: clTop - 0.01, hinge: 'right', id: 'bed.closet', label: 'Cabover closet (driver side)', group: G, pull: { len: 0.16, vertical: true } });

  // ---------------------------------------------------------------- black curved padded valances over the side windows (3083, 3088)
  for (const [key, side] of [['caboverLeft', -1], ['caboverRight', 1]]) {
    const w = OPENINGS.windows[key];
    root.add(meshBox(w.x[1] - w.x[0] + 0.12, 0.06, 0.13, lmat('padCharcoal'), [(w.x[0] + w.x[1]) / 2, w.y[1] + 0.035, side * (zW - 0.07)], { r: 0.028 }));
  }

  // ---------------------------------------------------------------- wood-framed bed opening + ONE accordion drape (3085, 3119)
  const openTop = K.CEIL - 0.17, [oz0, oz1] = K.bedOpenZ;
  const wp = matTiled('wallpaper', 1, 1);
  slab(root, [E - 0.045, openTop - 0.01, -zW + 0.003], [E - 0.015, K.CEIL - 0.003, oz1 + 0.06], wp, { tile: 0.9 });
  slab(root, [E - 0.045, P + 0.025, -zW + 0.003], [E - 0.015, openTop - 0.01, oz0 - 0.01], wp, { tile: 0.9 });
  const fr = (a, b) => slab(root, a, b, wood(), { grain: 'z' });
  fr([E - 0.06, openTop - 0.05, oz0 - 0.05], [E - 0.04, openTop, oz1 + 0.05]);
  fr([E - 0.06, P + 0.025, oz0 - 0.05], [E - 0.04, openTop - 0.05, oz0]);
  fr([E - 0.06, P + 0.025, oz1], [E - 0.04, openTop - 0.05, oz1 + 0.05]);
  const trackY = openTop - 0.055;
  slab(root, [E - 0.05, trackY - 0.012, oz0], [E - 0.03, trackY, oz1], mat('trimAluminum'), { cast: false });
  const drape = accordion(root, { x: E - 0.03, yTop: trackY - 0.005, yBot: P + 0.04, zStow: oz0, zFull: oz1 });
  const drapeAct = new Actuator({ duration: 1.6, ease: ease.inOutCubic, value: 0, apply: (t) => drape.pose(t), onStart: () => playSfx('whoosh', drape.mesh, { zone: 'camper', volume: 0.25 }), onArrive: (t) => { if (t) playSfx('latch', drape.mesh, { zone: 'camper', volume: 0.4 }); } });
  registerInteractable([drape.mesh, drape.knob], { id: 'bed.drape', label: 'Bedroom privacy drape', group: G, action: () => drapeAct.toggle(), state: () => (drapeAct.target > 0.5 ? 'Closed' : 'Open (stowed left)'), verb: () => (drapeAct.target > 0.5 ? 'Open' : 'Pull closed') });

  // ---------------------------------------------------------------- bed step with drawer (2796, 3105)
  const sz = [-(K.KF - 0.002), K.KF - 0.002];                 // centred on the cab-thru window (z = 0), user
  const stepTop = K.F + ZONES.bedStep.height;
  const stepRun = makeRun(root, '-x', E);
  slab(root, [E, K.F, sz[0]], [K.xF, stepTop - 0.012, sz[1]], lmat('birch'), { cast: false });
  slab(root, [E, stepTop - 0.012, sz[0]], [K.xF, stepTop, sz[1]], mat('vinylPlank'), { tile: 2.4 });
  slab(root, [E - 0.019, K.F, sz[0]], [E, stepTop - 0.012, sz[1]], wood(), { grain: 'z' });
  slab(root, [E - 0.03, stepTop - 0.014, sz[0]], [E + 0.01, stepTop + 0.002, sz[1]], mat('trimAluminum'), { cast: false });
  drawer({ run: stepRun, x0: -0.34, x1: 0.34, y0: K.F + 0.025, y1: stepTop - 0.03, depth: 0.28, travel: 0.25, id: 'bed.stepDrawer', label: 'Bed step drawer', group: G });
  walkable(app, [E, K.F, sz[0]], [K.xF, stepTop, sz[1]]);
  for (const [za, zb] of [[-zW, sz[0]], [sz[1], zW]]) slab(root, [E - 0.019, K.W, za], [E, P - 0.09, zb], wood(), { grain: 'z' });
  solid(app, [E - 0.02, K.F, -zW], [K.xF, P, sz[0]]);
  solid(app, [E - 0.02, K.F, sz[1]], [K.xF, P, zW]);

  // ---------------------------------------------------------------- cab-thru curtain: two black panels tied back at both sides (2796, 3107)
  const ct = OPENINGS.windows.cabThru;
  const rodY = ct.y[1] + 0.04, czc = (ct.z[0] + ct.z[1]) / 2, half = (ct.z[1] - ct.z[0]) / 2 + 0.07;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 2 * half + 0.04, 10), mat('satinNickel'));
  rod.rotation.x = Math.PI / 2; rod.position.set(K.xF - 0.04, rodY, czc); root.add(rod);
  const cabL = curtain(root, { x: K.xF - 0.045, yTop: rodY - 0.005, yBot: stepTop + 0.04, zMin: czc - half, zMax: czc + 0.004, anchor: 'min' });
  const cabR = curtain(root, { x: K.xF - 0.05, yTop: rodY - 0.005, yBot: stepTop + 0.04, zMin: czc - 0.004, zMax: czc + half, anchor: 'max' });
  const ties = [czc - half + 0.04, czc + half - 0.04].map((z) => { const t = meshBox(0.03, 0.025, 0.11, lmat('black'), [K.xF - 0.05, (rodY + stepTop) / 2, z], { r: 0.008 }); root.add(t); return t; });
  const cabAct = new Actuator({ duration: 1.0, ease: ease.inOutCubic, value: 0, apply: (t) => { cabL.pose(t); cabR.pose(t); for (const tie of ties) tie.visible = t < 0.05; }, onStart: () => playSfx('whoosh', cabL.mesh, { zone: 'camper', volume: 0.2 }) });
  registerInteractable([cabL.mesh, cabR.mesh, ...ties], { id: 'bed.cabThruCurtain', label: 'Cab-thru window curtains', group: G, action: () => cabAct.toggle(), state: () => (cabAct.target > 0.5 ? 'Closed' : 'Open (tied back)'), verb: () => (cabAct.target > 0.5 ? 'Tie back' : 'Close') });

  return { drapeAct, cabAct };
}

function wrinkled(w, h, d, seed = 1, amp = 0.018) {
  const g = new THREE.BoxGeometry(w, h, d, 32, 2, 32);
  const n = makeNoise(Math.floor(seed * 13));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const dome = Math.max(0, (1 - Math.pow(Math.abs(x) / (w / 2), 4)) * (1 - Math.pow(Math.abs(z) / (d / 2), 4)));
    if (y > 0) p.setY(i, y + dome * h * 0.35 + n(x * 9 + 3, z * 9 + 3, 256, 256) * amp * dome);
    else p.setY(i, y + n(x * 7, z * 7, 256, 256) * amp * 0.3);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
  const m = new THREE.Mesh(g, lmat('sheet'));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** ONE cream accordion panel: pose(0) = bunched at zStow (left), pose(1) = drawn to zFull (right). */
function accordion(root, { x, yTop, yBot, zStow, zFull }) {
  const H = yTop - yBot, N = 44;
  const g = new THREE.PlaneGeometry(1, H, N * 2, 1);
  g.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xece5d2, roughness: 0.85, side: THREE.DoubleSide }));
  mesh.castShadow = true;
  const base = g.attributes.position.array.slice();
  root.add(mesh);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), mat('brass'));
  root.add(knob);
  const full = zFull - zStow, pleat = full / N;
  function pose(t) {
    const pos = g.attributes.position;
    const width = 0.14 + (full - 0.14) * t;
    const seg = width / (N * 2);
    const depth = Math.sqrt(Math.max(0, (pleat / 2) ** 2 - seg ** 2)) * 0.9 + 0.004;
    for (let i = 0; i < pos.count; i++) {
      const u = base[i * 3 + 2] + 0.5, y = base[i * 3 + 1];
      const k = Math.round(u * N * 2);
      pos.setXYZ(i, x + (k % 2 ? depth : -depth) * 0.5, (yTop + yBot) / 2 + y, zStow + u * width);
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
    knob.position.set(x - 0.02, (yTop + yBot) / 2, zStow + width);
  }
  pose(0);
  return { mesh, knob, pose };
}

function curtain(root, { x, yTop, yBot, zMin, zMax, anchor = 'max' }) {
  const H = yTop - yBot;
  const g = new THREE.PlaneGeometry(1, H, 40, 1);
  g.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.95, side: THREE.DoubleSide }));
  const base = g.attributes.position.array.slice();
  root.add(mesh);
  function pose(t) {
    const pos = g.attributes.position;
    const width = 0.08 + (zMax - zMin - 0.08) * t, amp = 0.008 + (1 - t) * 0.025;
    for (let i = 0; i < pos.count; i++) {
      const u = base[i * 3 + 2] + 0.5, y = base[i * 3 + 1];
      pos.setXYZ(i, x + Math.sin(u * Math.PI * 22) * amp, (yTop + yBot) / 2 + y, anchor === 'max' ? zMax - u * width : zMin + u * width);
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
  }
  pose(0);
  return { mesh, pose };
}
