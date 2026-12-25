// Power awnings, rebuilt from the photos.
//  SIDE (passenger, 10'5"; stowed 2824, 1370, 9458; out: the owner's night photo of 2026-12-24): a Carefree
//    Latitude. The roller rides out in front, between two cream heads, and the cloth unrolls behind it from a
//    rail on the wall (Northern Lite's manual for it, 070005-301). Two arms hinge on plates under that rail,
//    fold flat along the wall below the roller and hold the heads from below: never above the cloth. Light strips
//    lie under the arms and along the roll.
//  REAR (7'; 5813, 5683, 2824 stowed, 8330 out): white-wrapped roller between two
//    cream arm heads. Each side is a scissor in a wall channel: a pair of slide bars
//    runs in the channel, the brace that hangs from the channel's top passes between
//    them, a second brace carries on from their upper ends, and the wide outer arm, a
//    U-shaped profile that swallows all of them when folded, holds the roller. A gas
//    strut runs from the wall to the elbow. Light strips: along the roll and under the cloth's rail on the wall.
// Motion is staged: motor spin-up + unlatch → eased travel → lock → fabric settle.
import * as THREE from 'three';
import { far } from '../../core/far.js';
import { CAMPER } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, tube, mergeGeometries } from '../../core/geom.js';
import { Actuator, ease, seg } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { toneLoop, noiseLoop, playSfx } from '../../core/audio.js';
import { createLight, lampDaylight } from '../../core/lights.js';
import { put as write, STRIP } from '../../core/shaderdata.js';
import { signalGain } from '../../core/outgain.js';
import { markDynamic } from './merge.js';
import { bodyHalfWidth, rearOut } from './contour.js';
import { roundQuad, ringLoft } from './util.js';
import { pipe, boltGeo } from './rear-fittings.js';
import { softEdges } from './rear-steps.js';

const C = CAMPER;

// ---------------------------------------------------------------------------
// Fabric, both sides of the picture in metres: the tones and the ripple of the stripes' edges, 12 cm long and 8 mm high (they come off one loom), after 5603; where the stripes lie after
// the owner's night photo of 2026-12-24, which shows both cloths whole: measured along the solved cloth, the two agree to 3 cm.
const CLOTH = { wide: 1.2, long: 2.35 };
let fabricTex = null;
function fabricTexture() {
  if (fabricTex) return fabricTex;
  const W = 1024, H = 2048, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  far('awningCloth', [CLOTH.long], (px) => g.putImageData(new ImageData(px, W, H), 0, 0));                    // painted by another core
  fabricTex = new THREE.CanvasTexture(c);
  fabricTex.colorSpace = THREE.SRGBColorSpace; fabricTex.anisotropy = 8;
  fabricTex.wrapS = THREE.RepeatWrapping;
  return fabricTex;
}
const glowMats = [];
/** The outside of the cloth is one dark grey, as on the unrolled roller and the valance (8330). */
const DARK = 0x4e5157, WRAP = 0xf0efea, charcoal = () => (charcoal.m ||= new THREE.MeshStandardMaterial({ name: 'awningOutside', color: DARK, roughness: 0.88, side: THREE.BackSide }));
/** Wound up, the roll shows white: its last turn, which lies next to the wall when the cloth is out (`wrap` metres; inferred from the white rolls in 2824 and 5813 and the picture in the maker's manual). */
const WHITE = new THREE.Color(WRAP), GREY = new THREE.Color(DARK);
function outside(wrap) {
  const n = 256, d = new Uint8Array(n * 4), c = [WRAP, DARK].map((h) => [h >> 16, (h >> 8) & 255, h & 255, 255]); for (let i = 0; i < n; i++) d.set(c[(i + 0.5) / n * CLOTH.long < wrap ? 0 : 1], i * 4);
  const t = new THREE.DataTexture(d, 1, n); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return markDynamic(new THREE.MeshStandardMaterial({ name: 'awningOutside', map: t, roughness: 0.88, side: THREE.BackSide }));
}
function fabricMaterial(wide, glowMap = true) {
  const t = fabricTexture().clone(); t.repeat.set(wide / CLOTH.wide, 1); t.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.88, side: THREE.FrontSide });
  if (glowMap) { m.emissiveMap = t; m.emissive = new THREE.Color(0xfff6e8); m.emissiveIntensity = 0; glowMats.push(m); markDynamic(m); }
  return m;
}
/** Two-sided fabric: underside (FrontSide, faces down) striped & sun-translucent; top charcoal, white next to the wall. `sheet.shown(m)`: metres of cloth off the roller, so that the stripes stay where they are woven. */
function twoSided(sheet, wide, wrap) {
  const under = fabricMaterial(wide); sheet.mesh.material = under;
  const over = outside(wrap), top = new THREE.Mesh(sheet.geo, over);
  top.castShadow = true; top.frustumCulled = false;
  sheet.mesh.add(top);
  sheet.top = top; sheet.shown = (m) => { under.map.repeat.y = over.map.repeat.y = Math.min(1, m / CLOTH.long); };
  return sheet;
}
export function updateFabricGlow(sunElevation) {
  const k = Math.max(0, Math.sin(sunElevation)) * 0.22;
  for (const m of glowMats) m.emissiveIntensity = k;
}

/** Inside of the valance: the same cloth with the light behind it. */
function valance() { const m = new THREE.MeshStandardMaterial({ color: 0x9a958b, roughness: 0.88, side: THREE.FrontSide }); m.emissive = new THREE.Color(0xa8a59d); m.emissiveIntensity = 0; glowMats.push(m); markDynamic(m); return m; }

/** Grid fabric sheet updated each frame from a corner function. */
class Sheet {
  constructor(nu, nv, material) {
    this.nu = nu; this.nv = nv;
    this.geo = new THREE.PlaneGeometry(1, 1, nu, nv); for (const k of ['position', 'normal']) this.geo.attributes[k].usage = THREE.DynamicDrawUsage;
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

/** Where cloth drawn from A touches a roll round C from above: [across, up] all of them. Give it 1.5 mm less than the roll measures: a hairline of the lit underside showed over it, as a row of dots. */
const touch = (A, C, r) => { const dx = A[0] - C[0], dy = A[1] - C[1], a = Math.atan2(dy, dx), b = Math.acos(Math.min(1, r / Math.hypot(dx, dy))), k = Math.sin(a + b) > Math.sin(a - b) ? a + b : a - b; return [C[0] + r * Math.cos(k), C[1] + r * Math.sin(k)]; };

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

const creamMat = () => (creamMat.m ||= new THREE.MeshStandardMaterial({ color: 0xe2dbc6, roughness: 0.40 })); // ivory ABS, clearly yellower than the shell beside it (1370, 9458, 5813)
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

/**
 * LED strips (night photo): a flat band of milky silicone, 14 mm wide (inferred), cool white, with a hint of its single LEDs, 30 to the metre. The pieces [end, end, where the light goes, light
 * per metre against the others, where the band faces] move with the arms; the same table tells every surface outdoors how much light arrives from them (lzStrips in core/lightzones.js). One lamp per awning.
 */
const COOL = 0xaab0ff;                                                       // so that the white wall comes out as in the photo, 177 : 180 : 226
class Strips {
  constructor(n, row, side) {
    this.n = n; this.row = STRIP + row; this.side = side; this.pieces = []; const idx = [], G = this.geo = new THREE.BufferGeometry();
    for (const [k, m] of [['position', 3], ['normal', 3], ['uv', 2]]) G.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 8 * m), m).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const o = i * 8 + k; idx.push(o, o + 1, o + 5, o, o + 5, o + 4); } G.setIndex(idx);
    this.mesh = markDynamic(new THREE.Mesh(G, mat('powderWhite'))); this.mesh.name = 'awningStrips'; this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    const g = new THREE.BufferGeometry(), uv = [], id = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 24), 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < n; i++) { for (const x of [0, 0.5, 0.5, 1]) uv.push(x, 0, x, 1); for (let k = 0; k < 3; k++) { const o = i * 8 + k * 2; id.push(o, o + 2, o + 3, o, o + 3, o + 1); } } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 24).fill(1), 3)); g.setIndex(id);      // (normals only so that it shares the shader of the markers' glow, lights.js)
    this.halo = markDynamic(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x000000, map: softDot(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))); Object.assign(this.halo, { name: 'awningGlare', frustumCulled: false, visible: false, raycast: () => {} }); this.halo.userData.noPick = true; this.mesh.add(this.halo);
  }
  set(pieces) {
    this.pieces = pieces; this.moved = (this.moved ?? 0) + 1; const { position: P, normal: N, uv: U } = this.geo.attributes, t = new THREE.Vector3(), w = new THREE.Vector3(), f = new THREE.Vector3(), q = new THREE.Vector3();
    pieces.forEach(([a, b, light, , face = light], i) => { t.subVectors(b, a); const L = t.length(); t.divideScalar(L); w.crossVectors(t, face).normalize(); f.crossVectors(w, t);
      for (const e of [0, 1]) [[-0.0070, 0, -1.4], [-0.0048, 0.0062, -0.4], [0.0048, 0.0062, 0.4], [0.0070, 0, 1.4]].forEach(([x, y, n], k) => { const o = i * 8 + e * 4 + k; q.copy(e ? b : a).addScaledVector(w, x).addScaledVector(f, y); P.setXYZ(o, q.x, q.y, q.z); q.copy(f).addScaledVector(w, n).normalize(); N.setXYZ(o, q.x, q.y, q.z); U.setXY(o, k / 3, e * L * 30); }); });
    P.needsUpdate = N.needsUpdate = U.needsUpdate = true;
  }
  /** Glare: a lit strip looks much wider than it is, and from far away a band 14 mm wide would break up into dashes. A soft ribbon 8 cm wide lies on each, always turned to the eye, its
      brightness that of the exposure: a broad white band by night (photo), next to nothing by day. */
  glare(app) {
    const lit = this.halo.visible = this.fx.on && this.fx.dim > 0 && !app.explode?.active; if (!lit) return; this.halo.material.color.set(0xe6e9ff).multiplyScalar(Math.min(0.70, 2.3 * signalGain.value) * this.fx.dim * lampDaylight() ** 1.5);
    const eye = this.mesh.worldToLocal(app.camera.getWorldPosition(new THREE.Vector3())), key = eye.toArray().join() + this.moved; if (key === this.key) return; this.key = key;
    const P = this.halo.geometry.attributes.position, t = new THREE.Vector3(), w = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3(), R = 0.040;
    this.pieces.forEach(([a, b], i) => { t.subVectors(b, a).normalize(); n.copy(eye).sub(a).addScaledVector(t, -q.copy(eye).sub(a).dot(t)).normalize(); w.crossVectors(n, t);      // t along it, n toward the eye
      [[a, -R], [a, 0], [b, 0], [b, R]].forEach(([e, d], k) => { for (const j of [0, 1]) { q.copy(e).addScaledVector(t, d).addScaledVector(n, 0.020).addScaledVector(w, j ? R : -R); P.setXYZ(i * 8 + k * 2 + j, q.x, q.y, q.z); } }); });
    P.needsUpdate = true;
  }
  /** into the table the shaders read; before every picture, for the rig may have moved */
  tell() { if (!this.fx?.on || !this.fx.dim) return; const M = this.mesh.matrixWorld, v = new THREE.Vector3(); this.pieces.forEach(([a, b, f, k = 1], i) => { v.copy(a).applyMatrix4(M); write(this.row + i, 0, v.x, v.y, v.z, k); v.copy(b).applyMatrix4(M); write(this.row + i, 1, v.x, v.y, v.z, this.side === 1 ? f.z : -f.x); }); }
  lamp(app, o, stowed) {
    const fx = createLight({ group: 'Lights', kind: 'spot', color: COOL, lensColor: 0xeef0ff, distance: 14, lenses: [this.mesh], lensGlow: GLOW, stowed, ...o }), u = fx.light.userData; this.fx = fx;
    fx.lensMat.emissiveMap = ledRow(); u.strips = [this.row, this.n, this.side]; u.bounce = BOUNCE; app.onUpdate(() => { this.tell(); this.glare(app); }); return fx;
  }
}
const GLOW = 5, BOUNCE = [5, 5, 5];                                  // what cloth, walls and ground throw back is in the baked light
function softDot() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [t, v] of [[0, 255], [0.10, 225], [0.22, 84], [0.45, 26], [0.72, 6], [1, 0]]) q.addColorStop(t, `rgb(${v},${v},${v})`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function ledRow() { if (ledRow.t) return ledRow.t; const n = 64, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) d.fill(255 * (0.62 + 0.38 * Math.exp(-((((i + 0.5) / n - 0.5) / 0.16) ** 2))), i * 4, i * 4 + 4);
  const t = ledRow.t = new THREE.DataTexture(d, 1, n); t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }

/** `at(t)`: puts the awning there at once, 0 in, 1 out (tests/awning.test.mjs). */
function awningApi(app, id, act, motor, posed) {
  const api = {
    at: (t) => { act.set(t, { instant: true }); posed(); },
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
  const x0 = -1.725, x1 = 1.150, L = x1 - x0, xm = (x0 + x1) / 2;     // between the heads (5546, 2824, 9458, 1370)
  // Stowed, one flat unit 15 cm high: the roll from y 3.23 down to 3.15, a dark line, and right under it, almost flush, the folded arms down to 3.08. The range vent below it stays free (9458, 5546)
  const yRoll = 3.190, zRoll = 1.320, R0 = 0.040, R1 = 0.036;         // the roll's axis; wound, it reaches z 1.36
  const yArm = 3.1135, zArm = 1.277, yRail = 3.247;                   // where the arms hinge on the wall; where the cloth hangs
  const zW = bodyHalfWidth(0, yRoll), wall = (x) => bodyHalfWidth(x, yArm - 0.04);      // wall at the awning line; toward the front, where the seam lies higher, it stands 1.4 cm further out at the arms' height
  // Out, solved from the lit strips in the night photo (camera from 11 points of the rig, strips met within 2.4 px of 497): 2.15 m, 5.25 degrees down, the elbows 16 cm under the straight line, as in the manual's side view
  const P = 2.15, PITCH = THREE.MathUtils.degToRad(5.25), HANG = 0.16;
  const root = new THREE.Group(); root.name = 'awning.side'; group.add(root);
  const white = mat('powderWhite'), fixed = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; root.add(o); return o; };

  // on the wall: the rail that holds the cloth, and at each end a plate with the arm's hinge, its upper corner and its foot showing beside and under the head (2824, manual)
  fixed(rbox(L + 0.040, 0.030, 0.030, whiteVinyl(), { r: 0.005, seg: 1 }), xm, 3.232, zW + 0.010);
  for (const s of [-1, 1]) {
    const xo = s < 0 ? x0 - 0.100 : x1 + 0.100, zw = wall(xo), w = s < 0 ? 0 : 0.037, cut = [[-0.044, 0.010], [0.176 + w, 0.010], [0.276 + w, -0.137], [0.276 + w, -0.145], [0.083, -0.145], [-0.048, 0.002]], at = cut.map(([a, y]) => new THREE.Vector2(xo - s * a, 3.216 + y));
    // the plate; along its slanted end and its lower edge the sheet is folded up by 12 mm; from its tip a wedge rises to the head (9458, 5546, 1370)
    const P = (a, y, z) => [xo - s * a, 3.216 + y, zw + z], tris = [], face = (...q) => { const o = s < 0 ? q : q.slice().reverse(); for (let i = 1; i < q.length - 1; i++) tris.push(...o[0], ...o[i], ...o[i + 1]); };
    const T0 = P(-0.040, 0.008, 0.004), T1 = P(-0.040, 0.003, 0.004), hx = 0.030, C0 = P(hx, 0.008, 0.058), C1 = P(hx, -0.038, 0.058), B0 = P(hx, 0.008, 0.004), B1 = P(hx, -0.038, 0.004); face(T0, C0, B0); face(T0, T1, C1, C0); face(T1, B1, C1);
    const wedge = new THREE.BufferGeometry(); wedge.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3)); wedge.computeVertexNormals();
    const fold = ([a, y], [c, d]) => { const l = Math.hypot(c - a, d - y); return new THREE.BoxGeometry(l, 0.0045, 0.013).rotateZ(Math.atan2(d - y, -s * (c - a))).translate(xo - s * (a + c) / 2, 3.216 + (y + d) / 2, zw + 0.0065); };
    fixed(new THREE.Mesh(mergeGeometries([new THREE.ShapeGeometry(new THREE.Shape(s < 0 ? at.slice().reverse() : at)).translate(0, 0, zw + 0.004), wedge, fold(cut[5], cut[4]), fold(cut[4], cut[3])].map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; })), white), 0, 0, 0);
    if (s < 0) fixed(tube([P(0.150, -0.110, 0.030), P(0.162, -0.132, 0.050), P(0.186, -0.146, 0.060), P(0.208, -0.140, 0.055), P(0.222, -0.112, 0.030)], 0.0016, white, { segments: 20, radial: 5 }), 0, 0, 0);      // a loop of thin cable at the rear end (1370, 5546)
    fixed(rbox(0.22, 0.012, 0.05, white, { r: 0.004 }), xo - s * 0.190, yArm - 0.046, zw + 0.026);
    fixed(rbox(0.050, 0.052, zArm - zw, white, { r: 0.004, seg: 1 }), xo - s * 0.200, yArm, (zw + zArm) / 2);
  }
  // what travels: the roll, a head on each end of it
  const front = markDynamic(new THREE.Group()); root.add(front);
  const rollMat = markDynamic(new THREE.MeshStandardMaterial({ color: WRAP, roughness: 0.62 })), roll = markDynamic(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, L - 0.05, 36, 1).rotateZ(Math.PI / 2), rollMat));
  roll.name = 'sideAwningRoll'; roll.castShadow = roll.receiveShadow = true; front.add(roll);
  // a head: cream, 19 cm high, round in front, its back leaning away from the wall toward the top (2824, 5546, manual); drawn from the side, 0 = wall, y 3.155
  const egg = new THREE.CatmullRomCurve3([[0.105, 0.094], [0.146, 0.086], [0.165, 0.052], [0.169, 0.005], [0.164, -0.045], [0.142, -0.082], [0.100, -0.095], [0.054, -0.092], [0.031, -0.070], [0.032, -0.015], [0.056, 0.050]].map(([u, v]) => new THREE.Vector3(u, v, 0)), true, 'catmullrom', 0.5).getPoints(40).slice(0, -1).map((q) => new THREE.Vector2(-q.x, q.y));
  // rounded on the outside, cut straight toward the roll (2824)
  const N = egg.length, edge = egg.map((q, i) => { const a = egg[(i + N - 1) % N], b = egg[(i + 1) % N], l = Math.hypot(b.x - a.x, b.y - a.y); return [(b.y - a.y) / l, (a.x - b.x) / l]; }), side = Math.sign(THREE.ShapeUtils.area(egg));
  const ringAt = (t, d) => egg.map((q, i) => [q.x - edge[i][0] * d * side, t, q.y - edge[i][1] * d * side]), turn = (g) => g.rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
  const headGeo = turn(ringLoft([ringAt(0, 0), ringAt(0.098, 0), ...[0, 0.25, 0.5, 0.75, 1].map((f) => ringAt(0.105 + 0.020 * Math.sin(f * Math.PI / 2), 0.020 * (1 - Math.cos(f * Math.PI / 2))))], { crown: 0.003, capSteps: 2 })),
    // its upper half reaches 6 cm further over the roll, as a sleeve (9458, 5546, 1370)
    sleeve = new THREE.LatheGeometry([[0.0485, -0.004], [0.0485, 0.0565], [0.0470, 0.058], [0.0415, 0.058]].map(([a, y]) => new THREE.Vector2(a, y)), 28).rotateZ(-Math.PI / 2).translate(0, yRoll - 3.155, zRoll - zW), endGeo = turn(new THREE.ShapeGeometry(new THREE.Shape(egg)).rotateX(Math.PI / 2));
  for (const s of [-1, 1]) for (const g of [headGeo, sleeve, endGeo]) { const o = new THREE.Mesh(g, creamMat()); o.scale.x = -s; o.position.set((s < 0 ? x0 : x1) - xm - s * 0.025, 3.155 - yRoll, zW - zRoll); o.castShadow = o.receiveShadow = true; front.add(o); }
  const sheet = twoSided(new Sheet(24, 14), L - 0.06, 0.37); root.add(markDynamic(sheet.mesh));
  // valance: hangs in front of the roll, 24 cm (night photo: its lit inside shows beyond the roll)
  const flap = new Sheet(28, 5, valance()); { const o = new THREE.Mesh(flap.geo, charcoal()); o.castShadow = true; o.frustumCulled = false; flap.mesh.add(o); } root.add(markDynamic(flap.mesh));
  // arms: folded, the elbows leave a gap of 8 cm above the kitchen window (9458)
  const inner = new Bars(2, 0.030, 0.064, white), outer = new Bars(2, 0.030, 0.066, white);
  const elbows = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.060, 18), white, 6);
  elbows.castShadow = true; elbows.frustumCulled = false; markDynamic(elbows);
  root.add(inner.mesh, outer.mesh, elbows);
  const arms = [[x0 + 0.100, x0 + 0.040, -0.44], [x1 - 0.100, x1 - 0.045, -0.36]].map(([xa, xb, xe]) => ({ xa, xb, dir: Math.sign(xe - xa), la: Math.abs(xe - xa), lb: Math.abs(xe - xb) }));
  const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), joint = (i, p, r) => elbows.setMatrixAt(i, _m.makeScale(r, 1, r).setPosition(p.x, p.y, p.z));

  // lit strips under all four arm pieces, a short gap at each elbow, and along the camper's side of the roll from arm to arm; none on the wall (night photo)
  const strips = new Strips(5, 0, 1); root.add(strips.mesh); const S = new THREE.Vector3(), under = (a, b, da, db, h) => { const t = b.clone().sub(a).normalize(), f = t.clone().multiplyScalar(t.y).sub(UP).normalize(); S.copy(f).multiplyScalar(h - 0.0003); return [a.clone().addScaledVector(t, da).add(S), b.clone().addScaledVector(t, -db).add(S), f, 0.8]; };

  const settle = new Settle();
  let ext = 0, turned = 0, last = 0, light = null;
  const pose = (d, wob = 0) => {
    const k = Math.min(1, d / 0.25), tilt = PITCH * k, r = THREE.MathUtils.lerp(R0, R1, Math.min(1, d / P * 1.1));
    const ry = yRoll - Math.sin(PITCH) * d + wob * 0.025 * Math.min(1, d), rz = zRoll + Math.cos(PITCH) * d;
    front.position.set(xm, ry, rz); front.rotation.x = tilt;
    const len = 0.13 + d; turned += (len - last) / r; last = len; roll.rotation.x = turned; roll.scale.set(1, r, r); rollMat.color.lerpColors(WHITE, GREY, seg(d, 0.12, 0.40));
    const sag = 0.035 * Math.min(1, d) + wob * 0.03;
    const [tz, ty] = touch([zW + 0.014, yRail], [rz, ry], r - 0.0015);
    sheet.shown(len); sheet.update((u, v) => [
      x0 + 0.030 + u * (L - 0.06),
      THREE.MathUtils.lerp(yRail, ty, v) - sag * Math.sin(Math.PI * v) * (0.6 + 0.4 * Math.sin(Math.PI * u)),
      THREE.MathUtils.lerp(zW + 0.014, tz, v)]);
    flap.mesh.visible = d > 0.26; const drop = 0.235 * seg(d, 0.26, 0.85);
    if (flap.mesh.visible) flap.update((u, v) => { const q = 1 - v, a = (0.5 - u) * (L - 0.07), wv = Math.sin(a * 17) * 0.6 + Math.sin(a * 39 + 1) * 0.4; return [xm + a * (1 - 0.016 * q * q), ry + 0.004 - drop * q + 0.004 * q * wv, rz + r + 0.003 + 0.010 * q * q * wv]; });
    const fa = -0.50 - tilt, fy = -Math.cos(fa), fz = Math.sin(fa), lit = [[x0 + 0.036, x1 - 0.036].map((x) => new THREE.Vector3(x, ry + fy * (r - 0.0003), rz + fz * (r - 0.0003))).concat([new THREE.Vector3(0, fy, fz)])];
    const by = yArm - yRoll, bz = 0.019;                                          // the arms' joints on the heads, under the roll
    arms.forEach((a, i) => {
      const A = new THREE.Vector3(a.xa, yArm, zArm), B = new THREE.Vector3(a.xb, ry + by * Math.cos(tilt) - bz * Math.sin(tilt), rz + by * Math.sin(tilt) + bz * Math.cos(tilt));
      const dx = B.x - A.x, dz = B.z - A.z, h = Math.hypot(dx, dz), m = (a.la * a.la - a.lb * a.lb + h * h) / (2 * h), s = a.dir * Math.sqrt(Math.max(0, a.la * a.la - m * m));      // two circles round the hinges meet in the elbow
      const E = new THREE.Vector3(A.x + (dx * m + dz * s) / h, 0, A.z + (dz * m - dx * s) / h); E.y = THREE.MathUtils.lerp(A.y, B.y, THREE.MathUtils.clamp((E.z - A.z) / (B.z - A.z), 0, 1)) - HANG * d / P + wob * 0.02;
      inner.set(i, A, E, UP); outer.set(i, E, B, UP); lit.push(under(A, E, 0.055, 0.042, 0.032), under(E, B, 0.042, 0.026, 0.033));
      joint(i, E, 0.026); joint(2 + i, A, 0.022); joint(4 + i, B, 0.0148);
    });
    elbows.instanceMatrix.needsUpdate = true; strips.set(lit); light?.setDim(seg(d, 0.03, 0.30)); strips.tell();
  };
  const motor = motorSound(roll);
  light = strips.lamp(app, { id: 'ext.awningLed.side', label: 'Side awning LED lights', parent: front, position: [0, -0.036, -0.022], intensity: 1.25 }, () => ext < 0.02); light.light.userData.lensHalf = new THREE.Vector3(L / 2 - 0.04, 0.005, 0.005);
  const act = new Actuator({
    duration: 11, ease: ease.linear,
    apply: (t) => { ext = seg(t, 0, 0.05) * 0.02 + ease.inOutCubic(seg(t, 0.05, 1)) * (P - 0.02); },
    onStart: () => { motor.set(true, 1); playSfx('click', roll, { zone: 'any' }); },
    onArrive: (v) => { motor.set(false); playSfx('thunk', roll, { zone: 'any', volume: 0.6 }); settle.kick(v === 1 ? 1 : 0.25); },
  });
  let lastE = -1, lastW = 0;
  app.onUpdate((dt) => { const w = settle.tick(dt); if (ext !== lastE || Math.abs(w - lastW) > 1e-4) { pose(ext, w); lastE = ext; lastW = w; } if (act.moving) motor.set(true, 1 + Math.sin(app.time * 9) * 0.05); });
  pose(0);
  const api = awningApi(app, 'awning.side', act, motor, () => pose(ext));
  registerInteractable([roll, ...front.children.filter((o) => o.material === creamMat()), sheet.mesh, flap.mesh, inner.mesh, outer.mesh], {
    id: 'awning.side', label: "Side power awning (10'5\")", group: 'Awnings',
    action: () => api.toggle(), state: api.state, verb: () => (act.target > 0.5 ? 'Retract' : 'Extend'), extra: extras(api),
  });
  return { act, api, light };
}

// ---------------------------------------------------------------------------
// REAR AWNING
// ---------------------------------------------------------------------------
/** Shallow slanting folds in the last 30 cm of the wound cloth (5813): a map of surface slopes, round the roller and along it. */
function wrinkles() {
  const w = 128, h = 512, L = 1.664, d = new Uint8Array(w * h * 4), H = (i, j) => { const u = i / w * Math.PI * 2, y = j / h * L, e = Math.min(y, L - y), a = Math.max(0, 1 - e / 0.32) ** 1.4 * Math.min(1, e / 0.02), t = (y < L / 2 ? y : L - y) * 24; return a * 0.0026 * (Math.sin(2 * u - t) + 0.55 * Math.sin(5 * u - t * 1.7 + 1) + 0.3 * Math.sin(9 * u - t * 2.3 + 2)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const sx = (H(i + 1, j) - H(i - 1, j)) / (2 * 0.333 / w), sy = (H(i, Math.min(h - 1, j + 1)) - H(i, Math.max(0, j - 1))) / (2 * L / h), n = 1 / Math.hypot(sx, sy, 1); d.set([127.5 - 127.5 * sx * n, 127.5 - 127.5 * sy * n, 127.5 + 127.5 * n, 255], (j * w + i) * 4); }
  const t = new THREE.DataTexture(d, w, h); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function rearAwning(app, group) {
  const zA = [-0.956, 0.961];                      // arm planes (5813 and 5597 agree)
  const zc = 0.018, W = 1.664;                     // the cloth on its roller
  const xw = C.rearWallX - rearOut(1);             // outer rear-wall zones carry the arms
  const at = (u, y, z) => new THREE.Vector3(xw - u, y, z);
  const root = new THREE.Group(); root.name = 'awning.rear';
  group.add(root);
  const white = mat('powderWhite'), vinyl = whiteVinyl();
  const Rst = 0.053, Rout = 0.045;                 // roller radius wound / unwound

  // linkage (side plane: u outward, y up). T fixed, S slides, X = scissor pivot. Lengths from the joints in 8330; folded, the same lengths end where 5813, 5683 and 2824 show them
  const U0 = 0.070, yT = 3.022, a1 = 0.715, b1 = 0.700, LA = 1.460, LB = 1.158, LC = 1.406, OFF = 0.033;
  const link = (e) => {
    const th = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(0.3, 58.0, e));
    const sa = (b1 * Math.sin(th)) / a1, ca = Math.sqrt(1 - sa * sa);
    const S = [0, yT - b1 * Math.cos(th) - a1 * ca], E = [LB * Math.sin(th), yT - LB * Math.cos(th)];
    const X = [b1 * Math.sin(th), yT - b1 * Math.cos(th)], Pk = [S[0] + LA * sa, S[1] + LA * ca];
    const Q = [Pk[0] + E[0] - X[0], Pk[1] + E[1] - X[1]], H = [E[0] + LC * sa + OFF * ca, E[1] + LC * ca - OFF * sa];
    return { S, E, Pk, Q, H, d: [sa, ca], b: [Math.sin(th), -Math.cos(th)], tilt: Math.atan2(sa, ca) };
  };

  // fixed: cream fabric rail under the roof edge + LED strip, wall channels on their brackets
  const yRail = 3.262, steel = mat('steelGalv'), dark = new THREE.MeshStandardMaterial({ color: 0x6c6d67, metalness: 0.4, roughness: 0.5 });
  const railFixed = rbox(0.036, 0.026, W + 0.16, vinyl, { r: 0.006 });      // the wall already rounds off into the roof at this height: rail and straps reach back to it
  railFixed.position.set(xw - 0.001, yRail, zc); root.add(railFixed);
  // lit strips: one under that rail, one along the camper's side of the roll, both nearly as long as the cloth is wide; the arms carry none (night photo)
  const strips = new Strips(2, 5, 2); root.add(strips.mesh);
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; root.add(o); return o; }, M = (g, m = white) => new THREE.Mesh(g, m), box = (w, h, d, m = white) => rbox(w, h, d, m, { r: 0.002, seg: 1 });
  zA.forEach((z, k) => {
    const s = k ? 1 : -1, y0 = 1.566, y1 = 3.235;
    // wall channel: a flat extrusion 6.2 cm wide, 3 to 5.5 cm off the wall, its middle a little proud (5683, 2824, 5911); a sleeve round its top (8330)
    put(box(0.0180, y1 - y0, 0.0620), xw - 0.0390, (y0 + y1) / 2, z); put(rbox(0.0100, y1 - y0, 0.0450, white, { r: 0.0035 }), xw - 0.0500, (y0 + y1) / 2, z); put(box(0.0290, 0.150, 0.0640), xw - 0.0425, 3.1700, z);
    for (const [ya, yb] of [[3.266, 3.232], [3.142, 3.166]]) { const a = [xw + (ya > 3.2 ? 0.010 : -0.001), ya], b = [xw - 0.0305, yb], L = Math.hypot(b[0] - a[0], b[1] - a[1]), o = put(box(L + 0.002, 0.003, 0.040), (a[0] + b[0]) / 2, (ya + yb) / 2, z); o.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); }
    put(box(0.003, 0.070, 0.040), xw - 0.0290, 3.199, z); put(box(0.030, 0.050, 0.050), xw - 0.0155, 2.10, z);      // zigzag strap at the top, spacer block half way
    // the strap's foot beside the roller, one bolt
    put(box(0.004, 0.046, 0.036), xw - 0.002, 3.196, z - s * 0.062); put(M(boltGeo(0.0072, 0.006).rotateY(Math.PI), steel), xw - 0.004, 3.194, z - s * 0.064);
    // moulded foot: flat on top, its underside curving back to the wall; under it a bent tongue with two bolts (5813, 5911, 3057)
    { const f = new THREE.Shape(); f.moveTo(-0.0010, 0.0180); f.lineTo(-0.0970, 0.0180); f.quadraticCurveTo(-0.1010, 0.0180, -0.1010, 0.0135); f.bezierCurveTo(-0.1000, -0.0060, -0.0800, -0.0180, -0.0450, -0.0205); f.lineTo(-0.0010, -0.0205); f.closePath();
      put(M(softEdges(new THREE.ExtrudeGeometry(f, { depth: 0.094, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelOffset: -0.003, bevelSegments: 2, curveSegments: 7 }), 0.6)), xw, 1.549, z - 0.047); }
    for (const q of [-1, 1]) put(box(0.026, 0.014, 0.0060, dark), xw - 0.0480, 1.5290, z + q * 0.0265);
    put(box(0.030, 0.022, 0.0420), xw - 0.0480, 1.5240, z); put(box(0.034, 0.0035, 0.0420), xw - 0.0230, 1.5160, z).rotation.z = 0.30; put(box(0.0040, 0.050, 0.0480), xw - 0.0022, 1.4960, z);
    for (const q of [-1, 1]) put(M(boltGeo(0.0088, 0.0080).rotateY(Math.PI), dark), xw - 0.0042, 1.4890, z + q * 0.0150);
  });
  { // the motor's cable: out of the passenger-side foot, down to a round grommet in the wall (5813, 5911)
    const c = new THREE.CatmullRomCurve3([[0.030, 1.530, 0.985], [0.016, 1.500, 0.983], [0.010, 1.460, 0.981], [0.007, 1.428, 0.992], [0.004, 1.412, 1.008]].map(([u, y, z]) => at(u, y, z))); put(M(pipe(c.getPoints(14), 0.0026, new THREE.Vector3(1, 0, 0), { seg: 8 })), 0, 0, 0);
    put(M(new THREE.TorusGeometry(0.0085, 0.0040, 7, 16).rotateY(Math.PI / 2)), xw - 0.002, 1.410, 1.011); }
  // roller: white weather wrap when stowed, charcoal fabric once it unrolls
  const roller = markDynamic(new THREE.Group()); root.add(roller);
  const rollMat = markDynamic(new THREE.MeshStandardMaterial({ color: 0xf0efea, roughness: 0.75, normalMap: wrinkles(), normalScale: new THREE.Vector2(0.5, 0.5) }));
  const rollMesh = markDynamic(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, W, 32, 1), rollMat));
  rollMesh.rotation.x = Math.PI / 2; rollMesh.position.z = zc; rollMesh.castShadow = rollMesh.receiveShadow = true; roller.add(rollMesh);
  zA.forEach((z, k) => { const s = k ? 1 : -1, e = zc + s * W / 2, cyl = (r, l, m, d) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 26).rotateX(Math.PI / 2), m); o.position.z = e + s * d; roller.add(o); return o; };      // beside the cloth 2.7 cm of bare steel tube, then a white collar with a screw
    cyl(0.0485, 0.030, mat('trimAluminum'), 0.0130); const w = Math.abs(z - s * 0.060 - e) - 0.026; cyl(0.0510, w, vinyl, 0.026 + w / 2); const sc = new THREE.Mesh(boltGeo(0.0052, 0.005).rotateY(Math.PI), steel); sc.position.set(-0.0505, 0.004, e + s * 0.040); roller.add(sc); });
  // valance: hangs on the camper's side of the roller, its lower edge a little curled and wavy; dark outside, daylight comes through on the inside (8330, 5603)
  const flap = new Sheet(28, 5, valance()); { const o = new THREE.Mesh(flap.geo, charcoal()); o.castShadow = true; o.frustumCulled = false; flap.mesh.add(o); } root.add(markDynamic(flap.mesh));
  // arm heads: smooth cast housings, straight on the wall's side, round over the roller and tapering into the arm (5683, 2824, 5813)
  const ring = (y, x0, x1, w, r = 0.022) => roundQuad(x0, x1, w, w, Math.min(r, (x1 - x0) * 0.48), Math.min(r, (x1 - x0) * 0.48), { arc: 4, side: 1, end: 1 }).map(([x, z]) => [x, y, z]);
  const headGeo = ringLoft([ring(-0.158, 0.0140, 0.0550, 0.0510, 0.010), ring(-0.128, 0.0040, 0.0555, 0.0535, 0.015), ring(-0.094, -0.0120, 0.0555, 0.0580), ring(-0.060, -0.0290, 0.0555, 0.0625), ring(-0.030, -0.0450, 0.0555, 0.0660), ring(0, -0.0545, 0.0550, 0.0670, 0.026), ring(0.026, -0.0510, 0.0505, 0.0665, 0.028), ring(0.044, -0.0400, 0.0400, 0.0630, 0.030), ring(0.056, -0.0250, 0.0250, 0.0560, 0.024)], { crown: 0.006, capSteps: 2 });
  const fabric = twoSided(new Sheet(18, 16), W, 0.42);
  root.add(markDynamic(fabric.mesh));
  // (SHARP: extruded bars without a rounding of a few millimetres: seen from below by night it was a lit hairline along a dark bar and broke up into dots)
  const SHARP = { r: 0 };
  // The scissor on each side: rigid pieces, each a group with its joint at the origin, y along the bar, x toward the wall when folded. A pair of slide bars flanks everything;
  // the braces run between them; the U-shaped outer arm covers the braces and lies between the slide bars, its face just proud of theirs (5911, 8330)
  const TOP = LA + 0.052, arms = zA.map((z, k) => { const s = k ? 1 : -1, piece = (name, list) => { const g = markDynamic(new THREE.Group()); g.name = 'rearAwning' + name; for (const [o, x, y, zz] of list) { o.position.set(x, y, zz); o.castShadow = o.receiveShadow = true; g.add(o); } root.add(g); return g; };
    const prof = new THREE.ExtrudeGeometry(new THREE.Shape([[0.031, -0.0305], [0.031, -0.0275], [-0.0195, -0.0275], [-0.0195, 0.0275], [0.031, 0.0275], [0.031, 0.0305], [-0.0240, 0.0305], [-0.0240, -0.0305]].reverse().map(([a, b]) => new THREE.Vector2(a, -b))), { depth: LC - 0.131, bevelEnabled: false }).rotateX(-Math.PI / 2);
    const slot = [box(0.0030, 0.0140, 0.0028, mat('plasticBlack')), -OFF - 0.0540, LC + 0.012, -s * 0.0490 + (k ? 0 : 0.008)];
    const slides = [-1, 1].flatMap((q) => [[rbox(0.041, TOP + 0.0395, 0.0155, white, SHARP), 0.0065, (TOP - 0.0395) / 2, q * 0.0403], [box(0.031, 0.0010, 0.0095, dark), 0.0065, TOP + 0.0001, q * 0.0403]]);      // rectangular tube, dark where it is open at the top
    for (let i = 0; i < 6; i++) slides.push([M(new THREE.CylinderGeometry(0.0022, 0.0022, 0.001, 7).rotateX(Math.PI / 2), dark), 0.008, 0.503 - i * 0.0385, -s * 0.0482]);      // row of holes in the inner one
    for (const y of [0.0, 0.700, LA]) slides.push([M(boltGeo(0.0062, 0.0040, 9).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2), steel), 0.0065, y, -s * 0.0480]);
    slides.push([box(0.034, 0.0045, 0.066), 0.0065, -0.0365, 0], [box(0.0010, 0.0012, 0.0150, dark), -0.0143, 0.243, 0.0403], [box(0.0010, 0.0012, 0.0150, dark), -0.0143, 0.243, -0.0403]);
    const bar = (L) => rbox(0.028, L, 0.044, white, SHARP), red = new THREE.MeshStandardMaterial({ color: 0xb0201c, roughness: 0.5 }), pale = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.5 });
    return { z,
      outer: piece('Arm', [[M(prof), 0, -0.015, 0], [M(headGeo, creamMat()), -OFF, LC, k ? 0 : 0.008], slot, [M(boltGeo(0.0088, 0.0050, 10).rotateY(Math.PI), steel), -0.0238, LC - 0.200, 0], [box(0.0040, 0.0100, 0.0040, dark), 0.0300, 0.330, 0.0290]]),
      slides: piece('Slides', slides),
      brace: piece('Brace', [[bar(LB + 0.026), 0, LB / 2 - 0.001, 0], [box(0.0170, 0.0900, 0.0008, red), 0.001, LB - 0.090, -0.0222], [box(0.0020, 0.0700, 0.0010, pale), 0.004, LB - 0.090, -0.0222], [box(0.0020, 0.0700, 0.0010, pale), -0.003, LB - 0.090, -0.0222]]),      // a red warning label by the elbow, on the side the photo shows
      link: piece('Link', [[rbox(0.025, 0.480, 0.038, white, SHARP), 0, 0.221, 0]]),
      strut: piece('Strut', [[M(new THREE.CylinderGeometry(0.0088, 0.0088, 0.640, 12), mat('plasticBlack')), 0, 0.320, 0], [M(new THREE.CylinderGeometry(0.0104, 0.0104, 0.030, 12), mat('plasticBlack')), 0, 0.628, 0]]),
      rod: piece('StrutRod', [[M(new THREE.CylinderGeometry(0.0040, 0.0040, 0.420, 10), dark), 0, 0.210, 0]]) }; });

  const settle = new Settle();
  let ext = 0, rollAngle = 0, lastLen = 0, light = null;
  const pose = (e, wob = 0) => {
    const k = link(Math.max(0, e + wob * 0.012));
    const hx = xw - U0 - k.H[0], hy = k.H[1];
    const place = (g, q, dir, z) => { g.position.copy(at(U0 + q[0], q[1], z)); g.rotation.z = Math.atan2(dir[0], dir[1]); };
    for (const A of arms) {
      place(A.outer, k.E, k.d, A.z); place(A.slides, k.S, k.d, A.z); place(A.brace, [0, yT], k.b, A.z); place(A.link, k.Pk, k.b, A.z);
      const g0 = [-0.012, 2.608], g1 = [k.E[0] - k.b[0] * 0.050, k.E[1] - k.b[1] * 0.050], v = [g1[0] - g0[0], g1[1] - g0[1]]; place(A.strut, g0, v, A.z); place(A.rod, g1, [-v[0], -v[1]], A.z);      // gas strut from the channel to the elbow
    }
    roller.position.set(hx, hy, 0);
    const r = THREE.MathUtils.lerp(Rst, Rout, Math.min(1, e * 1.1));
    rollMesh.scale.set(r, 1, r);
    rollMat.color.lerpColors(WHITE, GREY, seg(e, 0.06, 0.2));
    const len = Math.hypot(hx - xw, hy - yRail);
    rollAngle += (len - lastLen) / r; lastLen = len; rollMesh.rotation.y = rollAngle;
    const sag = 0.05 * e + wob * 0.04;
    flap.mesh.visible = e > 0.12;
    const [tx, ty] = touch([xw - 0.02, yRail], [hx, hy], r - 0.0015);
    fabric.shown(len); fabric.update((u, v) => [
      THREE.MathUtils.lerp(xw - 0.02, tx, v),
      THREE.MathUtils.lerp(yRail, ty, v) - sag * Math.sin(Math.PI * v) * (0.5 + 0.5 * Math.sin(Math.PI * u)),
      zc + (u - 0.5) * W]);
    // the roll carries the valance and the light strip round with it: a quarter out the valance hangs on the camper's side (5603), all the way out beyond the strip (night photo)
    const turn = ease.smooth(seg(e, 0.72, 1)), va = -2.45 * turn, sa = THREE.MathUtils.lerp(0.15, -0.64, turn); { const z = [zc - W / 2 + 0.02, zc + W / 2 - 0.02], n = new THREE.Vector3(Math.cos(sa), Math.sin(sa), 0), f = new THREE.Vector3(1 - 0.8 * turn, -0.3 - 0.68 * turn, 0).normalize(), m = new THREE.Vector3(-0.50, -0.866, 0);
      strips.set([[...z.map((q) => new THREE.Vector3(hx + n.x * r, hy + n.y * r, q)), f, 0.7, n], [...z.map((q) => new THREE.Vector3(xw - 0.010, yRail - 0.0128, q)), m, 1.15]]); light?.setDim(seg(e, 0.03, 0.16)); strips.tell(); }
    const vx = hx + Math.cos(va) * (r + 0.003), vy = hy + Math.sin(va) * r, drop = 0.265 * seg(e, 0.12, 0.4);
    if (flap.mesh.visible) flap.update((u, v) => { const q = 1 - v, a = (0.5 - u) * (W - 0.03), wv = Math.sin(a * 19) * 0.6 + Math.sin(a * 43 + 1) * 0.4; return [vx + 0.010 * q * q * wv - 0.022 * Math.max(0, q - 0.7) ** 2 * 11, vy + 0.004 - drop * q + 0.004 * q * wv, zc + a * (1 - 0.030 * q * q)]; });
  };
  const motor = motorSound(railFixed);
  light = strips.lamp(app, { id: 'ext.awningLed.rear', label: 'Rear awning LED lights', parent: roller, position: [0.04, 0, zc], intensity: 1.25 }, () => ext < 0.02); light.light.userData.lensHalf = new THREE.Vector3(0.005, 0.005, W / 2 - 0.03);
  const act = new Actuator({
    duration: 9, ease: ease.linear,
    apply: (t) => { ext = ease.inOutCubic(seg(t, 0.04, 1)) * 0.995 + seg(t, 0, 0.04) * 0.005; },
    onStart: () => { motor.set(true, 1); playSfx('click', railFixed, { zone: 'any' }); },
    onArrive: (v) => { motor.set(false); playSfx('thunk', railFixed, { zone: 'any', volume: 0.6 }); settle.kick(v === 1 ? 1 : 0.2); },
  });
  let lastE = -1, lastW = 0;
  app.onUpdate((dt) => { const w = settle.tick(dt); if (ext !== lastE || Math.abs(w - lastW) > 1e-4) { pose(ext, w); lastE = ext; lastW = w; } });
  pose(0);
  const api = awningApi(app, 'awning.rear', act, motor, () => pose(ext));
  registerInteractable([rollMesh, railFixed, fabric.mesh, flap.mesh, ...arms.flatMap((A) => [...A.outer.children, ...A.slides.children, ...A.brace.children, ...A.link.children])], {
    id: 'awning.rear', label: "Rear power awning (7')", group: 'Awnings',
    action: () => api.toggle(), state: api.state, verb: () => (act.target > 0.5 ? 'Retract' : 'Extend'), extra: extras(api),
  });
  return { act, api, light };
}

export function buildAwnings(app, group) {
  app.onUpdate(() => updateFabricGlow(app.sunElevation ?? 0.5));
  return { side: sideAwning(app, group), rear: rearAwning(app, group) };
}
