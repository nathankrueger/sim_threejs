// The DRW bed side as ONE sculpted skin (photos 9458, 2824, 5546, 5683): flat side with a little
// tumblehome under the rail, a dually bulge whose crisp shoulder sits just below the rail, a two-tier
// flare around the wheel, and the lower body crease running through all of it. No separate boxes.
import * as THREE from 'three';
import { D } from './dims.js';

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
export const NOTCH = { x: XR + 0.118, y: YR - 0.600 };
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

// ---------------------------------------------------------------- tail lamp (5683, 9458, 2824)
const LY0 = YR - 0.585, LY1 = YR - 0.066, zS = (y) => bedZ(XR + 0.05, y) + 0.007, zIn = 0.862, xBack = XR - 0.012, rc = 0.034;
/** Width of the lamp on the bed side: broad on top, stepping in just below the middle. */
const lampW = (t) => { const s = clamp((t - 0.36) / 0.20), k = s * s * (3 - 2 * s); return 0.112 + 0.042 * k; };
/** Point on the lamp: t = height 0..1, u = 0 (front edge on the side) .. 1 (inner end on the rear face); d = depth below the surface. */
function lampPoint(u, t, d = 0) {
  const y = LY0 + (LY1 - LY0) * t, z = zS(y) - d, xb = xBack + d, xf = XR + lampW(t), l1 = xf - (xb + rc), l2 = rc * Math.PI / 2, l3 = z - rc - zIn, s = u * (l1 + l2 + l3);
  if (s <= l1) return [xf - s, y, z]; if (s <= l1 + l2) { const a = (s - l1) / rc; return [xb + rc - Math.sin(a) * rc, y, z - rc + Math.cos(a) * rc]; } return [xb, y, z - rc - (s - l1 - l2)];
}
/** Module covering u0..u1 × t0..t1, edges rolled down into the lamp body. */
export function lampModule(u0, u1, t0, t1, lift = 0, roll = 0.006) {
  const nu = 34, nv = 20, pos = [], idx = [], uv = [];
  const edge = (i, n) => (i <= 0 ? 0 : i >= n ? 1 : i === 1 ? 0.012 : i === n - 1 ? 0.988 : 0.012 + 0.976 * (i - 1) / (n - 2));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const fu = edge(i, nu), fv = edge(j, nv), rim = i === 0 || i === nu || j === 0 || j === nv; pos.push(...lampPoint(u0 + (u1 - u0) * fu, t0 + (t1 - t0) * fv, rim ? roll - lift : -lift)); uv.push(fu, fv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const LAMP = { y0: LY0, y1: LY1 };
