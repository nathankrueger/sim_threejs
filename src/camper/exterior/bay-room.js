// What all parts of the plumbing bay (plumbing-bay.js) share: its size inside, directions, printed surfaces, putting a part in its place.
import * as THREE from 'three';
import { OPENINGS } from '../../layout.js';

export const OC = OPENINGS.compartments, G = 1;
export const X0 = -0.389, X1 = 0.322, FLOOR = -0.235, TOP = 0.25, BACK = -0.553;   // inside of the bay
export const X = [1, 0, 0], NX = [-1, 0, 0], Y = [0, 1, 0], NY = [0, -1, 0], Z = [0, 0, 1], NZ = [0, 0, -1];
export const SX = -0.068, SZ = -0.222;                                             // axis of the 3" drain

/** Printed or drawn surface: canvas texture (mipmapped, so fine print turns grey instead of flickering). */
export function print(w, h, draw, { px = 3600, clear = false, rough = 0.45, metal = 0 } = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const g = c.getContext('2d'); draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: metal, ...(clear ? { transparent: true, alphaTest: 0.02, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}) });
}
export const put = (parent, geo, m, mx, name) => { const o = new THREE.Mesh(geo, m); if (mx) o.applyMatrix4(mx); if (name) o.name = name; o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
/** Matrix for flat prints: centre p, normal n, text's up u. */
export const face = (p, n, u) => { const z = new THREE.Vector3(...n), y = new THREE.Vector3(...u), x = y.clone().cross(z); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...p); };
/** Raised lettering moulded in black plastic: a light upper edge, a dark lower one. */
export const emboss = (g, draw, H) => { const o = H * 0.012; g.save(); g.translate(-o, -o); draw(g, 'rgba(140,142,146,0.34)'); g.restore(); g.save(); g.translate(o, o); draw(g, 'rgba(0,0,0,0.6)'); g.restore(); };
export const waves = (g, x, y, w, s) => { for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i <= 24; i++) g.lineTo(x + w * i / 24, y + k * s * 1.7 + Math.sin(i / 24 * Math.PI * 5) * s * 0.45); g.stroke(); } };
export const LEGX = 0.0375;                                                      // from a fitting's middle to where its pipe begins
