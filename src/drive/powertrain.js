// Engine, converter, ten gears, transfer case, differentials and brakes: from the pedals to a torque on each wheel. No page, no three. vehicle.js calls `step` a few hundred times a second.
//   new Powertrain()
//   .step(h, input, wheels, speed)      wheels: { spin: [FL, FR, RL, RR] rad/s, load: [Nm the road puts on each] }; turns the wheels on and leaves in .shaft what twists the truck's body
import { BRAKES as B, ENGINE as E, GEARBOX as X, TYRE, RPM } from './spec.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t);
export function fullTorque(w) { const c = E.curve; if (w <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (w <= c[i][0]) { const [a, p] = c[i - 1], [b, q] = c[i]; return p + (q - p) * (w - a) / (b - a); } return 0; }
const drag = (w) => (w > 1 ? E.dragBase + E.dragSlope * w : 0);

export class Powertrain {
  constructor() {
    this.w = 0; this.running = false; this.boost = 0; this.fuel = 0; this.idleSum = 0; this.exhaust = 0; this.torque = 0;            // engine: speed, turbo, share of full torque asked for
    this.gear = 1; this.next = 0; this.t = 0; this.since = 9; this.locked = false; this.ratio = X.ratio[1]; this.wind = 0;            // gearbox: gear, the one it changes to, how far; twist of the transfer case
    this.heat = [15, 15]; this.held = [1, 1, 1, 1]; this.cut = 1; this.grab = [0, 0, 0, 0]; this.shaft = 0; this.torqueAtWheels = 0; this.reaction = 0; this.descend = 0;
  }
  /** turns the engine to idling at once (tests, and the page when the starter's work is done) */
  start(w = E.idle) { this.running = true; if (this.w < w) this.w = w; }
  stop() { this.running = false; }

  engine(h, pedal, inp, load) {
    const w = this.w, full = fullTorque(w);
    this.boost += (clamp(pedal * 1.15, 0, 1) * clamp((w / RPM - 850) / 850, 0, 1) - this.boost) * Math.min(1, h / (pedal > this.boost ? E.spoolUp : E.spoolDown));
    let t = 0; if (this.running) {
      const err = E.idle - w; this.idleSum = clamp(this.idleSum + err * h * 60, 0, 420); const idle = clamp(err * 22 + this.idleSum, 0, 700);
      const most = full * (E.breath + (1 - E.breath) * this.boost); t = Math.max(idle, pedal * (most + drag(w)));
      if (w > E.cut - 12) t *= clamp((E.cut - w) / 12, 0, 1);
      const eb = inp.exhaustBrake && pedal < 0.03 && w > 1050 * RPM ? 1 : 0; this.exhaust += (eb - this.exhaust) * Math.min(1, h / 0.35);
    } else { this.idleSum = 0; this.exhaust = 0; }
    this.fuel = t / Math.max(1, full); t -= drag(w) * (w > 5 ? 1 : w / 5) + this.exhaust * E.brake * Math.max(0, w / (3000 * RPM)) ** 1.4;
    this.torque = t; const was = w; this.w = Math.max(0, w + h * (t - load) / E.inertia); this.reaction = E.inertia * (this.w - was) / h;
  }

  /** which gear for this speed of the gearbox's output and this pedal */
  choose(h, inp, out, pedal, brake) {
    this.since += h; if (this.next) { this.t += h / X.time; if (this.t >= 1) { this.gear = this.next; this.next = 0; this.t = 0; this.since = 0; } return; }
    const rpm = (g) => out * X.ratio[g] / RPM, haul = inp.mode === 'Tow/Haul' ? 1 : 0, up = 1450 + 350 * haul + (1450 - 200 * haul) * pedal ** 1.1, down = 1040 + 160 * haul + 780 * pedal ** 1.3; let g = this.gear;
    if (inp.manual) { g = clamp(inp.manual, 1, 10); while (g < 10 && rpm(g) > 3250) g++; } else {
      // downhill with the foot off: let the engine hold the truck, the harder the more the driver has had to brake
      if (pedal < 0.02 && inp.exhaustBrake) { this.descend = clamp(this.descend + h * (brake > 0.08 ? 0.5 : -0.02), 0, 1); } else this.descend = Math.max(0, this.descend - h * 0.5);
      const hold = 1100 + 1300 * Math.max(this.descend, haul * 0.45 * (pedal < 0.02 ? 1 : 0));
      if (this.since > 0.45) { if (rpm(g) > (pedal < 0.02 ? Math.max(up, hold + 550) : up) && g < 10) { g++; while (g < 10 && rpm(g) > up + 250 && pedal > 0.05) g++; } else if (rpm(g) < (pedal < 0.02 ? Math.max(down, this.descend > 0.05 ? hold : 0) : down) && g > 1) { while (g > 1 && rpm(g) < (pedal < 0.02 ? Math.max(down, this.descend > 0.05 ? hold : 0) : down) && rpm(g - 1) < 2950) g--; } }
    }
    if (g !== this.gear) { this.next = g; this.t = 0; }
  }

  step(h, inp, wheels, speed) {
    const S = wheels.spin, low = inp.drive === '4L' ? X.low : 1, four = inp.drive === '4H' || inp.drive === '4L', rear = X.final * 0.5 * (S[2] + S[3]), front = X.final * 0.5 * (S[0] + S[1]), sel = inp.gear, on = sel === 'D' || sel === 'R';
    const pedal = clamp(inp.throttle, 0, 1) * this.cut;
    if (sel === 'D') this.choose(h, inp, rear * low, pedal, inp.brake); else { this.gear = 1; this.next = 0; this.t = 0; this.since = 0; this.descend = 0; }
    let r = X.ratio[this.gear]; if (this.next) r = Math.exp(Math.log(r) + (Math.log(X.ratio[this.next]) - Math.log(r)) * ease(clamp((this.t - 0.2) / 0.7, 0, 1)));
    this.ratio = r; const i = (sel === 'R' ? -X.reverse : on ? r : 0) * low, wt = rear * i;      // what the converter's far side turns at
    // converter: slips in first gear and from a standstill, then its clutch closes
    let into = 0, outOf = 0; const w = this.w;
    if (on) {
      this.locked = this.locked ? wt > 980 * RPM && sel === 'D' : sel === 'D' && this.gear >= 2 && wt > 1120 * RPM && !this.next;
      if (this.locked) into = outOf = clamp(260 * (w - wt), -X.lock, X.lock * (this.next ? 0.75 : 1));
      else { const n = wt / Math.max(w, 1); if (n < 1) { const c = X.capacity * (1 - Math.max(0, n) ** 7); into = c * w * w; outOf = into * (n < 0.88 ? X.multiply - (X.multiply - 1) * Math.max(0, n) / 0.88 : 1); } else into = outOf = -X.capacity * 0.7 * Math.min((wt - w) * (wt + w), 60000); }
    } else this.locked = false;
    this.engine(h, this.next && this.next > this.gear ? pedal * (1 - 0.45 * Math.sin(Math.PI * this.t)) : pedal, inp, into);
    let out = outOf * i; out *= out * rear >= 0 ? X.efficiency : 1 / X.efficiency; this.shaft = out;
    // transfer case: a short, stiff shaft between both axles
    let forward = 0; if (four) { this.wind = clamp(this.wind + h * (rear - front), -0.14, 0.14); forward = 30000 * this.wind + 45 * (rear - front); } else this.wind = 0;
    // traction control: brakes the wheel that spins and takes back the engine
    const v = Math.abs(speed), slip = (k) => (S[k] * TYRE.radius * Math.sign(rear || 1) - v) / Math.max(v, 1.5); this.cut += ((inp.traction && on ? clamp(1 - 2.2 * (Math.max(slip(2), slip(3)) - 0.35), 0.12, 1) : 1) - this.cut) * Math.min(1, h / 0.09);
    for (const k of four ? [0, 1, 2, 3] : [2, 3]) { const more = inp.traction && on && pedal > 0.02 && slip(k) > 0.22 && slip(k ^ 1) < slip(k) - 0.1 ? 1 : 0; this.grab[k] = clamp(this.grab[k] + h * (more ? 9000 : -14000), 0, 3800); } if (!four) this.grab[0] = this.grab[1] = 0;
    // both axles: an open differential gives both wheels the same push; what turns with the gearbox is heavy in the low gears
    const heavy = X.inertia * i * i * X.final ** 2, turn = (a, b, torque, inertia, lock) => {
      const L = wheels.load, W = wheels.inertia; let ta = L[a], tb = L[b]; if (lock) { const k = clamp(900 * (S[a] - S[b]), -6000, 6000); ta -= k; tb += k; }
      const mid = (ta + tb + torque) / (2 * W[a] + inertia), dif = (ta - tb) / (2 * W[a]); S[a] += h * (mid + dif); S[b] += h * (mid - dif);
    };
    this.torqueAtWheels = out * X.final; turn(2, 3, (out - forward) * X.final, heavy, inp.locker); turn(0, 1, forward * X.final, 0.4, false);
    this.brakes(h, inp, wheels, speed);
  }

  brakes(h, inp, wheels, speed) {
    const S = wheels.spin, W = wheels.inertia, v = Math.abs(speed);
    for (let a = 0; a < 2; a++) {
      const T = this.heat[a], hold = 1 - (1 - B.left) * ease(clamp((T - B.fade[0]) / (B.fade[1] - B.fade[0]), 0, 1)), rear = a === 1; let made = 0;
      for (let k = a * 2; k < a * 2 + 2; k++) {
        const s = v > 1.4 ? (v - Math.abs(S[k]) * TYRE.radius) / v : 0;                                          // ABS lets go of a wheel that is about to lock, and takes it back
        this.held[k] = clamp(this.held[k] + h * (s > 0.16 ? -11 * (0.4 + s) : s > 0.12 ? 0 : 4.5), 0.05, 1);
        const pedal = (rear ? B.rear : B.front) * 0.5 * clamp(inp.brake + (inp.help || 0), 0, 1) * hold * this.held[k] + this.grab[k], park = rear && (inp.gear === 'P' || inp.park) ? B.park : 0, most = h * (pedal + park) / W[k], was = S[k];
        S[k] = was > most ? was - most : was < -most ? was + most : 0; made += Math.min(pedal * h, Math.abs(was - S[k]) * W[k] + pedal * h) * Math.abs(was);
      }
      this.heat[a] += (made - h * (B.air[0] + B.air[1] * v) * (T - 15)) / B.heat[a];
    }
  }
}
