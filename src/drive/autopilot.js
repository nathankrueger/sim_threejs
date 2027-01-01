// Lets the truck follow the road by itself: for riding along, and for the tests, which drive for miles this way. It looks a few truck lengths ahead, keeps right, slows down before a bend as far as the bend
// asks, and at the end of a road it stops. Numbers only.
//   new Autopilot(roads)    .drive(vehicle, dt) → { gas, brake, steer }
import { AXLE, MPH, STEER } from './spec.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Autopilot {
  constructor(roads) { this.roads = roads; this.r = null; this.i = 0; this.way = 0; this.sum = 0; this.q = {}; }
  drive(v) {
    const { roads, q } = this, out = { gas: 0, brake: 0, steer: 0 }; if (!this.r) { let b = 1e18; for (const r of roads.list) for (let k = 0; k < r.n; k++) { const d = (r.p[k * 5] - v.p[0]) ** 2 + (r.p[k * 5 + 1] - v.p[2]) ** 2; if (d < b) { b = d; this.r = r; this.i = k; } } const p = this.r.p, a = Math.min(this.i, this.r.n - 2) * 5; this.way = (p[a + 5] - p[a]) * v.R[0] + (p[a + 6] - p[a + 1]) * v.R[6] >= 0 ? 1 : -1; }
    const { r, way } = this, p = r.p, n = r.n, s = Math.max(0, v.speed); let best = 1e18; for (let k = Math.max(0, this.i - 12); k < Math.min(n, this.i + 13); k++) { const d = (p[k * 5] - v.p[0]) ** 2 + (p[k * 5 + 1] - v.p[2]) ** 2; if (d < best) { best = d; this.i = k; } }
    const ahead = 7.5 + s * 0.95, j = clamp(this.i + way * Math.round((AXLE.front.x * 0.4 + ahead) / 2), 0, n - 1), a = clamp(j, 1, n - 2) * 5, dx = p[a + 5] - p[a - 5], dz = p[a + 6] - p[a - 4], l = Math.hypot(dx, dz) || 1, o = way * Math.min(1.9, r.half * 0.45), tx = p[j * 5] - dz / l * o, tz = p[j * 5 + 1] + dx / l * o;
    const ex = tx - v.p[0], ez = tz - v.p[2], fx = ex * v.R[0] + ez * v.R[6], fz = ex * v.R[2] + ez * v.R[8]; out.steer = clamp(Math.atan(2 * AXLE.front.x * fz / Math.max(16, fx * fx + fz * fz)) / STEER.most, -1, 1);
    // as fast as the road allows: its limit, and 0.17 g sideways in every bend within reach of the brakes
    let most = (r.surface === 'gravel' ? 29 : Math.min(60, r.mph || 55)) * MPH; for (let k = 0; k < 90; k++) { const w = this.i + way * k; if (w < 2 || w > n - 3) { most = Math.min(most, Math.sqrt(2 * 1.1 * Math.max(0, k * 2 - 9))); break; } const c = Math.abs(p[w * 5 + 4]); most = Math.min(most, Math.sqrt(1.7 / Math.max(c, 1e-4) + 2 * 1.1 * k * 2)); }
    const err = most - s; this.sum = clamp(this.sum + err * 0.0012, -0.15, 0.5); out.gas = clamp(err * 0.16 + this.sum, 0, 0.85); if (err < -0.7) { out.brake = clamp(-err * 0.11, 0, 0.6); out.gas = 0; } if (most < 0.4 && s < 1) out.brake = 0.5; void roads; void q; return out;
  }
}
