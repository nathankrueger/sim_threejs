// Shader programs compiled while the rig is still being built. Compiling is half of the loading time of a computer, and it used to start only when
// everything stood there, because only then three.js knows what it needs. But every visit of one build needs the same programs: scripts/shaders.mjs
// writes them down after each build (DIR/shaders/*.json), without the parts that do nothing, and here they are handed to the graphics driver in
// the first second; it works on its own threads. When three.js asks for a program, it gets the one that is ready (the hook is put into three.js
// by vite.config.js), found by the fingerprint of the text three.js wrote: a program that differs by a single letter is compiled the normal way.
import { getJSON } from './download.js';
import { attempt } from './attempt.js';
import { fingerprint } from './fingerprint.js';

const ready = new Map(); export const heat = { asked: 0, had: 0, listed: 0, used: new WeakSet(), done: null, drawn: null };
const AHEAD = 11;                                                      // programs on their way at a time: the longest step of building takes about as long as these
// Apple's chips (and others) compile on the processor's own threads and call a program handed over long before it is finished: the eleven were followed by the next
// eleven at once, a hundred and sixty compilers ran on every core, and nothing was left for the desktop (user: "nearly crashed the laptop (spinning beachball)").
// So the programs that are really finished are counted, and never more are at work than half the cores.
let atWork = Math.max(2, Math.min(6, Math.floor((navigator.hardwareConcurrency || 4) / 2)));
/** the rig stands, the page only waits for the shaders now: all cores but one may work (a phone waited 14 s here with two of its cores) */
export const allHands = () => { atWork = Math.max(4, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)); };

// A program that is ready is not finished on Apple's chips: at its first drawing the chip's own code is made of it, for this kind of picture, this blending, this layout of the corners, 20 to
// 200 ms each and one after the other. That used to begin when the whole rig stood there: a new version opened after 18 s on the owner's MacBook, 9.7 of them for this, while the
// chip had nothing to do for the 4 s of building. The list says in which states each program will be used (scripts/drawstates.mjs), so each is drawn here once, a triangle without any size
// into a tiny picture of the same kind, as soon as it is ready, two at a time, while the rig is being built.
function firstDrawings(gl, list, renderer) {
  const vao = gl.createVertexArray(), corners = gl.createBuffer(), rooms = new Map(), units = new Map(), last = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) - 1; let made = false;      // places for pictures from the last one down: three fills them from the first one up, and a picture of another kind it had left in the place refused the drawing
  const room = (T) => { const key = JSON.stringify(T); if (rooms.has(key)) return rooms.get(key); const fb = gl.createFramebuffer(), own = []; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    for (const [at, format, samples] of T) { const r = gl.createRenderbuffer(); own.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, 4, 4); else gl.renderbufferStorage(gl.RENDERBUFFER, format, 4, 4); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); }
    const o = { fb: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE ? fb : null, all: fb, own }; rooms.set(key, o); return o; };
  return {
    /** one program in all its states */
    draw(program, states) {
      if (!made) { made = true; gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, 4096, gl.STATIC_DRAW); }
      const back = []; gl.useProgram(program); for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name, type, size } = gl.getActiveUniform(program, i); if (type < 0x8B5E || (type > 0x8B62 && type < 0x8DC1)) continue; if (!units.has(type)) units.set(type, last - units.size); const at = gl.getUniformLocation(program, name); if (!at) continue; if (size > 1) { const was = new Int32Array(size); for (let q = 0; q < size; q++) { const one = gl.getUniformLocation(program, name.replace(/\[0\]$/, `[${q}]`)); if (one) was[q] = gl.getUniform(program, one); } back.push([at, was]); gl.uniform1iv(at, new Int32Array(size).fill(units.get(type))); } else { back.push([at, gl.getUniform(program, at)]); gl.uniform1i(at, units.get(type)); } }      // pictures of two kinds may not share a place; three may have drawn with it already and remembers where its pictures are: put back below
      gl.bindVertexArray(vao); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, 4, 4);
      for (const k of states) { const [T, blend, mask, cover, layout, mode] = list[k], r = T ? room(T) : null; if (T && !r.fb) continue; gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.fb : null);
        if (blend) { gl.enable(gl.BLEND); gl.blendFuncSeparate(...blend.slice(0, 4)); gl.blendEquationSeparate(blend[4], blend[5]); } else gl.disable(gl.BLEND); gl.colorMask(!!(mask & 1), !!(mask & 2), !!(mask & 4), !!(mask & 8)); cover ? gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE) : gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        gl.bindBuffer(gl.ARRAY_BUFFER, corners); const used = new Set(); let many = false; for (const [i, size, type, norm, stride, offset, divisor, whole] of layout) { used.add(i); gl.enableVertexAttribArray(i); whole ? gl.vertexAttribIPointer(i, size, type, stride, offset) : gl.vertexAttribPointer(i, size, type, !!norm, stride, offset); gl.vertexAttribDivisor(i, divisor); if (divisor) many = true; } for (let i = 0; i < 16; i++) if (!used.has(i)) gl.disableVertexAttribArray(i);
        if (many) gl.drawArraysInstanced(mode, 0, 3, 1); else gl.drawArrays(mode, 0, 3); }
      for (const [at, v] of back) typeof v === 'number' ? gl.uniform1i(at, v) : gl.uniform1iv(at, v);
      gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.useProgram(null); renderer.resetState();
    },
    end() { for (const r of rooms.values()) { gl.deleteFramebuffer(r.all); for (const q of r.own) gl.deleteRenderbuffer(q); } gl.deleteBuffer(corners); gl.deleteVertexArray(vao); },
  };
}

export async function preheat(app) {
  const kind = app.quality === 'mobile' ? 'mobile' : app.quality === 'high' ? 'high' : null, stamp = typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : ''; if (!kind || globalThis.__readyProgram || attempt.level) return;
  const gl = app.renderer.getContext(); gl.getExtension('WEBGL_multi_draw');                      // batches (batch.js); three asks for it later, Safari refuses a shader that names it before
  try { if (localStorage.getItem('noPreheat') === stamp) return; } catch { /* private window */ }
  globalThis.__readyProgram = (g, v, f, a) => { if (g !== gl) return undefined; heat.asked++; const k = fingerprint(v, f, a), p = ready.get(k); if (p) { ready.delete(k); heat.had++; heat.used.add(p.program); } return p; };
  let list; try { list = await getJSON(`/shaders/${kind}.json`, { init: { cache: 'no-cache' }, tries: 2 }); } catch { return; }
  if (list.build !== stamp) return;
  const text = (ids) => { let s = ''; for (let i = 0; i < ids.length; i += 2) for (let k = 0; k < ids[i + 1]; k++) s += (s || k ? '\n' : '') + list.lines[ids[i] + k]; return s; };
  const make = (type, s) => { const q = gl.createShader(type); gl.shaderSource(q, s); gl.compileShader(q); return q; };
  heat.listed = list.programs.length; const clock = performance.now(), queue = list.programs.slice(), out = [], busy = [], linked = [], par = gl.getExtension('KHR_parallel_shader_compile'), signalled = (q) => { const x = gl.clientWaitSync(q, 0, 0); return x !== gl.TIMEOUT_EXPIRED; };
  // about half a second of work at a time: the driver finishes everything it has been given before the browser may draw again, the loading screen too
  heat.done = (async () => { while (queue.length) {
    while (out.length && signalled(out[0])) gl.deleteSync(out.shift());
    if (par) for (let i = busy.length; i--;) if (gl.getProgramParameter(busy[i], par.COMPLETION_STATUS_KHR)) { linked.push(busy[i]); busy.splice(i, 1); }
    while (queue.length && out.length < AHEAD && busy.length < atWork) {
      const [k, v, f, a, states] = queue.shift(), program = gl.createProgram(), vertexShader = make(gl.VERTEX_SHADER, text(v)), fragmentShader = make(gl.FRAGMENT_SHADER, text(f));
      gl.attachShader(program, vertexShader); gl.attachShader(program, fragmentShader); if (a) gl.bindAttribLocation(program, 0, a); gl.linkProgram(program); ready.set(k, { program, vertexShader, fragmentShader }); program.__states = states; if (par) busy.push(program); out.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); gl.flush();
    }
    await new Promise((r) => setTimeout(r, 4)); }
    console.info(`[preheat] ${list.programs.length} programs handed over in ${((performance.now() - clock) / 1000).toFixed(1)} s`); })();
  if (par && list.states && !new URLSearchParams(location.search).has('nodraw')) heat.drawn = (async () => { // each finished by drawing it once
    const first = firstDrawings(gl, list.states, app.renderer), way = []; let left = list.programs.length, worst = 0, n = 0;
    try { while (left > 0 && performance.now() - clock < 40000) {
      while (way.length && signalled(way[0][0])) { const [q, t] = way.shift(); gl.deleteSync(q); worst = Math.max(worst, performance.now() - t); }
      if (!queue.length) for (let i = busy.length; i--;) if (gl.getProgramParameter(busy[i], par.COMPLETION_STATUS_KHR)) { linked.push(busy[i]); busy.splice(i, 1); }
      if (!way.length) for (let k = 0; k < 2 && linked.length; k++) { const p = linked.shift(); left--; if (!gl.isProgram(p) || !p.__states?.length || !gl.getProgramParameter(p, gl.LINK_STATUS)) { k--; continue; } n++; first.draw(p, p.__states); way.push([gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), performance.now()]); gl.flush(); }
      await new Promise((r) => setTimeout(r, 4)); }
    } catch (e) { console.warn('[preheat] first drawings:', e.message); } finally { first.end(); app.renderer.resetState(); }
    (app.loadNotes ||= {}).firstDrawings = [n, Math.round(performance.now() - clock), Math.round(worst)]; console.info(`[preheat] ${n} programs drawn once after ${((performance.now() - clock) / 1000).toFixed(1)} s, the longest pair took ${worst.toFixed(0)} ms`); })();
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
