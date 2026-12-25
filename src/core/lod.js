// As many triangles as can be seen. The rig is modelled down to rounded edges of half a millimetre; from six metres away three quarters of its three million triangles were smaller than half a
// pixel. The chip worked out every one of them, on an old one that alone was too much, and fewer pixels do not help against it. Here every part gets simpler lists of triangles beside its full one,
// and is drawn with the simplest that differs by less than TOL pixels from where the eye is.
//
//   what differs    surface and highlight together: the simplifier (meshoptimizer, comes with three.js) counts a changed direction or a slipped texture like a displacement. An error of e metres is
//                   e · k / distance pixels; the distance is that to the part's nearest corner of its box, so the piece of a long part that is close decides
//   the corners     stay the same ones; a simpler list only leaves some out. No new corner, no new shader, only more numbers in the lists of triangles
//   for whom        a device that cannot keep up (`app.batch.slim()`, called by the governor in app.js before it takes pixels away for good), and ?lod. Costs 36 MB on the chip and ten seconds of
//                   another core; saves a tenth to a quarter of the scene in a phone's small picture, 3 to 9 % in a large one on the computer this was made on (2026-12-25, measured in random order: in
//                   turns the one that comes after an empty picture finds a chip that has clocked down, and it looked like a third)
//   when            after the page has opened and the patches are sorted, on other cores (lodworker.js), batch by batch; until a part's lists are there it is drawn in full
//   in full         shadows, the parts taken apart by Explode, `app.batch.lod = false`, and everything you stand close to
import * as THREE from 'three';
import { Patches } from './patches.js';

const TOL = 0.30, LEAST = 80;                                               // pixels; triangles a part must have
const LEVELS = [0.0003, 0.0009, 0.0027, 0.008], FEW = [0.0006, 0.0025, 0.008];      // metres of error; FEW: phones, for the memory

/** How far is the eye from the nearest point of the part's box? In metres of the world. */
function reach(q, e, eye) { // q: { box, inv, s, fresh } of the part; e: its place
  if (!q.fresh) { q.fresh = true; const i = q.inv.fromArray(e).invert().elements; q.s = Math.hypot(e[0], e[1], e[2]); q.i = i; }
  const i = q.i, b = q.box, x = i[0] * eye.x + i[4] * eye.y + i[8] * eye.z + i[12], y = i[1] * eye.x + i[5] * eye.y + i[9] * eye.z + i[13], z = i[2] * eye.x + i[6] * eye.y + i[10] * eye.z + i[14];
  const dx = Math.max(b.min.x - x, 0, x - b.max.x), dy = Math.max(b.min.y - y, 0, y - b.max.y), dz = Math.max(b.min.z - z, 0, z - b.max.z); return Math.sqrt(dx * dx + dy * dy + dz * dz) * q.s;
}
/** The simplest list that will do: { patches } or { piece }, or null for the full one. k: pixels per metre at one metre */
export function simplest(q, e, eye, k) { const may = TOL * reach(q, e, eye) / k, L = q.levels; for (let i = L.length - 1; i >= 0; i--) if (L[i].err <= may) return L[i]; return null; }
const notes = (g, levels) => { g.boundingBox || g.computeBoundingBox(); return { box: g.boundingBox, inv: new THREE.Matrix4(), i: null, s: 1, fresh: false, levels }; };

export function simplify(app) {
  const B = app.batch, r = app.renderer, gl = r.getContext(), t0 = performance.now(), phone = app.quality === 'mobile', levels = phone ? FEW : LEVELS, cores = navigator.hardwareConcurrency || 4;
  const jobs = []; let id = 0; const answers = new Map(), workers = Array.from({ length: phone || cores < 8 ? 1 : 2 }, () => new Worker(new URL('./lodworker.js', import.meta.url), { type: 'module' }));
  const breath = () => new Promise((k) => (window.requestIdleCallback ? requestIdleCallback(k, { timeout: 250 }) : setTimeout(k, 20)));
  const ask = (job, give) => new Promise((ok, no) => { const n = ++id, w = workers[n % workers.length]; answers.set(n, ok); w.onerror = (e) => no(new Error(e.message || 'no answer')); w.onmessage = ({ data }) => { const f = answers.get(data.id); answers.delete(data.id); f?.(data.out); }; w.postMessage({ id: n, ...job }, give); });
  /** how much a texture may slip: metres it covers per unit, from the triangles themselves */
  const spread = (pos, uv, ix, s) => { let a = 0, b = 0; for (let t = 0; t + 2 < ix.length; t += 3 * Math.max(1, Math.floor(ix.length / 900))) { const [i, j, k] = [ix[t], ix[t + 1], ix[t + 2]], X = (p, q, c) => pos[p * 3 + c] - pos[q * 3 + c], ux = X(j, i, 0), uy = X(j, i, 1), uz = X(j, i, 2), vx = X(k, i, 0), vy = X(k, i, 1), vz = X(k, i, 2); a += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); b += Math.abs((uv[j * 2] - uv[i * 2]) * (uv[k * 2 + 1] - uv[i * 2 + 1]) - (uv[k * 2] - uv[i * 2]) * (uv[j * 2 + 1] - uv[i * 2 + 1])); } return b > 1e-12 ? Math.sqrt(a / b) * s : 0; };
  /** one shape: corners, everything else that is interpolated over a triangle, and what that weighs */
  const job = (pos, n, more, ix, scale, shine) => {
    const width = more.reduce((q, m) => q + m.size, 0), attr = new Float32Array(n * width), weights = []; let o = 0;
    for (const { name, size, a } of more) { for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) attr[i * width + o + c] = a[i * size + c]; const w = name === 'uv' ? Math.min(200, spread(pos, a, ix, scale) / 0.02) : name === 'normal' ? shine : 1; for (let c = 0; c < size; c++) weights.push(w); o += size; }
    return [{ pos, attr, width, weights, ix, scale, levels }, [pos.buffer, attr.buffer, ix.buffer]];
  };
  /** how much a direction counts: on matt cloth a little, in paint, chrome and gelcoat the forest is mirrored, and a reflection that bends a little differently is seen before any outline is */
  const shine = (m) => { const q = m.clearcoat > 0.05 || m.roughness < 0.36 ? 18 : /uber|gel|palette/i.test(m.name) ? 12 : m.roughness < 0.6 ? 5 : 2; return q; };
  const scaleOf = (o) => { const e = o.matrixWorld.elements; return Math.hypot(e[0], e[1], e[2]) || 1; }, worn = (m) => Object.keys(m).some((k) => /map$/i.test(k) && k !== 'envMap' && m[k]?.isTexture);
  let before = 0, after = levels.map(() => 0), extra = 0;

  /** the batch's own lists lie on the chip only: copied to a buffer for reading, and read when the chip has done so, so that nobody waits */
  const readBack = async (list, bytes) => {
    const s = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, s); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STREAM_READ); gl.bindBuffer(gl.ARRAY_BUFFER, null); let at = 0; gl.bindBuffer(gl.COPY_WRITE_BUFFER, s); for (const [b, n] of list) { gl.bindBuffer(gl.COPY_READ_BUFFER, b); gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, at, n); at += n; } gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 400 && gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await new Promise((k) => setTimeout(k, 5)); gl.deleteSync(f);
    const d = new Uint8Array(bytes); gl.bindBuffer(gl.COPY_READ_BUFFER, s); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, d); gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.deleteBuffer(s); at = 0; return list.map(([, n]) => { const a = new Float32Array(d.buffer, at, n / 4); at += n; return a; });
  };
  const batch = async (b) => {
    const parts = b.parts.filter((p) => !p.off && p.count / 3 >= LEAST && p.g.index?.array.length && p.pos.array.length); if (!parts.length) return; const A = b.geometry.attributes, nv = A.position.count;
    const names = Object.keys(A).filter((k) => /^(normal|uv|color|rm)$/.test(k) && A[k].isGLBufferAttribute && (k !== 'uv' || worn(b.material))), whole = await readBack(names.map((k) => [A[k].buffer, nv * A[k].itemSize * 4]), names.reduce((s, k) => s + nv * A[k].itemSize * 4, 0)), got = [];
    for (const p of parts) { // (corners and triangles in the part's own order: a mirrored one is turned round again when its new list is written)
      if (performance.now() - t1 > 5) { await breath(); t1 = performance.now(); } const pos = new Float32Array(p.pos.array.subarray(0, p.n * 3)), ix = new Uint32Array(p.g.index.array.subarray(0, p.count));
      got.push(ask(...job(pos, p.n, names.map((name, q) => { const size = A[name].itemSize; return { name, size, a: whole[q].subarray(p.v0 * size, (p.v0 + p.n) * size) }; }), ix, scaleOf(p.o), shine(p.m)))); before += p.count / 3;
    }
    const all = await Promise.all(got); let more = 0, room = 0; for (const L of all) for (const l of L) more += l.ix.length; if (!more) return; extra += more * b.unit;
    // a longer list of triangles for the batch: the old one, and the simpler ones behind it
    await breath(); const List = b.unit === 4 ? Uint32Array : Uint16Array, old = b.geometry.index, fresh = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, fresh); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, (b.indices + more) * b.unit, gl.STATIC_DRAW);
    gl.bindBuffer(gl.COPY_READ_BUFFER, old.buffer); gl.bindBuffer(gl.COPY_WRITE_BUFFER, fresh); gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, b.indices * b.unit); let at = b.indices; const ready = [];
    for (let v = 0; v < levels.length; v++) parts.forEach((p, q) => { const l = all[q].find((x) => x.err === levels[v]); if (!l) return; const n = l.ix.length, d = new List(n); for (let i = 0; i < n; i++) d[i] = l.ix[i] + p.v0; if (p.flip) for (let t = 0; t + 2 < n; t += 3) { const x = d[t + 1]; d[t + 1] = d[t + 2]; d[t + 2] = x; }      // level by level, so that neighbours of one level go out as one piece
      gl.bufferSubData(gl.COPY_WRITE_BUFFER, at * b.unit, d); const o = { err: l.err, patches: l.list ? new Patches(l.list, at, p.flip) : null, piece: { start: at, count: n, z: 0, run: 0, near: 0 } }; if (o.patches) room += o.patches.n; else room++; (ready[q] ||= []).push(o); after[v] += n / 3; at += n; });
    gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); r.resetState(); b.geometry.setIndex(new THREE.GLBufferAttribute(fresh, old.type, 1, b.unit, at)); b.indices = at; b.write = null; b.room(room); setTimeout(() => gl.deleteBuffer(old.buffer), 1000);
    parts.forEach((p, q) => { if (ready[q] && !p.off) p.lod = notes(p.g, ready[q]); });
  };
  /** a big part drawn by itself (patches.js, Singles): its simpler lists get a buffer of their own, put in at the call that draws it */
  const single = async (g, list) => {
    const A = g.attributes, n = A.position.count, names = ['normal', 'uv', 'color'].filter((k) => A[k] && (k !== 'uv' || worn(list[0].material))); if (names.some((k) => !(A[k].array instanceof Float32Array) || A[k].array.length < n * A[k].itemSize || A[k].isInterleavedBufferAttribute) || !(A.position.array instanceof Float32Array)) return;
    await breath(); const L = await ask(...job(new Float32Array(A.position.array.subarray(0, n * 3)), n, names.map((name) => ({ name, size: A[name].itemSize, a: A[name].array })), new Uint32Array(g.index.array.subarray(0, g.index.count)), Math.max(...list.map(scaleOf)), Math.max(...list.map((o) => shine(o.material))))); before += g.index.count / 3; if (!L.length) return;
    let more = 0; for (const l of L) more += l.ix.length; extra += more * 4; const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, more * 4, gl.STATIC_DRAW); let at = 0;
    const made = L.map((l) => { gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, at * 4, l.ix); const o = { err: l.err, list: l.list, at, count: l.ix.length }; after[levels.indexOf(l.err)] += o.count / 3; at += o.count; return o; }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); r.resetState();
    for (const o of list) if (o.geometry === g && o._patches) { o._lod = notes(g, made.map((l) => ({ err: l.err, patches: l.list ? new Patches(l.list.slice(), l.at) : null, piece: { start: l.at, count: l.count, z: 0, run: 0, near: 0 } }))); o._lod.buffer = b; }
  };
  let t1 = performance.now();
  (async () => {
    const S = new Map(); for (const o of B.singles?.known || []) (S.get(o.geometry) || S.set(o.geometry, []).get(o.geometry)).push(o);
    const work = [...B.batches.filter((b) => b.geometry.index).map((b) => [b.parts.reduce((s, p) => s + p.count, 0), () => batch(b)]), ...[...S].map(([g, l]) => [g.index.count, () => single(g, l)])].sort((x, y) => y[0] - x[0]);      // the biggest first
    for (const [, f] of work) await f();
  })().then(() => { console.info(`[lod] ${(before / 1e6).toFixed(2)} million triangles; ${levels.map((e, i) => `${(e * 1000).toFixed(1)} mm: ${(after[i] / 1e6).toFixed(2)}`).join(', ')}; ${(extra / 1e6).toFixed(0)} MB, after ${((performance.now() - t0) / 1000).toFixed(1)} s`); }, (e) => console.warn('[lod] the rest is drawn in full:', e.message)).finally(() => { for (const w of workers) w.terminate(); B.thin = true; });
}
