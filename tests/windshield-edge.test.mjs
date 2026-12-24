// The headliner's front edge, the pillar trims and the glass's black border follow one curve along the windshield. Each once had a line of its own; when the glass was made to bulge as in the photos, the
// headliner stayed 10 cm short of it and its edge ran in zigzags with a second band behind it (user, 2026-12-24). Plain sums in node, no browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import './node-hooks.mjs';
const { headRim, glassAt, pillarRim, RIM_V } = await import('../src/truck/body-cab.js'), { headEdge, headSide, SIDE } = await import('../src/truck/overhead.js');
const sub = (a, b) => a.map((v, k) => v - b[k]), len = (a) => Math.hypot(...a), N = 160;
/** sharpest turn of a line, degrees per centimetre */
const turn = (P) => { let m = 0; for (let i = 1; i < P.length - 1; i++) { const a = sub(P[i], P[i - 1]), b = sub(P[i + 1], P[i]), la = len(a), lb = len(b); m = Math.max(m, Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / la / lb)) * 180 / Math.PI / ((la + lb) * 50)); } return m; };

test('one calm curve along the windshield: no corner, no step', () => {
  const T = Array.from({ length: N + 1 }, (_, i) => i / N), rim = T.map((t) => glassAt(...headRim(t))), edge = T.map(headEdge), top = T.filter((t) => t < 0.8);
  assert.ok(turn(rim) < 14, `the curve on the glass turns by ${turn(rim).toFixed(1)}° per cm`); assert.ok(turn(edge) < 15, `the headliner's edge turns by ${turn(edge).toFixed(1)}° per cm`);
  assert.ok(turn(top.map(headEdge)) < 7, `between the corners it turns by ${turn(top.map(headEdge)).toFixed(1)}° per cm`);      // the soft S on either side of the middle
});
test('it stays close to the glass and meets the pillar trim', () => {
  for (let i = 0; i <= N; i++) { const t = i / N, e = headEdge(t); let d = 9; for (let k = -40; k <= 40; k++) { const [z, v] = headRim(t); d = Math.min(d, len(sub(e, glassAt(z, v + k * 0.001)))); } assert.ok(d > 0.003 && d < 0.016, `${(d * 1000).toFixed(1)} mm from the glass at t ${t.toFixed(2)}`); }
  const off = len(sub(headEdge(1), pillarRim(RIM_V))); assert.ok(off < 0.001, `headliner and pillar trim end ${(off * 1000).toFixed(1)} mm apart`);
});
test('the trim over the doors runs into the headliner without a jump', () => {
  let was = null; for (let d = -1.40; d <= SIDE; d += 0.002) { const q = headSide(d); assert.ok(q.n[1] < -0.8, `it faces sideways ${d.toFixed(3)} m along`); if (was) { const a = Math.acos(Math.min(1, q.n.reduce((s, v, k) => s + v * was.n[k], 0))) * 180 / Math.PI, l = len(sub(q.p, was.p)); assert.ok(l < 0.003 && a < 4, `jump ${d.toFixed(3)} m along: ${a.toFixed(1)}°, ${(l * 1000).toFixed(1)} mm`); } was = q; }
});
