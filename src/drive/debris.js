// A part that has come off: a stiff box with a weight that falls, bounces, slides and comes to rest on the ground, and is pushed about by the truck. Plain arithmetic, no page.
//   new Loose({ mass, half: [x, y, z], at, q, v, w, points })      at: its middle in the world; q: how the rig lay when it came off (half is along the rig's axes); points: what can touch, from the middle (else the corners)
//   pin: { at: from its middle, hold: N }, .hook = [x, y, z] and .pull = its speed in the world: it still hangs there, until the pull gets too strong (.pin is null then)
//   .step(dt, ground, boxes)      boxes: { v: the vehicle, list: [[x0, x1, halfwidth, y0, y1, hollow]], load }: the rig's outline, if it is near
const G = 9.81;
export class Loose {
  constructor({ mass, half, at, q, v = [0, 0, 0], w = [0, 0, 0], points = null, grip = 0.55, pin = null }) { this.pin = pin; this.hook = null; this.pull = [0, 0, 0]; this.worst = null;
    const h = half.map((a) => Math.max(0.07, a)); this.mass = mass; this.half = h; this.c = [...at]; this.q = [...q]; this.v = [...v]; this.w = [...w]; this.grip = grip; this.I = [mass / 3 * (h[1] ** 2 + h[2] ** 2), mass / 3 * (h[0] ** 2 + h[2] ** 2), mass / 3 * (h[0] ** 2 + h[1] ** 2)];
    this.points = points || [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x * half[0], y * half[1], z * half[2]]))); this.calm = 0; this.asleep = false; this.age = 0; this.R = new Float64Array(9); this.hit = 0; this.turn();
  }
  turn() { const [x, y, z, w] = this.q, R = this.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w); R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w); R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y); }
  step(dt, ground, rig) {
    this.hit = 0; this.age += dt; if (this.asleep) { if (this.pin) this.asleep = false; else if (!rig || Math.hypot(...rig.v.v) < 0.1) return; this.asleep = false; this.calm = 0; }
    const n = Math.max(1, Math.ceil(Math.min(dt, 0.06) / 0.004)), h = Math.min(dt, 0.06) / n, m = this.mass, { c, v, w, R, q, I } = this, g = this.g ||= {}, K = m * 700, C = m * 13;
    for (let k = 0; k < n; k++) {
      const F = [0, -m * G, 0], T = [0, 0, 0];
      for (const p of this.points) {
        const rx = R[0] * p[0] + R[1] * p[1] + R[2] * p[2], ry = R[3] * p[0] + R[4] * p[1] + R[5] * p[2], rz = R[6] * p[0] + R[7] * p[1] + R[8] * p[2], X = c[0] + rx, Y = c[1] + ry, Z = c[2] + rz, vx = v[0] + w[1] * rz - w[2] * ry, vy = v[1] + w[2] * rx - w[0] * rz, vz = v[2] + w[0] * ry - w[1] * rx;
        const push = (deep, nx, ny, nz, ux, uy, uz, most) => { const a = vx - ux, b = vy - uy, d = vz - uz, vn = a * nx + b * ny + d * nz, f = Math.min(most, Math.max(0, K * Math.min(deep, 0.25) - C * vn)); if (!f) return null; const ta = a - vn * nx, tb = b - vn * ny, td = d - vn * nz, s = Math.hypot(ta, tb, td), z = -this.grip * f * Math.min(1, s / 0.25) / Math.max(s, 1e-6), x1 = nx * f + z * ta, y1 = ny * f + z * tb, z1 = nz * f + z * td; F[0] += x1; F[1] += y1; F[2] += z1; T[0] += ry * z1 - rz * y1; T[1] += rz * x1 - rx * z1; T[2] += rx * y1 - ry * x1; if (-vn > this.hit) { this.hit = -vn; this.worst = { p, n: [nx, ny, nz], deep }; } return [x1, y1, z1]; };
        ground(X, Z, g); const deep = (g.h - Y) * g.ny; if (deep > 0) push(deep, g.nx, g.ny, g.nz, 0, 0, 0, 1e9);
        if (rig && (this.age > 0.25 || rig.load)) { const V = rig.v, r = V.R, a = X - V.p[0], b = Y - V.p[1], d = Z - V.p[2], x = r[0] * a + r[3] * b + r[6] * d, y = r[1] * a + r[4] * b + r[7] * d, z = r[2] * a + r[5] * b + r[8] * d;
          for (const [x0, x1, half, y0, y1, hollow = 0] of rig.list) { if (x < x0 || x > x1 || y < y0 || y > y1 || Math.abs(z) > half || Math.abs(z) < hollow) continue; const D = [x - x0, x1 - x, z + half, half - z, y1 - y]; let i = 0; for (let j = 1; j < 5; j++) if (D[j] < D[i]) i = j; const l = i === 0 ? [-1, 0, 0] : i === 1 ? [1, 0, 0] : i === 2 ? [0, 0, -1] : i === 3 ? [0, 0, 1] : [0, 1, 0];
            const bx = X - V.c[0], by = Y - V.c[1], bz = Z - V.c[2], f = push(D[i], r[0] * l[0] + r[1] * l[1] + r[2] * l[2], r[3] * l[0] + r[4] * l[1] + r[5] * l[2], r[6] * l[0] + r[7] * l[1] + r[8] * l[2], V.v[0] + V.w[1] * bz - V.w[2] * by, V.v[1] + V.w[2] * bx - V.w[0] * bz, V.v[2] + V.w[0] * by - V.w[1] * bx, m * 120); if (f && rig.load) { const L = rig.load; for (let e = 0; e < 3; e++) L[e] -= f[e] / n; L[3] -= (by * f[2] - bz * f[1]) / n; L[4] -= (bz * f[0] - bx * f[2]) / n; L[5] -= (bx * f[1] - by * f[0]) / n; V.nudge = true; } break; } }
      }
      if (this.pin && this.hook) { const p = this.pin.at, H = this.hook, u = this.pull, rx = R[0] * p[0] + R[1] * p[1] + R[2] * p[2], ry = R[3] * p[0] + R[4] * p[1] + R[5] * p[2], rz = R[6] * p[0] + R[7] * p[1] + R[8] * p[2], t = (k + 1) * h, d = [H[0] - u[0] * (dt - t) - c[0] - rx, H[1] - u[1] * (dt - t) - c[1] - ry, H[2] - u[2] * (dt - t) - c[2] - rz], e = [u[0] - v[0] - w[1] * rz + w[2] * ry, u[1] - v[1] - w[2] * rx + w[0] * rz, u[2] - v[2] - w[0] * ry + w[1] * rx], f = d.map((q, i) => m * (900 * q + 22 * e[i])), s = Math.hypot(...f); if (s > this.pin.hold) this.strain = (this.strain || 0) + h; else this.strain = 0;
        if (this.strain > 0.03 || Math.hypot(...d) > 0.6) { this.pin = null; this.snapped = true; } else { for (let i = 0; i < 3; i++) F[i] += f[i]; T[0] += ry * f[2] - rz * f[1]; T[1] += rz * f[0] - rx * f[2]; T[2] += rx * f[1] - ry * f[0]; } }
      const tb = [R[0] * T[0] + R[3] * T[1] + R[6] * T[2], R[1] * T[0] + R[4] * T[1] + R[7] * T[2], R[2] * T[0] + R[5] * T[1] + R[8] * T[2]].map((t, i) => t / I[i]); for (let i = 0; i < 3; i++) { v[i] = (v[i] + h * F[i] / m) * (1 - h * 0.04); w[i] = (w[i] + h * (R[i * 3] * tb[0] + R[i * 3 + 1] * tb[1] + R[i * 3 + 2] * tb[2])) * (1 - h * 0.6); c[i] += h * v[i]; }
      const s = Math.hypot(...w); if (s > 22) for (let i = 0; i < 3; i++) w[i] *= 22 / s; { const [x, y, z, o] = q, e = h / 2; q[0] += e * (w[0] * o + w[1] * z - w[2] * y); q[1] += e * (w[1] * o + w[2] * x - w[0] * z); q[2] += e * (w[2] * o + w[0] * y - w[1] * x); q[3] += e * (-w[0] * x - w[1] * y - w[2] * z); const l = 1 / Math.hypot(...q); for (let i = 0; i < 4; i++) q[i] *= l; } this.turn();
    }
    if (![...c, ...v, ...q].every(Number.isFinite)) { this.asleep = this.lost = true; return; }
    this.calm = Math.hypot(...v) + Math.hypot(...w) * 0.3 < 0.10 ? this.calm + dt : 0; if (this.calm > 0.6) { this.asleep = true; v.fill(0); w.fill(0); }
  }
}
