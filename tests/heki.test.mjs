// The skylight's bow (src/camper/exterior/heki-motion.js): arms that keep their length push the lid up while the pegs run in their guide. In plain numbers, without a browser.
import test from 'node:test'; import assert from 'node:assert/strict';
import { ARM_LENGTH, BAR, FREE, HOOKED, JOINT, STOPS, WALL, bowAt, guideAt } from '../src/camper/exterior/heki-motion.js';
const deg = (a) => a * 180 / Math.PI, ways = Array.from({ length: 401 }, (_, i) => i / 400), middle = (q, d) => [0, 1].map((i) => q.peg[i] - (q.joint[i] - q.peg[i]) * d / ARM_LENGTH);

test('the arms keep their length, and the lid only ever rises while the bar is pulled', () => {
  let was = -1e-9; for (const t of ways) { const q = bowAt(t); assert.ok(Math.abs(Math.hypot(q.joint[0] - q.peg[0], q.joint[1] - q.peg[1]) - ARM_LENGTH) < 1e-4, `at ${t} the arm is stretched`); assert.ok(q.lid >= was - 1e-9, `at ${t} the lid sinks`); was = q.lid; }
});
test('it stays shut, at 15, 30 and 45 degrees; freed by the button it hangs only a little lower', () => {
  assert.deepEqual(STOPS.map((t, i) => Math.round(deg(bowAt(t, i === 1 || i === 2 ? 1 : 0).lid) * 10) / 10), [0, 15, 30, 45]); assert.deepEqual(bowAt(0).joint.map((v) => +v.toFixed(4)), JOINT);
  const drop = middle(bowAt(0), BAR.mid)[1] - middle(bowAt(FREE), BAR.mid)[1]; assert.ok(drop > 0.001 && drop < 0.008, `freed it drops by ${(1000 * drop).toFixed(1)} mm`); assert.ok(deg(bowAt(FREE).lid) < 2.5, 'the lid is hardly off its seal');
});
test('the bar comes past the button and stays above the blinds and within the shaft', () => {
  for (const t of ways) { const q = bowAt(t), [x, y] = middle(q, BAR.mid);
    assert.ok(y - BAR.r > -0.0625, `at ${t} the bar is at the blinds (${y.toFixed(4)})`); assert.ok(x - BAR.r > -WALL.x + 0.005 && q.peg[0] < WALL.x - 0.03, `at ${t} it touches a wall`);
    // the button leans forward: its collar reaches 29.5 mm from the wall and up to 11 mm, its face 34.5 mm and up to 4 mm (heki-bow.js, catchGeo, buttonGeo)
    for (const [out, up] of [[0.0295, 0.0110], [0.0345, 0.0045]]) if (y - BAR.r * 0.92 < up && y > -0.030) assert.ok(x - BAR.r > -WALL.x + out + 0.0005, `at ${t} it runs into the button (${x.toFixed(4)}, ${y.toFixed(4)})`); }
  for (const [x, y] of HOOKED) assert.ok(ways.some((s) => Math.hypot(guideAt(s)[0] - x, guideAt(s)[1] - y) < 0.0095), 'a hook branches off the guide');
});
