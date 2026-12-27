// The skylight's bow (src/camper/exterior/heki-motion.js): it rests on a knob, drops under it, and arms that keep their length push the lid up while the pegs run in their guide. In plain numbers, without a browser.
import test from 'node:test'; import assert from 'node:assert/strict';
import { ARM_LENGTH, BAR, FORKS, FREE, JOINT, KNOB, POCKETS, WALL, bowAt, guideAt, hookAt, middleOf, pushed } from '../src/camper/exterior/heki-motion.js';
const deg = (a) => a * 180 / Math.PI, mm = (v) => (1000 * v).toFixed(1), ways = Array.from({ length: 801 }, (_, i) => i / 800), hooks = [0, 1].flatMap((i) => ways.filter((_, n) => n % 8 === 0).map((k) => [i, k]));

test('the arms keep their length, and pulled along the guide the lid only ever rises', () => {
  const same = (q, at) => assert.ok(Math.abs(Math.hypot(q.joint[0] - q.peg[0], q.joint[1] - q.peg[1]) - ARM_LENGTH) < 1e-4, `at ${at} the arm is stretched`);
  let was = -1e-9; for (const t of ways) { const q = bowAt(t); same(q, t); assert.ok(q.lid >= was - 1e-9, `at ${t} the lid sinks`); was = q.lid; } for (const h of hooks) same(bowAt(0, h), `hook ${h}`);
});
test('it stays shut, in the hooks at 15 and 30 degrees, at the end at 45', () => {
  assert.deepEqual([bowAt(0), bowAt(0, [0, 1]), bowAt(0, [1, 1]), bowAt(1)].map((q) => Math.round(deg(q.lid) * 10) / 10), [0, 15, 30, 45]); assert.deepEqual(bowAt(0).joint.map((v) => +v.toFixed(4)), JOINT);
  for (const i of [0, 1]) { const [f, p] = [guideAt(FORKS[i]), POCKETS[i]]; assert.ok(Math.hypot(hookAt(i, 0)[0] - f[0], hookAt(i, 0)[1] - f[1]) < 1e-9, 'a hook leads off the guide'); assert.ok(p[0] < f[0] - 0.03 && p[1] > f[1] + 0.015, 'its end lies further back and higher'); assert.ok(bowAt(FORKS[i]).lid > bowAt(0, [i, 1]).lid, 'the weight of the lid draws the pegs in'); }
});
test('shut the bar lies on the knob; freed it hangs under it with the lid still shut', () => {
  const [, rest] = middleOf(bowAt(0)), [, free] = middleOf(bowAt(FREE)), top = KNOB.y + KNOB.h, low = KNOB.y - KNOB.h;
  assert.ok(rest - BAR.h > top - 1e-4 && rest - BAR.h < top + 0.001, `the bar's lower edge ${mm(rest - BAR.h)} mm on the knob's top ${mm(top)} mm`); assert.ok(free + BAR.h < low - 0.005, `freed its upper edge is at ${mm(free + BAR.h)} mm, the knob ends at ${mm(low)} mm`);
  assert.ok(middleOf(bowAt(0))[0] - BAR.r < -WALL.x + KNOB.out - 0.008, 'the knob reaches well under the bar'); assert.equal(deg(bowAt(FREE).lid), 0); assert.equal(pushed(0), 0); assert.equal(pushed(FREE), 0); assert.equal(pushed(1), 0);
});
test('on its way the bar never runs into the knob, the blinds or a wall', () => {
  for (const [q, press, at] of [...ways.map((t) => [bowAt(t), pushed(t), t]), ...hooks.map((h) => [bowAt(0, h), 0, `hook ${h}`])]) { const [x, y] = middleOf(q);
    assert.ok(y - BAR.h > -0.0625, `at ${at} the bar is at the blinds (${mm(y)} mm)`); assert.ok(x - BAR.r > -WALL.x + 0.005 && q.peg[0] < WALL.x - 0.03, `at ${at} it touches a wall`);
    const beside = y - BAR.h < KNOB.y + KNOB.h - 0.0012 && y + BAR.h > KNOB.y - KNOB.h - 0.001; if (beside) assert.ok(x - BAR.r > -WALL.x + KNOB.out - KNOB.travel * press, `at ${at} it runs into the knob (${mm(x)}, ${mm(y)} mm; knob in by ${press.toFixed(2)})`); }
});
