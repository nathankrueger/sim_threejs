// Storage you can actually look into: centre console (photos 5488, 5490, 7874, 7875, 5806) and glovebox.
// Console: tan box with a hollow, lined bin under a hinged armrest (tan top and nose, black cheeks); behind it a gloss cap and a
// black hollow with two cupholders for the back seat. Ahead of it a tray sunk between two satin rails with knurled strips: a bin on
// the driver's side, two cups in a figure-eight on the passenger's, a slot between two cross bars and a phone tray against the stack.
// The rails swell and flare round the foot of the stack; below each a tan strip, a long black cubby and a skirt that bulges out.
// Its points were triangulated from 5488, 5490, 5491, 7874, 7875 and 5806.
// Glovebox: the lower dash is really cut open; the door carries a bucket that tilts out with it.
// Not visible in any photo, so inferred: the inside of the console bin (tray, mat) and the glovebox bucket.
import * as THREE from 'three';
import { TM } from './mats.js';
import { mat } from '../core/materials.js';
import { rbox, roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { PM } from './doorpanel.js';
import { DM } from './dash-kit.js';
import { ss, lerp, edge, sdf, fillet, dense, relief, loft, cap, bead, stitches } from './sculpt.js';
import { D } from './dims.js';

const cache = new Map();
const std = (k, o) => { if (!cache.has(k)) { const m = new THREE.MeshStandardMaterial(o); m.name = k; cache.set(k, m); } return cache.get(k); };
const M = {
  liner: () => std('binLiner', { color: 0x232325, roughness: 0.96, side: THREE.DoubleSide }),   // flocked lining
  deck: () => std('consoleSatin', { color: 0x2c2d2f, roughness: 0.44, metalness: 0.05 }),
};
const mesh = (parent, geo, m, name, cast = false) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
const rr = (w, h, r, cx = 0, cy = 0) => fillet([[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]], r, 6);
const circle = (cx, cy, r, n = 36) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);

/** Lined well: closed plan contour [[x, z], ...] at height y0, walls going down `depth` (inset by `taper`), coved into a floor. */
function wellGeo(loop, y0, depth, { taper = 0.004, cove = 0.008 } = {}) {
  const n = loop.length; let cx = 0, cz = 0; loop.forEach((p) => { cx += p[0] / n; cz += p[1] / n; });
  const N = loop.map((p, i) => { const a = loop[(i - 1 + n) % n], b = loop[(i + 1) % n]; let x = b[1] - a[1], z = -(b[0] - a[0]); const l = Math.hypot(x, z) || 1; x /= l; z /= l; return x * (cx - p[0]) + z * (cz - p[1]) < 0 ? [-x, -z] : [x, z]; });
  const S = [[0, 0], [taper * 0.5, -depth * 0.5], [taper, -depth + cove]]; for (let k = 1; k <= 4; k++) { const a = (k / 4) * Math.PI / 2; S.push([taper + cove * (1 - Math.cos(a)), -depth + cove - cove * Math.sin(a)]); }
  const pos = [], idx = [], R = S.length; loop.forEach((p, i) => S.forEach(([d, h]) => pos.push(p[0] + N[i][0] * d, y0 + h, p[1] + N[i][1] * d)));
  let area = 0; loop.forEach((p, i) => { const q = loop[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }); const ccw = area > 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < R - 1; j++) { const a = i * R + j, b = ((i + 1) % n) * R + j; if (ccw) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const c = pos.length / 3; pos.push(cx, y0 - depth, cz); for (let i = 0; i < n; i++) { const a = i * R + R - 1, b = ((i + 1) % n) * R + R - 1; if (ccw) idx.push(a, b, c); else idx.push(b, a, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Vertical band around a plan contour from y0 down to y1. */
function skirtGeo(loop, y0, y1) {
  const n = loop.length, pos = [], idx = []; for (const [x, z] of loop) pos.push(x, y0, z, x, y1, z);
  for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** the same facing into the opening */
const skirtIn = (loop, y0, y1) => { let area = 0; loop.forEach((p, i) => { const q = loop[(i + 1) % loop.length]; area += p[0] * q[1] - q[0] * p[1]; }); return skirtGeo(area > 0 ? loop.slice().reverse() : loop, y0, y1); };
/** leather grain in true size on a loft of rows with `n` points: metres along the rows and round the section. (Its usual flat projection drew the pebble out into hairs where the cheek rolls over.) */
function grainUV(g, n, scale = 7.5) {
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i += n) { let v = 0; for (let j = 0; j < n; j++) { const k = i + j; if (j) v += Math.hypot(p.getX(k) - p.getX(k - 1), p.getY(k) - p.getY(k - 1), p.getZ(k) - p.getZ(k - 1)); uv.setXY(k, p.getX(i + (n >> 1)) * scale, v * scale); } } return g;
}
/** plate lying flat: outline and holes in (x, z), top face at y */
function flatPlate(parent, outline, holes, y, t, b, m, name) {
  const sh = shapeFrom(outline.map(([x, z]) => [x, -z])); for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const o = slab(sh, t, b, m, 2); o.geometry.rotateX(-Math.PI / 2); o.position.y = y; o.name = name; parent.add(o); return o;
}

// ==================================================================== console
/** value of a [x, value] table at x, straight between its points */
const tab = (T) => (x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T[T.length - 1][1]; };
// Long lines of the front half, half widths and heights at x, seen in 5488 and 7874 together (they miss each other by under 0.5 mm):
const seamN = tab([[3.02, 0.158], [3.26, 0.1645], [3.333, 0.1660], [3.370, 0.1680], [3.386, 0.1735], [3.402, 0.1785], [3.419, 0.1835], [3.436, 0.1880], [3.450, 0.1930], [3.464, 0.1990], [3.479, 0.2050], [3.496, 0.2095], [3.555, 0.2270], [3.62, 0.2400]]);   // satin over tan
const crestN = tab([[3.02, 0.1475], [3.18, 0.1490], [3.33, 0.1510], [3.369, 0.1530], [3.385, 0.1600], [3.398, 0.1690], [3.412, 0.1780], [3.425, 0.1850], [3.435, 0.1950], [3.447, 0.2040], [3.460, 0.2130], [3.475, 0.2180], [3.517, 0.2260], [3.62, 0.2380]]), crestY = tab([[3.02, 1.1505], [3.369, 1.1520], [3.385, 1.1545], [3.412, 1.1580], [3.447, 1.1620], [3.62, 1.1620]]);
const ridgeN = tab([[3.02, 0.1370], [3.355, 0.1455], [3.402, 0.1380], [3.47, 0.1290], [3.62, 0.1290]]), ridgeY = tab([[3.02, 1.1535], [3.355, 1.1555], [3.402, 1.1550], [3.47, 1.1500], [3.62, 1.1500]]);   // top edge of the knurled strip, then of the tray
const stripN = tab([[3.02, 0.1330], [3.05, 0.1340], [3.267, 0.1500], [3.383, 0.1515], [3.402, 0.1525], [3.421, 0.1555], [3.436, 0.1625], [3.455, 0.1650], [3.471, 0.1690], [3.484, 0.1780], [3.494, 0.1920], [3.513, 0.2000], [3.575, 0.2240], [3.65, 0.2430], [3.71, 0.2460]]);      // lower edge of the tan strip
const skirtN = tab([[3.00, 0.1620], [3.09, 0.1720], [3.18, 0.1980], [3.28, 0.2160], [3.36, 0.2220], [3.46, 0.2245], [3.56, 0.2270], [3.65, 0.2430], [3.71, 0.2460], [3.80, 0.2480]]);
/** the tan skin in world x: lid box, undercut strip under the satin rail, and the skirt that bulges out beside the cubby */
const flankN = (x, y) => {
  const box = 0.1455 + 0.0115 * ss(1.206, 1.104, y) + 0.007 * ss(1.09, 0.99, y), low = Math.max(0, 1.003 - y), skirt = skirtN(x) - 0.012 * Math.min(1, low / 0.16) ** 1.4, strip = lerp(stripN(x), seamN(x), Math.min(1, Math.max(0, (y - 1.072) / 0.032)));
  return lerp(lerp(box, strip, ss(3.030, 3.095, x) * ss(1.115, 1.095, y)), skirt, ss(1.045, 1.012, y) * ss(3.02, 3.10, x));
};

/** parent: seat-frame group (x along the cab); returns { lid } (hinge group, opens with +z rotation). Everything in here is measured in the truck's x. */
export function buildConsole(parent, { floorY }) {
  const g = new THREE.Group(); g.name = 'console'; g.position.x = -(D.hx - 2.33); parent.add(g);
  const tan = mat('dashTan'), satin = PM.satin(), deck = M.deck(), liner = M.liner(), chrome = TM.chrome(), black = mat('leatherTruckBlack');
  const YL = 1.203, XR = 2.425, X0 = 2.712, X1 = 3.0065, YD = 1.1360;     // box rim; rear end, hinge line, front of the box; tray deck
  const rimY = tab([[2.425, 1.158], [2.47, 1.196], [2.49, 1.213], [2.52, 1.236], [2.551, 1.256], [2.575, 1.2665], [2.60, 1.2735], [2.63, 1.2790], [2.66, 1.2810], [2.72, 1.2815]]), bandY = (x) => Math.min(1.2125, rimY(x) - 0.030);   // the black end piece falls away to the rear (5488)

  // ---- tan skins with the long cubby, and the satin rail: one per side
  const cub = fillet([[3.0520, 1.0655], [3.15, 1.0690], [3.267, 1.0728], [3.383, 1.0722], [3.421, 1.0714], [3.455, 1.0685], [3.484, 1.0665], [3.513, 1.0546], [3.545, 1.0340], [3.574, 1.0165], [3.545, 1.0045], [3.510, 0.9975], [3.45, 1.0010], [3.33, 1.0040], [3.14, 1.0035], [3.082, 1.0085]], [0.003, 0.3, 0.3, 0.2, 0.1, 0.08, 0.05, 0.05, 0.1, 0.004, 0.02, 0.05, 0.2, 0.3, 0.05, 0.02], 4);
  const cubTop = tab([[3.052, 1.0655], [3.267, 1.0728], [3.421, 1.0714], [3.484, 1.0665], [3.513, 1.0546], [3.545, 1.0340], [3.574, 1.0165]]);
  for (const s of [-1, 1]) {
    const f = new THREE.Group(); if (s > 0) f.scale.z = -1; g.add(f);
    const back = []; for (let x = XR; x < 2.735; x += 0.025) back.push([x, bandY(x)]);
    const out = [[XR, floorY + 0.006], [3.37, floorY + 0.006], [3.45, 0.820], [3.52, 0.842], [3.67, 0.878], [3.78, 0.925], [3.72, 0.955], [3.65, 0.990], [3.622, 1.024], [3.60, 1.1035], [3.0215, 1.1035], [X1, YL + 0.004], [2.735, YL + 0.004], ...back.reverse()];
    mesh(f, relief(out, [cub], flankN, { roll: 0.004, skirt: (x, y) => flankN(x, y) - 0.020, holeSkirt: (x, y) => flankN(x, y) - 0.013, cell: 0.036, step: 0.04, fine: (x, y) => x > 3.0 && x < 3.62 && y > 0.96 && y < 1.11 }), tan, 'consoleFlank', true);
    { // the cubby: black inside, its floor sunk behind the skirt; the tray above stays clear
      const xs = [3.040]; for (let i = 0; i <= 14; i++) xs.push(lerp(3.050, 3.590, i / 14)); const rows = xs.map((x) => { const y = cubTop(x) + 0.003, o = Math.max(0.150, flankN(x, 1.0) - 0.0085), e = x < 3.05 || x > 3.58 ? 0.02 : 0; return [[Math.max(0.132, stripN(x) - 0.004), y], [0.1275, y - 0.002], [0.1245, y - 0.012], [0.1245 + e, 1.0], [0.1265 + e, 0.966], [0.134 + e, 0.956], [o - 0.010 - e, 0.956], [o - 0.002 - e, 0.966], [o - e, 1.004]].map(([n, q]) => [x, q, n]); });
      mesh(f, loft(rows, { flip: true }), liner, 'consoleCubby'); for (const [r, d] of [[rows[0], 1], [rows[rows.length - 1], -1]]) mesh(f, cap(r, [d, 0, 0]), liner, 'consoleCubbyEnd');
    }
    // rail: a low face leaning out to the tan strip with a faint crease along it, a flat top, the knurled strip sloping in to the tray and a polished edge below it; toward the stack it swells and flares (7874, 5806)
    const xs = [3.0208, 3.0214, 3.0228, 3.0250, 3.05, 3.10, 3.17, 3.24, 3.30, 3.345, 3.357, 3.366, 3.376, 3.386, 3.394, 3.402, 3.411, 3.419, 3.428, 3.436, 3.443, 3.450, 3.457, 3.465, 3.474, 3.484, 3.496, 3.515, 3.54, 3.57, 3.60];
    const wide = (x) => ss(3.262, 3.296, x), tipX = 3.3585;                // where the polished edge ends the strip grows inward over its place
    const sec = (x) => { const a = seamN(x), c = crestN(x), y = crestY(x), r = ridgeN(x), q = ridgeY(x), e = edge(x - 3.0208, 0.004), i = x < tipX ? r - 0.0150 - 0.0045 : r - 0.010; return [[a - 0.013, 1.0990], [a - 0.0010, 1.1030], [a + 0.0002, 1.1050], [lerp(a, c, 0.55) + 0.0032, 1.1300], [lerp(a, c, 0.62) + 0.0030, 1.1335], [c + 0.0016, y - 0.0065], [c + 0.0004, y - 0.0018], [c - 0.0024, y + 0.0002], [lerp(c, r, 0.55), lerp(y, q, 0.45)], [r, q], [r - 0.0008, q - 0.0016], [i, YD + 0.001], [i - 0.0008, YD - 0.030]].map(([n, v]) => [x, v - (v > 1.14 ? e : 0), n - (n > 0.13 ? e : 0)]); };
    const rail = xs.map(sec); mesh(f, loft(rail), satin, 'consoleRail', true); mesh(f, cap(rail[0], [-1, 0, 0]), satin, 'consoleRailEnd');
    const strip = [], bright = []; for (const x of [3.0225, 3.06, 3.12, 3.18, 3.24, 3.262, 3.270, 3.279, 3.288, 3.296, 3.310, 3.327, 3.3585]) { const r = ridgeN(x), q = ridgeY(x), w = wide(x), L = lerp(0.0125, 0.0185, w) * (x > 3.3275 ? Math.max(0.02, (3.3585 - x) / 0.031) : 1), o = [[-0.0002, 0.0002], [0.0004, 0.0013]], c = Math.SQRT1_2; strip.push([[r - 0.0002, q + 0.0001], [r - 0.0010, q + 0.0010], [r - 0.0010 - (L - 0.001) * c, q + 0.0010 - (L - 0.001) * c], [r - L * c, q - L * c - 0.0004]].map(([n, y]) => [x, y, n])); if (x < 3.299) { const n0 = r - L * c, y0 = q - L * c - 0.0004, k = 1 - 0.95 * w; bright.push([[n0 + 0.0002, y0 + 0.0002], [n0 - 0.0012 * k, y0 - 0.0006 * k], [n0 - 0.0040 * k, y0 - 0.0052 * k], [n0 - 0.0048 * k, y0 - 0.0082 * k]].map(([n, y]) => [x, y, n])); } }
    mesh(f, loft(strip), DM.knurl(), 'consoleRailStrip'); mesh(f, loft(bright), chrome, 'consoleRailEdge');
    mesh(f, bead([3.361, 3.38, 3.402, 3.43, 3.466].map((x) => [x, ridgeY(x) + 0.0004, ridgeN(x) - 0.0006]), 0.0007, { seg: 5 }), chrome, 'consoleRailLine');       // thin line that carries on along the tray (5488)
  }

  // ---- tray between the rails: frame, bin on the driver's side, two cups in a figure-eight on the passenger's, a slot between two bars, phone tray (5488, 5490, 5806)
  const W = 0.1295, bin = dense(fillet([[3.0560, -0.1185], [3.2920, -0.1185], [3.2920, -0.0045], [3.0560, -0.0045]], [0.014, 0.024, 0.012, 0.010], 6), 0.03, true);
  const eight = dense(fillet([[3.0600, 0.0125], [3.1220, 0.0125], [3.1560, 0.0360], [3.1890, 0.0360], [3.2240, 0.0125], [3.2910, 0.0125], [3.2910, 0.1190], [3.2240, 0.1190], [3.1890, 0.0985], [3.1560, 0.0985], [3.1220, 0.1190], [3.0600, 0.1190]], [0.018, 0.022, 0.012, 0.012, 0.022, 0.018, 0.018, 0.022, 0.012, 0.012, 0.022, 0.018], 6), 0.02, true);
  const tray = dense(rr(0.176, 0.238, 0.010, 3.402, 0), 0.03, true);
  flatPlate(g, [[3.0290, -W], [3.500, -W], [3.500, W], [3.0290, W]], [bin, eight, tray], YD, 0.014, 0.0018, deck, 'consoleDeck');
  const shrink = (P, d) => { const o = sdf([P]), n = P.length; return P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], k = o(p[0] + u[0] * 0.002, p[1] + u[1] * 0.002) > 0 ? d : -d; return [p[0] + u[0] * k, p[1] + u[1] * k]; }); };
  mesh(g, skirtIn(bin, YD - 0.001, YD - 0.022), deck, 'consoleWell'); { const low = dense(rr(0.2180, 0.0960, 0.014, 3.1740, -0.0610), 0.03, true); flatPlate(g, shrink(bin, -0.001), [low], YD - 0.0205, 0.004, 0.0012, deck, 'consoleLedge'); mesh(g, wellGeo(low, YD - 0.022, 0.074, { taper: 0.004, cove: 0.009 }), liner, 'consoleWell'); }
  { // cups: the rim steps down twice, then two round wells with four long rubber fingers each
    const cups = [[3.1080, 0.0655], [3.2400, 0.0655]], R = 0.0465, round = circle(0, 0, R), L = cups.map(([x, z]) => round.map(([a, b]) => [x + a, z + b]));
    mesh(g, skirtIn(eight, YD - 0.001, YD - 0.0165), deck, 'cupholderRim'); flatPlate(g, shrink(eight, -0.001), L, YD - 0.0150, 0.004, 0.0012, PM.piano(), 'cupholderStep');
    cups.forEach(([x, z], i) => {
      mesh(g, wellGeo(L[i], YD - 0.0165, 0.066, { taper: 0.005, cove: 0.005 }), liner, 'cupholder');
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.003, 32), TM.rubber()); pad.position.set(x, YD - 0.0815, z); pad.name = 'cupholderPad'; g.add(pad);
      for (let k = 0; k < 4; k++) { const q = (k + 0.5) * Math.PI / 2, f = rbox(0.0085, 0.052, 0.0150, deck, { r: 0.003 }); f.position.set(x + Math.cos(q) * 0.0425, YD - 0.0480, z + Math.sin(q) * 0.0425); f.rotation.set(0, -q, 0.12, 'YXZ'); f.name = 'cupholderFinger'; g.add(f); }
    });
    // two grips to lift the insert out, each a sloping plate with a raised edge, their pictograms beside them on the waist
    for (const [z, d] of [[0.0200, -1], [0.1095, 1]]) { const T = shapeFrom([[-0.0335, -0.0085], [0.0335, -0.0085], [0.0225, 0.0085], [-0.0225, 0.0085]]), t = slab(T, 0.010, 0.0020, deck, 2); t.geometry.rotateX(-Math.PI / 2); if (d > 0) t.rotation.y = Math.PI; t.rotation.x = 0.42 * (d > 0 ? -1 : 1); t.rotation.order = 'XYZ'; t.position.set(3.1700, YD + 0.0085, z); t.name = 'cupholderTab'; g.add(t); }
  }
  for (const [x, w, h] of [[3.3040, 0.0190, 0.0100], [3.3420, 0.0095, 0.0130]]) { const b = rbox(w, h, 2 * W - 0.010, satin, { r: 0.0030 }); b.position.set(x, 1.1440 - h / 2, 0); b.name = 'consoleCrossBar'; g.add(b); }
  mesh(g, wellGeo(tray, YD - 0.002, 0.060, { taper: 0.003, cove: 0.007 }), liner, 'consoleWell'); { const b = rbox(0.006, 0.034, 2 * W - 0.026, deck, { r: 0.002 }); b.position.set(3.3420, 1.1150, 0); b.name = 'consoleTrayWall'; g.add(b); }
  { // gloss bar across the front of the tray with a knurled insert and bright edges (5488, 7875)
    const T = new THREE.Group(); T.position.set(3.4470, 1.1530, 0); T.rotation.z = 0.35; g.add(T); const put = (o, x, y, z, n) => { o.position.set(x, y, z); o.name = n; o.receiveShadow = true; T.add(o); };
    put(rbox(0.034, 0.008, 0.240, PM.piano(), { r: 0.003 }), 0, 0, 0, 'trayBar'); put(rbox(0.0024, 0.0024, 0.234, chrome, { r: 0.001 }), -0.0148, 0.0040, 0, 'trayBarEdge'); put(rbox(0.0024, 0.0024, 0.234, chrome, { r: 0.001 }), 0.0148, 0.0040, 0, 'trayBarEdge');
    const kn = loft([-1, 1].map((q) => [[-0.0105, 0.0042], [-0.0095, 0.0054], [0.0095, 0.0054], [0.0105, 0.0042]].map(([x, y]) => [x, y, -(0.030 + q * 0.050)])), { flip: true }); put(new THREE.Mesh(kn, DM.knurl()), 0, 0, 0, 'trayBarKnurl');
  }
  { // charging pad with its ribbed field (5806)
    const pad = rbox(0.118, 0.005, 0.180, TM.rubber(), { r: 0.0024 }); pad.position.set(3.4130, YD - 0.0590, 0); pad.name = 'phonePad'; g.add(pad);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const r = rbox(0.0215, 0.0022, 0.022, TM.rubber(), { r: 0.001 }); r.position.set(3.3740 + i * 0.0265, YD - 0.0560, -0.042 + j * 0.028); r.name = 'phonePadRib'; g.add(r); }
  }

  // ---- box under the lid: black front wall, rim, flocked bin with a mat, rails and a lift-out tray (inside: inferred)
  { const b = rbox(0.012, 0.330, 0.288, deck, { r: 0.004 }); b.position.set(3.0140, YL - 0.1660, 0); b.name = 'consoleBoxEnd'; g.add(b); }
  const bx = [2.752, 2.978], bz = 0.116, xm = (bx[0] + bx[1]) / 2, plan = rr(bx[1] - bx[0], bz * 2, 0.022, xm, 0);
  flatPlate(g, rr(X1 - 2.708 + 0.010, 0.286, 0.010, (X1 + 2.708) / 2 + 0.002, 0), [plan], YL + 0.0030, 0.012, 0.0022, deck, 'consoleRim');
  const DEEP = 0.250; mesh(g, wellGeo(dense(plan, 0.03, true), YL + 0.0015, DEEP, { taper: 0.008, cove: 0.012 }), liner, 'consoleBin');
  flatPlate(g, rr(0.186, 0.190, 0.02, xm, 0), [], YL - DEEP + 0.0085, 0.005, 0.001, TM.rubber(), 'consoleBinMat');
  for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.0018, 0.004), TM.rubber()); r.position.set(xm, YL - DEEP + 0.0092, -0.076 + i * 0.019); r.name = 'consoleMatRib'; g.add(r); }
  for (const s of [-1, 1]) { const r = rbox(0.200, 0.006, 0.008, deck, { r: 0.002 }); r.position.set(xm, YL - 0.0625, s * (bz - 0.0045)); r.name = 'consoleTrayRail'; g.add(r); }
  { // tray: thin-walled, hung on the rails at the front
    const xa = bx[1] - 0.112, xb = bx[1] - 0.012, w = 0.208, yT = YL - 0.018, o = rr(xb - xa, w, 0.012, (xa + xb) / 2, 0), c = dense(rr(xb - xa - 0.010, w - 0.012, 0.010, (xa + xb) / 2, 0), 0.03, true);
    flatPlate(g, o, [c], yT, 0.004, 0.0012, deck, 'consoleTrayRim'); mesh(g, wellGeo(c, yT - 0.001, 0.034, { taper: 0.003, cove: 0.006 }), liner, 'consoleTray');
    mesh(g, skirtGeo(o, yT - 0.002, yT - 0.040), liner, 'consoleTrayShell'); flatPlate(g, rr(xb - xa - 0.003, w - 0.003, 0.011, (xa + xb) / 2, 0), [], yT - 0.0385, 0.002, 0, deck, 'consoleTrayBottom');
  }

  // ---- armrest lid, 33 cm long: hinged along the polished line behind it, its rear edge slanting forward to the bottom
  const lid = new THREE.Group(); lid.name = 'consoleLid'; lid.position.set(X0, YL + 0.082, 0); g.add(lid);
  {
    const L = 0.323, H = 0.092, W2 = 0.1495, ZS = 0.1265, Y0 = -0.0800, xs = [0, 0.0006, 0.002, 0.005, 0.009, 0.014]; for (let i = 1; i < 12; i++) xs.push(lerp(0.014, L - 0.046, i / 12)); for (const d of [0.046, 0.038, 0.030, 0.023, 0.0165, 0.011, 0.0065, 0.003, 0.0008, 0]) xs.push(L - d);
    const col = (x) => {                                         // half section, bottom → crown: [z, y]
      const eR = edge(x, 0.010), eF = edge(L - x, 0.045), eT = edge(L - x, 0.034) * 0.9 + eR, w = W2 - eF * 0.95 - eR, h = H - eT, zs = ZS - eF * 0.80, r = Math.min(0.026, h - 0.012), c = [[w - 0.0075, 0.002], [w - 0.0040, 0.004], [w - 0.0024, 0.0085], [w - 0.0006, 0.022], [w, 0.036], [w - 0.0006, h - r - 0.004]];
      for (let k = 1; k <= 7; k++) { const a = (k / 8) * Math.PI / 2; c.push([lerp(w - r, w - 0.0006, Math.cos(a)), h - r - 0.004 + (r - 0.0045) * Math.sin(a)]); }
      const ys = h - 0.0085; c.push([zs + 0.0016, ys + 0.0004], [zs, ys - 0.0016]);
      return { side: c, seam: [zs, ys - 0.0016], top: [[zs, ys - 0.0016], [zs - 0.0016, ys + 0.0006], ...[0.92, 0.80, 0.62, 0.42, 0.2, 0].map((q) => [zs * q, ys + 0.0006 + 0.0080 * (1 - q * q) ** 0.8])] };
    };
    const X = (x, y) => x + 0.018 * (1 - y / H) * Math.max(0, 1 - x / 0.12) - 0.027 * Math.max(0, 1 - y / 0.040) ** 1.3 * ss(L - 0.10, L, x);   // rear edge slants, the nose rolls back under
    const P = (x, y, n) => [X(x, y), y + Y0, n], full = (x, half) => { const up = half.map(([z, y]) => P(x, y, z)); return [...up, ...up.slice(0, -1).reverse().map(([a, y, n]) => [a, y, -n])]; };
    for (const s of [-1, 1]) mesh(lid, grainUV(loft(xs.map((x) => col(x).side.map(([z, y]) => P(x, y, -s * z))), { flip: s > 0 }), col(L / 2).side.length), black, 'consoleLidCheek', true);
    mesh(lid, grainUV(loft(xs.map((x) => full(x, col(x).top))), col(L / 2).top.length * 2 - 1), mat('leatherTan'), 'consoleLidTop', true);
    // nose: the tan cover carries on down the front between the cheeks
    const a = col(L), r = col(0); mesh(lid, cap(full(L, [...a.side, ...a.top.slice(1)]), [1, 0, 0]), mat('leatherTan'), 'consoleLidNose'); mesh(lid, cap(full(0, [...r.side, ...r.top.slice(1)]), [-1, 0, 0]), black, 'consoleLidRear');
    for (const s of [-1, 1]) mesh(lid, stitches((t) => { const x = lerp(0.012, L - 0.006, t), q = col(x), p = P(x, q.seam[1] + 0.0012, s * (q.seam[0] + 0.0050)); return p; }, 62, 0.0006), PM.thread(), 'consoleLidStitch');
    // underside: moulded inner panel with a lined field, plus the latch
    flatPlate(lid, rr(L - 0.060, 2 * W2 - 0.034, 0.03, L / 2 - 0.004, 0), [], Y0 + 0.0035, 0.006, 0.0018, deck, 'consoleLidUnder');
    { const o = slab(shapeFrom(rr(0.205, 0.20, 0.022, L / 2 - 0.010, 0)), 0.004, 0.0015, liner, 2); o.geometry.rotateX(Math.PI / 2); o.position.y = Y0 - 0.0030; o.name = 'consoleLidLiner'; lid.add(o); }
    const lt = rbox(0.009, 0.030, 0.060, deck, { r: 0.0035 }); lt.position.set(L - 0.0005, Y0 + 0.050, 0); lt.name = 'consoleLatch'; lid.add(lt);
  }

  // ---- end piece behind the lid: a polished line, a gloss black cap, then a deep black hollow with two cups for the back seat; its rim slopes down to the rear (5488, 5491; its rear end is hidden in both: inferred)
  {
    const HB = 0.1435, HI = 0.1295, xs = [2.7300, 2.7210, 2.7060, 2.690, 2.675, 2.660, 2.645, 2.630, 2.615, 2.600, 2.585, 2.570, 2.551, 2.530, 2.51, 2.49, 2.47, 2.45, 2.435, 2.428, XR];
    for (const s of [-1, 1]) {                                     // side band from the rim down over the tan box, then over the rim into the hollow
      const f = new THREE.Group(); if (s > 0) f.scale.z = -1; g.add(f);
      mesh(f, loft(xs.map((x) => { const y = rimY(x), b = bandY(x) - 0.003, e = edge(x - XR, 0.010), n = HB - e; return [[n + 0.0010, b], [n + 0.0024, b + 0.002], [n + 0.0020, y - 0.012], [n, y - 0.003], [n - 0.0030, y], [HI + 0.0025 - e, y], [HI - e, y - 0.002], [HI - 0.002 - e, Math.min(y - 0.004, x > 2.535 ? 1.216 : 1.160)]].map(([q, v]) => [x, v, q]); }), { flip: true }), deck, 'consoleRearShell', true);
      mesh(f, bead([2.664, 2.63, 2.60, 2.57, 2.54, 2.51].map((x) => [x, rimY(x) + 0.0002, HI + 0.0030]), 0.0009, { seg: 5 }), chrome, 'consoleRearLine');
    }
    const st = rbox(0.0050, 0.0060, 0.2740, chrome, { r: 0.0018 }); st.position.set(2.7070, 1.2830, 0); st.name = 'consoleHingeStrip'; g.add(st);
    const top = loft([[2.7050, 1.2790], [2.7040, 1.2825], [2.7000, 1.2835], [2.6720, 1.2835], [2.6660, 1.2820], [2.6630, 1.2760], [2.6610, 1.2130]].map(([x, y]) => [-1, -0.5, 0, 0.5, 1].map((q) => [x, y, q * 0.1355]))); mesh(g, top, PM.piano(), 'consoleRearDeck');
    { const w = rbox(0.022, 0.110, 0.272, deck, { r: 0.004 }); w.position.set(2.7170, 1.2220, 0); w.name = 'consoleHingeWall'; g.add(w); }
    const cups = [-0.0560, 0.0560].map((z) => circle(2.6000, z, 0.0420)), yc = 1.2150;
    flatPlate(g, rr(0.128, 2 * HI, 0.004, 2.5990, 0), cups, yc, 0.010, 0.0030, deck, 'consoleRearDeck'); cups.forEach((l) => mesh(g, wellGeo(l, yc - 0.002, 0.070, { taper: 0.004, cove: 0.005 }), liner, 'rearCupholder'));
    { const b = rbox(0.114, 0.060, 2 * HI + 0.004, deck, { r: 0.006 }); b.position.set(2.4830, 1.1290, 0); b.name = 'consoleRearStep'; g.add(b); const e = rbox(0.012, 0.345, 0.280, deck, { r: 0.005 }); e.position.set(XR + 0.004, 0.982, 0); e.name = 'consoleRearEnd'; g.add(e); }
  }
  return { lid, group: g };
}

// =================================================================== glovebox
/**
 * Lower dash on the passenger's side with a real opening, plus the door and the bucket it carries.
 * xL(y): the lower dash's profile (shared with the driver's side); z0..z1: its extent.
 */
export function buildGlovebox(parent, { xL, z0, z1, yTop, ySeam, tan }) {
  const g = new THREE.Group(); g.name = 'gloveboxHousing'; parent.add(g);
  const X0 = 3.5, ZA = 0.352, ZB = 0.812, YH = 1.294;            // opening: 46 cm wide, 21 cm high
  // frame: local x = -z, y = y, n = toward the seats
  const frame = (p, x, y, z) => { const f = new THREE.Group(); f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0))); f.position.set(x, y, z); p.add(f); return f; };
  const nf = (u, y) => X0 - xL(y) - 0.012 * (1 - ss(z0, z0 + 0.02, -u) * ss(z1, z1 - 0.02, -u));
  const F = frame(g, X0, 0, 0);
  const U = fillet([[-z1, ySeam], [-z1, yTop], [-z0, yTop], [-z0, ySeam], [-ZA, ySeam], [-ZA, YH], [-ZB, YH], [-ZB, ySeam]], [0.004, 0.004, 0.004, 0.004, 0.004, 0.018, 0.018, 0.004], 6);
  mesh(F, relief(U, [], nf, { roll: 0.0035, skirt: (u, y) => nf(u, y) - 0.030, cell: 0.018, fine: (u) => -u < z0 + 0.03 || -u > z1 - 0.03 }), tan, 'lowerDashR', true);
  // the hole behind it: a dark housing with depth, closed all round
  {
    const xi = 3.422, xo = 3.640, za = ZA - 0.010, zb = ZB + 0.010, ya = ySeam + 0.0025, yb = YH + 0.012, b = new THREE.BoxGeometry(xo - xi, yb - ya, zb - za).toNonIndexed(), P = b.attributes.position, keep = [];
    for (let i = 0; i < P.count; i += 3) if (![0, 1, 2].every((k) => P.getX(i + k) < -(xo - xi) / 2 + 1e-6)) for (const k of [0, 2, 1]) keep.push(P.getX(i + k), P.getY(i + k), P.getZ(i + k));   // open toward the cabin, facing inward
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); h.computeVertexNormals(); mesh(g, h, M.liner(), 'gloveboxHousingBox').position.set((xi + xo) / 2, (ya + yb) / 2, (za + zb) / 2);
  }
  // ---- door + bucket, hinged along the bottom edge
  const zc = (ZA + ZB) / 2, hx = xL(ySeam) + 0.012, hy = ySeam + 0.006, hinge = new THREE.Group(); hinge.name = 'glovebox'; hinge.position.set(hx, hy, zc); g.add(hinge);
  const f = frame(hinge, X0 - hx, -hy, -zc), gap = 0.0022, da = -ZB + gap, db = -ZA - gap, y0 = ySeam + 0.0018, y1 = YH - gap;
  const door = fillet([[da, y0], [db, y0], [db, y1], [da, y1]], [0.006, 0.006, 0.0165, 0.0165], 6);
  // handle: a tan scoop at the inboard top corner with the lock barrel beside it (7874, 7875)
  const hc = [-ZA - 0.088, 1.246], scoop = (u, y) => 0.013 * ss(hc[0] - 0.047, hc[0] - 0.040, u) * ss(hc[0] + 0.047, hc[0] + 0.040, u) * ss(hc[1] - 0.021, hc[1] - 0.015, y) * ss(hc[1] + 0.021, hc[1] + 0.015, y);
  const nd = (u, y) => nf(u, y) - scoop(u, y);
  mesh(f, relief(door, [], nd, { roll: 0.0035, skirt: (u, y) => nf(u, y) - 0.016, cell: 0.017, fine: (u, y) => Math.abs(u - hc[0]) < 0.062 && Math.abs(y - hc[1]) < 0.036, k: 4 }), tan, 'gloveboxDoor', true);
  {
    const pn = nf(...hc), pad = slab(roundedRectShape(0.040, 0.027, 0.006), 0.010, 0.003, tan, 3); pad.rotation.y = Math.PI; pad.position.set(hc[0] - 0.019, hc[1], -(pn - 0.0015)); pad.name = 'gloveboxPaddle'; f.add(pad);
    const lk = new THREE.Mesh(new THREE.CylinderGeometry(0.0090, 0.0098, 0.013, 28), PM.piano()); lk.rotation.x = Math.PI / 2; lk.position.set(hc[0] + 0.022, hc[1], -(pn - 0.0070)); lk.name = 'gloveboxLock'; f.add(lk);
    const rg = new THREE.Mesh(new THREE.TorusGeometry(0.0092, 0.0011, 8, 28), TM.chrome()); rg.position.set(hc[0] + 0.022, hc[1], -(pn - 0.0006)); rg.name = 'gloveboxLockRing'; f.add(rg);
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.0085, 0.001), M.liner()); sl.position.set(hc[0] + 0.022, hc[1], -(pn - 0.0002)); sl.name = 'gloveboxKeyway'; f.add(sl);
  }
  // bucket (hinge frame: x rearward into the dash, y up): door inner panel, floor, back, quarter-round cheeks
  const R = 0.192, W2 = (ZB - ZA) / 2 - 0.012, t = 0.0028, dx = (y) => xL(hy + y) - hx;           // front inner face follows the door skin
  const sec = [0.1945, 0.184, 0.150, 0.110, 0.070, 0.036, 0.018].map((y) => [dx(y) + 0.0175, y]); sec.push([dx(0.008) + 0.021, 0.0105], [0.030, 0.0070], [0.060, 0.0050], [0.120, 0.0050], [0.166, 0.0065], [0.176, 0.0100], [0.1800, 0.0180], [0.1800, 0.050], [0.1795, 0.066]);
  const skin = (off, w, flip) => loft([-1, -0.5, 0, 0.5, 1].map((q) => sec.map(([x, y], i) => { const a = sec[Math.max(0, i - 1)], b = sec[Math.min(sec.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x + ((b[1] - a[1]) / l) * off, y - ((b[0] - a[0]) / l) * off, q * w]; })), { flip });
  mesh(hinge, skin(0, W2, true), M.liner(), 'gloveboxBucket'); mesh(hinge, skin(t, W2, false), M.liner(), 'gloveboxBucketOuter', true);
  { const rows = []; for (let i = 0; i <= 12; i++) { const y = lerp(y0 + 0.002, y1 - 0.0015, i / 12); rows.push([da + 0.0015, db - 0.0015].map((u) => [u, y, nf((da + db) / 2, y) - 0.0158])); } mesh(f, loft(rows), M.liner(), 'gloveboxDoorBack'); }   // closes the door skin behind the bucket
  // cheeks: sector plates of radius R about the hinge, so the bucket clears the opening as it swings
  const arc = [], a0 = Math.asin(0.066 / R), a1 = Math.PI / 2 - 0.12; for (let i = 0; i <= 14; i++) { const a = lerp(a0, a1, i / 14); arc.push([Math.min(0.1795, R * Math.cos(a)), R * Math.sin(a)]); }
  const cheek = shapeFrom([[dx(0.012) + 0.014, 0.0035], [0.172, 0.0035], [0.1810, 0.012], ...arc, [dx(0.186) + 0.014, 0.186], [dx(0.10) + 0.014, 0.10]]);
  for (const s of [-1, 1]) { const c = slab(cheek, 0.0032, 0.001, M.liner(), 1); c.position.z = s * W2 + 0.0016; c.name = 'gloveboxCheek'; hinge.add(c); }
  mesh(hinge, bead([[0.1797, 0.0665, -W2], [0.1797, 0.0665, 0], [0.1797, 0.0665, W2]], 0.0022, { seg: 6 }), M.liner(), 'gloveboxLip');
  { const m = rbox(0.118, 0.003, 2 * W2 - 0.03, M.liner(), { r: 0.0012 }); m.position.set(0.106, 0.0068, 0); m.name = 'gloveboxMat'; hinge.add(m); }
  // what lives in there: owner's manual wallet, registration envelope, a pen
  {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const q = c.getContext('2d');   // left half: manual cover, right half: envelope
    q.fillStyle = '#15171b'; q.fillRect(0, 0, 512, 512); q.strokeStyle = '#2b2e35'; q.lineWidth = 6; q.strokeRect(14, 14, 484, 484); q.fillStyle = '#c9ccd2'; q.textAlign = 'center'; q.font = '600 44px Arial'; q.fillText("OWNER'S", 256, 220); q.fillText('MANUAL', 256, 274); q.font = '26px Arial'; q.fillStyle = '#8b9099'; q.fillText('2025', 256, 330);
    q.fillStyle = '#c9c3b4'; q.fillRect(512, 0, 512, 512); q.strokeStyle = '#a9a292'; q.lineWidth = 3; q.beginPath(); q.moveTo(512, 0); q.lineTo(768, 190); q.lineTo(1024, 0); q.stroke(); q.fillStyle = '#3a3d42'; q.font = '600 30px Arial'; q.fillText('REGISTRATION', 768, 330); q.fillText('& INSURANCE', 768, 368);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const paper = new THREE.MeshStandardMaterial({ name: 'gloveboxPaper', roughness: 0.82, map: tx });
    const card = (w, h, d, u0, u1, name, x, y, z, tilt) => { const b = new THREE.BoxGeometry(w, h, d), uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) { const big = i >= 16; uv.setXY(i, big ? lerp(u1, u0, uv.getX(i)) : lerp(u0 + 0.01, u0 + 0.02, uv.getX(i)), big ? 1 - uv.getY(i) : 0.02); } b.rotateY(Math.PI / 2); const m = mesh(hinge, b, paper, name, true); m.position.set(x, y, z); m.rotation.z = tilt; };
    // both stand on the floor, leaning on the door side
    card(0.215, 0.150, 0.026, 0, 0.5, 'ownersManual', -0.0035, 0.087, -0.096, 0.20); card(0.225, 0.110, 0.0035, 0.5, 1, 'registrationEnvelope', 0.0180, 0.070, 0.088, 0.17);
    const pen = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.128, 4, 12), PM.piano()); pen.rotation.x = Math.PI / 2; pen.position.set(0.0520, 0.0130, 0.060); pen.name = 'pen'; hinge.add(pen);
  }
  return hinge;
}
