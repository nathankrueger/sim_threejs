// Offline surface textures for the camper interior, simulated at real scale from close-up photos.
//   node scripts/tex/gen.mjs            all of them, in parallel → public/mat/*.webp (committed; needs python3 + Pillow)
//   node scripts/tex/gen.mjs oak        one
// Every set tiles. Grain runs along u. Sizes are metres per tile; core/surfaces.js uses the same numbers.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { makeNoise, fbm, heightToNormal, clamp01, rng } from '../../src/core/noise.js';

const S = 2048, OUT = new URL('../../public/mat/', import.meta.url).pathname;
const st = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t, hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const wrap = (i) => ((i % S) + S) % S;

/** soft-edged stroke into a Float32 buffer: along x (dir 0) or y (dir 1), sub-pixel centre, max-blended */
function stroke(buf, dir, c0, start, len, w, a, R, wander = 0.05) {
  let c = c0; const fade = Math.min(len * 0.3, 14);
  for (let t = 0; t < len; t++) {
    c += (R() - 0.5) * wander; const e = a * Math.min(1, (t + 1) / fade, (len - t) / fade);
    for (let q = Math.floor(c - w); q <= Math.ceil(c + w); q++) {
      const f = clamp01(w + 0.5 - Math.abs(q - c)) * e; if (f <= 0) continue;
      const m = wrap(Math.floor(start + t)), o = wrap(q), i = dir ? m * S + o : o * S + m; if (buf[i] < f) buf[i] = f;
    }
  }
}
const half = (h) => { const n = S / 2, o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = 2 * y * S + 2 * x; o[y * n + x] = (h[i] + h[i + 1] + h[i + S] + h[i + S + 1]) / 4; } return o; };
function save(name, col, hgt, rough, strength) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tex-')), n = S / 2; fs.mkdirSync(OUT, { recursive: true });
  const put = (f, data, w, ch) => { const b = Buffer.alloc(w * w * 3); for (let i = 0; i < w * w; i++) for (let c = 0; c < 3; c++) b[i * 3 + c] = data[i * ch + c]; fs.writeFileSync(path.join(tmp, f + '.ppm'), Buffer.concat([Buffer.from(`P6 ${w} ${w} 255\n`), b])); };
  put('c', col, S, 3); put('n', heightToNormal(half(hgt), n, n, strength), n, 4);
  const r = half(rough), rb = new Uint8ClampedArray(n * n * 3); for (let i = 0; i < n * n; i++) rb.fill(clamp01(r[i]) * 255, i * 3, i * 3 + 3); put('r', rb, n, 3);
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
t,o=sys.argv[1:3]
for k,q in (('c',86),('n',90),('r',80)): Image.open(t+'/'+k+'.ppm').save(o+'_'+k+'.webp',quality=q,method=4)
`, tmp, OUT + name]); fs.rmSync(tmp, { recursive: true });
  let m = [0, 0, 0]; for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) m[c] += ((col[i * 3 + c] / 255) ** 2.2) / (S * S);
  console.log(name, 'mean sRGB', m.map((v) => Math.round(255 * v ** (1 / 2.2))).join(','), ['c', 'n', 'r'].map((k) => `${k} ${(fs.statSync(`${OUT}${name}_${k}.webp`).size / 1024) | 0}K`).join(' '));
}

// ---------------------------------------------------------------------------------------------------- oak
/**
 * Oak boards sawn from a simulated log. A ring starts with a band of open pores (dark, coarse) and ends in smooth
 * late wood; a board far from the heart shows straight fine lines, one sawn near it shows nested flames.
 * boards: [v0, v1, { z: distance of the cut from the heart, y: heart offset across the board, w: ring width, tone, warm, amp, rise }] in metres.
 * rise: how far the log tapers toward the cut over one tile. It opens the flames into long V's, but the ends of the tile no longer
 * meet, so parts must stay inside one tile along the grain (kit.js picks the offsets).
 */
function wood(name, TU, TV, boards, { seed, light, mid, dark, poreDepth, ringDepth, strength = 1.1 }) {
  const px = S / TV, along = TV / TU, early = new Float32Array(S * S), pore = new Float32Array(S * S), fleck = new Float32Array(S * S), R = rng(seed), n1 = makeNoise(seed + 1), n2 = makeNoise(seed + 2), n3 = makeNoise(seed + 3), n4 = makeNoise(seed + 4);
  const rowB = new Int16Array(S); boards.forEach(([a, b], k) => { for (let y = Math.round(a * px); y < Math.round(b * px); y++) rowB[wrap(y)] = k; });
  for (let y = 0; y < S; y++) {
    const k = rowB[y], [v0, v1, b] = boards[k], yc = y / px - (v0 + v1) / 2 - b.y, ph = k * 1.7;
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, T = 2 * Math.PI * u;
      const z = b.z + (b.rise || 0) * (u - 0.5) + b.amp * (Math.sin(T + ph) + 0.35 * Math.sin(2 * T + ph * 2.3));
      const yy = yc + 0.008 * Math.sin(T + ph * 3) + 0.004 * fbm(n1, u, v, { freqX: 5, freqY: 6, octaves: 3 });
      let r = Math.sqrt(yy * yy + z * z) + 0.0024 * fbm(n2, u, v, { freqX: 7, freqY: 26, octaves: 4 });
      r += b.w * 0.9 * Math.sin(r / b.w * 0.41 + k) + b.w * 0.6 * Math.sin(r / b.w * 0.17 + 2 * k);                              // good and bad years
      const p = r / b.w, f = p - Math.floor(p), yr = Math.abs(Math.sin(Math.floor(p) * 12.9898 + k) * 43758.5453) % 1;
      early[y * S + x] = (f < 0.10 ? f / 0.10 : Math.max(0, 1 - (f - 0.10) / (0.34 + 0.24 * yr)) ** 1.3) * (0.55 + 0.45 * yr);
    }
  }
  const N = S * S * 0.085 / along | 0;
  for (let i = 0; i < N; i++) {
    const x = R() * S, y = R() * S, e = early[(y | 0) * S + (x | 0)]; if (R() > 0.045 + e * e * 0.95) continue;
    stroke(pore, 0, y, x, Math.max(2, (3 + 26 * R() ** 2.2) * along), 0.28 + 0.42 * e * R(), 0.35 + 0.65 * R(), R, 0.10);
  }
  for (let i = 0; i < S * S * 0.0016; i++) stroke(fleck, 0, R() * S, R() * S, (4 + 12 * R()) * along, 0.35, 0.3 + 0.5 * R(), R, 0.02);   // ray flecks: tiny dark ticks in the smooth wood
  const col = new Uint8ClampedArray(S * S * 3), h = new Float32Array(S * S), ro = new Float32Array(S * S);
  for (let y = 0; y < S; y++) { const b = boards[rowB[y]][2]; for (let x = 0; x < S; x++) {
    const i = y * S + x, u = x / S, v = y / S, e = early[i], p = pore[i], q = fleck[i] * (1 - e);
    const fine = fbm(n3, u, v, { freqX: 6, freqY: 256, octaves: 2 }), streak = fbm(n4, u, v, { freqX: 2, freqY: 40, octaves: 3 }), cloud = fbm(n1, u, v, { freqX: 3, freqY: 9, octaves: 3 });
    const t = clamp01(0.62 + b.tone + fine * 0.20 + streak * 0.34 + cloud * 0.30 - e * ringDepth), k = Math.min(1, p * poreDepth + q * 0.16);
    for (let c = 0; c < 3; c++) {
      const w = t < 0.5 ? lerp(dark[c], mid[c], t * 2) : lerp(mid[c], light[c], t * 2 - 1);
      col[i * 3 + c] = lerp(w, dark[c] * 0.60, k) * (1 + (b.warm * 0.035 + cloud * 0.05) * (1 - c));
    }
    h[i] = 0.8 - p * 0.55 - e * 0.06 + fine * 0.05; ro[i] = 0.46 + p * 0.30 + e * 0.08 - fine * 0.04;
  } }
  save(name, col, h, ro, strength);
}
const gen = {
  // cabinet doors, drawer fronts, frames (3085, 3096, 3103): 8 narrow boards for stiles and rails, then 2 wide flame-figured panels
  oak() {
    const flat = (k, z, w, y, tone, warm, amp) => [k * 0.075, k * 0.075 + 0.075, { z, w, y, tone, warm, amp }];
    wood('oak', 1.2, 1.2, [
      flat(0, 0.050, 0.0021, 0.11, 0.04, 0.6, 0.004), flat(1, 0.060, 0.0025, -0.14, -0.08, 0.1, 0.006), flat(2, 0.045, 0.0019, 0.13, 0.10, 0.8, 0.004), flat(3, 0.050, 0.0028, -0.09, -0.02, 0.3, 0.007),
      flat(4, 0.055, 0.0023, 0.15, -0.12, 0.0, 0.004), flat(5, 0.050, 0.0030, 0.08, 0.05, 0.9, 0.008), flat(6, 0.060, 0.0020, -0.12, 0.07, 0.3, 0.004), flat(7, 0.052, 0.0026, 0.10, -0.05, 0.5, 0.006),
      [0.6, 0.9, { z: 0.075, w: 0.0062, y: 0.030, tone: 0.02, warm: 0.45, amp: 0.004, rise: 0.085 }], [0.9, 1.2, { z: 0.080, w: 0.0054, y: -0.045, tone: -0.03, warm: 0.25, amp: 0.005, rise: -0.080 }],
    ], { seed: 101, light: hex('#a5947f'), mid: hex('#85766a'), dark: hex('#554b43'), poreDepth: 0.62, ringDepth: 0.36 });
  },
  // vinyl-printed ply behind the doors and on the big walls (2340, 3103, 3104): darker, greyer, long quiet figure
  ply() {
    const b = (v0, v1, z, w, y, tone, rise) => [v0, v1, { z, w, y, tone, warm: 0.2, amp: 0.004, rise }];
    wood('ply', 2.4, 1.2, [b(0, 0.27, 0.10, 0.0050, 0.16, 0.03, 0.05), b(0.27, 0.61, 0.10, 0.0075, -0.03, -0.02, 0.11), b(0.61, 0.90, 0.10, 0.0046, -0.17, 0.01, 0.05), b(0.90, 1.2, 0.10, 0.0070, 0.03, -0.03, -0.10)],
      { seed: 211, light: hex('#877b6f'), mid: hex('#73685e'), dark: hex('#4a423c'), poreDepth: 0.42, ringDepth: 0.26, strength: 0.7 });
  },
  // linen-look vinyl on the walls (3066, 3096): 0.75 mm weave, pale warp, brown slub threads 1-6 cm long in uneven clumps. One tile = 0.40 m
  linen() {
    const R = rng(31), dk = [new Float32Array(S * S), new Float32Array(S * S)], fine = [new Float32Array(S * S), new Float32Array(S * S)], n = makeNoise(32), n2 = makeNoise(33), n3 = makeNoise(34), mm = S / 400;
    for (let d = 0; d < 2; d++) {
      const dens = (c, s) => { const x = d ? c / S : s / S, y = d ? s / S : c / S; return 0.5 + 1.5 * fbm(d ? n : n2, x, y, { freqX: d ? 11 : 5, freqY: d ? 5 : 11, octaves: 3 }); };
      for (let k = 0; k < 11000; k++) { const c = R() * S, s = R() * S; if (R() > dens(c, s) * 0.55) continue; const L = (8 + 62 * R() ** 2.1) * mm; stroke(dk[d], d, c, s, L, (0.14 + 0.24 * R()) * mm / 2, 0.24 + 0.68 * R() ** 1.6, R, 0.05); }
      for (let k = 0; k < 44000; k++) { const c = R() * S, s = R() * S; if (R() > dens(c, s) * 0.8) continue; stroke(fine[d], d, c, s, (3 + 16 * R()) * mm, 0.35, 0.16 + 0.34 * R(), R, 0.03); }
    }
    const base = hex('#dcd8cf'), warp = hex('#f0ede6'), pit = hex('#8d8578'), thread = hex('#5d5148'), col = new Uint8ClampedArray(S * S * 3), h = new Float32Array(S * S), ro = new Float32Array(S * S), P = 4;   // 4 px = 0.78 mm
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, cx = Math.floor(x / P), cy = Math.floor(y / P), over = (cx + cy) & 1, fx = Math.abs((x % P) - 1.5) / 1.5, fy = Math.abs((y % P) - 1.5) / 1.5;
      const j = fbm(n3, x / S, y / S, { freqX: 128, freqY: 128, octaves: 2 }), hole = Math.max(0, fx + fy - 1.15) * (0.75 + j), rib = over ? 1 - fx * 0.55 : 1 - fy * 0.55;
      const d = clamp01(Math.max(dk[0][i], dk[1][i]) + (fine[0][i] + fine[1][i]) * 0.6), up = clamp01(0.45 + 0.4 * rib + j * 0.9), cl = 1 + 0.05 * fbm(n3, x / S, y / S, { freqX: 6, freqY: 6, octaves: 3 });
      for (let c = 0; c < 3; c++) { let w = lerp(base[c], warp[c], up); w = lerp(w, pit[c], clamp01(hole * 0.75)); col[i * 3 + c] = lerp(w, thread[c], d * (0.72 + 0.2 * rib)) * cl; }
      h[i] = 0.35 + 0.35 * rib - hole * 0.25 - d * 0.10; ro[i] = 0.72 + d * 0.1 + hole * 0.1;
    }
    save('linen', col, h, ro, 1.0);
  },
  // ceiling fabric (3108, 3103, 3085): short brushed nap, beige, mottled at 2-4 mm. One tile = 0.40 m
  felt() {
    const n = makeNoise(41), n2 = makeNoise(42), n3 = makeNoise(43), base = hex('#c9beab'), R = rng(44), nap = new Float32Array(S * S), col = new Uint8ClampedArray(S * S * 3), h = new Float32Array(S * S), ro = new Float32Array(S * S).fill(0.95);
    for (let k = 0; k < 160000; k++) stroke(nap, R() < 0.5 ? 0 : 1, R() * S, R() * S, 4 + 12 * R(), 0.4, 0.2 + 0.8 * R(), R, 0.9);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, u = x / S, v = y / S, a = fbm(n, u, v, { freqX: 72, freqY: 72, octaves: 3, gain: 0.6 }), b = fbm(n2, u, v, { freqX: 200, freqY: 200, octaves: 2 }), big = fbm(n3, u, v, { freqX: 22, freqY: 22, octaves: 2 });
      const m = 0.96 + a * 0.20 + b * 0.10 + big * 0.05 + (nap[i] - 0.3) * 0.07;
      for (let c = 0; c < 3; c++) col[i * 3 + c] = base[c] * m; h[i] = 0.5 + a * 0.8 + b * 0.35 + nap[i] * 0.16;
    }
    save('felt', col, h, ro, 1.6);
  },
  // Montana Dusk laminate (3098, 3096): torn 1-4 mm flecks, charcoal / grey / tan / cream, clouds of warmer and cooler areas. One tile = 0.40 m
  counter() {
    const n = [51, 52, 53, 54, 55].map(makeNoise), dark = hex('#3d3c3b'), grey = hex('#6d6a66'), tan = hex('#96876f'), cream = hex('#c2b698'), rust = hex('#6f5a4c'), col = new Uint8ClampedArray(S * S * 3), h = new Float32Array(S * S), ro = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, u0 = x / S, v0 = y / S, q = (k, fr, o, g) => fbm(n[k], u0, v0, { freqX: fr, freqY: fr, octaves: o, gain: g });
      const cloud = q(4, 9, 3, 0.6), warm = q(3, 7, 3, 0.6), a = q(0, 86, 5, 0.86), b = q(1, 78, 5, 0.86), c2 = q(2, 104, 5, 0.86), g2 = q(3, 120, 4, 0.8);
      const d = st(-0.02, 0.17, a + cloud * 0.22), t = st(-0.01, 0.17, b + warm * 0.22 - a * 0.25), p = st(0.07, 0.24, c2 + b * 0.45), r = st(0.04, 0.24, g2 + warm * 0.3);
      for (let c = 0; c < 3; c++) { let w = lerp(grey[c], dark[c], d * 0.85); w = lerp(w, rust[c], r * 0.5); w = lerp(w, tan[c], t * 0.75); col[i * 3 + c] = lerp(w, cream[c], p * 0.62) * (1 + g2 * 0.12); }
      h[i] = 0.5 + a * 0.18 + c2 * 0.12; ro[i] = 0.44 + b * 0.07;
    }
    save('counter', col, h, ro, 0.5);
  },
  // wood-look tile vinyl on the raised floor (3105, 3104, 3106): rows of three widths, each tile one even grey of its own with soft
  // streaks along it and a hint of saw marks, thin pale joints. Rows and joints of the first 0.62 m are the ones on the step in 3104/3105.
  // One tile = 1.24 m; u runs along the rows
  plank() {
    const TILE = 1.24, px = S / TILE, n = [62, 63, 64, 65].map(makeNoise);
    //        width m, [joint positions 0…1], tone of each piece (0 dark … 1 light), warmth
    const rows = [[0.085, [0.347, 0.850], [0.36, 0.56]], [0.123, [0.60, 0.97], [0.46, 0.80]], [0.057, [0.191, 0.540], [0.10, 0.76]], [0.121, [0.378, 0.85], [0.42, 0.54]], [0.093, [0.198, 0.70], [0.60, 0.40]], [0.044, [0.056, 0.514], [0.26, 0.46]], [0.089, [0.056, 0.514], [0.86, 0.40]],
      [0.128, [0.33, 0.84], [0.52, 0.70]], [0.060, [0.05, 0.60], [0.28, 0.56]], [0.123, [0.47], [0.62]], [0.091, [0.22, 0.77], [0.38, 0.74]], [0.128, [0.12, 0.66], [0.56, 0.32]], [0.098, [0.36, 0.90], [0.46, 0.64]]];
    const sum = rows.reduce((t, r) => t + r[0], 0); let y0 = 0; for (const r of rows) { r.y = [y0, y0 + r[0] * TILE / sum]; y0 = r.y[1]; }
    const lightC = hex('#cbc6bc'), midC = hex('#a8a39a'), darkC = hex('#807b74'), line = hex('#e2ded5'), col = new Uint8ClampedArray(S * S * 3), h = new Float32Array(S * S), ro = new Float32Array(S * S);
    for (let y = 0; y < S; y++) { const m = y / px; let k = rows.findIndex((r) => m < r.y[1]); if (k < 0) k = rows.length - 1; const [, cuts, tones] = rows[k], [a, b] = rows[k].y, ed = Math.min(m - a, b - m) * px; for (let x = 0; x < S; x++) {
      const i = y * S + x, u = x / S, v = y / S, seg = cuts.length === 1 ? 0 : u >= cuts[0] && u < cuts[1] ? 0 : 1, de = Math.min(...cuts.map((c) => { const d = Math.abs(u - c); return Math.min(d, 1 - d); })) * S, jd = Math.min(ed, de), joint = clamp01(2.3 - jd), q = k * 2 + seg, o = (q * 0.381) % 1;
      const f = (j, fx, fy, oc, gn) => fbm(n[j], (u + o) % 1, v, { freqX: fx, freqY: fy, octaves: oc, gain: gn });
      const streak = f(q % 2, 3, 96, 4, 0.62), grain = f(2, 9, 300, 2, 0.6), band = f(1 - q % 2, 2, 22, 2, 0.5), saw = f(3, 150, 9, 2, 0.6) * (q % 3 === 0 ? 1 : 0.35), cloud = f(2, 4, 13, 3, 0.5);
      const t = clamp01(0.10 + tones[seg] * 0.80 + streak * 0.34 + grain * 0.20 + band * 0.16 + cloud * 0.10 + saw * 0.13);
      for (let c = 0; c < 3; c++) { const w = t < 0.5 ? lerp(darkC[c], midC[c], t * 2) : lerp(midC[c], lightC[c], t * 2 - 1); col[i * 3 + c] = lerp(w * (jd < 5 ? 0.90 + 0.02 * jd : 1), line[c], joint * 0.80); }
      h[i] = 0.6 + (streak + grain) * 0.09 - joint * 0.30; ro[i] = 0.50 + (0.5 - t) * 0.08 + joint * 0.1;
    } }
    save('plank', col, h, ro, 1.1);
  },
};
const which = process.argv.slice(2);
if (which.length === 1) gen[which[0]]();
else for (const k of which.length ? which : Object.keys(gen)) spawn(process.execPath, [new URL(import.meta.url).pathname, k], { stdio: 'inherit' });
