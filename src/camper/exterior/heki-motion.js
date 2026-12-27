// How the skylight's bow moves, in plain numbers (shapes: heki-bow.js; test: tests/heki.test.mjs). After the owner's pictures of the real Midi Heki (2026-12-26): the bow is hinged to the lid, two pegs
// on it run in a guide in the shaft's side walls. Shut, its middle rests on an oval knob. Pressed in, the knob lets it drop straight down under the knob, the lid still shut; from there the pegs go
// forward, and because the arms keep their length the lid has to rise.
// Lengths in the skylight's own frame: origin on the roof at the middle of the opening, x forward along the roof, y off it.

/** The lid turns about the clips along its front rim (heki-lid.js). */
export const HINGE = { x: 0.372, y: 0.036 };
// The arms' joint on the lid, shut: 43 % of the lid's depth from its hinge (measured in perspective in the picture from above, and in the one of the open lid). `peg`: where the pegs rest then.
export const JOINT = [0.086, 0.043];
const PEG = [-0.166, 0.0405], END_X = 0.160, OPEN = Math.PI / 4, FOOT_Y = -0.028;
/** half the distance between the arms, how far the bar runs on beyond the pegs at its ends and in the middle, its half thickness and half height */
export const BAR = { z: 0.303, end: 0.021, mid: 0.040, r: 0.0098, h: 0.0090 };
export const WALL = { x: 0.2408, z: 0.3408 };      // the shaft's walls (heki-inside.js)
/** The knob on the rear wall, an oval lying along it: half its width and half its height, the height of its middle, how far its face stands off the wall and how far it goes in; the bar lies on top of it.
 *  Measured (2026-12-26): from above it is 2.4 times as wide as the bar is thick; traced in the picture from inside, on the wall's plane, it is 1.45 times as wide as high */
export const KNOB = { w: 0.0245, h: 0.0170, y: 0.0140, out: 0.0370, travel: 0.0135 };
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mix = (a, b, k) => [0, 1].map((i) => a[i] + (b[i] - a[i]) * k), smooth = (x, a, b) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const H = [HINGE.x, HINGE.y], ARM = len(JOINT, PEG), R = len(JOINT, H), SHUT = Math.atan2(JOINT[1] - H[1], JOINT[0] - H[0]);
export const ARM_LENGTH = ARM;
/** the joint when the lid stands open by `a` */
export const jointAt = (a) => [H[0] + R * Math.cos(SHUT - a), H[1] + R * Math.sin(SHUT - a)];
/** how far the lid is open with the pegs at p: the arms do not change their length */
export const lidAt = (p) => { const D = len(p, H), b = Math.atan2(p[1] - H[1], p[0] - H[0]); return SHUT - (b < 0 ? b + 2 * Math.PI : b) + Math.acos(Math.min(1, (R * R + D * D - ARM * ARM) / (2 * R * D))); };

// The guide, a J lying on its back: a slot straight down (on the arc about the joint, so that the shut lid stays where it is), a bend, then nearly level to the front, its end so high that the lid stands
// at 45 degrees there.
const swing = (f) => [JOINT[0] - ARM * Math.cos(f), JOINT[1] - ARM * Math.sin(f)], TOP = Math.asin((JOINT[1] - PEG[1]) / ARM), LOW = Math.asin((JOINT[1] - FOOT_Y) / ARM), FOOT = swing(LOW);
const END = (() => { const q = jointAt(OPEN); return [END_X, q[1] - Math.sqrt(ARM * ARM - (END_X - q[0]) ** 2)]; })(), ROUND = 0.012;
const BEND_A = swing(LOW - ROUND / ARM), BEND_B = mix(FOOT, END, ROUND / len(FOOT, END));
/** The control goes from 0 (shut) to 1 (45 degrees). At FREE the bar hangs in the slot's foot, under the knob; on from there the pegs set off slowly, because there the lid rises fastest. */
export const FREE = 0.17;
/** the guide's middle line */
export const guideAt = (t) => {
  if (t <= FREE) return swing(TOP + (LOW - ROUND / ARM - TOP) * (t / FREE));
  const k = ((t - FREE) / (1 - FREE)) ** 1.35, B = 0.035; if (k > B) return mix(BEND_B, END, (k - B) / (1 - B));
  const u = k / B; return mix(mix(BEND_A, FOOT, u), mix(FOOT, BEND_B, u), u);
};
/** the control's place with the pegs at x on the level part */
const placeOf = (x) => { let a = FREE, b = 1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (guideAt(m)[0] < x) a = m; else b = m; } return a; };

// Two hooks lead off it, up and BACK: the bar is pulled a little too far, then the lid's weight draws the pegs back into a hook's end, and there it stays, at 15 and at 30 degrees.
const RISE = 0.024, LONG = 0.050;
const pocketFor = (deg) => { const at = (x) => [x, mix(BEND_B, END, (x - BEND_B[0]) / (END[0] - BEND_B[0]))[1] + RISE]; let a = FOOT[0], b = END_X; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (lidAt(at(m)) * 180 / Math.PI < deg) a = m; else b = m; } return at(a); };
/** the ends of the hooks, and the places on the guide where they lead off */
export const POCKETS = [15, 30].map(pocketFor), FORKS = POCKETS.map(([x]) => placeOf(x + LONG));
/** the middle line of hook i, k from 0 (on the guide) to 1 (its end): first up, then back */
export const hookAt = (i, k) => { const [x, y] = POCKETS[i], F = guideAt(FORKS[i]), P = [F, [F[0] - 0.012, y - 0.002], [x + 0.020, y + 0.004], [x, y]], j = 1 - k; return [0, 1].map((c) => j ** 3 * P[0][c] + 3 * j * j * k * P[1][c] + 3 * j * k * k * P[2][c] + k ** 3 * P[3][c]); };

/** Everything with the control at t, or with the pegs at `hook` = [which, how far into it]. */
export function bowAt(t, hook = null) {
  const p = hook ? hookAt(...hook) : guideAt(t), lid = t <= FREE && !hook ? 0 : Math.max(0, lidAt(p)), joint = jointAt(lid);
  return { peg: p, lid, joint, arm: Math.atan2(joint[1] - p[1], joint[0] - p[0]) };
}
/** the middle of the bar, where it lies on the knob */
export const middleOf = (q) => [0, 1].map((i) => q.peg[i] - (q.joint[i] - q.peg[i]) * BAR.mid / ARM);
/** how far the bar, on its way past, keeps the knob pressed in (0 to 1): it lies on it or hangs under it with the knob out, between the two only with the knob in */
export const pushed = (t) => { if (t <= 0 || t >= 1) return 0; const y = middleOf(bowAt(t))[1], up = KNOB.y + KNOB.h, down = KNOB.y - KNOB.h; return smooth(y + BAR.h, down - 0.006, down - 0.001) * (1 - smooth(y - BAR.h, up - 0.0012, up)); };
