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
let SX = S, SY = S;                                                     // size of the surface being made (each one runs in its own process); wood is finer across the grain than along it
const st = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t, hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const wrap = (i, n = S) => ((i % n) + n) % n;

/** soft-edged stroke into a Float32 buffer: along x (dir 0) or y (dir 1), sub-pixel centre, max-blended */
function stroke(buf, dir, c0, start, len, w, a, R, wander = 0.05) {
  let c = c0; const fade = Math.min(len * 0.3, 14), nm = dir ? SY : SX, no = dir ? SX : SY;
  for (let t = 0; t < len; t++) {
    c += (R() - 0.5) * wander; const e = a * Math.min(1, (t + 1) / fade, (len - t) / fade);
    for (let q = Math.floor(c - w); q <= Math.ceil(c + w); q++) {
      const f = clamp01(w + 0.5 - Math.abs(q - c)) * e; if (f <= 0) continue;
      const m = wrap(Math.floor(start + t), nm), o = wrap(q, no), i = dir ? m * SX + o : o * SX + m; if (buf[i] < f) buf[i] = f;
    }
  }
}
const half = (h) => { const w = SX / 2, n = SY / 2, o = new Float32Array(w * n); for (let y = 0; y < n; y++) for (let x = 0; x < w; x++) { const i = 2 * y * SX + 2 * x; o[y * w + x] = (h[i] + h[i + 1] + h[i + SX] + h[i + SX + 1]) / 4; } return o; };
const toLin = Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4)), toByte = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);
/**
 * mean: average colour the surface has to have, linear light, so that a change of pattern never changes the brightness of the room.
 * small: the colours too are kept at half size. squash: how much longer than wide a pixel is (its slopes along the grain are that much gentler)
 */
function save(name, col, hgt, rough, strength, { small = false, mean = null, squash = 1, quality = 86, only = 'cnr' } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tex-')), w2 = SX / 2, h2 = SY / 2; fs.mkdirSync(OUT, { recursive: true });
  const avg = () => { const m = [0, 0, 0], n = SX * SY; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) m[c] += toLin[col[i * 3 + c]] / n; return m; };
  if (mean) for (let k = 0; k < 2; k++) { const lut = avg().map((v, c) => Uint8Array.from({ length: 256 }, (_, i) => Math.round(Math.min(255, toByte(toLin[i] * mean[c] / v))))); for (let i = 0; i < col.length; i++) col[i] = lut[i % 3][col[i]]; }
  const put = (f, data, w, h, ch) => { const b = Buffer.alloc(w * h * 3); for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) b[i * 3 + c] = data[i * ch + c]; fs.writeFileSync(path.join(tmp, f + '.ppm'), Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), b])); };
  const nm = heightToNormal(half(hgt), w2, h2, strength); if (squash !== 1) for (let i = 0; i < w2 * h2; i++) nm[i * 4] = 127.5 + (nm[i * 4] - 127.5) / squash;
  put('c', col, SX, SY, 3); put('n', nm, w2, h2, 4);
  const r = half(rough), rb = new Uint8ClampedArray(w2 * h2 * 3); for (let i = 0; i < w2 * h2; i++) rb.fill(clamp01(r[i]) * 255, i * 3, i * 3 + 3); put('r', rb, w2, h2, 3);
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
t,o,small,cq,only=sys.argv[1:6]
for k,q in (('c',int(cq)),('n',90),('r',80)):
  if k not in only: continue
  im=Image.open(t+'/'+k+'.ppm')
  if k=='c' and small=='1': im=im.resize((im.width//2,im.height//2),Image.BOX)
  im.save(o+'_'+k+'.webp',quality=q,method=6)
`, tmp, OUT + name, small ? '1' : '0', String(quality), only]); fs.rmSync(tmp, { recursive: true });
  console.log(name, 'mean linear', avg().map((v) => v.toFixed(4)).join(' '), [...only].map((k) => `${k} ${(fs.statSync(`${OUT}${name}_${k}.webp`).size / 1024) | 0}K`).join(' '));
}

// ---------------------------------------------------------------------------------------------------- oak
/**
 * Oak boards sawn from a simulated log. A year ring starts with a band of open pores and ends in smooth late wood; a board far from the heart shows
 * straight fine lines, one sawn near it shows nested flames. The pores are what one sees close by (3096): dark lines 0.25-0.4 mm wide, 3-25 mm long,
 * crowded in the early wood and nearly absent between; the wood itself is calm.
 * boards: [v0, v1, { z: distance of the cut from the heart, y: heart offset across the board, w: ring width, tone, warm, amp, rise, pores, ring }] in metres.
 * rise: how far the log tapers toward the cut over one tile. It opens the flames into long V's, but the ends of the tile no longer
 * meet, so parts must stay inside one tile along the grain (kit.js picks the offsets). pores, ring: how strongly pores and rings show on this board.
 */
function wood(name, [W, H], TU, TV, boards, { seed, light, mid, dark, poreDepth, ringDepth, relief, gloss, mean, strength = 1.1, flecks = 0 }) {
  SX = W; SY = H; const N = W * H, pv = H / TV, pu = W / TU, R = rng(seed), early = new Float32Array(N), pore = new Float32Array(N), pale = new Float32Array(N), n = [1, 2, 3, 4, 5].map((k) => makeNoise(seed + k));
  const rowB = new Int16Array(H); boards.forEach(([a, b], k) => { for (let y = Math.round(a * pv); y < Math.round(b * pv); y++) rowB[wrap(y, H)] = k; });
  for (let y = 0; y < H; y++) {
    const k = rowB[y], [v0, v1, b] = boards[k], yc = y / pv - (v0 + v1) / 2 - b.y, ph = k * 1.7;
    for (let x = 0; x < W; x++) {
      const u = x / W, v = y / H, T = 2 * Math.PI * u;
      const z = b.z + (b.rise || 0) * (u - 0.5) + b.amp * (Math.sin(T + ph) + 0.35 * Math.sin(2 * T + ph * 2.3));
      const yy = yc + 0.008 * Math.sin(T + ph * 3) + 0.004 * fbm(n[0], u, v, { freqX: 5, freqY: 6, octaves: 3 });
      let r = Math.sqrt(yy * yy + z * z) + 0.0024 * fbm(n[1], u, v, { freqX: 7, freqY: 26, octaves: 4 }) + (b.wob ?? 0.0009) * fbm(n[4], u, v, { freqX: Math.round(TU / 0.085), freqY: Math.round(TV / 0.030), octaves: 3 });      // ragged tips
      r += b.w * 0.9 * Math.sin(r / b.w * 0.41 + k) + b.w * 0.6 * Math.sin(r / b.w * 0.17 + 2 * k);                              // good and bad years
      const p = r / b.w, f = p - Math.floor(p), yr = Math.abs(Math.sin(Math.floor(p) * 12.9898 + k) * 43758.5453) % 1;
      const lw = (b.line ?? 0.44) * (0.75 + 0.5 * yr), rag = b.line ? 0.17 * fbm(n[2], u, v, { freqX: 24, freqY: 700, octaves: 2 }) : 0;                // width of the dark band as a part of the ring; torn along the grain
      early[y * W + x] = (f < 0.06 ? f / 0.06 : Math.max(0, 1 - Math.max(0, f + rag - 0.06) / lw) ** 1.1) * (0.55 + 0.45 * yr) * (b.line ? clamp01(1 + 1.5 * fbm(n[3], u, v, { freqX: 30, freqY: 260, octaves: 2 })) : 1);
    }
  }
  const mm = pu / 1000, across = pv / 1000;
  for (let i = 0, M = TU * TV * 1e6 * 0.46 | 0; i < M; i++) {                                                                     // tries per mm²
    const x = R() * W, y = R() * H, b = boards[rowB[y | 0]][2], e = early[(y | 0) * W + (x | 0)]; if (R() > (0.17 + 0.83 * e ** 1.4) * (b.pores ?? 1)) continue;
    stroke(pore, 0, y, x, Math.max(2.5, (1.5 + 30 * R() ** 2.6 * (0.4 + 0.6 * e)) * mm), (0.07 + 0.12 * R() ** 1.5 + 0.06 * e) * across, (0.22 + 0.78 * R() ** 1.4) * (0.6 + 0.4 * e), R, 0.06 * across);
  }
  if (flecks) for (let i = 0, M = TU * TV * 1e6 * flecks | 0; i < M; i++) stroke(pale, 0, R() * H, R() * W, (3 + 26 * R() ** 2) * mm, (0.07 + 0.10 * R()) * across, 0.25 + 0.75 * R(), R, 0.05 * across);      // pores filled by the varnish, paler than the wood (3096)
  const col = new Uint8ClampedArray(N * 3), h = new Float32Array(N), ro = new Float32Array(N);
  for (let y = 0; y < H; y++) { const [v0, , b] = boards[rowB[y]], rd = ringDepth * (b.ring ?? 1); for (let x = 0; x < W; x++) {
    const i = y * W + x, u = x / W, v = y / H, e = early[i], p = pore[i];
    if (b.end) {                                                                                                                 // the sawn end of a board: about as light as the wood beside it but greyer, with the year rings as faint arcs (3109, 3122; in 3096 in the shade)
      const X = (x / pu + 0.05) % 0.10 - 0.05, Y = y / pv - v0 + 0.055, q = (Math.hypot(X, Y) + 0.0012 * fbm(n[1], u, v, { freqX: 40, freqY: 30, octaves: 2 })) / 0.0042, a = Math.abs(q % 1 - 0.5) * 2, m = 0.84 + 0.10 * a + 0.06 * fbm(n[2], u, v, { freqX: 250, freqY: 1024, octaves: 1 });
      mid.forEach((q0, c) => { col[i * 3 + c] = q0 * m * (1 + 0.05 * (c - 1)); }); h[i] = 0.8; ro[i] = 0.46; continue;
    }
    const fine = fbm(n[2], u, v, { freqX: 9, freqY: 1024, octaves: 2 }), streak = fbm(n[3], u, v, { freqX: 3, freqY: 180, octaves: 3 }), cloud = fbm(n[0], u, v, { freqX: 3, freqY: 9, octaves: 2 });
    const t = clamp01(0.64 + b.tone + fine * 0.16 + streak * 0.20 + cloud * 0.10 + pale[i] * 0.42 - e * rd), k = Math.min(1, p * poreDepth);
    for (let c = 0; c < 3; c++) col[i * 3 + c] = lerp(t < 0.5 ? lerp(dark[c], mid[c], t * 2) : lerp(mid[c], light[c], t * 2 - 1), dark[c] * 0.62, k) * (1 + b.warm * 0.035 * (1 - c));
    h[i] = 0.8 - p * relief - e * 0.02; ro[i] = gloss - p * 0.08 + e * 0.05 - fine * 0.03;                                      // the varnish pools in the pores
  } }
  save(name, col, h, ro, strength, { mean, squash: pv / pu });
}
const gen = {
  // cabinet doors, drawer fronts, frames (3085, 3096, 3103): 7 narrow boards for stiles, rails and trim, a strip of end grain (kit.js cutBoard), then 2 wide panels of veneer: broad calm flames, few pores
  oak() {
    const flat = (k, z, w, y, tone, warm, amp) => [k * 0.075, k * 0.075 + 0.075, { z, w, y, tone, warm, amp }];
    wood('oak', [1024, 4096], 1.2, 1.2, [
      flat(0, 0.050, 0.0032, 0.11, 0.05, 0.6, 0.004), flat(1, 0.060, 0.0040, -0.14, -0.07, 0.1, 0.006), flat(2, 0.045, 0.0030, 0.13, 0.10, 0.8, 0.004), flat(3, 0.050, 0.0045, -0.09, -0.01, 0.3, 0.007),
      flat(4, 0.055, 0.0036, 0.15, -0.10, 0.0, 0.004), flat(5, 0.050, 0.0048, 0.08, 0.06, 0.9, 0.008), flat(6, 0.060, 0.0033, -0.12, 0.07, 0.3, 0.004), [0.525, 0.6, { z: 0.052, w: 0.0042, y: 0.10, tone: 0, warm: 0, amp: 0.006, pores: 0, end: true }],
      [0.6, 0.9, { z: 0.066, w: 0.0060, y: 0.030, tone: -0.06, warm: 0.45, amp: 0.004, rise: 0.075, wob: 0.0034, line: 0.36 }], [0.9, 1.2, { z: 0.070, w: 0.0054, y: -0.045, tone: -0.10, warm: 0.25, amp: 0.005, rise: -0.070, wob: 0.0034, line: 0.36 }],
    ], { seed: 101, light: hex('#c6ab8c'), mid: hex('#907a63'), dark: hex('#443a33'), poreDepth: 1.0, ringDepth: 0.27, relief: 0.30, gloss: 0.50, flecks: 0.17, mean: [0.1231, 0.0897, 0.0613] });      // a fifth of what the wallpaper throws back (5576, 3067, 3085, 6178)
  },
  // oak veneer, stained charcoal: every fixed panel, face frame and the wall at the dinette (3110, 3122, 3096, 3103). Broad arches 10-20 cm wide of dark wavy
  // lines with calm fields between them, straight lines only toward the sides of a leaf; satin, so it goes pale grey in raking light
  ply() {
    const b = (v0, v1, z, w, y, tone, rise) => [v0, v1, { z, w, y, tone, warm: 0.1, amp: 0.009, rise, wob: 0.0034, line: 0.30 }];
    wood('ply', [1536, 3072], 2.4, 1.2, [b(0, 0.16, 0.062, 0.0082, 0.012, 0.03, 0.105), b(0.16, 0.33, 0.070, 0.0096, -0.020, -0.02, 0.120), b(0.33, 0.47, 0.055, 0.0076, 0.030, 0.01, 0.090), b(0.47, 0.64, 0.066, 0.0090, -0.010, -0.01, 0.115), b(0.64, 0.80, 0.060, 0.0080, 0.022, 0.03, 0.100), b(0.80, 0.97, 0.072, 0.0098, -0.028, 0, 0.125), b(0.97, 1.2, 0.068, 0.0086, 0.015, -0.03, 0.110)],
      { seed: 211, light: hex('#5a5652'), mid: hex('#4d4945'), dark: hex('#2b2726'), poreDepth: 0.55, ringDepth: 0.30, relief: 0.22, gloss: 0.46, mean: [0.1060, 0.1000, 0.0905], strength: 0.7 });
  },
  // the fixed panels of the kitchen's base (3096, 6178, 2338, 3123): the same veneer, but stained almost black and plain: a faint, dead straight grain, no flames. Colour only. One tile = 1.2 × 0.6 m
  charcoal() {
    SX = SY = 1024; const N = SX * SY, R = rng(271), n = [272, 273, 274].map(makeNoise), line = new Float32Array(N), col = new Uint8ClampedArray(N * 3), flat = new Float32Array(N).fill(0.5), c0 = hex('#3b3a39');
    for (let k = 0; k < 9000; k++) stroke(line, 0, R() * SY, R() * SX, (6 + 60 * R() ** 2) * SX / 1200, 0.25 + 0.7 * R(), 0.15 + 0.6 * R() ** 1.6, R, 0.02);
    for (let y = 0; y < SY; y++) for (let x = 0; x < SX; x++) { const i = y * SX + x, u = x / SX, v = y / SY, l = 1 + 0.16 * fbm(n[0], u, v, { freqX: 2, freqY: 40, octaves: 3 }) + 0.20 * fbm(n[1], u, v, { freqX: 5, freqY: 300, octaves: 2 }) - 0.30 * line[i]; for (let c = 0; c < 3; c++) col[i * 3 + c] = c0[c] * l; }
    save('charcoal', col, flat, flat, 1, { mean: [0.0405, 0.0390, 0.0380], quality: 82, only: 'c' });
  },
  // linen-look vinyl on the walls (3066, 3065, 3096): plain weave of 0.78 mm threads. In some places the upright threads lie on top, in others the
  // level ones, in between they alternate like a chessboard; every thread changes its tone along its length, and dark grey-brown ones run 5-60 mm.
  // Contrast by size of detail as in 3066 and 3065 (box means over 0.25 / 0.5 / 1 / 2 / 4 / 8 mm: 0.36 0.31 0.23 0.15 0.09 0.05), no blotches. One tile = 0.40 m
  linen() {
    const R = rng(31), P = 4, N = S / P, mm = S / 400, buf = () => [new Float32Array(S * S), new Float32Array(S * S)], dark = buf(), pale = buf(), n = [32, 33, 34, 35, 36, 37].map(makeNoise);      // [level threads, upright threads]
    for (let d = 0; d < 2; d++) {
      const lay = (b, count, len, w, a, wob = 0.03) => { for (let k = 0; k < count; k++) stroke(b[d], d, Math.floor(R() * N) * P + 1.5 + (R() - 0.5) * 0.8, R() * S, len() * mm, w(), a(), R, wob); };
      lay(dark, d ? 1500 : 1900, () => 7 + 46 * R() ** 1.8, () => 0.85 + 0.65 * R(), () => 0.38 + 0.44 * R());                 // the dark threads one sees from a metre away, about a millimetre thick
      lay(dark, 7000, () => 4 + 16 * R() ** 1.5, () => 0.8 + 0.7 * R(), () => 0.20 + 0.42 * R() ** 1.2);
      lay(dark, 26000, () => 1.5 + 6 * R(), () => 0.7 + 0.5 * R(), () => 0.14 + 0.36 * R());
      lay(pale, 8000, () => 6 + 30 * R() ** 1.7, () => 0.9 + 0.4 * R(), () => 0.12 + 0.56 * R());
    }
    const tone = [0, 1].map(() => Array.from({ length: N }, () => (R() - 0.5) * 0.12));                                          // no two threads alike
    const col = new Uint8ClampedArray(S * S * 3), h = new Float32Array(S * S), ro = new Float32Array(S * S), L = new Float32Array(S * S), round = (t) => 1 - 0.74 * Math.abs(2 * t - 1) ** 2.0; let mean = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, u = x / S, v = y / S, wx = 1.7 * fbm(n[4], u, v, { freqX: 34, freqY: 21, octaves: 2 }) + 2.2 * fbm(n[2], u, v, { freqX: 171, freqY: 6, octaves: 1 }), wy = 1.7 * fbm(n[5], u, v, { freqX: 21, freqY: 34, octaves: 2 }) + 2.2 * fbm(n[3], u, v, { freqX: 6, freqY: 171, octaves: 1 });      // threads are not drawn with a ruler, and some are half as thick again as others
      const X = x + 0.5 + wx + S, Y = y + 0.5 + wy + S, cx = Math.floor(X / P) % N, cy = Math.floor(Y / P) % N, top = (cx + cy) & 1 ? 1 : -1, ax = round(X / P % 1), ay = round(Y / P % 1), j = wrap(Y | 0) * S + wrap(X | 0);
      const lean = 0.14 + 2.6 * fbm(n[0], u, v, { freqX: 96, freqY: 17, octaves: 2 }) - 2.6 * fbm(n[1], u, v, { freqX: 17, freqY: 96, octaves: 2 });      // which way the threads on top run here
      const wv = st(-0.95, 0.95, top + lean), jx = fbm(n[2], u, v, { freqX: N / 2, freqY: 26, octaves: 2 }), jy = fbm(n[3], u, v, { freqX: 26, freqY: N / 2, octaves: 2 });
      const up = ax * (0.70 + 0.30 * ay) * (1 + 0.32 * pale[1][j] + tone[1][cx] + 0.6 * jx), lev = ay * (0.70 + 0.30 * ax) * (0.94 + 0.32 * pale[0][j] + tone[0][cy] + 0.6 * jy);
      const dk = 1 - (1 - dark[1][j] * (0.88 + 0.12 * wv)) * (1 - dark[0][j] * (1 - 0.12 * wv));
      const l = (wv * up + (1 - wv) * lev) * (1 - 0.86 * dk); L[i] = l; mean += l / (S * S);
      h[i] = 0.30 + 0.45 * (wv * ax * (0.8 + 0.2 * ay) + (1 - wv) * ay * (0.8 + 0.2 * ax)) + 0.10 * (pale[0][j] + pale[1][j]) - 0.18 * dk; ro[i] = 0.72 + dk * 0.1;
    }
    const M = 0.557;                                                    // mean light of the paper (202,197,187), as before
    for (let i = 0; i < S * S; i++) { const l = L[i] / mean, k = clamp01(1 - l) * 0.22; [1.052 + k, 1, 0.885 - k * 0.8].forEach((t, c) => { col[i * 3 + c] = 255 * Math.min(1, l * M * t) ** (1 / 2.2); }); }
    save('linen', col, h, ro, 1.0, { mean: [0.6056, 0.5723, 0.5159], quality: 80 });
  },
  // the knitted cloth on ceiling, soffits, nose and over the door (3067, 3088, 3092, 3093, 3121): little fat loops in offset rows, 5.7 mm apart along a row and 2.7 mm from
  // row to row, so even that one sees them in slanting lines both ways (3092 over the door, 3088 beside the lamp), with small dark gaps between them; a thin nap on top. One tile = 0.40 m
  felt() {
    const R = rng(44), C = 70, Q = 148, mm = S / 400, loop = new Float32Array(S * S), nap = new Float32Array(S * S), n = [41, 42, 43, 44, 45].map(makeNoise), base = hex('#c9beab');
    for (let k = 0; k < 260000; k++) stroke(nap, R() < 0.5 ? 0 : 1, R() * S, R() * S, 4 + 12 * R(), 0.6, 0.2 + 0.8 * R(), R, 1.6);
    for (let j = 0; j < Q; j++) for (let i = 0; i < C; i++) {
      const cx = (i + (j & 1) / 2 + 0.25) * S / C + (R() - 0.5) * 1.0 * mm, cy = (j + 0.5) * S / Q + (R() - 0.5) * 0.8 * mm, a = (j & 1 ? 1 : -1) * 0.5 + (R() - 0.5) * 1.1, ca = Math.cos(a), sa = Math.sin(a), la = (1.35 + 0.40 * R()) * mm, lb = (1.02 + 0.24 * R()) * mm, top = 0.72 + 0.58 * R(), r = Math.ceil(la * 2.2);
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const dx = x - cx, dy = y - cy, p = (dx * ca + dy * sa) / la, q = (-dx * sa + dy * ca) / lb; loop[wrap(y) * S + wrap(x)] += top * Math.exp(-p * p - q * q); }
    }
    const col = new Uint8ClampedArray(S * S * 3), h = new Float32Array(S * S), ro = new Float32Array(S * S).fill(0.95);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, X = wrap(Math.round(x + 6 * fbm(n[3], u, v, { freqX: 110, freqY: 110, octaves: 2 }))), Y = wrap(Math.round(y + 6 * fbm(n[4], u, v, { freqX: 110, freqY: 110, octaves: 2 }))), i = y * S + x;      // frayed outlines
      const f = fbm(n[0], u, v, { freqX: 260, freqY: 260, octaves: 2 }), g = fbm(n[1], u, v, { freqX: 80, freqY: 80, octaves: 3 }), l = 1 - Math.exp(-1.9 * loop[Y * S + X]), t = l + g * 0.12 + f * 0.13 + (nap[i] - 0.3) * 0.10;
      const m = 0.96 * (0.73 + 0.32 * t); for (let c = 0; c < 3; c++) col[i * 3 + c] = Math.min(255, base[c] * m); h[i] = 0.60 * t;
    }
    save('felt', col, h, ro, 1.8, { small: true, mean: [0.5194, 0.4578, 0.3642] });
  },
  // Montana Dusk laminate (3096, 3097, 2817, 3098): brown-black, warm grey, taupe, tan and cream in torn little flakes of 1 to 2 mm with sharp edges, lying every which way, gathered into darker and lighter
  // clouds of 5 to 15 mm; short bristles over them. No blue, no big patches. Contrast 32 to 33 of 255 within 10 cm, like the patch beside the sink in 3097. One tile = 0.40 m
  counter() {
    SX = SY = 1536; const N = SX * SY, mm = SX / 400, R = rng(56), n = [51, 52, 53, 54, 55].map(makeNoise), pal = ['#221f1e', '#3a3532', '#5e5853', '#857c73', '#ada190', '#d2c6b1'].map(hex), buf = new Float32Array(N * 3), lum = new Float32Array(N);
    const cloud = (u, v) => fbm(n[1], u, v, { freqX: 42, freqY: 58, octaves: 3, gain: 0.7 }), tone = (t, out, i) => { const q = clamp01(t) * 4.999, j = q | 0, e = clamp01((q - j - 0.30) / 0.40), f = e * e * (3 - 2 * e); for (let c = 0; c < 3; c++) out[i * 3 + c] = lerp(pal[j][c], pal[j + 1][c], f); };      // from one colour to the next in a narrow band: flakes, not fog
    for (let y = 0; y < SY; y++) for (let x = 0; x < SX; x++) {
      const i = y * SX + x, u = x / SX, v = y / SY, wx = u + 0.0022 * fbm(n[2], u, v, { freqX: 190, freqY: 190, octaves: 2 }), wy = v + 0.0022 * fbm(n[3], u, v, { freqX: 190, freqY: 190, octaves: 2 });
      const t = 0.47 + 1.02 * fbm(n[0], wx, wy, { freqX: 150, freqY: 185, octaves: 2, gain: 0.80 }) + 0.62 * cloud(u, v); tone(t, buf, i); lum[i] = clamp01(t);
    }
    for (let k = 0; k < 70000; k++) {
      const x0 = R() * SX, y0 = R() * SY, u = x0 / SX, v = y0 / SY, a = fbm(n[4], u, v, { freqX: 90, freqY: 90, octaves: 2 }) * 5 + (R() - 0.5) * 2, g = clamp01(0.47 + 0.6 * cloud(u, v) + (R() - 0.5) * 1.0), j = Math.min(5, g * 6 | 0), p = pal[j], dx = Math.cos(a), dy = Math.sin(a), len = (0.8 + 1.0 * R()) * mm, w = (0.24 + 0.22 * R()) * mm, al = 0.45 + 0.45 * R();
      for (let y = Math.floor(y0 - len / 2 - w); y <= y0 + len / 2 + w; y++) for (let x = Math.floor(x0 - len / 2 - w); x <= x0 + len / 2 + w; x++) {
        const X = x - x0, Y = y - y0, l = Math.abs(X * dx + Y * dy) / (len / 2), q = Math.abs(-X * dy + Y * dx); if (l > 1) continue; const f = clamp01(w * (1 - 0.7 * l) + 0.5 - q) * al; if (f <= 0) continue;
        const i = wrap(y, SY) * SX + wrap(x, SX); for (let c = 0; c < 3; c++) buf[i * 3 + c] = lerp(buf[i * 3 + c], p[c], f); lum[i] = lerp(lum[i], j / 5, f);
      }
    }
    const h = lum.map((v) => 0.5 + v * 0.05), ro = lum.map((v) => 0.43 + v * 0.03);
    save('counter', Uint8ClampedArray.from(buf), h, ro, 0.5, { mean: [0.1560, 0.1397, 0.1180], quality: 80 });
  },
  // wood-look tile vinyl on the raised floor (3105, 3104, 3106): rows of three widths, thin pale joints. Rows and joints of the first 0.62 m are the ones on the step in 3104/3105.
  // One tile = 1.24 m; u runs along the rows
  plank() {
    const TILE = 1.24, px = S / TILE, n = [62, 63, 64, 65].map(makeNoise);
    //        width m, [joint positions 0…1], tone of each piece (0 dark … 1 light), warmth
    const rows = [[0.085, [0.347, 0.850], [0.36, 0.56]], [0.123, [0.60, 0.97], [0.46, 0.80]], [0.057, [0.191, 0.540], [0.10, 0.76]], [0.121, [0.378, 0.85], [0.42, 0.54]], [0.093, [0.198, 0.70], [0.60, 0.40]], [0.044, [0.056, 0.514], [0.26, 0.46]], [0.089, [0.056, 0.514], [0.86, 0.40]],
      [0.128, [0.33, 0.84], [0.52, 0.70]], [0.060, [0.05, 0.60], [0.28, 0.56]], [0.123, [0.47], [0.62]], [0.091, [0.22, 0.77], [0.38, 0.74]], [0.128, [0.12, 0.66], [0.56, 0.32]], [0.098, [0.36, 0.90], [0.46, 0.64]]];
    const sum = rows.reduce((t, r) => t + r[0], 0); let y0 = 0; for (const r of rows) { r.y = [y0, y0 + r[0] * TILE / sum]; y0 = r.y[1]; }
    // every piece has a character of its own (3105, 3115, 3107): a white wash over grey-brown, thick in blotches along the middle and worn through toward the edges,
    // torn into short strokes by the marks of the saw across the grain; one in six is nearly plain dark grey, one in four nearly white
    const deep = hex('#837d76'), base = hex('#9b968e'), wash = hex('#cbc7bd'), line = hex('#e2ded5'), R = rng(66), col = new Uint8ClampedArray(S * S * 3), h = new Float32Array(S * S), ro = new Float32Array(S * S), K = rows.flatMap((r) => [0, 1].map((j) => ({ tone: r[2][Math.min(j, r[2].length - 1)], o: R(), saw: 0.25 + 0.75 * R(), blot: 0.6 + 0.6 * R(), side: (R() - 0.5) * 0.5 })));
    for (let y = 0; y < S; y++) { const m = y / px; let k = rows.findIndex((r) => m < r.y[1]); if (k < 0) k = rows.length - 1; const [, cuts] = rows[k], [a, b] = rows[k].y, ed = Math.min(m - a, b - m) * px; for (let x = 0; x < S; x++) {
      const i = y * S + x, u = x / S, v = y / S, seg = cuts.length === 1 ? 0 : u >= cuts[0] && u < cuts[1] ? 0 : 1, de = Math.min(...cuts.map((c) => { const d = Math.abs(u - c); return Math.min(d, 1 - d); })) * S, jd = Math.min(ed, de), joint = clamp01(2.3 - jd), P = K[k * 2 + seg], w = b - a;
      const f = (j, fx, fy, oc, gn) => fbm(n[j], (u + P.o) % 1, v, { freqX: fx, freqY: fy, octaves: oc, gain: gn });
      const across = Math.abs((m - a) / w - 0.5 - P.side * 0.4) * 2, mid = 1 - across ** 2, blot = f(0, 11, 26, 4, 0.55), speck = f(1, 260, 300, 3, 0.8), streak = f(2, 4, 90, 3, 0.6), grain = f(3, 26, 400, 2, 0.6);
      const saws = f(2, 420, 17, 2, 0.5) * st(-0.10, 0.22, f(1, 9, 15, 2, 0.5) + 0.05) * P.saw, plain = st(0.36, 0.22, P.tone);
      const lay = (P.tone - 0.50) * 1.25 + (mid - 0.55) * 0.55 + blot * 1.5 * P.blot + speck * 0.55 + saws * 1.35 + streak * 0.34;
      const c1 = st(-0.42, 0.72, lay) * (1 - 0.80 * plain), dk = clamp01(st(0.05, -0.55, lay) * 0.55 + plain * 0.45 + grain * 0.18);
      for (let c = 0; c < 3; c++) col[i * 3 + c] = lerp(lerp(lerp(base[c], deep[c], dk), wash[c], c1) * (1 + grain * 0.07) * (jd < 5 ? 0.90 + 0.02 * jd : 1), line[c], joint * 0.80);
      h[i] = 0.6 + streak * 0.05 + grain * 0.05 + saws * 0.10 + c1 * 0.04 - joint * 0.30; ro[i] = 0.50 + (1 - c1) * 0.05 + joint * 0.1;
    } }
    save('plank', col, h, ro, 1.1, { mean: [0.3300, 0.3040, 0.2640], quality: 82 });      // darker and a trace warmer than the wallpaper beside it, which it outshone by a quarter (in the photos it throws back 0.73 to 1.02 of the paper's light: 3103, 3104, 3115)
  },
};
const which = process.argv.slice(2);
if (which.length === 1) gen[which[0]]();
else for (const k of which.length ? which : Object.keys(gen)) spawn(process.execPath, [new URL(import.meta.url).pathname, k], { stdio: 'inherit' });
