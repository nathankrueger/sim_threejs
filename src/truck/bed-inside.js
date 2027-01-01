// The inside of the 8' bed, which only shows when the camper is off. No photo of this truck shows it: shapes and proportions are read off public photos of the same bed (Super Duty since 2017, with the cleat
// plates that came for 2024 and a sprayed liner; ford-trucks.com, threads 1762566 and 1780981), the sizes are Ford's. Inferred for this truck: that it has the sprayed liner, and where along the wall each pressed shape is.
//   buildBedInside(group)      floor, headboard, both walls, wheel wells, cleat plates, box lamps
import * as THREE from 'three';
import { D } from './dims.js';
import { slab } from './body-cab.js';
import { TM } from './mats.js';
import { roundedRectShape } from '../core/geom.js';
import { mergeGeometries } from '../core/geomfast.js';

const B = D.bed, Y0 = B.floorY, Y1 = B.railY, W = B.innerHalfWidth, X0 = B.rearX, X1 = B.frontX, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** inside a rectangle with round corners: 1, outside 0, over a slope of e metres */
const pad = (x, y, x0, x1, y0, y1, r, e) => { const dx = Math.max(x0 + r - x, x - x1 + r), dy = Math.max(y0 + r - y, y - y1 + r), d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r; return 1 - ss(-e, 0, d); };

/** a sheet over a grid of u, v; at(u, v) → place. Pictures lie on it by the metre */
function sheet(us, vs, at, flip = false) {
  const P = [], T = [], I = [], n = vs.length; us.forEach((u) => vs.forEach((v) => { const p = at(u, v); P.push(...p); T.push(u / 0.16, v / 0.16); }));
  for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; I.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), evenly = (a, b, d) => steps(a, b, Math.max(1, Math.round((b - a) / d)));

/** the sprayed liner's grain: drops of 1 to 3 mm that ran into each other */
let grain = null; function linerGrain() {
  if (grain) return grain; const N = 256, h = new Float32Array(N * N); let s = 12345; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 5200; k++) { const x = R() * N, y = R() * N, r = 1.4 + R() * R() * 3.4, a = 0.5 + 0.5 * R(); for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) { const d = Math.hypot(i - x, j - y) / r; if (d >= 1) continue; const q = ((j + N) % N) * N + (i + N) % N; h[q] = Math.max(h[q], a * Math.sqrt(1 - d * d) * r); } }
  const d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const at = (i, j) => h[((y + j + N) % N) * N + (x + i + N) % N], nx = (at(-1, 0) - at(1, 0)) * 0.42, ny = (at(0, -1) - at(0, 1)) * 0.42, l = 1 / Math.hypot(nx, ny, 1), o = (y * N + x) * 4; d[o] = 127.5 + 127.5 * nx * l; d[o + 1] = 127.5 + 127.5 * ny * l; d[o + 2] = 127.5 + 127.5 * l; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.name = 'linerGrain'; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return (grain = t);
}
let liner = null; const linerMat = () => (liner ||= new THREE.MeshStandardMaterial({ name: 'sprayedLiner', color: 0x19191a, roughness: 0.62, normalMap: linerGrain(), normalScale: new THREE.Vector2(0.75, 0.75) }));

// ---- floor: broad flat ribs along the bed; they end short of headboard and sill, on the level the camper stands on
const RIB = 0.127, floorAt = (x, z) => { const end = ss(X0 + 0.055, X0 + 0.095, x) * (1 - ss(X1 - 0.11, X1 - 0.06, x)), q = Math.abs(((z / RIB) % 1 + 1.5) % 1 - 0.5) * RIB, by = ss(W - 0.03, W - 0.055, Math.abs(z)); return -0.0125 * ss(0.036, 0.047, q) * end * by; };
// ---- side wall, seen from the bed: how far a place is pressed outward (+) or stands in (−)
const XC = (B.wheelWellX[0] + B.wheelWellX[1]) / 2, HALF = (B.wheelWellX[1] - B.wheelWellX[0]) / 2, HIGH = B.wheelWellTopY - Y0, RW = (HALF * HALF + HIGH * HIGH) / (2 * HIGH), YC = Y0 + HIGH - RW;      // the wheel well is part of a round barrel
const CLEATS = [[-0.805, 1.300], [0.905, 1.300]];
const wallAt = (x, y) => {
  let d = 0.040 * pad(x, y, -1.045, -0.590, 1.165, 1.500, 0.045, 0.030) + 0.040 * pad(x, y, 0.735, 1.200, 1.165, 1.500, 0.045, 0.030) + 0.030 * pad(x, y, -0.105, 0.120, 1.268, 1.500, 0.035, 0.028);
  const r = Math.hypot(x - XC, y - YC), up = ss(YC, YC + 0.1, y); d -= 0.013 * (1 - ss(0.010, 0.024, Math.abs(r - RW - 0.082))) * up;      // the bead that runs round over the wheel well
  for (const x0 of [-0.700, -0.775, -0.850, -0.925, 0.830, 0.905, 0.980]) d -= 0.011 * pad(x, y, x0 - 0.017, x0 + 0.017, 0.900, 1.118, 0.017, 0.013);      // short upright ribs under the panels
  return d;
};
const inner = (x) => B.wheelWellHalfGap + 0.105 * (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs((x - XC) / HALF)) ** 7)));      // its ends are round seen from above

export function buildBedInside(parent) {
  const g = new THREE.Group(); g.name = 'bedInside'; parent.add(g); const m = linerMat(), mw = Object.assign(m.clone(), { name: 'sprayedLinerWell', roughness: 0.621 }), put = (geo, mat, name, to = g) => { const o = new THREE.Mesh(geo, mat); o.name = name; o.receiveShadow = true; o.castShadow = mat !== m;      // (the bed's outer walls throw the shadow already: only the wheel wells throw one of their own, and so have a material of their own, for what has the same one is joined; all of the liner once more was 57,000 triangles for the same picture)
    to.add(o); return o; };
  const xs = [...steps(X0, X0 + 0.11, 8), ...evenly(X0 + 0.16, X1 - 0.16, 0.20), ...steps(X1 - 0.12, X1, 8)], zs = []; for (let z = -W; z < W + 1e-6; z += RIB / 12) zs.push(Math.min(W, z)); if (zs[zs.length - 1] < W) zs.push(W);
  put(sheet(xs, zs, (x, z) => [x, Y0 + floorAt(x, z), z]), m, 'bedFloor'); { const lip = new THREE.BoxGeometry(0.004, 0.030, 2 * W).translate(X0 + 0.002, Y0 - 0.015, 0); put(lip, m, 'bedFloorEnd'); }
  // headboard: a row of short upright ribs low down, one long pressed field above them
  const headAt = (z, y) => 0.016 * pad(z, y, -0.760, 0.760, 1.165, 1.365, 0.04, 0.026) - (() => { const k = Math.round(z / 0.104) * 0.104; return Math.abs(k) < 0.80 ? 0.010 * pad(z, y, k - 0.016, k + 0.016, 0.9, 1.095, 0.016, 0.012) : 0; })();
  put(sheet(evenly(-W, W, 0.0104), evenly(Y0 - 0.013, Y1 - 0.003, 0.0125), (z, y) => [X1 + 0.0012 + headAt(z, y), y, z], true), m, 'bedFrontWall');
  const well = (() => {
    const N = 72, out = [], R = 0.062; for (let i = 0; i <= N; i++) {
      const a = Math.asin(HALF / RW) * (i / N * 2 - 1), rung = (z, s) => { let k = 0; for (const q of [-0.80, -0.66, -0.52, -0.38, 0.38, 0.52, 0.66, 0.80]) k = Math.max(k, pad(s, z, q * HALF - 0.017, q * HALF + 0.017, B.wheelWellHalfGap + 0.055, W - 0.050, 0.014, 0.011)); return Math.max(k, pad(s, z, -0.115, 0.115, B.wheelWellHalfGap + 0.085, B.wheelWellHalfGap + 0.130, 0.020, 0.012)); };
      const sx = Math.sin(a) * RW, Y = Math.max(0, Math.cos(a) * RW + YC - Y0), zi = inner(XC + sx), r = Math.min(R, Y * 0.75), row = []; for (const z of steps(W + 0.02, zi + r, 22)) { const h = 0.0075 * rung(z, a * RW); row.push([XC + sx + Math.sin(a) * h, Y0 + Y + Math.cos(a) * h, z]); }
      for (let k = 1; k <= 7; k++) { const t = k / 7 * Math.PI / 2; row.push([XC + sx, Y0 + Y - r * (1 - Math.cos(t)), zi + r * (1 - Math.sin(t))]); } for (let k = 1; k <= 3; k++) row.push([XC + sx, Y0 + (Y - r) * (1 - k / 3) - (k === 3 ? 0.013 : 0), zi]); out.push(row); }
    return sheet(out.map((_, i) => i * 0.0165), out[0].map((_, j) => j * 0.0135), (u, v) => out[Math.round(u / 0.0165)][Math.round(v / 0.0135)], true);
  })();
  const wall = sheet(evenly(X0, X1, 0.0125), evenly(Y0 - 0.013, Y1, 0.0125), (x, y) => [x, y, W + wallAt(x, y)]);
  // cleat plate: folded steel with two windows and a slot, four screws in its flanges
  const face = roundedRectShape(0.058, 0.134, 0.004), win = (y) => { const h = new THREE.Path(); h.setFromPoints(roundedRectShape(0.036, 0.028, 0.006).getPoints(5).map((p) => new THREE.Vector2(p.x, p.y + y))); return h; }; face.holes.push(win(0.030), win(-0.008)); { const h = new THREE.Path(); h.setFromPoints(roundedRectShape(0.017, 0.010, 0.005).getPoints(5).map((p) => new THREE.Vector2(p.x, p.y - 0.044))); face.holes.push(h); }
  const flange = (s) => { const f = slab(roundedRectShape(0.026, 0.134, 0.006), 0.0035, 0.0008, null, 1).geometry; return f.translate(s * 0.042, 0, 0.0025); }, strip = (s) => new THREE.BoxGeometry(0.0035, 0.130, 0.013).translate(s * 0.0290, 0, 0.0080), even = (l) => mergeGeometries(l.map((q) => { const k = q.index ? q.toNonIndexed() : q; for (const a of Object.keys(k.attributes)) if (!['position', 'normal'].includes(a)) k.deleteAttribute(a); return k; }));
  const plate = even([slab(face, 0.0035, 0.0008, null, 1).geometry.translate(0, 0, 0.0145), flange(1), flange(-1), strip(1), strip(-1)]), screws = even([-1, 1].flatMap((a) => [-1, 1].map((b) => new THREE.CylinderGeometry(0.0062, 0.0068, 0.0042, 18).rotateX(Math.PI / 2).translate(a * 0.0445, b * 0.054, 0.0044))));
  const lens = slab(roundedRectShape(0.030, 0.125, 0.014), 0.008, 0.0025, null, 2).geometry, frame = slab(roundedRectShape(0.040, 0.137, 0.019), 0.006, 0.002, null, 2).geometry, lensMat = new THREE.MeshStandardMaterial({ name: 'boxLampLens', color: 0xb9bcbd, roughness: 0.22 });
  for (const s of [1, -1]) {
    const side = new THREE.Group(); if (s < 0) side.scale.z = -1; g.add(side); put(wall, m, 'bedWall', side); put(well, mw, 'bedWheelWell', side);
    for (const [x, y] of CLEATS) { const c = new THREE.Group(); c.position.set(x, y, W + wallAt(x, y) - 0.0005); c.rotation.y = Math.PI; side.add(c); put(plate, TM.satinBlack(), 'bedCleat', c); put(screws, TM.gloss(), 'bedCleatScrews', c); }
    const l = new THREE.Group(); l.position.set(-1.012, 1.320, W + wallAt(-1.012, 1.320) - 0.001); l.rotation.y = Math.PI; side.add(l); put(frame, TM.satinBlack(), 'boxLampFrame', l); put(lens, lensMat, 'boxLampLens', l).position.z = 0.003;      // LED box lamps, standard on the Lariat; here they do not shine
  }
  return g;
}
