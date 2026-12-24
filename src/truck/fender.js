// The front fender's cross-section (right side) as plain numbers: body-front.js skins it and sets the vent on it. Read off the reflections in 9458, 1957, 2772 and 9575: beside the
// door it is the door's own section; the shoulder's lower edge (where the sky gives way to the trees) runs level from there to the lamp; over the wheel the side leans in all the
// way up, nearly straight, so the sky shows once more in one long flat patch above the arch.
import { D, sideS, skinY, fenderZ, flow, SIDE, BAND, CR, HOOD, GAP, EDGE_R, topSkin } from './dims.js';
import { archSE } from './loft.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const FA = D.frontArch, XR = D.fenderRearX, RR = 0.0035;                        // wheel opening, traced from Ford's drawing (IMG_5419); rear edge at the door shut line, rolled with this radius
/** Half width of the side; ahead of the wheel it draws in to the lamp. */
export const fW = (x) => 0.999 - 0.052 * Math.max(0, (x - 4.45) / 0.59) ** 2.2;
// Wheel opening, and round it a flat upright band of even width; at the band's outer edge the fender turns out to meet it in one crisp line (6271, 9458, 6810)
export const AN = 2.4, BW = 0.095;
const half = (x) => (x > D.frontAxleX ? [0.50, 0.58] : [FA.a, D.rockerY + 0.02]), arch = (x, d) => { const [a, b] = half(x); return archSE(x, D.frontAxleX, a + d, FA.top + d, b, AN); };
/** Lower edge of the sheet. */
export const fBot = (x) => (x > D.frontAxleX ? Math.max(0.771, arch(x, 0)) : arch(x, 0));
const flare = (x, y) => {
  const [a, b] = half(x), dx = Math.abs(x - D.frontAxleX), dy = Math.max(0, y - b), F = (d) => ((dx / (a + d)) ** AN + (dy / (FA.top + d - b)) ** AN) ** (1 / AN), f = F(0), t = (f - 1) / (f - F(BW)) - 1;      // 0 at the band's outer edge
  return 0.027 * (t <= 0 ? 1 : Math.max(0, 1 - t * BW / 0.14) ** 2.2) * (x > D.frontAxleX ? 1 - 0.65 * ss(4.72, 4.92, x) * (1 - ss(0.82, 1.00, y)) : ss(0.812, 0.850, y));                                                                  // behind the wheel it ends on the body's crease (0230), in front it dies away beside the lamp (6271)
};
const lean = (x, y) => 0.36 * ss(3.95, 4.40, x) * (1 - 0.6 * ss(4.50, 4.90, x)) * Math.max(0, y - 1.02) ** 2;                    // over the wheel the side starts to lean in 10 cm lower than beside the door
const roll = (x) => (x < XR + RR ? RR - Math.sqrt(Math.max(0, RR * RR - (RR - (x - XR)) * (RR - (x - XR)))) : 0);
const upright = (y) => (y <= 1.06 ? y : y >= 1.18 ? 1.12 : y - (y - 1.06) ** 2 / 0.24);
/** Side face at (x, y); from 1.1 m up it runs on upright, the shoulder comes off it. */
export const fenderSide = (x, y, w = fW(x)) => fenderZ(x, upright(y), w) + (y < SIDE.yL ? ss(4.2, 4.7, x) * (sideS(SIDE.yL) - sideS(y)) : 0) + flare(x, y) - lean(x, y);

// rows follow the band's edge down to the crease, then the crease, the low step and the bottom edge; where the opening is higher they close up on it
const LINE = SIDE.yL + BAND.h(4), CREST = [LINE + BAND.cove, LINE + BAND.cove * 0.6, LINE + BAND.cove * 0.3, LINE, LINE - 0.005, SIDE.yL + BAND.w, SIDE.yL, SIDE.yL - BAND.w];
function below(pts, x, yS, yb, zs) {
  const lo = x > D.frontAxleX ? yb : Math.max(yb, CREST[0] + 0.002); let p = yS; const to = (y, n) => { const q = Math.min(p, Math.max(yb, y)); for (let i = 1; i <= n; i++) { const v = p + (q - p) * i / n; pts.push([v, zs(v)]); } p = q; };
  const near = (d) => Math.max(lo, arch(x, d));
  to(near(BW + 0.006), 27); to(near(BW + 0.002), 2); to(near(BW), 1); to(near(BW - 0.002), 1); to(near(BW - 0.006), 1); to(lo, 4);
  for (const y of CREST) to(y, 1); to(CR.rows[5], 6); for (let i = 4; i >= 0; i--) to(CR.rows[i], 1); to(yb, 3); return pts;
}
// The shoulder: the side stands upright, bends within some 8 cm round the line YC and runs on straight up to the shelf's crease (HOOD.rim). Its slope only ever grows, so nothing in the
// mirror image turns back on itself, and the sky's edge lies level along the line, as in 9458.
const YC = flow([[3.60, 1.215], [3.76, 1.225], [3.90, 1.280], [4.05, 1.300], [4.20, 1.290], [4.44, 1.275], [4.68, 1.250], [4.90, 1.225], [5.20, 1.20]], 0.06), W = 0.060, bent = (u) => { if (u >= W) return u; const t = (u + W) / (2 * W); return t <= 0 ? 0 : 2 * W * t * t * t * (1 - t / 2); };
/** The skin z(y) at x, from the end of the shelf's crease p1 down, before it is matched to the door. */
function own(x) {
  const w = fW(x), zR = HOOD.rim.z(x), yR = topSkin(x, zR), yc = YC(x), r = roll(x), c = 0.007 + 0.009 * ss(4.2, 4.9, x), zs = (y) => fenderSide(x, y, w) - r; let p1 = [yR - c, zR], S = 0;
  const at = (y) => zs(y) - S * bent(y - yc);
  for (let k = 0; k < 6; k++) { S = (zs(p1[0]) - p1[1]) / (p1[0] - yc); const m = (at(p1[0] - 0.001) - at(p1[0])) / 0.001, l = Math.hypot(1, m); p1 = [yR - c / l, zR + m * c / l]; }      // the crease ends in the shoulder's own direction
  return { p1, at, c, yR, zR, r };
}
let first; const offDoor = (y) => { first ??= own(XR); return first.at(y) + first.r - skinY(y, XR); };                    // what the two sheets differ by at the shut line (up to 1 cm, in the shoulder): faded out over the first 16 cm
/**
 * Points [y, z] of the section at x, from the hood's shut line over the shoulder down to the lower edge, the same number for every x. Top: three points down into the gap, the
 * hood's own surface on to the shelf's crease, then the shoulder.
 */
export function fenderSection(x) {
  const { p1, at, c, yR, zR, r } = own(x), yb = fBot(x), z0 = HOOD.shut.z(x) + GAP / 2, top = (z) => topSkin(x, z), za = z0 + EDGE_R, ya = top(za), sl = (ya - top(za + 0.002)) / 0.002, q45 = EDGE_R * (1 - Math.SQRT1_2), door = 1 - ss(XR, 3.92, x);
  const zs = (y) => at(y) - (door > 0 ? door * offDoor(y) : 0), pts = [[ya - 0.0170, z0], [ya - EDGE_R + EDGE_R * sl, z0], [ya - q45 + (EDGE_R - q45) * sl, z0 + q45]], zc = Math.max(za + 0.004, zR - c), end = [p1[0], zs(p1[0])];
  for (let i = 0; i <= 12; i++) { const z = za + (zc - za) * (i / 12); pts.push([top(z), z]); }
  for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; pts.push([0, 1].map((k) => u * u * pts[15][k] + 2 * u * t * [yR, zR][k] + t * t * end[k])); }     // the crease itself, 7 to 16 mm either side
  for (let i = 1; i <= 26; i++) { const t = i / 26, y = p1[0] + (YS - p1[0]) * (0.55 * t * t + 0.45 * t); pts.push([y, zs(y)]); }
  return below(pts, x, YS, yb, zs);
}
const YS = 1.175;
