// Shader programs compiled while the rig is still being built. Compiling is half of the loading time of a computer, and it used to start only when
// everything stood there, because only then three.js knows what it needs. But every visit of one build needs the same programs: scripts/shaders.mjs
// writes them down after each build (DIR/shaders/*.json), without the parts that do nothing, and here they are handed to the graphics driver in
// the first second; it works on its own threads. When three.js asks for a program, it gets the one that is ready (the hook is put into three.js
// by vite.config.js), found by the fingerprint of the text three.js wrote: a program that differs by a single letter is compiled the normal way.
import { getJSON } from './download.js';
import { attempt } from './attempt.js';
import { fingerprint } from './fingerprint.js';

const ready = new Map(), early = new WeakSet(); export const heat = { compiling: false,      // early: three took them to draw with at once; from `compiling` on it takes all the others, and draws with none before the warm-up
  asked: 0, had: 0, listed: 0, through: 0, used: new WeakSet(), done: null, drawn: null };
// An iPhone and Safari on an iPad: the loading screen is drawn by another program there and does not stand still while shaders are made, so the turns are not needed: programs are translated and
// finished at the same time, and enough is handed over to fill the seconds in which the page builds a part and cannot hand over anything (iPhone, 2026-12-25: 8 of 16 s were spent waiting for
// shaders after the rig stood there, and while it was built next to nothing had been done).
const POCKET = /Apple/.test(navigator.vendor || '') && navigator.maxTouchPoints > 1 && !new URLSearchParams(location.search).has('turns');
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
/** Is the chip through with what it was given up to here? A fence or a plain question makes Chrome wait until everything before it is done: while shaders were being finished the page stood
 *  still for up to 0.9 s at a time, and building took 7.5 s instead of 3.5 on the owner's MacBook. The answer to a counting query lies in the page's own memory: nobody waits. */
const marker = (gl) => { const q = gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, q); gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); gl.flush(); return q; };
const passed = (gl, q) => { if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return false; gl.deleteQuery(q); return true; };

/** the pictures a program asks for: [name, kind, how many (0: not a row)]. Read from its text; asked from the driver, that would be a question for every value it has */
const picturesIn = (t) => [...t.matchAll(/uniform\s+(?:(?:highp|mediump|lowp)\s+)?([iu]?sampler\w+)\s+([^;]+);/g)].flatMap(([, kind, names]) => names.split(',').map((q) => { const [, name, n] = q.match(/(\w+)\s*(?:\[\s*(\w+)\s*\])?/); return [name, kind, n ? +(/^\d+$/.test(n) ? n : t.match(new RegExp(`#define\\s+${n}\\s+(\\d+)`))?.[1] || 1) : 0]; }));

function firstDrawings(gl, list, renderer) {
  const vao = gl.createVertexArray(), corners = gl.createBuffer(), rooms = new Map(), units = new Map(), last = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) - 1; let made = false;      // places for pictures from the last one down: three fills them from the first one up, and a picture of another kind it had left in the place refused the drawing
  const room = (T) => { const key = JSON.stringify(T); if (rooms.has(key)) return rooms.get(key); const fb = gl.createFramebuffer(), own = []; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    for (const [at, format, samples] of T) { const r = gl.createRenderbuffer(); own.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, 4, 4); else gl.renderbufferStorage(gl.RENDERBUFFER, format, 4, 4); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); }
    const o = { fb: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE ? fb : null, all: fb, own }; rooms.set(key, o); return o; };
  return {
    /** one program in all its states */
    draw(program) {
      if (!made) { made = true; gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, 4096, gl.STATIC_DRAW); }
      gl.useProgram(program); for (const [name, type, size] of program.__pictures) { const at = gl.getUniformLocation(program, size ? name + '[0]' : name); if (!at) continue; if (!units.has(type)) units.set(type, last - units.size); size ? gl.uniform1iv(at, new Int32Array(size).fill(units.get(type))) : gl.uniform1i(at, units.get(type)); }      // pictures of two kinds may not share a place. (three tells every program where its pictures are when it first draws with it)
      gl.bindVertexArray(vao); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, 4, 4);
      for (const k of program.__states) { const [T, blend, mask, cover, layout, mode] = list[k], r = T ? room(T) : null; if (T && !r.fb) continue; gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.fb : null);
        if (blend) { gl.enable(gl.BLEND); gl.blendFuncSeparate(...blend.slice(0, 4)); gl.blendEquationSeparate(blend[4], blend[5]); } else gl.disable(gl.BLEND); gl.colorMask(!!(mask & 1), !!(mask & 2), !!(mask & 4), !!(mask & 8)); cover ? gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE) : gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        gl.bindBuffer(gl.ARRAY_BUFFER, corners); const used = new Set(); let many = false; for (const [i, size, type, norm, stride, offset, divisor, whole] of layout) { used.add(i); gl.enableVertexAttribArray(i); whole ? gl.vertexAttribIPointer(i, size, type, stride, offset) : gl.vertexAttribPointer(i, size, type, !!norm, stride, offset); gl.vertexAttribDivisor(i, divisor); if (divisor) many = true; } for (let i = 0; i < 16; i++) if (!used.has(i)) gl.disableVertexAttribArray(i);
        if (many) gl.drawArraysInstanced(mode, 0, 3, 1); else gl.drawArrays(mode, 0, 3); }
      gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.useProgram(null); renderer.resetState();
    },
    end() { for (const r of rooms.values()) { gl.deleteFramebuffer(r.all); for (const q of r.own) gl.deleteRenderbuffer(q); } gl.deleteBuffer(corners); gl.deleteVertexArray(vao); },
  };
}

export async function preheat(app) {
  const kind = app.quality === 'mobile' ? 'mobile' : app.quality === 'high' ? 'high' : null, stamp = typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : ''; if (!kind || globalThis.__readyProgram || attempt.careful) return;
  const gl = app.renderer.getContext(); gl.getExtension('WEBGL_multi_draw');                      // batches (batch.js); three asks for it later, Safari refuses a shader that names it before
  try { if (localStorage.getItem('noPreheat') === stamp) return; } catch { /* private window */ }
  globalThis.__readyProgram = (g, v, f, a) => { if (g !== gl) return undefined; heat.asked++; const k = fingerprint(v, f, a), p = ready.get(k); if (p) { ready.delete(k); heat.had++; heat.used.add(p.program); if (!heat.compiling) early.add(p.program); } return p; };
  let list; try { list = await getJSON(`/shaders/${kind}.json`, { init: { cache: 'no-cache' }, tries: 2 }); } catch { return; }
  if (list.build !== stamp || heat.compiling) return;      // compiling: on a slow line the list can come after the rig stands, and three compiles everything by itself already. Twice would take an old computer minutes
  const text = (ids) => { let s = ''; for (let i = 0; i < ids.length; i += 2) for (let k = 0; k < ids[i + 1]; k++) s += (s || k ? '\n' : '') + list.lines[ids[i] + k]; return s; };
  const make = (type, s) => { const q = gl.createShader(type); gl.shaderSource(q, s); gl.compileShader(q); return q; };
  if (list.bent?.length) heat.more = second(gl, list.bent, text, make);
  heat.listed = list.programs.length; if (attempt.level) for (const q of list.states || []) for (const T of q[0] || []) T[2] = 0;      // no smoothed edges there: other surfaces than those written down
  const clock = performance.now(), queue = list.programs.slice(), out = [], busy = [], linked = [], par = gl.getExtension('KHR_parallel_shader_compile');
  const drawing = par && list.states && !new URLSearchParams(location.search).has('nodraw'), first = drawing ? firstDrawings(gl, list.states, app.renderer) : null, way = [], took = []; let handed, drawn, worst = 0, n = 0, free = 0; heat.done = new Promise((r) => { handed = r; }); if (drawing) heat.drawn = new Promise((r) => { drawn = r; });
  // about half a second of work at a time: the driver finishes everything it has been given before the browser may draw again, the loading screen too. And a program is only drawn when
  // the chip has nothing else to do: then the two questions that have to be asked about it are answered at once
  (async () => { try { while (queue.length || (drawing && (busy.length || linked.length || way.length) && performance.now() - clock < 40000)) {
    while (out.length && passed(gl, out[0])) { out.shift(); if (!par) heat.through++; } while (way.length && passed(gl, way[0][0])) { const [, t, p] = way.shift(), now = performance.now(), ms = Math.round(now - Math.max(t, free)); free = now; worst = Math.max(worst, ms); took.push([ms, p.__at, p.__states.length]); }
    if (par) for (let i = busy.length; i--;) if (gl.getProgramParameter(busy[i], par.COMPLETION_STATUS_KHR)) { heat.through++; if (drawing) linked.push(busy[i]); busy.splice(i, 1); }
    if (linked.length && (POCKET ? way.length < 8 : !out.length && !way.length)) for (let k = 0; k < (POCKET ? 6 : 2) && linked.length;) { const p = linked.shift(); if (!p.__states?.length || early.has(p) || !gl.getProgramParameter(p, gl.LINK_STATUS)) continue; first.draw(p); way.push([marker(gl), performance.now(), p]); n++; k++; }
    while (queue.length && (POCKET ? linked.length < 16 && busy.length < 10 : linked.length < 4 && !way.length && out.length < AHEAD && busy.length < atWork)) {
      const [k, v, f, a, states] = queue.shift(), program = gl.createProgram(), V = text(v), F = text(f), vertexShader = make(gl.VERTEX_SHADER, V), fragmentShader = make(gl.FRAGMENT_SHADER, F);
      gl.attachShader(program, vertexShader); gl.attachShader(program, fragmentShader); if (a) gl.bindAttribLocation(program, 0, a); gl.linkProgram(program); ready.set(k, { program, vertexShader, fragmentShader }); if (drawing) { program.__states = states; program.__at = list.programs.length - queue.length - 1; program.__pictures = picturesIn(V + '\n' + F); } if (par) busy.push(program); out.push(marker(gl));
    }
    if (!queue.length && handed) { handed(); handed = null; console.info(`[preheat] ${list.programs.length} programs handed over in ${((performance.now() - clock) / 1000).toFixed(1)} s`); }
    await new Promise((r) => setTimeout(r, 4)); }
  } catch (e) { console.warn('[preheat]', e.message); } finally {
    handed?.(); if (drawing) { first.end(); app.renderer.resetState(); (app.loadNotes ||= {}).together = POCKET; app.loadNotes.firstDrawings = [n, Math.round(performance.now() - clock), Math.round(worst)]; app.loadNotes.finishing = [took.reduce((q, [ms]) => q + ms, 0), ...took.sort((a, b) => b[0] - a[0]).slice(0, 24)];      // [all together, then the longest: ms, place in the build's list, ways it is drawn]
    console.info(`[preheat] ${n} programs drawn once after ${((performance.now() - clock) / 1000).toFixed(1)} s, the longest took ${worst.toFixed(0)} ms`); drawn(); } } })();
}

/** The list's second set, for a rig that can be bent (precompile.js): (most, calm) hands it to the driver, no more than `most` at a time, and waits with calm() in between; until all are ready. May be called again
 *  while it runs: then both go on together.*/
const mine = new Set();
function second(gl, queue, text, make) {
  const busy = [], par = gl.getExtension('KHR_parallel_shader_compile'); for (const [k] of queue) mine.add(k);
  return async (most, calm) => { while (queue.length || busy.length) {
    for (let i = busy.length; i--;) if (!par || gl.getProgramParameter(busy[i], par.COMPLETION_STATUS_KHR)) busy.splice(i, 1);
    while (queue.length && busy.length < most) { const [k, v, f, a] = queue.shift(), program = gl.createProgram(), vertexShader = make(gl.VERTEX_SHADER, text(v)), fragmentShader = make(gl.FRAGMENT_SHADER, text(f)); gl.attachShader(program, vertexShader); gl.attachShader(program, fragmentShader); if (a) gl.bindAttribLocation(program, 0, a); gl.linkProgram(program); ready.set(k, { program, vertexShader, fragmentShader }); busy.push(program); }
    gl.flush(); await calm(); } };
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
  for (const [k, p] of ready) if (!mine.has(k)) { gl.deleteProgram(p.program); gl.deleteShader(p.vertexShader); gl.deleteShader(p.fragmentShader); ready.delete(k); }
  console.info(`[preheat] ${heat.had} of ${heat.asked} shader programs were ready`);
  if (heat.had < heat.asked / 2) try { localStorage.setItem('noPreheat', __BUILD_STAMP__); } catch { /* private window */ }
}

/** Pictures (labels, prints, wood) are painted on canvases kept in ordinary memory: a canvas on the graphics chip has to wait for the shader
 *  programs whenever its pixels are read back. Imported first in main.js. */
const get = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (kind, o) { return get.call(this, kind, kind === '2d' ? { willReadFrequently: true, ...o } : o); };
