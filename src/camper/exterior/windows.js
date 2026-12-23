// Dometic S4-style hinged windows (top-hung, push-out on friction stays) with
// the integrated cassette: flyscreen pulls DOWN from the top rail, pleated
// insulating shade pulls UP from the bottom rail; when they meet they clip
// together (any split, e.g. half & half). Plus the cab-thru slider.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { frameGeometry, roundedRectShape, cylinderBetween, rbox } from '../../core/geom.js';
import { Actuator, ease, seg } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { addCut, onWall, labelPlane } from './util.js';
import { markDynamic } from './merge.js';

const WALL_T = CAMPER.wallThickness;
const cream = () => mat('windowFrameCream');

function acrylicMat() {
  // tinted double acrylic — slightly see-through, mirror-like from outside
  return new THREE.MeshPhysicalMaterial({
    name: 'acrylicPane', color: 0x1d2022, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.62,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide,
  });
}
const meshMat = () => new THREE.MeshStandardMaterial({ color: 0xd9cfb6, roughness: 0.9, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
const pleatMat = () => new THREE.MeshStandardMaterial({ color: 0xebe6da, roughness: 0.85, side: THREE.DoubleSide, flatShading: true });

/** Pleated blind geometry updated in place. */
class Pleats {
  constructor(width, maxH, n = 36, material) {
    this.w = width; this.n = n; this.maxH = maxH;
    this.foldW = (maxH / n) * 1.04; // paper length per fold
    const cols = 2;
    this.cols = cols;
    const rows = 2 * n + 1;
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(rows * cols * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const idx = [];
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
      idx.push(a, b, e, a, e, d);
    }
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.castShadow = true;
    this.set(0);
  }
  /** h = current extended height (from bottom rail up), grows upward from y=0. */
  set(h) {
    const n = this.n, rows = 2 * n + 1;
    const span = Math.max(0.018, h) / (2 * n); // stowed stack ≈ 18 mm, hidden in the cassette
    const amp = Math.sqrt(Math.max(0, (this.foldW / 2) ** 2 - span ** 2));
    for (let r = 0; r < rows; r++) {
      const y = r * span, z = (r % 2) * amp;
      for (let c = 0; c < this.cols; c++) {
        const i = (r * this.cols + c) * 3;
        this.pos[i] = (c / (this.cols - 1) - 0.5) * this.w; this.pos[i + 1] = y; this.pos[i + 2] = z;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
  }
}

/**
 * Build one S4 window. spec: { wall, x:[x0,x1], y:[y0,y1], exit }.
 * Returns the controller.
 */
function buildS4(app, group, id, label, spec) {
  const a = (spec.x[0] + spec.x[1]) / 2;
  const w = spec.x[1] - spec.x[0], h = spec.y[1] - spec.y[0];
  const yc = (spec.y[0] + spec.y[1]) / 2;
  const root = onWall(spec.wall, a, yc, 0);
  root.name = 'window.' + id;
  group.add(root);
  const sideZ = spec.wall === 'right' ? 1 : -1;
  // hole through outer + inner skins
  addCut('win.' + id, [a, yc, sideZ * (CAMPER.halfWidth - WALL_T / 2)], [w / 2 + 0.005, h / 2 + 0.005, 0.07], 0.07, 2);

  const gel = mat('gelcoat');
  // --- exterior surround: smooth white molded flange, opening nearly square-cornered (photos 2824, 5683) ---
  const flange = new THREE.Mesh(frameGeometry(w + 0.1, h + 0.1, 0.05, 0.018, { r: 0.055, rIn: 0.02 }), mat('hatchPlastic'));
  flange.position.z = 0.006; flange.name = 'windowFlange.' + id; flange.castShadow = true; flange.receiveShadow = true;
  root.add(flange);
  // reveal (hole jamb) so the wall thickness is closed
  const depthIn = Math.abs(root.position.z) - CAMPER.interior.zRight; // outer surface → inner wall face here
  const dark = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.55 });
  const reveal = new THREE.Mesh(frameGeometry(w + 0.012, h + 0.012, 0.02, 0.019, { r: 0.026, rIn: 0.03 }), dark);
  reveal.position.z = -0.0062; root.add(reveal);

  // --- sash (top-hung) ---
  const hinge = new THREE.Group();
  hinge.position.set(0, h / 2 - 0.012, 0.004);
  root.add(hinge);
  const sash = new THREE.Group();
  hinge.add(sash);
  const sashW = w - 0.022, sashH = h - 0.024;
  const paneShape = roundedRectShape(sashW, sashH, 0.045);
  const paneGeo = new THREE.ExtrudeGeometry(paneShape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 10 });
  paneGeo.translate(0, -sashH / 2, -0.012);
  const pane = new THREE.Mesh(paneGeo, acrylicMat());
  pane.renderOrder = 2;
  sash.add(pane);
  const border = new THREE.Mesh(frameGeometry(sashW - 0.002, sashH - 0.002, 0.02, 0.022, { r: 0.045, rIn: 0.03 }), new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.42 }));
  border.position.set(0, -sashH / 2, -0.002);
  border.castShadow = true;
  sash.add(border);
  // hinge rail cover (top)
  const rail = new THREE.Mesh(new THREE.BoxGeometry(w - 0.006, 0.014, 0.022), mat('plasticBlack'));
  rail.position.set(0, h / 2 - 0.006, 0.01);
  root.add(rail);

  // --- interior cassette frame ---
  const inner = new THREE.Group();
  inner.position.z = -depthIn;
  inner.quaternion.copy(root.userData.plumb); // the cabin wall is vertical, the shell leans
  root.add(inner);
  // flat cream trim: ~65 mm wide, 10 mm proud, small chamfer, screw caps every ~150 mm
  // (photos 6178, 3110, 3112). The blind cassettes hide inside the wall depth.
  // everything on the room side of the glass: plain off-white plastic rails and black stays as in 3077 and 3079 (bright metal here broke up into dots),
  // and no direct sun on parts this thin (the shadow map is too coarse for them)
  const cabin = (m, o = {}) => { const c = m.clone(); Object.assign(c, o); c.userData = { ...m.userData, noSun: true, lzPatched: false }; return c; };
  const trimMat = cabin(cream()), railMat = cabin(cream(), { name: 'blindRail', roughness: 0.62 }); railMat.color.multiplyScalar(0.90); const gripMat = cabin(railMat, { name: 'blindGrip' }); gripMat.color.multiplyScalar(0.86);
  const ow = w + 0.114, oh = h + 0.114, bv = 0.004;
  const fShape = roundedRectShape(ow - 2 * bv, oh - 2 * bv, 0.026);
  fShape.holes.push(roundedRectShape(w - 0.016 + 2 * bv, h - 0.016 + 2 * bv, 0.016, { path: true }));
  const fGeo = new THREE.ExtrudeGeometry(fShape, { depth: 0.009, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 8 });
  fGeo.translate(0, 0, -0.006);
  const frame = new THREE.Mesh(fGeo, trimMat);
  frame.name = 'windowInnerFrame.' + id; frame.castShadow = frame.receiveShadow = true; inner.add(frame);
  const liner = new THREE.Mesh(frameGeometry(w + 0.004, h + 0.004, 0.008, depthIn - 0.02, { r: 0.022, rIn: 0.02 }), trimMat);
  liner.position.z = (depthIn - 0.02) / 2 + 0.002; inner.add(liner);
  const caps = []; // screw caps along the middle of the trim
  { const cx = (ow + w) / 4 + 0.002, cy = (oh + h) / 4 + 0.002, nx = Math.max(2, Math.round((2 * cx) / 0.15)), ny = Math.max(2, Math.round((2 * cy) / 0.15));
    for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) caps.push([-cx + (2 * cx * i) / nx, s * cy]);
    for (let i = 1; i < ny; i++) for (const s of [-1, 1]) caps.push([s * cx, -cy + (2 * cy * i) / ny]); }
  const capG = new THREE.CylinderGeometry(0.0042, 0.0046, 0.0012, 14); capG.rotateX(-Math.PI / 2); // flat: domes glint as dots
  for (const [cx, cy] of caps) { const c = new THREE.Mesh(capG, trimMat); c.position.set(cx, cy, -0.0098); inner.add(c); }
  // slim cassettes at head and sill, inside the opening
  const bar = (yy, hh, m) => { const g = rbox(w - 0.012, hh, 0.02, m, { r: 0.0035 }); g.position.set(0, yy, 0.01); g.castShadow = true; inner.add(g); return g; };
  bar(h / 2 - 0.011, 0.016, trimMat);
  bar(-h / 2 + 0.011, 0.016, railMat);
  const openH = h - 0.042; // travel between the cassettes
  const top = h / 2 - 0.022, bottom = -h / 2 + 0.022;

  // flyscreen (pulls down)
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.01, 1), meshMat());
  scr.position.z = 0.014;
  scr.renderOrder = 3;
  inner.add(scr);
  const scrRail = rbox(w - 0.018, 0.014, 0.01, railMat, { r: 0.003 });
  scrRail.position.z = 0.0145;
  inner.add(scrRail);
  { const clip = rbox(0.07, 0.012, 0.012, gripMat, { r: 0.003 }); clip.position.set(0, -0.002, -0.013); scrRail.add(clip); }

  // pleated shade (pulls up)
  const pleats = new Pleats(w - 0.012, openH, Math.round(openH / 0.017), pleatMat());
  pleats.mesh.position.set(0, bottom, 0.002);
  inner.add(pleats.mesh);
  const shRail = rbox(w - 0.018, 0.014, 0.012, railMat, { r: 0.003 });
  shRail.position.z = 0.0025;
  inner.add(shRail);
  const grip2 = rbox(0.085, 0.016, 0.009, gripMat, { r: 0.003 });
  grip2.position.set(0, 0.001, -0.0095); shRail.add(grip2);

  // latches on the sash's bottom edge, inside (photos 3110–3112): EXIT = 3 red levers, else 2 black
  const latchMat = spec.exit ? new THREE.MeshStandardMaterial({ color: 0xb3241e, roughness: 0.45 }) : mat('plasticBlack');
  const latches = [];
  for (const lx of spec.exit ? [-w / 2 + 0.05, 0, w / 2 - 0.05] : [-w / 2 + 0.06, w / 2 - 0.06]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.008), mat('plasticBlack'));
    base.position.set(lx, -sashH + 0.03, -0.016);
    sash.add(base);
    const lever = new THREE.Group();
    lever.position.set(lx, -sashH + 0.03, -0.0235);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.013, 0.007), latchMat);
    arm.position.x = 0.022;
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.009), latchMat);
    knob.position.set(0.048, -0.0105, 0);
    lever.add(arm, knob);
    sash.add(lever);
    latches.push({ lever, arm, side: lx === 0 ? 1 : Math.sign(lx) });
  }
  if (spec.exit) {
    const exitLbl = labelPlane(0.12, 0.035, (g, W, H) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#c8161d'; g.lineWidth = H * 0.08; g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12);
      g.fillStyle = '#c8161d'; g.font = `bold ${H * 0.7}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', W / 2, H * 0.54);
    });
    exitLbl.rotation.y = Math.PI;
    exitLbl.position.set(0.1, -h / 2 - 0.028, -0.0112);
    inner.add(exitLbl);
  }

  // friction stays (both sides)
  const stayMat = cabin(mat('plasticBlack'), { name: 'windowStay', roughness: 0.55 });
  // gas struts: body + chrome rod on each side, one instanced draw per part
  const stays = [];
  const strutBody = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.1, 14), mat('plasticBlack'), 2);
  const strutRod = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.1, 12), stayMat, 2);
  for (const im of [strutBody, strutRod]) { im.castShadow = true; im.frustumCulled = false; root.add(im); }
  for (const sx of [-1, 1]) stays.push({ sx, outer: new THREE.Object3D(), rod: new THREE.Object3D() });
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  const placeCyl = (m, p, q) => {
    const d = _b.copy(q).sub(p); const L = d.length();
    m.position.copy(p).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(_up, d.normalize());
    m.scale.set(1, L / 0.1, 1);
  };
  const maxAng = spec.exit ? 0.95 : 0.62;

  // --- actuators ---
  const state = { screen: 0, shade: 0 };
  const sashAct = new Actuator({
    duration: 2.2, ease: ease.linear,
    apply: (t) => {
      const latchT = seg(t, 0, 0.12), swing = ease.inOut(seg(t, 0.12, 1));
      for (const L of latches) L.lever.rotation.z = -L.side * latchT * Math.PI / 2;
      hinge.rotation.x = -swing * maxAng;
      // stays: fixed point on the frame side, moving point at sash bottom corner
      hinge.updateMatrix();
      for (const s of stays) {
        const p = _a.set(s.sx * (w / 2 - 0.022), h * 0.36, -0.024); // black end block high on the jamb
        const q = new THREE.Vector3(s.sx * (w / 2 - 0.022), -sashH + 0.05, -0.018).applyMatrix4(hinge.matrix);
        const dir = q.clone().sub(p);
        const outerEnd = p.clone().addScaledVector(dir.clone().normalize(), Math.min(dir.length() - 0.02, 0.2));
        placeCyl(s.outer, p, outerEnd);
        placeCyl(s.rod, p, q);
      }
      stays.forEach((s, i) => { s.outer.updateMatrix(); s.rod.updateMatrix(); strutBody.setMatrixAt(i, s.outer.matrix); strutRod.setMatrixAt(i, s.rod.matrix); });
      strutBody.instanceMatrix.needsUpdate = strutRod.instanceMatrix.needsUpdate = true;
    },
  });
  markDynamic(hinge, scr, scrRail, pleats.mesh, shRail, latches.map((L) => L.lever), strutBody, strutRod);
  const applyBlinds = () => {
    const sb = top - state.screen * openH; // screen bottom edge
    scr.scale.y = Math.max(0.001, top - sb);
    scr.position.y = (top + sb) / 2;
    scr.visible = state.screen > 0.002;
    scrRail.position.y = sb - 0.0075;
    const ph = state.shade * openH;
    pleats.set(ph);
    pleats.mesh.visible = state.shade > 0.012;
    shRail.position.y = bottom + ph + 0.0075;
  };
  (app.daylight ||= {})['win.' + id] = () => (1 - 0.94 * state.shade) * (1 - 0.2 * state.screen);
  const screenAct = new Actuator({ duration: 1.4, ease: ease.inOut, apply: (t) => { state.screen = t * 0.985; applyBlinds(); } });
  const shadeAct = new Actuator({ duration: 1.6, ease: ease.inOut, apply: (t) => { state.shade = t * 0.985; applyBlinds(); } });
  const setScreen = (t) => { screenAct.set(t); if (shadeAct.target + t > 1) shadeAct.set(1 - t); };
  const setShade = (t) => { shadeAct.set(t); if (screenAct.target + t > 1) screenAct.set(1 - t); };
  applyBlinds();

  const ctl = {
    id, label, sashAct, screenAct, shadeAct,
    toggleSash() { playSfx('latch', root, { zone: 'any' }); sashAct.toggle(); },
    screen(t) { playSfx('drawer', inner, { zone: 'camper', volume: 0.4 }); setScreen(t); },
    shade(t) { playSfx('drawer', inner, { zone: 'camper', volume: 0.4 }); setShade(t); },
    halfHalf() { playSfx('drawer', inner, { zone: 'camper', volume: 0.4 }); screenAct.set(0.5); shadeAct.set(0.5); },
  };
  const blindState = () => {
    const s = screenAct.target, b = shadeAct.target;
    if (s > 0.95) return 'screen';
    if (b > 0.95) return 'shade';
    if (s > 0.05 && b > 0.05) return `${Math.round(b * 100)}% shade / ${Math.round(s * 100)}% screen`;
    if (s > 0.05) return `screen ${Math.round(s * 100)}%`;
    if (b > 0.05) return `shade ${Math.round(b * 100)}%`;
    return 'open';
  };
  registerInteractable([pane, border, ...latches.map((l) => l.arm)], {
    id: 'window.' + id, label: `${label} window`, group: 'Windows',
    action: () => ctl.toggleSash(),
    state: () => `${sashAct.target > 0.5 ? 'Open' : 'Closed'} · ${blindState()}`,
    verb: () => (sashAct.target > 0.5 ? 'Close & latch' : 'Unlatch & push open'),
    extra: [
      { label: 'Screen', action: () => ctl.screen(screenAct.target > 0.5 ? 0 : 1) },
      { label: 'Shade', action: () => ctl.shade(shadeAct.target > 0.5 ? 0 : 1) },
      { label: '½ + ½', action: () => ctl.halfHalf() },
    ],
  });
  registerInteractable([scr, scrRail], {
    id: `window.${id}.screen`, label: `${label} flyscreen`, group: 'Windows',
    action: () => ctl.screen(screenAct.target > 0.5 ? 0 : 1),
    state: () => `${Math.round(screenAct.target * 100)}% down`,
    verb: () => (screenAct.target > 0.5 ? 'Roll screen up' : 'Pull screen down'),
    extra: [{ label: 'Half', action: () => ctl.screen(0.5) }],
  });
  registerInteractable([pleats.mesh, shRail], {
    id: `window.${id}.shade`, label: `${label} pleated shade`, group: 'Windows',
    action: () => ctl.shade(shadeAct.target > 0.5 ? 0 : 1),
    state: () => `${Math.round(shadeAct.target * 100)}% up`,
    verb: () => (shadeAct.target > 0.5 ? 'Lower shade' : 'Raise shade'),
    extra: [{ label: 'Half', action: () => ctl.shade(0.5) }],
  });
  return ctl;
}

/** Front window of the lower box, facing the cab's back glass: a plain fixed pane in a black rubber frame
 *  (3105, 3107, 8450). There is NO pass-through and no boot between camper and cab (user, 2026-12-22). */
function buildCabThru(app, group) {
  const s = OPENINGS.windows.cabThru;
  const w = s.z[1] - s.z[0], h = s.y[1] - s.y[0];
  const zc = (s.z[0] + s.z[1]) / 2, yc = (s.y[0] + s.y[1]) / 2;
  const root = onWall('front', zc, yc, 0);
  root.name = 'cabThru';
  group.add(root);
  addCut('win.cabThru', [CAMPER.frontWallX - WALL_T / 2, yc, zc], [0.07, h / 2, w / 2], 0.06, 0);
  const rubber = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.85 });
  // inner trim ring (inside the camper) + outer flange
  const fi = new THREE.Mesh(frameGeometry(w + 0.08, h + 0.08, 0.05, 0.022, { r: 0.08, rIn: 0.05 }), rubber);
  fi.position.z = -WALL_T - 0.013; root.add(fi);
  const fo = new THREE.Mesh(frameGeometry(w + 0.08, h + 0.08, 0.05, 0.02, { r: 0.08, rIn: 0.05 }), rubber);
  fo.position.z = 0.008; root.add(fo);
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(w + 0.03, h + 0.03, 0.055), 10), new THREE.MeshPhysicalMaterial({ name: 'frontWindowGlass', color: 0x20262a, roughness: 0.03, transparent: true, opacity: 0.38, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3, depthWrite: false, side: THREE.DoubleSide }));
  pane.position.z = -0.004; pane.renderOrder = 2; pane.name = 'frontWindowPane'; root.add(pane);
  const reveal = new THREE.Mesh(frameGeometry(w + 0.01, h + 0.01, 0.006, WALL_T + 0.02, { r: 0.06, rIn: 0.055 }), rubber);
  reveal.position.z = -WALL_T / 2; root.add(reveal);
  return {};
}

export function buildWindows(app, group) {
  const W = OPENINGS.windows;
  const out = {
    kitchen: buildS4(app, group, 'kitchen', 'Kitchen', W.kitchen),
    dinetteExit: buildS4(app, group, 'dinetteExit', 'Dinette (emergency exit)', W.dinetteExit),
    caboverRight: buildS4(app, group, 'caboverRight', 'Cabover passenger', W.caboverRight),
    caboverLeft: buildS4(app, group, 'caboverLeft', 'Cabover driver', W.caboverLeft),
    cabThru: buildCabThru(app, group),
  };
  return out;
}
