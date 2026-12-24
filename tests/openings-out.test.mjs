// Nobody ever ends up inside anything outside: every door, lid, hatch, tray, awning and jack of the rig that can be reached from the ground is opened, and the
// walker tries to get into it from all sides, standing, crouching, standing up under it, running, at 60 and at 5 pictures a second, looking up, down and level
// (an iPhone user stood inside a gas bottle on its pulled-out tray and saw the forest through it, 2026-12-24). See openings.page.mjs for how it is judged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openings } from './openings.mjs';

test('outside, the head never gets into anything', { timeout: 230000 }, async (t) => {
  const { rig, run, all } = await openings('out'); t.after(() => rig.close());
  await t.test('everything that opens, one at a time', async () => {
    const r = await all(/^hatch\.|^bumper\.step$/), opened = r.map((q) => q.id);
    for (const id of ['hatch.propane', 'propane.tray', 'hatch.generator', 'generator.honda#0', 'hatch.battery', 'hatch.plumbing', 'hatch.waterHeater', 'hatch.shower', 'hatch.fridgeAccess', 'hatch.underStairs', 'underStairs.tray', 'awning.side', 'awning.rear', 'jack.FL', 'truck.hood', 'truck.door.fl', 'door.entry']) if (!process.env.OPENINGS) assert.ok(opened.includes(id), `${id} was not tried`);
    assert.deepEqual(r.flatMap((q) => q.bad), []);
  });
  await t.test('getting out of the truck, and coming back from the orbit view into something that was opened meanwhile, you stand free', async () => {
    const r = await run(() => window.P.landings()); assert.deepEqual(r, []);
  });
  assert.deepEqual(rig.errors, []);
});
