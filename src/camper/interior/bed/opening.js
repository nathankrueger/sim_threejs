// The front wall and the wood round the bed's opening (3085, 3107, 3109, 3119), and the wood box beside it that carries the TV (3086, 3087, 3089, 3090).
// The wall is ONE plane. The opening is low only in the middle; on both sides its sill steps up: over the counter's end and over the dinette bench.
import * as THREE from 'three';
import { matTiled } from '../../../core/materials.js';
import { K, lmat, wood, boxGeo, slab, solid, flamePanel, ceilWall, ceilStops } from '../kit.js';
import { worldUV } from '../soft.js';
import { OPENINGS } from '../../../layout.js';
import { E, WX, P, zW, TV_BOX, ledgeOak, place, roundRect } from './common.js';

// Outer edge of the wood [z, y], from the foot of the post beside the dinette bench round to the foot of the one beside the counter. Upper corners from three photos (3085, 3119, 3121: 2 mm), the
// steps from 3085; both have a short board at 45 degrees in their corner (3085 over the counter, 3103 and 3102 over the bench: its joint lies at z -0.249).
// The post beside the bench hides behind the seat back (owner, 826): in 3085 only the joint of the foot rail with its inner face can be seen there, at z -0.221. So the slanting board over it is the shorter of the two.
const OUTLINE = [[K.bedPostZ, 2.159], [K.bedPostZ, 2.384], [K.bedPostZ - 0.016, 2.400], [-0.711, 2.400], [-0.711, 3.294], [0.665, 3.294], [0.665, 2.400], [0.5145, 2.400], [0.4765, 2.362], [0.4765, 2.159]];
const T = 0.0205, FRONT = WX - 0.0080, DEPTH = E + 0.0040 - FRONT;      // the boards are 20 mm thick and stand 8 mm in front of the wall
const RAIL = { y: [P - 0.056, P - 0.002], x: WX - 0.0020 };             // the slim rail across the foot of the bed stands 6 mm behind the front of its two posts, which end 5 mm lower (3105, 3085)

/** how far in from the outline each of its corners lies on the boards' inner face: the joints are mitred */
const inner = OUTLINE.map((q, i) => {
  const dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const d0 = i ? dir(OUTLINE[i - 1], q) : dir(q, OUTLINE[1]), d1 = i < OUTLINE.length - 1 ? dir(q, OUTLINE[i + 1]) : d0, n = [(d0[1] + d1[1]) / 2, -(d0[0] + d1[0]) / 2], k = T / (n[0] ** 2 + n[1] ** 2);
  return [q[0] + n[0] * k, q[1] + n[1] * k];
});
/** the outline moved in by `a` */
const outlineAt = (a) => OUTLINE.map((q, i) => [0, 1].map((c) => q[c] + (inner[i][c] - q[c]) * a / T));

/** a board's section: [in from the outer edge, back from the front, and which way it looks]; the edge toward the opening is rounded off widely, 5 mm across and 7 deep, and catches the light (3119, 3121) */
const SECTION = (() => {
  const s = [[0, 0.0095, -1, 0]], arc = (a, b, ra, rb, from, n) => { for (let i = 0; i <= n; i++) { const w = from + i / n * Math.PI / 2, c = Math.cos(w), q = Math.sin(w), l = Math.hypot(c / ra, q / rb); s.push([a + ra * c, b + rb * q, c / ra / l, q / rb / l]); } };
  arc(0.0012, 0.0012, 0.0012, 0.0012, Math.PI, 2); arc(T - 0.0052, 0.0070, 0.0052, 0.0070, -Math.PI / 2, 5); arc(T - 0.0012, DEPTH - 0.0012, 0.0012, 0.0012, 0, 2);
  return [...s, [0.0012, DEPTH, 0, 1]];
})();

/** the wood round the opening: nine boards, each cut from its own place in the oak (the two short slanting ones from their neighbour's), all in one shape */
function casing() {
  const pos = [], nor = [], uv = []; let cut;
  for (let i = 0; i + 1 < OUTLINE.length; i++) {
    const A = OUTLINE[i], B = OUTLINE[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [d[1], -d[0]];
    if (L > 0.1) { const g = boxGeo(L, T, DEPTH), U = g.attributes.uv, X = g.attributes.position; cut = { k: (U.getX(8) - U.getX(9)) / (X.getX(8) - X.getX(9)), x: X.getX(8), u: U.getX(8), v: Math.round((1.2 - (U.getY(8) + U.getY(10)) * 0.3) / 0.075 - 0.5) }; }      // from a plain box of that size (corners 8 to 11: its upper face): scale and place along the picture, and which of its seven narrow boards
    let way = 0; const ring = SECTION.map(([a, b, na, nb], j) => { if (j) way += Math.hypot(a - SECTION[j - 1][0], b - SECTION[j - 1][1]) * (j === SECTION.length - 1 ? -1 : 1); return { v: (1.2 - (cut.v + 0.5) * 0.075 + way - 0.036) / 0.6, n: [nb, na * n[1], na * n[0]], at: [i, i + 1].map((q) => { const [z, y] = [0, 1].map((c) => OUTLINE[q][c] + (inner[q][c] - OUTLINE[q][c]) * a / T); return { p: [FRONT + b, y, z], u: cut.u + ((z - A[0]) * d[0] + (y - A[1]) * d[1] - L / 2 - cut.x) * cut.k }; }) }; });
    const put = (r, e) => { pos.push(...r.at[e].p); nor.push(...r.n); uv.push(r.at[e].u, r.v); };
    for (let j = 0; j + 1 < ring.length; j++) { const a = ring[j], b = ring[j + 1]; put(a, 0); put(b, 0); put(b, 1); put(a, 0); put(b, 1); put(a, 1); }
    for (const e of [i ? -1 : 0, i + 2 < OUTLINE.length ? -1 : 1]) if (e >= 0) for (let j = 1; j + 1 < ring.length; j++) for (const k of e ? [0, j, j + 1] : [0, j + 1, j]) { pos.push(...ring[k].at[e].p); nor.push(0, -1, 0); uv.push((SECTION[k][0] + 0.3) / 0.6, (1.2 - 0.5625 + SECTION[k][1]) / 0.6); }      // the sawn feet of the two posts
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g;
}

export function buildOpening(ctx) {
  const { app, root } = ctx, wp = matTiled('wallpaper', 1, 1), ct = OPENINGS.windows.cabThru, oz0 = OUTLINE[4][0], oz1 = OUTLINE[5][0];
  { // the wall runs up into the ceiling: no daylight over the top. Below the bed the camper's leaning front skin is right behind it: only a thin sheet there, its corners drawn in
    const yS = P - 0.09, top = ceilStops(-zW - 0.006, zW + 0.006).map((z) => [z, K.ceil(WX, z) + 0.006]).reverse(), shape = (pts) => new THREE.Shape(pts.map((q) => new THREE.Vector2(...q)));
    const s = shape([[-zW - 0.006, yS], [zW + 0.006, yS], ...top]), low = shape([[-1.02, K.W], [1.02, K.W], [zW + 0.006, 1.87], [zW + 0.006, yS], [-zW - 0.006, yS], [-zW - 0.006, 1.87]]);
    const hole = outlineAt(0.010); hole[0][1] = hole.at(-1)[1] = RAIL.y[0] + 0.010; s.holes.push(new THREE.Path(hole.map((q) => new THREE.Vector2(...q))));      // its edge hides under the wood
    low.holes.push(roundRect(ct.z[0] - 0.012, ct.z[1] + 0.012, ct.y[0] - 0.012, ct.y[1] + 0.012, 0.055));
    for (const [q, d] of [[s, E - WX], [low, 0.006]]) { const g = new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false, curveSegments: 8 }); g.rotateY(-Math.PI / 2); g.translate(WX + d, 0, 0); worldUV(g, 0.9); place(root, g, wp, 'frontWall'); }
  }
  place(root, casing(), wood(), 'bedCasing');      // the light oak of the doors: beside the wallpaper as bright as they are, and as brown (3085, 3119, 3105)
  slab(root, [RAIL.x, RAIL.y[0], inner[0][0] - 0.001], [E + 0.004, RAIL.y[1], inner.at(-1)[0] + 0.001], wood(), { grain: 'z', r: 0.0035 }).name = 'bedRail';
  // the pale moulding over the joint in the front wall, here the short piece between the post and the kitchen (3085, 3107); the long one on the other side: dinette.js
  { const z0 = OUTLINE.at(-1)[0], z1 = K.KB - 0.001; place(root, boxGeo(0.0050, 0.0105, z1 - z0 + 0.001, { r: 0.0018, tile: 0.5 }).translate(WX - 0.0021, 2.1755, (z0 + z1 - 0.001) / 2), lmat('jointBead'), 'wallMoulding').castShadow = false; }
  solid(app, [WX, P, -zW], [E, K.CEIL, oz0]); solid(app, [WX, P, oz1], [E, K.CEIL, zW]);
  // passenger side of the opening: first a strip of wallpaper, then a wood box from the bed base to the ceiling that stands 9 cm proud of the wall.
  // The TV's plate bolts to its front, so the arm folds in FRONT of the drape (3086, 3087, 3089, 3090). One screw cap in its side.
  { const xb = TV_BOX.x, zb = TV_BOX.z, top = K.ceil(E, zb) + 0.004;
    slab(root, [E + 0.0005, P, zb], [xb, top, zb + 0.012], ledgeOak(), { grain: 'y', r: 0.0012 }).name = 'tvBoxSide'; flamePanel(ceilWall(root, [xb - 0.012, P, zb + 0.0006], [xb + 0.0004, zW - 0.003], ledgeOak(), { tile: 0.6 })).name = 'tvBoxFront';
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0062, 0.0014, 22).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'screwCap', color: 0xb5ac9c, roughness: 0.6 })); cap.position.set(E + 0.030, P + 0.808, zb - 0.0006); cap.scale.x = 1.25; cap.receiveShadow = true; root.add(cap);
    solid(app, [E, P, zb], [xb, K.CEIL, zW]); }
  ctx.tvBox = TV_BOX;                               // tv.js bolts the arm to it
}
