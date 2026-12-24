// The camper's outer skin is one moulding: smooth everywhere, no fold, no crease, no notch (its sharpest real edge, where the roof's step meets the rear wall's, turns by 43 degrees) (no browser; a second). The lower corners of the rear section
// once folded over themselves, because parts of the surface were pushed forward and the points beside them were not (user, 2026-12-24).
import test from 'node:test';
import assert from 'node:assert/strict';
import './node-hooks.mjs';

const { outerProfile } = await import('../src/camper/exterior/shell.js'), { buildBodyGeometry } = await import('../src/camper/exterior/contour.js');

test('the outer body has no folds or creases', () => {
  const { corners, radii, edges } = outerProfile(), g = buildBodyGeometry(corners, radii, edges).geometry, p = g.attributes.position.array, ix = g.index.array;
  const V = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), key = (v) => v.map((q) => Math.round(q / 2e-4)).join();
  const edgesOf = new Map(), bad = []; let faces = 0, worst = 0;
  for (let t = 0; t < ix.length; t += 3) {
    const P = [V(ix[t]), V(ix[t + 1]), V(ix[t + 2])], n = cross(sub(P[1], P[0]), sub(P[2], P[0])), l = len(n); if (l < 2e-4 * Math.max(len(sub(P[0], P[1])), len(sub(P[1], P[2])), len(sub(P[2], P[0])))) continue; faces++;      // slivers lower than 0.2 mm vanish when the points are welded
    for (let e = 0; e < 3; e++) { const a = P[e], b = P[(e + 1) % 3], ka = key(a), kb = key(b); if (ka === kb || len(sub(a, b)) < 1e-3) continue; const k = ka < kb ? ka + '|' + kb : kb + '|' + ka; (edgesOf.get(k) || edgesOf.set(k, []).get(k)).push([n.map((q) => q / l), a]); }
  }
  for (const F of edgesOf.values()) for (let i = 1; i < F.length; i++) { const [m, a] = F[0], [n] = F[i], turn = Math.acos(Math.min(1, Math.max(-1, m[0] * n[0] + m[1] * n[1] + m[2] * n[2]))) * 180 / Math.PI; worst = Math.max(worst, turn); if (turn > 45) bad.push(`${turn.toFixed(0)}° at x ${a[0].toFixed(3)}, y ${a[1].toFixed(3)}, z ${a[2].toFixed(3)}`); }
  console.log(`   ${faces} faces, sharpest turn between two neighbours ${worst.toFixed(0)}°`); assert.ok(faces > 30000);
  assert.equal(bad.length, 0, `${bad.length} creases, for example:\n  ${bad.slice(0, 12).join('\n  ')}`);
});
