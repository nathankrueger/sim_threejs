// The truck and the camper are two bodies: no part of one may stand in the other, and behind the bed there is a small gap from the wing down to the box's lower
// edge, on both sides ("obv the two cant occupy the same space", user, 2026-12-24). Checks the real triangles of the whole rig.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';
import { measureClearance } from './clearance.mjs';

// The only places where the two may touch, how deep (metres), and why
const ALLOWED = [
  [/^torklift_(front|rear)\/(tiedownTab|tiedownTabFlange|tiedownBolt) × camperExterior\/camperShell$/, 0.005, 'the tie-downs\' tabs are screwed to the wings from below; their upper edge ends inside the laminate'],
];
const fine = (k, depth) => ALLOWED.some(([re, max]) => re.test(k) && depth <= max), mm = (v) => (v * 1000).toFixed(1) + ' mm';

test('truck and camper stand clear of each other', { timeout: 240000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge&nobatch'); t.after(() => rig.close());
  const r = await rig.page.evaluate(measureClearance); assert.ok(r.count.truck > 300000 && r.count.camper[0] > 100000 && r.count.camper[1] > 10000, `too little to compare: ${JSON.stringify(r.count)}`);

  await t.test('no part of one stands in the other', () => {
    const bad = Object.entries(r.pairs).filter(([k, e]) => !fine(k, e.depth)).sort((a, b) => b[1].depth - a[1].depth).map(([k, e]) => `${mm(e.depth)}  ${k}  x ${e.min[0].toFixed(3)}..${e.max[0].toFixed(3)}  y ${e.min[1].toFixed(3)}..${e.max[1].toFixed(3)}  z ${e.min[2].toFixed(3)}..${e.max[2].toFixed(3)}`);
    for (const [k, e] of Object.entries(r.inside)) if (!fine(k + ' × camperExterior/camperShell', e.depth)) bad.push(`${mm(e.depth)}  ${k} lies inside the camper at ${e.at.join(', ')}`);
    assert.equal(bad.length, 0, `truck × camper:\n  ${bad.slice(0, 40).join('\n  ')}`);
  });

  await t.test('a small, even gap behind the bed on both sides', () => {      // measured on 2824 and 5683: 3.5 to 5 cm at the lamp's top, 5 to 9 cm at its foot (the box's front leans back)
    for (const [side, g] of Object.entries(r.gap)) {
      assert.ok(g.length >= 22, `${side}: only ${g.length} heights measured`); const list = g.map((q) => q.gap), at = (v) => { const q = g[list.indexOf(v)]; return `${mm(v)} at y ${q.y}, ${q.what} against ${q.and}`; }, lo = Math.min(...list), hi = Math.max(...list);
      console.log(`   ${side}: gap ${mm(lo)} to ${mm(hi)}`); assert.ok(lo >= 0.025, `${side}: gap only ${at(lo)}`); assert.ok(hi <= 0.095, `${side}: gap ${at(hi)}`);
      for (let i = 1; i < g.length; i++) assert.ok(Math.abs(g[i].gap - g[i - 1].gap) < 0.012, `${side}: the gap jumps from ${mm(g[i - 1].gap)} to ${mm(g[i].gap)} at y ${g[i].y}`);
    }
  });

  await t.test('behind the bumper one looks into a dark recess, not through the truck', () => {
    const { rays, holes, bright } = r.recess; assert.ok(rays > 500); assert.equal(holes.length, 0, `${holes.length} of ${rays} lines of sight find no end (from x, y, z through y, z):\n  ${holes.slice(0, 20).map((h) => h.join(' ')).join('\n  ')}`);
    assert.deepEqual(bright, {}, 'something light or shiny in the recess');
  });
});
