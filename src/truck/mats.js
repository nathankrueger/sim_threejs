// Truck-local materials and canvas decals (badges, lettering, grille mesh).
import * as THREE from 'three';
import { mat } from '../core/materials.js';
import { decalTexture } from '../core/textures.js';

const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

// Neutral bright outdoor environment (sky / snow horizon / grey ground) used only by the
// truck's chrome and reflectors, so brightwork reads clean silver like photos 9575/6810
// instead of picking up the warm forest HDRI. Set once from buildTruck (needs the renderer).
let brightEnv = null;
export function setBrightEnv(renderer) {
  if (brightEnv || !renderer) return brightEnv;
  const scene = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; void main(){ float y = vP.y; float az = atan(vP.z, vP.x);
      vec3 zen = vec3(0.26,0.33,0.45), sky = vec3(0.58,0.64,0.73), snow = vec3(0.92,0.93,0.95), tree = vec3(0.045,0.05,0.05), gnd = vec3(0.10,0.10,0.11);
      vec3 c = y > 0.0 ? mix(sky, zen, pow(y, 0.55)) : mix(gnd * 1.6, gnd, smoothstep(0.0, 0.3, -y));
      // dark treeline / buildings across the horizon (what vertical chrome faces mostly see), broken up around the compass
      float tl = 0.07 + 0.12 * (0.5 + 0.5 * sin(az * 7.0) * sin(az * 3.0 + 1.3));
      c = mix(c, tree, step(-0.035, y) * (1.0 - smoothstep(tl - 0.02, tl, y)));
      c += snow * smoothstep(0.012, 0.0, abs(y + 0.05)) * 0.9;          // narrow bright snow / concrete line below it
      gl_FragColor = vec4(c, 1.0); }`,
  }));
  scene.add(sky);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6, 5.6) }));
  sun.position.set(5, 6, 4); scene.add(sun);
  const pm = new THREE.PMREMGenerator(renderer);
  brightEnv = pm.fromScene(scene, 0.02).texture;
  pm.dispose();
  for (const k of ['chrome', 'chromeDS', 'reflector', 'alu']) { const m = cache.get(k); if (m) { m.envMap = brightEnv; m.needsUpdate = true; } }
  return brightEnv;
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
  normal = normalize(normal + fh * fa); }`);
  };
  m.customProgramCacheKey = () => 'truckPaintFlake';
  return m;
}


export const TM = {
  // very dark navy metallic w/ deep clearcoat (Antimatter Blue look)
  // DoubleSide: body shells are single surfaces; closed panels must also block from inside/edge-on
  paint: () => once('paint', () => addFlake(new THREE.MeshPhysicalMaterial({ color: 0x0d1a3a, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.0, side: THREE.DoubleSide }))),   // very dark navy metallic (Antimatter Blue-like)
  // bed side panels sit behind the flare skin where they cross at a grazing angle
  paintBack: () => once('paintBack', () => { const m = addFlake(TM.paint().clone()); m.polygonOffset = true; m.polygonOffsetFactor = 2; m.polygonOffsetUnits = 4; return m; }),
  chromeDS: () => once('chromeDS', () => { const m = TM.chrome().clone(); m.side = THREE.DoubleSide; return m; }),
  texBlackDS: () => once('texBlackDS', () => new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.82, side: THREE.DoubleSide })),
  trim: () => mat('truckBlackTrim'),
  gloss: () => mat('truckBlackGloss'),
  chrome: () => once('chrome', () => new THREE.MeshStandardMaterial({ color: 0xf4f6f9, metalness: 1, roughness: 0.045, envMap: brightEnv, envMapIntensity: 1.0 })),   // truck brightwork: neutral silver
  rubber: () => mat('rubberBlack'),
  // textured black plastic (bumper lower, cladding)
  texBlack: () => once('texBlack', () => new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.82 })),
  satinBlack: () => once('satinBlack', () => new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.42, metalness: 0.2 })),
  underbody: () => once('underbody', () => new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.75, metalness: 0.3 })),
  frameBlack: () => once('frameBlack', () => new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.55, metalness: 0.35 })),
  exhaust: () => once('exhaust', () => new THREE.MeshStandardMaterial({ color: 0x6b6b68, roughness: 0.5, metalness: 0.8 })),
  exhaustTip: () => once('exhaustTip', () => new THREE.MeshStandardMaterial({ color: 0xbfbab2, roughness: 0.25, metalness: 1 })),
  linerBlack: () => once('liner', () => new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.95 })),
  bedliner: () => once('bedliner', () => new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.96 })),
  // Privacy-tinted side/rear glass and lightly tinted windshield
  glassTint: () => once('glassTint', () => new THREE.MeshPhysicalMaterial({ color: 0x0b0d0f, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.82, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, depthWrite: false })),
  glassFront: () => once('glassFront', () => new THREE.MeshPhysicalMaterial({ color: 0x1b2427, roughness: 0.03, metalness: 0.05, transparent: true, opacity: 0.38, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide })),
  glassPrivacy: () => once('glassPrivacy', () => new THREE.MeshPhysicalMaterial({ color: 0x07090a, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.86, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide })),   // factory privacy glass (rear doors, back glass)
  glassSide: () => once('glassSide', () => new THREE.MeshPhysicalMaterial({ color: 0x101416, roughness: 0.03, metalness: 0.08, transparent: true, opacity: 0.6, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide })),
  lensClear: () => once('lensClear', () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.22, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false })),
  reflector: () => once('reflector', () => new THREE.MeshStandardMaterial({ color: 0xe4e7ea, metalness: 1, roughness: 0.1, envMap: brightEnv })),
  housingBlack: () => once('housing', () => new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.3, metalness: 0.4 })),
  aluPolished: () => once('alu', () => new THREE.MeshStandardMaterial({ color: 0xe9ebee, metalness: 1, roughness: 0.11, envMap: brightEnv, envMapIntensity: 1.1 })),   // polished dually wheels
  tire: () => mat('tireRubber'),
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
};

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

export function fordOvalMat() {
  return decalMat('fordOval', 512, 200, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#2a62c9'); grd.addColorStop(0.5, '#123a8c'); grd.addColorStop(1, '#0b2a6a');
    g.fillStyle = '#d9dde2'; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = grd; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 14, h / 2 - 12, 0, 0, Math.PI * 2); g.fill();
    drawFordScript(g, w, h);
  }, { metal: 0.3, rough: 0.2 });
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

export function powerstrokeBadgeMat() {
  return decalMat('ps', 1024, 160, (g, w, h) => {
    g.font = 'italic 900 130px "Arial Black", Arial, sans-serif'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.strokeStyle = '#d8d8d8'; g.strokeText('6.7L', 20, h / 2 + 4);
    g.fillStyle = '#d4171e'; g.fillText('6.7L', 20, h / 2 + 4);
    g.fillStyle = '#e8e8e8'; g.fillRect(330, 32, 680, 4); g.fillRect(330, 128, 680, 3);
    g.font = 'italic 900 70px Arial, sans-serif'; g.fillStyle = '#1a1a1a'; g.strokeStyle = '#eee'; g.lineWidth = 3;
    g.strokeText('POWER STROKE', 345, 80); g.fillText('POWER STROKE', 345, 80);
    g.font = 'italic bold 26px Arial'; g.fillStyle = '#ddd'; g.fillText('TURBO DIESEL', 560, 118);
  }, { metal: 0.6, rough: 0.25 });
}

export function fx4Mat() {
  return decalMat('fx4', 512, 220, (g, w, h) => {
    g.font = 'italic 900 150px "Arial Black", Arial, sans-serif'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = '#c9cdd2'; g.strokeText('FX4', 20, 100);
    g.fillStyle = '#b3141b'; g.fillText('FX4', 20, 100);
    g.font = 'bold 34px Arial'; g.fillStyle = '#c9cdd2'; g.fillText('OFF ROAD', 200, 190);
  }, { metal: 0.2, rough: 0.35 });
}

export function lariatMat() {
  return decalMat('lariat', 512, 96, (g, w, h) => {
    g.font = 'bold 64px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#cfd3d7'; g.fillText('LARIAT', w / 2, h / 2);
  }, { metal: 0.9, rough: 0.2 });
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
    g.fillStyle = 'rgba(30,30,32,0.9)'; g.fillText('SUPER DUTY', w / 2, h / 2 + 2);
    g.fillStyle = 'rgba(160,160,165,0.35)'; g.fillText('SUPER DUTY', w / 2 - 1, h / 2);
  }, { metal: 0.5, rough: 0.35 });
}

export function f350StripMat() {
  return decalMat('f350', 128, 512, (g, w, h) => {
    g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2);
    g.font = 'italic 900 92px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#2a2b2e'; g.fillText('F-350', 0, 4);
    g.restore();
  }, { metal: 0.8, rough: 0.2 });
}

export function plateMat(text = '7-0025F') {
  return once('plate_' + text, () => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, '#2d4a7d'); grd.addColorStop(0.55, '#6d8fb8'); grd.addColorStop(1, '#d9c6a0');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = '#1b1b1b'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 244);
    g.font = 'bold 34px Arial'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('MONTANA', 256, 48);
    g.font = 'bold 120px "Arial Narrow", Arial, sans-serif'; g.fillStyle = '#10233f'; g.fillText(text, 256, 178);
    g.font = 'bold 22px Arial'; g.fillStyle = '#10233f'; g.fillText('TREASURE STATE', 256, 232);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.2 });
  });
}
