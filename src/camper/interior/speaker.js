// The round black speaker of the camper's radio, one product in three places: the end of the cubby by the bed, the ledge beside it (3079, 3083, 3088, 3090) and the front dinette bench (3095, from behind 3116).
import * as THREE from 'three';
import { mergeAt } from './kit.js';

/** The round black speaker: a glossy flange 2 cm wide with four sunk screws (three can be counted in 3079) round a domed grille of perforated metal. Faces +z. */
export function speakerGeo() {
  const V = (r, y) => new THREE.Vector2(r, y), turn = (p, n) => new THREE.LatheGeometry(p.map(([r, y]) => V(r, y)), n).rotateX(Math.PI / 2);
  const ring = turn([[0.0530, 0.0006], [0.0532, 0.0030], [0.0545, 0.0042], [0.0700, 0.0046], [0.0728, 0.0036], [0.0740, 0.0014], [0.0740, 0]].reverse(), 44), cone = turn([[0, 0.0104], [0.0170, 0.0099], [0.0330, 0.0080], [0.0450, 0.0052], [0.0533, 0.0022]].reverse(), 32), uv = cone.attributes.uv, P = cone.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / 0.0168, P.getY(i) / 0.0168); { const u = ring.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5, 0.5); }      // the flange takes one dark dot of the sheet's picture
  const head = turn([[0, 0.0012], [0.0010, 0.0003], [0.0024, 0.0010], [0.0036, 0.0006], [0.0038, 0]].reverse(), 12); return { ring, cone, screws: mergeAt([0.18, 0.68, 1.18, 1.68].map((a) => [head, [Math.cos(a * Math.PI) * 0.0630, Math.sin(a * Math.PI) * 0.0630, 0.0043]])) };
}
/** its perforated sheet: staggered round holes 2.1 mm apart, a picture that turns even grey-black with distance */
let sheet = null;
export function speakerMesh() {
  if (sheet) return sheet;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#151617'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#040404'; for (let j = 0; j < 9; j++) for (let i = -1; i < 9; i++) { g.beginPath(); g.arc((i + (j % 2 ? 0.5 : 0)) * 16, j * 16, 5.2, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return sheet = new THREE.MeshStandardMaterial({ name: 'speakerMesh', color: 0x6a6a6a, map: t, roughness: 0.72 });
}
