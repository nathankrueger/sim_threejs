// 20 lb Manchester grill cylinder as it stands in the owner's propane closet. Photo 5965, measured with a camera
// solved from the vinyl swoosh, the door frame and the cylinders themselves (heights above the foot):
// foot ring 0–31 mm, body Ø 305 mm, straight part 98–292, dome to 372, collar to 462; label 109–285 with a 16 mm red
// band at its foot. The label faces the rear of the truck (its middle 14° toward the outside).
import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { mat } from '../../core/materials.js';
import { mergeGeometries } from '../../core/geom.js';
import { boxMat } from './hatch-light.js';

export const TANK = { R: 0.1525, collar: 0.462, outlet: 0.405 };
const R = TANK.R, L0 = 0.100, L1 = 0.292, RAD = Math.PI / 180, FACE = 166;         // label canvas from 100 to 292 mm; direction its middle looks (0 = forward, 90 = out of the door, 180 = rear)
const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (name) o.name = name; return o; };
const V2 = (a) => a.map((p) => new THREE.Vector2(...p));
/** height of the dome at distance r from the axis */
export const domeY = (r) => 0.292 + 0.080 * Math.pow(Math.max(0, 1 - Math.pow(r / R, 2.4)), 1 / 2.4);

/** Text set to an exact width and cap height, whatever font the machine has. x = left edge, y = baseline. */
function fit(g, text, x, y, w, cap, font, { stroke = 0, strokeStyle, fill = true, skew = 0 } = {}) {
  g.save(); g.font = `${font.replace('#', '100')}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const m = g.measureText(text), l = m.actualBoundingBoxLeft, W = m.actualBoundingBoxRight + l, H = g.measureText('H').actualBoundingBoxAscent || 72;
  g.transform(w / W, 0, -skew, cap / H, x + l * w / W, y);
  if (stroke) { g.lineWidth = stroke; g.lineJoin = 'round'; if (strokeStyle) g.strokeStyle = strokeStyle; g.strokeText(text, 0, 0); }
  if (fill) g.fillText(text, 0, 0); g.restore();
}
const HEAVY = '900 #px Impact, "Haettenschweiler", "Arial Black", "Liberation Sans Narrow", Arial, sans-serif', BOLD = 'bold #px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif', SERIF = 'bold #px Georgia, "Liberation Serif", "Times New Roman", serif';

function labelTexture(seed) {
  const W = 3072, H = Math.round(W * (L1 - L0) / (2 * Math.PI * R)), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), k = H / (L1 - L0), r = rng(seed);
  const Y = (y) => (L1 - y) * k, X = (deg) => W * (0.5 + (FACE - deg) / 360), yT = 0.285, yR = 0.125, yB = 0.109, F = (f) => Y(yT - f * (yT - yR)), S = (f) => f * (yT - yR) * k;   // F: 0 = top of the black, 1 = top of the red band
  g.fillStyle = '#f0f0ed'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#0d0d0e'; g.fillRect(0, F(0), W, F(1) - F(0));
  // danger line on the clear film above the black, print rules below the red
  g.fillStyle = '#1b1b1b'; for (const d of [222, 102, -18]) fit(g, 'DANGER • FLAMMABLE GAS UNDER PRESSURE • LEAKING LP-GAS MAY CAUSE A FIRE OR EXPLOSION IF IGNITED', X(d), Y(yT + 0.0011), 0.262 * k, 0.0026 * k, BOLD);
  // brushed grey plate glowing behind the gear, light arcs sweeping through
  const gx = X(196), gy = F(0.33), glow = g.createRadialGradient(gx, gy, 20, gx, gy, 400);
  glow.addColorStop(0, 'rgba(178,180,184,0.95)'); glow.addColorStop(0.3, 'rgba(126,128,132,0.72)'); glow.addColorStop(0.62, 'rgba(66,68,72,0.36)'); glow.addColorStop(1, 'rgba(13,13,14,0)');
  g.save(); g.beginPath(); g.rect(0, F(0), W, F(1) - F(0)); g.clip(); g.fillStyle = glow; g.fillRect(gx - 420, 0, 840, H);
  for (const [w, a] of [[13, 0.16], [7, 0.30], [2.6, 0.55]]) { g.strokeStyle = `rgba(226,228,232,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(X(203), F(-0.03)); g.quadraticCurveTo(X(178), F(0.14), X(163), F(0.42)); g.quadraticCurveTo(X(150), F(0.66), X(143), F(1.02)); g.stroke(); }
  g.restore();
  // gear with the big M
  const Rg = S(0.205), gear = new Path2D(), nT = 9;
  for (let i = 0; i < nT * 4; i++) { const a = (i / (nT * 4)) * 2 * Math.PI - 0.17, q = i % 4 < 2 ? Rg : Rg * 0.86, p = [gx + Math.cos(a) * q * 0.96, gy + Math.sin(a) * q]; i ? gear.lineTo(...p) : gear.moveTo(...p); }
  gear.closePath(); gear.ellipse(gx, gy, Rg * 0.70, Rg * 0.73, 0, 0, 2 * Math.PI, true);
  g.save(); g.shadowColor = '#fff'; g.shadowBlur = 16; g.fillStyle = '#111'; g.fill(gear, 'evenodd'); g.fill(gear, 'evenodd'); g.restore(); g.strokeStyle = 'rgba(245,245,245,0.92)'; g.lineWidth = 3; g.stroke(gear); g.fillStyle = '#0f0f10'; g.fill(gear, 'evenodd');
  // MANCHESTER TANK · SINCE 1946
  const red = g.createLinearGradient(0, F(0.2), 0, F(0.45)); red.addColorStop(0, '#e3262d'); red.addColorStop(1, '#c4141b');
  const words = (f) => { f('M', X(203), F(0.432), S(0.222), S(0.222)); f('ANCHESTER', X(187.5), F(0.437), X(130) - X(187.5), S(0.168)); };
  const COND = 'bold #px "Arial Narrow", "Liberation Sans Narrow", "Trebuchet MS", Arial, sans-serif';
  g.save(); g.shadowColor = '#fff'; g.shadowBlur = 20; words((t, x, y, w, h) => { for (let i = 0; i < 2; i++) fit(g, t, x, y, w, h, COND, { stroke: 17, strokeStyle: 'rgba(238,238,238,0.95)', fill: false }); }); g.restore();
  g.fillStyle = red; words((t, x, y, w, h) => fit(g, t, x, y, w, h, COND, { stroke: 9, strokeStyle: '#0b0b0b' })); words((t, x, y, w, h) => fit(g, t, x, y, w, h, COND, { stroke: 3, strokeStyle: red }));
  g.save(); g.shadowColor = '#fff'; g.shadowBlur = 9; fit(g, 'TANK', X(178.5), F(0.535), S(0.335), S(0.082), HEAVY, { stroke: 15, strokeStyle: '#f4f4f4', skew: 0.06 }); g.restore(); g.fillStyle = '#101011'; fit(g, 'TANK', X(178.5), F(0.535), S(0.335), S(0.082), HEAVY, { stroke: 3, strokeStyle: '#101011', skew: 0.06 });
  g.fillStyle = '#e9e9e9'; fit(g, 'SINCE 1946', X(177.5), F(0.592), S(0.30), S(0.037), SERIF);
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; fit(g, 'Grill', X(178), F(0.778), S(0.30), S(0.140), HEAVY, { stroke: 7 }); fit(g, 'Cylinder', X(187), F(0.943), S(0.585), S(0.140), HEAVY, { stroke: 7 });
  // red band
  g.fillStyle = '#cf1b22'; g.fillRect(0, Y(yR), W, Y(yB) - Y(yR)); g.fillStyle = 'rgba(120,0,6,0.5)'; g.fillRect(0, Y(yB) - 3, W, 3);
  const P = W / 7; for (let i = -1; i < 7; i++) { const x = i * P + 40, y = Y(yB + 0.0050); g.fillStyle = '#fbfbfb'; fit(g, 'www.mantank.com', x, y, P * 0.535, 0.0064 * k, HEAVY); fit(g, 'OPD Equipped', x + P * 0.60, y, P * 0.325, 0.0064 * k, HEAVY); g.fillStyle = '#1a0304'; for (const q of [0.567, 0.962]) { g.beginPath(); g.arc(x + P * q, y - 0.0030 * k, 5.2, 0, 7); g.fill(); } }
  // barcode
  { const x = X(221), w = 0.034 * k, y0 = F(0.745), h = S(0.185); g.fillStyle = '#ecece8'; g.fillRect(x, y0, w, h); g.fillStyle = '#111'; let q = x + 9; while (q < x + w - 10) { const b = 1.6 + r() * 3.6; g.fillRect(q, y0 + 7, b, h - 24); q += b + 1.8 + r() * 3.4; } fit(g, '7 13754 13568 4', x + 8, y0 + h - 4, w - 16, 9, BOLD); g.fillStyle = '#f0f0f0'; fit(g, 'S36699', x + w * 0.2, F(0.985), w * 0.52, 14, BOLD); }
  const lines = (x, y, w, n, h, col, ragged = 0.2) => { g.fillStyle = col; for (let i = 0; i < n; i++) { let q = x; const e = x + w * (1 - r() * ragged); while (q < e) { const b = 4 + r() * 20; g.fillRect(q, y + i * h, Math.min(b, e - q), h * 0.5); q += b + 4; } } };
  // red-edged safety panel round the back, "ATTENTION FILLER" patch to the right of the name
  { const x0 = X(327), x1 = X(236), y0 = F(0.07), y1 = F(0.90); g.fillStyle = '#c8161d'; g.beginPath(); g.roundRect(X(327), y0, X(236) - X(327), y1 - y0, 26); g.fill(); g.fillStyle = '#ecebe6'; g.beginPath(); g.roundRect(x0 + 10, y0 + 76, x1 - x0 - 20, y1 - y0 - 88, 20); g.fill(); g.fillStyle = '#fff'; fit(g, 'WARNING', x0 + 210, y0 + 58, x1 - x0 - 420, 40, HEAVY);
    const w3 = (x1 - x0 - 70) / 3; for (let i = 0; i < 3; i++) { const x = x0 + 28 + i * (w3 + 8); lines(x, y0 + 100, w3 - 8, 13, 13, '#2c2c2c'); g.strokeStyle = '#1c1c1c'; g.lineWidth = 3; g.strokeRect(x + 14, y0 + 286, w3 - 44, 88); g.beginPath(); g.ellipse(x + w3 * 0.36, y0 + 342, 24, 20, 0, 0, 7); g.moveTo(x + w3 * 0.36 - 9, y0 + 322); g.lineTo(x + w3 * 0.36 + 9, y0 + 322); g.moveTo(x + w3 * 0.55, y0 + 306); g.lineTo(x + w3 * 0.55 + 42, y0 + 354); g.moveTo(x + w3 * 0.55 + 42, y0 + 306); g.lineTo(x + w3 * 0.55, y0 + 354); g.stroke(); } }
  { const x = X(115), w = 0.037 * k, y0 = F(0.52), h = S(0.27); g.fillStyle = '#ecebe6'; g.beginPath(); g.roundRect(x, y0, w, h, 9); g.fill(); g.fillStyle = '#cf1b22'; g.beginPath(); g.roundRect(x, y0, w, h * 0.46, [9, 9, 0, 0]); g.fill(); g.fillStyle = '#f7d21c'; fit(g, 'ATTENTION', x + 9, y0 + h * 0.19, w - 18, h * 0.13, HEAVY); fit(g, 'FILLER', x + w * 0.2, y0 + h * 0.39, w * 0.6, h * 0.13, HEAVY); lines(x + 9, y0 + h * 0.53, w - 18, 5, h * 0.085, '#333', 0.35); }
  { const x = X(72); g.fillStyle = '#e8e8e8'; fit(g, 'CAUTION', x, F(0.20), 170, 26, HEAVY); lines(x, F(0.25), 520, 17, 13.5, 'rgba(214,214,214,0.85)', 0.25); fit(g, 'DO NOT REMOVE, DEFACE OR OBLITERATE THIS LABEL', x, F(0.80), 520, 11, BOLD); }
  // wear: the film is nicked and the red band rubbed where the cylinders get lifted in and out
  const worn = (deg, y, w, h, n) => { for (let i = 0; i < n; i++) { const a = r() * 6.3, q = Math.sqrt(r()), x = X(deg) + Math.cos(a) * q * w, z = y + Math.sin(a) * q * h; g.fillStyle = `rgba(236,234,230,${0.35 + r() * 0.6})`; g.beginPath(); g.ellipse(x, z, 1.5 + r() * 9, 0.8 + r() * 3, (r() - 0.5) * 0.5, 0, 7); g.fill(); } };
  worn(190 - r() * 40, Y(0.117), 100 + r() * 90, 13, 46); worn(100 - r() * 30, Y(0.116), 60, 10, 14); worn(150 - r() * 25, F(0.05 + r() * 0.1), 14, 30, 14); worn(125 + r() * 6, F(0.62 + r() * 0.14), 12, 44, 16);
  for (let i = 0; i < 34; i++) { const x = r() * W, y = F(r()), a = (r() - 0.5) * 0.9 + (r() > 0.7 ? 1.57 : 0), q = 12 + r() * 70; g.strokeStyle = `rgba(205,205,205,${0.08 + r() * 0.26})`; g.lineWidth = 0.7 + r() * 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.wrapS = THREE.RepeatWrapping; return t;
}

/** Collar: a ring of 3 mm sheet standing on three feet, open toward the valve outlet, a hand hole beside each post (the hold-down bar runs through them) and two behind. */
function collar() {
  const r = 0.104, th = 0.0028, A = 48, B = 312, ss = THREE.MathUtils.smoothstep, pos = [], nor = [];
  const foot = (t) => Math.max(1 - ss(t, 74, 82), ss(t, 278, 286), ss(t, 162, 168) * (1 - ss(t, 192, 198)));
  const bottom = (t) => 0.379 - 0.031 * foot(t);
  const top = (t) => { const s = Math.min(t - A, B - t) * RAD * r, q = 0.017; return TANK.collar - (s < q ? q - Math.sqrt(q * q - (q - s) ** 2) : 0) - 0.004 * ss(s, 0.03, 0.09); };
  const holes = [[84, 14.5, 0.4055, 0.0195], [276, 14.5, 0.4055, 0.0195], [134, 15, 0.420, 0.0165], [226, 15, 0.420, 0.0165]];
  const hole = (t) => { for (const [c, w, y, h] of holes) { const u = Math.abs(t - c) / w; if (u < 1) { const q = h * Math.pow(1 - u ** 3, 1 / 3); return [y - q, y + q]; } } return [0.4055, 0.4055]; };
  const T = new Set(); for (let t = A; t <= B; t += 3) T.add(t); T.add(B); for (const d of [0.4, 1, 2, 3.5, 5, 7]) { T.add(A + d); T.add(B - d); } for (const [c, w] of holes) for (let i = 0; i <= 16; i++) T.add(+(c - w * Math.cos(i / 16 * Math.PI)).toFixed(3));
  const ts = [...T].sort((a, b) => a - b), at = (t, q, y) => [Math.cos(t * RAD) * q, y, Math.sin(t * RAD) * q];
  const quad = (a, b, c, d, n) => { for (const [p, q] of [[a, n[0]], [b, n[1]], [c, n[2]], [a, n[0]], [c, n[2]], [d, n[3]]]) { pos.push(...p); nor.push(...q); } };
  for (let i = 0; i + 1 < ts.length; i++) {
    const s = ts[i], t = ts[i + 1], hs = hole(s), ht = hole(t), ns = at(s, 1, 0), nt = at(t, 1, 0), m = (v) => v.map((q) => -q), up = [0, 1, 0], dn = [0, -1, 0];
    for (const [a0, a1, b0, b1] of [[bottom(s), hs[0], bottom(t), ht[0]], [hs[1], top(s), ht[1], top(t)]]) {
      quad(at(s, r, a0), at(s, r, a1), at(t, r, b1), at(t, r, b0), [ns, ns, nt, nt]);
      quad(at(t, r - th, b0), at(t, r - th, b1), at(s, r - th, a1), at(s, r - th, a0), [m(nt), m(nt), m(ns), m(ns)]);
      quad(at(s, r, a1), at(s, r - th, a1), at(t, r - th, b1), at(t, r, b1), [up, up, up, up]);
      quad(at(s, r - th, a0), at(s, r, a0), at(t, r, b0), at(t, r - th, b0), [dn, dn, dn, dn]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  // edges rolled over: along the top and down both posts
  const P = []; for (let y = 0.352; y < top(A) - 0.004; y += 0.012) P.push(at(A, r - th / 2, y)); for (const t of ts) P.push(at(t, r - th / 2, top(t))); for (let y = top(B) - 0.006; y > 0.352; y -= 0.012) P.push(at(B, r - th / 2, y));
  const lip = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), 170, 0.0027, 7).toNonIndexed(); lip.deleteAttribute('uv');
  return mergeGeometries([g, lip]);
}

/** Lobed solid: radius q wavy by `w` with n lobes, from y0 to y1, edges rounded by b. Stands on y. */
export function lobed(q, w, n, y0, y1, b, seg = 8) {
  const rows = [[0, y0, 0], [q - b, y0, 0], [q - b * 0.3, y0 + b * 0.3, 0.6], [q, y0 + b, 1], [q, y1 - b, 1], [q - b * 0.3, y1 - b * 0.3, 0.6], [q - b, y1, 0], [0, y1, 0]], M = n * seg, pos = [], idx = [];
  for (const [rr, y, u] of rows) for (let i = 0; i < M; i++) { const a = i / M * 2 * Math.PI, k = rr + u * w * Math.cos(a * n); pos.push(Math.cos(a) * k, y, Math.sin(a) * k); }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < M; i++) { const a = j * M + i, c = j * M + (i + 1) % M; idx.push(a, a + M, c, c, a + M, c + M); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals();
  const N = f.attributes.normal, Q = f.attributes.position, key = new Map();                        // smooth round the rim, crisp across the edges
  for (let i = 0; i < Q.count; i++) { const k = [Q.getX(i).toFixed(4), Q.getY(i).toFixed(4), Q.getZ(i).toFixed(4), Math.round(N.getY(i) * 2)].join(); const e = key.get(k) || [0, 0, 0]; e[0] += N.getX(i); e[1] += N.getY(i); e[2] += N.getZ(i); key.set(k, e); }
  for (let i = 0; i < Q.count; i++) { const e = key.get([Q.getX(i).toFixed(4), Q.getY(i).toFixed(4), Q.getZ(i).toFixed(4), Math.round(N.getY(i) * 2)].join()), l = Math.hypot(...e) || 1; N.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); }
  return f;
}

let paint = null;
const white = () => (paint ||= boxMat(Object.assign(new THREE.MeshPhysicalMaterial({ color: 0xf1f1ee, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.12 }), { name: 'cylinderWhite' })));

/**
 * The cylinder, foot at the origin. open = direction the collar opens (degrees, 0 = forward, 90 = out of the door), out = direction of the
 * valve outlet. Returns { g, body, valve, wheel, top, tip: end of the pigtail's ferrule, dir }.
 */
export function cylinder20lb({ seed = 1, open = 175, out = 180 } = {}) {
  const g = new THREE.Group(), W = white(), brass = mat('brass'), n = 20;
  // paint: lower head, upper head (superellipses), foot ring, collar, valve boss
  const low = [], up = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; const q = R * Math.pow(Math.sin(a), 2 / 2.5); low.push([q, 0.098 - 0.084 * Math.pow(Math.cos(a), 2 / 2.5)]); }
  low.push([R, L0 + 0.004]); up.push([R, L1 - 0.004]); for (let i = n; i >= 0; i--) { const a = i / n * Math.PI / 2; up.push([R * Math.pow(Math.sin(a), 2 / 2.4), 0.2921 + 0.080 * Math.pow(Math.cos(a), 2 / 2.4)]); }
  const shell = mesh(new THREE.LatheGeometry(V2(low), 72), W), dome = mesh(new THREE.LatheGeometry(V2(up), 72), W);
  const ring = mesh(new THREE.LatheGeometry(V2([[0.1005, 0.032], [0.1005, 0.0004], [0.1035, 0.0004], [0.1035, 0.032]]), 56), W);
  const boss = mesh(new THREE.LatheGeometry(V2([[0.026, 0.3705], [0.0225, 0.3745], [0.0215, 0.381], [0.0195, 0.3825], [0, 0.3825]]), 32), W);
  const col = mesh(collar(), W); col.rotation.y = -open * RAD;
  g.add(shell, dome, ring, boss, col);
  // label sleeve
  const lab = boxMat(Object.assign(new THREE.MeshPhysicalMaterial({ map: labelTexture(seed), roughness: 0.36, clearcoat: 0.85, clearcoatRoughness: 0.09 }), { name: 'cylinderLabel' + seed }));
  const body = mesh(new THREE.CylinderGeometry(R + 0.0003, R + 0.0003, L1 - L0, 96, 1, true), lab); body.position.y = (L0 + L1) / 2; body.rotation.y = (90 - FACE) * RAD - Math.PI; g.add(body);
  // OPD valve, seen in 5965: brass body, chromed lobed wheel with a red disc, black plug on a tether
  const v = new THREE.Group(); v.rotation.y = -out * RAD; g.add(v);
  const lat = (p, s = 24) => new THREE.LatheGeometry(V2(p), s), hex = (q, y0, y1) => new THREE.CylinderGeometry(q, q, y1 - y0, 6).translate(0, (y0 + y1) / 2, 0), along = (geo) => geo.rotateZ(-Math.PI / 2).translate(0, TANK.outlet, 0);
  const valve = mesh(mergeGeometries([hex(0.0158, 0.3822, 0.393), lat([[0, 0.392], [0.0125, 0.392], [0.0132, 0.396], [0.0132, 0.420], [0.0110, 0.4245], [0, 0.4245]]), hex(0.0122, 0.4243, 0.4345), lat([[0, 0.434], [0.0085, 0.434], [0.0078, 0.441], [0.0044, 0.4425], [0.0044, 0.452], [0, 0.452]], 16),
    along(lat([[0, 0.006], [0.0105, 0.006], [0.0112, 0.014], ...Array.from({ length: 8 }, (_, i) => [i % 2 ? 0.0148 : 0.0162, 0.0145 + i * 0.0014]), [0.0150, 0.026], [0, 0.026]])), new THREE.CylinderGeometry(0.0034, 0.0034, 0.008, 8).rotateX(Math.PI / 2).translate(-0.003, 0.413, 0.0155)].map((q) => { const f = q.index ? q.toNonIndexed() : q; f.deleteAttribute('uv'); return f; })), brass, 'opdValve');
  v.add(valve);
  const wheel = new THREE.Group(); wheel.position.y = 0.4515; g.add(wheel);
  wheel.add(mesh(lobed(0.0222, 0.0017, 7, 0, 0.0086, 0.0032), mat('chrome'), 'opdWheel'), mesh(new THREE.CylinderGeometry(0.0098, 0.0098, 0.0008, 24).translate(0, 0.0089, 0), new THREE.MeshStandardMaterial({ color: 0x8d2a24, roughness: 0.5 })));
  // quick-closing coupling: dark green hand nut, brass nipple, crimped ferrule
  v.add(mesh(along(lobed(0.0272, 0.0014, 8, 0.0235, 0.0515, 0.0036)), new THREE.MeshStandardMaterial({ color: 0x1f3a33, roughness: 0.55 })));
  v.add(mesh(along(lat([[0.0118, 0.0512], [0.0118, 0.0522], [0.0082, 0.0530], [0.0074, 0.0600], [0, 0.0600]])), brass), mesh(along(lat([[0, 0.0598], [0.0076, 0.0598], [0.0080, 0.0615], [0.0080, 0.0800], [0.0070, 0.0815], [0, 0.0815]], 18)), mat('stainlessDark')));
  const side = Math.sin(out * RAD) > 0 ? -1 : 1;                                                     // the plug hangs on the side away from the pigtail
  const T = [[-0.004, 0.437, 0], [-0.030, 0.431, side * 0.016], [-0.058, 0.405, side * 0.030], [-0.064, 0.376, side * 0.040]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const black = mat('plasticBlack'); g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(T), 24, 0.0016, 6), black));
  const plug = mesh(lat([[0, 0], [0.0165, 0], [0.0175, 0.002], [0.0175, 0.014], [0.0150, 0.014], [0.0150, 0.003], [0, 0.003]], 26), black); plug.position.set(-0.066, domeY(0.077) + 0.0035, side * 0.044); plug.rotation.set(side * 0.26, 0, 0.30); g.add(plug);
  const dir = new THREE.Vector3(Math.cos(out * RAD), 0, Math.sin(out * RAD));
  return { g, body, shell: [shell, dome, col, ring], valve, wheel, tip: dir.clone().multiplyScalar(0.081).setY(TANK.outlet), dir };
}
