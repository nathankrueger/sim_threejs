// Inner door panels, one moulded assembly per door. Outlines and heights are MEASURED: photos 5488, 5490, 5491, 7874 and 7875 were solved
// together (camera poses and panel points at once; scale from the window line in dims.beltAt): 31 points seen in two or more photos, mostly
// within 5 mm of each other, and 36 seen in one photo only, placed with an assumed depth.
//  - black soft upper: a rolled sill along the window line, a stitched seam that turns down at the rear, the release lever in its recess;
//  - gloss wood ahead of it in a bright frame; the satin bridge: its bar runs forward from the armrest, bends and climbs in front of the
//    wood to the mirror sail; switches on its deck, a finger cup behind the bar between the switches and the armrest;
//  - padded tan armrest, black pocket under the bridge, tan lower panel whose lip steps down over the forward field with the B&O grille;
//    the map pocket below, its front bar growing out from behind the field's lower corner (5491);
//  - black sail inside the mirror mount, its lower edge kinked over the tan panel's top edge (5491, 7874).
// Every part runs out to the panel's edge or dips under its neighbour; pockets are closed tubs; the painted inner shell lies behind it all. The tan pieces, tubs, grille and
// sail are made with mould.js: neighbours follow one common line and never cross at a flat angle (tests/doorseams.test.mjs).
// Estimated, not in any photo: pocket depths, the foot of the panel between rim and seal but for its front corner (5491), the front half of the rear doors (they repeat the front's design).
// Panel coordinates: x forward from the hinge, y world height, n inboard of the door's inner shell.
import * as THREE from 'three';
import { mergeGeometries } from '../core/geomfast.js';
import { D, GHO, beltAt, ghZ, offPath, skinY } from './dims.js';
import { TM } from './mats.js';
import { mat } from '../core/materials.js';
import { roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { label, labelMesh } from './dash.js';
import { boMark, printOn } from './dash-kit.js';
import { ss, lerp, edge, sdf, fillet, dense, loft, cap, bead } from './sculpt.js';
import { mould, arcs, beside, area2 } from './mould.js';

export const SHELL = 0.050;                                      // inner shell plane: this far inside the door skin
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const std = (k, o) => once(k, () => { const m = new THREE.MeshStandardMaterial(o); m.name = k; return m; });
export const PM = {
  tan: () => mat('dashTan'),
  arm: () => mat('leatherTan'),
  upper: () => std('doorUpper', { color: 0x343436, roughness: 0.66 }),
  satin: () => std('bridgeSatin', { color: 0x38383a, roughness: 0.40, metalness: 0.10 }),
  piano: () => std('dashPiano2', { color: 0x070708, roughness: 0.14, metalness: 0.2 }),
  pocket: () => std('pocketBlack', { color: 0x1c1c1d, roughness: 0.84, side: THREE.DoubleSide }),
  strip: () => std('grilleStrip', { color: 0x8b8e92, roughness: 0.34, metalness: 0.40 }),
  thread: () => once('doorThread', () => threadMat('doorThread', 0x7d7a74)),       // pale on the black upper (5488, 7874)
  threadTan: () => once('doorThreadTan', () => threadMat('doorThreadTan', 0x6d5438)),
  lever: () => std('releaseLever', { color: 0x2b2b2d, roughness: 0.5 }),
  wood: () => once('wood', () => new THREE.MeshPhysicalMaterial({ name: 'doorWood', map: woodTex(), roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.09 })),
  grille: () => once('grille', () => { const t = perfTex(); return new THREE.MeshStandardMaterial({ name: 'speakerPerf', map: t, roughness: 0.50, metalness: 0.10 }); }),
};
/** stitching as a see-through ribbon: thin threads average out to a soft line at a distance instead of breaking up into dots */
const PITCH = 0.0052;
function threadMat(name, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 64);
  g.lineCap = 'round'; for (let i = 0; i < 4; i++) for (const [w, a] of [[21, 70], [15, 190], [9, 235]]) { g.lineWidth = w; g.strokeStyle = `rgb(${a},${a},${a})`; g.beginPath(); g.moveTo(i * 64 + 17, 33); g.lineTo(i * 64 + 47, 31); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ name, color, alphaMap: t, transparent: true, depthWrite: false, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}
/** near-black open-pore wood under gloss: faint warm streaks running along the panel */
function woodTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#120e0c'; g.fillRect(0, 0, 512, 256);
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) { const y = R() * 256, a = 0.05 + R() * 0.12; g.strokeStyle = R() < 0.6 ? `rgba(58,40,31,${a * 0.8})` : `rgba(4,3,3,${a * 2})`; g.lineWidth = 0.6 + R() * 1.6; g.beginPath(); g.moveTo(-10, y); g.bezierCurveTo(150, y + (R() - 0.5) * 16, 350, y + (R() - 0.5) * 16, 522, y + (R() - 0.5) * 10); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1.6, 1.6); return t;
}
/** grey perforated metal (7875, 5491: half as bright as the tan beside it), hexagonal 3 mm pitch: one tile = 4 × 2√3 pitches. From a distance the holes average out to an even grey. */
function perfTex() {
  const N = 4, P = 32, W = N * P, H = Math.round(N * P * Math.sqrt(3) / 2), c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.scale(128 / W, 128 / H);
  g.fillStyle = '#7e8084'; g.fillRect(0, 0, W, H);
  for (let r = -1; r <= N; r++) for (let q = -1; q <= N; q++) { const x = (q + (r & 1 ? 0.5 : 0)) * P, y = (r + 0.5) * (H / N); g.fillStyle = '#a0a2a6'; g.beginPath(); g.arc(x, y + 1.3, P * 0.385, 0, 7); g.fill(); g.fillStyle = '#1a1b1d'; g.beginPath(); g.arc(x, y, P * 0.352, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.repeat.set(1 / (2.5 * N * 0.003), 1 / (2.5 * N * 0.003 * Math.sqrt(3) / 2)); return t;   // uv = metres × 2.5
}

const YT = 1.266, YB = 1.250, YL = 1.192, FLANGE = 1.2247;      // armrest top, bridge rim, hidden lower end of the black upper; behind the armrest that ends higher, on the tan flange (level with the armrest's seam, 5488)
const LEAN = 0.17, LEAN2 = 0.32;                                  // the switch deck rises toward the wood; its climbing part turns further to the cabin
const SPEC = {
  front: {
    xr: -1.083, xf: -0.070, arm: [-1.042, -0.640], recess: [-0.594, -0.509], seamR: -1.020, seam: [0.034, 0.043],
    // bridge: rim line and outer line in stages (straight, bend, climb, top), each stage sampled with its own number of steps
    rim: [[-0.648, YB], [-0.290, YB], [-0.2535, 1.3478]], rimR: [0, 0.040, 0], out: [[-0.648, 1.169], [-0.3035, 1.169], [-0.2270, 1.3045], [-0.2250, 1.3540], [-0.2535, 1.3540]], outR: [0, 0.035, 0.060, 0.026, 0],      // `out` drawn off 5490 and 5491 anew (they agree within 7 mm): its lower corner sits on the pocket's front edge
    deck: [-0.500, -0.3185], cup: -0.632,
    pocket: [[-0.650, 1.165], [-0.577, 1.081], [-0.353, 1.082], [-0.3165, 1.170]], pocketR: [0.012, 0.034, 0.008, 0.01],
    step: [[-0.353, 1.082], [-0.420, 0.974]], field: [[-0.366, 0.930], [-0.140, 0.926]],
    front: [[-0.096, 0.944], [-0.0735, 1.141], [-0.0675, 1.262], [-0.065, 1.2905]], mapR: [[-0.612, 0.836], [-0.664, 0.974]],
    wood: { rt: -0.435, rb: -0.485, ft: -0.262, fb: -0.302 }, cluster: 1.303,
    grille: [[-0.270, 1.162], [-0.118, 1.142], [-0.130, 0.975], [-0.306, 0.984], [-0.340, 1.038]], strip: [[-0.284, 1.129], [-0.121, 1.113]], bo: [-0.254, 1.1435],
  },
  rear: {
    xr: -0.984, xf: -0.074, arm: [-0.950, -0.694], recess: [-0.652, -0.567], seamR: -0.924, seam: [0.052, 0.052],
    rim: [[-0.702, YB], [-0.236, YB]], rimR: 0, out: [[-0.702, 1.169], [-0.236, 1.169]], outR: 0,
    deck: [-0.557, -0.262], cup: -0.688,
    pocket: [[-0.766, 1.165], [-0.735, 1.062], [-0.318, 1.064], [-0.286, 1.170]], pocketR: [0.012, 0.03, 0.008, 0.01],
    step: [[-0.318, 1.064], [-0.385, 0.968]], field: [[-0.334, 0.930], [-0.130, 0.926]],
    front: [[-0.092, 0.944], [-0.0785, 1.141], [-0.0755, 1.200]], mapR: [[-0.560, 0.836], [-0.612, 0.968]],
    grille: [[-0.232, 1.150], [-0.120, 1.136], [-0.128, 0.975], [-0.262, 0.982], [-0.288, 1.030]], strip: [[-0.246, 1.119], [-0.122, 1.106]], bo: [-0.216, 1.133],
  },
};

/** All geometry for one kind of door (shared by left and right). */
const kit = (kind, x1) => once('kit_' + kind, () => buildKit(kind, SPEC[kind], x1));
const at = (P, x) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); } return P[P.length - 1][1]; };   // y of a path at x
/** distance to an open path */
const near = (P) => (x, y) => { let m = 1e9; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], dx = P[i][0] - ax, dy = P[i][1] - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); m = Math.min(m, (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2); } return Math.sqrt(m); };
/** Flat lid over a ring of (x, y, n) points that all lie across `dir` (1, 0, 0 or 0, 1, 0): the ring may be hollow, a fan round its middle would come out of it there. */
function lid(ring, dir) {
  const k = dir[0] ? 1 : 0, P = ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-6; }), T = THREE.ShapeUtils.triangulateShape(P.map((p) => new THREE.Vector2(p[k], p[2])), []), g = new THREE.BufferGeometry(), idx = []; for (const [a, b, c] of T) { const [p, q, r] = [P[a], P[b], P[c]], s = (q[k] - p[k]) * (r[2] - p[2]) - (r[k] - p[k]) * (q[2] - p[2]); idx.push(...((dir[0] ? s < 0 : s > 0) === dir[0] + dir[1] > 0 ? [a, b, c] : [a, c, b])); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap(([x, y, n]) => [x, y, -n]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.flatMap(() => [dir[0], dir[1], 0]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.flatMap((p) => [p[k] * 2.5, p[2] * 2.5]), 2)); g.setIndex(idx); return g;
}
/** Closed cord of radius r along (x, y, n) points, one ring at each of them: straight runs need no more than their ends. */
function cord(P, r, seg = 8) {
  const n = P.length, V = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }, pos = [], nor = [], idx = [];
  P.forEach((p, i) => { const u = V(P[(i - 1 + n) % n], p), v = V(p, P[(i + 1) % n]), k = 1 / Math.max(0.4, 1 + u[0] * v[0] + u[1] * v[1]), s = [(u[0] + v[0]) * k, (u[1] + v[1]) * k], l = Math.hypot(...s); for (let j = 0; j < seg; j++) { const a = (j / seg) * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a); pos.push(p[0] + s[0] * r * c, p[1] + s[1] * r * c, -(p[2] + r * q)); nor.push((s[0] / l) * c, (s[1] / l) * c, -q); } });
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = ((i + 1) % n) * seg + j, d = ((i + 1) % n) * seg + ((j + 1) % seg); idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
/** cumulative length of a path and the point at a length */
const track = (P) => { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = L[L.length - 1]; return { T, at: (s) => { let i = 1; while (i < P.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1); return [lerp(P[i - 1][0], P[i][0], t), lerp(P[i - 1][1], P[i][1], t)]; } }; };

function buildKit(kind, S, x1) {
  const front = kind === 'front', K = { S, parts: [] }, add = (geo, m, name, cast = false) => { K.parts.push([geo, m, name, cast]); return geo; };
  const base = D.cabHalfW - SHELL, skin = (y, x) => skinY(y, (front ? D.frontDoor : D.rearDoor)[1] + x);                               // |z| of n = 0; the painted skin outside
  const belt = (x) => beltAt(x1 + x), glass = (y) => base - ghZ(y), gn = (x) => glass(belt(x)) + 0.0245;   // n of the window plane, and of the window frame's inner face at the belt
  const { xr, xf } = S;
  const sill = (x) => Math.max(0, gn(x) + 0.045 - 0.0874);        // the body leans in above the armrest: the padded upper comes inboard with it
  /** stitched seam: a ribbon of thread texture along P, `off` to its left, lying on the surface nf */
  const stitch = (P, off, nf, m, name) => {
    const T = track(P), n = Math.ceil(T.T / 0.008), rows = [], us = []; for (let i = 0; i <= n; i++) { const s = (T.T * i) / n, p = T.at(s), a = T.at(Math.max(0, s - 0.002)), b = T.at(Math.min(T.T, s + 0.002)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; rows.push([-0.0011, 0.0011].map((w) => { const x = p[0] + nx * (off + w), y = p[1] + ny * (off + w); return [x, y, nf(x, y) + 0.0005]; })); us.push(s / (4 * PITCH)); }
    const g = loft(rows), uv = g.attributes.uv; for (let i = 0; i < rows.length; i++) { uv.setXY(i * 2, us[i], 0); uv.setXY(i * 2 + 1, us[i], 1); } if (g.attributes.normal.getZ(0) > 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; g.computeVertexNormals(); }
    add(g, m, name);
  };

  // ------------------------------------------------------- black upper + wood
  const SEAM = (x) => (front ? lerp(S.seam[1], S.seam[0], ss(-0.98, -0.56, x)) : S.seam[0]), RS = (x) => (SEAM(x) - 0.0035) / 0.0555;
  const roll = [[0.010, -0.002, 1], [-0.004, -0.001, 1], [-0.0075, 0.006, 1], [-0.0092, 0.020, 0.6], [-0.0098, 0.034, 0], [-0.0090, 0.047, 0], [-0.0055, 0.059, 0], [0.001, 0.0685, 0], [0.010, 0.0755, 0], [0.022, 0.0812, 0], [0.036, 0.0850, 0], [0.048, 0.0870, 0], [0.0555, 0.0874, 0]];   // [below belt, n, share of the glass offset]
  const xSeam = S.seamR, rs = 0.034, xe = front ? S.wood.rt : xf;
  const seamPts = (() => { const p = []; for (let i = 0; i <= 6; i++) p.push([xSeam, lerp(YL + 0.02, belt(xSeam) - SEAM(xSeam) - rs, i / 6)]); for (let i = 1; i <= 8; i++) { const a = Math.PI - (i / 8) * (Math.PI / 2); p.push([xSeam + rs + rs * Math.cos(a), belt(xSeam + rs) - SEAM(xSeam + rs) - rs + rs * Math.sin(a)]); } const x2 = front ? S.wood.rt - 0.018 : xf; for (let i = 1; i <= 40; i++) { const x = lerp(xSeam + rs, x2, i / 40); p.push([x, belt(x) - SEAM(x)]); } return p; })();
  const seamD = (x, y) => { const a = x - xSeam, b = belt(x) - SEAM(x) - y; return a < rs && b < rs ? rs - Math.hypot(rs - a, rs - b) : Math.min(a, b); };   // > 0 inside the seam (the softer, recessed field)
  const nField = (x, y) => {                                     // hollow below the seam: 2.5 cm back at the switch deck (recess edges, 5488 + 5490 + 7874 + 7875)
    const b = belt(x) - SEAM(x), t = Math.min(1, Math.max(0, (b - y) / (b - YL)));
    return 0.0874 + sill(x) * ss(1.22, b, y) - 0.0260 * ss(0, 0.62, t);
  };
  const sq = (a, b, w, v) => ss(a - w, a + w, v) * ss(b + w, b - w, v);
  const scoop = (x, y) => 0.026 * sq(S.recess[0], S.recess[1], 0.007, x) * ss(1.274, 1.262, y);   // open downward: it runs into the finger cup (7875, 5490)
  const nU = (x, y) => { const d = seamD(x, y); return nField(x, y) - 0.0030 * ss(-0.001, 0.006, d) - 0.0014 * Math.exp(-((d / 0.0016) ** 2)) - scoop(x, y); };
  const upperT = [0.05, 0.12, 0.24, 0.40, 0.58, 0.78, 1], levels = [1.2745, 1.2715, 1.2690, 1.2665, 1.2640, 1.2610, 1.255, 1.245, 1.232, 1.218, 1.205, 1.196, YL];      // from the seam down to 1.279, then level: close together where the lever's recess begins
  const lowU = (x) => lerp(FLANGE, YL, ss(S.arm[0] + 0.004, S.arm[0] + 0.030, x));
  const colU = (x, wood = false) => {
    const b = belt(x), g = gn(x), k = RS(x), f = wood ? nField : nU, c = [];
    for (const [q, n] of roll) c.push([x, b - (q > 0 && n > 0 ? q * k : q), g + n * (0.0874 + sill(x) - g) / 0.0874]);   // from the glass over a 4 to 5 cm sill to the panel's face
    const y0 = b - SEAM(x) + 0.003;
    for (const t of [0, 0.0015, 0.003, 0.0045]) c.push([x, y0 - t, f(x, y0 - t)]);
    for (const t of upperT) { const y = lerp(y0 - 0.0045, 1.279, t); c.push([x, y, f(x, y)]); } const yl = lowU(x); for (const v of levels) { const y = 1.2745 - (1.2745 - v) * (1.2745 - yl) / (1.2745 - YL); c.push([x, y, f(x, y)]); }
    if (wood) { const s = 0.42 * ss(S.wood.rt + 0.01, -0.32, x); for (const p of c) if (p[2] > g) p[2] -= (p[2] - g) * s; }   // the wood lies flatter than the leather roll beside it (5490)
    const e = c[c.length - 1]; c.push([x, yl - 0.004, e[2] - 0.0015], [x, yl - 0.0065, e[2] - 0.006], [x, yl - 0.007, 0.012]);
    return c;
  };
  const back = (y, x) => Math.max(-0.004, base - skin(y, x) + 0.024);     // where the trim's edges end: just inside the outer skin, which leans in
  const RE = 0.011, room = [0, 0.2, 0.4, 0.75], shrink = (c, d) => { const e = edge(d, RE); return c.map(([x, y, n], j) => { const m = c.length - 1, w = j < 4 || j > m - 5 ? 1 : 3, a = c[Math.max(0, j - w)], b = c[Math.min(m, j + w)], l = Math.hypot(b[1] - a[1], b[2] - a[2]) || 1, k = e * (room[j] ?? [0.05, 0.3, 0.5, 0.7][m - j] ?? 1); return [x, y - ((b[2] - a[2]) / l) * k, Math.max(0.011, n + ((b[1] - a[1]) / l) * k)]; }); };      // its ends are rounded over like the rest: every point goes in along the section's own normal, less where the lip at the glass is thin
  const endLid = (r, dir) => { const a = r[r.length - 1], b = r[0], q = [[a[0], a[1], 0.008], [a[0], b[1] - 0.045, 0.008], [a[0], b[1] - 0.022, b[2]]]; add(lid([...r, ...q], [dir, 0, 0]), PM.upper(), 'doorUpperEnd'); };
  const woodX = (y) => lerp(S.wood.rt, S.wood.rb, Math.min(1, Math.max(0, (1.361 - y) / 0.096))), woodF = (y) => lerp(S.wood.ft, S.wood.fb, Math.min(1.1, Math.max(0, (1.357 - y) / 0.092)));   // rear edge, front edge
  {
    const ends = [0, 0.0004, 0.0014, 0.0030, 0.0052, 0.0080, RE], xs = ends.map((d) => xr + d), stop = front ? xe - 0.001 : xf - RE - 0.004;
    for (let x = xr + 0.020; x < stop;) { xs.push(x); const fine = Math.min(Math.abs(x - S.recess[0]), Math.abs(x - S.recess[1])) < 0.011; x += fine ? 0.0024 : (x > xSeam - 0.012 && x < xSeam + rs + 0.004) ? 0.0035 : 0.019; if (!fine) for (const q of S.recess) if (xs[xs.length - 1] < q - 0.0111 && x > q - 0.011) x = q - 0.0108; }
    if (!front) for (const d of ends.slice().reverse()) xs.push(xf - d); else xs.push(xe);
    const W0 = front ? S.wood.rb - 0.018 : 0, rows = [];
    for (const x of xs) { let c = colU(x); const d = Math.min(x - xr, front ? 1 : xf - x); if (d < RE) c = shrink(c, d); if (front && x > W0) { const t = (x - W0) / (S.wood.rt - W0); c = c.map((p, j) => colU(lerp(W0, woodX(p[1]) - 0.0004, t))[j]); } rows.push(c); }
    if (front) rows.push(rows[rows.length - 1], rows[rows.length - 1].map(([x, y, n], j) => [x + 0.0002, y - (j < 7 ? 0.0018 : 0), n - (j > 3 ? 0.0022 : 0)]));
    endLid(rows[0], -1); if (!front) endLid(rows[rows.length - 1], 1);
    add(loft(rows, { flip: true }), PM.upper(), 'doorUpperTrim', true);
    stitch(seamPts, 0.0040, nU, PM.thread(), 'doorSeamStitch');
  }
  if (front) {
    const rows = [], n = 14;
    for (let i = 0; i <= n; i++) { const t = i / n, probe = colU(lerp(S.wood.rt, S.wood.ft, t), true); rows.push(probe.map((p, j) => { const q = colU(lerp(woodX(p[1]) - 0.0030, woodF(p[1]) + lerp(0.014, 0.004, ss(1.268, 1.292, p[1])), t), true)[j]; return [q[0], q[1] - (j < 7 ? 0.0009 : 0), q[2] - (j > 3 ? 0.0010 : 0)]; })); }      // begins 3 mm under the leather, whose edge is turned in
    rows.unshift(rows[0].map(([x, y, q], j) => [x - 0.0002, y - (j < 7 ? 0.004 : 0), q - (j > 3 ? 0.007 : 0)]), rows[0]);
    rows.push(rows[n + 2], rows[n + 2].map(([x, y, q]) => [x + 0.0002, y - 0.0010, Math.max(0.020, q - 0.030)]));      // its front end is turned in, behind the bridge's deck, which it runs into
    add(loft(rows, { flip: true }), PM.wood(), 'doorWoodPanel');
    { const p = []; for (let i = 0; i <= 5; i++) { const x = lerp(-0.280, -0.200, i / 5); p.push([x, belt(x) + 0.002, gn(x) + 0.0055]); } add(bead(p, 0.0058), PM.pocket(), 'glassWipe'); }
    // bright frame along the wood's front and lower edge (5490, 5491)
    const p = []; for (const y of [1.3555, 1.345, 1.33, 1.31, 1.29, 1.2735]) p.push([woodF(y) + 0.0008, y]); for (let i = 0; i <= 10; i++) p.push([lerp(-0.3055, -0.482, i / 10), lerp(1.2652, 1.2630, i / 10)]);
    add(bead(p.map(([x, y]) => [x, y, colAt(x, y) - 0.0012]), 0.0015, { per: 3 }), TM.chrome(), 'woodChromeEdge');      // half sunk into the wood, which lies 1 mm lower than colAt
    // lock knob at the rear of the sill (5488)
    const kx = xr + 0.090, ky = belt(kx) + 0.009;
    const lk = new THREE.LatheGeometry([[0.0085, 0], [0.0085, 0.002], [0.0045, 0.0032], [0.0042, 0.010], [0.0055, 0.0135], [0.0052, 0.0162], [0, 0.0168]].map(([a, b]) => new THREE.Vector2(a, b)), 20); lk.translate(kx, ky, -(gn(kx) + 0.018)); add(lk, PM.upper(), 'lockKnob');
  }
  function colAt(x, y) { const c = colU(x, true); for (let i = 5; i < c.length; i++) if (c[i][1] <= y && c[i - 1][1] > y) return lerp(c[i - 1][2], c[i][2], (c[i - 1][1] - y) / (c[i - 1][1] - c[i][1])) + 0.0004; return c[4][2]; }   // the wood's n at (x, y)
  // release lever: a flat paddle in its recess with a finger gap above it (7875)
  {
    const [a, b] = S.recess, c = (a + b) / 2, sh = roundedRectShape(b - a - 0.020, 0.034, 0.007, { cx: 0, cy: 0 });
    const g = slab(sh, 0.014, 0.0035, null, 3).geometry; g.rotateY(Math.PI); g.rotateX(0.14); g.translate(c, 1.2345, -0.0475); add(g, PM.lever(), 'releaseLever');
  }

  // ------------------------------------------------------------ padded armrest
  const [ar, af] = S.arm;
  const sec = [[-0.014, 0.056, 0], [-0.0055, 0.070, 0], [0, 0.082, 0], [0.0022, 0.096, 0], [0.0022, 0.108, 0], [0, 0.1190, 0], [-0.0045, 0.1285, 0], [-0.0115, 0.1365, 0], [-0.020, 0.1415, 0], [-0.029, 0.1440, 0], [-0.0342, 0.1448, 0], [-0.0364, 0.1440, 0], [-0.0378, 0.1427, 0], [-0.0392, 0.1440, 0], [-0.0416, 0.1449, 0],
    [-0.052, 0.1456, 1], [-0.064, 0.1454, 1], [-0.076, 0.1440, 1], [-0.087, 0.1415, 1], [-0.0955, 0.1380, 1], [-0.1020, 0.1335, 1], [-0.1065, 0.1270, 1], [-0.1085, 0.1190, 1], [-0.1080, 0.1080, 1], [-0.1050, 0.0950, 1], [-0.1036, 0.0800, 1], [-0.1030, 0.0640, 1], [-0.1028, 0.0480, 1]];      // the underside goes on in behind the lower panel: seen from the open door's end there was a hole (owner, 731)
  const low = (x) => lerp(0.40, 1, Math.min(1, Math.max(0, (x - ar - 0.004) / 0.100)));    // the underside climbs diagonally at the rear, with a corner at its foot (5488, 7874)
  const armCol = (x) => {
    const dr = x - ar, df = af - x, eR = edge(dr, 0.020), eT = edge(df, 0.012), eF = edge(df, 0.005), L = low(x);
    const P = sec.map(([y, n, k]) => [k ? -0.0416 + (y + 0.0416) * L : y, n]), up = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]); });      // up: 1 on top, -1 underneath; the rear end is rounded over on every side
    return sec.map(([y, n], i) => { const t = ss(-0.042, 0.002, y); return [x + 0.013 * t * ss(0.115, 0.085, n) * ss(af - 0.05, af, x), YT + P[i][0] - t * eT * 1.05 - up[i] * eR * 0.45, Math.max(0.045, n - eR * ss(0.045, 0.100, n) - eF - (front ? 0 : 0.012 * ss(0.085, 0.130, n)))]; });   // the rear doors' pad is 12 mm flatter: it has to clear the bench
  };
  {
    const xs = [0, 0.0005, 0.002, 0.0045, 0.008, 0.0125, 0.018, 0.024].map((d) => ar + d), m = front ? 26 : 16; for (let i = 1; i < m; i++) xs.push(lerp(ar + 0.024, af - 0.016, i / m)); for (const d of [0.016, 0.012, 0.008, 0.005, 0.0025, 0.0008, 0]) xs.push(af - d);
    const rows = xs.map(armCol); add(loft(rows, { flip: true }), PM.arm(), 'armrestPad', true);
    add(lid(rows[0], [-1, 0, 0]), PM.arm(), 'armrestEndR'); add(lid(rows[rows.length - 1], [1, 0, 0]), PM.arm(), 'armrestEndF');
    stitch([[ar + 0.016, YT - 0.0378], [af - 0.004, YT - 0.0378]], 0.0034, () => (front ? 0.1446 : 0.1326), PM.threadTan(), 'armrestStitch');
  }

  // ------------------------------------------------------------- grip bridge
  // Cross-sections between the outer line and the rim: face, rolled rim, then the deck (sunk for the switch plate, deep for the finger cup).
  const rim = track(dense(fillet(S.rim, S.rimR, 10, false), 0.003)), outL = track(dense(fillet(S.out, S.outR, 10, false), 0.003)), ST = [], N1 = [];                // N1: first section of the rim's turn at the top
  {
    const [dk0, dk1] = S.deck, U0 = S.rim[0][0], O0 = S.out[0][0], cut = [U0, U0 + 0.004, S.cup - 0.006, S.cup, S.cup + 0.008, S.cup + 0.02, S.cup + 0.035, S.cup + 0.055, S.cup + 0.08, dk0 - 0.020]; for (let d = -0.0175; d <= 0.004; d += 0.0025) cut.push(dk0 + d);
    const x9 = front ? dk1 : S.rim[1][0]; for (let i = 1; i < 14; i++) cut.push(lerp(dk0 + 0.004, x9 - 0.031, i / 14)); if (front) cut.push(dk1 - 0.012, dk1 - 0.0018, dk1 - 0.0006, dk1 + 0.0006, dk1 + 0.0018); else for (let q = -1; q <= 10; q++) cut.push(x9 - (q < 0 ? 0.031 : 0.028 * (1 - Math.sin(q * Math.PI / 20))));
    for (const x of cut) ST.push([rim.at(x - U0), outL.at(x - O0)]);
    if (front) {                                                 // climb beside climb, then the rim's small turn beside the outer line's corner and top edge
      const ua = dk1 + 0.0018 - U0, oa = dk1 + 0.0018 - O0, ub = rim.T - 0.0200, ob = outL.T - 0.056, uz = 0.0002;
      for (let i = 1; i <= 40; i++) ST.push([rim.at(lerp(ua, ub, i / 40)), outL.at(lerp(oa, ob, i / 40))]); N1.push(ST.length); for (let i = 1; i <= 26; i++) ST.push([rim.at(lerp(ub, rim.T - uz, i / 26)), outL.at(lerp(ob, outL.T, i / 26))]);
    }
  }
  const NP = ST.length, faceN = (x, y) => (front ? -0.017 * ss(-0.62, -0.26, x) - 0.006 * ss(1.27, 1.34, y) : -0.013);
  const cupAt = (x, n) => { const r = 0.012 * (1 - Math.min(1, Math.abs((n - 0.090) / 0.032)) ** 2.2), e = S.deck[0]; return ss(S.cup - 0.004, S.cup + 0.050, x) * ss(e - 0.002 - r, e - 0.0125 - r, x); };   // the switch pod's round end, a ramp up to the armrest (5490, 7875)
  const deckY = (n, x) => Math.tan(front ? lerp(LEAN, lerp(LEAN2, 0.19, ss(-0.272, -0.256, x)), ss(S.deck[1] + 0.004, -0.275, x)) : LEAN) * Math.max(0, 0.1245 - Math.max(front ? 0.060 : 0, n));   // how far the deck has risen toward the wood
  const gCol = (i) => {
    const [a, b] = ST[i], w = Math.hypot(a[0] - b[0], a[1] - b[1]), d = [(a[0] - b[0]) / w, (a[1] - b[1]) / w], endD = front ? 1 : S.rim[1][0] - a[0], e = edge(endD, 0.028), k = (1 - Math.exp(-w * 26)) / 0.876, flat = a[0] < S.deck[1], dn = faceN(...a), inCup = a[0] < S.deck[0] + 0.001, g = front ? 0 : e, top = 0.034 + (0.1236 + dn * 0.8 - 0.034), nose = (m) => 0.034 + (m - 0.034) * (1 - g / (top - 0.034));      // `nose`: at the rounded end of the rear doors' bridge the deck narrows with it
    const nk = (0.1236 + dn * 0.8 - 0.034) / (0.1232 - 0.034), lift = (n, m) => { const c = inCup ? cupAt(a[0], m) : 0, sink = flat ? 0.0135 : 0.0035; return (deckY(m, a[0]) - lerp(sink, 0.047, c) * ss(0.1262, 0.1235, n)) * (0.4 + 0.6 * k); };
    const lo = [[0.024, 0.030], [0.004, 0.036], [0, 0.046], [0, 0.112], [0.0010, 0.1215], [0.0036, 0.1285], [0.0085, 0.1322], [0.0170, 0.1342]], hi = [[0.0135, 0.1372], [0.0070, 0.1358], [0.0028, 0.1330], [0.0007, 0.1300], [0, 0.1272], [0.0004, 0.1258]];
    const P = [...lo.map(([p, n]) => [p * k, n > 0.1 ? n + dn : n]), ...[[0.4, 0.1362], [0.7, 0.1370]].map(([t, n]) => [lerp(0.0170 * k, w - 0.0135 * k, t), n + dn * lerp(1, 0.8, t)]), ...hi.map(([p, n]) => [w - p * k, n + dn * 0.8])]; for (const n of [0.1232, 0.1190, 0.1110, 0.1010, 0.0910, 0.0810, 0.0710, 0.0600, 0.0470, 0.0340]) { const m = nose(0.034 + (n - 0.034) * nk); P.push([w + lift(n, m), m, 1]); }
    return P.map(([p, n, q], j) => [b[0] + d[0] * p, b[1] + d[1] * p, q || j <= 2 ? n : Math.max(0.05, n - g)]);
  };
  {
    const rows = []; for (let i = 0; i < NP; i++) rows.push(gCol(i));
    const skin2 = 16, i1 = front ? NP - 9 : NP - 1, last = rows[NP - 1], [xe, ye] = last[skin2 - 1];      // a section: 16 points of the bar, 10 of the deck behind it
    add(loft(rows.slice(0, i1 + 1)), PM.satin(), 'gripBridge', true); add(lid(rows[0], [-1, 0, 0]), PM.satin(), 'bridgeEnd');
    // at the top the bar turns the corner alone, its end looks back over the deck, and the deck runs up to that end's lower edge (5491)
    if (front) { add(loft(rows.slice(i1).map((r) => r.slice(0, skin2))), PM.satin(), 'gripBridge', true); add(loft(rows.slice(i1).map((r, i) => rows[i1].slice(skin2 - 1).map(([x, y, n], j) => (j ? [lerp(x, xe, i / 8), lerp(y, ye, i / 8), n] : r[skin2 - 1])))), PM.satin(), 'gripBridge'); }
    add(lid(front ? last.slice(0, skin2) : last, [front ? -1 : 1, 0, 0]), PM.satin(), 'bridgeEnd');
    const line = []; for (let i = 1; i < NP; i += 1) { const [a, b] = ST[i], w = Math.hypot(a[0] - b[0], a[1] - b[1]), q = rows[i][13], o = line[line.length - 1]; if (o && Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) < 0.003) continue; line.push([q[0] + ((a[0] - b[0]) / w) * 0.0001, q[1] + ((a[1] - b[1]) / w) * 0.0001, q[2]]); }
    if (front) { const n0 = last[13][2]; line.pop(); for (const n of [n0 - 0.0010, n0 - 0.0060, 0.100, 0.084, 0.070]) line.push([xe - 0.0002, ye + 0.0004, n]); line.push([S.wood.ft - 0.0020, ye + 0.0014, colAt(S.wood.ft - 0.002, 1.3490) - 0.0020]); }   // along the end's edge outboard to the wood's corner
    add(bead(line, 0.0013, { per: 1.2 }), PM.strip(), 'bridgeRimLine');
  }
  K.plate = { xa: S.deck[0], xb: S.deck[1], edge: (x) => 0.1222 + faceN(x, YB) * 0.8 };

  // --------------------------------------------------- lower tan panel (main)
  // Three moulded pieces that share every line they meet in: the panel (A) with its lip over the pocket, the map pocket's rim and front bar; the field round the grille
  // (B); the flat foot below the rim (C). A's lip steps down onto B, B's lower edge steps down onto the bar, A's rim stands on C; each wall ends on the surface below it,
  // and the black tubs follow the same lines 0.8 mm behind. Tip, pocket corner and both ends of the bar are solved from three photos each (5488, 5490 or 7874, 5491; within
  // 3 mm); so is the bar's course: it leaves the field's lower edge 34 mm off the door and is 84 mm off it where it turns into the rim. C runs down to the seal and forward
  // past the bar, its corner rounded (5491). The rim is lower than in 5491: it has to clear the scuff plate.
  const [pr, pb, tip, pt] = S.pocket, [, cr] = S.step, [f0, f1] = S.field, [m0, m1] = S.mapR, F0 = S.front[0], YW = m0[1], YU = 0.8185, YBOT = 0.652, EA = 0.0026, EB = 0.0030, DEEP = 0.0135;      // EA, EB: radius of their crisp edges; DEEP: tan wall below them, then black
  const dx = f1[0] + 0.140, xl = S.front[1][0] + 0.0045, toward = (p, q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) / l) * d, p[1] + ((q[1] - p[1]) / l) * d]; };      // the bar's place against the front door's; the panel's front edge below the bar
  const shellN = (x, y) => Math.max(0, base - skin(y, x) + 0.028), T0 = [tip[0] - 0.016, tip[1] + 0.002];                        // the door's inner sheet; the corner where the field's rear edge comes down on the lip
  const nC = (x, y) => 0.0270 - 0.070 * Math.max(0, 0.790 - y);
  const bar = (x, y) => { const d = 0.930 - y, k = 1 - Math.exp(-(d + Math.sqrt(d * d + 0.000016)) / 0.068); return 0.024 + 0.060 * k + 0.004 * k * ss(-0.108, -0.150, x - dx); };
  const nA = (x, y) => { const w = ss(-0.250, -0.156, x - dx) * ss(0.990, 0.950, y); return lerp(0.0900 + 0.0190 * ss(1.00, 1.22, y) - 0.022 * ss(0.90, 0.64, y) - 0.0045 * ss(0.170, 0, Math.hypot(x - tip[0], y - tip[1])), w && bar(x, y), w); };      // (at the tip 95 mm off the door, hardly prouder than the field)
  const nFl = (x, y) => lerp(0.0110, nA(ar + 0.004, y) - 0.022 - 0.017 * ss(1.06, 1.19, y) - 0.012 * ss(1.185, 1.215, y), ss(YU - 0.012, YU + 0.030, y));                               // recessed flange behind the panel's rear edge (5488)
  const barIn = [[-0.1375 + dx, 0.915], [-0.1490 + dx, YW]], rBar = [0.05, 0.024], onStep = (x, y) => y < tip[1] - 0.0004 && y > cr[1] + 0.0004 && Math.abs(x - lerp(tip[0], cr[0], (tip[1] - y) / (tip[1] - cr[1]))) < 0.0012;
  const A = arcs([[ar - 0.002, 1.196], [ar - 0.002, YU], [-0.1085 + dx, YU], [-0.1070 + dx, 0.868], [-0.1008 + dx, 0.924], [-0.0995 + dx, 0.948], [-0.1360 + dx, 0.948], ...barIn, m0, m1, cr, tip, pb, pr, [pr[0], 1.196]],
    [0.004, 0.010, 0.026, 0.060, 0.05, 0.003, 0.003, ...rBar, 0.024, 0.018, 0.0028, 0.0024, S.pocketR[1], 0.012, 0.004]);
  const outside = (x, y) => y < YU + 0.004 || x > -0.1100 + dx || (y < YU + 0.028 && x > -0.1400 + dx);      // edges that face the door's sheet or C
  // ------------------------------------------- forward tan field with the grille
  const GR = front ? [0.011, 0.008, 0.011, 0.013, 0.013] : [0.010, 0.008, 0.010, 0.011, 0.011], gr0 = arcs(S.grille, GR);
  const wrap0 = front ? arcs(S.out.slice(1), S.outR.slice(1), false) : [[-0.24, YL + 0.03], [xf, YL + 0.03]], wrap = front ? dense(wrap0, 0.004) : wrap0, dWrap = near([T0, ...wrap0]);
  const sailB = front ? [[-0.0650, 1.2905], [-0.1400, 1.3020], [-0.2050, 1.3435], [-0.2480, 1.3570]] : null, dSail = front ? near(sailB) : null;   // the sail's lower edge: level at the front, a kink, up to the wood's corner
  const soft = (v) => v * v * (3 - 2 * v);
  function nB(x, y) {
    const t = Math.max(0, (S.front[1][0] - x) / 0.22), f = (t + 1 - Math.sqrt((t - 1) ** 2 + 0.03)) / 2 + 0.0075;      // rises from 5 cm at its front edge to 9 at the pocket (grille corners and edges in 3 to 5 photos, within 5 mm)
    return 0.0435 + (front ? 0.0430 : 0.0400) * f - 0.006 * ss(1.06, 0.95, y) * f + (front ? 0.0075 * soft(Math.min(1, Math.hypot(ss(0.062, 0.006, dWrap(x, y)) * ss(1.100, 1.210, y), 0.7 * ss(0.060, 0.004, dSail(x, y))))) : -0.020 * f * ss(1.140, 1.184, y));
  }
  const rollA = (x, y) => (x < ar + 0.001 ? 0.008 : outside(x, y) ? 0.006 : EA), yC = front ? 0.876 : 0.850, overC = (x, y) => y < yC - 0.020;
  add(mould(A, [], nA, { roll: rollA, skirt: (x, y) => (outside(x, y) ? (x < ar + 0.016 ? nFl(x, y) - 0.0004 : overC(x, y) ? nC(x, y) - 0.0004 : shellN(x, y) - 0.0010) : x < ar + 0.001 ? nFl(x, y) - 0.0004 : onStep(x, y) ? nB(x, y) - 0.0004 : nA(x, y) - EA - DEEP) }), PM.tan(), 'doorPanelMain');
  add(mould(arcs([[ar - 0.002, YU + 0.0018], [ar - 0.002, YBOT], [xl, YBOT], [xl, 0.785], [-0.1120 + dx, yC], [-0.1250 + dx, yC], [-0.1250 + dx, YU + 0.0018]], [0.016, 0.018, 0.100, 0.060, 0.004, 0.003, 0.002]), [], nC, { roll: (x, y) => (y > YU || x < -0.1100 + dx ? 0.0004 : 0.006), skirt: (x, y) => (x < ar + 0.001 ? nFl(x, y) : shellN(x, y)) - 0.0010 }), PM.tan(), 'doorPanelFoot');
  add(mould(arcs([[xr + 0.0016, YBOT + 0.0040], [ar + 0.016, YBOT + 0.0040], [ar + 0.016, FLANGE + 0.0075], [xr + 0.0016, FLANGE + 0.0075]], [0.022, 0.003, 0.003, 0.004]), [], nFl, { roll: (x, y) => (y > FLANGE ? 0.004 : 0.010), skirt: (x, y) => shellN(x, y) - 0.0010, turn: 0.3, tol: 0.0002 }), PM.tan(), 'doorPanelFlange');
  const inn = (i, d) => { const p = wrap[i], a = wrap[Math.max(0, i - 1)], b = wrap[Math.min(wrap.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d]; };   // wrap line moved under the bridge
  {
    const under = front ? wrap.map((_, i) => inn(i, 0.011)).filter((p, i) => i % 4 === 0 && p[1] > 1.19 && p[1] < 1.334) : [[-0.262, 1.206]], top = front ? [...sailB.slice(0, 3).map(([x, y]) => [x, y - 0.0012]), [-0.2230, 1.3480], [-0.2460, 1.3400]] : [[xf, 1.206]];
    // its rear edge runs on straight under the bridge above and under the lip below; along the step it lies 1 cm under A
    const body = [toward(pt, T0, -0.020), toward(T0, pt, -0.012), toward(cr, f0, -0.010), f0, f1, F0, S.front[1], ...(front ? [S.front[2]] : []), ...top, ...under.slice().reverse()];
    const rad = [0.003, 0.004, 0.003, 0.03, 0.006, 0.013, 0.12, ...(front ? [0.05, 0.007, 0.03, 0.02, 0.002, 0.002] : [0.012]), ...under.map(() => 0)], hole = arcs(growPoly(S.grille, 0.0020), GR.map((r) => r + 0.002));
    const pocketSide = (x, y) => y > cr[1] - 0.002 && y < 1.186 && x < pt[0] + 0.010, below = (x, y) => y < 0.976 && (y < F0[1] - 0.0010 || x < f0[0]);
    add(mould(arcs(body, rad), [hole], nB, { roll: (x, y) => (pocketSide(x, y) || below(x, y) ? EB : 0.0060), rollHole: 0.0036, skirt: (x, y) => (pocketSide(x, y) ? nB(x, y) - EB - 0.0030 : below(x, y) && x < f1[0] - 0.004 ? nB(x, y) - EB - DEEP : below(x, y) ? Math.min(nB(x, y) - EB, nA(x, y) - 0.0045) : shellN(x, y) - 0.0010), holeSkirt: (x, y) => nB(x, y) - 0.0100 }), PM.tan(), 'doorPanelFront');
    // the joint round the grille is closed at its foot
    { const h = arcs(growPoly(S.grille, 0.0028), GR.map((r) => r + 0.0028)), q = beside(h, area2(h) > 0 ? 0.0062 : -0.0062, true), n = h.length; add(loft(Array.from({ length: n + 1 }, (_, i) => [h[i % n], q[i % n]].map(([x, y]) => [x, y, nB(x, y) - 0.0085])), { flip: area2(h) > 0 }), PM.pocket(), 'grilleJoint');
      const [a, b] = S.strip; add(loft([toward(a, b, -0.004), toward(b, a, -0.004)].map(([x, y]) => [[x, y + 0.005, nB(x, y) - 0.0085], [x, y - 0.005, nB(x, y) - 0.0085]])), PM.pocket(), 'grilleJoint'); }
    // grille: slightly domed, seated in its recess; satin strip with the maker's mark along the top
    const sg = area2(S.grille) > 0 ? 1 : -1, walls = S.grille.map((p, i) => { const q = S.grille[(i + 1) % S.grille.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) * sg; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l, p]; }), dome = (x, y) => nB(x, y) - 0.0030 + 0.0028 * walls.reduce((m, [a, b, p]) => m * (1 - Math.exp(-Math.max(0, (x - p[0]) * a + (y - p[1]) * b + 0.002) / 0.016)), 1), [s0, s1] = S.strip, side = (d) => (p) => (p[1] - lerp(s0[1], s1[1], (p[0] - s0[0]) / (s1[0] - s0[0]))) * d - 0.0005;
    const seat = (x, y) => nB(x, y) - 0.0095;
    add(mould(clip(gr0, side(-1)), [], dome, { roll: 0.0016, skirt: seat }), PM.grille(), 'speakerGrille'); K.strip = add(mould(clip(gr0, side(1)), [], (x, y) => dome(x, y) + 0.0005, { roll: 0.0016, skirt: seat }), PM.strip(), 'speakerStrip');
  }

  // ------------------------------------------------------------------ pockets
  // a closed tub: its rim follows the opening 0.8 mm behind the tan walls and 2 mm above their lower edge; behind lip and rim it goes on downward, under the tan skin
  const tub = (O, rad, rimN, floorN, name) => add(mould(beside(arcs(O, rad), area2(O) > 0 ? -0.0008 : 0.0008, true), [], floorN, { roll: 0.012, cove: rimN, cell: 0.05, turn: 0.3, tol: 0.0003 }), PM.pocket(), name);
  const wallA = (x, y) => nA(x, y) - EA - DEEP + 0.002, wallB = (x, y) => nB(x, y) - EB - DEEP + 0.002;
  tub([[pr[0], 1.2000], pr, pb, [pb[0] + 0.018, 1.030], toward(T0, pt, -0.062), T0, pt, toward(pt, T0, -0.034)], [0.004, 0.012, S.pocketR[1], 0.02, 0.02, 0, 0, 0.002],
    (x, y) => (y > 1.172 ? lerp(0.098, nB(x, y) - EB - 0.0012, ss(-0.030, -0.012, x - pt[0])) : y < T0[1] - 0.004 ? Math.min(nA(x, 1.075) - 0.008, x > T0[0] - 0.035 ? 0.079 : 1) : x > (tip[0] + pb[0]) / 2 ? nB(x, y) - EB - 0.0012 : wallA(x, y)), (x, y) => 0.020 + 0.006 * ss(1.09, 1.03, y), 'pocketTub');
  tub([m1, cr, f0, [barIn[0][0] + 0.0010, lerp(f0[1], f1[1], 0.98)], barIn[0], [barIn[1][0], YU + 0.0045], [m0[0], YU + 0.0045], m0], [0.018, 0.0028, 0.03, 0.002, 0.05, 0.012, 0.010, 0.012],
    (x, y) => (y < YW + 0.003 ? Math.min(nA(x, y) - 0.006, lerp(0.2, wallA(x, YW), ss(YW - 0.006, YW + 0.003, y))) : y > 0.924 && x > cr[0] + 0.002 ? Math.min(wallB(x, y), x > f1[0] - 0.0035 ? nA(x, y) - 0.0025 : 1) : wallA(x, y)), (x, y) => 0.010 + 0.008 * ss(0.95, 0.84, y), 'mapPocketTub');

  // ------------------------------------------------- sail inside the mirror mount
  if (front) {
    // rear edge at the glass run, upper edge along the window frame, lower edge over the tan panel; its face leans with the window
    const fr = offPath(GHO.front.mould, -0.0085).map(([x, y]) => [x - x1, y]), xT = -0.262, yT = at(fr, xT) + 0.006, rearX = (y) => lerp(-0.247, xT, (y - 1.353) / (yT - 1.353)), O = arcs([...sailB.map(([x, y]) => [x, y + 0.0008]), [xT, yT], [-0.236, yT - 0.012], [-0.186, 1.570], [-0.137, 1.504], [-0.097, 1.426], [-0.073, 1.352]], [0.003, 0.03, 0.02, 0.003, 0.010, 0.012, 0.10, 0.10, 0.10, 0.10]);
    const nS = (x, y) => glass(y) + 0.0375 - 0.011 * (1 - soft1((x - rearX(y)) / 0.021)) - 0.004 * ss(1.32, 1.29, y);   // a flat facet along the rear edge (5491)
    add(mould(O, [], nS, { roll: 0.0045, skirt: (x, y) => glass(y) + 0.004 }), PM.upper(), 'sailTrim', true);
    add(loft(dense(sailB, 0.03).map(([x, y]) => [[x, y + 0.006, nS(x, y + 0.001) - 0.0070], [x, y - 0.006, nS(x, y + 0.001) - 0.0070]])), PM.pocket(), 'sailJoint');      // the foot of the narrow joint between it and the tan field
    // rubber glass run beside it: two lips and a groove; and a black back, seen through the glass from outside
    const run = [[0.012, 0.0045], [0.012, 0.0215], [0.0005, 0.0215], [-0.0035, 0.0185], [-0.0040, 0.0125], [-0.0085, 0.0110], [-0.0130, 0.0165], [-0.0180, 0.0165], [-0.0205, 0.0125], [-0.0205, 0.0045]], rows = []; for (let i = 0; i <= 14; i++) { const y = lerp(1.350, yT + 0.014, i / 14), X = rearX(y); rows.push(run.map(([d, z]) => [X + d, y, glass(y) + z])); }
    add(loft(rows), PM.pocket(), 'glassRun');
    const bk = [[rearX(1.345) - 0.020, 1.345], [-0.150, 1.345], [-0.150, 1.48], [-0.2, 1.62], [xT - 0.020, yT + 0.014]]; add(cap(bk.map(([x, y]) => [x, y, glass(y) + 0.0044]), [0, 0, -1]), PM.pocket(), 'sailBack');
  }

  function soft1(u) { return (u + 1 - Math.sqrt((u - 1) ** 2 + 0.012)) / 2; }      // rises with u up to 1, without a kink

  // door inner shell: painted steel with its rubber seal
  {
    const len = front ? 1.171 : 1.012, y0 = D.doorBotY + 0.016, pts = [[-len + 0.012, y0], [-0.012, y0]]; for (let i = 0; i <= 20; i++) { const x = lerp(-0.012, -len + 0.012, i / 20); pts.push([x, belt(x) - 0.024]); }
    add(mould(arcs(pts, 0.03, true, 0.0002), [], shellN, { roll: 0.006, skirt: (x, y) => Math.max(-0.035, base - skin(y, x) + 0.012), cell: 0.05, tol: 0.0006, turn: 0.6, min: 0.006 }), TM.paint(), 'doorInnerShell');
    const q = 0.030, sp = arcs([[-len + q, y0 + q * 0.7], [-q, y0 + q * 0.7], [-q, belt(-q) - 0.03], [-len + q, belt(-len + q) - 0.03]], [0.05, 0.100, 0.05, 0.05], true, 0.00025); add(cord(dense(sp, 0.12, true).map(([x, y]) => [x, y, shellN(x, y) + 0.004]), 0.0075), PM.pocket(), 'doorSeal');
  }
  return K;
}
/** offset a convex polygon outward */
function growPoly(P, d) { const n = P.length; let cx = 0, cy = 0; P.forEach((p) => { cx += p[0] / n; cy += p[1] / n; }); return P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], N = (q, r) => { let x = r[1] - q[1], y = -(r[0] - q[0]); const l = Math.hypot(x, y); x /= l; y /= l; return x * (q[0] - cx) + y * (q[1] - cy) < 0 ? [-x, -y] : [x, y]; }, u = N(a, p), v = N(p, b), k = 1 / (1 + u[0] * v[0] + u[1] * v[1]); return [p[0] + (u[0] + v[0]) * k * d, p[1] + (u[1] + v[1]) * k * d]; }); }
/** part of a polygon where f(p) >= 0 (f linear) */
function clip(P, f) { const o = [], n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], fa = f(a), fb = f(b); if (fa >= 0) o.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; }

/** Switch graphics (share the dash's backlit label atlas). */
const label1 = (k, w, h, f) => once('lab_' + k, () => label(k, w, h, f));
const icon = {
  seat: (n) => label1('seat' + n, 64, 48, (c) => { c.font = 'bold 26px Arial'; c.fillText(String(n), 44, 26); c.lineWidth = 4; c.beginPath(); c.moveTo(10, 12); c.lineTo(16, 34); c.lineTo(30, 34); c.stroke(); }),
  lock: (open) => label1('lock' + open, 64, 64, (c) => { c.lineWidth = 5; c.fillRect(18, 30, 28, 20); c.beginPath(); c.arc(open ? 42 : 32, 28, 9, Math.PI, 0); c.stroke(); }),
  mirror: (k) => label1('mirror' + k, 64, 48, (c) => { c.lineWidth = 4; c.beginPath(); c.roundRect(k === 'R' ? 12 : 20, 10, 32, 24, 6); const x = k === 'R' ? 44 : 20, d = k === 'R' ? 1 : -1; c.moveTo(x, 30); c.lineTo(x + d * 9, 38); c.stroke(); if (k === 'fold') { c.beginPath(); c.moveTo(12, 14); c.lineTo(4, 22); c.lineTo(12, 30); c.stroke(); } if (k === 'heat') { c.beginPath(); c.moveTo(32, 16); c.lineTo(32, 28); c.moveTo(40, 16); c.lineTo(40, 28); c.stroke(); } }),
  key: () => label1('mirrorKey', 96, 48, (c) => { c.lineWidth = 4; c.beginPath(); c.roundRect(32, 12, 32, 24, 6); c.moveTo(22, 18); c.lineTo(14, 24); c.lineTo(22, 30); c.moveTo(74, 18); c.lineTo(82, 24); c.lineTo(74, 30); c.stroke(); }),
  pad: () => label1('mirrorPad', 96, 96, (c) => { c.lineWidth = 4; for (let k = 0; k < 4; k++) { c.save(); c.translate(48, 48); c.rotate((k * Math.PI) / 2); c.beginPath(); c.moveTo(-6, -22); c.lineTo(0, -29); c.lineTo(6, -22); c.stroke(); c.restore(); } }),
  bo: () => label1('bo', 256, 256, (c) => { c.fillStyle = c.strokeStyle = '#1b1c1e'; boMark(c, 256); }),
};

/** bright lip at a window switch's front edge and the small window on its top (1524), in one mesh: one drawing call per switch */
let _lip = null; const roundLip = () => (_lip ||= (() => {
  const lip = new THREE.CapsuleGeometry(0.0011, 0.0140, 3, 8).rotateX(Math.PI / 2).translate(0.0112, 0.0088, 0).toNonIndexed(), k = 0.0062 / 56, w = 0.00022, pos = [], P = [[12, 34], [12, 20], [24, 8], [44, 8], [44, 34], [12, 34], null, [12, 24], [44, 24]].map((p) => p && [(p[0] - 28) * k, (22 - p[1]) * k]);
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (!a || !b) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / l * w, y = (b[1] - a[1]) / l * w, q = [[a[0] - x + y, a[1] - y - x], [b[0] + x + y, b[1] + y - x], [b[0] + x - y, b[1] + y + x], [a[0] - x - y, a[1] - y + x]]; for (const m of [0, 1, 2, 0, 2, 3]) pos.push(...q[m], 0.0001); }
  const sign = new THREE.BufferGeometry(); sign.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sign.computeVertexNormals(); sign.rotateX(-Math.PI / 2 + 0.10).translate(-0.0020, 0.0049, 0); lip.deleteAttribute('uv'); return mergeGeometries([lip, sign]);
})()).clone();
/** Attach a finished panel to door `d` (from buildCab). Sets d.trim, d.windowSwitch and, on the driver's door, d.windowSwitches. */
export function buildDoorPanel(key, d) {
  const kind = d.front ? 'front' : 'rear', K = kit(kind, d.x1), S = K.S, driver = key === 'fl', g = new THREE.Group(); g.name = 'doorPanel_' + key; g.position.z = -SHELL; d.inner.add(g);
  const mesh = (geo, m, name, parent = g, cast = false) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  for (const [geo, m, name, cast] of K.parts) mesh(geo, m, name, g, cast);
  d.trim = g;

  // ---- controls on the bridge's deck. `spot`: a frame at (x, y, n): X = forward along the deck, Y = toward the cabin, Z = up out of the surface; tilt = climb of the bridge, all leaning with the deck
  const spot = (x, y, n, tilt = 0, lean = LEAN) => { const f = new THREE.Group(); f.position.set(x, y, -n); const t = new THREE.Vector3(Math.cos(tilt), Math.sin(tilt), 0), c = Math.cos(lean), up = new THREE.Vector3(-Math.sin(tilt) * c, Math.cos(tilt) * c, -Math.sin(lean)); f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, new THREE.Vector3().crossVectors(up, t), up)); g.add(f); return f; };
  const flip = d.side < 0;                                       // left doors are mirrored: turn the lettering back
  const mark = (l, w, h, parent, x, y, z) => { const m = labelMesh(l, w, h); m.position.set(x, y, z); if (flip) m.scale.y = -1; m.name = 'switchLabel'; parent.add(m); return m; };
  const { xa, xb } = K.plate, N0 = 0.092, deck = spot(0, YB - 0.0040 + Math.tan(LEAN) * (0.1245 - N0), N0), V = (n) => n - N0;   // the plate's upper face
  {
    // switch plate: fills the deck from the pod's round end to the bend (5490, 5491); the passenger's has a small tray ahead of the switch
    const w0 = kind === 'front' ? -0.036 : -0.0285, E = (x) => (V(K.plate.edge(x)) - 0.0004) / Math.cos(LEAN), xm = (xa + xb) / 2, sh = shapeFrom(fillet([[xa - 0.0098, w0], [xb + 0.0004, w0], [xb + 0.0004, E(xb)], [lerp(xm, xb, 0.5), E(lerp(xm, xb, 0.5))], [xm, E(xm)], [lerp(xm, xa, 0.5), E(lerp(xm, xa, 0.5))], [xa - 0.0098, E(xa)]], kind === 'front' ? [0.022, 0.001, 0.001, 0, 0, 0, 0.020] : [0.022, 0.012, 0.012, 0, 0, 0, 0.020], 8));
    const tray = kind === 'front' && !driver; if (tray) sh.holes.push(roundedRectShape(0.106, 0.030, 0.010, { cx: -0.3865, cy: -0.004, path: true }));
    const o = slab(sh, 0.0100, 0.0008, PM.satin(), 2); o.name = 'switchPlate'; deck.add(o);
    if (tray) { const f = slab(roundedRectShape(0.112, 0.036, 0.010, { cx: -0.3865, cy: -0.004 }), 0.002, 0.0004, PM.pocket(), 1); f.position.z = -0.0078; f.name = 'switchTray'; deck.add(f); }
  }
  const rocker = (x, n, name) => {
    const w = new THREE.Group(); w.name = name; w.position.set(x, V(n), 0); w.rotation.x = Math.PI / 2; deck.add(w);   // inside: X forward, Y up, Z away from the cabin
    const bed = slab(roundedRectShape(0.0275, 0.0215, 0.004), 0.004, 0.0008, PM.piano(), 2); bed.geometry.rotateX(-Math.PI / 2); bed.position.y = 0.0012; bed.name = 'windowSwitchBed'; w.add(bed);
    const rows = [], N = 14; for (let i = 0; i <= N; i++) { const t = i / N, X = (t - 0.5) * 0.0225, e = edge(Math.min(t, 1 - t) * 0.0225, 0.0022), top = 0.0052 + 0.0042 * ss(0.45, 1, t) - 0.0016 * Math.sin(Math.PI * ss(0.1, 0.7, t)) - e; rows.push([[X, 0.0, -0.0082], [X, top - 0.0018, -0.0082], [X, top - 0.0005, -0.0076], [X, top, -0.0060], [X, top, 0.0060], [X, top - 0.0005, 0.0076], [X, top - 0.0018, 0.0082], [X, 0.0, 0.0082]]); }
    mesh(loft(rows, { flip: true }), PM.piano(), 'windowSwitch', w);
    mesh(roundLip(), PM.strip(), 'windowSwitchLip', w);
    mesh(cap(rows[N], [1, 0, 0]), PM.piano(), 'windowSwitchTip', w); mesh(cap(rows[0], [-1, 0, 0]), PM.piano(), 'windowSwitchTip', w);
    return w;
  };
  if (driver) {
    // two rows of window switches with a gap between them, the front windows' ahead; each opens its own window (1524: rows at 3.27 and 3.31, mirror control at 3.37, key at 3.42)
    const x2 = -0.4815, x1 = -0.4415, own = 0.0805, far = 0.1035, a = rocker(x1, own, 'windowSwitch_fl'), b = rocker(x1, far, 'windowSwitch_fr'), c = rocker(x2, own, 'windowSwitch_rl'), e = rocker(x2, far, 'windowSwitch_rr');      // the row beside the door is for the driver's side, the inner one for the passenger's (owner, 717: they were the wrong way round)
    d.windowSwitch = a; d.windowSwitches = { fr: b, rl: c, rr: e };
    // mirror control: a shallow dial with four arrows in one plate, a key in each of its corners, a bright crescent round the dial
    const m = new THREE.Group(); m.position.set(-0.3850, V(0.0910), 0); deck.add(m); const W = 0.0262, H = 0.0200, R = 0.0172, G = 0.0006;
    const bed = slab(roundedRectShape(0.0545, 0.0420, 0.0090), 0.004, 0.0008, PM.pocket(), 1); bed.position.z = 0.0006; bed.name = 'mirrorPlate'; m.add(bed);
    for (const [sx, sy, k] of [[1, 1, 'R'], [1, -1, 'L'], [-1, 1, 'heat'], [-1, -1, 'fold']]) {
      const q = Math.sqrt(R * R - G * G), a0 = Math.atan2(G, q), P = [[G, q], ...fillet([[G, H], [W, H], [W, G]], [0, 0.0080, 0], 6, false), [q, G]]; for (let i = 1; i < 8; i++) { const t = lerp(a0, Math.PI / 2 - a0, i / 8); P.push([R * Math.cos(t), R * Math.sin(t)]); }
      const o = slab(shapeFrom((sx * sy > 0 ? P : P.slice().reverse()).map(([u, v]) => [u * sx, v * sy])), 0.004, 0.0007, PM.lever(), 2); o.position.z = 0.0018; o.name = 'mirrorCornerKey'; m.add(o); const t = mark(icon.mirror(k), 0.0074, 0.0056, m, sx * 0.0204, sy * 0.0148, 0.0022); t.rotation.z = Math.PI / 2;
    }
    const kn = new THREE.LatheGeometry([[0.0156, 0], [0.0156, 0.0016], [0.0148, 0.0026], [0.0120, 0.0024], [0.0070, 0.0014], [0, 0.0011]].map(([p, q]) => new THREE.Vector2(p, q)), 36); kn.rotateX(Math.PI / 2); mesh(kn, PM.satin(), 'mirrorKnob', m).position.z = 0.0010; mark(icon.pad(), 0.0190, 0.0190, m, 0, 0, 0.0036);
    const cr = new THREE.TorusGeometry(0.0163, 0.0008, 6, 30, 2.5); cr.rotateZ(-1.25); mesh(cr, TM.chrome(), 'mirrorCrescent', m).position.z = 0.0020; const c2 = new THREE.TorusGeometry(0.0163, 0.0006, 6, 24, 1.7); c2.rotateZ(Math.PI - 0.85); mesh(c2, TM.chrome(), 'mirrorCrescent', m).position.z = 0.0018;
    // flat key ahead of it that folds the mirrors
    const f = new THREE.Group(); f.position.set(-0.3325, V(0.0880), 0); deck.add(f); const bt = slab(roundedRectShape(0.0150, 0.0370, 0.0030), 0.004, 0.0007, PM.lever(), 2); bt.position.z = 0.0010; bt.name = 'mirrorFoldButton'; f.add(bt); { const q = mark(icon.key(), 0.0220, 0.0110, f, 0, 0, 0.0014); q.rotation.z = Math.PI / 2; }
    d.mirrorFoldButton = f;
  } else {
    d.windowSwitch = rocker(kind === 'front' ? -0.4665 : xb - 0.040, kind === 'front' ? 0.0885 : 0.0925, 'windowSwitch_' + key);
  }
  if (kind === 'front') {                                        // on the climbing part, in a bright frame: seat memory and locks on the driver's door (5491), a single narrow lock switch on the passenger's (5490)
    const [, r0, r1] = S.rim, tilt = Math.atan2(r1[1] - r0[1], r1[0] - r0[0]), y = S.cluster, n = 0.0875, off = 0.0035 - Math.tan(LEAN2) * (0.1245 - n), x = lerp(r0[0], r1[0], (y - r0[1]) / (r1[1] - r0[1])), c = spot(x + Math.sin(tilt) * off, y - Math.cos(tilt) * off, n, tilt, LEAN2); c.scale.setScalar(0.92);
    const [W, H] = driver ? [0.040, 0.039] : [0.044, 0.0195], bz = (dx, r) => [W - dx, H - dx, r], fr = roundedRectShape(...bz(0, 0.0080)); fr.holes.push(roundedRectShape(...bz(0.0032, 0.0064), { path: true })); const fm = slab(fr, 0.005, 0.0006, PM.strip(), 2); fm.position.z = 0.0022; fm.name = 'clusterFrame'; c.add(fm);
    const bk = slab(roundedRectShape(...bz(0.0022, 0.0070)), 0.004, 0.0004, PM.pocket(), 1); bk.position.z = 0.0010; bk.name = 'clusterBack'; c.add(bk);
    const key2 = (x, y, w, h, l, lw, lh) => { const b = slab(roundedRectShape(w, h, 0.0022), 0.0045, 0.0009, PM.piano(), 2); b.position.set(x, y, 0.0024); b.name = 'clusterButton'; c.add(b); const m = mark(l, lw, lh, c, x, y, 0.00285); m.rotation.z = Math.PI / 2; return b; };
    if (driver) { for (let k = 0; k < 3; k++) key2(0.0110 - k * 0.0110, 0.0080, 0.0102, 0.0152, icon.seat(k + 1), 0.0088, 0.0066); d.lockKeys = { unlock: key2(0.0083, -0.0080, 0.0156, 0.0152, icon.lock(true), 0.0092, 0.0092), lock: key2(-0.0083, -0.0080, 0.0156, 0.0152, icon.lock(false), 0.0092, 0.0092) }; }
    else d.lockKeys = { unlock: key2(0.0095, 0, 0.0178, 0.0120, icon.lock(true), 0.0084, 0.0084), lock: key2(-0.0095, 0, 0.0178, 0.0120, icon.lock(false), 0.0084, 0.0084) };
  }
  // maker's mark on the grille strip: 12 mm square, letters 10 mm tall (7875, 5491)
  { const m = printOn(K.strip, icon.bo(), { at: S.bo, w: 0.0122, h: 0.0122, rt: [flip ? 1 : -1, 0] }); m.name = 'grilleMark'; m.receiveShadow = true; g.add(m); }
  return g;
}
