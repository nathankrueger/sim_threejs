// Procedural PBR texture sets generated on canvases at startup.
// Each generator fills per-pixel color (sRGB 0..255), height (0..1) and
// roughness (0..1); we derive normal maps from height. All sets tile.
import * as THREE from 'three';
import { makeNoise, fbm, heightToNormal, hexToRgb, mix, clamp01, rng } from './noise.js';

const cache = new Map();

function toCanvas(w, h, rgba) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
  return c;
}

function tex(canvas, { srgb = true, repeat = [1, 1] } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/**
 * Build a texture set. fn(u, v, x, y) returns [r,g,b, height, rough] (rgb 0..255).
 * Returns { map, normalMap, roughnessMap }.
 */
export function generateSet(name, w, h, fn, { normalStrength = 2, roughness = true } = {}) {
  if (cache.has(name)) return cache.get(name);
  const col = new Uint8ClampedArray(w * h * 4);
  const hgt = new Float32Array(w * h);
  const rgh = roughness ? new Uint8ClampedArray(w * h * 4) : null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = fn(x / w, y / h, x, y);
      const i = y * w + x, j = i * 4;
      col[j] = o[0]; col[j + 1] = o[1]; col[j + 2] = o[2]; col[j + 3] = 255;
      hgt[i] = o[3] ?? 0.5;
      if (rgh) { const r = clamp01(o[4] ?? 0.5) * 255; rgh[j] = r; rgh[j + 1] = r; rgh[j + 2] = r; rgh[j + 3] = 255; }
    }
  }
  const set = {
    map: tex(toCanvas(w, h, col)),
    normalMap: tex(toCanvas(w, h, heightToNormal(hgt, w, h, normalStrength)), { srgb: false }),
    roughnessMap: rgh ? tex(toCanvas(w, h, rgh), { srgb: false }) : null,
  };
  cache.set(name, set);
  return set;
}

// ---------------------------------------------------------------------------
// Greystokes oak (Northern Lite cabinet option) — grey-washed brown oak, open
// grain with cathedral figure + ray flecks + pores. Grain runs along U.
// ---------------------------------------------------------------------------
export function greystokesOak() {
  // Flat-sawn oak, grey-brown stain (3085, 3108). A board is a slice through tapered growth rings: straight,
  // dense grain at the edges and nested arches ("cathedrals") up the middle. Each ring starts with a band of
  // open pores: thousands of short dark dashes along the grain. Grain runs along u; tiles both ways.
  const S = 1024, n = makeNoise(11), n2 = makeNoise(12), n3 = makeNoise(13), R = rng(5);
  const light = hexToRgb('#948b80'), mid = hexToRgb('#7c7368'), dark = hexToRgb('#59524c');   // less chroma than the photo reads: the tone curve adds it back
  const early = new Float32Array(S * S), pores = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, dv = v - 0.5 + 0.05 * Math.sin(2 * Math.PI * u + 1), mid2 = Math.exp(-((dv / 0.2) ** 2));
    const wob = fbm(n, u, v, { freqX: 2, freqY: 5, octaves: 4 });
    const phase = 52 * Math.sqrt(dv * dv + 0.004) + (4.2 * Math.sin(2 * Math.PI * u) + 1.4 * Math.sin(4 * Math.PI * u + 2)) * mid2 + wob * 1.7;
    const f = phase - Math.floor(phase); early[y * S + x] = f < 0.12 ? f / 0.12 : Math.max(0, 1 - (f - 0.12) / 0.55) ** 1.6;   // sharp start, long fade
  }
  for (let k = 0; k < 60000; k++) {
    const x0 = (R() * S) | 0, y0 = (R() * S) | 0, e = early[y0 * S + x0]; if (R() > 0.22 + e * e * 0.8) continue;
    const len = 5 + ((R() ** 2) * 34 | 0), a = 0.35 + 0.65 * R();
    for (let t = 0; t < len; t++) { const m = y0 * S + ((x0 + t) & (S - 1)); pores[m] = Math.max(pores[m], a * Math.min(1, t / 3, (len - t) / 3)); }
  }
  return generateSet('greystokes', S, S, (u, v, x, y) => {
    const i = y * S + x, e = early[i], p = pores[i];
    const streak = fbm(n2, u, v, { freqX: 3, freqY: 170, octaves: 2 }), cloud = fbm(n3, u, v, { freqX: 2, freqY: 4, octaves: 3 });
    const t = clamp01(0.60 - e * 0.24 + streak * 0.26 + cloud * 0.24), k = p * 0.46;
    const c = (q) => { const w = t < 0.5 ? mix(dark[q], mid[q], t * 2) : mix(mid[q], light[q], t * 2 - 1); return w * (1 - k) + dark[q] * 0.62 * k; };
    return [c(0), c(1), c(2), 0.72 - p * 0.5 - e * 0.05 + streak * 0.08, 0.54 + p * 0.28 + e * 0.04];
  }, { normalStrength: 1.3 });
}

/** Montana Dusk laminate counter (3096, 3097, 3107): fine granite mottle, charcoal / grey-brown / tan flecks of 2–4 mm. One tile = 0.36 m. */
export function montanaDusk() {
  const n = makeNoise(21), n2 = makeNoise(22), n3 = makeNoise(23), S = 1024;
  const dark = hexToRgb('#2a2824'), mid = hexToRgb('#524a40'), warm = hexToRgb('#8f8069'), pale = hexToRgb('#b3a994');
  const st = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  return generateSet('montanaDusk', S, S, (u, v) => {
    // slightly warped cells, so the flecks look torn rather than round
    const w = fbm(n3, u, v, { freqX: 80, freqY: 80, octaves: 2 }) * 0.006, a = fbm(n, u + w, v - w, { freqX: 128, freqY: 128, octaves: 3, gain: 0.75 }), b = fbm(n2, u - w, v + w, { freqX: 150, freqY: 150, octaves: 3, gain: 0.75 });
    const cloud = fbm(n3, u, v, { freqX: 9, freqY: 9, octaves: 3 });
    const d = st(-0.02, 0.24, a + cloud * 0.15), t = st(0.02, 0.28, b - cloud * 0.12), p = st(0.26, 0.42, b);
    const c = (k) => { let x = mid[k] * (1 + cloud * 0.10); x += (dark[k] - x) * d * 0.85; x += (warm[k] - x) * t * 0.72; return x + (pale[k] - x) * p * 0.5; };
    return [c(0), c(1), c(2), 0.5 + a * 0.12, 0.46 + b * 0.05];
  }, { normalStrength: 0.35 });
}

/** Grey woven-look vinyl wallpaper (Northern Lite interior walls). */
export function wallpaper() {
  // Woven linen-look vinyl (3066): off-white cloth weave crossed by thin dark slub threads of random length,
  // both ways. One tile = 0.35 m, so 1 mm ≈ 3 px.
  const S = 1024, n = makeNoise(31), R = rng(32), dark = new Float32Array(S * S), light = new Float32Array(S * S);
  const stroke = (horizontal, buf, count, w0, w1, l0, l1, a0, a1) => {
    for (let k = 0; k < count; k++) {
      const c0 = R() * S, start = R() * S, len = l0 + (l1 - l0) * R() ** 2, w = w0 + (w1 - w0) * R(), a = a0 + (a1 - a0) * R(); let drift = 0;
      for (let t = 0; t < len; t++) {
        drift += (R() - 0.5) * 0.06; const ends = Math.min(1, t / 14, (len - t) / 14), wear = 0.55 + 0.45 * Math.sin(t * 0.11 + k) * Math.sin(t * 0.037 + k * 2.1), c = c0 + drift;
        for (let q = Math.floor(c - w); q <= c + w; q++) { const f = Math.max(0, 1 - Math.abs(q - c) / w) * ends * a * (0.6 + 0.4 * wear); const m = (Math.floor(start + t) % S + S) % S, o = (q % S + S) % S, idx = horizontal ? o * S + m : m * S + o; buf[idx] = Math.max(buf[idx], f); }
      }
    }
  };
  stroke(true, dark, 105, 1.1, 2.0, 60, 620, 0.35, 0.95); stroke(false, dark, 105, 1.0, 1.9, 50, 520, 0.35, 0.9);
  stroke(true, dark, 420, 0.8, 1.3, 20, 160, 0.12, 0.4); stroke(false, dark, 420, 0.8, 1.3, 20, 160, 0.12, 0.4);
  stroke(true, light, 220, 1, 2.4, 60, 400, 0.2, 0.7); stroke(false, light, 220, 1, 2.4, 60, 400, 0.2, 0.7);
  const base = hexToRgb('#d4d2cc'), thread = hexToRgb('#57504a');
  return generateSet('wallpaper', S, S, (u, v, x, y) => {
    const i = y * S + x, over = ((x >> 1) + (y >> 1)) & 1, weave = over ? 1 : 0.86, d = dark[i], l = light[i];
    const t = (0.95 + 0.05 * fbm(n, u, v, { freqX: 5, freqY: 5, octaves: 3 })) * (weave + (1 - weave) * 0.35) + l * 0.05;
    const c = (k) => (base[k] * t) * (1 - d * 0.78) + thread[k] * d * 0.78;
    return [c(0), c(1), c(2), 0.45 + (over ? 0.18 : 0) + l * 0.15 + d * 0.22, 0.82 + d * 0.08];
  }, { normalStrength: 1.1 });
}

/** Ceiling fabric / padded rib covers: soft warm-grey felt. */
export function ceilingFelt() {
  const n = makeNoise(41);
  const base = hexToRgb('#bfb8ad');
  return generateSet('ceilingFelt', 512, 512, (u, v) => {
    const f = fbm(n, u, v, { freqX: 32, freqY: 32, octaves: 4 });
    const t = 0.93 + f * 0.1;
    return [base[0] * t, base[1] * t, base[2] * t, 0.5 + f * 0.5, 0.95];
  }, { normalStrength: 1.2 });
}

/** Leatherette with pebble grain. color = hex. */
export function leatherette(name, hex, { perforated = false } = {}) {
  const n = makeNoise(51 + name.length), n2 = makeNoise(57);
  const base = hexToRgb(hex);
  return generateSet('leather_' + name, 512, 512, (u, v, x, y) => {
    const cell = Math.abs(fbm(n, u, v, { freqX: 96, freqY: 96, octaves: 2 }));
    const broad = fbm(n2, u, v, { freqX: 4, freqY: 4, octaves: 3 });
    let hgt = 1 - Math.min(1, cell * 3.2);
    let t = 0.97 + broad * 0.04 + hgt * 0.025;
    let rough = 0.62 - hgt * 0.1;
    if (perforated) {
      const cx = (x % 16) - 8, cy = (y % 16) - 8;
      if (cx * cx + cy * cy < 5) { t *= 0.35; hgt = 0; rough = 0.9; }
    }
    return [base[0] * t, base[1] * t, base[2] * t, hgt, rough];
  }, { normalStrength: 0.9 });
}

/** Grey wood-look vinyl plank floor. Planks run along U (vehicle X). */
export function vinylPlank() {
  const n = makeNoise(61), n2 = makeNoise(62), R = rng(63);
  const plankH = 64; // px per plank (≈ 6" at 1024px = 8ft)
  const tones = Array.from({ length: 32 }, () => 0.84 + R() * 0.2);
  const offs = Array.from({ length: 32 }, () => Math.floor(R() * 1024));
  const base = hexToRgb('#a8a39b');
  return generateSet('vinylPlank', 1024, 1024, (u, v, x, y) => {
    const row = Math.floor(y / plankH);
    const len = 384;
    const xs = (x + offs[row % 32]) % 1024;
    const seg = Math.floor(xs / len);
    const tone = tones[(row * 7 + seg * 3) % 32];
    const grain = fbm(n, u + seg * 0.13, v, { freqX: 2, freqY: 64, octaves: 4 });
    const knot = fbm(n2, u, v, { freqX: 8, freqY: 8, octaves: 2 });
    const seamY = (y % plankH) < 2, seamX = (xs % len) < 2;
    let t = tone * (0.92 + grain * 0.16 + knot * 0.05);
    let h = 0.6 + grain * 0.1;
    if (seamY || seamX) { t *= 0.55; h = 0.2; }
    return [base[0] * t, base[1] * t * 0.99, base[2] * t * 0.97, h, 0.55 + grain * 0.1];
  }, { normalStrength: 1.4 });
}

/** Dark grey loop carpet runner. */
export function carpet() {
  const n = makeNoise(71), R = rng(72);
  const base = hexToRgb('#4c4a48');
  return generateSet('carpet', 256, 256, (u, v) => {
    const f = fbm(n, u, v, { freqX: 64, freqY: 64, octaves: 2 });
    const s = R() * 0.25;
    const t = 0.85 + f * 0.2 + s;
    return [base[0] * t, base[1] * t, base[2] * t, 0.4 + f * 0.4 + s, 1.0];
  }, { normalStrength: 2.5 });
}

/** Brushed stainless: streaks along U. Used as roughness/normal; color near-white. */
export function brushedSteel() {
  const R = rng(81);
  const rows = Array.from({ length: 512 }, () => R());
  return generateSet('brushed', 512, 512, (u, v, x, y) => {
    const s = rows[y] * 0.6 + R() * 0.4;
    const c = 205 + s * 30;
    return [c, c, c + 4, s, 0.28 + s * 0.16];
  }, { normalStrength: 0.4 });
}

/** Kitchen backsplash: black / brushed-silver / grey 1"x2" offset mosaic (2817). */
export function mosaic() {
  const R = rng(91);
  const cols = 16, rows = 16; // tiles per texture
  const kinds = Array.from({ length: cols * rows }, () => { const r = R(); return r < 0.38 ? 0 : r < 0.72 ? 1 : 2; });
  const n = makeNoise(92);
  return generateSet('mosaic', 512, 512, (u, v, x, y) => {
    const tw = 512 / cols, th = 512 / rows;
    const row = Math.floor(y / th);
    const xo = (x + (row % 2) * tw * 0.5) % 512;
    const col = Math.floor(xo / tw);
    const gx = xo % tw, gy = y % th;
    const grout = gx < 2 || gy < 2;
    const k = kinds[row * cols + col];
    if (grout) return [70, 70, 70, 0.1, 0.9];
    const b = fbm(n, u, v, { freqX: 64, freqY: 4, octaves: 2 });
    if (k === 0) return [22, 22, 24, 0.8, 0.25];
    if (k === 1) { const c = 170 + b * 40; return [c, c, c + 3, 0.8, 0.3 + b * 0.1]; }
    const c = 95 + b * 20; return [c, c, c, 0.8, 0.35];
  }, { normalStrength: 2 });
}

/** Gelcoat orange-peel: subtle normal for the fiberglass shell. */
export function gelcoat() {
  const n = makeNoise(101);
  return generateSet('gelcoat', 256, 256, (u, v) => {
    const f = fbm(n, u, v, { freqX: 24, freqY: 24, octaves: 3 });
    return [242, 240, 233, 0.5 + f * 0.5, 0.22 + f * 0.04];
  }, { normalStrength: 0.25 });
}

/** Gravel / forest-road ground with pine needles. */
export function ground() {
  const n = makeNoise(111), n2 = makeNoise(112), R = rng(113);
  const dirt = hexToRgb('#5e4f3e'), gravel = hexToRgb('#77706a'), dark = hexToRgb('#3a3027');
  return generateSet('ground', 1024, 1024, (u, v) => {
    const big = fbm(n, u, v, { freqX: 6, freqY: 6, octaves: 5 });
    const pebble = fbm(n2, u, v, { freqX: 96, freqY: 96, octaves: 2 });
    const r = R();
    let c = dirt.map((d, i) => mix(d, gravel[i], clamp01(0.5 + big)));
    if (pebble > 0.25) c = c.map((ch) => ch * (0.95 + pebble * 0.3));
    if (r < 0.015) c = dark;
    return [c[0], c[1], c[2], clamp01(0.4 + pebble * 0.8 + big * 0.2), 0.95];
  }, { normalStrength: 3 });
}

/** Grass/meadow for the surrounding area. */
export function grass() {
  const n = makeNoise(121), R = rng(122);
  const g1 = hexToRgb('#56693a'), g2 = hexToRgb('#8a8a4c'), g3 = hexToRgb('#3d4d2a');
  return generateSet('grass', 512, 512, (u, v) => {
    const f = fbm(n, u, v, { freqX: 8, freqY: 8, octaves: 5 });
    const blade = R();
    let c = g1.map((a, i) => mix(a, g2[i], clamp01(0.5 + f * 1.4)));
    if (blade < 0.3) c = c.map((ch, i) => mix(ch, g3[i], 0.6));
    return [c[0], c[1], c[2], blade, 0.9];
  }, { normalStrength: 2 });
}

/** Tire tread band (U around circumference, V across width). */
export function tireTread() {
  return generateSet('tread', 512, 128, (u, v, x, y) => {
    const blockU = Math.floor(u * 64), lanes = Math.floor(v * 5);
    const shift = (lanes % 2) * 0.5;
    const fu = (u * 64 + shift) % 1, fv = (v * 5) % 1;
    const groove = fu < 0.18 || fv < 0.12 || (lanes === 2 && fv > 0.45 && fv < 0.55);
    const sipe = Math.abs(fu - 0.6) < 0.03 && fv > 0.2 && fv < 0.8;
    const h = groove ? 0 : sipe ? 0.6 : 1;
    const c = groove ? 18 : 34;
    return [c, c, c + 1, h, groove ? 0.95 : 0.8];
  }, { normalStrength: 6 });
}

/** Text/graphics decals drawn on a transparent canvas. Returns CanvasTexture. */
export function decalTexture(key, w, h, draw) {
  if (cache.has('decal_' + key)) return cache.get('decal_' + key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set('decal_' + key, t);
  return t;
}

/** Dynamic canvas screen (TV, cluster, monitor panel). Call .update() after drawing. */
export function screenCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { canvas: c, ctx: g, texture: t, update() { t.needsUpdate = true; } };
}
