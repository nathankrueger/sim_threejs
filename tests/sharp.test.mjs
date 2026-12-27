// The still picture in the screen's full resolution (core/sharp.js): put together from tiles it is the picture that would come out if everything were drawn at that resolution at once; the first movement
// takes it away in the same frame; the picture under it is never touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tiles } from '../src/core/sharp.js';
import { openRig } from './rig.mjs';

test('the tiles cover every pixel once, each keeps only its middle', () => {
  for (const [W, H, w, h] of [[1320, 2388, 660, 1194], [2880, 1612, 2160, 1209], [1170, 2100, 585, 1050], [2388, 1320, 1194, 660], [1280, 800, 922, 576], [3000, 1700, 2990, 1690], [1001, 777, 334, 259]]) {
    const T = tiles(W, H, w, h), n = new Uint8Array(W * H); assert.ok(T.length <= 16, `${W}: ${T.length} tiles`);
    for (const q of T) { assert.ok(q.x >= 0 && q.y >= 0 && q.x + w <= W && q.y + h <= H, 'inside the picture'); for (const [a, l, x, N, m] of [[q.l, q.w, q.x, W, w], [q.t, q.h, q.y, H, h]]) { assert.ok(a >= x && a + l <= x + m, 'inside its tile'); if (N > m * 1.12) { if (a > 0) assert.ok(a - x >= m * 0.05, `margin ${a - x} of ${m}`); if (a + l < N) assert.ok(x + m - a - l >= m * 0.05); } } for (let y = q.t; y < q.t + q.h; y++) for (let x = q.l; x < q.l + q.w; x++) n[y * W + x]++; }
    assert.ok(n.every((v) => v === 1), `${W} x ${H}`);
  }
});

for (const [device, query, screen, fine] of [['a computer', '&sharp', { width: 640, height: 420, dpr: 2 }, 2], ['a phone held upright, with the fisheye its wide view needs', '&sharp&q=mobile', { width: 300, height: 540, dpr: 3 }, 3]]) test('put together they are the picture at full resolution: ' + device, { timeout: 240000 }, async (t) => {
  const rig = await openRig(query, screen); t.after(() => rig.close());
  await rig.page.waitForFunction(() => window.__photoReady && window.__giReady, null, { timeout: 100000 }).catch(() => {});
  const r = await rig.page.evaluate(async (fine) => {
    const a = window.__app, S = a.sharp, frame = () => new Promise((q) => requestAnimationFrame(q)), out = []; if (!S) return null; const el = a.renderer.domElement;
    const read = (c) => { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const diff = (x, y) => { let s = 0, far = 0; for (let i = 0; i < x.length; i += 4) { const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])); s += d; if (d > 24) far++; } return { mean: +(s / (x.length / 4)).toFixed(2), far: +(far / (x.length / 4) * 100).toFixed(2) }; };
    const until = async (f, ms = 25000) => { const t0 = performance.now(); while (!f()) { if (performance.now() - t0 > ms) return false; await frame(); } return true; };
    for (const [name, e, q] of [['outside', [6.2, 1.7, 5.2], [1.2, 1.7, 0]], ['kitchen', [-1.1, 2.95, 0.05], [0.5, 2.6, 0.6]], ['wheel', [2.72, 1.86, -0.44], [3.4, 1.42, -0.42]], ['bed corner', [2.66, 2.80, 0.62], [3.05, 2.45, 0.98]]]) {
      if (name === 'outside') a.setMode?.('orbit'); a.orbit.enabled = false; a.mode = 'still'; a._applyFov(); a._updateWalk = () => {}; a.camera.position.set(...e); a.camera.lookAt(...q); a.camera.updateMatrixWorld(); await frame(); await frame(); await frame();
      const gone = !S.on(), ok = await until(() => S.done && S.on()); if (!ok) { out.push({ name, never: a.still.why, calm: a.still.calm }); continue; } const under0 = read(el), sharp = read(S.top), W = S.top.width, H = S.top.height;
      // the same at once: the whole chain at two pixels each way
      const pr = a._pr, max = a._prMax; S.hide(); a._fixedRes = true; a.still.hold = true; a._pr = a._prMax = fine; a.renderer.setPixelRatio(fine); a.composer.setPixelRatio(fine); for (let i = 0; i < 2; i++) { a.mainDepth = a.composer.readBuffer.depthTexture; if (a.gtao) a.gtao.depth = a.mainDepth; a.composer.render(0); } const full = read(el);
      a._pr = pr; a._prMax = max; a.renderer.setPixelRatio(max); a.composer.setPixelRatio(pr); a.still.hold = false; a.mainDepth = a.composer.readBuffer.depthTexture; if (a.gtao) a.gtao.depth = a.mainDepth; a.composer.render(0); const under1 = read(el);
      // the usual picture stretched to the same size: how far off is that?
      const o = document.createElement('canvas'); o.width = W; o.height = H; const g = o.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(el, 0, 0, W, H); const soft = g.getImageData(0, 0, W, H).data;
      // the step along the tiles' seams, in grey levels: close to things each quarter of the picture once had other corner shadows (owner, 774, 782)
      let seam = 0; if (S.tiles === 4) { const d = (i) => (sharp[i] + sharp[i + 1] + sharp[i + 2] - full[i] - full[i + 1] - full[i + 2]) / 3; for (const [N, M, at] of [[H, W, (a, b) => (a * W + b) * 4], [W, H, (a, b) => (b * W + a) * 4]]) for (let a = 0; a + 20 <= N; a += 20) { let l = 0; for (let j = 0; j < 20; j++) for (let k = 2; k < 12; k++) l += d(at(a + j, (M >> 1) + k)) - d(at(a + j, (M >> 1) - k)); seam = Math.max(seam, Math.abs(l) / 200); } }
      out.push({ name, gone, seam: +seam.toFixed(1), size: [W, H, el.width, el.height], tiles: S.tiles, sharp: diff(sharp, full), soft: diff(soft, full), under: diff(under0, under1) });
    }
    // movement takes it away in the same frame, and the camera is as it was
    await until(() => S.on()); const before = a.camera.projectionMatrix.toArray(); a.camera.position.x += 0.01; a.camera.updateMatrixWorld(); await frame(); await frame(); out.push({ name: 'moved', hidden: !S.on() && S.top.style.visibility === 'hidden', view: !!a.camera.view?.enabled, same: a.camera.projectionMatrix.toArray().every((v, i) => Math.abs(v - before[i]) < 1e-9) });
    out.push({ name: 'fisheye', on: a.fisheye.enabled }); return out;
  }, fine);
  assert.ok(r, 'installed'); for (const q of r) console.log('   ' + JSON.stringify(q)); const fish = r.pop(), moved = r.pop(); if (fine === 3) assert.ok(fish.on, 'the fisheye is part of this test');
  for (const q of r) { assert.ok(!q.never, `${q.name}: the sharp picture never came (${q.never})`); assert.ok(q.gone, `${q.name}: still there after the view changed`); assert.ok(q.seam <= 3, `${q.name}: a step of ${q.seam} grey levels where the tiles meet`); assert.ok(q.sharp.far < 1 && q.sharp.mean < q.soft.mean * 0.5, `${q.name}: ${JSON.stringify(q)}`); assert.ok(q.under.far < 0.2, `${q.name}: the picture under it changed`); }
  assert.deepEqual({ hidden: moved.hidden, view: moved.view, same: moved.same }, { hidden: true, view: false, same: true }); assert.deepEqual(rig.errors, []);
});

// A MacBook and an iPhone that got hot went from sharp to blocks three pixels wide and stayed there (752). The regulator's rules are in tests/governor.test.mjs; here: that it is carried out
test('a good device that was hot gets its pixels back while it rests, and the sharp picture stays where it is meanwhile', { timeout: 200000 }, async (t) => {
  const rig = await openRig('&sharp', { width: 480, height: 320, dpr: 2 }); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const a = window.__app, S = a.sharp, frame = () => new Promise((q) => requestAnimationFrame(q)), until = async (f, ms) => { const t0 = performance.now(); while (!f()) { if (performance.now() - t0 > ms) return false; await frame(); } return true; };
    a.setMode?.('orbit'); a._governInTests = true; await until(() => a._governor, 5000); const g = a._governor, full = a._prBase, out = {}; g.step = () => false; await until(() => S.on(), 40000);
    for (const able of [false, true]) { g.able = able; g.go(full * 0.8, false); a.still.again(); await until(() => !S.on(), 3000); out['low ' + able] = +(a._pr / full).toFixed(2); await until(() => S.on(), 40000); const shown = S.shown, el = a.renderer.domElement, w = el.width; let hidden = 0, t0 = performance.now(); while (performance.now() - t0 < 25000 && (a._pr < full - 0.01 || performance.now() - t0 < 12000)) { await frame(); if (!S.on()) hidden++; } await frame(); await frame(); for (let i = 0; i < 90; i++) { await frame(); if (!S.on()) hidden++; }
      out['after ' + able] = { pr: +(a._pr / full).toFixed(2), buffer: +(a.composer.readBuffer.width / el.width).toFixed(2), hidden, again: S.shown - shown, canvas: el.width === w }; }
    return out;
  });
  console.log('   ' + JSON.stringify(r)); assert.equal(r['after false'].pr, 0.8, 'a slow device keeps what it needs'); assert.deepEqual(r['after true'], { pr: 1, buffer: 1, hidden: 0, again: 0, canvas: true }); assert.deepEqual(rig.errors, []);
});
