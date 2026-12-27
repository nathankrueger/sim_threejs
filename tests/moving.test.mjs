// Parts whose shape changes while they move (cloth, cables, gliders, flames) must be drawn with the shape they have now. Two steps after building work with copies: weld.js puts new lists of corners in place
// of the old, and batch.js hands the chip a copy. Where a part went on writing to the old ones, nobody saw it move: the curtain's gliders stood still while the cloth spread out (owner, 783), and the
// weave of a window blind was stretched from 7 mm over the whole window, in broad bands (owner, 764). Here every control is used once, and what writes to a list that is not drawn is named.
import test from 'node:test'; import assert from 'node:assert/strict'; import { openRig } from './rig.mjs';
test('whatever changes its shape changes the one that is drawn', { timeout: 200000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=high'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const a = window.__app, { tickActuators } = await import('/src/core/anim.js'), { tickSystems } = await import('/src/core/systems.js'), { allInteractables } = await import('/src/core/interact.js'), old = new Set(), late = new Set(), named = new Map();
    let P = null; a.scene.traverse((o) => { for (const [k, v] of Object.entries(o.geometry?.attributes || {})) { P ||= v; if (!named.has(o.geometry)) named.set(o.geometry, o); } }); for (P = Object.getPrototypeOf(P); !Object.hasOwn(P, 'needsUpdate'); P = Object.getPrototypeOf(P));
    Object.defineProperty(P, 'needsUpdate', { configurable: true, set(v) { if (v !== true) return; if (this.gone) old.add((new Error().stack.split('\n').slice(2, 4).join(' ').match(/src\/[\w/.-]+(\?[^:]*)?:\d+/g) || ['?']).join(' < ').replace(/\?[^:]*/g, '')); this.version++; } });
    const parts = a.batch.batches.flatMap((b) => b.parts), was = new Map(parts.map((p) => [p, Object.entries(p.g.attributes).map(([k, v]) => [k, v, v.version])]));
    const run = (n) => { for (let i = 0; i < n; i++) { tickActuators(0.1); tickSystems(0.1, { sunElevation: a.sunElevation }); for (const u of a.updaters) try { u(0.1, a.time += 0.1); } catch { } } }; let used = 0;
    for (let round = 0; round < 2; round++) { for (const e of allInteractables()) try { e.action(); used++; } catch { } run(60); }
    for (const [p, L] of was) if (!p.off && p.pos.version === p.pv) for (const [k, v, n] of L) if (k !== 'position' && v.version !== n) { let o = p.o; while (o && !o.name) o = o.parent; late.add(`${p.o.name || o?.name}: ${k}`); }
    return { parts: parts.length, used, old: [...old], late: [...late] };
  });
  console.log(`   ${r.parts} parts in batches, ${r.used} controls used`); assert.ok(r.parts > 500 && r.used > 400, 'this proved little'); assert.deepEqual({ 'writes to corners that weld.js has replaced (userData.noWeld)': r.old, 'changed after the batch took its copy (userData.noBatch)': r.late }, { 'writes to corners that weld.js has replaced (userData.noWeld)': [], 'changed after the batch took its copy (userData.noBatch)': [] });
});
