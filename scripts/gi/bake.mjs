// Bake global illumination for the current rig → public/gi/gi.{json,bin}
//   node scripts/gi/bake.mjs [--rays=384] [--threads=12]
// 1. loads the app headless and dumps world-space triangles, average albedos, glass tint, lamps
// 2. compiles and runs tracer.c   3. writes the volumes the app loads (src/core/gi.js)
// Re-run after geometry, material colours or lamps change (about a minute).
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-'));
const t0 = Date.now(), lap = (m) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s  ${m}`);
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, acceptDownloads: true });
page.on('pageerror', (e) => console.error('[page]', e.message));
// q=low, not q=mobile: a phone lets go of its pictures once they are on the chip, and every surface would count as white (the light came out four times too strong)
await page.goto(server.resolvedUrls.local[0] + '?nohud&noprobe&nomirror&nogi&q=low', { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true && window.__photoReady, null, { timeout: 300000 });
if (await page.evaluate(() => window.__photoReady) !== true) throw new Error('photo environment missing: run scripts/fetch_assets.sh');
const dl = page.waitForEvent('download', { timeout: 300000 });
const meta = await page.evaluate(async () => {
  const app = window.__app, { giVolumes, giZone } = await import('/src/core/gi.js'), { allLights } = await import('/src/core/lights.js'), { cutList } = await import('/src/camper/exterior/util.js');
  // the windowless bathroom only gets light through its door: bake with it open
  const { getInteractable, activate } = await import('/src/core/interact.js'), { tickActuators } = await import('/src/core/anim.js');
  if (/^closed/i.test(String(getInteractable('bath.door')?.state?.()))) { activate('bath.door'); for (let i = 0; i < 300; i++) tickActuators(0.02); }
  app.root.traverse((o) => { if (/^doorShade/.test(o.name)) o.visible = false; });          // daylight is baked with every shade open; the app takes away what closed ones hold back
  const portals = cutList.map((c) => c.name).filter((n) => n === 'heki' || n === 'door' || (n.startsWith('win.') && n !== 'win.cabThru'));
  app.scene.updateMatrixWorld(true);
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const cv = document.createElement('canvas'); cv.width = cv.height = 16; const g = cv.getContext('2d', { willReadFrequently: true });
  const avgCache = new Map();
  const avg = (t) => { // mean linear colour and coverage of a texture
    if (avgCache.has(t.source)) return avgCache.get(t.source);
    let r = [1, 1, 1, 1]; const im = t.image, px = im?.data;
    if (px?.length === im?.width * im?.height * 4) { const s = [0, 0, 0]; let a = 0; for (let i = 0; i < px.length; i += 4) { const w = px[i + 3] / 255; a += w; for (let k = 0; k < 3; k++) s[k] += (t.colorSpace === 'srgb' ? lin(px[i + k] / 255) : px[i + k] / 255) * w; } r = a > 0 ? [s[0] / a, s[1] / a, s[2] / a, a / (px.length / 4)] : [1, 1, 1, 0]; avgCache.set(t.source, r); return r; }      // made of numbers (screen gauze, folds)
    if (!(im?.width > 0)) throw new Error('a surface has lost its picture: ' + (t.name || t.uuid));
    try { g.clearRect(0, 0, 16, 16); g.drawImage(t.image, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let a = 0; const s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { const w = d[i + 3] / 255; a += w; for (let k = 0; k < 3; k++) s[k] += lin(d[i + k] / 255) * w; } r = a > 0 ? [s[0] / a, s[1] / a, s[2] / a, a / 256] : [1, 1, 1, 0]; } catch { /* data textures */ }
    avgCache.set(t.source, r); return r;
  };
  const mats = [], ids = new Map();
  const matId = (m) => {
    if (ids.has(m)) return ids.get(m);
    let c = m.color ? [m.color.r, m.color.g, m.color.b] : [0.5, 0.5, 0.5], cover = 1;
    if (m.map) { const a = avg(m.map); c = c.map((v, k) => v * a[k]); cover = a[3]; }
    if (m.metalness > 0.5) c = c.map((v) => v * 0.65);
    c = c.map((v) => Math.min(0.88, Math.max(0.01, v)));
    let id = mats.length, glass = 0, tr = [0, 0, 0];
    if (m.isShaderMaterial || (m.transparent && cover < 0.6) || m.visible === false) id = -1;                  // effects, decals: ignore
    else if (m.transparent && (m.userData.baseOpacity ?? m.opacity) < 0.95 || m.transmission > 0) { glass = 1; const o = m.transmission > 0 ? 1 - m.transmission : m.userData.baseOpacity ?? m.opacity; tr = [0, 1, 2].map(() => Math.sqrt(Math.max(0, 1 - o))); } // sqrt: panes have two faces
    if (id >= 0) mats.push([...c, ...tr, glass, m.userData.cutMat ? 1 : 0]);
    ids.set(m, id); return id;
  };
  let cap = 1 << 20, nt = 0, tm = new Int32Array(cap), pos = new Float32Array(cap * 9); const V = app.camera.position.constructor, a = new V();
  const M4 = app.root.matrixWorld.constructor, im = new M4(), wm = new M4();
  // cabinet doors are left out, so the light inside a cabinet is the light it gets when you open it (shut, nobody sees it)
  const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible && !p.userData.bakeShow || p.userData.bakeOpen) return false; return true; };
  app.root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position || !shown(o)) return;
    const G = o.geometry, P = G.attributes.position, I = G.index, n = I ? I.count : P.count;
    const groups = Array.isArray(o.material) ? G.groups.map((q) => [q.start, q.count, o.material[q.materialIndex]]) : [[Math.max(0, G.drawRange.start), Math.min(n, G.drawRange.count), o.material]];
    for (let inst = 0; inst < (o.isInstancedMesh ? o.count : 1); inst++) {
      wm.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(inst, im); wm.multiply(im); }
      for (const [s, c, m] of groups) { if (!m) continue; const id = matId(m); if (id < 0) continue;
        for (let i = s; i + 2 < Math.min(n, s + c); i += 3) { if (nt === cap) { cap *= 2; const t2 = new Int32Array(cap), p2 = new Float32Array(cap * 9); t2.set(tm); p2.set(pos); tm = t2; pos = p2; } tm[nt] = id; for (let k = 0; k < 3; k++) { a.fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(wm); const o9 = nt * 9 + k * 3; pos[o9] = a.x; pos[o9 + 1] = a.y; pos[o9 + 2] = a.z; } nt++; } }
    }
  });
  const vols = giVolumes(), lamps = [], names = [];
  const w = new V(), t = new V();
  for (const f of allLights()) { const L = f.light; if (!L) continue; L.getWorldPosition(w); const z = giZone(app, w), vi = vols.findIndex((v) => v.zone === z); if (vi < 0) continue;
    let dir = [0, -1, 0], co = 0, ci = 0; if (L.isSpotLight) { L.target.getWorldPosition(t); t.sub(w).normalize(); dir = t.toArray(); co = Math.cos(L.angle); ci = Math.cos(L.angle * (1 - L.penumbra)); }
    const k = f.intensity; lamps.push([w.x, w.y, w.z, L.isSpotLight ? 1 : 0, L.color.r * k, L.color.g * k, L.color.b * k, L.distance, ...dir, co, ci, L.decay, vi, L.userData.soft ? 1 : 0]); names.push({ id: f.id, vol: vi, intensity: k, pos: w.toArray().map((v) => +v.toFixed(3)) }); }
  const pe = app.photoEnv, tex = avg(pe.pad.material.map);
  const head = new Int32Array([nt, mats.length, lamps.length, vols.length]);
  const glob = new Float32Array([...pe.sunDir.toArray(), 3.0, 3.0 * 0.96, 3.0 * 0.9, tex[0], tex[1], tex[2], pe.rotY, 0.85, cutList.length, portals.length]);
  const masks = vols.map((v) => { const u = new Uint8Array(v.dims[0] * v.dims[1] * v.dims[2]); let i = 0; for (let z = 0; z < v.dims[2]; z++) for (let y = 0; y < v.dims[1]; y++) for (let x = 0; x < v.dims[0]; x++) { a.set(v.min[0] + x * v.cell, v.min[1] + y * v.cell, v.min[2] + z * v.cell); u[i++] = giZone(app, a) === v.zone ? 1 : 0; } return u; });
  const blob = new Blob([head, glob, new Float32Array(mats.flat()), new Float32Array(lamps.flat()), new Float32Array(vols.flatMap((v) => [...v.min, v.cell, ...v.dims, v.zone === 1 ? 1 : 0])), new Float32Array(cutList.flatMap((c) => [...c.center, c.r, ...c.half, c.axis])), new Float32Array(cutList.map((c) => portals.indexOf(c.name))), ...masks, tm.subarray(0, nt), pos.subarray(0, nt * 9)]);
  const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'scene.bin'; link.click();
  return { tris: nt, mats: mats.length, vols, names, portals };
});
lap('geometry exported'); const scene = path.join(tmp, 'scene.bin'); await (await dl).saveAs(scene);
await browser.close(); await server.close();
lap(`exported ${meta.tris} triangles, ${meta.mats} materials, ${meta.names.length} lamps`);
const bin = path.join(tmp, 'tracer');
execFileSync('gcc', ['-O3', '-march=native', '-ffast-math', '-w', '-o', bin, new URL('./tracer.c', import.meta.url).pathname, '-lm', '-lpthread']);
fs.mkdirSync('public/gi', { recursive: true });
execFileSync('nice', ['-n', '5', bin, scene, 'public/env/forest_slope_2k.hdr', 'public/gi/gi.bin.tmp', String(opt.rays || 384), String(opt.threads || Math.max(4, os.cpus().length - 4))], { stdio: ['ignore', 'inherit', 'inherit'] });
fs.renameSync('public/gi/gi.bin.tmp', 'public/gi/gi.bin');
fs.writeFileSync('public/gi/gi.json', JSON.stringify({ stamp: Date.now(), volumes: meta.vols.map((v, i) => ({ ...v, bases: ['day', 'sky', ...meta.names.filter((n) => n.vol === i).map((n) => n.id), ...(v.zone === 1 ? meta.portals.flatMap((q) => [`day@${q}`, `sky@${q}`]) : [])], ref: [1, 1, ...meta.names.filter((n) => n.vol === i).map((n) => n.intensity), ...(v.zone === 1 ? meta.portals.flatMap(() => [1, 1]) : [])] })) }));
fs.rmSync(tmp, { recursive: true });
execFileSync('node', ['scripts/pack.mjs', 'gi'], { stdio: 'inherit' });        // what the page loads
lap(`baked public/gi/gi.bin (${(fs.statSync('public/gi/gi.bin').size / 1e6).toFixed(1)} MB)`);
