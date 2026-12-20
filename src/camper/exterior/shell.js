// Fiberglass clamshell: outer body (filleted side profile extruded across the
// full width), basement that drops into the truck bed, interior substrate
// (wallpaper walls, felt ceiling, floors, bed platform) and the aluminum seam
// molding with white vinyl insert that wraps the whole camper.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat, matTiled } from '../../core/materials.js';
import { boxProjectUV, mergeGeometries } from '../../core/geom.js';
import { roundedSlab, makeCutMesh, sweep, roundRectPts, flipWinding, addCut } from './util.js';

const C = CAMPER, I = CAMPER.interior;
export const R_EDGE = 0.07;
const prepMerge = (g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };

/** Outer side profile corners (CCW, x fwd / y up) + fillet radii. */
export function outerProfile() {
  const N = C.noseProfile;
  return {
    corners: [
      [C.rearWallX, C.rearLowerBottomY],
      [C.rearLower.bottomFrontX, C.rearLowerBottomY],
      [C.rearLower.frontX, C.rearLower.chamferTopY],
      [C.rearLower.frontX, C.wingBottomY],
      [C.frontWallX, C.wingBottomY],
      [C.frontWallX, C.caboverUndersideY],
      [N.lowerFront.x, N.lowerFront.y],
      [N.tip.x, N.tip.y],
      [N.upperFront.x, N.upperFront.y],
      [N.roofMeet.x, N.roofMeet.y],
      [C.rearWallX, C.roofY],
    ],
    radii: [0.07, 0.07, 0.07, 0.035, 0.07, 0.06, 0.08, 0.10, 0.32, 0.9, 0.09],
  };
}

/** Outer roof height at x (center line), sampled from the filleted outline. */
let roofSamples = null;
export function roofYAt(x) {
  if (!roofSamples) return C.roofY;
  let best = null;
  for (let i = 0; i < roofSamples.length - 1; i++) {
    const a = roofSamples[i], b = roofSamples[i + 1];
    if ((a.x - x) * (b.x - x) <= 0 && a.y > C.caboverUndersideY + 0.3 && b.y > C.caboverUndersideY + 0.3) {
      const t = (x - a.x) / ((b.x - a.x) || 1);
      const y = a.y + (b.y - a.y) * t;
      if (best == null || y > best) best = y;
    }
  }
  return best ?? C.roofY;
}
/** Roof slope angle (radians, about Z) at x. */
export function roofSlopeAt(x) { const d = 0.05; return Math.atan2(roofYAt(x + d) - roofYAt(x - d), 2 * d); }

export function buildShell(app, group) {
  const gel = mat('gelcoat');
  const prof = outerProfile();

  // ---------------- outer body ----------------
  const body = roundedSlab(prof.corners, prof.radii, C.halfWidth, R_EDGE, { arcSeg: 12, edgeSeg: 7, bandSeg: 24, maxSeg: 0.1 });
  roofSamples = body.outline.pts.map((p, i) => ({ x: p.x + body.outline.normals[i].x * R_EDGE, y: p.y + body.outline.normals[i].y * R_EDGE }));
  const bodyGeo = mergeGeometries([body.band, body.capR, body.capL].map(prepMerge));
  boxProjectUV(bodyGeo, 0.5);
  const shell = new THREE.Mesh(bodyGeo, gel);
  shell.name = 'camperShell';
  shell.castShadow = shell.receiveShadow = true;
  makeCutMesh(shell, app.root);
  group.add(shell);

  // ---------------- basement (49" lower body in the bed) ----------------
  const bx0 = C.rearLower.bottomFrontX - 0.06;
  // front face recessed 2 mm behind the wing's front face (no z-fighting); top
  // rises above the body's bottom-front fillet so no groove shows at the junction
  const base = roundedSlab([
    [bx0, C.yB], [C.frontWallX - 0.002, C.yB], [C.frontWallX - 0.002, C.wingBottomY + R_EDGE + 0.012], [bx0, C.wingBottomY + R_EDGE + 0.012],
  ], [0.02, 0.05, 0.0, 0.0], C.basementHalfWidth, 0.03, { arcSeg: 6, edgeSeg: 5, bandSeg: 10 });
  const baseGeo = mergeGeometries([base.band, base.capR, base.capL].map(prepMerge));
  boxProjectUV(baseGeo, 0.5);
  const basement = new THREE.Mesh(baseGeo, gel);
  basement.name = 'camperBasement';
  basement.castShadow = basement.receiveShadow = true;
  makeCutMesh(basement, app.root);
  group.add(basement);

  // cabover underside gets a slightly flatter, less glossy look (it's the bottom shell)
  // (handled by shared gelcoat; underside sits in shadow anyway)

  // The full-width body's wing-bottom face and the basement's top face both
  // cross the aisle between the floor and the wing level — remove them there
  // so nothing pokes above CAMPER.floorY inside the cabin (also unblocks sun).
  // Also removes the basement's rear end face and the rear-lower section's
  // front face where they rise above the aisle floor (seen through the door).
  {
    const y0 = C.floorY + 0.004, y1 = C.wingBottomY + R_EDGE + 0.03;
    addCut('aisleClear', [(I.xRear + I.xFront) / 2, (y0 + y1) / 2, 0], [(I.xFront - I.xRear) / 2 - 0.006, (y1 - y0) / 2, I.basementInnerHalf - 0.002], 0.001, 1);
  }
  buildInnerSkin(app, group);
  buildSeam(group);
  buildColliders(app);
  return { shell, basement };
}

// ---------------------------------------------------------------------------
// Interior substrate. Faces point INTO the cabin.
// ---------------------------------------------------------------------------
function buildInnerSkin(app, group) {
  const yF = C.floorY, yW = C.wingFloorY, yP = C.bedPlatformY, yC = C.ceilingY;
  const xR = I.xRear, xF = I.xFront, zI = I.zRight, bI = I.basementInnerHalf;
  const N = C.noseProfile;
  const T = 0.076; // shell thickness at roof/nose
  // inner nose points (outer profile inset)
  const ceilFlatEnd = N.roofMeet.x;
  const upF = { x: N.upperFront.x - 0.05, y: N.upperFront.y - T };
  const tipI = { x: N.tip.x - 0.075, y: N.tip.y };
  const lowI = { x: N.lowerFront.x - 0.06, y: yP };

  const wallMat = matTiled('wallpaper', 1, 1);
  const feltMat = matTiled('ceilingFelt', 1, 1);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.95 }); // substrate only — interior lays the finish
  const plainMat = new THREE.MeshStandardMaterial({ color: 0x8e8a83, roughness: 0.9 });

  const add = (geo, material, name, uvTile = 0.6, grain = 'x') => {
    boxProjectUV(geo, uvTile, { grainAxis: grain });
    const m = new THREE.Mesh(geo, material);
    m.name = name; m.receiveShadow = true; m.castShadow = true;
    makeCutMesh(m, app.root);
    group.add(m);
    return m;
  };

  // Side walls (profile shape in XY), right faces -Z (into cabin), left faces +Z
  const sideShape = new THREE.Shape([
    new THREE.Vector2(xR, yW), new THREE.Vector2(xF, yW), new THREE.Vector2(xF, yP), new THREE.Vector2(lowI.x, yP),
    new THREE.Vector2(tipI.x, tipI.y), new THREE.Vector2(upF.x, upF.y), new THREE.Vector2(ceilFlatEnd, yC), new THREE.Vector2(xR, yC),
  ]);
  const right = flipWinding(new THREE.ShapeGeometry(sideShape)); // faces -Z
  { const n = right.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0, -1); }
  right.translate(0, 0, zI + 0.003); // 3 mm behind furniture planes
  add(right, wallMat, 'innerWallRight', 0.6);
  const left = new THREE.ShapeGeometry(sideShape); // faces +Z
  left.translate(0, 0, -zI - 0.003);
  add(left, wallMat, 'innerWallLeft', 0.6);

  // Ceiling: flat + sloped part into the cabover nose
  const ceilFlat = new THREE.PlaneGeometry(ceilFlatEnd - xR, 2 * zI);
  ceilFlat.rotateX(Math.PI / 2); // faces -Y
  ceilFlat.translate((xR + ceilFlatEnd) / 2, yC + 0.003, 0);
  add(ceilFlat, feltMat, 'ceiling', 0.8);
  const slopeQuad = (a, b, material, name, faceSign = 1) => {
    // quad from point a to b (in XY) across z ±zI; normal pointing into cabin
    const g = new THREE.BufferGeometry();
    const v = [a.x, a.y, -zI, b.x, b.y, -zI, b.x, b.y, zI, a.x, a.y, zI];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(faceSign > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
    g.computeVertexNormals();
    return add(g, material, name, 0.8);
  };
  const s1 = slopeQuad({ x: ceilFlatEnd, y: yC }, upF, feltMat, 'ceilingSlope', 1);
  const s2 = slopeQuad(upF, tipI, wallMat, 'noseUpper', 1);
  const s3 = slopeQuad(tipI, lowI, wallMat, 'noseLower', 1);
  // verify facing: normals should point back toward cabin (−x-ish / −y)
  for (const m of [s1, s2, s3]) {
    const n = m.geometry.attributes.normal; const nx = n.getX(0), ny = n.getY(0);
    if (nx > 0.05 || ny > 0.05) { flipWinding(m.geometry); m.geometry.computeVertexNormals(); }
  }

  // Bed platform base (top at yP) inside the cabover
  const plat = new THREE.PlaneGeometry(lowI.x - xF, 2 * zI);
  plat.rotateX(-Math.PI / 2);
  plat.translate((xF + lowI.x) / 2, yP - 0.015, 0); // substrate under the interior's bed platform
  add(plat, plainMat, 'bedPlatformBase', 0.6);

  // Rear inner wall (x = xR) T-shape, faces +X
  const tShape = (topY, wideBottom) => new THREE.Shape([
    new THREE.Vector2(-bI, yF), new THREE.Vector2(bI, yF), new THREE.Vector2(bI, wideBottom), new THREE.Vector2(zI, wideBottom),
    new THREE.Vector2(zI, topY), new THREE.Vector2(-zI, topY), new THREE.Vector2(-zI, wideBottom), new THREE.Vector2(-bI, wideBottom),
  ]);
  const rear = new THREE.ShapeGeometry(tShape(yC, yW)); // XY plane, facing +Z → map (u=z, v=y) to face +X
  fixPlane(rear, xR - 0.003, 'x', +1);
  add(rear, wallMat, 'innerWallRear', 0.6);
  // Front inner wall below the bed (x = xF), faces -X
  const front = new THREE.ShapeGeometry(tShape(yP, yW));
  fixPlane(front, xF + 0.003, 'x', -1);
  add(front, wallMat, 'innerWallFront', 0.6);

  // Wing floors (y = yW) both sides, faces +Y
  for (const s of [1, -1]) {
    const g = new THREE.PlaneGeometry(xF - xR, zI - bI);
    g.rotateX(-Math.PI / 2);
    g.translate((xR + xF) / 2, yW - 0.015, s * (bI + zI) / 2);
    add(g, floorMat, 'wingFloor' + (s > 0 ? 'R' : 'L'), 1.2);
    // basement walls (aisle sides), z = ±bI, facing aisle
    const w = new THREE.PlaneGeometry(xF - xR, yW - yF + 0.03);
    if (s > 0) w.rotateY(Math.PI); // face -Z
    w.translate((xR + xF) / 2, (yF + yW) / 2 - 0.015, s * (bI + 0.003));
    add(w, wallMat, 'basementWall' + (s > 0 ? 'R' : 'L'), 0.6);
  }
  // Aisle floor
  const fl = new THREE.PlaneGeometry(xF - xR, 2 * bI);
  fl.rotateX(-Math.PI / 2);
  fl.translate((xR + xF) / 2, yF - 0.015, 0);
  add(fl, floorMat, 'aisleFloor', 1.2);
}

/** Place an XY-plane ShapeGeometry (u = shape x → world z, v = y) onto plane x = X facing ±X. */
function fixPlane(geo, X, axis, facing) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i);
    // facing +X: viewer at +x looking -x sees +z on their LEFT → u maps to -z for CCW-front-facing
    p.setXYZ(i, X, v, facing > 0 ? -u : u);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  const n = geo.attributes.normal;
  if (Math.sign(n.getX(0)) !== facing) { flipWinding(geo); geo.computeVertexNormals(); }
}

// ---------------------------------------------------------------------------
// Seam molding: closed loop around the camper (rear at seam.rearY, diagonal
// step on each side, front part at seam.frontY around the nose tip).
// ---------------------------------------------------------------------------
function buildSeam(group) {
  const hw = C.halfWidth, r = R_EDGE + 0.002;
  const yR = C.seam.rearY, yFr = C.seam.frontY;
  const xRw = C.rearWallX, xTip = C.noseProfile.tip.x;
  const xs0 = C.seam.stepRearX, xs1 = C.seam.stepFrontX;
  const frames = [];
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  const pushLine = (a, b, n, steps = 2) => { for (let i = 0; i < steps; i++) { const t = i / steps; frames.push({ p: a.clone().lerp(b, t), n: n.clone() }); } };
  const pushArc = (cx, y, cz, a0, a1, steps = 8) => {
    for (let i = 0; i < steps; i++) {
      const a = a0 + (a1 - a0) * (i / steps);
      const n = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      frames.push({ p: P(cx + n.x * r, y, cz + n.z * r), n });
    }
  };
  // rear wall, driver → passenger
  pushLine(P(xRw, yR, -(hw - r)), P(xRw, yR, hw - r), new THREE.Vector3(-1, 0, 0), 6);
  pushArc(xRw + r, yR, hw - r, Math.PI, Math.PI / 2);                 // rear-right corner
  pushLine(P(xRw + r, yR, hw), P(xs0, yR, hw), new THREE.Vector3(0, 0, 1), 12);
  pushLine(P(xs0, yR, hw), P(xs1, yFr, hw), new THREE.Vector3(0, 0, 1), 3);
  pushLine(P(xs1, yFr, hw), P(xTip - r, yFr, hw), new THREE.Vector3(0, 0, 1), 10);
  pushArc(xTip - r, yFr, hw - r, Math.PI / 2, 0);                     // nose right corner
  pushLine(P(xTip, yFr, hw - r), P(xTip, yFr, -(hw - r)), new THREE.Vector3(1, 0, 0), 6);
  pushArc(xTip - r, yFr, -(hw - r), 0, -Math.PI / 2);                 // nose left corner
  pushLine(P(xTip - r, yFr, -hw), P(xs1, yFr, -hw), new THREE.Vector3(0, 0, -1), 10);
  pushLine(P(xs1, yFr, -hw), P(xs0, yR, -hw), new THREE.Vector3(0, 0, -1), 3);
  pushLine(P(xs0, yR, -hw), P(xRw + r, yR, -hw), new THREE.Vector3(0, 0, -1), 12);
  pushArc(xRw + r, yR, -(hw - r), -Math.PI / 2, -Math.PI);           // rear-left corner
  // tangents
  for (let i = 0; i < frames.length; i++) {
    const a = frames[(i - 1 + frames.length) % frames.length].p, b = frames[(i + 1) % frames.length].p;
    frames[i].t = b.clone().sub(a).normalize();
  }
  // resample densely (1.5 cm) so the molding can stop exactly at opening frames
  const dense = [];
  for (let i = 0; i < frames.length; i++) {
    const f0 = frames[i], f1 = frames[(i + 1) % frames.length];
    const L = f0.p.distanceTo(f1.p), k = Math.max(1, Math.ceil(L / 0.015));
    for (let j = 0; j < k; j++) {
      const t = j / k;
      dense.push({ p: f0.p.clone().lerp(f1.p, t), n: f0.n.clone().lerp(f1.n, t).normalize(), t: f0.t.clone().lerp(f1.t, t).normalize() });
    }
  }
  // interruption zones: every opening whose frame/flange crosses the seam line
  const zones = seamInterruptions();
  const inZone = (p) => zones.some((z) => p.x > z.min[0] && p.x < z.max[0] && p.y > z.min[1] && p.y < z.max[1] && p.z > z.min[2] && p.z < z.max[2]);
  const keep = dense.map((f) => !inZone(f.p));
  // rotate so we start at a gap (if any), then split into contiguous runs
  let start = keep.indexOf(false);
  const runs = [];
  if (start < 0) runs.push(dense.concat([dense[0]]));
  else {
    let cur = null;
    for (let k = 1; k <= dense.length; k++) {
      const i = (start + k) % dense.length;
      if (keep[i]) { (cur ||= []).push(dense[i]); }
      else if (cur) { runs.push(cur); cur = null; }
    }
    if (cur) runs.push(cur);
  }
  const offs = (fr, d) => fr.map((f) => ({ p: f.p.clone().addScaledVector(f.n, d), n: f.n, t: f.t }));
  const satinAlu = new THREE.MeshStandardMaterial({ color: 0xcfd0cd, metalness: 0.55, roughness: 0.55 }); // satin: no sub-pixel glints
  const insertMat = new THREE.MeshStandardMaterial({ color: 0xe4e3dc, roughness: 0.7 });
  const aluG = [], vinG = [];
  for (const run of runs) {
    if (run.length < 3) continue;
    aluG.push(sweepCapped(offs(run, 0.004), roundRectPts(0.024, 0.042, 0.008, 3)));
    vinG.push(sweepCapped(offs(run, 0.017), roundRectPts(0.010, 0.017, 0.004, 3)));
  }
  const m1 = new THREE.Mesh(mergeGeometries(aluG), satinAlu); m1.castShadow = true; m1.receiveShadow = true; m1.name = 'seamMolding';
  const m2 = new THREE.Mesh(mergeGeometries(vinG), insertMat); m2.name = 'seamInsert';
  group.add(m1, m2);
}

/** Open sweep with flat end caps (molding ends cleanly at frames/hatches). */
function sweepCapped(frames, cross) {
  const g = sweep(frames, cross, { closed: false });
  const pos = Array.from(g.attributes.position.array), idx = Array.from(g.index.array);
  const C = cross.length, F = frames.length;
  for (const [fi, flip] of [[0, true], [F - 1, false]]) {
    const f = frames[fi];
    const b = new THREE.Vector3().crossVectors(f.t, f.n).normalize();
    const ci = pos.length / 3;
    pos.push(f.p.x, f.p.y, f.p.z);
    for (let k = 0; k < C; k++) {
      const a = fi * C + k, a2 = fi * C + ((k + 1) % C);
      if (flip) idx.push(ci, a2, a); else idx.push(ci, a, a2);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  out.computeVertexNormals();
  return out.toNonIndexed();
}

/** Boxes (rig space) where the seam molding must stop: openings crossing the seam line. */
function seamInterruptions() {
  const z = [];
  const hw = C.halfWidth;
  const D = OPENINGS.entryDoor;
  z.push({ min: [C.rearWallX - 0.2, C.rearLowerBottomY, D.frameZ[0] - 0.012], max: [C.rearWallX + 0.2, C.roofY, D.frameZ[1] + 0.012] });
  const side = (wall, x0, x1, y0, y1, flange) => {
    const s = wall === 'right' ? 1 : -1;
    const zz = s > 0 ? [hw - 0.12, hw + 0.2] : [-hw - 0.2, -hw + 0.12];
    z.push({ min: [x0 - flange - 0.012, y0 - flange - 0.01, zz[0]], max: [x1 + flange + 0.012, y1 + flange + 0.01, zz[1]] });
  };
  for (const c of Object.values(OPENINGS.compartments)) if (c.wall === 'right' || c.wall === 'left') side(c.wall, c.x[0], c.x[1], c.y[0], c.y[1], 0.035);
  for (const w of Object.values(OPENINGS.windows)) if (w.wall === 'right' || w.wall === 'left') side(w.wall, w.x[0], w.x[1], w.y[0], w.y[1], 0.058);
  return z;
}

// ---------------------------------------------------------------------------
// Walk colliders (rig space, follow app.root)
// ---------------------------------------------------------------------------
function buildColliders(app) {
  const B = (a, b, o) => app.addCollider(new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b)), { object: app.root, ...o });
  const yF = C.floorY, hw = C.halfWidth;
  // interior aisle floor (walkable) and wing floors
  B([I.xRear, yF - 0.06, -I.basementInnerHalf], [I.xFront, yF, I.basementInnerHalf], { walkable: true, solid: false, name: 'aisleFloor' });
  // side walls (solid, from wing bottom to roof)
  for (const s of [1, -1]) {
    B([C.rearWallX, C.wingBottomY, s > 0 ? hw - 0.06 : -hw], [C.noseTipX, C.roofY, s > 0 ? hw : -hw + 0.06], { walkable: false, name: 'sideWall' });
    // basement aisle walls inside
    B([I.xRear, C.yB, s > 0 ? I.basementInnerHalf : -I.basementInnerHalf - 0.04], [I.xFront, C.wingFloorY, s > 0 ? I.basementInnerHalf + 0.04 : -I.basementInnerHalf], { walkable: false, name: 'basementWall' });
  }
  // front lower wall (interior)
  B([I.xFront, C.yB, -hw], [C.frontWallX, C.caboverUndersideY, hw], { walkable: false, name: 'frontWall' });
  // rear wall pieces around the door opening
  const D = { z0: -0.254, z1: 0.391 };
  B([C.rearWallX, C.rearLowerBottomY, -hw], [I.xRear, C.roofY, D.z0], { walkable: false, name: 'rearWallL' });
  B([C.rearWallX, C.rearLowerBottomY, D.z1], [I.xRear, C.roofY, hw], { walkable: false, name: 'rearWallR' });
  B([C.rearWallX, C.floorY + 72 * 0.0254, D.z0], [I.xRear, C.roofY, D.z1], { walkable: false, name: 'rearWallTop' });
  B([C.rearWallX, C.rearLowerBottomY, D.z0], [I.xRear, C.floorY, D.z1], { walkable: true, solid: false, name: 'threshold' });
  // exterior lower body blocks (stop walking under/through from outside; not walkable)
  B([C.rearWallX, C.rearLowerBottomY, -hw], [C.rearLower.frontX, C.bumper.topY + 0.1, hw], { walkable: false, name: 'rearLowerExt' });
  B([C.rearLower.frontX, C.yB, -C.basementHalfWidth], [C.frontWallX, C.floorY - 0.06, C.basementHalfWidth], { walkable: false, name: 'basementExt' });
}
