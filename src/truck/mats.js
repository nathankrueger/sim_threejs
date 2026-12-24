// Truck-local materials and canvas decals (badges, lettering, grille mesh).
import * as THREE from 'three';
import { mat } from '../core/materials.js';
import { decalTexture, generateSet } from '../core/textures.js';
import { makeNoise, fbm } from '../core/noise.js';

const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) { const m = f(); if (m.isMaterial) m.name ||= k; cache.set(k, m); } return cache.get(k); };   // named: lightzones.js finds the glass by name

/**
 * Mirror brightwork: reflects the real scene environment (so it has sharp trees, sky gaps and
 * dark ground, and follows the time of day) but as neutral silver, not tinted by the forest.
 * The sun's punctual specular is capped below the bloom threshold: no white flares off a lip.
 */
function silver(m, contrast = 1.25, gain = 1.35, bowl = 0) {      // bowl: share of the light that has gone round inside a polished bowl. It comes in from where the viewer looks in
  m.userData.look = `silver ${contrast} ${gain} ${bowl}`;                            // batch.js: only parts with the same values may share a batch
  m.onBeforeCompile = (sh) => {
    sh.uniforms.chromeLook = { value: new THREE.Vector3(contrast - 1, gain, bowl) }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 chromeLook;');
    // how much of the surroundings a mirror sees is asked a metre out along the mirrored line of sight: right at the bumper the baked light is that of the dark underside, and the chrome mirrored nothing but black
    sh.fragmentShader = sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>', '#define giIrradiance( w, n, z ) giIrradiance( ( z ) == 0 ? ( w ) + ( n ) * 1.0 : ( w ), n, z )\n#include <envmap_physical_pars_fragment>\n#undef giIrradiance')
      .replace('#include <lights_fragment_end>', `
#if defined( RE_IndirectSpecular )
{ if (chromeLook.z > 0.0) radiance = mix(radiance, getIBLRadiance(geometryViewDir, geometryViewDir, 0.75), chromeLook.z);
  float sl = dot(radiance, vec3(0.2126, 0.7152, 0.0722)); vec3 sn = mix(vec3(sl) * vec3(0.985, 1.0, 1.03), radiance, 0.12);
  float sk = max(sl, 1e-4) / 0.35; sn *= pow(sk, chromeLook.x) * chromeLook.y; radiance = sn / (1.0 + dot(sn, vec3(0.333)) * 0.52); }   // soft shoulder: sky gaps stay below bloom
#endif
#include <lights_fragment_end>
reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.7));`)
      .replace('#include <opaque_fragment>', '{ float pk = max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ); if ( pk > 1.5 ) outgoingLight *= ( 1.5 + ( pk - 1.5 ) / ( 1.0 + ( pk - 1.5 ) / 0.7 ) ) / pk; }   // sky and sun together stay under the bloom threshold (2.4): no white blobs on the wheels\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'truckSilver';
  return m;
}

/** Fine metallic flake in the base coat (world-space hash, fades with distance); clearcoat stays mirror-smooth. */
function addFlake(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFlakeP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlakeP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vFlakeP;
vec3 flakeHash(vec3 c){ return fract(sin(vec3(dot(c,vec3(127.1,311.7,74.7)),dot(c,vec3(269.5,183.3,246.1)),dot(c,vec3(113.5,271.9,124.6))))*43758.5453) - 0.5; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 fp = vFlakeP * 1400.0; vec3 fh = flakeHash(floor(fp));
  float fw = length(fwidth(fp)); float fa = 0.35 * clamp(1.6 - fw, 0.0, 1.0);
  normal = normalize(normal + fh * fa); }`)
      .replace('#include <lights_fragment_end>', `
#if defined( RE_IndirectSpecular ) && defined( USE_CLEARCOAT )
{ vec3 pr = clearcoatRadiance * 1.7; clearcoatRadiance = pr / (1.0 + dot(pr, vec3(0.333)) * 0.06); }   // glassy top coat: sky and trunks read on the doors
#endif
#include <lights_fragment_end>
reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.9));
#ifdef USE_CLEARCOAT
  clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(1.9));   // sun glint stays under the bloom threshold
#endif`);
  };
  m.customProgramCacheKey = () => 'truckPaintFlake2';
  return m;
}

/**
 * Window glass: what you see through it fades with the tint, but the reflection on top does not. (Plain alpha
 * blending dims both, which is why tinted windows read as black holes.) Seen from inside, the reflection is faint.
 */
function glaze(m, gain = 1.8) {
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `
#if defined( RE_IndirectSpecular ) && defined( USE_CLEARCOAT )
{ vec3 wr = clearcoatRadiance * (gl_FrontFacing ? ${gain.toFixed(2)} : 0.35); clearcoatRadiance = wr / (1.0 + dot(wr, vec3(0.333)) * 0.06); radiance *= gl_FrontFacing ? 1.0 : 0.3; }
#endif
#include <lights_fragment_end>
reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.2)); clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(1.9));`)
      .replace('#include <opaque_fragment>', 'gl_FragColor = vec4( max( outgoingLight - totalDiffuse, 0.0 ) + totalDiffuse * diffuseColor.a, diffuseColor.a );');
  };
  m.customProgramCacheKey = () => 'glaze|' + gain;
  return m;
}

/**
 * Same material, lit as an outdoor surface on its front faces. The cab's light zone is a plain box that reaches past the
 * leaned-in greenhouse, which made its outside mirror the dark cabin instead of the sky and trees.
 */
export function outdoors(m) {
  const c = m.clone(), pre = m.onBeforeCompile, key = m.customProgramCacheKey; c.userData = { ...m.userData, unique: true }; delete c.userData.lzPatched;
  c.onBeforeCompile = (sh, r) => { pre.call(c, sh, r); sh.fragmentShader = sh.fragmentShader.replace(/gl_FrontFacing/g, 'cabOuter').replace('void main() {', `#ifdef FLIP_SIDED
#define cabOuter false
#else
#define cabOuter gl_FrontFacing
#endif
#define lzZoneW( w ) ( cabOuter ? 0 : 2 )
void main() {`); };   // see-through double-sided glass is drawn in two passes; in the back-face pass three turns gl_FrontFacing round
  c.customProgramCacheKey = () => key.call(m) + '|outdoors'; return c;
}

/** Same material, always lit as part of the cab: for the dash's far edge, which runs on under the windshield past the zone's box. */
export function indoors(m) {
  const c = m.clone(), pre = m.onBeforeCompile, key = m.customProgramCacheKey; c.userData = { ...m.userData, unique: true }; delete c.userData.lzPatched;
  c.onBeforeCompile = (sh, r) => { pre.call(c, sh, r); sh.fragmentShader = sh.fragmentShader.replace('void main() {', '#define lzZoneW( w ) ( lzExplode > 0.5 ? 0 : 2 )\nvoid main() {'); };
  c.customProgramCacheKey = () => key.call(m) + '|indoors'; return c;
}

export const TM = {
  // Hue from the photos: near-black neutral navy face on (9458 doors, sRGB ~34,39,51), clear blue only where the
  // metallic layer catches light (2772 fender). DoubleSide: body shells are single surfaces.
  paint: () => once('paint', () => addFlake(new THREE.MeshPhysicalMaterial({ color: 0x142036, metalness: 0.6, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.025, side: THREE.DoubleSide }))),
  blackOut: () => once('blackOut', () => outdoors(new THREE.MeshStandardMaterial({ name: 'blackOut', color: 0x0c0c0d, roughness: 0.45, metalness: 0.15 }))),
  // cab and front clip: panels inside or next to the cab's light-zone box
  paintOut: () => once('paintOut', () => outdoors(TM.paint())),
  // bed side panels sit behind the flare skin where they cross at a grazing angle
  paintUnder: () => once('paintUnder', () => new THREE.MeshStandardMaterial({ name: 'paintUnder', color: 0x1a2946, roughness: 0.42, metalness: 0.25, side: THREE.DoubleSide })),      // inside of the hood: base coat, no clear
  jamb: () => once('jamb', () => new THREE.MeshStandardMaterial({ name: 'jamb', color: 0x0b0f18, roughness: 0.38, metalness: 0.25, side: THREE.DoubleSide })),      // painted posts and sills in the shade of the door openings: near black in every photo (5491, 7874)
  hoodBlanket: () => once('hoodBlanket', () => new THREE.MeshStandardMaterial({ name: 'hoodBlanket', color: 0x17181a, roughness: 0.96, side: THREE.DoubleSide })),
  paintBack: () => once('paintBack', () => { const m = addFlake(TM.paint().clone()); m.polygonOffset = true; m.polygonOffsetFactor = 2; m.polygonOffsetUnits = 4; return m; }),
  chromeDS: () => once('chromeDS', () => { const m = silver(TM.chrome().clone()); m.name = 'chromeDS'; m.side = THREE.DoubleSide; return m; }),
  texBlackDS: () => once('texBlackDS', () => new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.82, side: THREE.DoubleSide })),
  trim: () => mat('truckBlackTrim'),
  gloss: () => mat('truckBlackGloss'),
  chrome: () => once('chrome', () => silver(new THREE.MeshStandardMaterial({ name: 'chrome', color: 0xf4f6f9, metalness: 1, roughness: 0.08 }))),   // mirror brightwork
  rubber: () => mat('rubberBlack'),
  // textured black plastic (bumper lower, cladding)
  texBlack: () => once('texBlack', () => new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.82 })),
  charcoal: () => once('charcoal', () => outdoors(new THREE.MeshStandardMaterial({ name: 'charcoal', color: 0x2c2d30, roughness: 0.56 }))),   // moulded grey of the fender vent and its figures (0230)
  badgeSilver: () => once('badgeSilver', () => outdoors(new THREE.MeshStandardMaterial({ name: 'badgeSilver', color: 0xd4d5d6, metalness: 0.5, roughness: 0.34 }))),   // satin silver: stays light whatever it reflects (5484, 1957)
  badgeChrome: () => once('badgeChrome', () => outdoors(new THREE.MeshStandardMaterial({ name: 'badgeChrome', color: 0xeceef0, metalness: 0.88, roughness: 0.12, side: THREE.DoubleSide }))),   // plated plastic: keeps some light of its own, so the figures read against it (2772, 9458)
  figureBlack: () => once('figureBlack', () => outdoors(new THREE.MeshStandardMaterial({ name: 'figureBlack', color: 0x1b1c1e, roughness: 0.55 }))),
  badgeRed: () => once('badgeRed', () => outdoors(new THREE.MeshPhysicalMaterial({ name: 'badgeRed', color: 0xc01a22, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.15 }))),
  decalSilver: () => once('decalSilver', () => new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.38, metalness: 0.35 })),
  decalGrey: () => once('decalGrey', () => new THREE.MeshStandardMaterial({ color: 0x5f5c5d, roughness: 0.42, metalness: 0.2 })),
  decalRedDark: () => once('decalRedDark', () => outdoors(new THREE.MeshPhysicalMaterial({ name: 'decalRedDark', color: 0x6d0406, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.15 }))),
  satinBlack: () => once('satinBlack', () => new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.42, metalness: 0.2 })),
  underbody: () => once('underbody', () => new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.75, metalness: 0.3 })),
  frameBlack: () => once('frameBlack', () => new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.55, metalness: 0.35 })),
  exhaust: () => once('exhaust', () => new THREE.MeshStandardMaterial({ color: 0x6b6b68, roughness: 0.5, metalness: 0.8 })),
  exhaustTip: () => once('exhaustTip', () => new THREE.MeshStandardMaterial({ color: 0xbfbab2, roughness: 0.25, metalness: 1 })),
  linerBlack: () => once('liner', () => new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.95 })),
  bedliner: () => once('bedliner', () => new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.96 })),
  // Privacy-tinted side/rear glass and lightly tinted windshield
  glassTint: () => once('glassTint', () => glaze(new THREE.MeshPhysicalMaterial({ color: 0x0b0d0f, roughness: 0.04, transparent: true, opacity: 0.8, clearcoat: 1, clearcoatRoughness: 0.015, depthWrite: false }))),
  glassFront: () => once('glassFront', () => glaze(new THREE.MeshPhysicalMaterial({ color: 0x1b2427, roughness: 0.03, transparent: true, opacity: 0.3, clearcoat: 1, clearcoatRoughness: 0.015, depthWrite: false, side: THREE.DoubleSide }))),
  glassPrivacy: () => once('glassPrivacy', () => glaze(new THREE.MeshPhysicalMaterial({ color: 0x07090a, roughness: 0.03, transparent: true, opacity: 0.44, clearcoat: 1, clearcoatRoughness: 0.015, depthWrite: false, side: THREE.DoubleSide }))),
  glassSide: () => once('glassSide', () => glaze(new THREE.MeshPhysicalMaterial({ color: 0x101416, roughness: 0.03, transparent: true, opacity: 0.20, clearcoat: 1, clearcoatRoughness: 0.015, depthWrite: false, side: THREE.DoubleSide }))),
  lampLens: () => once('lampLens', () => glaze(new THREE.MeshPhysicalMaterial({ color: 0xc8ccd0, roughness: 0.03, transparent: true, opacity: 0.045, clearcoat: 1, clearcoatRoughness: 0.015, depthWrite: false, side: THREE.DoubleSide }))),      // cover of the headlamps: clear, but it mirrors the surroundings (9575, 2772)
  lensClear: () => once('lensClear', () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.22, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false })),
  reflector: () => once('reflector', () => silver(new THREE.MeshStandardMaterial({ name: 'reflector', color: 0xe4e7ea, metalness: 1, roughness: 0.08 }), 1.15, 1.5)),
  tailBody: () => once('tailBody', () => new THREE.MeshPhysicalMaterial({ name: 'tailBody', color: 0x86101a, roughness: 0.10, clearcoat: 1, clearcoatRoughness: 0.03 })),
  housingBlack: () => once('housing', () => new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.3, metalness: 0.4 })),
  reflectorDS: () => once('reflectorDS', () => { const m = silver(TM.reflector().clone(), 1.15, 1.5); m.side = THREE.DoubleSide; return m; }),
  aluPolished: () => once('alu', () => silver(new THREE.MeshStandardMaterial({ name: 'aluPolished', color: 0xe9ebee, metalness: 1, roughness: 0.11 }), 1.15, 1.3)),   // polished dually wheels
  wheelBowl: () => once('wheelBowl', () => silver(new THREE.MeshStandardMaterial({ name: 'wheelBowl', color: 0xe9ebee, metalness: 1, roughness: 0.20, side: THREE.DoubleSide }), 1.25, 1.08, 0.24)),   // deep rear wheels: satin, and lit from all round inside (9458, 2824, 5683). A plain mirror shows only the dark there
  capChrome: () => once('capChrome', () => silver(new THREE.MeshStandardMaterial({ name: 'capChrome', color: 0xf4f6f9, metalness: 1, roughness: 0.10 }), 1.4, 1.5, 0.08)),   // hub cap and lug covers inside that bowl
  mirrorCap: () => once('mirrorCap', () => silver(new THREE.MeshStandardMaterial({ name: 'mirrorCap', color: 0x343538, metalness: 1, roughness: 0.10 }), 1.15, 1.3)),   // gloss black: the polished wheels' shader keeps the sun on its edges from flaring
  aluPolishedDS: () => once('aluDS', () => { const m = silver(TM.aluPolished().clone(), 1.15, 1.3); m.name = 'aluPolishedDS'; m.side = THREE.DoubleSide; return m; }),      // a bare clone() has none of the silver shader: it mirrored brown and flared in the sun
  sidewall: () => once('sidewall', () => {
    const t = michelinSidewall();
    // black-on-black: no colour difference at all; ~0.5 mm relief (bump only) and a
    // slightly glossier letter surface, so it reads only up close at a grazing angle
    return new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 1, roughnessMap: t.rough, bumpMap: t.bump, bumpScale: 0.06, side: THREE.DoubleSide });
  }),
  grilleMesh: () => once('grilleMesh', () => {
    const t = grilleTexture();
    return new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.4, metalness: 0.5, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide });
  }),
  amberLens: () => mat('amberLens'),
  redLens: () => mat('redLens'),
  // seat upholstery (seats.js): UVs in metres across / along the panel
  seatTan: () => once('seatTan', () => seatLeather('tan', { sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x857868) })),
  seatPerf: () => once('seatPerf', () => seatLeather('perf', { sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x857868) })),
  seatBlack: () => once('seatBlack', () => seatLeather('black', { sheen: 0.45, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x50535a) })),   // charcoal with a soft sheen, never a hole (7874, 5490)
  threadLight: () => once('threadLight', () => new THREE.MeshStandardMaterial({ color: 0xaeaca4, roughness: 0.8 })),
  threadDark: () => once('threadDark', () => new THREE.MeshStandardMaterial({ color: 0x3a3129, roughness: 0.85 })),
  postChrome: () => once('postChrome', () => new THREE.MeshStandardMaterial({ name: 'postChrome', color: 0xd6d8db, metalness: 0.72, roughness: 0.16 })),   // headrest posts: bright whatever stands around them (5488)
  seatPlastic: () => once('seatPlastic', () => new THREE.MeshStandardMaterial({ color: 0x2b2c2f, roughness: 0.60 })),
  webbing: () => once('webbing', () => new THREE.MeshStandardMaterial({ map: webbingTex(), roughness: 0.82, side: THREE.DoubleSide })),
  buckleRed: () => once('buckleRed', () => new THREE.MeshStandardMaterial({ color: 0xc4161c, roughness: 0.42 })),
};

/**
 * Lariat seat leather. Grain: fine flat pebble of about 1.3 mm, barely raised (the owner found a coarser one too textured).
 * Perforation read off photo 7874: 1 mm holes on a square 4.1 mm grid turned 45° to the seat, with a hole left out along
 * short diagonals (8 / 5+2 / 5+2 runs), which repeats every 17.4 mm across and 34.8 mm along the seat.
 */
function seatLeather(kind, extra = {}) {
  const P = 0.0041, TU = 3 * 3 * Math.SQRT2 * P, TV = 2 * 6 * Math.SQRT2 * P, W = kind === 'perf' ? 512 : 256, H = Math.round((W * TV) / TU), base = kind === 'black' ? [45, 45, 48] : [172, 146, 117], n = makeNoise(151), perf = kind === 'perf', k = W / TU, mask = perf ? new Float32Array(W * H) : null;
  if (perf) {
    const GAP = [[8, 11], [4, 7, 10], [0, 3, 6]], R = 0.00052 * k;
    for (let r = -40; r < 40; r++) for (let c = -40; c < 40; c++) {
      const r3 = ((r % 3) + 3) % 3, q = (((c - (r - r3)) % 12) + 12) % 12; if (GAP[r3].includes(q)) continue;
      const x = ((c + r) / Math.SQRT2) * P * k, y = ((c - r) / Math.SQRT2) * P * k; if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue;
      for (let j = Math.floor(y - R - 2); j <= y + R + 2; j++) for (let i = Math.floor(x - R - 2); i <= x + R + 2; i++) { const d = Math.hypot(i + 0.5 - x, j + 0.5 - y), m = Math.min(1, Math.max(0, (R + 0.9 - d) / 1.8)), a = ((j % H) + H) % H * W + (((i % W) + W) % W); if (m > mask[a]) mask[a] = m; }
    }
  }
  const s = generateSet('seat_' + kind, W, H, (u, v, x, y) => {
    const peb = Math.min(1, Math.abs(fbm(n, u, v, { freqX: 40, freqY: 53, octaves: 2 })) * 3.2), h = mask ? mask[y * W + x] : 0, t = (0.975 + peb * 0.03) * (1 - 0.86 * h);
    return [base[0] * t, base[1] * t, base[2] * t, peb * 0.35 * (1 - h) - h * 0.55, kind === 'black' ? 0.50 + 0.06 * (1 - peb) : 0.60 + 0.05 * (1 - peb) + 0.3 * h];
  }, { normalStrength: W / 512 });
  for (const t of [s.map, s.normalMap, s.roughnessMap]) { t.repeat.set(1 / TU, 1 / TV); t.anisotropy = 16; }
  return new THREE.MeshPhysicalMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, normalScale: new THREE.Vector2(0.22, 0.22), ...extra });
}
/** belt webbing: U across (0..1), V along in metres */
function webbingTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#1d1e20'; g.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.28)'; g.fillRect(i * 8, 0, 3, 64); }
  for (let j = 0; j < 16; j++) { g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(0, j * 4, 128, 1.4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1, 40); return t;
}

/** Michelin LTX sidewall: U around the circumference, V radial (0 rim → 1 tread). Bump + roughness only. */
function michelinSidewall() {
  return once('michelin', () => {
    const W = 4096, H = 256;                           // ~0.5 mm/px around, 0.7 mm/px radially
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const b = mk(), r = mk();
    const gb = b.getContext('2d'), gr = r.getContext('2d');
    gb.fillStyle = '#000'; gb.fillRect(0, 0, W, H);
    gr.fillStyle = 'rgb(219,219,219)'; gr.fillRect(0, 0, W, H);          // matte rubber (0.86)
    for (const y of [22, 27, 236, 241]) { gb.fillStyle = '#666'; gb.fillRect(0, y, W, 2); }   // fine concentric ribs
    gb.filter = 'blur(1px)';
    const sx = 0.70 / 0.51;                            // undo the radial/circumferential texel aspect
    const yc = H * 0.62;                               // upper sidewall, near the shoulder
    const txt = (str, x, size, bump = '#fff') => {
      for (const [ctx, col] of [[gb, bump], [gr, 'rgb(189,189,189)']]) {      // letters slightly glossier (0.74)
        ctx.save(); ctx.translate(x, yc); ctx.scale(sx, 1);
        ctx.font = `bold ${size}px "Arial Black", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = col; ctx.fillText(str, 0, 0); ctx.restore();
      }
    };
    // MICHELIN ≈ 28 mm caps, LTX ≈ 20 mm, size/load line ≈ 8 mm
    for (const u of [0.1, 0.6]) {
      txt('MICHELIN', W * u, 56);
      txt('LTX A/T2', W * (u + 0.17), 40, '#ddd');
      txt('LT245/75R17  121/118R  LOAD RANGE E', W * (u + 0.33), 16, '#bbb');
    }
    const bump = new THREE.CanvasTexture(b); bump.anisotropy = 8;
    const rough = new THREE.CanvasTexture(r); rough.anisotropy = 8;
    return { bump, rough };
  });
}

/** Lariat grille insert: dense dark trapezoid mesh (alpha). */
function grilleTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#000';
  const cw = 32, ch = 21;
  for (let row = 0; row < 256 / ch + 1; row++) {
    for (let col = -1; col < 512 / cw + 1; col++) {
      const x = col * cw + (row % 2) * cw / 2, y = row * ch;
      g.beginPath();
      g.moveTo(x + 4, y + 4); g.lineTo(x + cw - 4, y + 4); g.lineTo(x + cw - 7, y + ch - 3); g.lineTo(x + 7, y + ch - 3);
      g.closePath(); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2.2);
  return t;
}

/** Decal helpers (transparent canvas) → MeshStandardMaterial. */
export function decalMat(key, w, h, draw, { metal = 0.0, rough = 0.4, emissive = null } = {}) {
  return once('dm_' + key, () => {
    const t = decalTexture('truck_' + key, w, h, draw);
    const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, metalness: metal, roughness: rough, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveMap = t; m.emissiveIntensity = 0; }
    return m;
  });
}

export function fordOvalMat() {      // nearly black navy, a thin double silver line inside the edge (9575)
  return decalMat('fordOval', 512, 200, (g, w, h) => {
    const el = (d) => { g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - d, h / 2 - d * 0.9, 0, 0, Math.PI * 2); };
    g.fillStyle = '#0c1834'; el(1); g.fill(); g.strokeStyle = '#dfe2e6'; g.lineWidth = 4.4; el(8); g.stroke(); g.lineWidth = 4.8; el(21); g.stroke();
    g.save(); g.translate(w / 2, h / 2); g.scale(1.16, 1.16); g.translate(-w / 2, -h / 2 - 2); drawFordScript(g, w, h, '#f1f3f5'); g.restore();
  }, { metal: 0.12, rough: 0.2 });
}

/** "Ford" script drawn as strokes (no font dependency — identical on every platform). */
export function drawFordScript(g, w, h, color = '#ffffff') {
  g.save();
  g.translate(w / 2 - 256, h / 2 - 100);
  g.transform(1, 0, -0.18, 1, 18, 0);                    // script slant
  g.strokeStyle = color; g.fillStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  const S = (lw, f) => { g.lineWidth = lw; g.beginPath(); f(); g.stroke(); };
  // F: looped swash top bar, stem with a tail, short crossbar
  S(15, () => { g.moveTo(178, 92); g.bezierCurveTo(140, 92, 132, 60, 168, 54); g.bezierCurveTo(200, 48, 240, 60, 268, 50); g.bezierCurveTo(280, 46, 288, 50, 282, 58); });
  S(17, () => { g.moveTo(226, 58); g.bezierCurveTo(222, 92, 214, 128, 196, 146); g.bezierCurveTo(184, 158, 164, 156, 160, 146); });
  S(13, () => { g.moveTo(206, 104); g.bezierCurveTo(218, 100, 232, 99, 246, 100); });
  // o
  S(14, () => { g.ellipse(268, 124, 17, 21, 0.25, 0, Math.PI * 2); });
  // r: entry, stem, shoulder
  S(13, () => { g.moveTo(286, 118); g.bezierCurveTo(296, 108, 304, 106, 304, 116); g.lineTo(298, 146); });
  S(12, () => { g.moveTo(301, 124); g.bezierCurveTo(310, 106, 326, 102, 334, 112); });
  // d: bowl + tall ascender curling forward at the top, exit stroke
  S(14, () => { g.ellipse(352, 126, 17, 20, 0.25, 0, Math.PI * 2); });
  S(15, () => { g.moveTo(372, 146); g.bezierCurveTo(374, 120, 380, 86, 392, 62); g.bezierCurveTo(398, 50, 384, 44, 376, 56); });
  S(12, () => { g.moveTo(370, 146); g.bezierCurveTo(378, 152, 390, 150, 398, 140); });
  g.restore();
}

/** Stamped "SUPER DUTY" in body colour — rendered as a subtle lighter glossy layer. */
export function superDutyStampMat() {
  return decalMat('sdstamp', 1024, 128, (g, w, h) => {
    g.font = '900 96px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(70,92,130,0.55)'; g.fillText('SUPER DUTY', w / 2, h / 2 + 4);
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillText('SUPER DUTY', w / 2 + 3, h / 2 + 8);
  }, { metal: 0.6, rough: 0.25 });
}

export function dashSuperDutyMat() {
  return decalMat('dashsd', 1024, 64, (g, w, h) => {
    g.font = 'italic 900 50px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(214,218,224,0.55)'; g.fillText('SUPER DUTY', w / 2, h / 2 + 4);
    g.fillStyle = 'rgba(14,14,16,0.96)'; g.fillText('SUPER DUTY', w / 2, h / 2 + 1);
  }, { metal: 0.5, rough: 0.35 });
}

export function plateMat(text = 'SIM 350') {   // generic placeholder plate
  return once('plate_' + text, () => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, '#2d4a7d'); grd.addColorStop(0.55, '#6d8fb8'); grd.addColorStop(1, '#d9c6a0');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = '#1b1b1b'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 244);
    g.font = 'bold 34px Arial'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('TRUCK CAMPER SIM', 256, 48);
    g.font = 'bold 120px "Arial Narrow", Arial, sans-serif'; g.fillStyle = '#10233f'; g.fillText(text, 256, 178);
    
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.2 });
  });
}
