// Shader programs compiled while the rig is still being built. Compiling is half of the loading time of a computer, and it used to start only when
// everything stood there, because only then three.js knows what it needs. But every visit of one build needs the same programs: scripts/shaders.mjs
// writes them down after each build (DIR/shaders/*.json), without the parts that do nothing, and here they are handed to the graphics driver in
// the first second; it works on its own threads. When three.js asks for a program, it gets the one that is ready (the hook is put into three.js
// by vite.config.js), found by the fingerprint of the text three.js wrote: a program that differs by a single letter is compiled the normal way.
import { getJSON } from './download.js';
import { fingerprint } from './fingerprint.js';

const ready = new Map(); export const heat = { asked: 0, had: 0, listed: 0 };

export async function preheat(app) {
  const kind = app.quality === 'mobile' ? 'mobile' : app.quality === 'high' ? 'high' : null, stamp = typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : ''; if (!kind || globalThis.__readyProgram) return;
  const gl = app.renderer.getContext(), skip = 'noPreheat';
  try { if (localStorage.getItem(skip) === stamp) return; } catch { /* private window */ }
  globalThis.__readyProgram = (g, v, f, a) => { if (g !== gl) return undefined; heat.asked++; const k = fingerprint(v, f, a), p = ready.get(k); if (p) { ready.delete(k); heat.had++; } return p; };
  let list; try { list = await getJSON(`/shaders/${kind}.json`, { init: { cache: 'no-cache' }, tries: 2 }); } catch { return; }
  if (list.build !== stamp) return;
  const text = (ids) => { let s = ''; for (let i = 0; i < ids.length; i += 2) for (let k = 0; k < ids[i + 1]; k++) s += (s || k ? '\n' : '') + list.lines[ids[i] + k]; return s; };
  const make = (type, s) => { const q = gl.createShader(type); gl.shaderSource(q, s); gl.compileShader(q); return q; };
  heat.listed = list.programs.length; const clock = performance.now();
  for (const [k, v, f, a] of list.programs) {
    const vs = text(v), fs = text(f), program = gl.createProgram(), vertexShader = make(gl.VERTEX_SHADER, vs), fragmentShader = make(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(program, vertexShader); gl.attachShader(program, fragmentShader); if (a) gl.bindAttribLocation(program, 0, a); gl.linkProgram(program); ready.set(k, { program, vertexShader, fragmentShader }); gl.flush();      // one at a time: the loading screen gets its turn in between
  }
  console.info(`[preheat] ${list.programs.length} programs handed over in ${(performance.now() - clock).toFixed(0)} ms`);
}

/** when the page is open: tidy up, and remember a device for which the list is no use (its programs differ), so the next visit does not compile twice */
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
