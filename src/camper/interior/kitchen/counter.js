// The counter: one piece of laminate from the partition to the front wall, notched round the drop-in range (3098), its front edge turned down, and along the corner in between a strip of oak, cut at 45
// degrees between the two sheets (3096, 2817, 3107). On the partition beside the range the mosaic strip.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { K, lmat, slab, wood } from '../kit.js';
import { worldUV } from '../soft.js';
import { KITCHEN } from './plan.js';
import { FRAME } from './range-dims.js';

/** thickness, how far the front stands out before the low part's face, and the leg of the oak strip in the corner: measured in 3096 (the strip and the sheet below it are 28 mm high together, then 4 mm of the board they are glued to) */
const COUNTER = { th: 0.0275, out: 0.0280, strip: 0.0044, board: 0.0048 };

export function buildCounter(root) {
  const front = K.KB - COUNTER.out, back = K.zR - 0.002, { th, strip, board } = COUNTER, x0 = K.partX[1] + 0.0005, x1 = K.bulkX - 0.0005, mid = (KITCHEN.rangeX[0] + KITCHEN.rangeX[1]) / 2;
  const r0 = mid - FRAME.half + 0.0010, r1 = mid + FRAME.half - 0.0010, rb = K.KF + 0.4965;      // the range's notch: its frame lies a millimetre over the edges
  const s = new THREE.Shape();
  [[x0, front], [r0, front], [r0, rb], [r1, rb], [r1, front], [x1, front], [x1, back], [x0, back]].forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  const [sx0, sx1] = [KITCHEN.sinkX[0] - 0.003, KITCHEN.sinkX[1] + 0.003], [sz0, sz1] = [KITCHEN.sinkZ[0] - 0.003, KITCHEN.sinkZ[1] + 0.003];   // the bowl hangs in it, rim covers the edge
  const hole = new THREE.Path(), r = 0.03;
  hole.moveTo(sx0 + r, -sz0); hole.lineTo(sx1 - r, -sz0); hole.quadraticCurveTo(sx1, -sz0, sx1, -sz0 - r);
  hole.lineTo(sx1, -sz1 + r); hole.quadraticCurveTo(sx1, -sz1, sx1 - r, -sz1); hole.lineTo(sx0 + r, -sz1);
  hole.quadraticCurveTo(sx0, -sz1, sx0, -sz1 + r); hole.lineTo(sx0, -sz0 - r); hole.quadraticCurveTo(sx0, -sz0, sx0 + r, -sz0);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, K.CT - th, 0);
  { // the corner along the front is cut off: the top ends `strip` further back, the front as much lower
    const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) if (P.getY(i) > K.CT - 1e-5 && P.getZ(i) < front + 1e-5) { if (Math.abs(N.getZ(i)) > 0.5) P.setY(i, K.CT - strip); else P.setZ(i, front + strip); } }
  worldUV(g, 0.40);
  const counter = new THREE.Mesh(g, mat('counterMontanaDusk')); counter.name = 'counter'; counter.castShadow = counter.receiveShadow = true; root.add(counter);
  const oak = new THREE.MeshStandardMaterial({ name: 'counterStrip', map: stripPicture(), roughness: 0.55 }), e = 0.0002;
  for (const [a, b] of [[x0, r0], [r1, x1]]) {
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([[b, K.CT - strip, front - e], [a, K.CT - strip, front - e], [a, K.CT + e, front + strip], [b, K.CT + e, front + strip]].flat(), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([b / 0.4, 0, a / 0.4, 0, a / 0.4, 1, b / 0.4, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals();
    const m = new THREE.Mesh(q, oak); m.name = 'counterStrip'; m.receiveShadow = true; root.add(m);
    slab(root, [a, K.CT - th - board, front + 0.0010], [b, K.CT - th + 0.0002, K.KB + 0.0100], wood(), { cast: false }).name = 'counterBoard';
  }
}
/** the strip's wood, 0.4 m of it: golden with greyish stretches, along both edges the thin grey line of the cut sheet. All in the picture, so that it melts away with distance instead of breaking into dashes */
function stripPicture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 32; const g = c.getContext('2d'); let q = 7; const rnd = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; };
  g.fillStyle = '#b8935c'; g.fillRect(0, 0, 1024, 32); for (let x = 40; x < 1024; x += 130 + 110 * rnd()) { const w = 40 + 70 * rnd(); for (let i = 0; i < 32; i++) { g.fillStyle = 'rgba(136,117,99,0.75)'; g.fillRect(x + i * 0.9 + 6 * rnd(), i, w + 8 * rnd(), 1); } }
  for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(${rnd() < 0.7 ? '92,66,36' : '232,200,146'},${0.10 + 0.22 * rnd()})`; g.fillRect(rnd() * 1100 - 80, rnd() * 32, 60 + 240 * rnd(), 0.8 + rnd()); }
  g.fillStyle = '#5d5550'; g.fillRect(0, 0, 1024, 4); g.fillRect(0, 28, 1024, 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 16; return t;
}

// mosaic strip on the partition: 26 tiles of an inch from the wood trim to the wall, six courses, no profile on top, only a thin line of white caulk all round (5576, 7879)
export function mosaicStrip(root) {
  const U = 0.0259, h = 0.1530, z0 = K.KF + 0.0050, z1 = Math.min(K.zR - 0.001, z0 + 26 * U), y = K.CT + 0.0028, x = K.partX[1], m = mat('mosaic').clone();
  for (const k of ['map', 'normalMap', 'roughnessMap']) { const t = m[k] = m[k].clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; const n = (z1 - z0) / U / 9; t.repeat.set(n, 1); t.offset.set(1 - n % 1, 0); t.needsUpdate = true; }      // counted from the aisle's end
  const s = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, h), m); s.rotation.y = Math.PI / 2; s.position.set(x + 0.0032, y + h / 2, (z0 + z1) / 2); s.receiveShadow = true; s.name = 'mosaicStrip'; root.add(s);
  slab(root, [x - 0.001, K.CT, z0], [x + 0.0030, y + h, z1], lmat('blackMatte'), { cast: false });
  const caulk = lmat('jointBead'), bead = (a, b) => slab(root, a, b, caulk, { cast: false, tile: 0.5 }); bead([x - 0.001, y + h, z0 - 0.0026], [x + 0.0036, y + h + 0.0030, z1]); bead([x - 0.001, K.CT - 0.001, z0 - 0.0026], [x + 0.0044, y, z1]); bead([x - 0.001, y - 0.001, z0 - 0.0026], [x + 0.0036, y + h + 0.001, z0]);
}
