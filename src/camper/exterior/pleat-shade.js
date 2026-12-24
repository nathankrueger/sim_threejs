// Pleated cloth shade hung from its top edge (entry door, 3092, 3093, 3108): the folds near the top are pulled almost flat by the
// weight below them, the lower ones stay gathered. Pulling the bottom rail up stacks them all under the top edge.
import * as THREE from 'three';

export class PleatShade {
  /** w × h: opening; n folds; pack: height of the stack when fully up */
  constructor({ w, h, n = 16, pack = 0.085, color = 0x3c3c3f }) {
    this.w = w; this.h = h; this.n = n; this.pack = pack; const rows = n + 1, idx = []; this.pos = new Float32Array(rows * 2 * 3); const uv = new Float32Array(rows * 2 * 2), nor = new Float32Array(rows * 2 * 3);
    for (let r = 0; r < rows; r++) { for (const c of [0, 1]) { const k = r * 2 + c; uv[k * 2] = c; uv[k * 2 + 1] = n - r; nor[k * 3 + 2] = 1; } if (r) { const a = r * 2 - 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', Object.assign(new THREE.BufferAttribute(this.pos, 3), { usage: THREE.DynamicDrawUsage })); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); this.geo.setIndex(idx);
    // each fold is one repeat of a shaded picture of a fold (lit upper face, dark crease under it). As a picture it fades to an even grey with
    // distance; modelled folds this fine sparkled
    const W = 512, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), nz = (i, j) => { const q = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return q - Math.floor(q); };
    // dark cloth, each fold a little lighter where it leans toward the lamp and darker under it, with one narrow crease that catches the light (3093, 3123)
    for (let j = 0; j < H; j++) { const v = j / H, lit = 0.86 - 0.50 * Math.min(1, v / 0.62) ** 1.3 + 0.10 * Math.max(0, (v - 0.72) / 0.28), edge = Math.exp(-(((v - 0.055) / 0.035) ** 2)) * 0.34 - Math.exp(-(((v - 0.975) / 0.03) ** 2)) * 0.20; for (let i = 0; i < W; i++) { const y = 212 * (lit + edge) * (0.94 + 0.06 * nz(i, j)) * (0.98 + 0.02 * ((i >> 1) % 2)); const k = (j * W + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = Math.max(0, Math.min(255, y)); im.data[k + 3] = 255; } }
    x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshStandardMaterial({ name: 'pleatedShade', color, map: t, roughness: 0.95, side: THREE.DoubleSide })); this.mesh.castShadow = true;
    // heights of the folds: even in the upper half, then tighter and tighter (3093)
    this.weights = Array.from({ length: n }, (_, i) => (i < n / 2 ? 1 : 1 - 0.62 * ((i - n / 2) / (n / 2 - 1)) ** 1.1)); this.sum = this.weights.reduce((a, b) => a + b, 0);
    this.set(0);
  }
  /** t = 0 all the way down … 1 all the way up; y = 0 is the top edge. Returns the height of the bottom edge (negative). */
  set(t) {
    const { n, pos } = this, H = THREE.MathUtils.lerp(this.h, this.pack, t), least = this.pack / n * 0.98, free = Math.max(0, H - n * least); let y = 0;
    for (let r = 0; r <= n; r++) { for (const c of [0, 1]) { const i = (r * 2 + c) * 3; pos[i] = (c - 0.5) * this.w; pos[i + 1] = y; pos[i + 2] = 0.004; } if (r < n) y -= least + free * this.weights[r] / this.sum; }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeBoundingSphere(); this.geo.computeBoundingBox(); return y;
  }
}
