// Rear entry door (opens outward, hinged on the passenger edge) with upper +
// lower windows, paddle latch + deadbolt, and the full screen door (black
// aluminum, crossbars, kick panel, slide-open access panel). Door and screen
// operate independently or latched together.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { roundedRectShape, frameGeometry } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { addCut } from './util.js';
import { flatDecal, vinylMat } from './decals.js';
import { geese, rearSwooshDoor } from './decal-paths.js';
import { markDynamic } from './merge.js';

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
  addCut('door', [xW + 0.02, y0 + h / 2, (z0 + z1) / 2], [0.07, h / 2 + 0.002, w / 2 + 0.002], 0.09, 0);

  // Door root in rear-wall frame: local +X = world +Z, +Z = outward (-X world)
  const root = new THREE.Group();
  root.position.set(xW, y0, (z0 + z1) / 2);
  root.rotation.y = -Math.PI / 2;
  root.name = 'entryDoor';
  group.add(root);

  const black = mat('plasticBlack');
  const blackGloss = mat('plasticBlackGloss');
  // --- frame (black aluminum, rounded top) ---
  const fw = D.frameZ[1] - D.frameZ[0], fh = D.frameTopY - y0;
  const frameOuter = new THREE.Shape();
  { const r = 0.16, W2 = fw / 2; frameOuter.moveTo(-W2, -0.03); frameOuter.lineTo(W2, -0.03); frameOuter.lineTo(W2, fh - r); frameOuter.quadraticCurveTo(W2, fh, W2 - r, fh); frameOuter.lineTo(-W2 + r, fh); frameOuter.quadraticCurveTo(-W2, fh, -W2, fh - r); frameOuter.closePath(); }
  const inner = new THREE.Path();
  { const r = 0.1, W2 = w / 2 + 0.004, H = h + 0.004; inner.moveTo(-W2, 0); inner.lineTo(-W2, H - r); inner.quadraticCurveTo(-W2, H, -W2 + r, H); inner.lineTo(W2 - r, H); inner.quadraticCurveTo(W2, H, W2, H - r); inner.lineTo(W2, 0); inner.closePath(); }
  frameOuter.holes.push(inner);
  const frameGeo = new THREE.ExtrudeGeometry(frameOuter, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
  const frame = new THREE.Mesh(frameGeo, blackGloss);
  frame.position.set(-(D.frameZ[0] + D.frameZ[1]) / 2 + (z0 + z1) / 2, 0, 0.0); frame.name = 'entryDoorFrame';
  frame.castShadow = true;
  root.add(frame);
  // jamb liner through the wall thickness
  const jamb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, 0.012, C.wallThickness + 0.02), black);
  jamb.position.set(0, h + 0.006, -C.wallThickness / 2); root.add(jamb);
  for (const sx of [-1, 1]) {
    const j = new THREE.Mesh(new THREE.BoxGeometry(0.012, h, C.wallThickness + 0.02), black);
    j.position.set(sx * (w / 2 + 0.006), h / 2, -C.wallThickness / 2); root.add(j);
  }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.02, C.wallThickness + 0.06), mat('trimAluminum'));
  sill.position.set(0, -0.01, -C.wallThickness / 2 + 0.01); root.add(sill);

  // --- main door (hinge on passenger edge = local +X side) ---
  const hingeX = w / 2;
  const doorPivot = new THREE.Group();
  doorPivot.name = 'entryDoorPivot';
  doorPivot.position.set(hingeX, 0, 0.012);
  root.add(doorPivot);
  const door = new THREE.Group();
  door.position.x = -hingeX;
  doorPivot.add(door);
  const dt = 0.045;
  const winUp = { w: 0.40, h: 0.68, cy: h * 0.69 }, winLo = { w: 0.40, h: 0.62, cy: h * 0.28 };
  const holes = [winUp, winLo].map((wd) => {
    const p = roundedRectShape(wd.w, wd.h, 0.06, { path: true, cx: 0, cy: wd.cy });
    return p;
  });
  const slab = new THREE.Mesh(slabGeo(w - 0.006, h - 0.006, dt, 0.09, holes), mat('gelcoat'));
  slab.position.set(0, 0.003, -dt / 2 + 0.004);
  slab.castShadow = slab.receiveShadow = true;
  door.add(slab);
  // window frames + dark glass
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x15181b, roughness: 0.05, transparent: true, opacity: 0.78, clearcoat: 1, envMapIntensity: 1.4, depthWrite: false });
  const winMeshes = [];
  for (const wd of [winUp, winLo]) {
    const fr = new THREE.Mesh(frameGeometry(wd.w + 0.07, wd.h + 0.07, 0.05, dt + 0.016, { r: 0.09, rIn: 0.05 }), blackGloss);
    fr.position.set(0, wd.cy, -dt / 2 + 0.004); fr.castShadow = true; door.add(fr);
    const gl = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(wd.w, wd.h, 0.06)), glassMat);
    gl.position.set(0, wd.cy, -dt / 2 + 0.004); door.add(gl);
    winMeshes.push(fr, gl);
  }
  // etched flying geese on the upper glass, swoosh continuing across the slab (photo 5813, traced)
  const zMid = (z0 + z1) / 2, local = (z, y) => [z - zMid, y - y0];
  const goose = flatDecal(geese, new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), (z, y) => local(z, y - 0.02));
  goose.position.z = -dt / 2 + 0.0065; door.add(goose);
  const dsw = flatDecal(rearSwooshDoor, vinylMat(), local);
  dsw.position.z = 0.0092; door.add(dsw);
  // paddle latch (chrome) on the free (driver) edge + deadbolt
  const chrome = mat('chrome');
  const latchBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.02), chrome);
  latchBody.position.set(-w / 2 + 0.07, 0.93, 0.01); latchBody.castShadow = true; door.add(latchBody);
  const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.012), mat('stainlessDark'));
  paddle.position.set(-w / 2 + 0.07, 0.92, 0.024); door.add(paddle);
  const dead = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.02, 20), chrome);
  dead.rotation.x = Math.PI / 2; dead.position.set(-w / 2 + 0.07, 1.08, 0.012); door.add(dead);
  // inside: chrome paddle latch plate with RED lock lever (photos 3125–3127)
  const inPlate = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.008), chrome);
  inPlate.position.set(-w / 2 + 0.075, 0.95, -dt - 0.0); door.add(inPlate);
  const inHandle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.018), mat('stainlessDark'));
  inHandle.position.set(-w / 2 + 0.07, 0.97, -dt - 0.012); door.add(inHandle);
  const lockPiv = new THREE.Group(); lockPiv.position.set(-w / 2 + 0.095, 0.905, -dt - 0.01); door.add(lockPiv);
  const lockLever = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.012, 0.01), new THREE.MeshStandardMaterial({ color: 0xc8161d, roughness: 0.45 }));
  lockLever.position.x = -0.018; lockPiv.add(lockLever);
  // louvered blinds over both door windows (inside face)
  const blindMat = new THREE.MeshStandardMaterial({ color: 0x1d1d1e, roughness: 0.6 });
  for (const wd of [winUp, winLo]) {
    const bf = new THREE.Mesh(frameGeometry(wd.w + 0.07, wd.h + 0.07, 0.04, 0.014, { r: 0.08, rIn: 0.05 }), blindMat);
    bf.position.set(0, wd.cy, -dt - 0.006); door.add(bf);
    const nS = Math.round(wd.h / 0.03);
    for (let i = 0; i < nS; i++) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(wd.w - 0.01, 0.022, 0.003), blindMat);
      sl.position.set(0, wd.cy - wd.h / 2 + 0.02 + i * (wd.h - 0.04) / (nS - 1), -dt - 0.01); sl.rotation.x = 0.5; door.add(sl);
    }
  }
  let locked = false;
  const lockAct = new Actuator({ duration: 0.25, ease: ease.inOut, apply: (t) => { lockPiv.rotation.z = t * 1.2; } });
  // hinges (3, on passenger edge, outside)
  for (const hy of [0.2, h / 2, h - 0.25]) {
    const hg = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.09, 12), mat('trimAluminum'));
    hg.position.set(hingeX + 0.004, hy, 0.016); root.add(hg);
  }
  // rubber seal ring (inner)
  const seal = new THREE.Mesh(frameGeometry(w - 0.02, h - 0.02, 0.012, 0.012, { r: 0.08, rIn: 0.07 }), mat('rubberBlack'));
  seal.position.set(0, h / 2, -dt - 0.002); door.add(seal);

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
  scr.position.set(-hingeX, 0.022, SCR_Z - doorPivot.position.z);
  screenPivot.add(scr);
  const sw = w - 0.03, sh = h - 0.03, bar = 0.038, st = 0.03;
  const blackAlu = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.62, metalness: 0.0 }); // black powder-coat, no glints
  const addBar = (x, y, bw, bh, d = st) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, d), blackAlu); m.position.set(x, y, 0); m.castShadow = true; scr.add(m); return m; };
  // stiles run full height; rails are 3 mm shallower each face and end 3 mm
  // inside the stiles, so no two faces share a plane (no z-fighting)
  const railW = sw - 2 * bar + 0.006, railD = st - 0.006;
  const scrBars = [
    addBar(-sw / 2 + bar / 2, sh / 2, bar, sh), addBar(sw / 2 - bar / 2, sh / 2, bar, sh),
    addBar(0, sh - bar / 2, railW, bar - 0.003, railD), addBar(0, bar / 2 + 0.0015, railW, bar - 0.003, railD),
    addBar(0, h * 0.61, railW, bar, railD), addBar(0, h * 0.47, railW, bar, railD),
  ];
  // kick panel (embossed)
  const kickD = st - 0.012;
  const kick = addBar(0, 0.16, railW, 0.24, kickD);
  const kickInset = new THREE.Mesh(frameGeometry(sw - 0.12, 0.16, 0.012, 0.006, { r: 0.03, rIn: 0.02 }), blackAlu);
  kickInset.position.set(0, 0.16, -kickD / 2 - 0.002); scr.add(kickInset);
  // screen mesh panels
  const gridC = document.createElement('canvas'); gridC.width = gridC.height = 64;
  { const g = gridC.getContext('2d'); g.fillStyle = '#6a6c70'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#1c1c1e'; g.lineWidth = 3; for (let i = 0; i <= 64; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); } }
  const gridT = new THREE.CanvasTexture(gridC); gridT.colorSpace = THREE.SRGBColorSpace; gridT.wrapS = gridT.wrapT = THREE.RepeatWrapping; gridT.repeat.set(60, 120);
  // charcoal fiberglass screen: reads as an even dark veil (slight moiré up close)
  const mesh = new THREE.MeshStandardMaterial({ color: 0x55575b, map: gridT, roughness: 0.95, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  const panel = (x, y, pw, ph) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mesh); m.position.set(x, y, 0); m.renderOrder = 3; scr.add(m); return m; };
  // middle band (photos 5603 / 3123): latch side (driver, local -X) is the
  // slide panel's opening; the hinge-side 58 % is screened. The panel rides
  // in a track on the inside face and slides over the screened part.
  const divX = -sw / 2 + bar + sw * 0.42 - bar; // opening / screen divider
  const bandY = (h * 0.47 + h * 0.61) / 2, bandH = h * 0.14 - bar;
  const meshes = [
    panel(0, (h * 0.61 + sh) / 2, sw - 2 * bar, sh - h * 0.61 - bar),
    panel((divX + sw / 2 - bar) / 2, bandY, sw / 2 - bar - divX, bandH),
    panel(0, (0.28 + h * 0.47) / 2, sw - 2 * bar, h * 0.47 - 0.28 - bar / 2),
  ];
  const divider = addBar(divX, bandY, 0.016, bandH + 0.006, railD - 0.004);
  scrBars.push(divider);
  const slideTrackW = divX - (-sw / 2 + bar) + 0.012;
  const slide = new THREE.Mesh(new THREE.BoxGeometry(slideTrackW, bandH + 0.02, 0.008), blackAlu);
  const slideClosedX = -sw / 2 + bar + slideTrackW / 2 - 0.004;
  slide.position.set(slideClosedX, bandY, -railD / 2 - 0.0045);
  scr.add(slide);
  slide.material = new THREE.MeshStandardMaterial({ color: 0x323436, roughness: 0.6, metalness: 0.0 });
  const slideKnob = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 16, Math.PI), mat('plasticBlack'));
  slideKnob.rotation.set(0, -Math.PI / 2, Math.PI / 2); slideKnob.position.set(slideTrackW / 2 - 0.035, 0, -0.004); slide.add(slideKnob);
  const pull = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.007, 8, 18, Math.PI), new THREE.MeshStandardMaterial({ color: 0x2e3033, roughness: 0.5 }));
  pull.position.set(-sw / 2 + 0.1, h * 0.47, -railD / 2); pull.rotation.x = -Math.PI / 2; scr.add(pull);
  // latch tab that ties screen door to main door
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.008), blackAlu);
  tie.position.set(-sw / 2 + 0.019, 0.8, st / 2 + 0.0035); scr.add(tie);

  // --- state ---
  const DOOR_OPEN = 1.85, SCREEN_OPEN = DOOR_OPEN; // fully open screen comes to rest against the open door
  root.userData.doorOpenAngle = DOOR_OPEN;
  let linked = false;
  let scrT = 0; // eased screen actuator value
  // the screen can never pass the main door: it rides on it when linked and is
  // pushed shut by it otherwise (same hinge axis, so equal angle = resting on it)
  const setScreen = () => { const d = doorPivot.rotation.y; screenPivot.rotation.y = linked ? d : Math.min(scrT * SCREEN_OPEN, d); };
  const doorAct = new Actuator({
    duration: 1.4, ease: ease.inOut,
    apply: (t) => { doorPivot.rotation.y = t * DOOR_OPEN; setScreen(); },
    onArrive: (v) => { if (v === 0) playSfx('thunk', root, { zone: 'any', volume: 1 }); },
  });
  const screenAct = new Actuator({
    duration: 1.1, ease: ease.inOut,
    apply: (t) => { scrT = t; setScreen(); },
    onArrive: (v) => { if (v === 0) playSfx('click', root, { zone: 'any', volume: 0.8 }); },
  });
  const slideAct = new Actuator({ duration: 0.5, ease: ease.inOut, apply: (t) => { slide.position.x = slideClosedX + t * (sw * 0.4); } });

  markDynamic(doorPivot, screenPivot, lockPiv, slide);
  const api = {
    isOpen: () => doorAct.target > 0.5,
    screenOpen: () => screenAct.target > 0.5 || (linked && doorAct.target > 0.5),
    toggleDoor() {
      if (doorAct.target < 0.5 && app.devices['rear.grabHandle']?.folded?.()) { flash('Fold the grab handle out first'); return; }
      if (locked && doorAct.target < 0.5) { flash('Door is locked — flip the red lever (slide the screen panel open to reach it)'); return; }
      if (doorAct.target > 0.5) { // closing
        if (!linked && screenAct.target > 0.5) { screenAct.close(); setTimeout(() => doorAct.close(), 700); return; }
        doorAct.close();
      } else { playSfx('latch', root, { zone: 'any' }); doorAct.open(); }
    },
    toggleScreen() {
      if (linked) { linked = false; }
      if (doorAct.target < 0.5) { flash('Open the main door first — the screen door is behind it'); return; }
      screenAct.toggle();
    },
    toggleLink() {
      if (linked) { linked = false; screenAct.set(doorAct.value > 0.5 ? 1 : 0, { instant: true }); setScreen(); return; }
      // can only clip together when both are in the same position
      if (Math.abs(screenAct.target - doorAct.target) > 0.1) { flash('Close or open both doors to the same position to latch them together'); return; }
      linked = true; playSfx('click', root, { zone: 'any' });
    },
  };
  app.devices['door.entry'] = { isOpen: api.isOpen, screenOpen: api.screenOpen, open: () => !api.isOpen() && api.toggleDoor(), close: () => api.isOpen() && api.toggleDoor() };

  registerInteractable([slab, latchBody, paddle, dead, inHandle, ...winMeshes, seal], {
    id: 'door.entry', label: 'Entry door', group: 'Entry',
    action: () => api.toggleDoor(),
    state: () => (doorAct.target > 0.5 ? 'Open' : 'Closed') + (linked ? ' · linked to screen' : ''),
    verb: () => (doorAct.target > 0.5 ? 'Close' : 'Open'),
    extra: [{ label: 'Link screen', action: () => api.toggleLink() }],
  });
  registerInteractable([...scrBars, kick, ...meshes, tie, pull], {
    id: 'door.screen', label: 'Screen door', group: 'Entry',
    action: () => api.toggleScreen(),
    state: () => (api.screenOpen() ? 'Open' : 'Closed') + (linked ? ' · linked' : ''),
    verb: () => (api.screenOpen() ? 'Close screen' : 'Open screen'),
    enabled: () => (doorAct.target > 0.5 || linked ? true : 'Open the main door first — the screen door is behind it'),
  });
  registerInteractable([lockLever, inPlate, inHandle], {
    id: 'door.lock', label: 'Entry door lock (red lever)', group: 'Entry',
    action: () => { locked = !locked; lockAct.set(locked ? 1 : 0); playSfx('click', root, { zone: 'any' }); },
    state: () => (locked ? 'Locked' : 'Unlocked'), verb: () => (locked ? 'Unlock' : 'Lock'),
    enabled: () => (doorAct.target > 0.5 || slideAct.target > 0.5 ? true : 'Slide the screen-door panel open to reach the latch'),
  });
  registerInteractable([slide, slideKnob], {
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
