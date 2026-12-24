// The same sums as three.js, without an object or a function call for every number. Building the rig touches about ten million corners, each of them several times (moved,
// merged, given normals, measured), and most shapes are made only once: too seldom for the browser to speed up three's general way, which asks a Vector3 and three getters per
// corner. Everything here gives what three.js r187 gives, bit for bit (scripts/geohash.mjs compares a whole rig); whatever is out of the ordinary goes the old way.
// Imported first by main.js: the methods are exchanged for every shape. The helpers at the end are imported instead of three's own.
import * as THREE from 'three';
import * as U from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry as Rounded } from 'three/addons/geometries/RoundedBoxGeometry.js';

const A = THREE.BufferAttribute.prototype, G = THREE.BufferGeometry.prototype, slow = { mat4: A.applyMatrix4, normal: A.applyNormalMatrix, cloneA: A.clone, box: G.computeBoundingBox, ball: G.computeBoundingSphere, normals: G.computeVertexNormals, unit: G.normalizeNormals, loose: G.toNonIndexed, cloneG: G.clone };
/** three numbers a corner, in plain floats */
const plain = (a) => a !== undefined && a.isBufferAttribute === true && a.itemSize === 3 && a.normalized === false && a.array instanceof Float32Array && a.array.length === a.count * 3;

A.applyMatrix4 = function (m) {
  if (!plain(this)) return slow.mat4.call(this, m);
  const p = this.array, n = p.length, [a, b, c, d, e, f, g, h, i, j, k, l, tx, ty, tz, tw] = m.elements, flat = d === 0 && h === 0 && l === 0 && tw === 1;
  for (let o = 0; o < n; o += 3) { const x = p[o], y = p[o + 1], z = p[o + 2]; if (flat) { p[o] = a * x + e * y + i * z + tx; p[o + 1] = b * x + f * y + j * z + ty; p[o + 2] = c * x + g * y + k * z + tz; } else { const w = 1 / (d * x + h * y + l * z + tw); p[o] = (a * x + e * y + i * z + tx) * w; p[o + 1] = (b * x + f * y + j * z + ty) * w; p[o + 2] = (c * x + g * y + k * z + tz) * w; } }
  return this;
};
A.applyNormalMatrix = function (m) {
  if (!plain(this)) return slow.normal.call(this, m); const p = this.array, n = p.length, [a, b, c, d, e, f, g, h, i] = m.elements;
  for (let o = 0; o < n; o += 3) { const x = p[o], y = p[o + 1], z = p[o + 2], u = a * x + d * y + g * z, v = b * x + e * y + h * z, w = c * x + f * y + i * z, s = 1 / (Math.sqrt(u * u + v * v + w * w) || 1); p[o] = u * s; p[o + 1] = v * s; p[o + 2] = w * s; }
  return this;
};
// three copies the numbers twice, and builds a standard box, tube … only to throw its contents away
A.clone = function () { return this.isInstancedBufferAttribute || !this.isBufferAttribute ? slow.cloneA.call(this) : new THREE.BufferAttribute(this.array, this.itemSize).copy(this); };
/** a copy of everything but the numbers */
const bare = (g) => {
  const q = new THREE.BufferGeometry(); q.type = g.type; if (g.parameters !== undefined) q.parameters = { ...g.parameters }; q.name = g.name; q.morphTargetsRelative = g.morphTargetsRelative; for (const e of g.groups) q.addGroup(e.start, e.count, e.materialIndex);
  if (g.boundingBox !== null) q.boundingBox = g.boundingBox.clone(); if (g.boundingSphere !== null) q.boundingSphere = g.boundingSphere.clone(); q.drawRange.start = g.drawRange.start; q.drawRange.count = g.drawRange.count; q.userData = g.userData; q._transformed = g._transformed; return q;
};
const usual = (g) => !g.isInstancedBufferGeometry && Object.keys(g.morphAttributes).length === 0;
G.clone = function () { if (!usual(this)) return slow.cloneG.call(this); const q = bare(this); if (this.index !== null) q.setIndex(this.index.clone()); const data = {}; for (const k in this.attributes) q.setAttribute(k, this.attributes[k].clone(data)); return q; };

G.toNonIndexed = function () {
  const all = Object.values(this.attributes); if (this.index === null || !usual(this) || !all.every((a) => a.isBufferAttribute)) return slow.loose.call(this);
  const q = new THREE.BufferGeometry(), ix = this.index.array, n = ix.length;
  for (const k in this.attributes) {
    const a = this.attributes[k], s = a.itemSize, from = a.array, to = new from.constructor(n * s);
    if (s === 3) for (let i = 0, o = 0; i < n; i++, o += 3) { const j = ix[i] * 3; to[o] = from[j]; to[o + 1] = from[j + 1]; to[o + 2] = from[j + 2]; }
    else if (s === 2) for (let i = 0, o = 0; i < n; i++, o += 2) { const j = ix[i] * 2; to[o] = from[j]; to[o + 1] = from[j + 1]; }
    else for (let i = 0, o = 0; i < n; i++) for (let c = 0, j = ix[i] * s; c < s; c++) to[o++] = from[j++];
    q.setAttribute(k, new THREE.BufferAttribute(to, s, a.normalized));
  }
  q.morphTargetsRelative = this.morphTargetsRelative; for (const g of this.groups) q.addGroup(g.start, g.count, g.materialIndex); return q;
};

const span = (p, box) => { let ax = Infinity, ay = Infinity, az = Infinity, bx = -Infinity, by = -Infinity, bz = -Infinity; for (let o = 0; o < p.length; o += 3) { const x = p[o], y = p[o + 1], z = p[o + 2]; ax = Math.min(ax, x); ay = Math.min(ay, y); az = Math.min(az, z); bx = Math.max(bx, x); by = Math.max(by, y); bz = Math.max(bz, z); } box.min.set(ax, ay, az); box.max.set(bx, by, bz); return box; }, about = new THREE.Box3();
G.computeBoundingBox = function () { const p = this.attributes.position; if (!plain(p) || this.morphAttributes.position) return slow.box.call(this); span(p.array, this.boundingBox ??= new THREE.Box3()); if (Number.isNaN(this.boundingBox.min.x + this.boundingBox.min.y + this.boundingBox.min.z)) slow.box.call(this); };
G.computeBoundingSphere = function () {
  const q = this.attributes.position; if (!plain(q) || this.morphAttributes.position) return slow.ball.call(this); const p = q.array, s = (this.boundingSphere ??= new THREE.Sphere()), { x, y, z } = span(p, about).getCenter(s.center); let far = 0;
  for (let o = 0; o < p.length; o += 3) { const u = x - p[o], v = y - p[o + 1], w = z - p[o + 2]; far = Math.max(far, u * u + v * v + w * w); } s.radius = Math.sqrt(far); if (Number.isNaN(s.radius)) slow.ball.call(this);
};

G.normalizeNormals = function () { const q = this.attributes.normal; if (!plain(q)) return slow.unit.call(this); const p = q.array; for (let o = 0; o < p.length; o += 3) { const x = p[o], y = p[o + 1], z = p[o + 2], s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); p[o] = x * s; p[o + 1] = y * s; p[o + 2] = z * s; } };
G.computeVertexNormals = function () {
  const pos = this.attributes.position, ix = this.index?.array; let nor = this.attributes.normal; if (!plain(pos) || (nor !== undefined && nor.count === pos.count && !plain(nor)) || (ix ? ix.length : pos.count) % 3) return slow.normals.call(this);
  if (nor === undefined || nor.count !== pos.count) this.setAttribute('normal', nor = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3)); else nor.array.fill(0); const p = pos.array, q = nor.array, n = ix ? ix.length : pos.count;
  for (let i = 0; i < n; i += 3) {
    const a = (ix ? ix[i] : i) * 3, b = (ix ? ix[i + 1] : i + 1) * 3, c = (ix ? ix[i + 2] : i + 2) * 3, bx = p[b], by = p[b + 1], bz = p[b + 2], ux = p[c] - bx, uy = p[c + 1] - by, uz = p[c + 2] - bz, vx = p[a] - bx, vy = p[a + 1] - by, vz = p[a + 2] - bz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (!ix) { q[a] = q[b] = q[c] = x; q[a + 1] = q[b + 1] = q[c + 1] = y; q[a + 2] = q[b + 2] = q[c + 2] = z; continue; }
    const ax = q[a] + x, ay = q[a + 1] + y, az = q[a + 2] + z, ex = q[b] + x, ey = q[b + 1] + y, ez = q[b + 2] + z, fx = q[c] + x, fy = q[c + 1] + y, fz = q[c + 2] + z;      // read all three before writing: a sliver may name a corner twice
    q[a] = ax; q[a + 1] = ay; q[a + 2] = az; q[b] = ex; q[b + 1] = ey; q[b + 2] = ez; q[c] = fx; q[c + 1] = fy; q[c + 2] = fz;
  }
  this.normalizeNormals(); nor.needsUpdate = true;
};

const indexOf = (ix, top) => new THREE.BufferAttribute(top >= 65535 ? ix : new Uint16Array(ix), 1);                                                                     // the same choice as three's setIndex([…])

export function mergeGeometries(list, groups = false) {
  const g0 = list[0], names = Object.keys(g0.attributes), indexed = g0.index !== null;
  if (groups || !list.every((g) => usual(g) && (g.index !== null) === indexed && g.morphTargetsRelative === g0.morphTargetsRelative && g.attributes.position && Object.keys(g.attributes).length === names.length && names.every((k) => { const a = g.attributes[k], b = g0.attributes[k]; return a && a.isBufferAttribute && b.isBufferAttribute && a.array.constructor === b.array.constructor && a.itemSize === b.itemSize && a.normalized === b.normalized && a.gpuType === b.gpuType; }))) return U.mergeGeometries(list, groups);
  const q = new THREE.BufferGeometry(); q.morphTargetsRelative = g0.morphTargetsRelative;
  if (indexed) { let n = 0; for (const g of list) n += g.index.count; const ix = new Uint32Array(n); let o = 0, base = 0, top = 0; for (const g of list) { const a = g.index.array, m = g.index.count; for (let i = 0; i < m; i++) { const v = a[i] + base; if (v > top) top = v; ix[o++] = v; } base += g.attributes.position.count; } q.setIndex(indexOf(ix, top)); }
  for (const k of names) { const b = g0.attributes[k]; let n = 0; for (const g of list) n += g.attributes[k].count * b.itemSize; const to = new b.array.constructor(n), r = new THREE.BufferAttribute(to, b.itemSize, b.normalized); let o = 0; for (const g of list) { const a = g.attributes[k]; to.set(a.array, o); o += a.count * b.itemSize; } r.gpuType = b.gpuType; q.setAttribute(k, r); }
  return q;
}

/** Corners whose numbers all round to the same become one. three writes the rounded numbers of each corner into a text and looks that up; here they stay numbers. */
export function mergeVertices(g, tolerance = 1e-4) {
  const names = Object.keys(g.attributes), L = names.map((k) => g.attributes[k]), P = g.attributes.position; if (!usual(g) || !P || !L.every((a) => a.isBufferAttribute && !a.isInstancedBufferAttribute && a.itemSize <= 4 && a.count >= P.count)) return U.mergeVertices(g, tolerance);
  tolerance = Math.max(tolerance, Number.EPSILON); const mult = Math.pow(10, Math.log10(1 / tolerance)), add = tolerance * 0.5 * mult, S = L.reduce((s, a) => s + a.itemSize, 0), from = g.index?.array, n = from ? g.index.count : P.count, V = P.count;
  const Q = new Float64Array(V * S), H = new Int32Array(V); { let at = 0; for (const a of L) { const s = a.itemSize, r = a.array, norm = a.normalized; for (let v = 0; v < V; v++) { let h = H[v]; for (let c = 0; c < s; c++) { let t = Math.trunc((norm ? a.getComponent(v, c) : r[v * s + c]) * mult + add); if (t !== t) t = 1e300; Q[v * S + at + c] = t; h = Math.imul(h ^ t, 0x9e3779b1) ^ (h >>> 15); } H[v] = h; } at += s; } }
  let cap = 16; while (cap < V * 2) cap <<= 1; const T = new Int32Array(cap).fill(-1), first = new Uint32Array(V), ix = new Uint32Array(n), known = from ? new Int32Array(V).fill(-1) : null; let m = 0;
  for (let i = 0; i < n; i++) {
    const v = from ? from[i] : i; if (known && known[v] >= 0) { ix[i] = known[v]; continue; } let h = H[v]; h = (h ^ (h >>> 13)) & (cap - 1); let j;
    for (;;) { j = T[h]; if (j < 0) { T[h] = j = m; first[m++] = v; break; } let same = true; for (let c = 0, a = v * S, b = first[j] * S; c < S; c++) if (Q[a + c] !== Q[b + c]) { same = false; break; } if (same) break; h = (h + 1) & (cap - 1); }
    ix[i] = j; if (known) known[v] = j;
  }
  const q = bare(g); names.forEach((k, w) => { const a = L[w], s = a.itemSize, r = a.array, to = new r.constructor(m * s); for (let j = 0, o = 0; j < m; j++) for (let c = 0, e = first[j] * s; c < s; c++) to[o++] = r[e++]; const b = new THREE.BufferAttribute(to, s, a.normalized); b.name = a.name; b.usage = a.usage; b.gpuType = a.gpuType; q.setAttribute(k, b); });
  q.setIndex(indexOf(ix, m - 1)); return q;
}
export const { toCreasedNormals } = U;

// Rounded boxes, the rig has two thousand of them: for one number of segments the directions of all corners are the same, whatever the size of the box
const FACES = [[2, 1, 0, 1, 2, 1], [2, 1, 1, 1, 2, 1], [0, 2, 1, 2, 0, 0], [0, 2, 1, 2, 0, 1], [0, 1, 1, 1, 0, 1], [0, 1, 0, 1, 0, 1]], moulds = new Map();      // per face, for u and v: along which axis, seen along which, counted backwards?
const mould = (N) => {
  if (moulds.has(N)) return moulds.get(N); const b = new THREE.BoxGeometry(1, 1, 1, N, N, N), p = b.toNonIndexed().attributes.position.array, n = p.length / 3, sign = new Int8Array(n * 3), dir = new Float64Array(n * 3), arc = new Float64Array(n * 2), front = new Uint8Array(n * 2), half = 0.5 / N, v = new THREE.Vector3(), t = new THREE.Vector3(), face = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromArray(p, i * 3); for (const [c, k] of [[0, 'x'], [1, 'y'], [2, 'z']]) { sign[i * 3 + c] = Math.sign(v[k]); v[k] -= Math.sign(v[k]) * half; } v.normalize(); v.toArray(dir, i * 3);
    const s = Math.floor(i * 3 / (p.length / 6)), F = FACES[s]; face.set(0, 0, 0).setComponent(s >> 1, s & 1 ? -1 : 1);
    for (let c = 0; c < 2; c++) { t.copy(v).setComponent(F[c * 3 + 1], 0).normalize(); arc[i * 2 + c] = 1.0 - (t.angleTo(face) / (Math.PI / 4)); front[i * 2 + c] = Math.sign(t.getComponent(F[c * 3])) === 1 ? 1 : 0; }
  }
  const m = { n, sign, dir, arc, front, groups: b.groups }; moulds.set(N, m); return m;
};
export class RoundedBoxGeometry extends THREE.BufferGeometry {
  constructor(width = 1, height = 1, depth = 1, segments = 2, radius = 0.1) {
    super(); if (segments < 1) return new Rounded(width, height, depth, segments, radius);
    radius = Math.min(width / 2, height / 2, depth / 2, radius); this.type = 'RoundedBoxGeometry'; this.parameters = { width, height, depth, segments, radius };
    const { n, sign, dir, arc, front, groups } = mould(segments * 2 + 1), P = new Float32Array(n * 3), N = new Float32Array(dir), T = new Float32Array(n * 2), size = [width, height, depth], bx = width * (1 / 2) - radius, by = height * (1 / 2) - radius, bz = depth * (1 / 2) - radius;
    for (let i = 0; i < n * 3; i += 3) { P[i] = bx * sign[i] + dir[i] * radius; P[i + 1] = by * sign[i + 1] + dir[i + 1] * radius; P[i + 2] = bz * sign[i + 2] + dir[i + 2] * radius; }
    const round = 2 * Math.PI * radius / 4, share = size.map((s) => { const mid = Math.max(s - 2 * radius, 0); return [0.5 * round / (round + mid), mid / (round + mid)]; });
    for (let s = 0, i = 0; s < 6; s++) { const F = FACES[s], [au, lu] = share[F[0]], [av, lv] = share[F[3]], bu = F[2] === 1, bv = F[5] === 1; for (const e = (s + 1) * n / 6; i < e; i++) { const j = i * 2, u = front[j] ? arc[j] * au : lu + au + au * (1.0 - arc[j]), v = front[j + 1] ? arc[j + 1] * av : lv + av + av * (1.0 - arc[j + 1]); T[j] = bu ? 1.0 - u : u; T[j + 1] = bv ? 1.0 - v : v; } }
    this.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.setAttribute('normal', new THREE.BufferAttribute(N, 3)); this.setAttribute('uv', new THREE.BufferAttribute(T, 2)); for (const g of groups) this.addGroup(g.start, g.count, g.materialIndex);
  }
}
