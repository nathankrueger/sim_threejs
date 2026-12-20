// Power awnings.
//  SIDE (passenger, 10'5"): cassette-style case under the roof edge with two
//    lateral knuckle arms that unfold horizontally inside the fabric plane; the
//    lead rail travels out on a slight downward pitch.
//  REAR (7'): roller-tube awning over the entry door (photo 8330): main arms
//    pivot from brackets low on the rear corners and telescope, rafter arms fold
//    at a knee, the roller travels out and rotates as fabric unrolls.
// Motion is staged: motor spin-up + unlatch → eased travel → lock → fabric settle.
import * as THREE from 'three';
import { CAMPER, xr } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { extrudeProfile, cylinderBetween, rbox } from '../../core/geom.js';
import { Actuator, ease, seg } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { toneLoop, noiseLoop, playSfx } from '../../core/audio.js';
import { createLight } from '../../core/lights.js';

const C = CAMPER;

// ---------------------------------------------------------------------------
// Fabric texture: graded grey/white bands with wavy edges (photo 5603), bands
// parallel to the roller (U = along roller, V = projection).
let fabricTex = null;
function fabricTexture() {
  if (fabricTex) return fabricTex;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const bands = [['#f2f2ef', 0.11], ['#8e9196', 0.06], ['#f2f2ef', 0.07], ['#b6b9bd', 0.05], ['#f2f2ef', 0.1], ['#6d7075', 0.07], ['#f2f2ef', 0.06], ['#a3a6aa', 0.06],
    ['#f2f2ef', 0.1], ['#8e9196', 0.06], ['#f2f2ef', 0.07], ['#585b60', 0.1], ['#f2f2ef', 0.09]];
  let v = 0;
  for (const [col, hgt] of bands) {
    g.fillStyle = col;
    g.beginPath();
    for (let x = 0; x <= 1024; x += 8) { const y = (v + 0.012 * Math.sin(x / 1024 * Math.PI * 6 + v * 40)) * 512; x === 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
    for (let x = 1024; x >= 0; x -= 8) { const vv = v + hgt; const y = (vv + 0.012 * Math.sin(x / 1024 * Math.PI * 6 + vv * 40)) * 512; g.lineTo(x, y); }
    g.closePath(); g.fill();
    v += hgt;
  }
  // weave texture
  const id = g.getImageData(0, 0, 1024, 512);
  for (let i = 0; i < id.data.length; i += 4) { const n = (Math.random() - 0.5) * 10 + (((i / 4) % 1024) % 3 === 0 ? -6 : 0); id.data[i] += n; id.data[i + 1] += n; id.data[i + 2] += n; }
  g.putImageData(id, 0, 0);
  fabricTex = new THREE.CanvasTexture(c);
  fabricTex.colorSpace = THREE.SRGBColorSpace; fabricTex.anisotropy = 8;
  fabricTex.wrapS = THREE.RepeatWrapping;
  return fabricTex;
}
const glowMats = [];
function fabricMaterial(repeatU = 1, { side = THREE.DoubleSide, tint = 0xffffff, glow = false } = {}) {
  const t = fabricTexture().clone(); t.repeat.set(repeatU, 1); t.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.88, side, color: tint });
  if (glow) { m.emissiveMap = t; m.emissive = new THREE.Color(0xfff6e8); m.emissiveIntensity = 0; glowMats.push(m); }
  return m;
}
/** Two-sided fabric: underside (FrontSide, faces down) striped & sun-translucent; top charcoal. */
function twoSided(sheet, repeatU) {
  sheet.mesh.material = fabricMaterial(repeatU, { side: THREE.FrontSide, glow: true });
  const top = new THREE.Mesh(sheet.geo, fabricMaterial(repeatU, { side: THREE.BackSide, tint: 0x6b6e73 }));
  top.castShadow = true; top.frustumCulled = false;
  sheet.mesh.add(top);
  sheet.top = top;
  return sheet;
}
export function updateFabricGlow(sunElevation) {
  const k = Math.max(0, Math.sin(sunElevation)) * 0.22;
  for (const m of glowMats) m.emissiveIntensity = k;
}

/** Grid fabric sheet updated each frame from a corner function. */
class Sheet {
  constructor(nu, nv, material) {
    this.nu = nu; this.nv = nv;
    this.geo = new THREE.PlaneGeometry(1, 1, nu, nv);
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  /** f(u,v) → [x,y,z] for u,v in [0,1]. */
  update(f) {
    const p = this.geo.attributes.position;
    let i = 0;
    for (let iv = 0; iv <= this.nv; iv++) {
      for (let iu = 0; iu <= this.nu; iu++) {
        const [x, y, z] = f(iu / this.nu, 1 - iv / this.nv);
        p.setXYZ(i++, x, y, z);
      }
    }
    p.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

// Damped settle oscillator (fabric/arms bounce after locking)
class Settle {
  constructor() { this.t = 99; this.amp = 0; }
  kick(amp = 1) { this.t = 0; this.amp = amp; }
  tick(dt) { this.t += dt; return this.amp * Math.exp(-this.t * 3.2) * Math.sin(this.t * 13); }
}

function motorSound(object) {
  const whine = toneLoop({ type: 'sawtooth', frequency: 150, gain: 0.07, filter: { type: 'bandpass', frequency: 900, Q: 2 }, object, zone: 'any', refDistance: 1.4 });
  const gear = noiseLoop({ type: 'white', filters: [{ type: 'bandpass', frequency: 2400, Q: 3 }], gain: 0.05, object, zone: 'any', refDistance: 1.4 });
  return {
    set(on, speed = 1) { whine.setLevel(on ? 1 : 0, 0.08); gear.setLevel(on ? 1 : 0, 0.08); whine.setFreq(120 + speed * 60, 0.1); },
  };
}

// ---------------------------------------------------------------------------
// SIDE AWNING
// ---------------------------------------------------------------------------
function sideAwning(app, group) {
  const L = 125 * 0.0254;                       // 10'5"
  const x0 = xr(4), x1 = x0 + L;
  const zW = C.halfWidth;                        // wall plane
  const yCase = C.roofY - 0.14;
  const P = 2.35;                                // projection when fully out
  const PITCH = THREE.MathUtils.degToRad(8);
  const root = new THREE.Group(); root.name = 'awning.side';
  group.add(root);

  // case: D-profile extruded along X (profile in ZY → use XY then rotate)
  const prof = [[0, -0.085], [0.06, -0.085], [0.105, -0.06], [0.13, -0.01], [0.13, 0.03], [0.1, 0.075], [0.04, 0.09], [0, 0.09]];
  const caseGeo = extrudeProfile(prof, L, { bevel: 0.004, curveSegments: 6 });
  caseGeo.rotateY(-Math.PI / 2); // profile x (outward) → +Z, extrusion → along X
  const caseMesh = new THREE.Mesh(caseGeo, mat('powderWhite'));
  caseMesh.position.set((x0 + x1) / 2, yCase, zW + 0.003); caseMesh.name = 'sideAwningCase';
  caseMesh.castShadow = caseMesh.receiveShadow = true;
  root.add(caseMesh);
  const capGeo = new THREE.SphereGeometry(0.1, 16, 12, 0, Math.PI);
  for (const [xe, dir] of [[x0, -1], [x1, 1]]) {
    const cap = rbox(0.05, 0.19, 0.145, mat('powderWhite'), { r: 0.03 });
    cap.position.set(xe + dir * 0.02, yCase, zW + 0.074);
    root.add(cap);
  }
  // lead rail
  const rail = new THREE.Group();
  root.add(rail);
  const railBar = rbox(L - 0.06, 0.06, 0.05, mat('trimAluminum'), { r: 0.012 });
  rail.add(railBar);
  const railCap = rbox(L - 0.04, 0.02, 0.055, mat('powderWhite'), { r: 0.008 });
  railCap.position.y = 0.035; rail.add(railCap);
  const ledLens = new THREE.Mesh(new THREE.BoxGeometry(L - 0.2, 0.006, 0.012), new THREE.MeshStandardMaterial({ color: 0xfafafa }));
  ledLens.position.set(0, -0.032, 0.0); rail.add(ledLens);
  // valance flap
  const valance = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.07, 0.12), fabricMaterial(3));
  valance.material.map.offset.y = 0.62;
  valance.position.set(0, -0.08, 0.026); valance.rotation.y = 0;
  rail.add(valance);
  // fabric
  const sheet = twoSided(new Sheet(24, 14, fabricMaterial(3)), 3);
  root.add(sheet.mesh);
  // knuckle arms (rear & front)
  const armMat = mat('trimAluminum');
  const arms = [];
  for (const [xa, dir] of [[x0 + 0.22, 1], [x1 - 0.22, -1]]) {
    const inner = cylinderBetween([0, 0, 0], [0, 0.1, 0], 0.018, armMat);
    const outer = cylinderBetween([0, 0, 0], [0, 0.1, 0], 0.016, armMat);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), mat('plasticBlack'));
    const shoulder = rbox(0.08, 0.07, 0.05, mat('powderWhite'), { r: 0.01 });
    shoulder.position.set(xa, yCase - 0.06, zW + 0.04);
    root.add(inner, outer, elbow, shoulder);
    arms.push({ xa, dir, inner, outer, elbow });
  }
  const L1 = 1.28, L2 = 1.28;
  const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
  const placeCyl = (m, a, b) => { _d.copy(b).sub(a); const len = _d.length(); m.position.copy(a).addScaledVector(_d, 0.5); m.quaternion.setFromUnitVectors(_up, _d.normalize()); m.scale.set(1, Math.max(0.001, len / 0.1), 1); };

  const settle = new Settle();
  let ext = 0;
  const pose = (d, wob = 0) => {
    // pivot plane: from shoulder (wall) out along +Z tilted down by PITCH
    const out = new THREE.Vector3(0, -Math.sin(PITCH), Math.cos(PITCH));
    const base = new THREE.Vector3(0, yCase - 0.055, zW + 0.06);
    const railPos = base.clone().addScaledVector(out, d + 0.07);
    railPos.y += wob * 0.025 * Math.min(1, d);
    rail.position.set((x0 + x1) / 2, railPos.y, railPos.z);
    rail.rotation.x = -PITCH * Math.min(1, d / 0.3);
    // fabric from roller slot (in case) to rail top-back edge
    const rollerY = yCase - 0.02, rollerZ = zW + 0.085;
    const sag = 0.035 * Math.min(1, d) + wob * 0.03;
    sheet.update((u, v) => {
      const x = x0 + 0.04 + u * (L - 0.08);
      const y = THREE.MathUtils.lerp(rollerY, railPos.y + 0.02, v) - sag * Math.sin(Math.PI * v) * (0.6 + 0.4 * Math.sin(Math.PI * u));
      const z = THREE.MathUtils.lerp(rollerZ, railPos.z - 0.02, v);
      return [x, y, z];
    });
    sheet.mesh.visible = d > 0.03;
    // arms: shoulder A at (xa, base), rail pivot B at (xa, railPos)
    for (const a of arms) {
      const A = new THREE.Vector3(a.xa, base.y, base.z);
      const B = new THREE.Vector3(a.xa, railPos.y + 0.0, railPos.z - 0.03);
      const dist = A.distanceTo(B);
      const half = dist / 2;
      const s = Math.sqrt(Math.max(0, L1 * L1 - half * half));
      const mid = A.clone().lerp(B, 0.5);
      const E = mid.clone(); E.x += a.dir * s; E.y -= 0.01;
      placeCyl(a.inner, A, E); placeCyl(a.outer, E, B);
      a.elbow.position.copy(E);
      const vis = d > 0.02; a.inner.visible = a.outer.visible = a.elbow.visible = vis;
    }
  };
  const motor = motorSound(caseMesh);
  const light = createLight({
    id: 'ext.awningLed.side', label: 'Side awning LED light', group: 'Lights', parent: rail, position: [0, -0.06, 0.05],
    kind: 'spot', color: 0xfff1d8, intensity: 6, distance: 9, angle: 1.15, penumbra: 0.9, target: [0, -3, 1.4], lenses: [ledLens], lensGlow: 3,
  });
  const act = new Actuator({
    duration: 11, ease: ease.linear,
    apply: (t) => {
      const unl = seg(t, 0, 0.05);
      const travel = ease.inOutCubic(seg(t, 0.05, 1));
      ext = unl * 0.02 + travel * (P - 0.02);
    },
    onStart: () => { motor.set(true, 1); playSfx('click', caseMesh, { zone: 'any' }); },
    onArrive: (v) => { motor.set(false); playSfx('thunk', caseMesh, { zone: 'any', volume: 0.6 }); if (v === 1) settle.kick(1); else settle.kick(0.25); },
  });
  app.onUpdate((dt) => { const w = settle.tick(dt); pose(ext, w); if (act.moving) motor.set(true, 1 + Math.sin(app.time * 9) * 0.05); });
  pose(0);
  const api = {
    extend: () => act.open(), retract: () => act.close(),
    stop: () => { act.set(act.raw, { instant: true }); act.moving = false; motor.set(false); },
    toggle: () => act.toggle(), state: () => (act.moving ? (act.target > act.raw ? 'Extending' : 'Retracting') : act.raw > 0.99 ? 'Out' : act.raw < 0.01 ? 'In' : `Stopped ${Math.round(act.raw * 100)}%`),
  };
  app.devices['awning.side'] = api;
  registerInteractable([caseMesh, railBar, railCap, sheet.mesh, valance], {
    id: 'awning.side', label: "Side power awning (10'5\")", group: 'Awnings',
    action: () => api.toggle(), state: api.state, verb: () => (act.target > 0.5 ? 'Retract' : 'Extend'),
    extra: [{ label: 'Out', action: api.extend }, { label: 'Stop', action: api.stop }, { label: 'In', action: api.retract }],
  });
  return { act, api, light };
}

// ---------------------------------------------------------------------------
// REAR AWNING
// ---------------------------------------------------------------------------
function rearAwning(app, group) {
  const W = 2.12;                                  // 7' fabric width (z)
  const zc = 0.02;
  const xW = C.rearWallX;
  const yRail = C.roofY - 0.11;                    // fabric rail on the wall
  const yPivot = C.wingBottomY + 0.0;              // main-arm lower brackets
  const yTop = C.roofY - 0.2;                      // rafter top brackets
  const zArm = 1.1;                                // arm planes at ±zArm
  const R0 = new THREE.Vector3(xW - 0.095, C.roofY - 0.085, 0); // roller retracted center (x,y)
  const PR = 1.75, DROP = 0.26;                    // projection and drop when out
  const root = new THREE.Group(); root.name = 'awning.rear';
  group.add(root);

  // fabric rail + weather guard on the wall
  const railFixed = rbox(0.035, 0.05, W + 0.16, mat('powderWhite'), { r: 0.01 });
  railFixed.position.set(xW - 0.02, yRail, zc);
  root.add(railFixed);
  const ledLens = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, W - 0.2), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  ledLens.position.set(xW - 0.03, yRail - 0.034, zc); root.add(ledLens);
  // roller tube with vinyl cover + end caps
  const roller = new THREE.Group();
  root.add(roller);
  const rollMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, W + 0.08, 28), fabricMaterial(1));
  rollMesh.rotation.x = Math.PI / 2; rollMesh.castShadow = true;
  roller.add(rollMesh);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0635, 0.0635, W + 0.06, 28, 1, true, 0, 0.5), new THREE.MeshStandardMaterial({ color: 0x585b60, roughness: 0.8, side: THREE.DoubleSide }));
  stripe.rotation.x = Math.PI / 2; roller.add(stripe);
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 24), mat('powderWhite'));
    cap.rotation.x = Math.PI / 2; cap.position.z = s * (W / 2 + 0.06); roller.add(cap);
  }
  const fabric = twoSided(new Sheet(18, 16, fabricMaterial(1)), 1);
  root.add(fabric.mesh);
  // arms
  const armMat = mat('powderWhite');
  const arms = [];
  for (const s of [-1, 1]) {
    const z = zc + s * zArm;
    const bracket = rbox(0.06, 0.12, 0.08, armMat, { r: 0.01 }); bracket.position.set(xW - 0.033, yPivot, z); root.add(bracket);
    const topBr = rbox(0.06, 0.08, 0.06, armMat, { r: 0.01 }); topBr.position.set(xW - 0.033, yTop, z); root.add(topBr);
    const mainOuter = cylinderBetween([0, 0, 0], [0, 0.1, 0], 0.024, armMat);
    const mainInner = cylinderBetween([0, 0, 0], [0, 0.1, 0], 0.017, mat('trimAluminum'));
    const raf1 = cylinderBetween([0, 0, 0], [0, 0.1, 0], 0.015, armMat);
    const raf2 = cylinderBetween([0, 0, 0], [0, 0.1, 0], 0.011, mat('trimAluminum'));
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), mat('plasticBlack'));
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), mat('plasticBlack'));
    root.add(mainOuter, mainInner, raf1, raf2, knee, elbow);
    arms.push({ z, s, mainOuter, mainInner, raf1, raf2, knee, elbow });
  }
  const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
  const placeCyl = (m, a, b) => { _d.copy(b).sub(a); const len = _d.length(); m.position.copy(a).addScaledVector(_d, 0.5); m.quaternion.setFromUnitVectors(_up, _d.normalize()); m.scale.set(1, Math.max(0.001, len / 0.1), 1); };
  const settle = new Settle();
  let ext = 0, rollAngle = 0, lastLen = 0;
  const pose = (e, wob = 0) => {
    // roller path: arc out & down (eased), wobble at the end
    const rx = R0.x - e * PR;
    const ry = R0.y - DROP * Math.pow(e, 1.4) + wob * 0.03 * e;
    roller.position.set(rx, ry, zc);
    // roller rotation follows unrolled length
    const len = Math.hypot(rx - (xW - 0.02), ry - yRail);
    rollAngle += (len - lastLen) / 0.06; lastLen = len;
    rollMesh.rotation.y = rollAngle; stripe.rotation.y = rollAngle;
    // fabric from wall rail to the roller's top tangent
    const sag = 0.05 * e + wob * 0.04;
    fabric.update((u, v) => {
      const z = zc + (u - 0.5) * W;
      const x = THREE.MathUtils.lerp(xW - 0.03, rx, v);
      const y = THREE.MathUtils.lerp(yRail, ry + 0.055, v) - sag * Math.sin(Math.PI * v) * (0.5 + 0.5 * Math.sin(Math.PI * u));
      return [x, y, z];
    });
    fabric.mesh.visible = e > 0.01;
    for (const a of arms) {
      const pivot = new THREE.Vector3(xW - 0.03, yPivot, a.z);
      const end = new THREE.Vector3(rx, ry, a.z + a.s * 0.0);
      const dir = end.clone().sub(pivot); const dl = dir.length(); dir.normalize();
      const outerEnd = pivot.clone().addScaledVector(dir, Math.min(dl, 1.25));
      placeCyl(a.mainOuter, pivot, outerEnd);
      placeCyl(a.mainInner, pivot.clone().addScaledVector(dir, Math.min(dl, 1.25) - 0.05), end);
      // telescoping brace: top bracket → 55% point of the main arm
      const A = new THREE.Vector3(xW - 0.03, yTop, a.z + a.s * 0.03);
      const M = pivot.clone().lerp(end, 0.55); M.z += a.s * 0.03;
      const bd = M.clone().sub(A); const bl = bd.length(); bd.normalize();
      placeCyl(a.raf1, A, A.clone().addScaledVector(bd, Math.min(bl, 0.68)));
      placeCyl(a.raf2, M.clone().addScaledVector(bd, -Math.min(bl, 0.68)), M);
      a.knee.position.copy(M);
      a.elbow.position.copy(end);
    }
  };
  const motor = motorSound(railFixed);
  const light = createLight({
    id: 'ext.awningLed.rear', label: 'Rear awning LED light', group: 'Lights', parent: root, position: [xW - 0.1, yRail - 0.06, zc],
    kind: 'spot', color: 0xfff1d8, intensity: 5, distance: 8, angle: 1.1, penumbra: 0.9, target: [xW - 1.6, 0, zc], lenses: [ledLens], lensGlow: 3,
  });
  const act = new Actuator({
    duration: 9, ease: ease.linear,
    apply: (t) => { ext = ease.inOutCubic(seg(t, 0.04, 1)) * 0.995 + seg(t, 0, 0.04) * 0.005; },
    onStart: () => { motor.set(true, 1); playSfx('click', railFixed, { zone: 'any' }); },
    onArrive: (v) => { motor.set(false); playSfx('thunk', railFixed, { zone: 'any', volume: 0.6 }); settle.kick(v === 1 ? 1 : 0.2); },
  });
  app.onUpdate((dt) => { const w = settle.tick(dt); pose(ext, w); });
  pose(0);
  const api = {
    extend: () => act.open(), retract: () => act.close(),
    stop: () => { act.set(act.raw, { instant: true }); act.moving = false; motor.set(false); },
    toggle: () => act.toggle(), state: () => (act.moving ? (act.target > act.raw ? 'Extending' : 'Retracting') : act.raw > 0.99 ? 'Out' : act.raw < 0.01 ? 'In' : `Stopped ${Math.round(act.raw * 100)}%`),
  };
  app.devices['awning.rear'] = api;
  registerInteractable([rollMesh, stripe, railFixed, fabric.mesh], {
    id: 'awning.rear', label: "Rear power awning (7')", group: 'Awnings',
    action: () => api.toggle(), state: api.state, verb: () => (act.target > 0.5 ? 'Retract' : 'Extend'),
    extra: [{ label: 'Out', action: api.extend }, { label: 'Stop', action: api.stop }, { label: 'In', action: api.retract }],
  });
  return { act, api, light };
}

export function buildAwnings(app, group) {
  app.onUpdate(() => updateFabricGlow(app.sunElevation ?? 0.5));
  return { side: sideAwning(app, group), rear: rearAwning(app, group) };
}
