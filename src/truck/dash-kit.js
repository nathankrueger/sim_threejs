// Shared pieces of the instrument panel: materials, the label atlas, lofted skins, knobs and vents.
// Dash parts are authored in a face frame: a = right, b = up the face, c = toward the seats.
import * as THREE from 'three';
import { TM } from './mats.js';
import { INSIDE } from '../core/lightzones.js';
import { toCreasedNormals } from '../core/geomfast.js';
import { far } from '../core/far.js';
import { roundedRectShape } from '../core/geom.js';
import { slab } from './body-cab.js';

export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
const cache = new Map();
export const std = (k, o) => { if (!cache.has(k)) { const m = new THREE.MeshStandardMaterial(o); m.name = k; cache.set(k, m); } return cache.get(k); };
const tiled = (w, h, rep, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

export const DM = {
  satin: () => std('dashSatin', { color: 0x2c2c2e, roughness: 0.42, metalness: 0.05 }),
  /** the moulded frame round cluster and screen, a shade lighter and smoother than the face (7875, 5806) */
  frame: () => std('dashFrame', { color: 0x38383a, roughness: 0.38, metalness: 0.15 }),
  piano: () => std('dashPiano', { color: 0x070708, roughness: 0.12, metalness: 0.2 }),
  cavity: () => std('dashCavity', { color: 0x030303, roughness: 0.95, side: THREE.DoubleSide }),
  vane: () => std('dashVane', { color: 0x34363a, roughness: 0.34, metalness: 0.2 }),
  key: () => std('dashKey', { color: 0x17181a, roughness: 0.5 }),
  dull: () => std('dashRubber', { color: 0x161617, roughness: 0.78 }),
  /** soft pad and airbag cover: fine pebble, uv in metres (grainUV); the airbag cover uses it half as fine (7664) */
  pad: () => { const m = std('dashPad', { color: 0x343436, roughness: 0.72 }); if (!m.bumpMap) { m.bumpMap = pebble(); m.bumpScale = 0.55; } return m; },
  /** flocked lining of the gloveboxes */
  liner: () => std('binLiner', { color: 0x232325, roughness: 0.96, side: THREE.DoubleSide }),
  /** insulating mat under the dash; it reaches past the light zone of the cab */
  felt: () => { const m = std('dashFelt', { color: 0x404145, roughness: 1 }); m.userData.room = INSIDE; return m; },
  seam: () => std('dashSeam', { color: 0x0c0c0d, roughness: 0.9 }),
  /** tone-on-tone thread on a see-through ribbon: at a distance it fades into one soft line instead of dots. v below 0.5 a row of stitches, above it the rim's cross lacing */
  thread: () => { const m = std('dashThread', { color: 0x3c3e42, roughness: 0.85, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); if (!m.alphaMap) m.alphaMap = threads(); return m; },
  silver: () => std('dashSilver', { color: 0xb4b7bb, roughness: 0.32, metalness: 0.9 }),
  /** turned aluminium of the knob grips: bright from any side (5488) */
  alu: () => std('knobAlu', { color: 0xc3c7cc, roughness: 0.20, metalness: 1 }),
  /** dark gunmetal, brushed along its length: v runs across the grain. Dark by what it mirrors, not by its own colour: bright bands stand on it where it turns toward a window (7874, 7875, 5490) */
  brushed: () => std('dashBrushed', { color: 0xffffff, roughness: 1, metalness: 0.85, ...grain('#64686f', 0.24) }),
  panel: () => std('dashBrushedPanel', { color: 0xffffff, roughness: 1, metalness: 0.85, ...grain('#5e6269', 0.24) }),
  /** bright diamond-knurled strip on the console rails and the tray bar (5488) */
  knurl: () => { const m = std('railKnurl', { color: 0xb2b5b9, roughness: 0.42, metalness: 0.85 }); if (!m.bumpMap) { m.bumpMap = tiled(64, 64, [30, 30], (g) => { g.fillStyle = '#888'; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const q = g.createRadialGradient(x * 16 + 8, y * 16 + 8, 0, x * 16 + 8, y * 16 + 8, 8); q.addColorStop(0, '#fff'); q.addColorStop(1, '#222'); g.fillStyle = q; g.fillRect(x * 16, y * 16, 16, 16); } }, false); m.bumpScale = 0.5; } return m; },
};
/** brushed metal: hairlines along u, in tone and gloss, from a tenth of a millimetre to one and a half wide, so that some of them can still be told apart at half a metre; each fades in and out along its way (skin: v = 8 per metre, one tile = 48 mm) */
function grain(hex, rough) {
  const N = 512, n = parseInt(hex.slice(1), 16), base = [n >> 16, (n >> 8) & 255, n & 255], L = new Float32Array(N);
  for (const [w, k] of [[1, 0.42], [3, 0.34], [7, 0.24], [16, 0.16]]) for (let y = 0; y < N; y += w) { const v = (rnd() - 0.5) * 2 * k; for (let i = y; i < Math.min(N, y + w); i++) L[i] += v; }
  const E = Array.from({ length: N }, () => [rnd() * 6.283, 0.25 + rnd() * 0.45]), sheet = () => { let k; const t = tiled(N, N, [1, 2.6], (g) => { k = g; }, false); return [t, k]; }, [map, a] = sheet(), [roughnessMap, b] = sheet(); map.colorSpace = THREE.SRGBColorSpace;
  far('hairlines', [L, E, base, rough], (px) => { a.putImageData(new ImageData(px.col, N, N), 0, 0); b.putImageData(new ImageData(px.rgh, N, N), 0, 0); }); return { map, roughnessMap };
}
/** moulded pebble: 64 mm of 0.9 mm grains, seamless */
function pebble() {
  const S = 512, C = 72, P = Array.from({ length: C * C }, () => [0.2 + rnd() * 0.6, 0.2 + rnd() * 0.6, 0.75 + rnd() * 0.25]);
  return tiled(S, S, [1 / 0.064, 1 / 0.064], (g) => far('pebble', [S, C, P], (px) => g.putImageData(new ImageData(px, S, S), 0, 0)), false);
}
/** alpha of the threads: eight stitches of a plain row (lower half), four meshes of a lacing (upper half) per tile */
function threads() {
  return tiled(512, 128, [1, 1], (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128); g.lineCap = 'round';
    const line = (f, W = [[13, 60], [9, 170], [5.5, 255]]) => { for (const [w, a] of W) { g.lineWidth = w; g.strokeStyle = `rgb(${a},${a},${a})`; f(); } };
    line(() => { for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * 64 + 11, 97); g.lineTo(i * 64 + 55, 95); g.stroke(); } });
    // the lacing as 5490 shows it close up: one thread wanders along the joint, on either side of it a row of open six-sided meshes, the two rows half a mesh apart
    const mesh = (x0, s) => { for (let k = -1; k < 5; k++) { const x = x0 + k * 128; g.lineTo(x, 32 + s * 4); g.lineTo(x + 33 + (k & 1) * 4, 32 + s * 25); g.lineTo(x + 92 - (k & 1) * 3, 32 + s * 25); } };
    line(() => { for (const s of [-1, 1]) { g.beginPath(); mesh(s > 0 ? 64 : 0, s); g.stroke(); } g.beginPath(); for (let i = -1; i <= 9; i++) g.lineTo(i * 64, 32 + (i & 1 ? 4 : -4)); g.stroke(); }, [[8.5, 60], [6, 170], [3.8, 255]]);
  }, false);
}
/** uv in metres, laid flat onto each part of the surface from its nearest axis; k < 1 makes a coarser grain */
export function grainUV(g, k = 1) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i); uv[i * 2] = (b >= a && b >= c ? x : c > a ? x : y) * k; uv[i * 2 + 1] = (b >= a && b >= c ? z : c > a ? y : z) * k; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/** ribbon for the thread material along rows of [left, right] points; pitch = length of one stitch (or half a lacing) */
export function threadRibbon(rows, out, pitch, lacing = false) {
  const g = skin(rows, out), uv = g.attributes.uv; let s = 0; rows.forEach((r, i) => { if (i) s += Math.hypot(...r[0].map((v, k) => (v + r[1][k] - rows[i - 1][0][k] - rows[i - 1][1][k]) / 2)); for (let j = 0; j < 2; j++) uv.setXY(i * 2 + j, s / (pitch * 8), (lacing ? 0.5 : 0) + 0.5 * j); }); return g;
}
/** sculpt.js reliefs face -z; turn one to face +z, toward the driver */
export function toFront(g) {
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index.array; for (let i = 0; i < p.count; i++) { p.setZ(i, -p.getZ(i)); n.setZ(i, -n.getZ(i)); }
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } return g;
}

/** Colours the legends are drawn in: dull print by day, and what glows with the ignition on (0119, 5490: ice blue, red, blue, amber). */
const DAY = { base: '#a2a6ab', red: '#b23a34', blue: '#4367a6', amber: '#a87a3a' }, LIT = { base: '#83edff', red: '#ff3a2c', blue: '#3f7dff', amber: '#ffa531' };
export const INK = { ...DAY };
/** All dash/wheel labels share one atlas (one material, so they merge into one draw call); a twin canvas holds what is lit. */
const atlas = (() => {
  let c = null, e = null, m = null, x = 4, y = 4, row = 0; const W = 2048, H = 2048;
  const sheet = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return [cv.getContext('2d'), t]; };
  const paint = (k, ink, w, h, draw) => { Object.assign(INK, ink); k.save(); k.translate(x, y); k.beginPath(); k.rect(0, 0, w, h); k.clip(); k.fillStyle = k.strokeStyle = INK.base; k.textAlign = 'center'; k.textBaseline = 'middle'; k.lineCap = k.lineJoin = 'round'; draw(k, w, h); k.restore(); };
  return {
    mat: () => m,
    add(w, h, draw, lit) {
      if (!c) { let t, u; [c, t] = sheet(); [e, u] = sheet(); e.fillStyle = '#000'; e.fillRect(0, 0, W, H); m = new THREE.MeshStandardMaterial({ name: 'dashLabels', map: t, emissive: 0xffffff, emissiveMap: u, emissiveIntensity: 0, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); }
      if (x + w + 4 > W) { x = 4; y += row + 6; row = 0; }
      if (y + h > H) console.warn('[dash] label atlas is full');
      paint(c, DAY, w, h, draw); if (lit) { paint(e, LIT, w, h, draw); m.emissiveMap.needsUpdate = true; }
      const r = { m, u0: x / W, u1: (x + w) / W, v0: 1 - (y + h) / H, v1: 1 - y / H }; x += w + 6; row = Math.max(row, h); m.map.needsUpdate = true; return r;
    },
  };
})();
export const labelMat = () => atlas.mat();
/** The little lamps in the keys (0119 lit, 7875 dark): one picture for all of them, so they cost one draw call and are switched by painting their window. Same kind of material as the legends. */
const LAMP = { amber: ['#ffb84a', '#ff8a12'], red: ['#ff6a50', '#ff2a18'], blue: ['#7fa8ff', '#2f62ff'] };
const lamps = (() => {
  const N = 128, C = 16, at = new Map(); let a = null, b = null, m = null;
  const paint = (l) => { const [x, y] = l.at, [day, glow] = l.on ? LAMP[l.colour] : ['#26272a', '#000']; for (const [g, c] of [[a, day], [b, glow]]) { g.fillStyle = c; g.fillRect(x, y, C, C); } a.strokeStyle = l.on ? day : '#0a0a0b'; a.lineWidth = 3; a.strokeRect(x + 1.5, y + 1.5, C - 3, C - 3); };
  return {
    mat: () => m, has: (id) => at.has(id),
    add(id, colour) {
      if (!m) { const sheet = (srgb) => { const c = document.createElement('canvas'); c.width = c.height = N; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return [c.getContext('2d'), t]; }; let t, u; [a, t] = sheet(); [b, u] = sheet(); m = atlas.mat().clone(); m.name = 'dashLamps'; m.map = t; m.emissiveMap = u; }
      const i = at.size; if (i >= (N / C) ** 2) console.warn('[dash] lamp sheet is full'); const l = { at: [(i % (N / C)) * C, Math.floor(i / (N / C)) * C], colour, on: false }; at.set(id, l); paint(l); const [x, y] = l.at, e = 3;      // a little inside its field: at the very edge the neighbour's light comes through
      return { m, u0: (x + e) / N, u1: (x + C - e) / N, v0: 1 - (y + C - e) / N, v1: 1 - (y + e) / N };
    },
    set(id, on) { const l = at.get(id); if (!l || l.on === on) return; l.on = on; paint(l); m.map.needsUpdate = m.emissiveMap.needsUpdate = true; },
  };
})();
/** a lamp's window, w x h metres; setLamp(id, on) lights it */
export const lamp = (id, colour, w = 0.0034, h = 0.0021) => labelMesh(lamps.add(id, colour), w, h);
export const setLamp = lamps.set, lampMat = lamps.mat;
/** lit: glows with the ignition on (legends do; paint and mesh do not) */
export const label = (key, w, h, draw, lit = !key.startsWith('tweeter')) => atlas.add(w, h, draw, lit);
/** plane for an atlas entry (or a plain material) */
export function labelMesh(l, w, h) { const g = new THREE.PlaneGeometry(w, h); if (l.m) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, l.u0 + (l.u1 - l.u0) * uv.getX(i), l.v0 + (l.v1 - l.v0) * uv.getY(i)); } return new THREE.Mesh(g, l.m || l); }

/** The maker's mark as it stands on the door grilles and on the dash's speaker (7874, 7875, 5491, 0111): thin strokes, a tall B with the larger bowl on top, a round O at its foot and a small & on the O's shoulder. Fills h x h pixels. */
export function boMark(c, h) {
  const H = h * 0.82, t = H * 0.085, x = h * 0.10 + t / 2, y0 = h * 0.12 + t / 2, y1 = h * 0.12 + H - t / 2, m = y0 + (y1 - y0) * 0.56, R = H * 0.275 - t / 2; c.lineWidth = t; c.lineJoin = 'miter'; c.lineCap = 'butt';
  const bowl = (a, b, w) => { const r = (b - a) / 2; c.lineTo(x + w - r, a); c.arc(x + w - r, a + r, r, -Math.PI / 2, Math.PI / 2); c.lineTo(x, b); };
  c.beginPath(); c.moveTo(x, y0); bowl(y0, m, H * 0.38); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(x, m); bowl(m, y1, H * 0.36); c.closePath(); c.stroke();
  const ox = x + H * 0.39 + t * 1.5 + R; c.beginPath(); c.arc(ox, y1 - R, R, 0, 7); c.stroke(); c.font = `400 ${Math.round(H * 0.56)}px Arial`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText('&', ox + t * 0.3, y1 - 2 * R - t * 0.7);
}
/**
 * A print that follows the surface it stands on: the triangles of `geo` under a w x h label round `at` (all seen along z), a hair above it. A flat label over a
 * curved part dips into it. `rt`, `up`: the label's axes in x and y.
 */
export function printOn(geo, l, { at, w, h, rt = [1, 0], up = [0, 1], lift = 0.00012 }) {
  const p = geo.attributes.position, n = geo.attributes.normal, ix = geo.index.array, pos = [], nor = [], uv = [], D = rt[0] * up[1] - rt[1] * up[0], cut = (P, k, s) => { const o = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], d = 0.5 - a[k] * s, e = 0.5 - b[k] * s; if (d >= 0) o.push(a); if ((d > 0 && e < 0) || (d < 0 && e > 0)) { const t = d / (d - e); o.push(a.map((q, j) => q + (b[j] - q) * t)); } }); return o; };
  for (let i = 0; i < ix.length; i += 3) {
    let P = [0, 1, 2].map((q) => { const j = ix[i + q], x = p.getX(j) - at[0], y = p.getY(j) - at[1]; return [(x * up[1] - y * up[0]) / D / w, (y * rt[0] - x * rt[1]) / D / h, p.getX(j), p.getY(j), p.getZ(j), n.getX(j), n.getY(j), n.getZ(j)]; }); if (P.some((a) => Math.abs(a[7]) < 0.4)) continue;      // walls and rims carry no print
    for (const [k, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) if (P.length) P = cut(P, k, s);
    for (let q = 2; q < P.length; q++) for (const a of [P[0], P[q - 1], P[q]]) { pos.push(a[2] + a[5] * lift, a[3] + a[6] * lift, a[4] + a[7] * lift); nor.push(a[5], a[6], a[7]); uv.push(l.u0 + (l.u1 - l.u0) * (a[0] + 0.5), l.v0 + (l.v1 - l.v0) * (a[1] + 0.5)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return new THREE.Mesh(g, l.m);
}

/**
 * Skin over rows[i][j] = [x, y, z]. A point repeated in a row makes a crease there. `out`: a direction, or
 * (point) => direction, the visible side faces. uv = metres along the rows × uvS, metres across × uvT.
 */
export function skin(rows, out, { closed = false, uvS = 2, uvT = 8 } = {}) {
  const R = rows.length, C = rows[0].length, pos = [], uv = [], idx = []; let s = 0;
  rows.forEach((r, i) => { if (i) { const p = rows[i - 1]; let m = 0; for (let j = 0; j < C; j++) m = Math.max(m, Math.hypot(r[j][0] - p[j][0], r[j][1] - p[j][1], r[j][2] - p[j][2])); s += m; } let t = 0; r.forEach((p, j) => { if (j) t += Math.hypot(p[0] - r[j - 1][0], p[1] - r[j - 1][1], p[2] - r[j - 1][2]); pos.push(...p); uv.push(s * uvS, t * uvT); }); });
  let vote = 0; const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), P = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
  for (let i = 0; i < R - (closed ? 0 : 1); i++) for (let j = 0; j < C - 1; j++) {
    const i1 = (i + 1) % R, a = i * C + j, b = a + 1, c = i1 * C + j, d = c + 1; idx.push(a, b, c, b, d, c);
    const p = P(a), q = P(d), u = P(b), v = P(c); A.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); B.set(v[0] - u[0], v[1] - u[1], v[2] - u[2]); N.crossVectors(A, B); const o = typeof out === 'function' ? out(p) : out; vote += N.x * o[0] + N.y * o[1] + N.z * o[2];
  }
  if (vote < 0) for (let k = 0; k < idx.length; k += 3) { const q = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = q; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Push z out by the piecewise linear P = [[x, z], ...]: triangles are cut at its kinks, so flat faces stay flat and need no more points than that. */
export function fold(g, P) {
  g = g.index ? g.toNonIndexed() : g; const names = Object.keys(g.attributes), off = {}; let w = 0; for (const k of names) { off[k] = w; w += g.attributes[k].itemSize; }
  const n = g.attributes.position.count, V = Array.from({ length: n }, (_, i) => { const v = []; for (const k of names) { const a = g.attributes[k]; for (let j = 0; j < a.itemSize; j++) v.push(a.array[i * a.itemSize + j]); } return v; }), o = off.position, q = off.normal;
  let T = []; for (let i = 0; i < n; i += 3) T.push([V[i], V[i + 1], V[i + 2]]);
  for (const [x] of P) { const out = []; for (const t of T) { const d = t.map((v) => v[o] - x); if (d.every((e) => e <= 1e-6) || d.every((e) => e >= -1e-6)) { out.push(t); continue; } for (const s of [-1, 1]) { const c = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, a = d[i] * s, b = d[j] * s; if (a >= 0) c.push(t[i]); if ((a > 0 && b < 0) || (a < 0 && b > 0)) { const f = a / (a - b); c.push(t[i].map((e, k) => e + (t[j][k] - e) * f)); } } for (let i = 2; i < c.length; i++) out.push([c[0], c[i - 1], c[i]]); } } T = out; }
  const arr = Object.fromEntries(names.map((k) => [k, []]));
  for (const t of T) { const m = (t[0][o] + t[1][o] + t[2][o]) / 3; let i = 0; while (i < P.length && P[i][0] < m) i++; const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i)], k = b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
    for (const v of t) { const c = [...v]; c[o + 2] += a[1] + (v[o] - a[0]) * k; if (q !== undefined) { const nx = v[q] - k * v[q + 2], l = Math.hypot(nx, v[q + 1], v[q + 2]) || 1; c[q] = nx / l; c[q + 1] = v[q + 1] / l; c[q + 2] = v[q + 2] / l; } for (const e of names) for (let j = 0; j < g.attributes[e].itemSize; j++) arr[e].push(c[off[e] + j]); } }
  const r = new THREE.BufferGeometry(); for (const k of names) r.setAttribute(k, new THREE.Float32BufferAttribute(arr[k], g.attributes[k].itemSize)); return r;
}
/** Outward normals (left of travel when side = 1) along an open 2D path; mitred so an offset keeps its width at corners. */
export function normals2(path, side = 1) {
  const n = path.length, seg = []; for (let i = 0; i < n - 1; i++) { const dx = path[i + 1][0] - path[i][0], dy = path[i + 1][1] - path[i][1], l = Math.hypot(dx, dy) || 1; seg.push([(-dy / l) * side, (dx / l) * side]); }
  return path.map((_, i) => { const a = seg[Math.max(0, i - 1)], b = seg[Math.min(n - 2, i)]; let x = a[0] + b[0], y = a[1] + b[1]; const l = Math.hypot(x, y) || 1; x /= l; y /= l; const k = 1 / Math.max(0.6, x * b[0] + y * b[1]); return [x * k, y * k]; });
}
/** Sweep a section of (d, c) along a path of (a, b[, c0, scale]); d = distance along the outward normal. */
export const sweepRows = (path, section, side = 1) => { const N = normals2(path, side); return path.map((p, i) => section.map(([d, c]) => { const k = p[3] ?? 1; return [p[0] + N[i][0] * d * k, p[1] + N[i][1] * d * k, c * (p[4] ?? 1) + (p[2] ?? 0)]; })); };
/** thin the straight runs' neighbours in evenly: subdivide a path so no step is longer than `step` */
export function fine(path, step) { const o = [path[0]]; for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let j = 1; j <= k; j++) o.push(a.map((v, q) => v + ((b[q] ?? v) - v) * (j / k))); } return o; }

/**
 * Rotary knob standing on z = 0 (5488, 7875): broad flat grip blocks with polished rims between narrow slots, a wide polished
 * bevel round a black glass face. Returns a group; face plane at z = depth - 0.0006. `base`: radius of the smooth foot it stands on.
 */
export function knob(r, depth, { grip = DM.alu(), rim = TM.chrome(), face = DM.piano(), slots = 14, bevel = 0.12 } = {}) {
  const k = new THREE.Group(), turn = (P, m, name, seg = 48) => { const g = new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, y)), seg); g.rotateX(Math.PI / 2); g.deleteAttribute('uv'); const o = new THREE.Mesh(g, m); o.name = name; o.receiveShadow = true; k.add(o); return o; };
  // grip: separate blocks over the front half, a dark core shows between them and carries on as the foot
  const z0 = depth * (slots > 20 ? 0.10 : 0.34), z1 = depth * 0.80, pos = [], idx = [], gap = slots > 20 ? 0.12 : 0.055, e = 0.02, prof = [[-0.075, z0], [-0.012, z0], [0, z0 + 0.0006], [0, z1 - 0.0006], [-0.012, z1], [-0.075, z1]];
  for (let s = 0; s < slots; s++) { const F = [[gap, -0.075], [gap, -0.008], [gap + e, 0], [0.5, 0], [1 - gap - e, 0], [1 - gap, -0.008], [1 - gap, -0.075]], v0 = pos.length / 3; F.forEach(([f, cut]) => { const a = ((s + f) / slots) * Math.PI * 2; for (const [d, z] of prof) { const q = r * (1 + Math.min(d, cut)); pos.push(Math.cos(a) * q, Math.sin(a) * q, z); } }); for (let i = 0; i < F.length - 1; i++) for (let j = 0; j < 5; j++) { const p = v0 + i * 6 + j; idx.push(p, p + 6, p + 1, p + 1, p + 6, p + 7); } }
  { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = toCreasedNormals(g, 0.6); const m = new THREE.Mesh(g, grip); m.name = 'knobGrip'; m.receiveShadow = true; k.add(m); }
  // lathe profiles run so that they face outward
  turn([[r * 0.935, -0.0018], [r * 0.935, z1 + 0.0004]], DM.dull(), 'knobFoot', 36);      // its foot goes a little into the panel
  turn([[r * 0.95, z1 - 0.0004], [r * 0.985, z1 + 0.0002], [r * 0.985, z1 + 0.0002], [r * 0.975, z1 + (depth - z1) * 0.45], [r * (1 - bevel * 0.35), depth - 0.0003], [r * (1 - bevel * 0.35), depth - 0.0003], [r * (1 - bevel), depth], [r * (1 - bevel) - 0.0002, depth - 0.0007]], rim, 'knobRim');
  const cap = turn([[r * (1 - bevel) + 0.0002, depth - 0.0006], [0, depth - 0.0006]], face, 'knobFace', 40); { const n = cap.geometry.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0, 1); }
  k.traverse((o) => { if (o.isMesh && o.name !== 'knobGrip') outward(o.geometry, o.name === 'knobFace'); });
  return k;
}
/** make a lathe's faces look away from the z axis (or along +z) */
function outward(g, up) {
  const p = g.attributes.position, ix = g.index.array, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let v = 0;
  for (let i = 0; i < ix.length; i += 3) { A.fromBufferAttribute(p, ix[i]); B.fromBufferAttribute(p, ix[i + 1]).sub(A); C.fromBufferAttribute(p, ix[i + 2]).sub(A); B.cross(C); v += up ? B.z : B.x * A.x + B.y * A.y + B.z * 0.2 * Math.hypot(A.x, A.y); }
  if (v < 0) for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  if (!up) g.computeVertexNormals(); return g;
}

/**
 * Air vent filling the opening [a0, a1] x [b0, b1] whose floor lies at depth c: n thin blades 24 mm deep with a fine lit front edge,
 * a solid sill of height `sill` below them, upright guides far back in the dark, and the thumb tab with bright ends (7874, 5490, 7875).
 * `edge(b)`: optional [a0, a1] at height b, for an opening that follows the ring's curve.
 */
export function vent(parent, { a0, a1, b0, b1, n, c = 0, tab = 0.030, tabAt = null, sill = 0, edge = null, ends = true }) {
  const cx = (a0 + a1) / 2, h = b1 - b0, add = (m, x, y, z, name) => { m.position.set(x, y, z); m.name = name; m.receiveShadow = true; parent.add(m); return m; }, at = edge || (() => [a0, a1]);
  const well = [[a0 - 0.002, b0 - 0.002], [a1 + 0.002, b0 - 0.002], [a1 + 0.002, b1 + 0.002], [a0 - 0.002, b1 + 0.002], [a0 - 0.002, b0 - 0.002]];
  add(new THREE.Mesh(skin(well.map(([x, y]) => [[x, y, c - 0.003], [x, y, c - 0.052], [cx, (b0 + b1) / 2, c - 0.052]]), [0, 0, 1]), DM.cavity()), 0, 0, 0, 'ventWell');
  const bs = b0 + sill, dark = [[], []], lit = [[], []], foot = [[], []], quad = (P, [pos, idx] = dark) => { const k = pos.length / 3; pos.push(...P.flat()); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }, dh = Math.sin(0.20) * 0.024;
  for (let i = 0; i < n; i++) {                                 // a blade: nose 1.5 mm high at z = 0, falling 0.2 rad toward the back
    const y = bs + ((b1 - bs) * (i + 0.42)) / n, [p, q] = at(y), T = 0.00075, z = c - 0.005, zb = z - 0.024;
    quad([[p, y - T, z], [q, y - T, z], [q, y + T, z], [p, y + T, z]], lit); quad([[p, y + T, z], [q, y + T, z], [q, y + dh + T, zb], [p, y + dh + T, zb]]); quad([[q, y - T, z], [p, y - T, z], [p, y + dh - T, zb], [q, y + dh - T, zb]]);
  }
  if (sill) { const [p, q] = at(b0 + sill * 0.5); quad([[p, b0 - 0.001, c - 0.003], [q, b0 - 0.001, c - 0.003], [q, bs - 0.001, c - 0.0055], [p, bs - 0.001, c - 0.0055]], foot); quad([[p, bs - 0.001, c - 0.0055], [q, bs - 0.001, c - 0.0055], [q, bs + 0.001, c - 0.030], [p, bs + 0.001, c - 0.030]], foot); }
  // the blades' noses catch the light, behind them it is dark (7875, 5490): lit all through, their tops showed as a row of pale wedges. The sill is as black as the frame round it (7874, 5490)
  for (const [[pos, idx], m] of [[lit, DM.vane()], [dark, DM.cavity()], ...(sill ? [[foot, DM.key()]] : [])]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(new THREE.Mesh(g, m), 0, 0, 0, 'ventVane'); }
  const gn = Math.max(2, Math.round((a1 - a0) / 0.018)); for (let i = 0; i < gn; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.0014, h + 0.0044, 0.010), DM.dull()), a0 + ((a1 - a0) * (i + 0.5)) / gn, (b0 + b1) / 2, c - 0.040, 'ventRear');
  const [ta, tb] = tabAt || [cx, bs + ((b1 - bs) * (Math.floor(n / 2) + 0.42)) / n], tw = Math.min(tab, (a1 - a0) * 0.62);
  add(slab(roundedRectShape(tw, 0.0110, 0.0022), 0.018, 0.0018, DM.satin(), 2), ta, tb, c + 0.0045, 'ventTab');      // a dark grey grip between two slim bright ends (5490, 0111)
  if (ends) for (const s of [-1, 1]) add(slab(roundedRectShape(0.0038, 0.0122, 0.0016), 0.0188, 0.0014, TM.chrome(), 1), ta + s * (tw / 2 - 0.0010), tb, c + 0.0052, 'ventTabEnd');
}
