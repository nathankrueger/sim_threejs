// Materials of the door panels, drawn at start: stitching, gloss wood, perforated metal (5488, 5490, 5491, 7875). Console, headliner and the door openings use some of them too.
import * as THREE from 'three';
import { mat } from '../core/materials.js';

const cache = new Map();
export const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const std = (k, o) => once(k, () => { const m = new THREE.MeshStandardMaterial(o); m.name = k; return m; });
export const PM = {
  tan: () => mat('dashTan'),
  arm: () => mat('leatherTan'),
  upper: () => std('doorUpper', { color: 0x343436, roughness: 0.66 }),
  satin: () => std('bridgeSatin', { color: 0x38383a, roughness: 0.40, metalness: 0.10 }),
  piano: () => std('dashPiano2', { color: 0x070708, roughness: 0.14, metalness: 0.2 }),
  pocket: () => std('pocketBlack', { color: 0x1c1c1d, roughness: 0.84, side: THREE.DoubleSide }),
  strip: () => std('grilleStrip', { color: 0x8b8e92, roughness: 0.34, metalness: 0.40 }),
  thread: () => once('doorThread', () => threadMat('doorThread', 0x7d7a74)),       // pale on the black upper (5488, 7874)
  threadTan: () => once('doorThreadTan', () => threadMat('doorThreadTan', 0x6d5438)),
  lever: () => std('releaseLever', { color: 0x2b2b2d, roughness: 0.5 }),
  wood: () => once('wood', () => new THREE.MeshPhysicalMaterial({ name: 'doorWood', map: woodTex(), roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.09 })),
  grille: () => once('grille', () => { const t = perfTex(); return new THREE.MeshStandardMaterial({ name: 'speakerPerf', map: t, roughness: 0.50, metalness: 0.10 }); }),
};
/** stitching as a see-through ribbon: thin threads average out to a soft line at a distance instead of breaking up into dots */
export const PITCH = 0.0052;
function threadMat(name, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 64);
  g.lineCap = 'round'; for (let i = 0; i < 4; i++) for (const [w, a] of [[21, 70], [15, 190], [9, 235]]) { g.lineWidth = w; g.strokeStyle = `rgb(${a},${a},${a})`; g.beginPath(); g.moveTo(i * 64 + 17, 33); g.lineTo(i * 64 + 47, 31); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ name, color, alphaMap: t, transparent: true, depthWrite: false, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}
/** near-black open-pore wood under gloss: faint warm streaks running along the panel */
function woodTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#120e0c'; g.fillRect(0, 0, 512, 256);
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) { const y = R() * 256, a = 0.05 + R() * 0.12; g.strokeStyle = R() < 0.6 ? `rgba(58,40,31,${a * 0.8})` : `rgba(4,3,3,${a * 2})`; g.lineWidth = 0.6 + R() * 1.6; g.beginPath(); g.moveTo(-10, y); g.bezierCurveTo(150, y + (R() - 0.5) * 16, 350, y + (R() - 0.5) * 16, 522, y + (R() - 0.5) * 10); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1.6, 1.6); return t;
}
/** grey perforated metal (7875, 5491: half as bright as the tan beside it), hexagonal 3 mm pitch: one tile = 4 × 2√3 pitches. From a distance the holes average out to an even grey. */
function perfTex() {
  const N = 4, P = 32, W = N * P, H = Math.round(N * P * Math.sqrt(3) / 2), c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.scale(128 / W, 128 / H);
  g.fillStyle = '#7e8084'; g.fillRect(0, 0, W, H);
  for (let r = -1; r <= N; r++) for (let q = -1; q <= N; q++) { const x = (q + (r & 1 ? 0.5 : 0)) * P, y = (r + 0.5) * (H / N); g.fillStyle = '#a0a2a6'; g.beginPath(); g.arc(x, y + 1.3, P * 0.385, 0, 7); g.fill(); g.fillStyle = '#1a1b1d'; g.beginPath(); g.arc(x, y, P * 0.352, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.repeat.set(1 / (2.5 * N * 0.003), 1 / (2.5 * N * 0.003 * Math.sqrt(3) / 2)); return t;   // uv = metres × 2.5
}
