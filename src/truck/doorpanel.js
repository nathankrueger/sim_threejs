// Inner door panels, one moulded assembly per door. Outlines and heights are MEASURED: photos 5488, 5490, 5491, 7874 and 7875 were solved
// together (camera poses and panel points at once; scale from the window line in dims.beltAt): 31 points seen in two or more photos, mostly
// within 5 mm of each other, and 36 seen in one photo only, placed with an assumed depth.
//  - black soft upper: a rolled sill along the window line, a stitched seam that turns down at the rear, the release lever in its recess;
//  - gloss wood ahead of it in a bright frame; the satin bridge: its bar runs forward from the armrest, bends and climbs in front of the
//    wood to the mirror sail; switches on its deck, a finger cup behind the bar between the switches and the armrest;
//  - padded tan armrest, black pocket under the bridge, tan lower panel whose lip steps down over the forward field with the B&O grille;
//    the map pocket below, its front bar growing out from behind the field's lower corner (5491);
//  - black sail inside the mirror mount, its lower edge kinked over the tan panel's top edge (5491, 7874).
// Every part runs out to the panel's edge or dips under its neighbour; pockets are closed tubs; the painted inner shell lies behind it all.
// Estimated, not in any photo: pocket depths, everything under the map pocket's wall (it draws back at once below its rim, or it would cut through the scuff plate on the sill), the front half of the rear doors (they repeat the front's design).
// Panel coordinates: x forward from the hinge, y world height, n inboard of the door's inner shell.
import * as THREE from 'three';
import { mergeGeometries } from '../core/geomfast.js';
import { D, GHO, beltAt, ghZ, offPath, skinY } from './dims.js';
import { TM } from './mats.js';
import { mat } from '../core/materials.js';
import { roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { label, labelMesh } from './dash.js';
import { ss, lerp, edge, sdf, fillet, dense, relief, loft, cap, bead } from './sculpt.js';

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

const YT = 1.266, YB = 1.250, YL = 1.192;                       // armrest top, bridge rim, hidden lower end of the black upper
const LEAN = 0.17, LEAN2 = 0.32;                                  // the switch deck rises toward the wood; its climbing part turns further to the cabin
const SPEC = {
  front: {
    xr: -1.083, xf: -0.070, arm: [-1.042, -0.640], recess: [-0.594, -0.509], seamR: -1.020, seam: [0.034, 0.043],
    // bridge: rim line and outer line in stages (straight, bend, climb, top), each stage sampled with its own number of steps
    rim: [[-0.648, YB], [-0.290, YB], [-0.2535, 1.3478]], rimR: [0, 0.040, 0], out: [[-0.648, 1.169], [-0.334, 1.169], [-0.2090, 1.296], [-0.2075, 1.3540], [-0.2535, 1.3540]], outR: [0, 0.030, 0.05, 0.024, 0],
    deck: [-0.500, -0.3185], cup: -0.632,
    pocket: [[-0.650, 1.165], [-0.577, 1.081], [-0.353, 1.082], [-0.3165, 1.170]], pocketR: [0.012, 0.034, 0.008, 0.01],
    step: [[-0.353, 1.082], [-0.420, 0.974]], field: [[-0.366, 0.930], [-0.140, 0.926]],
    front: [[-0.096, 0.944], [-0.0735, 1.141], [-0.0675, 1.262], [-0.065, 1.2905]], mapR: [[-0.612, 0.833], [-0.664, 0.974]],
    wood: { rt: -0.435, rb: -0.485, ft: -0.262, fb: -0.302 }, cluster: 1.303,
    grille: [[-0.270, 1.162], [-0.118, 1.142], [-0.130, 0.975], [-0.306, 0.984], [-0.340, 1.038]], strip: [[-0.284, 1.129], [-0.121, 1.113]], bo: [-0.254, 1.1435],
  },
  rear: {
    xr: -0.984, xf: -0.074, arm: [-0.950, -0.694], recess: [-0.652, -0.567], seamR: -0.924, seam: [0.052, 0.052],
    rim: [[-0.702, YB], [-0.236, YB]], rimR: 0, out: [[-0.702, 1.169], [-0.236, 1.169]], outR: 0,
    deck: [-0.557, -0.262], cup: -0.688,
    pocket: [[-0.766, 1.165], [-0.735, 1.062], [-0.318, 1.064], [-0.286, 1.170]], pocketR: [0.012, 0.03, 0.008, 0.01],
    step: [[-0.318, 1.064], [-0.385, 0.968]], field: [[-0.334, 0.930], [-0.130, 0.926]],
    front: [[-0.092, 0.944], [-0.0785, 1.141], [-0.0755, 1.200]], mapR: [[-0.560, 0.833], [-0.612, 0.968]],
    grille: [[-0.232, 1.150], [-0.120, 1.136], [-0.128, 0.975], [-0.262, 0.982], [-0.288, 1.030]], strip: [[-0.246, 1.119], [-0.122, 1.106]], bo: [-0.216, 1.133],
  },
};

/** All geometry for one kind of door (shared by left and right). */
const kit = (kind, x1) => once('kit_' + kind, () => buildKit(kind, SPEC[kind], x1));
const at = (P, x) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); } return P[P.length - 1][1]; };   // y of a path at x
/** distance to an open path */
const near = (P) => (x, y) => { let m = 1e9; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], dx = P[i][0] - ax, dy = P[i][1] - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); m = Math.min(m, (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2); } return Math.sqrt(m); };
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
  const lower = [0.014, 0.030, 0.052, 0.08, 0.115, 0.16, 0.21, 0.26, 0.31, 0.36, 0.405, 0.445, 0.485, 0.52, 0.555, 0.59, 0.625, 0.66, 0.70, 0.75, 0.81, 0.88, 0.95, 1];
  const colU = (x, wood = false) => {
    const b = belt(x), g = gn(x), k = RS(x), f = wood ? nField : nU, c = [];
    for (const [q, n] of roll) c.push([x, b - (q > 0 && n > 0 ? q * k : q), g + n * (0.0874 + sill(x) - g) / 0.0874]);   // from the glass over a 4 to 5 cm sill to the panel's face
    const y0 = b - SEAM(x) + 0.003;
    for (const t of [0, 0.0015, 0.003, 0.0045]) c.push([x, y0 - t, f(x, y0 - t)]);
    for (const t of lower) { const y = lerp(y0 - 0.0045, YL, t); c.push([x, y, f(x, y)]); }
    if (wood) { const s = 0.42 * ss(S.wood.rt + 0.01, -0.32, x); for (const p of c) if (p[2] > g) p[2] -= (p[2] - g) * s; }   // the wood lies flatter than the leather roll beside it (5490)
    const e = c[c.length - 1]; c.push([x, YL - 0.004, e[2] - 0.0015], [x, YL - 0.0065, e[2] - 0.006], [x, YL - 0.007, 0.012]);
    return c;
  };
  const back = (y, x) => Math.max(-0.004, base - skin(y, x) + 0.024);     // where the trim's edges end: just inside the outer skin, which leans in
  const shrink = (c, d, r) => { const e = edge(d, r); return c.map(([x, y, n], j) => [x, j < 14 ? y - Math.max(0, e - 0.004) * 0.6 : y, Math.max(back(y, x), n - e)]); };
  const woodX = (y) => lerp(S.wood.rt, S.wood.rb, Math.min(1, Math.max(0, (1.361 - y) / 0.096))), woodF = (y) => lerp(S.wood.ft, S.wood.fb, Math.min(1.1, Math.max(0, (1.357 - y) / 0.092)));   // rear edge, front edge
  {
    const xs = []; for (const d of [0, 0.0006, 0.002, 0.0045, 0.008, 0.012, 0.017, 0.022]) xs.push(xr + d);
    for (let x = xr + 0.03; x < xe - 0.001;) { xs.push(x); const fine = (x > xSeam - 0.012 && x < xSeam + rs + 0.004) || Math.abs(x - S.recess[0]) < 0.012 || Math.abs(x - S.recess[1]) < 0.012; x += fine ? 0.0035 : 0.019; }
    if (!front) for (const d of [0.017, 0.012, 0.008, 0.0045, 0.002, 0.0006, 0]) xs.push(xf - d); else xs.push(xe);
    const R = 0.022, W0 = front ? S.wood.rb - 0.018 : 0, rows = [colU(xr).map(([x, y]) => [x, y, back(y, x)])];
    for (const x of xs) { let c = colU(x); const d = Math.min(x - xr, front ? 1 : xf - x); if (d < R) c = shrink(c, d, R); if (front && x > W0) { const t = (x - W0) / (S.wood.rt - W0); c = c.map((p, j) => colU(lerp(W0, woodX(p[1]) - 0.0004, t))[j]); } rows.push(c); }
    if (!front) rows.push(colU(xf).map(([x, y]) => [x, y, back(y, x)]));
    add(loft(rows, { flip: true }), PM.upper(), 'doorUpperTrim', true);
    stitch(seamPts, 0.0040, nU, PM.thread(), 'doorSeamStitch');
  }
  if (front) {
    const rows = [], n = 14;
    for (let i = 0; i <= n; i++) { const t = i / n, probe = colU(lerp(S.wood.rt, S.wood.ft, t), true); rows.push(probe.map((p, j) => { const q = colU(lerp(woodX(p[1]), woodF(p[1]) + 0.004, t), true)[j]; return [q[0], q[1], q[2] - (j > 3 ? 0.0010 : 0)]; })); }
    add(loft(rows, { flip: true }), PM.wood(), 'doorWoodPanel');
    { const p = []; for (let i = 0; i <= 12; i++) { const x = lerp(-0.47, -0.200, i / 12); p.push([x, belt(x) + 0.002, gn(x) + 0.0055]); } add(bead(p, 0.0058), PM.pocket(), 'glassWipe'); }
    // bright frame along the wood's front and lower edge (5490, 5491)
    const p = []; for (const y of [1.3555, 1.345, 1.33, 1.31, 1.29, 1.2735]) p.push([woodF(y) + 0.0008, y]); for (let i = 0; i <= 10; i++) p.push([lerp(-0.3055, -0.482, i / 10), lerp(1.2652, 1.2630, i / 10)]);
    add(bead(p.map(([x, y]) => [x, y, colAt(x, y)]), 0.0015, { per: 3 }), TM.chrome(), 'woodChromeEdge');
    // lock knob at the rear of the sill (5488)
    const kx = xr + 0.090, ky = belt(kx) + 0.009;
    const lk = new THREE.LatheGeometry([[0.0085, 0], [0.0085, 0.002], [0.0045, 0.0032], [0.0042, 0.010], [0.0055, 0.0135], [0.0052, 0.0162], [0, 0.0168]].map(([a, b]) => new THREE.Vector2(a, b)), 20); lk.translate(kx, ky, -(gn(kx) + 0.018)); add(lk, PM.upper(), 'lockKnob');
  }
  function colAt(x, y) { const c = colU(x, true); for (let i = 5; i < c.length; i++) if (c[i][1] <= y && c[i - 1][1] > y) return lerp(c[i - 1][2], c[i][2], (c[i - 1][1] - y) / (c[i - 1][1] - c[i][1])) + 0.0004; return c[4][2]; }   // the wood's n at (x, y)
  // release lever: a flat paddle in its recess with a finger gap above it (7875)
  {
    const [a, b] = S.recess, c = (a + b) / 2, sh = roundedRectShape(b - a - 0.014, 0.034, 0.007, { cx: 0, cy: 0 });
    const g = slab(sh, 0.014, 0.0035, null, 3).geometry; g.rotateY(Math.PI); g.rotateX(0.14); g.translate(c, 1.2345, -0.0475); add(g, PM.lever(), 'releaseLever');
  }

  // ------------------------------------------------------------ padded armrest
  const [ar, af] = S.arm;
  const sec = [[-0.014, 0.056, 0], [-0.0055, 0.070, 0], [0, 0.082, 0], [0.0022, 0.096, 0], [0.0022, 0.108, 0], [0, 0.1190, 0], [-0.0045, 0.1285, 0], [-0.0115, 0.1365, 0], [-0.020, 0.1415, 0], [-0.029, 0.1440, 0], [-0.0342, 0.1448, 0], [-0.0364, 0.1440, 0], [-0.0378, 0.1427, 0], [-0.0392, 0.1440, 0], [-0.0416, 0.1449, 0],
    [-0.052, 0.1456, 1], [-0.064, 0.1454, 1], [-0.076, 0.1440, 1], [-0.087, 0.1415, 1], [-0.0955, 0.1380, 1], [-0.1020, 0.1335, 1], [-0.1065, 0.1270, 1], [-0.1085, 0.1190, 1], [-0.1080, 0.1080, 1], [-0.1050, 0.0950, 1]];
  const low = (x) => lerp(0.40, 1, Math.min(1, Math.max(0, (x - ar - 0.004) / 0.100)));    // the underside climbs diagonally at the rear, with a corner at its foot (5488, 7874)
  const armCol = (x) => {
    const dr = x - ar, df = af - x, eR = edge(dr, 0.020), eT = edge(df, 0.012), eF = edge(df, 0.005), L = low(x);
    return sec.map(([y, n, k]) => { const Y = k ? -0.0416 + (y + 0.0416) * L : y, t = ss(-0.042, 0.002, y); return [x + 0.013 * t * ss(0.115, 0.085, n) * ss(af - 0.05, af, x), YT + Y - t * eT * 1.05 - t * eR * 0.5, Math.max(0.045, n - eR - eF - (front ? 0 : 0.012 * ss(0.085, 0.130, n)))]; });   // the rear doors' pad is 12 mm flatter: it has to clear the bench
  };
  {
    const xs = [0, 0.0005, 0.002, 0.0045, 0.008, 0.0125, 0.018, 0.024].map((d) => ar + d), m = front ? 26 : 16; for (let i = 1; i < m; i++) xs.push(lerp(ar + 0.024, af - 0.016, i / m)); for (const d of [0.016, 0.012, 0.008, 0.005, 0.0025, 0.0008, 0]) xs.push(af - d);
    const rows = xs.map(armCol); add(loft(rows, { flip: true }), PM.arm(), 'armrestPad', true);
    add(cap(rows[0], [-1, 0, 0]), PM.arm(), 'armrestEndR'); add(cap(rows[rows.length - 1], [1, 0, 0]), PM.arm(), 'armrestEndF');
    stitch([[ar + 0.016, YT - 0.0378], [af - 0.004, YT - 0.0378]], 0.0034, () => (front ? 0.1446 : 0.1326), PM.threadTan(), 'armrestStitch');
  }

  // ------------------------------------------------------------- grip bridge
  // Cross-sections between the outer line and the rim: face, rolled rim, then the deck (sunk for the switch plate, deep for the finger cup).
  const rim = track(dense(fillet(S.rim, S.rimR, 10, false), 0.003)), outL = track(dense(fillet(S.out, S.outR, 10, false), 0.003)), ST = [], N1 = [];                // N1: first section of the rim's turn at the top
  {
    const [dk0, dk1] = S.deck, U0 = S.rim[0][0], O0 = S.out[0][0], cut = [U0, U0 + 0.004, S.cup - 0.006, S.cup, S.cup + 0.008, S.cup + 0.02, S.cup + 0.035, S.cup + 0.055, S.cup + 0.08, dk0 - 0.020]; for (let d = -0.0175; d <= 0.004; d += 0.0025) cut.push(dk0 + d);
    const x9 = front ? dk1 : S.rim[1][0]; for (let i = 1; i < 14; i++) cut.push(lerp(dk0 + 0.004, x9 - 0.03, i / 14)); if (front) cut.push(dk1 - 0.012, dk1 - 0.0006, dk1 + 0.0006); else for (const d of [0.03, 0.027, 0.022, 0.017, 0.012, 0.008, 0.005, 0.0025, 0.0008, 0]) cut.push(x9 - d);
    for (const x of cut) ST.push([rim.at(x - U0), outL.at(x - O0)]);
    if (front) {                                                 // climb beside climb, then the rim's small turn beside the outer line's corner and top edge
      const ua = dk1 + 0.0006 - U0, oa = dk1 + 0.0006 - O0, ub = rim.T - 0.0200, ob = outL.T - 0.074, uz = 0.0002;
      for (let i = 1; i <= 30; i++) ST.push([rim.at(lerp(ua, ub, i / 30)), outL.at(lerp(oa, ob, i / 30))]); N1.push(ST.length); for (let i = 1; i <= 26; i++) ST.push([rim.at(lerp(ub, rim.T - uz, i / 26)), outL.at(lerp(ob, outL.T, i / 26))]);
    }
  }
  const NP = ST.length, faceN = (x, y) => (front ? -0.017 * ss(-0.62, -0.26, x) - 0.006 * ss(1.27, 1.34, y) : -0.013);
  const cupAt = (x, n) => { const r = 0.012 * (1 - Math.min(1, Math.abs((n - 0.090) / 0.032)) ** 2.2), e = S.deck[0]; return ss(S.cup - 0.004, S.cup + 0.050, x) * ss(e - 0.002 - r, e - 0.0125 - r, x); };   // the switch pod's round end, a ramp up to the armrest (5490, 7875)
  const deckY = (n, x) => Math.tan(front ? lerp(LEAN, lerp(LEAN2, 0.19, ss(-0.272, -0.256, x)), ss(S.deck[1] + 0.004, -0.275, x)) : LEAN) * Math.max(0, 0.1245 - Math.max(front ? 0.060 : 0, n));   // how far the deck has risen toward the wood
  const gCol = (i) => {
    const [a, b] = ST[i], w = Math.hypot(a[0] - b[0], a[1] - b[1]), d = [(a[0] - b[0]) / w, (a[1] - b[1]) / w], endD = front ? 1 : S.rim[1][0] - a[0], e = edge(endD, 0.028), k = (1 - Math.exp(-w * 26)) / 0.876, flat = a[0] < S.deck[1], dn = faceN(...a), inCup = a[0] < S.deck[0] + 0.001, top = front ? Math.max(0, i - (NP - 9)) : 0;   // `top`: the last sections share one deck edge that rises to the bridge's top band
    const nk = (0.1236 + dn * 0.8 - 0.034) / (0.1232 - 0.034), lift = (n, m) => { const c = inCup ? cupAt(a[0], m) : 0, sink = flat ? 0.0135 : 0.0035; return (deckY(m, a[0]) - lerp(sink, 0.047, c) * ss(0.1262, 0.1235, n)) * (0.4 + 0.6 * k); };
    const lo = [[0.024, 0.030], [0.004, 0.036], [0, 0.046], [0, 0.112], [0.0010, 0.1215], [0.0036, 0.1285], [0.0085, 0.1322], [0.0170, 0.1342]], hi = [[0.0135, 0.1372], [0.0070, 0.1358], [0.0028, 0.1330], [0.0007, 0.1300], [0, 0.1272], [0.0004, 0.1258]];
    const P = [...lo.map(([p, n]) => [p * k, n > 0.1 ? n + dn : n]), ...[[0.4, 0.1362], [0.7, 0.1370]].map(([t, n]) => [lerp(0.0170 * k, w - 0.0135 * k, t), n + dn * lerp(1, 0.8, t)]), ...hi.map(([p, n]) => [w - p * k, n + dn * 0.8])]; for (const n of [0.1232, 0.1190, 0.1110, 0.1010, 0.0910, 0.0810, 0.0710, 0.0600, 0.0470, 0.0340]) { const m = 0.034 + (n - 0.034) * nk; P.push([w + lift(n, m), m, 1]); }
    const D0 = top ? gCol(NP - 9) : null;
    return P.map(([p, n, q], j) => { if (q && D0) { const u = Math.min(1, top / 5); return [D0[j][0], lerp(D0[j][1], 1.3535, u), D0[j][2]]; } const g = front ? 0 : e; return [b[0] + d[0] * p, b[1] + d[1] * p, q ? Math.min(n, Math.max(0.05, 0.13 - g)) : j > 2 ? Math.max(0.05, n - g) : n]; });
  };
  {
    const rows = []; for (let i = 0; i < NP; i++) rows.push(gCol(i));
    add(loft(rows), PM.satin(), 'gripBridge', true); add(cap(rows[NP - 1], front ? [0, 1, 0] : [1, 0, 0]), PM.satin(), 'bridgeEnd'); add(cap(rows[0], [-1, 0, 0]), PM.satin(), 'bridgeEnd');
    const line = []; for (let i = 1; i < NP - (front ? 1 : 8); i += 1) { const [a, b] = ST[i], w = Math.hypot(a[0] - b[0], a[1] - b[1]), q = rows[i][13]; if (line.length && Math.hypot(q[0] - line[line.length - 1][0], q[1] - line[line.length - 1][1]) < 0.004) continue; line.push([q[0] + ((a[0] - b[0]) / w) * 0.0001, q[1] + ((a[1] - b[1]) / w) * 0.0001, q[2]]); }
    if (front) { const q = line[line.length - 1], x = S.wood.ft + 0.001, y = 1.3525; for (const [t, u] of [[0.25, 0.7], [0.6, 0.95], [1, 1]]) line.push([lerp(q[0], x, t), lerp(q[1], y, u), lerp(q[2], colAt(x, 1.345) + 0.003, t)]); }   // turns in along the top to the wood's corner
    add(bead(line, 0.0013, { per: 1.2 }), PM.strip(), 'bridgeRimLine');
  }
  K.plate = { xa: S.deck[0], xb: S.deck[1], edge: (x) => 0.1222 + faceN(x, YB) * 0.8 };

  // --------------------------------------------------- lower tan panel (main)
  const [pr, pb, tip, pt] = S.pocket, [, cr] = S.step, [f0, f1] = S.field, [m0, m1] = S.mapR, F0 = S.front[0], YW = m0[1], YBOT = 0.660;
  const stepX = (y) => lerp(tip[0], cr[0], (tip[1] - y) / (tip[1] - cr[1]));
  const nA = (x, y) => lerp(0.0250, nW(x, y), ss(0.790, 0.834, y)), nW = (x, y) => 0.0880 + 0.021 * ss(0.94, 1.20, y) - 0.022 * ss(0.90, 0.64, y) - 0.012 * ss(-0.45, -0.12, x) - 0.036 * ss(0.845, 0.930, y) * ss(-0.24, -0.14, x)
    + 0.007 * Math.exp(-(((y - tip[1]) / 0.022) ** 2)) * ss(pb[0] - 0.02, pb[0] + 0.05, x) * ss(cr[0] + 0.10, cr[0] + 0.05, x);
  const rA = 0.0080, A = fillet([[ar - 0.002, 1.196], [ar - 0.002, YBOT], [front ? -0.400 : -0.36, YBOT], [front ? -0.230 : -0.22, 0.702], [f1[0] + 0.030, 0.770], [f1[0] + 0.046, 0.842], [f1[0] + 0.036, 0.936], [f1[0] + 0.0035, 0.936], [f1[0] + 0.008, YW], m0, m1, cr, tip, pb, pr, [pr[0], 1.196]],
    [0.004, 0.014, 0.10, 0.06, 0.035, 0.030, 0.004, 0.004, 0.018, 0.024, 0.018, 0.004, 0.0085, S.pocketR[1], 0.012, 0.004], 7);
  const toPocket = (x, y) => (y > YW - 0.02 && y < cr[1] + 0.004 && x > m1[0] - 0.02 && x < f1[0] + 0.012) || (y > tip[1] - 0.012 && x > pr[0] - 0.004);   // edges that open into a pocket: a 1 cm ledge, then the black liner
  add(relief(A, [], nA, { roll: rA, skirt: (x, y) => (y < tip[1] + 0.001 && y > cr[1] - 0.001 && Math.abs(x - stepX(y)) < 0.0015 ? 0.058 : toPocket(x, y) ? nA(x, y) - rA - 0.012 : 0), cell: 0.022 }), PM.tan(), 'doorPanelMain');
  // recessed flange behind the panel's rear edge (5488)
  add(relief(fillet([[xr + 0.0016, YBOT + 0.0012], [ar + 0.03, YBOT + 0.0012], [ar + 0.03, YL + 0.006], [xr + 0.0016, YL + 0.006]], [0.022, 0.013, 0.013, 0.004], 6), [], (x, y) => Math.max(0.0140, nA(ar, y) - 0.022 - 0.017 * ss(1.06, 1.19, y)), { roll: 0.012, skirt: 0, cell: 0.03, k: 2, step: 0.04 }), PM.tan(), 'doorPanelFlange');

  // ------------------------------------------- forward tan field with the grille
  const GR = front ? [0.011, 0.008, 0.011, 0.013, 0.013] : [0.010, 0.008, 0.010, 0.011, 0.011], gr0 = fillet(S.grille, GR, 5), gsd = sdf([gr0]);
  const wrap = front ? dense(fillet(S.out.slice(1), S.outR.slice(1), 8, false), 0.004) : [[-0.24, YL + 0.03], [xf, YL + 0.03]], dWrap = near(wrap);
  const sailB = front ? [[-0.0650, 1.2905], [-0.1400, 1.3020], [-0.2050, 1.3435], [-0.2480, 1.3570]] : null, dSail = front ? near(sailB) : null;   // the sail's lower edge: level at the front, a kink, up to the wood's corner
  const soft = (v) => v * v * (3 - 2 * v), nB = (x, y) => {
    const t = Math.min(1, Math.max(0, (S.front[1][0] - x) / 0.29)), under = y < tip[1] + 0.004 ? ss(0.004, 0.016, stepX(y) - x) : 0;
    return 0.043 + (front ? 0.045 : 0.040) * t - 0.015 * ss(1.06, 0.95, y) * t - 0.011 * under + (front ? 0.0075 * soft(Math.min(1, Math.hypot(ss(0.062, 0.006, dWrap(x, y)), 0.7 * ss(0.060, 0.004, dSail(x, y))))) : -0.020 * t * ss(1.140, 1.184, y));
  };
  const inn = (i, d) => { const p = wrap[i], a = wrap[Math.max(0, i - 1)], b = wrap[Math.min(wrap.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d]; };   // wrap line moved under the bridge
  {
    const q = 0.022, crU = [cr[0] - q, cr[1] - 0.002], under = front ? wrap.map((_, i) => inn(i, 0.011)).filter((p, i) => i % 4 === 0 && p[1] > 1.19 && p[1] < 1.334) : [[-0.262, 1.206]];
    const top = front ? [...sailB.slice(0, 3).map(([x, y]) => [x, y - 0.0012]), [-0.2200, 1.3480]] : [[xf, 1.206]], body = [pt, [tip[0] - 0.0045, tip[1] - 0.011], [stepX(tip[1] - 0.036) + 0.0010, tip[1] - 0.036], [stepX(tip[1] - 0.046) - q, tip[1] - 0.046], crU, [cr[0] + 0.002, cr[1] - 0.0015], f0, f1, F0, S.front[1], ...(front ? [S.front[2]] : []), ...top, ...under.slice().reverse()];
    const rad = [0.006, 0.004, 0.002, 0.004, 0.002, 0.012, 0.03, 0.004, 0.013, 0.12, ...(front ? [0.05, 0.007, 0.03, 0.02, 0.004] : [0.012]), ...under.map(() => 0)], B = fillet(body, rad, 6), hole = fillet(growPoly(S.grille, 0.0024), GR.map((r) => r + 0.002), 5);
    const open = (x, y) => (x < pt[0] + 0.004 && y > tip[1] - 0.012 && y < 1.18) || (y < cr[1] + 0.003 && y < 0.976 && x > cr[0] - 0.004 && x < f1[0] + 0.006);
    add(relief(B, [hole], nB, { roll: 0.0072, skirt: (x, y) => (open(x, y) || (y < tip[1] && y > cr[1] - 0.004 && x < stepX(y) + 0.004) ? nB(x, y) - 0.0192 : Math.max(0, base - skin(y, x) + 0.012)), holeSkirt: (x, y) => nB(x, y) - 0.016, cell: 0.020, fine: front ? (x, y) => dWrap(x, y) < 0.07 || dSail(x, y) < 0.065 : null }), PM.tan(), 'doorPanelFront');
    // grille: slightly domed, seated in its recess; satin strip with the maker's mark along the top
    const dome = (x, y) => nB(x, y) - 0.0048 + 0.0040 * ss(0, 0.05, gsd(x, y)), [s0, s1] = S.strip, side = (d) => (p) => (p[1] - lerp(s0[1], s1[1], (p[0] - s0[0]) / (s1[0] - s0[0]))) * d - 0.0005;
    add(relief(clip(gr0, side(-1)), [], dome, { roll: 0.0012, skirt: 0.02, cell: 0.024 }), PM.grille(), 'speakerGrille'); add(relief(clip(gr0, side(1)), [], (x, y) => dome(x, y) + 0.0005, { roll: 0.0012, skirt: 0.02, cell: 0.024 }), PM.strip(), 'speakerStrip');
    K.bo = { x: S.bo[0], y: S.bo[1], n: dome(S.bo[0], S.bo[1]) + 0.0011 };
  }

  // ------------------------------------------------------------------ pockets
  // a closed tub: its rim follows the opening just behind the tan edges, walls go back to a rounded floor
  const tub = (O, rimN, floorN, r, name) => {
    const P = dense(O, 0.014, true), n = P.length, sd = sdf([P]), N = P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; return sd(p[0] + u[0] * 0.002, p[1] + u[1] * 0.002) > 0 ? u : [-u[0], -u[1]]; });
    const rows = []; for (let i = 0; i <= n; i++) { const p = P[i % n], u = N[i % n], z = floorN(p[0], p[1]), c = [[...p, rimN(p[0], p[1])], [...p, lerp(rimN(p[0], p[1]), z + r, 0.5)], [...p, z + r]]; for (const a of [0.25, 0.5, 0.75, 1]) { const w = (a * Math.PI) / 2; c.push([p[0] + u[0] * r * (1 - Math.cos(w)), p[1] + u[1] * r * (1 - Math.cos(w)), z + r * (1 - Math.sin(w))]); } rows.push(c); }
    add(loft(rows), PM.pocket(), name); add(relief(O, [], (x, y) => floorN(x, y) - 0.0002, { roll: r * 0.9, skirt: null, cell: 0.05 }), PM.pocket(), name);
  };
  const G = 0.0025;
  tub(fillet([[pr[0] - 0.004, 1.1785], [pr[0] - G, pr[1]], [pb[0] - G, pb[1] - G], [pb[0] + 0.018, 1.030], [tip[0] - 0.040, 1.030], [tip[0] + G, tip[1] - 0.002], [pt[0] + G + 0.001, pt[1]], [pt[0] + 0.006, 1.1785]], [0.004, 0.01, 0.03, 0.02, 0.02, 0.004, 0.01, 0.004], 5),
    (x, y) => (y > 1.172 ? lerp(0.098, 0.066, ss(-0.030, -0.012, x - pt[0])) : y < tip[1] - 0.004 ? Math.min(nA(x, 1.075) - 0.016, x > tip[0] - 0.055 ? 0.070 : 1) : x > (tip[0] + pb[0]) / 2 ? nB(x, y) - 0.012 : nA(x, y) - 0.013), (x, y) => 0.020 + 0.006 * ss(1.09, 1.03, y), 0.012, 'pocketTub');
  tub(fillet([[m1[0] - G, m1[1] + G], [cr[0] - 0.002, cr[1] + G], [f0[0], f0[1] + G], [f1[0] + G, f1[1] + G], [f1[0] + 0.0105, YW], [f1[0] + 0.004, 0.796], [f1[0] - 0.085, 0.742], [f1[0] - 0.22, 0.704], [m0[0] + 0.01, 0.704], [m0[0] - G, YW]], [0.018, 0.012, 0.03, 0.006, 0.01, 0.03, 0.05, 0.03, 0.02, 0.012], 5),
    (x, y) => (y < YW - 0.004 && x < f1[0] ? Math.min(nA(x, YW) - 0.020, nA(x, y) - 0.009) : y > 0.918 && x > cr[0] + 0.002 ? nB(x, y) - 0.0125 : nA(x, y) - 0.0135), (x, y) => 0.010 + 0.010 * ss(0.95, 0.84, y) - 0.017 * ss(0.84, 0.80, y), 0.012, 'mapPocketTub');

  // ------------------------------------------------- sail inside the mirror mount
  if (front) {
    // rear edge at the glass run, upper edge along the window frame, lower edge over the tan panel; its face leans with the window
    const fr = offPath(GHO.front.mould, -0.0085).map(([x, y]) => [x - x1, y]), xT = -0.262, yT = at(fr, xT) + 0.006, rearX = (y) => lerp(-0.247, xT, (y - 1.353) / (yT - 1.353)), O = fillet([...sailB.map(([x, y]) => [x, y + 0.0008]), [xT, yT], [-0.236, yT - 0.012], [-0.186, 1.570], [-0.137, 1.504], [-0.097, 1.426], [-0.073, 1.352]], [0.003, 0.03, 0.02, 0.003, 0.010, 0.012, 0.10, 0.10, 0.10, 0.10], 6);
    const nS = (x, y) => glass(y) + 0.0375 - 0.011 * (1 - Math.min(1, Math.max(0, (x - rearX(y)) / 0.021))) - 0.004 * ss(1.32, 1.29, y);   // a flat facet along the rear edge (5491)
    add(relief(O, [], nS, { roll: 0.0045, skirt: (x, y) => glass(y) + 0.004, cell: 0.022, fine: (x, y) => Math.abs(x - rearX(y) - 0.021) < 0.012 }), PM.upper(), 'sailTrim', true);
    // rubber glass run beside it: two lips and a groove; and a black back, seen through the glass from outside
    const run = [[0.012, 0.0045], [0.012, 0.0215], [0.0005, 0.0215], [-0.0035, 0.0185], [-0.0040, 0.0125], [-0.0085, 0.0110], [-0.0130, 0.0165], [-0.0180, 0.0165], [-0.0205, 0.0125], [-0.0205, 0.0045]], rows = []; for (let i = 0; i <= 14; i++) { const y = lerp(1.350, yT + 0.014, i / 14), X = rearX(y); rows.push(run.map(([d, z]) => [X + d, y, glass(y) + z])); }
    add(loft(rows), PM.pocket(), 'glassRun');
    const bk = [[rearX(1.345) - 0.020, 1.345], [-0.150, 1.345], [-0.150, 1.48], [-0.2, 1.62], [xT - 0.020, yT + 0.014]]; add(cap(bk.map(([x, y]) => [x, y, glass(y) + 0.0044]), [0, 0, -1]), PM.pocket(), 'sailBack');
  }

  // door inner shell: painted steel with its rubber seal
  {
    const shellN = (y, x) => Math.max(0, base - skin(y, x) + 0.028), len = front ? 1.171 : 1.012, y0 = D.doorBotY + 0.016, pts = [[-len + 0.012, y0], [-0.012, y0]]; for (let i = 0; i <= 20; i++) { const x = lerp(-0.012, -len + 0.012, i / 20); pts.push([x, belt(x) - 0.024]); }
    add(relief(fillet(pts, 0.03, 5), [], (x, y) => shellN(y, x), { roll: 0.006, skirt: (x, y) => Math.max(-0.035, base - skin(y, x) + 0.012), cell: 0.05, k: 2, step: 0.04 }), TM.paint(), 'doorInnerShell');
    const q = 0.030, sp = fillet([[-len + q, y0 + q * 0.7], [-q, y0 + q * 0.7], [-q, belt(-q) - 0.03], [-len + q, belt(-len + q) - 0.03]], 0.05, 8, true); add(bead(dense(sp, 0.05, true).map(([x, y]) => [x, y, shellN(y, x) + 0.004]), 0.0075, { closed: true, seg: 6, per: 1.2 }), PM.pocket(), 'doorSeal');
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
  bo: () => label1('bo', 128, 64, (c) => { c.fillStyle = c.strokeStyle = '#1b1c1e'; c.font = '600 46px Arial'; c.fillText('B', 34, 34); c.fillText('O', 92, 36); c.font = '600 26px Arial'; c.fillText('&', 63, 38); }),
};

/** bright lip at a window switch's front edge and the small window on its top (1524), in one mesh: one drawing call per switch */
let _lip = null; const roundLip = () => (_lip ||= (() => {
  const lip = new THREE.CapsuleGeometry(0.0011, 0.0140, 3, 8).rotateX(Math.PI / 2).translate(0.0112, 0.0088, 0).toNonIndexed(), k = 0.0062 / 56, w = 0.00022, pos = [], P = [[12, 34], [12, 20], [24, 8], [44, 8], [44, 34], [12, 34], null, [12, 24], [44, 24]].map((p) => p && [(p[0] - 28) * k, (22 - p[1]) * k]);
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (!a || !b) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / l * w, y = (b[1] - a[1]) / l * w, q = [[a[0] - x + y, a[1] - y - x], [b[0] + x + y, b[1] + y - x], [b[0] + x - y, b[1] + y + x], [a[0] - x - y, a[1] - y + x]]; for (const m of [0, 1, 2, 0, 2, 3]) pos.push(...q[m], 0.0001); }
  const sign = new THREE.BufferGeometry(); sign.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sign.computeVertexNormals(); sign.rotateX(-Math.PI / 2 + 0.10).translate(-0.0020, 0.0061, 0); lip.deleteAttribute('uv'); return mergeGeometries([lip, sign]);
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
    const x2 = -0.4815, x1 = -0.4415, nA2 = 0.1035, nB2 = 0.0805, a = rocker(x1, nA2, 'windowSwitch_fl'), b = rocker(x1, nB2, 'windowSwitch_fr'), c = rocker(x2, nA2, 'windowSwitch_rl'), e = rocker(x2, nB2, 'windowSwitch_rr');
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
    const key2 = (x, y, w, h, l, lw, lh) => { const b = slab(roundedRectShape(w, h, 0.0022), 0.0045, 0.0009, PM.piano(), 2); b.position.set(x, y, 0.0024); b.name = 'clusterButton'; c.add(b); const m = mark(l, lw, lh, c, x, y, 0.00285); m.rotation.z = Math.PI / 2; };
    if (driver) { for (let k = 0; k < 3; k++) key2(0.0117 - k * 0.0117, 0.0088, 0.0106, 0.0168, icon.seat(k + 1), 0.0092, 0.0069); key2(0.0088, -0.0088, 0.0165, 0.0165, icon.lock(true), 0.0095, 0.0095); key2(-0.0088, -0.0088, 0.0165, 0.0165, icon.lock(false), 0.0095, 0.0095); }
    else { key2(0.0102, 0, 0.0195, 0.0158, icon.lock(true), 0.0092, 0.0092); key2(-0.0102, 0, 0.0195, 0.0158, icon.lock(false), 0.0092, 0.0092); }
  }
  // maker's mark on the grille strip
  { const m = labelMesh(icon.bo(), 0.027, 0.0135); m.position.set(K.bo.x, K.bo.y, -K.bo.n); m.rotation.y = Math.PI; if (flip) m.scale.x = -1; m.name = 'grilleMark'; g.add(m); }
  return g;
}
