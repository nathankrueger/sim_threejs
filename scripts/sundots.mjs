// Searches the whole rig for one fault: single pixels along edges that catch the sun although the surface is in shade (bright dots and dashes).
//   node scripts/sundots.mjs [--rig=camper|truck|out] [--out=DIR] [--n=40] [--before] [--open=id,id]      (--before: with the fix switched off, to compare)
// Every view is drawn twice, with the sun and without it. What the sun really lights are whole patches; a lit speck or a line one pixel wide,
// with nothing lit around it, is the fault. Views are spread over the room, all directions, so every joint is seen from several sides.
import { openRig } from '../tests/rig.mjs';
import fs from 'node:fs';
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; })), where = opt.rig || 'camper', W = 960, H = 600;
const rig = await openRig(`&photo&noao&nobloom&nomirror&q=high${opt.before ? '&nocentroid' : ''}`, { width: W, height: H }), p = rig.page; if (opt.out) fs.mkdirSync(opt.out, { recursive: true });
await p.waitForFunction(() => window.__photoReady, null, { timeout: 60000 });
const r = await p.evaluate(async ({ where, N, W, H, PICS, OPEN }) => {
  const app = window.__app, THREE = await import('/node_modules/.vite/deps/three.js'), { CAMPER: C, TRUCK: T } = await import('/src/layout.js'), I = C.interior, r = app.renderer, wait = (ms) => new Promise((k) => setTimeout(k, ms));
  const pts = where === 'camper' ? [[-1.75, 2.95, 0.1], [-1.75, 2.0, 0.1], [-1.0, 3.0, 0.1], [-1.0, 1.9, 0.1], [-0.2, 3.0, 0.1], [-0.2, 2.2, 0.0], [0.6, 3.0, 0.1], [0.6, 2.1, 0.0], [1.7, 2.9, 0.4], [2.4, 2.8, -0.5], [-1.3, 2.7, -0.75]]
    : where === 'truck' ? [[2.9, T.roofY - 0.28, 0.45], [2.9, T.roofY - 0.28, -0.45], [3.6, T.roofY - 0.30, 0.42], [3.6, T.roofY - 0.30, -0.42], [3.3, T.roofY - 0.55, 0]]
    : [[-4.6, 2.2, 1.6], [-4.6, 2.2, -1.8], [-1, 1.7, 4.2], [2, 1.5, 4.4], [5, 1.6, 3.6], [8, 1.8, 0], [5, 1.6, -3.8], [1, 1.7, -4.4], [-2, 2.8, -3.6], [1, 5.6, 2.5]];
  const dirs = where === 'out' ? null : [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.45, 0.7], [0.7, 0.45, -0.7], [-0.7, 0.45, 0.7], [-0.7, 0.45, -0.7], [0.7, -0.6, 0.6], [-0.7, -0.6, 0.6], [0.7, -0.6, -0.6], [-0.7, -0.6, -0.6]], views = [];
  for (const q of pts) if (dirs) for (const d of dirs) views.push([q, q.map((c, i) => c + d[i])]); else views.push([q, [Math.max(-1.6, Math.min(4.6, q[0] * 0.6)), 1.7, 0]], [q, [Math.max(-1.6, Math.min(4.6, q[0] * 0.6)), 0.8, 0]], [q, [Math.max(-1.6, Math.min(4.6, q[0] * 0.6)), 2.7, 0]]);
  const step = Math.max(1, views.length / N), pick = []; for (let i = 0; i < views.length; i += step) pick.push(views[Math.floor(i)]);
  const cam = new THREE.PerspectiveCamera(78, W / H, 0.03, 200), rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, samples: 4 }), a = new Float32Array(W * H * 4), b = new Float32Array(W * H * 4), sun = app.sun, I0 = sun.intensity, out = [], ray = new THREE.Raycaster(), pics = []; let total = 0, seen = 0;
  const { lzOutGain } = await import('/src/core/outgain.js'); const mute = where === 'out' ? 1 : 0;      // indoors: everything outside is drawn black, sunlit leaves in a window are no fault
  { const { activate } = await import('/src/core/interact.js'), { tickActuators } = await import('/src/core/anim.js'); for (const id of OPEN) { activate(id); for (let i = 0; i < 150; i++) tickActuators(0.02); } await wait(700); app._shadowDirty = true; await wait(700); }
  app.mode = 'qa'; const t0 = performance.now(), nd = new THREE.Vector2();
  for (const [pos, at] of pick) {
    if (performance.now() - t0 > 62000) break; seen++;
    cam.position.set(...pos).applyMatrix4(app.root.matrixWorld); cam.lookAt(new THREE.Vector3(...at).applyMatrix4(app.root.matrixWorld)); cam.updateMatrixWorld(true);
    const old = r.getRenderTarget(); for (const [buf, on] of [[a, 1], [b, 0]]) { sun.intensity = on ? I0 : 0; lzOutGain.value = mute; r.setRenderTarget(rt); r.clear(); r.render(app.scene, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, buf); } r.setRenderTarget(old); sun.intensity = I0;
    // share of the pixel's light that is direct sun, compared with the brightness around it
    const lum = (q, k) => 0.2126 * q[k] + 0.7152 * q[k + 1] + 0.0722 * q[k + 2], S = new Float32Array(W * H), B = new Float32Array(W * H); for (let i = 0; i < W * H; i++) { S[i] = Math.max(0, lum(a, i * 4) - lum(b, i * 4)); B[i] = lum(b, i * 4); }
    let n = 0; const spots = []; for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { const i = y * W + x; if (S[i] < 0.004 || S[i] < 0.35 * B[i]) continue;
      let lit = 0, base = 0; for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, 2], [2, -2], [-2, -2]]) { const j = i + dx + dy * W; if (S[j] > 0.25 * S[i]) lit++; base += B[j]; }
      if (lit <= 2) { n++; if (spots.length < 400) spots.push([x, y, S[i]]); } }
    if (PICS && n > 3 && pics.length < 9) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); let m = 0; for (let i = 0; i < W * H; i++) m += lum(a, i * 4); const k = 0.28 / (m / (W * H) + 1e-5); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = ((H - 1 - y) * W + x) * 4, z = (y * W + x) * 4; for (let j = 0; j < 3; j++) im.data[z + j] = 255 * Math.min(1, a[q + j] * k) ** 0.45; im.data[z + 3] = 255; } g.putImageData(im, 0, 0); g.strokeStyle = '#f0f'; for (const [x, y] of spots) { g.beginPath(); g.arc(x, H - 1 - y, 7, 0, 7); g.stroke(); } g.fillStyle = '#ff0'; g.font = '16px sans-serif'; g.fillText(`${n} px  ${pos} > ${at.map((v) => v.toFixed(2))}`, 8, 20); pics.push(c.toDataURL('image/png')); }
    total += n; if (n) { const names = new Map(); for (let q = 0; q < Math.min(6, spots.length); q++) { const [x, y] = spots[Math.floor(q * spots.length / Math.min(6, spots.length))]; nd.set((x + 0.5) / W * 2 - 1, (y + 0.5) / H * 2 - 1); ray.setFromCamera(nd, cam); const h = ray.intersectObject(app.root, true).find((e) => e.object.visible); const k = h ? h.object.name || h.object.parent?.name || h.object.material?.name : '-'; names.set(k, (names.get(k) || 0) + 1); }
      out.push({ n, pos, at: at.map((v) => +v.toFixed(2)), names: [...names.keys()].slice(0, 4) }); }
  }
  return { pics, total, seen, views: views.length, out: out.sort((x, y) => y.n - x.n) };
}, { where, N: +(opt.n || 40), W, H, PICS: !!opt.out, OPEN: opt.open ? String(opt.open).split(',') : [] });
if (opt.out) r.pics.forEach((d, i) => fs.writeFileSync(`${opt.out}/${i}.png`, Buffer.from(d.split(',')[1], 'base64')));
await rig.close();
for (const o of r.out.slice(0, 12)) console.log(`${o.n} px  from ${o.pos} toward ${o.at}: ${o.names.join(', ')}`);
console.log(`${where}: ${r.total} stray sunlit pixels in ${r.seen} views (${(r.total / r.seen).toFixed(1)} per view), ${r.out.length} views affected`);
process.exit(0);
