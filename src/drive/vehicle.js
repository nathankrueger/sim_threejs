// The truck as a machine that moves: a body on springs, two solid axles under it that rise and tilt, six tyres with their own grip, and the powertrain. The camper is part of the body while it is tied down;
// taken off, it is a body of its own that stands on its jacks, on the truck's bed, or on both. Plain arithmetic in metres, kilograms, newtons and seconds; no page, no three, so tests can drive it for miles.
//
//   const v = new Vehicle(ground)                 ground(x, z, out): out = { h, nx, ny, nz, mu, rough, roll }      height of the ground there, its slope, its grip, how uneven, how hard to roll on
//   v.place(x, z, heading)                        stands it there at rest, heading: angle of its nose from +x toward +z
//   v.step(dt, input)                             input: { throttle, brake, steer (-1 left … 1 right), gear: 'P' 'R' 'N' 'D', drive: '2H' '4H' '4L', park, locker, traction, exhaustBrake, mode, manual }
//   v.p, v.q                                      where the rig's origin is, and how it is turned (x, y, z, w). In layout.js's coordinates the rig stands still and the world goes by: view.js
//   v.axles[i].lift, .tilt; v.wheels.angle[k]     the axles against the body, the wheels round their axles, for the pictures
//   v.camper                                      { tied, pose: { y, pitch, roll }, legs: [m, m, m, m], run: [m/s out, …] }: see `untie`, `tie`, `fit`
//
// Every step is 2 ms: forces from where everything is, then speeds, then places (semi-implicit Euler). The stiffest things are the tyres and the jacks; at 2 ms they stay far from trembling (test `drive`).
import { AXLE, BODY, G, LOAD, STEER, TYRE, WEIGHT, WHEELS } from './spec.js';
import { Powertrain } from './powertrain.js';
import { follow, grip } from './tyre.js';
import { CAMPER, TRUCK } from '../layout.js';

const H = 0.002, HUB = TRUCK.tire.radius, A = [AXLE.front, AXLE.rear], clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** corners that can touch the ground or a rock when things go wrong: bumpers, sills, roof, and the camper's own */
const CORNERS = [[0, 1.02, 1.235], [0, 1.02, -1.235], [2.4, 1.30, 1.01], [2.4, 1.30, -1.01], [4.5, 1.05, 1.02], [4.5, 1.05, -1.02], [5.44, 0.50, 0.9], [5.44, 0.50, -0.9], [-1.32, 0.50, 0.9], [-1.32, 0.50, -0.9], [2.6, 0.43, 0.95], [2.6, 0.43, -0.95], [3.2, 2.06, 0.75], [3.2, 2.06, -0.75], [1.5, 2.06, 0.75], [1.5, 2.06, -0.75], [5.30, 1.38, 0.8], [5.30, 1.38, -0.8]];
const TOPS = [[-1.9, 2.05, 1.235], [-1.9, 2.05, -1.235], [1.2, 2.2, 1.235], [1.2, 2.2, -1.235], [-0.3, 1.62, 1.235], [-0.3, 1.62, -1.235], [0.4, 3.40, 1.15], [0.4, 3.40, -1.15], [-2.1, 0.95, 1.1], [-2.1, 0.95, -1.1], [-2.1, 3.40, 1.15], [-2.1, 3.40, -1.15], [2.7, 3.25, 1.1], [2.7, 3.25, -1.1], [3.4, 2.5, 1.0], [3.4, 2.5, -1.0]];
/** the four places where the camper's floor lies on the bed, and where its legs stand (jacks.js): front left, front right, rear left, rear right */
export const REST = [[1.30, -0.60], [1.30, 0.60], [-1.10, -0.60], [-1.10, 0.60]];

/** one body out of several: [mass, middle, own inertia about its middle] → mass, middle, inertia with everything that is off its axes */
export function together(...parts) {
  const m = parts.reduce((s, p) => s + p.mass, 0), c = [0, 1, 2].map((k) => parts.reduce((s, p) => s + p.mass * p.cog[k], 0) / m), I = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const p of parts) { const d = p.cog.map((v, k) => v - c[k]), q = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) I[i * 3 + j] += (i === j ? p.inertia[i] + p.mass * q : 0) - p.mass * d[i] * d[j]; }
  return { mass: m, cog: c, inertia: I };
}
function inverse(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A0 = e * i - f * h, B0 = f * g - d * i, C0 = d * h - e * g, k = 1 / (a * A0 + b * B0 + c * C0);
  return [A0 * k, (c * h - b * i) * k, (b * f - c * e) * k, B0 * k, (a * i - c * g) * k, (c * d - a * f) * k, C0 * k, (b * g - a * h) * k, (a * e - b * d) * k];
}
const SPRUNG = { mass: WEIGHT.total - WEIGHT.camper - A[0].mass - A[1].mass, cog: BODY.cog, inertia: BODY.inertia }, CAMP = { mass: WEIGHT.camper, cog: LOAD.cog, inertia: LOAD.inertia };
const FULL = together(SPRUNG, CAMP);
// What each spring and tyre carries when the loaded truck stands level. In that state the rig stands exactly as it is modelled: axles at 0, tyres' lowest point at the ground
const onFront = FULL.mass * G * FULL.cog[0] / A[0].x, STAND = [onFront / 2, (FULL.mass * G - onFront) / 2], ONTYRE = [(onFront + A[0].mass * G) / 2, (FULL.mass * G - onFront + A[1].mass * G) / 4];
const SINK = ONTYRE.map((f) => f / TYRE.stiffness);

/** push of one spring for how far the axle has come up (m), against what it carries at 0 */
export function spring(a, z) {
  const s = A[a]; let f = STAND[a]; if (a === 0) f += s.spring * z; else { // the rear's second leaves let go once the weight is off
    const cut = (x) => clamp(x, s.to, s.from), y = cut(z), t = (s.from - y) / (s.from - s.to), mid = (s.from - y) * (s.spring - (s.spring - s.light) * t / 2);
    f += z >= s.from ? s.spring * z : s.spring * s.from - mid + (z < s.to ? s.light * (z - s.to) : 0);
  }
  if (z > s.up - 0.02) f += 9e6 * (z - s.up + 0.02) ** 2 + 1.2e5 * (z - s.up + 0.02); if (z < -s.down) f += 3e5 * (z + s.down); return Math.max(f, z < -s.down ? -4e4 : 0);
}

export class Vehicle {
  constructor(ground) {
    this.ground = ground; this.p = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.R = new Float64Array(9); this.c = [0, 0, 0];      // place and turn of the rig's origin; speed of the middle of mass, turning (world)
    this.axles = A.map(() => ({ lift: 0, tilt: 0, vl: 0, vt: 0 })); this.wheels = { spin: [0, 0, 0, 0], angle: [0, 0, 0, 0], load: [0, 0, 0, 0], inertia: [TYRE.inertia, TYRE.inertia, 2 * TYRE.inertia, 2 * TYRE.inertia] };
    this.tyres = WHEELS.map(() => ({ slip: 0, slant: 0, load: 0, over: 0, on: false, mu: 1, rough: 0, x: 0, y: 0, z: 0, fx: 0, fy: 0, slide: 0 })); this.steer = 0; this.power = new Powertrain(); this.time = 0; this.left = 0; this.acc = [0, 0, 0]; this.felt = [0, G, 0]; this.asleep = false; this.still = 0; this.hits = 0; this.obstacles = null; this.air = 1.225;
    this.camper = { tied: true, on: true, y: 0, pitch: 0, roll: 0, vy: 0, vp: 0, vr: 0, at: [0, 0, 0], heading: 0, legs: [-1, -1, -1, -1], feet: [null, null, null, null], load: [0, 0, 0, 0], bed: [0, 0, 0, 0], run: [0, 0, 0, 0] };
    this._g = { h: 0, nx: 0, ny: 1, nz: 0, mu: 1, rough: 0, roll: 0.011, soft: 0 }; this._f = [0, 0]; this.fit();
  }
  /** mass and its place, with the camper or without */
  fit() {
    const t = this.camper.tied, B = t ? FULL : SPRUNG; this.mass = B.mass; this.cog = B.cog; if (!t) this.I = [B.inertia[0], 0, 0, 0, B.inertia[1], 0, 0, 0, B.inertia[2]]; else this.I = B.inertia; this.inv = inverse(this.I);
    this.whole = B.mass + A[0].mass + A[1].mass; this.drag = t ? LOAD.drag : BODY.drag; this.dragY = t ? LOAD.dragY : BODY.dragY; this.rotate(); this.middle();
  }
  rotate() { const [x, y, z, w] = this.q, R = this.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w); R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w); R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y); }
  middle() { const R = this.R, g = this.cog; for (let i = 0; i < 3; i++) this.c[i] = this.p[i] + R[i * 3] * g[0] + R[i * 3 + 1] * g[1] + R[i * 3 + 2] * g[2]; }
  /** rig coordinates → world */
  toWorld(x, y, z, out = [0, 0, 0]) { const R = this.R; for (let i = 0; i < 3; i++) out[i] = this.p[i] + R[i * 3] * x + R[i * 3 + 1] * y + R[i * 3 + 2] * z; return out; }
  /** forward speed over the ground, m/s */
  get speed() { return this.v[0] * this.R[0] + this.v[1] * this.R[3] + this.v[2] * this.R[6]; }
  get heading() { return Math.atan2(this.R[6], this.R[0]); }
  /** nose up and lean to the right, in radians, against the horizon */
  get pitch() { return Math.asin(clamp(this.R[3], -1, 1)); }
  get roll() { return Math.atan2(-this.R[5], this.R[4]); }

  place(x, z, heading) {
    const g = this._g, at = (dx, dz) => { this.ground(x + dx * Math.cos(heading) - dz * Math.sin(heading), z + dx * Math.sin(heading) + dz * Math.cos(heading), g); return g.h; }, L = A[0].x, y0 = (at(0, -0.95) + at(0, 0.95)) / 2, y1 = (at(L, -0.875) + at(L, 0.875)) / 2, lean = (at(0, 0.95) - at(0, -0.95) + at(L, 0.875) - at(L, -0.875)) / 3.65;
    const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], turn = (ax, ang) => { const q = [0, 0, 0, Math.cos(ang / 2)]; q[ax] = Math.sin(ang / 2); return q; };
    this.q = mul(mul(turn(1, -heading), turn(2, Math.atan2(y1 - y0, L))), turn(0, -Math.atan(lean))); this.p = [x, y0 + 0.002, z]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.steer = 0; this.asleep = false; this.still = 0;
    for (const a of this.axles) a.lift = a.tilt = a.vl = a.vt = 0; this.wheels.spin.fill(0); for (const t of this.tyres) t.slip = t.slant = 0; this.rotate(); this.middle(); if (!this.camper.tied && !this.camper.on) return this; if (this.camper.on) this.camper.at = [...this.p]; return this;
  }

  step(dt, inp) {
    if (this.asleep && !this.wakes(inp)) { this.power.step(dt, inp, this.wheels, 0); this.wheels.spin.fill(0); return; }
    this.asleep = false; const n = Math.max(1, Math.ceil(Math.min(dt, 0.1) / H - 1e-6)), h = Math.min(dt, 0.1) / n; for (let k = 0; k < n; k++) this.sub(h, inp); this.time += Math.min(dt, 0.1);
    // once it stands with the brakes on and nothing swings, the sums stop: the picture can rest
    if (![...this.p, ...this.q, ...this.v].every(Number.isFinite)) { this.broke = (this.broke || 0) + 1; const s = this.safe; this.place(s ? s[0] : 0, s ? s[1] : 0, s ? s[2] : 0); return; } if (!this.safe || Math.hypot(this.p[0] - this.safe[0], this.p[2] - this.safe[1]) > 15) if (this.R[4] > 0.9) this.safe = [this.p[0], this.p[2], this.heading];      // the last good place
    const quiet = Math.hypot(...this.v) + Math.hypot(...this.w) + this.axles.reduce((s, a) => s + Math.abs(a.vl) + Math.abs(a.vt), 0) < 0.004 && !this.wakes(inp) && (this.camper.tied || Math.abs(this.camper.vy) + Math.abs(this.camper.vp) + Math.abs(this.camper.vr) < 0.0006); this.still = quiet ? this.still + dt : 0;
    if (this.still > 0.8) { this.asleep = true; this.v.fill(0); this.w.fill(0); this.wheels.spin.fill(0); }
  }
  /** is there a reason to move? */
  wakes(inp) { return !(inp.gear === 'P' || inp.park || inp.brake > 0.3 && inp.gear === 'N') || Math.abs((inp.steer || 0) * STEER.most - this.steer) > 1e-4 || this.camper.run.some((s) => s) || (inp.gear === 'P' && this.power.running && inp.throttle > 0.02) || this.power.w > 0 && !this.power.running || this.nudged(); }
  nudged() { const n = this.nudge; this.nudge = false; return !!n; }

  sub(h, inp) {
    const { R, v, w, c, axles, tyres, wheels } = this, g = this._g, f2 = this._f, F = [0, 0, 0], T = [0, 0, 0], ux = R[1], uy = R[4], uz = R[7], fx = R[0], fy = R[3], fz = R[6], sx = R[2], sy = R[5], sz = R[8];
    // steering: the wheels follow the hand at the pace a hand can turn the wheel; the inner one turns further (Ackermann)
    const want = clamp(inp.steer || 0, -1, 1) * STEER.most; this.steer += clamp(want - this.steer, -STEER.rate * h, STEER.rate * h); const L = A[0].x, tn = Math.tan(this.steer);
    for (let k = 0; k < 4; k++) wheels.load[k] = 0;
    const push = [[0, 0, 0], [0, 0, 0]], roll = [0, 0], yaw = [0, 0];      // of each axle: forward, sideways, up (body's axes); what tilts it; what turns the truck

    for (let i = 0; i < 6; i++) {
      const W = WHEELS[i], t = tyres[i], a = axles[W.axle], ct = Math.cos(a.tilt), st = Math.sin(a.tilt), bx = W.x, by = HUB + a.lift - W.z * st, bz = W.z * ct;
      const px = this.p[0] + fx * bx + ux * by + sx * bz, py = this.p[1] + fy * bx + uy * by + sy * bz, pz = this.p[2] + fz * bx + uz * by + sz * bz, rx = px - c[0], ry = py - c[1], rz = pz - c[2];
      const lift = a.vl - W.z * ct * a.vt, side = -W.z * st * a.vt;      // the hub's own speed against the body: up and sideways
      let vx = v[0] + w[1] * rz - w[2] * ry + ux * lift + sx * side, vy = v[1] + w[2] * rx - w[0] * rz + uy * lift + sy * side, vz = v[2] + w[0] * ry - w[1] * rx + uz * lift + sz * side;
      this.ground(px, pz, g, i); const d = (py - g.h) * g.ny, flat = Math.abs(sx * g.nx + sy * g.ny + sz * g.nz), sink = Math.min(0.30, (flat < 0.25 ? HUB : HUB * Math.sqrt(1 - flat * flat) + 0.123 * flat) + SINK[W.axle] - d);      // flat: lying on its side a tyre is no higher than it is wide
      t.mu = g.mu; t.rough = g.rough; t.kind = g.kind; t.x = px - g.nx * d; t.y = py - g.ny * d; t.z = pz - g.nz * d;
      if (sink <= 0) { t.on = false; t.load = 0; t.slip *= 1 - h * 5; t.slant *= 1 - h * 5; t.fx = t.fy = 0; t.over = 0; continue; }
      const vn = vx * g.nx + vy * g.ny + vz * g.nz, load = Math.max(0, (sink < 0.10 ? TYRE.stiffness * sink : TYRE.stiffness * (sink + 6 * (sink - 0.10))) - TYRE.damping * vn); t.on = true; t.load = load; t.sink = sink;
      // the wheel's own directions on the ground
      let dx = fx, dy = fy, dz = fz; if (W.steer && tn !== 0) { const ang = Math.atan(tn / (1 - W.z / L * tn)), co = Math.cos(ang), si = Math.sin(ang); dx = fx * co + sx * si; dy = fy * co + sy * si; dz = fz * co + sz * si; }
      { const k = dx * g.nx + dy * g.ny + dz * g.nz; dx -= k * g.nx; dy -= k * g.ny; dz -= k * g.nz; const l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l; }
      const ex = dy * g.nz - dz * g.ny, ey = dz * g.nx - dx * g.nz, ez = dx * g.ny - dy * g.nx;      // to the right
      vx += -(w[1] * g.nz - w[2] * g.ny) * d; vy += -(w[2] * g.nx - w[0] * g.nz) * d; vz += -(w[0] * g.ny - w[1] * g.nx) * d;      // at the tread
      const k = W.axle * 2 + W.side, along = vx * dx + vy * dy + vz * dz, across = vx * ex + vy * ey + vz * ez, reach = HUB - SINK[W.axle] * 0.1, drag = along - wheels.spin[k] * reach; t.slide = drag;
      t.slip = follow(t.slip, along, drag, TYRE.relaxX, h); t.slant = follow(t.slant, along, across, TYRE.relaxY, h);
      const over = t.over = grip(f2, t.slip, t.slant, load, g.mu), most = 1.3 + Math.abs(along) * 1.5; if (over > most) { t.slip *= most / over; t.slant *= most / over; }      // a tyre that slides while the truck hardly moves does not wind up for ever
      const dig = g.soft ? -clamp(across / 2.2, -1, 1) * g.soft * load * Math.min(1, sink / 0.02) : 0, calm = Math.max(0, 1 - Math.abs(along) / 3), X = f2[0] - calm * clamp(drag * 0.12, -0.1, 0.1) * load, Y = f2[1] + dig - calm * clamp(across * 0.12, -0.1, 0.1) * load; t.fx = X; t.fy = Y;
      const tx = X * dx + Y * ex + load * g.nx, ty = X * dy + Y * ey + load * g.ny, tz = X * dz + Y * ez + load * g.nz, P = push[W.axle], pf = tx * fx + ty * fy + tz * fz, ps = tx * sx + ty * sy + tz * sz, pu = tx * ux + ty * uy + tz * uz;
      P[0] += pf; P[1] += ps; P[2] += pu; roll[W.axle] += (by - d - HUB - a.lift) * ps - bz * pu; yaw[W.axle] += bz * pf;
      wheels.load[k] -= X * reach + clamp(wheels.spin[k] * 4, -1, 1) * g.roll * load * reach;
    }

    // each axle: tyres below, springs, dampers, stabiliser bar above; what is left moves it
    const sup = -G * uy;
    let up = 0, forward = 0, sideways = 0, tr = 0, tp = 0, ty = 0; const g0 = this.cog, moves = [0, 0], tilts = [0, 0];
    for (let a = 0; a < 2; a++) {
      const s = A[a], q = axles[a], [pf, ps, pu] = push[a]; let sum = 0, turn = 0;
      for (const e of [-1, 1]) { const z = q.lift - e * s.seat * Math.sin(q.tilt), sp = spring(a, z), vz = q.vl - e * s.shock * q.vt, dm = vz * (vz > 0 ? s.bump : s.rebound) + (a ? 420 : 160) * clamp(vz / 0.015, -1, 1); sum += sp + dm; turn += e * (s.seat * sp + s.shock * dm); }
      const link = s.anti * pf, bar = s.bar * q.tilt, lat = ps - s.mass * this.acc[2], yr = s.rollCentre + HUB + q.lift;
      moves[a] = pu - sum - link; tilts[a] = roll[a] + turn - bar - s.rollCentre * lat - (a ? this.power.shaft : 0);
      up += sum + link; forward += pf; sideways += ps; const X = s.x - g0[0], lo = -g0[1];      // on the body: at the axle, against the middle of mass
      tr += -turn + bar + (yr - g0[1]) * lat; ty += yaw[a] - X * ps; tp += X * (sum + link) - lo * pf;
    }
    tr += this.power.shaft + this.power.reaction;

    // wind
    { const vf = v[0] * fx + v[1] * fy + v[2] * fz, D = 0.5 * this.air * this.drag * vf * Math.abs(vf); forward -= D; tp += (this.dragY - g0[1]) * D; }
    // whatever else touches it: the ground under a corner, a rail, a rock, the camper on its bed
    this.touch(h, F, T); this.solid?.(F, T); const bf = F[0] * fx + F[1] * fy + F[2] * fz, bs = F[0] * sx + F[1] * sy + F[2] * sz, bu = F[0] * ux + F[1] * uy + F[2] * uz, tfx = T[0] * fx + T[1] * fy + T[2] * fz, tux = T[0] * ux + T[1] * uy + T[2] * uz, tsx = T[0] * sx + T[1] * sy + T[2] * sz;
    // along and across the road the axles go with the body, up and down they do not
    const af = (forward + bf) / this.whole - G * fy, as = (sideways + bs) / this.whole - G * sy, au = (up + bu) / this.mass + sup; this.acc[0] = (forward + bf) / this.whole; this.acc[1] = (up + bu) / this.mass; this.acc[2] = (sideways + bs) / this.whole;
    const wx = w[0] * fx + w[1] * fy + w[2] * fz, wy = w[0] * ux + w[1] * uy + w[2] * uz, wz = w[0] * sx + w[1] * sy + w[2] * sz, I = this.I, V = this.inv, lx = I[0] * wx + I[1] * wy + I[2] * wz, ly = I[3] * wx + I[4] * wy + I[5] * wz, lz = I[6] * wx + I[7] * wy + I[8] * wz;
    const qx = tr + tfx - (wy * lz - wz * ly), qy = ty + tux - (wz * lx - wx * lz), qz = tp + tsx - (wx * ly - wy * lx), ex = V[0] * qx + V[1] * qy + V[2] * qz, ey = V[3] * qx + V[4] * qy + V[5] * qz, ez = V[6] * qx + V[7] * qy + V[8] * qz;
    for (let a = 0; a < 2; a++) { const s = A[a], q = axles[a], X = s.x - g0[0], carried = au + ez * X + wx * wy * X - (wz * wz + wx * wx) * (HUB - g0[1]); q.vl += h * (moves[a] / s.mass + sup - carried); q.vt += h * (tilts[a] / s.inertia - ex); }
    for (let i = 0; i < 3; i++) { v[i] += h * (R[i * 3] * af + R[i * 3 + 1] * au + R[i * 3 + 2] * as); w[i] += h * (R[i * 3] * ex + R[i * 3 + 1] * ey + R[i * 3 + 2] * ez); c[i] += h * v[i]; }
    for (const q of axles) { q.lift += h * q.vl; q.tilt += h * q.vt; }
    { const q = this.q, [x, y, z, s] = q, k = h / 2; q[0] += k * (w[0] * s + w[1] * z - w[2] * y); q[1] += k * (w[1] * s + w[2] * x - w[0] * z); q[2] += k * (w[2] * s + w[0] * y - w[1] * x); q[3] += k * (-w[0] * x - w[1] * y - w[2] * z); const l = 1 / Math.hypot(...q); for (let i = 0; i < 4; i++) q[i] *= l; }
    this.rotate(); for (let i = 0; i < 3; i++) this.p[i] = c[i] - R[i * 3] * g0[0] - R[i * 3 + 1] * g0[1] - R[i * 3 + 2] * g0[2];
    this.steady(inp); this.power.step(h, inp, wheels, this.speed); for (let k = 0; k < 4; k++) wheels.angle[k] += h * wheels.spin[k]; if (!this.camper.tied) this.stand(h);
  }

  /** AdvanceTrac with roll stability control: before a bend gets too fast for so high a load, it takes back the engine and brakes */
  steady(inp) {
    const s = this.speed, over = inp.traction && s > 7 ? Math.max(Math.abs(this.acc[2]), 0.85 * s * s * Math.abs(Math.tan(this.steer)) / A[0].x) / G - 0.46 : 0; inp.help = clamp(over * 2.6, 0, 0.45); if (over > 0) this.power.cut = Math.min(this.power.cut, clamp(1 - over * 5, 0, 1));
  }

  /** a push `n·f` at a place of the world, on the truck's body */
  shove(x, y, z, fx, fy, fz, F, T) { const c = this.c, a = x - c[0], b = y - c[1], d = z - c[2]; F[0] += fx; F[1] += fy; F[2] += fz; T[0] += b * fz - d * fy; T[1] += d * fx - a * fz; T[2] += a * fy - b * fx; }
  touch(h, F, T) {
    const { v, w, c } = this, g = this._g, p = this._p ||= [0, 0, 0]; this.hits = Math.max(0, this.hits - h * 4);
    for (const L of this.camper.tied ? [CORNERS, TOPS] : [CORNERS]) for (const q of L) {
      if (q[1] > 1.2 && this.R[4] > 0.8 && !this.obstacles) continue;      // the roof only meets the ground when it lies over
      this.toWorld(q[0], q[1], q[2], p); const rx = p[0] - c[0], ry = p[1] - c[1], rz = p[2] - c[2], vx = v[0] + w[1] * rz - w[2] * ry, vy = v[1] + w[2] * rx - w[0] * rz, vz = v[2] + w[0] * ry - w[1] * rx;
      const hit = (deep, nx, ny, nz, mu) => { const vn = vx * nx + vy * ny + vz * nz, f = Math.max(0, 2.2e5 * deep - 1.6e4 * vn); if (!f) return; const a = vx - vn * nx, b = vy - vn * ny, d = vz - vn * nz, s = Math.hypot(a, b, d), k = -mu * f * Math.min(1, s / 0.15) / Math.max(s, 1e-6); this.shove(p[0], p[1], p[2], f * nx + k * a, f * ny + k * b, f * nz + k * d, F, T); this.hits = Math.max(this.hits, Math.min(1, Math.abs(vn) * 0.5)); };
      this.ground(p[0], p[2], g); const deep = (g.h - p[1]) * g.ny; if (deep > 0) { hit(deep, g.nx, g.ny, g.nz, 0.55); const vn = -(vx * g.nx + vy * g.ny + vz * g.nz); if ((vn > 2.2 || (deep > 0.05 && this.R[4] < 0.6)) && this.onScrape) { const R = this.R; this.onScrape(q, vn, deep, [R[0] * g.nx + R[3] * g.ny + R[6] * g.nz, R[1] * g.nx + R[4] * g.ny + R[7] * g.nz, R[2] * g.nx + R[5] * g.ny + R[8] * g.nz]); } } this.obstacles?.(p[0], p[1], p[2], hit);
    }
    if (!this.camper.tied) { this.carry(F, T); this.beside?.(F, T); }
  }

  // ------------------------------------------------------------------ the camper on its own
  /** The four turnbuckles are off: from here on the camper is a thing of its own. It lies where it lay. */
  untie() { const c = this.camper; if (!c.tied) return; Object.assign(c, { tied: false, on: true, y: 0, pitch: 0, roll: 0, vy: 0, vp: 0, vr: 0, frame: null }); this.take(); this.fit(); this.nudge = true; }
  /** remembers the place in the world where the camper stands, level with the truck as it is now */
  take() { const c = this.camper, R = this.R; c.at = [...this.p]; c.R = Float64Array.from(R); c.y = c.pitch = c.roll = 0; }
  /** The turnbuckles are on again; false: it does not lie on the bed */
  tie() { const c = this.camper; if (c.tied) return true; if (!c.on || this.lifted() > 0.004) return false; c.tied = true; this.fit(); this.nudge = true; return true; }
  /** a point of the camper (rig coordinates) in the world: as it stood when it was taken off, plus what it has risen and leaned since */
  camperPoint(x, y, z, out) {
    const c = this.camper, R = c.R, X = x - LOAD.cog[0], Z = z, Y = y + c.y + X * c.pitch - Z * c.roll, xx = x - (y - LOAD.cog[1]) * c.pitch, zz = z + (y - LOAD.cog[1]) * c.roll; for (let i = 0; i < 3; i++) out[i] = c.at[i] + R[i * 3] * xx + R[i * 3 + 1] * Y + R[i * 3 + 2] * zz; return out;
  }
  /** how far the camper's floor is above the bed at its lowest corner, in metres (no bed under it: Infinity) */
  lifted() { let low = Infinity; if (this.camper.tied) return 0; if (!this.camper.on) return low; for (let i = 0; i < 4; i++) low = Math.min(low, this.gap(i)); return low; }
  gap(i) { const [x, z] = REST[i], p = this._q ||= [0, 0, 0], R = this.R; this.camperPoint(x, CAMPER.yB, z, p); const a = p[0] - this.p[0], b = p[1] - this.p[1], d = p[2] - this.p[2]; const X = R[0] * a + R[3] * b + R[6] * d, Z = R[2] * a + R[5] * b + R[8] * d; return X < -1.4 || X > 1.6 || Math.abs(Z) > 0.95 ? Infinity : R[1] * a + R[4] * b + R[7] * d - CAMPER.yB; }
  static share(i) { const f = (LOAD.cog[0] - REST[2][0]) / (REST[0][0] - REST[2][0]); return WEIGHT.camper * G * (i < 2 ? f : 1 - f) / 2; }
  /** the bed under the camper: both push each other */
  carry(F, T) {
    const c = this.camper; if (!c.on) { c.bed.fill(0); return; } const p = [0, 0, 0], { v, w } = this, m = this.c;
    for (let i = 0; i < 4; i++) {
      const [x, z] = REST[i]; this.toWorld(x, CAMPER.yB, z, p); const rx = p[0] - m[0], ry = p[1] - m[1], rz = p[2] - m[2], vy = v[1] + w[2] * rx - w[0] * rz, own = c.vy + (x - LOAD.cog[0]) * c.vp - z * c.vr, f = Math.max(0, Vehicle.share(i) - 9e5 * this.gap(i) - 1.4e4 * (own - vy)); c.bed[i] = f; this.shove(p[0], p[1], p[2], 0, -f, 0, F, T);
    }
  }
  /** one step of the camper: weight against bed and legs. legs[i]: how far the foot is below the camper's origin (rig's y of its sole, negative when it is out past the ground of the modelled rig) */
  stand(h) {
    const c = this.camper; if (c.thrown) return; const M = WEIGHT.camper, Ir = LOAD.inertia[0] + 900, Ip = LOAD.inertia[2]; let f = -M * G, tp = 0, tr = 0; const add = (x, z, n) => { f += n; tp += n * (x - LOAD.cog[0]); tr -= n * z; }, p = [0, 0, 0], g = this._g;
    if (c.on) for (let i = 0; i < 4; i++) add(REST[i][0], REST[i][1], c.bed[i]);
    for (let i = 0; i < 4; i++) { const q = c.feet[i]; c.legs[i] -= h * c.run[i]; c.load[i] = 0; if (!q) continue; this.camperPoint(q[0], c.legs[i], q[1], p); this.ground(p[0], p[2], g); const deep = g.h - p[1]; if (deep <= 0) continue; const n = Math.max(0, 1.1e6 * deep - 2.6e4 * (c.vy + (q[0] - LOAD.cog[0]) * c.vp - q[1] * c.vr - c.run[i])); c.load[i] = n; add(q[0], q[1], n); }
    c.vy += h * f / M; c.vp += h * tp / Ip; c.vr += h * tr / Ir; c.y += h * c.vy; c.pitch += h * c.vp; c.roll += h * c.vr;
  }
}
export { FULL, SPRUNG, STAND, ONTYRE, H };
