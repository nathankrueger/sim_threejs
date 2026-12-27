// Rear entry door (opens outward, hinged on the passenger edge) with upper +
// lower windows, one chrome paddle latch (key locks built in), and the full screen door (black
// aluminum, crossbars, kick panel, slide-open access panel). Door and screen
// operate independently or latched together.
import * as THREE from 'three';
import { trick, GAUZE } from '../../core/tricks.js';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { mergeGeometries } from '../../core/geomfast.js';
import { roundedRectShape, frameGeometry, rbox } from '../../core/geom.js';
import { PleatShade } from './pleat-shade.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { addCut, cornersInRig } from './util.js';
import { flatDecal, carbonMat } from './decals.js';
import { geese, rearSwooshDoor } from './decal-paths.js';
import { markDynamic } from './merge.js';
import { outerLatch, innerLatch, screenLatch, latchCurve } from './doorlatch.js';
import { pebbleMat } from './hatch-light.js';
import { ringSweep } from './hatch-parts.js';

const C = CAMPER;

/** Door slab with rounded top corners (local: x = width, y = height, faces +Z). */
function slabGeo(w, h, t, rTop = 0.1, holes = []) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - rTop); s.quadraticCurveTo(w / 2, h, w / 2 - rTop, h);
  s.lineTo(-w / 2 + rTop, h); s.quadraticCurveTo(-w / 2, h, -w / 2, h - rTop); s.closePath();
  for (const hl of holes) s.holes.push(hl);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -t / 2);
  return g;
}

export function buildDoor(app, group) {
  const D = OPENINGS.entryDoor;
  const z0 = D.z[0], z1 = D.z[1];
  const w = z1 - z0, h = D.y[1] - D.y[0];
  const y0 = D.y[0];
  const xW = C.rearWallX;
  // hole in rear wall (outer + inner skins)
  addCut('door', [xW + 0.02, y0 + h / 2 + 0.002, (z0 + z1) / 2], [0.07, h / 2 + 0.006, w / 2 + 0.008], 0.104, 0);          // its edge lies behind the frame outside and inside the liner: nothing white in the opening, and no slit
  addCut('doorFoot', [xW + 0.02, y0 + 0.147, (z0 + z1) / 2], [0.07, 0.151, w / 2 + 0.008], 0.003, 0);          // only the top corners are round; at the sill the opening is square (5603, 5813)

  // Door root in rear-wall frame: local +X = world +Z, +Z = outward (-X world)
  const root = new THREE.Group();
  root.position.set(xW, y0, (z0 + z1) / 2);
  root.rotation.y = -Math.PI / 2;
  root.name = 'entryDoor';
  group.add(root);

  const black = mat('plasticBlack');
  const matt = new THREE.MeshStandardMaterial({ color: 0x131314, roughness: 0.82 });      // what faces the cabin: no sheen from the lamp right above it (3092, 3093)
  // --- frame (black aluminum, rounded top) ---
  const fw = D.frameZ[1] - D.frameZ[0], fh = D.frameTopY - y0;
  const frameOuter = new THREE.Shape();
  { const r = 0.16, W2 = fw / 2; frameOuter.moveTo(-W2, -0.045); frameOuter.lineTo(W2, -0.045); frameOuter.lineTo(W2, fh - r); frameOuter.quadraticCurveTo(W2, fh, W2 - r, fh); frameOuter.lineTo(-W2 + r, fh); frameOuter.quadraticCurveTo(-W2, fh, -W2, fh - r); frameOuter.closePath(); }
  const inner = new THREE.Path();
  { const r = 0.1, W2 = w / 2 + 0.004, H = h + 0.004; inner.moveTo(-W2, 0); inner.lineTo(-W2, H - r); inner.quadraticCurveTo(-W2, H, -W2 + r, H); inner.lineTo(W2 - r, H); inner.quadraticCurveTo(W2, H, W2, H - r); inner.lineTo(W2, 0); inner.closePath(); }
  frameOuter.holes.push(inner);
  const frameGeo = new THREE.ExtrudeGeometry(frameOuter, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
  const frame = new THREE.Mesh(frameGeo, black);
  frame.position.set(-(D.frameZ[0] + D.frameZ[1]) / 2 + (z0 + z1) / 2, 0, 0.0); frame.name = 'entryDoorFrame';
  frame.castShadow = true;
  root.add(frame);
  { // second, higher rib along the middle of the frame profile (5813)
    const rs = new THREE.Shape(), a = 0.009, r = 0.152, W2 = fw / 2 - a, top = fh - a; rs.moveTo(-W2, -0.043); rs.lineTo(W2, -0.043); rs.lineTo(W2, top - r); rs.quadraticCurveTo(W2, top, W2 - r, top); rs.lineTo(-W2 + r, top); rs.quadraticCurveTo(-W2, top, -W2, top - r); rs.closePath();
    const q = 0.021, ri = 0.134, X = W2 - q, Y = top - q, ip = new THREE.Path(); ip.moveTo(-X, -0.006); ip.lineTo(-X, Y - ri); ip.quadraticCurveTo(-X, Y, -X + ri, Y); ip.lineTo(X - ri, Y); ip.quadraticCurveTo(X, Y, X, Y - ri); ip.lineTo(X, -0.006); ip.closePath(); rs.holes.push(ip);
    const rib = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelOffset: -0.003, bevelSegments: 3, curveSegments: 14 }), black);
    rib.position.set(frame.position.x, 0, 0.0215); rib.castShadow = rib.receiveShadow = true; rib.name = 'entryDoorFrameRib'; root.add(rib); }
  { // liner through the wall and the flange round it inside, both following the arch (3092, 3093): no straight boxes round a rounded opening
    const arch = (P, W2, H, r, y0 = 0) => { P.moveTo(-W2, y0); P.lineTo(-W2, H - r); P.quadraticCurveTo(-W2, H, -W2 + r, H); P.lineTo(W2 - r, H); P.quadraticCurveTo(W2, H, W2, H - r); P.lineTo(W2, y0); return P; };
    const band = (o, i, d, bv, z) => { const sh = new THREE.Shape(); arch(sh, ...o); sh.lineTo(i[0], 0); const back = arch(new THREE.Path(), ...i).getPoints(20).reverse(); for (const q of back) sh.lineTo(q.x, q.y); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * bv, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 3, curveSegments: 20 }); const m = new THREE.Mesh(g, matt); m.position.z = z + bv; m.castShadow = m.receiveShadow = true; root.add(m); return m; };
    const W2 = w / 2 + 0.0005, H = h + 0.0005, zi = -(C.interior.xRear - xW);                         // zi: the wall's inside face
    band([W2 + 0.012, H + 0.012, 0.111], [W2, H, 0.100], C.wallThickness + 0.018, 0, zi - 0.006).name = 'entryDoorLiner';
    band([W2 + 0.018, H + 0.018, 0.116], [W2 + 0.001, H + 0.001, 0.101], 0.011, 0.003, zi - 0.0095).name = 'entryDoorFlange';
    band([W2 + 0.0125, H + 0.0125, 0.111], [W2 + 0.0065, H + 0.0065, 0.106], 0.006, 0.0020, zi - 0.0130).name = 'entryDoorFlangeRib';
    band([W2 + 0.006, H + 0.006, 0.106], [W2 - 0.0035, H - 0.0035, 0.0975], 0.009, 0.002, -0.0535).name = 'entryDoorSealStrip'; }   // the door closes against it: no daylight past the door's edge
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.02, C.wallThickness + 0.06), black);
  sill.position.set(0, -0.01, -C.wallThickness / 2 + 0.01); root.add(sill);
  { const t = rbox(w - 0.004, 0.0030, 0.0560, mat('trimAluminum'), { r: 0.0012, seg: 1 }); t.position.set(0, 0.0006, -0.0310); t.name = 'entryThreshold'; root.add(t); }      // bright aluminium threshold (5603)

  // --- main door (hinge on passenger edge = local +X side) ---
  const hingeX = w / 2 + 0.028, hingeZ = 0.0290;      // the hinge runs along the outside of the door's own frame, not along the panel's edge (5813)
  const doorPivot = new THREE.Group();
  doorPivot.name = 'entryDoorPivot';
  doorPivot.position.set(hingeX, 0, hingeZ);
  root.add(doorPivot);
  const door = new THREE.Group();
  door.position.set(-hingeX, 0, 0.012 - hingeZ);
  doorPivot.add(door);
  const dt = 0.045;
  // two identical windows, 0.40 × 0.63 m over their black frames, with a 0.24 m band between them (8489, 5813)
  const WF = { w: 0.404, h: 0.632 }, winUp = { w: 0.336, h: 0.564, cy: 1.279 }, winLo = { w: 0.336, h: 0.564, cy: 0.410 };
  const holes = [winUp, winLo].map((wd) => roundedRectShape(WF.w - 0.03, WF.h - 0.03, 0.045, { path: true, cx: 0, cy: wd.cy }));
  const slab = new THREE.Mesh(slabGeo(w - 0.016, h - 0.016, dt, 0.09, holes), mat('gelcoat'));
  slab.position.set(0, 0.008, -dt / 2 + 0.004);
  slab.castShadow = slab.receiveShadow = true;
  door.add(slab);
  cornersInRig(slab, group);
  // the door's own black aluminium frame: wraps the panel's edge and laps 27 mm over the wall frame all round (5813; user)
  const leaf = (() => {
    const arch = (P, W2, y0, H, r) => { P.moveTo(-W2, y0); P.lineTo(W2, y0); P.lineTo(W2, H - r); P.quadraticCurveTo(W2, H, W2 - r, H); P.lineTo(-W2 + r, H); P.quadraticCurveTo(-W2, H, -W2, H - r); P.closePath(); return P; };
    const ringG = (o, i, d, bv, z) => { const sh = arch(new THREE.Shape(), ...o); sh.holes.push(arch(new THREE.Path(), ...i)); const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 3, curveSegments: 20 }); g.translate(0, 0, z + bv); return g; };
    const W2 = w / 2, g = mergeGeometries([
      ringG([W2 - 0.0004, 0.0012, h - 0.0004, 0.098], [W2 - 0.0052, 0.0060, h - 0.0052, 0.093], 0.060, 0.0008, -0.0470),            // edge
      ringG([W2 + 0.0260, 0.0012, h + 0.0260, 0.122], [W2 - 0.0046, 0.0066, h - 0.0046, 0.093], 0.0075, 0.0022, 0.0114),            // flange
      ringG([W2 + 0.0200, 0.0070, h + 0.0200, 0.116], [W2 + 0.0070, 0.0100, h + 0.0070, 0.104], 0.0030, 0.0012, 0.0180),            // raised bead on it
    ]);
    const m = new THREE.Mesh(g, black); m.name = 'entryDoorLeafFrame'; m.castShadow = m.receiveShadow = true; door.add(m);
    m.userData.sealGeo = ringG([W2 - 0.010, 0.012, h - 0.010, 0.088], [W2 - 0.022, 0.024, h - 0.022, 0.076], 0.012, 0.002, -dt - 0.008); return m;
  })();
  // window frames + dark glass
  const glassMat = new THREE.MeshPhysicalMaterial({ name: 'doorGlass', color: 0x0c0e10, roughness: 0.05, transparent: true, opacity: 0.92, clearcoat: 1, envMapIntensity: 1.4, depthWrite: false });
  const winMeshes = [];
  for (const wd of [winUp, winLo]) {
    const ringS = roundedRectShape(WF.w - 0.008, WF.h - 0.008, 0.052); ringS.holes.push(roundedRectShape(wd.w + 0.008, wd.h + 0.008, 0.034, { path: true }));
    const fg = new THREE.ExtrudeGeometry(ringS, { depth: 0.0465, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 4, curveSegments: 14 }); fg.translate(0, 0, -0.0370);
    const fr = new THREE.Mesh(fg, matt);
    fr.position.set(0, wd.cy, 0); fr.castShadow = true; door.add(fr);
    const gl = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(wd.w + 0.006, wd.h + 0.006, 0.033)), glassMat);
    gl.position.set(0, wd.cy, 0.0095); door.add(gl);      // the pane lies almost level with its rubber (3057, 3059)
    winMeshes.push(fr, gl);
  }
  // etched flying geese on the upper glass, swoosh continuing across the slab (photo 5813, traced)
  const zMid = (z0 + z1) / 2, local = (z, y) => [z - zMid, y - y0];
  const goose = flatDecal(geese, new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), (z, y) => [z - 0.0665, y - 2.870 + 1.425]);
  goose.position.z = 0.0105; door.add(goose);
  const dsw = flatDecal(rearSwooshDoor, carbonMat(), local);     // carries on the stripe of the walls beside it
  dsw.position.z = 0.0092; door.add(dsw);
  // the latch: one chrome housing at the free (driver) edge, halfway between the windows (5813); plate, paddle
  // and red lock lever on the inside (3125–3127)
  const latch = outerLatch(); latch.g.position.set(-w / 2 + 0.0560, 0.881, 0.0084); door.add(latch.g);
  const inLatch = innerLatch(); inLatch.g.position.set(-w / 2 + 0.079, 0.900, -dt - 0.0008); inLatch.g.rotation.y = Math.PI; door.add(inLatch.g);
  // pleated cloth shades in black frames over both windows (3092, 3093, 3108); each slides up and down on its own (user)
  const blindMat = new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.80 }), shadeParts = [], shadeActs = [];
  // the shade frames end behind the screen door's cross rails: the upper one's foot behind the upper rail, the lower one's head behind the lower rail (3123, 3093)
  const SH = [{ h: 0.614, cy: 1.297 }, { h: 0.632, cy: 0.410 }];
  { // the door's inside: white skin with a fine leather grain; between the windows a smooth field framed by a low raised border (3123, 3126)
    const F = { w: 0.352, h: 0.150, cx: 0, cy: 0.885 }, sh = new THREE.Shape(), X = w / 2 - 0.012, H = h - 0.020, q = 0.078; sh.moveTo(-X, 0.020); sh.lineTo(X, 0.020); sh.lineTo(X, H - q); sh.quadraticCurveTo(X, H, X - q, H); sh.lineTo(-X + q, H); sh.quadraticCurveTo(-X, H, -X, H - q); sh.closePath();
    for (const wd of SH) sh.holes.push(roundedRectShape(WF.w - 0.03, wd.h - 0.03, 0.045, { path: true, cx: 0, cy: wd.cy })); sh.holes.push(roundedRectShape(F.w, F.h, 0.012, { path: true, cx: F.cx, cy: F.cy }));
    const g = new THREE.ShapeGeometry(sh, 10), uv = g.attributes.uv, N = g.attributes.normal, I = g.index; for (let k = 0; k < uv.count; k++) { uv.setXY(k, uv.getX(k) / 0.085, uv.getY(k) / 0.085); N.setXYZ(k, 0, 0, -1); } for (let k = 0; k < I.count; k += 3) { const t = I.getX(k + 1); I.setX(k + 1, I.getX(k + 2)); I.setX(k + 2, t); }
    const skin = new THREE.Mesh(g, pebbleMat()); skin.position.z = -dt - 0.0006; skin.receiveShadow = true; skin.name = 'entryDoorSkin'; door.add(skin);
    const rim = new THREE.Mesh(ringSweep(F.w - 0.012, F.h - 0.012, 0.010, [[-0.004, -0.0002], [-0.002, 0.0012], [0.004, 0.0014], [0.0062, 0.0004]], 5).rotateY(Math.PI), mat('gelcoat')); rim.position.set(F.cx, F.cy, -dt - 0.0004); rim.receiveShadow = true; door.add(rim); cornersInRig(rim, group); }
  [[SH[0], 'upper', 'Up'], [SH[1], 'lower', 'Lo']].forEach(([wd, nm, key]) => {
    const ow = WF.w - 0.124, oh = wd.h - 0.124, bf = new THREE.Mesh(ringSweep(ow, oh, 0.026, [[0.0620, -0.004], [0.0620, 0.0110], [0.0600, 0.0130], [0.0290, 0.0130], [0.0265, 0.0142], [0.0230, 0.0170], [0.0180, 0.0172], [0.0140, 0.0145], [0.0125, 0.0100], [0.0030, 0.0085], [0, 0.0070], [0, -0.004]].reverse(), 8).rotateY(Math.PI), blindMat); bf.position.set(0, wd.cy, -dt); bf.castShadow = bf.receiveShadow = true; bf.name = 'doorShadeFrame'; door.add(bf);      // flat rim, a rounded ridge 3 cm in, then the ledge the shade runs behind
    const back = new THREE.Mesh(frameGeometry(WF.w - 0.052, wd.h - 0.052, 0.048, 0.004, { r: 0.034, rIn: 0.020 }), blindMat); back.position.set(0, wd.cy, -dt + 0.0105); door.add(back);      // the shade runs in a channel: nothing bright past its edges
    const lw = WF.w - 0.112, lh = wd.h - 0.118, top = wd.cy + lh / 2, zs = -dt + 0.0015, sh = new PleatShade({ w: lw, h: lh - 0.012 });
    sh.mesh.name = 'doorShade' + key; sh.mesh.position.set(0, top, zs); sh.mesh.rotation.y = Math.PI; door.add(sh.mesh);
    const bead = new THREE.Shape(); bead.moveTo(-0.006, -0.0065); bead.lineTo(0.001, -0.0065); bead.quadraticCurveTo(0.006, -0.0065, 0.006, 0); bead.quadraticCurveTo(0.006, 0.0065, 0.001, 0.0065); bead.lineTo(-0.006, 0.0065); bead.closePath();      // bottom rail, rounded toward the cabin
    const rail = new THREE.Mesh(new THREE.ExtrudeGeometry(bead, { depth: lw, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -lw / 2).rotateY(Math.PI / 2), blindMat); rail.name = 'doorShadeRail' + key; rail.position.set(0, top, zs - 0.004); rail.castShadow = true; door.add(rail);
    const act = new Actuator({ duration: 1.1, ease: ease.inOut, value: 0, apply: (t) => { rail.position.y = top + sh.set(t) - 0.006; }, onStart: () => playSfx('whoosh', sh.mesh, { zone: 'camper', volume: 0.2 }), onArrive: () => playSfx('click', sh.mesh, { zone: 'camper', volume: 0.25 }) });
    markDynamic(sh.mesh, rail); shadeParts.push(sh.mesh, rail); shadeActs.push(act);
    registerInteractable([sh.mesh, rail, bf, back], { id: 'door.shade' + key, label: `Door shade (${nm} window)`, group: 'Entry', action: () => act.toggle(), state: () => (act.target > 0.5 ? 'Up (window open to view)' : 'Down'), verb: () => (act.target > 0.5 ? 'Pull down' : 'Push up') });
  });
  (app.daylight ||= {}).door = () => 1 - 0.95 * (1 - (shadeActs[0].value + shadeActs[1].value) / 2);          // share of the daylight that gets past the shades
  let locked = false;
  const lockAct = new Actuator({ duration: 0.25, ease: ease.inOut, apply: (t) => { inLatch.lock.rotation.z = -0.62 + t * 1.45; for (const p of latch.plugs) p.rotation.z = -t * Math.PI / 2; } });
  // both paddles swing out for a moment when the door is opened
  const pullAct = new Actuator({ duration: 0.22, ease: ease.inOut, apply: (t) => { latch.paddle.rotation.y = -t * 0.5; inLatch.paddle.rotation.y = t * 0.55; }, onArrive: (v) => { if (v === 1) pullAct.close(); } });
  // hinges: three, black, each of six separate barrels standing a little proud of the frame (3057, 5911)
  { const b = new THREE.LatheGeometry([[0, 0.01815], [0.0088, 0.01815], [0.0098, 0.01715], [0.0098, -0.01715], [0.0088, -0.01815], [0, -0.01815]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 16);
    for (const hy of [0.208, 0.822, 1.368]) for (let i = 0; i < 6; i++) { const hg = new THREE.Mesh(b, black); hg.position.set(hingeX, hy + (i - 2.5) * 0.0380, hingeZ); hg.castShadow = hg.receiveShadow = true; hg.name = 'entryDoorHinge'; root.add(hg); } }
  // rubber seal ring (inner)
  const seal = new THREE.Mesh(leaf.userData.sealGeo, mat('rubberBlack')); seal.name = 'entryDoorSeal'; door.add(seal);

  // --- screen door (inside the main door, same hinge side) ---
  // It swings on the main door's hinge axis, so at equal angles it rests
  // parallel to the door's inside face (latched together, or the screen
  // swung fully open against the open door) and only ever trails it.
  // Outward face 10 mm inboard of the blind cassettes / latch handle tip,
  // 19 mm from the slab; bottom 4 mm above the interior threshold trim.
  const SCR_Z = -0.071; // screen centre plane, rear-wall frame
  const screenPivot = new THREE.Group();
  screenPivot.name = 'screenDoorPivot';
  screenPivot.position.copy(doorPivot.position);
  root.add(screenPivot);
  const scr = new THREE.Group();
  scr.position.set(-hingeX, 0.022, SCR_Z - hingeZ);
  screenPivot.add(scr);
  // slim, as measured on 5603 and 3126: flange, gap and stile together show about 4 cm of black at the sides, 3 cm at the top; cross rails 26 mm
  const sw = w - 0.010, sh = h - 0.028, bar = 0.017, rb = 0.026, st = 0.026, foot = 0.030;      // foot: the frame ends 3 cm over the sill, a brush fills the rest
  const railU = 0.978, railL = 0.694, kickT = 0.216;   // cross rails and the kick panel's top (3123, 5603)
  const blackAlu = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.62, metalness: 0.0 }); // black powder-coat, no glints
  const addBar = (x, y, bw, bh, d = st) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, d), blackAlu); m.position.set(x, y, 0); m.castShadow = true; scr.add(m); return m; };
  // stiles run full height; rails are 3 mm shallower each face and end 3 mm
  // inside the stiles, so no two faces share a plane (no z-fighting)
  const railW = sw - 2 * bar + 0.006, railD = st - 0.006;
  const scrFrame = (() => { // stiles, top and bottom rail are one bent frame, its top corners round like the door's (3092, 3108, 5603)
    const X = sw / 2, o = new THREE.Shape(), i = new THREE.Path(), R = 0.093, r = 0.077;
    o.moveTo(-X, foot); o.lineTo(X, foot); o.lineTo(X, sh - R); o.quadraticCurveTo(X, sh, X - R, sh); o.lineTo(-X + R, sh); o.quadraticCurveTo(-X, sh, -X, sh - R); o.closePath();
    const x = X - bar, t = sh - bar; i.moveTo(-x, foot + bar); i.lineTo(-x, t - r); i.quadraticCurveTo(-x, t, -x + r, t); i.lineTo(x - r, t); i.quadraticCurveTo(x, t, x, t - r); i.lineTo(x, foot + bar); i.closePath(); o.holes.push(i);
    const g = new THREE.ExtrudeGeometry(o, { depth: st - 0.005, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0025, bevelOffset: -0.0025, bevelSegments: 3, curveSegments: 20 }); g.translate(0, 0, -st / 2 + 0.0025);
    const m = new THREE.Mesh(g, blackAlu); m.name = 'screenDoorFrame'; m.castShadow = m.receiveShadow = true; scr.add(m); return m;
  })();
  const addRail = (y) => { const m = rbox(railW, rb, railD, blackAlu, { r: 0.0022 }); m.position.set(0, y, 0); scr.add(m); return m; };
  const scrBars = [scrFrame, addRail(railU), addRail(railL)];
  for (const [y, o] of [[railL + rb / 2 + 0.0008, 1], [railU - rb / 2 - 0.0008, -1]]) for (const z of [-railD / 2 + 0.0012, -railD / 2 + 0.0118]) scrBars.push(addBar(0, y + o * 0.0004, railW - 0.004, 0.0030, 0.0016)), scrBars.at(-1).position.z = z;      // lips of the grooves the slider runs in
  // kick panel (5603): a smooth band along its top, three rounded rectangles pressed into it one inside the other, two fine lines at its foot, and a dense brush down to the sill
  const kickD = st - 0.012, kf = -kickD / 2;
  const kick = addBar(0, (foot + 0.003 + kickT) / 2, railW, kickT - foot - 0.003, kickD); kick.name = 'screenKick';
  for (const [a, b, q] of [[0.465, 0.0980, 0.018], [0.409, 0.0730, 0.015], [0.356, 0.0480, 0.012]]) { const m = new THREE.Mesh(ringSweep(a, b, q, [[-0.0028, -0.0002], [-0.0016, 0.0013], [0, 0.0018], [0.0016, 0.0013], [0.0028, -0.0002]], 6).rotateY(Math.PI), blackAlu); m.position.set(0, 0.1250, kf); m.receiveShadow = true; scr.add(m); }
  { const b = addBar(0, kickT - 0.0150, railW, 0.0300, 0.0030); b.position.z = kf; for (const y of [0.0560, 0.0650]) addBar(0, y, railW, 0.0012, 0.0016).position.z = kf; }
  { const N = 360, pos = [], idx = [], rnd = (i) => { const q = Math.sin(i * 91.7) * 43758.5453; return q - Math.floor(q); }, X = sw / 2 - 0.002; for (let k = 0; k < N; k++) { const x0 = -X + 2 * X * k / N, x1 = -X + 2 * X * (k + 1) / N, d = rnd(k + 0.5) * 0.006 - 0.003, y = -0.0145 + 0.0065 * rnd(k) + 0.004 * rnd(Math.floor(k / 6) + 500), a = pos.length / 3, z = (rnd(k + 900) - 0.5) * 0.004; pos.push(x0 - 0.0010, foot + 0.004, z, x1 + 0.0010, foot + 0.004, z, x0 - 0.0008 + d, -0.0010, z, x1 + 0.0008 + d, -0.0010, z, (x0 + x1) / 2 + d * 1.5, y, z); idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a + 2, a + 4, a + 3); }      // tufts: closed at the top, each running out in a point
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 1, side: THREE.DoubleSide })); m.name = 'screenBrush'; m.castShadow = true; scr.add(m);
    const core = addBar(0, (foot + 0.004 - 0.0115) / 2, sw - 0.004, foot + 0.0155, 0.0022); core.position.z = 0.0036; core.name = 'screenBrushCore'; }      // the pile is dense: light comes under it, not through it (3122, 3123). Through single tufts the white door behind showed as a row of dashes
  // screen mesh panels
  // grey fibreglass gauze, square mesh of 1.2 mm, threads a quarter of that (3123, 3126). Holes are really open: the threads catch the light and lay a grey haze over
  // what is black behind them. In the smaller copies for a distance the weave fades into its even average, so that it never shimmers
  const TILE = 8 * 0.0012, gauze = (n) => { const px = n / 8, fade = [1, 0.35][Math.round(Math.log2(64 / n))] ?? 0, d = new Uint8Array(n * n * 4), lit = (i) => { let s = 0; for (let k = 0; k < 8; k++) { const q = ((i + (k + 0.5) / 8) / px) % 1; s += THREE.MathUtils.smoothstep(0.155 - Math.abs(q - 0.5), 0, 0.06) / 8; } return px < 1 ? 0.25 : s; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = 1 - (1 - lit(x)) * (1 - lit(y)); d.set([255, 255, 255, 255 * (0.4375 + (a - 0.4375) * fade)], (y * n + x) * 4); } return { data: d, width: n, height: n }; };
  const gridT = new THREE.DataTexture(gauze(64).data, 64, 64); gridT.mipmaps = [64, 32, 16, 8, 4, 2, 1].map(gauze); gridT.generateMipmaps = false; gridT.minFilter = THREE.LinearMipmapLinearFilter; gridT.magFilter = THREE.LinearFilter; gridT.anisotropy = 8; gridT.colorSpace = THREE.SRGBColorSpace; gridT.wrapS = gridT.wrapT = THREE.RepeatWrapping; gridT.needsUpdate = true;
  const mesh = new THREE.MeshStandardMaterial({ name: 'gauze', color: 0x484846, map: gridT, roughness: 1, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  // threads are round: one sees the side of them that faces the eye. Looking up at the top of the door that is their shaded underside, however close the lamp above it is (3123, 3108)
  trick(mesh, GAUZE);
  const panel = (x, y, pw, ph) => { const pg = new THREE.PlaneGeometry(pw, ph), uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * pw / TILE, uv.getY(i) * ph / TILE); const m = new THREE.Mesh(pg, mesh); m.position.set(x, y, 0); m.renderOrder = 3; scr.add(m); return m; };
  // middle band (photos 5603 / 3123): latch side (driver, local -X) is the
  // slide panel's opening; the hinge-side half is screened (3123). The panel rides
  // in a track on the inside face and slides over the screened part.
  const divX = 0; // opening / screen divider
  const bandY = (railL + railU) / 2, bandH = railU - railL - rb;
  const meshes = [
    (() => { const m = panel(0, (railU + sh) / 2, sw - 2 * bar, sh - railU - bar), W = sw / 2 - bar + 0.003, y0 = -(sh - railU - bar) / 2, y1 = (sh - railU) / 2 - bar + 0.003, r = 0.079, q = new THREE.Shape(); q.moveTo(-W, y0); q.lineTo(W, y0); q.lineTo(W, y1 - r); q.quadraticCurveTo(W, y1, W - r, y1); q.lineTo(-W + r, y1); q.quadraticCurveTo(-W, y1, -W, y1 - r); q.closePath();      // round at the top like the frame: its square corners stuck out as little ears (user)
      const g = new THREE.ShapeGeometry(q, 16), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / TILE, P.getY(i) / TILE); m.geometry = g; return m; })(),
    panel(0, (kickT + railL - rb / 2) / 2, sw - 2 * bar, railL - kickT - rb / 2),
  ];
  // black plastic beside the slide panel, toward the hinges (user; 3124 and 5603 show screen there)
  const fixed = rbox(sw / 2 - bar - divX + 0.006, bandH + 0.006, 0.004, new THREE.MeshStandardMaterial({ name: 'screenPlastic', color: 0x26282a, roughness: 0.6 }), { r: 0.001 });
  fixed.name = 'screenFixedPanel'; fixed.position.set((divX + sw / 2 - bar) / 2, bandY, 0.0050); fixed.castShadow = fixed.receiveShadow = true; scr.add(fixed); scrBars.push(fixed);
  for (const m of meshes) m.userData.noPick = true;        // you see through the screen, so the cursor goes through it too: shades, latch, outside
  const divider = addBar(divX, bandY, 0.016, bandH + 0.006, 0.0058); divider.position.z = 0.0052;      // behind the slider's groove
  scrBars.push(divider);
  const slideTrackW = divX - (-sw / 2 + bar) + 0.012;
  // flat panel whose lower latch-side corner is cut to the latch's own outline, 1 mm of air (3123, 3124; user: it must fit the surround)
  const SX = slideTrackW / 2, SY = (bandH + 0.004) / 2, lx = -SX + 0.002, ly = -bandH / 2 - 0.002, bite = latchCurve(0.0010).map(([a, b]) => [lx + a, ly + b]);
  const slideShape = new THREE.Shape(); { const e = bite[bite.length - 1]; slideShape.moveTo(e[0], -SY); slideShape.lineTo(SX, -SY); slideShape.lineTo(SX, SY); slideShape.lineTo(-SX, SY); slideShape.lineTo(-SX, bite[0][1]); for (const q of bite) slideShape.lineTo(q[0], Math.max(-SY, q[1])); slideShape.closePath(); }
  // the grip near the hinge-side edge (3123, 3124; owner, 781): no handle but a narrow hollow pressed into the plastic, 9 cm long and bent like a bracket; from outside it stands out as a bump to take hold of
  const GRIP = { x: slideTrackW / 2 - 0.045, y: 0.012, L: 0.047, sag: 0.0105 }, gripAt = (q, half, t) => { const y = q * GRIP.L, n = Math.hypot(1, 2 * GRIP.sag * q / GRIP.L); return [GRIP.x + GRIP.sag * (1 - q * q) - GRIP.sag * 0.5 + half * t / n, GRIP.y + y + half * t * 2 * GRIP.sag * q / GRIP.L / n]; };
  const gripBowl = (half, deep, z0) => { const NS = 44, NT = 14, pos = [], idx = []; for (let i = 0; i <= NS; i++) { const q = Math.sin((i / NS - 0.5) * Math.PI), end = Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(q) - 0.90) / 0.10) ** 2)); for (let j = 0; j <= NT; j++) { const t = Math.sin((j / NT - 0.5) * Math.PI); pos.push(...gripAt(q, half, t), z0 + deep * end * (1 - t * t) ** 0.62); } }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const a = i * (NT + 1) + j, b = a + NT + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  { const ring = []; for (let i = 0; i <= 30; i++) ring.push(gripAt(-1 + i / 15, 0.0046, 1)); for (let i = 30; i >= 0; i--) ring.push(gripAt(-1 + i / 15, 0.0046, -1)); slideShape.holes.push(new THREE.Path(ring.map(([x, y]) => new THREE.Vector2(x, y)))); }
  const slideG = new THREE.ExtrudeGeometry(slideShape, { depth: 0.008, bevelEnabled: false, curveSegments: 12 }); slideG.translate(0, 0, -0.004);
  const slide = new THREE.Mesh(slideG, new THREE.MeshStandardMaterial({ color: 0x26282a, roughness: 0.6, metalness: 0.0 }));
  const slideClosedX = -sw / 2 + bar + slideTrackW / 2 - 0.004;
  slide.position.set(slideClosedX, bandY, -railD / 2 + 0.0075); slide.castShadow = true;
  scr.add(slide);
  const grips = [[0.0048, 0.0085, -0.0040, 'screenGripHollow'], [0.0082, 0.0070, 0.0038, 'screenGripBump']].map(([half, deep, z0, name]) => { const m = new THREE.Mesh(gripBowl(half, deep, z0), slide.material.clone()); m.material.side = THREE.DoubleSide; m.name = name; m.castShadow = m.receiveShadow = true; slide.add(m); return m; });
  // pressed ridge (3124, 3123): straight down beside the stile, a tight corner, level toward the hinge side, then round the cut-out, ending just above the rail
  const RO = 0.0105, RR = 0.0032, rc = 0.007, rx = lx + 0.0085, arc = latchCurve(RO, 40).slice(1), ry = ly + arc[0][1];
  const ridge = [[rx, SY * 0.46], [rx, ry + rc]];
  for (let k = 1; k <= 6; k++) { const t = (k / 6) * Math.PI / 2; ridge.push([rx + rc * (1 - Math.cos(t)), ry + rc * (1 - Math.sin(t))]); }
  for (const [a, b] of arc) if (a > 0.0085 + rc + 0.003 && b > RR + 0.004) ridge.push([lx + a, ly + b]);
  const rp = new THREE.CurvePath(); for (let k = 1; k < ridge.length; k++) rp.add(new THREE.LineCurve3(new THREE.Vector3(...ridge[k - 1], 0), new THREE.Vector3(...ridge[k], 0)));
  const slideRib = new THREE.Mesh(new THREE.TubeGeometry(rp, 180, RR, 12).scale(1, 1, 0.75), slide.material); slideRib.position.z = -0.0042; slideRib.castShadow = slideRib.receiveShadow = true; slide.add(slideRib);
  for (const q of [ridge[0], ridge[ridge.length - 1]]) { const e = new THREE.Mesh(new THREE.SphereGeometry(RR, 14, 10).scale(1, 1, 0.75), slide.material); e.position.set(...q, -0.0042); slide.add(e); }
  const sLatch = screenLatch(new THREE.MeshStandardMaterial({ name: 'screenLatch', color: 0x1b1c1d, roughness: 0.62, metalness: 0.0 })); sLatch.g.rotation.y = Math.PI; sLatch.g.position.set(-sw / 2 + bar - 0.002, railL + rb / 2 - 0.002, -railD / 2 + 0.002); scr.add(sLatch.g);
  // low black track lip on the lower rail between the open slider and the latch, running out before the latch's housing (3123)
  { const a = divX - 0.006, b = -sw / 2 + bar + 0.108, H = 0.0185, t = new THREE.Shape(); t.moveTo(a, -0.002); t.lineTo(a, H); t.lineTo(b + 0.042, H); t.bezierCurveTo(b + 0.022, H, b + 0.012, H * 0.5, b, 0.0004); t.lineTo(b, -0.002); t.closePath();
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(t, { depth: 0.0022, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelOffset: -0.0005, bevelSegments: 1, curveSegments: 8 }), blackAlu); m.position.set(0, railL + rb / 2, 0.0020); m.castShadow = m.receiveShadow = true; scr.add(m); scrBars.push(m); }
  // black catch with two bright screws on the main door, just above the lever latch; from it a light tongue reaches down into the latch (3123, 3125, 3126)
  const cx = -w / 2 + 0.074, cy = 0.812, tie = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRectShape(0.029, 0.031, 0.006), { depth: 0.0040, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelOffset: -0.0012, bevelSegments: 2, curveSegments: 5 }), black);
  tie.rotation.y = Math.PI; tie.position.set(cx, cy, -dt - 0.0006); door.add(tie);
  for (const q of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.0030, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).rotateX(-Math.PI / 2), mat('trimAluminum')); k.position.set(cx + q * 0.0078, cy + 0.0035, -dt - 0.0064); door.add(k); }
  const hook = rbox(0.0090, 0.0220, 0.0030, mat('trimAluminum'), { r: 0.0010 }); hook.position.set(cx + 0.001, cy - 0.0130, -dt - 0.0076); door.add(hook);
  { const tip = rbox(0.0090, 0.0050, 0.0290, mat('trimAluminum'), { r: 0.0010 }); tip.position.set(cx + 0.001, cy - 0.0215, -dt - 0.0207); door.add(tip); }
  // pile strips on the liner beside the screen door's stiles: short grey bristles that close the gap (3123, 3126)
  { const pile = new THREE.MeshStandardMaterial({ color: 0x3c3c3c, roughness: 1 }); for (const q of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.0046, h - 0.150, 0.0115, 1, 220, 1), pile), P = m.geometry.attributes.position; for (let k = 0; k < P.count; k++) if (P.getZ(k) < 0) { const a = Math.sin(P.getY(k) * 5021 + P.getX(k) * 900) * 43758.5; P.setZ(k, P.getZ(k) - 0.0008 * (a - Math.floor(a))); } m.position.set(q * (w / 2 + 0.0040), (h - 0.150) / 2 + 0.030, -0.05845); m.receiveShadow = true; m.name = 'screenPile'; root.add(m); } }

  // --- state ---
  const DOOR_OPEN = 1.85, SCREEN_OPEN = DOOR_OPEN; // fully open screen comes to rest against the open door
  root.userData.doorOpenAngle = DOOR_OPEN;
  // The screen door latches to the main door (user). Shut, the two are always latched together, so they only open together. Once open, the
  // screen's latch lets it go, and it can be shut on its own while the main door stays open. To shut both, the screen is first opened
  // against the main door, where it latches, and then the pair is closed.
  let linked = true;
  let scrT = 1; // eased screen actuator value, used while it is unlatched
  const setScreen = () => { const d = doorPivot.rotation.y; screenPivot.rotation.y = linked ? d : Math.min(scrT * SCREEN_OPEN, d); };
  const doorAct = new Actuator({
    duration: 1.4, ease: ease.inOut,
    apply: (t) => { doorPivot.rotation.y = t * DOOR_OPEN; setScreen(); },
    onArrive: (v) => { if (v === 0) playSfx('thunk', root, { zone: 'any', volume: 1 }); },
  });
  const screenAct = new Actuator({
    duration: 1.1, ease: ease.inOut, value: 1,
    apply: (t) => { scrT = t; setScreen(); },
    onArrive: (v) => { if (v === 1) linked = true; playSfx('click', root, { zone: 'any', volume: 0.8 }); },      // back against the main door: it latches
  });
  const leverAct = new Actuator({ duration: 0.2, ease: ease.inOut, apply: (t) => { sLatch.lever.rotation.z = -t * 0.45; }, onArrive: (v) => { if (v === 1) leverAct.close(); }
  });
  const slideAct = new Actuator({ duration: 0.5, ease: ease.inOut, value: 1, apply: (t) => { slide.position.x = slideClosedX + t * (sw / 2 - bar - 0.004); } });

  markDynamic(doorPivot, screenPivot, latch.paddle, inLatch.paddle, inLatch.lock, sLatch.lever, ...latch.plugs, slide);
  const api = {
    isOpen: () => doorAct.target > 0.5,
    screenOpen: () => doorAct.target > 0.5 && (linked || screenAct.target > 0.5),
    toggleDoor() {
      if (doorAct.target > 0.5) {
        if (!linked) { flash(screenAct.target > 0.5 ? 'Wait until the screen door has latched to the main door' : 'Open the screen door first: it latches to the main door, then the two close together'); return; }
        doorAct.close(); return;
      }
      if (app.devices['rear.grabHandle']?.folded?.()) { flash('Fold the grab handle out first'); return; }
      if (locked) { flash('Door is locked — turn the key in the latch, or flip the red lever inside'); return; }
      // from inside, the latch can only be reached with the black panel slid to the left (user); outside there is a handle of its own
      if (app.zoneOf?.(app.camera.position) === 1 && slideAct.target < 0.5) { flash('Slide the black panel to the left first: the latch is behind it'); return; }
      playSfx('latch', root, { zone: 'any' }); pullAct.open(); doorAct.open();
    },
    toggleScreen() {
      if (doorAct.target < 0.5) { api.toggleDoor(); return; }                 // shut, they are one: both open
      if (linked) { linked = false; leverAct.open(); screenAct.close(); } else screenAct.toggle();
    },
  };
  app.devices['door.entry'] = { isOpen: api.isOpen, screenOpen: api.screenOpen, open: () => !api.isOpen() && api.toggleDoor(), close: () => api.isOpen() && api.toggleDoor() };

  registerInteractable([slab, leaf, ...latch.pullMeshes, ...inLatch.pullMeshes, ...winMeshes, seal], {
    id: 'door.entry', label: 'Entry door', group: 'Entry',
    action: () => api.toggleDoor(),
    state: () => (doorAct.target > 0.5 ? 'Open' : 'Closed'),
    verb: () => (doorAct.target > 0.5 ? (linked ? 'Close both doors' : 'Close') : 'Open both doors'),
  });
  registerInteractable([...scrBars, kick, ...meshes, tie, hook, ...sLatch.meshes], {
    id: 'door.screen', label: 'Screen door', group: 'Entry',
    action: () => api.toggleScreen(),
    state: () => (api.screenOpen() ? (linked ? 'Open · latched to the main door' : 'Open') : 'Closed'),
    verb: () => (doorAct.target < 0.5 ? 'Open both doors' : api.screenOpen() ? 'Unlatch and close screen' : 'Open and latch to the main door'),
  });
  const setLock = () => { locked = !locked; lockAct.set(locked ? 1 : 0); playSfx('click', root, { zone: 'any' }); };
  registerInteractable(latch.keyMeshes, {
    id: 'door.key', label: 'Entry door key lock', group: 'Entry',
    action: setLock, state: () => (locked ? 'Locked' : 'Unlocked'), verb: () => (locked ? 'Unlock' : 'Lock'),
  });
  registerInteractable([...inLatch.lockMeshes, ...inLatch.plateMeshes], {
    id: 'door.lock', label: 'Entry door lock (red lever)', group: 'Entry',
    action: setLock,
    state: () => (locked ? 'Locked' : 'Unlocked'), verb: () => (locked ? 'Unlock' : 'Lock'),
    enabled: () => (doorAct.target > 0.5 || slideAct.target > 0.5 ? true : 'Slide the screen-door panel open to reach the latch'),
  });
  registerInteractable([slide, ...grips, slideRib], {
    id: 'door.screen.slider', label: 'Screen door slide panel', group: 'Entry',
    action: () => { playSfx('drawer', root, { zone: 'any', volume: 0.5 }); slideAct.toggle(); },
    state: () => (slideAct.target > 0.5 ? 'Open (reach the latch)' : 'Closed'),
    verb: () => (slideAct.target > 0.5 ? 'Slide closed' : 'Slide open'),
  });

  // colliders: door blocks the opening unless both door and screen are open
  const box = new THREE.Box3(new THREE.Vector3(xW - 0.02, y0, z0), new THREE.Vector3(xW + C.wallThickness, y0 + h, z1));
  app.addCollider(box, { object: app.root, walkable: false, solid: true, enabled: () => !(doorAct.target > 0.5 && api.screenOpen()), name: 'entryDoor' });
  return { api, doorAct, screenAct, root };
}
