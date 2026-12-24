// Borders between the parts of the door panels are clean: no part comes through its neighbour at a flat angle (it shows as a row of small triangles and teeth), nothing can be
// looked through, no surface is bent more sharply than its triangles can follow, and the tan panel runs down to the door's seal ("some weird glitches on the doors",
// "this should be tan"; user, 2026-12-24). Runs in plain node, no browser. DOORS=all prints every number; DOORS_SRC=folder looks at another version of the source.
import test from 'node:test';
import assert from 'node:assert/strict';
import './node-hooks.mjs';
import { study } from './doorseams.mjs';
import * as THREE from 'three';

const src = process.env.DOORS_SRC || new URL('../src', import.meta.url).pathname, code = await import(src + '/truck/doorpanel.js'), { D } = await import(src + '/truck/dims.js');
// where a flat crossing is meant, or hidden among parts of one colour, and how many millimetres of it
const MEANT = { 'gripBridge x gripBridge': 45, 'windowSwitch x windowSwitchLip': 36, 'doorWoodPanel x glassWipe': 20, 'mirrorPlate x switchPlate': 14, 'clusterButton x clusterButton': 12, 'doorUpperTrim x gripBridge': 16 };
const BENT = { speakerStrip: 330, speakerGrille: 110, doorUpperTrim: 120 };                  // the first two are cut to sharp corners where they meet; the last one's ends are rounded over
const list = (o, max, unit, key) => Object.entries(o).filter(([k, v]) => v > max(k)).map(([k, v]) => `${key}: ${k} ${v.toFixed(0)} ${unit}`);

for (const key of ['fr', 'fl', 'rr']) test(`door ${key}: clean seams`, { timeout: 90000 }, () => {        // the rear left door is the right one's mirror image
  const r = study(code, D, key), sum = (o) => Object.values(o).reduce((a, b) => a + b, 0); console.log(`   ${key}: ${r.triangles} triangles, flat crossings ${sum(r.flat).toFixed(0)} mm, looked through ${sum(r.open).toFixed(0)} mm2, paint inside the panel ${r.paint.toFixed(0)} mm2, bare paint in the lower front quarter ${(r.bare / 100).toFixed(0)} cm2`);
  if (process.env.DOORS) { for (const k of ['flat', 'open', 'bent', 'chips']) console.log('   ' + k, Object.entries(r[k]).sort((a, b) => b[1] - a[1]).map(([n, v]) => `${n} ${v.toFixed(0)}`).join(', ')); console.log(Object.entries(r.where).map(([k, p]) => `      ${k}: ${p.filter((_, i) => i % Math.ceil(p.length / 4) === 0).join(' | ')}`).join('\n')); }
  const panel = Object.fromEntries(Object.entries(r.bent).filter(([k]) => /^doorPanel|Tub$|^doorUpper|^doorWood|^sail|^speaker/.test(k))), chips = Object.fromEntries(Object.entries(r.chips).filter(([k]) => /^doorPanel|Tub$/.test(k)));
  assert.deepEqual([...list(r.flat, (k) => MEANT[k] ?? 8, 'mm', 'flat crossing'), ...list(r.open, () => 12, 'mm2', 'looked through'), ...list(panel, (k) => BENT[k] ?? 60, 'mm2', 'bent too sharply'), ...list(chips, () => 0, 'chips', 'sticks out'), ...(r.paint > 8 ? [`paint seen inside the panel: ${r.paint.toFixed(0)} mm2`] : [])], []);
  assert.ok(r.bare < 20000, `the lower front corner shows ${(r.bare / 100).toFixed(0)} cm2 of bare paint`);
});

test('a moulded skin keeps its outline: every edge has two sides but for the ends of its walls', async () => {
  const { mould, arcs } = await import(src + '/truck/mould.js'), O = arcs([[0, 0], [0.4, 0.02], [0.3, 0.2], [0.05, 0.25]], [0.01, 0.002, 0.05, 0.02]), hole = arcs([[0.1, 0.06], [0.2, 0.06], [0.18, 0.13]], 0.01), g = mould(O, [hole], (x, y) => 0.05 + 0.02 * Math.sin(x * 12) * Math.cos(y * 14), { roll: 0.004, holeSkirt: 0.02 }), I = g.index.array, p = g.attributes.position, E = new Map();
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + ((k + 1) % 3)], q = Math.min(a, b) * 1e6 + Math.max(a, b); E.set(q, (E.get(q) || 0) + 1); }
  const next = new Map(); for (const [q, n] of E) { assert.ok(n < 3, 'an edge with three sides'); if (n === 1) for (const [a, b] of [[Math.floor(q / 1e6), q % 1e6], [q % 1e6, Math.floor(q / 1e6)]]) (next.get(a) || next.set(a, []).get(a)).push(b); }
  let rings = 0; const seen = new Set(); for (const s of next.keys()) { assert.equal(next.get(s).length, 2, 'an open edge that ends'); if (seen.has(s)) continue; rings++; const w = [s]; while (w.length) { const v = w.pop(); if (seen.has(v)) continue; seen.add(v); w.push(...next.get(v)); } } assert.equal(rings, 2, 'one open ring at the foot of each wall');
  g.computeBoundingBox(); assert.ok(g.boundingBox.min.x > -1e-6 && g.boundingBox.max.x < 0.4 && g.boundingBox.max.y < 0.25, 'nothing outside the outline'); assert.ok(p.count < 4000, `${p.count} corners`); assert.ok(g instanceof THREE.BufferGeometry);
});
