// Shapes worked out beforehand. Half of the time the rig takes to build goes into a few hundred skins, castings and cushions that come out the same on every visit. After each build
// scripts/shapes.mjs opens the page once, writes down what these functions returned (DIR/shapes/*), and from then on the page finds the result instead of computing it.
//
//   made(name, fn, args)   in the place of fn(...args). fn may only look at its arguments and fixed numbers, touch nothing else, and return a shape, or plain lists and objects of shapes and numbers
//   which one              the n-th call of a name is the n-th result; a check over the numbers handed over tells whether it is the right one
//   when in doubt          compute: nothing there yet (it is never waited for), another device, a check that does not fit. The picture is the same either way (scripts/geohash.mjs, ?nomade)
import * as THREE from 'three';

const here = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, OFF = !here || here.has('nomade'), SOME = here?.get('made')?.split(',');      // ?made=a,b: only these, to find out which one is not what it should be
const turn = new Map(), kept = new Map(); let deep = 0, tape = null, shut = false; const arrays = new Map(); export const shelf = { had: 0, computed: 0, wrong: 0, late: 0, open: false };
/** scripts/shapes.mjs and scripts/madecost.mjs: write everything down */
export const record = (list) => { tape = list; };
if (typeof window !== 'undefined' && window.__tape) record(window.__tape);

/** a number for the numbers in `v` (rounded: the last digits differ between browsers) */
function sum(v, h = 7, d = 0) {
  if (typeof v === 'number') return Math.imul(h, 31) + Math.round(v * 1e4) | 0; if (v === null || typeof v !== 'object' || d > 4) return Math.imul(h, 31) + (typeof v === 'function' ? 1 : v ? 2 : 3) | 0;
  if (v.isBufferGeometry) return sum(v.attributes.position?.count || 0, h, d + 1); if (v.isMaterial || v.isObject3D) return Math.imul(h, 31) + 4 | 0;
  const a = Array.isArray(v) || ArrayBuffer.isView(v) ? v : Object.values(v), n = a.length; h = Math.imul(h, 31) + n | 0; for (let i = 0; i < n; i += Math.max(1, Math.ceil(n / 24))) h = sum(a[i], h, d + 1); return h;
}
const USUAL = new Set(Object.keys(new THREE.BufferGeometry()).concat('parameters', '_id', 'id', 'type'));
/** a result as plain lists: what can be stored. Copies: whoever gets the shape goes on bending it */
export function flat(r) {
  if (r === undefined || (typeof r === 'number' && (!Number.isFinite(r) || Object.is(r, -0)))) return { $: 'odd', v: Object.is(r, -0) ? '-0' : String(r) };      // JSON has no place for them
  if (r === null || typeof r === 'number' || typeof r === 'string' || typeof r === 'boolean') return r;
  if (r.isBufferGeometry) { if (Object.keys(r.morphAttributes).length || r.drawRange.start || Number.isFinite(r.drawRange.count)) throw new Error('a shape with more than corners');
    const more = Object.keys(r).filter((k) => !USUAL.has(k)); if (more.length) throw new Error('a shape with notes of its own: ' + more);
    return { $: 'shape', at: Object.entries(r.attributes).map(([k, a]) => { if (a.isInterleavedBufferAttribute) throw new Error('interleaved'); return [k, a.array.slice(), a.itemSize, a.normalized ? 1 : 0]; }), ix: r.index ? r.index.array.slice() : null, groups: r.groups.map((g) => [g.start, g.count, g.materialIndex]), box: !!r.boundingBox, ball: !!r.boundingSphere, name: r.name || '', more: JSON.stringify(r.userData) }; }
  if (ArrayBuffer.isView(r)) return r.slice(); if (Array.isArray(r)) return r.map(flat); if (Object.getPrototypeOf(r) === Object.prototype) return { $: 'things', of: Object.entries(r).map(([k, v]) => [k, flat(v)]) }; throw new Error('cannot be stored: ' + (r.constructor?.name || typeof r));
}
const ODD = { undefined, NaN, Infinity, '-Infinity': -Infinity, '-0': -0 };
/** and back; `A`: the arrays that have arrived */
function full(q, A) {
  if (q === null || typeof q !== 'object') return q; if (Array.isArray(q)) return q.map((v) => full(v, A)); if (q.$ === 'a') return A.get(q.a); if (q.$ === 'odd') return ODD[q.v]; if (q.$ === 'things') return Object.fromEntries(q.of.map(([k, v]) => [k, full(v, A)]));
  const g = new THREE.BufferGeometry(); for (const [k, a, n, norm] of q.at) g.setAttribute(k, new THREE.BufferAttribute(A.get(a), n, !!norm)); if (q.ix !== null) g.setIndex(new THREE.BufferAttribute(A.get(q.ix), 1)); for (const [a, b, c] of q.groups) g.addGroup(a, b, c); if (q.name) g.name = q.name; if (q.more !== '{}') g.userData = JSON.parse(q.more);
  if (q.box) g.computeBoundingBox(); if (q.ball) g.computeBoundingSphere(); return g;
}

/** Every list of numbers belongs to one shape. Whoever takes it off the shelf leaves nothing behind: kept until the rig stood, they were 27 MB too many just when a phone has the least room. */
const taking = { get(i) { const a = arrays.get(i); arrays.delete(i); return a; } };
const forget = (q) => { if (q === null || typeof q !== 'object') return; if (Array.isArray(q)) q.forEach(forget); else if (q.$ === 'a') arrays.delete(q.a); else if (q.$ === 'things') q.of.forEach(([, v]) => forget(v)); else if (q.$ === 'shape') { q.at.forEach(([, a]) => arrays.delete(a)); if (q.ix !== null) arrays.delete(q.ix); } };

/** core/shelf.js: they have arrived. (What has been asked for already is no longer needed) */
export function fill({ items, arrays: A, more }) {
  if (shut) return; for (const [i, a] of A) arrays.set(i, a);
  for (const [key, check, q] of items) { const [name, n] = key.split(' '); if (+n >= (turn.get(name) || 0)) kept.set(key, [check, q]); else forget(q); }
  shelf.open = true; if (!shelf.here) shelf.here = Math.round(performance.now()); if (!more) shelf.all = Math.round(performance.now());
}
export const wanted = () => !OFF && !tape;
/** the rig stands: what nobody asked for goes */
export function closeShelf() { shelf.open = false; shelf.left = kept.size; kept.clear(); arrays.clear(); shut = true; }

/** ?made=check: compute everything all the same, and say what is not equal */
function apart(a, b, at = '') {
  if (ArrayBuffer.isView(a)) { if (a.constructor !== b?.constructor || a.length !== b.length) return `${at} ${a.constructor.name} ${a.length} / ${b?.constructor.name} ${b?.length}`; let n = 0, most = 0; for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) { n++; most = Math.max(most, Math.abs(a[i] - b[i])); } return n ? `${at} ${n} of ${a.length} numbers, by up to ${most.toPrecision(2)}` : ''; }
  if (a === null || typeof a !== 'object') return Object.is(a, b) ? '' : `${at} ${a} / ${b}`; for (const k of Object.keys(a)) { const d = apart(a[k], b?.[k], at + '.' + k); if (d) return d; } return '';
}

export function made(name, fn, args) {
  if (OFF || deep) return fn(...args); const n = turn.get(name) || 0, key = name + ' ' + n; turn.set(name, n + 1);
  if (!tape && shelf.open) { const q = kept.get(key); if (q && SOME?.[0] === 'check') { deep++; const a = flat(fn(...args)), b = flat(full(q[1], arrays)); deep--; const d = apart(a, b); if (d) (shelf.apart ||= []).push(key + ': ' + d); shelf.had++; return full(q[1], arrays); } if (q && (!SOME || SOME.includes(name))) { kept.delete(key); if (q[0] === sum(args)) { shelf.had++; return full(q[1], taking); } shelf.wrong++; forget(q[1]); } else shelf.late++; }
  const check = tape && sum(args), t = tape && performance.now(); deep++; try { const r = fn(...args); shelf.computed++; if (tape) { const ms = performance.now() - t; try { tape.push({ key, check, ms, part: globalThis.__building, r: flat(r) }); } catch (e) { tape.push({ key, ms, bad: e.message }); } } return r; } finally { deep--; }
}
