// The two front footwells: carpet over floor, tunnel side, toe board and side wall in one skin, the all-weather liners on it, the covers under the dash.
import * as THREE from 'three';
import { D, mono } from './dims.js';
import { flank } from './console-flank.js';
import { DM, skin, std } from './dash-kit.js';
import { TM } from './mats.js';
import { INSIDE } from '../core/lightzones.js';
import { lerp, ss } from './sculpt.js';

const F0 = D.rideHeight.cabFloor + 0.0125;                        // carpet where it lies level
/** the toe board: the driver's flank follows it in 5490, and on it the grooves of the passenger's liner lie at even distances in 7874 */
export const toeY = mono([[3.540, 0], [3.605, 0.0065], [3.640, 0.0170], [3.674, 0.0320], [3.708, 0.0520], [3.742, 0.0780], [3.766, 0.1000], [3.791, 0.1220], [3.850, 0.1700], [3.890, 0.2130], [3.915, 0.2520], [3.930, 0.3000]].map(([x, h]) => [x, F0 + h]));
const footR = mono([[3.02, 0.240], [3.20, 0.300], [3.40, 0.345], [3.55, 0.355], [3.65, 0.350], [3.75, 0.340], [3.93, 0.335]]), footL = mono([[3.02, 0.230], [3.20, 0.275], [3.45, 0.295], [3.66, 0.300], [3.93, 0.300]]);
/** side wall ahead of the kick panel: distance from the middle */
export const wallN = { R: mono([[3.655, 0.7000], [3.700, 0.6780], [3.780, 0.6550], [3.860, 0.6400], [3.930, 0.6340]]), L: mono([[3.660, 0.7710], [3.730, 0.7660], [3.930, 0.7550]]) };
const S = { R: flank(false), L: flank(true) }, soft = (t) => (Math.sqrt((t - 0.18) ** 2 + 0.012) + t - 0.18 - 0.0307) / 1.6063;
/** height of the carpet at x, a = distance from the middle */
export function carpetAt(x, a, L) {
  const f = L ? S.L : S.R, y1 = f.low(x), a1 = f.skin(x, y1), a0 = (L ? footL : footR)(x), t = Math.min(1.15, (a0 - a) / (a0 - a1)), side = F0 + Math.max(0, y1 - F0) * soft(Math.max(0, t)), toe = toeY(x), e = 0.030, h = Math.max(0, e - Math.abs(side - toe)) / e;
  return Math.max(side, toe) + h * h * e * 0.25 * ss(0, 0.012, Math.min(side, toe) - F0);      // a soft valley, but only where both climb
}

// ---------------------------------------------------------------- liners
/** Outline of the liners, seen from above in 7874 (passenger) and 5490, 5491 (driver): inner edge up the tunnel's side, outer edge over the sill and, ahead of the door, along the kick panel; front edge. */
const zIn = { R: mono([[3.19, 0.272], [3.50, 0.276], [3.534, 0.281], [3.578, 0.290], [3.615, 0.3005], [3.64, 0.302], [3.70, 0.302]]), L: mono([[3.19, 0.238], [3.36, 0.2375], [3.44, 0.231], [3.54, 0.228], [3.63, 0.241], [3.655, 0.249], [3.673, 0.256]]) };
const zOut = { R: mono([[3.19, 0.790], [3.50, 0.797], [3.532, 0.796], [3.542, 0.785], [3.549, 0.758], [3.556, 0.7365], [3.567, 0.726], [3.608, 0.710], [3.645, 0.700], [3.676, 0.687], [3.704, 0.673]]), L: mono([[3.19, 0.790], [3.50, 0.797], [3.528, 0.796], [3.540, 0.782], [3.552, 0.768], [3.60, 0.766], [3.66, 0.765], [3.715, 0.7605]]) };
const xFront = { R: mono([[0.300, 3.7140], [0.306, 3.7195], [0.314, 3.7235], [0.329, 3.7240], [0.363, 3.7180], [0.390, 3.7150], [0.470, 3.7110], [0.550, 3.7090], [0.630, 3.7070], [0.680, 3.7040]]), L: mono([[0.250, 3.6640], [0.258, 3.6730], [0.268, 3.6805], [0.291, 3.6810], [0.315, 3.6780], [0.360, 3.6680], [0.376, 3.6670], [0.388, 3.6720], [0.398, 3.6880], [0.410, 3.7140], [0.430, 3.7240], [0.500, 3.7460], [0.520, 3.7485], [0.570, 3.7495], [0.601, 3.7505], [0.612, 3.7490], [0.622, 3.7380], [0.632, 3.7240], [0.642, 3.7155], [0.660, 3.7160], [0.760, 3.7165]]) };
const XA = 3.190, on = (a, b, w, v) => ss(a - w, a + w, v) * ss(b + w, b - w, v);
/** length along the floor, so that the grooves keep their distance where it climbs */
const along = (() => { const T = [[3.0, 3.0]]; for (let x = 3.004; x < 3.80; x += 0.004) { const p = T[T.length - 1]; T.push([x, p[1] + Math.hypot(x - p[0], toeY(x) - toeY(p[0]))]); } return (x) => { const i = Math.min(T.length - 2, Math.max(0, Math.floor((x - 3) / 0.004))); return lerp(T[i][1], T[i + 1][1], (x - T[i][0]) / 0.004); }; })();
const U0 = 3.19, UL = 0.585, V0 = 0.222, VL = 0.585;
/**
 * Bump sheet of both liners, 0.585 m square each: left half the passenger's, right half the driver's (canvas x = along the cab, y = from the door to the tunnel). Grooves run across the
 * footwell, always the same set 70 mm apart: a wide land between two broad and two narrow grooves, which bend together toward the door and run out in short stubs, so that the land ends in a
 * neck. Ahead of the driver's lie the smooth foot rest and the block under the brake pedal, behind them the plate with the warning and the ring of the retaining knob.
 */
function grooves() {
  const N = 1024, c = document.createElement('canvas'); c.width = 2 * N; c.height = N; const g = c.getContext('2d'); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 2 * N, N); g.lineCap = g.lineJoin = 'round'; const K = N / UL;
  const draw = (L, P, w, tone = 0) => { for (const [k, col] of tone ? [[w, '#c4c4c4'], [w * 0.5, '#e0e0e0']] : [[w + 0.0022, '#7c7c7c'], [w, '#4e4e4e'], [w - 0.0022, '#383838']]) { g.strokeStyle = col; g.lineWidth = Math.max(1.5, k * K); g.beginPath(); P.forEach(([x, a], i) => { const X = (L ? N : 0) + (x - U0) * K, Y = N - (a - V0) / VL * N; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); } };
  for (const L of [false, true]) for (let i = -4; i <= 3; i++) {
    const m = (L ? 3.4810 : 3.4650) + i * 0.0705, a0 = L ? 0.385 : 0.372, lo = L ? 3.352 : 3.225, hi = L ? 3.612 : 3.7300;
    for (const s of [-1, 1]) for (const [d, w, b0, b1] of [[0.0143, 0.0072, 0.650, 0.664], [0.0278, 0.0042, 0.669, 0.688]]) {
      const x = m + s * d; if (x < lo || x > hi) continue; const far = !L || x < 3.545, wide = d < 0.02;
      const P = [...(wide ? [[m + s * 0.0075, a0 - 0.010], [m + s * 0.0088, a0 + 0.002]] : []), [x, a0 + (wide ? 0.018 : 0.006)], [x, far ? b0 : 0.605 + 0.02 * (3.61 - x) / 0.07]]; if (far) P.push([m + s * 0.0105, b1], [m + s * 0.0105, 0.706]); draw(L, P, w);
    }
    if (L && i === 1) draw(L, [[3.5976, 0.41], [3.5976, 0.60]], 0.0042);
  }
  for (const L of [false, true]) { draw(L, [[3.300, 0.7205], [3.524, 0.7205]], 0.0150); for (const [x, a, r, w] of L ? [[3.300, 0.665, 0.0235, 0.003], [3.300, 0.665, 0.006, 0.004], [3.366, 0.352, 0.018, 0.002]] : []) draw(L, Array.from({ length: 41 }, (_, i) => [x + r * Math.cos(i / 40 * 2 * Math.PI), a + r * Math.sin(i / 40 * 2 * Math.PI)]), w, 1); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
/** The light of the lamps under the dash as it falls on both liners, painted on the same sheet: brightest under the dash's lower edge, gone at the seat (0119). A glow in the liner's own surface, no lamp: every
 *  real lamp of the rig makes the shaders of all surfaces longer. */
function footLight(sheet) {
  const N = 256, c = document.createElement('canvas'); c.width = 2 * N; c.height = N; const g = c.getContext('2d'); g.drawImage(sheet, 0, 0, 2 * N, N); g.globalCompositeOperation = 'multiply';
  for (const [i, x, a] of [[0, 3.60, 0.45], [1, 3.57, 0.48]]) { const X = i * N + (x - U0) / UL * N, Y = N - (a - V0) / VL * N, q = g.createRadialGradient(X, Y, 0, X, Y, N * 0.66); for (const [k, v] of [[0, 255], [0.25, 226], [0.5, 142], [0.75, 52], [1, 0]]) q.addColorStop(k, `rgb(${v},${v},${v})`); g.fillStyle = q; g.fillRect(i * N, 0, N, N); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** heights over the carpet that only the driver's liner has: foot rest and block (5490, 5491) */
const extra = (x, a) => 0.011 * on(3.555, 3.90, 0.006, x) * on(0.6475, 0.90, 0.006, a) + ss(3.602, 3.660, x) * ss(0.642, 0.606, a) * ss(0.374, 0.414, a) * (0.010 + 0.015 * ss(3.64, 3.74, x)) + 0.0020 * on(0.0, 0.025, 0.0015, Math.hypot(x - 3.300, a - 0.665));
/** one liner; `s`: -1 the driver's */
function liner(s) {
  const L = s < 0, k = L ? 'L' : 'R', XB = L ? 3.7505 : 3.7240, lip = [0, 0.0012, 0.0045, 0.012, 0.024], za = L ? 0.238 : 0.272, zb = 0.790;
  const X = [...lip.map((d) => XA + d), ...(L ? [3.24, 3.2715, 3.2735, 3.300, 3.3265, 3.3285, 3.40, 3.48, 3.522, 3.532, 3.5385, 3.5440, 3.5490, 3.5530, 3.5575, 3.5620, 3.585, 3.602, 3.615, 3.630, 3.645, 3.660, 3.676, 3.690, 3.704, 3.717] : [3.26, 3.36, 3.46, 3.515, 3.530, 3.537, 3.543, 3.5475, 3.552, 3.557, 3.567, 3.585, 3.605, 3.625, 3.645, 3.665, 3.683]), ...lip.map((d) => XB - d).reverse()];
  const Q = [...lip.map((d) => za + d), ...(L ? [0.285, 0.315, 0.345, 0.368, 0.377, 0.384, 0.391, 0.398, 0.405, 0.413, 0.430, 0.480, 0.540, 0.580, 0.602, 0.610, 0.618, 0.626, 0.634, 0.6425, 0.6455, 0.6495, 0.6535, 0.700, 0.733, 0.741] : [0.312, 0.328, 0.343, 0.358, 0.373, 0.42, 0.50, 0.58, 0.640, 0.690, 0.715, 0.728, 0.738]), 0.7455, 0.750, 0.7545, 0.760, ...lip.map((d) => zb - d).reverse()];
  const rows = X.map((x0) => Q.map((q) => {
    const X1 = 3.600, fr = x0 > X1 ? ((x0 - X1) / (XB - X1)) ** 1.4 : 0; let x = x0, a = q;
    for (let i = 0; i < 3; i++) { const i0 = zIn[k](x), o0 = zOut[k](x); a = q < 0.36 ? lerp(i0, 0.36, (q - za) / (0.36 - za)) : q > (L ? 0.655 : 0.60) ? lerp(L ? 0.655 : 0.60, o0, (q - (L ? 0.655 : 0.60)) / (zb - (L ? 0.655 : 0.60))) : q; x = x0 + (xFront[k](a) - XB) * fr; }
    const d = Math.min(x0 - XA, XB - x0, q - za, zb - q), t = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, d / 0.0045)) ** 2)), sill = ss(3.552, 3.530, x), out = ss(0.754, 0.768, a) * sill;
    const h = 0.0045 + (L ? extra(x, a) : 0) + 0.0065 * on(0.7420, 0.7520, 0.004, a) * sill + 0.0035 * out + 0.0120 * (1 - ss(0.012, 0.030, x0 - XA));
    return [x, carpetAt(x, Math.min(a, 0.770), L) - 0.0060 + (h + 0.0060) * t, s * a];
  }));
  const g = skin(rows, [0, 1, 0]), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (Math.min(0.9995, (along(p.getX(i)) - U0) / UL) + (L ? 1 : 0)) / 2, (Math.abs(p.getZ(i)) - V0) / VL); return g;
}

/** all of it, in the truck's own coordinates; returns the liners' material, whose glow stands for the lamps under the dash */
export function buildFootwells(g, { floorY, carpet, print }) {
  const put = (geo, m, name, cast = false) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; }, felt = DM.felt(); carpet.userData.room = INSIDE;      // the toe board reaches past the light zone of the cab
  const lm = std('matLiner', { color: 0x38383a, roughness: 0.62, bumpScale: 3.2 }); lm.map = lm.bumpMap = grooves();      // the sheet darkens the grooves as well: in the shade of the footwell relief alone hardly showed (5491). Its plain grey (0.6) is allowed for in the colour
  lm.emissiveMap = footLight(lm.map.image); lm.emissive.set(0x9fdcec); lm.emissiveIntensity = 0;      // set in controls.js
  for (const s of [-1, 1]) {
    const L = s < 0, k = L ? 'L' : 'R', f = S[k], at = (x) => f.skin(x, f.low(x)), wall = wallN[k];
    // carpet: from under the console's skirt down the tunnel's side, over the floor, up the toe board
    const xs = [3.03, 3.10, 3.17, 3.24, 3.31, 3.38, 3.45, 3.50, 3.52, 3.54, 3.555, 3.57, 3.59, 3.61, 3.63, 3.6545, 3.6555, 3.670, 3.685, 3.70, 3.715, 3.73, 3.745, 3.76, 3.775, 3.795, 3.82, 3.845, 3.87, 3.89, 3.905, 3.918, 3.930];
    put(skin(xs.map((x) => { const a1 = at(x) - 0.014, a0 = (L ? footL : footR)(x), o = x < 3.655 ? 0.775 : wall(x) + 0.006; return [a1, at(x), ...[0.12, 0.28, 0.45, 0.62, 0.78, 0.92, 1.08].map((t) => lerp(at(x), a0, t))].concat([0.4, 0.75, 1].map((t) => lerp(a0 + 0.02, o, t))).map((a) => [x, carpetAt(x, a, L), s * a]); }), [-0.2, 1, 0]), carpet, 'footCarpet');
    // side wall ahead of the kick panel (aperture.js), and the tunnel's side ahead of the console: carpeted; hidden in every photo, so inferred
    put(skin([3.668, 3.700, 3.74, 3.78, 3.83, 3.88, 3.932].map((x) => [toeY(x) - 0.012, L ? 1.105 : 1.030].map((y) => [x, y, s * wall(x)])), [0, 0, -s]), carpet, 'footSideWall');
    put(skin([3.640, 3.932].map((x) => [0.86, L ? 1.105 : 1.240].map((y) => [x, y, s * 0.2250])), [0, 0, s]), carpet, 'footTunnelWall');
  }
  // seen from below the toe board is dark sheet metal
  put(skin([[3.862, 0.794], [3.872, 0.800], [3.908, 1.010], [3.938, 1.085], [3.942, 1.130]].map(([x, y]) => [-0.80, 0.80].map((z) => [x, y, z])), [1, -1, 0]), TM.underbody(), 'toeBoardUnder');
  // the insulating mat under the glovebox: grey felt that hangs a hand's breadth behind the door's lower edge and 5 cm below it (7874, 7875); how it goes on to the toe board is inferred
  put(skin(Array.from({ length: 13 }, (_, i) => { const z = lerp(0.224, 0.702, i / 12), d = 0.0022 * Math.sin(z * 23) + 0.0014 * Math.sin(z * 41 + 1), h = 0.006 * on(0.425, 0.455, 0.012, z); return [[3.6705, 1.024], [3.6710, 0.995], [3.6728, 0.974], [3.6780, 0.9600], [3.6890, 0.9505], [3.7080, 0.9460], [3.76, 0.9480], [3.81, 0.9530], [3.858, 0.9600]].map(([x, y], j) => [x + (j > 1 && j < 6 ? d + h : 0), y + (j > 2 ? d + h : 0), z]); }), [-0.4, -1, 0]), felt, 'dashFelt', true);
  for (const s of [-1, 1]) {
    const m = put(liner(s), lm, 'floorLiner', true); m.castShadow = true;
    const q = print('super', 0.2120, 0.0283, 12), lx = 3.412, y = (x) => carpetAt(x, 0.7, s < 0), p = q.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, y(lx + s * p.getX(i)) - y(lx));
    q.name = 'linerLogo'; q.rotation.set(-Math.PI / 2, 0, s > 0 ? 0 : Math.PI); q.position.set(lx, y(lx) + 0.0052, s * 0.7205); g.add(q);      // 21 cm long, read from the door
  }
  return lm;
}
