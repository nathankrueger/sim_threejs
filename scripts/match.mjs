// The simulator seen through the camera of a reference photo, so the two can be laid side by side.
//   node scripts/match.mjs points PHOTO "x,y,z@tx,ty,tz[/fov]" u,v u,v …      what the simulator shows at these pixels of a view (a guess is enough): 3D point and part.
//                                                                          PHOTO gives the shape of the picture; `-` as view uses the photo's saved camera
//   node scripts/match.mjs solve PHOTO FILE [--guess=x,y,z@tx,ty,tz] [--save] FILE: [[X,Y,Z,u,v], …] rig point ↔ pixel of the photo (as listed by `points`); prints how far off each is
//   node scripts/match.mjs shot PHOTO… [--time=0.5] [--ids=a+b] [--crop=u0,v0,u1,v1] [--js='…'] [--only=truck] [--q=high] [--size=1400]
//                                                                          writes shots/match/PHOTO_{photo,sim,pair}.jpg
//   node scripts/match.mjs set PHOTO [--ids=a+b] [--time=0.9] [--js=…] [--note=…] [--skip=why]   what has to be open or lit for this photo; --skip: it cannot be matched
//   node scripts/match.mjs eval "return app.renderer.info.render"            runs JavaScript in the simulator and prints the result
//   node scripts/match.mjs list                                            photos with a saved camera
//   node scripts/match.mjs js 'return app.renderer.info.render' --via=PORT  runs a line in the simulator that is open there
//   node scripts/match.mjs view "x,y,z@tx,ty,tz[/fov]" FILE.png …          any other camera, with --ids, --time, --js, --size=1200x900
//   node scripts/match.mjs serve PORT                                      keeps one simulator open; add --via=PORT to `points` and `shot` and they answer in seconds.
//                                                                          After a change of the code: node scripts/match.mjs reload --via=PORT. --tag=NAME keeps the files of several users apart
// PHOTO: name in _assets/ without ending (IMG_3062 or 3062). Pixels are those of the upright photo at its full size. Cameras: docs/photo-cameras.json.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as THREE from 'three';

process.chdir(new URL('..', import.meta.url).pathname);
const argv = process.argv.slice(2), opt = Object.fromEntries(argv.filter((a) => a.startsWith('--')).map((a) => { const s = a.slice(2), i = s.indexOf('='); return i < 0 ? [s, true] : [s.slice(0, i), s.slice(i + 1)]; })), [cmd, ...rest] = argv.filter((a) => !a.startsWith('--'));
const FILE = 'docs/photo-cameras.json', OUT = 'shots/match', cams = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : {}; fs.mkdirSync(OUT, { recursive: true });
const names = fs.readdirSync('_assets'), find = (n) => { const f = names.find((q) => q.replace(/\.\w+$/, '') === n) || names.find((q) => q.replace(/^IMG_|\.\w+$/g, '') === n); if (!f) throw new Error('no photo ' + n); return f; };
/** upright size, focal length in pixels from the camera's own note (35 mm equivalent along the long side), and a small upright copy */
function photo(n) {
  const f = find(n), key = f.replace(/\.\w+$/, ''), small = path.resolve(OUT, key + '_photo.jpg');
  const info = JSON.parse(execFileSync('python3', ['-c', `
import sys, json, os
from PIL import Image, ImageOps
im = Image.open(sys.argv[1]); ex = im.getexif(); f35 = ex.get_ifd(0x8769).get(41989) or 0; im = ImageOps.exif_transpose(im).convert('RGB'); w, h = im.size
if not os.path.exists(sys.argv[2]): q = im.copy(); q.thumbnail((1800, 1800), Image.LANCZOS); q.save(sys.argv[2], quality=92)
print(json.dumps(dict(w=w, h=h, f35=float(f35))))`, path.join('_assets', f), small]).toString());
  return { key, file: f, small, ...info, f: info.f35 ? info.f35 / 36 * Math.max(info.w, info.h) : 0 };
}
const parseView = (s, P) => { const [v, fov] = s.split('/'), [e, t] = v.split('@').map((q) => q.split(',').map(Number)), c = new THREE.PerspectiveCamera(); c.position.set(...e); c.lookAt(new THREE.Vector3(...t)); return { pos: e, quat: c.quaternion.toArray(), f: fov ? P.h / 2 / Math.tan(+fov * Math.PI / 360) : P.f || Math.max(P.w, P.h) * 0.75 }; };

// ---------------------------------------------------------------- camera from point pairs
function solve(P, pts, guess) {
  const E = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), v = new THREE.Vector3(), f0 = P.f || Math.max(P.w, P.h) * 0.75;
  const proj = (p, X) => { v.set(X[0] - p[1], X[1] - p[2], X[2] - p[3]).applyQuaternion(q.setFromEuler(E.set(p[5], p[4], p[6], 'YXZ')).invert()); const d = Math.max(0.02, -v.z), s = Math.exp(p[0]) * f0; return [P.w / 2 + s * v.x / d, P.h / 2 - s * v.y / d]; };
  const px = Math.max(P.w, P.h) / 1000, res = (p) => { const o = []; for (const a of pts) { const [u, w] = proj(p, a), du = (u - a[3]) / px, dw = (w - a[4]) / px, r = Math.hypot(du, dw), k = r > 12 ? Math.sqrt(12 * (2 * r - 12)) / r : 1; o.push(du * k * (a[5] ?? 1), dw * k * (a[5] ?? 1)); } o.push(p[0] * (P.f ? 120 : 8)); return o; };
  const cost = (r) => r.reduce((s, x) => s + x * x, 0), mid = pts.reduce((m, a) => m.map((x, k) => x + a[k] / pts.length), [0, 0, 0]), starts = [];
  const from = (e, t) => { const c = new THREE.PerspectiveCamera(); c.position.set(...e); c.lookAt(new THREE.Vector3(...t)); E.setFromQuaternion(c.quaternion, 'YXZ'); return [0, ...e, E.y, E.x, E.z]; };
  if (guess) { const g = parseView(guess, P); E.setFromQuaternion(new THREE.Quaternion(...g.quat), 'YXZ'); starts.push([0, ...g.pos, E.y, E.x, E.z]); }
  const span = Math.max(0.3, ...pts.map((a) => Math.hypot(a[0] - mid[0], a[1] - mid[1], a[2] - mid[2])));
  for (let i = 0; i < 24; i++) for (const el of [-0.2, 0.25, 0.8]) for (const d of [1.5, 3.5]) { const a = i / 24 * Math.PI * 2; starts.push(from([mid[0] + Math.cos(a) * Math.cos(el) * span * d, mid[1] + Math.sin(el) * span * d, mid[2] + Math.sin(a) * Math.cos(el) * span * d], mid)); }
  let best = null;
  for (const s of starts) {
    let p = s, l = 1, r = res(p), e = cost(r);
    for (let it = 0; it < 120; it++) {
      const n = 7, J = []; for (let i = 0; i < n; i++) { const z = [...p]; z[i] += 1e-5; const t = res(z); J.push(t.map((x, k) => (x - r[k]) / 1e-5)); }
      const A = J.map((a, i) => J.map((b, j) => a.reduce((m, x, k) => m + x * b[k], 0) * (i === j ? 1 + l : 1))), B = J.map((a) => -a.reduce((m, x, k) => m + x * r[k], 0));
      for (let i = 0; i < n; i++) { let k = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[k][i])) k = j; [A[i], A[k]] = [A[k], A[i]]; [B[i], B[k]] = [B[k], B[i]]; for (let j = 0; j < n; j++) if (j !== i) { const g = A[j][i] / (A[i][i] || 1e-12); for (let m = i; m < n; m++) A[j][m] -= g * A[i][m]; B[j] -= g * B[i]; } }
      const z = p.map((x, i) => x + B[i] / (A[i][i] || 1e-12)), rz = res(z), ez = cost(rz); if (ez < e) { const small = e - ez < 1e-9 * e; p = z; r = rz; e = ez; l *= 0.4; if (small) break; } else if ((l *= 3) > 1e10) break;
    }
    if (pts.some((a) => { v.set(a[0] - p[1], a[1] - p[2], a[2] - p[3]).applyQuaternion(q.setFromEuler(E.set(p[5], p[4], p[6], 'YXZ')).invert()); return v.z > -0.03; })) continue;          // behind the camera
    if (!best || e < best.e - 1e-6) best = { p, e }; if (guess && s === starts[0] && e < pts.length * 40) break;
  }
  if (!best) throw new Error('no camera fits: check the pairs'); const p = best.p; q.setFromEuler(E.set(p[5], p[4], p[6], 'YXZ'));
  return { pos: p.slice(1, 4).map((x) => +x.toFixed(4)), quat: q.toArray().map((x) => +x.toFixed(5)), f: Math.round(Math.exp(p[0]) * f0), w: P.w, h: P.h, off: pts.map((a) => { const [u, w] = proj(p, a); return Math.round(Math.hypot(u - a[3], w - a[4]) / px * 10) / 10; }) };
}

// ---------------------------------------------------------------- the simulator
async function openSim(q = opt.q || 'high') {
  const { createServer } = await import('vite'), { chromium } = await import('playwright-core');
  const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } }); page.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 300))); page.on('console', (m) => { if (m.type() === 'error') console.log('page:', m.text().slice(0, 300)); });
  await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window), held = []; window.__hold = (on) => { window.__held = on; if (!on) held.splice(0).forEach((f) => raf(f)); }; window.requestAnimationFrame = (f) => (window.__held ? held.push(f) : raf(f)); });      // `serve`: no drawing while nobody asks
  await page.goto(`${server.resolvedUrls.local[0]}?nohud&q=${q}${opt.only ? '&only=' + opt.only : ''}`); await page.waitForFunction(() => window.__ready && window.__photoReady && window.__giReady, null, { timeout: 200000 });
  await page.evaluate(() => { const a = window.__app, prev = a.beforeFrame; a.beforeFrame = () => { const c = window.__cam; if (c) { a.camera.position.fromArray(c.pos); a.camera.quaternion.fromArray(c.quat); a.camera.fov = c.fov; a.camera.updateProjectionMatrix(); a.camera.updateMatrixWorld(true); } prev?.call(a); }; });
  const look = async (cam, P, size) => { const k = size / Math.max(P.w, P.h); await page.setViewportSize({ width: Math.round(P.w * k), height: Math.round(P.h * k) }); await page.evaluate(({ pos, quat, f, h }) => { const a = window.__app; window.__cam = { pos, quat, fov: 2 * Math.atan(h / 2 / f) * 180 / Math.PI }; a.setMode('seat', { pos, target: [pos[0] + 1, pos[1], pos[2]] }); }, { ...cam, h: P.h }); };
  return { page, look, close: async () => { await browser.close(); await server.close(); } };
}

if (cmd === 'list') { for (const [k, c] of Object.entries(cams)) if (!c.pos) console.log(k, 'no camera:', c.skip || '?'); else console.log(k, 'at', c.pos.join(' '), 'off', c.off ? `${[...c.off].sort((a, b) => a - b)[c.off.length >> 1]} ‰` : '?'); process.exit(0); }
const keep = (key, o) => { const now = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : {}; now[key] = { ...now[key], ...o }; fs.writeFileSync(FILE, '{\n' + Object.keys(now).sort().map((k) => JSON.stringify(k) + ': ' + JSON.stringify(now[k])).join(',\n') + '\n}\n'); };
if (cmd === 'set') { const o = {}; for (const k of ['ids', 'js', 'note', 'skip']) if (opt[k] !== undefined) o[k] = opt[k]; if (opt.time !== undefined) o.time = +opt.time; keep(photo(rest[0]).key, o); console.log('saved', JSON.stringify(o)); process.exit(0); }
if (cmd === 'solve') {
  const P = photo(rest[0]), pts = JSON.parse(fs.readFileSync(rest[1])), c = solve(P, pts, opt.guess), mid = [...c.off].sort((a, b) => a - b)[c.off.length >> 1];
  console.log(`camera at ${c.pos.join(', ')}, focal length ${c.f} px${P.f ? ` (the photo says ${Math.round(P.f)})` : ''}; off by (thousandths of the picture's long side): ${c.off.join(' ')}  middle ${mid}`);
  if (opt.save) { keep(P.key, c); console.log('saved'); } process.exit(0);
}
async function points(S, a, o, say) {
  const P = photo(a[0]), cam = a[1] === '-' ? JSON.parse(fs.readFileSync(FILE))[P.key] : parseView(a[1], P); if (!cam?.pos) throw new Error(`${P.key} has no saved camera: give a view`); await S.look(cam, P, 1200); await S.page.waitForTimeout(700);
  const file = path.resolve(`${OUT}/${P.key}_guess${o.tag ? '_' + o.tag : ''}.jpg`); await S.page.screenshot({ path: file, type: 'jpeg', quality: 90 });
  const r = await S.page.evaluate(async ({ uv, w, h }) => { const { pickAt } = await import('/src/core/pickat.js'); return uv.map(([u, v]) => pickAt(window.__app, u / w * 2 - 1, 1 - v / h * 2)); }, { uv: a.slice(2).map((s) => s.split(',').map(Number)), w: P.w, h: P.h });
  say(`photo ${P.w} × ${P.h} (upright copy: ${P.small}); the view is in ${file} (same shape, 1200 px along the long side)`); r.forEach((q, i) => say(`${a[i + 2]} → ${q ? `[${q.point.map((x) => x.toFixed(4)).join(', ')}]  ${q.name}  ${q.dist.toFixed(2)} m` : 'nothing'}`));
}
/** the simulator's eye needs 5 to 25 s to get used to a lamp-lit view: wait until the exposure stands still, or every evening picture comes out too bright */
const settled = (page) => page.evaluate(async () => { const r = window.__app.renderer, t = performance.now(); let a = r.toneMappingExposure, calm = 0; while (performance.now() - t < 25000 && calm < 3) { await new Promise((f) => setTimeout(f, 700)); const b = r.toneMappingExposure; calm = Math.abs(b / a - 1) < 0.006 ? calm + 1 : 0; a = b; } window.__settled = a; });
async function shot(S, list, o, say) {
  const size = +(o.size || 1400), all = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : {};
  for (const n of list) {
    const P = photo(n), cam = all[P.key]; if (!cam?.pos) { say(`${P.key} has no camera yet (solve … --save)`); continue; }
    const ids = String(o.ids ?? cam.ids ?? '').split('+').filter(Boolean);
    await S.look(cam, P, size); await S.page.evaluate(async ({ time, ids, js }) => { const app = window.__app; app.setTimeOfDay(time); for (const id of ids) app.press(id, true); if (js) await (0, eval)(`(async (app) => { ${js} })`)(app); }, { time: +(o.time ?? cam.time ?? 0.5), ids, js: o.js || cam.js || '' });
    await S.page.waitForTimeout(+(o.settle || 2500)); if (!o.settle) await settled(S.page); const [ex, mv, mb] = await S.page.evaluate(() => { const a = window.__app, m = a.viewMeter || {}; return [a.renderer.toneMappingExposure, m.value ?? 0, m.bright ?? 0]; }), out = path.resolve(`${OUT}/${P.key}${o.tag ? '_' + o.tag : ''}`), sim = out + '_sim.png'; await S.page.screenshot({ path: sim });
    execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageOps
ph, sim, out, crop, size = sys.argv[1:6]; a = ImageOps.exif_transpose(Image.open(ph)).convert('RGB'); b = Image.open(sim).convert('RGB'); W, H = a.size
if crop: c = [float(x) for x in crop.split(',')]; k = b.width / W; b = b.crop([round(x * k) for x in c]); a = a.crop([round(x) for x in c])
s = float(size) / max(a.size); s = min(s, 4.0); a = a.resize((round(a.width * s), round(a.height * s)), Image.LANCZOS); b = b.resize(a.size, Image.LANCZOS)
p = Image.new('RGB', (a.width * 2 + 12, a.height), (255, 0, 255)) if a.width <= a.height * 1.25 else Image.new('RGB', (a.width, a.height * 2 + 12), (255, 0, 255)); p.paste(a, (0, 0)); p.paste(b, (a.width + 12, 0) if a.width <= a.height * 1.25 else (0, a.height + 12)); p.save(out + '_pair.jpg', quality=92); b.save(out + '_sim.jpg', quality=92)`, path.join('_assets', P.file), sim, out, o.crop || '', String(size)]); fs.unlinkSync(sim);
    if (ids.length && S.stays) { await S.page.evaluate(async (ids) => { for (const id of ids.reverse()) window.__app.press(id, false); }, ids); await S.page.waitForTimeout(900); }       // put it back for the next one
    say(`${out}_pair.jpg   (exposure ${ex.toFixed(2)}, × typical light ${(ex * mv).toFixed(3)}, × brightest eighth ${(ex * mb).toFixed(2)}, photo ${P.w === undefined ? '' : P.w <= P.h * 1.25 ? 'left, simulator right' : 'above, simulator below'})`);
  }
}
/** runs a line of javascript in the open simulator (it gets `app`) and prints what it returns */
async function js(S, [code], o, say) { say(JSON.stringify(await S.page.evaluate(async (c) => (0, eval)(`(async (app) => { ${c} })`)(window.__app), code)) ?? 'nothing'); }
/** any camera: view "x,y,z@tx,ty,tz[/fov]" FILE.png … with --ids, --time, --js, --size=WxH like `shot` */
async function view(S, list, o, say) {
  const [w, h] = String(o.size || '1200x900').split('x').map(Number), ids = String(o.ids ?? '').split('+').filter(Boolean);
  for (let i = 0; i + 1 < list.length; i += 2) {
    const v = parseView(list[i], { w, h, f: h / 2 / Math.tan(Math.PI / 8) }); await S.look(v, { w, h }, Math.max(w, h));
    if (!i) { await S.page.evaluate(async ({ time, ids, js }) => { const app = window.__app; app.setTimeOfDay(time); for (const id of ids) app.press(id, true); if (js) await (0, eval)(`(async (app) => { ${js} })`)(app); }, { time: +(o.time ?? 0.5), ids, js: o.js || '' }); }
    await S.page.waitForTimeout(+(o.settle || 1500)); if (!o.settle) await settled(S.page); await S.page.screenshot({ path: path.resolve(list[i + 1]) }); say(list[i + 1]);
  }
  if (ids.length && S.stays) { await S.page.evaluate((ids) => { for (const id of ids.reverse()) window.__app.press(id, false); }, ids); await S.page.waitForTimeout(900); }
}
const JOBS = { points, shot, js, eval: js, view };
if (cmd === 'serve') {                                                    // one simulator that stays open: the other commands use it with --via=PORT
  const http = await import('node:http'); let S = await openSim(), queue = Promise.resolve(); S.stays = true; await S.page.evaluate(() => window.__hold(true));
  http.createServer((q, r) => { let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => { queue = queue.then(async () => { const { cmd, rest, opt } = JSON.parse(b), out = []; try { if (cmd === 'reload') { await S.close(); S = await openSim(); S.stays = true; out.push('reloaded'); } else { await S.page.evaluate(() => window.__hold(false)); await JOBS[cmd](S, rest, opt, (t) => out.push(t)); } } catch (e) { out.push('FAILED ' + e.message.split('\n')[0]); } await S.page.evaluate(() => window.__hold(true)).catch(() => {}); r.end(out.join('\n') + '\n'); }); }); }).listen(+rest[0], '127.0.0.1', () => console.log(`simulator open on ${rest[0]}`));
} else if (opt.via) { if (cmd === 'points' && rest[1] === '-') { const P = photo(rest[0]), c = cams[P.key]; if (!c?.pos) { console.log('no saved camera: give a view'); process.exit(1); } const d = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(...c.quat)); rest[1] = `${c.pos}@${d.add(new THREE.Vector3(...c.pos)).toArray()}/${2 * Math.atan(P.h / 2 / c.f) * 180 / Math.PI}`; }      // (without its tilt to the side)
  process.stdout.write(await (await fetch(`http://127.0.0.1:${opt.via}/`, { method: 'POST', body: JSON.stringify({ cmd, rest, opt }) })).text()); process.exit(0); }
else if (JOBS[cmd]) { const S = await openSim(cmd === 'points' ? 'low' : undefined); await JOBS[cmd](S, rest, opt, console.log); await S.close(); process.exit(0); }
else {
  console.log('commands: points, solve, shot, list, serve (see the top of scripts/match.mjs)'); process.exit(1);
}
