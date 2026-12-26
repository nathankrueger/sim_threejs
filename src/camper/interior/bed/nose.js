// The rounded nose over the pillows (3079, 3083, 3085, 8408): cloth on the slope, a strip of wood at its foot, the arched black valance under the ceiling and the two over the side windows;
// and the pale beads where walls, ceiling and slope meet. (../nose.js bends whatever reaches into the rounding.)
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { K, ply, slab, meshBox, ceilBead, wallBead } from '../kit.js';
import { valance, noseBand, hangValance } from '../soft.js';
import { OPENINGS, NOSE_END, noseLean } from '../../../layout.js';
import { NX0, NXS, noseX, E, WX, P, zW } from './common.js';

export function buildNoseWall({ root }) {
  const felt = mat('ceilingFelt');
  slab(root, [NX0, P + 0.045, -zW + 0.003], [NX0 + 0.008, 2.505, zW - 0.003], felt, { tile: 0.5, cast: false }).name = 'noseFelt';
  slab(root, [NX0 - 0.056, P + 0.002, -zW + 0.003], [NX0 - 0.041, P + 0.21, zW - 0.003], ply(), { grain: 'z', cast: false }); slab(root, [NX0 - 0.056, P + 0.20, -zW + 0.003], [NX0 - 0.001, 2.552, zW - 0.003], ply(), { grain: 'z', cast: false });
  { const y1 = 2.9995, dy = y1 - 2.5, L = Math.hypot(dy, NXS * dy), m = meshBox(0.004, L, 2 * zW - 0.006, felt, [(noseX(2.5) + noseX(y1)) / 2 - 0.004, (2.5 + y1) / 2 - 0.003, 0], { tile: 0.5, cast: false }); m.rotation.z = Math.atan(NXS); m.name = 'noseFeltSlope'; root.add(m); }      // ends behind the grey board: higher up it cut through the valance's rolled edge (owner, 662)
  // its upper edge lies straight along the ceiling at x 2.776 from wall to wall; from there it leans forward, 36 cm to the metre, until its tips rest on the nose's slope (in the photos up to 70:
  // the slope as built, taken from outside, leaves no more room). Black down to 3.08 in the middle, the grey board behind it ends level at 3.00 (3079, 3083, 3085, 8408)
  { const x = (y) => 2.776 + 0.36 * (3.157 - y), top = (z) => { const a = Math.min(Math.abs(z), NOSE_END.z); let y = 3.157; for (let i = 0; i < 8; i++) y = K.ceil(x(y), a) + 0.003; return y; };
    hangValance(root, noseBand({ hw: zW - 0.0015, end: NOSE_END.z, top, x }), [0, 0, 0], 0, 'noseValance').traverse((o) => { o.userData.fitted = true; }); }      // it already keeps inside the shell: nose.js would bend its ends into the room
  for (const [key, side] of [['caboverLeft', -1], ['caboverRight', 1]]) {
    const w = OPENINGS.windows[key];
    const va = w.x[0] - 0.061, vb = Math.min(w.x[1] + 0.043, 2.716);        // its front corner meets the nose valance's upper edge for the eye; lower down a wedge of wallpaper shows between the two (3079, 3083)
    hangValance(root, valance(vb - va, { depth: 0.125, hEnd: 0.113, hMid: 0.050, straight: true, roll: 0.0082, drop: 0.131 }), [(va + vb) / 2, w.y[1] + 0.077, side * (zW - 0.001)], side > 0 ? Math.PI : 0, 'windowValance', true);      // the grey board behind it ends at y 2.964: read in 3079, 3083 and 3088, 4 mm apart
  }
}

/** the pale beads round the cabover, and the one on the room's side of the front wall */
export function buildBeads({ app, root }) {
  // and along both side walls: under the ceiling as far as the nose valance, and down the joint with the nose's slope to the ledge (3079, 3083; owner, 662)
  // Beside the nose the wall leans in and the cloth bends down, both in flat pieces: there the bead follows the pieces as they are, or the cloth swallowed bits of it (owner, 726)
  const corner = (() => {
    const L = { c: [], w: [] }, ray = new THREE.Raycaster(); app.root.updateMatrixWorld(true); app.root.traverse((o) => { if (o.isMesh && /^(innerWall(Nose|Right)|ceilingSlope)$/.test(o.name)) L[o.name[0] === 'c' ? 'c' : 'w'].push(o); });
    const hit = (k, p, d) => { ray.set(root.localToWorld(new THREE.Vector3(...p)), new THREE.Vector3(...d)); ray.far = 0.4; const h = ray.intersectObjects(L[k], false)[0]; return h && root.worldToLocal(h.point.clone()); }, wall = (x, y) => zW - (hit('w', [x, y, 0.90], [0, 0, 1])?.z ?? zW - noseLean(x, y)), at = new Map();
    return (x) => { if (!at.has(x)) { let y = K.ceil(x, zW - noseLean(x, 3.12) - 0.002) + 0.003; for (let k = 0; k < 3; k++) y = hit('c', [x, y - 0.10, zW - wall(x, y - 0.005) - 0.003], [0, 1, 0])?.y ?? y; const a = wall(x, y - 0.014), b = wall(x, y - 0.004); at.set(x, { y, lean: (v) => b + (b - a) * (v - y + 0.004) / 0.010 }); } return at.get(x); }; })();
  for (const side of [1, -1]) { const x0 = E + 0.004, n0 = 2.56, flat = Array.from({ length: 13 }, (_, i) => x0 + (n0 - x0) * i / 12), bend = Array.from({ length: 28 }, (_, i) => n0 + (2.776 - n0) * i / 27), ys = bend.map((x) => corner(x).y); for (let k = 0; k < 12; k++) for (let i = 1; i < 27; i++) ys[i] = (ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4; bend.forEach((x, i) => { ys[i] -= 0.012 * Math.max(0, (x - 2.700) / 0.076) ** 1.5; });      // one calm line over the pieces; its last 7 cm sink a centimetre, behind the side valance, where the cloth's edge curls down before it; from the straight wall it goes over to them within 10 cm, not in a step
    wallBead(root, side, [...flat.map((x) => [x, K.ceil(x, zW - 0.002) + 0.003]), ...bend.slice(1).map((x, i) => [x, ys[i + 1]])], (x, y) => { const w = Math.min(1, Math.max(0, (x - n0) / 0.10)); return w && (w * w * (3 - 2 * w)) * corner(bend.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a))).lean(y); }); wallBead(root, side, [2.985, 2.556].map((y) => [noseX(y) - 0.0095, y])); wallBead(root, side, [[NX0 - 0.0565, 2.558], [NX0 - 0.0565, 2.498]]); }
  ceilBead(root, E, 0.004, -zW + 0.004, zW - 0.004); ceilBead(root, WX - 0.0005, -0.0035, K.DUF - 0.010, K.UF + 0.010);
}
