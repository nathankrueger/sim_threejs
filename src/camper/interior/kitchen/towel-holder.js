// The paper towel holder on the wall over the counter, forward of the window (2338, 3096, 6178, 2796): two oak plates, each held by two capped screws, on each a dark wooden arm like a small
// corbel, between the arms an oak dowel. The roll hangs on the dowel, so its middle lies lower than that (6178, 3096). All places solved from 2338 with 3096 and 6178: apart by 2 mm at most.
import * as THREE from 'three';
import { boxProjectUV } from '../../../core/geom.js';
import { generateSet } from '../../../core/textures.js';
import { K, lmat, wood, woodDark, slab, mergeAt } from '../kit.js';
import { screwCap } from '../radio-wall.js';

const PLATE = { x: [0.7535, 1.1625], y: 2.8350, w: 0.0545, h: 0.1310, t: 0.0120, caps: [2.8780, 2.7945] };
const ARM = { w: 0.0205, top: 2.8645, r: 0.0178, reach: 0.0675, foot: 2.8000 };       // it ends in a half-round about the dowel, `reach` from the plate
const DOWEL = { r: 0.0095, y: 2.8455 };
const ROLL = { x: [0.829, 1.109], r: 0.0560, core: 0.0215, tile: 0.0600 };

/** kitchen paper: soft white with a pressed pattern of large rings that run into each other (2338) */
function paper() {
  const N = 256, ring = (u, v) => { let g = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) { const d = Math.hypot(u - a, v - b); for (const r of [0.33, 0.40]) g = Math.max(g, 1 - Math.abs(d - r) / 0.013); } return g; };
  const s = generateSet('kitchenPaper', N, N, (u, v) => { const g = Math.max(0, ring(u, v)), crepe = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 48 + 2 * Math.sin(u * Math.PI * 2 * 5)), k = 1 - 0.05 * g - 0.012 * crepe; return [247 * k, 246 * k, 241 * k, 0.6 - 0.55 * g + 0.10 * crepe, 1]; }, { normalStrength: 1.6, roughness: false });
  return new THREE.MeshStandardMaterial({ name: 'kitchenPaper', map: s.map, normalMap: s.normalMap, roughness: 0.96 });
}
/** The roll about the x axis from x = 0 to w: its outline seen from the side is a circle whose last sheet ends in a loose edge, 2 mm off the roll, low on the aisle's side. Both ends are flat rings. */
function rollGeo(w) {
  const { r, core, tile } = ROLL, n = 64, start = -0.55, line = Array.from({ length: n + 1 }, (_, i) => { const a = i / n, off = 0.0021 * Math.max(0, 1 - a * 11) ** 2; return [start + a * Math.PI * 2, r + off]; }), pos = [], uv = [], ix = [];      // angles from the aisle's side upward
  line.forEach(([a, q], i) => { for (const x of [0, w]) { pos.push(x, Math.sin(a) * q, -Math.cos(a) * q); uv.push(x / tile, i / n * 2 * Math.PI * r / tile); } });
  for (let i = 0; i < n; i++) { const p = 2 * i; ix.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
  const side = new THREE.BufferGeometry(); side.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); side.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); side.setIndex(ix); side.computeVertexNormals();
  const end = (x, s) => { const g = new THREE.RingGeometry(core, r + 0.0002, n, 1).rotateY(s * Math.PI / 2).translate(x, 0, 0), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.25, 0.25); return g; };
  return mergeAt([[side], [end(0, -1)], [end(w, 1)]]);
}
/** an arm, x = 0 in its middle, the plate's face at z = 0, reaching out toward −z: flat on top, the round end, then a slanting sweep back to its foot */
function armGeo() {
  const { w, top, r, reach, foot } = ARM, c = reach - r, s = new THREE.Shape(); s.moveTo(-0.002, top); s.lineTo(c, top); s.absarc(c, top - r, r, Math.PI / 2, -Math.PI / 2, true); s.bezierCurveTo(c - 0.011, top - 2 * r - 0.0020, 0.0270, foot + 0.0040, 0.0165, foot); s.lineTo(-0.002, foot); s.closePath();      // (out of the wall, up)
  const b = 0.0010, g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 9 }).rotateY(Math.PI / 2).translate(-w / 2 + b, 0, 0);
  return boxProjectUV(g, 0.6, { grainAxis: 'y', offset: [0, -1.9, 0] });
}

export function buildTowelHolder(root) {
  const wall = K.zR + 0.0032, face = wall - PLATE.t, zD = face - ARM.reach + ARM.r, add = (g, m, name) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; root.add(o); return o; };      // wall: the wallpaper
  for (const x of PLATE.x) slab(root, [x - PLATE.w / 2, PLATE.y - PLATE.h / 2, face], [x + PLATE.w / 2, PLATE.y + PLATE.h / 2, wall], wood(), { grain: 'y', r: 0.0012 }).name = 'towelPlate';
  const cap = screwCap().rotateY(Math.PI); add(mergeAt(PLATE.x.flatMap((x) => PLATE.caps.map((y) => [cap, [x, y, face]]))), lmat('edgeDark'), 'towelScrewCaps');
  const arm = armGeo(); add(mergeAt(PLATE.x.map((x) => [arm, [x + 0.0035 * Math.sign(x - 1), 0, face]])), woodDark(), 'towelArms');      // not in the middle of their plates: 3.5 mm further out (2338, 3096)
  { const [a, b] = PLATE.x, g = new THREE.CylinderGeometry(DOWEL.r, DOWEL.r, b - a, 18, 1, true).rotateZ(Math.PI / 2), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (P.getX(i) + 0.6) / 0.6, (1.2 - 0.1125 + (uv.getX(i) - 0.5) * 0.058) / 0.6); add(g.translate((a + b) / 2, DOWEL.y, zD), wood(), 'towelDowel'); }      // the grain runs along it, cut from one of the picture's straight-grained boards
  const y = DOWEL.y + DOWEL.r - ROLL.core, [x0, x1] = ROLL.x;
  add(rollGeo(x1 - x0).translate(x0, y, zD), paper(), 'paperTowels');
  // the cardboard tube inside, open from end to end
  add(new THREE.LatheGeometry([[ROLL.core + 0.0002, x1 - x0 - 0.0002], [ROLL.core - 0.0010, x1 - x0], [ROLL.core - 0.0010, 0], [ROLL.core + 0.0002, 0.0002]].map((q) => new THREE.Vector2(...q)), 32).rotateZ(-Math.PI / 2).translate(x0, y, zD), lmat('birchEdge'), 'towelTube');
}
