// Rear patio bumper (white powder-coated, grip treads, printed edge text),
// fold-down step unit on the bumper, removable 3rd step (2-tread hanger),
// ladder with roof hoops, grab handle, backup camera, hitch receiver.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, tube, cylinderBetween, extrudeProfile } from '../../core/geom.js';
import { Actuator, ease, seg } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { labelPlane } from './util.js';

const C = CAMPER;

export function buildBumper(app, group) {
  const B = C.bumper;
  const xW = C.rearWallX;
  const white = mat('powderWhite');
  const tread = mat('stepTread');
  const hw = 1.12;
  const yT = B.topY, th = B.thickness;
  const root = new THREE.Group(); root.name = 'bumper';
  group.add(root);
  // platform (top view polygon with chamfered rear corners), extruded downward
  const depth = B.depth;
  const shape = [[0, -hw], [-depth + 0.12, -hw], [-depth, -hw + 0.18], [-depth, hw - 0.18], [-depth + 0.12, hw], [0, hw]];
  const g = extrudeProfile(shape.map(([x, z]) => [x, z]), th, { bevel: 0.01 });
  g.rotateX(Math.PI / 2); // XY → XZ, extrusion along -Y
  const plat = new THREE.Mesh(g, white);
  plat.position.set(xW, yT - th / 2, 0);
  plat.castShadow = plat.receiveShadow = true;
  root.add(plat);
  // grip tread pads
  for (const [z0, z1] of [[-hw + 0.08, -0.36], [-0.3, 0.34], [0.4, hw - 0.08]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(depth - 0.2, 0.004, z1 - z0), tread);
    p.position.set(xW - depth / 2 - 0.02, yT + 0.005, (z0 + z1) / 2); p.receiveShadow = true; p.name = 'bumperTread'; root.add(p);
  }
  // edge text on the rear face
  const txt = labelPlane(2.0, 0.05, (c, W, H) => {
    c.fillStyle = '#111'; c.font = `${H * 0.62}px Arial`; c.textBaseline = 'middle';
    c.fillText('6 Year Structural Warranty', W * 0.02, H / 2);
    c.textAlign = 'right'; c.fillText('www.northern-lite.com', W * 0.98, H / 2);
  }, { pxPerM: 900 });
  txt.rotation.y = -Math.PI / 2; txt.position.set(xW - depth - 0.0015, yT - th / 2, 0);
  root.add(txt);
  // support arms under (to the camper frame)
  for (const z of [-0.85, 0.85]) {
    const arm = rbox(depth * 0.9, 0.06, 0.06, white, { r: 0.008 }); arm.position.set(xW - depth * 0.45, yT - th - 0.03, z); root.add(arm);
  }
  // 2" hitch receiver (bike rack mount) left of center
  const rec = rbox(0.06, 0.06, 0.25, new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.6 }), { r: 0.004 });
  rec.rotation.y = Math.PI / 2; rec.position.set(xW - depth + 0.05, yT - th - 0.05, -0.32); root.add(rec);

  // ---------- removable 3rd step: U-frame step stool that sits on the bumper in
  // front of the door (photo 3057); lift it off and set it on the ground (3059)
  const D = OPENINGS.entryDoor;
  const zc = (D.z[0] + D.z[1]) / 2;
  const stepW = 0.5, stepD = 0.28, stepH = 0.235;
  const stool = new THREE.Group(); stool.name = 'removableStep';
  root.add(stool);
  const tTop = rbox(stepD, 0.03, stepW, white, { r: 0.006 }); tTop.position.set(0, stepH, 0); stool.add(tTop);
  const tPad = new THREE.Mesh(new THREE.BoxGeometry(stepD - 0.04, 0.004, stepW - 0.06), tread); tPad.position.set(0, stepH + 0.017, 0); stool.add(tPad);
  for (const sz of [-1, 1]) {
    const side = new THREE.Shape([new THREE.Vector2(-stepD / 2, 0), new THREE.Vector2(stepD / 2, 0), new THREE.Vector2(stepD / 2 - 0.03, stepH), new THREE.Vector2(-stepD / 2 + 0.03, stepH)]);
    side.holes.push(new THREE.Path([new THREE.Vector2(-stepD / 2 + 0.06, 0.04), new THREE.Vector2(stepD / 2 - 0.06, 0.04), new THREE.Vector2(stepD / 2 - 0.08, stepH - 0.05), new THREE.Vector2(-stepD / 2 + 0.08, stepH - 0.05)]));
    const sg = new THREE.ExtrudeGeometry(side, { depth: 0.015, bevelEnabled: false });
    const sm = new THREE.Mesh(sg, white); sm.position.z = sz * (stepW / 2 - 0.01) - 0.0075; sm.castShadow = true; stool.add(sm);
  }
  const onBumperPos = new THREE.Vector3(xW - 0.17, yT, zc);
  const groundPos = new THREE.Vector3(xW - depth - 0.75, 0, zc + 0.85);
  stool.position.copy(onBumperPos);
  let stoolOn = true;
  const stepAct = new Actuator({
    duration: 1.6, ease: ease.inOut, value: 1,
    apply: (t) => {
      const p = groundPos.clone().lerp(onBumperPos, t);
      p.y += Math.sin(t * Math.PI) * 0.35;
      stool.position.copy(p);
      stool.rotation.y = (1 - t) * 0.5;
    },
    onArrive: (v) => { stoolOn = v === 1; playSfx('thunk', stool, { zone: 'outside', volume: 0.6 }); },
  });
  app.devices['step.removable'] = { onBumper: () => stepAct.target > 0.5 };
  registerInteractable([tTop, tPad, ...stool.children.filter((c) => c.geometry?.type === 'ExtrudeGeometry')], {
    id: 'bumper.step', label: 'Removable 3rd step', group: 'Entry',
    action: () => stepAct.toggle(), state: () => (stepAct.target > 0.5 ? 'Installed on deck' : 'Removed (on the ground)'),
    verb: () => (stepAct.target > 0.5 ? 'Remove' : 'Install'),
    enabled: () => (stepAct.target < 0.5 && app.devices.underStairs?.blocking?.() ? 'Slide the tray in and close the under-stairs hatch first' : true),
  });

  // ---------- rear deck stairs: 2 sections joined by a middle hinge, hinged to
  // the deck's rear edge. Deployed they run down to the ground; stowed, the
  // lower section folds at the joint and the pair flips up to rest on the deck.
  const PHI_DEP = THREE.MathUtils.degToRad(238.5), SEC = 0.53;
  const hang = new THREE.Group();
  hang.position.set(xW - depth + 0.012, yT, zc);
  root.add(hang);
  const upper = new THREE.Group(); hang.add(upper);
  const lower = new THREE.Group(); lower.position.x = SEC; upper.add(lower);
  const treads = [];
  const section = (grp, treadAt, withFeet) => {
    // solid side plates (photos 3057, 5813, 5911 — a boxy step unit, not a ladder)
    for (const sz of [-1, 1]) {
      const plate = rbox(SEC + 0.04, 0.19, 0.02, white, { r: 0.008 });
      plate.position.set(SEC / 2, 0.06, sz * 0.265); grp.add(plate); treads.push(plate);
    }
    // riser plate below the tread (vertical when deployed)
    const riser = rbox(0.012, 0.27, 0.53, white, { r: 0.004 });
    riser.rotation.z = -PHI_DEP;
    riser.position.set(treadAt, 0.05, 0).add(new THREE.Vector3(0.14, -0.13, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), -PHI_DEP));
    grp.add(riser); treads.push(riser);
    const tr = rbox(0.29, 0.03, 0.53, white, { r: 0.006 });
    tr.rotation.z = -PHI_DEP; tr.position.set(treadAt, 0.05, 0); grp.add(tr);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.004, 0.47), tread);
    pad.rotation.z = -PHI_DEP; pad.position.copy(tr.position).add(new THREE.Vector3(0.0, 0.016, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), -PHI_DEP)); grp.add(pad);
    treads.push(tr, pad);
    if (withFeet) for (const sz of [-1, 1]) { const f = rbox(0.06, 0.03, 0.05, mat('rubberBlack'), { r: 0.008 }); f.position.set(SEC + 0.01, 0.02, sz * 0.25); grp.add(f); }
  };
  section(upper, 0.36, false);
  section(lower, 0.18, true);
  const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.54, 12), mat('trimAluminum'));
  joint.rotation.x = Math.PI / 2; joint.position.x = SEC; upper.add(joint);
  const pivotBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 12), mat('trimAluminum'));
  pivotBar.rotation.x = Math.PI / 2; hang.add(pivotBar);
  const hangAct = new Actuator({
    duration: 2.6, ease: ease.linear, value: 1,
    apply: (t) => {
      // t = 1 deployed, 0 stowed. Stowing: lower folds first (t 1→0.55), then flip up (0.55→0)
      const fold = 1 - ease.inOut(seg(t, 0.55, 1));      // 0 deployed → 1 folded
      const flip = 1 - ease.inOut(seg(t, 0, 0.55));      // 0 hanging → 1 on deck
      lower.rotation.z = -Math.PI * fold;
      lower.position.y = 0.08 * fold;
      upper.rotation.z = PHI_DEP * (1 - flip);
    },
    onArrive: () => playSfx('thunk', hang, { zone: 'outside', volume: 0.5 }),
  });
  const t1 = yT - 0.3, t2 = yT - 0.6;
  registerInteractable(treads, {
    id: 'bumper.thirdStep', label: 'Rear deck stairs (folding)', group: 'Entry',
    action: () => hangAct.toggle(), state: () => (hangAct.target > 0.5 ? 'Down' : 'Folded onto deck'),
    verb: () => (hangAct.target > 0.5 ? 'Fold up onto deck' : 'Unfold to ground'),
    extra: [
      { label: 'Travel stow', action: () => { hangAct.close(); if (!app.devices['door.entry']?.isOpen?.()) grabAct?.close(); } },
      { label: 'Camp setup', action: () => { hangAct.open(); grabAct?.open(); } },
    ],
  });
  let grabAct = null;

  // walkable colliders: steps, bumper, unit
  const add = (a, b, enabled) => app.addCollider(new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b)), { object: app.root, walkable: true, solid: false, enabled, name: 'step' });
  add([xW - depth, yT - th, -hw], [xW, yT, hw]);
  add([xW - 0.17 - stepD / 2, yT, zc - stepW / 2], [xW, yT + stepH + 0.019, zc + stepW / 2], () => stepAct.value > 0.95);
  add([groundPos.x - stepD / 2, 0, groundPos.z - stepW / 2], [groundPos.x + stepD / 2, stepH + 0.02, groundPos.z + stepW / 2], () => stepAct.value < 0.05);
  // stair treads in their DEPLOYED pose (local (s, 0.05) along the 238.5° stringer); each
  // collider runs forward under the next higher one so the walker never falls between them
  {
    const hx = xW - depth + 0.012, c = Math.cos(PHI_DEP), sn = Math.sin(PHI_DEP);
    const tread = (sAlong) => ({ x: hx + sAlong * c - 0.05 * sn, y: yT + sAlong * sn + 0.05 * c + 0.019 });
    const T1 = tread(0.36), T2 = tread(SEC + 0.18);
    // Every level's collider starts at the foot of the stairs and runs to the door, so the
    // walker climbs level by level (≤ 0.31 m each) as it advances: ground → lower tread →
    // upper tread → deck → 3rd step → sill.
    const x0 = T2.x - 0.3, zA = zc - 0.26, zB = zc + 0.26, deployed = () => hangAct.value > 0.95;
    add([x0, T2.y - 0.03, zA], [xW, T2.y, zB], deployed);
    add([x0 + 0.05, T1.y - 0.03, zA], [xW, T1.y, zB], deployed);
    add([x0 + 0.1, yT - 0.03, zA], [xW, yT, zB], deployed);
    add([x0 + 0.15, yT + stepH - 0.01, zA], [xW, yT + stepH + 0.019, zB], () => deployed() && stepAct.value > 0.95);
  }

  // ---------- ladder (driver side of rear wall) ----------
  const lad = new THREE.Group(); lad.name = 'ladder'; root.add(lad);
  const rails = [-1.0, -0.62];
  const yBot = yT + 0.02, yTopL = C.roofY - 0.06;
  const xr0 = xW - 0.1;
  for (const z of rails) {
    const yH = C.roofY - 0.27;
    lad.add(tube([[xr0, yBot, z], [xr0, yH - 0.1, z], [xr0 + 0.01, yH + 0.02, z], [xW - 0.05, yH + 0.06, z], [xW - 0.005, yH + 0.04, z]], 0.016, white, { segments: 40 }));
    for (const yy of [yBot + 0.35, C.floorY + 0.5, C.floorY + 1.2]) { // standoffs
      lad.add(cylinderBetween([xr0, yy, z], [xW, yy, z], 0.01, white));
      const ft = rbox(0.02, 0.05, 0.04, white, { r: 0.004 }); ft.position.set(xW - 0.013, yy, z); lad.add(ft);
    }
  }
  const nR = 7;
  for (let i = 0; i < nR; i++) {
    const yy = yBot + 0.16 + i * ((yTopL - 0.48 - yBot) / (nR - 1));
    lad.add(cylinderBetween([xr0, yy, rails[0]], [xr0, yy, rails[1]], 0.014, white));
    for (const z of rails.map((r) => (r + (rails[0] + rails[1]) / 2) / 2)) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.02, 12), mat('rubberBlack')); band.rotation.x = Math.PI / 2; band.position.set(xr0, yy, z); lad.add(band); }
  }
  // ---------- grab handle (black): swings out to use, folds flat against the wall ----------
  const gz = D.frameZ[0] - 0.02; // pivots on the rear wall just driver-side of the door frame
  const grab = new THREE.Group();
  grab.position.set(xW - 0.04, 0, gz); // stands proud of the seam molding
  root.add(grab);
  // ~0.30 m swing: deployed it stands ~0.3 m proud of the wall; folded it lies across ~1/3 of the door
  const gh = tube([[0, C.floorY + 0.3, 0], [-0.12, C.floorY + 0.31, 0], [-0.27, C.floorY + 0.42, 0], [-0.3, C.floorY + 0.7, 0], [-0.27, C.floorY + 0.98, 0], [-0.12, C.floorY + 1.09, 0], [0, C.floorY + 1.1, 0]], 0.017, mat('plasticBlack'), { segments: 48 });
  grab.add(gh);
  for (const yy of [C.floorY + 0.3, C.floorY + 1.1]) { const m = rbox(0.05, 0.07, 0.05, mat('plasticBlack'), { r: 0.006 }); m.position.set(xW - 0.022, yy, gz); root.add(m); }
  // deployed: bow stands out rearward; stowed: swings toward the door (+Z) and lies flat over its edge
  grabAct = new Actuator({ duration: 0.7, ease: ease.inOut, value: 1, apply: (t) => { grab.rotation.y = (1 - t) * Math.PI / 2; }, onArrive: () => playSfx('click', grab, { zone: 'outside' }) });
  app.devices['rear.grabHandle'] = { folded: () => grabAct.target < 0.5, unfold: () => grabAct.open(), fold: () => grabAct.close() };
  registerInteractable([gh], {
    id: 'rear.grabHandle', label: 'Entry grab handle', group: 'Entry',
    action: () => grabAct.toggle(), state: () => (grabAct.target > 0.5 ? 'Out' : 'Folded flat over door edge'), verb: () => (grabAct.target > 0.5 ? 'Fold flat' : 'Swing out'),
    enabled: () => (grabAct.target < 0.5 || !app.devices['door.entry']?.isOpen?.() ? true : 'Close the entry door first'),
  });
  // ---------- backup camera (above the door) ----------
  const cam = new THREE.Group();
  const body = rbox(0.05, 0.04, 0.1, mat('plasticBlack'), { r: 0.01 }); cam.add(body);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 16), mat('glassBlack')); lens.rotation.z = Math.PI / 2; lens.position.x = -0.028; cam.add(lens);
  cam.position.set(xW - 0.035, D.frameTopY + 0.08, D.frameZ[0] - 0.08); cam.rotation.z = -0.35;
  root.add(cam);
  lad.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { stepAct, hangAct };
}
