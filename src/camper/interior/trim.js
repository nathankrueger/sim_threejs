// Interior finish trim: pale beads where walls and upper cabinets meet the ceiling, vinyl plank floor with the beige carpet
// and the grey door mat over it.
import * as THREE from 'three';
import { matTiled } from '../../core/materials.js';
import { carpet, chenille, BOBBLE } from '../../core/textures.js';
import { K, lmat, slab, walkable, layTiles, ceilBead } from './kit.js';
import { chenilleCells } from '../../core/recipes.js';
import { carpetGeo, chenilleGeo } from './floor-pile.js';
import { DINETTE } from './dinette.js';

export function buildTrim(ctx) {
  const { root } = ctx;
  // the pale beads: round the ceiling where the partition and the clock's wall meet it, and along the upper cabinets (5576, 3085, 3109, 2340)
  const DU = ctx.dinetteUppers, bar = (x0, x1, z, dir) => { const y = K.ceil(0, z); slab(root, [x0, y - 0.0022, Math.min(z, z + dir * 0.003)], [x1, y + 0.004, Math.max(z, z + dir * 0.003)], lmat('jointBead'), { cast: false }).name = 'cabinetBead'; };
  ceilBead(root, K.partX[1], 0.0035, K.KF + 0.010, K.UF); ceilBead(root, K.bathX1, 0.0035, DU.face, K.dinetteAisleZ - 0.012);
  bar(K.partX[1] + 0.004, K.bulkX - 0.004, K.UF, -1); bar(DU.x[0] + 0.008, DU.x[1] - 0.008, DU.face, 1);

  // ---- floor: vinyl planks over the aisle, carpet on top
  const vinyl = matTiled('vinylPlank', 1, 1);
  layTiles(slab(root, [K.xR + 0.001, K.F + 0.0015, -K.basement + 0.001], [DINETTE.front.x0 + 0.050, K.F + 0.006, K.basement - 0.001], vinyl, { tile: 2.4, cast: false }), 'x', [K.xR + 0.13, -0.223]).name = 'floorVinyl';
  walkable(ctx.app, [K.xR, K.F, -K.basement], [K.bulkX, K.F + 0.006, K.basement]);          // aisle floor (the step + bath pan have their own)
  // Beige cut-pile carpet, one piece cut to the aisle: 4 cm of plank show along the benches (3104), 2.4 along the bath's sill (3092, 3094), 1 cm along the kitchen's low part (3101, 2817), and it
  // touches the partition's edge and the panels behind it (2817, 3122),
  // and the grey chenille mat at the door (3122, 3069, 3108).
  const xs = DINETTE.front.x0 + 0.012, zk = K.KF - 0.001, zl = K.KB - 0.011, zb = K.bathZ + 0.064, zd = K.dinetteAisleZ + 0.040, xp = K.bathX1 - 0.232, xr = K.xR + 0.002;
  // the mat, 51 cm by 67: right up against the brush under the screen door, to the pantry (3122, 3069, 3123), from the bath's sill to the cabinet (3092, 3108)
  const xa = K.xR + 0.019, xm = K.xR + 0.528, za = K.bathZ + 0.0665;
  const pile = (name, tex, geo) => {
    const m = new THREE.MeshStandardMaterial({ name, map: tex.map, normalMap: tex.normalMap, vertexColors: true, roughness: 1 }), q = new THREE.Mesh(geo, m); q.name = name; q.receiveShadow = true; root.add(q); return q;
  };
  // it lies on the carpet, which runs on to the door beneath it (5603). Next to the mat the carpet lies in its shade
  const shade = (x) => (x < xm + 0.040 ? 0.62 + 0.38 * Math.max(0, (x - xm) / 0.040) : 1);
  pile('carpetRunner', carpet(), carpetGeo([[xr, zb], [xp, zb], [xp, zd], [xs, zd], [xs, zl], [K.partX[1] + 0.005, zl], [K.partX[1] + 0.005, zk], [xr, zk]], { base: K.F + 0.0062, top: K.F + 0.016, under: shade }));
  pile('carpetMat', chenille(), chenilleGeo([xa, xm], [za, K.KF - 0.0006], { base: K.F + 0.0145, top: K.F + 0.034, pitch: BOBBLE.pitch, tile: BOBBLE.tile, cells: chenilleCells(BOBBLE.n) }));
}
