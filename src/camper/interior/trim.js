// Interior finish trim: fabric-covered rounded soffits where the upper
// cabinets meet the ceiling (2802, 5576), vinyl plank floor + removable carpet
// runner in the aisle, aluminum transition at the door.
import * as THREE from 'three';
import { mat, matTiled } from '../../core/materials.js';
import { K, lmat, slab, walkable } from './kit.js';
import { bolster } from './soft.js';
import { KITCHEN } from './kitchen/cabinets.js';
import { DINETTE } from './dinette.js';

export function buildTrim(ctx) {
  const { root } = ctx;
  const felt = mat('ceilingFelt');
  // half-round felt soffits over both upper runs, domed ends (5576, 3085, 3103); the rear column has none
  const soffit = (x0, x1, yBot, face, dir) => {
    const m = new THREE.Mesh(bolster(x0, x1, { yBot, yTop: K.CEIL + 0.002, face, dir, bulge: 0.125 }), felt); m.name = 'soffitBolster'; m.castShadow = m.receiveShadow = true; root.add(m);
    slab(root, [x0 + 0.004, yBot + 0.001, dir < 0 ? face + 0.022 : -K.zR + 0.003], [x1 - 0.004, K.CEIL - 0.003, dir < 0 ? K.zR - 0.003 : face - 0.022], felt, { tile: 0.5, cast: false });   // closes the box behind it
  };
  soffit(K.partX[1] + 0.004, K.bulkX - 0.006, K.upperTop, K.UF, -1);
  const DU = ctx.dinetteUppers;
  soffit(DU.x[0] + 0.002, DU.x[1] - 0.004, DU.top, DU.face, 1);

  // ---- floor: vinyl planks over the aisle, carpet runner
  const vinyl = matTiled('vinylPlank', 1, 1);
  slab(root, [K.xR + 0.001, K.F + 0.0015, -K.basement + 0.001], [DINETTE.front.x0 + 0.02, K.F + 0.006, K.basement - 0.001], vinyl, { tile: 2.4, cast: false }).name = 'floorVinyl';
  walkable(ctx.app, [K.xR, K.F, -K.basement], [K.bulkX, K.F + 0.006, K.basement]);          // aisle floor (the step + bath pan have their own)
  const runner = slab(root, [-1.98, K.F + 0.006, -0.108], [DINETTE.front.x0 - 0.016, K.F + 0.016, 0.428], mat('carpet'), { tile: 0.35, cast: false });
  runner.name = 'carpetRunner'; runner.geometry.computeVertexNormals();
  // bound edge of the runner (beside it, not over it)
  for (const [za, zb] of [[-0.12, -0.108], [0.428, 0.44]]) slab(root, [-1.98, K.F + 0.0062, za], [DINETTE.front.x0 - 0.016, K.F + 0.0175, zb], lmat('blackMatte'), { cast: false });
  // aluminum threshold at the entry door
  slab(root, [K.xR, K.F + 0.006, -0.26], [K.xR + 0.05, K.F + 0.018, 0.40], mat('trimAluminum'), { cast: false });
}
