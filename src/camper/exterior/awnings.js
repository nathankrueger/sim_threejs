// Power awnings, rebuilt from the photos.
//  SIDE (passenger, 10'5"; 2824, 1370, 9458): white round roller cover with cream
//    end caps, a white lead rail under it, and two lateral arms folded flat
//    along the wall that open horizontally as the rail travels out.
//  REAR (7'; 5813 stowed, 8330 out): white-wrapped roller between two cream arm
//    heads. Each side is a flat-channel scissor: the lower arm slides in a wall
//    channel, crosses the brace that hangs from the top bracket, and a second
//    parallel pair carries the roller; a gas strut runs to the elbow.
// Motion is staged: motor spin-up + unlatch → eased travel → lock → fabric settle.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox } from '../../core/geom.js';
import { Actuator, ease, seg } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { toneLoop, noiseLoop, playSfx } from '../../core/audio.js';
import { createLight } from '../../core/lights.js';
import { markDynamic } from './merge.js';
import { bodyHalfWidth, rearOut } from './contour.js';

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
  if (glow) { m.emissiveMap = t; m.emissive = new THREE.Color(0xfff6e8); m.emissiveIntensity = 0; glowMats.push(m); markDynamic(m); }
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

const creamMat = () => (creamMat.m ||= new THREE.MeshStandardMaterial({ color: 0xe6e1d2, roughness: 0.5 })); // aged ABS end caps
const whiteVinyl = () => (whiteVinyl.m ||= new THREE.MeshStandardMaterial({ color: 0xf0efea, roughness: 0.62 }));

/** N flat bars of one cross-section drawn as a single instanced mesh. */
class Bars {
  constructor(n, wide, thick, material) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(wide, 1, thick), material, n);
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    markDynamic(this.mesh);
    this.m = new THREE.Matrix4(); this.x = new THREE.Vector3(); this.y = new THREE.Vector3(); this.z = new THREE.Vector3(); this.c = new THREE.Vector3();
  }
  /** bar i from a to b; `face` = direction its thin side looks at. */
  set(i, a, b, face) {
    const L = Math.max(1e-3, a.distanceTo(b));
    this.y.copy(b).sub(a).divideScalar(L);
    this.x.crossVectors(this.y, face).normalize(); this.z.crossVectors(this.x, this.y);
    this.m.makeBasis(this.x, this.y.clone().multiplyScalar(L), this.z).setPosition(this.c.copy(a).add(b).multiplyScalar(0.5));
    this.mesh.setMatrixAt(i, this.m); this.mesh.instanceMatrix.needsUpdate = true;
  }
}

function awningApi(app, id, act, motor) {
  const api = {
    extend: () => act.open(), retract: () => act.close(),
    stop: () => { act.set(act.raw, { instant: true }); act.moving = false; motor.set(false); },
    toggle: () => act.toggle(), state: () => (act.moving ? (act.target > act.raw ? 'Extending' : 'Retracting') : act.raw > 0.99 ? 'Out' : act.raw < 0.01 ? 'In' : `Stopped ${Math.round(act.raw * 100)}%`),
  };
  app.devices[id] = api;
  return api;
}
const extras = (api) => [{ label: 'Out', action: api.extend }, { label: 'Stop', action: api.stop }, { label: 'In', action: api.retract }];

// ---------------------------------------------------------------------------
// SIDE AWNING
// ---------------------------------------------------------------------------
function sideAwning(app, group) {
  const x0 = -1.725, x1 = 1.150, L = x1 - x0;     // between the caps (5546, 2824, 9458, 1370)
  // one flat unit 15 cm high: the cover from y 3.23 down to 3.15, a dark line, and right under it, almost flush, the folded arms down to 3.08. The range vent below it stays free (9458, 5546)
  const yTube = 3.190, R = 0.040;
  const zW = bodyHalfWidth(0, yTube);             // wall at the awning line
  const zT = 1.320;                               // middle of the cover's round front, which reaches z 1.36
  const yArm = 3.1135, P = 2.35;                   // lateral arm plane, projection
  const PITCH = THREE.MathUtils.degToRad(8);
  const root = new THREE.Group(); root.name = 'awning.side';
  group.add(root);
  const white = mat('powderWhite');

  // roller cover: round front, flat back against the wall
  const sec = new THREE.Shape();
  sec.absarc(0, 0, R, -Math.PI / 2, Math.PI / 2, false); // u = outward, v = up
  sec.lineTo(zW + 0.004 - zT, R * 0.86); sec.lineTo(zW + 0.004 - zT, -R); sec.closePath();
  const tubeGeo = new THREE.ExtrudeGeometry(sec, { depth: L, bevelEnabled: false, curveSegments: 28 });
  tubeGeo.rotateY(-Math.PI / 2);                  // outward → +Z, length → −X
  const caseMesh = new THREE.Mesh(tubeGeo, whiteVinyl());
  caseMesh.position.set(x1, yTube, zT); caseMesh.name = 'sideAwningCase';
  caseMesh.castShadow = caseMesh.receiveShadow = true;
  root.add(caseMesh);
  // cream end caps: a sleeve over the cover and the arms' ends, 19 cm high (2824)
  for (const [xe, dir] of [[x0, -1], [x1, 1]]) {
    const cap = rbox(0.125, 0.19, 0.158, creamMat(), { r: 0.045 });
    cap.position.set(xe + dir * 0.0375, 3.155, zW + 0.092); cap.castShadow = true; root.add(cap);
    const foot = rbox(0.22, 0.012, 0.05, white, { r: 0.004 }); foot.position.set(xe - dir * 0.09, yArm - 0.046, zW + 0.03); root.add(foot); // wall bracket under each end
  }
  // lead rail (travels): white bar that hides in the cover when stowed, LED strip in its underside
  const rail = markDynamic(new THREE.Group());
  root.add(rail);
  const railBar = rbox(L - 0.1, 0.052, 0.058, whiteVinyl(), { r: 0.016 }); railBar.castShadow = true; rail.add(railBar);
  const ledLens = new THREE.Mesh(new THREE.BoxGeometry(L - 0.3, 0.004, 0.012), new THREE.MeshStandardMaterial({ color: 0xfafafa }));
  ledLens.position.set(0, -0.027, 0.012); rail.add(ledLens);
  // fabric
  const sheet = twoSided(new Sheet(24, 14, fabricMaterial(3)), 3);
  root.add(markDynamic(sheet.mesh));
  // lateral arms: shoulder near each end, elbows meet near the middle when folded
  const inner = new Bars(2, 0.030, 0.064, white), outer = new Bars(2, 0.030, 0.066, white);
  const elbows = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.026, 0.026, 0.060, 18), creamMat(), 2);
  elbows.castShadow = true; elbows.frustumCulled = false; markDynamic(elbows);
  root.add(inner.mesh, outer.mesh, elbows);
  const arms = [[x0 + 0.02, -0.44], [x1 - 0.03, -0.36]].map(([xa, xe]) => ({ xa, dir: Math.sign(xe - xa), L: Math.abs(xe - xa) }));      // folded, their elbows leave a gap of 8 cm above the kitchen window (9458)
  const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4();

  const settle = new Settle();
  let ext = 0;
  const pose = (d, wob = 0) => {
    const k = Math.min(1, d / 0.25);
    const ry = yTube - 0.004 - Math.sin(PITCH) * d + wob * 0.025 * Math.min(1, d);
    const rz = zT - 0.025 + Math.cos(PITCH) * d;
    rail.position.set((x0 + x1) / 2, ry, rz);
    rail.rotation.x = -PITCH * k;
    const sag = 0.035 * Math.min(1, d) + wob * 0.03;
    if (d > 0.03) sheet.update((u, v) => [
      x0 + 0.06 + u * (L - 0.12),
      THREE.MathUtils.lerp(yTube - 0.02, ry + 0.02, v) - sag * Math.sin(Math.PI * v) * (0.6 + 0.4 * Math.sin(Math.PI * u)),
      THREE.MathUtils.lerp(zT + 0.01, rz, v)]);
    sheet.mesh.visible = d > 0.03;
    arms.forEach((a, i) => {
      const A = new THREE.Vector3(a.xa, yArm, zW + 0.082);                       // shoulder on the wall
      const B = new THREE.Vector3(a.xa + a.dir * 0.02, THREE.MathUtils.lerp(yArm, ry - 0.012, k), rz + THREE.MathUtils.lerp(0.044, -0.040, k));
      const half = A.distanceTo(B) / 2, s = Math.sqrt(Math.max(0, a.L * a.L - half * half));
      const E = A.clone().lerp(B, 0.5); E.x += a.dir * s;
      inner.set(i, A, E, UP); outer.set(i, E, B, UP);
      elbows.setMatrixAt(i, _m.makeTranslation(E.x, E.y, E.z));
    });
    elbows.instanceMatrix.needsUpdate = true;
  };
  const motor = motorSound(caseMesh);
  const light = createLight({
    id: 'ext.awningLed.side', label: 'Side awning LED light', group: 'Lights', parent: rail, position: [0, -0.115, 0.05],
    kind: 'spot', color: 0xfff1d8, intensity: 6, distance: 9, angle: 1.15, penumbra: 0.9, target: [0, -3, 1.4], lenses: [ledLens], lensGlow: 3,
  });
  const act = new Actuator({
    duration: 11, ease: ease.linear,
    apply: (t) => { ext = seg(t, 0, 0.05) * 0.02 + ease.inOutCubic(seg(t, 0.05, 1)) * (P - 0.02); },
    onStart: () => { motor.set(true, 1); playSfx('click', caseMesh, { zone: 'any' }); },
    onArrive: (v) => { motor.set(false); playSfx('thunk', caseMesh, { zone: 'any', volume: 0.6 }); settle.kick(v === 1 ? 1 : 0.25); },
  });
  let lastE = -1, lastW = 0;
  app.onUpdate((dt) => { const w = settle.tick(dt); if (ext !== lastE || Math.abs(w - lastW) > 1e-4) { pose(ext, w); lastE = ext; lastW = w; } if (act.moving) motor.set(true, 1 + Math.sin(app.time * 9) * 0.05); });
  pose(0);
  const api = awningApi(app, 'awning.side', act, motor);
  registerInteractable([caseMesh, railBar, sheet.mesh, inner.mesh, outer.mesh], {
    id: 'awning.side', label: "Side power awning (10'5\")", group: 'Awnings',
    action: () => api.toggle(), state: api.state, verb: () => (act.target > 0.5 ? 'Retract' : 'Extend'), extra: extras(api),
  });
  return { act, api, light };
}

// ---------------------------------------------------------------------------
// REAR AWNING
// ---------------------------------------------------------------------------
function rearAwning(app, group) {
  const zA = [-1.000, 0.950];                      // arm planes (photo 5813)
  const zc = (zA[0] + zA[1]) / 2, W = zA[1] - zA[0] - 0.24;
  const xw = C.rearWallX - rearOut(1);             // outer rear-wall zones carry the arms
  const at = (u, y, z) => new THREE.Vector3(xw - u, y, z);
  const root = new THREE.Group(); root.name = 'awning.rear';
  group.add(root);
  const white = mat('powderWhite'), vinyl = whiteVinyl();
  const Rst = 0.054, Rout = 0.036;                 // roller radius wound / unwound

  // linkage (side plane: u outward, y up). T fixed, S slides, X = scissor pivot.
  const U0 = 0.05, yT = 2.878, a1 = 0.54, b1 = 0.529, LA = 1.15, LB = 0.826, LC = 1.22;
  const link = (e) => {
    const th = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(1.2, 49.2, e));
    const sa = (b1 * Math.sin(th)) / a1, ca = Math.sqrt(1 - sa * sa);
    const S = [0, yT - b1 * Math.cos(th) - a1 * ca], E = [LB * Math.sin(th), yT - LB * Math.cos(th)];
    const X = [b1 * Math.sin(th), yT - b1 * Math.cos(th)], Pk = [S[0] + LA * sa, S[1] + LA * ca];
    const Q = [Pk[0] + E[0] - X[0], Pk[1] + E[1] - X[1]], H = [E[0] + LC * sa, E[1] + LC * ca];
    return { S, E, Pk, Q, H, tilt: Math.atan2(sa, ca) };
  };
  const rest = link(0);

  // fixed: cream fabric rail under the roof edge + LED strip, wall channels, brackets
  const yRail = 3.323;
  const railFixed = rbox(0.024, 0.036, W + 0.2, vinyl, { r: 0.008 });
  railFixed.position.set(xw - 0.012, yRail, zc); root.add(railFixed);
  const ledLens = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.005, W - 0.2), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  ledLens.position.set(xw - 0.014, yRail - 0.022, zc); root.add(ledLens);
  for (const z of zA) {
    const y0 = 1.50, y1 = 3.12, H = y1 - y0;
    const ch = [rbox(0.008, H, 0.07, white, { r: 0.003 }), rbox(0.03, H, 0.006, white, { r: 0.002 }), rbox(0.03, H, 0.006, white, { r: 0.002 })];
    ch[0].position.set(xw - 0.006, (y0 + y1) / 2, z); ch[1].position.set(xw - 0.02, (y0 + y1) / 2, z - 0.032); ch[2].position.set(xw - 0.02, (y0 + y1) / 2, z + 0.032);
    const br = rbox(0.04, 0.05, 0.1, white, { r: 0.01 }); br.position.set(xw - 0.021, y0 - 0.01, z);            // bottom bracket
    const lug = rbox(0.05, 0.05, 0.05, white, { r: 0.01 }); lug.position.set(xw - 0.03, yT, z); root.add(...ch, br, lug);
    for (const dz of [-0.03, 0.03]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 6), mat('steelGalv')); b.rotation.z = Math.PI / 2; b.position.set(xw - 0.044, y0 - 0.01, z + dz); root.add(b); }
  }
  // roller: white weather wrap when stowed, charcoal fabric once it unrolls
  const roller = markDynamic(new THREE.Group()); root.add(roller);
  const rollMat = markDynamic(new THREE.MeshStandardMaterial({ color: 0xf0efea, roughness: 0.75 }));
  const rollMesh = markDynamic(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, W + 0.03, 30), rollMat));
  rollMesh.rotation.x = Math.PI / 2; rollMesh.castShadow = rollMesh.receiveShadow = true; roller.add(rollMesh);
  for (const s of [-1, 1]) { // end cap collar + spring housing
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.03, 26), mat('trimAluminum')); col.rotation.x = Math.PI / 2; col.position.z = s * (W / 2 + 0.03); roller.add(col);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 26), vinyl); cap.rotation.x = Math.PI / 2; cap.position.z = s * (W / 2 + 0.056); roller.add(cap);
  }
  const wrapCol = new THREE.Color(0xf0efea), outCol = new THREE.Color(0x55585d);
  const flap = markDynamic(new THREE.Mesh(new THREE.PlaneGeometry(W - 0.05, 0.2), new THREE.MeshStandardMaterial({ color: 0x5a5d62, roughness: 0.9, side: THREE.DoubleSide })));
  flap.rotation.y = -Math.PI / 2; root.add(flap); flap.castShadow = true;
  // arm heads: rounded housing that swallows the roller end and tapers onto the arm
  const hs = new THREE.Shape();
  hs.absarc(0, 0, 0.056, -0.25, Math.PI + 0.25, false);
  hs.quadraticCurveTo(-0.05, -0.1, -0.03, -0.17); hs.lineTo(0.03, -0.17); hs.quadraticCurveTo(0.05, -0.1, 0.0543, -0.0139); hs.closePath();
  const headGeo = new THREE.ExtrudeGeometry(hs, { depth: 0.074, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.014, bevelSegments: 5, curveSegments: 18 });
  headGeo.translate(0, 0, -0.037);
  const heads = new THREE.InstancedMesh(headGeo, creamMat(), 2); heads.castShadow = heads.receiveShadow = true; heads.frustumCulled = false; root.add(markDynamic(heads));

  const fabric = twoSided(new Sheet(18, 16, fabricMaterial(1)), 1);
  root.add(markDynamic(fabric.mesh));
  const lowArm = new Bars(2, 0.05, 0.022, white), brace = new Bars(4, 0.042, 0.02, white), outArm = new Bars(2, 0.074, 0.034, white);
  const strut = new Bars(2, 0.009, 0.009, mat('plasticBlack'));
  root.add(lowArm.mesh, brace.mesh, outArm.mesh, strut.mesh);

  const settle = new Settle(), Zp = new THREE.Vector3(0, 0, 1), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  let ext = 0, rollAngle = 0, lastLen = 0;
  const pose = (e, wob = 0) => {
    const k = link(Math.max(0, e + wob * 0.012));
    const lift = 3.280 - rest.H[1];                  // roller axis height when stowed
    const hx = xw - U0 - k.H[0], hy = k.H[1] + lift * (1 - e * 0.35);
    // the two parallel arm layers sit side by side across the channel
    zA.forEach((z, i) => {
      const s = i ? 1 : -1, p = (q, dz) => at(U0 + q[0], q[1], z + dz);
      lowArm.set(i, p(k.S, -s * 0.014), p(k.Pk, -s * 0.014), Zp);
      brace.set(i * 2, p([0, yT], s * 0.009), p(k.E, s * 0.009), Zp);
      brace.set(i * 2 + 1, p(k.Pk, s * 0.009), p(k.Q, s * 0.009), Zp);
      const eb = p(k.E, s * 0.036), hd = new THREE.Vector3(hx, hy, z + s * 0.036);
      outArm.set(i, eb, hd.clone().lerp(eb, 0.1), Zp);
      strut.set(i, at(0.022, yT - 0.42, z), p([k.E[0] - 0.028, k.E[1] + 0.02], 0), Zp); // hides behind the folded arms
      _q.setFromAxisAngle(Zp, k.tilt); heads.setMatrixAt(i, _m.compose(new THREE.Vector3(hx, hy, z + s * 0.012), _q, one));
    });
    heads.instanceMatrix.needsUpdate = true;
    roller.position.set(hx, hy, zc);
    const r = THREE.MathUtils.lerp(Rst, Rout, Math.min(1, e * 1.1));
    rollMesh.scale.set(r, 1, r);
    rollMat.color.lerpColors(wrapCol, outCol, seg(e, 0.06, 0.2));
    const len = Math.hypot(hx - xw, hy - yRail);
    rollAngle += (len - lastLen) / r; lastLen = len; rollMesh.rotation.y = rollAngle;
    const sag = 0.05 * e + wob * 0.04;
    fabric.mesh.visible = e > 0.02; flap.visible = e > 0.12;
    if (fabric.mesh.visible) fabric.update((u, v) => [
      THREE.MathUtils.lerp(xw - 0.02, hx, v),
      THREE.MathUtils.lerp(yRail, hy + r, v) - sag * Math.sin(Math.PI * v) * (0.5 + 0.5 * Math.sin(Math.PI * u)),
      zc + (u - 0.5) * W]);
    const drop = 0.2 * seg(e, 0.12, 0.4);
    flap.scale.y = Math.max(0.01, drop / 0.2); flap.position.set(hx - r - 0.003, hy - drop / 2, zc);
  };
  const motor = motorSound(railFixed);
  const light = createLight({
    id: 'ext.awningLed.rear', label: 'Rear awning LED light', group: 'Lights', parent: root, position: [xw - 0.1, yRail - 0.06, zc],
    kind: 'spot', color: 0xfff1d8, intensity: 5, distance: 8, angle: 1.1, penumbra: 0.9, target: [xw - 1.6, 0, zc], lenses: [ledLens], lensGlow: 3,
  });
  const act = new Actuator({
    duration: 9, ease: ease.linear,
    apply: (t) => { ext = ease.inOutCubic(seg(t, 0.04, 1)) * 0.995 + seg(t, 0, 0.04) * 0.005; },
    onStart: () => { motor.set(true, 1); playSfx('click', railFixed, { zone: 'any' }); },
    onArrive: (v) => { motor.set(false); playSfx('thunk', railFixed, { zone: 'any', volume: 0.6 }); settle.kick(v === 1 ? 1 : 0.2); },
  });
  let lastE = -1, lastW = 0;
  app.onUpdate((dt) => { const w = settle.tick(dt); if (ext !== lastE || Math.abs(w - lastW) > 1e-4) { pose(ext, w); lastE = ext; lastW = w; } });
  pose(0);
  const api = awningApi(app, 'awning.rear', act, motor);
  registerInteractable([rollMesh, railFixed, fabric.mesh, heads, outArm.mesh], {
    id: 'awning.rear', label: "Rear power awning (7')", group: 'Awnings',
    action: () => api.toggle(), state: api.state, verb: () => (act.target > 0.5 ? 'Retract' : 'Extend'), extra: extras(api),
  });
  return { act, api, light };
}

export function buildAwnings(app, group) {
  app.onUpdate(() => updateFabricGlow(app.sunElevation ?? 0.5));
  return { side: sideAwning(app, group), rear: rearAwning(app, group) };
}
