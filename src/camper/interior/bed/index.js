// Front wall and cabover bedroom (3079 to 3090, 3085, 3107, 3119 to 3121, 2796, 3105), one file for each part:
//   opening.js     the front wall, the wood round the bed's opening, the box the TV hangs on
//   cabwindow.js   the window toward the truck's cab with its curtains
//   bedding.js     platform, 60 x 80 mattress running fore and aft, striped cover, black shams and cream pillows
//   nose.js        cloth and valances round the nose, pale beads
//   ledges.js      the ledges under the side windows, two lift lids each
//   cabinets.js    the cubby under the TV with the speaker (passenger), the closet (driver)
//   drape.js       ONE cream accordion drape (stowed left, pulled right) and its rail
// and here the raised vinyl step in front of the wall; its whole front is one drawer.
import { matTiled } from '../../../core/materials.js';
import { K, ply, makeRun, drawer, slab, walkable, layTiles } from '../kit.js';
import { DINETTE } from '../dinette.js';
import { WX } from './common.js';
import { buildOpening } from './opening.js';
import { buildCabWindow } from './cabwindow.js';
import { buildBedding } from './bedding.js';
import { buildNoseWall, buildBeads } from './nose.js';
import { buildLedges } from './ledges.js';
import { buildCubby, buildCloset } from './cabinets.js';
import { buildDrapeRail, buildDrape } from './drape.js';

const STEP_X = DINETTE.front.x0 + 0.028;      // the step before the bed ends 3 cm in front of the bench's corner (3095)

export function buildBed(ctx) {
  buildOpening(ctx); const cabAct = buildCabWindow(ctx); buildStep(ctx); buildBedding(ctx); buildNoseWall(ctx); buildLedges(ctx); buildCubby(ctx); buildCloset(ctx); buildDrapeRail(ctx); buildBeads(ctx);
  return { drapeAct: buildDrape(ctx), cabAct };
}

/** raised vinyl step between bench face and kitchen face (2796, 3103 to 3107) */
function buildStep({ app, root }) {
  const vinyl = matTiled('vinylPlank', 1, 1), stepTop = K.stepTop;
  const sx = STEP_X, sz = [K.dinetteAisleZ + 0.001, K.KB - 0.001];
  // seven rows of tiles ACROSS the camper, joints where 3105 has them (scripts/tex/gen.mjs plank)
  layTiles(slab(root, [sx - 0.012, stepTop - 0.030, sz[0] - 0.016], [WX + 0.014, stepTop, sz[1] + 0.016], vinyl, { tile: 2.4, r: 0.0149 }), 'z', [sx - 0.012, sz[0]]).name = 'stepTop';      // round only along its free front edge: at the bench, the kitchen and the wall it runs on into them. Rounded there too, it fell away under the white bead (owner, 2026-12-29)
  // the drawer front covers the middle 71% of the riser, with a strip of plain wood on either side (2796); it lies on that face, under the tiles' edge
  const sw = sz[1] - sz[0], dm = sw * 0.145, d0 = sz[0] + dm, d1 = sz[1] - dm, dy0 = K.F + 0.034, dy1 = stepTop - 0.042, fa = sx + 0.0200, fb = fa + 0.012;
  slab(root, [fa, K.F + 0.001, sz[0]], [fb, stepTop - 0.0305, d0 + 0.020], ply(), { grain: 'y', cast: false }).name = 'stepFace'; slab(root, [fa, K.F + 0.001, d1 - 0.020], [fb, stepTop - 0.0305, sz[1]], ply(), { grain: 'y', cast: false }).name = 'stepFace';
  slab(root, [fa, K.F + 0.001, d0 + 0.020], [fb, dy0 + 0.012, d1 - 0.020], ply(), { grain: 'z', cast: false }).name = 'stepFace'; slab(root, [fa, dy1 - 0.012, d0 + 0.020], [fb, stepTop - 0.0305, d1 - 0.020], ply(), { grain: 'z', cast: false }).name = 'stepFace';
  drawer({ run: makeRun(root, '-x', sx), x0: d0, x1: d1, y0: dy0, y1: dy1, z: -0.0195, depth: 0.42, travel: 0.36, id: 'bed.stepDrawer', label: 'Step drawer', group: 'Bed', pull: {} });
  walkable(app, [sx, K.F, sz[0]], [WX + 0.03, stepTop, sz[1]]);
}
