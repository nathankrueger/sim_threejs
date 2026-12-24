// Nothing floats: every part of the rig hangs on the camper's shell, on the truck or on the ground through a chain of parts that touch each other ("tv is floating,
// there is no gap in reality of course", user, 2026-12-24), at rest and with every door, lid, drawer, arm and jack at its other end; and no moving part stands in what
// it does not move with. Works on real triangles: scripts/touch.mjs (which also makes pictures of what it finds). What may hang free, and why: scripts/touch/allowed.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openRig } from './rig.mjs';
import { dumpRig, readDump } from '../scripts/touch/dump.mjs';
import { floating } from '../scripts/touch/find.mjs';

test('nothing floats', { timeout: 230000 }, async (t) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'touch-')), 'rig.bin'); t.after(() => fs.rmSync(path.dirname(file), { recursive: true, force: true }));
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge=all&nobatch&nosplit&nocull', undefined, 120000); try { await dumpRig(rig.page, file); } finally { await rig.close(); }
  const D = readDump(file); assert.ok(D.meshes.length > 5000, `only ${D.meshes.length} parts`); assert.ok(D.poses.filter((p) => p.ch.length).length > 100, 'too few moving parts found');
  const r = floating(D, { look: 'new' }); assert.ok(r.islands > 12000, `only ${r.islands} pieces`);
  const bad = r.list.filter((f) => !f.why && !f.open && f.see), count = (q) => r.list.filter(q).length, mm = (v) => (v * 1000).toFixed(1); console.log(`   ${r.meshes} parts, ${r.islands} pieces, ${D.poses.length} movements; ${r.list.length} hang free: ${count((f) => f.why)} allowed, ${count((f) => !f.why && !f.open && !f.see)} out of everybody's sight, ${count((f) => f.open)} still to be repaired (OPEN in scripts/touch/allowed.mjs)`);
  assert.equal(bad.length, 0, `${bad.length} float (look at them: node scripts/touch.mjs dump FILE; node scripts/touch.mjs look FILE OUT.jpg NAME):\n  ${bad.slice(0, 40).map((f) => `${f.pose ? `[${f.pose}] ` : ''}${f.names[0]} at ${f.at.join(', ')}: ${f.gap === null ? 'more than 150' : mm(f.gap)} mm from ${f.next || 'anything'}, seen from ${f.see.from}`).join('\n  ')}`);
});
