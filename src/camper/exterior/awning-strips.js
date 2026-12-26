// The light strips under the awnings' arms, along the rolls and under the rear cloth's rail: the tape itself, its glare by night, and what the shaders need to know of it.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { createLight, lampDaylight } from '../../core/lights.js';
import { put as write, STRIP } from '../../core/shaderdata.js';
import { signalGain } from '../../core/outgain.js';
import { markDynamic } from './merge.js';

/**
 * LED strips: a black tape, 8 mm wide, with a small white bar across it at every LED, 30 to the metre (3128, 6070: from below; 5911: the dark band under the rear roll); lit, one cool white band (night photo). The pieces [end, end, where the light goes, light
 * per metre against the others, where the band faces, plain: no bars to be seen on it] move with the arms; the same table tells every surface outdoors how much light arrives from them (lzStrips in core/lightzones.js). One lamp per awning.
 */
const COOL = 0xaab0ff;                                                       // so that the white wall comes out as in the photo, 177 : 180 : 226
export class Strips {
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
    pieces.forEach(([a, b, light, , face = light, plain = false], i) => { t.subVectors(b, a); const L = t.length(); t.divideScalar(L); w.crossVectors(t, face).normalize(); f.crossVectors(w, t);
      for (const e of [0, 1]) [[-0.0042, 0, -1.4], [-0.0036, 0.0018, -0.3], [0.0036, 0.0018, 0.3], [0.0042, 0, 1.4]].forEach(([x, y, n], k) => { const o = i * 8 + e * 4 + k; q.copy(e ? b : a).addScaledVector(w, x).addScaledVector(f, y); P.setXYZ(o, q.x, q.y, q.z); q.copy(f).addScaledVector(w, n).normalize(); N.setXYZ(o, q.x, q.y, q.z); U.setXY(o, k / 3, plain ? 0 : e * L * 30); }); });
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
    const fx = createLight({ group: 'Lights', kind: 'spot', color: COOL, lensColor: 0xeef0ff, lensBase: 0xffffff, distance: 14, lenses: [this.mesh], lensGlow: GLOW, stowed, ...o }), u = fx.light.userData; this.fx = fx;
    fx.lensMat.map = tape(); fx.lensMat.emissiveMap = ledRow(); u.strips = [this.row, this.n, this.side]; u.bounce = BOUNCE; app.onUpdate(() => { this.tell(); this.glare(app); }); return fx;
  }
}
const GLOW = 5, BOUNCE = [5, 5, 5];                                  // what cloth, walls and ground throw back is in the baked light
/** a soft round spot of light, for glare (one picture for all) */
export function softDot() { if (softDot.t) return softDot.t; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [t, v] of [[0, 255], [0.10, 225], [0.22, 84], [0.45, 26], [0.72, 6], [1, 0]]) q.addColorStop(t, `rgb(${v},${v},${v})`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (softDot.t = t); }
/** One LED's length of the tape in daylight. */
function tape() { if (tape.t) return tape.t; const W = 16, H = 64, d = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const led = x > 3 && x < 12 && y > 28 && y < 35; d.set(led ? [214, 214, 206, 255] : [30, 30, 32, 255], (y * W + x) * 4); }
  const t = tape.t = new THREE.DataTexture(d, W, H); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
function ledRow() { if (ledRow.t) return ledRow.t; const n = 64, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) d.fill(255 * (0.62 + 0.38 * Math.exp(-((((i + 0.5) / n - 0.5) / 0.16) ** 2))), i * 4, i * 4 + 4);
  const t = ledRow.t = new THREE.DataTexture(d, 1, n); t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
