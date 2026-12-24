// src/core/geomfast.js gives what three.js gives, bit for bit. No browser needed.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as U from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry as Rounded } from 'three/addons/geometries/RoundedBoxGeometry.js';
const A = THREE.BufferAttribute.prototype, G = THREE.BufferGeometry.prototype, names = [[A, 'applyMatrix4'], [A, 'applyNormalMatrix'], [A, 'clone'], [G, 'computeBoundingBox'], [G, 'computeBoundingSphere'], [G, 'computeVertexNormals'], [G, 'normalizeNormals'], [G, 'toNonIndexed'], [G, 'clone']];
const old = names.map(([p, k]) => p[k]), fast = await import('../src/core/geomfast.js'), now = names.map(([p, k]) => p[k]);
const as = (list, f) => { const keep = names.map(([p, k]) => p[k]); names.forEach(([p, k], i) => { p[k] = list[i]; }); try { return f(); } finally { names.forEach(([p, k], i) => { p[k] = keep[i]; }); } };
const bytes = (a) => `${a.array.constructor.name}/${a.itemSize}/${a.normalized}/${a.gpuType}/${a.version}:` + Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength).toString('base64');
const say = (g) => ({ type: g.type, parameters: g.parameters && { ...g.parameters }, keys: Object.keys(g.attributes), index: g.index && bytes(g.index), at: Object.values(g.attributes).map(bytes), groups: g.groups, box: g.boundingBox && JSON.stringify(g.boundingBox), ball: g.boundingSphere && JSON.stringify(g.boundingSphere), range: g.drawRange, moved: g._transformed });
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, M = new THREE.Matrix4().compose(new THREE.Vector3(1.23, -4.5, 0.7), new THREE.Quaternion(0.2, -0.4, 0.1, 0.8).normalize(), new THREE.Vector3(1.1, -0.7, 2.3));
const shapes = () => { s = 7; const soup = new THREE.BufferGeometry(); soup.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 900 }, () => Math.round(rnd() * 12) / 10 - 0.6), 3)); const big = new THREE.PlaneGeometry(3, 2, 300, 230), short = new THREE.SphereGeometry(1, 9, 7); short.setAttribute('uv', new THREE.BufferAttribute(Uint16Array.from({ length: short.attributes.uv.count * 2 }, () => rnd() * 65535), 2, true)); big.setDrawRange(3, 99);
  return [new THREE.BoxGeometry(1, 2, 3, 2, 3, 1), new THREE.SphereGeometry(0.3, 24, 16), new THREE.TorusKnotGeometry(0.2, 0.05, 90, 8), new THREE.CylinderGeometry(0, 0.4, 1, 12), new THREE.IcosahedronGeometry(1, 3), soup, big, short]; };
const both = (what, f) => test(what, () => { const a = as(old, () => shapes().map((g) => f(g, false))), b = as(now, () => shapes().map((g) => f(g, true))); a.forEach((x, i) => assert.deepEqual(say(b[i]), say(x), `${what}, shape ${i}`)); });

both('moved', (g) => { g.computeBoundingBox(); g.computeBoundingSphere(); return g.applyMatrix4(M); });
both('seen in perspective', (g) => g.applyMatrix4(new THREE.Matrix4().makePerspective(-1, 1, 1, -1, 0.1, 10)));
both('normals', (g) => { g.computeVertexNormals(); g.computeVertexNormals(); return g; });
both('new normals', (g) => { g.deleteAttribute('normal'); g.computeVertexNormals(); return g; });
both('copy', (g) => { g.computeBoundingBox(); g.name = 'x'; return g.clone().clone(); });
both('loose', (g) => (g.index ? g.toNonIndexed() : g));
for (const t of [1e-4, 1e-5, 0.01, 0]) both(`one corner for equal ones, ${t}`, (g, f) => { g.computeBoundingSphere(); return (f ? fast : U).mergeVertices(g, t); });
both('one corner, places only', (g, f) => { g.deleteAttribute('normal'); g.deleteAttribute('uv'); const q = (f ? fast : U).mergeVertices(g.index ? g.toNonIndexed() : g); q.computeVertexNormals(); return q; });
both('joined', (g, f) => { const q = g.clone().translate(1, 2, 3); return (f ? fast : U).mergeGeometries([g, q, g.clone()]); });
both('joined in groups', (g, f) => (f ? fast : U).mergeGeometries([g, g.clone()], true));
test('rounded boxes', () => { for (const q of [[1, 2, 3, 2, 0.1], [0.3, 0.02, 0.5, 3, 0.004], [0.1, 0.1, 0.1, 1, 0.5], [0.61, 0.018, 0.32, 4, 0.002], [2, 1, 1]]) { const a = as(old, () => say(new Rounded(...q))), b = say(new fast.RoundedBoxGeometry(...q)); assert.deepEqual(b, a); } });
