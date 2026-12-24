// Shader programs compiled while the rig is still being built. Compiling is half of the loading time of a computer, and it used to start only when
// everything stood there, because only then three.js knows what it needs. But every visit of one build needs the same programs: scripts/shaders.mjs
// writes them down after each build (DIR/shaders/*.json), without the parts that do nothing, and here they are handed to the graphics driver in
// the first second; it works on its own threads. When three.js asks for a program, it gets the one that is ready (the hook is put into three.js
// by vite.config.js), found by the fingerprint of the text three.js wrote: a program that differs by a single letter is compiled the normal way.
import { getJSON } from './download.js';
import { attempt } from './attempt.js';
import { fingerprint } from './fingerprint.js';

const ready = new Map(); export const heat = { asked: 0, had: 0, listed: 0, used: new WeakSet(), done: null };
const AHEAD = 11;                                                      // programs on their way at a time: the longest step of building takes about as long as these
// Apple's chips (and others) compile on the processor's own threads and call a program handed over long before it is finished: the eleven were followed by the next
// eleven at once, a hundred and sixty compilers ran on every core, and nothing was left for the desktop (user: "nearly crashed the laptop (spinning beachball)").
// So the programs that are really finished are counted, and never more are at work than half the cores.
let atWork = Math.max(2, Math.min(6, Math.floor((navigator.hardwareConcurrency || 4) / 2)));
/** the rig stands, the page only waits for the shaders now: all cores but one may work (a phone waited 14 s here with two of its cores) */
export const allHands = () => { atWork = Math.max(4, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)); };

export async function preheat(app) {
  const kind = app.quality === 'mobile' ? 'mobile' : app.quality === 'high' ? 'high' : null, stamp = typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : ''; if (!kind || globalThis.__readyProgram || attempt.level) return;
  const gl = app.renderer.getContext(); gl.getExtension('WEBGL_multi_draw');                      // batches (batch.js); three asks for it later, Safari refuses a shader that names it before
  try { if (localStorage.getItem('noPreheat') === stamp) return; } catch { /* private window */ }
  globalThis.__readyProgram = (g, v, f, a) => { if (g !== gl) return undefined; heat.asked++; const k = fingerprint(v, f, a), p = ready.get(k); if (p) { ready.delete(k); heat.had++; heat.used.add(p.program); } return p; };
  let list; try { list = await getJSON(`/shaders/${kind}.json`, { init: { cache: 'no-cache' }, tries: 2 }); } catch { return; }
  if (list.build !== stamp) return;
  const text = (ids) => { let s = ''; for (let i = 0; i < ids.length; i += 2) for (let k = 0; k < ids[i + 1]; k++) s += (s || k ? '\n' : '') + list.lines[ids[i] + k]; return s; };
  const make = (type, s) => { const q = gl.createShader(type); gl.shaderSource(q, s); gl.compileShader(q); return q; };
  heat.listed = list.programs.length; const clock = performance.now(), queue = list.programs.slice(), out = [], busy = [], par = gl.getExtension('KHR_parallel_shader_compile'), signalled = (q) => { const x = gl.clientWaitSync(q, 0, 0); return x !== gl.TIMEOUT_EXPIRED; };
  // about half a second of work at a time: the driver finishes everything it has been given before the browser may draw again, the loading screen too
  heat.done = (async () => { while (queue.length) {
    while (out.length && signalled(out[0])) gl.deleteSync(out.shift());
    if (par) for (let i = busy.length; i--;) if (gl.getProgramParameter(busy[i], par.COMPLETION_STATUS_KHR)) busy.splice(i, 1);
    while (queue.length && out.length < AHEAD && busy.length < atWork) {
      const [k, v, f, a] = queue.shift(), program = gl.createProgram(), vertexShader = make(gl.VERTEX_SHADER, text(v)), fragmentShader = make(gl.FRAGMENT_SHADER, text(f));
      gl.attachShader(program, vertexShader); gl.attachShader(program, fragmentShader); if (a) gl.bindAttribLocation(program, 0, a); gl.linkProgram(program); ready.set(k, { program, vertexShader, fragmentShader }); if (par) busy.push(program); out.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); gl.flush();
    }
    await new Promise((r) => setTimeout(r, 4)); }
    console.info(`[preheat] ${list.programs.length} programs handed over in ${((performance.now() - clock) / 1000).toFixed(1)} s`); })();
}

/** A device refused programs of the list: never again with this build, and load the page once more, now compiling the normal way. */
export function preheatFailed(app, bad) {
  if (!bad.some((p) => heat.used.has(p.program))) return false; console.warn('[preheat] refused by this device: loading again without the list');
  try { if (localStorage.getItem('noPreheat') === __BUILD_STAMP__) return false; localStorage.setItem('noPreheat', __BUILD_STAMP__); if (localStorage.getItem('noPreheat') !== __BUILD_STAMP__) return false; } catch { return false; } location.reload(); return true;
}

/** a while after the page has opened (the first pictures, shadows and reflections still ask for a good part of the list: thrown away right at the opening, they were
 *  compiled a second time, and an iPhone stood still for 9 s): tidy up, and remember a device for which the list is no use (its programs differ), so the next visit does not compile twice */
export function preheatDone(app) {
  if (!heat.listed) return; const gl = app.renderer.getContext();
  for (const p of ready.values()) { gl.deleteProgram(p.program); gl.deleteShader(p.vertexShader); gl.deleteShader(p.fragmentShader); } ready.clear();
  console.info(`[preheat] ${heat.had} of ${heat.asked} shader programs were ready`);
  if (heat.had < heat.asked / 2) try { localStorage.setItem('noPreheat', __BUILD_STAMP__); } catch { /* private window */ }
}

/** Pictures (labels, prints, wood) are painted on canvases kept in ordinary memory: a canvas on the graphics chip has to wait for the shader
 *  programs whenever its pixels are read back. Imported first in main.js. */
const get = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (kind, o) { return get.call(this, kind, kind === '2d' ? { willReadFrequently: true, ...o } : o); };
