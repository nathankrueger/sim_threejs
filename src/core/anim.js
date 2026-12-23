// Animation primitives. Almost every moving part in the sim is a 0..1 parameter
// (door angle, drawer travel, awning extension) driven by an Actuator, with an
// `apply(t)` callback that poses the geometry. Actuators are ticked from the
// main loop via `tickActuators(dt)`.

const actuators = new Set();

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
    this.moving = false;
    actuators.add(this);
    this.apply(this.easeFn(this.raw), this.raw);
  }
  get value() { return this.raw; }
  get isOpen() { return this.target >= 0.5; }
  set(target, { instant = false } = {}) {
    target = Math.min(1, Math.max(0, target));
    if (instant) {
      this.raw = this.target = target;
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
  toggle() { return this.set(this.target >= 0.5 ? 0 : 1); }
  tick(dt) {
    if (!this.moving) return;
    const step = dt / Math.max(1e-4, this.duration);
    if (this.raw < this.target) this.raw = Math.min(this.target, this.raw + step);
    else this.raw = Math.max(this.target, this.raw - step);
    this.apply(this.easeFn(this.raw), this.raw);
    if (this.raw === this.target) {
      this.moving = false;
      if (this.onArrive) this.onArrive(this.target);
    }
  }
  dispose() { actuators.delete(this); }
}

/** Every actuator there is (headspace.js poses them once to learn which parts can move). */
export const allActuators = () => actuators;

/** Smoothly-approaching scalar (first-order lag) for things like fan RPM, flame size. */
export class Smoother {
  constructor(value = 0, rate = 4) { this.value = value; this.target = value; this.rate = rate; }
  tick(dt) { this.value += (this.target - this.value) * (1 - Math.exp(-this.rate * dt)); return this.value; }
}

/** Piecewise helper: map t∈[a,b] → 0..1 (clamped). Great for multi-stage sequences. */
export const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Advances every actuator; returns how many are moving (used to refresh shadows only when needed). */
export function tickActuators(dt) {
  let n = 0;
  for (const a of actuators) { if (a.moving) n++; a.tick(dt); }
  return n;
}
