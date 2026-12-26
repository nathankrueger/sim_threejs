// Pictures that are nothing but sums, by name, so that another core can paint them (far.js) while the page builds the rig. Pure numbers in, pixels out: nothing here may touch
// the page or three.js. textures.js, the truck and the camper say what each one is for and how large it lies on the part.
import { makeNoise, fbm, hexToRgb, rng, pixels } from './noise.js';
import { bakePizza } from '../camper/interior/kitchen/pizza-bake.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (x, y, t) => (1 - t) * x + t * y;      // three's

/** where the door mat's fingers stand, C to a side: x, y = middle (0 to 1 in its own cell), a = lean, t = shade, h = height, l, w = half length and width. The mat's edge is cut round the same ones (soft.js). */
export function chenilleCells(C) { const R = rng(73), tones = ['#767574', '#6e6d6c', '#7d7c7b', '#727170'].map(hexToRgb); return Array.from({ length: C * C }, () => ({ x: 0.5 + (R() - 0.5) * 0.46, y: 0.5 + (R() - 0.5) * 0.44, a: (R() - 0.5) * 0.9, t: tones[R() * 4 | 0], h: 0.80 + 0.20 * R(), l: 0.82 + 0.24 * R(), w: 0.62 + 0.11 * R() })); }

/**
 * Course of the wide grooves across half a tyre, in pitches (4.2 cm), a from the middle in tyre widths: over the middle rib level, over the outer one leaning ever less, past the edge of the tread (0.44) a little on
 * in the same direction (0232, laid out flat). The picture of the tread and the real blocks on its shoulders (truck/wheels.js) both follow it. Bent back there, the rows had looked like scales.
 */
export function treadLine(a) { const G = 0.175, E = 0.44; return a < G ? -0.30 - 0.065 * (1 - a / G) : a < E ? -0.30 * (1 - (a - G) / (E - G)) ** 1.7 : 0.22 * ((a - E) / 0.0635) ** 1.3; }

export const RECIPES = {
  /** the awnings' cloth, both sides of the picture in metres (camper/exterior/awning-cloth.js); `long`: metres of the longer side */
  awningCloth(long) {
    const W = 1024, H = 2048, px8 = new Uint8ClampedArray(W * H * 4), T = [146, 138, 129], C = [214, 207, 196], D = [116, 110, 103], T2 = [136, 129, 120], M = [156, 148, 138], L = [190, 183, 173];
    const bands = [[0.36, T], [0.43, C], [0.505, D], [0.585, C], [0.69, D], [0.745, C], [0.945, T2], [1.165, M], [1.465, L], [1.80, M], [1.87, D], [1.955, C], [2.06, L], [9, C]];
    const wave = Float32Array.from({ length: W }, (_, x) => { const a = x / W * Math.PI * 2; return 0.0036 * Math.sin(a * 10) + 0.0009 * Math.sin(a * 7 + 1) + 0.0006 * Math.sin(a * 20 + 2); }), px = long / H;
    let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, slub = Float32Array.from({ length: W }, () => (rnd() - 0.5) * 0.05);
    for (let y = 0; y < H; y++) { const pick = 1 + (y % 2 ? 0.035 : -0.035) + (rnd() - 0.5) * 0.05; for (let x = 0; x < W; x++) {
      const d = (H - y - 0.5) * px + wave[x]; let k = 0; while (d > bands[k][0]) k++; const e = k ? Math.min(1, (d - bands[k - 1][0]) / px) : 1, a = bands[k][1], b = k ? bands[k - 1][1] : a, w = pick * (1 + slub[x] + (x % 2 ? 0.025 : -0.025)), q = (y * W + x) * 4;
      for (let m = 0; m < 3; m++) px8[q + m] = (a[m] * e + b[m] * (1 - e)) * w; px8[q + 3] = 255; } }
    return px8;
  },
  /** the tail lens: colour, surface slopes and what shines when it is on (camper/exterior/lights.js) */
  tailLens() {
    const W = 480, H = 332, SX = 0.150, SY = 0.104, col = new Uint8Array(W * H * 4), nor = new Uint8Array(W * H * 4), glow = new Uint8Array(W * H * 4), ss = (x, a, b) => { if (x <= a) return 0; if (x >= b) return 1; x = (x - a) / (b - a); return x * x * (3 - 2 * x); }, near = (x) => Math.max(-1.5, Math.min(1.5, Math.round(x / 0.0188 - 0.5) + 0.5)) * 0.0188;
    const inner = (x, y) => Math.hypot(x / 0.0545, y / 0.0330), opt = (x, y) => Math.hypot(x - near(x), y) / 0.0098, high = (x, y) => { const o = opt(x, y); if (o < 1) return 0.00042 * Math.cos(o * 0.0098 / 0.0027 * Math.PI * 2) + 0.0006 * (1 - o * o); return inner(x, y) < 1 ? 0.00006 * (Math.cos(x / 0.0012 * Math.PI * 2) + Math.cos(y / 0.0012 * Math.PI * 2)) : 0; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = ((i + 0.5) / W - 0.5) * SX, y = ((j + 0.5) / H - 0.5) * SY, o = opt(x, y), n = inner(x, y), q = (j * W + i) * 4, e = 0.0002, a = 1 - ss(o, 0.93, 1.0), b = 1 - ss(n, 0.985, 1.0);
      const ringed = 0.5 + 0.5 * Math.cos(o * 0.0098 / 0.0027 * Math.PI * 2 + 0.6), R = [101 - 10 * b, 9 - 4 * b, 13 - 4 * b], O = [138 + 44 * ringed, 104 + 50 * ringed, 104 + 48 * ringed], c = R.map((v, k) => v * (1 - a) + O[k] * a); col.set([...c, 255], q);
      const sx = (high(x + e, y) - high(x - e, y)) / (2 * e), sy = (high(x, y + e) - high(x, y - e)) / (2 * e), l = 1 / Math.hypot(sx, sy, 1); nor.set([127.5 - 127.5 * sx * l, 127.5 - 127.5 * sy * l, 127.5 + 127.5 * l, 255], q);
      const halo = Math.exp(-(Math.hypot(x / 0.062, y / 0.040) ** 2)); glow.set([Math.min(255, 150 + 90 * halo + 255 * a), 5 + 9 * halo + 74 * a * (1 - 0.5 * o), 5 + 6 * halo + 58 * a * (1 - 0.6 * o), 255], q); }
    return { col, nor, glow };
  },
  /** pebble grain; `long`: letters in its name, the seed; `fine`: upholstery vinyl */
  leatherette(long, hex, fine) {
    const n = makeNoise(51 + long), n2 = makeNoise(57);
    const base = hexToRgb(hex);
    if (fine) return pixels(512, 512, (u, v) => {
      const peb = Math.min(1, Math.abs(fbm(n, u, v, { freqX: 44, freqY: 44, octaves: 2 })) * 3.4), t = 0.965 + peb * 0.05;
      return [base[0] * t, base[1] * t, base[2] * t, peb * 0.045, 0.5];                              // height in mm
    }, { normalStrength: 512 / 160, roughness: false });
    return pixels(512, 512, (u, v) => {
      const cell = Math.abs(fbm(n, u, v, { freqX: 96, freqY: 96, octaves: 2 }));
      const broad = fbm(n2, u, v, { freqX: 4, freqY: 4, octaves: 3 });
      const hgt = 1 - Math.min(1, cell * 3.2), t = 0.97 + broad * 0.04 + hgt * 0.025;
      return [base[0] * t, base[1] * t, base[2] * t, hgt, 0.62 - hgt * 0.1];
    }, { normalStrength: 0.9 });
  },
  /** Baltic birch, the drawers' boxes and the raw boards: pale yellow, a soft cloudy figure along the grain (u), fine fibres, here and there a short dark pore (3108, 2818, 3115) */
  birch() {
    const a = makeNoise(311), b = makeNoise(312), c = makeNoise(313);
    return pixels(512, 512, (u, v) => {
      const cloud = fbm(a, u, v, { freqX: 2, freqY: 5, octaves: 3 }), fibre = fbm(b, u, v, { freqX: 5, freqY: 88, octaves: 2 }), pore = Math.max(0, fbm(c, u, v, { freqX: 26, freqY: 170, octaves: 1 }) - 0.42) * 2.2, t = 1 + cloud * 0.085 + fibre * 0.040 - pore * 0.16;
      return [218 * t, 196 * t * (1 + cloud * 0.012), 147 * t * (1 + cloud * 0.045), 0, 0.7];
    }, { roughness: false });
  },
  /** its sawn edge, 12 mm across (v), nine sheets: every other one shows its end and is darker, the glue between them is a brown line (2818) */
  birchPly() {
    const a = makeNoise(317), b = makeNoise(318);
    return pixels(256, 128, (u, v) => {
      const q = v * 9, k = Math.floor(q), f = q - k, d = Math.min(f, 1 - f), end = k % 2, w = fbm(a, u, v, { freqX: 3, freqY: 9, octaves: 2 }), s = fbm(b, u, v, { freqX: end ? 60 : 10, freqY: 40, octaves: 2 }), t = 1 + w * 0.05 + s * (end ? 0.10 : 0.04), glue = k && k < 9 && d < 0.16 && (f < 0.5 ? k : k < 8) ? 1 - d / 0.16 : 0;
      const C = end ? [192, 160, 110] : [221, 200, 153]; return [0, 1, 2].map((m) => (C[m] * t) * (1 - glue * 0.6) + [122, 88, 54][m] * glue * 0.6).concat(0, 0.75);
    }, { roughness: false });
  },
  /** cut pile: every twisted tuft its own little dome. Light grey-beige with thin dark gaps, its tones close together: contrast by size of detail 0.27 at 1 mm, 0.17 at 5 mm (0.23 and 0.15 in the bright 3098 and 3104, twice that in the dark 3092 and 3094) */
  carpet() {
    const S = 1024, C = 132, R = rng(72), n = makeNoise(71), px = S / C;
    const tones = ['#c3b8ab', '#b5a99b', '#9b9084', '#7b7064', '#bbb0a3'].map(hexToRgb);
    const cell = Array.from({ length: C * C }, () => { const a = R() * Math.PI; return { x: 0.15 + 0.7 * R(), y: 0.15 + 0.7 * R(), c: Math.cos(a), s: Math.sin(a), k: 0.42 + 0.35 * R(), t: tones[Math.floor(R() * tones.length)], h: 0.72 + 0.28 * R() }; });
    return pixels(S, S, (u, v, x, y) => {
      const fx = x / px, fy = y / px, ix = Math.floor(fx), iy = Math.floor(fy), t = [0, 0, 0]; let best = 9, at = null, w = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const q = cell[((ix + i + C) % C) + C * ((iy + j + C) % C)], dx = fx - ix - i - q.x, dy = fy - iy - j - q.y, a = (dx * q.c + dy * q.s) * q.k, b = -dx * q.s + dy * q.c, d = a * a + b * b, g = Math.exp(-5 * d);
        if (d < best) { best = d; at = q; } w += g; for (let c = 0; c < 3; c++) t[c] += g * q.t[c];      // neighbouring tufts run into each other: no hard edge between two tones
      }
      const dome = Math.max(0, 1 - best * 1.9) * at.h, yarn = 0.05 * fbm(n, u, v, { freqX: 160, freqY: 160, octaves: 1 }), k = (0.520 + 0.505 * Math.sqrt(dome) + yarn) / w;
      return [t[0] * k, t[1] * k, t[2] * k, dome + yarn, 1];
    }, { normalStrength: 1.5, roughness: false });
  },
  /** the door mat's fingers, C to a side */
  chenille(C) {
    const S = 512, n = makeNoise(74), px = S / C, cell = chenilleCells(C);
    return pixels(S, S, (u, v, x, y) => {
      const fx = (x + 0.5) / px, fy = (y + 0.5) / px, ix = Math.floor(fx), iy = Math.floor(fy); let top = 0, at = cell[0];
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const q = cell[((ix + i + C) % C) + C * ((iy + j + C) % C)], dx = fx - ix - i - q.x, dy = fy - iy - j - q.y, a = (dx + dy * q.a) / q.l, b = (dy - dx * q.a) / q.w, d = a * a + b * b;
        const h = d < 1 ? Math.sqrt(1 - d) * q.h - a * 0.16 : 0; if (h > top) { top = h; at = q; }                       // a finger lies on the next one
      }
      const nap = 0.06 * fbm(n, u, v, { freqX: 150, freqY: 150, octaves: 2 }), k = 0.50 + 0.52 * Math.min(1, Math.max(0, top)) ** 0.75 + nap;
      return [at.t[0] * k, at.t[1] * k, at.t[2] * k, top + nap * 0.5, 1];
    }, { normalStrength: 3.0, roughness: false });
  },
  /** brushed stainless: streaks along U */
  brushedSteel() {
    const R = rng(81);
    const rows = Array.from({ length: 512 }, () => R());
    return pixels(512, 512, (u, v, x, y) => {
      const s = rows[y] * 0.6 + R() * 0.4;
      const c = 205 + s * 30;
      return [c, c, c + 4, s, 0.28 + s * 0.16];
    }, { normalStrength: 0.4 });
  },
  /**
   * the backsplash: metal tiles one inch high, one or two wide, matt black, taupe and brushed aluminium, edge to edge. One repeat is 9 by 6 tiles; the order was read off
   * 5576 course by course: the third and fourth course are the first two moved three tiles toward the wall, the fifth and sixth three more
   */
  mosaic() {
    const P = 96, W = 9 * P, H = 6 * P, R = rng(91), n = makeNoise(92), A = ['TBBATTBAA', 'BBTAABTTA'], kind = (row, k) => A[row % 2][(k + 3 * (row >> 1)) % 9];                 // k counts from the aisle's end
    const tile = Array.from({ length: 6 }, (_, row) => { const out = []; for (let k = 0; k < 9;) { const t = kind(row, k), l = k + 1 < 9 && kind(row, k + 1) === t ? 2 : 1, o = { t, a: 9 - k - l, b: 9 - k, c: 1 + (R() - 0.5) * 0.10, s: Array.from({ length: 3 }, () => ({ x: (R() - 0.5) * 7, y: (R() < 0.5 ? -1 : 1) * (1.2 + R() * 2.6), f: 26 + R() * 30, p: R() * 90 })), d: R() * 6.283 }; for (let i = 0; i < l; i++) out[8 - k - i] = o; k += l; } return out; });
    return pixels(W, H, (u, v, x, y) => {
      const c = x / P, r = y / P, row = Math.floor(r), q = tile[row][Math.floor(c)], ex = Math.min(x + 0.5 - q.a * P, q.b * P - x - 0.5), ey = Math.min(y + 0.5 - row * P, (row + 1) * P - y - 0.5), e = Math.min(ex, ey);
      if (e < 1) return [34, 34, 34, 0.55, 0.7];                                       // tight joints: a hairline, then the cut edge's faint glint
      const lip = e < 2 ? 1 : 0, base = q.t === 'B' ? [22, 22, 23] : q.t === 'T' ? [113, 110, 105] : [166, 166, 165]; let k = q.c, h = 0.8, ro = q.t === 'B' ? 0.55 : 0.42;
      if (q.t === 'A') { // swirls of a round brush: arcs about points outside the tile, brighter where they run square to the light
        let s = 0; for (const m of q.s) { const dx = c - (q.a + q.b) / 2 - m.x, dy = r - row - 0.5 - m.y, L = Math.hypot(dx, dy), g = fbm(n, (L * m.f + m.p) / 90 % 1, 0.37, { freqX: 90, freqY: 1, octaves: 2 }); s += g; }
        const m = q.s[0], th = Math.atan2(r - row - 0.5 - m.y, c - (q.a + q.b) / 2 - m.x); k *= 1 + 0.13 * s + 0.30 * Math.sin(th * 5 + q.d) ** 3; h += 0.03 * s; ro = 0.31 - 0.05 * s; }
      else if (q.t === 'T') k *= 1 + 0.03 * fbm(n, u, v, { freqX: 9, freqY: 60, octaves: 2 });
      const l = lip ? 1.25 : 1; return [base[0] * k * l + lip * 14, base[1] * k * l + lip * 14, base[2] * k * l + lip * 14, h, ro];
    }, { normalStrength: 0.8 });
  },
  /** cushion vinyl with its seam and stitches in the middle of the tile (interior/soft.js) */
  cushionSheet(base, thread) {
    const n = makeNoise(151), n2 = makeNoise(152), H = 512, W = 512, mm = 80 / W, ST = 19;        // mm per pixel; stitches per tile
    return pixels(W, H, (u, v) => {
      const d = (u < 0.5 ? u : 1 - u) * 80, near = Math.exp(-d / 6.5);                             // mm from the seam
      const peb = Math.min(1, Math.abs(fbm(n, u, v, { freqX: 44, freqY: 44, octaves: 2 })) * 3.4);
      const puck = fbm(n2, u, v, { freqX: 2, freqY: 13, octaves: 2 }) * near * 0.42 * (1 - Math.exp(-d / 1.2));
      const f = (v * ST) % 1, on = f > 0.12 && f < 0.88 && d < 0.34;
      const hole = Math.exp(-((d / 0.5) ** 2)) * (on ? 0 : 1);
      let h = peb * 0.080 + puck - 0.30 * Math.exp(-((d / 1.3) ** 2)) - hole * 0.10 + (on ? 0.16 * (1 - (d / 0.34) ** 2) : 0);
      const t = (0.965 + peb * 0.05) * (1 - 0.20 * Math.exp(-((d / 1.6) ** 2)));
      const c = on ? thread : base;
      return [c[0] * t, c[1] * t, c[2] * t, h, 0.5];
    }, { normalStrength: 1 / (2 * mm), roughness: false });
  },
  /** soft creases of bedding */
  clothCrumple() {
    const n = makeNoise(161), n2 = makeNoise(162), n3 = makeNoise(163);
    return pixels(256, 256, (u, v) => {                                // soft creases, 0.45 m per tile
      const wu = u + 0.02 * fbm(n3, u, v, { freqX: 5, freqY: 5, octaves: 2 }), r = 1 - Math.min(1, Math.abs(fbm(n, wu, v, { freqX: 6, freqY: 5, octaves: 2 })) * 2.2);
      const h = 0.9 * r * r * (3 - 2 * r) + 1.7 * fbm(n2, wu, v, { freqX: 9, freqY: 11, octaves: 3, gain: 0.42 });
      return [255, 255, 255, h, 0.9];
    }, { normalStrength: 1 / (2 * 450 / 256), roughness: false });
  },
  /**
   * The black shams' plush (3079, 3083, 3085): short streaks of pile across the panels, and the quilting seams as thin lines in a hollow with soft shoulders. `mm` = what the picture spans, two
   * panels. Across a seam 3085 shows a quarter less light within 2 mm of it, the shoulder 7 mm away an eighth lighter or darker, as it faces the lamp or not, and nothing beyond 13 mm.
   */
  shamPlush(mm) {
    const n = makeNoise(171), n2 = makeNoise(172), n3 = makeNoise(173), S = 512, px = mm / S;
    return pixels(S, S, (u, v) => {
      const f = (u * 2) % 1, d = Math.min(f, 1 - f) * mm / 2, w = v + 0.016 * fbm(n3, u, v, { freqX: 13, freqY: 9, octaves: 2 });              // mm from the seam; streaks are not ruled
      const pile = fbm(n, u, w, { freqX: 36, freqY: 88, octaves: 2 }), grain = fbm(n2, u, w, { freqX: 150, freqY: 190, octaves: 1 }), lie = fbm(n3, u, w, { freqX: 13, freqY: 17, octaves: 2 });
      const c = 214 * (1 - 0.03 * Math.exp(-((d / 1.8) ** 2)) - 0.08 * Math.exp(-((d / 6) ** 2))) * (1 + 0.14 * pile + 0.07 * grain + 0.08 * lie);
      return [c, c, c, 0.24 * pile + 0.07 * grain - 1.2 * Math.exp(-((d / 9) ** 2)) - 0.15 * Math.exp(-((d / 2) ** 2)), 1];                            // height in mm
    }, { normalStrength: 1 / (2 * px), roughness: false });
  },
  /** ticking of the duvet */
  duvetStripe() {
    const w = hexToRgb('#cac4ba'), g = hexToRgb('#4d4c50'), R = rng(77), weft = Array.from({ length: 512 }, () => R());
    return pixels(512, 512, (u, v, x, y) => {                                  // 60 mm tile: 8 stripes, yarn-dyed with white flecks
      const p = (u * 8) % 1, e = 0.035, a = clamp((p - 0.02) / e, 0, 1) * clamp((0.50 - p) / e, 0, 1), fl = ((x >> 1) + (y >> 1)) % 2 ? 0.08 : 0, t = 0.96 + 0.05 * weft[(y * 7 + (x >> 2) * 13) % 512];
      return [0, 1, 2].map((c) => lerp(w[c], lerp(g[c], w[c], fl + 0.10 * weft[(x * 5 + (y >> 2) * 31) % 512]), a) * t).concat([0, 0.9]);
    }, { roughness: false });
  },
  /** Lariat seats: pebble, and holes as in 7874 (truck/mats.js) */
  seatLeather(kind, W, H, P, k) {
    const base = kind === 'black' ? [43, 44, 46] : [172, 146, 117], n = makeNoise(151), perf = kind === 'perf', mask = perf ? new Float32Array(W * H) : null;
    if (perf) {
      const GAP = [[8, 11], [4, 7, 10], [0, 3, 6]], R = 0.00052 * k;
      for (let r = -40; r < 40; r++) for (let c = -40; c < 40; c++) {
        const r3 = ((r % 3) + 3) % 3, q = (((c - (r - r3)) % 12) + 12) % 12; if (GAP[r3].includes(q)) continue;
        const x = ((c + r) / Math.SQRT2) * P * k, y = ((c - r) / Math.SQRT2) * P * k; if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue;
        for (let j = Math.floor(y - R - 2); j <= y + R + 2; j++) for (let i = Math.floor(x - R - 2); i <= x + R + 2; i++) { const d = Math.hypot(i + 0.5 - x, j + 0.5 - y), m = Math.min(1, Math.max(0, (R + 0.9 - d) / 1.8)), a = ((j % H) + H) % H * W + (((i % W) + W) % W); if (m > mask[a]) mask[a] = m; }
      }
    }
    return pixels(W, H, (u, v, x, y) => {
      const peb = Math.min(1, Math.abs(fbm(n, u, v, { freqX: 40, freqY: 53, octaves: 2 })) * 3.2), h = mask ? mask[y * W + x] : 0, t = (0.975 + peb * 0.03) * (1 - 0.86 * h);
      return [base[0] * t, base[1] * t, base[2] * t, peb * 0.35 * (1 - h) - h * 0.55, kind === 'black' ? 0.50 + 0.06 * (1 - peb) : 0.60 + 0.05 * (1 - peb) + 0.3 * h];
    }, { normalStrength: W / 512 });
  },
  /**
   * Tread of a Michelin LTX A/T2 (truck/wheels.js), read off 0232, where the rear tyre was laid out flat through the photo's camera (1957 and 0230 agree): three main grooves, nearly straight; across all ribs wide
   * grooves in turn with narrow cuts, half a pitch apart, down to the end of the shoulder; in the outer ribs a fine cut lengthwise falls off from one wide groove to the next. One half is the other turned round
   * by 180 degrees. Ten pitches to the picture. y, a: from the middle, in tyre widths; f: place within a pitch, 0 in the wide groove; TURN: by how much the inner half is turned on (truck/wheels.js).
   */
  tread(TURN) {
    const G = 0.175, PITCH = 0.171, cl = (x) => Math.min(1, Math.max(0, x)), frac = (x) => x - Math.floor(x);
    const kink = (a) => (a > G ? 0.022 : 0.028) * Math.sin((a / G) * Math.PI * 2);                                                 // what the narrow cut has besides
    const dirt = makeNoise(245);
    return pixels(1024, 512, (u, v) => {
      const y = 0.5 - v, a = Math.abs(y), f = frac((y >= 0 ? u * 10 : TURN - u * 10) - treadLine(a)), dw = Math.min(f, 1 - f) * PITCH, mouth = Math.exp(-(((a - G) / 0.022) ** 2));
      const wide = cl((dw - (a > G ? 0.0070 : 0.0034) - 0.012 * mouth * (a > G ? 1 : 0.35)) / 0.0050), main = cl((Math.min(Math.abs(a - G - 0.003 * Math.sin(f * 6.2832)) - 0.0135, Math.abs(y - 0.0045 * (Math.abs(f * 2 - 1) * 2 - 1)) - 0.0100)) / 0.0055);
      const cut = (d, half, deep) => 1 - deep * (1 - cl((d - half) / 0.0024)), narrow = cut(Math.abs(f - 0.5 - kink(a)) * PITCH, 0.0032 + 0.0030 * cl((a - 0.36) / 0.08), 0.9);
      const off = 0.135 - 0.084 * Math.min(f, 0.5) - 0.066 * Math.max(0, f - 0.5), along = a > G + 0.02 ? cut(Math.abs(a - G - off), 0.0015, 0.7) : 1;
      const h = Math.min(wide, main, narrow, along), d = 0.5 + 0.5 * fbm(dirt, u, v, { freqX: 60, freqY: 12, octaves: 3 }), t = 12 + (50 + 24 * d) * h ** 1.4;      // the dust of the road lies on the blocks and wears off in patches (0232, 0230, 6070); clean rubber, as black as it was painted at first, hides the whole pattern
      return [t, t * (0.965 - 0.035 * d), t * (0.925 - 0.085 * d), h, 0.94];
    }, { normalStrength: 7, roughness: false });
  },
  /** brushed metal of the instrument panel (truck/dash-kit.js grain): row y has tone L[y], fading in and out along its way as E[y] says */
  hairlines(L, E, base, rough) {
    const N = L.length, col = new Uint8ClampedArray(N * N * 4), rgh = new Uint8ClampedArray(N * N * 4);
    for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) { const v = L[y] * (1 + E[y][1] * Math.sin(x / N * 6.283 + E[y][0])); for (let c = 0; c < 3; c++) col[o + c] = base[c] * (1 + v * 0.075); rgh[o] = rgh[o + 1] = rgh[o + 2] = 255 * (rough + v * 0.05); col[o + 3] = rgh[o + 3] = 255; }
    return { col, rgh };
  },
  /** moulded pebble of its pads (truck/dash-kit.js pebble): C × C grains P = [x, y, height] */
  pebble(S, C, P) {
    const px = S / C, d4 = new Uint8ClampedArray(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const fx = x / px, fy = y / px, ix = Math.floor(fx), iy = Math.floor(fy); let a = 9, b = 9, h = 1; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = P[((iy + j + C) % C) * C + ((ix + i + C) % C)], d = Math.hypot(ix + i + q[0] - fx, iy + j + q[1] - fy); if (d < a) { b = a; a = d; h = q[2]; } else if (d < b) b = d; } const v = 255 * h * Math.min(1, (b - a) * 2.2), o = (y * S + x) * 4; d4[o] = d4[o + 1] = d4[o + 2] = v; d4[o + 3] = 255; }
    return d4;
  },
  /** everything about the pizza that is not three.js */
  pizza: bakePizza,
};
