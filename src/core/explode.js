// "Explode" demo (user): every separate shape of the rig drifts slowly outward, so the thousands of shapes it is built from can be seen.
//
// A shape is a connected piece of surface: vertices at the same place are joined, then triangles that share one. Each shape gets one offset,
// stored per vertex (exDir: xyz = how far in the mesh's own axes, w = when it sets off), and the vertex shader adds it. Nothing is rebuilt
// while it moves; one number (exK, 0 to 1) drives everything, shadows included.
//
// The offset: away from the middle of the rig, more to the sides than along it; away from the neighbours within half a metre, so a cluster of
// small parts opens up; the camper as a whole rises off the truck and big shells rise above what they covered. The camper's body comes apart as
// it was made: two mouldings, cut here along the seam (user).
//
// A group may go as a whole and look after its insides itself: userData.exCarry = { x, y, z, build, tick }. It is hidden while Explode is shut;
// build(progress) makes its shapes the first time and returns { parts, tris }. It is moved here, in JavaScript, so that parts in it can turn:
// x: [metres, from, to] = so far along x while the slider goes from `from` to `to`. tick(dt, k) is called every frame. A geometry in it may bring its
// own exDir. The engine's inside does this (truck/engine-internals.js).
// A group that must be out of the way first (the hood, before the engine is lifted out) says so: userData.exFirst = 0…1, when it sets off.
import * as THREE from 'three';

const K = new Float32Array(1);                                       // shared by every material: typed arrays are passed on by reference
export const lzExplode = { value: 0 };                               // zones.js: parts out of the rig are lit as outdoors

THREE.ShaderChunk.uv_pars_vertex += '\n#define EX_DECL\nattribute vec4 exDir;\nuniform float exK[ 1 ];\n';
{ const a = 'vec3 transformed = vec3( position );', b = THREE.ShaderChunk.begin_vertex;
  if (!b.includes(a)) throw new Error('begin_vertex layout changed');
  THREE.ShaderChunk.begin_vertex = b.replace(a, a + `
vec3 exOff = vec3( 0.0 );
#ifdef EX_DECL
	{ float q = clamp( ( exK[ 0 ] - exDir.w * 0.4 ) / 0.6, 0.0, 1.0 ); exOff = exDir.xyz * ( q * q * ( 3.0 - 2.0 * q ) ); transformed += exOff; }
#endif
`); }
for (const k of Object.keys(THREE.ShaderLib)) THREE.ShaderLib[k].uniforms.exK = { value: K };

/** connected pieces of a geometry: piece number per vertex */
export function pieces(geo) {
  const p = geo.attributes.position, n = p.count, ix = geo.index, size = 1 << Math.ceil(Math.log2(n * 2 + 8)), mask = size - 1;
  const table = new Int32Array(size).fill(-1), q = new Int32Array(n * 3), up = new Int32Array(n);
  for (let i = 0; i < n; i++) {                                      // join vertices closer than 0.05 mm
    const x = q[i * 3] = Math.round(p.getX(i) * 20000), y = q[i * 3 + 1] = Math.round(p.getY(i) * 20000), z = q[i * 3 + 2] = Math.round(p.getZ(i) * 20000);
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask, j;
    while ((j = table[h]) >= 0 && (q[j * 3] !== x || q[j * 3 + 1] !== y || q[j * 3 + 2] !== z)) h = (h + 1) & mask;
    if (j < 0) { table[h] = i; up[i] = i; } else up[i] = j;
  }
  const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const tri = (ix ? ix.count : n) / 3 | 0, at = ix ? (k) => ix.getX(k) : (k) => k;
  for (let t = 0; t < tri; t++) { const a = find(at(t * 3)), b = find(at(t * 3 + 1)); if (a !== b) up[b] = a; const c = find(at(t * 3 + 2)), d = find(a); if (c !== d) up[c] = d; }
  const id = new Int32Array(n), num = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); let k = num.get(r); if (k === undefined) num.set(r, k = num.size); id[i] = k; }
  return { id, count: num.size, tris: tri };
}

/** A surface that is really two mouldings: every triangle is cut along side(x, y, z) = 0, so each half has its own vertices. Used for this demo only. */
function halves(geo, side) {
  const names = Object.keys(geo.attributes), A = names.map((k) => geo.attributes[k]), ix = geo.index, n = (ix ? ix.count : A[0].count) / 3 | 0, out = [names.map(() => []), names.map(() => [])], pos = geo.attributes.position;
  const read = (i) => A.map((a) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k))), at = names.indexOf('position');
  const mix = (a, b, t) => a.map((q, k) => q.map((v, c) => v + (b[k][c] - v) * t)), add = (h, v) => v.forEach((q, k) => { for (const c of q) out[h][k].push(c); });
  for (let t = 0; t < n; t++) {
    const V = [0, 1, 2].map((k) => read(ix ? ix.getX(t * 3 + k) : t * 3 + k)), D = V.map((v) => { const d = side(...v[at]); return Math.abs(d) < 1e-6 ? 0 : d; });
    for (const h of [0, 1]) {
      const s = h ? 1 : -1, poly = [];
      if (!D.some((d) => d * s > 0) && !(h && D.every((d) => d === 0))) continue;
      for (let k = 0; k < 3; k++) { const a = D[k] * s, b = D[(k + 1) % 3] * s; if (a >= 0) poly.push(V[k]); if (a * b < 0) poly.push(mix(V[k], V[(k + 1) % 3], a / (a - b))); }
      for (let k = 1; k + 1 < poly.length; k++) for (const v of [poly[0], poly[k], poly[k + 1]]) add(h, v);
    }
  }
  const g = new THREE.BufferGeometry(), low = out[0][at].length / 3, count = low + out[1][at].length / 3;
  names.forEach((k, i) => { const q = new Float32Array(count * A[i].itemSize); q.set(out[0][i]); q.set(out[1][i], out[0][i].length); g.setAttribute(k, new THREE.BufferAttribute(q, A[i].itemSize)); });
  g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere;
  return { g, id: Int32Array.from({ length: count }, (_, i) => (i < low ? 0 : 1)), count: 2, tris: count / 3 };
}

/** how far the mouldings of the camper's body go (metres): the roof half lifts off, the lower half stays above the bed, the seam moulding hangs between them */
const RISE = { shellLower: 1.35, seam: 3.05, shellUpper: 4.9 };

export function installExplode(app) {
  const st = app.explode = { k: 0, to: 0, active: false, busy: false, ready: false, parts: 0, tris: 0, onChange: null };
  const list = [], carried = [];                                     // { mesh, own geometry, geometry with exDir }; groups that go as a whole
  const tell = () => st.onChange?.(st);
  const shown = (o) => { for (; o && o !== app.root; o = o.parent) if (!o.visible) return false; return true; };

  async function prepare(progress) {
    app.root.updateMatrixWorld(true);
    const inv = app.root.matrixWorld.clone().invert(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), v = new THREE.Vector3(), meshes = [];
    carried.length = 0; app.root.traverse((o) => { if (o.userData.exCarry) carried.push(o); });
    const own = (o) => { for (; o && o !== app.root; o = o.parent) if (o.userData.exCarry) return true; return false; };
    app.root.traverse((o) => { if (o.isMesh && !o.userData.twin && !o.isSkinnedMesh && o.geometry?.attributes?.position && shown(o) && !own(o)) meshes.push(o); });
    let more = 0; for (const g of carried) { const c = g.userData.exCarry; c.home ||= g.position.clone(); const n = await c.build((p) => progress(p * 0.2)); more += n.parts; st.tris += n.tris; }
    const P = [];                                                    // one record per shape: centre, lowest point, size, camper or truck
    let clock = performance.now();
    for (let m = 0; m < meshes.length; m++) {
      const o = meshes[m], two = o.userData.exHalves && halves(o.geometry, o.userData.exHalves), g = two ? two.g : o.geometry, pos = g.attributes.position, lift = isCamper(o), first = early(o); M.multiplyMatrices(inv, o.matrixWorld);
      const e = { mesh: o, own: o.geometry, src: g, first: P.length, lin: null };
      if (o.isInstancedMesh) {
        if (!g.boundingBox) g.computeBoundingBox();
        e.inst = []; const b = new THREE.Box3();
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, I); I.premultiply(M); b.copy(g.boundingBox).applyMatrix4(I); e.inst.push(new THREE.Matrix3().setFromMatrix4(I)); P.push(shape(b.min, b.max, lift, undefined, first)); }
        st.tris += ((g.index ? g.index.count : pos.count) / 3 | 0) * o.count;
      } else {
        const whole = o.userData.exPart, c = two || (whole ? { id: new Int32Array(pos.count), count: 1, tris: (g.index ? g.index.count : pos.count) / 3 | 0 } : pieces(g)), lo = new Float32Array(c.count * 3).fill(1e9), hi = new Float32Array(c.count * 3).fill(-1e9);
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(M); const k = c.id[i] * 3; for (let a = 0; a < 3; a++) { const q = v.getComponent(a); if (q < lo[k + a]) lo[k + a] = q; if (q > hi[k + a]) hi[k + a] = q; } }
        for (let k = 0; k < c.count; k++) P.push(shape({ x: lo[k * 3], y: lo[k * 3 + 1], z: lo[k * 3 + 2] }, { x: hi[k * 3], y: hi[k * 3 + 1], z: hi[k * 3 + 2] }, lift, two ? (k ? 'shellUpper' : 'shellLower') : whole, first));
        e.id = c.id; e.lin = new THREE.Matrix3().setFromMatrix4(M); st.tris += c.tris;
      }
      list.push(e);
      if (performance.now() - clock > 24) { progress(0.2 + m / meshes.length * 0.7); await new Promise((r) => setTimeout(r)); clock = performance.now(); }
    }
    st.parts = P.length + more; spread(P);
    for (let m = 0; m < list.length; m++) {
      const e = list[m], g = new THREE.BufferGeometry(); let attr;
      g.index = e.src.index; for (const k of Object.keys(e.src.attributes)) g.attributes[k] = e.src.attributes[k];       // same buffers, plus one
      g.groups = e.src.groups; g.drawRange = e.src.drawRange; g.boundingBox = e.src.boundingBox; g.boundingSphere = e.src.boundingSphere;
      if (e.inst) {
        const a = new Float32Array(e.inst.length * 4);
        e.inst.forEach((lin, i) => { const s = P[e.first + i]; v.set(s.ox, s.oy, s.oz).applyMatrix3(lin.invert()); a.set([v.x, v.y, v.z, s.w], i * 4); });
        attr = new THREE.InstancedBufferAttribute(a, 4);
      } else {
        const n = e.src.attributes.position.count, a = new Float32Array(n * 4), lin = e.lin.invert(), many = P.length;
        const cnt = (list[m + 1]?.first ?? many) - e.first, loc = new Float32Array(cnt * 4);
        for (let k = 0; k < cnt; k++) { const s = P[e.first + k]; v.set(s.ox, s.oy, s.oz).applyMatrix3(lin); loc.set([v.x, v.y, v.z, s.w], k * 4); }
        for (let i = 0; i < n; i++) { const k = e.id[i] * 4; a[i * 4] = loc[k]; a[i * 4 + 1] = loc[k + 1]; a[i * 4 + 2] = loc[k + 2]; a[i * 4 + 3] = loc[k + 3]; }
        attr = new THREE.BufferAttribute(a, 4);
      }
      const part = e.mesh._part && !e.mesh._part.off ? e.mesh._part : null; if (part) { app.batch.scatter(part, attr.array); e.part = part; } else { g.setAttribute('exDir', attr); e.geo = g; } e.id = e.inst = e.lin = e.src = null;
      if (performance.now() - clock > 24) { progress(0.9 + 0.1 * m / list.length); await new Promise((r) => setTimeout(r)); clock = performance.now(); }
    }
    st.ready = true;
  }
  const camper = [app.parts?.camperExterior, app.parts?.camperInterior].map((q) => q?.root || q?.group || q).filter((q) => q?.isObject3D);
  const isCamper = (o) => { for (let q = o; q; q = q.parent) { if (camper.includes(q) || /camper/i.test(q.name)) return true; if (/truck/i.test(q.name)) return false; } return false; };
  const early = (o) => { for (let q = o; q && q !== app.root; q = q.parent) if (q.userData.exFirst !== undefined) return q.userData.exFirst; return undefined; };
  const shape = (a, b, lift, part, first) => ({ part, first, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, y0: a.y, d: Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), lift });

  function spread(P) {
    const cells = new Map(), key = (s) => `${Math.floor(s.x * 2)},${Math.floor(s.y * 2)},${Math.floor(s.z * 2)},${s.lift}`;
    for (const s of P) { if (s.part) continue; const k = key(s); let c = cells.get(k); if (!c) cells.set(k, c = { x: 0, y: 0, z: 0, n: 0 }); c.x += s.x; c.y += s.y; c.z += s.z; c.n++; }
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const s of P) {
      if (s.part) { s.ox = s.oz = s.w = 0; s.oy = RISE[s.part]; continue; }
      const c = cells.get(key(s)), vx = s.x - 1.3, vz = s.z, far = Math.min(1, Math.hypot(vx / 4.4, (s.y - 1.6) / 2.4, vz / 1.3) / 1.3);
      s.ox = vx * 0.95 + (s.x - c.x / c.n) * 2.2;
      s.oy = Math.max(0, s.y - (s.lift ? 0.9 : 0.35)) * 0.95 + (s.y - c.y / c.n) * 2.0 + (s.lift ? 1.5 : 0) + Math.min(2.6, Math.max(0, s.d - 1.5) * 0.55);
      s.oz = vz * 2.5 + (s.z - c.z / c.n) * 2.4;
      if (s.y0 + s.oy < 0.03) s.oy = Math.max(0, 0.03 - s.y0) + rnd() * 0.05;                                            // nothing goes into the ground
      s.w = Math.min(1, Math.max(0, 0.85 * (1 - far) + 0.15 * rnd()));                                                  // the outside sets off first
      if (s.first !== undefined) s.w = Math.min(s.w, s.first + 0.1 * s.w);
    }
  }

  const carry = (dt) => { for (const g of carried) { const c = g.userData.exCarry; for (const a of ['x', 'y', 'z']) { const [d, from, to] = c[a], t = Math.min(1, Math.max(0, (st.k - from) / (to - from))); g.position[a] = c.home[a] + d * t * t * (3 - 2 * t); } c.tick(dt, st.k); } };
  let saved = null;
  function enter() {
    st.active = true; lzExplode.value = 1; app.renderer.shadowMap.needsUpdate = true;
    saved = { auto: app.orbit.autoRotate, speed: app.orbit.autoRotateSpeed, cursor: app.orbit.zoomToCursor };
    app.batch?.apart(true); for (const e of list) { if (e.part) continue; e.cull = e.mesh.frustumCulled; e.mesh.frustumCulled = false; e.mesh.geometry = e.geo; } for (const g of carried) g.visible = true;
    app.setMode('orbit', { pos: [11.2, 4.6, 10.4], target: [1.5, 2.9, 0] }); app.orbit.update();
    app.orbit.autoRotate = true; app.orbit.autoRotateSpeed = 0.45; app.orbit.zoomToCursor = true;                                          // the wheel goes to what the mouse points at: a piston, a cam
  }
  function leave() {
    st.active = st.fast = false; K[0] = 0; lzExplode.value = 0; app.batch?.apart(false); for (const e of list) if (!e.part) { e.mesh.geometry = e.own; e.mesh.frustumCulled = e.cull; }
    for (const g of carried) { g.visible = false; g.position.copy(g.userData.exCarry.home); }
    app.orbit.autoRotate = saved.auto; app.orbit.autoRotateSpeed = saved.speed; app.orbit.zoomToCursor = saved.cursor; app._shadowDirty = true;
  }
  app.renderer.domElement.addEventListener('pointerdown', () => { if (st.active) app.orbit.autoRotate = false; });

  /** open or close; the first time the shapes are counted and sorted, a few seconds */
  st.toggle = async () => {
    if (st.busy) return;
    if (st.active || st.to > 0) { st.to = st.to > 0 ? 0 : 1; st.hold = st.fast = false; tell(); return; }
    if (!st.ready) { st.busy = true; st.progress = 0; tell(); try { await prepare((p) => { st.progress = p; tell(); }); } catch (e) { console.error('[explode]', e); list.length = 0; st.busy = false; tell(); return; } st.busy = false; }
    st.to = 1; st.hold = st.fast = false; enter(); tell();
  };
  /** put it back together and leave the mode */
  st.close = (fast = false) => { if (st.active) { st.to = 0; st.hold = false; st.fast = fast; tell(); } };      // fast: three times the speed, the panel goes at once (user)
  /** the slider */
  st.set = (k) => { if (!st.active) return; st.hold = true; st.k = st.to = k; tell(); };

  const OPEN = 20, SHUT = 9;                                         // seconds
  app.onUpdate((dt) => {
    if (!st.active) return;
    if (app.mode !== 'orbit' && st.to > 0) { st.to = 0; st.hold = false; }                                             // walking off puts it back together
    if (!st.hold && st.k !== st.to) { st.k = st.to > st.k ? Math.min(st.to, st.k + dt / OPEN) : Math.max(st.to, st.k - dt / SHUT * (st.fast ? 3 : 1)); tell(); }
    if (K[0] !== st.k) { K[0] = st.k; app._shadowDirty = true; }
    carry(dt);
    if (st.k <= 0 && st.to <= 0 && !st.hold) { leave(); tell(); }                                                      // slid back to nothing by hand, the mode stays open (user)
  });
  return st;
}
