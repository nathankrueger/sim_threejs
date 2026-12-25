// Which part of the main shader is this device's graphics chip slow at? Called by measure.js at rest, once per version, only for a server that keeps the log. The shader that fills most of the picture is
// taken as it stands, with the values and pictures it has at this moment, and drawn over a square of a million pixels beside the screen: whole, and with one part at a time replaced by a constant.
// What a part costs is the difference. The same on the computer the simulator is made on (N ns a pixel here, M there) tells where another chip has its trouble; `count` and `fetch` are two tiny shaders
// that only calculate or only read a picture, for how quick the chip is at this moment at all (laptops slow down on battery).
// Nothing on the screen changes; three's own notes about the state of the chip are thrown away afterwards (resetState).
const SIDE = 1024;

/** the text with the body of a function replaced */
export const body = (f, name, inner) => { const m = new RegExp(`^[a-z]\\w* ${name}\\([^;{]*\\) \\{`, 'm').exec(f); if (!m) return null; const i = m.index + m[0].length; let d = 1, j = i; for (; j < f.length && d; j++) d += f[j] === '{' ? 1 : f[j] === '}' ? -1 : 0; return f.slice(0, i) + ' ' + inner + ' }' + f.slice(j); };
const swap = (f, a, b) => (f.includes(a) ? f.replace(a, b) : null);

export function parts(f) {
  const zone = body(f, 'lzZoneW', 'return w.x > 1000.0 ? 0 : 1;');
  return Object.fromEntries(Object.entries({
    whole: f, light: body(f, 'giIrradiance', 'return vec3( 0.3 ) + n * 0.01;'), mirror: body(f, 'lzProbe', 'return vec3( 0.1 ) + d * 0.01;'), rooms: zone && body(zone, 'lzInWall', 'return 0;'), shadow: body(f, 'getShadow', 'return 0.5 + shadowCoord.x * 0.01;'),
    lamps: swap(f, 'k < 2 + int( lzLampN.x + lzLampN.y )', 'k < 1'), sunlamps: swap(f, 'k < 2 + int( lzLampN.x + lzLampN.y )', 'k < 0'), indirect: body(f, 'RE_IndirectSpecular_Physical', ''), relief: body(f, 'perturbNormalArb', 'return surf_norm;'), lampshade: body(f, 'lzLampShadow', 'return 1.0;'), lampshine: body(f, 'lzLensSpecular', 'return vec3( 0.0 );'), both: ((q) => q && body(q, 'lzLensSpecular', 'return vec3( 0.0 );'))(body(f, 'lzLampShadow', 'return 1.0;')),
    coarse: f.replace(/precision highp float;/, 'precision mediump float;'), nothing: body(f, 'main', 'gl_FragColor = vec4( vViewPosition * 0.1, 1.0 );'),
  }).filter(([, t]) => t));
}
/** a vertex shader that hands a big flat triangle in front of the eye to it: every input under its name, whatever is not known is nought */
export function cover(f) {
  const out = [], set = [], known = { vViewPosition: '-v', vLzView: '-v', vNormal: 'normalize( vec3( 0.2, 0.3, 1.0 ) )', vOneUv: 'P * 2.0', vMapUv: 'P * 2.0', vFogDepth: '-v.z', vWorldPosition: 'v' };
  for (const [, how = '', type, name, n] of f.matchAll(/^((?:centroid|flat|smooth) )?varying (?:highp |mediump )?(\w+) (\w+)(\[ ?\d+ ?\])?;/gm)) { out.push(`${how}out ${type} ${name}${n || ''};`); if (n) for (let i = 0; i < parseInt(n.slice(1)); i++) set.push(`${name}[ ${i} ] = ${type === 'vec4' ? 'vec4( P * 0.2 + 0.5, 0.5, 1.0 )' : type + '( 0 )'};`); else set.push(`${name} = ${known[name] || `${type}( 0 )`};`); }
  return `#version 300 es\nprecision highp float;\nprecision highp int;\n${out.join('\n')}\nvoid main() { vec2 P = vec2( gl_VertexID == 1 ? 3.0 : - 1.0, gl_VertexID == 2 ? 3.0 : - 1.0 ); vec3 v = vec3( P * vec2( 0.7, 0.45 ), - 0.8 );\n${set.join('\n')}\ngl_Position = vec4( P, 0.0, 1.0 ); }`;
}

export async function shaderCost(app, stopped = () => false) {
  const r = app.renderer, gl = r.getContext(), c = app.composer, KHR = gl.getExtension('KHR_parallel_shader_compile'), wait = (ms) => new Promise((k) => setTimeout(k, ms)), line = [], bell = new MessageChannel(), soon = () => new Promise((k) => { line.push(k); bell.port2.postMessage(0); }); bell.port1.onmessage = () => line.shift()?.();      // (a timer comes back after 4 ms at the earliest, a message at once)
  // the drawing during which the shader is in use is caught, for its values and pictures
  const uses = new Map(); let now = null, want = null, got = null; const own = {}, DRAWS = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'], multi = gl.getExtension('WEBGL_multi_draw');
  const KINDS = { [gl.SAMPLER_2D]: [gl.TEXTURE_2D, gl.TEXTURE_BINDING_2D], [gl.SAMPLER_2D_SHADOW]: [gl.TEXTURE_2D, gl.TEXTURE_BINDING_2D], [gl.SAMPLER_CUBE]: [gl.TEXTURE_CUBE_MAP, gl.TEXTURE_BINDING_CUBE_MAP], [gl.SAMPLER_3D]: [gl.TEXTURE_3D, gl.TEXTURE_BINDING_3D], [gl.SAMPLER_2D_ARRAY]: [gl.TEXTURE_2D_ARRAY, gl.TEXTURE_BINDING_2D_ARRAY] };
  const catchIt = (p) => { const V = [], T = [], unit = gl.getParameter(gl.ACTIVE_TEXTURE); for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i), base = u.name.replace(/\[0\]$/, ''); for (let k = 0; k < u.size; k++) { const n = u.size > 1 || u.name.endsWith('[0]') ? `${base}[${k}]` : u.name, at = gl.getUniformLocation(p, n); if (!at) continue; const v = gl.getUniform(p, at); V.push([n, u.type, v]); const s = KINDS[u.type]; if (s) { gl.activeTexture(gl.TEXTURE0 + v); T.push([v, s[0], gl.getParameter(s[1])]); } } } gl.activeTexture(unit); return { V, T }; };
  const onDraw = () => { if (want && now === want && !got) got = catchIt(now); uses.set(now, (uses.get(now) || 0) + 1); }, wrap = (o, k) => { const f = o[k]; own[k] = [o, Object.prototype.hasOwnProperty.call(o, k) ? f : null]; o[k] = function (...a) { onDraw(); return f.apply(this, a); }; };
  const scene = () => { app.mainDepth = c.readBuffer.depthTexture; c.passes[0].render(r, c.writeBuffer, c.readBuffer, 0, false); };
  const use = gl.useProgram; gl.useProgram = function (p) { now = p; return use.call(this, p); }; for (const k of DRAWS) wrap(gl, k); if (multi) for (const k of ['multiDrawElementsWEBGL', 'multiDrawArraysWEBGL']) wrap(multi, k);
  let text = '';
  try { r.resetState(); scene(); const list = [...uses].filter(([p]) => p).map(([p, n]) => [p, n, gl.getShaderSource(gl.getAttachedShaders(p).find((s) => gl.getShaderParameter(s, gl.SHADER_TYPE) === gl.FRAGMENT_SHADER))]).filter(([, , t]) => /lzZoneW\(/.test(t) && !/discard;/.test(t)).sort((a, b) => b[1] - a[1]); if (!list.length) { console.info('[shader cost] nothing to look at', uses.size, [...uses.keys()].slice(0, 4).map((p) => p && gl.getAttachedShaders(p).map((s) => (gl.getShaderSource(s) || '').length).join('+')).join(' ')); return null; } [want, , text] = list[0]; r.resetState(); scene(); }
  finally { gl.useProgram = use; delete gl.useProgram; for (const k in own) { const [o, f] = own[k]; delete o[k]; if (f) o[k] = f; } r.resetState(); }
  if (!got) { console.info('[shader cost] not caught'); return null; }
  const V = parts(text), vert = cover(text), made = {}, mk = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); return q; };
  const small = (main, more = '') => `#version 300 es\nprecision highp float;\n${more}in vec2 q; out vec4 o;\nvoid main() { ${main} }`, flat = '#version 300 es\nout vec2 q; void main() { vec2 P = vec2( gl_VertexID == 1 ? 3.0 : - 1.0, gl_VertexID == 2 ? 3.0 : - 1.0 ); q = P; gl_Position = vec4( P, 0.0, 1.0 ); }';
  const make = (v, f) => { const g = gl.createProgram(), a = mk(gl.VERTEX_SHADER, v), b = mk(gl.FRAGMENT_SHADER, f); gl.attachShader(g, a); gl.attachShader(g, b); gl.linkProgram(g); gl.deleteShader(a); gl.deleteShader(b); return g; };
  for (const k in V) { made[k] = make(vert, V[k]); await wait(5); if (stopped()) break; } made.count = make(flat, small('vec4 a = vec4( q, q.yx ); for ( int i = 0; i < 128; i ++ ) a = a * 1.0001 + a.yzwx * 0.0001; o = a;')); made.fetch = make(flat, small('vec4 a = vec4( 0.0 ); for ( int i = 0; i < 16; i ++ ) a += texture( s, q * 0.5 + float( i ) * 0.013 ); o = a;', 'uniform sampler2D s;\n'));
  const tidy = () => { for (const k in made) gl.deleteProgram(made[k]); };
  try {
    for (const k in made) { for (let i = 0; i < 400 && KHR && !gl.getProgramParameter(made[k], KHR.COMPLETION_STATUS_KHR); i++) { await wait(10); if (stopped()) return null; } if (!gl.getProgramParameter(made[k], gl.LINK_STATUS)) { gl.deleteProgram(made[k]); delete made[k]; } }
    const settled = async () => { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 200000 && gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await soon(); gl.deleteSync(s); };
    const tex = gl.createTexture(), fb = gl.createFramebuffer(), vao = gl.createVertexArray(), SET = { [gl.FLOAT]: 'uniform1f', [gl.FLOAT_VEC2]: 'uniform2fv', [gl.FLOAT_VEC3]: 'uniform3fv', [gl.FLOAT_VEC4]: 'uniform4fv', [gl.INT]: 'uniform1i', [gl.BOOL]: 'uniform1i' }, MAT = { [gl.FLOAT_MAT3]: 'uniformMatrix3fv', [gl.FLOAT_MAT4]: 'uniformMatrix4fv', [gl.FLOAT_MAT2]: 'uniformMatrix2fv' }, map = got.T.find(([, k]) => k === gl.TEXTURE_2D);
    const begin = () => { r.resetState(); gl.bindVertexArray(vao); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SIDE, SIDE); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); for (const [u, k, t] of got.T) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(k, t); } };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, SIDE, SIDE); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    for (const k in made) { gl.useProgram(made[k]); if (k === 'fetch') gl.uniform1i(gl.getUniformLocation(made[k], 's'), map ? map[0] : 0); else if (k !== 'count') for (const [n, t, v] of got.V) { const at = gl.getUniformLocation(made[k], n); if (!at) continue; if (MAT[t]) gl[MAT[t]](at, false, v); else gl[SET[t] || 'uniform1i'](at, v); } }
    const ms = Object.fromEntries(Object.keys(made).map((k) => [k, []])), draw = (k, n) => { gl.useProgram(made[k]); for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); };
    // The chip changes its speed all the time, up to three times: so `count`, which is the same work every time, is timed right before and right after each part, and the part is given in units of it
    const once = async (k, n) => { begin(); const t = performance.now(); draw(k, n); await settled(); return (performance.now() - t) / n; }, often = {}; await once('count', 40); for (const k in made) { const t = await once(k, 6); often[k] = Math.min(90, Math.max(6, Math.ceil(18 / Math.max(0.02, t)))); if (stopped()) return null; }
    const rel = Object.fromEntries(Object.keys(made).map((k) => [k, []])); for (let round = 0; round < 7 && !stopped(); round++) { let a = await once('count', often.count); for (const k of Object.keys(made).filter((q) => q !== 'count').sort(() => Math.random() - 0.5)) { const t = await once(k, often[k]), b = await once('count', often.count); rel[k].push(t / ((a + b) / 2)); ms[k].push(t); ms.count.push(b); a = b; if (stopped()) break; } }
    const err = gl.getError(); gl.deleteTexture(tex); gl.deleteFramebuffer(fb); gl.deleteVertexArray(vao); if (stopped() || !ms.whole || ms.whole.length < 4) return null;
    const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1]; rel.count.push(1); return { ns: Object.fromEntries(Object.entries(ms).map(([k, l]) => [k, +(mid(l) * 1e6 / SIDE / SIDE).toFixed(2)])), times: Object.fromEntries(Object.entries(rel).map(([k, l]) => [k, +mid(l).toFixed(3)])), calls: uses.get(want), room: app.zoneOf?.(app.camera.position) ?? 0, lamps: got.V.find(([n]) => n === 'lzLampN')?.[2] && [...got.V.find(([n]) => n === 'lzLampN')[2]], err };
  } finally { bell.port1.close(); tidy(); r.resetState(); }
}
