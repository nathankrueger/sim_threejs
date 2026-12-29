// The highlight round the part one points at borrows the parts for a moment (batch.js, single()). It has to give every one of them back as it was: once it swapped a part out twice, because the part and the group it stands in were
// both in the list, and gave back the bare shape; from then on the part was drawn without its directions, and the picture stood still while a shader was made for that (2026-12-29, found before it went live).
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('pointing at every control leaves all parts as they were', { timeout: 200000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, B = app.batch, { allInteractables } = await import('/src/core/interact.js'), O = app.outline, C = app.composer, parts = B.batches.flatMap((b) => b.parts), off = parts.filter((p) => p.off).length, was = app.renderer.info.programs.length, bad = new Set(), all = allInteractables(); let drawn = 0, nested = 0;
    app.beforeFrame?.(); C.render(0); const start = app.renderer.info.programs.length;
    for (const e of all) { const list = [...e.targets]; for (const q of e.targets) for (let p = q.parent; p && p !== app.root; p = p.parent) if (e.targets.includes(p)) nested++;
      if (list[0]?.parent?.parent && list[0].parent !== app.root) list.push(list[0].parent);      // a group and what stands in it
      O.selectedObjects = list; O.render(app.renderer, C.writeBuffer, C.readBuffer); drawn++; for (const p of parts) if (p.o.geometry !== p.g && !p.off) bad.add(`${e.id}: ${p.o.name || p.o.parent?.name || 'a part'}`); if (!B.on) bad.add(`${e.id}: the batches stayed off`); }
    O.selectedObjects = []; const made = app.renderer.info.programs.length; C.render(0); return { drawn, nested, parts: parts.length, left: parts.filter((p) => p.off).length - off, bad: [...bad].slice(0, 8), was, start, later: app.renderer.info.programs.length - made, error: app.renderer.getContext().getError() };
  });
  console.log(`   ${r.drawn} controls pointed at, ${r.parts} parts in batches`); assert.deepEqual(r.bad, []); assert.ok(r.drawn > 250 && r.parts > 500); assert.equal(r.left, 0, 'parts that left their batch'); assert.equal(r.later, 0, 'the next picture needed new shaders'); assert.equal(r.error, 0); assert.deepEqual(rig.errors, []);
});
