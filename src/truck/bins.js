// Storage you can actually look into: centre console (photos 5488, 5490, 7874, 7875, 5806) and glovebox.
// Console: tan box with a hollow, lined bin under a hinged armrest (tan top and nose, black cheeks); behind it a gloss cap and a
// black hollow with two cupholders for the back seat. Ahead of it a tray sunk between two satin rails with knurled strips: a bin on
// the driver's side, two cups in a figure-eight on the passenger's, a slot between two cross bars and the media bin with its sliding door against the stack; its back is in console-rear.js.
// The rails swell and flare round the foot of the stack; the tan flanks below them, with their long pockets, are in console-flank.js.
// Its points were triangulated from 5488, 5490, 5491, 7874, 7875 and 5806.
// Glovebox: the lower dash is really cut open; the door carries a bucket that tilts out with it.
// Not visible in any photo, so inferred: the inside of the console bin (tray, mat) and the glovebox bucket.
import * as THREE from 'three';
import { TM } from './mats.js';
import { mat } from '../core/materials.js';
import { rbox } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';
import { PM } from './doorpanel.js';
import { DM, skin } from './dash-kit.js';
import { print } from './overhead.js';
import { ss, lerp, edge, sdf, fillet, dense, loft, cap, bead, stitches } from './sculpt.js';
import { D } from './dims.js';
import { buildFlank, seamN } from './console-flank.js';
import { buildConsoleRear } from './console-rear.js';

const cache = new Map();
const std = (k, o) => { if (!cache.has(k)) { const m = new THREE.MeshStandardMaterial(o); m.name = k; cache.set(k, m); } return cache.get(k); };
const M = {
  liner: () => std('binLiner', { color: 0x222223, roughness: 0.96, side: THREE.DoubleSide }),   // flocked lining
  deck: () => std('consoleSatin', { color: 0x2c2c2e, roughness: 0.44, metalness: 0.05 }),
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
const crestN = tab([[3.02, 0.1475], [3.18, 0.1490], [3.33, 0.1510], [3.369, 0.1530], [3.385, 0.1600], [3.398, 0.1690], [3.412, 0.1780], [3.425, 0.1850], [3.435, 0.1950], [3.447, 0.2040], [3.460, 0.2130], [3.475, 0.2180], [3.517, 0.2260], [3.62, 0.2380]]), crestY = tab([[3.02, 1.1505], [3.369, 1.1520], [3.385, 1.1545], [3.412, 1.1580], [3.447, 1.1620], [3.62, 1.1620]]);
const ridgeN = tab([[3.02, 0.1370], [3.355, 0.1455], [3.402, 0.1380], [3.47, 0.1290], [3.62, 0.1290]]), ridgeY = tab([[3.02, 1.1535], [3.355, 1.1555], [3.402, 1.1550], [3.47, 1.1500], [3.62, 1.1500]]);   // top edge of the knurled strip, then of the tray

/** parent: seat-frame group (x along the cab); returns { lid, door }: the armrest's hinge group (opens with +z rotation), the media bin's door (userData.travel: how far it slides to close). Everything in here is measured in the truck's x. */
export function buildConsole(parent, { floorY }) {
  const g = new THREE.Group(); g.name = 'console'; g.position.x = -(D.hx - 2.33); parent.add(g);
  const tan = mat('dashTan'), satin = PM.satin(), deck = M.deck(), liner = M.liner(), chrome = TM.chrome(), black = mat('leatherTruckBlack');
  const YL = 1.203, XR = 2.425, X0 = 2.712, X1 = 3.0065, YD = 1.1300, YI = 1.1392;     // box rim; rear end, hinge line, front of the box; the tray's deck, the top of the cup insert standing on it (rays of 5490 and 5806, 0.1 to 1 mm)
  const rimY = tab([[2.425, 1.158], [2.47, 1.196], [2.49, 1.213], [2.52, 1.236], [2.551, 1.256], [2.575, 1.2665], [2.60, 1.2735], [2.63, 1.2790], [2.66, 1.2810], [2.72, 1.2815]]), bandY = (x) => Math.min(1.2125, rimY(x) - 0.030);   // the black end piece falls away to the rear (5488)

  // ---- tan flanks with their long pockets (console-flank.js), and the satin rail: one per side
  for (const s of [-1, 1]) {
    const f = new THREE.Group(); if (s > 0) f.scale.z = -1; g.add(f);
    const box = [[X1, YL + 0.004], [2.735, YL + 0.004]]; for (let x = 2.725; x > XR; x -= 0.025) box.push([x, bandY(x)]); box.push([XR, bandY(XR)]);
    buildFlank(f, s < 0, { tan, wall: deck, box, rear: XR });
    // rail: a low face leaning out to the tan strip with a faint crease along it, a flat top, the knurled strip sloping in to the tray and a polished edge below it; toward the stack it swells and flares (7874, 5806)
    const xs = [3.0208, 3.0214, 3.0228, 3.0250, 3.05, 3.10, 3.17, 3.24, 3.30, 3.345, 3.357, 3.366, 3.376, 3.386, 3.394, 3.402, 3.411, 3.419, 3.428, 3.436, 3.443, 3.450, 3.457, 3.465, 3.474, 3.484, 3.496, 3.515, 3.54, 3.57, 3.60];
    const wide = (x) => ss(3.262, 3.296, x), tipX = 3.3585;                // where the polished edge ends the strip grows inward over its place
    const sec = (x) => { const a = seamN(x), c = crestN(x), y = crestY(x), r = ridgeN(x), q = ridgeY(x), e = edge(x - 3.0208, 0.004), i = x < tipX ? r - 0.0150 - 0.0045 : r - 0.010; return [[a - 0.013, 1.0990], [a - 0.0010, 1.1030], [a + 0.0002, 1.1050], [lerp(a, c, 0.55) + 0.0032, 1.1300], [lerp(a, c, 0.62) + 0.0030, 1.1335], [c + 0.0016, y - 0.0065], [c + 0.0004, y - 0.0018], [c - 0.0024, y + 0.0002], [lerp(c, r, 0.55), lerp(y, q, 0.45)], [r, q], [r - 0.0008, q - 0.0016], [i, YD + 0.001], [i - 0.0008, YD - 0.030]].map(([n, v]) => [x, v - (v > 1.14 ? e : 0), n - (n > 0.13 ? e : 0)]); };
    const rail = xs.map(sec); mesh(f, loft(rail), satin, 'consoleRail', true); mesh(f, cap(rail[0], [-1, 0, 0]), satin, 'consoleRailEnd');
    const strip = [], bright = []; for (const x of [3.0225, 3.06, 3.12, 3.18, 3.24, 3.262, 3.270, 3.279, 3.288, 3.296, 3.310, 3.327, 3.3585]) { const r = ridgeN(x), q = ridgeY(x), w = wide(x), L = lerp(0.0125, 0.0185, w) * (x > 3.3275 ? Math.max(0.02, (3.3585 - x) / 0.031) : 1), o = [[-0.0002, 0.0002], [0.0004, 0.0013]], c = 0.93, d = 0.37;      // it lies nearly flat: seen from either seat (5488)
      strip.push([[r - 0.0002, q + 0.0001], [r - 0.0010, q + 0.0010], [r - 0.0010 - (L - 0.001) * c, q + 0.0010 - (L - 0.001) * d], [r - L * c, q - L * d - 0.0004]].map(([n, y]) => [x, y, n])); if (x < 3.299) { const n0 = r - L * c, y0 = q - L * d - 0.0004, k = 1 - 0.95 * w; bright.push([[n0 + 0.0002, y0 + 0.0002], [n0 - 0.0012 * k, y0 - 0.0006 * k], [n0 - 0.0040 * k, y0 - 0.0052 * k], [n0 - 0.0048 * k, y0 - 0.0082 * k]].map(([n, y]) => [x, y, n])); } }
    mesh(f, loft(strip), DM.knurl(), 'consoleRailStrip'); mesh(f, loft(bright), chrome, 'consoleRailEdge');
    mesh(f, bead([3.361, 3.38, 3.402, 3.43, 3.466].map((x) => [x, ridgeY(x) + 0.0004, ridgeN(x) - 0.0006]), 0.0007, { seg: 5 }), chrome, 'consoleRailLine');       // thin line that carries on along the tray (5488)
  }

  // ---- tray between the rails: frame, bin on the driver's side, two cups in a figure-eight on the passenger's, a slot between two bars, phone tray (5488, 5490, 5806)
  const W = 0.1295, bin = dense(fillet([[3.0560, -0.1185], [3.2750, -0.1185], [3.2750, -0.0125], [3.0560, -0.0125]], [0.014, 0.024, 0.012, 0.010], 6), 0.03, true);
  const eight = dense(fillet([[3.0555, 0.0125], [3.1165, 0.0125], [3.1505, 0.0360], [3.1840, 0.0360], [3.2160, 0.0125], [3.2788, 0.0125], [3.2788, 0.1190], [3.2160, 0.1190], [3.1840, 0.0985], [3.1505, 0.0985], [3.1165, 0.1190], [3.0555, 0.1190]], [0.018, 0.022, 0.012, 0.012, 0.022, 0.018, 0.018, 0.022, 0.012, 0.012, 0.022, 0.018], 6), 0.02, true);
  const tray = dense(rr(0.176, 0.238, 0.010, 3.402, 0), 0.03, true);
  flatPlate(g, [[3.0290, -W], [3.500, -W], [3.500, W], [3.0290, W]], [bin, eight, tray], YD, 0.014, 0.0018, deck, 'consoleDeck');
  // the insert with the cups is a frame of its own that stands 9 mm over the deck, its edge a good millimetre round
  flatPlate(g, rr(0.2395, 0.1335, 0.0060, 3.16375, 0.06125), [eight], YI, YI - YD + 0.002, 0.0022, deck, 'cupInsert');
  const shrink = (P, d) => { const o = sdf([P]), n = P.length; return P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], k = o(p[0] + u[0] * 0.002, p[1] + u[1] * 0.002) > 0 ? d : -d; return [p[0] + u[0] * k, p[1] + u[1] * k]; }); };
  mesh(g, skirtIn(bin, YD - 0.001, YD - 0.022), deck, 'consoleWell'); { const low = dense(rr(0.2010, 0.0900, 0.014, 3.1655, -0.0655), 0.03, true); flatPlate(g, [[3.0540, -0.1205], [3.2770, -0.1205], [3.2770, -0.0105], [3.0540, -0.0105]], [low], YD - 0.0205, 0.004, 0.0012, deck, 'consoleLedge'); mesh(g, wellGeo(low, YD - 0.022, 0.074, { taper: 0.004, cove: 0.009 }), liner, 'consoleWell'); }
  { // cups: the rim steps down twice, then two round wells with four long rubber fingers each
    const cups = [[3.1035, 0.0640], [3.2305, 0.0655]], R = 0.0440, round = circle(0, 0, R), L = cups.map(([x, z]) => round.map(([a, b]) => [x + a, z + b]));
    mesh(g, skirtIn(eight, YI - 0.001, YI - 0.0165), deck, 'cupholderRim'); flatPlate(g, shrink(eight, -0.001), L, YI - 0.0150, 0.004, 0.0012, deck, 'cupholderStep');
    cups.forEach(([x, z], i) => {
      mesh(g, wellGeo(L[i], YI - 0.0165, 0.066, { taper: 0.005, cove: 0.005 }), liner, 'cupholder');
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.003, 32), TM.rubber()); pad.position.set(x, YI - 0.0815, z); pad.name = 'cupholderPad'; g.add(pad);
      for (let k = 0; k < 4; k++) { const q = (k + 0.5) * Math.PI / 2, f = rbox(0.0048, 0.0480, 0.0150, deck, { r: 0.0022, seg: 1 }); f.position.set(x + Math.cos(q) * 0.0392, YI - 0.0540, z + Math.sin(q) * 0.0392); f.rotation.set(0, -q, 0.09, 'YXZ'); f.name = 'cupholderFinger'; g.add(f); }      // flat ribs along the wall, 2 cm below the rim (5490, 5806)
    });
    // two grips to lift the insert out: solid wedges that rise outward to a ridge 1 cm high and drop off behind it, their ends cut at a slant (rays of 5490 and 5806 on the ridge); the outer one carries a sign
    for (const [z, d] of [[0.0055, -1], [0.1135, 1]]) { const sec = (h, w) => [[-0.0095 * w, -0.0010], [-0.0085 * w, 0.0004], [0.0020 * w, 0.0092 * h], [0.0042 * w, 0.0104 * h], [0.0062 * w, 0.0100 * h], [0.0076 * w, 0.0080 * h], [0.0080 * w, -0.0010]].map(([c, y]) => [y, c]), rows = [[-0.0345, 0, 0.80], [-0.0330, 0.12, 0.84], [-0.0272, 0.94, 1], [-0.0255, 1, 1], [0.0255, 1, 1], [0.0272, 0.94, 1], [0.0330, 0.12, 0.84], [0.0345, 0, 0.80]].map(([x, h, w]) => sec(h, w).map(([y, c]) => [3.1710 + x, YI + y, z + d * c]));
      mesh(g, skin(rows, [0, 1, 0]), deck, 'cupholderTab', true); if (d > 0) { const p = print('grip', 0.0115, 0.0098); p.rotation.set(-Math.PI / 2 - 0.72, 0, Math.PI); p.position.set(3.1710, YI + 0.0050, z - 0.0036); g.add(p); } }
    { const p = print('cup', 0.0115, 0.0200); p.rotation.x = -Math.PI / 2; p.position.set(3.1677, YI + 0.0003, 0.0262); g.add(p); }
  }
  for (const [x, w, h] of [[3.3040, 0.0190, 0.0100], [3.3420, 0.0095, 0.0130]]) { const b = rbox(w, h, 2 * W, satin, { r: 0.0030 }); b.position.set(x, 1.1440 - h / 2, 0); b.name = 'consoleCrossBar'; g.add(b); }
  mesh(g, wellGeo(tray, YD - 0.002, 0.060, { taper: 0.003, cove: 0.007 }), liner, 'consoleWell'); { const b = rbox(0.006, 0.034, 2 * W - 0.026, deck, { r: 0.002 }); b.position.set(3.3420, 1.1130, 0); b.name = 'consoleTrayWall'; g.add(b); }
  // ---- media bin ahead of that wall. On the driver's side a ledge 23 mm below the deck carries the ribbed charging field, on the passenger's side it falls away into a deep pocket (rays of 5806 on the ledge's edges and the
  // field's corners; the drawings on p. 185 of the 2025 owner's manual show the same, and the USB ports on the pocket's front wall)
  { const top = 1.1070, b = rbox(0.1430, 0.0420, 0.1290, deck, { r: 0.0035 }); b.position.set(3.4170, top - 0.0210, -0.0525); b.name = 'mediaLedge'; g.add(b);
    const pad = rbox(0.0660, 0.0050, 0.0960, TM.rubber(), { r: 0.0024 }); pad.position.set(3.4280, top - 0.0008, -0.0570); pad.name = 'phonePad'; g.add(pad);
    const rib = new THREE.BoxGeometry(0.0115, 0.0022, 0.0145); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const r = new THREE.Mesh(rib, TM.rubber()); r.receiveShadow = true; r.position.set(3.4280 + (i - 1.5) * 0.0137, top + 0.0024, -0.0570 + (j - 2) * 0.0172); r.name = 'phonePadRib'; g.add(r); }
    const usb = rbox(0.0040, 0.0260, 0.0340, PM.piano(), { r: 0.0014 }); usb.position.set(3.4855, 1.1010, 0.0660); usb.name = 'mediaUsb'; g.add(usb); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0036, 0.0094), liner); q.position.set(3.4833, 1.1010, 0.0660 + s * 0.0080); q.name = 'mediaUsbPort'; g.add(q); } }
  // on both sides a ledge, level with the cross bar, fills the way from the bin to the rails: the shut door lies in this frame, wall to wall (manual, p. 185; its height is inferred)
  for (const q of [-1, 1]) { const xs = [3.3440, 3.3580, 3.3690, 3.3850, 3.4020, 3.4250, 3.4480, 3.4780], out = xs.map((x) => [x, q * (ridgeN(x) - 0.0042)]), P = [...out, [3.4780, q * 0.1190], [3.3440, q * 0.1190]];
    flatPlate(g, q < 0 ? P : P.reverse(), [], 1.1440, 0.0040, 0.0008, deck, 'mediaFrame'); mesh(g, skin([1.1432, 1.1200].map((y) => [[3.3440, y, q * 0.1190], [3.4780, y, q * 0.1190]]), [0, 0, -q]), deck, 'mediaFrame'); }
  // its door: ONE gloss black panel that fills the frame and slopes up under the stack (drawing on p. 185). Its rear edge is a wing that overhangs a thin rail with one bright line; in the middle the wing rises to a flat hump
  // between two slants and carries the ribbed grip, 5 cm to either side (5806 and 5488 through their cameras). Open, as in every photo, it lies under the stack and only this edge looks out; the manual: "Push the door
  // forward until it clicks"
  const door = new THREE.Group(); door.name = 'mediaDoor'; door.userData.travel = [-0.1040, -0.0040]; g.add(door); const leaf = new THREE.Group(); leaf.position.x = 0.0040; door.add(leaf);
  { const HW = 0.1225, C = 0.0030, hump = (z) => { const t = Math.min(1, Math.max(0, (0.0850 - Math.abs(z - C)) / 0.0290)); return t < 0.12 ? t * t / 0.24 : t > 0.88 ? 1 - (1 - t) * (1 - t) / 0.24 : t; }, lap = (a, b, k) => a + (b - a) * Math.min(1, k * 1.0638), gloss = PM.piano();
    const TOP = [[3.4486, 1.1538, 1.1546], [3.4500, 1.1541, 1.1552], [3.4560, 1.1548, 1.1572], [3.4630, 1.1556, 1.1592], [3.4690, 1.1562, 1.1604], [3.4712, 1.1564, 1.1605], [3.4740, 1.1567, 1.1600], [3.4800, 1.1572, 1.1582], [3.4860, 1.1577, 1.1577], [3.5200, 1.1590, 1.1590], [3.5900, 1.1617, 1.1617]];
    const zs = [HW, 0.1222, 0.1212, 0.1195, 0.1170, 0.1050, C + 0.0850, C + 0.0815, C + 0.0700, C + 0.0595, C + 0.0560, C + 0.0300, C].flatMap((z, k, a) => (z === C ? [z] : [z, k < 6 ? -z : 2 * C - z])).sort((a, b) => a - b);
    const row = (z) => { const b = hump(z), e = Math.max(0, (Math.abs(z) - 0.1170) / 0.0055), d = 0.0016 * (1 - Math.sqrt(1 - e * e)); return [[3.4680, 1.1489], [3.4498, 1.1489], [3.4479, 1.1494], [3.4469, 1.1505], [3.4468, 1.1519], [3.4474, 1.1531 - d * 0.5], ...TOP.map(([x, y0, y1]) => [x, lap(y0, y1, b) - d])].map(([x, y]) => [x, y, z]); };
    mesh(leaf, skin(zs.map(row), [-0.2, 1, 0]), gloss, 'mediaDoorPanel', true);
    for (const q of [-1, 1]) { const top = row(q * HW).slice(2); mesh(leaf, skin([top, top.map(([x, , z]) => [x, 1.1488, z])], [0, 0, q]), gloss, 'mediaDoorSide'); }
    { const r = rbox(0.1410, 0.0068, 0.2360, gloss, { r: 0.0030 }); r.position.set(3.5165, 1.1434, 0); r.name = 'mediaDoorRail'; leaf.add(r); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0008, 0.0008, 0.2340, 6, 1).rotateX(Math.PI / 2), PM.strip()); l.position.set(3.4466, 1.1460, 0); l.name = 'mediaDoorLine'; leaf.add(l); }
    const G = TOP.slice(1, 6), grip = (k, up) => G.map(([x, , y], i) => { const u = i / (G.length - 1), half = 0.0545 - 0.0040 * u; return [x, y + up * (i === 0 || i === G.length - 1 ? 0.0001 : 0.0007 + 0.0006 * Math.sin(Math.PI * u)), C + k * half]; });
    mesh(leaf, skin([[-1, 0], [-0.988, 1], [-0.5, 1], [0, 1], [0.5, 1], [0.988, 1], [1, 0]].map(([k, up]) => grip(k, up)), [0, 1, 0]), DM.knurl(), 'mediaDoorGrip'); }

  // ---- box under the lid: black front wall, rim, flocked bin with a mat, rails and a lift-out tray (inside: inferred)
  { const b = rbox(0.012, 0.330, 0.288, deck, { r: 0.004 }); b.position.set(3.0140, YL - 0.1660, 0); b.name = 'consoleBoxEnd'; g.add(b); }
  const bx = [2.752, 2.978], bz = 0.116, xm = (bx[0] + bx[1]) / 2, plan = rr(bx[1] - bx[0], bz * 2, 0.022, xm, 0);
  flatPlate(g, rr(X1 - 2.708 + 0.010, 0.286, 0.010, (X1 + 2.708) / 2 + 0.002, 0), [plan], YL + 0.0030, 0.012, 0.0022, deck, 'consoleRim');
  const DEEP = 0.250; mesh(g, wellGeo(dense(plan, 0.03, true), YL + 0.0015, DEEP, { taper: 0.008, cove: 0.012 }), liner, 'consoleBin');
  flatPlate(g, rr(0.186, 0.190, 0.02, xm, 0), [], YL - DEEP + 0.0065, 0.005, 0.001, TM.rubber(), 'consoleBinMat');
  for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.0018, 0.004), TM.rubber()); r.position.set(xm, YL - DEEP + 0.0072, -0.076 + i * 0.019); r.name = 'consoleMatRib'; g.add(r); }
  for (const s of [-1, 1]) { const r = rbox(0.200, 0.007, 0.014, deck, { r: 0.002 }); r.position.set(xm, YL - 0.0620, s * (bz - 0.0075)); r.name = 'consoleTrayRail'; g.add(r); }
  { // tray: thin-walled, hung on the rails at the front
    const xa = bx[1] - 0.112, xb = bx[1] - 0.012, w = 0.208, yT = YL - 0.018, o = rr(xb - xa, w, 0.012, (xa + xb) / 2, 0), c = dense(rr(xb - xa - 0.010, w - 0.012, 0.010, (xa + xb) / 2, 0), 0.03, true);
    flatPlate(g, o, [c], yT, 0.004, 0.0012, deck, 'consoleTrayRim'); mesh(g, wellGeo(c, yT - 0.001, 0.034, { taper: 0.003, cove: 0.006 }), liner, 'consoleTray');
    mesh(g, skirtGeo(o, yT - 0.002, yT - 0.040), liner, 'consoleTrayShell'); flatPlate(g, rr(xb - xa - 0.0010, w - 0.0010, 0.011, (xa + xb) / 2, 0), [], yT - 0.0385, 0.002, 0, deck, 'consoleTrayBottom');
  }

  // ---- armrest lid, 33 cm long: hinged along the polished line behind it, its rear edge slanting forward to the bottom
  const lid = new THREE.Group(); lid.name = 'consoleLid'; lid.position.set(X0, YL + 0.082, 0); g.add(lid);
  {
    const L = 0.323, H = 0.092, W2 = 0.1495, ZS = 0.1265, Y0 = -0.0800, xs = [0, 0.0006, 0.002, 0.005, 0.009, 0.014]; for (let i = 1; i < 12; i++) xs.push(lerp(0.014, L - 0.046, i / 12)); for (const d of [0.046, 0.038, 0.030, 0.023, 0.0165, 0.011, 0.0065, 0.003, 0.0008, 0]) xs.push(L - d);
    const col = (x) => {                                         // half section, bottom → crown: [z, y]
      const eR = edge(x, 0.004), eF = edge(L - x, 0.045), eT = edge(L - x, 0.034) * 0.9 + eR, w = W2 - eF * 0.95 - eR, h = H - eT, zs = ZS - eF * 0.80, r = Math.min(0.026, h - 0.012), c = [[w - 0.0075, 0.002], [w - 0.0040, 0.004], [w - 0.0024, 0.0085], [w - 0.0006, 0.022], [w, 0.036], [w - 0.0006, h - r - 0.004]];
      for (let k = 1; k <= 7; k++) { const a = (k / 8) * Math.PI / 2; c.push([lerp(w - r, w - 0.0006, Math.cos(a)), h - r - 0.004 + (r - 0.0045) * Math.sin(a)]); }
      const ys = h - 0.0085; c.push([zs + 0.0016, ys + 0.0004], [zs, ys - 0.0016]);
      return { side: c, seam: [zs, ys - 0.0016], top: [[zs, ys - 0.0016], [zs - 0.0016, ys + 0.0006], ...[0.92, 0.80, 0.62, 0.42, 0.2, 0].map((q) => [zs * q, ys + 0.0006 + 0.0042 * (1 - q * q) ** 0.8])] };
    };
    const X = (x, y) => x + 0.018 * (1 - y / H) * Math.max(0, 1 - x / 0.12) - 0.027 * Math.max(0, 1 - y / 0.040) ** 1.3 * ss(L - 0.10, L, x);   // rear edge slants, the nose rolls back under
    const P = (x, y, n) => [X(x, y), y + Y0, n], full = (x, half) => { const up = half.map(([z, y]) => P(x, y, z)); return [...up, ...up.slice(0, -1).reverse().map(([a, y, n]) => [a, y, -n])]; };
    for (const s of [-1, 1]) mesh(lid, grainUV(loft(xs.map((x) => col(x).side.map(([z, y]) => P(x, y, -s * z))), { flip: s > 0 }), col(L / 2).side.length), black, 'consoleLidCheek', true);
    mesh(lid, grainUV(loft(xs.map((x) => full(x, col(x).top))), col(L / 2).top.length * 2 - 1), mat('leatherTan'), 'consoleLidTop', true);
    // nose: the tan cover carries on down the front between the cheeks
    const a = col(L), r = col(0); mesh(lid, grainUV(loft([...a.side.slice(0, -1), ...a.top.slice(1)].map(([z, y]) => [-1, -0.94, -0.5, 0, 0.5, 0.94, 1].map((q) => P(L, y, z * q)))), 7), mat('leatherTan'), 'consoleLidNose');      // row by row from cheek to cheek: a fan round the middle left the leaning, hollow outline and came through the cheeks
    mesh(lid, cap(full(0, [...r.side, ...r.top.slice(1)]), [-1, 0, 0]), black, 'consoleLidRear');
    for (const s of [-1, 1]) mesh(lid, stitches((t) => { const x = lerp(0.012, L - 0.006, t), q = col(x), p = P(x, q.seam[1] + 0.0010, s * (q.seam[0] + 0.0050)); return p; }, 62, 0.0006), TM.threadLight(), 'consoleLidStitch');
    // underside: moulded inner panel with a lined field, plus the latch
    flatPlate(lid, rr(L - 0.060, 2 * W2 - 0.020, 0.03, L / 2 - 0.004, 0), [], Y0 + 0.0035, 0.006, 0.0018, deck, 'consoleLidUnder');
    { const o = slab(shapeFrom(rr(0.205, 0.20, 0.022, L / 2 - 0.010, 0)), 0.004, 0.0015, liner, 2); o.geometry.rotateX(Math.PI / 2); o.position.y = Y0 - 0.0030; o.name = 'consoleLidLiner'; lid.add(o); }
    const lt = rbox(0.009, 0.030, 0.060, deck, { r: 0.0035 }); lt.position.set(L - 0.0005, Y0 + 0.050, 0); lt.name = 'consoleLatch'; lid.add(lt);
  }

  // ---- end piece behind the lid: a polished line, a gloss black cap, then a deep black hollow with two cups for the back seat; its rim slopes down to the rear (5488, 5491; its rear end is hidden in both: inferred)
  {
    const HB = 0.1435, HI = 0.1295, xs = [2.7300, 2.7210, 2.7060, 2.690, 2.675, 2.660, 2.645, 2.630, 2.615, 2.600, 2.585, 2.570, 2.551, 2.530, 2.51, 2.49, 2.47, 2.45, 2.435, 2.428, XR];
    for (const s of [-1, 1]) {                                     // side band from the rim down over the tan box, then over the rim into the hollow
      const f = new THREE.Group(); if (s > 0) f.scale.z = -1; g.add(f);
      mesh(f, loft(xs.map((x) => { const y = rimY(x), b = bandY(x) - 0.003, e = edge(x - XR, 0.010), n = HB - e; return [[n + 0.0010, b], [n + 0.0024, b + 0.002], [n + 0.0020, y - 0.012], [n, y - 0.003], [n - 0.0030, y], [HI + 0.0025 - e, y], [HI - e, y - 0.002], [HI - 0.002 - e, Math.min(y - 0.004, x > 2.535 ? 1.186 : 1.150)]].map(([q, v]) => [x, v, q]); }), { flip: true }), deck, 'consoleRearShell', true);
      mesh(f, bead([2.664, 2.63, 2.60, 2.57, 2.54, 2.51].map((x) => [x, rimY(x) + 0.0002, HI + 0.0030]), 0.0009, { seg: 5 }), chrome, 'consoleRearLine');
    }
    const st = rbox(0.0028, 0.0060, 0.2740, chrome, { r: 0.0012 }); st.position.set(2.7075, 1.2822, 0); st.name = 'consoleHingeStrip'; g.add(st);
    const top = loft([[2.7050, 1.2790], [2.7040, 1.2825], [2.7000, 1.2835], [2.6720, 1.2835], [2.6660, 1.2820], [2.6630, 1.2760], [2.6610, 1.2130]].map(([x, y]) => [-1, -0.5, 0, 0.5, 1].map((q) => [x, y, q * 0.1355]))); mesh(g, top, PM.piano(), 'consoleRearDeck');
    { const w = rbox(0.022, 0.110, 0.272, PM.pocket(), { r: 0.004 }); w.position.set(2.7170, 1.2220, 0); w.name = 'consoleHingeWall'; g.add(w); }
    const cups = [-0.0560, 0.0560].map((z) => circle(2.6000, z, 0.0420)), yc = 1.1950;
    mesh(g, skin([1.2150, 1.1850].map((y) => [-1, 0, 1].map((q) => [2.6650, y, q * HI])), [-1, 0, 0]), PM.pocket(), 'consoleHingeWall');
    flatPlate(g, rr(0.134, 2 * HI + 0.006, 0.004, 2.5990, 0), cups, yc, 0.010, 0.0030, PM.pocket(), 'consoleRearDeck'); cups.forEach((l) => mesh(g, wellGeo(l, yc - 0.002, 0.070, { taper: 0.004, cove: 0.005 }), liner, 'rearCupholder'));
    // from the cups a smooth panel falls away to the rear edge, wall to wall: one looked in under the cups' plate there (manual, p. 32: the bright field between cups and vents)
    { const P = [[2.5400, 1.1935], [2.5320, 1.1932], [2.5200, 1.1905], [2.5000, 1.1845], [2.4750, 1.1755], [2.4500, 1.1650], [2.4340, 1.1575], [2.4270, 1.1520], [XR + 0.0004, 1.1440]]; mesh(g, skin(P.map(([x, y]) => [-1, -0.5, 0, 0.5, 1].map((q) => [x, y, q * (HI + 0.0010)])), [-0.3, 1, 0]), deck, 'consoleRearSlope'); buildConsoleRear(g, XR - 0.0020, deck); }
  }
  return { lid, door, group: g };
}
