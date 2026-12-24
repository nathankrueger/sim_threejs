// Procedural PBR texture sets generated on canvases at startup.
// Each generator fills per-pixel color (sRGB 0..255), height (0..1) and
// roughness (0..1); we derive normal maps from height. All sets tile.
import * as THREE from 'three';
import { getImage, isTurned } from './download.js';
import { makeNoise, fbm, hexToRgb, mix, clamp01, rng, pixels } from './noise.js';
import { far } from './far.js';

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
    surfaceImg.set(`${name}_${k}`, await getImage(`/mat/${lite ? 'lite/' : ''}${name}_${k}.webp`, { opening: true, chip: !lite }));      // phones: half-size copies (scripts/pack.mjs)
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
  const { col, nor, rgh } = pixels(w, h, fn, { normalStrength, roughness });
  const set = { map: tex(toCanvas(w, h, col)), normalMap: tex(toCanvas(w, h, nor), { srgb: false }), roughnessMap: rgh ? tex(toCanvas(w, h, rgh), { srgb: false }) : null };
  cache.set(name, set);
  return set;
}

/** The same, painted by another core (far.js) from a recipe in recipes.js: the pictures are there at once, but empty until `arrived()`. */
export function farSet(name, w, h, recipe, args = [], { roughness = true } = {}) {
  if (cache.has(name)) return cache.get(name);
  const blank = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, C = [blank(), blank(), roughness ? blank() : null];
  far(recipe, args, ({ col, nor, rgh }) => { [col, nor, rgh].forEach((px, i) => { if (C[i]) C[i].getContext('2d').putImageData(new ImageData(px, w, h), 0, 0); }); });
  const set = { map: tex(C[0]), normalMap: tex(C[1], { srgb: false }), roughnessMap: roughness ? tex(C[2], { srgb: false }) : null };
  cache.set(name, set); return set;
}

/** Leatherette with pebble grain. color = hex. `fine`: upholstery vinyl with ~1.3 mm pebble, 80 mm per tile, no roughness map (3102, 3104). */
export const leatherette = (name, hex, { perforated = false, fine = false } = {}) => farSet('leather_' + name, 512, 512, 'leatherette', [name.length, hex, perforated, fine], { roughness: !fine });

/**
 * Cut-pile carpet: every twisted tuft is its own little dome, shaded between the tufts: the beige aisle carpet,
 * 3 mm flecks from light to brown (3098, 3104). 0.42 m per tile.
 */
export const carpet = () => farSet('carpet', 1024, 1024, 'carpet', [], { roughness: false });

/** The door mat's chenille: soft grey fingers 8.5 mm thick in even rows, each leaning over the next, with a dark gap only here and there, always darker than the carpet beside it (3122, 3069, 3108). BOBBLE.tile metres per tile. */
export const BOBBLE = { pitch: 0.0085, n: 30, tile: 0.0085 * 30 };
export const chenille = () => farSet('chenille', 512, 512, 'chenille', [BOBBLE.n], { roughness: false });

/** Brushed stainless: streaks along U. Used as roughness/normal; color near-white. */
export const brushedSteel = () => farSet('brushed', 512, 512, 'brushedSteel');

/** Kitchen backsplash: black / brushed-silver / grey 1"x2" offset mosaic (2817). */
export const mosaic = () => farSet('mosaic', 512, 512, 'mosaic');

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
