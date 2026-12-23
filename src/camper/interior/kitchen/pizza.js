// A home-baked pepperoni pizza for the oven (user: "make it look real"; in 5576 one is being pulled out of this very oven).
// Everything is laid out on one flat map in millimetres: the bottom as seen from above, the rim unrolled around it, over the top and down
// the outside, so nothing is stretched. Height, colour, gloss come from the same fields: what stands up is also browner, what is wet shines.
import * as THREE from 'three';
import { clamp01, heightToNormal, makeNoise, mix, rng } from '../../../core/noise.js';

const N = 1024, E = 172, PX = 2 * E / N, L = 168, K = 60, TAU = Math.PI * 2;   // map size, half its width in mm, end of the unrolled rim, rings of the mesh
const len = (x, y) => Math.sqrt(x * x + y * y), smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ramp = (stops) => (t, o) => { let i = 1; while (i < stops.length - 1 && t > stops[i][0]) i++; const [a, p] = stops[i - 1], [b, q] = stops[i], k = clamp01((t - a) / (b - a)); for (let c = 0; c < 3; c++) o[c] = mix(p[c], q[c], k); return o; };
const DOUGH = ramp([[0, [236, 208, 156]], [0.26, [224, 178, 110]], [0.46, [205, 142, 72]], [0.64, [168, 99, 46]], [0.82, [112, 60, 30]], [1, [50, 30, 21]]]);
const CHEESE = ramp([[0, [238, 209, 142]], [0.20, [233, 188, 102]], [0.40, [217, 152, 66]], [0.60, [178, 100, 40]], [0.80, [116, 60, 27]], [1, [66, 35, 19]]]);

/** Noise with features about `cell` mm across, roughly −1…1. Coarse ones are worked out on a coarse grid and blown up, fine ones repeat a tile: a tenth of the time. */
function field(cell, seed, oct = 2, n = N, width = 2 * E) {
  const q = Math.max(1, Math.min(8, 2 ** Math.floor(Math.log2(cell / 2 ** (oct - 1) / (width / n) / 4)))), m = n / q + 1, f = makeNoise(seed), g = new Float32Array(q === 1 ? 0 : m * m), s = width / n * q / cell;
  if (q === 1) {
    const M = 256, c = Math.max(3, Math.round(M * s)), t = new Float32Array(M * M), o = new Float32Array(n * n); for (let y = 0, i = 0; y < M; y++) for (let x = 0; x < M; x++, i++) { let v = 0, a = 1, k = c; for (let e = 0; e < oct; e++) { v += a * f(x / M * k, y / M * k, k, k); a *= 0.5; k *= 2; } t[i] = v * 1.5; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x += M) o.set(t.subarray((y % M) * M, (y % M) * M + M), y * n + x); return o;
  }
  for (let y = 0, i = 0; y < m; y++) for (let x = 0; x < m; x++, i++) { let v = f(x * s, y * s), a = 0.5, k = 2; for (let o = 1; o < oct; o++) { v += a * f(x * s * k + 17 * o, y * s * k + 31 * o); a *= 0.5; k *= 2; } g[i] = v * 1.5; }
  const out = new Float32Array(n * n); for (let y = 0, i = 0; y < n; y++) { const v = (y % q) / q, r = (y / q | 0) * m; for (let x = 0; x < n; x++, i++) { const u = (x % q) / q, j = r + (x / q | 0); out[i] = (g[j] * (1 - u) + g[j + 1] * u) * (1 - v) + (g[j + m] * (1 - u) + g[j + m + 1] * u) * v; } } return out;
}
function blur(h, r, passes = 2, n = N) {
  let a = h, b = new Float32Array(n * n); const k = 1 / (2 * r + 1);
  for (let p = 0; p < passes * 2; p++) { for (let y = 0; y < n; y++) { let s = 0; const o = y * n; for (let x = -r; x <= r; x++) s += a[o + Math.max(0, x)]; for (let x = 0; x < n; x++) { b[x * n + y] = s * k; s += a[o + Math.min(n - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } } const c = a === h ? new Float32Array(n * n) : a; a = b; b = c; }   // rows, turned each time
  return a;
}
const canvas = (rgba, n) => { const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').putImageData(new ImageData(rgba, n, n), 0, 0); return c; };
const texture = (rgba, n, srgb) => { const t = new THREE.CanvasTexture(canvas(rgba, n)); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

/** Slices thrown on by hand: uneven gaps, a few overlaps, none in a pattern. */
function scatter(R) {
  const S = []; while (S.length < 16) {
    let best = null; for (let t = 0; t < 12; t++) { const a = R() * TAU, q = Math.sqrt(R()) * 101, r = 16.4 + R() * 3.8, x = Math.cos(a) * q, y = Math.sin(a) * q; let gap = 1.35, over = null; for (const s of S) { const d = len(x - s.x, y - s.y) / (r + s.r); if (d < gap) { gap = d; over = d < 0.98 ? s : null; } } if (gap > 0.8 && (!best || gap > best.gap)) best = { x, y, r, gap, over }; }
    if (best && !(best.over && (best.over.over || S.some((s) => s !== best.over && len(best.x - s.x, best.y - s.y) < best.r + s.r)))) S.push({ ...best, cup: 2.2 + R() ** 0.8 * 4.8, seed: 100 + S.length * 7, tone: R(), char: R() });
  } return S;
}

function map(slices, R) {
  const n = N * N, H = new Float32Array(n), toast = new Float32Array(n), n60 = field(60, 1), n26 = field(26, 2), n11 = field(11, 3), n5 = field(5, 4), n2 = field(2, 5), n1 = field(0.9, 6, 1), n16 = field(16, 7, 3);
  const at = (x, y) => Math.min(N - 1, Math.max(0, ((y + E) / PX) | 0)) * N + Math.min(N - 1, Math.max(0, ((x + E) / PX) | 0)), f = makeNoise(12), A = 1440, ring = (k, o) => Float32Array.from({ length: A + 1 }, (_, i) => f(Math.cos(i / A * TAU) * k + 40 + o, Math.sin(i / A * TAU) * k + 40) * 1.5);
  const a1 = ring(1.1, 0), a3 = ring(3, 9), a7 = ring(7, 21), foot = a1.map((v, i) => 117.5 + 2.6 * v + 1.8 * a3[i]), cheeseTo = a1.map((v, i) => 116.5 - 3 * a3[(i + 300) % A] + 3.4 * a7[i]), P = { a1, a3, a7, foot, A };
  // bubbles: [x, y, radius, height, browning, burst]
  const splat = (x, y, r, fn) => { const m = Math.ceil(r * 1.5 / PX), X = Math.round((x + E) / PX), Y = Math.round((y + E) / PX); for (let j = Math.max(1, Y - m); j <= Math.min(N - 2, Y + m); j++) for (let i = Math.max(1, X - m); i <= Math.min(N - 2, X + m); i++) { const k = j * N + i, dx = i * PX - E - x, dy = j * PX - E - y, d = len(dx, dy) / r * (1 + 0.22 * n5[k] + 0.10 * n2[k]); if (d < 1.4) fn(k, d); } };
  const cheeseToast = new Float32Array(n), bub = new Float32Array(n);
  for (let i = 0; i < 330; i++) { const a = R() * TAU, q = Math.sqrt(R()) * 119, x = Math.cos(a) * q, y = Math.sin(a) * q, c = n26[at(x, y)] + 0.5 * n60[at(x, y)]; if (c < R() * 1.3 - 0.75) continue;
    const r = 1.6 + 6.4 * R() ** 2, h = 0.40 * r ** 0.8, b = clamp01(0.16 + 0.34 * c + 0.72 * R() ** 2);
    splat(x, y, r, (k, d) => { bub[k] = Math.max(bub[k], h * smooth(1.25, 0.1, d)); cheeseToast[k] = Math.max(cheeseToast[k], b * smooth(1.4, 0, d + 0.22 * n2[k] + 0.12 * n1[k])); }); }
  const blis = new Float32Array(n);
  for (let i = 0; i < 230; i++) { const big = i < 9, a = R() * TAU, q = 124 + R() * (big ? 16 : 34), x = Math.cos(a) * q, y = Math.sin(a) * q, r = big ? 5 + R() * 4.5 : 0.9 + 2.6 * R() ** 2, h = big ? 1.5 + R() * 1.6 : 0.3 * r ** 0.8, b = big ? 0.08 + R() * 0.24 : R() ** 1.5 * 0.55;
    splat(x, y, r, (k, d) => { blis[k] = Math.max(blis[k], h * Math.sqrt(Math.max(0, 1 - d * d))); toast[k] = Math.max(toast[k], b * smooth(1.3, 0.2, d + 0.25 * n2[k] + 0.2 * n1[k])); }); }
  // how close the nearest slice of pepperoni is: cheese swells against it, its orange fat runs out
  const near = new Float32Array(n).fill(99); for (const s of slices) { const m = Math.ceil((s.r + 14) / PX), X = Math.round((s.x + E) / PX), Y = Math.round((s.y + E) / PX); for (let j = Y - m; j <= Y + m; j++) for (let i = X - m; i <= X + m; i++) { const k = j * N + i, d = len(i * PX - E - s.x, j * PX - E - s.y) - s.r * (0.985 - 0.02 * s.cup); if (d < near[k]) near[k] = d; } }

  const C = new Float32Array(n * 3), G = new Float32Array(n), W = new Float32Array(n), p = [0, 0, 0], u = [0, 0, 0];   // colour, roughness, wet film
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const x = (i + 0.5) * PX - E, y = (j + 0.5) * PX - E, q = len(x, y); if (q > E + 2) { C[k * 3] = 190; C[k * 3 + 1] = 130; C[k * 3 + 2] = 70; G[k] = 0.9; continue; }
    const t = ((Math.atan2(y, x) / TAU + 1) % 1) * A | 0, ft = foot[t], c = (q - ft) / (L - ft);
    // dough and rim
    const onRim = smooth(-0.02, 0.22, c) * smooth(1.02, 0.82, c), puff = onRim * (2.4 * n26[k] + 0.75 * n11[k] + 0.2 * n5[k]), crease = Math.max(0, 1 - Math.abs(n16[k]) * 9) * onRim;
    let h = puff + blis[k] * onRim - 0.16 * crease + 0.07 * n2[k] + 0.05 * n1[k];
    const top = smooth(-0.05, 0.25, c) * smooth(0.95, 0.35, c), T = Math.min(0.87, 0.19 + 0.34 * top + 0.16 * n26[k] + 0.13 * n11[k] + 0.07 * n5[k] + 0.05 * n2[k] + 0.05 * puff + toast[k] * onRim - 0.05 * crease + 0.2 * smooth(0.8, 1, c));
    DOUGH(T, p); const flour = 0.42 * smooth(0.05, 0.7, n16[k] + 0.35 * n2[k] + 0.3 * n1[k]) * smooth(0.18, 0.5, c) * (1 - T * 0.6); p[0] = mix(p[0], 243, flour); p[1] = mix(p[1], 230, flour); p[2] = mix(p[2], 206, flour);
    let rough = 0.86 + 0.1 * flour - 0.12 * smooth(0.5, 0.9, T), wet = 0;
    // sauce up to the rim, baked dark where it is thin
    const sauce = smooth(3.2, -1.2, q - ft - 1.6 * n5[k] - 1.2 * a7[t]);
    if (sauce > 0) { const v = 0.5 + 0.35 * n5[k] + 0.3 * n2[k], dry = smooth(-7, 3, q - ft) * 0.6; u[0] = mix(150, 205, v) * (1 - dry * 0.35); u[1] = mix(34, 78, v) * (1 - dry * 0.45); u[2] = mix(14, 28, v) * (1 - dry * 0.4); for (let e = 0; e < 3; e++) p[e] = mix(p[e], u[e], sauce); h += sauce * (0.6 + 0.22 * n2[k] + 0.12 * n5[k]); rough = mix(rough, 0.42 + dry * 0.25, sauce); wet = sauce * (0.5 - dry * 0.4); }
    // mozzarella: lobed edge, a few holes, thin places where the sauce glows through
    const thick = Math.min((cheeseTo[t] - q) / 6 + 0.75 * n11[k] + 0.3 * n5[k] + 0.2, 1.05 + 1.0 * n16[k] + 0.35 * n5[k] + 0.35 * n60[k]), m = smooth(0, 0.55, thick + 0.08 * n2[k]);
    if (m > 0) {
      const body = Math.sqrt(clamp01(thick / 1.1)), gold = smooth(-0.15, 1.15, 0.55 * n26[k] + 0.45 * n16[k] + 0.32 * n5[k] + 0.16 * n2[k]), B = clamp01(0.05 + cheeseToast[k] * (0.6 + 0.5 * body) * (0.75 + 0.5 * gold) + 0.54 * gold + 0.05 * n5[k] + 0.035 * n2[k] + 0.02 * n1[k]), thin = 1 - smooth(0.05, 0.75, thick + 0.12 * n2[k]), fat = clamp01(0.85 * Math.exp(-Math.max(0, near[k]) / 4.5) * (0.8 + 0.5 * n5[k]) + 0.34 * smooth(0, 0.9, n11[k]));
      CHEESE(B, u); const z = 1 - 0.6 * B; u[0] = mix(u[0], 226, 0.75 * thin * z); u[1] = mix(u[1], 120, 0.75 * thin * z); u[2] = mix(u[2], 46, 0.75 * thin * z); u[0] = mix(u[0], 228, 0.62 * fat * z); u[1] = mix(u[1], 138, 0.62 * fat * z); u[2] = mix(u[2], 44, 0.62 * fat * z);
      for (let e = 0; e < 3; e++) p[e] = mix(p[e], u[e], m); const dome = bub[k] * m;
      h = mix(h, 0.9 + 1.9 * body + 0.8 * n11[k] + 0.18 * n5[k] + 0.025 * n2[k] + 0.5 * onRim, m) + dome; rough = mix(rough, 0.40 + 0.28 * smooth(0.45, 0.9, B) - 0.10 * fat + 0.05 * n2[k], m); wet = mix(wet, (1 - smooth(0.4, 0.8, B)) * (0.55 + 0.45 * fat), m);
      if (near[k] > 0) h += m * 0.7 * smooth(5, 0.5, near[k]) * (0.6 + 0.6 * n5[k]);
    }
    H[k] = h; C[k * 3] = p[0]; C[k * 3 + 1] = p[1]; C[k * 3 + 2] = p[2]; G[k] = rough; W[k] = wet;
  }
  // each slice lies in its own shallow bed
  const soft = blur(H, 10); for (const s of slices) { s.h = soft[at(s.x, s.y)]; const g = (x, y) => soft[at(s.x + x, s.y + y)], e = s.r * 0.7; s.tx = (g(e, 0) - g(-e, 0)) / (2 * e); s.ty = (g(0, e) - g(0, -e)) / (2 * e); }
  for (const s of slices) splat(s.x, s.y, s.r, (k, d) => { const x = (k % N) * PX - E - s.x, y = (k / N | 0) * PX - E - s.y; H[k] = mix(H[k], s.h - 0.5 + s.tx * x + s.ty * y, smooth(0.92, 0.66, len(x, y) / s.r)); });
  // crumbled oregano
  for (let i = 0; i < 240; i++) { const a = R() * TAU, q = Math.sqrt(R()) * 119, x = Math.cos(a) * q, y = Math.sin(a) * q, l = 0.5 + 1.25 * R() ** 2, w = l * (0.35 + 0.4 * R()), g = R() * Math.PI, cs = Math.cos(g), sn = Math.sin(g), v = R(); splat(x, y, l * 1.3, (k) => { const X = (k % N) * PX - E - x, Y = (k / N | 0) * PX - E - y, d = len((X * cs + Y * sn) / l, (Y * cs - X * sn) / w) + 0.3 * n1[k]; const m = smooth(1.1, 0.75, d) * 0.9; if (!m) return; C[k * 3] = mix(C[k * 3], 58 + 46 * v, m); C[k * 3 + 1] = mix(C[k * 3 + 1], 62 + 36 * v, m); C[k * 3 + 2] = mix(C[k * 3 + 2], 26 + 14 * v, m); H[k] += 0.22 * m; G[k] = mix(G[k], 0.8, m); W[k] *= 1 - m; }); }
  const low = blur(H, 4), wide = blur(H, 11), col = new Uint8ClampedArray(n * 4), orm = new Uint8ClampedArray(n * 4), fine = new Float32Array(n);
  for (let k = 0; k < n; k++) { const e = Math.exp(-Math.max(0, near[k]) / 1.3), ao = Math.min(1.10, Math.max(0.5, 1 + 0.17 * (H[k] - wide[k]))) * (1 - 0.6 * e), o = k * 4; C[k * 3] = mix(C[k * 3], 160, 0.75 * e); C[k * 3 + 1] = mix(C[k * 3 + 1], 62, 0.75 * e); C[k * 3 + 2] = mix(C[k * 3 + 2], 20, 0.75 * e); if (near[k] < 0) { W[k] = 0; G[k] = 0.7; }   // dark orange fat in the gap under the curled edge
     col[o] = C[k * 3] * ao; col[o + 1] = C[k * 3 + 1] * ao * (0.88 + 0.12 * ao); col[o + 2] = C[k * 3 + 2] * ao * (0.8 + 0.2 * ao); col[o + 3] = orm[o + 3] = 255; orm[o] = 255 * clamp01(W[k]); orm[o + 1] = 255 * clamp01(G[k]); fine[k] = H[k] - low[k]; }
  return { P, low, col, orm, nor: heightToNormal(fine, N, N, 1 / (2 * PX)) };
}

/** The pie: triangles of even size on the unrolled map, folded up into a round, puffed rim. */
function pie({ P, low }) {
  const pos = [], uv = [], idx = [], { a1, a3, a7, foot, A } = P, sample = (x, y) => { const X = (x + E) / PX - 0.5, Y = (y + E) / PX - 0.5, i = X | 0, j = Y | 0, u = X - i, v = Y - j, k = j * N + i; return (low[k] * (1 - u) + low[k + 1] * u) * (1 - v) + (low[k + N] * (1 - u) + low[k + N + 1] * u) * v; };
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), edge = [];
  for (let j = 0; j <= K; j++) for (let i = 0; i < Math.max(1, 6 * j); i++) {
    const t = j ? i / (6 * j) : 0, a = t * TAU, q = L * j / K, x = Math.cos(a) * q, y = Math.sin(a) * q, k = Math.round(t * A), f = foot[k], h = sample(x, y); let r = q, z = 5.2, nr = 0, nz = 1;
    if (q > f - 8) {
      const ro = 142.5 + 2.6 * a1[(k + 500) % A] + 1.4 * a3[(k + 90) % A] + 0.5 * a7[k], w = ro - f, top = 18.5 + 2.6 * a3[(k + 700) % A] + 1.2 * a7[(k + 200) % A], B = [[f - 16, 5.2], [f - 8, 5.2], [f + 0.02 * w, 6.2], [f + 0.20 * w, 5.6 + 0.55 * (top - 5.6)], [f + 0.46 * w, top], [f + 0.80 * w, 0.84 * top], [ro, 0.48 * top], [ro - 0.05 * w, 0.15 * top], [ro - 0.22 * w, 0], [ro - 0.5 * w, 0]], Q = [], M = 5;
      for (let s = 1; s < B.length - 2; s++) for (let e = 0; e < M + (s === B.length - 3 ? 1 : 0); e++) Q.push([0, 1].map((c) => cr(B[s - 1][c], B[s][c], B[s + 1][c], B[s + 2][c], e / M)));
      const D = [0]; for (let s = 1; s < Q.length; s++) D.push(D[s - 1] + len(Q[s][0] - Q[s - 1][0], Q[s][1] - Q[s - 1][1])); const g = (q - f + 8) / (L - f + 8) * D[D.length - 1]; let s = 1; while (s < D.length - 1 && D[s] < g) s++;
      const e = clamp01((g - D[s - 1]) / (D[s] - D[s - 1])), l = D[s] - D[s - 1]; r = mix(Q[s - 1][0], Q[s][0], e); z = mix(Q[s - 1][1], Q[s][1], e); nz = (Q[s][0] - Q[s - 1][0]) / l; nr = -(Q[s][1] - Q[s - 1][1]) / l;
    }
    r += nr * h; z = Math.max(0, z + nz * h); if (j === K) { z = 0; edge.push([r * Math.cos(a), r * Math.sin(a)]); } pos.push(r * Math.cos(a), z, r * Math.sin(a)); uv.push(0.5 + x / (2 * E), 0.5 - y / (2 * E));
  }
  const at = (j, i) => (j ? 1 + 3 * j * (j - 1) + ((i % (6 * j)) + 6 * j) % (6 * j) : 0);
  for (let j = 0; j < K; j++) for (let s = 0; s < 6; s++) for (let i = 0; i <= j; i++) { const o = s * j + i, p = s * (j + 1) + i; idx.push(at(j, o), at(j + 1, p + 1), at(j + 1, p)); if (i < j) idx.push(at(j, o), at(j, o + 1), at(j + 1, p + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return [g, edge];
}

/** All slices in one mesh: thin discs whose edges have curled up into cups, unevenly, each with its own picture in a 4 × 4 atlas. */
const U = 1.2, CELL = 256;
function pepperoni(slices, R) {
  const pos = [], uv = [], idx = [], KT = 8;
  slices.forEach((s, id) => {
    const f = makeNoise(s.seed), base = pos.length / 3, cu = (id % 4 + 0.5) / 4, cv = 1 - ((id / 4 | 0) + 0.5) / 4, wob = (a, k, o) => f(Math.cos(a) * k + 20 + o, Math.sin(a) * k + 20) * 1.5, lift = s.over ? 1.9 : 0.2, tx = s.tx * 0.9 + (R() - 0.5) * 0.08 + (s.over ? (s.over.x - s.x) * 0.0026 : 0), ty = s.ty * 0.9 + (R() - 0.5) * 0.08 + (s.over ? (s.over.y - s.y) * 0.0026 : 0);
    const cup = (a) => s.cup * Math.max(0.12, 0.72 + 0.75 * wob(a, 0.9, 0) + 0.22 * wob(a, 2.6, 5)), rad = (a) => s.r * (1 + 0.035 * wob(a, 1.2, 11) + 0.012 * wob(a, 4, 3));
    const put = (q, a, out, down) => { const c = cup(a), e = smooth(0.55, 1.04, q), h = c * e + 0.5 * f(Math.cos(a) * q * 1.6 + 5, Math.sin(a) * q * 1.6 + 5), r = rad(a) * q * (1 - 0.024 * c * e) + out, x = Math.cos(a) * r, y = Math.sin(a) * r; return [s.x + x, 5.2 + s.h + lift + h - down + tx * x + ty * y, s.y + y]; };
    const vert = (q, a, out, down, u) => { pos.push(...put(q, a, out, down)); uv.push(cu + Math.cos(a) * u / U / 8, cv - Math.sin(a) * u / U / 8); };
    for (let j = 0; j <= KT; j++) for (let i = 0; i < Math.max(1, 6 * j); i++) vert(j / KT, j ? i / (6 * j) * TAU : 0, 0, 0, j / KT);
    const n = 6 * KT, rows = [[1.0, 0.32, 0.22, 1.03], [0.975, 0.55, 0.8, 1.08], [0.72, 0.4, 1.4, 1.17]]; for (const [q, o, d, u] of rows) for (let i = 0; i < n; i++) vert(q, i / n * TAU, o, d, u);
    const at = (j, i) => base + (j ? 1 + 3 * j * (j - 1) + ((i % (6 * j)) + 6 * j) % (6 * j) : 0);
    for (let j = 0; j < KT; j++) for (let k = 0; k < 6; k++) for (let i = 0; i <= j; i++) { const o = k * j + i, p = k * (j + 1) + i; idx.push(at(j, o), at(j + 1, p + 1), at(j + 1, p)); if (i < j) idx.push(at(j, o), at(j, o + 1), at(j + 1, p + 1)); }
    const r0 = base + 1 + 3 * KT * (KT - 1); for (let j = 0; j < rows.length; j++) for (let i = 0; i < n; i++) { const a = r0 + j * n + i, b = r0 + j * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function pepperoniSkin(slices, R) {
  const M = 4 * CELL, mm = 2 * U * 18.4 / CELL, n8 = field(8, 21, 2, M, M * mm), n3 = field(3, 22, 2, M, M * mm), n15 = field(1.5, 23, 2, M, M * mm), n07 = field(0.7, 24, 1, M, M * mm), H = new Float32Array(M * M), col = new Uint8ClampedArray(M * M * 4), orm = new Uint8ClampedArray(M * M * 4);
  for (let y = 0, k = 0; y < M; y++) for (let x = 0; x < M; x++, k++) {
    const id = (y / CELL | 0) * 4 + (x / CELL | 0), s = slices[Math.min(id, slices.length - 1)], X = (x % CELL + 0.5) / CELL * 2 - 1, Y = (y % CELL + 0.5) / CELL * 2 - 1, q0 = len(X, Y) * U, q = q0 > 1 ? 1 - (q0 - 1) * 1.6 : q0, a = Math.atan2(Y, X), o = k * 4;
    const crisp = smooth(0.62, 1.0, q + 0.10 * n8[k] + 0.05 * n3[k] + 0.10 * (s.char - 0.5)), burnt = smooth(0.86, 1.06, q + 0.09 * n8[k] + 0.05 * n3[k]) * smooth(-0.7, 0.9, n8[k] + 1.4 * s.char - 0.6), fat = 0.85 * smooth(0.12, 0.75, n15[k] * 0.62 + n07[k] * 0.42 + n3[k] * 0.38) * (1 - 0.6 * crisp), lean = smooth(0.05, 0.9, -0.7 * n15[k] - 0.5 * n07[k]);
    const ox = X * U - 0.16 * Math.cos(s.seed), oy = Y * U - 0.16 * Math.sin(s.seed), oil = smooth(0.66, 0.38, len(ox, oy) + 0.24 * n8[k] + 0.07 * n3[k] - 0.12 * (s.cup / 6.8 - 0.5)), v = 0.93 + 0.34 * (s.tone - 0.5);
    const c = [mix(154, 194, fat), mix(56, 112, fat), mix(25, 54, fat)]; for (let e = 0; e < 3; e++) { c[e] = mix(c[e], [108, 33, 17][e], clamp01(0.6 * lean + 0.16 * n8[k])); c[e] = mix(c[e], [102, 34, 16][e], 0.7 * crisp); c[e] = mix(c[e], [44, 19, 12][e], 0.85 * burnt); c[e] = mix(c[e], [172, 62, 12][e], 0.42 * oil); c[e] *= v * (1 + 0.05 * n07[k]); }
    if (q0 > 1.03) { const w = smooth(1.03, 1.16, q0); for (let e = 0; e < 3; e++) c[e] *= 1 - 0.4 * w; }
    col[o] = c[0]; col[o + 1] = c[1] * (1.03 + 0.30 * (s.char - 0.5)); col[o + 2] = c[2]; col[o + 3] = orm[o + 3] = 255; orm[o] = 255 * (0.15 + 0.85 * oil); orm[o + 1] = 255 * clamp01(mix(0.54 + 0.12 * crisp + 0.06 * n15[k] - 0.10 * fat, 0.37, oil));
    H[k] = (0.10 * n3[k] + 0.07 * n15[k] + 0.03 * n07[k] + 0.10 * fat + 0.25 * crisp * Math.sin(a * 13 + 4 * n8[k]) * 0.4) * (1 - 0.9 * oil) + 0.14 * oil;
  }
  return { col, orm, nor: heightToNormal(H, M, M, 1 / (2 * mm)), M };
}

export function pizza({ r = 0.145 } = {}) {
  const root = new THREE.Group(); root.name = 'pizza'; const R = rng(4117), slices = scatter(R), k = r / 145;
  const add = (g, m, name) => { const o = new THREE.Mesh(g.scale(k, k, k), m); o.name = name; o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  const m = map(slices, R), [body, edge] = pie(m), nor = texture(m.nor, N), orm = texture(m.orm, N), v2 = (s) => new THREE.Vector2(s, s);
  add(body, new THREE.MeshPhysicalMaterial({ name: 'pizzaTop', map: texture(m.col, N, true), normalMap: nor, normalScale: v2(1), roughnessMap: orm, roughness: 1, clearcoatMap: orm, clearcoat: 0.3, clearcoatRoughness: 0.3, clearcoatNormalMap: nor, clearcoatNormalScale: v2(0.8) }), 'pizzaTop');
  const s = pepperoniSkin(slices, R), sn = texture(s.nor, s.M), so = texture(s.orm, s.M);
  add(pepperoni(slices, R), new THREE.MeshPhysicalMaterial({ name: 'pepperoni', map: texture(s.col, s.M, true), normalMap: sn, roughnessMap: so, roughness: 1, clearcoatMap: so, clearcoat: 0.22, clearcoatRoughness: 0.3, clearcoatNormalMap: sn, side: THREE.DoubleSide }), 'pepperoni');
  // underside: flat, browned in patches by the hot wires
  const n = 256, a = field(30, 41, 2, n, 300), b = field(7, 42, 2, n, 300), c = new Uint8ClampedArray(n * n * 4), p = [0, 0, 0]; for (let i = 0; i < n * n; i++) { DOUGH(clamp01(0.5 + 0.2 * a[i] + 0.18 * b[i]), p); c.set([p[0], p[1], p[2], 255], i * 4); }
  const P = [0, 0, 0], T = [0.5, 0.5], I = []; edge.forEach(([x, z], i) => { P.push(x, 0, z); T.push(0.5 + x / 300, 0.5 + z / 300); I.push(0, i + 1, (i + 1) % edge.length + 1); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? -1 : 0)), 3)); g.setIndex(I);
  add(g, new THREE.MeshStandardMaterial({ name: 'pizzaBase', map: texture(c, n, true), roughness: 0.9 }), 'pizzaBase');
  return root;
}
