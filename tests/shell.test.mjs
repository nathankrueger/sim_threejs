// The camper's outer skin is one moulding: smooth everywhere, no fold, no crease, no notch, and closed: no open seam between two pieces of it (no browser; a second).
// The lower corners of the rear section once folded over themselves, because parts of the surface were pushed forward and the points beside them were not (user, 2026-12-24).
// The upper corners had a crease from the roof down to the side wall (user, the same day), and the side panels only lay against the rounded edges round them: an open seam all the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import './node-hooks.mjs';

const { bodyGeometry } = await import('../src/camper/exterior/shell.js');
// Edges the real one has, and the photos that show them. Anything else that turns by more than LIMIT degrees from one face to the next is a fault
const LIMIT = 20, REAL = [
  { what: 'the roof\'s step between its raised middle and the shoulders, up to its end over the rear wall', photos: '5614, 6251, 5813', limit: 45, at: ([, y, z]) => y > 3.20 && Math.abs(z) > 0.60 && Math.abs(z) < 0.70 },
  { what: 'the soft step in the rear wall, whose outer zones stand 1.8 cm proud', photos: '5813, 5911, 3057', limit: 25, at: ([x, , z]) => x < -2.05 && Math.abs(z) > 0.575 && Math.abs(z) < 0.70 },
  { what: 'the soft ledge of the upper mould above the front seam: at the nose it turns by 70 degrees and back within 2.5 cm; more rows of corners across it are narrower than a pixel from 3 m on and showed as dots', photos: '1370, 5546, 8489, 8450, 9458', limit: 32, at: ([x, y]) => x > 0.45 && y > 2.505 && y < 2.55 },
];

const { geometry } = bodyGeometry(), p = geometry.attributes.position.array, n = geometry.attributes.normal.array, ix = geometry.index.array;
const V = (i, a = p) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a);
const turn = (a, b) => Math.acos(Math.min(1, Math.max(-1, dot(a, b)))) * 180 / Math.PI, place = (a) => `x ${a[0].toFixed(3)}, y ${a[1].toFixed(3)}, z ${a[2].toFixed(3)}`, few = (L) => `${L.length}, for example:\n  ${L.slice(0, 12).join('\n  ')}`;
const allowed = (a) => Math.max(LIMIT, ...REAL.filter((r) => r.at(a)).map((r) => r.limit));
/** every edge with the faces on both sides of it: [direction of the face, its height over its longest side, first corner, second] */
const edges = new Map(); for (let t = 0; t < ix.length; t += 3) {
  const I = [ix[t], ix[t + 1], ix[t + 2]], P = I.map((i) => V(i)), c = cross(sub(P[1], P[0]), sub(P[2], P[0])), l = len(c), h = l / Math.max(...[0, 1, 2].map((e) => len(sub(P[e], P[(e + 1) % 3])))), dir = l > 1e-12 ? c.map((q) => q / l) : null;
  for (let e = 0; e < 3; e++) { const a = I[e], b = I[(e + 1) % 3], k = a < b ? a * 1e6 + b : b * 1e6 + a; (edges.get(k) || edges.set(k, []).get(k)).push([dir, h, a, b]); }
}

test('the outer skin is closed: every edge belongs to two faces that run the same way', () => {
  const bad = []; let seam = 0; for (const F of edges.values()) { const [, , a, b] = F[0]; if (F.length === 2 && F[1][2] === b) continue; seam += len(sub(V(a), V(b))); bad.push(`${F.length} faces at ${place(V(a))}`); }
  console.log(`   ${ix.length / 3} faces, ${edges.size} edges, ${bad.length} open (${seam.toFixed(2)} m)`); assert.equal(bad.length, 0, few(bad));
});

test('the outer skin has no folds or creases', () => {
  const bad = []; let worst = 0, real = 0;
  for (const F of edges.values()) { if (F.length < 2) continue; const [[m, h, a, b], [o, g]] = F, A = V(a), B = V(b); if (!m || !o || Math.min(h, g) < 1e-3 || len(sub(A, B)) < 1e-3) continue;      // slivers lower than a millimetre lie askew by the tenth of a millimetre a curve is cut short; the light on them is the last test's matter
    const d = turn(m, o), lim = Math.min(allowed(A), allowed(B)); if (lim > LIMIT) real = Math.max(real, d); else worst = Math.max(worst, d); if (d > lim) bad.push(`${d.toFixed(0)}° at ${place(A)}`); }
  console.log(`   sharpest turn between two neighbours ${worst.toFixed(0)}°, on the roof's step ${real.toFixed(0)}°`); assert.equal(bad.length, 0, few(bad));
});

test('the light runs evenly over it: directions of neighbouring corners do not jump', () => {
  const bad = []; let worst = 0;
  for (const [[, , a, b]] of edges.values()) { const A = V(a), B = V(b), d = turn(V(a, n), V(b, n)); if (!(Math.abs(len(V(a, n)) - 1) < 1e-3)) bad.push(`no direction at ${place(A)}`); if (len(sub(A, B)) < 1e-3) continue; const lim = Math.min(allowed(A), allowed(B)); if (lim === LIMIT) worst = Math.max(worst, d); if (d > lim) bad.push(`${d.toFixed(0)}° at ${place(A)}`); }
  console.log(`   largest jump ${worst.toFixed(0)}°`); assert.equal(bad.length, 0, few(bad));
});
