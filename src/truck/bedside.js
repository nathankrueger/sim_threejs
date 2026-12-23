// The DRW bed side as ONE sculpted skin (photos 9458, 2824, 5546, 5683): flat side with a little
// tumblehome under the rail, a dually bulge whose crisp shoulder sits just below the rail, a two-tier
// flare around the wheel, and the lower body crease running through all of it. No separate boxes.
import * as THREE from 'three';
import { D } from './dims.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const XR = D.bedRearOuterX, XF = D.bedFrontOuterX, YB = D.bedBotY, YR = D.bed.railY, Z0 = D.bedOuterHalfW;
export const BS = {
  shoulder: YR - 0.178, slope: 0.066,          // shoulder height; the ledge slopes up from it to the bed side
  crease: 0.845,                                // lower body crease
  front: D.flareX[1], rear: D.flareX[0], edgeF: 0.095, edgeR: 0.170,
  lip: { a: D.rearArch.a, top: D.rearArch.top, da: 0.125, dt: 0.252, n: 2.35, tier: 0.47 },
  bulge: D.flareHalfW - Z0 - 0.060, lip1: 0.050, lip2: 0.010,
};
const L = BS.lip;
/** Height of the arch line q (0 = wheel opening, 1 = outer edge of the flare) at x; YB beyond its ends. */
export const archLine = (x, q) => { const a = L.a + L.da * q, h = L.top + L.dt * q - YB, t = Math.abs(x) / a; return t >= 1 ? YB : YB + h * (1 - t ** L.n) ** (1 / L.n); };
/** Which arch line passes through (x, y): 0..1 on the flare, >1 outside it. */
function qAt(x, y) {
  const f = (q) => (Math.abs(x) / (L.a + L.da * q)) ** L.n + (Math.max(0, y - YB) / (L.top + L.dt * q - YB)) ** L.n - 1;
  if (f(1) >= 0) return 1; if (f(0) <= 0) return 0;
  let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } return (lo + hi) / 2;
}
/** Outward position of the skin at (x, y). */
export function bedZ(x, y) {
  let z = Z0;
  if (y > 1.33) { const d = y - 1.33; z -= 0.045 * d + 0.34 * d * d; }                                                      // lean-in below the rail
  if (y < BS.crease) { const d = BS.crease - y; z -= 0.075 * d + 0.10 * d * d; } else z -= 0.010 * Math.exp(-(((y - BS.crease - 0.045) / 0.045) ** 2));   // crease: tucked under, faint hollow above
  // bulge: distance in from its rounded outline
  const top = BS.shoulder + BS.slope, tx = Math.min((x - BS.rear) / BS.edgeR, (BS.front - x) / BS.edgeF), ty = (top - y) / BS.slope;
  if (tx > 0 && ty > 0) { // steep, softly rounded ends; an almost flat ledge that breaks crisply at the shoulder
    const ux = 1 - (1 - Math.min(1, tx)) ** 2.3, ty1 = Math.min(1, ty), uy = 0.72 * ty1 + 0.28 * ty1 * ty1 * (3 - 2 * ty1);
    const t = clamp(1 - Math.hypot(1 - ux, 1 - uy)); z += BS.bulge * t;
  }
  const q = qAt(x, y);
  if (q < 1) { // flare: the outer tier leans out and catches the sky, the inner one stands upright
    const t1 = clamp((1 - q) / (1 - L.tier)), t2 = clamp((L.tier - q) / L.tier), e = 0.07;
    z += BS.lip1 * ((Math.sqrt(t1 * t1 + e * e) - e) / (Math.sqrt(1 + e * e) - e)) * (1.10 - 0.10 * t1) + BS.lip2 * t2;
  }
  return z;
}
/** The skin stops above the bumper behind this line (the lamp and the bumper corner sit there). */
export const NOTCH = { x: XR + 0.118, y: YR - 0.600 };
const bottomY = (x) => (x < NOTCH.x - 1e-4 ? NOTCH.y : YB);
const uniq = (a) => [...new Set(a.map((v) => +v.toFixed(5)))].sort((p, r) => p - r);
const span = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };

/** Skin plus its return flanges (wheel opening, bottom edge, both ends). */
export function bedSideGeometry() {
  const A0 = L.a, A1 = L.a + L.da;
  const xs = uniq([...span(XR, XF, 0.04), NOTCH.x - 0.0004, NOTCH.x, ...Array.from({ length: 27 }, (_, k) => BS.rear + BS.edgeR * (k / 26) ** 1.7), ...Array.from({ length: 22 }, (_, k) => BS.front - BS.edgeF * (k / 21) ** 1.7), ...span(-0.36, 0.36, 0.02),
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
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < nr - 1; j++) { const a = i * nr + j, b = a + nr; if (cols[i][j + 1] - cols[i][j] > 1e-6 || cols[i + 1][j + 1] - cols[i + 1][j] > 1e-6) idx.push(a, b, a + 1, a + 1, b, b + 1); }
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
