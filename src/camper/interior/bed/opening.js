// The front wall and the wood round the bed's opening (3085, 3107, 3109, 3119), and the wood box beside it that carries the TV (3086, 3087, 3089, 3090).
// The wall is ONE plane. The opening is low only in the middle; on both sides its sill steps up: over the counter's end and over the dinette bench.
import * as THREE from 'three';
import { matTiled } from '../../../core/materials.js';
import { K, woodDark, slab, solid, flamePanel, ceilWall, ceilStops } from '../kit.js';
import { worldUV } from '../soft.js';
import { OPENINGS } from '../../../layout.js';
import { E, WX, P, zW, TV_BOX, place, roundRect } from './common.js';

const T = 0.014;                                  // trim width: a slim casing (3119, 3109)

export function buildOpening(ctx) {
  const { app, root } = ctx, wp = matTiled('wallpaper', 1, 1), ct = OPENINGS.windows.cabThru;
  const [oz0, oz1] = K.bedOpenZ, oT = K.bedOpenTop, oB = P - 0.002, nz = K.bedNotch.z, nl = K.bedNotch.zl, nY = P + K.bedNotch.y;
  {
    // into the ceiling: no daylight over the top. Below the bed the camper's leaning front skin is right behind it: only a thin sheet there, its corners drawn in
    const yS = P - 0.09, top = ceilStops(-zW - 0.006, zW + 0.006).map((z) => [z, K.ceil(WX, z) + 0.006]).reverse(), s = new THREE.Shape([[-zW - 0.006, yS], [zW + 0.006, yS], ...top].map((q) => new THREE.Vector2(...q)));
    const low = new THREE.Shape([[-1.02, K.W], [1.02, K.W], [zW + 0.006, 1.87], [zW + 0.006, yS], [-zW - 0.006, yS], [-zW - 0.006, 1.87]].map((q) => new THREE.Vector2(...q)));
    const h = new THREE.Path(), k = T - 0.012;    // the hole edge hides under the trim
    [[oz0 - k, nY - k], [nl - k, nY - k], [nl - k, oB - k], [nz + k, oB - k], [nz + k, nY - k], [oz1 + k, nY - k], [oz1 + k, oT + k], [oz0 - k, oT + k]].forEach(([z, y], i) => (i ? h.lineTo(z, y) : h.moveTo(z, y))); h.closePath();
    s.holes.push(h); low.holes.push(roundRect(ct.z[0] - 0.012, ct.z[1] + 0.012, ct.y[0] - 0.012, ct.y[1] + 0.012, 0.055));
    for (const [q, d] of [[s, E - WX], [low, 0.006]]) { const g = new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false, curveSegments: 8 }); g.rotateY(-Math.PI / 2); g.translate(WX + d, 0, 0); worldUV(g, 0.9); place(root, g, wp, 'frontWall'); }
  }
  // wood trim around the opening: flat boards wrapping face and jamb, butt-jointed like the real one
  const tx0 = WX - 0.005, tx1 = E + 0.004, RL = P - 0.056;      // RL: lower edge of the slim rail and of the two posts beside it (3105, 3107)
  const board = (z0, z1, y0, y1, grain) => slab(root, [tx0, y0, z0], [tx1, y1, z1], woodDark(), { grain, r: 0.002 });
  board(oz0 - T, oz1 + T, oT, oT + T, 'z');                                 // head
  board(oz0 - T, oz0, nY - T, oT, 'y'); board(oz1, oz1 + T, nY - T, oT, 'y'); // posts
  slab(root, [tx0 - 0.004, RL, nl], [tx1, oB, nz], woodDark(), { grain: 'z', r: 0.002 }).name = 'bedRail';   // rail across the foot of the bed
  board(nz, nz + T, RL, nY - T, 'y'); board(nz, oz1, nY - T, nY, 'z');
  board(nl - T, nl, RL, nY - T, 'y'); board(oz0, nl, nY - T, nY, 'z');                                     // the step over the counter end
  solid(app, [WX, P, -zW], [E, K.CEIL, oz0]); solid(app, [WX, P, oz1], [E, K.CEIL, zW]);
  // passenger side of the opening: first a strip of wallpaper, then a wood box from the bed base to the ceiling that stands 9 cm proud of the wall.
  // The TV's plate bolts to its front, so the arm folds in FRONT of the drape (3086, 3087, 3089, 3090). One screw cap in its side.
  { const xb = TV_BOX.x, zb = TV_BOX.z, top = K.ceil(E, zb) + 0.004;
    slab(root, [E + 0.0005, P, zb], [xb, top, zb + 0.012], woodDark(), { grain: 'y', r: 0.0012 }).name = 'tvBoxSide'; flamePanel(ceilWall(root, [xb - 0.012, P, zb + 0.0006], [xb + 0.0004, zW - 0.003], woodDark(), { tile: 0.6 })).name = 'tvBoxFront';
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0062, 0.0014, 22).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'screwCap', color: 0xb5ac9c, roughness: 0.6 })); cap.position.set(E + 0.030, P + 0.808, zb - 0.0006); cap.scale.x = 1.25; cap.receiveShadow = true; root.add(cap);
    solid(app, [E, P, zb], [xb, K.CEIL, zW]); }
  ctx.tvBox = TV_BOX;                               // tv.js bolts the arm to it
}
