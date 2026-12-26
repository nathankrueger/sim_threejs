// The awnings' cloth: its picture, the sheet that is laid anew while an awning moves, the valance, and how it swings once the arms have locked.
import * as THREE from 'three';
import { far } from '../../core/far.js';
import { markDynamic } from './merge.js';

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
const DARK = 0x4e5157;
export const WRAP = 0xf0efea, charcoal = () => (charcoal.m ||= new THREE.MeshStandardMaterial({ name: 'awningOutside', color: DARK, roughness: 0.88, side: THREE.BackSide }));
/** Wound up, the roll shows white: its last turn, which lies next to the wall when the cloth is out (`wrap` metres; inferred from the white rolls in 2824 and 5813 and the picture in the maker's manual). */
export const WHITE = new THREE.Color(WRAP), GREY = new THREE.Color(DARK);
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
export function twoSided(sheet, wide, wrap) {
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
export function valance() { const m = new THREE.MeshStandardMaterial({ color: 0x9a958b, roughness: 0.88, side: THREE.FrontSide }); m.emissive = new THREE.Color(0xa8a59d); m.emissiveIntensity = 0; glowMats.push(m); markDynamic(m); return m; }

/** Grid fabric sheet updated each frame from a corner function. */
export class Sheet {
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
export const touch = (A, C, r) => { const dx = A[0] - C[0], dy = A[1] - C[1], a = Math.atan2(dy, dx), b = Math.acos(Math.min(1, r / Math.hypot(dx, dy))), k = Math.sin(a + b) > Math.sin(a - b) ? a + b : a - b; return [C[0] + r * Math.cos(k), C[1] + r * Math.sin(k)]; };

// Damped settle oscillator (fabric/arms bounce after locking)
export class Settle {
  constructor() { this.t = 99; this.amp = 0; }
  kick(amp = 1) { this.t = 0; this.amp = amp; }
  tick(dt) { this.t += dt; return this.amp * Math.exp(-this.t * 3.2) * Math.sin(this.t * 13); }
}
