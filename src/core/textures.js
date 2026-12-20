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
  const n = makeNoise(11), n2 = makeNoise(12), n3 = makeNoise(13);
  const light = hexToRgb('#8f8173'), dark = hexToRgb('#4d4339'), grey = hexToRgb('#7e7a74');
  const R = rng(5);
  const pores = new Float32Array(1024 * 1024);
  for (let k = 0; k < 9000; k++) { // short dark pore streaks along the grain
    const px = Math.floor(R() * 1024), py = Math.floor(R() * 1024), len = 4 + Math.floor(R() * 22);
    for (let t = 0; t < len; t++) pores[py * 1024 + ((px + t) & 1023)] = 1;
  }
  return generateSet('greystokes', 1024, 1024, (u, v, x, y) => {
    const warp = fbm(n, u, v, { freqX: 2, freqY: 6, octaves: 4 }) * 0.9;
    const cathedral = fbm(n2, u, v, { freqX: 1, freqY: 3, octaves: 2 }) * 6;
    const ring = 0.5 + 0.5 * Math.sin((v * 34 + warp * 3 + cathedral) * Math.PI * 2 * 0.5);
    const fine = 0.5 + 0.5 * Math.sin((v * 260 + warp * 12) * Math.PI);
    const flake = Math.max(0, fbm(n3, u, v, { freqX: 64, freqY: 8, octaves: 2 })) * 1.4;
    let t = 0.35 + ring * 0.45 + fine * 0.12 - flake * 0.25;
    const p = pores[y * 1024 + x];
    t -= p * 0.45;
    t = clamp01(t);
    const g = 0.42; // grey wash amount
    const r = mix(mix(dark[0], light[0], t), grey[0], g);
    const gg = mix(mix(dark[1], light[1], t), grey[1], g);
    const b = mix(mix(dark[2], light[2], t), grey[2], g);
    return [r, gg, b, 0.6 + ring * 0.25 - p * 0.5, 0.55 + p * 0.3 - ring * 0.08];
  }, { normalStrength: 3 });
}

/** Montana Dusk laminate counter: warm grey with black/white/umber speckle. */
export function montanaDusk() {
  const n = makeNoise(21), R = rng(22);
  const spots = new Uint8Array(512 * 512);
  for (let k = 0; k < 26000; k++) {
    const x = Math.floor(R() * 512), y = Math.floor(R() * 512), c = 1 + Math.floor(R() * 4), s = R() < 0.15 ? 2 : 1;
    for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) spots[((y + dy) & 511) * 512 + ((x + dx) & 511)] = c;
  }
  const pal = [null, hexToRgb('#1e1c1b'), hexToRgb('#d9d4cc'), hexToRgb('#6b5848'), hexToRgb('#3f3c3a')];
  const base = hexToRgb('#77736d');
  return generateSet('montanaDusk', 512, 512, (u, v, x, y) => {
    const cloud = fbm(n, u, v, { freqX: 6, freqY: 6, octaves: 5 });
    const s = spots[y * 512 + x];
    let c = base.map((b) => b * (0.92 + cloud * 0.18));
    if (s) c = pal[s];
    return [c[0], c[1], c[2], 0.5 + cloud * 0.05, 0.42 + cloud * 0.05];
  }, { normalStrength: 0.6 });
}

/** Grey woven-look vinyl wallpaper (Northern Lite interior walls). */
export function wallpaper() {
  const n = makeNoise(31), R = rng(32);
  const base = hexToRgb('#cbc7c0');
  const rowJit = Array.from({ length: 512 }, () => R());
  return generateSet('wallpaper', 512, 512, (u, v, x, y) => {
    const slub = fbm(n, u, v, { freqX: 3, freqY: 48, octaves: 3 });
    const weftLine = 0.5 + 0.5 * Math.sin(y * Math.PI * 0.9 + rowJit[y] * 2);
    const warp = 0.5 + 0.5 * Math.sin(x * Math.PI * 0.55);
    const t = 0.86 + slub * 0.14 + weftLine * 0.06 - warp * 0.03 - (rowJit[y] > 0.93 ? 0.07 : 0);
    return [base[0] * t, base[1] * t, base[2] * t, 0.4 + weftLine * 0.3 + slub * 0.2, 0.85];
  }, { normalStrength: 1.6 });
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
