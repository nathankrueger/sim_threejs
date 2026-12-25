// Big parts in small patches. "All painted panels of the truck" is one part of 230,000 triangles: if a corner of it might show in a window, all of it was
// sent to the graphics chip, and of a panel that is seen, the far side too. Here every big part is sorted into patches of neighbouring triangles that face
// about the same way. A patch knows the ball it fits in and the cone its triangles face into, so three questions are answered for a thousand triangles
// at once: is it in the picture? could it be seen through that window? does any of it face the camera? The triangles stay the same, only their order in the
// part changes, and what is left out would not have painted a single pixel: the picture is the same (scripts/lossless.mjs, column `patches`).
//
// The sorting is done after the page has opened, on another core (patchworker.js); until a part is sorted it is drawn whole, as before.
// Whole they stay for the sun's and the lamps' shadows, and while Explode moves every corner about.

import * as THREE from 'three';
import { F } from './patchsplit.js';
import { attempt } from './attempt.js';
import { simplest, simplify } from './lod.js';

const WORTH = 2500, GAP = 350;                                              // triangles: parts below WORTH stay whole; a hidden stretch shorter than GAP between two shown ones is drawn along, which costs less than another piece
/** One part's patches, ready to be asked. `start` of the part in its batch's list of triangles. */
export class Patches {
  constructor(list, first, flip) {
    if (flip) for (let i = 6; i < list.length; i += F) for (let c = 0; c < 3; c++) list[i + c] = -list[i + c];      // a mirrored part of a batch: its triangles were turned round to face the right way once mirrored
    const n = this.n = list.length / F; this.src = list; this.w = new Float64Array(n * 8); this.fresh = false; this.whole = false;
    this.pieces = Array.from({ length: n }, (_, k) => ({ start: first + list[k * F], count: list[k * F + 1], z: 0, run: 0, near: 0 }));
  }
  /** the part has a (new) place: balls and axes in the world */
  place(e) {
    const s = Math.hypot(e[0], e[1], e[2]), a = Math.hypot(e[4], e[5], e[6]), b = Math.hypot(e[8], e[9], e[10]), L = this.src, W = this.w; this.fresh = true;
    this.whole = Math.abs(a - s) > 1e-3 * s || Math.abs(b - s) > 1e-3 * s || Math.abs(e[0] * e[4] + e[1] * e[5] + e[2] * e[6]) > 1e-3 * s * s || Math.abs(e[0] * e[8] + e[1] * e[9] + e[2] * e[10]) > 1e-3 * s * s || Math.abs(e[4] * e[8] + e[5] * e[9] + e[6] * e[10]) > 1e-3 * s * s; if (this.whole) return;        // stretched or slanted: stays whole
    for (let k = 0; k < this.n; k++) { const i = k * F, o = k * 8, x = L[i + 2], y = L[i + 3], z = L[i + 4], u = L[i + 6], v = L[i + 7], w = L[i + 8];
      W[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; W[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; W[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; W[o + 3] = L[i + 5] * s * 1.001 + 1e-5;
      W[o + 4] = (e[0] * u + e[4] * v + e[8] * w) / s; W[o + 5] = (e[1] * u + e[5] * v + e[9] * w) / s; W[o + 6] = (e[2] * u + e[6] * v + e[10] * w) / s; W[o + 7] = L[i + 9] + 2e-3; }
  }
  /** those that can be seen go on the list. planes: of the picture; eye: where from, or null when both sides count; back: only the far side is painted;
   *  holes: pyramids from `cam` through the openings (detailcull.js), or null; at: for the distance */
  pick(out, planes, eye, back, holes, cam) {
    const W = this.w, P = this.pieces; let any = 0, last = -1, gap = 0;
    next: for (let k = 0, o = 0; k < this.n; gap += P[k].count, k++, o += 8) {
      const x = W[o], y = W[o + 1], z = W[o + 2], r = W[o + 3]; for (let q = 0; q < 6; q++) { const p = planes[q], n = p.normal; if (n.x * x + n.y * y + n.z * z + p.constant < -r) continue next; }
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, d = dx * dx + dy * dy + dz * dz;
      if (eye) { const ex = x - eye.x, ey = y - eye.y, ez = z - eye.z, t = ex * W[o + 4] + ey * W[o + 5] + ez * W[o + 6]; if ((back ? -t : t) > W[o + 7] * Math.sqrt(ex * ex + ey * ey + ez * ez) + r) continue; }
      if (holes) { let shown = false; for (const h of holes) { let inside = true; for (let i = 0; i < 4; i++) { const n = h[i]; if (n.x * dx + n.y * dy + n.z * dz < -r) { inside = false; break; } } if (inside) { shown = true; break; } } if (!shown) continue; }
      if (any && gap <= GAP * 3) for (let j = last + 1; j < k; j++) { P[j].z = d; out.push(P[j]); }
      const p = P[k]; p.z = d; out.push(p); any++; last = k; gap = -p.count;
    }
    return any;
  }
}

/** Big parts that are drawn by themselves (a shader of their own, a picture nobody else has): the same, right at the call that draws them. */
class Singles {
  constructor(app) {
    const r = app.renderer, gl = r.getContext(), many = gl.getExtension('WEBGL_multi_draw'), draw = gl.drawElements, info = r.info.render; this.app = app; this.known = new Set(); let S = new Int32Array(64), C = new Int32Array(64), n = 0, armed = false, other = null;      // other: a buffer with simpler lists (lod.js)
    gl.drawElements = function (mode, count, type, offset) {
      if (!armed) return draw.call(gl, mode, count, type, offset); armed = false; let sum = 0; for (let i = 0; i < n; i++) sum += C[i]; info.triangles -= (count - sum) / 3; if (!n) return; app.batch.order.sent += n;
      let mine = null; if (other) { mine = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, other); type = gl.UNSIGNED_INT; }
      const u = type === gl.UNSIGNED_INT ? 4 : 2; if (many && n > 1) { for (let i = 0; i < n; i++) S[i] *= u; many.multiDrawElementsWEBGL(mode, C, 0, type, S, 0, n); } else for (let i = 0; i < n; i++) draw.call(gl, mode, C[i], type, S[i] * u); if (mine) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mine); other = null; }
    };
    const list = [], B = app.batch;
    this.arm = (q, o, cam, mat) => {
      const e = B.eye(cam); other = null; if (!e) return; const d = o._lod, E = o.matrixWorld.elements; if (d && !q.fresh) { d.fresh = false; for (const l of d.levels) if (l.patches) l.patches.fresh = false; } if (!q.fresh) q.place(E); if (q.whole) return; list.length = 0; const c = app.detailCull;
      const l = d && B.lod && e.cone ? simplest(d, E, e.pos, c?.k || 1000) : null; if (l) { other = d.buffer; q = l.patches; if (q && !q.fresh) q.place(E); if (!q || q.whole) { S[0] = l.piece.start; C[0] = l.piece.count; n = l.piece.count ? 1 : 0; armed = true; return; } }
      q.pick(list, e.planes, mat.side !== THREE.DoubleSide ? e.pos : null, mat.side === THREE.BackSide, c?.holesFor(o, cam) || null, e.pos); if (B.order.how === 'near') list.sort((a, b) => a.z - b.z);
      if (S.length < list.length) { S = new Int32Array(list.length * 2); C = new Int32Array(list.length * 2); } n = 0; for (const p of list) { if (n && S[n - 1] + C[n - 1] === p.start) C[n - 1] += p.count; else { S[n] = p.start; C[n++] = p.count; } } armed = true;
    };
    this.off = () => { armed = false; other = null; };
  }
  fits(o) { const m = o.material, g = o.geometry; return o.isMesh && !o._part && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && !o.isReflector && !Array.isArray(m) && m && !m.transparent && !m.transmission && m.visible && !m.wireframe && g.index?.count >= WORTH * 3 && g.index.array.length && !g.groups.length && !g.drawRange.start && !Number.isFinite(g.drawRange.count) && !Object.keys(g.morphAttributes).length && g.attributes.position.array?.length && g.attributes.position.usage === THREE.StaticDrawUsage && !g.attributes.position.isInterleavedBufferAttribute; }
  /** The new order goes to the chip when the part is drawn next; the page keeps the old one, by which the mouse finds what it points at. */
  use(o, g, sorted, list) {
    const q = o._patches = new Patches(list, 0), I = g.index, pos = g.attributes.position, pv = pos.version, before = o.onBeforeRender, after = o.onAfterRender, me = this; this.known.add(o);
    o.onBeforeRender = function (r, scene, cam, geo, mat, group) {
      before.call(this, r, scene, cam, geo, mat, group); const B = me.app.batch; if (geo !== g || me.app.explode?.active ) return;
      if (sorted.ix) { const old = I.array, up = I.onUploadCallback; I.array = I.array.constructor === sorted.ix.constructor ? sorted.ix : new I.array.constructor(sorted.ix); sorted.ix = null; I.onUpload(function () { this.array = old; I.onUpload(up); }); I.needsUpdate = true; }
      if (B.fine && !me.app.detailCull?.exact && !scene.overrideMaterial && pos.version === pv && !mat.transparent) me.arm(q, o, cam, mat);
    };
    o.onAfterRender = function (...a) { me.off(); after.apply(this, a); }; return q.n;
  }
}

/** After the page has opened: sort one shape after the other, on another core. */
export function patchUp(app) {
  const B = app.batch; if (!B) return; const jobs = [], single = new Singles(app), byShape = new Map(); let tris = 0, patches = 0, got = [], job = null; const t0 = performance.now(); B.singles = single;
  for (const b of B.batches) { const big = b.geometry.index ? b.parts.filter((p) => p.count / 3 >= WORTH && !p.off && p.g.index?.array.length && p.pos.array.length) : []; if (big.length) jobs.push({ b, big: big.map((p) => ({ p, g: p.g, flip: p.flip, count: p.count })) }); }
  app.root.traverse((o) => { if (single.fits(o)) { const L = byShape.get(o.geometry); if (L) L.push(o); else byShape.set(o.geometry, [o]); } }); for (const [g, list] of byShape) jobs.push({ list, big: [{ g, flip: false, count: g.index.count }] });
  if (!jobs.length) { B.sorted = B.thin = true; return; } const w = new Worker(new URL('./patchworker.js', import.meta.url), { type: 'module' });
  // copies are made while the page has nothing else to do, a few milliseconds at a time; answers come back in the same order
  const tasks = jobs.flatMap((j) => j.big.map((x) => x)), idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 200 }) : (f) => setTimeout(f, 20); let sent = 0, back = 0;
  const end = (say) => { w.terminate(); B.sorted = true; if (!B.thin) { B.slimming = true; simplify(app); } console.info(`[patches] ${say || `${(tris / 1e6).toFixed(2)} million triangles in ${patches} patches`} after ${((performance.now() - t0) / 1000).toFixed(1)} s`); };
  const next = () => {
    const until = performance.now() + 4; while (sent < tasks.length && sent - back < (attempt.level ? 3 : 24) && performance.now() < until) {
      const { g, flip, count } = tasks[sent++], P = g.attributes.position, ix = new Uint32Array(g.index.array.subarray(0, count)); if (flip) for (let t = 0; t + 2 < count; t += 3) { const x = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = x; }
      const pos = new Float32Array(P.count * 3); if (P.array instanceof Float32Array && P.itemSize === 3) pos.set(P.array.subarray(0, P.count * 3)); else for (let i = 0; i < P.count; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i); } w.postMessage({ pos, ix }, [pos.buffer, ix.buffer]);
    } if (sent < tasks.length) idle(next);
  };
  w.onerror = (e) => { console.warn('[patches]', e.message); end('some parts stay whole'); };
  w.onmessage = ({ data }) => { back++; job ||= jobs.shift(); got.push(data); if (got.length < job.big.length) return;
    const { b, big, list } = job; for (const x of big) tris += x.count / 3;
    if (list) { const sorted = { ix: got[0].ix }; for (const o of list) if (o.geometry === big[0].g) patches += single.use(o, big[0].g, sorted, got[0].list); }
    else { // the whole batch at once: its list of triangles is on the chip already, only the sorted stretches are written again
      let more = 0; const List = b.unit === 4 ? Uint32Array : Uint16Array; big.forEach(({ p }, q) => { const { ix, list: L } = got[q], all = new List(ix.length); for (let i = 0; i < ix.length; i++) all[i] = ix[i] + p.v0; b.write(p.start, all); p.patches = new Patches(L, p.start, p.flip); more += p.patches.n; });
      patches += more; b.room(more);
    } job = null; got = []; if (back === tasks.length) end(); };
  idle(next);
}
