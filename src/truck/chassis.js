// Underbody: frame, axles, springs, driveline, tank, spare (underbody.js), exhaust (exhaust.js),
// power running boards (animated), mud flaps (mudflaps.js), Torklift tie-downs with
// their FastGun turnbuckles reaching up to the camper (tiedowns.js).
import * as THREE from 'three';
import { D } from './dims.js';
import { TM } from './mats.js';
import { cylinderBetween } from '../core/geom.js';
import { CAMPER } from '../layout.js';
import { buildExhaust } from './exhaust.js';
import { buildMudflaps } from './mudflaps.js';
import { buildUnderbody, UM } from './underbody.js';
import { buildTiedowns } from './tiedowns.js';

const box = (w, h, d, m, x, y, z, parent) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; parent.add(b); return b; };

export function buildChassis(root) {
  const out = {};
  const g = new THREE.Group(); g.name = 'chassis'; root.add(g);
  buildUnderbody(g);                                     // housings, frame, axles, springs, shocks, driveline, tank, spare
  const axleMat = UM.cast();
  // engine oil pan + transmission (10R140) + transfer case
  box(0.7, 0.18, 0.4, axleMat, 4.35, 0.6, 0, g);
  box(1.0, 0.32, 0.38, axleMat, 3.2, 0.66, 0, g);
  box(0.36, 0.3, 0.42, axleMat, 2.55, 0.62, 0.05, g);
  // DEF tank (driver side, behind cab)
  box(0.36, 0.25, 0.24, TM.texBlack(), 1.85, 0.56, -0.72, g);

  // ------------------------------------------------------- exhaust (exhaust.js)
  out.tailpipe = buildExhaust(g).tip;
  // ------------------------------------------------- power running boards
  out.boards = {};
  for (const s of [1, -1]) {
    const pivot = new THREE.Group(); g.add(pivot);
    const board = new THREE.Group(); pivot.add(board);
    const len = D.boardX[1] - D.boardX[0];
    const top = new THREE.Mesh(new THREE.BoxGeometry(len, 0.025, 0.15), TM.texBlack());
    top.castShadow = true; board.add(top);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(len - 0.006, 0.02, 0.012), new THREE.MeshStandardMaterial({ color: 0xbfbfbf, metalness: 0.9, roughness: 0.3 }));
    lip.position.set(0, -0.004, s * 0.075); board.add(lip);
    // ribbed tread pads
    for (let i = 0; i < 24; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(len - 0.04, 0.004, 0.0034), TM.rubber()); r.name = 'boardRib'; r.position.set(0, 0.0135, -0.065 + i * 0.0057); board.add(r); }
    const links = [];
    for (const lx of [-len * 0.32, len * 0.32]) {
      const link = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.03), TM.frameBlack());
      link.geometry.translate(0, -0.08, 0);
      pivot.add(link); links.push({ link, lx });
    }
    const cx = (D.boardX[0] + D.boardX[1]) / 2;
    out.boards[s > 0 ? 'right' : 'left'] = {
      board, links, side: s,
      pose(t) { // t: 0 stowed (tucked under rocker) → 1 deployed (down & out)
        const z = s * (0.93 + 0.14 * t), y = 0.552 - 0.112 * t;   // stowed 4 mm under the rocker
        board.position.set(cx, y, z);
        for (const { link, lx } of links) {
          link.position.set(cx + lx, 0.6, s * 0.9);
          const dz = z - s * 0.9, dy = y - 0.6;
          link.rotation.x = Math.atan2(-dz, -dy);
          link.scale.y = Math.max(0.2, Math.hypot(dz, dy) / 0.16);
        }
      },
    };
    out.boards[s > 0 ? 'right' : 'left'].pose(0);
  }

  // --------------------------------------------------- mud flaps (mudflaps.js)
  buildMudflaps(g);

  buildTiedowns(g);                                      // Torklift tie-downs + FastGun turnbuckles
  return out;
}
