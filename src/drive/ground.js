// What the tyres stand on, as vehicle.js asks for it: the drawn surface of road or land at a place, how it slopes, its grip, and the small unevenness nobody sees but everybody feels (which is not drawn:
// two millimetres on asphalt, washboard and pebbles on gravel, tufts on grass). Numbers only.
//   roadGround(land, roads) → (x, z, out) => out     out: h, nx, ny, nz, mu, rough, roll, soft (how hard it is to slide across), kind ('asphalt' 'gravel' 'grass')
import { Roads, VERGE } from './world/roads.js';

const hash = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
/** smooth random hills, −1…1, `s` metres from one to the next */
export function bumps(x, z, s) { const u = x / s, v = z / s, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b); return 2 * ((hash(i, j) * (1 - p) + hash(i + 1, j) * p) * (1 - q) + (hash(i, j + 1) * (1 - p) + hash(i + 1, j + 1) * p) * q) - 1; }
export const KIND = {
  asphalt: { soft: 0, mu: 1.0, roll: 0.0105, rough: 0.0022, at: (x, z) => 0.0016 * bumps(x, z, 0.9) + 0.0030 * bumps(x + 7, z, 4.3) },
  gravel: { soft: 0.12, mu: 0.66, roll: 0.019, rough: 0.008, at: (x, z, q) => 0.0042 * bumps(x, z, 0.42) + 0.0050 * bumps(x + 3, z, 1.7) + 0.008 * bumps(x, z + 5, 7) + (q ? 0.0034 * Math.max(0, bumps(x, z, 34)) * Math.sin((q.i + q.t) * 2 * 2 * Math.PI / 0.72) : 0) },      // the last: washboard, here and there
  grass: { soft: 0.62, mu: 0.56, roll: 0.048, rough: 0.02, at: (x, z) => 0.012 * bumps(x, z, 0.7) + 0.022 * bumps(x + 9, z, 2.9) },
};
export function roadGround(land, roads) {
  const q = {}, s = { nx: 0, nz: 0, pad: 0 };
  return (x, z, out) => {
    roads.near(x, z, q); let h = land.height(x, z, s), kind = s.pad > 0.35 ? 'gravel' : 'grass', gx = -s.nx, gz = -s.nz; if (h !== h) h = -1e6;
    if (q.r && q.out < VERGE && !q.end) {
      const y = roads.height(q); if (y > h - 0.002) { h = y; kind = q.out < 0.05 ? q.r.surface : 'gravel'; const p = q.r.p, a = q.i * 5, along = (p[a + 7] - p[a + 2]) / roads.step, b = p[a + 3], c = (b + (Roads.crown(q.r, q.side + 0.05) - Roads.crown(q.r, q.side - 0.05)) / 0.1); gx = along * q.dx + c * -q.dz; gz = along * q.dz + c * q.dx; }
    }
    const k = KIND[kind], l = 1 / Math.hypot(gx, 1, gz); out.h = h + k.at(x, z, q.r && q.out < 0 ? q : null); out.nx = -gx * l; out.ny = l; out.nz = -gz * l; out.mu = k.mu; out.roll = k.roll; out.rough = k.rough; out.soft = k.soft; out.kind = kind; return out;
  };
}
