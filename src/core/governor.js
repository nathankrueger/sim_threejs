// Keeps the picture moving on slow graphics chips. Everything a device can do is done: it starts at full quality, and only a device that cannot keep up gives something away, in this order:
//   fewer pixels, down to 72 % each way (hardly seen)  →  `light`: no smoothed edges by the chip, no corner shadows, no glow (half the chip's work)  →  fewer pixels, down to 45 %
// At the first step adapt.js also has the rig simplified where it cannot be seen (lod.js); when that is done the pixels come back by themselves, if it was enough.
// Every step has to earn its keep: when it does not make the pictures quicker (the processor is the slow part, not the pixels), it is taken back and not tried again for a while.
// All of it comes back when there is room, for a computer may only have been busy with something else: first the pixels, then the rest. What did not hold is tried again later and later (`wait`),
// so the picture does not keep changing.
// A device that has once kept up with the full pictures (`able`, remembered by adapt.js) is a good one that got hot or is busy. It keeps smoothed edges, shadows and glow and never goes under 80 % of
// the pixels; it tries for all of them again after two minutes at the latest, and has them back at once when it has rested for a few seconds, for then it has cooled down (fresh()). Without this rule every hot spell
// left a mark: the waiting grew to ten minutes, the lowest step was remembered for a week, and the owner's MacBook M4 and iPhone went from sharp to a picture of blocks three screen pixels wide (752).
// It used to leave everything as it was when a picture took more than a quarter of a second, thinking of hitches: just the slowest chips stayed at full resolution for ever (owner's mother's old
// computer, 2026-12-24). Pure arithmetic, no graphics: tests/governor.test.mjs plays it against made-up chips.
export class Governor {
  /** max: the most pixels; base: what counts as full (a phone's 1.5, though its screen has 3). Above it only while pictures stay really quick: more than 43 a second, also with the added pixels.
   *  least: never below this share of it (else the rules below).
   *  The full pixel ratio. set({ pr, light }) carries a decision out. able: it has kept up before; proven(): it just showed that it can */
  constructor({ max, base = max, set, light = false, goal = 1 / 30, able = false, proven = () => {}, least = null }) { Object.assign(this, { least, max, base, set, goal, able, proven, good: 0, pr: base, light, ft: 0, n: 0, since: 0, slow: 0, now: 0, trial: null, noDrop: 0, noRaise: 0, noLight: 0, noFull: 0, vain: 45, wait: 20, raised: -99, back: false, late: 0, excused: 0 }); }
  /** dt: how long the last picture took, in seconds. own: the page is still busy with something of its own that it does only once (reflections of the rooms, late shaders). Such pictures say nothing about the chip: right
   *  after opening they cost the owner's M4 its smoothed edges for half a minute (2026-12-29). Nothing is judged then, for fifteen seconds at most. true: something was changed */
  step(dt, own = false) {
    if (own) this.late = 3; else if (this.late > 0) this.late--; else this.excused = Math.max(0, this.excused - dt / 4);      // the chip runs a few pictures behind
    if ((own || this.late > 0) && this.excused < 15) { this.excused += Math.min(dt, 1); this.now += Math.min(dt, 1); this.since = this.n = this.slow = this.ft = 0; return false; }
    if (dt > 3) { this.since = this.n = 0; return dt > 8 && this.fresh(); }                                     // another tab, a computer that slept
    this.now += dt; if (dt > 0.25 && ++this.slow < 4) return false; if (dt <= 0.25) this.slow = 0;        // one slow picture is a hitch, four in a row are a slow chip
    const k = 1 - Math.exp(-dt / 0.9); this.ft = this.ft ? this.ft + (Math.min(dt, 1.5) - this.ft) * k : dt; this.since += dt; this.n++;
    if (this.since < 3 || this.n < 6) return false; this.since = this.n = 0; return this.decide();
  }
  /** the device had a rest: a good one starts anew with everything. true: something was changed */
  fresh() { if (!this.able || (this.pr >= this.base - 0.01 && !this.light)) return false; Object.assign(this, { ft: 0, n: 0, since: 0, slow: 0, trial: null, back: false, wait: 20, noDrop: 0, noRaise: 0, raised: -99 }); return this.go(this.base, false); }
  decide() {
    const { ft, max, now, goal } = this, most = this.able ? 120 : 600;
    if (!this.able && !this.light && this.pr >= this.base - 0.01 && ft < goal * 1.2 && ++this.good >= 4) { this.able = true; this.proven(); }      // twelve seconds of full pictures at more than 25 a second
    if (this.trial) { const t = this.trial; this.trial = null; if (ft > t.ft * t.want) { if (t.light !== this.light) this.noLight = now + most; else { this.noDrop = now + this.vain; this.vain = Math.min(600, this.vain * 2); } return this.go(t.pr, t.light); } this.vain = 45; }      // (a browser that saves power gives thirty pictures a second whatever they cost: no use trying every minute)
    if (this.back) { this.back = false; if (ft > goal * 1.2) { this.noFull = now + most; return this.go(max, true); } }      // full again was too much after all
    const { base } = this, floor = base * (this.least ?? (this.able ? 0.8 : this.light ? 0.45 : 0.72)), low = this.pr <= floor + 0.01;
    if (this.pr > base + 0.01 && ft > 1 / 40) { this.wait = Math.min(most, this.wait * 2); this.noRaise = now + this.wait; return this.go(base, this.light); }                  // more than full was too much
    if (ft > goal * 1.2) {
      if (now - this.raised < 12) { this.wait = Math.min(most, this.wait * 3); this.raised = -99; }
      if (!low && now > this.noDrop) { const to = Math.max(floor, this.pr * Math.min(0.85, Math.max(0.6, Math.sqrt(goal / ft)))); return this.try(to, this.light, to < this.pr * 0.75 ? 0.82 : 0.88); }
      if (!this.light && ft > (this.able ? 1 / 10 : 1 / 14) && now > this.noLight) return this.try(this.pr, true, 0.85);                 // under 14 pictures a second (a good device: under 10), and fewer pixels are no longer enough
    } else if (ft < goal * 1.05 && this.pr < base - 0.01) { if (now > this.noRaise) { this.raised = now; return this.go(Math.min(base, this.pr * 1.18), this.light); } }
    else if (!this.light && this.pr < max - 0.01 && ft * Math.min(1.36, (max / this.pr) ** 2) < 1 / 43) { if (now > this.noRaise) return this.go(Math.min(max, this.pr * 1.166), this.light); }
    else if (this.light && ft < goal * 0.62 && now > this.noFull) { this.back = true; return this.go(max, false); }            // twice the work still fits
    return false;
  }
  try(pr, light, want) { this.trial = { ft: this.ft, pr: this.pr, light: this.light, want }; this.noRaise = this.now + this.wait; return this.go(pr, light); }
  go(pr, light) { this.pr = pr; this.light = light; this.set({ pr, light }); return true; }
}
