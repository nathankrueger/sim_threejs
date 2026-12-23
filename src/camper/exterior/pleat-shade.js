// Pleated cloth shade hung from its top edge (entry door, 3092, 3093, 3108): the folds near the top are pulled almost flat by the
// weight below them, the lower ones stay gathered. Pulling the bottom rail up stacks them all under the top edge.
import * as THREE from 'three';

export class PleatShade {
  /** w × h: opening; n folds; pack: height of the stack when fully up */
  constructor({ w, h, n = 26, pack = 0.085, color = 0x6a6b70 }) {
    this.w = w; this.h = h; this.n = n; this.pack = pack; this.L = (h / n) * 1.42;                                   // cloth per fold
    const rows = 2 * n + 1, idx = []; this.pos = new Float32Array(rows * 2 * 3); this.uv = new Float32Array(rows * 2 * 2);
    for (let r = 0; r < rows; r++) { for (const c of [0, 1]) { this.uv[(r * 2 + c) * 2] = c * w / 0.02; this.uv[(r * 2 + c) * 2 + 1] = r * this.L / 2 / 0.02; } if (r) { const a = r * 2 - 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2)); this.geo.setIndex(idx);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 64; i += 4) for (let j = 0; j < 64; j += 4) { const v = 178 + ((i * 7 + j * 13) % 5) * 14 + ((i + j) % 8 ? 0 : 18); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, j, 3, 3); }                     // plain weave
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshStandardMaterial({ name: 'pleatedShade', color, map: t, roughness: 0.95, side: THREE.DoubleSide, flatShading: true })); this.mesh.castShadow = true;                                                       // no received shadows: the stacked folds would speckle
    this.weights = Array.from({ length: n }, (_, i) => 1 - 0.68 * (i / (n - 1)) ** 1.6); this.sum = this.weights.reduce((a, b) => a + b, 0);
    this.set(0);
  }
  /** t = 0 all the way down … 1 all the way up; y = 0 is the top edge. Returns the height of the bottom edge (negative). */
  set(t) {
    const { n, L, pos } = this, H = THREE.MathUtils.lerp(this.h, this.pack, t), least = this.pack / n * 0.98, free = Math.max(0, H - n * least); let y = 0, r = 0;
    const put = (yy, z) => { for (const c of [0, 1]) { const i = (r * 2 + c) * 3; pos[i] = (c - 0.5) * this.w; pos[i + 1] = yy; pos[i + 2] = z; } r++; };
    put(0, 0);
    for (let i = 0; i < n; i++) { const p = Math.min(L * 0.985, least + free * this.weights[i] / this.sum), a = Math.sqrt(Math.max(0, L * L - p * p)) / 2; put(y - p / 2, a); y -= p; put(y, 0); }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals(); this.geo.computeBoundingSphere(); this.geo.computeBoundingBox(); return y;
  }
}
