// The skylight from outside: a flat stepped foot on the roof and on it one low white lid. Its four sides lean in and bulge a little; what they carry is a pane bowed from front to rear
// that reaches almost to the edge, with a grey line of sealant round it. Corners from 5614 and 6251 (two cameras on the roof, 1 to 2 cm apart), heights from the outline in 9458,
// the shape of sides, foot and hinges from 2772. Lengths in the skylight's own frame: origin on the roof at the middle of the opening, x forward along the roof, y off it.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { rbox, mergeGeometries } from '../../core/geom.js';
import { roundQuad, ringLoft, flipWinding } from './util.js';
import { HINGE } from './heki-motion.js';

/** lower rim and upper edge of the lid: rear, front, half width, corner radius; foot: its outer edge */
const RIM = { x0: -0.295, x1: HINGE.x - 0.003, z: 0.415, r: 0.045 }, CREST = { x0: -0.207, x1: 0.327, z: 0.381, r: 0.014 }, FOOT = { x0: -0.377, x1: 0.390, z: 0.460, r: 0.050 };
const Y_FOOT = 0.032, Y_RIM = 0.040;
/** height of the pane and of the lid's upper edge: highest over the middle, 3 cm lower in front (9458) */
const bow = (x) => 0.1325 - 0.339 * (x - 0.03) ** 2;

const N = { arc: 5, side: 8, end: 2 }, lerp = THREE.MathUtils.lerp;
/** outline between two of them (k 0 to 1), drawn in by d; y(x) its height */
const ring = (a, b, k, d, y) => { const v = (n) => lerp(a[n], b[n], k), z = v('z') - d; return roundQuad(v('x0') + d, v('x1') - d, z, z, Math.max(0.004, v('r') - d), Math.max(0.004, v('r') - d), N).map(([px, pz]) => [px, y(px), pz]); };
const open = { crown: 0, capSteps: 0 };                                          // a band without a top

/** Sides of the lid: [share of the height, share of the way in] of each row, read off the outline of its driver-side end in 2772. A second skin inside: through the pane one looks up at it. */
function sides() {
  const row = ([g, k]) => ring(RIM, CREST, k, 0, (x) => lerp(0.050, bow(x), g));
  const out = ringLoft([ring(RIM, RIM, 0, 0.004, () => Y_RIM), ring(RIM, RIM, 0, 0, () => Y_RIM + 0.0025), ...[[0, 0], [0.30, 0.15], [0.60, 0.36], [0.80, 0.57], [0.92, 0.78], [0.98, 0.93], [1, 1]].map(row), ring(CREST, CREST, 0, 0.007, (x) => bow(x) + 0.0008), ring(CREST, CREST, 0, 0.009, (x) => bow(x) - 0.0020)], open);
  const inside = flipWinding(ringLoft([ring(RIM, RIM, 0, 0.004, () => Y_RIM), ring(RIM, CREST, 0.36, 0.005, (x) => lerp(0.050, bow(x), 0.60) - 0.003), ring(CREST, CREST, 0, 0.009, (x) => bow(x) - 0.0020)], open)); inside.computeVertexNormals();
  return mergeGeometries([out, inside]);
}
/** Hinge clips along the front rim: a block and two upright ribs each (2772). */
const clips = () => mergeGeometries([-0.307, -0.157, 0.157, 0.307].flatMap((z) => [[0.0100, 0.0170, 0.0440, 0.0025, 0.0400, 0], [0.0070, 0.0230, 0.0050, 0.0010, 0.0540, -0.0110], [0.0070, 0.0230, 0.0050, 0.0010, 0.0540, 0.0110]].map(([w, h, d, x, y, dz]) => rbox(w, h, d, null, { r: 0.0015, seg: 1 }).geometry.clone().translate(RIM.x1 + x, y, z + dz))));

const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; return o; };
/** What moves with the lid. `glass`: the clear material. */
export function hekiLid(glass) {
  const g = new THREE.Group(), white = mat('plasticWhite'), line = ringLoft([ring(CREST, CREST, 0, 0.007, (x) => bow(x) - 0.0008), ring(CREST, CREST, 0, 0.0135, (x) => bow(x) - 0.0008)], open);
  const p = new THREE.PlaneGeometry(CREST.x1 - CREST.x0 - 0.014, 2 * CREST.z - 0.014, 14, 1).rotateX(-Math.PI / 2).translate((CREST.x0 + CREST.x1) / 2, 0, 0), P = p.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, bow(P.getX(i)) - 0.0014); p.computeVertexNormals();
  const pane = new THREE.Mesh(p, glass); pane.name = 'hekiGlass'; pane.renderOrder = 2;
  const frame = mesh(sides(), white, 'hekiLidFrame'); g.add(frame, mesh(line, mat('plasticGrey'), 'hekiGlassSeal'), pane);
  return { g, frame, pane };
}
/** The flat inner sheet at height y: it ends between the two skins of the lid's sides, so that nothing of it hangs free when the lid is open. */
export function hekiInner(glass, y) {
  const P = ring(RIM, CREST, 0.36 * (y - Y_RIM) / 0.054, 0.0030, () => 0).map(([x, , z]) => new THREE.Vector2(x, -z));
  const o = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(P)).rotateX(-Math.PI / 2), glass); o.name = 'hekiInnerPane'; o.renderOrder = 2; return o;
}
/** The grey rim between the two panes, all round, with small ribs along the short sides (the owner's picture from above, 2026-12-26); the bow's rails are screwed to it from below. */
export function hekiRim(y) {
  const outer = (v) => ring(RIM, CREST, 0.36 * (y - Y_RIM) / 0.054, 0.0034, () => v), inner = (v) => roundQuad(-0.2050, 0.2900, 0.3335, 0.3335, 0.016, 0.016, N).map(([x, z]) => [x, v, z]), thin = () => inner(y - 0.0011), flat = [ringLoft([outer(y), thin()], open), ringLoft([thin(), outer(y - 0.0022)], open)];      // it tapers to nothing: an edge of 2 mm caught the sky in a row of dashes
  const ribs = [-1, 1].flatMap((s) => [-0.150, -0.040, 0.070, 0.180].map((x) => new THREE.BoxGeometry(0.0016, 0.0100, 0.0260).translate(x, y + 0.0045, s * 0.3520)));
  return mesh(mergeGeometries([...flat, ...ribs].map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); if (!q.attributes.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q; })), new THREE.MeshStandardMaterial({ name: 'hekiRim', color: 0xbfc6c4, roughness: 0.45 }), 'hekiRim');
}
/** The shaft's wall from outside, 4 mm thick: seen from the roof over the open lid's edge. Its inner face belongs to the room's light (heki-inside.js). */
export function hekiWall({ x, z }, top) {
  const at = (d, y) => roundQuad(-x - d, x + d, z + d, z + d, 0.024 + d, 0.024 + d, N).map(([px, pz]) => [px, y, pz]);
  return mesh(ringLoft([at(0.0045, 0.0100), at(0.0045, top - 0.0012), at(0.0033, top), at(0, top)], open), mat('plasticWhite'), 'hekiWall');
}
/** What stays on the roof. The foot's lower edge is bent to the roof by the caller (roof-bed.js). */
export function hekiFoot() {
  const at = (d, y) => ring(FOOT, FOOT, 0, d, () => y);
  const foot = mesh(ringLoft([at(-0.015, -0.0005), at(-0.013, 0.0040), at(-0.010, 0.0065), at(-0.002, 0.0090), at(-0.0005, 0.0240), at(0.002, 0.0300), at(0.008, Y_FOOT), at(0.092, Y_FOOT), at(0.092, 0.0005)], open), mat('plasticWhite'), 'hekiCurb');
  const seal = mesh(ringLoft([ring(RIM, RIM, 0, 0.014, () => Y_FOOT - 0.001), ring(RIM, RIM, 0, 0.014, () => Y_RIM + 0.008)], open), mat('rubberBlack'), 'hekiSeal');      // the dark line under the rim
  return { foot, seal, clips: mesh(clips(), mat('plasticWhite'), 'hekiClips') };
}
