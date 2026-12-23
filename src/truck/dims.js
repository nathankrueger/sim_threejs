// F-350 DRW crew-cab dimensions (meters, world frame). Everything visible in
// the side silhouette comes from TRUCK in layout.js, which the coordinator
// traced from Ford's orthographic line drawing (IMG_5419): profileSide (bumper →
// hood → windshield → roof → cab back), door shut lines, sloped beltline,
// arches, grille, lamps and bumper heights. Wheel/track/overhangs are Ford spec.
import { TRUCK } from '../layout.js';

const P = TRUCK.profileSide;
const ws = TRUCK.windshieldBase, wt = TRUCK.windshieldTop;

/** Interpolate y along a polyline of [x, y] points (any x order). */
function polyY(pts, x) {
  const a = [...pts].sort((p, q) => p[0] - q[0]);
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
  rearArch: { a: 0.53, top: 1.06 },
  // ---- front clip
  bumperFrontX: 5.44, bumperBackX: 5.27, bumperTopY: TRUCK.frontBumper.topY, bumperChromeBotY: 0.55, bumperBotY: 0.46,
  grilleX: TRUCK.grille.x - 0.004, grilleHalfW: 0.615, grilleTop: TRUCK.grille.topY, grilleBot: TRUCK.grille.bottomY,
  headlightInnerZ: 0.625, headlightOuterZ: 0.985, headlightTop: TRUCK.headlamp.topY, headlightBot: TRUCK.headlamp.bottomY,
  hoodRearX: ws.x + 0.03, hoodRearY: hoodTopY(ws.x + 0.03), hoodLeadX: TRUCK.hoodLeadX, hoodFrontY: TRUCK.hoodFrontY, hoodHalfW: 0.83,
  fenderHalfW: 1.005, fenderRearX: TRUCK.frontDoorX + 0.004,   // 4 mm shut line to the front door
  // ---- cab
  cabHalfW: 1.0, rockerY: TRUCK.rockerY, doorBotY: TRUCK.rockerY + 0.028,
  beltF, beltR, beltY: (beltF + beltR) / 2,      // beltY = pivot height for the leaned-in glass
  sideGlassTopY: TRUCK.sideGlassTopY, roofRailY: TRUCK.sideGlassTopY + 0.03, roofRailHalfW: 0.872, roofHalfW: 0.8,
  frontDoor: [TRUCK.bPillarX + 0.002, TRUCK.frontDoorX],   // [rear edge, leading edge]; one 4 mm shut line at the B-pillar
  rearDoor: [TRUCK.rearDoorX, TRUCK.bPillarX - 0.002],
  cabBackX: TRUCK.cabBackX,
  windshield: { bx: ws.x, by: ws.y, tx: wt.x, ty: wt.y, bw: 0.83, tw: 0.78 },
  tumble: 0.17,
  // ---- bed. The rail runs level with the side windows' lower edge (drawing 5419, 6810, 9458: 1.41 to 1.44 m; the layout had it 9 cm higher)
  bed: { ...TRUCK.bed, railY: 1.445 },
  bedOuterHalfW: 0.997, flareHalfW: 1.238, bedFrontOuterX: 1.405, bedRearOuterX: -1.155, bedBotY: 0.6,
  flareX: [-0.99, 0.95], flareTopY: 1.29,
  rearBumper: { frontX: -1.165, backX: TRUCK.rearBumperX, topY: 0.815, botY: 0.53 }, // Ford: rear overhang 52.0"
  // ---- running boards / frame
  boardX: [TRUCK.rearDoorX + 0.04, TRUCK.frontDoorX - 0.1],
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
  return beltF - 0.012 * (x - bp) / (TRUCK.frontDoorX - bp) - 0.098 * ssd(2.86, 3.32, x);
}

/**
 * Body-side cross-section (outward offset from cabHalfW, m) at height y, shared by
 * the front fenders, all four door skins and the cab quarters so the creases run
 * unbroken: tuck-under toward the rocker, a crisp lower crease (yL), a slightly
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
export const GH = { z0: -0.040 };                   // outward offset at the belt pivot (D.beltY)
export const ghZ = (y) => D.cabHalfW + GH.z0 - (y - D.beltY) * Math.tan(D.tumble);

/** Front fender's top edge and shoulder radius: level and tight where the A-pillar stands on it, broad over the wheel (9458, 1957). */
export const fenderTopY = (x) => (x >= D.hoodRearX ? hoodTopY(x) : hoodTopY(D.hoodRearX) - (D.hoodRearX - x) * 0.03) - 0.008;
export const fenderR = (x) => 0.012 + 0.066 * ssd(3.80, 4.12, x) - 0.018 * ssd(4.55, 5.0, x);
/** Painted outer surface of the doors and pillars: sideS below the belt, then parallel to the glass, 15 mm outside it. */
const YG = 1.4635, SKIN_OUT = D.cabHalfW + sideS(YG) - ghZ(YG);
export const skinY = (y) => (y <= YG ? D.cabHalfW + sideS(y) : ghZ(y) + SKIN_OUT);
/** Outer face of the cab's back: upright to the bed rail, then leaning forward with the rear window (7 cm at the roof, drawing 5419). */
export const backX = (y) => { const d = y - 1.44; return D.cabBackX + 0.142 * (d <= 0 ? 0 : d < 0.05 ? d * d / 0.1 : d - 0.025); };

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
  const top = smooth([[bp + 0.002, 1.9180], [2.80, 1.9135], [2.90, 1.9035], [3.00, 1.8865], [3.08, 1.8660], [3.16, 1.8375], [3.24, 1.8005], [3.32, 1.7560], [3.42, 1.6930], [3.56, 1.6020]], 3);
  const e = top[top.length - 1], c0 = offPath(top, GAP), ce = c0[c0.length - 1], K = [FX, ce[1] - 0.65 * (FX - ce[0])], cut = [...c0.slice(0, -1), ...turn(ce, K, [FX, 1.30], 0.15), [FX, 1.40]].filter((p, i, a) => !i || p[0] >= a[i - 1][0] - 1e-6);
  const sail = offPath(cut, -(GAP - W));                       // edge of the paint round the window and the mirror sail
  const front = { x: xF, mould: top, cut, hole: sail, tip: [3.516, 0], foot: 3.566 };
  // rear: level top, 10 cm corner, upright rear edge, tight lower corner, then the belt kicks down over 15 cm
  const kick = smooth([[1.6765, 1.5370], [1.7220, 1.5075], [1.7615, 1.4870], [1.8200, 1.4680], [1.8800, 1.4622], [1.9400, beltAt(1.94)]], 3), P0 = [1.6955, 1.9255], P1 = [1.6765, 1.5370];
  const line = [[bp - 0.002, 1.9180], [2.20, 1.9235], [1.95, 1.9250], ...turn([1.95, 1.9250], P0, P1, 0.098), ...turn(P0, P1, kick[4], 0.034, 10), ...kick.slice(5)]; for (let x = 1.98; x < bp - 0.002; x += 0.04) line.push([x, beltAt(x)]); line.push([bp - 0.002, beltAt(bp - 0.002)]);
  const rc = [[bp - 0.002, 1.9600], [2.20, 1.9655], [1.95, 1.9670], ...turn([1.95, 1.9670], [CX, 1.9675], [CX, 1.40], 0.105, 16), [CX, 1.40]];
  return { W, front, rear: { x: xR, mould: line, cut: rc } };
})();

/**
 * Plan-view bow of the truck's nose (rearward offset, m, at half-width z), solved from
 * photo 9575 with left/right symmetry: 7.4 cm at the lamps' inner edge, ~20 cm at the corners.
 * bowFade blends it into the straight hood and fender behind the front axle arch.
 */
export function frontBow(z) {
  const a = Math.abs(z);
  if (a <= 0.62) return 0.074 * (a / 0.62) ** 2;
  const d = a - 0.62; return 0.074 + 0.2387 * d + 0.25 * d * d;
}
export const bowFade = (x) => ssd(4.95, 5.33, x);
export const bowX = (x, z) => x - frontBow(z) * bowFade(x);
/**
 * Hood nose silhouette (9575, 2772): the skin leaves the traced top line about 14 cm behind the lip and rolls over in one broad
 * curve with no crease, then drops almost straight to the grille and tucks under.
 */
export const nosePts = (() => {
  const x0 = 5.205, y0 = hoodTopY(x0), m = (hoodTopY(x0) - hoodTopY(x0 - 0.03)) / 0.03, P = [[x0, y0], [x0 + 0.088, y0 + 0.088 * m], [5.3525, 1.366], [5.3560, 1.300]], out = [];
  for (let i = 0; i <= 26; i++) { const t = i / 26, u = 1 - t; out.push([0, 1].map((k) => u * u * u * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t * t * t * P[3][k])); }
  return [...out, [5.3565, 1.288], [5.3565, 1.279]];
})();
