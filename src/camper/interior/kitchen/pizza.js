// A home-baked pepperoni pizza for the oven (user: "make it look real"; in 5576 one is being pulled out of this very oven). Its shapes and pictures are
// sums of a few fields of noise: pizza-bake.js, which another core works through from the moment this file is here (core/far.js).
import * as THREE from 'three';
import { far } from '../../../core/far.js';

let baked = far('pizza');
/** wait for this before calling pizza(), or it bakes one on the spot */
export const pizzaReady = () => baked?.ready();
const canvas = (rgba, n) => { const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').putImageData(new ImageData(rgba, n, n), 0, 0); return c; };
const texture = (rgba, n, srgb) => { const t = new THREE.CanvasTexture(canvas(rgba, n)); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const solid = ({ pos, uv, idx, nor }) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (nor) g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); if (!nor) g.computeVertexNormals(); return g; };

export function pizza({ r = 0.145 } = {}) {
  const root = new THREE.Group(); root.name = 'pizza'; const { N, M, n, top, skin, bottom, body, discs, under } = (baked || far('pizza')).now(), k = r / 145;
  const add = (g, m, name) => { const o = new THREE.Mesh(g.scale(k, k, k), m); o.name = name; o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  baked = null; const nor = texture(top.nor, N), orm = texture(top.orm, N), v2 = (s) => new THREE.Vector2(s, s);
  add(solid(body), new THREE.MeshPhysicalMaterial({ name: 'pizzaTop', map: texture(top.col, N, true), normalMap: nor, normalScale: v2(1), roughnessMap: orm, roughness: 1, clearcoatMap: orm, clearcoat: 0.3, clearcoatRoughness: 0.3, clearcoatNormalMap: nor, clearcoatNormalScale: v2(0.8) }), 'pizzaTop');
  const sn = texture(skin.nor, M), so = texture(skin.orm, M);
  add(solid(discs), new THREE.MeshPhysicalMaterial({ name: 'pepperoni', map: texture(skin.col, M, true), normalMap: sn, roughnessMap: so, roughness: 1, clearcoatMap: so, clearcoat: 0.22, clearcoatRoughness: 0.3, clearcoatNormalMap: sn, side: THREE.DoubleSide }), 'pepperoni');
  add(solid(under), new THREE.MeshStandardMaterial({ name: 'pizzaBase', map: texture(bottom, n, true), roughness: 0.9 }), 'pizzaBase');
  return root;
}
