// The bed: platform, mattress, the rumpled striped cover and the pillows (3083, 3085, 3088, 3103).
import * as THREE from 'three';
import { matTiled } from '../../../core/materials.js';
import { slab, mergeAt } from '../kit.js';
import { duvet, mattress as mattressGeo, pillow, clothMat } from '../soft.js';
import { E, P, zW, mW, mT, mTop, mx0, mx1, place } from './common.js';

export function buildBedding({ root }) {
  slab(root, [E, P - 0.06, -zW + 0.002], [3.262, P, zW - 0.002], matTiled('wallpaper', 1, 1), { cast: false, tile: 0.9 }).name = 'bedPlatform';      // papered like the walls: a strip of it shows between the rail and the mattress (3085, 3105)
  const mattress = new THREE.Mesh(mattressGeo(mx1 - mx0, mT - 0.004, mW), clothMat('sheet'));   // light mauve-grey fitted sheet (3085, 3103)
  mattress.position.set((mx0 + mx1) / 2, P + mT / 2, 0); mattress.castShadow = mattress.receiveShadow = true; root.add(mattress);
  // rumpled striped cover, spilling over the foot inside the opening (scripts/cloth/duvet.mjs)
  const dv = duvet({ x0: mx0, top: mTop }), stripe = clothMat('stripe'); place(root, dv.geo, stripe, 'duvet');
  { // its buttoned end is the hem at the foot: grey shell buttons, visible on the driver half (3085)
    const btn = new THREE.LatheGeometry([[0.0072, 0], [0.0074, 0.0014], [0.0066, 0.0030], [0.0052, 0.0028], [0.0042, 0.0017], [0, 0.0017]].map(([r, y]) => new THREE.Vector2(r, y)), 20), up = new THREE.Vector3(0, 1, 0), geos = [];
    for (let k = 0; k < 6; k++) { const { p, n } = dv.at(3, 14 + k * 14); if (n.x > 0.3) n.negate(); const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, n)); p.addScaledVector(n, 0.0002); geos.push([btn, p.toArray(), [e.x, e.y, e.z]]); }
    place(root, mergeAt(geos), new THREE.MeshStandardMaterial({ name: 'duvetButton', color: 0x8f8a8a, roughness: 0.35 }), 'duvetButtons');
  }
  // two plump black shams, plush with thin quilting seams inside a loose flat border (user: a seam round the edge, no pleats, but texture), leaning back on two cream
  // sleeping pillows that lie flat against the nose (3083, 3085: cream shows in the gap between them)
  const black = clothMat('black'), cream = clothMat('cream');
  [[-0.350, 4, 0.03], [0.345, 9, -0.04]].forEach(([z, seed, yaw]) => { const q = place(root, pillow(0.44, 0.66, 0.165, { seed, rest: 0.8, nx: 72, nz: 88 }), cream, 'pillowBack'); q.rotation.set(0, yaw, 0.05); q.position.set(3.058, mTop + 0.072, z); });
  [[-0.366, 3, 0.03], [0.372, 8, -0.04]].forEach(([z, seed, yaw]) => { const q = place(root, pillow(0.50, 0.70, 0.185, { seed, flange: 0.042, rest: 0.2, plush: true, nx: 64, nz: 80 }), black, 'pillow'); q.rotation.set(0, yaw, 0.74); q.position.set(2.868, mTop + 0.232, z); });
}
