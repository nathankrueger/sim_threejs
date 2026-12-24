// Doors and trays that open or shut on somebody push him aside, never through his head; and minutes of wandering round the rig with everything open at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openings } from './openings.mjs';

test('outside, with parts that move and with everything open', { timeout: 230000 }, async (t) => {
  const { rig, run, side, each, openAll } = await openings('out'); t.after(() => rig.close()); const doors = side.filter((id) => /^(hatch|truck\.(door|hood|mirror)|door\.entry|window|bumper)/.test(id)), say = (r) => { r = r.filter((q) => q.n); console.log(`   ${r.length} parts, ${r.reduce((n, q) => n + q.n, 0)} times: ${r.map((q) => q.id).join(' ')}`); return r.flatMap((q) => q.bad); };
  await t.test('doors and lids that open and shut on somebody', async () => { assert.deepEqual(say(await each(doors, 'swing')), []); });
  await t.test('trays, the generator that is lifted out', async () => {
    await openAll(['bumper.step', 'hatch.propane', 'hatch.generator', 'hatch.underStairs']); const r = await each(side.filter((id) => /tray|^generator.*#/i.test(id)), 'swing'); await run(() => window.P.shutAll()); assert.ok(process.env.OPENINGS || r.filter((q) => q.n).length >= 3, 'the trays did not open'); assert.deepEqual(say(r), []);
  });
  await t.test('minutes of wandering with everything open at once', async () => {
    const open = await openAll(side.filter((id) => id !== 'bumper.thirdStep' && !/^(truck\.(start|exhaust)|jacks)/.test(id))), r = await run(() => window.P.wander(window.OPEN, 420, [-4.6, 0, -3])); console.log(`   ${open.length} things open, ${r.legs} legs, ${r.places} places`); assert.deepEqual(r.bad, []);
  });
  assert.deepEqual(rig.errors, []);
});
