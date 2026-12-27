// Cloth simulation of the rumpled duvet (IMG_3085, 3088, 3083). Run offline: node scripts/cloth/duvet.mjs [preview.ppm]
// Drops an oversized cover on the mattress, drags it around by a few pinches the way a sleeper does, lets
// it settle and writes the resting shape to src/camper/interior/duvet.data.js (bed/bedding.js draws it).
//
// Frame: x = 0 at the mattress foot face, + toward the nose; y = 0 on the mattress top; z = passenger side.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const NU = 150, NV = 156;                         // cells along (foot → head) and across the bed
const LEN = 1.50, HALF = 0.752;                   // footprint on the mattress
const EXL = 1.085, EXW = 1.10, TALL = 0.034, MANY = 26;      // TALL: no fold higher than this and 1 cm: "the problem was they were too tall not too many" (owner, 740). MANY: small tugs besides the sleeper's six                  // how much larger the cover is than its footprint
// room around it, from bed/opening.js, bed/ledges.js, kit.js: opening jambs, notch over the counter end, rail, side ledges
const OZ0 = -0.700, OZ1 = 0.640, NZ = 0.420, NZL = -0.150, NY = 0.0126, RAIL = -0.1404, WALL_BED = -0.018, WALL_ROOM = -0.048, SIDE = 0.774;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), u), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v); };

// hem: how far the cover hangs over the foot, by z. High behind the bench back, lowest near the middle, up again to the notch (3085)
const HEM = [[-0.80, -0.02], [-0.715, -0.015], [-0.66, 0.010], [-0.24, 0.014], [-0.17, 0.040], [-0.08, 0.130], [0.02, 0.170], [0.16, 0.160], [0.30, 0.115], [0.41, 0.050], [0.47, 0.012], [0.63, 0.008], [0.68, -0.015], [0.80, -0.02]];
const hem = (z) => { for (let i = 1; i < HEM.length; i++) if (z <= HEM[i][0]) return lerp(HEM[i - 1][1], HEM[i][1], smooth(z, HEM[i - 1][0], HEM[i][0])); return HEM.at(-1)[1]; };

const N = (NU + 1) * (NV + 1), id = (i, j) => i * (NV + 1) + j;
const p = new Float64Array(N * 3), q = new Float64Array(N * 3), S = new Float64Array(N), T = new Float64Array(N);
for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
  const k = id(i, j), z = lerp(-HALF, HALF, j / NV), h = hem(z), u = i / NU, run = h + LEN;
  // even rows on the bed; the overhang stretches the first rows only a little
  const s = u * run - h; S[k] = s < 0 ? s : s * EXL; T[k] = z * EXW;
  const rg = (a, b) => 1 - Math.abs(2 * vnoise(a, b) - 1), wx = s + 0.10 * vnoise(s * 5, z * 5 + 3), wz = z + 0.10 * vnoise(s * 5 + 8, z * 5);
  let x = s, y = 0.012 + 0.034 * rg(wx * 3.6 + wz * 2.2 + 3, wz * 4.4 - wx * 1.1) ** 2 + 0.010 * rg(wx * 8 + 1, wz * 9 + 5) ** 2;
  if (s < 0) { x = -0.016 + s * 0.12; y = Math.max(RAIL + 0.012, 0.02 + s * 0.95); }
  p[k * 3] = q[k * 3] = x; p[k * 3 + 1] = q[k * 3 + 1] = y; p[k * 3 + 2] = q[k * 3 + 2] = z;
}
// constraints: [a, b, rest, stiffness when stretched, stiffness when squeezed]
const ca = [], cb = [], cr = [], ks = [], kc = [];
const link = (i, j, i2, j2, s, c) => { if (i2 < 0 || j2 < 0 || i2 > NU || j2 > NV) return; const a = id(i, j), b = id(i2, j2); ca.push(a); cb.push(b); cr.push(Math.hypot(S[a] - S[b], T[a] - T[b])); ks.push(s); kc.push(c); };
for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
  link(i, j, i + 1, j, 1, 0.9); link(i, j, i, j + 1, 1, 0.9);
  link(i, j, i + 1, j + 1, 0.6, 0.35); link(i, j, i + 1, j - 1, 0.6, 0.35);
  link(i, j, i + 2, j, 0.5, 0.22); link(i, j, i, j + 2, 0.5, 0.22);
  link(i, j, i + 4, j, 0.1, 0.035); link(i, j, i, j + 4, 0.1, 0.035);        // the thin filling: no needle-sharp creases
}
const M = ca.length, order = Uint32Array.from({ length: M }, (_, i) => i);
{ let s = 7; for (let i = M - 1; i > 0; i--) { s = (s * 1103515245 + 12345) & 0x7fffffff; const j = s % (i + 1); [order[i], order[j]] = [order[j], order[i]]; } }
const A = Uint32Array.from(order, (o) => ca[o] * 3), B = Uint32Array.from(order, (o) => cb[o] * 3), R0 = Float64Array.from(order, (o) => cr[o]), KS = Float64Array.from(order, (o) => ks[o]), KC = Float64Array.from(order, (o) => kc[o]);

const loft = new Float64Array(N);
for (let k = 0; k < N; k++) loft[k] = 0.008 + 0.022 * vnoise(S[k] * 4.2 + 1, T[k] * 4.6 + 2) * smooth(S[k], -0.02, 0.1);
/** highest the cover may stand: slopes gently lower toward the TV cubby, whose drop-front door rests above it, and under the privacy drape */
const ceil = (x, z) => {
  const door = (1 - smooth(x, 0.34, 0.70)) * smooth(z, 0.22, 0.56), drape = smooth(x, -0.03, -0.012) * (1 - smooth(x, 0.035, 0.07));
  return Math.min(lerp(0.070, 0.034, door), lerp(0.070, 0.026, drape));
};
const RM = 0.045, MU = 0.9;
function collide(k, th) {
  const a = k * 3; let x = p[a], y = p[a + 1], z = p[a + 2], hit = 0, dn = 0;
  { // rounded mattress edge
    const t = th + loft[k], qx = RM - x, qy = y + RM, mx = Math.max(qx, 0), my = Math.max(qy, 0), l = Math.hypot(mx, my), d = l + Math.min(Math.max(qx, qy), 0) - RM;
    if (d < t) { dn = t - d; let nx, ny; if (l > 1e-9) { nx = -mx / l; ny = my / l; } else if (qx > qy) { nx = -1; ny = 0; } else { nx = 0; ny = 1; } x += nx * (t - d); y += ny * (t - d); }
  }
  if (Math.abs(z) > SIDE) { z = Math.sign(z) * SIDE; hit = 1; }
  { // front wall with the opening in it
    const up = y > NY + 0.006, a0 = (up ? OZ0 : NZL) + 0.010, a1 = (up ? OZ1 : NZ) - 0.010;
    if (z < a0 || z > a1) { if (x < WALL_BED + 0.008) { const dz = z < a0 ? a0 - z : z - a1; if (dz < 0.02 && WALL_BED + 0.008 - x > dz) z = z < a0 ? a0 : a1; else x = WALL_BED + 0.008; hit = 1; } }
    else { const lim = lerp(WALL_ROOM + 0.004, WALL_ROOM - 0.030, smooth(z, -0.13, -0.06) * (1 - smooth(z, 0.30, 0.40))); if (x < lim) { x = lim; hit = 1; } }
    if (x < WALL_BED + 0.006 && (z > NZ - 0.004 || z < NZL + 0.004) && y < NY + 0.008 && y > NY - 0.03) { y = NY + 0.008; hit = 1; }
    if (x < 0 && y < RAIL + 0.006) { y = RAIL + 0.006; hit = 1; }
  }
  const c = Math.min(ceil(x, z), S[k] > 0.05 ? TALL + 0.010 * vnoise(S[k] * 3 + 5, T[k] * 3 + 9) : 1); if (y > c) y = c;      // low folds only
  if (dn > 0 || hit) { // cotton on cotton: small slips are held, larger ones dragged
    const m = hit && dn === 0 ? 0.0006 : MU * dn + 0.0002, tx = x - q[a], ty = x < 0.02 ? y - q[a + 1] : 0, tz = z - q[a + 2], l = Math.hypot(tx, ty, tz), k2 = l < m ? 1 : 0.7 * m / l;
    x -= tx * k2; y -= ty * k2; z -= tz * k2;
  }
  p[a] = x; p[a + 1] = y; p[a + 2] = z;
}
function solve(it) {
  for (let n = 0; n < it; n++) {
    for (let c = 0; c < M; c++) {
      const a = A[c], b = B[c], dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, e = l - R0[c], g = 0.5 * (e > 0 ? KS[c] : KC[c]) * e / l;
      p[a] += dx * g; p[a + 1] += dy * g; p[a + 2] += dz * g; p[b] -= dx * g; p[b + 1] -= dy * g; p[b + 2] -= dz * g;
    }
  }
}
// folds pressed against each other keep their thickness
const CELL = 0.012, TH = 0.0075, grid = new Map();
function selfCollide() {
  grid.clear(); const key = (x, y, z) => ((x + 200) * 1024 + (y + 200)) * 1024 + (z + 200);
  for (let k = 0; k < N; k++) { const g = key(Math.floor(p[k * 3] / CELL), Math.floor(p[k * 3 + 1] / CELL), Math.floor(p[k * 3 + 2] / CELL)); const e = grid.get(g); if (e) e.push(k); else grid.set(g, [k]); }
  for (let k = 0; k < N; k++) {
    const a = k * 3, cx = Math.floor(p[a] / CELL), cy = Math.floor(p[a + 1] / CELL), cz = Math.floor(p[a + 2] / CELL), i = Math.floor(k / (NV + 1)), j = k % (NV + 1);
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) {
      const e = grid.get(key(x, y, z)); if (!e) continue;
      for (const m of e) {
        if (m <= k) continue; const i2 = Math.floor(m / (NV + 1)), j2 = m % (NV + 1); if (Math.abs(i - i2) < 3 && Math.abs(j - j2) < 3) continue;
        const b = m * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l > TH || l < 1e-7) continue;
        const g = 0.25 * (TH - l) / l; p[a] -= dx * g; p[a + 1] -= dy * g; p[a + 2] -= dz * g; p[b] += dx * g; p[b + 1] += dy * g; p[b + 2] += dz * g;
      }
    }
  }
}
function step(damp, grav, it, grip) {
  for (let i = 0; i < p.length; i += 3) for (let c = 0; c < 3; c++) { const v = (p[i + c] - q[i + c]) * damp; q[i + c] = p[i + c]; p[i + c] += v - (c === 1 ? grav : 0); }
  if (grip) for (const [k, x, y, z] of grip) { p[k * 3] = x; p[k * 3 + 1] = y; p[k * 3 + 2] = z; }
  solve(it); selfCollide(); for (let k = 0; k < N; k++) collide(k, 0.0045);
}
const G = 9.81 / 90 / 90;
const t0 = Date.now(), CACHE = process.env.DUVET_CACHE, cached = CACHE && fs.existsSync(CACHE);          // DUVET_CACHE=file keeps the simulated shape, to tune only what follows
if (cached) p.set(new Float64Array(fs.readFileSync(CACHE).buffer.slice(0)));
else {
for (let n = 0; n < 40; n++) step(0.9, G, 10);
// the sleeper: grab [s, z], drag by [dx, dz], let go. They pull the cover together toward the middle of the foot half (3085)
const PINCH = [[0.50, 0.40, -0.035, -0.060], [0.44, -0.36, 0.020, 0.060], [0.88, 0.08, -0.060, -0.020], [1.02, -0.44, -0.030, 0.050], [1.08, 0.44, -0.045, -0.045], [0.26, 0.02, 0.040, 0.012]];
{ let q = 11; const rnd = () => { q = (q * 1103515245 + 12345) & 0x7fffffff; return q / 0x7fffffff; }; for (let i = 0; i < MANY; i++) { const a = rnd() * 6.283, l = 0.018 + 0.022 * rnd(); PINCH.push([0.16 + 1.18 * rnd(), -0.62 + 1.24 * rnd(), Math.cos(a) * l, Math.sin(a) * l]); } }      // many small tugs all over
for (const [s, z, dx, dz] of PINCH) {
  const g = []; for (let k = 0; k < N; k++) { const d = Math.hypot(p[k * 3] - s, p[k * 3 + 2] - z); if (d < 0.05) g.push([k, p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]); }
  const n = 24; for (let i = 1; i <= n; i++) { const t = smooth(i / n, 0, 1); step(0.9, G, 10, g.map(([k, x, y, zz]) => [k, x + dx * t, y + 0.03 * Math.sin(Math.PI * t), zz + dz * t])); }
  for (let i = 0; i < 6; i++) step(0.8, G, 10);
}
for (let n = 0; n < 60; n++) step(n < 25 ? 0.85 : 0.5, G, 12);
if (CACHE) fs.writeFileSync(CACHE, Buffer.from(p.buffer));
}
{ // iron out grid-scale noise only
  const o = p.slice(); for (let i = 1; i < NU; i++) for (let j = 1; j < NV; j++) for (let c = 0; c < 3; c++) { const m = (o[id(i - 1, j) * 3 + c] + o[id(i + 1, j) * 3 + c] + o[id(i, j - 1) * 3 + c] + o[id(i, j + 1) * 3 + c]) / 4, k = id(i, j) * 3 + c; p[k] = lerp(o[k], m, 0.45); }
  for (let k = 0; k < N; k++) collide(k, 0.004);
}
// no tucks: wherever the cover on the mattress still folds over itself, the patch round it is relaxed until its face looks up again
{
  const flat = (i, j) => S[id(i, j)] > 0.02, tmp = new Float64Array(3); let bad = 1, round = 0;
  while (bad && round++ < 60) {
    const hot = new Uint8Array(N); bad = 0;
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { if (!flat(i, j)) continue; const a = id(i, j) * 3, b = id(i + 1, j) * 3, c = id(i, j + 1) * 3, d = id(i + 1, j + 1) * 3;
      const ux = p[d] - p[a], uy = p[d + 1] - p[a + 1], uz = p[d + 2] - p[a + 2], vx = p[c] - p[b], vy = p[c + 1] - p[b + 1], vz = p[c + 2] - p[b + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, up = -ny / (Math.hypot(nx, ny, nz) || 1e-9);
      if (up < 0.60) { bad++; for (let e = -4; e <= 5; e++) for (let f = -4; f <= 5; f++) { const q = i + e, r = j + f; if (q > 0 && r > 0 && q < NU && r < NV) hot[id(q, r)] = 1; } } }
    for (let it = 0; it < 6; it++) { const o = p.slice(); for (let i = 1; i < NU; i++) for (let j = 1; j < NV; j++) { const k = id(i, j); if (!hot[k]) continue; for (let c = 0; c < 3; c++) tmp[c] = (o[id(i - 1, j) * 3 + c] + o[id(i + 1, j) * 3 + c] + o[id(i, j - 1) * 3 + c] + o[id(i, j + 1) * 3 + c]) / 4; for (let c = 0; c < 3; c++) p[k * 3 + c] = lerp(o[k * 3 + c], tmp[c], 0.6); } }
    for (let k = 0; k < N; k++) if (hot[k]) collide(k, 0.004);
  }
  console.log(`tucks relaxed in ${round} rounds, ${bad} cells left`);
}
let lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); }
console.log(`${N} points, ${M} links, ${((Date.now() - t0) / 1000).toFixed(1)} s; min ${lo.map((v) => v.toFixed(3))} max ${hi.map((v) => v.toFixed(3))}`);

// 0.05 mm steps in 16 bits; cloth coordinates (s, t) are stored too because the stripes follow the cover, not the bed
const out = new Int16Array(N * 5); for (let k = 0; k < N; k++) { for (let c = 0; c < 3; c++) out[k * 5 + c] = Math.round(p[k * 3 + c] * 20000 * (c === 0 ? 0.5 : 1)); out[k * 5 + 3] = Math.round(S[k] * 10000); out[k * 5 + 4] = Math.round(T[k] * 10000); }
fs.writeFileSync(path.join(here, '../../src/camper/interior/duvet.data.js'), `// Generated by scripts/cloth/duvet.mjs (cloth simulation). Int16 per point: x·1e4, y·2e4, z·2e4, s·1e4, t·1e4\nexport const NU = ${NU}, NV = ${NV};\nexport const DATA = '${Buffer.from(out.buffer).toString('base64')}';\n`);

// ---- quick look without the app: software render from IMG_3085's camera and from above
if (process.argv[2]) {
  const W = 1500, H = 1500, img = new Float64Array(W * H).fill(0.25), zb = new Float64Array(W * H).fill(1e9);
  const view = (eye, tgt, f, y0, h) => {
    const n = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], D = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const fw = n(tgt.map((c, i) => c - eye[i])), rt = n(Math.abs(fw[1]) > 0.99 ? [0, 0, 1] : X(fw, [0, 1, 0])), up = X(rt, fw), L = n([-0.25, 0.8, -0.5]);
    const P = []; for (let k = 0; k < N; k++) { const d = [p[k * 3] - eye[0], p[k * 3 + 1] - eye[1], p[k * 3 + 2] - eye[2]], w = D(d, fw); P.push([W / 2 + D(d, rt) / w * f, y0 + h / 2 - D(d, up) / w * f, w]); }
    const at = (k) => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]], nr = Array.from({ length: N }, () => [0, 0, 0]), tri = [];
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = id(i, j), b = id(i, j + 1), c = id(i + 1, j), d = id(i + 1, j + 1); tri.push([a, b, c], [b, d, c]); }
    for (const [a, b, c] of tri) { const A = at(a), u = at(b).map((v, i) => v - A[i]), v = at(c).map((w, i) => w - A[i]), m = X(u, v); for (const k of [a, b, c]) for (let i = 0; i < 3; i++) nr[k][i] += m[i]; }
    for (const [a, b, c] of tri) {
      const [A, B, C] = [P[a], P[b], P[c]], ar = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(ar) < 1e-9) continue;
      for (let y = Math.max(y0, Math.ceil(Math.min(A[1], B[1], C[1]))); y <= Math.min(y0 + h - 1, Math.max(A[1], B[1], C[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))); x <= Math.min(W - 1, Math.max(A[0], B[0], C[0])); x++) {
        const w1 = ((x - A[0]) * (C[1] - A[1]) - (y - A[1]) * (C[0] - A[0])) / ar, w2 = ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0])) / ar, w0 = 1 - w1 - w2; if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
        const z = w0 * A[2] + w1 * B[2] + w2 * C[2], o = y * W + x; if (z >= zb[o]) continue; zb[o] = z;
        const m = n([0, 1, 2].map((i) => w0 * nr[a][i] + w1 * nr[b][i] + w2 * nr[c][i])), t = w0 * T[a] + w1 * T[b] + w2 * T[c], st = ((t / 0.0075) % 1 + 1) % 1 < 0.47 ? 0.42 : 0.9;
        img[o] = st * (0.25 + 0.75 * Math.max(0, Math.abs(D(m, L)))) ;
      }
    }
  };
  view([1.55, 0.42, 0.10], [0.45, -0.02, -0.05], 1050, 0, 700); zb.fill(1e9); view([0.70, 2.6, 0.0], [0.7001, 0, 0], 1150, 700, 800);
  const buf = Buffer.alloc(W * H); for (let i = 0; i < W * H; i++) buf[i] = 255 * Math.pow(clamp(img[i], 0, 1), 1 / 1.6);
  fs.writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), buf]));
}
