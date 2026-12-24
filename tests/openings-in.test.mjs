// The same as openings-out inside the camper: cabinets, fridge, oven, drawers, closets, bench lids, the ledges by the bed, the cubby under the TV, the bath.
// You look into them from in front of them; your head never goes in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openings } from './openings.mjs';

test('inside, the head never gets into anything', { timeout: 230000 }, async (t) => {
  const { rig, run, all, openAll } = await openings('in'); t.after(() => rig.close()); let opened = [];
  await t.test('everything that opens, one at a time', async () => {
    const r = await all(/^(kitchen\.upper|bath\.spice)/); opened = r.map((q) => q.id);
    for (const id of ['kitchen.fridgeDoor', 'kitchen.ovenDoor', 'kitchen.microwaveDoor', 'entry.wardrobeL', 'dinette.frontSeatLid', 'dinette.benchDrawer', 'bed.closet', 'bed.tvCabinet', 'bed.ledgeL1', 'bed.cabThruCurtain', 'bath.medicineCabinet', 'bath.door']) if (!process.env.OPENINGS) assert.ok(opened.includes(id), `${id} was not tried`);
    assert.deepEqual(r.flatMap((q) => q.bad), []);
  });
  await t.test('minutes of wandering with everything open at once', async () => {
    await openAll(opened); const r = await run(() => window.P.wander(window.OPEN, 300, [-1.75, 1.394, 0.1])); console.log(`   ${r.legs} legs, ${r.places} places`); assert.deepEqual(r.bad, []);
  });
  assert.deepEqual(rig.errors, []);
});
