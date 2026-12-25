// The page times its own opening and tells the server it came from, which writes one line per visit into a file on its own disk (scripts/serve.py --reports FILE; a
// server without that keeps nothing). Every device compiles shaders and moves pictures at its own pace: this is the only way to know why a
// MacBook or an iPhone takes long. What is sent: when each step began, every moment the screen stood still, how long the shaders took, the browser's and the
// graphics chip's names, the size of the window, the pictures per second just after and what one costs; later on the same numbers every five seconds (diary). Nothing about who or where.
import { heat } from './preheat.js';
import { arrivals } from './download.js';
import { allLights } from './lights.js';
const lit = () => { try { return allLights().filter((l) => l.on); } catch { return []; } };

const id = Math.random().toString(36).slice(2, 10), steps = [], still = []; let last = performance.now(), frames = 0, over = false;
const now = () => Math.round(performance.now());
/** main.js: a step of loading begins */
export function step(name) { const n = name.replace(/ [\d.]+ of.*/, ''); if (steps[steps.length - 1]?.[1] !== n) { steps.push([now(), n]); if (steps.length === 2) send(null, 'begun'); } }
const watch = (t) => { if (document.visibilityState === 'visible' && t - last > 200) still.push([Math.round(last), Math.round(t - last)]); last = t; frames++; if (!over) requestAnimationFrame(watch); };
requestAnimationFrame(watch); document.addEventListener('visibilitychange', () => { last = performance.now(); });

let kept = false; /** does the server keep the log at all? */
export const heard = () => kept;
/** something else for the log (bench.js) */
export const tell = (app, when, more) => send(app, when, more);
function send(app, when, more = {}) {
  const n = performance.getEntriesByType('navigation')[0], res = performance.getEntriesByType('resource'), gl = app?.renderer.getContext(), info = gl?.getExtension('WEBGL_debug_renderer_info');
  const o = { id, when, at: now(), build: typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : '', kind: n?.type, steps, still, files: res.length, came: arrivals(), mb: +(res.reduce((s, r) => s + (r.transferSize || 0), 0) / 1e6).toFixed(1), lastFile: Math.round(Math.max(0, ...res.map((r) => r.responseEnd))), cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory,
    window: [innerWidth, innerHeight, devicePixelRatio], browser: navigator.userAgent, search: location.search.replace(/key=[^&]*/, ''), ...more };
  if (app) Object.assign(o, { chip: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '', quality: app.quality, scale: app.renderer.getPixelRatio(), programs: app.renderer.info.programs.length, ready: heat.had, asked: heat.asked, opened: window.__loadSeconds, frames, timing: app.loadNotes, laps: when === 'open' ? performance.getEntriesByType('mark').filter((m) => m.name.startsWith('lap ')).map((m) => [m.name.slice(4), Math.round(m.startTime)]) : undefined });      // laps: every stage of main.js
  try { fetch('/report', { method: 'POST', body: JSON.stringify(o), keepalive: true, headers: { 'Content-Type': 'text/plain' } }).then((r) => { if (r.headers.get('x-kept')) kept = true; }).catch(() => {}); } catch { /* not worth a word */ }
}
/** What a picture costs on this device, over the first quarter of a minute: the page's own time per picture, the chip's (where the browser tells), how many were really drawn, how big, from where */
function cost(app) {
  const gl = app.renderer.getContext(), c = app.composer, draw = c.render, own = [], chip = [], asked = [], T = gl.getExtension('EXT_disjoint_timer_query_webgl2'), G = app.gtao, steps = {}; let n = 0;
  // every third picture one thing is timed (the browser's clocks cannot be nested): the whole of it, or one step, in turns
  const STEPS = [null, ...c.passes.map((p, i) => [i, p, 'render']).filter(([, p]) => p.enabled), ...(G ? [['small', 'smallMat'], ['normals', 'normalMat'], ['search', 'gtaoMaterial'], ['smooth', 'pdMaterial'], ['apply', 'lastMat']].map(([k, m]) => [k, G, '_renderPass', m]) : [])];
  c.render = function (dt) {
    const time = T && n % 3 === 0 && asked.length < 6 ? gl.createQuery() : null, what = STEPS[Math.floor(n++ / 3) % STEPS.length], t = performance.now(); let back = null;
    if (time) { if (!what) gl.beginQuery(T.TIME_ELAPSED_EXT, time); else { const [, o, f, m] = what, was = Object.prototype.hasOwnProperty.call(o, f) ? o[f] : null, run = o[f]; o[f] = function (...z) { if (m && z[1] !== o[m]) return run.apply(this, z); gl.beginQuery(T.TIME_ELAPSED_EXT, time); try { return run.apply(this, z); } finally { gl.endQuery(T.TIME_ELAPSED_EXT); back.used = true; } }; back = () => { if (was) o[f] = was; else delete o[f]; }; } }
    try { return draw.call(this, dt); } finally {
      if (time) { if (!what) gl.endQuery(T.TIME_ELAPSED_EXT); else back(); if (!what || back.used) asked.push([time, what ? what[0] : 'all']); else gl.deleteQuery(time); }
      own.push(performance.now() - t); while (asked.length && gl.getQueryParameter(asked[0][0], gl.QUERY_RESULT_AVAILABLE)) { const [q, k] = asked.shift(); if (!gl.getParameter(T.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; k === 'all' ? chip.push(ms) : (steps[k] ||= []).push(ms); } gl.deleteQuery(q); } }
  };
  return () => { c.render = draw; for (const [q] of asked) gl.deleteQuery(q); const at = (a, k) => (a.length ? +a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * k))].toFixed(1) : null), I = app.renderer.info.render;
    return { drawn: own.length, page: [at(own, 0.5), at(own, 0.95)], chip: [at(chip, 0.5), at(chip, 0.95)], steps: Object.fromEntries(Object.entries(steps).map(([k, l]) => [k, at(l, 0.5)])), calls: I.calls, triangles: I.triangles, pixels: [gl.drawingBufferWidth, gl.drawingBufferHeight], room: app.zoneOf?.(app.camera.getWorldPosition(new app.camera.position.constructor())), hour: app.timeOfDay }; };
}
/** While you go round: every five seconds in which something was drawn all the time, one line of numbers: seconds since opening, how long a picture took (middle, slow ones), the page's own part of it,
 *  draw calls, thousand triangles, size of the picture, outdoors / camper / cab, separate pieces in those calls, lamps lit, pictures in which something moved, the buffers' width, tiles of the sharp still picture, and what kept it from resting (still.js), the two most frequent reasons with their number of pictures. Sent every two minutes and when the page is left: which places are slow on a real device, and what they have in common */
function diary(app) {
  const c = app.composer, draw = c.render, info = app.renderer.info, I = info.render, gl = app.renderer.getContext(), L = []; let gaps = [], own = [], before = 0, start = performance.now(), sent = 0, calls = [], tris = [], parts = [], P = app.batch?.order || { sent: 0 }, alive = 0, whys = {}, tiles = 0;
  const at = (a, k) => +a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * k))].toFixed(1), post = () => { if (L.length > sent) { send(app, 'diary', { diary: L.slice(sent) }); sent = L.length; } };
  c.render = function (dt) {
    const t = performance.now(); if (before && t - before < 250) gaps.push(t - before); before = t; const mine = info.autoReset; info.autoReset = false; if (mine) info.reset(); const c0 = I.calls, t0 = I.triangles, p0 = P.sent; if (app.moving) alive++; const w = app.still?.now; if (w) whys[w] = (whys[w] || 0) + 1; if (app.sharp?.busy || app.camera.view?.enabled) tiles++; try { return draw.call(this, dt); } finally { info.autoReset = mine; own.push(performance.now() - t); calls.push(I.calls - c0); tris.push((I.triangles - t0) / 1e3); parts.push(P.sent - p0);
      if (t - start > 5000) { if (gaps.reduce((p, q) => p + q, 0) > 4000 && L.length < 400) L.push([Math.round(t / 1000), at(gaps, 0.5), at(gaps, 0.95), at(own, 0.5), at(calls, 0.5), Math.round(at(tris, 0.5)), gl.drawingBufferWidth, gl.drawingBufferHeight, app.zoneOf?.(app.camera.getWorldPosition(new app.camera.position.constructor())) ?? 0, at(parts, 0.5), [...lit()].length, alive, Math.round(c.readBuffer.width), tiles, ...Object.entries(whys).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k, v]) => `${v} ${k.slice(0, 44)}`)]); gaps = []; own = []; start = t; calls = []; tris = []; parts = []; alive = 0; whys = {}; tiles = 0; } }
  };
  setInterval(post, 120000); addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') post(); });
}
/** the page is open: once now, once after the first quarter of a minute (freezes right after opening belong to it) */
export function report(app) { send(app, 'open'); const f0 = frames, t0 = performance.now(), end = cost(app); setTimeout(() => { over = true; try { (app.loadNotes ||= {}).cost = end(); } catch (e) { console.warn('[report]', e.message); } app.fps = +((frames - f0) / (performance.now() - t0) * 1000).toFixed(1); (app.loadNotes ||= {}).fps = app.fps; send(app, 'after 15 s'); try { diary(app); } catch (e) { console.warn('[report]', e.message); } import('./measure.js').then((m) => m.quietly(app)).catch(() => {}); }, 15000); }
