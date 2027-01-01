// 2023+ Super Duty Lariat front. Every outline below was read off photo 9575 through a camera solved together with 2772 and
// 6271 (left/right symmetric points in 9575, the same points again in the other two), so z and y are metres on the truck:
//  - grille: chrome top and bottom bars over a gloss-black hex lattice whose horizontal webs carry chrome dashes
//    (columns every 17.6 cm, rows every 5.1 cm); the top bar has a wide sky-facing facet behind its front edge;
//  - at the lamps the bars end on a slant, 1 mm from the lamp's own chrome, which carries the same face on, turns back twice and
//    meets itself in a nose: one "3"-shaped ribbon standing on a gloss-black plate with three windows;
//  - a frosted LED light guide ("C-clamp") lies 27 mm further back round the ribbon, its inboard ends cut on a slant, inside a
//    chrome surround that slopes back to the lamp's edge and wraps to the body side with the amber marker in it;
//  - one clear lens over the whole lamp;
//  - a sculpted chrome bumper laid along its real plan curve: raised tabs, chamfered centre opening, fog pockets, and ends that
//    turn the corner and run 10 cm back beside the fender; tall black air dam.
// This file: the grille with the Ford oval; the lamps are in front-lamps.js, the bumper in front-bumper.js, what the three share in front-kit.js.
// Lamp and grille are authored flat (h = forward depth from the ribbon's face, y, z) and bent by frontBow(z).
// World frame: +X forward, +Y up, +Z passenger side.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { frontBow, bowSlope, noseX, NOSE } from './dims.js';
import { TM, fordOvalMat } from './mats.js';
import { OVAL, fordLetters } from './ford-oval.js';
import { patch } from './loft.js';
import { lerp } from './sculpt.js';
import { roundedBoxGeo } from './body-cab.js';
import { ss, M, dense, sweep, trimmed, X0, at, yaw, adder } from './front-kit.js';
import { buildHeadlamps, CUT, ZL } from './front-lamps.js';
import { buildFrontBumper } from './front-bumper.js';

export function buildFrontFace(root, out) {
  const chrome = TM.chromeDS(), gloss = TM.gloss();
  const g = new THREE.Group(); g.name = 'frontFace'; root.add(g); const add = adder(g);
  for (const k of ['low', 'high', 'glowLow', 'glowHigh', 'drl', 'turnF', 'turnSpot', 'fog']) out.lamps[k] = [];
  const both = (L) => L.map(([z, y]) => [z, y]).concat(L.slice().reverse().map(([z, y]) => [-z, y]));

  // black support behind everything (nothing shows through between parts); behind the lamps it reaches up under the hood's edge
  add(trimmed(both([[0, 0.70], [0.925, 0.70], [0.925, 1.215], [0.900, 1.246], [0.640, 1.246], [0.585, 1.204], [0, 1.204]]).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-5).slice(0, -1), [], X0, () => -0.112, { cell: 0.03 }), M.recess(), 'frontSupport');

  for (const s of [1, -1]) add(patch((u, v) => { const z = 0.545 + 0.390 * u, x1 = X0 - 0.112 - frontBow(z); return [4.880 + (x1 - 4.880) * v, 1.020, s * z]; }, 14, 1), M.recess(), 'lampTray');   // seen from above with the hood up: no view of the ground beside the radiator

  const grille = new THREE.Group(); grille.name = 'grille'; g.add(grille); const bar = adder(grille), bumper = new THREE.Group(); bumper.name = 'frontBumper'; g.add(bumper);      // these two come off in a crash (drive/damage.js)
  // ------------------------------------------------------------ grille bars
  const line = (y, z0, z1) => dense([[z0, y], [z1, y]], 0.014);           // bars and ribbon end on the same slant
  bar(sweep(line(1.1620, -ZL, ZL), [[-0.0150, -0.050], [-0.0122, -0.0020], [-0.0104, 0], [0.0094, 0], [0.0110, -0.0010], [0.0322, -0.0245], [0.0336, -0.0275], [0.0336, -0.060]], X0, { cut: -CUT }), chrome, 'grilleBarTop', g, true);
  bar(sweep(line(0.8368, -ZL - 0.004, ZL + 0.004), [[-0.0160, -0.050], [-0.0142, -0.0022], [-0.0124, 0], [0.0114, 0], [0.0132, -0.0022], [0.0160, -0.050]], X0, { cut: CUT }), chrome, 'grilleBarBottom', g, true);
  for (const s of [1, -1]) bar(sweep(s > 0 ? line(0.8226, 0.412, 0.606) : line(0.8226, -0.606, -0.412), [[-0.0190, -0.060], [-0.0176, -0.0260], [-0.0160, -0.0235], [-0.0010, -0.0052]], X0, { cut: 0.42 }), chrome, 'grilleBarLip', g, true);   // lower facet beside the lamps only
  bar(patch((u, v) => { const z = -0.606 + 1.212 * u; return at(-0.0335 - 0.040 * v, 1.1935 + 0.0085 * ss(0, 0.6, v), z); }, 60, 6), M.recess(), 'grilleTopSeal');

  // gloss black strip between the hood's nose and the chrome bar: flat, nearly upright, 4 cm high, its ends cut on the lamps' slant (9575). It stays with the
  // grille when the hood opens: INFERRED, no photo shows that joint open
  {
    const ends = (y) => 0.564 + 0.072 * (y - NOSE.lip) / (NOSE.lampTop - NOSE.lip), prof = [[1.2466, 0.034], [1.2466, 0.0040], [1.2461, 0.0024], [1.2450, 0.0020], [1.2270, 0.0020], [1.2098, 0.0020], [1.2086, 0.0024], [1.2080, 0.0040], [1.2080, 0.034]], n = 72;
    bar(patch((u, v) => { const [y, d] = prof[Math.round(v * (prof.length - 1))], z = (2 * u - 1) * ends(y); return [noseX(y) - d - frontBow(z), y, z]; }, n, prof.length - 1), gloss, 'hoodNoseStrip');
  }

  // ------------------------------------------------------------ hex lattice; its cut ends lie inside the bars and behind the lamps' ducts
  const D = 0.1764, CH = 0.051, YC = 0.9965, A = 0.056, IW = 0.513;   // dash pitch, cell height, centre row, flat web
  const S = D / 2 - A;                                              // horizontal run of a slanted web
  const webs = [];
  for (let c = -7; c <= 7; c++) for (let r = -4; r <= 4; r++) {
    const z = c * (D / 2), y = YC + r * CH + (Math.abs(c) % 2 ? 0 : CH / 2);   // odd columns carry the dash rows
    webs.push([[z - A / 2, y], [z + A / 2, y]]);
    webs.push([[z + A / 2, y], [z + A / 2 + S, y + CH / 2]], [[z + A / 2, y], [z + A / 2 + S, y - CH / 2]]);
  }
  const Y0 = 0.8545, Y1 = 1.1455, clip = ([p, q]) => { let a = 0, b = 1; const dz = q[0] - p[0], dy = q[1] - p[1]; for (const [n, d] of [[-dz, p[0] + IW], [dz, IW - p[0]], [-dy, p[1] - Y0], [dy, Y1 - p[1]]]) { if (Math.abs(n) < 1e-9) { if (d < 0) return null; continue; } const t = d / n; if (n < 0) a = Math.max(a, t); else b = Math.min(b, t); } return b - a > 0.02 ? [[p[0] + dz * a, p[1] + dy * a], [p[0] + dz * b, p[1] + dy * b]] : null; };
  const keep = webs.map(clip).filter(Boolean);
  // web section: only the front edge, 6 mm wide, is glossy; the web behind it is dull black, or every opening shows a wide plate mirroring the sky (9575: thin black lines before black)
  const webOf = (P) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(a, b))), { depth: 1, bevelEnabled: false }); return g.translate(0, 0, -0.5); };   // x: in-plane, y: forward, z: length
  const honey = new THREE.InstancedMesh(webOf([[-0.0029, -0.0045], [-0.0029, -0.0012], [-0.0017, 0], [0.0017, 0], [0.0029, -0.0012], [0.0029, -0.0045]]), M.honey(), keep.length), honeyBack = new THREE.InstancedMesh(webOf([[-0.0022, -0.026], [-0.0026, -0.0044], [0.0026, -0.0044], [0.0022, -0.026]]), M.recess(), keep.length); honey.name = 'grilleHoneycomb'; honeyBack.name = 'grilleHoneycombDepth';
  const m4 = new THREE.Matrix4(), vL = new THREE.Vector3(), vF = new THREE.Vector3(), vN = new THREE.Vector3();
  keep.forEach(([p, q], i) => {
    const a = new THREE.Vector3(...at(-0.014, p[1], p[0])), b = new THREE.Vector3(...at(-0.014, q[1], q[0])); vL.subVectors(b, a); const len = vL.length() + 0.002; vL.normalize();
    vF.set(1, 0, bowSlope((p[0] + q[0]) / 2)).normalize(); vN.crossVectors(vF, vL).normalize(); vF.crossVectors(vL, vN);
    m4.makeBasis(vN, vF, vL.clone().multiplyScalar(len)).setPosition(a.add(b).multiplyScalar(0.5)); honey.setMatrixAt(i, m4); honeyBack.setMatrixAt(i, m4);
  });
  grille.add(honey, honeyBack);
  const dashPos = [];
  for (const k of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) for (let j = -2; j <= 2; j++) if (Math.abs(k) > 1 || Math.abs(j) === 2) dashPos.push([k * D, YC + j * CH]);
  const dash = roundedBoxGeo(0.012, 0.0125, 0.054, 0.0035), dashes = new THREE.Mesh(mergeGeometries(dashPos.map(([z, y]) => dash.clone().applyMatrix4(m4.makeRotationY(yaw(z)).setPosition(...at(-0.0085, y, z))))), TM.chrome()); dashes.name = 'grilleDashes';
  grille.add(dashes);
  // radiator / shutter slats deep behind the lattice
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 1.032), M.recess()); b.name = 'grilleShutter';      // into the frame on both sides
    b.position.set(X0 - 0.096, 0.862 + i * 0.034, 0); b.rotation.z = 0.5; grille.add(b); }

  for (const [y, d] of [[0.8545, 0.0014], [1.1455, -0.0014]]) bar(sweep(line(y, -0.515, 0.515), [[-0.0012, -0.062], [-0.0012, -0.0050], [0.0012, -0.0050], [0.0012, -0.062]], X0), M.honey(), 'grilleInnerFrame'), void d;     // black ledge inside each bar; the lattice ends on it
  // Ford oval (ford-oval.js): blue field with silver letters standing on it, in a domed chrome rim that is broader at the sides than above and below; the front camera's hole at the rim's
  // foot. Half sizes from 9575: rim 176 x 79 mm, field 138 x 53
  const OW = 0.176, OH = 0.079, FW = 0.138, FH = FW * OVAL;
  { const K = [[0, -0.0190], [0.02, -0.0005], [0.09, 0.0100], [0.20, 0.0150], [0.34, 0.0178], [0.52, 0.0190], [0.70, 0.0180], [0.84, 0.0146], [0.94, 0.0090], [0.985, 0.0030], [1, -0.0320]], P = (a, [k, h]) => { const c = Math.cos(a), s = Math.sin(a); return at(h, YC + s * lerp(FH - 0.0012, OH, k), c * lerp(FW - 0.0012, OW, k)); };
    bar(patch((u, v) => P(u * Math.PI * 2, K[Math.round(v * (K.length - 1))]), 96, K.length - 1), chrome, 'fordOvalRim', g, true); }
  const dome = (y, z) => 0.0115 - 0.0040 * ((z / FW) ** 2 + (y / FH) ** 2);
  const badge = bar(patch((u, v) => { const a = u * Math.PI * 2, z = Math.cos(a) * FW * v, y = Math.sin(a) * FH * v; return at(dome(y, z), YC + y, z); }, 72, 6), fordOvalMat(false), 'fordOval');
  { const uv = badge.geometry.attributes.uv, p = badge.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 - (p.getZ(i) / FW) * 0.5, 0.5 + ((p.getY(i) - YC) / FH) * 0.5); }
  badge.material.side = THREE.DoubleSide;
  bar(fordLetters((x, y, h) => at(dome(y * FW, x * FW) + h, YC + y * FW, -x * FW), { height: 0.0022, back: 0.0010 }), TM.badgeSilver(), 'fordOvalScript');
  { const c = bar(new THREE.CylinderGeometry(0.0062, 0.0062, 0.003, 20).rotateZ(-Math.PI / 2 + 0.12), M.recess(), 'frontCamera'); c.position.set(...at(0.0182, YC - OH + 0.0140, 0)); }

  buildHeadlamps(g, out); buildFrontBumper(bumper, out);
  return g;
}
