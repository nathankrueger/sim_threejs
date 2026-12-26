// The cab's surfaces as functions, no meshes: the painted shell from the door shut lines over roof rail, pillars and rounded rear corners to the back, the roof between the ditches, the
// windshield with its joint, and the lines the headliner, the pillar trims and the glass's black border share along it. body-cab.js cuts the sheet metal and the glass out of them.
import { D, roofTopY, GHO, skinY, backX } from './dims.js';
import { lerp, ss } from './sculpt.js';

// ------------------------------------------------------------------ cab shell
// One painted surface runs from the door shut lines over the roof rail, the A-pillars and the rounded rear corners into
// the cab's back. shell(s, t): s = x along the side, then arc length round the rear corner and across the back; t = height
// up the side, then 10 cm of travel over the shoulder to the roof ditch (behind) or the windshield edge (in front).
const RC = 0.125, LS = 0.14, ZE = 0.611, WB = 0.105;           // rear corner radius (6810: the round starts right behind the door), travel over the shoulder, half width at the ditch, how far the roof's rear edge rounds in
export const WS = D.windshield, HB = Math.PI / 2;
export const WSC = 0.024;                                     // the windshield's top corners sit this much below its middle (2772, 9575)
const wsX = (v) => WS.bx + (WS.tx - WS.bx) * v - 0.012 * Math.sin(v * Math.PI);
const wsV = (x) => { let v = 0; for (let i = 0; i < 6; i++) v = (WS.bx - x - 0.012 * Math.sin(Math.PI * Math.min(1, Math.max(0, v)))) / (WS.bx - WS.tx); return v; };
export const polyAt = (P, x) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1][0] < P[i][0] ? [P[i - 1], P[i]] : [P[i], P[i - 1]]; if (x >= a[0] && x <= b[0] && b[0] > a[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return x < Math.min(P[0][0], P[P.length - 1][0]) ? (P[0][0] < P[P.length - 1][0] ? P[0][1] : P[P.length - 1][1]) : (P[0][0] > P[P.length - 1][0] ? P[0][1] : P[P.length - 1][1]); };
/** Roof panel between the ditches: Ford's side silhouette on the centre line, 5 cm lower at the sides, half that at the windshield, bending down over its last 20 cm. */
const frontBend = (x) => 0.012 * (x > 2.90 ? 1 - ((Math.min(x, WS.tx) - 2.90) / (WS.tx - 2.90)) ** 2 : ss(2.35, 2.90, x));
const cy = (x) => roofTopY(Math.min(WS.tx, Math.max(1.55, x))) + frontBend(x) - 0.140 * Math.max(0, x - WS.tx), CF = WSC * (ZE / WS.tw) ** 2, XC = 2.62, E0 = cy(XC) - 0.052, E1 = cy(WS.tx) - CF, S0 = (cy(XC + 0.02) - cy(XC - 0.02)) / 0.04;
const crownDrop = (x) => { if (x <= XC) return 0.052; if (x >= WS.tx) return CF; const h = WS.tx - XC, t = (x - XC) / h; return cy(x) - ((1 + 2 * t) * (1 - t) ** 2 * E0 + t * (1 - t) ** 2 * h * S0 + t * t * (3 - 2 * t) * E1 - t * t * (1 - t) * h * 2 * (E1 - E0) / h); };   // the edge falls steadily towards the pillar, never rises (6810, 5683)
const roofBase = (x, z) => cy(x) - crownDrop(x) * (z / ZE) ** 2;
/**
 * The rail runs into the pillar in one arc 40 cm long (6810, 5683, 9458, 2824). Its corner line — ditch behind, glass edge in front — is the two
 * straight runs averaged over ±20 cm; roof panel and glass come down (and the glass out) at their corners by the same amount.
 */
const ARC = 0.20, edgeRun = (s) => (s >= WS.tx ? [WS.by + (WS.ty - WS.by - WSC) * wsV(s), WS.bw + (WS.tw - WS.bw) * wsV(s)] : [roofBase(s, lerp(ZE, WS.tw, ss(2.58, WS.tx, s))), lerp(ZE, WS.tw, ss(2.58, WS.tx, s))]);
const A0 = WS.tx - 0.321, ARCS = Array.from({ length: 281 }, (_, i) => { const s = A0 + i * 0.0025, f = ss(A0, A0 + 0.12, s) * (1 - ss(A0 + 0.56, A0 + 0.68, s)), [y0, z0] = edgeRun(s); let y = 0, z = 0, w = 0; for (let k = -40; k <= 40; k++) { const q = 1 - Math.abs(k) / 41, e = edgeRun(s + ARC * k / 40); y += q * e[0]; z += q * e[1]; w += q; } return [f * (y0 - y / w), f * (z / w - z0)]; });
const arcAt = (s, j) => { const q = (s - A0) / 0.0025; if (q <= 0 || q >= 280) return 0; const i = Math.floor(q); return ARCS[i][j] + (ARCS[i + 1][j] - ARCS[i][j]) * (q - i); };
export const cornerDrop = (x, q) => arcAt(x, 0) * Math.min(1, Math.abs(q)) ** 6;       // q = 0 in the middle, ±1 at the ditch / the glass edge
export const roofTop = (x, z) => roofBase(x, z) - cornerDrop(x, z / lerp(ZE, WS.tw, ss(2.58, WS.tx, x)));
/**
 * Outer face of the glass, u: 0..1 across (−z → +z), v: 0..1 from its foot to where its plane meets the roof. It bulges far forward in plan: 16 cm at the foot, where
 * the cowl's rear edge and the dash's far edge follow the same curve (2772), 13 cm at the top, a little more in between (outline against the trees in 9458).
 */
export function glassPoint(u, v, inset = 0) {
  const c = Math.min(1, Math.max(0, v)), xe = wsX(c), zw = WS.bw + (WS.tw - WS.bw) * v + arcAt(xe, 1), z = (u - 0.5) * 2 * zw, q = z / zw;
  return [WS.bx + (WS.tx - WS.bx) * v + (0.165 - 0.035 * c + 0.026 * Math.sin(c * Math.PI)) * (1 - q * q) - 0.012 * Math.sin(v * Math.PI) - inset, WS.by + (WS.ty - WS.by - WSC * q * q) * v - cornerDrop(xe, q), z];
}
/**
 * The black joint between roof and glass, as v on column q (-1..1): its middle part lies 2.5 cm further down the glass than the outer ones, with a soft S between them at |z| 0.25 to 0.41. Rays from 9575 (low, from
 * the front) and 2772 (from above) put it at 0.81 to 0.85 in the middle, 0.86 to 0.88 outside: this is the mean of the two. The headliner's edge inside (`headRim`) runs parallel, 3 cm lower.
 */
const softS = (z) => ss(0.252, 0.408, z);
export const jointV = (q) => 0.842 + 0.024 * softS(Math.abs(q) * glassPoint(1, 0.85)[2]);
/** The glass at z off the middle and height v, `inset` behind its outer face. */
export const glassAt = (z, v, inset = 0) => glassPoint(0.5 + z / (2 * glassPoint(1, v)[2]), v, inset);
/**
 * The pane is 5 mm thick. `paneAt`: the point d behind its outer face, straight through it, not along x: the glass lies so flat that 6 mm along x are only 3 through it, and the mirror's foot stood
 * out of it (user, 2026-12-24). What is printed on the inside lies a little less than PANE deep, whatever belongs to the cab at least PANE (tests/windshield-edge).
 */
export const PANE = 0.005;
export function paneNormal(u, v) { const e = 0.002, a = glassPoint(u - e, v), b = glassPoint(u + e, v), c = glassPoint(u, v - e), d = glassPoint(u, v + e), x = [0, 1, 2].map((k) => b[k] - a[k]), y = [0, 1, 2].map((k) => d[k] - c[k]), n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) * (n[0] < 0 ? -1 : 1); return n.map((q) => q / l); }
export const paneAt = (u, v, d) => { const p = glassPoint(u, v), n = paneNormal(u, v); return p.map((q, k) => q - n[k] * d); };
/** how deep p lies behind the outer face, and where on it: { d, u, v } */
export function behindPane(p) {
  let v = Math.min(1, Math.max(0, (p[1] - WS.by) / (WS.ty - WS.by))), u = 0.5, g, n; const e = 1e-3;
  for (let i = 0; i < 9; i++) { u = 0.5 + p[2] / (2 * glassPoint(1, v)[2]); g = glassPoint(u, v); n = paneNormal(u, v); const h = (p[0] - g[0]) * n[0] + (p[1] - g[1]) * n[1] + (p[2] - g[2]) * n[2], q = glassPoint(u, v + e), a = (q[0] - g[0]) / e, b = (q[1] - g[1]) / e, s = ((p[0] - g[0] - h * n[0]) * a + (p[1] - g[1] - h * n[1]) * b) / (a * a + b * b); if (Math.abs(s) < 1e-6) break; v += s; }
  return { d: -((p[0] - g[0]) * n[0] + (p[1] - g[1]) * n[1] + (p[2] - g[2]) * n[2]), u, v };
}
/** where the pillar trim ends on the glass at height v */
export const pillarRim = (v) => { const p = glassPoint(1, v, 0.007); return [p[0], p[1] - 0.003, p[2] - 0.022]; };
/**
 * The upper edge of the view through the windshield, [z, v] at t = 0 (middle) .. 1 (where the pillar trim takes over): one even curve that comes down 25 mm in the middle over a soft
 * S on either side and turns into the pillar with a 5 to 6 cm radius. Rays through the headliner's edge in 0111, 1524 and 1527, all three from the driver's seat, meet our glass 0 to 15 mm above it, those
 * from outside (2772) 30 mm below: the real glass stands a little differently, so it lies between the two.
 */
export const RIM_V = 0.75, RIM_T = 0.80;
const rimV = (z) => 0.808 + 0.027 * softS(z) - 0.0835 * Math.max(0, z - 0.30) ** 2, RIM = (() => { const Z = 0.55, V = rimV(Z), k = -0.167 * (Z - 0.30), P = (v) => [pillarRim(v)[2], v]; return [[Z, V], [Z + 0.05, V + 0.05 * k], P(0.79), P(RIM_V)]; })();
export function headRim(t) {
  if (t <= RIM_T) { const z = RIM[0][0] * t / RIM_T; return [z, rimV(z)]; }
  const q = Math.min(1, (t - RIM_T) / (1 - RIM_T)), u = 1 - q, w = [u ** 3, 3 * u * u * q, 3 * u * q * q, q ** 3]; return [0, 1].map((k) => RIM.reduce((a, p, i) => a + p[k] * w[i], 0));
}
/** the same curve moved d metres into the view, square to itself, as [z, v] */
export const rimOff = (t, d) => { const S = 0.92, [z, v] = headRim(t), [a, b] = headRim(Math.max(0, t - 0.002)), [e, f] = headRim(Math.min(1, t + 0.002)), dz = e - a, dv = (f - b) * S, m = Math.hypot(dz, dv) || 1; return [z + dv / m * d, v - dz / m * d / S]; };
/** how far the black border shows below the headliner: nothing along the top, 8 mm round the corners and down the pillars (5490) */
export const rimBlack = (t) => 0.008 * ss(0.82, 0.93, t);
/** outer edge of the black patch behind the sensor cover, half width at v: [solid black, dots] (0111, 5490, 7874) */
export const PATCH = { v0: 0.722, solid: (v) => lerp(0.142, 0.168, (v - 0.7425) / 0.0745), dots: (v) => lerp(0.172, 0.200, (v - 0.7255) / 0.092) };
/** Roof height as the headliner needs it: the panel, drawn down to the rail at the sides and the back. */
export function roofY(x, z) {
  const f = ss(D.roofRailHalfW + 0.004, D.roofHalfW - 0.03, Math.abs(z)) * ss(1.50, 1.60, x);
  return D.roofRailY + (roofTop(x, z) - D.roofRailY) * Math.sqrt(Math.max(0, f)) - 0.004 * Math.abs(z);
}
const RAIL = [...GHO.rear.cut.filter((p) => p[0] > 1.75).reverse(), ...GHO.front.cut.filter((p) => p[0] < 3.52)], RL = RAIL[RAIL.length - 1];
const upperEnd = (s) => {                                      // side only: the ditch, then the windshield's edge
  const [y, z] = edgeRun(s), dy = arcAt(s, 0), dz = arcAt(s, 1);
  return [y - dy + 0.004 * ss(2.90, WS.tx + 0.10, s) + 0.012 * ss(3.82, 3.91, s), z + dz + 0.010 * ss(2.58, WS.tx + 0.10, s)];
};
const CORNER = GHO.rear.cut.filter((p) => p[0] < 1.80 && p[1] > 1.88).reverse();                          // the rear door's rounded top corner
export const section = (() => {
  const memo = new Map();
  return (s) => {
    let r = memo.get(s); if (r) return r;      // (by the exact number: rounded, the answer depended on who had asked first)
    const b = ss(2.85, 3.20, s), k = ss(1.74, 1.575, s), cut = s > 1.79 ? (s <= RL[0] ? polyAt(RAIL, s) : RL[1] - 0.65 * (s - RL[0])) : polyAt(CORNER, Math.max(1.576, s));
    const ys = cut + 0.004 + 0.010 * b + 0.002 * k, yk = ys + lerp(0.015, 0.030, b) + 0.045 * k; let zE = 0, ye = 0, w;
    if (s > 1.76) { [ye, zE] = upperEnd(s); w = skinY(yk, s) - zE; }
    else { // round the corner the shoulder follows the door's round and rolls in further
      w = lerp(skinY(yk) - ZE, WB, k); zE = skinY(yk) - w; const R = RC - w, a = Math.max(0, backX(yk) + RC - s), z = a < R * HB ? zE - R * (1 - Math.cos(a / R)) : zE - R - (a - R * HB); ye = roofTop(s, Math.max(0, z));
    }
    memo.set(s, r = { ys, yk, ye, zE, w }); return r;
  };
})();
export const wallAt = (s, t) => {                                     // height, side plane, back plane and corner radius at (s, t)
  const q = section(s), u = (t - q.ys) / LS; if (u <= 0) return [t, skinY(t, s), backX(t), RC];
  const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u, w = Math.min(WB, q.w);
  return [a * q.ys + b * q.yk + c * q.ye, a * skinY(q.ys, s) + b * skinY(q.yk, s) + c * q.zE, a * backX(q.ys) + b * backX(q.yk) + c * (backX(q.yk) + w), RC - w * c];
};
export function shell(s, t) {
  const [y, zs, xb, R] = wallAt(s, t), xc = xb + R; if (s >= xc) return [s, y, zs];
  const a = xc - s, f = a / R; return f < HB ? [xc - R * Math.sin(f), y, zs - R * (1 - Math.cos(f))] : [xb, y, zs - R - (a - R * HB)];
}
/** s of the point z across the flat back at t */
export const backS = (z, t) => { let s = 1.40; for (let i = 0; i < 4; i++) { const [, zs, xb, R] = wallAt(s, t); s = xb + R - R * HB - (zs - R) + z; } return s; };
export const topT = (s) => section(s).ys + LS;
