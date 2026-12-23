// Finds dotted, dashed and sparkling lines whatever causes them: every view is drawn as the app draws it and once more 16 times finer; where
// the normal picture has a pixel much brighter than the fine one says it should be, the picture is breaking up.
//   node scripts/alias.mjs [--rig=camper|truck|out] [--n=30] [--out=DIR] [--open=id,id] [--time=0.5] [--view='x,y,z@tx,ty,tz;…'] [--only=camperExterior,camperInterior]
import { openRig } from '../tests/rig.mjs';
import fs from 'node:fs';
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; })), where = opt.rig || 'camper', W = 960, H = 600;
const only = opt.only || (where === 'truck' ? 'truck' : where === 'camper' ? 'camperExterior,camperInterior' : ''), t0 = Date.now();
const rig = await openRig(`&photo&noao&nobloom&nomirror&q=high${only ? '&only=' + only : ''}`, { width: W, height: H }).catch((e) => { if (!only) throw e; return null; }) ?? await openRig('&photo&noao&nobloom&nomirror&q=high', { width: W, height: H }); const p = rig.page; if (opt.out) fs.mkdirSync(opt.out, { recursive: true });
await p.waitForFunction(() => window.__photoReady, null, { timeout: 60000 });
console.log(`page ready after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
const r = await p.evaluate(async ({ where, N, W, H, PICS, OPEN, TIME, LEFT, VIEW }) => {
  const app = window.__app, THREE = await import('/node_modules/.vite/deps/three.js'), { TRUCK: T } = await import('/src/layout.js'), r = app.renderer, wait = (ms) => new Promise((k) => setTimeout(k, ms)), K = 4;
  const pts = VIEW.length ? VIEW : where === 'camper' ? [[-1.6, 2.95, 0.1], [-1.0, 3.0, 0.1], [-0.3, 3.0, 0.05], [0.3, 2.95, 0.1], [0.75, 2.95, 0.1], [0.2, 2.45, 0.1], [1.9, 2.85, 0.0], [2.4, 2.8, -0.3], [-1.3, 2.8, -0.75]]
    : where === 'truck' ? [[2.9, T.roofY - 0.28, 0.45], [2.9, T.roofY - 0.28, -0.45], [3.5, T.roofY - 0.32, 0.42], [3.5, T.roofY - 0.32, -0.42]] : [[-5, 1.7, 2.4], [-5, 1.7, -2.6], [-1, 1.7, 5], [2.5, 1.7, 5], [6.5, 1.7, 4], [9.5, 1.7, 0.5], [6.5, 1.7, -4.2], [1.5, 1.7, -5], [-2, 1.7, -5], [14, 1.7, 7]];
  const dirs = [[1, -0.1, 0], [-1, -0.1, 0], [0, -0.05, 1], [0, -0.05, -1], [0.7, 0.35, 0.7], [0.7, 0.35, -0.7], [-0.7, 0.35, 0.7], [-0.7, 0.35, -0.7], [0.7, -0.7, 0.7], [-0.7, -0.7, 0.7], [0.7, -0.7, -0.7], [-0.7, -0.7, -0.7]], views = [];
  if (VIEW.length) for (const v of VIEW) views.push([v.slice(0, 3), v.slice(3)]); else for (const q of pts) if (where === 'out') for (const y of [0.9, 2.2]) views.push([q, [Math.max(-1.5, Math.min(4.4, q[0] * 0.55)), y, 0]]); else for (const d of dirs) views.push([q, q.map((c, i) => c + d[i])]);
  const step = Math.max(1, views.length / N), pick = []; for (let i = 0; i < views.length; i += step) pick.push(views[Math.floor(i)]);
  if (TIME !== 0.5) app.setTimeOfDay(TIME); { const { activate } = await import('/src/core/interact.js'), { tickActuators } = await import('/src/core/anim.js'); for (const id of OPEN) { activate(id); for (let i = 0; i < 150; i++) tickActuators(0.02); } } app._shadowDirty = true;
  const cam = new THREE.PerspectiveCamera(66, W / H, 0.03, 200), lo = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, samples: 4 }), hi = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, samples: 4 }), a = new Float32Array(W * H * 4), b = new Float32Array(W * H * 4), out = [], pics = [], ray = new THREE.Raycaster(), nd = new THREE.Vector2(); let total = 0, seen = 0; const t0 = performance.now(), tally = new Map();
  for (const [pos, at] of pick) {
    if (performance.now() - t0 > LEFT) break; seen++;
    app.setMode('seat', { pos, target: at }); await wait(420);                       // lets the eye adapt and the outdoors settle for this spot
    cam.position.set(...pos).applyMatrix4(app.root.matrixWorld); cam.lookAt(new THREE.Vector3(...at).applyMatrix4(app.root.matrixWorld)); cam.updateMatrixWorld(true); cam.clearViewOffset(); cam.updateProjectionMatrix();
    const ex = r.toneMappingExposure, tone = (q, k) => { let m = 0; for (let j = 0; j < 3; j++) { const v = Math.max(0, q[k + j]) * ex; m += (v / (v + 0.6)) * [0.3, 0.59, 0.11][j]; } return m; }, old = r.getRenderTarget(), sum = new Float32Array(W * H), low = new Float32Array(W * H);
    r.setRenderTarget(lo); r.clear(); r.render(app.scene, cam); r.readRenderTargetPixels(lo, 0, 0, W, H, a); for (let i = 0; i < W * H; i++) low[i] = tone(a, i * 4);
    for (let ty = 0; ty < K; ty++) for (let tx = 0; tx < K; tx++) { cam.setViewOffset(W * K, H * K, tx * W, ty * H, W, H); r.setRenderTarget(hi); r.clear(); r.render(app.scene, cam); r.readRenderTargetPixels(hi, 0, 0, W, H, b); for (let y = 0; y < H; y++) { const Y = H - 1 - Math.floor(((ty * H) + (H - 1 - y)) / K); for (let x = 0; x < W; x++) sum[Y * W + Math.floor((tx * W + x) / K)] += tone(b, (y * W + x) * 4) / (K * K); } }
    cam.clearViewOffset(); cam.updateProjectionMatrix(); r.setRenderTarget(old);
    let n = 0; const spots = []; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; let m = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) m = Math.max(m, sum[i + u + v * W]); if (low[i] - m > 0.13) { n++; if (spots.length < 600) spots.push([x, y]); } }
    total += n; if (n < 6) continue; const names = new Map(); for (let q = 0; q < Math.min(14, spots.length); q++) { const [x, y] = spots[Math.floor(q * spots.length / Math.min(14, spots.length))]; nd.set((x + 0.5) / W * 2 - 1, (y + 0.5) / H * 2 - 1); ray.setFromCamera(nd, cam); const h = ray.intersectObject(app.root, true).find((e) => e.object.visible); const k = h ? (h.object.name || h.object.parent?.name || '') + '/' + ([h.object.material].flat()[0]?.name || '') : 'scenery'; names.set(k, (names.get(k) || 0) + 1); }
    for (const [k, v] of names) tally.set(k, (tally.get(k) || 0) + v * n / Math.min(14, spots.length)); const rec = { n, pos, at: at.map((v) => +v.toFixed(2)), names: [...names].sort((x, y) => y[1] - x[1]).slice(0, 4).map((e) => e[0]) }; out.push(rec);
    if (PICS) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = ((H - 1 - y) * W + x) * 4, z = (y * W + x) * 4; for (let j = 0; j < 3; j++) { const v = Math.max(0, a[q + j]) * ex; im.data[z + j] = 255 * (v / (v + 0.6)) ** 0.6; } im.data[z + 3] = 255; } g.putImageData(im, 0, 0); g.strokeStyle = '#f0f'; for (const [x, y] of spots) { g.beginPath(); g.arc(x, H - 1 - y, 6, 0, 7); g.stroke(); } g.fillStyle = '#ff0'; g.font = '16px sans-serif'; g.fillText(`${n}  ${pos} > ${rec.at}  ${rec.names[0]}`, 8, 20); rec.pic = pics.push(c.toDataURL('image/png')) - 1; }
  }
  return { total, seen, all: pick.length, pics, out: out.sort((x, y) => y.n - x.n), tally: [...tally].sort((x, y) => y[1] - x[1]).slice(0, 22) };
}, { where, N: +(opt.n || 30), W, H, PICS: !!opt.out, OPEN: opt.open ? String(opt.open).split(',') : [], TIME: +(opt.time || 0.5), VIEW: opt.view ? String(opt.view).split(';').map((v) => v.split(/[,@]/).map(Number)) : [], LEFT: Math.max(12000, 58000 - (Date.now() - t0)) });
if (opt.out) r.out.slice(0, 9).forEach((o, i) => fs.writeFileSync(`${opt.out}/${i}.png`, Buffer.from(r.pics[o.pic].split(',')[1], 'base64')));
await rig.close();
for (const o of r.out.slice(0, 10)) console.log(`${o.n} px  from ${o.pos} toward ${o.at}: ${o.names.join(', ')}`);
console.log('by part:'); for (const [k, v] of r.tally) console.log(`  ${Math.round(v)}  ${k}`);
console.log(`${where}: ${r.total} broken pixels in ${r.seen} of ${r.all} views, ${(r.total / r.seen).toFixed(0)} per view`);
process.exit(0);
