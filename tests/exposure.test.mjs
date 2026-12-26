// Walking in from outside must not go through a black picture: the exposure has to open up as the dark
// doorway fills the view, not at an invisible line inside the door. Ordinary outdoor views keep their exposure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { openRig } from './rig.mjs';

/** mean brightness (0-255) and share of near-black pixels of a PNG screenshot */
function picture(png) {
  let o = 8, w = 0, h = 0; const id = [];
  while (o < png.length) { const n = png.readUInt32BE(o), t = png.toString('ascii', o + 4, o + 8); if (t === 'IHDR') { w = png.readUInt32BE(o + 8); h = png.readUInt32BE(o + 12); } if (t === 'IDAT') id.push(png.subarray(o + 8, o + 8 + n)); o += n + 12; }
  const raw = inflateSync(Buffer.concat(id)), bpp = (raw.length / h - 1) / w, st = w * bpp; let cur = Buffer.alloc(st), prev = Buffer.alloc(st), s = 0, dark = 0;
  for (let y = 0, q = 0; y < h; y++) {
    const f = raw[q++];
    for (let x = 0; x < st; x++, q++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0; let v = raw[q];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[x] = v & 255;
    }
    for (let x = 0; x < st; x += bpp) { const l = (cur[x] * 2 + cur[x + 1] * 5 + cur[x + 2]) / 8; s += l; if (l < 20) dark++; }
    [cur, prev] = [prev, cur];
  }
  return { mean: s / (w * h), dark: dark / (w * h) };
}

test('exposure: no dark step at the camper door, outdoor views unchanged', { timeout: 110000 }, async () => {
  const rig = await openRig('&q=high&nomirror', { width: 480, height: 300 }), p = rig.page;
  try {
    await p.waitForFunction(() => window.__photoReady && window.__giReady, null, { timeout: 60000 });
    const exp = () => p.evaluate(() => window.__app.renderer.toneMappingExposure);
    // 1.3 seconds, and as many pictures as a computer draws in them: with thirty other browsers beside it only a third were drawn, and the eye was still on its way
    const look = async () => { const f = await p.evaluate(() => window.__app._frames); await p.waitForTimeout(1300); await p.waitForFunction((n) => window.__app._frames >= n, f + 78, { timeout: 15000 }); };
    for (const t of [0.5, 0.96]) for (const v of ['exterior', 'rear']) {
      const base = await p.evaluate(([t, v]) => { const a = window.__app; a.setTimeOfDay(t); a.setView(v); return a.photoEnv?.active ? 0.74 : null; }, [t, v]);
      await look();
      if (base) assert.ok(Math.abs(await exp() - base) < 0.12, `${v} at ${t}: exposure ${await exp()} should stay at ${base}`);
      else { // night: the picture itself stays dark, and the exposure stays at the night setting instead of opening up as for a doorway
        const want = await p.evaluate(async () => (await import('/src/core/eveningsky.js')).eveningExposure(window.__app.sunElevation * 180 / Math.PI)), { mean } = picture(await p.screenshot());
        assert.ok(mean < 15, `${v} at night must stay night (mean brightness ${mean.toFixed(0)} of 255)`);
        assert.ok(Math.abs(await exp() / want - 1) < 0.16, `${v} at night: exposure ${await exp()} should stay at ${want}`);
      }
    }
    await p.evaluate(async () => { const a = window.__app, { activate } = await import('/src/core/interact.js'), wait = (ms) => new Promise((k) => setTimeout(k, ms)); a.setTimeOfDay(0.5); activate('door.entry'); await wait(1100); });
    const seen = [];
    for (const x of [-3.0, -2.6, -2.35, -2.2, -2.05, -1.9, -1.4]) {      // up the steps, over the threshold, into the aisle
      await p.evaluate((x) => { const y = x < -2.2 ? 2.35 : 2.92; window.__app.setMode('seat', { pos: [x, y, 0.06], target: [x + 2, y - 0.25, 0.05] }); }, x);
      await look(); seen.push({ x, ...picture(await p.screenshot()) });
    }
    const say = seen.map((s) => `${s.x}: ${s.mean.toFixed(0)}${s.dark > 0.3 ? ` (${(s.dark * 100).toFixed(0)}% black)` : ''}`).join(', ');
    console.log('   on the way in: ' + say + ' | pictures drawn: ' + await p.evaluate(() => window.__app._frames));
    for (const s of seen) assert.ok(s.mean > 60 && s.mean < 175 && s.dark < (s.x < -2.9 ? 0.45 : 0.35),   // from the first step the open door's own black frame and panels fill a third of the view
      `too dark or too bright on the way in: ${say}`);
    for (let i = 1; i < seen.length; i++) assert.ok(Math.max(seen[i].mean, seen[i - 1].mean) / Math.min(seen[i].mean, seen[i - 1].mean) < 1.5, `brightness jumps on the way in: ${say}`);
    assert.deepEqual(rig.errors, []);
  } finally { await rig.close(); }
});
