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
  rearGlassRearX: 1.72,                                    // rear-door window trailing edge (drawing)
  cabBackX: TRUCK.cabBackX,
  windshield: { bx: ws.x, by: ws.y, tx: wt.x, ty: wt.y, bw: 0.83, tw: 0.78 },
  tumble: 0.17,
  // ---- bed
  bedOuterHalfW: 0.997, flareHalfW: 1.238, bedFrontOuterX: 1.405, bedRearOuterX: -1.155, bedBotY: 0.6,
  flareX: [-0.99, 1.07], flareTopY: 1.29,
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
 * rises from the B-pillar toward the rear glass. Front door: level, then the
 * Super Duty S-dip: a long soft one, 9–10 cm down over 46 cm, centred half a metre
 * ahead of the B-pillar (measured on 6810 outside and 5488 inside), then level to the mirror sail.
 */
export function beltAt(x) {
  const bp = TRUCK.bPillarX, gx = D.rearGlassRearX;
  if (x <= bp) return beltR + (beltF - beltR) * Math.min(1, Math.max(0, (x - gx) / (bp - gx)));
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
