// Truck-local materials and canvas decals (badges, lettering, grille mesh).
import { drawFordOval } from './ford-oval.js';
import { LENS } from './bedside.js';
import { OUTSIDE, INSIDE } from '../core/lightzones.js';
import { trick, SILVER, PAINT, GLASS } from '../core/tricks.js';
import * as THREE from 'three';
import { mat } from '../core/materials.js';
import { decalTexture, farSet } from '../core/textures.js';
import { rng } from '../core/noise.js';

const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) { const m = f(); if (m.isMaterial) m.name ||= k; cache.set(k, m); } return cache.get(k); };   // named: lightzones.js finds the glass by name

/**
 * Mirror brightwork: reflects the real scene environment (so it has sharp trees, sky gaps and
 * dark ground, and follows the time of day) but as neutral silver, not tinted by the forest.
 * The sun's punctual specular is capped below the bloom threshold: no white flares off a lip.
 */
const silver = (m, contrast = 1.25, gain = 1.35, bowl = 0) => trick(m, SILVER, [contrast - 1, gain, bowl]);      // bowl: share of the light that has gone round inside a polished bowl. It comes in from where the viewer looks in

/** Car paint: mirror-smooth clear coat over a metallic base with fine blue flakes (core/tricks.js). */
const glossyCoat = (m) => trick(m, PAINT, [1.5, 0.12, 0.7]);      // the blue of the sky stays in the coat and the flakes sparkle: "is the blue sparkle gone in the paint on the truck? that looked really nice and real" (user)

/**
 * Window glass: what you see through it fades with the tint, but the reflection on top does not. (Plain alpha
 * blending dims both, which is why tinted windows read as black holes.) Seen from inside, the reflection is faint.
 */
function glaze(m, gain = 1.8, back = 1) {      // back: how much of the tint counts for someone looking out
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  return trick(m, GLASS, [gain, back]);
}

/**
 * Same material, lit as an outdoor surface on its front faces. The cab's light zone is a plain box that reaches past the
 * leaned-in greenhouse, which made its outside mirror the dark cabin instead of the sky and trees.
 */
export function outdoors(m) {
  const c = m.clone(); c.userData = { ...m.userData, unique: true, room: OUTSIDE }; delete c.userData.lzPatched;
  if (Object.hasOwn(m, 'customProgramCacheKey')) { c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; }
  return c;
}

/** Same material, always lit as part of the cab: for the dash's far edge, which runs on under the windshield past the zone's box. */
export function indoors(m) {
  const c = m.clone(); c.userData = { ...m.userData, unique: true, room: INSIDE }; delete c.userData.lzPatched;
  if (Object.hasOwn(m, 'customProgramCacheKey')) { c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; }
  return c;
}

export const TM = {
  // Read where the photos show the paint in the shade with only dark trees in its coat (9458, 1957 and 9575, fender; linear light): red 0.02 to 0.5 %, green 0.1 to 0.7 %, blue 0.6 to 1.2 %.
  // Everything lighter on it is the coat's mirror image. specularIntensity 0: the base coat has no gloss of its own under the clear one; it had laid a grey haze over the whole truck,
  // six times as bright as the paint itself. In the sun the metal in it lights up blue (2772, 6810). DoubleSide: body shells are single surfaces.
  paint: () => once('paint', () => glossyCoat(new THREE.MeshPhysicalMaterial({ color: 0x101d36, metalness: 0.6, specularIntensity: 0, roughness: 0.40, clearcoat: 1, clearcoatRoughness: 0.025, side: THREE.DoubleSide }))),
  blackOut: () => once('blackOut', () => outdoors(new THREE.MeshStandardMaterial({ name: 'blackOut', color: 0x0c0c0d, roughness: 0.45, metalness: 0.15 }))),
  // cab and front clip: panels inside or next to the cab's light-zone box
  paintOut: () => once('paintOut', () => outdoors(TM.paint())),
  // bed side panels sit behind the flare skin where they cross at a grazing angle
  jamb: () => once('jamb', () => new THREE.MeshStandardMaterial({ name: 'jamb', color: 0x0b0f18, roughness: 0.38, metalness: 0.25, side: THREE.DoubleSide })),      // painted posts and sills in the shade of the door openings: near black in every photo (5491, 7874)
  paintBack: () => once('paintBack', () => { const m = glossyCoat(TM.paint().clone()); m.polygonOffset = true; m.polygonOffsetFactor = 2; m.polygonOffsetUnits = 4; return m; }),
  chromeDS: () => once('chromeDS', () => { const m = silver(TM.chrome().clone()); m.name = 'chromeDS'; m.side = THREE.DoubleSide; return m; }),
  texBlackDS: () => once('texBlackDS', () => new THREE.MeshStandardMaterial({ color: 0x2b2a28, roughness: 0.82, side: THREE.DoubleSide })),
  trim: () => mat('truckBlackTrim'),
  gloss: () => mat('truckBlackGloss'),
  chrome: () => once('chrome', () => silver(new THREE.MeshStandardMaterial({ name: 'chrome', color: 0xf4f6f9, metalness: 1, roughness: 0.08 }))),   // mirror brightwork
  rubber: () => mat('rubberBlack'),
  // textured black plastic (bumper lower, cladding): really a dark, faintly warm grey (6070 37,37,36; 0232 37,37,35); any darker and only the blue sky on it is left
  texBlack: () => once('texBlack', () => new THREE.MeshStandardMaterial({ color: 0x2b2a28, roughness: 0.82 })),
  charcoal: () => once('charcoal', () => outdoors(new THREE.MeshStandardMaterial({ name: 'charcoal', color: 0x2c2d30, roughness: 0.56 }))),   // moulded grey of the fender vent and its figures (0230)
  badgeSilver: () => once('badgeSilver', () => outdoors(new THREE.MeshStandardMaterial({ name: 'badgeSilver', color: 0xd9dadb, metalness: 0.3, roughness: 0.34 }))),   // satin silver: stays light whatever it reflects (5484, 1957)
  badgeChrome: () => once('badgeChrome', () => outdoors(new THREE.MeshStandardMaterial({ name: 'badgeChrome', color: 0xeceef0, metalness: 0.88, roughness: 0.12, side: THREE.DoubleSide }))),   // plated plastic: keeps some light of its own, so the figures read against it (2772, 9458)
  figureBlack: () => once('figureBlack', () => outdoors(new THREE.MeshStandardMaterial({ name: 'figureBlack', color: 0x1b1c1e, roughness: 0.55 }))),
  badgeRed: () => once('badgeRed', () => outdoors(new THREE.MeshPhysicalMaterial({ name: 'badgeRed', color: 0xd23a36, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.15 }))),
  decalSilver: () => once('decalSilver', () => new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.38, metalness: 0.35 })),
  decalGrey: () => once('decalGrey', () => new THREE.MeshStandardMaterial({ color: 0x5f5c5d, roughness: 0.42, metalness: 0.2 })),
  decalRedDark: () => once('decalRedDark', () => outdoors(new THREE.MeshPhysicalMaterial({ name: 'decalRedDark', color: 0x6d0406, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.15 }))),
  satinBlack: () => once('satinBlack', () => new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.42, metalness: 0.2 })),
  underbody: () => once('underbody', () => new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.75, metalness: 0.3 })),
  frameBlack: () => once('frameBlack', () => new THREE.MeshStandardMaterial({ color: 0x272726, roughness: 0.60, metalness: 0.15 })),      // black paint in the open is a dark grey: a tenth of the pale floor beside it (0232); any blacker and hitch and brackets were holes (5911)
  exhaust: () => once('exhaust', () => new THREE.MeshStandardMaterial({ color: 0x6b6b68, roughness: 0.5, metalness: 0.8 })),
  exhaustTip: () => once('exhaustTip', () => new THREE.MeshStandardMaterial({ color: 0xbfbab2, roughness: 0.25, metalness: 1 })),
  linerBlack: () => once('liner', () => new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.95 })),
  bedliner: () => once('bedliner', () => new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.96 })),
  // Privacy-tinted side/rear glass and lightly tinted windshield
  glassTint: () => once('glassTint', () => glaze(new THREE.MeshPhysicalMaterial({ color: 0x0b0d0f, roughness: 0.04, transparent: true, opacity: 0.8, clearcoat: 1, clearcoatRoughness: 0.015, depthWrite: false }))),
  glassFront: () => once('glassFront', () => glaze(new THREE.MeshPhysicalMaterial({ color: 0x1b2427, roughness: 0.03, transparent: true, opacity: 0.3, clearcoat: 1, clearcoatRoughness: 0.015, depthWrite: false, side: THREE.DoubleSide }))),
  glassPrivacy: () => once('glassPrivacy', () => { const m = glaze(new THREE.MeshPhysicalMaterial({ color: 0x07090a, roughness: 0.03, transparent: true, opacity: 0.955, clearcoat: 1, clearcoatRoughness: 0.015, side: THREE.DoubleSide }), 1.8, 0.618); m.userData.baseOpacity = 0.82; return m; }),      // writes its depth: the ambient shadow (ao.js) goes by the depth picture and drew the seats behind the pane over its mirror image. baseOpacity: for the bake (scripts/gi/bake.mjs), which takes anything denser than 0.95 for a wall and would keep the daylight out of the back of the cab
  glassSide: () => once('glassSide', () => glaze(new THREE.MeshPhysicalMaterial({ color: 0x101416, roughness: 0.03, transparent: true, opacity: 0.20, clearcoat: 1, clearcoatRoughness: 0.015, depthWrite: false, side: THREE.DoubleSide }))),
  lampLens: () => once('lampLens', () => glaze(new THREE.MeshPhysicalMaterial({ color: 0xc8ccd0, roughness: 0.03, transparent: true, opacity: 0.045, clearcoat: 1, clearcoatRoughness: 0.015, depthWrite: false, side: THREE.DoubleSide }))),      // cover of the headlamps: clear, but it mirrors the surroundings (9575, 2772)
  lensClear: () => once('lensClear', () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.22, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false })),
  reflector: () => once('reflector', () => silver(new THREE.MeshStandardMaterial({ name: 'reflector', color: 0xe4e7ea, metalness: 1, roughness: 0.08 }), 1.15, 1.5)),
  /**
   * What is behind the tail lamp's lenses, brightness only (the red is the lens's own): mirrors at the corner that light up, a dark hollow beside them toward the inside, in it a ribbed patch (6070 from behind; 6810, 2824,
   * 5683 from the side). The upper lens from behind is inferred from the lower one. Painted flat red the lamp had no depth. Lies on the lenses by LENS in bedside.js; s, y in metres as there.
   */
  tailInside: () => decalTexture('tailInside', 384, 512, (g, W, H) => {
    const X = (s) => (s - LENS.s0) / (LENS.s1 - LENS.s0) * W, Y = (y) => H - (y - LENS.y0) / (LENS.y1 - LENS.y0) * H, tone = (v) => `rgb(${v},${v},${v})`, area = (P, v) => { g.fillStyle = typeof v === 'number' ? tone(v) : v; g.beginPath(); P.forEach(([s, y], i) => g[i ? 'lineTo' : 'moveTo'](X(s), Y(y))); g.closePath(); g.fill(); };
    const fade = (s0, y0, s1, y1, ...stops) => { const f = g.createLinearGradient(X(s0), Y(y0), X(s1), Y(y1)); stops.forEach((v, i) => f.addColorStop(i / (stops.length - 1), tone(v))); return f; };
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    for (const [y0, y1, k] of [[0.910, 1.110, 1], [1.216, 1.338, 0.62]]) {
      const h = (y1 - y0) / k, up = (q) => y0 + q * k;
      area([[-0.385, y0], [-0.040, y0], [-0.040, y1], [-0.385, y1]], fade(-0.385, y0, -0.225, y0, 96, 118, 132, 118));                                     // the hollow
      for (const d of [0.006, 0.004, 0.002, 0]) { g.globalAlpha = d ? 0.35 : 1; area([[-0.349 - d, up(0.036) - d], [-0.322 + d, up(0.036) - d], [-0.328 + d, up(0.105) + d], [-0.343 - d, up(0.105) + d]], fade(0, up(0.036), 0, up(0.115), 255, 235, 120)); }      // a patch that lights up, soft at its edges
      for (let y = up(0.037); y < up(0.100); y += 0.0032) area([[-0.351, y], [-0.320, y], [-0.320, y + 0.0009], [-0.351, y + 0.0009]], 'rgba(60,60,60,0.55)');      // its ribs
      area([[-0.281, up(0.022)], [-0.150, up(0.022)], [-0.150, y1], [-0.249, y1], [-0.249, up(0.068)], [-0.281, up(0.040)]], fade(0, y0, 0, y1, 205, 255, 236, 214));      // the mirror round the corner, its lower inner end cut off at a slant
      area([[-0.150, y0], [-0.040, y0], [-0.040, y1], [-0.150, y1]], fade(-0.150, y0, -0.040, y0, 216, 196, 238, 206, 172)); for (const [s, v] of [[-0.1500, 118], [-0.0915, 110], [-0.0480, 120]]) area([[s - 0.0013, y0], [s + 0.0013, y0], [s + 0.0013, y1], [s - 0.0013, y1]], v);      // the side: upright mirrors with dark seams between them
      area([[-0.385, y0], [-0.040, y0], [-0.040, y0 + 0.006], [-0.385, y0 + 0.006]], 112);
    }
  }),
  tailBody: () => once('tailBody', () => new THREE.MeshPhysicalMaterial({ name: 'tailBody', color: 0x86101a, roughness: 0.10, clearcoat: 1, clearcoatRoughness: 0.03 })),
  housingBlack: () => once('housing', () => new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.3, metalness: 0.4 })),
  reflectorDS: () => once('reflectorDS', () => { const m = silver(TM.reflector().clone(), 1.15, 1.5); m.side = THREE.DoubleSide; return m; }),
  aluPolished: () => once('alu', () => silver(new THREE.MeshStandardMaterial({ name: 'aluPolished', color: 0xe9ebee, metalness: 1, roughness: 0.11 }), 1.15, 1.3)),   // polished dually wheels
  wheelBowl: () => once('wheelBowl', () => silver(new THREE.MeshStandardMaterial({ name: 'wheelBowl', color: 0xe9ebee, metalness: 1, roughness: 0.20, side: THREE.DoubleSide }), 1.25, 1.08, 0.24)),   // deep rear wheels: satin, and lit from all round inside (9458, 2824, 5683). A plain mirror shows only the dark there
  capChrome: () => once('capChrome', () => silver(new THREE.MeshStandardMaterial({ name: 'capChrome', color: 0xf4f6f9, metalness: 1, roughness: 0.10 }), 1.4, 1.5, 0.08)),   // hub cap and lug covers inside that bowl
  capBarrel: () => once('capBarrel', () => silver(new THREE.MeshStandardMaterial({ name: 'capBarrel', color: 0xf4f6f9, metalness: 1, roughness: 0.09 }), 1.45, 1.7, 0.24)),   // the cap's side, deep in the bowl: it mirrors the bright bowl round it. With the cap's own chrome it was a black ring (owner, 824)
  mirrorCap: () => once('mirrorCap', () => silver(new THREE.MeshStandardMaterial({ name: 'mirrorCap', color: 0x343538, metalness: 1, roughness: 0.20 }), 1.15, 1.3)),   // gloss black, its highlights broad and soft (2772, 6271): smoother, the woods broke up into fine streaks on its bends; the polished wheels' shader keeps the sun on its edges from flaring
  aluPolishedDS: () => once('aluDS', () => { const m = silver(TM.aluPolished().clone(), 1.15, 1.3); m.name = 'aluPolishedDS'; m.side = THREE.DoubleSide; return m; }),      // a bare clone() has none of the silver shader: it mirrored brown and flared in the sun
  // black on black: the lettering is a shade lighter than its field and hardly raised (6271, 0230; owner: "no white logos", "way too 3d and large")
  sidewall: () => once('sidewall', () => { const t = michelinSidewall(); return new THREE.MeshStandardMaterial({ name: 'sidewall', color: 0x45413c, roughness: 0.90, map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.5, 0.5) }); }),      // dusty rubber: a warm charcoal, 0.15 to 0.25 of the concrete beside it (0230, 9575)
  grilleMesh: () => once('grilleMesh', () => {
    const t = grilleTexture();
    return new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.4, metalness: 0.5, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide });
  }),
  amberLens: () => mat('amberLens'),
  redLens: () => mat('redLens'),
  // seat upholstery (seats.js): UVs in metres across / along the panel
  seatTan: () => once('seatTan', () => seatLeather('tan', { sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x857868) })),
  seatPerf: () => once('seatPerf', () => seatLeather('perf', { sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x857868) })),
  seatBlack: () => once('seatBlack', () => seatLeather('black', { sheen: 0.18, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x535458) })),   // charcoal with a soft sheen, never a hole (7874, 5490)
  threadLight: () => once('threadLight', () => new THREE.MeshStandardMaterial({ color: 0x75736e, roughness: 0.8 })),
  threadDark: () => once('threadDark', () => new THREE.MeshStandardMaterial({ color: 0x3a3129, roughness: 0.85 })),
  postChrome: () => once('postChrome', () => new THREE.MeshStandardMaterial({ name: 'postChrome', color: 0xd6d8db, metalness: 0.72, roughness: 0.16 })),   // headrest posts: bright whatever stands around them (5488)
  seatPlastic: () => once('seatPlastic', () => new THREE.MeshStandardMaterial({ color: 0x2b2b2d, roughness: 0.60 })),
  webbing: () => once('webbing', () => new THREE.MeshStandardMaterial({ map: webbingTex(), roughness: 0.82, side: THREE.DoubleSide })),
  buckleRed: () => once('buckleRed', () => new THREE.MeshStandardMaterial({ color: 0xc4161c, roughness: 0.42 })),
};

/**
 * Lariat seat leather. Grain: fine flat pebble of about 1.3 mm, barely raised (the owner found a coarser one too textured).
 * Perforation read off photo 7874: 1 mm holes on a square 4.1 mm grid turned 45° to the seat, with a hole left out along
 * short diagonals (8 / 5+2 / 5+2 runs), which repeats every 17.4 mm across and 34.8 mm along the seat.
 */
function seatLeather(kind, extra = {}) {
  const P = 0.0041, TU = 3 * 3 * Math.SQRT2 * P, TV = 2 * 6 * Math.SQRT2 * P, W = kind === 'perf' ? 512 : 256, H = Math.round((W * TV) / TU), s = farSet('seat_' + kind, W, H, 'seatLeather', [kind, W, H, P, W / TU]);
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

/**
 * Sidewall of the Michelin LTX A/T2, u once round, v from the rim (0) to the tread (1), after 6271 and 0230: twice the maker's name with his figure in a darker, finely ribbed field, between them twice LTX A/T2 in
 * outlined letters, small print nearer to the rim. The names stand in a band 30.0 to 33.7 cm from the axle between two fine rings, well inside the shoulder with its own three (6271 unrolled through its camera; owner, 818). Half a millimetre to the point. All of it lies in the picture; its relief is worked out only where something is printed.
 */
function michelinSidewall() {
  return once('michelin', () => {
    const W = 4096, H = 256, R0 = 0.2219, DR = 0.1781, V = (r) => (r - R0) / DR, squeeze = (v) => (DR / H) / (2 * Math.PI * (R0 + DR * v) / W), blank = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, tone = blank(), high = blank(), t = tone.getContext('2d'), h = high.getContext('2d', { willReadFrequently: true });      // V: from metres off the axle (wheels.js, sideGeo); squeeze: how many times higher than wide a point is there
    t.fillStyle = '#e6e6e6'; t.fillRect(0, 0, W, H); h.fillStyle = '#404040'; h.fillRect(0, 0, W, H);
    const boxes = [], at = (v) => H * (1 - v), both = (f) => { f(t, 0); f(h, 1); };
    const print = (u, v, str, size, { font = '"Arial Black", Arial, sans-serif', weight = 'bold', wide = 1, outline = false } = {}) => { const x = W * u, y = at(v); both((g, k) => { g.save(); g.translate(x, y); g.scale(squeeze(v) * wide, 1); g.font = `${weight} ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (outline) { g.fillStyle = k ? '#4a4a4a' : '#dcdcdc'; g.fillText(str, 0, 0); g.lineWidth = 2.2; g.strokeStyle = k ? '#a0a0a0' : '#ffffff'; g.strokeText(str, 0, 0); } else { g.fillStyle = k ? '#a0a0a0' : '#ffffff'; g.fillText(str, 0, 0); } g.restore(); }); t.font = `${weight} ${size}px ${font}`; const w = t.measureText(str).width * squeeze(v) * wide; boxes.push([x - w / 2 - 6, y - size * 0.6, w + 12, size * 1.2]); };
    for (const [q, a] of [[0.3000, '#cdcdcd'], [0.3370, '#cdcdcd'], [0.3445, '#d2d2d2'], [0.3475, '#d2d2d2'], [0.3505, '#d2d2d2']]) { const y = Math.round(at(V(q))); t.fillStyle = a; t.fillRect(0, y - 1, W, 2); h.fillStyle = '#6a6a6a'; h.fillRect(0, y - 1, W, 2); boxes.push([0, y - 4, W, 8]); }
    for (const u of [0.13, 0.63]) {
      const x0 = W * (u - 0.082), x1 = W * (u + 0.082), y0 = at(V(0.3365)), y1 = at(V(0.3005));      // the field: ribs run toward the axle, its ends are cut at a slant
      both((g, k) => { g.save(); g.beginPath(); g.moveTo(x0 + 14, y0); g.lineTo(x1, y0); g.lineTo(x1 - 14, y1); g.lineTo(x0, y1); g.closePath(); g.clip(); g.fillStyle = k ? '#303030' : '#b4b4b4'; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = k ? '#444444' : '#bebebe'; for (let x = x0; x < x1; x += 4) g.fillRect(x, y0, 2, y1 - y0); g.restore(); });
      boxes.push([x0, y0 - 2, x1 - x0, y1 - y0 + 4]); print(u + 0.013, V(0.3190), 'MICHELIN', 48, { wide: 1.33 });
      // the figure made of tyres, walking: a stack of rounds
      both((g, k) => { g.save(); g.translate(W * (u - 0.066), at(V(0.3185))); g.scale(squeeze(V(0.3185)), 1); g.fillStyle = k ? '#a0a0a0' : '#ffffff'; for (const [x, y, a, b] of [[0, -21, 7, 7], [0, -10, 9, 5], [0, -2, 11, 5.5], [0, 7, 10, 5.5], [-12, -9, 5, 4], [-16, -16, 4, 5], [12, -3, 5, 4], [15, 4, 4, 4], [-6, 17, 5, 7], [7, 16, 5, 7]]) { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); } g.restore(); });
    }
    for (const u of [0.38, 0.88]) { print(u, V(0.3190), 'LTX A/T', 44, { outline: true, wide: 1.92 }); print(u + 0.0710, V(0.3245), '2', 34, { outline: true, wide: 1.25 }); }
    for (const [u, str] of [[0.29, 'LT245/75R17'], [0.47, '121/118S  M+S'], [0.79, 'LT245/75R17'], [0.97, 'LOAD RANGE E']]) print(u, V(0.2595), str, 17, { font: 'Arial, sans-serif', weight: 'normal' });
    // the road's dust: thickest under the blocks, thinner toward the rim, in blotches, with fine scratches (1957, 6271, 0230)
    { const R = rng(88), g = t.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,248,236,0.55)'); g.addColorStop(0.45, 'rgba(255,248,236,0.12)'); g.addColorStop(1, 'rgba(255,248,236,0)'); t.fillStyle = g; t.fillRect(0, 0, W, H);
      const pale = '255,248,236', dark = '70,68,66', spot = (a) => `rgba(${R() < 0.55 ? pale : dark},${a})`;
      for (let i = 0; i < 1100; i++) { t.fillStyle = spot(0.012 + 0.030 * R()); t.beginPath(); t.ellipse(R() * W, H * R(), 8 + 46 * R() ** 2, 4 + 15 * R(), (R() - 0.5) * 0.9, 0, 7); t.fill(); }      // blotches
      for (let i = 0; i < 1000; i++) { const x = R() * W, y = H * (0.05 + 0.9 * R()), a = (R() - 0.5) * 2.4, l = 8 + 60 * R() ** 2; t.strokeStyle = spot(0.06 + 0.14 * R() ** 2); t.lineWidth = 0.7 + 0.7 * R(); t.beginPath(); t.moveTo(x, y); t.quadraticCurveTo(x + l * 0.5 * Math.cos(a), y + l * 0.35 * Math.sin(a) + 5 * (R() - 0.5), x + l * Math.cos(a), y + l * 0.5 * Math.sin(a)); t.stroke(); }      // scratches from gravel, every way
      for (let i = 0; i < 60; i++) { t.fillStyle = spot(0.03 + 0.05 * R()); t.fillRect(R() * W, H * (0.06 + 0.75 * R()), 120 + 700 * R(), 1 + R()); } }      // scuffs that run round
    // relief: slope of the height picture, only inside the printed places
    const n = document.createElement('canvas'); n.width = W; n.height = H; const g = n.getContext('2d'); g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, W, H);
    for (const [bx, by, bw, bh] of boxes) { const x = Math.max(1, Math.floor(bx)), y = Math.max(1, Math.floor(by)), w = Math.min(W - x - 1, Math.ceil(bw)), q = Math.min(H - y - 1, Math.ceil(bh)), A = h.getImageData(x - 1, y - 1, w + 2, q + 2).data, o = g.createImageData(w, q), s = (w + 2) * 4;
      for (let j = 0, k = 0; j < q; j++) for (let i = 0; i < w; i++, k += 4) { const c = (j + 1) * s + (i + 1) * 4, dx = (A[c - 4] - A[c + 4]) / 160, dy = (A[c + s] - A[c - s]) / 160, l = 127 / Math.hypot(dx, dy, 1); o.data[k] = 128 + dx * l; o.data[k + 1] = 128 + dy * l; o.data[k + 2] = 128 + l; o.data[k + 3] = 255; } g.putImageData(o, x, y); }
    const map = new THREE.CanvasTexture(tone), normalMap = new THREE.CanvasTexture(n); map.colorSpace = THREE.SRGBColorSpace; for (const q of [map, normalMap]) { q.wrapS = THREE.RepeatWrapping; q.anisotropy = 16; } return { map, normalMap };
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

/** the Ford oval (ford-oval.js) as a picture on its blue field; `letters` false: they stand on it as metal */
export const fordOvalMat = (letters = true) => (letters ? decalMat('fordOval', 512, 196, (g, w, h) => drawFordOval(g, w, h), { metal: 0.12, rough: 0.2 }) : once('fordField', () => new THREE.MeshStandardMaterial({ name: 'fordField', map: decalTexture('truck_fordField', 1024, 392, (g, w, h) => drawFordOval(g, w, h, { letters: false })), metalness: 0.12, roughness: 0.14 })));      // a solid face, not a sticker: a sticker is drawn a little nearer than it lies, and from a few steps away that covered the raised letters (user: "too dark")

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
