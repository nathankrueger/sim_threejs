// The DRW bed side as ONE sculpted skin (photos 9458, 2824, 5546, 5683): flat side with a little
// tumblehome under the rail, a dually bulge whose crisp shoulder sits just below the rail, a two-tier
// flare around the wheel, and the lower body crease running through all of it. No separate boxes.
import * as THREE from 'three';
import { D } from './dims.js';
import { dense, fillet, frameAt, relief, wrapOn } from './sculpt.js';
import { ribbon } from './rear-bumper.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const XR = D.bedRearOuterX, XF = D.bedFrontOuterX, YB = D.bedBotY, YR = D.bed.railY, Z0 = D.bedOuterHalfW;
export const BS = {
  shoulder: YR - 0.160, slope: 0.050,          // shoulder height; the ledge slopes up from it to the bed side (5683, 6810, 9458)
  crease: 0.845,                                // lower body crease
  front: D.flareX[1], rear: D.flareX[0], edgeF: 0.026, edgeR: 0.170,
  corner: 0.075, lead: 0.36, step: 0.30,                       // front end: a 5 cm step, then a flat face opening outward over 36 cm to the wheel (9575, 7811, 1957)
  lip: { a: D.rearArch.a, top: D.rearArch.top, da: 0.125, dt: 0.200, n: 2.35, tier: 0.47 },
  bulge: D.flareHalfW - Z0 - 0.060, lip1: 0.050, lip2: 0.010,
};
const L = BS.lip, AB = D.rearArch.base;        // AB: the flare's feet hang lower than the rest of the bed side (6810, 5546, 2824)
/** Height of the arch line q (0 = wheel opening, 1 = outer edge of the flare) at x; AB beyond its ends. */
export const archLine = (x, q) => { const a = L.a + L.da * q, h = L.top + L.dt * q - AB, t = Math.abs(x) / a; return t >= 1 ? AB : AB + h * (1 - t ** L.n) ** (1 / L.n); };
/** Which arch line passes through (x, y): 0..1 on the flare, >1 outside it. */
function qAt(x, y) {
  const f = (q) => (Math.abs(x) / (L.a + L.da * q)) ** L.n + (Math.max(0, y - AB) / (L.top + L.dt * q - AB)) ** L.n - 1;
  if (f(1) >= 0) return 1; if (f(0) <= 0) return 0;
  let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } return (lo + hi) / 2;
}
/** Outward position of the skin at (x, y). */
export function bedZ(x, y) {
  let z = Z0; const q = qAt(x, y), k = clamp((Math.abs(x) - 0.632) / 0.070);                                                 // the crease's ledge fades out just before it meets the flare
  if (y > YR - 0.105) { const d = y - YR + 0.105; z -= 0.045 * d + 0.34 * d * d; }                                                      // lean-in below the rail
  const D0 = BS.crease - y, e0 = 0.055 * Math.min(1, (1 - q) * 4), dc = q < 1 ? (D0 + Math.sqrt(D0 * D0 + e0 * e0)) / 2 : Math.max(0, D0);            // on the flare the crease is soft: its grid runs along the arch, and a sharp kink came out as saw teeth
  z -= 0.075 * dc + 0.10 * dc * dc; if (y >= BS.crease) z -= 0.010 * k * k * (3 - 2 * k) * Math.exp(-(((y - BS.crease - 0.045) / 0.045) ** 2));   // crease: tucked under, faint hollow above
  { const d = XF - x; if (d < 0.014) z -= 0.014 - Math.sqrt(Math.max(0, 0.014 ** 2 - (0.014 - Math.max(0, d)) ** 2)); }   // front edge rolls in at the gap to the cab
  // bulge: distance in from its rounded outline
  const top = BS.shoulder + BS.slope, tx = Math.min((x - BS.rear) / BS.edgeR, (BS.front - x) / BS.edgeF), ty = (top - y) / BS.slope;
  const R = BS.corner, dx = BS.front - x, dy = top - y;
  if (dx > 0 && dy > 0 && dx < R && dy < R) { // rounded upper front corner (6810, 9458)
    const d = R - Math.hypot(R - dx, R - dy), w = Math.atan2(R - dy, R - dx) / (Math.PI / 2), wd = BS.edgeF + (BS.slope - BS.edgeF) * clamp(w / 0.55) ** 2 * (3 - 2 * clamp(w / 0.55)), u = clamp(d / wd), e = (1 - (1 - u) ** 2.3) * (1 - w) + (0.72 * u + 0.28 * u * u * (3 - 2 * u)) * w, l = Math.min(1, dx / BS.lead);
    if (d > 0) z += BS.bulge * e * (BS.step + (1 - BS.step) * (1 - (1 - l) ** 1.5));
  } else if (tx > 0 && ty > 0) { // steep, softly rounded ends; an almost flat ledge that breaks crisply at the shoulder
    const ux = 1 - (1 - Math.min(1, tx)) ** 2.3, ty1 = Math.min(1, ty), uy = 0.72 * ty1 + 0.28 * ty1 * ty1 * (3 - 2 * ty1);
    const t = clamp(1 - Math.hypot(1 - ux, 1 - uy)), l = Math.min(1, (BS.front - x) / BS.lead); z += BS.bulge * t * (BS.step + (1 - BS.step) * (1 - (1 - l) ** 1.5));
  }
  if (q < 1) { // flare: the outer tier leans out and catches the sky, the inner one stands upright
    const t1 = clamp((1 - q) / (1 - L.tier)), t2 = clamp((L.tier - q) / L.tier), e = 0.07;
    z += BS.lip1 * ((Math.sqrt(t1 * t1 + e * e) - e) / (Math.sqrt(1 + e * e) - e)) * (1.10 - 0.10 * t1) + BS.lip2 * t2;
  }
  return z;
}
/** Bed-side step ahead of the wheel (6810, 9575, 5683): black surround, open below. The skin is left out behind it. */
export const STEP = { x: [1.038, 1.398], y: [0.583, 0.785], slope: [1.310, 0.735] };       // top edge drops from slope[0] to slope[1] at the cab end
const inStep = (x, y) => x > STEP.x[0] + 0.024 && x < STEP.x[1] - 0.016 && y < 0.768 - Math.max(0, x - 1.300) * 0.52;
/** The skin stops above the bumper behind this line (the lamp and the bumper corner sit there). */
export const NOTCH = { x: -1.003, y: 0.902 };
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Lower edge of the bed side: down at the flare's feet, rising to the step in front and to the bumper behind. */
export const bodyBottom = (x) => (x > 0 ? AB + (STEP.y[0] - AB) * sm(0.66, 1.02, x) : AB + 0.022 * sm(-0.66, -0.90, x));
const bottomY = (x) => (x < NOTCH.x - 1e-4 ? NOTCH.y : bodyBottom(x));
const uniq = (a) => [...new Set(a.map((v) => +v.toFixed(5)))].sort((p, r) => p - r);
const span = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };

/** Skin plus its return flanges (wheel opening, bottom edge, both ends). */
export function bedSideGeometry() {
  const A0 = L.a, A1 = L.a + L.da;
  const xs = uniq([...span(XR, XF, 0.04), NOTCH.x - 0.0004, NOTCH.x, ...Array.from({ length: 27 }, (_, k) => BS.rear + BS.edgeR * (k / 26) ** 1.7), ...Array.from({ length: 16 }, (_, k) => BS.front - BS.edgeF * (k / 15) ** 1.7), ...span(BS.front - BS.lead, BS.front - 0.09, 0.014), ...span(BS.front - 0.09, BS.front - BS.edgeF, 0.004), ...span(STEP.x[0] - 0.02, STEP.x[1] + 0.012, 0.0095), ...Array.from({ length: 9 }, (_, k) => XF - 0.014 * (k / 8) ** 1.8), ...span(-0.36, 0.36, 0.02),
    ...[-1, 1].flatMap((s) => [...span(0.36, A0 - 0.03, 0.012), ...span(A0 - 0.03, A1 + 0.006, 0.0045)].map((v) => s * v))]);
  const top = BS.shoulder + BS.slope, cols = xs.map((x) => {
    const c = []; for (let i = 0; i <= 9; i++) c.push(archLine(x, L.tier * i / 9)); for (let i = 1; i <= 10; i++) c.push(archLine(x, L.tier + (1 - L.tier) * i / 10));
    for (let i = 0; i < c.length; i++) c[i] = Math.max(c[i], bottomY(x));
    const y1 = c[c.length - 1], yc = Math.max(y1, BS.crease), ys = Math.max(yc, BS.shoulder - 0.012);
    for (let i = 1; i <= 7; i++) c.push(y1 + (yc - y1) * i / 7); for (let i = 1; i <= 9; i++) c.push(yc + (ys - yc) * i / 9);
    for (let i = 1; i <= 20; i++) c.push(ys + (top + 0.004 - ys) * i / 20); for (let i = 1; i <= 6; i++) c.push(top + 0.004 + (YR - top - 0.004) * i / 6);
    return c;
  });
  const nr = cols[0].length, pos = [], nor = [], uv = [], idx = [], v = new THREE.Vector3(), h = 0.0012;
  xs.forEach((x, i) => cols[i].forEach((y) => {
    pos.push(x, y, bedZ(x, y)); v.set(-(bedZ(x + h, y) - bedZ(x - h, y)) / (2 * h), -(bedZ(x, y + h) - bedZ(x, y - h)) / (2 * h), 1).normalize(); nor.push(v.x, v.y, v.z); uv.push(x, y);
  }));
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < nr - 1; j++) { const a = i * nr + j, b = a + nr; if (inStep((xs[i] + xs[i + 1]) / 2, (cols[i][j] + cols[i][j + 1]) / 2)) continue; if (cols[i][j + 1] - cols[i][j] > 1e-6 || cols[i + 1][j + 1] - cols[i + 1][j] > 1e-6) idx.push(a, b, a + 1, a + 1, b, b + 1); }
  // rolled edge and flange along the bottom and around the wheel opening
  const roll = 0.009, steps = [[0, 0], [0.35, 0.10], [0.75, 0.42], [1, 1], [1, 9]];
  const path = xs.map((x, i) => [x, cols[i][0]]), base = pos.length / 3;
  path.forEach(([x, y], i) => {
    const p = path[Math.max(0, i - 1)], n = path[Math.min(path.length - 1, i + 1)]; let tx = n[0] - p[0], ty = n[1] - p[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const ox = ty, oy = -tx, z = bedZ(x, y);                      // into the opening / downward
    steps.forEach(([o, d], k) => { pos.push(x + ox * roll * o, y + oy * roll * o, z - roll * d); const f = k / 3 * Math.PI / 2, c = k >= 3 ? 1 : Math.sin(f), s = k >= 3 ? 0 : Math.cos(f); nor.push(ox * c, oy * c, s); uv.push(x, y); });
  });
  const ns = steps.length; for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < ns - 1; k++) { const a = base + i * ns + k, b = a + ns; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  // end returns
  for (const [i, s] of [[0, -1], [xs.length - 1, 1]]) { const b0 = pos.length / 3; cols[i].forEach((y) => { for (const d of [0, 0.05]) { pos.push(xs[i], y, bedZ(xs[i], y) - d); nor.push(s, 0, 0); uv.push(d, y); } });
    for (let j = 0; j < nr - 1; j++) { const a = b0 + j * 2; if (s < 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- tail lamp (6810 square on; 5683, 2824, 9458, 6070)
// Drawn on one surface: s = distance from x = -1.000 along the bed side (negative: rearward), round the corner and on across the rear face; y = height.
const LX = -1.000, LZ = 0.820, LR = 0.034, LY0 = 0.900, LY1 = 1.357;
const lampP = (s, y) => {
  const z = bedZ(XR + 0.05, Math.min(y, 1.35)) + 0.013, xb = -1.207 + 0.013 * sm(1.215, 1.195, y) + 0.011 * sm(1.08, 0.92, y), l1 = LX - xb - LR, l2 = LR * Math.PI / 2, a = -s;     // the upper lens reaches a little further back
  if (a <= l1) return [LX - a, y, z]; if (a <= l1 + l2) { const t = (a - l1) / LR; return [xb + LR - Math.sin(t) * LR, y, z - LR + Math.cos(t) * LR]; } return [xb, y, z - LR - (a - l1 - l2)];
};
const SE = -(LX + 1.207 - LR + LR * Math.PI / 2 + (Z0 + 0.013 - LR - LZ));                          // s of its inner end
/** The lamp's parts as [geometry, what]: dark red body and the black seal round it, tail (upper lens), reverse (smoked), brake and turn (lower lens; its front bar), ribbed reflectors on the lenses. */
export function lampParts() {
  const lay = (P, r, h, { holes = [], ...o } = {}) => wrapOn(relief(fillet(P, r, 6), holes, typeof h === 'function' ? h : () => h, { cell: 0.027, k: 3, roll: 0.0035, skirt: 0, step: 0.016, fine: (s, y) => Math.abs(s + 0.20) < 0.047 || (o.domed && s > -0.20) || (o.rows && Math.abs(y - 1.205) < 0.024), ...o }), lampP), e = SE + 0.012;
  const dome = (s0, s1, y0, y1, h0, h) => (s, y) => { const u = clamp((s - s0) / (s1 - s0)) * 2 - 1, v = clamp((y - y0) / (y1 - y0)) * 2 - 1; return h0 + h * (1 - u * u * u * u) * (1 - v * v); };
  const JOG = [1.195, 1.200, 1.205];      // the 13 mm step below the upper lens: the same rows in the body and in the smoked part, so that neither comes through the other
  const ribs = (s0, s1, y0, n, pitch, h) => Array.from({ length: n }, (_, i) => { // low rounded bars
    const y = y0 + i * pitch, E = [[0, 0], [0.0008, 0.55], [0.0024, 0.9], [0.0042, 1]], ends = (a, b) => [...E.map(([d, f]) => [a + d, f]), ...E.map(([d, f]) => [b - d, f]).reverse()], S = ends(s0, s1), Y = ends(y, y + 0.0085).filter((_, k) => k !== 3), pos = [], idx = [], m = Y.length;
    for (const [u, f] of S) for (const [v, q] of Y) { const p = lampP(u, v), N = frameAt(lampP, u, v, 0.0015)[2], d = 0.0022 + (h - 0.0022) * f * q; pos.push(p[0] + N.x * d, p[1] + N.y * d, p[2] + N.z * d); }
    for (let k = 0; k + 1 < S.length; k++) for (let j = 0; j + 1 < m; j++) { const a = k * m + j, b = a + m; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g; });
  const outline = (g) => [[SE + g, LY0 - g], [-0.017 + g, LY0 - g], [-0.017 + g, 1.116], [-0.003 + g, 1.196], [-0.003 + g, 1.306 + g * 0.4], [-0.062 + g * 0.4, LY1 + g], [SE + g, LY1 + g]], R = [0.012, 0.012, 0.05, 0.05, 0.030, 0.030, 0.012];
  const out = [[lay(outline(0), R, 0, { roll: 0.0095, skirt: -0.052, rows: [[...JOG, 1.210, 1.215]], holes: [fillet([[e + 0.012, 1.125], [-0.074, 1.125], [-0.060, 1.199], [e + 0.012, 1.199]].reverse(), 0.004, 3)] }), 'body'], [ribbon(dense(fillet(outline(0.005), R, 6), 0.014, true), () => [[0, -0.030], [0, -0.0115], [0.001, -0.0105], [0.012, -0.0105]], lampP, true), 'seal']];      // the seal: a dark line round the lamp
  out.push([lay([[e, 1.221], [-0.043, 1.221], [-0.043, 1.297], [-0.082, 1.334], [e, 1.334]], [0.006, 0.006, 0.010, 0.012, 0.006], dome(e, -0.043, 1.221, 1.334, 0.0030, 0.0030), { domed: true }), 'tail']);
  for (const g of ribs(-0.134, -0.080, 1.232, 6, 0.0135, 0.0078)) out.push([g, 'tail']);
  out.push([lay([[e, 1.113], [-0.064, 1.113], [-0.046, 1.211], [e, 1.211]], [0.004, 0.008, 0.008, 0.004], 0.0024, { roll: 0.0020, k: 4, rows: [JOG] }), 'reverse']);      // the body is open behind it: a fifth of a millimetre apart was less than the two grids differ on the curves, and red broke through
  out.push([lay([[e, 0.914], [-0.089, 0.914], [-0.089, 1.102], [e, 1.102]], [0.006, 0.004, 0.004, 0.006], dome(e, -0.089, 0.914, 1.102, 0.0030, 0.0028), { domed: true }), 'brake']);
  out.push([lay([[-0.085, 0.914], [-0.051, 0.914], [-0.051, 1.102], [-0.085, 1.102]], [0.004, 0.006, 0.008, 0.004], (s) => 0.0030 + 0.0030 * (1 - Math.min(1, Math.abs(s + 0.068) / 0.017) ** 2)), 'turn']);
  for (const g of ribs(-0.128, -0.094, 1.056, 4, 0.0108, 0.0078)) out.push([g, 'brake']);
  { // black housing behind the lenses: closes the lamp toward the bed (seen when the camper is off)
    const Y = [LY0 + 0.004, 0.96, 1.02, 1.08, 1.196, 1.216, LY1 - 0.006], B = Y.map((y) => lampP(SE, y)[0] + 0.003), sh = new THREE.ShapeGeometry(new THREE.Shape([...Y.map((y, i) => new THREE.Vector2(B[i], y)), new THREE.Vector2(LX - 0.012, LY1 - 0.006), new THREE.Vector2(LX - 0.012, LY0 + 0.004)])); sh.translate(0, 0, LZ + 0.008); out.push([sh, 'inner']); }
  out.push([lay([[-0.128, 0.926], [-0.094, 0.926], [-0.094, 1.050], [-0.128, 1.050]], 0.004, 0.0066, { roll: 0.0012, skirt: 0.002 }), 'body']);
  return out;
}
