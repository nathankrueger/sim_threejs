// Shared pieces of the instrument panel: materials, the label atlas, lofted skins, knobs and vents.
// Dash parts are authored in a face frame: a = right, b = up the face, c = toward the seats.
import * as THREE from 'three';
import { TM } from './mats.js';
import { roundedRectShape } from '../core/geom.js';
import { slab, shapeFrom } from './body-cab.js';

export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
const cache = new Map();
export const std = (k, o) => { if (!cache.has(k)) { const m = new THREE.MeshStandardMaterial(o); m.name = k; cache.set(k, m); } return cache.get(k); };
const tiled = (w, h, rep, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

export const DM = {
  satin: () => std('dashSatin', { color: 0x2a2b2e, roughness: 0.44, metalness: 0.05 }),
  /** the thick moulded frame round cluster and screen, a shade lighter and smoother than the face (7875, 5806) */
  frame: () => std('dashFrame', { color: 0x36373a, roughness: 0.40, metalness: 0.12 }),
  piano: () => std('dashPiano', { color: 0x070708, roughness: 0.12, metalness: 0.2 }),
  cavity: () => std('dashCavity', { color: 0x030303, roughness: 0.95, side: THREE.DoubleSide }),
  vane: () => std('dashVane', { color: 0x222326, roughness: 0.38, metalness: 0.1 }),
  key: () => std('dashKey', { color: 0x17181a, roughness: 0.5 }),
  dull: () => std('dashRubber', { color: 0x161617, roughness: 0.78 }),
  pad: () => std('dashPad', { color: 0x2b2c2f, roughness: 0.78 }),
  seam: () => std('dashSeam', { color: 0x0c0c0d, roughness: 0.9 }),
  thread: () => std('dashThread', { color: 0x5a5956, roughness: 0.85 }),
  silver: () => std('dashSilver', { color: 0xb4b7bb, roughness: 0.32, metalness: 0.9 }),
  /** turned aluminium of the knob grips: bright from any side (5488) */
  alu: () => std('knobAlu', { color: 0xdcdee1, roughness: 0.26, metalness: 1 }),
  /** dark aluminium brushed along its length: v runs across the grain (7874) */
  brushed: () => std('dashBrushed', { color: 0xffffff, roughness: 1, metalness: 0.82, ...grain('#6b6e73', 0.42) }),
  panel: () => std('dashBrushedPanel', { color: 0xffffff, roughness: 1, metalness: 0.78, ...grain('#62656b', 0.36) }),
  /** bright diamond-knurled strip on the console rails and the tray bar (5488) */
  knurl: () => { const m = std('railKnurl', { color: 0xb2b5b9, roughness: 0.42, metalness: 0.85 }); if (!m.bumpMap) { m.bumpMap = tiled(64, 64, [30, 30], (g) => { g.fillStyle = '#888'; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const q = g.createRadialGradient(x * 16 + 8, y * 16 + 8, 0, x * 16 + 8, y * 16 + 8, 8); q.addColorStop(0, '#fff'); q.addColorStop(1, '#222'); g.fillStyle = q; g.fillRect(x * 16, y * 16, 16, 16); } }, false); m.bumpScale = 0.5; } return m; },
};
/** brushed metal: hairlines along u, only a few percent apart in tone; the look comes from the roughness */
function grain(hex, rough) {
  const n = parseInt(hex.slice(1), 16), base = [n >> 16, (n >> 8) & 255, n & 255], L = Array.from({ length: 512 }, () => rnd());
  const lines = (f) => tiled(512, 512, [1, 3], (g) => { for (let y = 0; y < 512; y++) { g.fillStyle = f(L[y]); g.fillRect(0, y, 512, 1); } for (let i = 0; i < 2600; i++) { g.globalAlpha = 0.05; g.fillStyle = rnd() < 0.5 ? '#fff' : '#000'; g.fillRect(rnd() * 512 - 60, (rnd() * 512) | 0, 30 + rnd() * 220, 1); } g.globalAlpha = 1; }, false);
  const map = lines((v) => `rgb(${base.map((c) => Math.round(c * (0.95 + v * 0.10))).join()})`); map.colorSpace = THREE.SRGBColorSpace;
  return { map, roughnessMap: lines((v) => { const r = Math.round(255 * (rough - 0.05 + v * 0.10)); return `rgb(${r},${r},${r})`; }) };
}

/** All dash/wheel labels share one atlas (one material, so they merge into one draw call). */
const atlas = (() => {
  let c = null, m = null, x = 4, y = 4, row = 0; const W = 2048, H = 2048;
  return {
    mat: () => m,
    add(w, h, draw) {
      if (!c) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; c = cv.getContext('2d'); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m = new THREE.MeshStandardMaterial({ name: 'dashLabels', map: t, emissive: 0xdfe8ff, emissiveMap: t, emissiveIntensity: 0, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); }
      if (x + w + 4 > W) { x = 4; y += row + 6; row = 0; }
      if (y + h > H) console.warn('[dash] label atlas is full');
      c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.fillStyle = c.strokeStyle = '#d9dde2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineCap = c.lineJoin = 'round'; draw(c, w, h); c.restore();
      const r = { m, u0: x / W, u1: (x + w) / W, v0: 1 - (y + h) / H, v1: 1 - y / H }; x += w + 6; row = Math.max(row, h); m.map.needsUpdate = true; return r;
    },
  };
})();
export const labelMat = () => atlas.mat();
export const label = (key, w, h, draw) => atlas.add(w, h, draw);
/** plane for an atlas entry (or a plain material) */
export function labelMesh(l, w, h) { const g = new THREE.PlaneGeometry(w, h); if (l.m) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, l.u0 + (l.u1 - l.u0) * uv.getX(i), l.v0 + (l.v1 - l.v0) * uv.getY(i)); } return new THREE.Mesh(g, l.m || l); }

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
 * Rotary knob standing on z = 0. Coarse grip segments divided by narrow slots, flat glass or rubber face (7875, 5488).
 * Returns a group; face plane at z = depth − 0.0004.
 */
export function knob(r, depth, { grip = TM.chrome(), face = DM.piano(), slots = 18, rimW = 0.12 } = {}) {
  const k = new THREE.Group(), per = 6, n = slots * per, prof = [[0.93, 0], [1, 0.0008], [1, depth * 0.62], [1, depth * 0.62], [0.985, depth - 0.0012], [0.965, depth - 0.0003], [1 - rimW, depth]], rows = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, q = i % per, cut = q === 0 ? 0.045 : 0; rows.push(prof.map(([f, z], j) => { const rr = r * (f - (j >= 1 && j <= 4 ? cut : j === 5 ? cut * 0.4 : 0)); return [Math.cos(a) * rr, Math.sin(a) * rr, z]; })); }
  const g = new THREE.Mesh(skin(rows, (p) => [p[0], p[1], 0.002]), grip); g.name = 'knobGrip'; g.receiveShadow = true; k.add(g);
  const cap = new THREE.Mesh(new THREE.LatheGeometry([[0, depth - 0.0004], [r * (0.96 - rimW), depth - 0.0004], [r * (1 - rimW) + 0.0002, depth - 0.0010]].map(([x, y]) => new THREE.Vector2(x, y)), 40), face); cap.rotation.x = Math.PI / 2; cap.name = 'knobFace'; k.add(cap);
  { const p = cap.geometry; p.computeVertexNormals(); const nn = p.attributes.normal; if (nn.getY(0) < 0) { const ix = p.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } p.computeVertexNormals(); } }
  return k;
}

/** Slatted air vent filling the opening [a0, a1] × [b0, b1]: wedge vanes with a lit front edge, rear guides, thumb tab with bright ends. */
export function vent(parent, { a0, a1, b0, b1, n, c = 0, tab = 0.030, tabB = null, taper = 0 }) {
  const w = a1 - a0, h = b1 - b0, cx = (a0 + a1) / 2, cy = (b0 + b1) / 2, add = (m, x, y, z, name) => { m.position.set(x, y, z); m.name = name; m.receiveShadow = true; parent.add(m); return m; };
  const well = [[a0 - 0.002, b0 - 0.002], [a1 + 0.002, b0 - 0.002], [a1 + 0.002, b1 + 0.002], [a0 - 0.002, b1 + 0.002], [a0 - 0.002, b0 - 0.002]];
  add(new THREE.Mesh(skin(well.map(([x, y]) => [[x, y, c - 0.003], [x, y, c - 0.046], [cx, cy, c - 0.046]]), [0, 0, 1]), DM.cavity()), 0, 0, 0, 'ventWell');
  const vg = (len) => { const s = shapeFrom([[0, 0.0016], [0.003, 0.0021], [0.024, 0.0011], [0.024, -0.0011], [0.003, -0.0021], [0, -0.0016]]), g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); g.rotateY(Math.PI / 2); return g; };   // nose at z = 0, running back
  for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, m = new THREE.Mesh(vg(w + 0.002 - taper * f), DM.vane()); m.rotation.x = 0.20; add(m, cx, b0 + h * f, c - 0.006, 'ventVane'); }
  for (let i = 0; i < 4; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.0018, h, 0.012), DM.vane()), a0 + (w * (i + 0.5)) / 4, cy, c - 0.036, 'ventRear');
  const ty = tabB ?? b0 + (h * (Math.floor(n / 2) + 0.5)) / n, tw = Math.min(tab, w * 0.62);
  const body = slab(roundedRectShape(tw, 0.0125, 0.0028), 0.016, 0.002, DM.key(), 2); add(body, cx, ty, c + 0.0045, 'ventTab');
  for (const s of [-1, 1]) add(slab(roundedRectShape(0.0052, 0.0138, 0.0020), 0.0168, 0.0016, TM.chrome(), 2), cx + s * (tw / 2 - 0.0018), ty, c + 0.0052, 'ventTabEnd');
}
