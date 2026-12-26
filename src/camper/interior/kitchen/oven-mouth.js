// The black enamelled front round the oven's mouth, seen while its door is open (3101, 5576): a rolled edge, a row of ten round holes in the sill, beside the mouth on either side a pressed
// recess with a screw over the hinge, a rubber seal that runs over the top and two thirds down the sides, and the range's own flanges, which lie on the cabinet's panel with two screws each.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { lmat, mergeAt } from '../kit.js';
import { ovenBlack } from './oven-door.js';
import { outline, rect, rolled, Solid } from './outline.js';
import { MOUTH, RANGE_BOTTOM, FRONT_HALF } from './range-dims.js';

const HALF = 0.2535, TOP = -0.0865;                                   // the front between the flanges, from the range's underside to the panel with the knobs
const HOLES = { x0: -0.1980, step: 0.0410, n: 10, y: -0.3890, r: 0.0085 };
const RECESS = { x: 0.2300, w: 0.0115, y0: -0.3980, y1: -0.2880, screw: -0.3060 };
const SEAL = { x: 0.2215, y: -0.1210, end: -0.2770, bend: 0.0300, r: 0.0068, z: -0.0276 };
const FLANGE = { x: [HALF, FRONT_HALF], y1: -0.0205, z: [-0.0370, -0.0325], screws: [-0.0700, -0.2590] };      // thin: they lie on the wood

/** in the range's frame; the oven's inside begins `lip` behind the front. Returns the group of all that the shut door hides; the flanges stay in `range` */
export function ovenMouth(range, lip) {
  const g = new THREE.Group(); g.name = 'ovenMouth'; range.add(g); const add = (geo, m, name, to = g) => { const o = new THREE.Mesh(geo, m); o.name = name; o.receiveShadow = true; to.add(o); return o; }, r = 0.0030, F = MOUTH.z;
  // built lying down: x, height = the range's z, the third axis counts downward from the counter
  const S = new Solid(), hole = (x, y, q) => outline(rect(x - q, -y - q, x + q, -y + q, q), Math.PI / 9), mouth = outline(rect(-MOUTH.w / 2, -MOUTH.foot - MOUTH.h, MOUTH.w / 2, -MOUTH.foot, 0.018));
  const holes = Array.from({ length: HOLES.n }, (_, i) => [HOLES.x0 + i * HOLES.step, HOLES.y]), recess = [-1, 1].map((s) => outline(rect(s * RECESS.x - RECESS.w, -RECESS.y1, s * RECESS.x + RECESS.w, -RECESS.y0, 0.008)));
  S.face(outline(rect(-HALF - r, -TOP - r, HALF + r, -RANGE_BOTTOM + r, r)), [mouth, ...recess, ...holes.map(([x, y]) => hole(x, y, HOLES.r - r + 0.0010))], r, F);
  S.wall(mouth, rolled(F - lip, F, r, 0, 4), true); for (const [x, y] of holes) S.wall(hole(x, y, HOLES.r), [[0, F - 0.0040, 1, 0], [0, F - 0.0010, 1, 0], [0.0004, F - 0.0002, 0.6, 0.8], [0.0010, F, 0, 1]], true);
  for (const O of recess) S.wall(O, [[-r, F - 0.0032, 0, 1], [-0.0010, F - 0.0028, 0.5, 0.86], [0.0008, F - 0.0010, 0.7, 0.7], [r, F, 0, 1]], true).face(O, [], r, F - 0.0032);
  add(S.geometry().rotateX(Math.PI / 2), ovenBlack(), 'ovenFront').castShadow = true;      // like the door's pan: one draw for both
  const black = lmat('black'), box = (x0, x1, y0, y1, z0, z1) => [new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]], [a, b] = FLANGE.x;
  add(mergeAt([-1, 1].map((s) => box(Math.min(s * a, s * b), Math.max(s * a, s * b), RANGE_BOTTOM, FLANGE.y1, ...FLANGE.z))), black, 'rangeFlanges', range).castShadow = true;
  add(new THREE.PlaneGeometry(HOLES.n * HOLES.step, 0.0250).translate(HOLES.x0 + (HOLES.n - 1) / 2 * HOLES.step, HOLES.y, F - 0.0040), mat('plasticBlack'), 'ovenSillDark');
  { // the seal: one run of rubber
    const { x, y, end, bend, z } = SEAL, V = (p, q) => new THREE.Vector3(p, q, z), P = new THREE.CurvePath(); P.add(new THREE.LineCurve3(V(-x, end), V(-x, y - bend))); P.add(new THREE.QuadraticBezierCurve3(V(-x, y - bend), V(-x, y), V(-x + bend, y))); P.add(new THREE.LineCurve3(V(-x + bend, y), V(x - bend, y))); P.add(new THREE.QuadraticBezierCurve3(V(x - bend, y), V(x, y), V(x, y - bend))); P.add(new THREE.LineCurve3(V(x, y - bend), V(x, end)));
    add(mergeAt([[new THREE.TubeGeometry(P, 48, SEAL.r, 10)], ...[-1, 1].map((s) => [new THREE.CircleGeometry(SEAL.r, 10).rotateX(Math.PI / 2), [s * x, end, z]])]), black, 'ovenSeal'); }
  // screws: pan heads with a square drive in the flanges, broad ones with a cross in the recesses
  const head = (q) => new THREE.LatheGeometry([[0.0055, 0], [0.0052, 0.0014], [0.0036, 0.0027], [0, 0.0031]].map(([p, h]) => new THREE.Vector2(p * q, h)), 18).rotateX(Math.PI / 2), xf = FRONT_HALF - 0.0060, at = [-1, 1].flatMap((s) => FLANGE.screws.map((y) => [s * xf, y, FLANGE.z[1]])), broad = [-1, 1].map((s) => [s * RECESS.x, RECESS.screw, F - 0.0032]);
  const drive = (w, h, [x, y, z], turn) => [new THREE.PlaneGeometry(w, h), [x, y, z + 0.0033], [0, 0, turn]], pull = lmat('pull'), dark = lmat('blackMatte');
  add(mergeAt(at.map((p) => [head(1), p])), pull, 'rangeScrews', range); add(mergeAt(at.map((p, i) => drive(0.0030, 0.0030, p, i * 0.6))), dark, 'rangeScrewDrives', range);
  add(mergeAt(broad.map((p) => [head(1.2), p])), pull, 'ovenFrontScrews'); add(mergeAt(broad.flatMap((p, i) => [0, Math.PI / 2].map((t) => drive(0.0056, 0.0013, p, t + 0.3 + i)))), dark, 'ovenFrontScrewCrosses');
  return g;
}
