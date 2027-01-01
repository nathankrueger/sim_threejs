// Trees that are run into. A trunk holds up to the force its thickness can bear at the height of the bumper; beyond that it gives way: pushed slowly it goes over with its roots and falls ahead, hit fast it
// snaps above the ground, its foot is flung forward and its top comes back over the truck. From then on it is a log: a stiff rod with a weight, that falls, rolls against the rig, lies on the ground and can be
// pushed about. Whatever withstands stops the truck, whose front gives way instead (damage.js). Plain arithmetic, no page: tests/driving.test.mjs.
//   new Timber({ around, ground, take })       around(x, z, r, fn): standing trees, fn(x, y, z, scale, kind, turn, hue, tile, i) · take(tile, i): it stands there no more
//   .gather(v)         the trees near the rig                    .solid(v, F, T)    in every step of the physics: pushes on truck and trunks
//   .step(dt, v)       logs and swaying trees                    .list              all that were touched, for drawing them (world/forest.js)
//   .onBump({ at, dir, speed, deep, force, tree })               the rig's own axes: for damage, sounds, dust
import { KINDS } from './world/treeshape.js';

const G = 9.81, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** the rig as boxes, in its own axes: x from, to; half its width; y from, to */
export const HULL = { truck: [[-1.33, 5.45, 1.02, 0.42, 1.22], [3.70, 5.38, 0.94, 1.22, 1.42], [1.43, 3.55, 0.92, 1.22, 2.06], [-0.6, 0.6, 1.24, 0.5, 1.25]], camper: [[-2.2, 1.35, 1.24, 1.0, 3.46], [1.30, 3.45, 1.24, 2.22, 3.46]] };
/** what a trunk of radius r (metres, at the foot) bears at bumper height, N: between pulling-over tests with spruce and the bending strength of green wood; the half more for the short time a crash takes: guess */
export const bears = (r) => 1.85e5 * (r / 0.15) ** 2.6;

const rot = (q, x, y, z, o) => { const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o; };
const spin = (q, w, h) => { const [x, y, z, s] = q, k = h / 2; q[0] += k * (w[0] * s + w[1] * z - w[2] * y); q[1] += k * (w[1] * s + w[2] * x - w[0] * z); q[2] += k * (w[2] * s + w[0] * y - w[1] * x); q[3] += k * (-w[0] * x - w[1] * y - w[2] * z); const l = 1 / Math.hypot(...q); for (let i = 0; i < 4; i++) q[i] *= l; };

export class Timber {
  constructor({ around, ground, take }) { this.around = around; this.ground = ground; this.take = take; this.list = []; this.near = []; this.from = null; this.load = new Float64Array(6); this.onBump = null; this.stamp = 0; }
  clear() { this.list.length = 0; this.near.length = 0; this.from = null; this.load.fill(0); this.stamp++; }
  /** Reset puts the rig here: nothing felled may lie in the way (a log across the place broke it again at once), and what leans over it goes too */
  clearAt(x, z, r) {
    const far = (t) => { if (t.state !== 'log') return Math.hypot(t.x - x, t.z - z) > r; const [a, b, c, w] = t.q, ux = 2 * (a * b - w * c), uz = 2 * (b * c + w * a), px = x - t.c[0], pz = z - t.c[2], k = Math.max(-t.mid, Math.min(t.L - t.mid, (px * ux + pz * uz) / (ux * ux + uz * uz + 1e-9))); return Math.hypot(px - ux * k, pz - uz * k) > r + t.r; };      // k: the spot along the log that is nearest
    const n = this.list.length; this.list = this.list.filter(far); if (this.list.length !== n) { this.near.length = 0; this.from = null; this.load.fill(0); this.stamp++; }
  }
  gather(v) {
    const x = v.p[0] + v.R[0] * 1.6, z = v.p[2] + v.R[6] * 1.6; if (this.from && Math.hypot(x - this.from[0], z - this.from[1]) < 3) return; this.from = [x, z]; this.near = this.list.filter((t) => t.state !== 'log' && Math.hypot(t.x - x, t.z - z) < 12);
    this.around(x, z, 12, (tx, ty, tz, scale, kind, turn, hue, tile, i) => { if (!scale) return; const K = KINDS[kind], r = Math.max(0.03, K.trunk * scale), H = K.height * scale; this.near.push({ x: tx, y: ty, z: tz, r, H, scale, kind, turn, hue, tile, i, state: 'still', cap: bears(r), mass: 1080 * Math.PI * r * r * H / 3 + 8, lean: 0, vl: 0, dx: 1, dz: 0, give: 0, bend: 0, vb: 0 }); });
  }
  /** from now on it is one of ours: it sways, leans, falls */
  touch(t) { if (t.state !== 'still') return; t.state = 'stand'; this.take?.(t.tile, t.i); this.list.push(t); this.stamp++; if (this.list.length > 90) { const k = this.list.findIndex((q) => q !== t && q.asleep); this.list.splice(Math.max(0, k), 1); } }

  /** trunks that stand, against the rig's outline seen from above; and what the logs did to it since the last picture */
  solid(v, F, T) {
    const R = v.R, L = this.load; if (L[0] || L[1] || L[2]) { for (let i = 0; i < 3; i++) { F[i] += L[i]; T[i] += L[i + 3]; } } if (R[4] < 0.4) return; const h = 0.002;
    for (const t of this.near) {
      if (t.state === 'log' || t.lean > 0.75) continue; const off = Math.tan(t.lean) * 0.8, x = t.x + t.dx * off, z = t.z + t.dz * off, dx = x - v.p[0], dy = t.y - v.p[1], dz = z - v.p[2], X = R[0] * dx + R[3] * dy + R[6] * dz, Z = R[2] * dx + R[5] * dy + R[8] * dz, low = R[1] * dx + R[4] * dy + R[7] * dz; if (low > 1.1 || X < -3 || X > 6.3 || Math.abs(Z) > 2) continue;
      let best = null; for (const set of v.camper.tied ? ['truck', 'camper'] : ['truck']) for (const [x0, x1, w, y0, y1] of HULL[set]) {
        const ex = Math.min(X - x0, x1 - X) + t.r, ez = w - Math.abs(Z) + t.r; if (ex <= 0 || ez <= 0 || low + t.H < y0) continue; const ahead = ex < ez || (x1 - X < 0.9 && Math.abs(v.speed) > 2 && ez > 0.18), deep = ahead ? ex : ez; if (!best || deep > best.deep) best = { deep, ahead, front: X - x0 >= x1 - X, x0, x1, w, y: clamp(low + 0.8, y0, y1), set };
      } if (!best) continue;
      const { deep, ahead } = best, sx = ahead ? (best.front ? -1 : 1) : 0, sz = ahead ? 0 : (Z > 0 ? -1 : 1), p = v.toWorld(ahead ? (sx > 0 ? best.x0 : best.x1) : X, best.y, ahead ? Z : Math.sign(Z) * best.w), nx = R[0] * sx + R[2] * sz, nz = R[6] * sx + R[8] * sz, rx = p[0] - v.c[0], ry = p[1] - v.c[1], rz = p[2] - v.c[2];
      const vx = v.v[0] + v.w[1] * rz - v.w[2] * ry, vz = v.v[2] + v.w[0] * ry - v.w[1] * rx, vn = vx * nx + vz * nz, tvx = vx - vn * nx, tvz = vz - vn * nz;
      // bodywork gives way, more and more stiffly, and does not spring back
      let f = 9e5 * Math.min(deep, 0.25) + 7e5 * Math.max(0, deep - 0.25) + 6e6 * Math.max(0, deep - 1.05) - 4e3 * vn; if (vn > 0) f *= 0.12; if (f <= 0) continue; const cap = t.cap * clamp(1 - t.lean / 0.55, 0.05, 1);
      if (t.state === 'still') { if (f < Math.min(900, cap * 0.2)) { /* it brushes along */ } else { this.touch(t); t.first = -vn; this.onBump?.({ tree: t, at: [ahead ? (sx > 0 ? best.x0 : best.x1) : X, best.y, ahead ? Z : Math.sign(Z) * best.w], dir: [sx, 0, sz], speed: Math.max(0, -vn), deep, force: f, set: best.set, new: true }); } }
      if (t.state !== 'still') { // which way it is pushed; what it cannot bear moves it
        if (t.lean < 0.05) { t.dx = -nx; t.dz = -nz; } t.hit = Math.max(t.hit || 0, -vn); t.deep = Math.max(t.deep || 0, deep); t.vb += Math.min(f, cap) * h / (t.mass * 0.9); t.asleep = false;
        if (f > cap) { f = cap; const more = Math.max(0, -vn) * h; t.give += more; if (t.lean < 1.5) t.lean = Math.max(t.lean, Math.min(1.5, Math.atan(t.give / 0.8))); const last = 0.20 + t.r * 1.4; if (t.give > last) this.fail(t, Math.max(0, -vn), v); }
        if (deep > 0.03 && t.cap > 1.5e4) { const q = t.press ||= {}; if (q.at !== this.time || deep > q.deep) Object.assign(q, { at: this.time, deep, X, Z, dir: [sx, 0, sz], set: best.set, speed: Math.max(0, -vn) }); }
        if (deep > (t.told || 0) + 0.05 && -vn > 0.5) { t.told = deep; this.onBump?.({ tree: t, at: [ahead ? (sx > 0 ? best.x0 : best.x1) : X, best.y, ahead ? Z : Math.sign(Z) * best.w], dir: [sx, 0, sz], speed: -vn, deep, force: f, set: best.set }); }
      }
      const s = Math.hypot(tvx, tvz), k = -0.35 * f * Math.min(1, s / 0.2) / Math.max(s, 1e-6); v.shove(p[0], p[1], p[2], nx * f + k * tvx, 0, nz * f + k * tvz, F, T); v.hits = Math.max(v.hits, Math.min(1, Math.abs(vn) / 6)); v.nudge = true;
    }
  }
  /** it gives way */
  fail(t, speed, v) {
    if (t.state === 'log' || t.state === 'over') return; this.stamp++; if (speed < 5.5) { t.state = 'over'; t.vl = Math.max(t.vl, speed / 1.1 * 0.8); this.onBump?.({ tree: t, down: true, slow: true, speed, deep: t.deep, force: t.cap }); return; }
    const cut = Math.min(t.H * 0.3, 0.35 + 0.55 * ((t.x * 7.3 + t.z * 3.1) % 1 + 1) % 1), L = t.H - cut, b = speed * 0.72, s = Math.sin(t.lean * 0.25), c = Math.cos(t.lean * 0.25), a = [t.dz * Math.sin(t.lean * 0.125), 0, -t.dx * Math.sin(t.lean * 0.125), Math.cos(t.lean * 0.125)];
    // a push at the foot: its middle gets a third of the speed, and it turns, the top toward the truck
    Object.assign(t, { state: 'log', cut, L, q: a, mid: 0.38 * L, I: t.mass * L * L / 13, stump: t.lean * 0.6, asleep: false, calm: 0, c: [t.x + t.dx * (0.1 + s * 0.38 * L), t.y + cut + c * 0.38 * L, t.z + t.dz * (0.1 + s * 0.38 * L)], v: [t.dx * b * 0.35, 0.6, t.dz * b * 0.35], w: [-t.dz * b * 1.7 / L, (t.turn - 3.1) * 0.12, t.dx * b * 1.7 / L] });
    v.v[0] -= t.dx * b * 0.35 * t.mass / v.whole; v.v[2] -= t.dz * b * 0.35 * t.mass / v.whole; this.onBump?.({ tree: t, down: true, speed, deep: t.deep, force: t.cap });
  }
  /** a tree that has gone over with its roots lies down and is a log like the others */
  free(t) { const s = Math.sin(t.lean / 2), L = t.H, mid = 0.38 * L; Object.assign(t, { state: 'log', cut: 0, L, mid, q: [t.dz * s, 0, -t.dx * s, Math.cos(t.lean / 2)], I: t.mass * L * L / 13, stump: null, asleep: false, calm: 0, c: [t.x + t.dx * Math.sin(t.lean) * mid, t.y + Math.cos(t.lean) * mid, t.z + t.dz * Math.sin(t.lean) * mid], v: [t.dx * Math.cos(t.lean) * mid * t.vl, -Math.sin(t.lean) * mid * t.vl, t.dz * Math.cos(t.lean) * mid * t.vl], w: [t.dz * t.vl, 0, -t.dx * t.vl] }); this.stamp++; }

  step(dt, v) {
    this.time = (this.time || 0) + dt; const L = this.load; L.fill(0); let any = false; dt = Math.min(dt, 0.06);
    for (const t of this.list) {
      if (t.asleep) { if (t.state === 'log' && v && Math.hypot(...v.v) > 0.05 && Math.hypot(t.c[0] - v.c[0], t.c[2] - v.c[2]) < 6 + t.L) t.asleep = false; else continue; } any = true;
      if (t.state === 'stand') { // sways out, bent, not tipped
        const w = 2.6 * (10 / t.H) ** 0.5; t.vb += (-w * w * t.bend - 0.35 * w * t.vb) * dt; t.bend += t.vb * dt; t.bend = clamp(t.bend, -0.22, 0.22); if (Math.abs(t.bend) + Math.abs(t.vb) < 0.002) { t.bend = t.vb = 0; t.asleep = true; } continue; }
      if (t.state === 'over') { const n = 4, h = dt / n, mid = 0.38 * t.H, I = t.mass * t.H * t.H * 0.22; for (let k = 0; k < n; k++) { const hold = t.cap * 0.55 * Math.max(0, 1 - t.lean / 0.45); t.vl += h * ((t.mass * G * mid * Math.sin(t.lean) - (t.vl > 0 ? hold : 0)) / I - 0.12 * t.vl); if (t.vl < 0.03 && t.lean < 0.3) t.vl = 0.03; t.lean += h * t.vl; } const tip = t.H * 0.8, X = t.x + t.dx * Math.sin(t.lean) * tip, Z = t.z + t.dz * Math.sin(t.lean) * tip, g = this.ground(X, Z, this.g ||= {}); if (t.lean > 1.35 || t.y + Math.cos(t.lean) * tip < g.h + 0.6) this.free(t); continue; }
      this.roll(t, dt, v);
    }
    return any;
  }
  roll(t, dt, v) {
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n, m = t.mass, N = 11, K = KINDS[t.kind], p = [0, 0, 0], d = [0, 0, 0], g = this.g ||= {}, L = this.load, kg = m * 32, rig = v && Math.hypot(t.c[0] - v.c[0], t.c[2] - v.c[2]) < t.L * 0.65 + 5, sets = !v || !rig ? [] : v.camper.tied ? [...HULL.truck, ...HULL.camper] : HULL.truck; let worst = null;
    for (let k = 0; k < n; k++) {
      const f = [0, -m * G, 0], T = [0, 0, 0]; rot(t.q, 0, 1, 0, d);
      for (let i = 0; i < N; i++) {
        const s = i / (N - 1) * t.L, a = s - t.mid, u = (s + t.cut) / t.H, thick = t.r * (1 - 0.9 * u), crown = u > K.from ? K.radius * t.scale * K.full(clamp((u - K.from) / (1 - K.from), 0, 1)) : 0; for (let c = 0; c < 3; c++) p[c] = t.c[c] + d[c] * a;
        const rx = d[0] * a, ry = d[1] * a, rz = d[2] * a, vx = t.v[0] + t.w[1] * rz - t.w[2] * ry, vy = t.v[1] + t.w[2] * rx - t.w[0] * rz, vz = t.v[2] + t.w[0] * ry - t.w[1] * rx;
        const push = (deep, nx, ny, nz, k, mu) => { const vn = vx * nx + vy * ny + vz * nz, q = Math.max(0, k * deep - m * 0.9 * vn); if (!q) return 0; const a = vx - vn * nx, b = vy - vn * ny, e = vz - vn * nz, s = Math.hypot(a, b, e), z = -mu * q * Math.min(1, s / 0.25) / Math.max(s, 1e-6), X = nx * q + z * a, Y = ny * q + z * b, Z = nz * q + z * e; f[0] += X; f[1] += Y; f[2] += Z; T[0] += ry * Z - rz * Y; T[1] += rz * X - rx * Z; T[2] += rx * Y - ry * X; p[3] = X; p[4] = Y; p[5] = Z; return q; };
        this.ground(p[0], p[2], g); const rest = thick + crown * 0.24, deep = (g.h + rest - p[1]) * g.ny; if (deep > 0) push(Math.min(deep, 0.5), g.nx, g.ny, g.nz, kg, 0.75);
        if (rig) { // against the rig: out by the nearest side of the box it is in
          const R = v.R, a0 = p[0] - v.p[0], b0 = p[1] - v.p[1], c0 = p[2] - v.p[2], X = R[0] * a0 + R[3] * b0 + R[6] * c0, Y = R[1] * a0 + R[4] * b0 + R[7] * c0, Z = R[2] * a0 + R[5] * b0 + R[8] * c0, e = thick + 0.06; for (const [x0, x1, w, y0, y1] of sets) {
            const D = [X - x0 + e, x1 - X + e, Z + w + e, w - Z + e, y1 - Y + e]; if (Y < y0 - e || D.some((q) => q <= 0)) continue; let b = 0; for (let q = 1; q < 5; q++) if (D[q] * (q === 4 ? 0.8 : 1) < D[b]) b = q; const l = b === 0 ? [-1, 0, 0] : b === 1 ? [1, 0, 0] : b === 2 ? [0, 0, -1] : b === 3 ? [0, 0, 1] : [0, 1, 0], nx = R[0] * l[0] + R[1] * l[1] + R[2] * l[2], ny = R[3] * l[0] + R[4] * l[1] + R[5] * l[2], nz = R[6] * l[0] + R[7] * l[1] + R[8] * l[2];
            const bx = p[0] - v.c[0], by = p[1] - v.c[1], bz = p[2] - v.c[2], ux = v.v[0] + v.w[1] * bz - v.w[2] * by, uy = v.v[1] + v.w[2] * bx - v.w[0] * bz, uz = v.v[2] + v.w[0] * by - v.w[1] * bx, wx = vx - ux, wy = vy - uy, wz = vz - uz, vn = wx * nx + wy * ny + wz * nz, q = clamp(m * 160 * Math.min(D[b], 0.4) - m * 3 * vn, 0, m * 260); if (!q) continue;
            const ta = wx - vn * nx, tb = wy - vn * ny, tc = wz - vn * nz, ts = Math.hypot(ta, tb, tc), z = -0.4 * q * Math.min(1, ts / 0.25) / Math.max(ts, 1e-6), FX = nx * q + z * ta, FY = ny * q + z * tb, FZ = nz * q + z * tc; f[0] += FX; f[1] += FY; f[2] += FZ; T[0] += ry * FZ - rz * FY; T[1] += rz * FX - rx * FZ; T[2] += rx * FY - ry * FX;
            L[0] -= FX / n; L[1] -= FY / n; L[2] -= FZ / n; L[3] -= (by * FZ - bz * FY) / n; L[4] -= (bz * FX - bx * FZ) / n; L[5] -= (bx * FY - by * FX) / n; v.nudge = true; if (-vn > 1.2 && (!worst || -vn > worst.speed)) worst = { tree: t, log: true, at: [X, Math.min(Y, y1), Z], dir: l.map((q) => -q), speed: -vn, deep: 0, force: q }; break;
          }
        }
      }
      for (let c = 0; c < 3; c++) { t.v[c] += h * f[c] / m; t.w[c] += h * T[c] / t.I; } const al = t.w[0] * d[0] + t.w[1] * d[1] + t.w[2] * d[2], sp = Math.hypot(...t.w), keep = Math.max(0, 1 - h * 0.25); for (let c = 0; c < 3; c++) { t.w[c] = (t.w[c] - d[c] * al * Math.min(1, h * 3)) * keep * (sp > 5 ? 5 / sp : 1); t.c[c] += h * t.v[c]; } spin(t.q, t.w, h);
    }
    if (![...t.c, ...t.q, ...t.v].every(Number.isFinite)) { t.asleep = true; t.gone = true; return; } if (worst && !(t.quiet > this.time)) { t.quiet = this.time + 0.4; this.onBump?.(worst); }
    t.calm = Math.hypot(...t.v) + Math.hypot(...t.w) * 2 < 0.12 ? t.calm + dt : 0; if (t.calm > 0.8) { t.asleep = true; t.v.fill(0); t.w.fill(0); }
  }
}
