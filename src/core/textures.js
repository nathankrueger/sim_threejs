// Procedural PBR texture sets generated on canvases at startup.
// Each generator fills per-pixel color (sRGB 0..255), height (0..1) and
// roughness (0..1); we derive normal maps from height. All sets tile.
import * as THREE from 'three';
import { getImage, isTurned, turnOver, turns } from './download.js';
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
// The rig is built while they arrive: every material gets its textures at once, and the pictures take their place in them (all copies of a texture
// share one `source`). main.js waits for them before anything is drawn, and before phones shrink them.
// ---------------------------------------------------------------------------
const SURFACES = { oak: 'cnr', ply: 'cnr', charcoal: 'c', plank: 'cnr', linen: 'cn', felt: 'cn', counter: 'cn' };   // colour, normal, roughness
const surfaceTex = new Map();
/** { known: textures can be handed out (a moment), here: all pictures are in place } */
export function loadSurfaces({ lite = false } = {}) {
  const known = turns.then((over) => { for (const [name, kinds] of Object.entries(SURFACES)) for (const k of kinds) { const t = tex(null, { srgb: k === 'c' }); t.flipY = !(over && !lite); surfaceTex.set(`${name}_${k}`, t); } });
  const here = known.then(() => Promise.allSettled([...surfaceTex].map(async ([key, t]) => {
    const put = (i) => { t.source.data = isTurned(i) === !t.flipY ? i : turnOver(i); };
    try { put(await getImage(`/mat/${lite ? 'lite/' : ''}${key}.webp`, { opening: true, chip: !lite })); }      // phones: half-size copies (scripts/pack.mjs)
    catch (e) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 1; g.fillStyle = key.endsWith('_n') ? 'rgb(128,128,255)' : '#fff'; g.fillRect(0, 0, 1, 1); t.source.data = c; throw e; }
  }))).then((all) => { const bad = all.find((r) => r.reason); if (bad) throw bad.reason; });
  here.catch(() => {}); return { known, here };
}
/** { map, normalMap, roughnessMap } of one offline surface */
export function surface(name) {
  if (cache.has(name)) return cache.get(name);
  const t = (k) => surfaceTex.get(`${name}_${k}`) || null, set = { map: t('c'), normalMap: t('n'), roughnessMap: t('r') }; cache.set(name, set); return set;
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

/** Baltic birch, 0.6 m a tile, and its sawn edge (recipes.js) */
export const birch = () => farSet('birch', 512, 512, 'birch', [], { roughness: false });
export const birchPly = () => farSet('birchPly', 256, 128, 'birchPly', [], { roughness: false });

/** Brushed stainless: streaks along U. Used as roughness/normal; color near-white. */
export const brushedSteel = () => farSet('brushed', 512, 512, 'brushedSteel');

/** Kitchen backsplash: metal mosaic, matt black, taupe and brushed aluminium; one repeat of 9 by 6 tiles of an inch (5576, 7879, 2817). */
export const mosaic = () => farSet('mosaic', 864, 576, 'mosaic');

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
  c.width = w; c.height = h; c.full = true;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4; t.userData.live = true;                    // redrawn while running (slim.js leaves it alone)
  return { canvas: c, ctx: g, texture: t, update() { t.needsUpdate = true; } };
}
