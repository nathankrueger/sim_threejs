// Many small parts, one draw. The rig has some 1,500 parts painted in one plain colour (knobs, brackets, hinges, trim), nearly each with a material of its
// own, and three.js hands every one of them to the graphics chip separately: materials, values, buffers, a thousand times a frame. That was most of the
// processor's work. Parts that need the same shader are drawn together here.
//
//   what stays   every part keeps its mesh, place, material, room and clickability. three still asks for each part whether it can be seen (detailcull.js);
//                a part that can is put on the list of its batch instead of being drawn.
//   the batch    one buffer with the shapes of all its parts, and a small table (a texture) with six texels per part: its place in the world (4), colour and
//                roughness, glow and metalness. The numbers are the same 32-bit floats three would have sent, so the picture is the same.
//   live         a part that moves, or whose colour or glow changes, updates its row in the table. One whose material or shape is replaced later leaves
//                the batch and is drawn on its own again.
//
// `app.batch.on = false` draws everything one by one (scripts/lossless.mjs compares the two).
import * as THREE from 'three';
import { ownCompile } from './lightzones.js';
import { simplify } from './lod.js';
import { simplest } from './lodpick.js';
import { attempt } from './attempt.js';
import { recall } from './remember.js';

const ROW = 128, TEXELS = 10;                                               // parts per row of the table
// three's own batching finds the part by the number of the draw; ours by a number stored with every corner, so neighbouring parts can go out as one piece
THREE.ShaderChunk.batching_pars_vertex = `#ifdef USE_BATCHING
attribute float partId;
uniform highp sampler2D batchingTexture;
#define PART( k ) texelFetch( batchingTexture, ivec2( ( int( partId ) % ${ROW} ) * ${TEXELS} + k, int( partId ) / ${ROW} ), 0 )
#endif
`;
THREE.ShaderChunk.batching_vertex = `#ifdef USE_BATCHING
	mat4 batchingMatrix = mat4( PART( 0 ), PART( 1 ), PART( 2 ), PART( 3 ) );
#endif
`;

// materials with a shader of their own whose changes depend on nothing but the name of the change (no values of their own), and that leave the corners where they are
const SAFE = /^(hatchbox[01]onBeforeCompile\(\) \{\}|exteriorUber|tricks|gelGloss5[\d.|]+)$/;
const LIVE = new Set(['uuid', 'name', 'version', 'userData', 'color', 'roughness', 'metalness', 'emissive', 'emissiveIntensity', 'onBeforeCompile', 'customProgramCacheKey', '_listeners']);
const text = (v) => (v == null || typeof v !== 'object' ? String(v) : v.isTexture ? v.uuid : v.toArray ? v.toArray().join() : JSON.stringify(v));
const look = (m) => Object.keys(m).filter((k) => !LIVE.has(k)).sort().map((k) => k + '=' + text(m[k])).join('|');      // everything but the values in the table

/** may this mesh go into a batch, and into which one? */
function kind(o) {
  const m = o.material, g = o.geometry; if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || o.isReflector || Array.isArray(m) || !m?.isMeshStandardMaterial) return null;
  const own = m.userData.ownShader ? ownCompile.get(m) : null; if (m.userData.ownShader && !(own && SAFE.test(own.key()))) return null;
  if (m.transparent || !m.visible || m.transmission || m.wireframe || m.alphaTest || m.alphaHash || o.renderOrder || o.customDepthMaterial || o.customDistanceMaterial || o.userData.noBatch) return null;
  if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || o.onAfterRender !== THREE.Object3D.prototype.onAfterRender || !o.frustumCulled) return null;
  const A = g.attributes, n = A.position?.count; if (!n || !A.normal || Object.keys(g.morphAttributes).length || g.drawRange.start || Number.isFinite(g.drawRange.count)) return null;
  for (const a of Object.values(A)) if (a.isInterleavedBufferAttribute || !(a.array instanceof Float32Array) || a.usage !== THREE.StaticDrawUsage) return null;
  const maps = Object.keys(m).some((k) => /map$/i.test(k) && m[k]?.isTexture && k !== 'envMap'), use = ['position', 'normal']; if (maps && !A.uv) return null; if (maps) { use.push('uv'); if (A.uv1) use.push('uv1'); }
  if (own && A.rm) use.push('rm'); if (m.vertexColors) { if (!A.color) return null; use.push('color' + A.color.itemSize); } if (A.tangent && (m.normalMap || m.anisotropy)) use.push('tangent');
  return { use, own, key: [g.index ? 'i' : 'v', own ? own.key() + (m.userData.look || '') : '', (m.userData.noSun ? 'no sun' : '') + 'room' + (m.userData.room ?? ''), o.castShadow, o.receiveShadow, m.type, JSON.stringify(m.defines), use.join(), look(m)].join('|') };
}

/**
 * One buffer with the shapes of all parts, each corner with the number of its part; batch.parts says where each lies. The parts' lists go to the chip one by one, straight into their place there:
 * collected in the page first, all batches together took 105 MB for a moment on a phone, and an older one closed the page right then. So nobody can read these buffers here
 * (`array` is missing); `batch.write()` puts in new triangles (patches.js).
 */
const nobody = () => {};
function joinShapes(batch, parts, use, table, gl) {
  const indexed = !!parts[0].geometry.index, geo = batch.geometry; let nv = 0, ni = 0; for (const o of parts) { nv += o.geometry.attributes.position.count; ni += o.geometry.index?.count || 0; }
  const long = nv > 65535, W = gl.COPY_WRITE_BUFFER, room = (bytes) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW); return b; }, put = (b, at, a) => { gl.bindBuffer(W, b); gl.bufferSubData(W, at, a); };
  const lists = use.map((k) => { const name = k.startsWith('color') ? 'color' : k, size = parts[0].geometry.attributes[name].itemSize; return { name, size, b: room(nv * size * 4) }; }), id = room(nv * 4);      // the part's number is a float although it counts: Apple's chips have no other number for a shader's corners without converting the buffer first
  const ix = indexed ? gl.createBuffer() : null; if (ix) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ix); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ni * (long ? 4 : 2), gl.STATIC_DRAW); }
  let v = 0, i = 0; batch.parts = parts.map((o) => {
    const g = o.geometry, n = g.attributes.position.count, flip = o.matrixWorld.determinant() < 0, part = { o, m: o.material, g, ver: o.material.version, pos: g.attributes.position, pv: g.attributes.position.version, batch, row: table.add(o), v0: v, n, flip, start: 0, count: 0, off: false, z: 0, run: 0, near: 0, patches: null };
    for (const { name, size, b } of lists) { let a = g.attributes[name].array; if (a.length !== n * size) a = a.subarray(0, n * size); if (flip && !indexed) { a = a.slice(); for (let t = 0; t + 2 < n; t += 3) for (let c = 0; c < size; c++) { const p = (t + 1) * size + c, x = a[p]; a[p] = a[p + size]; a[p + size] = x; } } put(b, v * size * 4, a); }
    put(id, v * 4, new Float32Array(n).fill(part.row));
    if (indexed) { const s = g.index.array, c = g.index.count, q = new (long ? Uint32Array : Uint16Array)(c); for (let t = 0; t < c; t++) q[t] = s[t] + v; if (flip) for (let t = 0; t + 2 < c; t += 3) { const x = q[t + 1]; q[t + 1] = q[t + 2]; q[t + 2] = x; } put(ix, i * (long ? 4 : 2), q); part.start = i; part.count = c; i += c; } else { part.start = v; part.count = n; }
    v += n; return part;
  });
  for (const { name, size, b } of lists) geo.setAttribute(name, new THREE.GLBufferAttribute(b, gl.FLOAT, size, 4, nv)); geo.setAttribute('partId', new THREE.GLBufferAttribute(id, gl.FLOAT, 1, 4, nv)); if (ix) geo.setIndex(new THREE.GLBufferAttribute(ix, long ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 1, long ? 4 : 2, ni));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20); geo.boundingBox = new THREE.Box3(new THREE.Vector3(-20, -20, -20), new THREE.Vector3(20, 20, 20));
  batch.unit = ix ? (long ? 4 : 2) : 1; batch.indices = ni; batch.write = (at, triangles) => put(ix, at * batch.unit, triangles);
}
// The chip has the directions, picture places and colours of all parts now, and nobody asks for them in the page (the mouse needs corners and triangles): the parts' own copies go, 60 MB. A part that
// leaves its batch later and is drawn by itself gets them back from the chip (`fetchBack`). ?keep holds on to them (scripts/geohash.mjs).
function letGo(scene, batches) {
  const others = new Set(); scene.traverse((o) => { if (o.geometry && !o.isBatchedMesh && (!o._part || o._part.off)) for (const a of Object.values(o.geometry.attributes)) others.add(a); }); let mb = 0;
  for (const b of batches) for (const p of b.parts) for (const k of Object.keys(b.geometry.attributes)) { const a = p.g.attributes[k]; if (k === 'position' || !a?.isBufferAttribute || others.has(a) || !a.array.length) continue; mb += a.array.byteLength / 1e6; a.array = new a.array.constructor(0); a.onChip = true; }
  console.info(`[batch] ${mb.toFixed(0)} MB let go`);
}
function fetchBack(p, gl) {
  const b = p.batch, G = b.geometry; for (const k of Object.keys(G.attributes)) { const a = p.g.attributes[k]; if (!a?.onChip) continue; const s = G.attributes[k].itemSize, d = new Float32Array(p.n * s); gl.bindBuffer(gl.COPY_READ_BUFFER, G.attributes[k].buffer); gl.getBufferSubData(gl.COPY_READ_BUFFER, p.v0 * s * 4, d); gl.bindBuffer(gl.COPY_READ_BUFFER, null);
    if (p.flip && !G.index) for (let t = 0; t + 2 < p.n; t += 3) for (let c = 0; c < s; c++) { const i = (t + 1) * s + c, x = d[i]; d[i] = d[i + s]; d[i + s] = x; } a.array = d; a.onChip = false; a.needsUpdate = true; }
}
const bare = new WeakMap(); /** the same shape with nothing but its corners and triangles. The corners stand in for the directions, which the outline does not look at: without any three.js made a shader of its own for it */
const outlineOf = (g) => { let b = bare.get(g); if (!b) { b = new THREE.BufferGeometry(); b.setAttribute('position', g.attributes.position); b.setAttribute('normal', g.attributes.position); b.setIndex(g.index); b.boundingSphere = g.boundingSphere; b.boundingBox = g.boundingBox; b.setDrawRange(g.drawRange.start, g.drawRange.count); bare.set(g, b); } return b; };
class Batch extends THREE.Mesh {
  constructor(parts, use, table, own, gl) {
    const first = parts[0].material, notes = first.userData; first.userData = {}; const mat = first.clone(); first.userData = notes; mat.name = 'batch:' + (first.name || first.type); mat.defines = { ...first.defines }; mat.userData = { noSun: first.userData.noSun, room: first.userData.room };
    mat.color.setRGB(1, 1, 1); mat.onBeforeCompile = own ? (sh, r) => { own.compile.call(first, sh, r); inject(sh, true); } : (sh) => inject(sh); const id0 = 'batch2|' + (own ? own.key() : ''); mat.customProgramCacheKey = () => id0;
    super(new THREE.BufferGeometry(), mat); this.isBatchedMesh = true; this._colorsTexture = null; this._matricesTexture = table.tex; this._multiDrawInstances = null; this.name = mat.name; this.frustumCulled = false; this.matrixAutoUpdate = false;
    this.castShadow = parts[0].castShadow; this.receiveShadow = parts[0].receiveShadow; this.raycast = nobody;      // the mouse asks the parts
    this.layers.enableAll();                                                                  // so do mirrors and lamp shadows; the batch draws the parts that said yes
    joinShapes(this, parts, use, table, gl); this.most = 0; this.room(parts.length); this._multiDrawCount = 0; this.lists = [[], [], [], []]; this.sun = []; this.heads = [];
  }
  /** place for so many more pieces */
  room(n) { this.most += n; this._multiDrawStarts = new Int32Array(this.most); this._multiDrawCounts = new Int32Array(this.most); }
  /** the list → pieces of the buffer, neighbours joined (the list comes in the order of the scene, which is the buffer's). `how`: 'place' leaves it so, the fewest
   *  pieces; 'join' joins, then puts the
   *  nearest first, so that chips which paint whatever comes do not paint what is covered later; 'near' sorts every part: ten times the pieces, no quicker, and
   *  browsers on Windows and macOS send each piece by itself */
  pieces(list, how) {
    const S = this._multiDrawStarts, C = this._multiDrawCounts, u = this.unit; let n = 0;
    if (how === 'near') list.sort((a, b) => a.z - b.z); else { let at = -1; for (const p of list) { if (p.start < at) { list.sort((a, b) => a.start - b.start); break; } at = p.start; } }
    if (how === 'join') {
      const H = this.heads; H.length = 0; let h = null; for (const p of list) { if (h && h.start + h.run === p.start) { h.run += p.count; if (p.z < h.near) h.near = p.z; } else { h = p; p.run = p.count; p.near = p.z; H.push(p); } }
      if (H.length > 1) H.sort((a, b) => a.near - b.near); for (const p of H) { S[n] = p.start * u; C[n++] = p.run; }
    } else for (const p of list) { if (n && S[n - 1] + C[n - 1] * u === p.start * u) C[n - 1] += p.count; else { S[n] = p.start * u; C[n++] = p.count; } }
    this._multiDrawCount = n; order.sent += n;
  }
  onBeforeRender() { this.pieces(this.warm || this.lists[Math.max(0, depth)], order.how); }                 // `warm`: one part, whatever can be seen (warmup.js)
  onBeforeShadow() { this.pieces(this.sun, 'place'); this.sun.length = 0; }                  // nothing is painted there
}
let depth = -1; const order = { how: 'join', sent: 0 };      // sent: pieces handed to the chip so far (report.js)

// not `flat`, though all corners of a part have the same values: on Apple's chips every draw with a flat value has its triangle list rewritten first (user: "a bit slower")
function inject(sh, own) {
  const put = (s, a, b) => { if (!s.includes(a)) throw new Error('batch.js: shader layout changed: ' + a); return s.replace(a, b); }, C = THREE.ShaderChunk;
  sh.vertexShader = put(put(sh.vertexShader, '#include <common>', '#include <common>\nvarying highp vec4 vPartA;\nvarying highp vec4 vPartB;'), '#include <batching_vertex>', '#include <batching_vertex>\nvPartA = PART( 4 ); vPartB = PART( 5 );').replace('modelMatrix * vec4(transformed', 'modelMatrix * batchingMatrix * vec4(transformed');
  let f = put(sh.fragmentShader, '#include <common>', '#include <common>\nvarying highp vec4 vPartA;\nvarying highp vec4 vPartB;');
  f = put(f, 'vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( vPartA.rgb, opacity );'); f = put(f, 'vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vPartB.rgb;');
  if (!own || f.includes('#include <roughnessmap_fragment>')) f = put(f, '#include <roughnessmap_fragment>', put(C.roughnessmap_fragment, '= roughness;', '= vPartA.w;'));      // (some bring values of their own with every corner)
  if (!own || f.includes('#include <metalnessmap_fragment>')) f = put(f, '#include <metalnessmap_fragment>', put(C.metalnessmap_fragment, '= metalness;', '= vPartB.w;')); sh.fragmentShader = f;
}

/** six texels per part */
class Table {
  constructor(n) { const h = Math.ceil(n / ROW); this.room = h * ROW; this.data = new Float32Array(ROW * TEXELS * h * 4); this.tex = new THREE.DataTexture(this.data, ROW * TEXELS, h, THREE.RGBAFormat, THREE.FloatType); this.n = 0; this.changed = true; }
  /** where a part was when all was whole, in its body's own axes (bend.js): three columns and the place; 1 = of the camper */
  home(r, m, camper) { const e = m.elements, d = this.data, k = r * TEXELS * 4 + 24; for (let c = 0; c < 4; c++) for (let i = 0; i < 3; i++) d[k + c * 4 + i] = e[c * 4 + i]; d[k + 15] = camper ? 1 : 0; this.changed = true; }
  add(o) { const r = this.n++; this.place(r, o.matrixWorld); this.paint(r, o.material); return r; }
  place(r, m) { this.data.set(m.elements, r * TEXELS * 4); this.changed = true; }
  paint(r, m) {
    const d = this.data, k = r * TEXELS * 4 + 16, c = m.color, e = m.emissive, i = m.emissiveIntensity, f = Math.fround;
    if (d[k] === f(c.r) && d[k + 1] === f(c.g) && d[k + 2] === f(c.b) && d[k + 3] === f(m.roughness) && d[k + 4] === f(e.r * i) && d[k + 5] === f(e.g * i) && d[k + 6] === f(e.b * i) && d[k + 7] === f(m.metalness)) return false;
    d[k] = c.r; d[k + 1] = c.g; d[k + 2] = c.b; d[k + 3] = m.roughness; d[k + 4] = e.r * i; d[k + 5] = e.g * i; d[k + 6] = e.b * i; d[k + 7] = m.metalness; return (this.changed = true);
  }
}

/** Gathers the parts. After lights and culling are in place, before the shaders are compiled. */
export function installBatches(app, { least = 2 } = {}) {
  const groups = new Map(), scene = app.scene; app.root.updateMatrixWorld(true);
  app.root.traverse((o) => { const k = kind(o); if (!k) return; const g = groups.get(k.key); if (g) g.parts.push(o); else groups.set(k.key, { use: k.use, own: k.own, parts: [o] }); });
  const list = [...groups.values()].filter((g) => g.parts.length >= (/^gelGloss/.test(g.own?.key()) ? 1 : least)), total = list.reduce((s, g) => s + g.parts.length, 0); if (!total) return null;      // glossy gelcoat even when there is only one part: drawn by itself it would need a shader of its own
  const table = new Table(total + 420 /* pieces of parts that break, fragment() */), home = new THREE.Group(); home.name = 'batches'; home.matrixAutoUpdate = false; let verts = 0;
  app.renderer.getContext().bindVertexArray(null);
  const batches = list.map((g) => { const b = new Batch(g.parts, g.use, table, g.own, app.renderer.getContext()); for (const p of b.parts) { p.o._part = p; verts += p.n; } home.add(b); return b; }); app.renderer.resetState(); if (!new URLSearchParams(location.search).has('keep') && !import.meta.env?.DEV) letGo(scene, batches); scene.add(home); app.lightSweep?.();      // last in the scene: by then every part has been asked
  const eyes = Array.from({ length: 4 }, () => ({ cam: null, known: false, cone: false, pos: new THREE.Vector3(), fr: new THREE.Frustum(), planes: null, framed: false })), M = new THREE.Matrix4();
  const r = app.renderer, render = r.render, shadows = r.shadowMap, sun = shadows.render; let inSun = false;
  r.render = function (s, c) { depth++; const e = eyes[depth]; if (e) { e.cam = c; e.known = e.framed = false; e.cone = c.isPerspectiveCamera && !s.overrideMaterial; } for (const b of batches) (b.lists[depth] ||= []).length = 0; try { return render.call(this, s, c); } finally { depth--; } };
  shadows.render = function (...a) { inSun = true; for (const b of batches) b.sun.length = 0; try { return sun.apply(this, a); } finally { inSun = false; send(); } };
  const send = () => { if (table.changed) { table.changed = false; table.tex.needsUpdate = true; } };
  order.how = app.tiled ? 'place' : 'join'; let worn = null, flatParts = null;
  const leave = (p) => { p.off = true; st.left++; fetchBack(p, app.renderer.getContext()); };
  let one = true;
  /** lod.js: from here a simpler list of triangles will do. false: the full one */
  const less = (p, z, L, fr, holes, from, e) => {
    if (!st.lod || !e.cone) return false; const E = p.o.matrixWorld.elements, l = simplest(p.lod, E, e.pos, app.detailCull?.k || 1000); if (!l) return false; const q = st.bent ? null : l.patches;
    if (q) { if (!q.fresh) q.place(E); if (!q.whole) { q.pick(L, fr.planes, p.m.side !== THREE.DoubleSide ? e.pos : null, p.m.side === THREE.BackSide, holes, from || e.pos); return true; } }
    if (l.piece.count) { l.piece.z = z; L.push(l.piece); } return true;
  };
  const st = {
    /** lod.js. thin: nothing is being simplified (?lod: every device, from the start). slim(): this device needs it (adapt.js); not where memory is what is short */
    thin: !(new URLSearchParams(location.search).has('lod') || (attempt.level < 2 && !navigator.webdriver && recall('thin') === 1)), slimming: false, slim() { if (st.slimming || attempt.level > 1 || !st.thin) return; st.thin = false; if (st.sorted) { st.slimming = true; simplify(app); } },
    /** patches.js: the triangles are sorted; what was waiting for that begins */
    arranged() { st.sorted = true; if (!st.thin) { st.slimming = true; simplify(app); } },
    get on() { return one; }, set on(v) { if (one && !v) for (const b of batches) for (const p of b.parts) fetchBack(p, app.renderer.getContext()); one = v; },      // drawn one by one the parts need their own lists again
    /** These are drawn by themselves, for the shape alone (outline.js): corners and triangles, which the page has kept. `on = false` for it fetched everything back from the chip at the first touch of the mouse,
     *  60 MB in a fifth of a second, and kept it (2026-12-29) */
    single(list, draw) {
      const was = one, swapped = new Map(); one = false; for (const o of list) o.traverse((q) => { if (q._part && !q._part.off && !swapped.has(q)) { swapped.set(q, q.geometry); q.geometry = outlineOf(q.geometry); } });      // (a part and the group it stands in may both be in the list)
      try { draw(); } finally { one = was; for (const [q, g] of swapped) q.geometry = g; }
    },
    bent: false /* damage.js: the metal is not where it was: patches that faced away may face the eye now */, fine: true, sorted: false, lod: true, batches, table, wide: TEXELS * 4 /* numbers a part has in the table */, parts: total, left: 0, order,
    /** detailcull.js: this part can be seen. true: drawn with its batch, false: it has to be drawn by itself. fr: the picture's edges, to pick a big part's
     *  patches (patches.js); without it the part is drawn whole. holes: only through these openings, seen from `from` */
    take(p, z, fr, holes, from) {
      const o = p.o; if (!st.on || p.off || !p.batch.visible) return false;
      if (o.material !== p.m || p.m.version !== p.ver || o.geometry !== p.g || p.g.attributes.position !== p.pos || p.pos.version !== p.pv || p.m.transparent || !p.m.visible) { leave(p); return false; }
      table.paint(p.row, p.m); const d = depth < 0 ? 0 : depth, L = inSun ? p.batch.sun : p.batch.lists[d], q = p.patches, e = eyes[d];
      if (q && fr && st.fine && !st.bent && !inSun && e) {
        if (!q.fresh) q.place(o.matrixWorld.elements); if (!e.known) { e.known = true; e.pos.setFromMatrixPosition(e.cam.matrixWorld); }
        if (p.lod && less(p, z, L, fr, holes, from, e)) return true;
        if (!q.whole) { q.pick(L, fr.planes, e.cone && p.m.side !== THREE.DoubleSide ? e.pos : null, p.m.side === THREE.BackSide, holes, from || e.pos); return true; }
      }
      if (p.lod && !q && fr && st.fine && !inSun && e) { if (!e.known) { e.known = true; e.pos.setFromMatrixPosition(e.cam.matrixWorld); } if (less(p, z, L, fr, holes, from, e)) return true; }
      p.z = z; L.push(p); return true;
    },
    /** once a frame, for flatwalk.js: what take() asks of every part. Paint of every material in use; whether a part still wears it is looked up in turns while nothing is touched */
    tend(all, turn) {
      if (!worn) { worn = new Map(); for (const b of batches) for (const p of b.parts) { const k = p.m; (worn.get(k) || worn.set(k, []).get(k)).push(p); } worn = [...worn]; flatParts = batches.flatMap((b) => b.parts); }
      for (const [m, L] of worn) { const gone = m.version !== L[0].ver || m.transparent || !m.visible; for (let i = 0; i < L.length; i++) { const p = L[i]; if (gone) { if (!p.off) { leave(p); } } else if (!table.paint(p.row, m) && !all) break; } }      // (parts of one material change together: if the first row is right, so are the others)
      for (let i = all ? 0 : turn & 3; i < flatParts.length; i += all ? 1 : 4) { const p = flatParts[i], o = p.o; if (!p.off && (o.material !== p.m || o.geometry !== p.g || p.g.attributes.position !== p.pos || p.pos.version !== p.pv)) { leave(p); } }
    },
    /** take() after tend(): the part is fine and in the picture */
    quick(p, z, fr, holes, from) {
      if (p.off || !st.on || !p.batch.visible) return false; const L = p.batch.lists[depth], q = p.patches, e = eyes[depth];
      if (p.lod && st.fine && e) { if (!e.known) { e.known = true; e.pos.setFromMatrixPosition(e.cam.matrixWorld); } if (less(p, z, L, fr, holes, from, e)) return true; }
      if (q && st.fine && !st.bent) { if (!q.fresh) q.place(p.o.matrixWorld.elements); if (!e.known) { e.known = true; e.pos.setFromMatrixPosition(e.cam.matrixWorld); } if (!q.whole) { q.pick(L, fr.planes, e.cone && p.m.side !== THREE.DoubleSide ? e.pos : null, p.m.side === THREE.BackSide, holes, from || e.pos); return true; } }
      p.z = z; L.push(p); return true;
    },
    /** flatwalk.js knows the edges already (a mirror's are narrower than its camera's) */
    frame(cam, F) { const e = eyes[Math.max(0, depth)]; if (e && e.cam === cam) { e.fr.copy(F); e.planes = e.fr.planes; e.framed = true; } },
    /** the eye of the picture being drawn and the edges of what it sees */
    eye(cam) { const e = eyes[Math.max(0, depth)]; if (!e || e.cam !== cam || !e.cone) return null; if (!e.known) { e.known = true; e.pos.setFromMatrixPosition(cam.matrixWorld); }
      if (!e.framed) { e.framed = true; e.fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth); e.planes = e.fr.planes; } return e; },
    /** notes the places of all parts as they are now; frames: [truck, camper] */
    homes(truck, camper) { const a = truck.matrixWorld.clone().invert(), b = camper.matrixWorld.clone().invert(), M = truck.matrixWorld.clone(); for (const q of batches) for (const p of q.parts) { let f = p.o; while (f && f !== truck && f !== camper) f = f.parent; table.home(p.row, M.multiplyMatrices(f === camper ? b : a, p.o.matrixWorld), f === camper); } },
    /** damage.js: this part is drawn by itself from now on, and its lists are in the page again */
    free(p) { if (!p.off) leave(p); },
    /** damage.js: some corners of a part go their own way from here on. take[corner]: 0 stays, 1… number of the piece; → the pieces' rows in the table (placeRow moves them), or null if there is no more room */
    fragment(p, take, count) {
      if (p.off || table.n + count > table.room) return null; const gl = app.renderer.getContext(), T = TEXELS * 4, d = table.data, rows = []; for (let k = 0; k < count; k++) { const r = table.n++; d.copyWithin(r * T, p.row * T, p.row * T + T); rows.push(r); } table.changed = true;
      const ids = new Float32Array(p.n), swap = p.flip && !p.batch.geometry.index; for (let i = 0; i < p.n; i++) { const j = swap ? (i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i) : i; ids[j] = take[i] ? rows[take[i] - 1] : p.row; } gl.bindBuffer(gl.COPY_WRITE_BUFFER, p.batch.geometry.attributes.partId.buffer); gl.bufferSubData(gl.COPY_WRITE_BUFFER, p.v0 * 4, ids); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null); p.lodWas = p.lod; p.lod = null; p.broken = true; return rows;
    },
    placeRow(r, m) { table.place(r, m); },
    /** all pieces belong to their parts again */
    mend() { const gl = app.renderer.getContext(); for (const b of batches) for (const p of b.parts) if (p.broken) { p.broken = false; p.lod = p.lodWas; gl.bindBuffer(gl.COPY_WRITE_BUFFER, b.geometry.attributes.partId.buffer); gl.bufferSubData(gl.COPY_WRITE_BUFFER, p.v0 * 4, new Float32Array(p.n).fill(p.row)); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null); } table.n = total; },
    moved(p) { table.place(p.row, p.o.matrixWorld); if (p.patches) p.patches.fresh = false; if (p.lod) { p.lod.fresh = false; for (const l of p.lod.levels) if (l.patches) l.patches.fresh = false; } }, kind,
    /** explode.js: which way every corner of this part goes, in the part's own axes (4 numbers per corner) */
    scatter(p, a) {
      const b = p.batch, out = (b.away ||= new THREE.BufferAttribute(new Float32Array(b.geometry.attributes.position.count * 4), 4)).array; out.set(a, p.v0 * 4);
      if (p.flip && !b.geometry.index) for (let t = 0; t + 2 < p.n; t += 3) for (let c = 0; c < 4; c++) { const i = (p.v0 + t + 1) * 4 + c, x = out[i]; out[i] = out[i + 4]; out[i + 4] = x; }
    },
    apart(on) { for (const b of batches) if (b.away) { if (on) b.geometry.setAttribute('exDir', b.away); else b.geometry.deleteAttribute('exDir'); } },
  };
  scene.onBeforeRender = ((was) => function (...a) { was.apply(this, a); send(); })(scene.onBeforeRender);
  // the table is filled while three collects what is visible, after onBeforeRender: hand it over right before the first batch is drawn, too
  for (const b of batches) { const f = b.onBeforeRender; b.onBeforeRender = function (...a) { send(); f.apply(this, a); }; const g = b.onBeforeShadow; b.onBeforeShadow = function (...a) { send(); g.apply(this, a); }; }
  console.info(`[batch] ${total} parts in ${batches.length} batches, ${(verts / 1000).toFixed(0)} thousand corners`);
  return (app.batch = st);
}

/** compiling: the single parts do not need a shader of their own */
export function withoutParts(app, f) { const L = []; if (app.batch) app.root.traverse((o) => { if (o._part && !o._part.off) { L.push(o); o.isMesh = false; } }); try { return f(); } finally { for (const o of L) o.isMesh = true; } }
