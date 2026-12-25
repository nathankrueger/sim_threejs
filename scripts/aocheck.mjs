// Are the corner shadows right, and what do they cost? For changes to core/ao.js.
//   node scripts/aocheck.mjs DIR [DIR…] [--views=kitchen,cab]        DIR: finished builds, for instance the one before a change and the one after it
// The search looks along a few directions, others from pixel to pixel, so it has a grain, which the smoothing has to take out. Asked 64 times, each time turned a little further, it has
// none. Printed per build and view, in steps of 255 on a white wall: the grain (how far one picture is from the mean of its own 64, root of the mean square), the worst hundredth of all
// pixels, how far the build's mean is from the first build's (another look: sharper, softer, wrong), and the chip's time.
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
const VIEWS = { kitchen: '-1.2,2.35,0.05@0.4,2.0,0.6', cab: '2.2,1.75,-0.4@4,1.5,-0.3', bed: '1.75,2.95,0.1@-1,2.35,0.3', exterior: '6.5,1.7,6@1.5,1.6,0', close: '-0.35,2.75,0.3@-0.05,2.3,0.7' }, dirs = process.argv.slice(2).filter((a) => !a.startsWith('--')), want = (process.argv.find((a) => a.startsWith('--views='))?.slice(8) || 'kitchen,cab,bed,exterior,close').split(',');
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-frame-rate-limit', '--disable-gpu-vsync'] }), truth = {};
for (const dir of dirs) {
  const port = 20000 + Math.floor(Math.random() * 20000), server = spawn('python3', [new URL('serve.py', import.meta.url).pathname, String(port), path.resolve(dir), '--bind', '127.0.0.1'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 700));
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 806 } }); p.on('pageerror', (e) => console.log('error on the page:', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300))); await p.goto(`http://127.0.0.1:${port}/?nohud&q=high`); await p.waitForFunction(() => window.__ready && window.__photoReady && window.__giReady && window.__app.batch.sorted && window.__app.loadNotes?.cost, null, { timeout: 400000 });
    for (const v of want) {
      const r = await p.evaluate(async ({ cam, truth }) => {
        const a = window.__app, R = a.renderer, gl = R.getContext(), T = gl.getExtension('EXT_disjoint_timer_query_webgl2'), G = a.gtao, [e, t] = cam.split('@').map((q) => q.split(',').map(Number)), raf = () => new Promise((k) => requestAnimationFrame(k)); a._governRes = () => {}; if (a.still) a.still.on = false; R.setPixelRatio(1.5); a.composer.setPixelRatio(1.5); a.setTimeOfDay(0.5); a.setMode('orbit', { pos: e, target: t }); a.orbit.update(); const end = performance.now() + 2500; while (performance.now() < end) await raf();
        // the chip's time of the whole step
        const own = G.render, Q = []; G.render = function (...z) { const id = gl.createQuery(); gl.beginQuery(T.TIME_ELAPSED_EXT, id); own.apply(this, z); gl.endQuery(T.TIME_ELAPSED_EXT); Q.push(id); }; for (let i = 0; i < 24; i++) await raf(); delete G.render; const L = []; for (const id of Q) { for (let k = 0; k < 100 && !gl.getQueryParameter(id, gl.QUERY_RESULT_AVAILABLE); k++) await raf(); L.push(gl.getQueryParameter(id, gl.QUERY_RESULT) / 1e6); } L.sort((x, y) => x - y);
        const read = (rt) => { const w = rt.width, h = rt.height, one = rt.texture.format === 1028, n = one ? 1 : 4, u = new Uint16Array(w * h * n), was = R.getRenderTarget(); R.readRenderTargetPixels(rt, 0, 0, w, h, u); const o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) { const x = u[i * n], q = x >> 10 & 31; o[i] = q === 31 ? NaN : q ? 2 ** (q - 15) * (1 + (x & 1023) / 1024) : (x & 1023) / 1024 * 2 ** -14; } R.setRenderTarget(was); return o; };
        const once = read(G.pdRenderTarget); let mean = null; { // 64 searches, each turned a little further
          const N = G.gtaoMaterial.uniforms.tNoise.value, data = N.image.data, keep = data.slice(); mean = new Float64Array(once.length); const turns = 64;
          for (let k = 0; k < turns; k++) { const x = (k + 0.5) / turns * 2 * Math.PI / 6; for (let i = 0; i < data.length; i += 4) { const c = keep[i] / 127.5 - 1, d = keep[i + 1] / 127.5 - 1, y = Math.atan2(d, c) + x; data[i] = Math.round((Math.cos(y) * 0.5 + 0.5) * 255); data[i + 1] = Math.round((Math.sin(y) * 0.5 + 0.5) * 255); } N.needsUpdate = true; await raf(); await raf(); const o = read(G.pdRenderTarget); for (let i = 0; i < o.length; i++) mean[i] += o[i] / turns; } data.set(keep); N.needsUpdate = true; await raf(); await raf(); window.__truth ||= {}; }
        const first = !truth ? mean : Float64Array.from(atob(truth).split('').reduce((o, c, i, s) => { if (!(i % 2)) o.push((c.charCodeAt(0) | s[i + 1].charCodeAt(0) << 8) / 65535); return o; }, [])); let sq = 0, m = 0, bad = 0, sb = 0; const ref = mean; for (let i = 0; i < once.length; i++) { const d = (mean[i] - first[i]) * 0.85 * 255; if (d === d) sb += d * d; } const off = new Float32Array(once.length); for (let i = 0; i < once.length; i++) { if (once[i] !== once[i]) { bad++; continue; } const d = (once[i] - ref[i]) * 0.85 * 255; sq += d * d; m += d; off[i] = Math.abs(d); } off.sort();
        let text = null; if (!truth) { const u = new Uint8Array(mean.length * 2); for (let i = 0; i < mean.length; i++) { const x = Math.round(Math.min(1, Math.max(0, mean[i])) * 65535); u[i * 2] = x & 255; u[i * 2 + 1] = x >> 8; } text = ''; for (let i = 0; i < u.length; i += 32768) text += String.fromCharCode(...u.subarray(i, i + 32768)); text = btoa(text); }
        return { ms: +L[L.length >> 1].toFixed(2), other: +Math.sqrt(sb / once.length).toFixed(2), rms: +Math.sqrt(sq / once.length).toFixed(2), mean: +(m / once.length).toFixed(2), worst: +off[Math.floor(off.length * 0.99)].toFixed(1), invalid: bad, text };
      }, { cam: VIEWS[v], truth: truth[v] || null });
      truth[v] ||= r.text; delete r.text; console.log(`${path.basename(dir).padEnd(18)} ${v.padEnd(9)} chip ${String(r.ms).padStart(5)} ms · grain ${r.rms} (worst hundredth ${r.worst}) · its mean differs from the first build's by ${r.other} · invalid ${r.invalid}`);
    }
    await p.close();
  } finally { server.kill(); }
}
await b.close();
