// Animation primitives. Almost every moving part in the sim is a 0..1 parameter
// (door angle, drawer travel, awning extension) driven by an Actuator, with an
// `apply(t)` callback that poses the geometry. Actuators are ticked from the
// main loop via `tickActuators(dt)`.

const actuators = new Set();
/** Counts every time a part is put into another place (headspace.js looks again then). */
export const posed = { n: 0 };

export const ease = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - (1 - t) * (1 - t),
  outBack: (t) => { const c1 = 1.2, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  smooth: (t) => t * t * (3 - 2 * t),
};

/**
 * A 0..1 actuator moving at constant rate (1/duration per second) toward its
 * target; `apply(easedValue, rawValue)` poses the scene. Use `ease` to shape
 * the motion; `onArrive(target)` fires when the target is reached.
 */
export class Actuator {
  constructor({ duration = 0.6, value = 0, ease: e = ease.inOut, apply = () => {}, onArrive = null, onStart = null } = {}) {
    this.duration = duration;
    this.raw = value;
    this.target = value;
    this.easeFn = e;
    this.apply = apply;
    this.onArrive = onArrive;
    this.onStart = onStart;
    this.moving = false; this.stopped = false;
    actuators.add(this);
    this.apply(this.easeFn(this.raw), this.raw);
  }
  get value() { return this.raw; }
  get isOpen() { return this.target >= 0.5 || this.stopped; }
  /** Stop right here (clash.js: another door is in the way). Part-way open counts as open, so the next click closes it. */
  rest(raw) { jumped = 1; posed.n++; this.raw = this.target = raw; this.moving = false; this.stopped = raw > 0 && raw < 1; this.apply(this.easeFn(raw), raw); }
  set(target, { instant = false } = {}) {
    target = Math.min(1, Math.max(0, target)); this.stopped = false;
    if (instant) {
      this.raw = this.target = target; jumped = 1; posed.n++;
      this.moving = false;
      this.apply(this.easeFn(this.raw), this.raw);
      return this;
    }
    if (target !== this.target || this.raw !== target) {
      this.target = target;
      if (!this.moving && this.onStart) this.onStart(target);
      this.moving = this.raw !== target;
    }
    return this;
  }
  open() { return this.set(1); }
  close() { return this.set(0); }
  toggle() { return this.set(this.isOpen ? 0 : 1); }
  tick(dt) {
    if (!this.moving) return;
    const step = dt / Math.max(1e-4, this.duration);
    if (this.raw < this.target) this.raw = Math.min(this.target, this.raw + step);
    else this.raw = Math.max(this.target, this.raw - step);
    this.apply(this.easeFn(this.raw), this.raw); posed.n++;
    if (this.raw === this.target) {
      this.moving = false;
      if (this.onArrive) this.onArrive(this.target);
    }
  }
  dispose() { actuators.delete(this); }
}

/** Every actuator there is (headspace.js poses them once to learn which parts can move). */
export const allActuators = () => actuators;

/** a step of the way from x to `to`, and at the end really there: what only comes ever closer keeps the page drawing for a minute, for a movement nobody can see (still.js) */
export const near = (x, to, part, end = 1e-4) => (Math.abs(to - x) < end ? to : x + (to - x) * Math.min(1, part));

/** Smoothly-approaching scalar (first-order lag) for things like fan RPM, flame size. */
export class Smoother {
  constructor(value = 0, rate = 4) { this.value = value; this.target = value; this.rate = rate; }
  tick(dt) { this.value = near(this.value, this.target, 1 - Math.exp(-this.rate * dt)); return this.value; }
}

/** Piecewise helper: map t∈[a,b] → 0..1 (clamped). Great for multi-stage sequences. */
export const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Run after every step in which something moved (clash.js). */
export const afterTick = new Set();

let jumped = 0;       // something was put somewhere else at once, without moving there
/** Advances every actuator; returns how many are moving (used to refresh shadows only when needed; a jump counts for one step). */
export function tickActuators(dt) {
  let n = 0; const j = jumped; jumped = 0;
  for (const a of actuators) { if (a.moving) n++; a.tick(dt); }
  if (n) for (const f of afterTick) f();
  return n + j;
}
