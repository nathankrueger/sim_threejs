// Fiberglass clamshell: outer body (filleted side profile extruded across the
// full width), basement that drops into the truck bed, interior substrate
// (wallpaper walls, felt ceiling, floors, bed platform) and the aluminum seam
// molding with white vinyl insert that wraps the whole camper.
import * as THREE from 'three';
import { CAMPER, OPENINGS, CEIL, NOSE_END, noseLean, ceilingYAt, rollAt } from '../../layout.js';
import { mat, matTiled } from '../../core/materials.js';
import { boxProjectUV, mergeGeometries, mergeVertices } from '../../core/geom.js';
import { RoundedBoxGeometry } from '../../core/geomfast.js';
import { BODY, buildBodyGeometry, rearOut, roofRise, frontXAt, seamYAt, skinZ } from './contour.js';
import { roundedSlab, makeCutMesh, flipWinding, addCut, pointInCut } from './util.js';
import { bodyHalfWidth } from './contour.js';
import { ceilAt as bathCeilAt } from '../interior/bath/mold.js';

const C = CAMPER, I = CAMPER.interior;
export const R_EDGE = 0.07;
/** the sink cabinet's box below the wing floor: x, underside, outer side (kitchen/cabinets.js) */
const SINK_WELL = { x: [0.2045, 0.7525], y0: C.floorY + 0.007, z: 0.872 };
/** the bath's front wall seen from the aisle (K.bathX1 in interior/kit.js) */
const BATH_FRONT = -0.636;
/** rounding of the upright edge where the basement gets 9 cm wider (2824, 9458) */
const STEP_R = 0.012;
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
      [C.rearLower.frontLowX, C.rearLowerBottomY],
      [C.rearLower.frontX, C.wingBottomY],
      [BODY.front.side[0], C.wingBottomY],
      [BODY.front.side[1], C.caboverUndersideY],
      [N.lowerFront.x, N.lowerFront.y],
      [N.tip.x, N.tip.y],
      [N.upperFront.x, N.upperFront.y],
      [N.roofMeet.x, N.roofMeet.y],   // the roof's side edge; the middle rises above it (roofRise)
      [N.rearTop.x, N.rearTop.y],
    ],
    radii: [0.032, 0.022, 0.016, 0.028, 0.025, 0.08, 0.10, 0.05, 0.25, 0.05],
    // (the third, between the lower box's front and the wing: 1.5 to 1.8 cm in 2824, 1370, 5683, 9458)
    // rounding of the edge between each profile face and the side panels
    // the lower rear body has one tight radius all along its lower edges (two different ones made a crescent in the corner: user): the plumbing door's frame lies flat to within 13 mm of it (5683; user)
    edges: [BODY.rLow, BODY.rLow, BODY.rLow, BODY.rFront, BODY.rBottom, BODY.rNose, BODY.rSlope, BODY.rRoof, BODY.rRoof, BODY.rRear],
  };
}

/** Outer roof height at (x, z), read off the shell's own points: the middle, the shoulders, and the rounded edges down to where the wall begins. */
let roofSamples = null, roofNet = null, atX = 0;
const rowY = (i, z) => {      // where row i crosses z: its height, and its x in atX
  const { pos: p, M } = roofNet, o = i * M * 3; let a = 0, b = M - 1; if (z <= p[o + 2]) b = 1; else if (z >= p[o + b * 3 + 2]) a = b - 1; else while (b - a > 1) { const m = (a + b) >> 1; if (p[o + m * 3 + 2] <= z) a = m; else b = m; }
  const A = o + a * 3, B = o + b * 3, d = p[B + 2] - p[A + 2], t = d > 1e-9 ? Math.min(1, Math.max(0, (z - p[A + 2]) / d)) : 0; atX = p[A] + (p[B] - p[A]) * t; return p[A + 1] + (p[B + 1] - p[A + 1]) * t; };
export function roofYAt(x, z = 0) {
  if (!roofNet) return C.roofY;
  let a = roofNet.i0, b = roofNet.i1; while (b - a > 1) { const m = (a + b) >> 1; rowY(m, z); if (atX >= x) a = m; else b = m; }      // the rows run from the tip of the nose to the rear
  const ya = rowY(a, z), xa = atX, yb = rowY(b, z), d = xa - atX; return ya + (yb - ya) * (d > 1e-9 ? Math.min(1, Math.max(0, (xa - x) / d)) : 0);
}
/** Roof slope angle (radians, about Z) at (x, z). */
export function roofSlopeAt(x, z = 0) { const d = 0.05; return Math.atan2(roofYAt(x + d, z) - roofYAt(x - d, z), 2 * d); }

/** Sideways slope of the roof (radians, about X): what lies on a shoulder leans outward. */
export function roofTiltAt(x, z) { const d = 0.05; return -Math.atan2(roofRise(x, z + d) - roofRise(x, z - d), 2 * d); }

/** The outer body as it is drawn: one closed skin, every corner stored once, with its directions (tests/shell.test.mjs). */
export function bodyGeometry() {
  const { corners, radii, edges } = outerProfile(), body = buildBodyGeometry(corners, radii, edges), geometry = dropDegenerate(mergeVertices(body.geometry, 2e-4));
  geometry.computeVertexNormals();
  { // the two lower rear corners: a tight rolled edge running round a wide rounding. Averaged from its long thin triangles the shine flickers there, so it is worked out
    const P = geometry.attributes.position, N = geometry.attributes.normal, R = BODY.rRear, r = BODY.rLow, y0 = C.rearLowerBottomY, x0 = C.rearWallX + R;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), dz = Math.abs(z) - (bodyHalfWidth(x, y) - R); if (y > y0 + r + 1e-4 || y < y0 + 1e-4 || x > x0 + 1e-4 || dz < -1e-4) continue;
      const S = 1 - (y - y0) / r, c = Math.sqrt(1 - S * S), q = R - r * (1 - c), t = Math.atan2(dz / q, (x0 - x) / (q + BODY.rearProud)), a = -q * Math.cos(t), b = (q + BODY.rearProud) * Math.sin(t), l = Math.hypot(a, b); N.setXYZ(i, a / l * c, -S, Math.sign(z) * b / l * c); } }
  return { ...body, geometry };
}

export function buildShell(app, group) {
  const gel = mat('gelcoat');

  // ---------------- outer body ----------------
  const body = bodyGeometry(), bodyGeo = body.geometry;
  roofSamples = body.outline.pts.map((p) => ({ x: p.x, y: p.y }));
  { const top = body.outline.out.flatMap((n, i) => (n.y > 0.02 && body.outline.pts[i].y > C.seam.frontY ? [i] : [])); roofNet = { ...body.net, i0: top[0], i1: top[top.length - 1] }; }
  boxProjectUV(bodyGeo, 0.5);
  const shell = new THREE.Mesh(bodyGeo, gel);
  shell.name = 'camperShell'; shell.userData.exHalves = (x, y) => y - seamYAt(x);     // explode.js: moulded in two halves, bonded at the seam (user)
  shell.castShadow = shell.receiveShadow = true;
  makeCutMesh(shell, app.camper, true);
  group.add(shell);

  // ---------------- basement (49" lower body in the bed) ----------------
  // front face recessed 2 mm behind the plane of the wing's front face (no z-fighting); top rises above the body's bottom-front fillet so no groove
  // shows at the junction, but never above the cabin's wing floor (it showed as a curb under the dinette). Behind the wheel well it is 9 cm wider
  // on both sides, with an upright end face toward the front (5546, 9458, 5421)
  const bx0 = C.rearLower.frontX - 0.06, bTop = Math.min(C.wingBottomY + R_EDGE + 0.012, C.wingFloorY - 0.003);
  const slabs = [[[C.basementFrontX - 0.002, C.yB], [frontXAt(bTop) - 0.002, bTop], C.basementHalfWidth, 0.045], [[-0.545, C.yB], [-0.545, bTop], C.basementHalfWidth + 0.09, STEP_R]].map(([f0, f1, hw, r]) =>
    roundedSlab([[bx0, C.yB], f0, f1, [bx0, bTop]], [0.02, 0.05, 0.0, 0.0], hw, r, { arcSeg: 6, edgeSeg: 5, bandSeg: 10 }));
  // Their rear end stands inside the lower body, across the hold under the stairs: through the open hatch it was a pale wall with the tub going through it (3058: dark and empty). Nobody sees it from anywhere else
  for (const { band } of slabs) { const P = band.attributes.position, I = band.index, n = I ? I.count : P.count, at = (i) => (I ? I.getX(i) : i), keep = []; for (let i = 0; i < n; i += 3) { const t = [at(i), at(i + 1), at(i + 2)]; if (t.some((k) => P.getX(k) > bx0 + 0.001)) keep.push(...t); } band.setIndex(keep); }
  // The strip of basement between wing and bed rail (9458, 2824, 5546) wears a skin 1 mm in front of the wall that shows only its outer side. Two reasons. The sink
  // cabinet's bottom reaches out under the passenger wing (sinkWell below) and its hole goes through wall and wing: from outside both are whole there, while from the
  // cabin the cabinet stays open behind the skin (core/lightzones.js knows it by its place and counts it as outdoors). And the baked light, whose points stand 24 cm
  // apart, misses much of what falls into a slot 8 cm high: `slot` gives it back. Taken apart, the strip stands in the open and needs none
  const hs = C.basementHalfWidth + 0.001, w = SINK_WELL, e = 0.012, Y0 = w.y0 - e, Y1 = C.wingBottomY + 0.021, xS = -0.545, slot = gel.clone(), parts = [];
  slot.name = 'gelcoatSlot'; slot.onBeforeCompile = gel.onBeforeCompile; slot.customProgramCacheKey = gel.customProgramCacheKey; slot.userData = { noSun: true };
  // Behind x -0.545 the basement is 9 cm wider. Its outer edge there is rounded like every edge that comes out of a mould, by 12 mm (2824: the light falls off within 6 px of
  // 1.8 mm; 9458 with its bright rim agrees), the inner corner a soft hollow. The strip is drawn in one piece round both, its normals worked out: no line where the bend begins
  const rO = STEP_R, rI = 0.008, plan = [[1.270, hs, 0, 1]], bend = (cx, cz, r, k, a0, a1) => { for (let i = 0; i <= 7; i++) { const a = a0 + (a1 - a0) * i / 7, c = Math.cos(a), n = Math.sin(a); plan.push([cx + r * c, cz + r * n, k * c, k * n]); } };
  bend(xS + 0.001 + rI, hs + rI, rI, -1, Math.PI * 1.5, Math.PI); bend(xS + 0.001 - rO, hs + 0.09 - rO, rO, 1, 0, Math.PI / 2); plan.push([C.rearLower.frontX - 0.010, hs + 0.09, 0, 1]);
  for (const s of [1, -1]) {
    const v = [], n = [], ix = []; plan.forEach(([x, z, nx, nz], i) => { for (const y of [Y0, Y1]) { v.push(x, y, s * z); n.push(nx, 0, s * nz); } if (i) { const a = 2 * i - 2, q = s > 0 ? [a, a + 1, a + 2, a + 2, a + 1, a + 3] : [a, a + 2, a + 1, a + 2, a + 3, a + 1]; ix.push(...q); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); parts.push(g);
  }
  { const Zi = hs - 0.033, Z1 = w.z + e, wing = new THREE.Mesh(new THREE.PlaneGeometry(w.x[1] - w.x[0] + 2 * e, Z1 - Zi).rotateX(Math.PI / 2).translate((w.x[0] + w.x[1]) / 2, C.wingBottomY - 0.001, (Zi + Z1) / 2), gel); boxProjectUV(wing.geometry, 0.5); wing.name = 'wingSkin'; wing.userData.exPart = 'shellLower'; wing.receiveShadow = true; wing.castShadow = false; wing.userData.noCast = true; group.add(wing); }      // the wing over the cabinet; it reaches in over the wall's rounded upper edge. Plain gelcoat: core/gloss.js lights the whole underside
  const sg = mergeGeometries(parts); boxProjectUV(sg, 0.5);
  const skin = new THREE.Mesh(sg, slot); skin.name = 'basementSkin'; skin.userData.exPart = 'shellLower'; skin.receiveShadow = true; skin.castShadow = false; skin.userData.noCast = true; group.add(skin);
  app.onUpdate(() => slot.color.copy(gel.color).multiplyScalar(app.explode?.active ? 1 : 1.75));
  // low on the front face two white strips, each with a second, shorter plate on it and a rubber bumper that rests against the front of the truck's bed (8450; measured there: 7 cm wide, 30 cm high, bumper 6 cm across)
  // The face leans: they are built upright and then sheared to it
  const xA = C.basementFrontX - 0.002, lean = (frontXAt(bTop) - 0.002 - xA) / (bTop - C.yB), onFace = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (p.getY(i) - C.yB) * lean); return g; };
  const plate = (s, w, y0, y1, x0, x1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, w).translate((x0 + x1) / 2, (y0 + y1) / 2, s * 0.528), FX = xA;
  const strips = [-1, 1].flatMap((s) => [plate(s, 0.070, 1.007, 1.305, FX - 0.004, FX + 0.0055), plate(s, 0.064, 1.036, 1.186, FX, FX + 0.0085)]);
  { const black = mat('rubberBlack'), at = FX + 0.0085, turn = (P, n, x, y, z) => new THREE.LatheGeometry(P.map(([r, h]) => new THREE.Vector2(r, h)), n).rotateZ(-Math.PI / 2).translate(x, y, z), geo = [];
    for (const s of [-1, 1]) { geo.push(turn([[0.0312, 0], [0.0300, 0.040], [0.0285, 0.043], [0.0165, 0.043], [0.0150, 0.041], [0.0130, 0.022], [0, 0.022]], 28, at, 1.100, s * 0.533)); for (const [y, x] of [[1.289, at - 0.003], [1.172, at], [1.050, at], [1.021, at - 0.003]]) geo.push(turn([[0.0042, 0], [0.0038, 0.0016], [0, 0.0024]], 10, x, y, s * 0.528)); }
    const b = new THREE.Mesh(onFace(mergeGeometries(geo.map(prepMerge))), black); b.name = 'bedBumpers'; b.userData.exPart = 'shellLower'; b.castShadow = b.receiveShadow = true; group.add(b); }
  const baseGeo = mergeGeometries([...slabs.flatMap((b) => [b.band, b.capR, b.capL]), ...strips.map(onFace)].map(prepMerge));
  boxProjectUV(baseGeo, 0.5);
  const basement = new THREE.Mesh(baseGeo, gel);
  basement.name = 'camperBasement'; basement.userData.exPart = 'shellLower';      // one moulding with the lower half
  basement.castShadow = basement.receiveShadow = true;
  makeCutMesh(basement, app.camper, true);
  group.add(basement);
  // Dark lining on the inside of the shell: where two panels of the cabin meet, a pixel now and then falls between their triangles and used
  // to show the bright forest (white dots along the joints). With it that pixel is as dark as the joint itself.
  const lining = new THREE.MeshBasicMaterial({ name: 'shellLining', color: 0x1b1916, side: THREE.BackSide });
  for (const m of [shell, basement]) { const l = new THREE.Mesh(m.geometry, lining); l.name = 'shellLining'; Object.assign(l.userData, m.userData); l.position.copy(m.position); l.rotation.copy(m.rotation); l.scale.copy(m.scale); makeCutMesh(l, app.camper); l.castShadow = l.receiveShadow = false; l.userData.noPick = l.userData.qaIgnore = true; group.add(l); }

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
  { const w = SINK_WELL, y1 = C.wingFloorY + 0.030, z0 = 0.505; addCut('sinkWell', [(w.x[0] + w.x[1]) / 2, (w.y0 + y1) / 2, (z0 + w.z) / 2], [(w.x[1] - w.x[0]) / 2, (y1 - w.y0) / 2, (w.z - z0) / 2], 0.001, 1); }
  // and the wet bath's pan (interior/bath/mold.js): it reaches 9 cm further to the side than the aisle's floor, just as far as the basement gets wider there outside, and its flared upper edge lies on the wing floor
  { const x = [-1.560, -0.860], cut = (name, y0, y1, z0, z1) => addCut(name, [(x[0] + x[1]) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [(x[1] - x[0]) / 2, (y1 - y0) / 2, (z1 - z0) / 2], 0.001, 1); cut('bathPan', C.floorY + 0.004, C.wingFloorY + 0.030, -0.7095, -0.570); cut('bathLedge', C.wingBottomY + 0.005, C.wingFloorY + 0.030, -0.800, -0.700); }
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
  const yF = C.floorY, yW = C.wingFloorY, yP = C.bedPlatformY;
  const xR = I.xRear, xF = I.xFront, zI = I.zRight, bI = I.basementInnerHalf;
  const N = C.noseProfile, zC = zI + 0.012;    // the side walls stand 3 mm outside zI: ceiling and floors run on past them, or daylight shows through the joint
  const xF0 = frontXAt(yW, zI) - 0.012, xB = 1.280;      // the lower front wall leans and sweeps back at the sides: its foot in the corners, and the end of the space in the basement
  const tipI = { x: N.tip.x - 0.075, y: N.tip.y }, lowI = { x: N.lowerFront.x - 0.06, y: yP };      // inner nose points (outer profile inset)

  const wallMat = matTiled('wallpaper', 1, 1);
  const feltMat = matTiled('ceilingFelt', 1, 1);
  const inside = (m) => { const c = m.clone(); c.userData = { ...m.userData, room: 1 }; delete c.userData.lzPatched; return c; };      // right under the roof's rounded edge: indoors, whatever the light zones' boxes say
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.95 }); // substrate only — interior lays the finish
  const plainMat = new THREE.MeshStandardMaterial({ color: 0x8e8a83, roughness: 0.9 });

  const add = (geo, material, name, uvTile = 0.6, grain = 'x') => {
    if (uvTile) boxProjectUV(geo, uvTile, { grainAxis: grain });
    const m = new THREE.Mesh(geo, material);
    m.name = name; m.receiveShadow = true; m.castShadow = true;
    makeCutMesh(m, app.camper);
    group.add(m);
    return m;
  };

  // Side walls (profile shape in XY), right faces -Z (into cabin), left faces +Z; their upper edge follows the side ceiling. Over the cabinets and the bath,
  // where nobody sees it, ceiling and walls are tucked in under the outer shell's rounded edge, or they come through it (1 cm) and throw a jagged shadow on it
  const ss = THREE.MathUtils.smoothstep, tuck = (x, z) => Math.max(0, Math.abs(z) - 1.125) * (0.8 * (1 - ss(x, 0.4, CEIL.x0)) + 0.9 * ss(-x, 1.99, -xR));
  // In the rear corners the shell rounds off and leans in: high up, from yK, the two walls end before their corner and a narrow slanting strip joins them, 4 mm inside the skin. They met
  // in a sharp corner before, which came out through the skin together with the ceiling's cloth (up to 15 mm). From outside neither is drawn, but both threw a shadow: a thin dark slit
  // in the smooth side wall, 10 cm long (user, 2026-12-24; tests/intrusions.test.mjs)
  const yK = 2.90, xK = -2.054;
  const V2 = (x, y) => new THREE.Vector2(x, y), top = [CEIL.end, 2.77, 2.70, 2.63, 2.52, 2.1, CEIL.x0, 1.0, 0.4, -1.98, xK].map((x) => V2(x, ceilingYAt(x, zI) + 0.010 - tuck(x, zI + 0.003)));
  const sideShape = new THREE.Shape([V2(xR, yW), V2(xF0, yW), V2(xF, yP), V2(lowI.x, yP), V2(tipI.x, tipI.y), ...top, V2(xR, yK)]);
  const right = flipWinding(new THREE.ShapeGeometry(sideShape)); // faces -Z
  { const n = right.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0, -1); }
  right.translate(0, 0, zI + 0.003); // 3 mm behind furniture planes
  add(right, wallMat, 'innerWallRight', 0.9);
  const left = new THREE.ShapeGeometry(sideShape); // faces +Z
  left.translate(0, 0, -zI - 0.003);
  add(left, wallMat, 'innerWallLeft', 0.9);
  { // beside the nose valance the wall leans in at the top, 1.7 cm on 15, with the valance's square end on it: the roof's rounded edge is right behind (layout.js NOSE_END)
    const nx = 14, ny = 8, g = new THREE.PlaneGeometry(1, 1, nx, ny), P = g.attributes.position, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const u = U.getX(i), v = U.getY(i), x = 2.62 + 0.24 * u, y0 = 2.97, y1 = ceilingYAt(x, NOSE_END.z) + 0.006, y = y0 + (y1 - y0) * v, d = noseLean(x, y); P.setXYZ(i, x, y, zI + 0.0026 - d); }
    const r = flipWinding(g.clone()); r.computeVertexNormals(); for (let i = 0; i < P.count; i++) P.setZ(i, -P.getZ(i)); g.computeVertexNormals(); add(mergeGeometries([r, g]), inside(wallMat), 'innerWallNose', 0.9).castShadow = false; }

  // Ceiling (faces down): a net over ceilingYAt() with the padded roll on both sides, then the inside of the sloping nose
  const net = (rows, zs, at, tile = 0.8, v0 = 0) => {             // rows of points across the cabin, rear to front, seen from below; the weave follows the cloth round every bend
    const v = [], uv = [], ix = [], n = zs.length, P = rows.map((x) => zs.map((z) => at(x, z))), run = []; P.forEach((r, i) => { let c = r[0][2] + v0; r.forEach((q, j) => {
      if (j) c += Math.hypot(q[1] - r[j - 1][1], q[2] - r[j - 1][2]); run[j] = i ? run[j] + Math.hypot(q[0] - P[i - 1][j][0], q[1] - P[i - 1][j][1]) : q[0]; v.push(...q); uv.push(run[j] / tile, c / tile); }); }); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; ix.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  const zf = CEIL.fold[0], nr = CEIL.roll.length, out = [0.80, 0.9, 1.0, 1.07, 1.11, 1.135, NOSE_END.z, 1.163, 1.170, 1.177, zC], keep = (p) => { p[2] = Math.sign(p[2]) * Math.min(Math.abs(p[2]), skinZ(p[0], p[1]) - 0.003); return p; }, cy = (x, z) => keep([x, ceilingYAt(x, z) + 0.003 - tuck(x, z), z]), half = [0.035, 0.3, 0.46, zf, 0.66, 0.70, ...out], zs = [...half.map((z) => -z).reverse(), 0, ...half];
  const cloth = (rows) => {                   // three pieces that meet in the two creases, so that the creases stay sharp and the rolls round
    const side = [...CEIL.roll.keys(), ...out.map((_, i) => nr + i)], roll = (s) => (x, j) => { const p = j >= nr ? cy(x, s * out[j - nr]) : rollAt(x)[j]; if (j < nr) { p[1] += 0.003; p.splice(0, 2, x, p[1], s * p[0]); }
      if (s < 0 && x < BATH_FRONT - 0.03) p[1] = Math.max(p[1], bathCeilAt(p[2]) + 0.008); return keep(p); };      // over the bath the roll stays above the white moulded ceiling (3073; user)
    return mergeGeometries([net(rows, [-zf, -0.46, -0.40, -0.3, -0.035, 0, 0.035, 0.3, 0.40, 0.46, zf], cy), net(rows, side, roll(1)), net(rows, [...side].reverse(), roll(-1))]);
  };
  add(cloth([xR - 0.012, xR - 0.003, xK, -1.98, BATH_FRONT - 0.06, BATH_FRONT - 0.02, 0.4, 1.0, CEIL.x0]), feltMat, 'ceiling', 0);
  add(cloth([CEIL.x0, 1.55, 1.64, 1.72, 1.79, 1.86, 2.1, 2.35, 2.47, 2.548, 2.557, 2.566, 2.575, 2.585, 2.595, 2.605, 2.615, 2.624, 2.632, 2.638, 2.644, 2.65, 2.665, 2.68, 2.695, 2.71, 2.725, 2.74, 2.76, 2.78, CEIL.end]), inside(feltMat), 'ceilingSlope', 0);
  add(net([0, 1], zs, (k, z) => (k ? [tipI.x, tipI.y, z] : cy(CEIL.end, z))), feltMat, 'noseUpper', 0);        // the ceiling's cloth goes on behind the valance (3079, 3085)
  add(net([0, 1], [-zC, zC], (k, z) => (k ? [lowI.x, lowI.y, z] : [tipI.x, tipI.y, z])), wallMat, 'noseLower', 0);

  // Bed platform base (top at yP) inside the cabover
  const plat = new THREE.PlaneGeometry(lowI.x - xF, 2 * zC);
  plat.rotateX(-Math.PI / 2);
  plat.translate((xF + lowI.x) / 2, yP - 0.015, 0); // substrate under the interior's bed platform
  add(plat, plainMat, 'bedPlatformBase', 0.6);

  // Rear inner wall (x = xR) T-shape, faces +X; a centimetre past every neighbour: no daylight in the corners
  const zE = zI + 0.004, up = zs.map((z) => { const y = ceilingYAt(xR, z) + 0.010 - tuck(xR, z), w = Math.min(zE, skinZ(xR - 0.003, y) - 0.005); return V2(Math.max(-w, Math.min(w, z)), y); }).reverse(), rear = new THREE.ShapeGeometry(new THREE.Shape([V2(-bI - 0.008, yF), V2(bI + 0.008, yF), V2(bI + 0.008, yW - 0.008), V2(zE, yW - 0.008), V2(zE, yK), ...up, V2(-zE, yK), V2(-zE, yW - 0.008), V2(-bI - 0.008, yW - 0.008)]));
  // XY plane, facing +Z → map (u=z, v=y) to face +X
  fixPlane(rear, xR - 0.003, 'x', +1);
  { const v = [], t = top[top.length - 1], u = up[0], z = zI + 0.003, P = [[xR - 0.003, yK, zE], [xR - 0.003, u.y, u.x], [t.x, t.y, z], [xR, yK, z]], g = new THREE.BufferGeometry();      // the slanting strips in its upper corners
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) { v.push(...P[a], ...P[b], ...P[c]); for (const i of [a, c, b]) v.push(P[i][0], P[i][1], -P[i][2]); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.computeVertexNormals(); add(mergeGeometries([rear.toNonIndexed(), g]), wallMat, 'innerWallRear', 0.9); }
  // Front inner wall below the bed (x = xF), faces -X: the middle is flat, the outer strips draw back toward the foot as the shell does; under the step it stands a little further back
  { const v = [], ix = [], quad = (a, b, c, d) => { const o = v.length / 3; v.push(...a, ...b, ...c, ...d); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }, m = 1.03, x = xF + 0.003;
    quad([x, yW, -m], [x, yW, m], [x, yP, m], [x, yP, -m]); quad([x, yW, m], [xF0, yW, zC], [x, yP, zC], [x, yP, m]); quad([xF0, yW, -zC], [x, yW, -m], [x, yP, -m], [x, yP, -zC]);
    quad([xB, yF - 0.02, -bI - 0.008], [xB, yF - 0.02, bI + 0.008], [xB, yW, bI + 0.008], [xB, yW, -bI - 0.008]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); add(g, wallMat, 'innerWallFront', 0.9); }

  // Wing floors (y = yW) both sides, faces +Y
  for (const s of [1, -1]) {
    const g = new THREE.PlaneGeometry(xF0 - xR, zI - bI);
    g.rotateX(-Math.PI / 2);
    g.translate((xR + xF0) / 2, yW - 0.015, s * (bI + zI) / 2);
    add(g, floorMat, 'wingFloor' + (s > 0 ? 'R' : 'L'), 1.2);
    // basement walls (aisle sides), z = ±bI, facing aisle
    const w = new THREE.PlaneGeometry(xB - xR, yW - yF + 0.03);
    if (s > 0) w.rotateY(Math.PI); // face -Z
    w.translate((xR + xB) / 2, (yF + yW) / 2 - 0.015, s * (bI + 0.003));
    add(w, wallMat, 'basementWall' + (s > 0 ? 'R' : 'L'), 0.9);
  }
  // Aisle floor
  const fl = new THREE.PlaneGeometry(xB - xR, 2 * bI);
  fl.rotateX(-Math.PI / 2);
  fl.translate((xR + xB) / 2, yF - 0.015, 0);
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
  const yR = C.seam.rearY, yFr = C.seam.frontY - 0.009;      // in front its middle lies at 2.473: outlines of the nose in 1370, 5546, 8489, 5683, light and dark on the side in 9458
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
  // 35 mm high cream profile: two flanges whose outer edges roll over onto the wall, between them a half-round bead behind two fine grooves (5813, 8489, 3060: a soft shine along the top of
  // each roll, dull below, no crease anywhere). Points [out, up, direction], worked out, so that round is round and the short flats stay flat. The grooves are 1 to 1.5 mm wide on the rig (5813), here
  // shallow valleys of 3 mm: from 3 m on that is one pixel, and anything narrower comes out as a row of dashes
  const arc = (u, v, ru, rv, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180, c = Math.cos(a), k = Math.sin(a), l = Math.hypot(c / ru, k / rv); return [u + ru * c, v + rv * k, c / ru / l, k / rv / l]; });
  const up = [[-0.006, 0.0175, 0, 1], ...arc(0.0062, 0.0121, 0.0056, 0.0054, 90, 8, 5), [0.0121, 0.0106, 1, 0], [0.0115, 0.0096, 0.72, -0.69], [0.0103, 0.0087, 0.78, -0.62], [0.0100, 0.0083, 1, 0], [0.0104, 0.0078, 0.72, 0.69], ...arc(0.0090, 0, 0.0070, 0.0077, 62, 0, 5)];
  const cross = [...up, ...up.slice(0, -1).reverse().map(([u, v, x, y]) => [u, -v, x, -y])];
  const cream = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.42 });
  const geos = runs.filter((r) => r.length >= 3).map((r) => rail(r.map((f) => f.p), cross));
  // beside the door it ends in a moulded cap, a little fuller than the flange, close against the door's frame; the rail is held by two dark screws next to it (5813, 5911)
  const F = OPENINGS.entryDoor.frameZ, screws = [];
  for (const [z, s] of [[F[0], -1], [F[1], 1]]) {
    const q = new RoundedBoxGeometry(0.0205, 0.0385, 0.0155, 3, 0.0068).toNonIndexed(); q.deleteAttribute('uv'); q.translate(C.rearWallX - 0.0085, yR, z + s * 0.0072); geos.push(q);
    for (const d of [0.0355, 0.0455]) { const k = new THREE.SphereGeometry(0.0030, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(Math.PI / 2); k.translate(C.rearWallX - 0.0108, yR - 0.0086, z + s * d); screws.push(k); }
  }
  const m = new THREE.Mesh(mergeGeometries(geos.map((g) => { g.deleteAttribute('uv'); return g; })), cream), k = new THREE.Mesh(mergeGeometries(screws), new THREE.MeshStandardMaterial({ color: 0x2a2b28, roughness: 0.6 }));
  m.castShadow = m.receiveShadow = true; m.name = 'seamMolding'; m.userData.exPart = k.userData.exPart = 'seam';
  group.add(m, k);
}

/** The seam's profile drawn along a line of points, with flat ends. Where the line bends sharply (both ends of the step on the sides) the two pieces meet in a mitre, as they do on the rig (9458). */
function rail(P, cross) {
  const Y = new THREE.Vector3(0, 1, 0), F = [], seg = P.slice(1).map((p, i) => p.clone().sub(P[i]).normalize());
  P.forEach((p, i) => {
    const d0 = seg[Math.max(0, i - 1)], d1 = seg[Math.min(seg.length - 1, i)], t = d0.clone().add(d1).normalize(), sharp = d0.dot(d1) < 0.95, wide = sharp ? 1 / t.dot(d1) : 1;
    const n = new THREE.Vector3().crossVectors(t, Y).normalize(), at = new THREE.Vector3().crossVectors(t, n).normalize().multiplyScalar(wide);
    for (const d of sharp ? [d0, d1] : [t]) F.push({ p, n, at, b: new THREE.Vector3().crossVectors(d, n).normalize(), t: d, sharp });
  });
  const K = F.filter((f, i) => { if (!i || i === F.length - 1 || f.sharp) return true; for (let k = i - 1; ; k--) if (!F[k].out) { f.out = F[k].t.dot(F[i + 1].t) > 0.999998 && F[k].t.dot(f.t) > 0.999998; return !f.out; } });      // where it runs straight, its ends are enough
  const pos = [], nor = [], idx = [], C = cross.length, v = new THREE.Vector3();
  for (const f of K) for (const [u, w, x, y] of cross) { v.copy(f.p).addScaledVector(f.n, u).addScaledVector(f.at, w); pos.push(v.x, v.y, v.z); v.copy(f.n).multiplyScalar(x).addScaledVector(f.b, y).normalize(); nor.push(v.x, v.y, v.z); }
  for (let i = 0; i < K.length - 1; i++) { if (K[i].p === K[i + 1].p) continue; for (let k = 0; k < C; k++) { const j = (k + 1) % C, [a, b] = [cross[k], cross[j]]; if (a[0] === b[0] && a[1] === b[1]) continue; idx.push(i * C + k, (i + 1) * C + k, i * C + j, i * C + j, (i + 1) * C + k, (i + 1) * C + j); } }
  for (const [i, s] of [[0, -1], [K.length - 1, 1]]) { const f = K[i], o = pos.length / 3; for (const [u, w] of [[0.004, 0], ...cross]) { v.copy(f.p).addScaledVector(f.n, u).addScaledVector(f.at, w); pos.push(v.x, v.y, v.z); nor.push(f.t.x * s, f.t.y * s, f.t.z * s); } for (let k = 0; k < C; k++) { const a = o + 1 + k, b = o + 1 + (k + 1) % C; idx.push(o, ...(s < 0 ? [a, b] : [b, a])); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g.toNonIndexed();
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
    side(c.wall, c.x[0], c.x[1], c.y[0], c.y[1], 0.020);      // it runs right up to the frame (3129)
  for (const w of Object.values(OPENINGS.windows)) if (w.wall === 'right' || w.wall === 'left') side(w.wall, w.x[0], w.x[1], w.y[0], w.y[1], 0.05);
  return z;
}

// ---------------------------------------------------------------------------
// Walk colliders (rig space, follow app.camper)
// ---------------------------------------------------------------------------
function buildColliders(app) {
  const B = (a, b, o) => app.addCollider(new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b)), { object: app.camper, ...o });
  const yF = C.floorY, hw = C.halfWidth;
  // interior aisle floor (walkable) and wing floors
  B([I.xRear, yF - 0.06, -I.basementInnerHalf], [I.xFront, yF, I.basementInnerHalf], { walkable: true, solid: false, name: 'aisleFloor' });
  // side walls (solid, from wing bottom to roof)
  for (const s of [1, -1]) {
    B([C.rearWallX, C.wingBottomY, s > 0 ? hw - 0.06 : -hw], [C.frontWallX, C.roofY, s > 0 ? hw : -hw + 0.06], { walkable: false, name: 'sideWall' });
    B([C.frontWallX, C.caboverUndersideY, s > 0 ? hw - 0.06 : -hw], [C.noseTipX, C.roofY, s > 0 ? hw : -hw + 0.06], { walkable: false, name: 'sideWall' });      // the cabover hangs over the cab: under it you can walk up to the truck's doors
    // basement aisle walls inside
    for (const [a, b, d] of s > 0 ? [[I.xRear, I.xFront, 0]] : [[I.xRear, -1.527, 0], [-1.527, -0.865, 0.088], [-0.865, I.xFront, 0]]) B([a, C.yB, s > 0 ? I.basementInnerHalf : -I.basementInnerHalf - d - 0.04], [b, C.wingFloorY, s > 0 ? I.basementInnerHalf + 0.04 : -I.basementInnerHalf - d], { walkable: false, name: 'basementWall' });      // behind the bath's pan it stands further out
  }
  // front lower wall (interior)
  B([I.xFront, C.yB, -hw], [C.frontWallX, C.caboverUndersideY, hw], { walkable: false, name: 'frontWall' });
  // rear wall pieces around the door opening
  const E = OPENINGS.entryDoor, D = { z0: E.frameZ[0] + 0.023, z1: E.frameZ[1] - 0.026 };
  B([C.rearWallX, C.rearLowerBottomY, -hw], [I.xRear, C.roofY, D.z0], { walkable: false, name: 'rearWallL' });
  B([C.rearWallX, C.rearLowerBottomY, D.z1], [I.xRear, C.roofY, hw], { walkable: false, name: 'rearWallR' });
  B([C.rearWallX, E.frameTopY - 0.013, D.z0], [I.xRear, C.roofY, D.z1], { walkable: false, name: 'rearWallTop' });
  B([C.rearWallX, C.rearLowerBottomY, D.z0], [I.xRear, C.floorY, D.z1], { walkable: true, solid: false, name: 'threshold' });
  // exterior lower body blocks (stop walking under/through from outside; not walkable)
  B([C.rearWallX, C.rearLowerBottomY, -hw], [C.rearLower.frontX, C.bumper.topY + 0.1, hw], { walkable: false, name: 'rearLowerExt' });
  B([C.rearLower.frontX, C.yB, -C.basementHalfWidth], [C.frontWallX, C.floorY - 0.06, C.basementHalfWidth], { walkable: false, name: 'basementExt' });
}
