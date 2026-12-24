// Procedural PBR texture sets generated on canvases at startup.
// Each generator fills per-pixel color (sRGB 0..255), height (0..1) and
// roughness (0..1); we derive normal maps from height. All sets tile.
import * as THREE from 'three';
import { getImage } from './download.js';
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

// ---------------------------------------------------------------------------
// Camper interior surfaces: simulated offline at real scale from close-up photos (scripts/tex/gen.mjs → public/mat).
// Loaded before the rig is built, so every material can use them straight away.
// ---------------------------------------------------------------------------
const SURFACES = { oak: 'cnr', ply: 'cnr', charcoal: 'c', plank: 'cnr', linen: 'cn', felt: 'cn', counter: 'cn' };   // colour, normal, roughness
const surfaceImg = new Map();
export async function loadSurfaces({ lite = false } = {}) {
  await Promise.all(Object.entries(SURFACES).flatMap(([name, kinds]) => [...kinds].map(async (k) => {
    surfaceImg.set(`${name}_${k}`, await getImage(`/mat/${lite ? 'lite/' : ''}${name}_${k}.webp`, { opening: true }));      // phones: half-size copies (scripts/pack.mjs)
  })));
}
/** { map, normalMap, roughnessMap } of one offline surface */
export function surface(name) {
  if (cache.has(name)) return cache.get(name);
  const t = (k) => { const i = surfaceImg.get(`${name}_${k}`); return i ? tex(i, { srgb: k === 'c' }) : null; };
  const set = { map: t('c'), normalMap: t('n'), roughnessMap: t('r') }; cache.set(name, set); return set;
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

/** Leatherette with pebble grain. color = hex. `fine`: upholstery vinyl with ~1.3 mm pebble, 80 mm per tile, no roughness map (3102, 3104). */
export function leatherette(name, hex, { perforated = false, fine = false } = {}) {
  const n = makeNoise(51 + name.length), n2 = makeNoise(57);
  const base = hexToRgb(hex);
  if (fine) return generateSet('leather_' + name, 512, 512, (u, v) => {
    const peb = Math.min(1, Math.abs(fbm(n, u, v, { freqX: 44, freqY: 44, octaves: 2 })) * 3.4), t = 0.965 + peb * 0.05;
    return [base[0] * t, base[1] * t, base[2] * t, peb * 0.045, 0.5];                              // height in mm
  }, { normalStrength: 512 / 160, roughness: false });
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

/**
 * Cut-pile carpet: every twisted tuft is its own little dome, shaded between the tufts: the beige aisle carpet,
 * 3 mm flecks from light to brown (3098, 3104). 0.42 m per tile.
 */
export function carpet() {
  const S = 1024, C = 132, R = rng(72), n = makeNoise(71), px = S / C;
  const tones = ['#beb1a2', '#ad9f90', '#968979', '#7d7063', '#b5a899'].map(hexToRgb);
  const cell = Array.from({ length: C * C }, () => { const a = R() * Math.PI; return { x: 0.15 + 0.7 * R(), y: 0.15 + 0.7 * R(), c: Math.cos(a), s: Math.sin(a), k: 0.42 + 0.35 * R(), t: tones[Math.floor(R() * tones.length)], h: 0.72 + 0.28 * R() }; });
  return generateSet('carpet', S, S, (u, v, x, y) => {
    const fx = x / px, fy = y / px, ix = Math.floor(fx), iy = Math.floor(fy); let best = 9, at = null;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const q = cell[((ix + i + C) % C) + C * ((iy + j + C) % C)], dx = fx - ix - i - q.x, dy = fy - iy - j - q.y, a = (dx * q.c + dy * q.s) * q.k, b = -dx * q.s + dy * q.c, d = a * a + b * b;
      if (d < best) { best = d; at = q; }
    }
    const dome = Math.max(0, 1 - best * 1.9) * at.h, yarn = 0.05 * fbm(n, u, v, { freqX: 160, freqY: 160, octaves: 1 }), k = (0.50 + 0.56 * Math.sqrt(dome) + yarn);
    return [at.t[0] * k, at.t[1] * k, at.t[2] * k, dome + yarn, 1];
  }, { normalStrength: 1.5, roughness: false });
}

/** The door mat's chenille: soft grey fingers 8.5 mm thick in even rows, each leaning over the next, with a dark gap only here and there, always darker than the carpet beside it (3122, 3069, 3108). BOBBLE.tile metres per tile. */
export const BOBBLE = { pitch: 0.0085, n: 30, tile: 0.0085 * 30 };
export function chenille() {
  const S = 512, C = BOBBLE.n, R = rng(73), n = makeNoise(74), px = S / C, tones = ['#7a7478', '#726c70', '#817b7f', '#767074'].map(hexToRgb);
  const cell = Array.from({ length: C * C }, () => ({ x: 0.5 + (R() - 0.5) * 0.46, y: 0.5 + (R() - 0.5) * 0.44, a: (R() - 0.5) * 0.9, t: tones[R() * 4 | 0], h: 0.80 + 0.20 * R(), l: 0.82 + 0.24 * R(), w: 0.62 + 0.11 * R() }));
  return generateSet('chenille', S, S, (u, v, x, y) => {
    const fx = (x + 0.5) / px, fy = (y + 0.5) / px, ix = Math.floor(fx), iy = Math.floor(fy); let top = 0, at = cell[0];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const q = cell[((ix + i + C) % C) + C * ((iy + j + C) % C)], dx = fx - ix - i - q.x, dy = fy - iy - j - q.y, a = (dx + dy * q.a) / q.l, b = (dy - dx * q.a) / q.w, d = a * a + b * b;
      const h = d < 1 ? Math.sqrt(1 - d) * q.h - a * 0.16 : 0; if (h > top) { top = h; at = q; }                       // a finger lies on the next one
    }
    const nap = 0.06 * fbm(n, u, v, { freqX: 150, freqY: 150, octaves: 2 }), k = 0.50 + 0.52 * Math.min(1, Math.max(0, top)) ** 0.75 + nap;
    return [at.t[0] * k, at.t[1] * k, at.t[2] * k, top + nap * 0.5, 1];
  }, { normalStrength: 3.0, roughness: false });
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
  t.anisotropy = 4; t.userData.live = true;                    // redrawn while running (slim.js leaves it alone)
  return { canvas: c, ctx: g, texture: t, update() { t.needsUpdate = true; } };
}
