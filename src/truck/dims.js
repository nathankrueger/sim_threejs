// F-350 DRW crew-cab dimensions (meters, world frame). Everything visible in
// the side silhouette comes from TRUCK in layout.js, which the coordinator
// traced from Ford's orthographic line drawing (IMG_5419): profileSide (bumper →
// hood → windshield → roof → cab back), door shut lines, sloped beltline,
// arches, grille, lamps and bumper heights. Wheel/track/overhangs are Ford spec.
import { TRUCK } from '../layout.js';

const P = TRUCK.profileSide;
const ws = TRUCK.windshieldBase, wt = TRUCK.windshieldTop;

/** Interpolate y along a polyline of [x, y] points (any x order). */
const inOrder = new Map();      // sorted once: the roof and the hood ask a hundred thousand times
function polyY(pts, x) {
  let a = inOrder.get(pts); if (!a) inOrder.set(pts, a = [...pts].sort((p, q) => p[0] - q[0]));
  if (x <= a[0][0]) return a[0][1];
  if (x >= a[a.length - 1][0]) return a[a.length - 1][1];
  for (let i = 1; i < a.length; i++) if (x <= a[i][0]) { const t = (x - a[i - 1][0]) / (a[i][0] - a[i - 1][0]); return a[i - 1][1] + (a[i][1] - a[i - 1][1]) * t; }
  return a[a.length - 1][1];
}
const iHoodLead = P.findIndex((p) => p[0] === TRUCK.hoodLeadX);
const iCowl = P.findIndex((p) => p[0] === ws.x);
const iWsTop = P.findIndex((p) => p[0] === wt.x);
/** Hood centerline height (leading edge → cowl), from the traced silhouette. */
/** Corner-cutting smoothing: the drawing trace is a polyline, sheet metal isn't (endpoints kept). */
function smooth(pts, n = 3) { for (let k = 0; k < n; k++) { const q = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if (i > 0) q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]); if (i < pts.length - 2) q.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(pts[pts.length - 1]); pts = q; } return pts; }
export const hoodLine = smooth(P.slice(iHoodLead, iCowl + 1), 4);
/** Roof centerline (windshield top → cab back corner). */
export const roofLine = smooth(P.slice(iWsTop, P.length - 1), 4);
export const hoodTopY = (x) => polyY(hoodLine, x);
export const roofTopY = (x) => polyY(roofLine, x);
const beltF = TRUCK.beltlineY.front, beltR = TRUCK.beltlineY.rear;

export const D = {
  ...TRUCK,
  wheelY: TRUCK.tire.radius,
  frontArch: { a: TRUCK.frontArch.radius, top: TRUCK.frontArch.topY },
  // with the camper on, the lip sits 59 cm above the wheel's middle (5683, 9458, 2824, 5546, 8489: 0.580 to 0.597); 1.06 was the empty truck of drawing 5419
  rearArch: { a: 0.53, top: 0.993, base: 0.570 },
  // ---- front clip
  bumperFrontX: 5.44, bumperBackX: 5.27, bumperTopY: TRUCK.frontBumper.topY, bumperChromeBotY: 0.55, bumperBotY: 0.46,
  grilleX: TRUCK.grille.x - 0.004, grilleHalfW: 0.615, grilleTop: TRUCK.grille.topY, grilleBot: TRUCK.grille.bottomY,
  headlightInnerZ: 0.625, headlightOuterZ: 0.985, headlightTop: TRUCK.headlamp.topY, headlightBot: TRUCK.headlamp.bottomY,
  hoodRearX: ws.x + 0.03, hoodRearY: hoodTopY(ws.x + 0.03), hoodLeadX: TRUCK.hoodLeadX, hoodFrontY: TRUCK.hoodFrontY, hoodHalfW: 0.83,
  fenderHalfW: 1.005, fenderRearX: TRUCK.frontDoorX + 0.004,   // 4 mm shut line to the front door
  // ---- cab
  // Cab cross-section solved from 1957, 5546, 8489 and 9575 together (wheel lips from Ford's track and tyre widths): doors 0.97 m from
  // the middle, 0.88 at the belt, 0.67 at the roof edge; the rear view in drawing 5419 gives 0.87 and 0.69
  cabHalfW: 0.972, rockerY: TRUCK.rockerY, doorBotY: TRUCK.rockerY + 0.028,
  beltF, beltR, beltY: (beltF + beltR) / 2,      // beltY = pivot height for the leaned-in glass
  sideGlassTopY: TRUCK.sideGlassTopY, roofRailY: TRUCK.sideGlassTopY + 0.03, roofRailHalfW: 0.655, roofHalfW: 0.585,
  frontDoor: [TRUCK.bPillarX + 0.002, TRUCK.frontDoorX],   // [rear edge, leading edge]; one 4 mm shut line at the B-pillar
  rearDoor: [TRUCK.rearDoorX, TRUCK.bPillarX - 0.002],
  cabBackX: TRUCK.cabBackX,
  windshield: { bx: ws.x, by: ws.y, tx: wt.x, ty: wt.y, bw: 0.805, tw: 0.625 },
  tumble: Math.atan(0.405),
  // ---- bed. The rail runs level with the side windows' lower edge (drawing 5419, 6810, 9458: 1.41 to 1.44 m; the layout had it 9 cm higher)
  bed: { ...TRUCK.bed, railY: 1.445 },
  bedOuterHalfW: 0.997, flareHalfW: 1.238, bedFrontOuterX: 1.405, bedRearOuterX: -1.205, bedBotY: 0.6,
  bedSillX: -1.112,                                  // the sill under the bed floor's rear edge stands 9 cm further in than the bed sides end (5911, 6070, user): bumper deck, floor plate and frame meet it there
  flareX: [-0.875, 0.95], flareTopY: 1.30,           // 6810, 6070, 0232: behind the fender 14 cm of plain bed side up to the lamp
  rearBumper: { frontX: -1.165, backX: TRUCK.rearBumperX, topY: 0.785, botY: 0.53 }, // Ford: rear overhang 52.0"
  // ---- running boards / frame
  boardX: [1.590, 3.715],                      // caps included (0230, 7811, 6271)
  frameHalfW: 0.475, frameTopY: 0.74, frameBotY: 0.52,
  hx: TRUCK.seats.driver.x,
  eye: TRUCK.seats.driverEye,
};
const ssd = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/**
 * Belt line (bottom of the side glass / top of the door skins) at x. Rear door:
 * rises 2 cm from the B-pillar (the kick at its rear end is part of GHO.rear). Front door: level, then the
 * Super Duty S-dip: a long soft one, 9–10 cm down over 46 cm, centred half a metre
 * ahead of the B-pillar (measured on 6810 outside and 5488 inside), then level to the mirror sail.
 */
export function beltAt(x) {
  const bp = TRUCK.bPillarX;
  if (x <= bp) { const t = Math.min(1, (bp - x) / 0.72); return beltF + 0.019 * (1 - (1 - t) * (1 - t)); }   // 6810: 12 mm up in the first 30 cm, level from there to the kick
  return beltF - 0.002 * (x - bp) / (TRUCK.frontDoorX - bp) - beltDip(x);
}
/** Front sill traced on 9458, 5546, 5683 and 6810: level behind, an 86 mm drop between x 2.92 and 3.26 (straight at 20° in its middle, 25 cm radius at both ends), level again to the sail. */
function beltDip(x) {
  const m = 0.358, a = 2.917, b = 3.007, c = 3.142, d = 3.260, up = (q) => (q <= a ? 0 : q < b ? (q - a) ** 2 / (2 * (b - a)) : (b - a) / 2 + q - b), over = q => (q <= c ? 0 : q < d ? (q - c) ** 2 / (2 * (d - c)) : (d - c) / 2 + q - d);
  return m * (up(x) - over(x));
}

/**
 * Front fender cross-section (outward offset, m) at height y: tuck-under toward the rocker, a crisp lower crease (yL), a slightly
 * waisted door face, the crisp Super Duty shoulder crease at handle height (yS)
 * and tumblehome above it, leaning in toward the glass.
 */
export const SIDE = { yL: 0.80, yS: 1.255 };
export function sideS(y) {
  const { yL, yS } = SIDE;
  if (y <= yL) { const d = yL - y; return -0.11 * d - 0.30 * d * d; }
  if (y >= yS) { const d = y - yS; return 0.007 - 0.12 * d - 0.15 * d * d; }
  const h = yS - yL, t = (y - yL) / h, t2 = t * t, t3 = t2 * t;   // cubic Hermite, slopes -0.05 → +0.06
  return (t3 - 2 * t2 + t) * (-0.05 * h) + (-2 * t3 + 3 * t2) * 0.007 + (t3 - t2) * (0.06 * h);
}
/** Greenhouse (DLO) plane: every door frame, glass, B/C-pillar and A-pillar edge lies on it. */
export const GH = { z0: -0.1153 };                   // outward offset at the belt pivot (D.beltY)
export const ghZ = (y) => D.cabHalfW + GH.z0 - (y - D.beltY) * Math.tan(D.tumble);

/** Front fender's top edge and shoulder radius beside the A-pillar's foot (9458, 1957). */
export const fenderTopY = (x) => HOOD.dome.y(x);
export const fenderR = () => 0.012;
/**
 * Painted outer surface of the doors and pillars: bodyS below the belt, then parallel to the glass, 15 mm outside it. The doors stand upright up to 1.2 m and bend in over a
 * shoulder of their own right under the belt (SH: where it starts, where the glass's plane takes over, how it gathers): the B-pillar shut line in 1957, 5546 and 7811 is straight up to 1.3 m
 * and leans in by 7 cm over the last 13, and in 9458 the sky stands in one bright band of 8 cm that follows the belt down its dip, the trees in a dark one under it, the ground below.
 */
const YG = 1.4635, YW = 1.05, BELT_IN = 0.1003, TT = Math.tan(D.tumble), SH = { y0: 1.175, y1: 1.4395, p: 2.5 };
const shoulder = (y, x) => {
  const { y0, p } = SH, w = 0.010 + 0.035 * (1 - ssd(1.60, 1.95, x) + ssd(3.50, 3.74, x)), y1 = SH.y1 - beltDip(x), h = y1 - y0, A = BELT_IN - (YG - y1) * TT, plane = -BELT_IN - (y - YG) * TT; if (y <= y0) return 0; if (y >= y1 + w) return plane;
  const f = (v) => -A * ((v - y0) / h) ** p; if (y <= y1 - w) return f(y);
  const a = y1 - w, t = (y - a) / (2 * w), u = 1 - t, m = -A * p / h * ((a - y0) / h) ** (p - 1) * 2 * w; return (1 + 2 * t) * u * u * f(a) + t * u * u * m + t * t * (3 - 2 * t) * (-BELT_IN - (y1 + w - YG) * TT) + t * t * u * TT * 2 * w;      // the two slopes run into each other over 2 cm, hidden under the belt's moulding, and over 9 cm where there is none
};
/**
 * Doors and cab quarters, offset from cabHalfW. Section read off the B-pillar shut line in 1957 and 5546, heights on 9458, 5546, 5683 and 6810:
 * from the bottom edge out by 11 degrees to a small S-shaped step (CR), 6 mm inward over 15 mm of height, which faces the sky and draws a thin light line
 * along both doors (5484, 9458, 6810); upright from there to a ridge at yL; above it a facet
 * leaning in by 16 degrees, 9 cm high, that catches the sky; its upper line is a narrow valley under the door panel's rolled lower edge. At the
 * front of the front door that line runs down to 2 cm over the ridge and on across the fender. The bed side carries the same lines (bedS).
 */
export const BAND = { t: 0.894, cove: 0.014, m: 0.285, w: 0.005, h: mono([[1.5, 0.094], [2.3, 0.094], [2.6, 0.092], [2.9, 0.0905], [3.1, 0.088], [3.3, 0.0845], [3.42, 0.082], [3.5, 0.0785], [3.55, 0.0725], [3.6, 0.061], [3.65, 0.0445], [3.7, 0.029], [3.75, 0.0198], [3.8, 0.019], [4.6, 0.019]]) };
/** Bend of a straight line at d = 0, rounded over ± w: 0 before it, d after it. */
const bend = (d, w) => (d <= -w ? 0 : d >= w ? d : (d + w) ** 2 / (4 * w));
/** The step low on the doors: from y1 down to y0 the skin comes out by `out`; `up`, `in`: slopes above and below it; rows: heights the meshes keep a row of points on. */
export const CR = { y1: 0.6645, y0: 0.6495, out: 0.006, up: 0.06, in: 0.20, w: 0.004, rows: [0.6455, 0.6495, 0.6532, 0.6570, 0.6608, 0.6645] };
const lowStep = (y, amp, w) => CR.out * amp * ssd(CR.y1, CR.y0, y) - (CR.in - CR.up) * bend(CR.y0 - y, w);
const ridge = (x) => 0.012 - 0.008 * ssd(3.35, 3.72, x);
export function bodyS(y, x = 2) {
  if (y >= YW) return shoulder(y, x);
  const { m, w, cove } = BAND, R = ridge(x), d = y - SIDE.yL, a = CR.up;
  if (d < w) return R + a * d + lowStep(y, 1 - ssd(3.785, 3.835, x), CR.w) - (m + a) * bend(d, w);      // on the front fender the step ends in a small pit (5484)
  const b = BAND.h(x), V = R - m * b; if (d <= b) return R - m * d;
  const lip = 0.0045 * Math.min(1, b / 0.09), H = (t, h, p, q, u, v) => (2 * t ** 3 - 3 * t * t + 1) * p + (t ** 3 - 2 * t * t + t) * h * u + (3 * t * t - 2 * t ** 3) * q + (t ** 3 - t * t) * h * v;
  if (d <= b + cove) return H((d - b) / cove, cove, V, V + lip, 0.05, 0.045);
  const y1 = SIDE.yL + b + cove, h = YW - y1; return H((y - y1) / h, h, V + lip, 0, 0.045 * Math.min(1, b / 0.09), 0);
}
/**
 * The same lines on the bed side, offset from bedOuterHalfW. Facet height: 5 cm on the plain side, deeper over the step's sloping frame, where it meets the
 * doors' (6810, 9458); on the fender's side face it closes up to little more than a hairline, as on the front fender (7811, 6810, 6070).
 */
const bedFacet = (x) => 0.054 + 0.043 * Math.min(1, Math.max(0, (x - 1.250) / 0.125)) - 0.043 * (1 - ssd(0.72, 0.93, x)) * ssd(D.flareX[0], D.flareX[0] + 0.10, x);
export const BED_LINE = SIDE.yL + BAND.h(2), bedRidge = (x) => BED_LINE - bedFacet(x);
export function bedS(y, x) {
  const { m, w } = BAND, k = Math.min(1, bedFacet(x) / 0.054), V = bodyS(BED_LINE) * k; if (y >= YW) return 0; if (y >= BED_LINE) return bodyS(y) * k;
  const amp = ssd(0.78, 0.95, x); return V + m * (BED_LINE - y) - (m + CR.up) * bend(bedRidge(x) - y, w) + lowStep(y, amp, 0.012 - 0.008 * amp);
}
/** Mesh coordinate t of a height on the door, and back: the upper line lies at t = BAND.t everywhere, so one row of points follows it. */
const bandKnots = (x) => { const b = BAND.h(x); return [[SIDE.yL, SIDE.yL], [BAND.t, SIDE.yL + b], [BAND.t + BAND.cove, SIDE.yL + b + BAND.cove], [YW, YW]]; };
/** Smooth monotone curve through [x, v] points (Fritsch-Carlson), constant beyond the ends. */
export function mono(P) {
  const n = P.length, d = P.slice(1).map((p, i) => (p[1] - P[i][1]) / (p[0] - P[i][0])), m = P.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => { if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, u = 1 - t; return (1 + 2 * t) * u * u * P[i][1] + t * u * u * h * m[i] + t * t * (3 - 2 * t) * P[i + 1][1] - t * t * u * h * m[i + 1]; };
}
const knotMap = (K, v, i, j) => { for (let k = 1; k < K.length; k++) if (v < K[k][i] && v > K[0][i]) return K[k - 1][j] + (K[k][j] - K[k - 1][j]) * (v - K[k - 1][i]) / (K[k][i] - K[k - 1][i]); return v; };
export const bandY = (x, t) => knotMap(bandKnots(x), t, 0, 1);
const SKIN_OUT = D.cabHalfW - BELT_IN - ghZ(YG);
export const skinY = (y, x) => (y <= YG ? D.cabHalfW + bodyS(y, x) : ghZ(y) + SKIN_OUT);     // x matters near the front shut line and where the belt dips
/** Front fender side at (x, y), w = its own half width there: level with the door at the shut line, opening out to the wheel (9575, 1957). */
export const fenderZ = (x, y, w) => { const t = ssd(3.88, 4.45, x); return skinY(y, x) * (1 - t) + (w + sideS(y)) * t; };
/** Outer face of the cab's back: upright to the bed rail, then leaning forward with the rear window (7 cm at the roof, drawing 5419). */
export const backX = (y) => { const d = y - 1.44; return D.cabBackX + 0.142 * (d <= 0 ? 0 : d < 0.05 ? d * d / 0.1 : d - 0.025); };

/** Hood shut line, and the radius with which both sheets round over into it: the gap lies in a soft dark band, not in a line thinner than a pixel that breaks up into dashes. */
export const GAP = 0.0045, EDGE_R = 0.0045;
/** Path moved sideways by d (to the left of its direction of travel). */
export function offPath(P, d) {
  return P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], n = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; };
    const u = i ? n(a, p) : n(p, b), v = i < P.length - 1 ? n(p, b) : u, k = Math.max(0.3, 1 + u[0] * v[0] + u[1] * v[1]); return [p[0] + ((u[0] + v[0]) * d) / k, p[1] + ((u[1] + v[1]) * d) / k];
  });
}
/** Quarter-turn-like corner of radius r at p1 between p0 and p2 (tangent points included). */
function turn(p0, p1, p2, r, n = 12) {
  const u = [p0[0] - p1[0], p0[1] - p1[1]], v = [p2[0] - p1[0], p2[1] - p1[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), c = (u[0] * v[0] + u[1] * v[1]) / lu / lv, h = Math.acos(c) / 2, t = r / Math.tan(h), m = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv], lm = Math.hypot(...m), C = [p1[0] + m[0] / lm * r / Math.sin(h), p1[1] + m[1] / lm * r / Math.sin(h)];
  const A = [p1[0] + u[0] / lu * t, p1[1] + u[1] / lu * t], B = [p1[0] + v[0] / lv * t, p1[1] + v[1] / lv * t], a0 = Math.atan2(A[1] - C[1], A[0] - C[0]); let da = Math.atan2(B[1] - C[1], B[0] - C[0]) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  return Array.from({ length: n + 1 }, (_, i) => [C[0] + r * Math.cos(a0 + da * i / n), C[1] + r * Math.sin(a0 + da * i / n)]);
}
/**
 * Side view of the door windows, [x, y]. Traced on 6810 (camera solved from the wheels and the door shut lines; the B, C and
 * door-bottom lines land within 3 cm) and checked against Ford's drawing 5419. `mould` = centre line of the 22 mm black
 * reveal moulding from the B-pillar along the top and round the window; `cut` = door shut line above the belt,
 * 42 mm outside it along the top. Both run away from the B-pillar.
 */
export const GHO = (() => {
  const W = 0.011, GAP = 0.042, FX = TRUCK.frontDoorX, CX = TRUCK.rearDoorX, bp = TRUCK.bPillarX;
  const xF = bp + 0.112, xR = bp - 0.137;                     // glass edges at the B-pillar: a 12 cm black panel on each door (6810, 7811)
  // front: level at the pillar, bending over in one long curve into the A-pillar line (0.65)
  const top = smooth([[bp + 0.002, 1.9180], [2.70, 1.9170], [2.80, 1.9120], [2.90, 1.9025], [3.00, 1.8865], [3.08, 1.8660], [3.16, 1.8375], [3.24, 1.8005], [3.32, 1.7560], [3.42, 1.6930], [3.56, 1.6020]], 3);
  const e = top[top.length - 1], c0 = offPath(top, GAP), ce = c0[c0.length - 1], K = [FX, ce[1] - 0.65 * (FX - ce[0])], cut = [...c0.slice(0, -1), ...turn(ce, K, [FX, 1.30], 0.15), [FX, 1.40]].filter((p, i, a) => !i || p[0] >= a[i - 1][0] - 1e-6);
  const sail = offPath(cut, -(GAP - W));                       // edge of the paint round the window and the mirror sail
  const front = { x: xF, mould: top, cut, hole: sail, tip: [3.504, 0], foot: 3.504 };       // the visible glass ends on an upright line (9458, 6810, 5683), right in front of the glass run inside the door
  // rear: level top, 10 cm corner, upright rear edge, tight lower corner, then the belt kicks down over 15 cm
  const kick = smooth([[1.6765, 1.5370], [1.7220, 1.5075], [1.7615, 1.4870], [1.8200, 1.4680], [1.8800, 1.4622], [1.9400, beltAt(1.94)]], 3), P0 = [1.6955, 1.9255], P1 = [1.6765, 1.5370];
  const line = [[bp - 0.002, 1.9180], [2.20, 1.9235], [1.95, 1.9250], ...turn([1.95, 1.9250], P0, P1, 0.098), ...turn(P0, P1, kick[4], 0.034, 10), ...kick.slice(5)]; for (let x = 1.98; x < bp - 0.002; x += 0.04) line.push([x, beltAt(x)]); line.push([bp - 0.002, beltAt(bp - 0.002)]);
  const rc = [[bp - 0.002, 1.9600], [2.20, 1.9655], [1.95, 1.9670], ...turn([1.95, 1.9670], [CX, 1.9675], [CX, 1.40], 0.105, 16), [CX, 1.40]];
  return { W, front, rear: { x: xR, mould: line, cut: rc } };
})();

/**
 * Plan-view bow of the truck's nose (rearward offset, m, at half-width z), solved together from 9575, 2772 and 6271 (points seen on both
 * sides of 9575 and again in the two others): nearly flat to the Ford oval's ends, turning at the lamps' inner edge, 27 cm back at the corner.
 */
const BOW = (() => { const st = 0.002, T = []; let b = 0, s = 0; for (let i = 0; i <= 700; i++) { const z = i * st, k = 0.28 + 0.98 * ssd(0.24, 0.50, z) * (1 - ssd(0.50, 0.80, z)) + 0.62 * ssd(0.50, 0.80, z) + 0.2 * ssd(0.80, 1.00, z); T.push([b, s, k]); b += s * st + 0.5 * k * st * st; s += k * st; } return T; })();
const bowAt = (z) => { const a = Math.abs(z), i = Math.min(700, Math.floor(a / 0.002)); return [BOW[i], a - i * 0.002]; };
export function frontBow(z) { const [[b, s, k], d] = bowAt(z); return b + s * d + 0.5 * k * d * d; }
export const bowSlope = (z) => { const [[, s, k], d] = bowAt(z); return Math.sign(z) * (s + k * d); };
/** The hood is drawn unbowed; its front end bends into the bow over the last 70 cm. */
export const bowFade = (x) => ssd(4.50, 5.22, x);
export const bowX = (x, z) => x - frontBow(z) * bowFade(x);
/** Where a point of the finished hood sits on the unbowed one. */
export const unbowX = (x, z) => { const b = frontBow(z); let X = x; for (let i = 0; i < 60; i++) X = x + b * bowFade(X); return X; };

/** Line through [x, v] points without any trace of them in its curvature: straight between the points, averaged over ± 2 sg, read as a cubic B-spline. */
export function flow(pts, sg = 0.03) {
  const h = 0.01, x0 = pts[0][0], n = Math.ceil((pts[pts.length - 1][0] - x0) / h), at = (x) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const [a, b] = [pts[i], pts[i + 1]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
  const T = Array.from({ length: n + 5 }, (_, i) => { let v = 0, w = 0; for (let k = -12; k <= 12; k++) { const g = Math.exp(-k * k / 32); v += g * at(x0 + (i - 2) * h + k * sg / 4); w += g; } return v / w; });
  return (x) => { const q = Math.min(n, Math.max(0, (x - x0) / h)), i = Math.min(n - 1, Math.floor(q)), t = q - i, u = 1 - t; return (u * u * u * T[i + 1] + (3 * t * t * t - 6 * t * t + 4) * T[i + 2] + (3 * u * u * u - 6 * u * u + 4) * T[i + 3] + t * t * t * T[i + 4]) / 6; };
}
/**
 * The upper body's character lines [x, z, y], triangulated from 1957, 2772 and 9575 (cameras solved together, 3 to 5 px): `dome` = shoulder of
 * the raised middle, running on over the fender to the A-pillar's foot; `foot` = where its slope lands on the shelf beside it; `shut` = hood/fender
 * shut line in plan; `rim` = the shelf's outer crease on the fender. One surface (hoodSkin) carries all of them across the shut line.
 */
const LINES = {
  dome: [[3.70, 0.897, 1.4990], [3.85, 0.905, 1.5010], [3.93, 0.901, 1.5020], [4.00, 0.873, 1.5010], [4.05, 0.851, 1.4988], [4.10, 0.830, 1.4950], [4.20, 0.800, 1.4875], [4.30, 0.782, 1.4775], [4.40, 0.766, 1.4660], [4.50, 0.751, 1.4550], [4.60, 0.736, 1.4445], [4.70, 0.719, 1.4335], [4.80, 0.699, 1.4210], [4.90, 0.677, 1.4065], [5.00, 0.655, 1.3900], [5.10, 0.637, 1.3735], [5.22, 0.620, 1.3530]],
  foot: [[3.70, 0.980, 1.4120], [3.85, 0.988, 1.4130], [3.93, 0.983, 1.4130], [4.00, 0.955, 1.4125], [4.05, 0.930, 1.4120], [4.10, 0.9045, 1.4110], [4.20, 0.870, 1.4080], [4.30, 0.850, 1.4015], [4.40, 0.8340, 1.3935], [4.50, 0.8190, 1.3850], [4.60, 0.8045, 1.3770], [4.70, 0.7885, 1.3695], [4.80, 0.7700, 1.3605], [4.90, 0.7480, 1.3500], [5.00, 0.7220, 1.3395], [5.10, 0.6950, 1.3320], [5.22, 0.6700, 1.3280]],
  shut: [[3.70, 0.848], [3.970, 0.848], [3.985, 0.8535], [4.00, 0.8640], [4.02, 0.8740], [4.04, 0.8830], [4.08, 0.8960], [4.12, 0.9070], [4.17, 0.9150], [4.23, 0.9155], [4.32, 0.9120], [4.42, 0.9060], [4.52, 0.9000], [4.62, 0.8950], [4.72, 0.8900], [4.82, 0.8845], [4.92, 0.8790], [5.02, 0.8745], [5.30, 0.8720]],
  rim: [[3.70, 0.856], [3.76, 0.859], [3.80, 0.864], [3.86, 0.8785], [3.93, 0.8980], [4.00, 0.9180], [4.06, 0.9305], [4.15, 0.9355], [4.30, 0.9345], [4.50, 0.9325], [4.90, 0.9315], [5.30, 0.9280]],
};
const crown = flow([[3.60, hoodTopY(3.95) + 0.35 * 0.06], ...hoodLine.filter((p) => p[0] > 3.95 && p[0] < 4.75).sort((p, q) => p[0] - q[0]).map(([x, y]) => [x, y - 0.004 * ssd(4.1, 4.5, x)]), [4.85, 1.4425], [4.95, 1.4285], [5.05, 1.4115], [5.15, 1.3925], [5.25, 1.3720], [5.36, 1.3480]], 0.04);     // the drawing's line, its front end from 9575 and 9458
const shelf = flow([[3.70, 0.28], [4.20, 0.28], [4.40, 0.24], [4.60, 0.165], [4.80, 0.105], [4.95, 0.06], [5.10, 0.02], [5.40, 0]], 0.05), rDome = flow([[3.70, 0.011], [4.15, 0.012], [4.40, 0.018], [4.70, 0.030], [4.95, 0.042], [5.40, 0.046]], 0.05);
export const HOOD = Object.fromEntries(Object.entries(LINES).map(([k, L]) => {
  const z = flow(L.map((p) => [p[0], p[1]]), k === 'shut' ? 0.016 : 0.03), S = []; for (let x = 3.70; x < 5.221; x += 0.02) S.push([unbowX(x, z(x)), x]);     // the same line on the unbowed hood
  const zu = flow(S.map(([X, x]) => [X, z(x)]), 0.01); if (L[0].length < 3) return [k, { z, zu }];
  const y = flow(L.map((p) => [p[0], p[2]])); return [k, { z, y, zu, yu: flow(S.map(([X, x]) => [X, y(x)]), 0.01) }];
}));
const smin = (a, b, e) => 0.5 * (a + b - Math.sqrt((a - b) * (a - b) + e * e)), eps = (r, m1, m2) => { const m = m1 - m2, s = (m1 + m2) / 2; return r * m * m / (2 * (1 + s * s) ** 1.5); };     // two slopes joined with radius r, no jump in curvature
/** Inner and outer edge of the long stamped grooves at unbowed X (2772); they end 25 cm behind the nose. */
export const grooveZ = (X) => { const o = 0.446 - 0.040 * Math.max(0, Math.min(1, (X - 4.20) / 0.8)) - 0.060 * Math.max(0, (Math.min(X, 5.10) - 4.90) / 0.17) ** 2; return [o - 0.108, o]; };
/** Top of the hood and of the fender's shelf at unbowed x and half-width z: crowned middle, one soft slope, gently falling shelf. */
export function hoodSkin(X, z, grooves = true) {
  const a = Math.abs(z), zE = HOOD.dome.zu(X), yE = HOOD.dome.yu(X), zF = HOOD.foot.zu(X), yF = HOOD.foot.yu(X), yC = crown(X), m = (yE - yF) / (zF - zE), c = shelf(X), md = 2.4 * (yC - yE) / zE;
  const dome = yC - (yC - yE) * (a / zE) ** 2.4, side = yE - m * (a - zE), strip = yF + c * smin(zF - a, 0.07, 0.02);
  let y = -smin(-smin(dome, side, eps(rDome(X), m, md)), -strip, eps(0.060, m, c));
  const [i, o] = grooveZ(X), s = (a - i) / (o - i);
  if (grooves && s > 0 && s < 1 && X < 5.075) y -= 0.0095 * (s < 0.84 ? (s / 0.84) ** 1.5 : 1 - ssd(0.84, 1, s)) * ssd(5.080, 5.050, X + 0.055 * (1 - s) ** 2);
  return y;
}
/** Rear edge of the hood in plan, x at half-width z: bowed 23 cm forward in the middle, the vented cowl panel lies behind it (2772). */
export const hoodRear = (() => { const f = flow([[-0.15, 4.229], [0, 4.232], [0.15, 4.229], [0.30, 4.215], [0.42, 4.193], [0.50, 4.170], [0.60, 4.137], [0.70, 4.100], [0.78, 4.060], [0.82, 4.031], [0.85, 4.000], [0.92, 3.915]], 0.025); return (z) => f(Math.abs(z)); })();
/** The same surface at finished x, and the shut line's height on it. */
export const topSkin = (x, z) => hoodSkin(unbowX(x, Math.abs(z)), z);
HOOD.shut.y = (x) => topSkin(x, HOOD.shut.z(x)); HOOD.shut.yu = (X) => hoodSkin(X, HOOD.shut.zu(X));
/** Front face of hood and fenders, unbowed: leans back 25° from the crease at the lamps' top edge up to the hood, nearly upright below it. */
export const NOSE = { crease: 1.251, lampTop: 1.2505, lip: 1.209 };
export const noseX = (y) => { const d = y - NOSE.crease, e = 0.004, u = 0.5 * (d + Math.sqrt(d * d + e * e)); return 5.3195 - 0.46 * u - 0.16 * (u - d); };
/** Shut line across the nose: from the front edge of the strip it leans in to the lamp. */
export const shutZ = (y) => { const y1 = 1.331, z1 = HOOD.shut.z(5.10), t = Math.min(1, Math.max(0, (y1 - y) / (y1 - NOSE.lampTop))); return z1 - (z1 - 0.837) * t * (1.15 - 0.15 * t); };
