// Inner door panels, modelled from photos 5488, 5490, 5491, 7874 and 7875:
//  - black soft upper with a rolled sill following the window line, a stitched seam that
//    turns down at the rear, and a scooped recess for the release lever;
//  - padded tan armrest, continuous with a charcoal grip bridge whose top carries the
//    switches and which sweeps up to the window line ahead of a dark wood panel;
//  - a deep black pocket under the bridge with a tan lip, a diagonal step down to the
//    forward tan field with the B&O grille, and a map pocket along the bottom.
// Front doors: every part is visible in the photos. Rear doors: 5488 shows the black upper with
// its seam, the tan armrest, the bridge ahead of it, the black pocket and the tan lip; the rest
// (grille, map pocket, front end) repeats the front door's design, shortened.
// Panel coordinates: x forward from the hinge, y world height, n inboard of the door's inner shell.
import * as THREE from 'three';
import { D, beltAt, ghZ, skinY } from './dims.js';
import { TM } from './mats.js';
import { mat } from '../core/materials.js';
import { roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { label, labelMesh } from './dash.js';
import { ss, lerp, edge, sdf, fillet, dense, resample, relief, loft, cap, bead, stitches } from './sculpt.js';

export const SHELL = 0.050;                                      // inner shell plane: this far inside the door skin
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const std = (k, o) => once(k, () => { const m = new THREE.MeshStandardMaterial(o); m.name = k; return m; });
export const PM = {
  tan: () => mat('dashTan'),
  arm: () => mat('leatherTan'),
  upper: () => std('doorUpper', { color: 0x222326, roughness: 0.74 }),
  satin: () => std('bridgeSatin', { color: 0x34363a, roughness: 0.42, metalness: 0.12 }),
  piano: () => std('dashPiano2', { color: 0x070708, roughness: 0.14, metalness: 0.2 }),
  pocket: () => std('pocketBlack', { color: 0x121213, roughness: 0.88, side: THREE.DoubleSide }),
  strip: () => std('grilleStrip', { color: 0x9a9da1, roughness: 0.34, metalness: 0.85 }),
  thread: () => std('doorThread', { color: 0x69604f, roughness: 0.85 }),
  wood: () => once('wood', () => new THREE.MeshPhysicalMaterial({ name: 'doorWood', map: woodTex(), roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.09 })),
  grille: () => once('grille', () => { const t = perfTex(); return new THREE.MeshStandardMaterial({ name: 'speakerPerf', map: t, roughness: 0.42, metalness: 0.45 }); }),
};
/** near-black open-pore wood under gloss: faint warm streaks running along the panel */
function woodTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#120e0c'; g.fillRect(0, 0, 512, 256);
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) { const y = R() * 256, a = 0.05 + R() * 0.12; g.strokeStyle = R() < 0.6 ? `rgba(58,40,31,${a * 0.8})` : `rgba(4,3,3,${a * 2})`; g.lineWidth = 0.6 + R() * 1.6; g.beginPath(); g.moveTo(-10, y); g.bezierCurveTo(150, y + (R() - 0.5) * 16, 350, y + (R() - 0.5) * 16, 522, y + (R() - 0.5) * 10); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1.6, 1.6); return t;
}
/** perforated metal, hexagonal 3 mm pitch: one tile = 4 × 2√3 pitches */
function perfTex() {
  const N = 4, P = 32, W = N * P, H = Math.round(N * P * Math.sqrt(3) / 2), c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.scale(128 / W, 128 / H);
  g.fillStyle = '#5b5d61'; g.fillRect(0, 0, W, H);
  for (let r = -1; r <= N; r++) for (let q = -1; q <= N; q++) { const x = (q + (r & 1 ? 0.5 : 0)) * P, y = (r + 0.5) * (H / N); g.fillStyle = '#87898d'; g.beginPath(); g.arc(x, y + 1.2, P * 0.375, 0, 7); g.fill(); g.fillStyle = '#060607'; g.beginPath(); g.arc(x, y, P * 0.345, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.repeat.set(1 / (2.5 * N * 0.003), 1 / (2.5 * N * 0.003 * Math.sqrt(3) / 2)); return t;   // uv = metres × 2.5
}

const YT = 1.215, YB = 1.180;                                    // armrest top, bridge top
const SPEC = {
  front: {
    xr: -1.150, xf: -0.102, arm: [-1.112, -0.735], recess: [-0.722, -0.640], seamR: -1.086,
    up: [[-0.790, YB], [-0.508, YB], [-0.4320, 1.3390]], lo: [[-0.790, 1.090], [-0.456, 1.090], [-0.404, 1.205], [-0.3990, 1.3390]], upR: 0.055, loR: [0, 0.035, 0.05, 0],
    pocket: { rt: [-0.735, 1.10], r: [-0.728, 1.074], rb: [-0.655, 0.995], tip: [-0.428, 0.995], ft: [-0.395, 1.115] },
    crease: [-0.520, 0.872], map: { rt: -0.672, rb: -0.600, xf: -0.136 },
    wood: { rt: -0.530, rb: -0.590 },
    grille: [[-0.325, 1.074], [-0.192, 1.066], [-0.139, 0.972], [-0.141, 0.872], [-0.385, 0.877], [-0.425, 0.936]], strip: 1.036, bo: [-0.292, 1.055],
  },
  rear: {
    xr: -0.984, xf: -0.074, arm: [-0.950, -0.585], recess: [-0.572, -0.490], seamR: -0.924,
    up: [[-0.640, YB], [-0.235, YB]], lo: [[-0.640, 1.090], [-0.235, 1.090]], upR: 0, loR: 0,
    pocket: { rt: [-0.585, 1.10], r: [-0.578, 1.074], rb: [-0.505, 0.995], tip: [-0.318, 0.995], ft: [-0.285, 1.115] },
    crease: [-0.410, 0.872], map: { rt: -0.560, rb: -0.488, xf: -0.108 },
    grille: [[-0.228, 1.074], [-0.146, 1.066], [-0.110, 0.972], [-0.112, 0.872], [-0.262, 0.877], [-0.290, 0.936]], strip: 1.036, bo: [-0.203, 1.055],
  },
};

/** All geometry for one kind of door (shared by left and right). */
const kit = (kind, x1) => once('kit_' + kind, () => buildKit(kind, SPEC[kind], x1));

function buildKit(kind, S, x1) {
  const front = kind === 'front', K = { S, parts: [] }, add = (geo, m, name, cast = false) => { K.parts.push([geo, m, name, cast]); return geo; };
  const base = D.cabHalfW - SHELL;                               // |z| of n = 0
  const belt = (x) => beltAt(x1 + x), gn = (x) => base - ghZ(belt(x)) + 0.0245;   // n of the window frame's inner face
  const { xr, xf } = S;
  const sill = (x) => Math.max(0, gn(x) + 0.045 - 0.0874);        // the body leans in above the armrest: the padded upper comes inboard with it

  // ------------------------------------------------------- black upper + wood
  const roll = [[0.010, -0.002, 1], [-0.004, -0.001, 1], [-0.0075, 0.006, 1], [-0.0092, 0.020, 0.6], [-0.0098, 0.034, 0], [-0.0090, 0.047, 0], [-0.0055, 0.059, 0], [0.001, 0.0685, 0], [0.010, 0.0755, 0], [0.022, 0.0812, 0], [0.036, 0.0850, 0], [0.048, 0.0870, 0], [0.0555, 0.0874, 0]];   // [below belt, n, share of the glass offset]
  const SEAM = 0.060, YL = 1.150;
  const lower = [0, 0.012, 0.028, 0.05, 0.08, 0.12, 0.17, 0.22, 0.27, 0.32, 0.37, 0.42, 0.47, 0.515, 0.555, 0.59, 0.625, 0.66, 0.695, 0.73, 0.765, 0.80, 0.85, 0.92, 1];
  const xSeam = S.seamR, rs = 0.036;
  const seamPts = (() => { const p = []; const y0 = YL; for (let i = 0; i <= 6; i++) p.push([xSeam, lerp(y0, belt(xSeam) - SEAM - rs, i / 6)]); for (let i = 1; i <= 8; i++) { const a = Math.PI - (i / 8) * (Math.PI / 2); p.push([xSeam + rs + rs * Math.cos(a), belt(xSeam + rs) - SEAM - rs + rs * Math.sin(a)]); } const x2 = front ? S.wood.rt - 0.02 : xf; for (let i = 1; i <= 40; i++) { const x = lerp(xSeam + rs, x2, i / 40); p.push([x, belt(x) - SEAM]); } return p; })();
  const seamD = (x, y) => {                                      // > 0 inside the seam (the softer, recessed field)
    const a = x - xSeam, b = belt(x) - SEAM - y;
    if (a < rs && b < rs) return rs - Math.hypot(rs - a, rs - b);
    return Math.min(a, b);
  };
  const nField = (x, y) => {                                     // gently hollow below the seam, coming back out toward the armrest
    const t = Math.min(1, Math.max(0, (belt(x) - SEAM - y) / (belt(x) - SEAM - YL)));
    return 0.0874 + sill(x) * ss(1.17, belt(x) - SEAM, y) - 0.0135 * Math.sin(Math.PI * Math.min(1, t * 0.92)) - 0.004 * t;
  };
  const sq = (a, b, w, v) => ss(a - w, a + w, v) * ss(b + w, b - w, v);
  const scoop = (x, y) => 0.036 * sq(S.recess[0], S.recess[1], 0.010, x) * ss(1.262, 1.236, y);
  const nU = (x, y) => { const d = seamD(x, y); return nField(x, y) - 0.0032 * ss(-0.001, 0.006, d) - 0.0016 * Math.exp(-((d / 0.0016) ** 2)) - scoop(x, y); };
  const colU = (x, wood = false) => {
    const b = belt(x), g = gn(x), c = [];
    for (const [s, n] of roll) c.push([x, b - s, g + n * (0.0874 + sill(x) - g) / 0.0874]);   // from the glass over a 4 to 5 cm sill to the panel's face
    const y0 = b - SEAM + 0.003;
    for (const t of [0, 0.0015, 0.003, 0.0045]) c.push([x, y0 - t, wood ? nField(x, y0 - t) : nU(x, y0 - t)]);
    for (const k of lower) { if (!k) continue; const y = lerp(y0 - 0.0045, YL, k); c.push([x, y, wood ? nField(x, y) : nU(x, y)]); }
    const e = c[c.length - 1]; c.push([x, YL - 0.004, e[2] - 0.0015], [x, YL - 0.0065, e[2] - 0.006], [x, YL - 0.007, e[2] - 0.05]);
    return c;
  };
  const back = (y) => Math.max(-0.004, base - skinY(y) + 0.024);     // where the trim's edges end: just inside the outer skin, which leans in
  const shrink = (c, d, r) => { const e = edge(d, r); return c.map(([x, y, n], j) => [x, j < 14 ? y - Math.max(0, e - 0.004) * 0.6 : y, Math.max(back(y), n - e)]); };
  {
    const xs = []; for (const d of [0, 0.0006, 0.002, 0.0045, 0.008, 0.012, 0.017, 0.022]) xs.push(xr + d);
    const xe = front ? S.wood.rt : xf; for (let x = xr + 0.03; x < xe - 0.001;) { xs.push(x); const near = (x > xSeam - 0.012 && x < xSeam + rs + 0.004) || (x > S.recess[0] - 0.016 && x < S.recess[1] + 0.016); x += near ? 0.0042 : 0.021; }
    if (!front) for (const d of [0.017, 0.012, 0.008, 0.0045, 0.002, 0.0006, 0]) xs.push(xf - d); else xs.push(xe);
    const R = 0.022, rows = [[...colU(xr)].map(([x, y]) => [x, y, back(y)])];
    xs.forEach((x) => { let c = colU(x); const d = Math.min(x - xr, front ? 1 : xf - x); if (d < R) c = shrink(c, d, R); if (front && x > S.wood.rb - 0.05) c = c.map((p, j) => { const lim = woodX(S.wood, belt, p[1]); const t = (x - (S.wood.rb - 0.05)) / (S.wood.rt - S.wood.rb + 0.05), X = lerp(S.wood.rb - 0.05, lim, t); const q = colU(X)[j]; return q; }); rows.push(c); });
    if (!front) rows.push(colU(xf).map(([x, y]) => [x, y, back(y)]));
    add(loft(rows, { flip: true }), PM.upper(), 'doorUpperTrim', true);
    K.seam = seamPts.map(([x, y]) => [x, y, nU(x, y) + 0.0009]);
    const SP = resample(K.seam, 400), at = (off) => (t) => { const f = t * 399, i = Math.min(398, Math.floor(f)), q = f - i, a = SP[i], b = SP[i + 1], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; return [a[0] + tx * q - (ty / l) * off, a[1] + ty * q + (tx / l) * off, nU(a[0] - (ty / l) * off, a[1] + (tx / l) * off) + 0.0004]; };
    const len = K.seam.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - K.seam[i - 1][0], p[1] - K.seam[i - 1][1]) : 0), 0);
    add(stitches(at(0.0042), Math.round(len / 0.0056)), PM.thread(), 'doorSeamStitch');
  }
  if (front) {
    const W = S.wood, rows = [], n = 18, xEnd = (y) => lerp(-0.4220, -0.488, Math.min(1, Math.max(0, (1.336 - y) / 0.150)));
    for (let i = 0; i <= n; i++) { const t = i / n, probe = colU(lerp(W.rt, -0.40, t), true); rows.push(probe.map((p, j) => { const X = lerp(woodX(W, belt, p[1]), xEnd(p[1]), t), q = colU(X, true)[j]; return [q[0], q[1], q[2] - (j > 3 ? 0.0012 : 0)]; })); }
    add(loft(rows, { flip: true }), PM.wood(), 'doorWoodPanel'); add(cap(rows[n].slice(0, 20), [1, 0, 0]), PM.upper(), 'woodEnd');
    { const p = []; for (let i = 0; i <= 14; i++) { const x = lerp(-0.415, -0.130, i / 14); p.push([x, belt(x) + 0.002, gn(x) + 0.0055]); } add(bead(p, 0.0058), PM.pocket(), 'glassWipe'); }
    // lock knob at the rear of the sill (5488)
    const kx = xr + 0.075, ky = belt(kx) + 0.009;
    const lk = new THREE.LatheGeometry([[0.0085, 0], [0.0085, 0.002], [0.0045, 0.0032], [0.0042, 0.010], [0.0055, 0.0135], [0.0052, 0.0162], [0, 0.0168]].map(([a, b]) => new THREE.Vector2(a, b)), 20); lk.translate(kx, ky, -(gn(kx) + 0.010)); add(lk, PM.upper(), 'lockKnob');
  }
  // release lever in its recess
  {
    const [a, b] = S.recess, c = (a + b) / 2, sh = shapeFrom(fillet([[-0.034, -0.011], [0.030, -0.006], [0.033, 0.006], [0.026, 0.0115], [-0.034, 0.010]], [0.008, 0.005, 0.005, 0.006, 0.008], 5));
    const g = slab(sh, 0.012, 0.0035, null, 3).geometry; g.rotateY(Math.PI); g.rotateY(-0.16); g.translate(c + 0.002, 1.224, -(0.0605)); add(g, PM.satin(), 'releaseLever');
    const pv = new THREE.CylinderGeometry(0.0065, 0.0075, 0.03, 16); pv.rotateX(Math.PI / 2); pv.translate(c + 0.024, 1.224, -0.036); add(pv, PM.pocket(), 'leverPivot');
  }

  // ------------------------------------------------------------ padded armrest
  const [ar, af] = S.arm;
  const sec = [[-0.014, 0.066, 0], [-0.0055, 0.074, 0], [0, 0.086, 0], [0.0022, 0.100, 0], [0.0022, 0.113, 0], [0, 0.1245, 0], [-0.0045, 0.1345, 0], [-0.0115, 0.1425, 0], [-0.020, 0.1475, 0], [-0.029, 0.1500, 0], [-0.0368, 0.1510, 0], [-0.0392, 0.1500, 0], [-0.0405, 0.1488, 0], [-0.0418, 0.1500, 0], [-0.0442, 0.1510, 0],
    [-0.055, 0.1518, 1], [-0.070, 0.1518, 1], [-0.086, 0.1505, 1], [-0.100, 0.1480, 1], [-0.1105, 0.1445, 1], [-0.1180, 0.1390, 1], [-0.1235, 0.1310, 1], [-0.1255, 0.1210, 1], [-0.1240, 0.1080, 1], [-0.1200, 0.0950, 1]];
  const low = (x) => lerp(0.36, 1, ss(ar + 0.006, ar + 0.118, x) * 0.55 + 0.45 * Math.min(1, Math.max(0, (x - ar) / 0.118)));    // the underside climbs diagonally at the rear (5488)
  const armCol = (x) => {
    const dr = x - ar, df = af - x, eR = edge(dr, 0.022), eT = edge(df, 0.030), eF = edge(df, 0.008), L = low(x);
    return sec.map(([y, n, k]) => { const Y = k ? -0.0442 + (y + 0.0442) * L : y, top = ss(-0.042, 0.002, y); return [x, YT + Y - top * eT * 1.05 - top * eR * 0.5, Math.max(0.05, n - eR - eF)]; });
  };
  {
    const xs = [0, 0.0005, 0.002, 0.0045, 0.008, 0.0125, 0.018, 0.024].map((d) => ar + d); for (let i = 1; i < 26; i++) xs.push(lerp(ar + 0.024, af - 0.034, i / 26)); for (const d of [0.034, 0.028, 0.022, 0.0165, 0.012, 0.008, 0.005, 0.0025, 0.0008, 0]) xs.push(af - d);
    const rows = xs.map(armCol); add(loft(rows, { flip: true }), PM.arm(), 'armrestPad', true);
    add(cap(rows[0], [-1, 0, 0]), PM.arm(), 'armrestEndR'); add(cap(rows[rows.length - 1], [1, 0, 0]), PM.arm(), 'armrestEndF');
    const n = Math.round((af - ar - 0.04) / 0.0056); add(stitches((t) => [lerp(ar + 0.022, af - 0.016, t), YT - 0.0362, 0.1514], n, 0.0005), PM.thread(), 'armrestStitch');
  }

  // ------------------------------------------------------------- grip bridge
  const NP = front ? 64 : 34, U = resample(dense(fillet(S.up, S.upR, 12, false), 0.005), NP), Lw = resample(dense(fillet(S.lo, S.loR, 12, false), 0.005), NP);
  const frame = (i) => { const a = U[i], b = Lw[i], w = Math.hypot(a[0] - b[0], a[1] - b[1]); return { a, b, w, d: [(a[0] - b[0]) / w, (a[1] - b[1]) / w] }; };
  const DROP = (x, y) => (y < YB + 0.002 && x < (front ? -0.520 : 1) ? 0.013 : 0.0016);   // the switch plate drops into the flat part
  const gCol = (i) => {
    const { b, w, d } = frame(i), endD = front ? (NP - 1 - i) * (Math.hypot(U[1][0] - U[0][0], U[1][1] - U[0][1])) : S.up[1][0] - U[i][0], e = edge(endD, front ? 0.012 : 0.034), dp = DROP(U[i][0], U[i][1]);
    const P = [[0.020, 0.044], [0.004, 0.050], [0, 0.060], [0, 0.112], [0.0006, 0.1225], [0.0030, 0.1305], [0.0080, 0.1365], [0.0160, 0.1398], [w * 0.38, 0.1420], [w * 0.62, 0.1422], [w - 0.015, 0.1408], [w - 0.0055, 0.1386], [w - 0.0018, 0.1356], [w - 0.0002, 0.1325], [w, 0.1290], [w - 0.0004, 0.1272], [w - dp, 0.1268], [w - dp, 0.1255], [w - dp, 0.100], [w - dp, 0.072], [w - dp, 0.058]];
    const top = front ? 0 : ss(0, 1, e / 0.034) * 0.010;
    return P.map(([p, n]) => { const q = p - top * (p / w) + (front ? 0 : e * 0.25 * (1 - p / w)); return [b[0] + d[0] * q, b[1] + d[1] * q, n > 0.105 ? Math.max(0.06, n - e) : Math.min(n, Math.max(0.06, 0.13 - e))]; });
  };
  {
    const rows = []; for (let i = 0; i < NP; i++) rows.push(gCol(i));
    add(loft(rows), PM.satin(), 'gripBridge', true); add(cap(rows[NP - 1], front ? [0.1, 1, 0] : [1, 0, 0]), PM.satin(), 'bridgeEnd');
    const line = []; for (let i = 0; i < NP; i++) { const { a, d } = frame(i); if (a[0] < af - 0.012) continue; if (!front && a[0] > S.up[1][0] - 0.03) continue; line.push([a[0] + d[0] * 0.0004, a[1] + d[1] * 0.0004, 0.1298]); }
    add(bead(line, 0.0017), TM.chrome(), 'bridgeChromeLine');
    if (front) {                                                 // chrome edge between the wood and the switch plate, turning up with the bridge
      const p = []; for (let i = 0; i < NP; i++) { const { a, d } = frame(i); if (a[0] < S.wood.rb + 0.004) continue; const x = a[0] + d[0] * 0.0012, y = a[1] + d[1] * 0.0012; p.push([x, y, nField(x, y) + 0.0012]); } add(bead(p, 0.0016), TM.chrome(), 'woodChromeEdge');
    }
    K.frame = frame; K.U = U;
  }
  // switch plate on the flat part
  {
    const xa = af - 0.010, xb = front ? -0.520 : S.up[1][0] - 0.040, sh = roundedRectShape(xb - xa, 0.052, 0.004, { cx: (xa + xb) / 2, cy: 0.100 });
    K.plate = { xa, xb, sh, y: YB - 0.0012 };
  }

  // --------------------------------------------------- lower tan panel (main)
  const P = S.pocket, C = S.crease, Mp = S.map, YM = 0.872, YMB = 0.712, YBOT = 0.660;
  const lipSwell = (x, y) => 0.0045 * Math.exp(-(((y - 0.986) / 0.016) ** 2)) * sq(P.rb[0], P.tip[0], 0.02, x);
  const nA = (x, y) => 0.106 + 0.0025 * Math.sin(Math.PI * ss(0.70, 1.09, y)) + lipSwell(x, y) - 0.034 * ss(0.87, 0.67, y) - 0.022 * ss(P.rb[0], P.tip[0] + 0.02, x) * ss(0.70, 0.86, y) - 0.010 * ss(C[0], xf, x) * ss(0.86, 0.72, y);
  const A = fillet([[ar - 0.002, 1.128], [ar - 0.002, YBOT], [xf + 0.002, YBOT + 0.026], [xf + 0.002, YM - 0.004], [xf - 0.013, YM + 0.012], [Mp.xf, YM - 0.030], [Mp.xf, YMB + 0.010], [Mp.rb, YMB], [Mp.rt, YM], C, P.tip, P.rb, P.r, [P.rt[0], 1.118]],
    [0.010, 0.014, 0.035, 0.011, 0.012, 0.03, 0.022, 0.024, 0.022, 0.012, 0.0100, 0.030, 0.012, 0.010], 7);
  const rA = 0.0090;
  const inPocket = (x, y) => (y > YMB - 0.02 && y < (x > C[0] + 0.1 ? 0.834 : YM + 0.002) && x > Mp.rt - 0.03 && x < Mp.xf + 0.004) || (y > 0.9908 && x > P.rt[0] - 0.02);   // edges that open into a pocket: a 1 cm ledge, then the black liner
  add(relief(A, [], nA, { roll: rA, skirt: (x, y) => (inPocket(x, y) ? nA(x, y) - rA - 0.010 : 0), cell: 0.022 }), PM.tan(), 'doorPanelMain', true);
  // recessed flange behind the panel's rear edge
  add(relief(fillet([[xr + 0.0016, YBOT + 0.0012], [ar + 0.03, YBOT + 0.0012], [ar + 0.03, YL + 0.004], [xr + 0.0016, YL + 0.004]], [0.022, 0.013, 0.013, 0.013], 6), [], (x, y) => nA(ar, y) - 0.020, { roll: 0.012, skirt: 0, cell: 0.03, k: 2, step: 0.04 }), PM.tan(), 'doorPanelFlange');

  // ------------------------------------------- forward tan field with the grille
  const gl = S.grille, gr0 = fillet(gl, front ? [0.018, 0.014, 0.012, 0.012, 0.016, 0.014] : [0.014, 0.012, 0.010, 0.010, 0.013, 0.012], 5), gsd = sdf([gr0]);
  const top = front ? 1.3165 : YL + 0.012;
  const nB = (x, y) => 0.052 + 0.016 * ss(P.tip[0] + 0.05, C[0], x) + 0.014 * ss(1.06, 1.12, y) * (front ? ss(-0.300, -0.385, x) : 0.6) - (front ? 0.010 * ss(1.24, 1.32, y) : 0);
  {
    const under = 0.035, xB = front ? xf : xf - 0.0016, B = fillet([[P.ft[0] + 0.002, P.ft[1]], [P.tip[0] + 0.0015, P.tip[1] - 0.004], [P.tip[0] - 0.034, P.tip[1] - 0.013], [C[0] - under, YM + 0.010], [C[0] - under, YM - 0.001], [C[0] + 0.012, YM - 0.001], [C[0] + 0.090, 0.838], [xB, 0.832], [xB, front ? 1.336 : top], ...(front ? [[xf - 0.095, top], [-0.405, top], [-0.412, 1.20]] : [[P.ft[0] + 0.002, top]])],
      front ? [0.009, 0.0098, 0.009, 0.009, 0.0, 0.02, 0.03, 0.014, 0.012, 0.02, 0.009, 0.01] : [0.009, 0.0098, 0.009, 0.009, 0.0, 0.02, 0.03, 0.014, 0.012, 0.009], 6);
    const hole = fillet(growPoly(gl, 0.0028), 0.015, 5);
    const open = (x, y) => (x < P.ft[0] + 0.01 && y > P.tip[1] - 0.016 && y < P.ft[1] - 0.004) || (y < 0.858 && x < xf - 0.012);
    add(relief(B, [hole], nB, { roll: 0.0085, skirt: (x, y) => (open(x, y) ? nB(x, y) - 0.0185 : 0), holeSkirt: (x, y) => nB(x, y) - 0.016, cell: 0.022 }), PM.tan(), 'doorPanelFront', true);
    // grille: slightly domed, seated in its recess; polished strip with the maker's mark along the top
    const dome = (x, y) => nB(x, y) - 0.0045 + 0.0035 * ss(0, 0.05, gsd(x, y));
    const cut = (keepTop) => clipY(gr0, S.strip + (keepTop ? 0.0007 : -0.0007), keepTop);
    add(relief(cut(false), [], dome, { roll: 0.0012, skirt: 0.03, cell: 0.024 }), PM.grille(), 'speakerGrille'); add(relief(cut(true), [], (x, y) => dome(x, y) + 0.0006, { roll: 0.0012, skirt: 0.03, cell: 0.024 }), PM.strip(), 'speakerStrip');
    K.bo = { x: S.bo[0], y: S.bo[1], n: dome(S.bo[0], S.bo[1]) + 0.0011 };
  }

  // ------------------------------------------------------------------ pockets
  const tub = (path, xa, xb, nx = 10, ends = true) => {                       // path: [y, n][] around the inside; xa(y), xb(y) = slanted ends
    const rows = [], at = (y, n, t) => { const x = lerp(xa(y), xb(y), t); return [x, y, typeof n === 'function' ? n(x) : n]; }; for (let i = 0; i <= nx; i++) rows.push(path.map(([y, n]) => at(y, n, i / nx)));
    add(loft(rows, { flip: true }), PM.pocket(), 'pocketTub'); if (!ends) return; add(cap(rows[0], [1, 0, 0]), PM.pocket(), 'pocketEnd'); add(cap(rows[nx], [-1, 0, 0]), PM.pocket(), 'pocketEnd');
  };
  const endWall = (f, ya, yb, n0, n1) => { const r = []; for (let i = 0; i <= 5; i++) { const y = lerp(ya, yb, i / 5); r.push([[f(y), y, n0], [f(y), y, n1(f(y), y)]]); } add(loft(r), PM.pocket(), 'pocketEndWall'); };   // closes a slanted pocket end right up to the panel's skin
  const slant = (p, q, o) => (y) => lerp(p[0], q[0], (Math.min(1.12, y) - p[1]) / (q[1] - p[1])) + o;
  {
    // upper pocket: 6 cm deeper than its lip, behind the bridge
    const lip = (o) => (x) => nA(x, 0.990) - rA - o, step = (y) => lerp(P.tip[0], C[0], (P.tip[1] - y) / (P.tip[1] - C[1])) - 0.036, YS = 0.9925, rear = (y) => slant(P.rb, P.r, -0.003)(Math.max(0.94, y)), fwd = slant(P.tip, P.ft, 0.003);
    tub([[0.9942, lip(0.0022)], [0.9930, lip(0.0060)], [0.988, lip(0.0085)], [0.945, lip(0.012)], [0.937, lip(0.020)], [0.934, 0.045], [0.939, 0.030], [0.955, 0.022], [YS, 0.019]], rear, step, 12);
    tub([[YS, 0.019], [1.03, 0.018], [1.125, 0.016]], rear, fwd, 8, false);
    const nEnd = (x, y) => nB(x, y) - 0.010;                     // the forward field is thinner than the lip: stay behind its skin
    add(loft([step(YS), P.tip[0] - 0.013].map((x) => [[x, YS, lip(0.004)(x)], [x, YS, 0.019]])), PM.pocket(), 'pocketShelf'); add(loft([P.tip[0] - 0.014, P.tip[0] + 0.006].map((x) => [[x, YS, nEnd(x, YS)], [x, YS, 0.019]])), PM.pocket(), 'pocketShelf');
    const wall = (f, sg) => add(cap([[f(YS), YS, 0.019], [f(YS), YS, nEnd(f(YS), YS)], [f(1.125), 1.125, nEnd(f(1.125), 1.125)], [f(1.125), 1.125, 0.016]], [sg, 0, 0]), PM.pocket(), 'pocketEnd'); wall(fwd, -1);
    endWall(rear, 0.985, 1.120, 0.030, (x, y) => nA(x, Math.min(y, 1.07)) - rA - 0.006);
    // map pocket along the bottom: open to the cabin above a low tan wall
    const mr = (o) => (x) => nA(x, YMB) - rA - o;
    tub([[YMB - 0.0008, mr(0.002)], [YMB - 0.0025, mr(0.007)], [0.684, mr(0.011)], [0.678, mr(0.019)], [0.676, 0.018], [0.684, 0.008], [0.72, 0.005], [0.86, 0.005], [0.884, 0.008], [0.886, 0.020], [0.886, 0.046]], (y) => lerp(Mp.rb, Mp.rt, (Math.max(YMB - 0.02, Math.min(YM, y)) - YMB) / (YM - YMB)) - 0.004, () => Mp.xf + 0.004, 12);
    const mapR = (y) => lerp(Mp.rb, Mp.rt, (Math.max(YMB - 0.02, Math.min(YM + 0.004, y)) - YMB) / (YM - YMB)) - 0.0035;
    endWall(mapR, YMB - 0.012, YM + 0.002, 0.004, (x, y) => nA(x, y) - rA - 0.006); endWall(() => Mp.xf + 0.0035, YMB - 0.012, 0.838, 0.004, (x, y) => nA(x, y) - rA - 0.006);
    // rear part of its ceiling, up to the thicker main panel
    add(loft([[Mp.rt - 0.01, 0.040], [Mp.rt - 0.01, 0.092]].map(([x, n]) => [[x, YM + 0.0004, n], [C[0] - 0.008, YM + 0.0004, n]])), PM.pocket(), 'pocketRoof');
  }

  // door inner shell: painted steel with its rubber seal
  {
    const shellN = (y) => Math.max(0, base - skinY(y) + 0.028), len = front ? 1.171 : 1.012, y0 = D.doorBotY + 0.016, pts = [[-len + 0.012, y0], [-0.012, y0]]; for (let i = 0; i <= 20; i++) { const x = lerp(-0.012, -len + 0.012, i / 20); pts.push([x, belt(x) - 0.024]); }
    add(relief(fillet(pts, 0.03, 5), [], (x, y) => shellN(y), { roll: 0.006, skirt: (x, y) => Math.max(-0.035, base - skinY(y) + 0.012), cell: 0.05, k: 2, step: 0.04 }), TM.paint(), 'doorInnerShell');
    const q = 0.030, sp = fillet([[-len + q, y0 + q * 0.7], [-q, y0 + q * 0.7], [-q, belt(-q) - 0.03], [-len + q, belt(-len + q) - 0.03]], 0.05, 8, true); add(bead(dense(sp, 0.05, true).map(([x, y]) => [x, y, shellN(y) + 0.004]), 0.0075, { closed: true, seg: 6, per: 1.2 }), PM.pocket(), 'doorSeal');
  }
  return K;
}
const woodX = (W, belt, y) => lerp(W.rt, W.rb, Math.min(1, Math.max(0, (1.40 - y) / (1.40 - 1.17))));
/** offset a convex polygon outward */
function growPoly(P, d) { const n = P.length; let cx = 0, cy = 0; P.forEach((p) => { cx += p[0] / n; cy += p[1] / n; }); return P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], N = (q, r) => { let x = r[1] - q[1], y = -(r[0] - q[0]); const l = Math.hypot(x, y); x /= l; y /= l; return x * (q[0] - cx) + y * (q[1] - cy) < 0 ? [-x, -y] : [x, y]; }, u = N(a, p), v = N(p, b), k = 1 / (1 + u[0] * v[0] + u[1] * v[1]); return [p[0] + (u[0] + v[0]) * k * d, p[1] + (u[1] + v[1]) * k * d]; }); }
/** half of a polygon above / below a horizontal line */
function clipY(P, y, above) { const o = [], n = P.length, f = (p) => (above ? p[1] - y : y - p[1]); for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], fa = f(a), fb = f(b); if (fa >= 0) o.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, y]); } } return o; }

/** Switch graphics (share the dash's backlit label atlas). */
const label1 = (k, w, h, f) => once('lab_' + k, () => label(k, w, h, f));
const icon = {
  seat: (n) => label1('seat' + n, 64, 48, (c) => { c.font = 'bold 26px Arial'; c.fillText(String(n), 44, 26); c.lineWidth = 4; c.beginPath(); c.moveTo(10, 12); c.lineTo(16, 34); c.lineTo(30, 34); c.stroke(); }),
  lock: (open) => label1('lock' + open, 64, 64, (c) => { c.lineWidth = 5; c.fillRect(18, 30, 28, 20); c.beginPath(); c.arc(open ? 42 : 32, 28, 9, Math.PI, 0); c.stroke(); }),
  fold: () => label1('mirrorFold', 96, 48, (c) => { c.lineWidth = 4; c.strokeRect(34, 14, 28, 20); c.beginPath(); c.moveTo(24, 16); c.lineTo(14, 24); c.lineTo(24, 32); c.moveTo(72, 16); c.lineTo(82, 24); c.lineTo(72, 32); c.stroke(); }),
  pad: () => label1('mirrorPad', 96, 96, (c) => { c.lineWidth = 4; for (let k = 0; k < 4; k++) { c.save(); c.translate(48, 48); c.rotate((k * Math.PI) / 2); c.beginPath(); c.moveTo(-6, -26); c.lineTo(0, -33); c.lineTo(6, -26); c.stroke(); c.restore(); } }),
  bo: () => label1('bo', 128, 64, (c) => { c.fillStyle = c.strokeStyle = '#1b1c1e'; c.font = '600 46px Arial'; c.fillText('B', 34, 34); c.fillText('O', 92, 36); c.font = '600 26px Arial'; c.fillText('&', 63, 38); }),
};

/** Attach a finished panel to door `d` (from buildCab). Sets d.trim, d.windowSwitch and, on the driver's door, d.windowSwitches. */
export function buildDoorPanel(key, d) {
  const kind = d.front ? 'front' : 'rear', K = kit(kind, d.x1), S = K.S, driver = key === 'fl', g = new THREE.Group(); g.name = 'doorPanel_' + key; g.position.z = -SHELL; d.inner.add(g);
  const mesh = (geo, m, name, parent = g, cast = false) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  for (const [geo, m, name, cast] of K.parts) mesh(geo, m, name, g, cast);
  d.trim = g;

  // ---- controls on the bridge. A frame at distance along the bridge: X = forward along it, Y = away from the cabin, Z = up out of the surface.
  const spot = (parent, x, y, n, tilt = 0) => { const f = new THREE.Group(); f.position.set(x, y, -n); const t = new THREE.Vector3(Math.cos(tilt), Math.sin(tilt), 0), up = new THREE.Vector3(-Math.sin(tilt), Math.cos(tilt), 0); f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, new THREE.Vector3().crossVectors(up, t), up)); parent.add(f); return f; };
  // (basis: up × t = +z for tilt 0, i.e. local Y points outboard)
  const flip = d.side < 0;                                       // left doors are mirrored: turn the lettering back
  const mark = (l, w, h, parent, x, y, z) => { const m = labelMesh(l, w, h); m.position.set(x, y, z); if (flip) m.scale.y = -1; m.name = 'switchLabel'; parent.add(m); return m; };
  const P = K.plate, pl = P.sh.clone(); pl.holes = [];
  if (kind === 'front' && !driver) { const s = roundedRectShape(0.108, 0.030, 0.011, { cx: -0.577, cy: 0.100, path: true }); pl.holes.push(s); }
  { const o = slab(pl, 0.0118, 0.0012, PM.satin(), 2); o.geometry.rotateX(-Math.PI / 2); o.position.set(0, P.y, 0); o.name = 'switchPlate'; g.add(o); }
  // (slab lies in x / z after the turn: shape y = n → -z)
  const rocker = (x, n, name) => {
    const w = new THREE.Group(); w.name = name; w.position.set(x, P.y, -n); g.add(w);
    const bed = slab(roundedRectShape(0.0275, 0.0215, 0.004), 0.004, 0.0008, PM.piano(), 2); bed.geometry.rotateX(-Math.PI / 2); bed.position.y = 0.0012; bed.name = 'windowSwitchBed'; w.add(bed);
    const rows = [], N = 14; for (let i = 0; i <= N; i++) { const t = i / N, X = (t - 0.5) * 0.0225, e = edge(Math.min(t, 1 - t) * 0.0225, 0.0022), top = 0.0052 + 0.0042 * ss(0.45, 1, t) - 0.0016 * Math.sin(Math.PI * ss(0.1, 0.7, t)) - e; rows.push([[X, 0.0, -0.0082], [X, top - 0.0018, -0.0082], [X, top - 0.0005, -0.0076], [X, top, -0.0060], [X, top, 0.0060], [X, top - 0.0005, 0.0076], [X, top - 0.0018, 0.0082], [X, 0.0, 0.0082]]); }
    mesh(loft(rows, { flip: true }), PM.piano(), 'windowSwitch', w);
    mesh(cap(rows[N], [1, 0, 0]), PM.piano(), 'windowSwitchTip', w); mesh(cap(rows[0], [-1, 0, 0]), PM.piano(), 'windowSwitchTip', w);
    return w;
  };
  const xSw = P.xa + 0.0345;
  if (driver) {
    // front pair ahead, rear pair behind; each opens its own window
    const a = rocker(xSw + 0.034, 0.113, 'windowSwitch_fl'), b = rocker(xSw + 0.034, 0.088, 'windowSwitch_fr'), c = rocker(xSw, 0.113, 'windowSwitch_rl'), e = rocker(xSw, 0.088, 'windowSwitch_rr');
    d.windowSwitch = a; d.windowSwitches = { fr: b, rl: c, rr: e };
    const m = spot(g, xSw + 0.087, P.y, 0.100), ring = new THREE.TorusGeometry(0.0212, 0.0009, 6, 40);
    const plate = slab(roundedRectShape(0.044, 0.044, 0.016), 0.004, 0.0009, PM.piano(), 2); plate.position.z = 0.0010; plate.name = 'mirrorPlate'; m.add(plate); mesh(ring, TM.chrome(), 'mirrorRing', m).position.z = 0.0012;
    const kn = new THREE.LatheGeometry([[0.0135, 0], [0.0135, 0.0045], [0.0125, 0.0060], [0.0085, 0.0052], [0, 0.0042]].map(([p, q]) => new THREE.Vector2(p, q)), 32); kn.rotateX(Math.PI / 2); mesh(kn, PM.satin(), 'mirrorKnob', m).position.z = 0.001; mark(icon.pad(), 0.020, 0.020, m, 0, 0, 0.0076);
    const f = spot(g, xSw + 0.122, P.y, 0.100), bt = slab(roundedRectShape(0.016, 0.040, 0.003), 0.005, 0.0010, PM.piano(), 2); bt.position.z = 0.0022; bt.name = 'mirrorFoldButton'; f.add(bt); { const q = mark(icon.fold(), 0.024, 0.012, f, 0, 0, 0.0026); q.rotation.z = Math.PI / 2; }
    d.mirrorFoldButton = f;
  } else {
    d.windowSwitch = rocker(kind === 'front' ? xSw : P.xb - 0.030, 0.100, 'windowSwitch_' + key);
  }
  if (kind === 'front') {                                        // lock / seat-memory cluster on the upswept part, in a chrome frame (5491)
    const i = Math.round(K.U.length * 0.845), u = K.U, tilt = Math.atan2(u[i + 3][1] - u[i - 3][1], u[i + 3][0] - u[i - 3][0]), c = spot(g, u[i][0] + Math.sin(tilt) * 0.0014, u[i][1] - Math.cos(tilt) * 0.0014, 0.0985, tilt);
    const fr = roundedRectShape(0.040, 0.039, 0.0085); fr.holes.push(roundedRectShape(0.0375, 0.0365, 0.0074, { path: true })); const fm = slab(fr, 0.005, 0.0006, TM.chrome(), 2); fm.position.z = 0.0022; fm.name = 'clusterFrame'; c.add(fm);
    const bk = slab(roundedRectShape(0.0378, 0.0368, 0.0076), 0.004, 0.0004, PM.pocket(), 1); bk.position.z = 0.0010; bk.name = 'clusterBack'; c.add(bk);
    const key2 = (x, y, w, h, l, lw, lh) => { const b = slab(roundedRectShape(w, h, 0.0022), 0.0045, 0.0009, PM.piano(), 2); b.position.set(x, y, 0.0024); b.name = 'clusterButton'; c.add(b); const m = mark(l, lw, lh, c, x, y, 0.00285); m.rotation.z = Math.PI / 2; };
    if (driver) { for (let k = 0; k < 3; k++) key2(0.0117 - k * 0.0117, 0.0088, 0.0106, 0.0168, icon.seat(k + 1), 0.0092, 0.0069); key2(0.0088, -0.0088, 0.0165, 0.0165, icon.lock(true), 0.0095, 0.0095); key2(-0.0088, -0.0088, 0.0165, 0.0165, icon.lock(false), 0.0095, 0.0095); }
    else { key2(0.0088, 0, 0.0165, 0.0340, icon.lock(true), 0.0095, 0.0095); key2(-0.0088, 0, 0.0165, 0.0340, icon.lock(false), 0.0095, 0.0095); }
  }
  // maker's mark on the grille strip
  { const m = labelMesh(icon.bo(), 0.027, 0.0135); m.position.set(K.bo.x, K.bo.y, -K.bo.n); m.rotation.y = Math.PI; if (flip) m.scale.x = -1; m.name = 'grilleMark'; g.add(m); }
  // soft black sail inside the mirror mount (front doors), leaning with the window frame
  if (kind === 'front' && d.sailPts) { const s = slab(shapeFrom(d.sailPts), 0.046, 0.008, PM.upper(), 4); s.position.z = -0.016; s.name = 'sailTrim'; d.upper.add(s); }
  return g;
}
