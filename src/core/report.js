// The page times its own opening and tells the server it came from, which writes one line per visit into a file on its own disk (scripts/serve.py --reports FILE; a
// server without that answers 404, and nothing is kept). Every device compiles shaders and moves pictures at its own pace: this is the only way to know why a
// MacBook or an iPhone takes long. What is sent: when each step began, every moment the screen stood still, how long the shaders took, the browser's and the
// graphics chip's names, the size of the window, the pictures per second just after. Nothing about who, where, or what was looked at.
import { heat } from './preheat.js';

const id = Math.random().toString(36).slice(2, 10), steps = [], still = []; let last = performance.now(), frames = 0, over = false;
const now = () => Math.round(performance.now());
/** main.js: a step of loading begins */
export function step(name) { const n = name.replace(/ [\d.]+ of.*/, ''); if (steps[steps.length - 1]?.[1] !== n) { steps.push([now(), n]); if (steps.length === 2) send(null, 'begun'); } }
const watch = (t) => { if (document.visibilityState === 'visible' && t - last > 200) still.push([Math.round(last), Math.round(t - last)]); last = t; frames++; if (!over) requestAnimationFrame(watch); };
requestAnimationFrame(watch); document.addEventListener('visibilitychange', () => { last = performance.now(); });

function send(app, when) {
  const n = performance.getEntriesByType('navigation')[0], res = performance.getEntriesByType('resource'), gl = app?.renderer.getContext(), info = gl?.getExtension('WEBGL_debug_renderer_info');
  const o = { id, when, at: now(), build: typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : '', kind: n?.type, steps, still, files: res.length, mb: +(res.reduce((s, r) => s + (r.transferSize || 0), 0) / 1e6).toFixed(1), lastFile: Math.round(Math.max(0, ...res.map((r) => r.responseEnd))), cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory,
    window: [innerWidth, innerHeight, devicePixelRatio], browser: navigator.userAgent, search: location.search.replace(/key=[^&]*/, '') };
  if (app) Object.assign(o, { chip: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '', quality: app.quality, scale: app.renderer.getPixelRatio(), programs: app.renderer.info.programs.length, ready: heat.had, asked: heat.asked, opened: window.__loadSeconds, frames, timing: app.loadNotes });
  try { fetch('/report', { method: 'POST', body: JSON.stringify(o), keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {}); } catch { /* not worth a word */ }
}
/** the page is open: once now, once after the first quarter of a minute (freezes right after opening belong to it) */
export function report(app) { send(app, 'open'); const f0 = frames, t0 = performance.now(); setTimeout(() => { over = true; app.fps = +((frames - f0) / (performance.now() - t0) * 1000).toFixed(1); (app.loadNotes ||= {}).fps = app.fps; send(app, 'after 15 s'); }, 15000); }
