// Truck-local materials and canvas decals (badges, lettering, grille mesh).
import * as THREE from 'three';
import { mat } from '../core/materials.js';
import { decalTexture } from '../core/textures.js';

const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

export const TM = {
  // very dark navy metallic w/ deep clearcoat (Antimatter Blue look)
  // DoubleSide: body shells are single surfaces; closed panels must also block from inside/edge-on
  paint: () => once('paint', () => new THREE.MeshPhysicalMaterial({ color: 0x0c1834, metalness: 0.5, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.0, side: THREE.DoubleSide })),   // very dark navy metallic (Antimatter Blue-like)
  // bed side panels sit behind the flare skin where they cross at a grazing angle
  paintBack: () => once('paintBack', () => { const m = TM.paint().clone(); m.polygonOffset = true; m.polygonOffsetFactor = 2; m.polygonOffsetUnits = 4; return m; }),
  chromeDS: () => once('chromeDS', () => { const m = mat('chrome').clone(); m.side = THREE.DoubleSide; return m; }),
  texBlackDS: () => once('texBlackDS', () => new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.82, side: THREE.DoubleSide })),
  trim: () => mat('truckBlackTrim'),
  gloss: () => mat('truckBlackGloss'),
  chrome: () => mat('chrome'),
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
  reflector: () => once('reflector', () => new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: 0.12 })),
  housingBlack: () => once('housing', () => new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.3, metalness: 0.4 })),
  aluPolished: () => mat('polishedAluminum'),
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
    g.fillStyle = '#fff'; g.font = 'italic bold 118px "Brush Script MT", "Segoe Script", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Ford', w / 2, h / 2 + 6);
  }, { metal: 0.3, rough: 0.2 });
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
