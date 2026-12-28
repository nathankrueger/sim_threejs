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
import { fights } from '../scripts/touch/fight.mjs';
import { turned } from '../scripts/touch/turned.mjs';

let D;      // the dump, read once for both
test('nothing floats', { timeout: 230000 }, async (t) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'touch-')), 'rig.bin'); t.after(() => fs.rmSync(path.dirname(file), { recursive: true, force: true }));
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge=all&nobatch&nosplit&nocull', undefined, 120000); try { await dumpRig(rig.page, file); } finally { await rig.close(); }
  D = readDump(file); assert.ok(D.meshes.length > 5000, `only ${D.meshes.length} parts`); assert.ok(D.poses.filter((p) => p.ch.length).length > 100, 'too few moving parts found');
  const r = floating(D, { look: 'new' }); assert.ok(r.islands > 12000, `only ${r.islands} pieces`);
  const bad = r.list.filter((f) => !f.why && !f.open && f.see), count = (q) => r.list.filter(q).length, mm = (v) => (v * 1000).toFixed(1); console.log(`   ${r.meshes} parts, ${r.islands} pieces, ${D.poses.length} movements; ${r.list.length} hang free: ${count((f) => f.why)} allowed, ${count((f) => !f.why && !f.open && !f.see)} out of everybody's sight, ${count((f) => f.open)} still to be repaired (OPEN in scripts/touch/allowed.mjs)`);
  assert.equal(bad.length, 0, `${bad.length} float (look at them: node scripts/touch.mjs dump FILE; node scripts/touch.mjs look FILE OUT.jpg NAME):\n  ${bad.slice(0, 40).map((f) => `${f.pose ? `[${f.pose}] ` : ''}${f.names[0]} at ${f.at.join(', ')}: ${f.gap === null ? 'more than 150' : mm(f.gap)} mm from ${f.next || 'anything'}, seen from ${f.see.from}`).join('\n  ')}`);
});

// Two surfaces of different materials in one plane, one over the other: which of the two is drawn is up to rounding, and the edge looks torn and flickers (the paper in the ledges beside the bed, the back of the
// microwave's door: "glitches along this edge", owner, 812 and 813). At rest, behind everything that opens, and with every door, lid and drawer at its other end. To look for them: node scripts/touch.mjs fight FILE
test('no two surfaces fight for one place', { timeout: 120000 }, () => {
  assert.ok(D, 'the rig was not read'); const r = fights(D), bad = r.list.filter((g) => g.area >= 0.8); assert.ok(r.triangles > 4e6 && r.pairs > 40, `${r.triangles} triangles, ${r.pairs} pairs: too little looked at`);
  console.log(`   ${r.pairs} pairs in one plane, ${r.list.length} of them in sight, ${bad.length} of a size one sees`);
  assert.deepEqual(bad.map((g) => `${g.a} and ${g.b}: ${g.area.toFixed(1)} cm² at ${g.at.join(' ')}${g.pose ? ` [${g.pose}]` : ''}, ${g.from}`), []);
});

// A part turned inside out is not drawn: the covers of the vents under the wing were missing, and what was left read as slots cut into the fibreglass (owner, 819). To look for them: node scripts/touch.mjs turned FILE
test('no part is turned inside out', { timeout: 180000 }, () => {
  assert.ok(D, 'the rig was not read'); const r = turned(D); assert.ok(r.looked > 800, `${r.looked} pieces: too little looked at`); console.log(`   ${r.looked} open or turned pieces looked at, ${r.list.length} seen from the back only`);
  assert.deepEqual(r.list.map((g) => `${g.name}: ${g.area.toFixed(1)} cm² at ${g.at.join(' ')}${g.pose ? ` [${g.pose}]` : ''}, ${g.from}`), []);
});
