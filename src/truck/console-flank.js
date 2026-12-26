// The centre console's two flanks (7874, 7875 passenger side; 5490, 5491 driver's side; 5488 their rear end), each of three pieces like the real one:
// a tan strip under the satin rail whose lower edge is chamfered and sweeps down at the front; a tan skirt under it, one skin with the box of the
// armrest, that meets the carpet; between the two the mouth of a long black pocket, coming to a point where the strip laps over the skirt.
// Lines and depths were measured by laying the photos' rays over each other: strip, mouth and lower edge agree within 3 mm in 7874 and 7875.
// The two sides differ: the driver's pocket ends 3 cm farther back and has a deeper middle; there the skirt runs on under the dash up the toe board, on the passenger's
// side it stops at the glovebox door. Not in any photo, so inferred: the skirt's lower edge behind the seats' front edge.
import * as THREE from 'three';
import { mono } from './dims.js';
import { cap, dense, fillet, lerp, loft, relief, ss } from './sculpt.js';

/** half widths at x: seam between satin and tan; mouth of the pocket on the skirt */
export const seamN = mono([[3.02, 0.158], [3.26, 0.1645], [3.333, 0.1660], [3.370, 0.1685], [3.386, 0.1730], [3.402, 0.1785], [3.419, 0.1835], [3.436, 0.1882], [3.450, 0.1930], [3.464, 0.1985], [3.479, 0.2040], [3.496, 0.2100], [3.555, 0.2270], [3.62, 0.2400], [3.71, 0.2480]]);
/** how far the strip's lower edge stands in from the seam */
const leanN = mono([[3.02, 0.0250], [3.05, 0.0240], [3.16, 0.0190], [3.267, 0.0155], [3.333, 0.0155], [3.383, 0.0200], [3.410, 0.0260], [3.436, 0.0275], [3.471, 0.0295], [3.484, 0.0275], [3.494, 0.0230], [3.513, 0.0155], [3.5425, 0.0115], [3.575, 0.0075], [3.61, 0.0040], [3.65, 0.0030]]);
const skirtN = mono([[3.00, 0.1620], [3.09, 0.1740], [3.18, 0.1970], [3.28, 0.2150], [3.36, 0.2215], [3.46, 0.2245], [3.56, 0.2290], [3.65, 0.2425], [3.71, 0.2460], [3.80, 0.2480]]);
/** heights at x: lower edge of the strip, and the mouth's lower lip */
const stripY = mono([[3.020, 1.0650], [3.10, 1.0690], [3.19, 1.0712], [3.267, 1.0733], [3.333, 1.0750], [3.39, 1.0753], [3.425, 1.0742], [3.455, 1.0716], [3.480, 1.0692], [3.4965, 1.0645], [3.5125, 1.0539], [3.529, 1.0408], [3.5425, 1.0302], [3.5525, 1.0238], [3.564, 1.0202], [3.576, 1.0194], [3.596, 1.0212], [3.617, 1.0237], [3.645, 1.0270], [3.80, 1.0360]]);
const lipY = mono([[3.05, 1.0085], [3.10, 1.0055], [3.20, 1.0040], [3.26, 1.0045], [3.33, 1.0068], [3.39, 1.0075], [3.43, 1.0067], [3.46, 1.0054], [3.485, 1.0042], [3.497, 1.0028], [3.506, 1.0021], [3.5155, 1.0032], [3.5265, 1.0070], [3.5365, 1.0120], [3.5455, 1.0184], [3.553, 1.0232], [3.5615, 1.0285], [3.572, 1.0340]]);
/** where the skirt meets the carpet: on the passenger's side it climbs early, on the driver's only with the toe board (5490) */
export const lowY = { R: mono([[3.02, 0.8080], [3.16, 0.8240], [3.30, 0.8420], [3.42, 0.8545], [3.487, 0.8614], [3.541, 0.8690], [3.587, 0.8815], [3.625, 0.8990], [3.655, 0.9150], [3.685, 0.9260], [3.714, 0.9335], [3.76, 0.9480], [3.90, 1.0100]]), L: mono([[3.02, 0.8080], [3.16, 0.8200], [3.30, 0.8370], [3.40, 0.8392], [3.554, 0.8395], [3.598, 0.8435], [3.642, 0.8505], [3.678, 0.8540], [3.700, 0.8595], [3.717, 0.8690], [3.742, 0.8885], [3.766, 0.9110], [3.791, 0.9325], [3.850, 0.9790], [3.900, 1.0300], [3.930, 1.0900]]) };
/** the driver's pocket is the shorter one: x of the passenger's side that belongs to the driver's x */
const back = (x) => x + 0.030 * ss(3.24, 3.45, x) * ss(3.72, 3.58, x), fore = (x) => { let q = x; for (let i = 0; i < 24; i++) q = x - (back(q) - q); return q; };

const TIP = 3.5530;
/** half width of the armrest's box at height y: it spreads toward the floor */
export const boxN = (y) => 0.1455 + 0.0115 * ss(1.206, 1.104, y) + 0.007 * ss(1.09, 0.99, y);
/** one side's shape; `L`: the driver's */
export function flank(L) {
  const u = L ? back : (x) => x, low = L ? lowY.L : lowY.R, sN = (x) => seamN(x) - leanN(u(x)), sY = (x) => stripY(u(x)), lY = (x) => lipY(u(x));
  const topY = (x) => (u(x) < TIP ? lY(x) : sY(x));
  // Toward its point the mouth's lip draws in under the strip; on the driver's side the skirt runs on ahead of it as one calm surface, up to the knee panel, and the lip only gives way as far as the strip needs (5490;
  // owner, 732: drawn in like the passenger's it left a dent and a crease there)
  const inward = (x) => ss(3.484, 3.549, u(x)) * (L ? 0.45 : 1);
  /** the mouth's lip: on the skirt's face, but toward the point it draws in under the strip */
  const lipN = (x) => lerp(skirtN(x) - 0.0004, sN(x) - 0.0006, inward(x));
  /** skin of box and skirt: under the mouth a soft slope leads out to the face, which draws in a little toward the carpet (5490); ahead of the mouth it lies level with the strip */
  const skin = (x, y) => {
    const q = u(x), d = Math.max(0, topY(x) - y), top = lerp(skirtN(x), sN(x) - 0.0006, ss(3.545, L ? 3.640 : 3.582, q) * (L ? ss(0.030, 0.004, d) : 1)), out = skirtN(x) + 0.0060 * (1 - ss(3.44, 3.58, q)), face = lerp(top, out, ss(0, 0.024, d)) - 0.014 * Math.min(1, Math.max(0, d - 0.02) / 0.15) ** 1.4;
    return lerp(boxN(y), face, ss(3.000, 3.100, x) * lerp(ss(1.050, 1.000, y), 1, ss(3.060, 3.110, x)));
  };
  return { u, low, sN, sY, lY, lipN, skin };
}

/** f: group in left-side convention (sculpt.js); mats: tan, wall; box: outline of the armrest's box above the skirt, from its front edge to the rear */
export function buildFlank(f, L, { tan, wall, box, rear }) {
  const S = flank(L), un = L ? fore : (x) => x, put = (geo, m, name, cast = false) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; f.add(o); return o; }, END = L ? 3.922 : 3.645;
  // ---- the upper edge of skirt and box, all the way from the mouth's point round to the rear: a small wall, a round, and along the mouth a slanted facet, 10 mm wide (7874)
  const lip = []; for (let q = 3.5850; q > 3.095; q -= q > 3.47 ? 0.0050 : 0.030) lip.push([un(q), q < 3.572 ? lipY(q) : stripY(q) + 0.0145]);      // ahead of the point it rises on behind the strip, so that the facet runs out under the strip's edge
  const mouth = fillet([[3.095, lipY(3.095)], [3.0505, 1.0090], [3.0502, 1.0585], [3.0285, 1.0815], [3.0215, 1.1035]], [0, 0.012, 0.004, 0.008, 0], 5), edge = dense([...lip, ...mouth, ...box], 0.045);
  const W = edge.map(([x, y]) => (0.0036 + 0.0066 * ss(3.586, 3.572, S.u(x)) * ss(3.060, 3.150, x)));
  const nor = edge.map((p, i) => { const a = edge[Math.max(0, i - 1)], b = edge[Math.min(edge.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), off = (i, d) => [edge[i][0] + nor[i][0] * d, edge[i][1] + nor[i][1] * d];
  const facet = edge.map(([x, y], i) => {
    const w = W[i], r = 0.0026, n1 = S.skin(...off(i, w)), n0 = Math.min(n1 - 0.0004, S.lipN(x)), at = (d, n) => [...off(i, d), n], m = lerp(n0, n1, r / w), c = Math.SQRT1_2;
    return [[x, y, n0 - (y > 1.12 ? 0.010 : 0.0068)], [x, y, n0 - r], at(r * (1 - c), lerp(n0, m, 1 - c) - r * (1 - c)), at(r, m), at(lerp(r, w, 0.5), lerp(m, n1, 0.5)), at(w, n1), at(w, n1), at(w + 0.0030, S.skin(...off(i, w + 0.0030)) - 0.0010)];
  });
  put(loft(facet), tan, 'consoleFlankEdge', true);
  // behind the box's front edge a small slanted face closes the corner under the strip (5488)
  put(loft([[[3.0245, 1.0830, 0.1530], [3.0492, 1.0572, 0.1530]], [[3.0270, 1.0830, 0.1425], [3.0480, 1.0690, 0.1345]]], { flip: true }), tan, 'consoleFlankCorner');
  // ---- skirt and box: their lower edge goes 8 mm into the carpet, so that the two meet in one line
  const low = []; for (let x = rear; x < (L ? 3.92 : 3.765); x += x > 3.58 ? 0.014 : 0.035) low.push([x, S.low(x) - 0.008]);
  const under = []; for (let x = END - (L ? 0 : 0.0005); x > un(3.588); x -= 0.018) under.push([x, S.sY(x) + 0.0145]);       // tucked under the strip
  const front = L ? [[3.924, S.low(3.924) - 0.008], [3.924, 1.060]] : fillet([[3.772, S.low(3.772) - 0.008], [3.774, 0.9560], [3.688, 0.9600], [3.664, 0.9640], [3.6535, 0.9820], [END, 1.0060], [END, S.sY(END) + 0.0145]], [0, 0, 0, 0.010, 0.010, 0.006, 0], 4);
  put(relief([...low, ...front, ...under, ...edge.map((_, i) => off(i, W[i]))], [], S.skin, { roll: 0, skirt: (x, y) => S.skin(x, y) - 0.010, skip: (x, y) => L || x < 3.6440 || y < 0.9600, cell: 0.036, k: 4, step: 0.030 }), tan, 'consoleFlank', true);

  // ---- strip: a face leaning in under the satin rail, a chamfer, and an edge turned back into the pocket
  const X = [3.0200, 3.030, 3.05, 3.08, 3.12, 3.17, 3.22, 3.267, 3.30, 3.333, 3.36, 3.383, 3.402, 3.419, 3.436, 3.446, 3.455, 3.463, 3.471, 3.478, 3.484, 3.490, 3.4955, 3.501, 3.507, 3.513, 3.520, 3.527, 3.534, 3.5410, 3.548, 3.555, 3.562, 3.570, 3.580, 3.592, 3.606, 3.624].map(un).concat(L ? [3.65, 3.72, 3.92] : [3.6445]);
  const sec = (x, end = 0) => {
    const q = S.u(x), a = seamN(x), y = S.sY(x), n = S.sN(x), k = ss(3.585, 3.548, q), hc = lerp(0.0016, 0.0092 + 0.0036 * ss(3.485, 3.505, q) * ss(3.56, 3.53, q), k), dc = lerp(0.0012, 0.0078, k), nc = n + dc, e = end * 0.012;
    const yc = y + hc, g = (1.1012 - yc), fc = (d) => lerp(nc, a, Math.min(1, d / g));          // the face is straight from the seam to the chamfer
    return [[1.1046, a - 0.0050], [1.1040, a - 0.0016], [1.1026, a - 0.0003], [1.1012, a], [yc + 0.0040, fc(0.0040)], [yc + 0.0008, fc(0.0008) - 0.0001], [yc - 0.0008, nc - 0.0008 * dc / hc - 0.0002], [y + 0.0022, n + 0.0022 * dc / hc], [y + 0.0006, n + 0.0002], [y, n - 0.0012], [y + 0.0004, n - 0.0032], [y + 0.0040, n - 0.0085]].map(([v, m]) => [x, v, m - e]);
  };
  const rows = X.map((x) => sec(x)); if (!L) rows.push(sec(3.6452, 0.06), sec(3.6456, 1)); put(loft(rows, { flip: true }), tan, 'consoleStrip', true);

  // ---- the pocket: an inner wall, a floor, an outer wall up to the lip, a front and a rear end. The passenger's floor steps up 9 mm at the front (7874, 7875), the driver's drops in the middle, with a ledge along the inner wall (5490)
  const XF = un(3.5560), XR = 3.0440, inN = (x) => Math.min(0.1450, S.sN(x) - 0.0120), P = [XR, 3.052, 3.08, 3.14, 3.20, 3.255, 3.262, 3.275, 3.282, 3.34, 3.40, 3.44, 3.450, 3.466, 3.482, 3.489, 3.496, 3.505, 3.515, ...(L ? [] : [3.528, 3.531, 3.537, 3.540, 3.548, XF])].filter((x) => x <= XF);
  if (L && P[P.length - 1] < XF) P.push(XF);
  const well = P.map((x) => {
    const y1 = L ? 0.9650 - 0.0170 * ss(3.262, 3.276, x) * ss(3.490, 3.455, x) : 0.9570 + 0.0085 * ss(3.5305, 3.5380, x), ledge = L ? 0.0130 * ss(3.262, 3.268, x) * ss(3.486, 3.452, x) : 0, ni = inN(x), yl = Math.min(S.lY(x), 1.030), nl = Math.min(S.lipN(x), S.skin(x, yl - 0.004)), yt = S.sY(x), i1 = ni - ledge, o1 = nl - 0.0072, ym = 0.9950;
    return [[yt + 0.0030, S.sN(x) - 0.0068], [yt + 0.0060, lerp(S.sN(x), ni, 0.6)], [yt + 0.0045, ni + 0.0025], [yt + 0.0005, ni], [ym + 0.0012, ni], [ym, ni - 0.0008], [ym - 0.0008, i1 + 0.0002], [y1 + 0.0065, i1], [y1 + 0.0019, i1 + 0.0019], [y1, i1 + 0.0065], [y1, o1 - 0.0065], [y1 + 0.0019, o1 - 0.0019], [y1 + 0.0065, o1], [yl - 0.0100, o1 + 0.0002], [yl - 0.0036, nl - 0.0056]].map(([v, n]) => [x, v, n]);
  });
  put(loft(well, { flip: true }), wall, 'consolePocket'); put(cap(well[0], [1, 0, 0]), wall, 'consolePocketEnd'); put(cap(well[well.length - 1], [-1, 0, 0]), wall, 'consolePocketEnd');
}
