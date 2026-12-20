// Interior finish trim: fabric-covered rounded soffits where the upper
// cabinets meet the ceiling (2802, 5576), vinyl plank floor + removable carpet
// runner in the aisle, aluminum transition at the door.
import * as THREE from 'three';
import { mat, matTiled } from '../../core/materials.js';
import { K, lmat, slab, walkable } from './kit.js';
import { KITCHEN } from './kitchen/cabinets.js';
import { DINETTE } from './dinette.js';

export function buildTrim(ctx) {
  const { root } = ctx;
  const felt = mat('ceilingFelt');
  const r = K.CEIL - K.upperTop;          // fills the gap above the uppers
  // quarter-round cove along x; side=+1 passenger (convex toward -z), -1 driver
  const cove = (x0, x1, faceZ, side) => {
    x0 += 0.001; x1 -= 0.001;            // ends tuck 1 mm inside the end panels (no shared end faces)
    const g = new THREE.CylinderGeometry(r, r, x1 - x0, 20, 1, true, 0, Math.PI / 2);
    g.rotateZ(Math.PI / 2);
    const m = new THREE.Mesh(g, felt);
    // after rotation the arc lies in the y/z plane; orient so it bulges toward the aisle
    m.position.set((x0 + x1) / 2, K.upperTop, faceZ + side * r);
    m.rotation.x = side > 0 ? -Math.PI / 2 : 0;
    m.receiveShadow = true;
    root.add(m);
    // flat felt cap behind the cove up to the wall
    slab(root, [x0, K.CEIL - 0.004, Math.min(faceZ + side * r, side * 1.18)], [x1, K.CEIL, Math.max(faceZ + side * r, side * 1.18)], felt, { cast: false });
    slab(root, [x0, K.upperTop, Math.min(faceZ + side * r, side * 1.18)], [x1, K.upperTop + 0.004, Math.max(faceZ + side * r, side * 1.18)], felt, { cast: false });
  };
  cove(KITCHEN.uppers.U3[0], K.bulkX, K.UF, 1);                 // over the 3 kitchen uppers
  cove(K.xR, KITCHEN.uppers.U3[0], K.KF, 1);                     // over the full-height column
  const DU = ctx.dinetteUppers || { x: [-0.62, 0.43], face: K.DUF };
  cove(DU.x[0], DU.x[1], DU.face, -1);                            // over the 2 dinette uppers

  // ---- floor: vinyl planks over the aisle, carpet runner
  const vinyl = matTiled('vinylPlank', 1, 1);
  slab(root, [K.xR + 0.001, K.F + 0.0015, -K.basement + 0.001], [K.xF - 0.003, K.F + 0.006, K.basement - 0.001], vinyl, { tile: 2.4, cast: false }).name = 'floorVinyl';
  walkable(ctx.app, [K.xR, K.F, -K.basement], [K.bedEdgeX, K.F + 0.006, K.basement]);          // aisle floor (the step + bath pan have their own)
  const runner = slab(root, [-1.98, K.F + 0.006, -0.108], [K.bedEdgeX - 0.03, K.F + 0.016, 0.428], mat('carpet'), { tile: 0.35, cast: false });
  runner.name = 'carpetRunner'; runner.geometry.computeVertexNormals();
  // bound edge of the runner (beside it, not over it)
  for (const [za, zb] of [[-0.12, -0.108], [0.428, 0.44]]) slab(root, [-1.98, K.F + 0.0062, za], [K.bedEdgeX - 0.03, K.F + 0.0175, zb], lmat('blackMatte'), { cast: false });
  // aluminum threshold at the entry door
  slab(root, [K.xR, K.F + 0.006, -0.26], [K.xR + 0.05, K.F + 0.018, 0.40], mat('trimAluminum'), { cast: false });
}
