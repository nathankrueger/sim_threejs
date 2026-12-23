// Rear patio deck and everything on it, dimensioned from photos 5813, 5597,
// 1370, 3057, 8330 (rectified against the door frame): angled white deck with
// grip pads and edge text, fold-up steps hinged to the deck edge (rear-steps.js),
// removable 3rd step, ladder, chamfered grab handle, backup camera.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, tube, cylinderBetween, extrudeProfile, roundedRectShape } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { labelPlane } from './util.js';
import { rearOut } from './contour.js';
import { markDynamic } from './merge.js';
import { buildRearSteps, fillet, gripMaterial, softEdges } from './rear-steps.js';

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

export function buildBumper(app, group) {
  const B = C.bumper, xW = C.rearWallX, white = mat('powderWhite'), tread = gripMaterial();
  // deck outline solved from 1370, 5813, 8489, 2824, 5546: 5 cm rolled edge, a straight middle only a little wider than the steps,
  // sides sweeping back to 25 cm, on a box beam whose capped ends show at the corners; the back edge stands off the wall (3057)
  // and is cut out for the jack legs
  const yT = B.topY, th = 0.0525, hw = 1.203, depth = B.depth - 0.035, wing = 0.250, roll = 0.010;
  const D = OPENINGS.entryDoor, zc = (D.z[0] + D.z[1]) / 2;
  const zE0 = zc - 0.38, zE1 = zc + 0.38;        // straight middle of the front edge
  const root = new THREE.Group(); root.name = 'bumper';
  group.add(root);
  const steel = mat('steelGalv');

  // ---------- deck ----------
  const side = [[-0.034 - roll, 1.085 - roll], [-0.122 - roll, 1.085 - roll], [-0.122 - roll, hw - roll], [-wing + roll, hw - roll]];      // back edge, cut-out for the jack leg, end
  const g = softEdges(extrudeProfile([...side.map(([x, z]) => [x, -z]), [-depth + roll, zE0], [-depth + roll, zE1], ...side.slice().reverse()], th, { bevel: roll, bevelSegments: 5 }));
  g.rotateX(Math.PI / 2);
  const plat = new THREE.Mesh(g, white);
  plat.position.set(xW, yT - th / 2, 0); plat.castShadow = plat.receiveShadow = true; root.add(plat);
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
    const txt = labelPlane(0.52, 0.05, (c, W, H) => { c.fillStyle = '#161616'; c.font = `600 ${H * 0.62}px Arial, Helvetica, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s > 0 ? 'www.northern-lite.com' : '6 Year Structural Warranty', W / 2, H / 2); }, { pxPerM: 1500 });
    const p = a.clone().lerp(b, 0.54).addScaledVector(n, -0.0006);
    txt.position.set(xW + p.x, yT - th / 2, p.y);
    txt.rotation.y = Math.atan2(-n.x, -n.y); root.add(txt);
  }
  // underside: box beam across the back with a cap at each end (1370, 2824, 5683), two gussets out to the sides (5911)
  const beamIn = 0.121, beamOut = 0.240, beamY = 0.129;
  const beam = rbox(beamOut - beamIn, beamY - th + 0.004, 2 * hw + 0.004, white, { r: 0.007 }); beam.position.set(xW - (beamIn + beamOut) / 2, yT - (beamY + th - 0.004) / 2, 0); root.add(beam);
  for (const s of [-1, 1]) { const cap = rbox(beamOut - beamIn + 0.012, beamY + 0.0035, 0.0055, white, { r: 0.0026, seg: 3 }); cap.position.set(xW - (beamIn + beamOut) / 2, yT + 0.0025 - (beamY + 0.0035) / 2, s * (hw + 0.0016)); root.add(cap); }
  for (const z of [-0.76, 0.90]) { const gs = plate([[beamOut - 0.004, 0], [0.40, 0], [beamOut - 0.004, -0.070]], 0.006, white); gs.position.set(xW, yT - th + 0.002, z); root.add(gs); }

  // ---------- removable 3rd step (3057, 5813): a white powder-coated stand (tread, slanted side plates with a rounded window, feet) with
  // one flat plate welded to its back: an upside-down U with rounded corners whose rail ends 2 cm BELOW the door frame. It hangs
  // behind two small catches that stay on the wall; a rubber bumper sits at each end of the tread ----------
  const stepW = 0.617, stepD = 0.265, TT = 0.207, stepH = TT - 0.017, railTop = 0.353;      // heights above the deck: tread top, rail top (door frame starts at 0.373)
  const stool = markDynamic(new THREE.Group()); stool.name = 'removableStep';
  root.add(stool);
  const stoolParts = [], put = (m, x, y, z, name) => { m.position.set(x, y, z); m.name = name; m.castShadow = m.receiveShadow = true; stool.add(m); stoolParts.push(m); return m; };
  const HW = stepW / 2, back = stepD / 2, front = -stepD / 2, slant = 0.29 * stepD;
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
  const onBumperPos = new THREE.Vector3(xW - 0.034 - stepD / 2, yT + 0.001, zc), groundPos = new THREE.Vector3(xW - B.depth - 0.75, 0.008, zc + 0.95);
  { // the two catches stay on the camper (user): each a plate standing off the wall on a spacer, the step's rail drops in behind it and a thumbscrew holds it (3057)
    const catches = new THREE.Group(); catches.name = 'stepCatches'; catches.userData.static = true; catches.position.set(onBumperPos.x, onBumperPos.y, zc); root.add(catches);
    const hold = (m, x, y, z, name) => { m.position.set(x, y, z); m.name = name; m.castShadow = m.receiveShadow = true; catches.add(m); return m; };
    const px = back - 0.0130, wall = xW - onBumperPos.x + 0.004, y1 = railTop - 0.0075, y0 = railTop - 0.0555, seat = railTop - 0.0412;      // plate centre plane, wall, plate top and bottom, underside of the rail
    for (const s of [-1, 1]) {
      const z = s * (HW - 0.082);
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
  app.devices['step.removable'] = { onBumper: () => stepAct.target > 0.5 };
  registerInteractable(stoolParts, {
    id: 'bumper.step', label: 'Removable 3rd step', group: 'Entry',
    action: () => stepAct.toggle(), state: () => (stepAct.target > 0.5 ? 'Installed on deck' : 'Removed (on the ground)'),
    verb: () => (stepAct.target > 0.5 ? 'Remove' : 'Install'),
    enabled: () => (stepAct.target < 0.5 && app.devices.underStairs?.blocking?.() ? 'Slide the tray in and close the under-stairs hatch first' : hangAct.value < 1 || hangAct.target < 0.5 ? 'Fold the rear deck steps down first' : true),   // folded, they lie on top of it (8489)
  });

  // ---------- folding steps (rear-steps.js): one rigid staircase that turns over onto the deck, above the removable step ----------
  const steps = buildRearSteps(root, { edge: [xW - depth, yT, zc], beamX: xW - beamOut + 0.004 });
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
  const add = (a, b, enabled) => app.addCollider(new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b)), { object: app.root, walkable: true, solid: false, enabled, name: 'step' });
  const wx = xW - B.depth;                                               // walking edges: a touch outside the visible deck
  add([xW - 0.42, yT - 0.078, -B.halfWidth], [xW, yT, B.halfWidth]);
  add([wx, yT - 0.078, zc - 0.48], [xW, yT, zc + 0.48]);
  add([onBumperPos.x - stepD / 2, yT, zc - stepW / 2], [xW, yT + stepH + 0.02, zc + stepW / 2], () => stepAct.value > 0.95);
  add([groundPos.x - stepD / 2, 0, groundPos.z - stepW / 2], [groundPos.x + stepD / 2, stepH + 0.03, groundPos.z + stepW / 2], () => stepAct.value < 0.05);
  const T1 = -0.285, T2 = -0.56, x0 = wx - 0.585 - 0.16, zA = zc - 0.28, zB = zc + 0.28, deployed = () => hangAct.value > 0.95;
  add([x0, yT + T2 - 0.03, zA], [xW, yT + T2, zB], deployed);
  add([x0 + 0.2, yT + T1 - 0.03, zA], [xW, yT + T1, zB], deployed);
  add([x0 + 0.42, yT - 0.03, zA], [xW, yT, zB], deployed);
  add([x0 + 0.85, yT + stepH - 0.01, zA], [xW, yT + stepH + 0.02, zB], () => deployed() && stepAct.value > 0.95);
  for (const f of steps.folded) app.addCollider(new THREE.Box3(new THREE.Vector3(xW - depth + f.from, yT, zc - steps.halfWidth), new THREE.Vector3(xW, yT + f.y, zc + steps.halfWidth)), { object: app.root, walkable: true, solid: false, enabled: () => hangAct.value < 0.05, name: 'stepFolded' });   // folded, their undersides are the steps

  // ---------- ladder: hooped rails, rungs clamped in black sleeves, bolted standoffs ----------
  const xw = xW - rearOut(-1);
  const lad = new THREE.Group(); lad.name = 'ladder'; root.add(lad);
  const rails = [-0.965, -0.65], xr0 = xw - 0.125, yHoop = 3.165;
  const railG = mat('powderWhite'), rubber = mat('rubberBlack');
  for (const z of rails) {
    const pts = [[xr0, yT + 0.004, z], [xr0, 1.8, z], [xr0, yHoop - 0.1, z]];
    for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push([xr0 + 0.07 * (1 - Math.cos(a)), yHoop - 0.07 + 0.07 * Math.sin(a), z]); }
    pts.push([xw - 0.004, yHoop, z]);
    lad.add(tube(pts, 0.0175, railG, { segments: 90, radial: 14, tension: 0.2 }));
    const base = rbox(0.05, 0.008, 0.05, white, { r: 0.002 }); base.position.set(xr0, yT + 0.006, z); lad.add(base);
    for (const yy of [1.665, 2.352, yHoop]) {
      if (yy !== yHoop) lad.add(cylinderBetween([xr0, yy, z], [xw - 0.004, yy, z], 0.0155, white));
      const ft = rbox(0.006, 0.062, 0.062, white, { r: 0.002 }); ft.position.set(xw - 0.005, yy, z); lad.add(ft);
      for (const [dy, dz] of [[0.022, 0.022], [-0.022, 0.022], [0.022, -0.022], [-0.022, -0.022]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 8), steel); s.rotation.z = Math.PI / 2; s.position.set(xw - 0.0095, yy + dy, z + dz); lad.add(s); }
    }
  }
  for (let i = 0; i < 6; i++) {
    const yy = 1.18 + i * 0.34;
    const rung = cylinderBetween([xr0 - 0.002, yy, rails[0]], [xr0 - 0.002, yy, rails[1]], 0.0125, white, { radialSegments: 14 }); lad.add(rung);
    for (const [z, d] of [[rails[0], 1], [rails[1], -1]]) {
      const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.024, 18), rubber); cl.position.set(xr0, yy, z); lad.add(cl);
      const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.035, 14), rubber); sl.rotation.x = Math.PI / 2; sl.position.set(xr0 - 0.002, yy, z + d * 0.032); lad.add(sl);
    }
  }

  // ---------- grab handle (black): chamfered bow with a foam grip, pivots on two brackets beside the
  // door frame; out = 0.33 m proud of the wall, folded = flat across the first third of the door ----------
  const gz = D.frameZ[0] - 0.036, gx = 0.07, yb = 1.385, yt = 2.075, reach = 0.33 - gx, cham = 0.13;
  const grab = markDynamic(new THREE.Group()); grab.position.set(xW - gx, 0, gz); root.add(grab);
  const blk = mat('plasticBlack'), corner = [[0, yb], [-reach + cham, yb], [-reach, yb + cham], [-reach, yt - cham], [-reach + cham, yt], [0, yt]];
  const path = new THREE.CurvePath(), P3 = ([x, y]) => new THREE.Vector3(x, y, 0), rr = 0.03;
  let prev = P3(corner[0]);
  for (let i = 1; i < corner.length - 1; i++) {
    const c = P3(corner[i]), a = c.clone().add(P3(corner[i - 1]).sub(c).setLength(rr)), b = c.clone().add(P3(corner[i + 1]).sub(c).setLength(rr));
    path.add(new THREE.LineCurve3(prev, a)); path.add(new THREE.QuadraticBezierCurve3(a, c, b)); prev = b;
  }
  path.add(new THREE.LineCurve3(prev, P3(corner[corner.length - 1])));
  const gh = new THREE.Mesh(new THREE.TubeGeometry(path, 110, 0.0135, 12, false), blk); gh.castShadow = true; grab.add(gh);
  const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, yt - yb - 2 * cham - 0.05, 18), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.95 })); foam.position.set(-reach, (yb + yt) / 2, 0); foam.castShadow = true; grab.add(foam);
  for (const yy of [yb, yt]) {
    const m = rbox(gx - 0.004, 0.055, 0.026, blk, { r: 0.004 }); m.position.set(xW - gx / 2 + 0.002, yy, gz); root.add(m);
    const pl = rbox(0.008, 0.075, 0.05, blk, { r: 0.002 }); pl.position.set(xW - 0.006, yy, gz); root.add(pl);
    const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.062, 16), blk); kn.position.set(xW - gx, yy, gz); root.add(kn);
  }
  grabAct = new Actuator({ duration: 0.7, ease: ease.inOut, value: 1, apply: (t) => { grab.rotation.y = (1 - t) * Math.PI / 2; }, onArrive: () => playSfx('click', grab, { zone: 'outside' }) });
  app.devices['rear.grabHandle'] = { folded: () => grabAct.target < 0.5, unfold: () => grabAct.open(), fold: () => grabAct.close() };
  registerInteractable([gh, foam], {
    id: 'rear.grabHandle', label: 'Entry grab handle', group: 'Entry',
    action: () => grabAct.toggle(), state: () => (grabAct.target > 0.5 ? 'Out' : 'Folded flat over door edge'), verb: () => (grabAct.target > 0.5 ? 'Fold flat' : 'Swing out'),
    enabled: () => (grabAct.target < 0.5 || !app.devices['door.entry']?.isOpen?.() ? true : 'Close the entry door first'),
  });

  // ---------- backup camera (left of the door top) + trailer-plug holder under the driver tail light ----------
  const cam = new THREE.Group();
  const base = rbox(0.03, 0.05, 0.09, blk, { r: 0.012 }); base.position.x = -0.012; cam.add(base);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 12), blk); hood.scale.set(0.045, 0.03, 0.075); hood.position.set(-0.04, -0.004, 0); cam.add(hood);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 18), mat('glassBlack')); lens.rotation.z = Math.PI / 2; lens.position.set(-0.084, -0.012, 0); cam.add(lens);
  cam.add(tube([[-0.01, 0.02, 0.0], [-0.012, 0.05, -0.02], [-0.004, 0.06, -0.06]], 0.0035, blk, { segments: 14, radial: 6 }));
  cam.position.set(xW - 0.002, 3.175, D.frameZ[0] - 0.09); root.add(cam);
  const ph = rbox(0.012, 0.03, 0.17, mat('plasticGrey'), { r: 0.004 }); ph.position.set(xw - 0.006, 1.085, -0.83); root.add(ph);
  const plug = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.045, 6, 14), blk); plug.rotation.x = Math.PI / 2; plug.position.set(xw - 0.032, 1.115, -0.835); root.add(plug);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { stepAct, hangAct };
}
