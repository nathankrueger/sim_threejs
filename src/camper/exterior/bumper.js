// Rear patio deck and everything on it, dimensioned from photos 5813, 5597,
// 1370, 3057, 8330 (rectified against the door frame): angled white deck with
// grip pads and edge text, fold-up steps hinged to the deck edge (rear-steps.js),
// removable 3rd step; ladder, grab handle and licence lamp come from rear-fittings.js, the backup camera from backup-camera.js.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, roundedRectShape } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { labelPlane, onWall } from './util.js';
import { markDynamic } from './merge.js';
import { backupCamera } from './backup-camera.js';
import { buildLadder, buildGrabHandle, buildLicenceLamp } from './rear-fittings.js';
import { buildRearSteps, fillet, gripMaterial, softEdges, bead } from './rear-steps.js';

const C = CAMPER;
const V2 = (x, y) => new THREE.Vector2(x, y);

/** Flat plate: polygon [[u, y]…] (u = outward from the wall) of thickness t, centred on z. */
function plate(poly, t, material, holes = [], bevel = 0.0025) {
  const s = new THREE.Shape(poly.map(([u, y]) => V2(-u, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([u, y]) => V2(-u, y))));
  const g = new THREE.ExtrudeGeometry(s, { depth: t - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
  g.translate(0, 0, -t / 2 + bevel);
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true;
  return m;
}

/** Sheet metal pan: polygon [[x, z]…], edge rolled down with radius r, lip as deep as th, sheet t thick; top at y 0. */
function pan(poly, th, r, t) {
  const n = poly.length, dir = poly.map((p, i) => { const q = poly[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }), turn = Math.sign(poly.reduce((a, p, i) => { const q = poly[(i + 1) % n]; return a + p[0] * q[1] - q[0] * p[1]; }, 0));
  const inset = (d) => poly.map((p, i) => { const a = dir[(i + n - 1) % n], b = dir[i], k = 1 + a[0] * b[0] + a[1] * b[1]; return [p[0] - turn * d * (a[1] + b[1]) / k, p[1] + turn * d * (a[0] + b[0]) / k]; });
  const sec = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; sec.push([r - r * Math.sin(a), -r + r * Math.cos(a)]); } sec.push([0, 0.0012 - th], [0.0012, -th], [t - 0.0012, -th], [t, 0.0012 - th]); for (let i = 5; i >= 0; i--) { const a = i / 5 * Math.PI / 2; sec.push([r - (r - t) * Math.sin(a), -r + (r - t) * Math.cos(a)]); }
  const R = sec.map(([d, y]) => inset(d).map(([x, z]) => [x, y, z])), pos = [], tri = (a, b, c) => (turn < 0 ? pos.push(...a, ...c, ...b) : pos.push(...a, ...b, ...c)), tris = THREE.ShapeUtils.triangulateShape(R[0].map((p) => V2(p[0], p[2])), []);
  for (const [a, b, c] of tris) { const q = [[a, b, c], R[0]], w = Math.sign((R[0][b][0] - R[0][a][0]) * (R[0][c][2] - R[0][a][2]) - (R[0][c][0] - R[0][a][0]) * (R[0][b][2] - R[0][a][2])), B = R[R.length - 1]; const [d, e] = w > 0 ? [c, b] : [b, c]; pos.push(...q[1][a], ...q[1][d], ...q[1][e], ...B[a], ...B[e], ...B[d]); }
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(R[k][i], R[k][j], R[k + 1][i]); tri(R[k][j], R[k + 1][j], R[k + 1][i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return softEdges(g, 0.42);
}

export function buildBumper(app, group) {
  const B = C.bumper, xW = C.rearWallX, white = mat('powderWhite'), tread = gripMaterial();
  // deck outline from 5813, 5911, 8330, 5683, 5546 together: front edge 54.5 cm behind the wall, a straight middle only a little wider than the steps,
  // sides sweeping back to 25 cm, on a box beam whose capped ends show at the corners; the back edge stands off the wall (3057)
  // and is cut out for the jack legs. Deck and steps are centred on the camper, not on the door: 5 cm to the driver side of the door's middle
  const yT = B.topY, th = 0.0465, hw = 1.203, depth = 0.545, wing = 0.250, roll = 0.010;
  const D = OPENINGS.entryDoor, zc = 0.067;
  const zE0 = zc - 0.378, zE1 = zc + 0.378;      // straight middle of the front edge
  const root = new THREE.Group(); root.name = 'bumper';
  group.add(root);

  // ---------- deck ----------
  // a pan of 5 mm sheet: flat top, its edge rolled down all round into a lip; from below one looks into it (5911)
  const side = [[-0.034, 1.085], [-0.100, 1.085], [-0.100, hw], [-wing, hw]];      // back edge, cut-out for the jack leg, end
  const plat = new THREE.Mesh(pan([...side.map(([x, z]) => [x, -z]), [-depth, zE0], [-depth, zE1], ...side.slice().reverse()], th, roll, 0.0055), white);
  plat.position.set(xW, yT, 0); plat.castShadow = plat.receiveShadow = true; root.add(plat);
  const padPoly = (pts) => {
    const s = new THREE.Shape(fillet(pts.map(([x, z]) => [x, -z, 0.022])).map(([x, y]) => V2(x, y)));
    const pg = new THREE.ExtrudeGeometry(s, { depth: 0.0014, bevelEnabled: false });
    pg.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(pg, tread); m.position.set(xW, yT + 0.0002, 0); m.receiveShadow = true; m.name = 'bumperTread'; root.add(m);
  };
  padPoly([[-0.250, zc - 0.295], [-0.250, zc + 0.295], [-depth + 0.020, zc + 0.295], [-depth + 0.020, zc - 0.295]]);
  for (const s of [-1, 1]) { // long pads parallel to the angled edges
    const a = V2(-depth, s > 0 ? zE1 : zE0), b = V2(-wing, s * hw), d = b.clone().sub(a).normalize(), n = V2(Math.abs(d.y), -d.x * Math.sign(d.y));
    const P = (t, o) => { const p = a.clone().lerp(b, t).addScaledVector(n, o); return [p.x, p.y]; };
    const q = [P(0.051, 0.022), P(0.714, 0.022), P(0.714, 0.152), P(0.051, 0.152)];
    padPoly(s > 0 ? q.reverse() : q);
    // edge text on the angled faces
    const [t0, t1] = s > 0 ? [0.320, 0.760] : [0.243, 0.668], long = a.distanceTo(b) * (t1 - t0);      // where the words begin and end along the edge (5911, 5813)
    const txt = labelPlane(long, 0.034, (c, W, H) => { c.fillStyle = '#101011'; c.font = `700 ${H * 0.80}px Arial, Helvetica, sans-serif`; c.strokeStyle = '#101011'; c.lineWidth = 1.6; c.lineJoin = 'round'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const t = s > 0 ? 'www.northern-lite.com' : '6 Year Structural Warranty'; c.scale(W * 0.996 / c.measureText(t).width, 1); c.fillText(t, 0, H * 0.775); c.strokeText(t, 0, H * 0.775); }, { pxPerM: 3000, pad: 0.012 });
    const p = a.clone().lerp(b, (t0 + t1) / 2).addScaledVector(n, -0.0006);
    txt.position.set(xW + p.x, yT - th / 2 - 0.0015, p.y);
    txt.rotation.y = Math.atan2(-n.x, -n.y); root.add(txt);
  }
  // underside: box beam across the back with a cap at each end (1370, 2824, 5683), two gussets out to the sides (5911)
  const beamIn = 0.097, beamOut = 0.217, beamY = 0.119, yU = yT - 0.0055;      // yU: underside of the deck's sheet
  const beam = rbox(beamOut - beamIn, beamY - 0.004, 2 * hw - 0.012, white, { r: 0.007 }); beam.position.set(xW - (beamIn + beamOut) / 2, yT - (beamY + 0.004) / 2, 0); root.add(beam);
  for (const s of [-1, 1]) { const cap = rbox(beamOut - beamIn + 0.012, beamY + 0.0035, 0.0055, white, { r: 0.0026, seg: 3 }); cap.position.set(xW - (beamIn + beamOut) / 2, yT + 0.0025 - (beamY + 0.0035) / 2, s * (hw + 0.0016)); root.add(cap); }
  for (const z of [-0.627, 0.735]) { // gusset from the beam to the lip, a weld along each edge
    const f = (z > 0 ? zE1 : zE0), lip = depth - (depth - wing) * Math.abs(z - f) / Math.abs((z > 0 ? hw : -hw) - f) - 0.007, h = 0.091, gs = plate([[beamOut - 0.002, 0], [lip, 0], [lip, -th + 0.010], [beamOut - 0.002, -h]], 0.006, white); gs.position.set(xW, yU + 0.001, z); root.add(gs);
    for (const s of [-1, 1]) root.add(bead([xW - beamOut - 0.004, yU - 0.001, z + s * 0.0042], [xW - lip + 0.030, yU - 0.001, z + s * 0.0042], 0.0036, white, { seed: z + s }), bead([xW - beamOut - 0.001, yU - 0.008, z + s * 0.0042], [xW - beamOut - 0.001, yU - h + 0.006, z + s * 0.0042], 0.0036, white, { seed: z - s })); }
  for (const z of [-0.865, -0.330, 0.330, 0.990]) root.add(bead([xW - beamOut - 0.0005, yU - 0.0005, z - 0.055], [xW - beamOut - 0.0005, yU - 0.0005, z + 0.055], 0.0050, white, { seed: z }));      // stitches between beam and deck: the one left of the driver-side gusset can be seen in 5911, the others are inferred from it

  // ---------- removable 3rd step (3057, 5813): a white powder-coated stand (tread, slanted side plates with a rounded window, feet) with
  // one flat plate welded to its back: an upside-down U with rounded corners whose rail ends 2 cm BELOW the door frame. It hangs
  // behind two small catches that stay on the wall; a rubber bumper sits at each end of the tread ----------
  const stepW = 0.591, stepD = 0.215, TT = 0.2115, stepH = TT - 0.017, railTop = 0.366;      // heights above the deck: tread top, rail top (the door frame starts at 0.394)
  const stool = markDynamic(new THREE.Group()); stool.name = 'removableStep'; stool.userData.tread = true;
  root.add(stool);
  const stoolParts = [], put = (m, x, y, z, name) => { m.position.set(x, y, z); m.name = name; m.castShadow = m.receiveShadow = true; stool.add(m); stoolParts.push(m); return m; };
  const HW = stepW / 2, back = stepD / 2, front = -stepD / 2, slant = 0.20 * stepD;
  const roundPoly = (pts, r, n = 5) => pts.flatMap((q, i) => { // corners of a closed polygon rounded by r
    const A = pts[(i + pts.length - 1) % pts.length], B = pts[(i + 1) % pts.length], u = [A[0] - q[0], A[1] - q[1]], v = [B[0] - q[0], B[1] - q[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), P0 = [q[0] + u[0] / lu * r, q[1] + u[1] / lu * r], P1 = [q[0] + v[0] / lv * r, q[1] + v[1] / lv * r];
    return Array.from({ length: n + 1 }, (_, k) => { const t = k / n, w = 1 - t; return [w * w * P0[0] + 2 * w * t * q[0] + t * t * P1[0], w * w * P0[1] + 2 * w * t * q[1] + t * t * P1[1]]; }); });
  put(rbox(stepD, 0.038, stepW, white, { r: 0.009, seg: 4 }), 0, TT - 0.019, 0, 'stepTread');
  { const sh = roundedRectShape(stepD - 0.047, stepW - 0.052, 0.016), g = new THREE.ExtrudeGeometry(sh, { depth: 0.0016, bevelEnabled: false, curveSegments: 8 }); g.rotateX(-Math.PI / 2); put(new THREE.Mesh(g, tread), -0.0115, TT - 0.0002, 0, 'stepPad'); }
  for (const s of [-1, 1]) {
    const side = plate([[front + 0.004, TT - 0.012], [front + slant, 0.001], [back - 0.002, 0.001], [back - 0.002, TT - 0.012]].map((q) => [-q[0], q[1]]), 0.007, white,
      [roundPoly([[front + 0.066, TT * 0.80], [front + slant + 0.036, TT * 0.25], [back - 0.047, TT * 0.25], [back - 0.047, TT * 0.80]].map((q) => [-q[0], q[1]]), 0.015)], 0.0018);
    put(side, 0, 0, s * (HW - 0.0035), 'stepSide');
    const L = Math.hypot(slant, TT - 0.030), leg = rbox(0.006, L, 0.046, white, { r: 0.0025 }); leg.rotation.z = Math.atan2(slant, TT - 0.030);        // the side plate's front edge is folded inward
    put(leg, front + slant / 2 + 0.0035, (TT - 0.030) / 2, s * (HW - 0.0235), 'stepLegFlange');
    put(rbox(stepD - slant - 0.004, 0.006, 0.042, white, { r: 0.0025 }), (front + slant + back) / 2, 0.003, s * (HW - 0.0215), 'stepFoot');
    const bump = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.0085], [0.0050, 0.0085], [0.0056, 0.0112], [0.0080, 0.0112], [0.0092, 0.0098], [0.0098, 0]].map(([r, y]) => V2(r, y)).reverse(), 26), mat('rubberBlack')); put(bump, front + stepD * 0.72, TT - 0.0004, s * (HW - 0.0165), 'stepBumper');
  }
  { // back plate: 40 mm wide all round, 8 mm thick, one piece
    const o = [[-HW, TT - 0.034], [-HW, railTop], [HW, railTop], [HW, TT - 0.034]], i = [[HW - 0.040, TT - 0.034], [HW - 0.040, railTop - 0.040], [-HW + 0.040, railTop - 0.040], [-HW + 0.040, TT - 0.034]];
    const cut = (pts, r) => { const c = roundPoly(pts, r), n = c.length / 4; return [pts[0], ...c.slice(n, 3 * n), pts[3]]; }, sh = new THREE.Shape([...cut(o, 0.017), ...cut(i, 0.015)].map(([z, y]) => V2(z, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelOffset: -0.0015, bevelSegments: 3 }); g.rotateY(Math.PI / 2); g.scale(1, 1, 1);
    put(new THREE.Mesh(g, white), back - 0.0065, 0, 0, 'stepBackPlate');
  }
  const onBumperPos = new THREE.Vector3(xW - 0.034 - stepD / 2, yT + 0.001, zc), groundPos = new THREE.Vector3(xW - depth - 0.79, 0.008, zc + 0.95);
  { // the two catches stay on the camper (user): each a plate standing off the wall on a spacer, the step's rail drops in behind it and a thumbscrew holds it (3057)
    const catches = new THREE.Group(); catches.name = 'stepCatches'; catches.userData.static = true; catches.position.set(onBumperPos.x, onBumperPos.y, zc); root.add(catches);
    const hold = (m, x, y, z, name) => { m.position.set(x, y, z); m.name = name; m.castShadow = m.receiveShadow = true; catches.add(m); return m; };
    const px = back - 0.0130, wall = xW - onBumperPos.x + 0.004, y1 = railTop - 0.0075, y0 = railTop - 0.0420, seat = railTop - 0.0400;      // plate centre plane, wall, plate top and bottom (clear of the lid under the stairs when that stands open), underside of the rail
    for (const s of [-1, 1]) {
      const z = s > 0 ? 0.1995 : -0.2265;                // (5813: not quite even)
      hold(rbox(0.0105, y1 - y0, 0.050, white, { r: 0.0025 }), px, (y0 + y1) / 2, z, 'stepCatch');
      hold(rbox(wall - px, seat - y0 - 0.001, 0.046, white, { r: 0.002 }), (wall + px) / 2, (y0 + seat) / 2, z, 'stepCatchSpacer');
      const ys = (y0 + y1) / 2 + 0.004;
      hold(new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.022, 16).rotateZ(Math.PI / 2), mat('stainless')), px - 0.0140, ys, z, 'stepThumbscrew');
      hold(new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.003, 20).rotateZ(Math.PI / 2), mat('stainless')), px - 0.0068, ys, z, 'stepThumbscrewCollar');
      hold(rbox(0.0125, 0.0175, 0.0046, mat('stainless'), { r: 0.0021, seg: 4 }), px - 0.0270, ys, z, 'stepThumbscrewWing').rotation.x = 0.5 * s;
    }
  }
  let hangAct = null;
  const stepAct = new Actuator({
    duration: 1.6, ease: ease.inOut, value: 1,
    apply: (t) => { // up out of the catches first, then down to the ground
      const up = Math.min(1, (1 - t) / 0.18), k = Math.min(1, t / 0.82), p = groundPos.clone().lerp(onBumperPos, k); p.y += 0.06 * up * up * (3 - 2 * up) * Math.min(1, k * 4) + Math.sin(k * Math.PI) * 0.35; stool.position.copy(p); stool.rotation.y = (1 - k) * 0.5; },
    onArrive: () => playSfx('thunk', stool, { zone: 'outside', volume: 0.6 }),
  });
  app.devices['step.removable'] = { onBumper: () => stepAct.target > 0.5, moving: () => stepAct.moving };
  registerInteractable(stoolParts, {
    id: 'bumper.step', label: 'Removable 3rd step', group: 'Entry',
    action: () => stepAct.toggle(), state: () => (stepAct.target > 0.5 ? 'Installed on deck' : 'Removed (on the ground)'),
    verb: () => (stepAct.target > 0.5 ? 'Remove' : 'Install'),
    enabled: () => (stepAct.target < 0.5 && app.devices.underStairs?.blocking?.() ? 'Slide the tray in and close the under-stairs hatch first' : hangAct.value < 1 || hangAct.target < 0.5 ? 'Fold the rear deck steps down first' : true),   // folded, they lie on top of it (8489)
  });

  // ---------- folding steps (rear-steps.js): one rigid staircase that turns over onto the deck, above the removable step ----------
  const steps = buildRearSteps(root, { edge: [xW - depth, yT, zc], beamX: xW - beamOut + 0.004, thick: th });
  hangAct = steps.act;
  let grabAct = null;
  const canTurn = () => (app.devices.underStairs?.blocking?.() ? 'Slide the tray in and close the under-stairs hatch first' : stepAct.moving ? 'Put the 3rd step down first' : true);
  app.devices['rear.steps'] = { folded: () => hangAct.target < 0.5, fold: () => { if (canTurn() === true) hangAct.close(); }, unfold: () => hangAct.open(), act: hangAct };
  registerInteractable(steps.parts, {
    id: 'bumper.thirdStep', label: 'Rear deck steps (folding)', group: 'Entry',
    action: () => hangAct.toggle(), state: () => (hangAct.target > 0.5 ? 'Down' : 'Folded onto deck'),
    verb: () => (hangAct.target > 0.5 ? 'Fold up onto deck' : 'Fold down'), enabled: canTurn,
    extra: [
      { label: 'Travel stow', action: () => { app.devices['rear.steps'].fold(); if (!app.devices['door.entry']?.isOpen?.()) grabAct?.close(); } },
      { label: 'Camp setup', action: () => { hangAct.open(); grabAct?.open(); } },
    ],
  });

  // ---------- walk colliders (names used by core): each level reaches back to the wall and starts
  // a little ahead of its real edge so the eased climb stays ≤ 0.36 m per step ----------
  const add = (a, b, enabled) => app.addCollider(new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b)), { object: app.camper, walkable: true, solid: false, enabled, name: 'step' });
  const wx = xW - depth - 0.035;                                             // walking edges: a touch outside the visible deck
  add([xW - 0.42, yT - 0.078, -B.halfWidth], [xW, yT, B.halfWidth]);
  add([wx, yT - 0.078, zc - 0.48], [xW, yT, zc + 0.48]);
  add([onBumperPos.x - stepD / 2, yT, zc - stepW / 2], [xW, yT + stepH + 0.02, zc + stepW / 2], () => stepAct.value > 0.95);
  add([groundPos.x - stepD / 2, 0, groundPos.z - stepW / 2], [groundPos.x + stepD / 2, stepH + 0.03, groundPos.z + stepW / 2], () => stepAct.value < 0.05);
  const T1 = -0.285, T2 = -0.56, x0 = wx - 0.585 - 0.16, zA = zc - 0.28, zB = zc + 0.28, deployed = () => hangAct.value > 0.95;
  add([x0, yT + T2 - 0.03, zA], [xW, yT + T2, zB], deployed);
  add([x0 + 0.2, yT + T1 - 0.03, zA], [xW, yT + T1, zB], deployed);
  add([x0 + 0.42, yT - 0.03, zA], [xW, yT, zB], deployed);
  add([x0 + 0.85, yT + stepH - 0.01, zA], [xW, yT + stepH + 0.02, zB], () => deployed() && stepAct.value > 0.95);
  for (const f of steps.folded) app.addCollider(new THREE.Box3(new THREE.Vector3(xW - depth + f.from, yT, zc - steps.halfWidth), new THREE.Vector3(xW, yT + f.y, zc + steps.halfWidth)), { object: app.camper, walkable: true, solid: false, enabled: () => hangAct.value < 0.05, name: 'stepFolded' });   // folded, their undersides are the steps

  // ---------- ladder, grab handle, licence lamp (rear-fittings.js) ----------
  buildLadder(root, yT); grabAct = buildGrabHandle(app, root); buildLicenceLamp(root);

  // ---------- backup camera left of the door's top corner: 66 mm outside the frame, 50 mm below its top (5813, 5597) ----------
  { const w = onWall('rear', D.frameZ[0] - 0.066, D.frameTopY - 0.050, 0); const cam = backupCamera(); w.add(cam); root.add(w); app.devices.backupCamera = { power: cam.userData.power }; app.onUpdate(() => cam.userData.update(app.renderer.toneMappingExposure, app.camera)); }

  root.traverse((o) => { if (o.isMesh) o.castShadow = !o.userData.noPick; });      // glare throws no shadow
  return { stepAct, hangAct };
}
