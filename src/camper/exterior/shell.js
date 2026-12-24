// Fiberglass clamshell: outer body (filleted side profile extruded across the
// full width), basement that drops into the truck bed, interior substrate
// (wallpaper walls, felt ceiling, floors, bed platform) and the aluminum seam
// molding with white vinyl insert that wraps the whole camper.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat, matTiled } from '../../core/materials.js';
import { boxProjectUV, mergeGeometries, mergeVertices } from '../../core/geom.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { BODY, buildBodyGeometry, rearOut, plateauAt, seamYAt } from './contour.js';
import { roundedSlab, makeCutMesh, sweep, flipWinding, addCut, pointInCut } from './util.js';

const C = CAMPER, I = CAMPER.interior;
export const R_EDGE = 0.07;
const prepMerge = (g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };

/** Remove triangles that collapsed when vertices were welded (they would yield NaN normals). */
function dropDegenerate(g) {
  const p = g.attributes.position, ix = g.index, out = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < ix.count; t += 3) {
    const [i, j, k] = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)];
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j).sub(a); c.fromBufferAttribute(p, k).sub(a);
    if (b.cross(c).length() > 1e-10) out.push(i, j, k);
  }
  g.setIndex(out); return g;
}

/** Outer side profile corners (CCW, x fwd / y up) + fillet radii. */
export function outerProfile() {
  const N = C.noseProfile;
  return {
    corners: [
      [C.rearWallX, C.rearLowerBottomY],
      [C.rearLower.frontX, C.rearLowerBottomY],
      [C.rearLower.frontX, C.wingBottomY],
      [C.frontWallX, C.wingBottomY],
      [C.frontWallX, C.caboverUndersideY],
      [N.lowerFront.x, N.lowerFront.y],
      [N.tip.x, N.tip.y],
      [N.upperFront.x, N.upperFront.y],
      [N.roofMeet.x, N.roofMeet.y - BODY.shelfDrop],   // side shelves; the plateau rises above them
      [C.rearWallX, C.roofY - BODY.shelfDrop],
    ],
    radii: [0.032, 0.030, 0.035, 0.07, 0.06, 0.08, 0.10, 0.32, 0.9, 0.07],
    // rounding of the edge between each profile face and the side panels
    // the lower rear body has one tight radius all along its lower edges (two different ones made a crescent in the corner: user): the plumbing door's frame lies flat to within 13 mm of it (5683; user)
    edges: [BODY.rLow, BODY.rLow, BODY.rLow, BODY.rFront, BODY.rBottom, BODY.rNose, BODY.rNose, BODY.rRoof, BODY.rRoof, BODY.rRear],
  };
}

/** Outer roof height at (x, z): side shelf height plus the centre plateau. */
let roofSamples = null;
export function roofYAt(x, z = 0) {
  if (!roofSamples) return C.roofY;
  let best = null;
  for (let i = 0; i < roofSamples.length - 1; i++) {
    const a = roofSamples[i], b = roofSamples[i + 1];
    if ((a.x - x) * (b.x - x) <= 0 && a.y > C.caboverUndersideY + 0.3 && b.y > C.caboverUndersideY + 0.3) {
      const y = a.y + (b.y - a.y) * ((x - a.x) / ((b.x - a.x) || 1));
      if (best == null || y > best) best = y;
    }
  }
  return (best ?? C.roofY - BODY.shelfDrop) + plateauAt(x, z);
}
/** Roof slope angle (radians, about Z) at (x, z). */
export function roofSlopeAt(x, z = 0) { const d = 0.05; return Math.atan2(roofYAt(x + d, z) - roofYAt(x - d, z), 2 * d); }

export function buildShell(app, group) {
  const gel = mat('gelcoat');
  const prof = outerProfile();

  // ---------------- outer body ----------------
  const roofRun = []; for (let i = 1; i < 9; i++) roofRun.push(1 - i * 0.0035); // finer samples where the plateau starts at the rear
  const body = buildBodyGeometry(prof.corners, prof.radii, prof.edges, { dense: { 8: roofRun } });
  roofSamples = body.outline.pts.map((p) => ({ x: p.x, y: p.y }));
  let bodyGeo = mergeVertices(body.geometry, 2e-4);
  bodyGeo = dropDegenerate(bodyGeo);
  bodyGeo.computeVertexNormals();
  boxProjectUV(bodyGeo, 0.5);
  const shell = new THREE.Mesh(bodyGeo, gel);
  shell.name = 'camperShell'; shell.userData.exHalves = (x, y) => y - seamYAt(x);     // explode.js: moulded in two halves, bonded at the seam (user)
  shell.castShadow = shell.receiveShadow = true;
  makeCutMesh(shell, app.root, true);
  group.add(shell);

  // ---------------- basement (49" lower body in the bed) ----------------
  const bx0 = C.rearLower.frontX - 0.06;
  // front face recessed 2 mm behind the wing's front face (no z-fighting); top
  // rises above the body's bottom-front fillet so no groove shows at the junction
  const base = roundedSlab([
    [bx0, C.yB], [C.frontWallX - 0.002, C.yB], [C.frontWallX - 0.002, Math.min(C.wingBottomY + R_EDGE + 0.012, C.wingFloorY - 0.003)], [bx0, Math.min(C.wingBottomY + R_EDGE + 0.012, C.wingFloorY - 0.003)],   // never above the cabin's wing floor (it showed as a curb under the dinette)
  ], [0.02, 0.05, 0.0, 0.0], C.basementHalfWidth, 0.03, { arcSeg: 6, edgeSeg: 5, bandSeg: 10 });
  // under the sink the cabinet reaches down to the camper's own floor (cut 'sinkWell' below): outside, its box wears the same moulded skin (9458, 2824)
  const well = { x: [0.0455, 0.6425], y: [C.floorY + 0.0005, C.wingBottomY + 0.012], z: 0.8750 }, skin = new THREE.BoxGeometry(well.x[1] - well.x[0], well.y[1] - well.y[0], well.z - C.basementHalfWidth + 0.030, 1, 1, 1);
  skin.translate((well.x[0] + well.x[1]) / 2, (well.y[0] + well.y[1]) / 2, (well.z + C.basementHalfWidth - 0.030) / 2);
  { const idx = [...skin.index.array]; skin.setIndex([0, 1, 3, 4].flatMap((f) => idx.slice(f * 6, f * 6 + 6))); }                // no top and no inner side: the two ends, the bottom and the outer side
  // low on the front face two white strips, each with a second, shorter plate on it and a rubber bumper that rests against the front of the truck's bed (8450; measured there: 7 cm wide, 30 cm high, bumper 6 cm across)
  const plate = (s, w, y0, y1, x0, x1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, w).translate((x0 + x1) / 2, (y0 + y1) / 2, s * 0.528), FX = C.frontWallX - 0.002;
  const strips = [-1, 1].flatMap((s) => [plate(s, 0.070, 1.007, 1.305, FX - 0.004, FX + 0.0055), plate(s, 0.064, 1.036, 1.186, FX, FX + 0.0085)]);
  { const black = mat('rubberBlack'), at = FX + 0.0085, turn = (P, n, x, y, z) => new THREE.LatheGeometry(P.map(([r, h]) => new THREE.Vector2(r, h)), n).rotateZ(-Math.PI / 2).translate(x, y, z), geo = [];
    for (const s of [-1, 1]) { geo.push(turn([[0.0312, 0], [0.0300, 0.040], [0.0285, 0.043], [0.0165, 0.043], [0.0150, 0.041], [0.0130, 0.022], [0, 0.022]], 28, at, 1.100, s * 0.533)); for (const [y, x] of [[1.289, at - 0.003], [1.172, at], [1.050, at], [1.021, at - 0.003]]) geo.push(turn([[0.0042, 0], [0.0038, 0.0016], [0, 0.0024]], 10, x, y, s * 0.528)); }
    const b = new THREE.Mesh(mergeGeometries(geo.map(prepMerge)), black); b.name = 'bedBumpers'; b.userData.exPart = 'shellLower'; b.castShadow = b.receiveShadow = true; group.add(b); }
  const baseGeo = mergeGeometries([base.band, base.capR, base.capL, skin, ...strips].map(prepMerge));
  boxProjectUV(baseGeo, 0.5);
  const basement = new THREE.Mesh(baseGeo, gel);
  basement.name = 'camperBasement'; basement.userData.exPart = 'shellLower';      // one moulding with the lower half
  basement.castShadow = basement.receiveShadow = true;
  makeCutMesh(basement, app.root, true);
  group.add(basement);
  // Dark lining on the inside of the shell: where two panels of the cabin meet, a pixel now and then falls between their triangles and used
  // to show the bright forest (white dots along the joints). With it that pixel is as dark as the joint itself.
  const lining = new THREE.MeshBasicMaterial({ name: 'shellLining', color: 0x1b1916, side: THREE.BackSide });
  for (const m of [shell, basement]) { const l = new THREE.Mesh(m.geometry, lining); l.name = 'shellLining'; Object.assign(l.userData, m.userData); l.position.copy(m.position); l.rotation.copy(m.rotation); l.scale.copy(m.scale); makeCutMesh(l, app.root); l.castShadow = l.receiveShadow = false; l.userData.noPick = l.userData.qaIgnore = true; group.add(l); }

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
  // the sink cabinet goes down to the camper's own floor (kitchen/cabinets.js): its box replaces the wing floor and the basement wall there
  addCut('sinkWell', [0.344, (C.floorY + 0.007 + C.wingFloorY + 0.030) / 2, 0.6885], [0.2955, (C.wingFloorY + 0.023 - C.floorY) / 2, 0.1835], 0.001, 1);
  app.pointInCut = pointInCut;                 // for the head-room map (core/headspace.js)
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
  add(right, wallMat, 'innerWallRight', 0.9);
  const left = new THREE.ShapeGeometry(sideShape); // faces +Z
  left.translate(0, 0, -zI - 0.003);
  add(left, wallMat, 'innerWallLeft', 0.9);

  // Ceiling: flat + sloped part into the cabover nose
  const zC = zI + 0.012;                       // the side walls stand 3 mm outside zI: the ceiling runs on past them, or daylight shows through the joint
  const ceilFlat = new THREE.PlaneGeometry(ceilFlatEnd - xR + 0.012, 2 * zC);
  ceilFlat.rotateX(Math.PI / 2); // faces -Y
  ceilFlat.translate((xR - 0.012 + ceilFlatEnd) / 2, yC + 0.003, 0);
  add(ceilFlat, feltMat, 'ceiling', 0.8);
  const slopeQuad = (a, b, material, name, faceSign = 1) => {
    // quad from point a to b (in XY) across z ±zI; normal pointing into cabin
    const g = new THREE.BufferGeometry();
    const v = [a.x, a.y, -zC, b.x, b.y, -zC, b.x, b.y, zC, a.x, a.y, zC];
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
  const plat = new THREE.PlaneGeometry(lowI.x - xF, 2 * zC);
  plat.rotateX(-Math.PI / 2);
  plat.translate((xF + lowI.x) / 2, yP - 0.015, 0); // substrate under the interior's bed platform
  add(plat, plainMat, 'bedPlatformBase', 0.6);

  // Rear inner wall (x = xR) T-shape, faces +X
  const tShape = (topY, wideBottom) => new THREE.Shape([
    new THREE.Vector2(-bI, yF), new THREE.Vector2(bI, yF), new THREE.Vector2(bI, wideBottom), new THREE.Vector2(zI, wideBottom),
    new THREE.Vector2(zI, topY), new THREE.Vector2(-zI, topY), new THREE.Vector2(-zI, wideBottom), new THREE.Vector2(-bI, wideBottom),
  ]);
  const rear = new THREE.ShapeGeometry(new THREE.Shape([[-bI - 0.008, yF], [bI + 0.008, yF], [bI + 0.008, yW - 0.008], [zI + 0.010, yW - 0.008], [zI + 0.010, yC + 0.010], [-zI - 0.010, yC + 0.010], [-zI - 0.010, yW - 0.008], [-bI - 0.008, yW - 0.008]].map(([u, v]) => new THREE.Vector2(u, v))));   // a centimetre past every neighbour: no daylight in the corners
  // XY plane, facing +Z → map (u=z, v=y) to face +X
  fixPlane(rear, xR - 0.003, 'x', +1);
  add(rear, wallMat, 'innerWallRear', 0.9);
  // Front inner wall below the bed (x = xF), faces -X
  const front = new THREE.ShapeGeometry(tShape(yP, yW));
  fixPlane(front, xF + 0.003, 'x', -1);
  add(front, wallMat, 'innerWallFront', 0.9);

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
    add(w, wallMat, 'basementWall' + (s > 0 ? 'R' : 'L'), 0.9);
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
  const yR = C.seam.rearY, yFr = C.seam.frontY;
  const xs0 = C.seam.stepRearX, xs1 = C.seam.stepFrontX, hw = BODY.seamHalf;
  const xTip = Math.max(...roofSamples.filter((p) => Math.abs(p.y - yFr) < 0.06).map((p) => p.x));
  const pts = [];
  const line = (a, b, step = 0.04) => { const k = Math.max(1, Math.ceil(a.distanceTo(b) / step)); for (let i = 0; i < k; i++) pts.push(a.clone().lerp(b, i / k)); };
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  const rearX = (z) => C.rearWallX - rearOut(z);
  // corner: same section as the shell's rounded edge; dir = -1 rear, +1 nose
  const corner = (xFace, R, proud, y, s, fwd, dir) => { for (let i = 0; i < 12; i++) { const k = fwd ? i : 12 - i, f = (k / 12) * Math.PI / 2; pts.push(P(xFace - dir * R * (1 - Math.cos(f)) + dir * proud * Math.cos(f), y, s * (hw - R * (1 - Math.sin(f))))); } };
  const zR = hw - BODY.rRear, zN = hw - BODY.rNose;
  for (let z = -zR; z < zR; z += 0.01) pts.push(P(rearX(z), yR, z));          // rear wall, driver → passenger
  corner(C.rearWallX, BODY.rRear, BODY.rearProud, yR, 1, true, -1);
  line(P(C.rearWallX + BODY.rRear, yR, hw), P(xs0, yR, hw)); line(P(xs0, yR, hw), P(xs1, yFr, hw)); line(P(xs1, yFr, hw), P(xTip - BODY.rNose, yFr, hw));
  corner(xTip, BODY.rNose, 0, yFr, 1, false, 1);
  line(P(xTip, yFr, zN), P(xTip, yFr, -zN));
  corner(xTip, BODY.rNose, 0, yFr, -1, true, 1);
  line(P(xTip - BODY.rNose, yFr, -hw), P(xs1, yFr, -hw)); line(P(xs1, yFr, -hw), P(xs0, yR, -hw)); line(P(xs0, yR, -hw), P(C.rearWallX + BODY.rRear, yR, -hw));
  corner(C.rearWallX, BODY.rRear, BODY.rearProud, yR, -1, false, -1);
  const frames = pts.map((p) => ({ p }));
  // tangents
  for (let i = 0; i < frames.length; i++) {
    const a = frames[(i - 1 + frames.length) % frames.length].p, b = frames[(i + 1) % frames.length].p;
    frames[i].t = b.clone().sub(a).normalize();
    frames[i].n = new THREE.Vector3().crossVectors(frames[i].t, new THREE.Vector3(0, 1, 0)).normalize();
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
  // cream vinyl-capped flange: flat 42 mm band with a raised centre bead between two grooves (photos 5813, 1370)
  const cross = [[-0.006, -0.021], [0.007, -0.021], [0.01, -0.0185], [0.01, -0.0105], [0.0072, -0.009], [0.0145, -0.0065], [0.0168, -0.003],
    [0.0168, 0.003], [0.0145, 0.0065], [0.0072, 0.009], [0.01, 0.0105], [0.01, 0.0185], [0.007, 0.021], [-0.006, 0.021]].reverse(); // sweep()'s up axis points down for this loop direction
  const cream = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.42 });
  const geos = runs.filter((r) => r.length >= 3).map((r) => toCreasedNormals(sweepCapped(r, cross), 0.5));
  const m = new THREE.Mesh(mergeGeometries(geos), cream);
  m.castShadow = m.receiveShadow = true; m.name = 'seamMolding'; m.userData.exPart = 'seam';
  group.add(m);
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
    z.push({ min: [x0 - flange - 0.006, y0 - flange, zz[0]], max: [x1 + flange + 0.006, y1 + flange, zz[1]] });
  };
  for (const [k, c] of Object.entries(OPENINGS.compartments)) if (k !== 'shower' && (c.wall === 'right' || c.wall === 'left')) // (fill hatch sits below the seam)
    side(c.wall, c.x[0], c.x[1], c.y[0], c.y[1], 0.035);
  for (const w of Object.values(OPENINGS.windows)) if (w.wall === 'right' || w.wall === 'left') side(w.wall, w.x[0], w.x[1], w.y[0], w.y[1], 0.05);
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
