// The headliner's front edge, the pillar trims and the glass's black border follow one curve along the windshield. Each once had a line of its own; when the glass was made to bulge as in the photos, the
// headliner stayed 10 cm short of it and its edge ran in zigzags with a second band behind it (user, 2026-12-24). Plain sums in node, no browser.
// The mirror's foot stood out of the glass (user, 645) for the same reason, and because 6 mm along x are only 3 through a pane that lies so flat: the cab is built here without a page, and every point of it has
// to lie behind the pane's inner face.
import test from 'node:test';
import assert from 'node:assert/strict';
import './fake-page.mjs';
import * as THREE from 'three';
const { buildCab, behindPane, headRim, glassAt, pillarRim, PANE, RIM_V } = await import('../src/truck/body-cab.js'), { headEdge, headSide, SIDE } = await import('../src/truck/overhead.js'), { buildInterior } = await import('../src/truck/interior.js');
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

const body = new THREE.Group(), inside = new THREE.Group(), cab = buildCab(body); await buildInterior({ devices: { truck: null }, quality: 'high' }, inside, { cab });
/** every mesh with points near the pane: name -> least and greatest depth behind its outer face, metres */
function depths(root) {
  const R = {}, p = new THREE.Vector3(), q = [0, 1, 2].map(() => new THREE.Vector3()); root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || !o.geometry?.attributes?.position) return; const P = o.geometry.attributes.position, I = o.geometry.index?.array, n = I ? I.length : P.count, names = []; for (let a = o; a && names.length < 3; a = a.parent) if (a.name) names.push(a.name); const k = names.join(' < ') || o.material?.name || '?';
    const look = () => { if (p.x < 3.2 || p.y < 1.5) return; const { d, u, v } = behindPane(p.toArray()); if (v < -0.005 || v > 0.90 || u < 0.003 || u > 0.997) return; const r = (R[k] ||= { min: 9, max: -9 }); if (d < r.min) { r.min = d; r.at = p.toArray().map((x) => x.toFixed(3)).join(', '); } if (d > r.max) r.max = d; };
    for (let i = 0; i + 2 < n; i += 3) { q.forEach((a, j) => { a.fromBufferAttribute(P, I ? I[i + j] : i + j).applyMatrix4(o.matrixWorld); p.copy(a); look(); }); if (Math.max(q[0].x, q[1].x, q[2].x) > 3.2) { p.copy(q[0]).add(q[1]).add(q[2]).divideScalar(3); look(); } } });
  return R;
}
const mm = (x) => (x * 1000).toFixed(1), find = (R, name) => Object.entries(R).filter(([k]) => k.split(' < ').includes(name)).map(([, r]) => r)[0];
test('nothing of the cab comes through the pane: everything lies behind its inner face, only the mirror\'s plate touches it', () => {
  const R = depths(inside), printed = /^glassDots/, out = Object.entries(R).filter(([k, r]) => r.min < (printed.test(k) ? 0.004 : PANE - 5e-5)); assert.ok(Object.keys(R).length > 12, 'too few parts found near the pane');
  assert.deepEqual(out.map(([k, r]) => `${k}: ${mm(r.min)} mm behind the outer face at ${r.at}`), []); for (const n of ['sensorCover', 'headliner', 'mirrorBlock', 'mirrorStem', 'mirrorCable', 'dashFarDeck']) assert.ok(find(R, n), `${n} not found: does the check still look at it?`);
  const plate = find(R, 'mirrorPlate'); assert.ok(plate.min < PANE + 0.0006, `the mirror's plate hangs ${mm(plate.min - PANE)} mm behind the pane instead of sticking to it`);
});
test('black border, Ford oval and camera window are printed on the inside of the pane, and the oval is whole', () => {
  const R = depths(body); for (const n of ['glassFrit', 'glassFordOval', 'glassCameraWindow']) { const r = find(R, n); assert.ok(r && r.min > 0.0038 && r.min < PANE, `${n}: ${r && mm(r.min)} mm deep`); } assert.ok(find(R, 'glassFordOval').max < 0.0047 && find(R, 'glassFordOval').max < find(R, 'glassFrit').min, 'the oval has to lie on the black, not in it');
  let mark; body.traverse((o) => { if (o.name === 'glassFordOval') mark = o; }); const c = mark.material.map.image, [W, H] = [c.width / 2, c.height / 2], ring = c.ink.slice(0, 24), script = c.ink.slice(24), rx = Math.max(...ring.map(([x]) => x)) - W - ring[0][2], ry = Math.max(...ring.map(([, y]) => y)) - H - ring[0][2];
  assert.ok(ring.every(([x, y, k]) => x - k > 1 && y - k > 1 && x + k < 2 * W - 1 && y + k < 2 * H - 1), 'the ring runs off its picture'); assert.ok(script.length > 60, 'no lettering');
  for (const [x, y, k] of script) { const r = Math.hypot((x - W) / (rx - k), (y - H) / (ry - k)); assert.ok(r < 1, `the lettering touches the ring at ${x.toFixed(0)}, ${y.toFixed(0)}`); }
});
