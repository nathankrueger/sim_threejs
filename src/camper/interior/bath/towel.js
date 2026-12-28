// The towel over the rod in the wet bath (3073, 3074): a black surf towel, "Hurley" in blackletter down its whole length, read from below: H, u, r, l; the rest goes over the rod to the back. Scratches run
// through the cream letters, two red splashes lie behind them, a leaf vine beside them. Its left edge is folded forward over the print. The print is traced (scripts/towel.py), its colours are the photo's.
import * as THREE from 'three';
import { CREAM, FIELD, RED } from './towel.data.js';

const CLOTH = '#25252a', Z = [-0.468, -1.069], LONG = 0.850, BACK = 0.44, TOP = 0.040;      // edges; how far it hangs in front and behind; cloth over the rod that the picture shows too
const PX = 1.7;                                                                            // pixels of the picture per millimetre
// its free edge runs outward on the way down, 11 cm from the rod's end to the foot; up at the rod it is gathered (3073 and 3074 agree within two centimetres): [below the rod, z]
const EDGE = [[0, -0.956], [0.05, -0.960], [0.13, -0.971], [0.20, -0.983], [0.30, -1.000], [0.40, -1.020], [0.50, -1.034], [0.65, -1.054], [0.86, -1.067], [2, -1.067]], WIDE = Z[0] - Z[1];
const edge = (s) => { let i = 0; while (s > EDGE[i + 1][0]) i++; const [a, b] = [EDGE[i], EDGE[i + 1]], k = Math.max(0, (s - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * k; };
const smooth = THREE.MathUtils.smoothstep, wide = (Z[0] - Z[1]) * 1000, high = (LONG + TOP) * 1000;

function outlines(text) { // number of corners, then x, y of each, in half millimetres
  const raw = atob(text), n = new Int16Array(Uint8Array.from(raw, (c) => c.charCodeAt(0)).buffer), L = []; for (let i = 0; i < n.length;) { const k = n[i++], l = []; for (let j = 0; j < k; j++, i += 2) l.push([n[i] / 2, n[i + 1] / 2]); L.push(l); } return L;
}

function material() {
  const c = document.createElement('canvas'); c.width = Math.round(wide * PX / 4) * 4; c.height = Math.round(high * PX / 4) * 4; const g = c.getContext('2d'), sx = c.width / wide, sy = c.height / high; g.fillStyle = CLOTH; g.fillRect(0, 0, c.width, c.height);
  // the field's left edge was solved at z -0.495 in the photos' frame, 3.7 % larger than the rig's (mold.js)
  const k = 0.963, x0 = (Z[0] + 0.4930) * 1000, trace = (text) => { g.beginPath(); for (const l of outlines(text)) { l.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); } };
  const print = () => { g.fillStyle = '#5c1519'; trace(RED); g.fill('evenodd'); g.fillStyle = '#cdcabd'; trace(CREAM); g.fill('evenodd'); };
  g.save(); g.scale(sx, sy); g.translate(x0, TOP * 1000 - 3); g.scale(k, 1); print(); g.restore();
  // the letter at the rod goes on over it
  g.save(); g.beginPath(); g.rect(0, 0, c.width, (TOP * 1000 - 1) * sy); g.clip(); g.scale(sx, sy); g.translate(x0, TOP * 1000 - 3); g.scale(k, -1); g.translate(0, -5); print(); g.restore();
  // terry: short loops in rows, a little uneven; the print lies in the loops too
  let sd = 5; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, im = g.getImageData(0, 0, c.width, c.height), D = im.data, W = c.width, soft = Array.from({ length: 40 }, () => Array.from({ length: 24 }, rnd));
  for (let y = 0, i = 0; y < c.height; y++) { const v = y / c.height * 38, b = v | 0, fv = v - b; for (let x = 0; x < W; x++, i += 4) { const u = x / W * 22, a = u | 0, fu = u - a, q = (soft[b][a] * (1 - fu) + soft[b][a + 1] * fu) * (1 - fv) + (soft[b + 1][a] * (1 - fu) + soft[b + 1][a + 1] * fu) * fv, l = D[i + 1] > 90 ? 1 : 0;
    const m = 1 + (rnd() - 0.5) * (l ? 0.13 : 0.42) + (q - 0.5) * (l ? 0.10 : 0.36) + ((y & 1) ? 0.03 : -0.03); D[i] *= m; D[i + 1] *= m; D[i + 2] *= m; } }
  g.putImageData(im, 0, 0);
  // the hem, turned under and overcast with grey thread, along the foot and up the right edge (3073)
  const stitch = (x, y, dx, dy) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); }, H = c.height; g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, H - 9.5 * sy, W, 1.6 * sy); g.fillRect(W - 7.5 * sx, TOP * 1000 * sy, 1.3 * sx, H); g.lineWidth = 0.75 * sy; g.lineCap = 'round';
  for (let x = 1; x < wide; x += 2.7) { g.strokeStyle = `rgba(${150 + rnd() * 40 | 0},${148 + rnd() * 40 | 0},${145 + rnd() * 40 | 0},${0.30 + rnd() * 0.5})`; stitch(x * sx, H - (6.4 + rnd() * 0.8) * sy, 1.5 * sx, 5.2 * sy); }
  for (let y = TOP * 1000 + 30; y < high - 4; y += 2.9) { g.strokeStyle = `rgba(150,148,146,${0.12 + rnd() * 0.32})`; stitch(W - (5.2 + rnd() * 0.6) * sx, y * sy, 4.4 * sx, 1.2 * sy); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ name: 'bathTowel', map: t, roughness: 1, side: THREE.DoubleSide });
}

/** xr, yr: the rod's axis */
export function towel(xr, yr) {
  const pos = [], uv = [], idx = [], vAt = (s) => 1 - (TOP + s) / (LONG + TOP), DARK = [0.985, 0.30], Rz = 0.0101;
  // how far the cloth hangs in front of the rod, s down from it, f across from the fold (0) to the free edge (1): it lies on the rod and falls away from it further down, over the open lid it leans back to the wall
  // (3074); a sharp crease where it had lain folded, 41 cm from the print's left, drifts to the left on its way down
  const front = (f, s) => { const sag = Math.min(1, s / 0.45), z = f * WIDE, q = z / 0.516, c = 0.415 - 0.075 * s / LONG, d = z - c;
    return Rz + 0.0062 * (1 - Math.max(0, 1 - s / 0.10) ** 2) + sag * (0.0058 * Math.sin(q * 7.2 + 0.4) + 0.0030 * Math.sin(q * 17 + 1.7 + s * 2.2) + 0.0085 * Math.exp(-Math.abs(d) / 0.016) - 0.010 * smooth(d, 0.0, 0.10) + 0.006 * Math.sin(Math.min(1, q) * Math.PI)) - 0.030 * smooth(s, 0.50, LONG); };
  const foot = (f) => 0.822 + 0.036 * Math.min(1, f * WIDE / 0.33) + 0.0030 * Math.sin(f * 9);
  // column f (0 to 1) lies at z; the black border right of the print takes up what the edge leaves
  const across = (f, s) => { const z = Z[0] - WIDE * f - 0.010 * Math.min(1, f * WIDE / 0.516) * Math.min(1, s / 0.6), E = edge(s), c = Math.max(-0.985, E + 0.075), n = Z[1] - 0.010 * Math.min(1, s / 0.6); return z >= c ? z : c + (z - c) * (E - c) / (n - c); };
  // lower down it lies over the toilet paper's cover, whose corner stands 12 cm out of the wall there (3073, 3074: it hides the cover's left half): how far it is pushed out. What is pushed out toward the photos'
  // cameras was seen further to the side than it is: it comes back by 1.39 of that
  const pushed = (z, s) => { const q = -0.915 - z; return smooth(s, 0.12, 0.35) * (1 - smooth(s, 0.52, 0.80)) * (q + Math.sqrt(q * q + 0.0009)) / 2 / 2.39; };
  // the print stays where it is, only the last ten centimetres give so that the hem ends up at the foot
  const down = (S, F) => S + (LONG - F) * smooth(S, F - 0.10, F);
  const sheet = (rows, cols, at) => { const o = pos.length / 3; rows.forEach((r) => cols.forEach((c) => { const [x, y, z, u, v] = at(r, c); pos.push(x, y, z); uv.push(u, v); })); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < cols.length - 1; i++) { const a = o + j * cols.length + i, b = a + cols.length; idx.push(a, a + 1, b, b, a + 1, b + 1); } };
  const path = [...Array.from({ length: 12 }, (_, i) => [-1, BACK * (1 - i / 12)]), ...Array.from({ length: 11 }, (_, i) => [0, i / 10]), ...Array.from({ length: 40 }, (_, i) => [1, (i + 1) / 40])], U = [...Array.from({ length: 51 }, (_, i) => i / 50 * 0.855), ...Array.from({ length: 22 }, (_, i) => 0.855 + (i + 1) / 22 * 0.145)];
  sheet(path, U, ([side, s], f) => {
    if (side < 0) return [xr - Rz - 0.003 * Math.min(1, s / 0.3) * Math.sin(f * 12), yr - s, across(f, 0), 0.985 * f, vAt(-TOP * 0.95)];
    if (!side) { const a = Math.PI * (1 - s); return [xr + Math.cos(a) * Rz, yr + Math.sin(a) * Rz, across(f, 0), f, vAt(-Rz * a)]; }
    const F = foot(f), S = s * F, z = across(f, S), l = pushed(z, S); return [xr + front(f, S) + l, yr - S, z + 1.39 * l, f, vAt(down(S, F))]; });
  // the left edge, turned forward: a soft lobe that stands two centimetres in front of the print and goes over the rod with it
  const lobe = [[-0.4040, 0.0040], [-0.4060, 0.0130], [-0.4180, 0.0205], [-0.4420, 0.0235], [-0.4680, 0.0230], [-0.4880, 0.0205], [-0.4985, 0.0160], [-0.5015, 0.0110], [-0.4990, 0.0065], [-0.4900, 0.0035], [-0.4700, 0.0015]], rows = [...Array.from({ length: 9 }, (_, i) => [0, i / 8]), ...Array.from({ length: 30 }, (_, i) => [1, (i + 1) / 30])];
  sheet(rows, lobe.map((_, i) => i), ([side, s], i) => { const [z, h] = lobe[i], f = Math.max(0, (Z[0] - z) / WIDE), H = h * 0.55; if (!side) { const a = Math.PI * (1 - s) * 0.98 + 0.02, r = Rz + H * 0.6; return [xr + Math.cos(a) * r, yr + Math.sin(a) * r, z, ...DARK]; }
    const S = s * (foot(0) + 0.010 + 0.35 * h), k = smooth(S, 0, 0.12); return [xr + front(f, S) + H * 0.6 * (1 - k) + h * k, yr - S, z - 0.010 * smooth(S, 0.2, 0.8) * (i > 4 ? 0.7 : 0.2), DARK[0] - 0.010 * i / 10, 0.55 - 0.4 * s]; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return new THREE.Mesh(g, material());
}
