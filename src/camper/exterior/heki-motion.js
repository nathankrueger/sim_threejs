// How the skylight's bow moves, in plain numbers (shapes: heki-bow.js; test: tests/heki.test.mjs). After four pictures of the real Midi Heki from the owner (2026-12-26): the bow is hinged to the lid, two pegs
// on it run in a guide in the shaft's side walls. Pulled down from the button they go forward, and because the arms keep their length the lid has to rise.
// Lengths in the skylight's own frame: origin on the roof at the middle of the opening, x forward along the roof, y off it.

/** The lid turns about the clips along its front rim (heki-lid.js). */
export const HINGE = { x: 0.372, y: 0.036 };
// The arms' joint on the lid, shut: 43 % of the lid's depth from its hinge (measured in perspective in the picture from above, and in the one of the open lid). `peg`: where the pegs rest then.
export const JOINT = [0.086, 0.043];
const PEG = [-0.166, 0.0405], END_X = 0.160, OPEN = Math.PI / 4;
/** half the distance between the arms, how far the bar runs on beyond the pegs at its ends and in the middle, its half thickness */
export const BAR = { z: 0.303, end: 0.027, mid: 0.040, r: 0.0098 };
export const WALL = { x: 0.2408, z: 0.3408 };      // the shaft's walls (heki-inside.js)
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), H = [HINGE.x, HINGE.y], ARM = len(JOINT, PEG), R = len(JOINT, H), SHUT = Math.atan2(JOINT[1] - H[1], JOINT[0] - H[0]);
/** the joint when the lid stands open by `a` */
export const jointAt = (a) => [H[0] + R * Math.cos(SHUT - a), H[1] + R * Math.sin(SHUT - a)];
/** how far the lid is open with the pegs at p: the arms do not change their length */
export const lidAt = (p) => { const D = len(p, H), b = Math.atan2(p[1] - H[1], p[0] - H[0]); return SHUT - (b < 0 ? b + 2 * Math.PI : b) + Math.acos((R * R + D * D - ARM * ARM) / (2 * R * D)); };
// the guide: down past the button, then nearly level to the front; its end so high that the lid stands at 45 degrees there
const LEVEL = [-0.128, 0.004], BEND = [-0.156, 0.008], TURN = 0.14, END = (() => { const q = jointAt(OPEN); return [END_X, q[1] - Math.sqrt(ARM * ARM - (END_X - q[0]) ** 2)]; })();
/** the guide's middle line, s from 0 to 1 */
export const guideAt = (s) => {
  if (s < TURN) { const k = s / TURN, a = (1 - k) ** 2, b = 2 * k * (1 - k), c = k * k; return [0, 1].map((i) => a * PEG[i] + b * BEND[i] + c * LEVEL[i]); }
  const k = (s - TURN) / (1 - TURN); return [0, 1].map((i) => LEVEL[i] + (END[i] - LEVEL[i]) * k);
};
/** Two hooks branch off it up and back: there the lid's weight holds the pegs, at 15 and 30 degrees. */
const HOOK = [-0.006, 0.0065], hooked = (s) => guideAt(s).map((v, i) => v + HOOK[i]), hookFor = (deg) => { let a = TURN * 0.5, b = 0.9; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (lidAt(hooked(m)) * 180 / Math.PI < deg) a = m; else b = m; } return a; };
const HOOKS = [15, 30].map(hookFor);
/** The control goes from 0 (shut) to 1 (45 degrees); the pegs set off slowly, because there the lid rises fastest. Its places to stay: shut, two hooks, the end. */
const along = (t) => t ** 1.5;
export const STOPS = [0, ...HOOKS.map((s) => s ** (1 / 1.5)), 1];
/** the bar freed by the button: it drops by a few millimetres */
export const FREE = 0.022;
/** Everything at t; `rest`: a place to stay is reached or left, 1 = the pegs lie in their hook. */
export function bowAt(t, rest = 0) {
  const s = along(t), p = guideAt(s).map((v, i) => v + HOOK[i] * rest), lid = Math.max(0, lidAt(p)), joint = jointAt(lid);
  return { peg: p, lid, joint, arm: Math.atan2(joint[1] - p[1], joint[0] - p[0]) };
}
export const ARM_LENGTH = ARM;
export const HOOKED = HOOKS.map(hooked), HOOK_AT = HOOKS;
