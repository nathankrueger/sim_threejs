// The inside of the engine that Explode shows (src/truck/engine-internals*.js): it must move like the real one, cost nothing while Explode is shut, and
// leave no trace when it closes. The first tests are arithmetic on the numbers and shapes the page uses; the last one opens Explode in the browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';
import { E, CAMV, cylinders, slider, crownAt, faceAt, valveLift, lifterLift, peak, turns, valves, throwAt, toEngine, lobe, lobeAngle } from '../src/truck/engine-internals-motion.js';
import { Bin } from '../src/truck/engine-internals-kit.js';
import * as part from '../src/truck/engine-internals-moving.js';

const TAU = 2 * Math.PI, turn = Array.from({ length: 2880 }, (_, i) => i / 2880 * 2 * TAU), near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a}, should be ${b}`);

test('every piston travels twice the crank radius on a rod that keeps its length', () => {
  for (const c of cylinders) {
    let lo = 1e9, hi = -1e9;
    for (const a of turn) { const s = slider(c, a); lo = Math.min(lo, s.wrist); hi = Math.max(hi, s.wrist); near(Math.hypot(s.wrist - s.pu, s.pv), E.rod, 1e-9, `rod ${c.n}`); near(Math.hypot(s.pu, s.pv), E.r, 1e-9, `throw ${c.n}`); near(Math.tan(s.lean) * (s.wrist - s.pu), s.pv, 1e-9, `lean of rod ${c.n}`); }
    near(hi - lo, 2 * E.r, 1e-3, `stroke ${c.n}`); near(2 * E.r, E.stroke, 1e-9, 'stroke');
    near(slider(c, c.fires).wrist, hi, 1e-9, `cylinder ${c.n} fires at top dead centre`);
    assert.ok(crownAt(c, c.fires) <= E.deck + 0.3, 'a piston stands proud of the block');
  }
});

test('valves open in the firing order and never touch a piston', () => {
  for (const c of cylinders) {
    let gap = 1e9; for (const a of turn) for (const intake of [true, false]) gap = Math.min(gap, faceAt(c, intake, a) - crownAt(c, a));
    assert.ok(gap > 1, `cylinder ${c.n}: a valve comes within ${gap.toFixed(2)} mm of the piston`);
    for (const k of [-60, -30, 0, 30, 60]) for (const intake of [true, false]) assert.equal(valveLift(c, intake, c.fires + k * Math.PI / 180), 0, `cylinder ${c.n} fires with a valve open`);
    near(valveLift(c, true, peak(c, true)), E.lobeLift * E.ratio, 1e-9, 'intake lift'); near(valveLift(c, false, peak(c, false)), E.lobeLift * E.ratio, 1e-9, 'exhaust lift');
    assert.ok(peak(c, false) < c.fires + TAU && peak(c, true) > c.fires + TAU, 'exhaust first, then intake');
  }
  assert.deepEqual([...cylinders].sort((a, b) => peak(a, true) - peak(b, true)).map((c) => c.n), [1, 3, 7, 2, 6, 5, 4, 8], 'firing order');
  for (const w of valves) near((w.pivot - w.v) / (CAMV - w.pivot), E.ratio, 1e-9, 'rocker ratio');      // all four rockers of a cylinder lift alike
});

test('rods hold the journals of the crank, rollers touch their lobes', () => {
  const L = lobe(720);
  for (const c of cylinders) for (let i = 0; i < 48; i++) {
    const a = i / 48 * 2 * TAU, t = turns(a), s = slider(c, a), pin = t.crank - throwAt[c.t], [y, z] = toEngine(c.side, s.pu, s.pv); near(y, E.r * Math.cos(pin), 1e-9, `big end ${c.n}, height`); near(z, E.r * Math.sin(pin), 1e-9, `big end ${c.n}, side`);
    for (const intake of [true, false]) {
      const lift = lifterLift(c, intake, a), [ry, rz] = toEngine(c.side, CAMV + E.base + E.roller + lift, CAMV), q = lobeAngle(c, intake) + t.cam, d = Math.min(...L.map(([u, v]) => Math.hypot(u * Math.cos(q) - v * Math.sin(q) - (ry - E.camY), u * Math.sin(q) + v * Math.cos(q) - rz)));
      near(d, E.roller, 0.03, `cylinder ${c.n}: roller and lobe at ${a.toFixed(2)}`);
    }
  }
});

test('the camshaft turns at half speed and the teeth of the gears stand in each other\'s gaps', () => {
  const bins = () => ({ steel: new Bin(), mach: new Bin(), black: new Bin() }), P = E.gearR, tips = (f, r, x) => { const b = bins(); f(b); const out = []; for (let i = 0; i < b.mach.v; i++) { const [a, y, z] = [0, 1, 2].map((k) => b.mach.P[i * 3 + k] * 1000); if (Math.abs(a - x) < 0.01 && Math.abs(Math.hypot(y, z) - r) < 0.2) out.push(Math.atan2(z, y)); } assert.ok(out.length > 50, 'no teeth found'); return out; };
  const m = 2 * P / E.teeth.crank, T = { crank: tips(part.crank, P + 0.92 * m, 247), cam: tips(part.camshaft, 2 * P + 0.92 * m, 247), pump: tips(part.pumpGear, P + 0.92 * m, 247) };
  // where the teeth stand at the angle where two gears meet: 0 = the middle of a tooth, ± 0.5 = the middle of a gap
  const off = (tooth, spin, at, n) => { const s = tooth.map((a) => (a + spin - at) * n); return Math.atan2(s.reduce((q, v) => q + Math.sin(v), 0), s.reduce((q, v) => q + Math.cos(v), 0)) / TAU; };
  for (const a of [0, 0.13, 1.7, 3.9, 7.7, 12.1]) {
    const t = turns(a); near(t.cam, -t.crank / 2, 1e-12, 'cam speed'); near(E.teeth.cam, 2 * E.teeth.crank, 0, 'teeth');
    for (const [one, sOne, nOne, two, sTwo, nTwo, name] of [[T.crank, t.crank, 59, T.cam, t.cam, 118, 'crank and cam gear'], [T.cam, t.cam, 118, T.pump, t.pump, 59, 'cam and pump gear']]) {
      const q = off(one, sOne, 0, nOne) + off(two, sTwo, Math.PI, nTwo), miss = Math.abs(Math.abs(q - Math.round(q)) - 0.5); assert.ok(miss < 0.03, `${name} at ${a}: teeth meet ${miss.toFixed(2)} of a pitch off`); }
  }
});

test('hidden and free until Explode opens, turning while it is open, gone without a trace afterwards', { timeout: 100000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&only=truck');
  t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, g = app.root.getObjectByName('engineInternals'), X = app.explode, out = { drawn: {} }, wait = (n) => new Promise((q) => { const f = app._frames, w = () => (app._frames >= f + n ? q() : setTimeout(w, 10)); w(); });
    const plain = () => { let n = 0; app.root.traverse((o) => { if (o.isMesh && o.geometry?.attributes.exDir && !/^eng\./.test(o.name)) n++; }); return { visible: g.visible, at: g.position.toArray(), moved: n, cursor: app.orbit.zoomToCursor }; };
    const count = async (n) => { let c = 0; const M = [], F = new Set(); g.traverse((o) => { if (o.isMesh) { M.push(o); o.onBeforeRender = () => { c++; F.add(app._frames); }; } }); await wait(n); for (const o of M) o.onBeforeRender = () => {}; return c / Math.max(1, F.size); };
    out.before = { ...plain(), built: !!g.userData.built, vertices: 0, programs: app.renderer.info.programs.length, flat: 0 }; g.traverse((o) => { if (o.isMesh && !o.geometry.attributes.normal) out.before.flat++; out.before.vertices += o.geometry?.attributes.position?.count || 0; }); out.drawn.before = await count(4);
    await X.toggle(); X.set(1); await wait(3); out.built = g.userData.built; out.open = plain(); out.drawn.open = await count(4);
    // the drawn instances against the arithmetic, and nothing that is not a number
    const E = app.parts.truck.parts.engineInternals, M = await import('/src/truck/engine-internals-motion.js'), I = {}; let bad = 0; g.traverse((o) => { if (o.isMesh) { I[o.name] = o; for (const v of o.geometry.attributes.position.array) if (!Number.isFinite(v)) bad++; if (o.isInstancedMesh) for (const v of o.instanceMatrix.array) if (!Number.isFinite(v)) bad++; } }); out.bad = bad;
    const along = (o, i, side) => { const a = o.instanceMatrix.array; return (a[i * 16 + 13] + side * a[i * 16 + 14]) * Math.SQRT1_2 * 1000; }; out.err = 0; out.stroke = [];
    M.cylinders.forEach((c, i) => { const all = []; for (let k = 0; k < 360; k++) { const a = k / 360 * 4 * Math.PI; E.pose(a, 0); const p = along(I['eng.piston'], i, c.side), b = along(I['eng.rod'], i, c.side), s = M.slider(c, a); out.err = Math.max(out.err, Math.abs(p - s.wrist), Math.abs(b - s.pu)); all.push(p); } out.stroke.push(Math.max(...all) - Math.min(...all)); });
    const a0 = E.angle, t0 = app.time; await wait(20); out.rpm = ((E.angle - a0 + 4 * Math.PI) % (4 * Math.PI)) / (app.time - t0) * 60 / (2 * Math.PI);
    out.programs = app.renderer.info.programs.length; X.set(0.02); X.close(true); await new Promise((q) => { const w = () => (X.active ? setTimeout(w, 20) : q()); w(); }); await wait(3); out.after = plain(); out.drawn.after = await count(4); return out;
  });
  console.log(`# ${r.built.parts} parts, ${r.built.tris} triangles, ${r.drawn.open} draw calls, built in ${Math.round(r.built.busy)} ms`);
  assert.deepEqual(rig.errors, [], 'page errors');
  assert.ok(!r.before.visible && !r.before.built && r.before.vertices === 0, 'something is built before Explode opens'); assert.equal(r.drawn.before, 0, 'drawn while Explode is shut'); assert.equal(r.before.flat, 0, 'a stand-in without normals: the page would prepare flat-shaded programs nobody uses');
  assert.ok(r.open.visible && r.drawn.open >= 15 && r.drawn.open <= 32, `${r.drawn.open} draw calls`); assert.ok(r.built.tris < 400000, `${r.built.tris} triangles`); assert.equal(r.bad, 0, 'not a number');
  assert.ok(r.err < 0.01, `pistons or rods are drawn ${r.err} mm from where they belong`); for (const s of r.stroke) near(s, 108, 0.02, 'drawn stroke');
  assert.ok(r.rpm > 14 && r.rpm < 26, `turns at ${r.rpm} a minute`); assert.equal(r.programs, r.before.programs, 'a new shader program was needed: a pause when Explode opens');
  assert.deepEqual(r.after, { visible: false, at: r.before.at, moved: 0, cursor: r.before.cursor }, 'not back to normal'); assert.equal(r.drawn.after, 0, 'still drawn after closing');
});
