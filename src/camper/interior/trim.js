// Interior finish trim: fabric-covered rounded soffits where the upper
// cabinets meet the ceiling (2802, 5576), vinyl plank floor with the beige carpet
// and the grey door mat over it, aluminum transition at the door.
import * as THREE from 'three';
import { mat, matTiled } from '../../core/materials.js';
import { carpet } from '../../core/textures.js';
import { K, lmat, slab, walkable, layTiles } from './kit.js';
import { OPENINGS } from '../../layout.js';
import { bolster, carpetGeo } from './soft.js';
import { KITCHEN } from './kitchen/cabinets.js';
import { DINETTE } from './dinette.js';

export function buildTrim(ctx) {
  const { root } = ctx;
  const felt = mat('ceilingFelt');
  // half-round felt soffits over both upper runs, domed ends (5576, 3085, 3103); the rear column has none
  const soffit = (x0, x1, yBot, face, dir, bulge) => {
    const m = new THREE.Mesh(bolster(x0, x1, { yBot, yTop: K.ceil(0, face + dir * bulge * 0.7) + 0.002, face, dir, bulge }), felt); m.name = 'soffitBolster'; m.castShadow = m.receiveShadow = true; root.add(m);
    slab(root, [x0 + 0.004, yBot + 0.001, dir < 0 ? face + 0.022 : face - 0.030], [x1 - 0.004, K.ceil(0, face) + 0.004, dir < 0 ? face + 0.030 : face - 0.022], felt, { tile: 0.5, cast: false });   // closes the gap behind it
  };
  soffit(K.partX[1] + 0.004, K.bulkX - 0.006, K.upperTop, K.UF, -1, 0.085);
  const DU = ctx.dinetteUppers;
  soffit(DU.x[0] + 0.002, DU.x[1] - 0.004, DU.top, DU.face, 1, 0.060);

  // ---- floor: vinyl planks over the aisle, carpet on top
  const vinyl = matTiled('vinylPlank', 1, 1);
  layTiles(slab(root, [K.xR + 0.001, K.F + 0.0015, -K.basement + 0.001], [DINETTE.front.x0 + 0.050, K.F + 0.006, K.basement - 0.001], vinyl, { tile: 2.4, cast: false }), 'x', [K.xR + 0.13, -0.223]).name = 'floorVinyl';
  walkable(ctx.app, [K.xR, K.F, -K.basement], [K.bulkX, K.F + 0.006, K.basement]);          // aisle floor (the step + bath pan have their own)
  // Beige cut-pile carpet, one piece cut to the aisle with a strip of plank showing around it (3098, 3103, 3104, 2818),
  // and the grey shag mat at the door (3108, 3072, 2340).
  const xm = K.xR + 0.525, xs = DINETTE.front.x0 + 0.012, zk = K.KF - 0.020, zb = K.bathZ + 0.080, zd = K.dinetteAisleZ + 0.026, xp = K.bathX1 - 0.232;
  const pile = (name, tex, geo) => {
    const m = new THREE.MeshStandardMaterial({ name, map: tex.map, normalMap: tex.normalMap, vertexColors: true, roughness: 1 }), q = new THREE.Mesh(geo, m); q.name = name; q.receiveShadow = true; root.add(q); return q;
  };
  pile('carpetRunner', carpet(), carpetGeo([[xm - 0.02, zb], [xp, zb], [xp, zd], [xs, zd], [xs, zk], [xm - 0.02, zk]], { base: K.F + 0.0062, top: K.F + 0.016 }));
  pile('carpetMat', carpet({ shag: true }), carpetGeo([[K.xR + 0.053, zb], [xm, zb], [xm, zk], [K.xR + 0.053, zk]], { base: K.F + 0.0065, top: K.F + 0.025, fuzz: 0.0036, wave: 0.0022, shade: 0.10, seed: 5 }));
  // aluminum threshold at the entry door
  slab(root, [K.xR, K.F + 0.006, OPENINGS.entryDoor.frameZ[0] + 0.012], [K.xR + 0.05, K.F + 0.018, OPENINGS.entryDoor.frameZ[1] - 0.012], mat('trimAluminum'), { cast: false });
}
