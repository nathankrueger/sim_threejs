// Everything above the front seats: headliner with the visors let into it, overhead console, sensor cover behind the glass and the mirror on its foot.
// Points triangulated from 5490, 5491 and 7874 (rays miss each other by 1 to 5 mm); the labels carry what can be read in 5490, 5491 and 1524, bars stand for the lines that cannot.
// The headliner's front edge follows one curve on the glass, `headRim` in body-cab.js, which the pillar trims and the glass's black border share: nothing in here may have a place of its own along the windshield.
// The photos put the real glass 6 to 9 cm further back at that height than ours bulges, so the cover is that much longer than the real one and the mirror's stem too; seen from the seats both fill the same angle.
import * as THREE from 'three';
import { D } from './dims.js';
import { TM, decalMat } from './mats.js';
import { mat } from '../core/materials.js';
import { roundedRectShape, cylinderBetween } from '../core/geom.js';
import { mergeGeometries } from '../core/geomfast.js';
import { slab, shapeFrom, roofY, headRim, rimOff, rimBlack, glassAt, glassPoint, paneAt, paneNormal, PANE, pillarRim, PATCH, RIM_T, RIM_V } from './body-cab.js';
import { PM } from './doorpanel.js';
import { DM, label, labelMesh, skin } from './dash-kit.js';
import { ICON } from './dash-icons.js';
import { ss, lerp, fillet, dense, relief, bead, sdf } from './sculpt.js';

/** rounded rectangle for small parts: three steps per corner are enough */
const small = (w, h, r, n = 3) => shapeFrom(fillet([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r, n));

const ZC = -0.012, OC = [3.1875, 1.8865], TILT = 0.1326;            // console: middle line, middle of its face, how much it falls toward the front
const faceY = (x) => OC[1] - Math.tan(TILT) * (x - OC[0]);
const VIS = { x0: 3.036, x1: 3.214, z0: 0.226, z1: 0.612 };         // visor outline, also its pocket
/** underside of the headliner as far as the visors' front edge (x up to XB); from there `column` takes it to the glass */
export function headY(x, z) {
  const a = Math.abs(z), R = roofY(Math.min(x, 3.10), z) - 0.030, d = x - 2.72, P = 2.0085 - 0.232 * d + 0.045 * d * d - 0.040 * Math.max(0, a - 0.22);
  const y = lerp(R, P, ss(2.60, 2.92, x)), k = ss(0.215, 0.146, Math.abs(z - ZC)) * ss(2.93, 3.055, x) * ss(3.40, 3.33, x);      // it comes down to meet the console
  return lerp(y, Math.min(y, faceY(x) + 0.0075), k);
}
const pocket = (x, z) => 0.0160 * ss(VIS.x0 - 0.014, VIS.x0 - 0.004, x) * ss(VIS.x1 + 0.016, VIS.x1 + 0.006, x) * ss(VIS.z0 - 0.014, VIS.z0 - 0.004, Math.abs(z)) * ss(VIS.z1 + 0.014, VIS.z1 + 0.004, Math.abs(z));
const XB = 3.236, ZA = 0.55, ZW = 0.630;                         // where the front part begins, its half width there: the columns up to ZA run straight forward, those beyond bend with the corner of the windshield
const TC = 0.90, zBack = (t) => (t <= RIM_T ? ZA * t / RIM_T : lerp(ZA, ZW, (t - RIM_T) / (TC - RIM_T)));      // TC: the last column; the rest of the corner belongs to the trim over the doors
/**
 * The front part, column t (0 middle .. TC), r = 0 at XB .. 1 where the edge begins to roll over, up to 2 at the end of the roll. It sinks a little further, turns up toward the glass and
 * ends in a soft roll 1 cm short of it, so placed that from the driver's seat its edge covers `headRim` on the glass (1524, 1527: the edge stands off the glass, black shows in the gap).
 */
const END = pillarRim(RIM_V).map((v, i) => v - glassAt(...headRim(1), 0.007)[i]);          // the pillar trim ends a little further off the glass
const cols = new Map(), column = (t) => {
  let c = cols.get(t); if (c) return c;
  const [z, v] = headRim(t), G = glassAt(z, v, 0.007), k = 1 - ss(0.86, 1, t), e = 1 - k, Q = [G[0] - 0.0091 * k + END[0] * e, G[1] - 0.0042 * k + END[1] * e, z + END[2] * e], z0 = zBack(t), y0 = headY(XB, z0), s0 = (headY(XB, z0) - headY(XB - 0.004, z0)) / 0.004, R = lerp(0.0035, 0.0085, k), H = Math.SQRT1_2 * R;
  const L = Math.hypot(Q[0] - XB, Q[2] - z0), d = [(Q[0] - XB) / L, (Q[2] - z0) / L], yk = lerp(lerp(1.8765, 1.8885, ss(0.20, 0.40, z)), (y0 + Q[1]) / 2 - 0.0040, ss(0.82, 0.92, t)), C = [L - H, Q[1] + H]; let a = 0.3, T;      // roll: circle round C in the column's own upright plane
  for (let i = 0; i < 12; i++) { T = [C[0] + R * Math.sin(a), C[1] - R * Math.cos(a)]; a = Math.atan(2 * (T[1] - yk) / (T[0] * 0.45)); }
  const at = (r) => {
    let l, y; if (r > 1) { const e = lerp(a, 1.45, r - 1); l = C[0] + R * Math.sin(e); y = C[1] - R * Math.cos(e); }
    else { l = r * T[0]; const K = 0.55 * T[0]; if (l < K) { const q = l / K; y = (1 + 2 * q) * (1 - q) ** 2 * y0 + q * (1 - q) ** 2 * K * s0 * d[0] + q * q * (3 - 2 * q) * yk; } else { const q = (l - K) / (T[0] - K); y = lerp(yk, T[1], q * q); } }
    return [XB + d[0] * l, y, z0 + d[1] * l];
  };
  cols.set(t, c = { at, Q }); return c;
};
/** outermost point of the rolled edge on column t */
export const headEdge = (t) => column(t).Q;
/** the line along which the trim over the doors runs into the headliner: half width at x */
export const sideZ = (x) => 0.585 + (ZW - 0.585) * ss(2.84, 3.00, x);
/** how far something may reach up behind the headliner's side line at x before it meets the glass */
export const hidden = (x) => Math.min(0.024, Math.max(0.0008, 0.0015 + 0.30 * (headEdge(TC)[0] - x)));
/**
 * The same line by its length d from x = 3.00 (behind that: d < 0): forward to XB, down the last column to the edge on the glass, then along the edge into the corner until the pillar trim begins (d = SIDE).
 * p: point, n: way the headliner faces there, on: 1 on the headliner .. 0 along the glass.
 */
const X0 = 3.00, unit = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, sub = (a, b) => a.map((v, k) => v - b[k]), down = (a, b) => { const v = unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]); return v[1] > 0 ? v.map((q) => -q) : v; }, dist = (a, b) => Math.hypot(...sub(a, b));
const PATH = (() => {
  const P = [], e = 0.004, add = (p, n, on) => P.push({ p, n, on, d: P.length ? P[P.length - 1].d + dist(P[P.length - 1].p, p) : 0 }), head = (x) => { const z = sideZ(x); return down(sub([x + e, headY(x + e, z), z], [x - e, headY(x - e, z), z]), sub([x, headY(x, z), z], [x, headY(x, z - 2 * e), z - 2 * e])); };
  for (let x = 1.52; x < XB - 0.002; x += 0.01) add([x, headY(x, sideZ(x)), sideZ(x)], head(x), 1);
  const c = column(TC), i = column(TC - 0.012); for (let r = 0; r <= 1.001; r += 0.05) add(c.at(r), down(sub(c.at(Math.min(1, r + 0.03)), c.at(r - 0.03)), sub(c.at(r), i.at(r))), r < 0.7 ? 1 : 1 - ss(0.7, 1, r));
  const n = P[P.length - 1].n; for (let t = TC; t <= 1.0001; t += 0.0025) add(headEdge(Math.min(1, t)), n, 0);
  const at0 = P.reduce((a, q) => (Math.abs(q.p[0] - X0) < Math.abs(a.p[0] - X0) ? q : a)), o = at0.d + X0 - at0.p[0]; for (const q of P) q.d -= o; return P;
})();
export const SIDE = PATH[PATH.length - 1].d;
export function headSide(d) { let a = 0, b = PATH.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (PATH[m].d <= d) a = m; else b = m; } const A = PATH[a], B = PATH[b], t = Math.min(1, Math.max(0, (d - A.d) / (B.d - A.d))), mix = (k) => A[k].map((v, i) => lerp(v, B[k][i], t)); return { p: mix('p'), n: unit(mix('n')), on: lerp(A.on, B.on, t) }; }

/** all small prints of the cab on one picture (one material): visor labels, floor liner lettering, buckle, pictograms. [u0, v0, u1, v1] in 0..1, v down */
export const PRINT = { warn: [0, 0, 0.5, 0.41], belt: [0.51, 0, 0.75, 0.24], super: [0, 0.43, 0.75, 0.53], press: [0.76, 0, 0.88, 0.12], cup: [0.89, 0, 0.945, 0.095], grip: [0.946, 0, 1, 0.047], tex: [0.76, 0.13, 1, 0.37] };
export const cabPrint = () => decalMat('cabPrint', 1024, 1024, (g, W) => {
  const at = (k, f) => { const [a, b, c, d] = PRINT[k].map((v) => v * W); g.save(); g.translate(a, b); g.beginPath(); g.rect(0, 0, c - a, d - b); g.clip(); f(c - a, d - b); g.restore(); };
  const plate = (w, h, r = 14) => { g.fillStyle = '#d6d1c2'; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, r); g.fill(); g.clip(); }, bars = (x, y, w, n, dy, t = 3) => { g.fillStyle = 'rgba(52,50,46,0.80)'; for (let i = 0; i < n; i++) { let q = x; const end = x + w * (0.72 + 0.28 * Math.abs(Math.sin(i * 2.7 + y))); while (q < end) { const l = 7 + 17 * Math.abs(Math.sin(q * 1.3 + i * 5)); g.fillRect(q, y + i * dy, Math.min(l, end - q), t); q += l + 4; } } };
  const tri = (x, y, s) => { g.fillStyle = '#1a1a18'; g.beginPath(); g.moveTo(x, y - s * 0.55); g.lineTo(x + s * 0.6, y + s * 0.45); g.lineTo(x - s * 0.6, y + s * 0.45); g.fill(); g.fillStyle = '#e0ae2c'; g.fillRect(x - 1.5, y - s * 0.22, 3, s * 0.38); g.fillRect(x - 1.5, y + s * 0.24, 3, 3); };
  at('warn', (w, h) => {                                         // airbag warning: header in three languages, a crossed-out child seat, three paragraphs
    plate(w, h); g.fillStyle = '#e0ae2c'; g.fillRect(0, 0, w, 44); g.fillStyle = '#23221f'; g.fillRect(0, 44, w, 2.5); g.font = '900 23px "Arial Narrow", Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText('WARNING', 36, 24, 92); g.fillText('AVERTISSEMENT', 172, 24, 142); g.fillText('ADVERTENCIA', 358, 24, 128); for (const x of [20, 156, 342]) tri(x, 23, 20);
    g.strokeStyle = '#7e2320'; g.lineWidth = 7; g.beginPath(); g.ellipse(74, 100, 58, 44, 0, 0, 7); g.stroke(); g.strokeStyle = '#4a4741'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 116); g.lineTo(62, 116); g.lineTo(76, 84); g.lineTo(100, 92); g.moveTo(58, 104); g.arc(66, 96, 9, 0.4, 5); g.moveTo(88, 116); g.lineTo(108, 104); g.stroke(); g.strokeStyle = '#7e2320'; g.lineWidth = 6; g.beginPath(); g.moveTo(34, 70); g.lineTo(114, 130); g.stroke();
    const line = (t, x, y, s, b, m) => { g.fillStyle = '#2b2a27'; g.font = `${b ? '700 ' : ''}${s}px "Arial Narrow", Arial, sans-serif`; g.fillText(t, x, y, m); };
    line('DEATH or SERIOUS INJURY can occur', 150, 64, 17, 1, 330); ['Children 12 and under can be killed by the air bag', 'The BACK SEAT is the SAFEST place for children', 'NEVER put a rear-facing child seat in the front', 'Sit as far back as possible from the air bag', 'ALWAYS use SEAT BELTS and CHILD RESTRAINTS'].forEach((t, i) => line('• ' + t, 150, 83 + i * 15.5, 12.5, 0, 335));
    line('Risque de BLESSURES GRAVES ou MORTELLES', 18, 176, 17, 1, 400); bars(20, 192, 440, 6, 15);
    line('PELIGRO de MUERTE o SERIAS LESIONES', 18, 296, 17, 1, 380); bars(20, 311, 400, 3, 15); ['NUNCA ponga un asiento para bebé (del tipo que mira hacia atrás) adelante', 'Siéntese lo más atrás y alejado posible de la bolsa de aire', 'SIEMPRE USE los CINTURONES DE SEGURIDAD y las SUJECIONES PARA NIÑOS'].forEach((t, i) => line('• ' + t, 18, 362 + i * 16, 12.5, 0, 440));
  });
  at('belt', (w, h) => {                                         // small label: three yellow bands, two drawings (5491, 7874; its words cannot be read)
    plate(w, h, 8); for (const y of [0, 118, 180]) { g.fillStyle = '#e0ae2c'; g.fillRect(0, y, w, 22); tri(24, y + 11, 14); g.fillStyle = 'rgba(35,34,31,0.85)'; g.fillRect(40, y + 7, 150, 8); g.fillStyle = '#23221f'; g.fillRect(0, y + 22, w, 1.5); if (y) g.fillRect(0, y - 1.5, w, 1.5); }
    g.strokeStyle = '#2b2a27'; g.lineWidth = 4; g.beginPath(); g.roundRect(18, 42, 38, 58, 10); g.moveTo(66, 48); g.lineTo(66, 96); g.moveTo(26, 62); g.lineTo(48, 62); g.moveTo(194, 44); g.lineTo(206, 86); g.lineTo(228, 90); g.moveTo(208, 60); g.lineTo(222, 72); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(80, 24); g.lineTo(80, 116); g.moveTo(176, 24); g.lineTo(176, 116); g.stroke();
    bars(88, 38, 78, 6, 12); bars(14, 148, 190, 3, 10); bars(14, 210, 170, 3, 10); g.fillRect(204, 222, 26, 5); g.fillRect(204, 230, 26, 5);
  });
  // lettering of the floor liner as outlines, so it looks the same on every machine (5491): slanted block letters, 21 cm long
  at('super', (w, h) => {
    const G = { S: 'M100 0H18Q0 0 0 18V44Q0 60 18 60H64V74H0V100H82Q100 100 100 82V58Q100 40 82 40H36V26H100Z', U: 'M0 0H34V72H66V0H100V82Q100 100 82 100H18Q0 100 0 82Z', P: 'M0 0H82Q100 0 100 18V52Q100 70 82 70H34V100H0ZM34 26V46H66V26Z', E: 'M0 0H100V26H34V38H88V62H34V74H100V100H0Z', R: 'M0 0H82Q100 0 100 18V46Q100 60 88 64L100 100H64L54 68H34V100H0ZM34 26V44H66V26Z', D: 'M0 0H78Q100 0 100 22V78Q100 100 78 100H0ZM34 26V74H66V26Z', T: 'M0 0H100V28H67V100H33V28H0Z', Y: 'M0 0H36L50 30L64 0H100L67 62V100H33V62Z' };
    const n = 10.6, cw = (w - 30) / n; g.fillStyle = '#7b7e83'; let x = 22; for (const c of 'SUPER DUTY') { if (c === ' ') { x += cw * 0.6; continue; } g.save(); g.transform(cw * 0.86 / 100, 0, -0.16, (h - 34) / 100, x + 0.16 * 100 * 0.6, 17); g.fill(new Path2D(G[c]), 'evenodd'); g.restore(); x += cw; }
  });
  at('press', (w, h) => { g.strokeStyle = 'rgba(120,122,126,0.55)'; g.lineWidth = 2; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 6); g.stroke(); g.fillStyle = 'rgba(120,122,126,0.40)'; for (const [y, l] of [[56, 52], [66, 52], [84, 26]]) for (let q = 0; q < l; q += 7) g.fillRect(w / 2 - l / 2 + q, y, 4.5, 5); });      // raised lettering in the buckle's own black, unreadable in the photos
  at('cup', (w, h) => { g.strokeStyle = 'rgba(140,142,146,0.42)'; g.lineWidth = 3; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 9); g.moveTo(13, 21); g.lineTo(w - 13, 21); for (const y of [44, 72]) for (const x of [w * 0.31, w * 0.69]) { g.moveTo(x + 8, y); g.arc(x, y, 8, 0, 7); } g.stroke(); });      // on the waist between the cups (5488)
  at('grip', (w, h) => { g.strokeStyle = 'rgba(140,142,146,0.42)'; g.lineWidth = 3; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 7); g.roundRect(13, h * 0.55, w - 26, h * 0.22, 4); g.stroke(); });
}, { rough: 0.62 });
/** flat piece of that picture, w × h metres, in its local XY plane */
export function print(k, w, h, n = 1) { const g = new THREE.PlaneGeometry(w, h, n, 1), uv = g.attributes.uv, [a, b, c, d] = PRINT[k]; for (let i = 0; i < uv.count; i++) uv.setXY(i, lerp(a, c, uv.getX(i)), 1 - lerp(d, b, uv.getY(i))); const m = new THREE.Mesh(g, cabPrint()); m.name = 'print_' + k; return m; }

/**
 * The dots of the glass's black border, 2 mm apart, as one picture for the whole height: V 1 .. 1 - FADE the seven rows that thin out below the headliner's edge, then nine empty ones, so that
 * the smaller copies used from further away keep the two apart, then the even grid of clear dots beside the sensor cover (1527, 0111, 5490). From a distance both turn into an even haze, never into dashes.
 */
const ROWS = 64, FADE = 7, GRID = 16;
function dotTex() {
  const c = document.createElement('canvas'), W = 32, H = ROWS * 16; c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(0, GRID * 16, W, H);
  for (let i = 0; i < ROWS; i++) { const f = i < FADE, r = f ? 16 * Math.sqrt([0.74, 0.62, 0.49, 0.36, 0.24, 0.14, 0.06][i] / Math.PI) : 3.3; if (i >= FADE && i < GRID) continue; g.fillStyle = f ? '#fff' : '#2a2a2a'; for (let k = -1; k < 3; k++) { g.beginPath(); g.arc(8 + 16 * k + (i % 2) * 8, 8 + 16 * i, r, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export function buildOverhead(g, cab, out) {
  const cloth = mat('headliner'), plastic = mat('dashBlack'), black = PM.pocket(), put = (p, o, name, cast = false) => { o.name = name; o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; }, mesh = (p, geo, m, name, cast) => put(p, new THREE.Mesh(geo, m), name, cast);
  cloth.side = THREE.DoubleSide;
  // ---- headliner in one piece, up to a soft roll along the glass; closer rows and columns where the visors' pockets, the console's edge and the bends of the front edge are
  {
    const xs = [...Array.from({ length: 12 }, (_, i) => lerp(1.514, 2.84, i / 11)), 2.88, 2.92, 2.96, 3.00, 3.022, 3.0255, 3.0285, 3.032, 3.05, 3.09, 3.13, 3.17, 3.20, 3.2200, 3.2233, 3.2267, 3.2300, XB], T = RIM_T / ZA;
    const tz = [0, 0.04, 0.08, 0.11, 0.134, 0.150, 0.166, 0.182, 0.198, 0.2120, 0.2155, 0.2185, 0.2220, 0.240, 0.258, 0.274, 0.288, 0.302, 0.316, 0.330, 0.344, 0.358, 0.372, 0.386, 0.402, 0.425, 0.455, 0.485, 0.520].map((z) => z * T), tc = [0.550, 0.559, 0.568, 0.577, 0.586, 0.595, 0.604, 0.612, 0.6160, 0.6195, 0.6225, 0.6260, ZW].map((z) => RIM_T + (TC - RIM_T) * (z - ZA) / (ZW - ZA)), th = [...tz, ...tc];
    const side = (f) => [...th.slice(1).reverse().map((t) => f(t, -1)), ...th.map((t) => f(t, 1))], wide = (row) => { const e = (q) => { const [x, y, z] = q, k = hidden(x); return [x, y + 0.5 * k, z + Math.sign(z) * 0.7 * k]; }, a = row[0], b = row[row.length - 1]; return [e(a), a, ...row, b, e(b)]; };      // beyond the last column (its points twice: no rounding there) it goes up behind the trim over the doors
    const rows = xs.map((x) => wide(side((t, s) => { const z = zBack(t); return [x, headY(x, z) + pocket(x, z) + 0.4 * Math.max(0, z - sideZ(x) - 0.004), s * z]; })));
    for (const r of [0.10, 0.21, 0.32, 0.43, 0.55, 0.66, 0.76, 0.85, 0.93, 1, 1.25, 1.5, 1.75, 2]) rows.push(wide(side((t, s) => { const p = column(t).at(r); return [p[0], p[1], s * p[2]]; })));
    mesh(g, skin(rows, [0, -1, 0]), cloth, 'headliner');
    // flat oval pads on either side, the hands-free microphone on the driver's (5491, 7874)
    const oval = (x, z, a, b, m, name) => { const o = slab(new THREE.Shape(new THREE.EllipseCurve(0, 0, a, b).getPoints(20)), 0.006, 0.0018, m, 2), e = 0.02; o.geometry.rotateX(Math.PI / 2); o.position.set(x, headY(x, z) - 0.0022, z); o.rotation.set(Math.atan((headY(x, z + e) - headY(x, z - e)) / (2 * e)), 0, Math.atan((headY(x + e, z) - headY(x - e, z)) / (2 * e))); put(g, o, name); return o; };
    for (const s of [-1, 1]) oval(2.930, s * 0.455, 0.055, 0.029, cloth, 'headlinerPad');
    // hands-free microphone: an oval ring round a fine mesh (7874); beside the visor's rear corner a flat clip with two slots (5491, 7874), what it holds is not known
    const mic = oval(2.992, -0.3155, 0.0215, 0.0128, plastic, 'microphone'), under = (l, w, h, x, z, name, dy) => { const p = labelMesh(l, w, h); p.rotation.set(Math.PI / 2, 0, Math.PI / 2); p.position.set(x, dy, z); p.name = name; return p; };
    mic.add(under(label('micMesh', 190, 120, (k, W, H2) => { k.beginPath(); k.ellipse(W / 2, H2 / 2, W / 2 - 2, H2 / 2 - 2, 0, 0, 7); k.clip(); k.fillStyle = '#0d0d0e'; k.fillRect(0, 0, W, H2); k.fillStyle = '#6d6f73'; for (let y = 1; y < H2; y += 8) for (let x = 1; x < W; x += 8) k.fillRect(x, y, 5, 5); }, false), 0.0195, 0.0340, 0, 0, 'microphoneMesh', -0.0004));
    const clip = slab(small(0.0265, 0.0440, 0.0085, 5), 0.0070, 0.0024, plastic, 2); clip.geometry.rotateX(Math.PI / 2); clip.position.set(3.0600, headY(3.06, -0.2150) - 0.0026, -0.2150); clip.rotation.z = Math.atan((headY(3.08, -0.215) - headY(3.04, -0.215)) / 0.04); put(g, clip, 'visorClip');
    for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.0150, 0.0012, 0.0042), black); q.position.set(-0.0010, -0.0001, s * 0.0068); put(clip, q, 'visorClipSlot'); }
  }

  // ---- console: a long shallow pod, flush in the headliner. Its own frame: x forward along the face, y toward the driver, +n down into the cab
  {
    const c = new THREE.Group(); c.name = 'overheadConsole'; c.position.set(OC[0], OC[1], ZC); const f = new THREE.Vector3(Math.cos(TILT), -Math.sin(TILT), 0), up = new THREE.Vector3(Math.sin(TILT), Math.cos(TILT), 0); c.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, new THREE.Vector3(0, 0, -1), up)); g.add(c);
    const sq = (x, a, b, w) => ss(a - w, a, x) * ss(b + w, b, x), rec = (x, y) => sq(x, 0.004, 0.022, 0.0012) * sq(y, -0.027, 0.013, 0.0012);
    const n = (x, y) => -0.011 * rec(x, y) - 0.004 * ss(0.10, 0.128, Math.abs(y)) ** 2 - 0.0035 * ss(0.120, 0.140, x);
    // the glasses holder's door fills the rear half between a fine joint and the groove (7874); it hinges at the groove, its rear edge comes down (manual, p. 188)
    const leaf = (d) => fillet([[-0.1290 - d, -0.1080], [-0.1080, -0.1205 - d], [-0.0150 + d, -0.1205 - d], [-0.0150 + d, 0.1205 + d], [-0.1080, 0.1205 + d], [-0.1290 - d, 0.1080]], [0.020, 0.035, 0.0012, 0.0012, 0.035, 0.020], 5);
    mesh(c, relief(fillet([[-0.1420, -0.112], [-0.108, -0.130], [0.100, -0.130], [0.1400, -0.098], [0.1400, 0.098], [0.100, 0.130], [-0.108, 0.130], [-0.1420, 0.112]], [0.03, 0.05, 0.05, 0.035, 0.035, 0.05, 0.05, 0.03], 6), [leaf(0.0007)], n, { roll: 0.0016, rollOuter: 0.0065, skirt: -0.035, holeSkirt: (x, y) => n(x, y) - 0.0060, cell: 0.021, k: 3, step: 0.03, fine: (x, y) => (x > -0.006 && x < 0.034 && y > -0.038 && y < 0.024) }), plastic, 'overheadPod', true);
    const plate = (x, y, w, h, r, d, m, name, z = 0) => { const o = slab(small(w, h, r), d, Math.min(0.0012, d * 0.35), m, 1); o.geometry.rotateY(Math.PI); o.position.set(x, y, -z); put(c, o, name); return o; };   // z: how far it stands out of the face
    {
      const H = out.glassesHolder = new THREE.Group(), D = new THREE.Group(), lin = PM.pocket(), X = -0.0150, tub = fillet([[-0.1130, -0.1000], [-0.0290, -0.1000], [-0.0290, 0.1000], [-0.1130, 0.1000]], 0.022, 5), box = fillet([[-0.1300, -0.1210], [X + 0.0010, -0.1210], [X + 0.0010, 0.1210], [-0.1300, 0.1210]], 0.012, 3); H.name = 'glassesHolder'; H.position.x = X; D.position.x = -X; H.add(D); c.add(H);
      mesh(D, relief(leaf(-0.0007), [], n, { roll: 0.0016, skirt: (x, y) => n(x, y) - 0.0035, cell: 0.021, k: 3, step: 0.03 }), plastic, 'glassesDoor', true);
      const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.0034, 0.098, 4, 10), TM.chrome()); b.position.set(-0.0760, 0.0040, -0.0012); put(D, b, 'binPull');
      // the lined tray that swings with it, and the dark box over it (inferred)
      const M = -0.0710, wall = (P, za, zb, s, closed) => skin([...P, P[0]].map(([x, y]) => [[x, y, za], [x, y, zb], ...(closed ? [[M, 0, zb]] : [])]), (p) => [s * (p[0] - M), s * p[1], 0]);
      mesh(D, wall(tub, 0.0300, 0.0045, -1, true), lin, 'glassesTray'); { // its outside is a wall of its own, 1.5 mm further out, with a rim: in the same place as the inside the two fought for every pixel (owner, 2026-12-31: "shimmering strangeness")
        const t = 0.0015, far = fillet([[-0.1130 - t, -0.1000 - t], [-0.0290 + t, -0.1000 - t], [-0.0290 + t, 0.1000 + t], [-0.1130 - t, 0.1000 + t]], 0.022 + t, 5); mesh(D, skin([...far, far[0]].map(([x, y], i) => { const [a, b] = tub[i % tub.length]; return [[a, b, 0.0300], [x, y, 0.0300], [x, y, 0.0030]]; }), (p) => [p[0] - M, p[1], 0]), lin, 'glassesTrayOuter'); } mesh(c, wall(box, 0.0030, 0.0460, -1, true), lin, 'glassesHousing');
    }
    plate(0.0130, -0.0070, 0.0165, 0.0380, 0.0020, 0.003, black, 'sliderPocket', -0.0090); out.sliderSwitch = plate(0.0100, -0.0070, 0.0070, 0.0130, 0.0020, 0.006, plastic, 'slider', -0.0040);      // opens and closes the rear window (manual, p. 122)
    // chrome-framed panel with the two map lamps and their switches; ahead of it the black bar with the airbag lamp between two slotted grilles
    { const fr = small(0.0522, 0.1852, 0.0036); fr.holes.push(small(0.0490, 0.1820, 0.0026)); const satin = TM.chrome().clone(); satin.name = 'mapLampFrame'; satin.roughness = 0.42; satin.color.setHex(0x8b8e93); const o = slab(fr, 0.005, 0.0008, satin, 1);      // a bead of 1.6 mm: mirror-bright it broke up into flickering dashes
       o.geometry.rotateY(Math.PI); o.position.set(0.0632, 0.0025, -0.0014); put(c, o, 'mapLampFrame'); }
    plate(0.0632, 0.0025, 0.0494, 0.1824, 0.0026, 0.004, DM.key(), 'mapLampPanel', 0.0002);
    // beside each lamp a small light that shows where it is, and two keys one behind the other (5490); which key does what is on the drawing on p. 118 of the manual: the rear ones work the lamp beside them, the
    // front ones all lamps and whether the lamps follow the doors
    const legend = (l, w, h, x, y, z, name) => { const t = labelMesh(l, w, h); t.position.set(x, y, -z); t.rotation.set(0, Math.PI, 0); t.rotation.order = 'ZYX'; t.rotation.z = Math.PI / 2; return put(c, t, name); };
    out.overhead = {}; for (const [id, x, y] of [['mapLeft', 0.0522, 0.0205], ['allLamps', 0.0742, 0.0205], ['mapRight', 0.0522, -0.0300], ['doorLamp', 0.0742, -0.0300]]) { out.overhead[id] = plate(x, y, 0.0196, 0.0220, 0.0020, 0.004, DM.key(), 'mapLampSwitch', 0.0012); legend(label(id, 84, 70, ICON[id]), 0.0120, 0.0100, x, y, 0.0017, 'mapLampIcon'); }
    for (const y of [0.0361, -0.0458]) legend(label('mapDot' + (y > 0), 20, 20, (k) => { k.beginPath(); k.arc(10, 10, 7, 0, 7); k.fill(); }), 0.0026, 0.0026, 0.0632, y, 0.0006, 'mapLampDot');
    out.lamps = {}; for (const [k, y] of [['mapL', 0.0584], ['mapR', -0.0681]]) { const o = slab(small(0.0200, 0.0360, 0.0030), 0.004, 0.0008, null, 1); o.geometry.rotateY(Math.PI); o.position.set(0.0632, y, -0.0016); c.add(o); o.name = k; out.lamps[k] = o; }
    plate(0.1085, 0.0025, 0.0250, 0.1000, 0.0040, 0.004, DM.key(), 'overheadBar', 0.0004);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.0270 - (i > 6 ? (i - 6) * 0.004 : 0), 0.0024, 0.0016), black); o.position.set(0.1080 - (i > 6 ? (i - 6) * 0.0015 : 0), 0.0025 + s * (0.0580 + i * 0.0047), 0.0006); put(c, o, 'overheadGrille'); }
    legend(label('airbagLamp', 300, 48, (k, w, h) => { k.fillStyle = '#4b86ff'; k.font = '700 34px "Arial Narrow", Arial'; k.fillText('PASSENGER AIRBAG', w / 2, h / 2 + 2, w - 8); }), 0.0330, 0.0053, 0.1085, 0.0230, 0.00095, 'airbagLamp'); legend(label('airbagOff', 210, 60, ICON.airbagOff), 0.0260, 0.0074, 0.1085, -0.0215, 0.00095, 'airbagOff');
  }

  // ---- lamp over the rear bench (manual, p. 118: "above the rear seat", pressed to switch it): two frosted lenses in a flat black frame, a key between them. Its shape is inferred
  {
    const X = 1.980, L = new THREE.Group(), e = 0.03; L.name = 'rearLamp'; L.position.set(X, headY(X, 0) + 0.0010, 0); L.rotation.z = Math.atan((headY(X + e, 0) - headY(X - e, 0)) / (2 * e)); g.add(L);
    const flat = (w, h, r, d, b, m, x, z, y, name) => { const o = slab(small(w, h, r, 5), d, b, m, 2); o.geometry.rotateX(Math.PI / 2); o.position.set(x, y, z); return put(L, o, name); };
    flat(0.0860, 0.1760, 0.0160, 0.0120, 0.0040, plastic, 0, 0, -0.0060, 'rearLampFrame'); out.lamps.dome = [-1, 1].map((s) => flat(0.0600, 0.0560, 0.0080, 0.0050, 0.0016, null, 0, s * 0.0480, -0.0076, 'rearLampLens'));
    out.overhead.rear = flat(0.0340, 0.0260, 0.0040, 0.0050, 0.0014, DM.key(), 0, 0, -0.0078, 'rearLampKey'); const t = labelMesh(label('rearLamp', 84, 70, ICON.allLamps), 0.0120, 0.0100); t.rotation.set(Math.PI / 2, 0, Math.PI / 2); t.position.y = -0.0081; put(L, t, 'mapLampIcon');
  }

  // ---- sensor cover: one moulded pod between headliner and glass, its underside nearly level, with a wide hollow and in the middle of that a flat wedge framed by a fine line; slots in the hollow's slope
  // on the driver's side (5490, 7874, 0111). Its own frame: x forward along its face, y toward the driver, +n down into the cab
  {
    const X = 3.460, tilt = 0.065, yb = (x) => 1.8715 - tilt * (x - 3.385), c = new THREE.Group(); c.name = 'sensorPod'; c.position.set(X, yb(X), 0); c.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(Math.cos(tilt), -Math.sin(tilt), 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(Math.sin(tilt), Math.cos(tilt), 0))); g.add(c);
    const L = (P) => P.map(([x, z]) => [x - X, -z]), out = fillet(L([[3.385, -0.158], [3.480, -0.155], [3.522, -0.137], [3.5355, -0.117], [3.5405, -0.050], [3.5405, 0.050], [3.5355, 0.117], [3.522, 0.137], [3.480, 0.155], [3.385, 0.158]]), [0.012, 0.06, 0.035, 0.022, 0.2, 0.2, 0.022, 0.035, 0.06, 0.012], 6);
    const hollow = sdf([fillet(L([[3.398, -0.132], [3.398, 0.114], [3.560, 0.086], [3.560, -0.104]]), 0.030, 6)]), wedge = fillet(L([[3.420, -0.035], [3.420, 0.020], [3.494, 0.032], [3.494, -0.047]]), 0.004, 3), wd = sdf([wedge]), wide = (x) => lerp(0.158, 0.146, ss(-0.02, 0.07, x));
    const soft = (t) => { const q = Math.min(1, Math.max(0, t)); return q * (1.5 - 0.5 * q * q); };      // deepest at its rear, rising to the front rim: that slope carries the slots
    const n = (x, y) => { const h = -0.0190 * ss(-0.002, 0.040, hollow(x, y)) * soft((0.048 - x) / 0.080), top = lerp(-0.0080, -0.0008, ss(-0.046, 0.034, x)), e = Math.max(0, 1 - (wide(x) - Math.abs(y)) / 0.034), q = Math.sqrt(Math.max(0, 1 - Math.min(1, e) ** 2)); return lerp(h, Math.max(h, top), ss(-0.024, 0, wd(x, y))) - lerp(0.030, 0.0015, ss(-0.055, 0.070, x)) * (1 - q); };
    const depth = (x, y) => { const p = x + X; let a = 0.5, b = 1; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (glassAt(-y, m)[0] > p) a = m; else b = m; } return -Math.max(0.001, Math.min(0.050, glassAt(-y, a)[1] - (PANE + 0.0015) / 0.85 - yb(p))); };      // its side wall ends 1.5 mm short of the pane's inner face
    mesh(c, relief(out, [], n, { roll: 0.0075, skirt: depth, cell: 0.020, k: 3, step: 0.012, fine: (x, y) => hollow(x, y) > -0.010 && x < 0.060 && (wd(x, y) < 0.010 || hollow(x, y) < 0.03) }), plastic, 'sensorCover', true);
    const on = ([x, y], d) => [x, y, -(n(x, y) + d)], loop = dense(wedge, 0.012, true).map((p) => on(p, 0)); put(c, new THREE.Mesh(bead(loop.map(([x, y, z]) => [x, y, -z]), 0.0006, { seg: 5, per: 1, closed: true }), black), 'sensorPanelLine');
    [5, 9, 13, 16, 17, 17, 15, 12, 8, 4].forEach((h, i) => { const y = 0.1200 - i * 0.0052, x = lerp(3.490, 3.436, i / 9) - X, k = h * 0.00092; const P = [-1, 0, 1].map((q) => { const [a, b, z] = on([x + q * k, y], -0.0002); return [a, b, -z]; }); put(c, new THREE.Mesh(bead(P, 0.0013, { seg: 5, per: 2 }), black), 'sensorSlot'); });
  }
  // ---- the glass's dots: a band that thins out below the headliner's edge, and the even grid on either side of the cover (1527, 0111). Two-sided as two skins: one more kind of material would be one more shader
  {
    const dots = PM.thread().clone(); dots.name = 'glassDots'; dots.color.set(0x050506); dots.alphaMap = dotTex(); dots.side = THREE.FrontSide;
    const P = 0.002, row = 1 / ROWS, lay = (rows) => { for (const [d, dir] of [[0.0048, -1], [0.0044, 1]]) { const geo = skin(rows.map((r) => r.map(([z, v]) => { return paneAt(0.5 + z / (2 * glassPoint(1, v)[2]), v, d); })), [dir, 0, 0]), uv = geo.attributes.uv; rows.flat().forEach(([, , a, b], i) => uv.setXY(i, a, 1 - b)); mesh(g, geo, dots, 'glassDots').castShadow = false; } };
    const SV = 0.92;                                               // metres of glass per 1 of v, near enough
    for (const s of [-1, 1]) {
      const T = Array.from({ length: 38 }, (_, i) => lerp(0.17 / ZA * RIM_T, 0.925, i / 37)); let l = 0, q = null;
      lay(T.map((t) => { const p = glassAt(...headRim(t)); if (q) l += Math.hypot(...p.map((x, k) => x - q[k])); q = p; const w = FADE * P * (1 - ss(0.76, 0.93, t)); return [0, 0.5, 1].map((b) => { const [z, v] = rimOff(t, rimBlack(t) + b * w); return [s * z, v, l / (2 * P), b * FADE * row]; }); }));
      const v1 = 0.8078, h = (v1 - PATCH.v0) * SV, r1 = 0.016, N = 14, grid = [];      // beside the cover: from the solid black out to a line with rounded corners
      for (let i = 0; i <= N; i++) { const a = i <= 8 ? i / 8 * 0.80 : 0.80 + 0.20 * Math.sin((i - 8) / (N - 8) * Math.PI / 2), y = a * h, v = v1 - y / SV, low = h - y, r = low < r1 ? r1 - Math.sqrt(Math.max(0, r1 * r1 - (r1 - low) ** 2)) : 0, top = y < 0.012 ? 0.012 - Math.sqrt(Math.max(0, 0.000144 - (0.012 - y) ** 2)) : 0, z0 = Math.min(PATCH.solid(v), lerp(0.110, 0.146, ss(0, 0.024, low))) - 0.003, z1 = PATCH.dots(v) - r + top; grid.push([0, 0.5, 1].map((b) => { const z = lerp(z0, z1, b); return [s * z, v, z / (2 * P), (GRID + 0.5 + y / P) * row]; })); }
      lay(grid);
    }
  }

  // ---- mirror on its foot: black bezel, satin housing tapering to the back; the foot is a plate on the glass with a block on it, just below the cover's front edge, the cable a braided sleeve (7874, 5490, 0111)
  {
    const y = 1.7930, x = 3.4600, r = new THREE.Group(); r.name = 'rearViewMirror'; r.position.set(x, y, -0.0200); r.rotation.y = -0.173; g.add(r);   // turned 10° to the driver (7874, 5490)
    const ring = (w, h, R, k) => roundedRectShape(w, h, R).getPoints(k).map((p) => [p.x, p.y]), P = [[0.0, 0.244, 0.060, 0.013], [-0.0016, 0.250, 0.066, 0.015], [0.0030, 0.256, 0.0720, 0.017]];
    const sweep = (L, m, name) => { const rows = L.map(([d, w, h, R]) => { const q = ring(w, h, R, 6); q.push(q[0]); return q.map(([a, b]) => [d, b, a]); }); return mesh(r, skin(rows, (p) => [-0.2, p[1], p[2]]), m, name, true); };
    sweep(P, PM.piano(), 'mirrorBezel'); sweep([P[2], [0.0062, 0.2575, 0.0735, 0.0175], [0.0170, 0.2560, 0.0720, 0.0175], [0.0290, 0.2440, 0.0620, 0.020], [0.0350, 0.2200, 0.0440, 0.018], [0.0365, 0.12, 0.012, 0.005]], TM.decalGrey(), 'mirrorHousing');
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.2425, 0.0585), new THREE.MeshStandardMaterial({ name: 'mirror', color: 0xcfd6dc, metalness: 1, roughness: 0.02 })); gl.material.userData.unique = true; gl.name = 'rearViewGlass'; gl.userData.noMerge = true; gl.rotation.y = -Math.PI / 2; gl.position.set(0.0004, 0, 0); r.add(gl);
    const V = (p) => new THREE.Vector3(...p), zf = -0.005, vf = 0.686, u = 0.5 + zf / (2 * glassPoint(1, vf)[2]), a = V(paneAt(u, 0.716, 0)), b = V(paneAt(u, 0.656, 0)), dn = b.clone().sub(a).normalize(), nI = V(paneNormal(u, vf)).negate(), T = 0.004;      // glued to the inside of the pane (user, 645): the plate's face touches it, everything else lies behind the plate
    const f = new THREE.Group(); f.name = 'mirrorMount'; dn.addScaledVector(nI, -dn.dot(nI)).normalize(); f.position.set(...paneAt(u, vf, PANE + 0.0002)); f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dn, nI.clone().cross(dn), nI)); g.add(f);
    const plate = slab(small(0.066, 0.044, 0.008), T, 0.0012, black, 2); plate.position.z = T; put(f, plate, 'mirrorPlate'); const block = slab(small(0.050, 0.030, 0.006), 0.0200, 0.0050, plastic, 3); block.position.set(-0.005, 0, T + 0.0185); put(f, block, 'mirrorBlock');
    f.updateMatrix(); const p0 = V([-0.012, 0, 0.018]).applyMatrix4(f.matrix), p1 = V([x + 0.034, y + 0.004, -0.0140]); put(g, cylinderBetween(p0.toArray(), p1.toArray(), 0.0080, plastic, { radialSegments: 14 }), 'mirrorStem');
    const t0 = V([3.5330, 1.8640, 0.030]), t1 = V([x + 0.020, 1.8240, 0.012]), tm = t0.clone().lerp(t1, 0.45); tm.y -= 0.004; put(g, new THREE.Mesh(bead([t0, tm, t1].map((p) => [p.x, p.y, -p.z]), 0.0026, { seg: 7, per: 4 }), DM.dull()), 'mirrorCable');
  }

  // ---- visors: thin padded boards lying in their pockets, hinged along the front; clips at the inner front corners, at the outer ones a cut-out with the hinge's plate and rod (1524)
  // Each carries a vanity mirror on the face that lies against the headliner while the visor is up: a shallow black frame round the glass, a lid lying on it, hinged along its upper edge (user, with a picture
  // of another car's). No photo shows a visor folded down, so size, place and lid are inferred; no lamps beside the glass, as none can be seen. `out.vanities`: { g, lid, glass } for controls.js
  out.visors = []; out.vanities = [];
  for (const s of [-1, 1]) {
    const xm = (VIS.x0 + VIS.x1) / 2, zm = s * (VIS.z0 + VIS.z1) / 2, y = (x) => headY(x, zm) + 0.0005, a = Math.atan((y(VIS.x1) - y(VIS.x0)) / (VIS.x1 - VIS.x0)), w = VIS.x1 - VIS.x0, h = VIS.z1 - VIS.z0;
    const RX = 0.0060, RY = 0.0045, v = new THREE.Group(); v.position.set(VIS.x1 - RX, y(VIS.x1) + RY, zm); g.add(v); const t = new THREE.Group(); t.rotation.z = a; t.position.set(RX, -RY, 0); v.add(t);      // it turns about its rod, which runs inside its front edge
    const lean = (headY(xm, s * VIS.z1) - headY(xm, s * VIS.z0)) / h * s; v.rotation.x = -Math.atan(lean);
    const b = slab(shapeFrom(fillet([[-w, -h / 2], [0, -h / 2], [0, h / 2 - 0.074], [-0.044, h / 2 - 0.046], [-0.050, h / 2], [-w, h / 2]].map(([a, c]) => [a, s * c]), [0.022, 0.016, 0.020, 0.018, 0.010, 0.022], 6)), 0.0125, 0.0045, cloth, 3); b.geometry.rotateX(Math.PI / 2); b.position.y = -0.0015; put(t, b, 'visorBoard', true);
    const lab = (k, x, z, W, H) => { const p = print(k, W, H); p.rotation.set(Math.PI / 2, 0, Math.PI / 2); p.position.set(x - VIS.x1, -0.0017, z - zm); t.add(p); };   // header toward the rear, as the folded-up visor shows it (5490, 5491, 7874)
    lab('warn', 3.1150, s * (s < 0 ? 0.4700 : 0.3800), 0.168, 0.138); if (s < 0) lab('belt', 3.1420, -0.3000, 0.075, 0.075);
    const c = slab(small(0.034, 0.014, 0.006), 0.011, 0.003, plastic, 2); c.geometry.rotateX(Math.PI / 2); c.position.set(3.2190, headY(3.219, 0.216) - 0.0065, s * 0.2160); put(g, c, 'visorClip');
    const hz = s * 0.5780, hx = 3.1930, pl = slab(shapeFrom(fillet([[-0.021, -0.020], [0.022, -0.020], [0.022, 0.021], [-0.021, 0.021]], [0.004, 0.014, 0.004, 0.004], 4).map(([a, c]) => [a, s * c])), 0.007, 0.0018, plastic, 2); pl.geometry.rotateX(Math.PI / 2); pl.position.set(hx, headY(hx, hz) - 0.0015, hz); pl.rotation.z = a; put(g, pl, 'visorHinge');
    const rod = (z) => [v.position.x, v.position.y + lean * (s * z - zm), s * z]; put(g, cylinderBetween(rod(0.5720), rod(0.4900), 0.0030, plastic, { radialSegments: 10 }), 'visorHinge');
    out.visors.push(v);
    {
      const m = new THREE.Group(), lid = new THREE.Group(), W = 0.200, H = 0.096, hx = H / 2 - 0.0046, hy = 0.0036, black2 = DM.satin(), up = (geo) => geo.rotateX(-Math.PI / 2), ring = small(H, W, 0.010, 5); m.name = 'visorVanity'; m.position.set(-0.0860, 0.0110, 0); t.add(m);      // on the board's upper face
      ring.holes.push(new THREE.Path(fillet([[-0.0350, -0.0850], [0.0310, -0.0850], [0.0310, 0.0850], [-0.0350, 0.0850]], 0.004, 4).map((p) => new THREE.Vector2(...p))));
      const rod = new THREE.CylinderGeometry(0.0020, 0.0020, 0.186, 10); rod.rotateX(Math.PI / 2); rod.translate(hx, hy, 0); rod.deleteAttribute('uv');
      put(m, new THREE.Mesh(mergeGeometries([up(slab(ring, 0.0042, 0.0014, black2, 2).geometry).translate(0, 0.0032, 0), rod]), black2), 'vanityFrame', true);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.0665, 0.1705), new THREE.MeshStandardMaterial({ name: 'mirror', color: 0xcfd6dc, metalness: 1, roughness: 0.02 })); gl.material.userData.unique = true; gl.userData.noMerge = true; gl.rotation.x = -Math.PI / 2; gl.position.set(-0.0020, 0.0004, 0); put(m, gl, 'vanityGlass');
      // the lid lies on the frame, whose border shows all round it, and swings up and out about the rod
      lid.name = 'vanityLid'; lid.position.set(hx, hy, 0); m.add(lid); const L = H - 0.0082, B = W / 2 - 0.0036;
      put(lid, new THREE.Mesh(up(slab(shapeFrom(fillet([[-L, -B], [-0.0025, -B], [-0.0025, B], [-L, B]], [0.0072, 0.0015, 0.0015, 0.0072], 5)), 0.0024, 0.0010, black2, 2).geometry).translate(0, 0.0021, 0), black2), 'vanityLidPanel', true);
      out.vanities.push({ g: m, lid, glass: gl });
    }
  }
}
