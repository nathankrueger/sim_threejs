// Where does the time of a picture go? Processor and graphics chip, step by step, at the picture size of the owner's MacBook (1440 × 806, 1.5 pixels each way).
//   node scripts/frameprofile.mjs [DIR] [--views=exterior,kitchen,bed,cab] [--rounds=5] [--w=1440 --h=806 --ratio=1.5] [--json=FILE]      DIR: a finished build (default dist/)
// The chip's own clock is read (EXT_disjoint_timer_query), so waiting does not count. To split the scene itself, things are left out in turns (all, without, all, without …), so that
// a computer that gets slower meanwhile hurts all alike:
//   corners    the same picture 8 × 5 pixels small: what is left is the price of the shapes, not of the pixels
//   mirrors    without the pictures that mirrors draw first · sky and ground, truck, camper outside, camper inside: the scene without that group
//   panes      without anything see-through
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

process.chdir(new URL('..', import.meta.url).pathname);
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; })), dir = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || 'dist');
const VIEWS = { exterior: '6.5,1.7,6@1.5,1.6,0', stern: '-6,1.7,-3@-2,1.8,0', nose: '9,1.8,-3@4,1.4,0', kitchen: '-1.2,2.35,0.05@0.4,2.0,0.6', aisle: '-1.9,2.55,0@1.5,2.2,0', bed: '1.75,2.95,0.1@-1,2.35,0.3', cab: '2.2,1.75,-0.4@4,1.5,-0.3' };
const views = String(opt.views || 'exterior,kitchen,bed,cab').split(','), port = 20000 + Math.floor(Math.random() * 20000), server = spawn('python3', ['scripts/serve.py', String(port), dir, '--bind', '127.0.0.1'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 600));
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-frame-rate-limit', '--disable-gpu-vsync'] }), all = {};
try {
  const p = await b.newPage({ viewport: { width: +(opt.w || 1440), height: +(opt.h || 806) } }); await p.goto(`http://127.0.0.1:${port}/?nohud&q=high`); await p.waitForFunction(() => window.__ready && window.__photoReady && window.__giReady && (window.__app.batch?.sorted ?? true) && window.__app.loadNotes?.cost, null, { timeout: 400000 });
  for (const v of views) {
    const r = await p.evaluate(async ({ cam, ratio, rounds }) => {
      const a = window.__app, R = a.renderer, gl = R.getContext(), T = gl.getExtension('EXT_disjoint_timer_query_webgl2'), [e, t] = cam.split('@').map((q) => q.split(',').map(Number)), raf = () => new Promise((k) => requestAnimationFrame(k)), P = a.composer.passes, NAMES = { 0: 'scene', 1: 'corner shadows', 2: 'outline', 3: 'glow', 4: 'fisheye', 5: 'exposure meter' }, name = (i) => (i === P.length - 1 ? 'film curve, to the screen' : NAMES[i]);
      a._governRes = () => {}; if (a.still) a.still.on = false; const size = (x) => { R.setPixelRatio(ratio); a.composer.setPixelRatio(x); }; size(ratio); a.setTimeOfDay(0.5); a.setMode('orbit', { pos: e, target: t }); a.orbit.update(); { const end = performance.now() + 2500; while (performance.now() < end) await raf(); }
      const mid = (l) => (l.length ? l.sort((x, y) => x - y)[l.length >> 1] : 0), own = P.map((q) => q.render), step = a.step || null;
      /** n pictures: the chip's and the processor's time of each step */
      const run = async (n = 10) => { const Q = [], cpu = P.map(() => []), gpu = P.map(() => []); let whole = [];
        P.forEach((q, i) => { q.render = function (...z) { const id = gl.createQuery(); gl.beginQuery(T.TIME_ELAPSED_EXT, id); const s = performance.now(); own[i].apply(this, z); cpu[i].push(performance.now() - s); gl.endQuery(T.TIME_ELAPSED_EXT); Q.push([i, id]); }; });
        for (let i = 0; i < 3; i++) await raf(); Q.length = 0; cpu.forEach((l) => (l.length = 0)); let t0 = performance.now(); for (let i = 0; i < n; i++) { await raf(); const s = performance.now(); whole.push(s - t0); t0 = s; } P.forEach((q, i) => { q.render = own[i]; });
        for (const [i, id] of Q) { for (let k = 0; k < 200 && !gl.getQueryParameter(id, gl.QUERY_RESULT_AVAILABLE); k++) await raf(); gpu[i].push(gl.getQueryParameter(id, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(id); } return { cpu: cpu.map(mid), gpu: gpu.map(mid), whole: mid(whole) }; };
      const hide = (L) => { const was = L.map((o) => o.visible); L.forEach((o) => { o.visible = false; }); return () => L.forEach((o, i) => { o.visible = was[i]; }); }, find = (n) => [a.root.getObjectByName(n) || a.scene.getObjectByName(n)].filter(Boolean), clear = []; a.scene.traverse((o) => { const m = [].concat(o.material || [])[0]; if (m?.transparent) clear.push(o); });
      const world = a.scene.children.filter((o) => o !== a.root && !o.isLight && !o.isCamera && o.name !== 'batches'),      // (the rig's grouped parts hang beside it, in 'batches')
        part = (n) => [a.parts?.[n]?.group || a.root.getObjectByName(n)].filter(Boolean);
      const mirrors = []; a.scene.traverse((o) => { if (o.name === 'mirrorReflector' || o.name === 'darkGlass') mirrors.push(o); });
      const TRY = { corners: () => { size(0.01); return () => size(ratio); }, mirrors: () => { const was = mirrors.map((o) => o.onBeforeRender); mirrors.forEach((o) => { o.onBeforeRender = () => {}; }); return () => mirrors.forEach((o, i) => { o.onBeforeRender = was[i]; }); }, 'sky and ground': () => hide(world), truck: () => hide(part('truck')), 'camper outside': () => hide(part('camperExterior')), 'camper inside': () => hide(part('camperInterior')), panes: () => hide(clear) };
      const base = [], got = Object.fromEntries(Object.keys(TRY).map((k) => [k, []])); for (let k = 0; k < rounds; k++) for (const n of Object.keys(TRY)) { const A = await run(); base.push(A); const back = TRY[n](); try { const B = await run(); got[n].push([A.gpu[0], B.gpu[0], A.cpu[0], B.cpu[0]]); } finally { back(); } }
      const I = R.info; I.autoReset = false; I.reset(); await raf(); await raf(); const c0 = I.render.calls, t1 = I.render.triangles; for (let i = 0; i < 4; i++) await raf(); const calls = Math.round((I.render.calls - c0) / 4), tris = Math.round((I.render.triangles - t1) / 4000); I.autoReset = true;
      return { size: [gl.drawingBufferWidth, gl.drawingBufferHeight], whole: mid(base.map((q) => q.whole)), calls, tris, steps: P.map((_, i) => ({ name: name(i), on: P[i].enabled, gpu: mid(base.map((q) => q.gpu[i])), cpu: mid(base.map((q) => q.cpu[i])) })).filter((q) => q.on), without: Object.fromEntries(Object.entries(got).map(([n, L]) => [n, { gpu: mid(L.map((q) => (n === 'corners' ? q[1] : q[0] - q[1]))), cpu: mid(L.map((q) => (n === 'corners' ? q[3] : q[2] - q[3]))) }])) };
    }, { cam: VIEWS[v], ratio: +(opt.ratio || 1.5), rounds: +(opt.rounds || 5) });
    all[v] = r; const f = (x) => x.toFixed(1).padStart(6), g = r.steps.reduce((s, q) => s + q.gpu, 0), c = r.steps.reduce((s, q) => s + q.cpu, 0);
    console.log(`${v}: ${r.size.join(' × ')}, ${r.calls} calls, ${r.tris}k triangles · one picture ${r.whole.toFixed(1)} ms · chip ${g.toFixed(1)} ms, processor while drawing ${c.toFixed(1)} ms\n  chip    cpu`); for (const q of r.steps) console.log(`${f(q.gpu)} ${f(q.cpu)}  ${q.name}`); console.log('  of the scene:'); for (const [n, q] of Object.entries(r.without)) console.log(`${f(q.gpu)} ${f(q.cpu)}    ${n}`);
  }
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(all, null, 1));
} finally { await b.close(); server.kill(); }
