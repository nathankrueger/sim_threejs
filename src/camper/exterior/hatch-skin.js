// The painted aluminium of the hatch doors and their frames (6070, 2824, 9458): cooler than the cream wall, as glossy, and as calm: it looks like the fibreglass body beside it (owner, 729). Of the orange
// peel of sprayed paint only a trace is left. All of them share one material and one small picture.
//
// The picture holds nothing but tones along one direction: white, the shadow in the gap round a door, and one louvre from top to bottom. Every thin dark
// line on a door is a piece of it. Drawn as black shapes those lines were thinner than a pixel from a few metres and broke into dashes and dots (user);
// as a picture they are averaged when they get small and stay one soft, whole line.
import * as THREE from 'three';
import { gelGloss } from '../../core/gloss.js';

const H = 1024;
/** Places in the picture (v = height in it, 0…1). Lines are laid out in metres across the door, with a margin of plain paint on both sides: far away the small copies of the picture spread a
 *  line over the pixels beside it, and it stays whole. Ending at the line's own edge, a gap of 4 mm broke into dashes from eight metres.
 *  PLAIN paint · bandV: the gap round a door and the groove in the frame beside it, d = metres outward from the opening's edge, +0.0092 to -0.0133 · pressV: the pressed line, d = metres from its
 *  middle, +-0.0062 · creaseV: the same shade for small parts, 0 = paint, 1 = deepest · louvreV: one louvre from its top (0) to the next one (1) */
const span = (a, b) => (t) => a + (b - a) * Math.min(1, Math.max(0, t));
export const PLAIN = 0.02, creaseV = (t) => 0.065 + 0.035 * t, pressV = (d) => span(0.065, 0.135)((d + 0.0062) / 0.0124), bandV = (d) => span(0.18, 0.45)((0.0092 - d) / 0.0225), louvreV = (t) => 0.58 + 0.30 * t;
const PRESS = [[-1, 1], [-0.0026, 1], [-0.0006, 0.64], [0.0006, 0.64], [0.0026, 1], [1, 1]], BAND = [[-1, 1], [-0.0050, 1], [-0.0041, 0.80], [-0.0036, 0.30], [-0.0032, 0.06], [-0.0006, 0.06], [-0.0002, 0.30], [0.0003, 0.80], [0.0012, 1], [0.0040, 1], [0.0056, 0.82], [0.0072, 1], [1, 1]];
const LOUVRE = [[0, 0.16], [0.07, 0.22], [0.15, 0.66], [0.24, 0.90], [0.30, 1], [0.42, 1], [0.56, 0.94], [0.78, 0.94], [0.84, 0.90], [0.865, 0.30], [0.89, 0.045], [1, 0.03]];      // shadow under the louvre above, sheet, its bulge, lip, the open underside
export const LIP = 0.84;
/** place across the picture, which is the same everywhere there: how much orange peel the paint has. 0 = satin and smooth, like the water heater's door (3061), 0.5 = gloss with all its peel */
const GLOSS = 0.5; export const satin = (g, x = 0) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, x); return g; };

let tones = null; const skins = new Map();
function picture() {
  if (tones) return tones; const c = document.createElement('canvas'); c.width = 4; c.height = H; const g = c.getContext('2d'), im = g.createImageData(4, H), at = (T, t) => { let i = 1; while (i < T.length - 1 && t > T[i][0]) i++; const [a, x] = T[i - 1], [b, y] = T[i], k = Math.min(1, Math.max(0, (t - a) / (b - a))); return x + (y - x) * k * k * (3 - 2 * k); };
  for (let j = 0; j < H; j++) {
    const v = 1 - (j + 0.5) / H, db = 0.0092 - (v - 0.18) / 0.27 * 0.0225, dp = (v - 0.065) / 0.07 * 0.0124 - 0.0062, tl = (v - louvreV(0)) / (louvreV(1) - louvreV(0));
    const e = v > 0.18 && v < 0.45 ? at(BAND, db) : v > 0.065 && v < 0.135 ? at(PRESS, dp) : tl > 0 && tl < 1 ? at(LOUVRE, tl) : tl >= 1 && tl < 1.12 ? 0.03 + 0.97 * (tl - 1) / 0.12 : 1, q = Math.round(255 * (e <= 0.0031308 ? 12.92 * e : 1.055 * e ** (1 / 2.4) - 0.055));      // tones are light, not screen values
    for (let i = 0; i < 4; i++) im.data.set([q, q, q, 255], (j * 4 + i) * 4);
  }
  g.putImageData(im, 0, 0); tones = new THREE.CanvasTexture(c); tones.colorSpace = THREE.SRGBColorSpace; tones.anisotropy = 16; return tones;
}
/** The paint in another shade: the same shader and draw call. */
export function skinOf(color) {
  if (!skins.has(color)) skins.set(color, gelGloss(new THREE.MeshPhysicalMaterial({ name: 'hatchSkin', map: picture(), color, roughness: 0.5, specularIntensity: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }), { peel: 0.0006 }));
  return skins.get(color);
}
export const skinMat = () => skinOf(0xe8ebea);
/** The body's own gelcoat with the same picture: for small covers that lie on the shell and take its light, but need shades of their own (under the wing: utilities.js). */
let onShell = null; export const shellSkin = () => (onShell ||= gelGloss(new THREE.MeshPhysicalMaterial({ name: 'shellSkin', map: picture(), color: 0xf3f0e8, roughness: 0.55, specularIntensity: 0.35, clearcoat: 1, clearcoatRoughness: 0.035 })));
/** Give a shape the place in the picture for all its corners (plain paint unless told otherwise). */
export function toned(g, v = PLAIN) { const n = g.attributes.position.count, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = GLOSS; uv[i * 2 + 1] = v; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
