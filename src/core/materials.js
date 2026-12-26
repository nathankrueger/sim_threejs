// Named PBR material library. Materials are created lazily and SHARED — never
// mutate a shared material for per-object state (e.g. a light glowing); call
// `mat(name).clone()` or `emissiveMat()` for that.
//
// Texture scale: textures are authored to be applied with `uvScale` meters per
// tile — use geom.js `boxUV(...)`/`worldUV` helpers so wood grain etc. stay a
// consistent physical size.
import * as THREE from 'three';
import { trick, CHROME } from './tricks.js';
import * as T from './textures.js';
import { gelGloss } from './gloss.js';

const noSun = (m) => { m.userData.noSun = true; return m; };
const inCamper = (m) => { m.userData.room = 1; return noSun(m); };      // right under the roof's rounded edge the light zones' boxes are too small (lightzones.js)
const lib = new Map();
/** Repeats per authored UV tile, so each offline surface lands at its real size (scripts/tex/gen.mjs): walls and ceiling are mapped at 0.9 / 0.8 m per tile, planks at 2.4 m, wood at 0.6 m. */
const DENSITY = { wallpaper: 0.9 / 0.40, ceilingFelt: 0.8 / 0.40, vinylPlank: 2.4 / 1.24 };

function setRepeat(set, rx, ry) {
  const out = {};
  for (const k of ['map', 'normalMap', 'roughnessMap']) {
    if (!set[k]) continue;
    out[k] = set[k].clone();
    out[k].repeat.set(rx, ry);
    out[k].needsUpdate = true;
  }
  return out;
}

/** a material wearing a texture set at rx × ry repeats */
function scaled(m, set, rx, ry) { return Object.assign(m, setRepeat(set, rx, ry)); }

const defs = {
  // ---------------- camper exterior ----------------
  gelcoat: () => gelGloss(new THREE.MeshPhysicalMaterial({ color: 0xf3f0e8, roughness: 0.55, specularIntensity: 0.35, clearcoat: 1, clearcoatRoughness: 0.035 })),
  gelcoatUnderside: () => new THREE.MeshStandardMaterial({ color: 0xd9d6cc, roughness: 0.6 }),
  trimAluminum: () => new THREE.MeshStandardMaterial({ color: 0xd8d8d4, metalness: 0.9, roughness: 0.32 }),
  vinylInsertWhite: () => new THREE.MeshStandardMaterial({ color: 0xf0efe8, roughness: 0.45 }),
  hatchPlastic: () => new THREE.MeshStandardMaterial({ color: 0xe9e7df, roughness: 0.45 }),
  decalBlack: () => new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.35 }),
  decalCharcoal: () => new THREE.MeshStandardMaterial({ color: 0x2a2b2d, roughness: 0.4 }),
  windowFrameBlack: () => new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.55 }),
  windowFrameCream: () => new THREE.MeshStandardMaterial({ color: 0xcdc8b7, roughness: 0.5 }),
  // Dometic acrylic double-pane: dark tint, glossy, slightly see-through
  acrylicTinted: () => new THREE.MeshPhysicalMaterial({
    color: 0x2a2c2e, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.55,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.4, depthWrite: false,
  }),
  glassClear: () => new THREE.MeshPhysicalMaterial({
    color: 0xdde6ea, roughness: 0.02, transparent: true, opacity: 0.18, envMapIntensity: 1.5, depthWrite: false,
  }),
  glassBlack: () => new THREE.MeshPhysicalMaterial({ color: 0x050607, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 }),
  smokedLid: () => new THREE.MeshPhysicalMaterial({ color: 0x1a1a1c, roughness: 0.08, transparent: true, opacity: 0.72, clearcoat: 1, depthWrite: false }),
  screenMesh: () => new THREE.MeshStandardMaterial({ color: 0x1e1e1e, roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  awningFabric: () => new THREE.MeshStandardMaterial({ color: 0x8d9094, roughness: 0.85, side: THREE.DoubleSide }),
  solarCell: () => new THREE.MeshPhysicalMaterial({ color: 0x0c1830, metalness: 0.2, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 }),
  redLens: () => new THREE.MeshPhysicalMaterial({ color: 0x8a0a0a, roughness: 0.15, transmission: 0, clearcoat: 1 }),
  amberLens: () => new THREE.MeshPhysicalMaterial({ color: 0xc46a00, roughness: 0.15, clearcoat: 1 }),
  clearLens: () => new THREE.MeshPhysicalMaterial({ color: 0xe8edf0, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }),
  rubberBlack: () => new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.92 }),
  plasticBlack: () => new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.5 }),
  plasticBlackGloss: () => new THREE.MeshPhysicalMaterial({ color: 0x0d0d0d, roughness: 0.18, clearcoat: 0.8 }),
  plasticWhite: () => new THREE.MeshStandardMaterial({ color: 0xeceae4, roughness: 0.4 }),
  plasticGrey: () => new THREE.MeshStandardMaterial({ color: 0x8a8c8f, roughness: 0.45 }),
  powderWhite: () => new THREE.MeshStandardMaterial({ color: 0xf2f1ec, roughness: 0.38 }),
  stepTread: () => new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.95 }),

  // ---------------- metals ----------------
  chrome: () => new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, envMapIntensity: 1.3 }),
  chromeIndoor: () => trick(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.60, 0.61, 0.62), metalness: 1, roughness: 0.05, envMapIntensity: 1.3 }), CHROME),      // taps and shower: real chrome gives back about 60 % of what it mirrors, by day it is darker than the paper behind it (6178, 3073)
  polishedAluminum: () => new THREE.MeshStandardMaterial({ color: 0xe9ebee, metalness: 1, roughness: 0.12, envMapIntensity: 1.2 }),
  stainless: () => {
    const s = T.brushedSteel();
    return new THREE.MeshPhysicalMaterial({
      color: 0xd6d8da, metalness: 1, roughness: 0.3, roughnessMap: s.roughnessMap,
      anisotropy: 0.6, envMapIntensity: 1.1,
    });
  },
  stainlessDark: () => new THREE.MeshStandardMaterial({ color: 0x9da0a3, metalness: 1, roughness: 0.35 }),
  satinNickel: () => new THREE.MeshStandardMaterial({ color: 0xbfbcb6, metalness: 1, roughness: 0.28 }),
  oilRubbedBronze: () => new THREE.MeshStandardMaterial({ color: 0x2c2724, metalness: 0.8, roughness: 0.42 }),
  castIron: () => new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.4, roughness: 0.62 }),
  steelGalv: () => new THREE.MeshStandardMaterial({ color: 0x9a9c9e, metalness: 0.8, roughness: 0.5 }),
  brass: () => new THREE.MeshStandardMaterial({ color: 0xc09a4a, metalness: 1, roughness: 0.3 }),
  copper: () => new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 1, roughness: 0.35 }),

  // ---------------- camper interior ----------------
  // solid oak of the doors, drawer fronts and frames; tile 1.2 × 1.2 m
  greystokes: () => scaled(new THREE.MeshStandardMaterial({ normalScale: new THREE.Vector2(0.4, 0.4), roughness: 1 }), T.surface('oak'), 0.5, 0.5),
  // the same oak stained darker: the trim round the bed opening, the rail over it (3085)
  greystokesDark: () => { const m = mat('greystokes').clone(); m.color.setRGB(0.48, 0.55, 0.56); m.userData = { ...m.userData, room: 1 }; return m; },      // room: always the camper's; the cabinet side beside the hood runs into the leaning wall, past the light zone's edge, and had a pale outdoor corner
  // charcoal-stained veneer behind them and on the big walls, satin; tile 2.4 × 1.2 m
  greystokesPly: () => scaled(new THREE.MeshStandardMaterial({ normalScale: new THREE.Vector2(0.35, 0.35), roughness: 1 }), T.surface('ply'), 0.25, 0.5),
  // the lower casework of the kitchen: the same veneer stained almost black, plain, with a faint straight grain (3096, 6178, 2338); tile 1.2 × 0.6 m
  greystokesCharcoal: () => scaled(new THREE.MeshStandardMaterial({ roughness: 0.5 }), T.surface('charcoal'), 0.5, 1),
  counterMontanaDusk: () => scaled(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.6, 0.6, 0.6), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.44, specularIntensity: 0.55 }), T.surface('counter'), 1, 1),      // dark beside the wall (3085, 5576, 3096)
  wallpaper: () => scaled(new THREE.MeshStandardMaterial({ normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.84 }), T.surface('linen'), DENSITY.wallpaper, DENSITY.wallpaper),
  ceilingFelt: () => scaled(new THREE.MeshStandardMaterial({ normalScale: new THREE.Vector2(0.50, 0.50), roughness: 0.96 }), T.surface('felt'), 1.25, 1.25),
  // the black padded accents of the camper (window valances, bed valances, over the bath door): one smooth leather everywhere, only a hint of grain (user; 3079, 3093)
  valanceLeather: () => {
    const s = T.leatherette('black', '#1c1c1d');
    return inCamper(new THREE.MeshPhysicalMaterial({ name: 'valanceLeather', color: 0x191918, normalMap: s.normalMap, normalScale: new THREE.Vector2(0.028, 0.028), roughness: 0.50, sheen: 0.18, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x3a3a39) }));
  },
  valanceLining: () => {
    const s = T.leatherette('steelgrey', '#585b5f');
    return inCamper(new THREE.MeshPhysicalMaterial({ name: 'valanceLining', color: 0x3b3d41, normalMap: s.normalMap, normalScale: new THREE.Vector2(0.028, 0.028), roughness: 0.56 }));
  },
  // over the bed's windows roll and board behind it are of one mid-grey leather (3079, 3080: 120/122/127 beside 108/109/116)
  valanceGrey: () => { const m = mat('valanceLining').clone(); m.name = 'valanceGrey'; m.color.setHex(0x57575a); return m; },
  valancePiping: () => inCamper(new THREE.MeshStandardMaterial({ name: 'valancePiping', color: 0x55504b, roughness: 0.9, envMapIntensity: 0.35 })),
  leatherBlack: () => {
    const s = T.leatherette('black', '#1c1c1d');
    return new THREE.MeshPhysicalMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, normalScale: new THREE.Vector2(0.12, 0.12), sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x444444) });
  },
  leatherSteelGrey: () => {
    const s = T.leatherette('steelgrey', '#585b5f');
    return new THREE.MeshPhysicalMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, normalScale: new THREE.Vector2(0.12, 0.12), sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x777777) });
  },
  vinylPlank: () => scaled(new THREE.MeshStandardMaterial({ normalScale: new THREE.Vector2(0.6, 0.6), roughness: 1 }), T.surface('plank'), DENSITY.vinylPlank, DENSITY.vinylPlank),
  carpet: () => {
    const s = T.carpet();
    return new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: 1, normalScale: new THREE.Vector2(0.8, 0.8) });
  },
  mosaic: () => {
    const s = T.mosaic();
    return new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, metalness: 0.35 });
  },
  fiberglassBath: () => new THREE.MeshPhysicalMaterial({ color: 0xf6f5f1, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.11 }),   // keep above 0.1: lightzones.js treats smoother surfaces in the bath as chrome
  porcelain: () => new THREE.MeshPhysicalMaterial({ color: 0xfbfbf9, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02 }),
  mirror: () => new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.0, envMapIntensity: 1.6 }),
  mattress: () => new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.95 }),
  beddingStripe: () => new THREE.MeshStandardMaterial({ color: 0xd9d9d6, roughness: 0.95 }),
  curtainBlack: () => new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.95, side: THREE.DoubleSide }),
  blindPleated: () => new THREE.MeshStandardMaterial({ color: 0xe9e5da, roughness: 0.9, side: THREE.DoubleSide }),
  blindPleatedAlu: () => new THREE.MeshStandardMaterial({ color: 0xc8c8c4, metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide }),
  waterBlue: () => new THREE.MeshPhysicalMaterial({ color: 0xbcd7e6, roughness: 0.05, transparent: true, opacity: 0.45, depthWrite: false, envMapIntensity: 1.5 }),

  // ---------------- truck ----------------
  // 2025 F-350 very dark navy metallic (looks like Ford "Antimatter Blue")
  truckPaint: () => new THREE.MeshPhysicalMaterial({
    color: 0x0a1222, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.025,
    envMapIntensity: 1.25, sheen: 0.0,
  }),
  truckBlackTrim: () => new THREE.MeshStandardMaterial({ color: 0x222221, roughness: 0.55 }),
  truckBlackGloss: () => new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.15, clearcoat: 1 }),
  leatherTan: () => {
    const s = T.leatherette('tan', '#aa9074');
    return new THREE.MeshPhysicalMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, normalScale: new THREE.Vector2(0.1, 0.1), sheen: 0.4, sheenColor: new THREE.Color(0x857868) });
  },
  leatherTanPerforated: () => {
    const s = T.leatherette('tanperf', '#aa9074', { perforated: true });
    return new THREE.MeshPhysicalMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, normalScale: new THREE.Vector2(0.1, 0.1), sheen: 0.4, sheenColor: new THREE.Color(0x857868) });
  },
  leatherTruckBlack: () => {
    const s = T.leatherette('truckblack', '#2b2c2e');      // real black trim reflects 2.5 to 3.5 percent; darker, it sank to nothing beside the tan (7874, 5490)
    return new THREE.MeshPhysicalMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, roughness: 0.85, normalScale: new THREE.Vector2(0.1, 0.1), sheen: 0.18, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x535458) });
  },
  dashBlack: () => new THREE.MeshStandardMaterial({ color: 0x2c2c2e, roughness: 0.66 }),
  dashTan: () => new THREE.MeshStandardMaterial({ color: 0xaa9276, roughness: 0.7 }),
  dashTrimMetal: () => new THREE.MeshStandardMaterial({ color: 0x5a5c60, metalness: 0.85, roughness: 0.35 }),
  headliner: () => new THREE.MeshStandardMaterial({ color: 0x2e2e30, roughness: 0.95 }),
  floorMat: () => new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }),

  // ---------------- environment ----------------
  ground: () => {
    const s = T.ground();
    return new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: 0.96, normalScale: new THREE.Vector2(1, 1) });
  },
  grass: () => {
    const s = T.grass();
    return new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: 0.95 });
  },
};

/** Get a shared material by name. */
export function mat(name) {
  if (!lib.has(name)) {
    const f = defs[name];
    if (!f) throw new Error(`Unknown material "${name}"`);
    const m = f();
    m.name = name;
    lib.set(name, m);
  }
  return lib.get(name);
}

/** A material with its own textures repeated rx × ry (for big surfaces). */
export function matTiled(name, rx, ry) {
  const key = `${name}@${rx}x${ry}`;
  if (lib.has(key)) return lib.get(key);
  const base = mat(name);
  const m = base.clone();
  const d = DENSITY[name] || 1;
  for (const k of ['map', 'normalMap', 'roughnessMap']) {
    if (base[k]) { m[k] = base[k].clone(); m[k].repeat.set(rx * d, ry * d); m[k].anisotropy = 8; m[k].needsUpdate = true; }
  }
  m.name = key;
  lib.set(key, m);
  return m;
}

/** A fresh emissive material for a light lens/fixture that can glow independently. */
export function emissiveMat(color = 0xfff4e0, { base = 0xf2f0ea, roughness = 0.35, transparent = false, opacity = 1 } = {}) {
  return new THREE.MeshStandardMaterial({
    color: base, roughness, emissive: new THREE.Color(color), emissiveIntensity: 0, transparent, opacity,
  });
}

export { setRepeat };
