// Less work per frame, same picture.
//
// 1. Shared values once. Lamps, light zones, baked light and exposure are the same for every material, but three hands all of a material's values to
//    its shader again whenever the material changes: a thousand times a frame, arrays and all. A shader keeps what it was given, so within one
//    render() each of these needs to be sent to each shader only once. Another render() (a mirror, a light probe, back to the main picture) has
//    another camera, so everything is sent again: `turn` is a new number each time one begins or ends.
//    Lists that have the same content as last time are not sent at all.
// 2. Positions only when something moved. Every render() worked out the place of all 3,400 objects again; now it happens once a frame, and only for
//    those that really moved.
import * as THREE from 'three';
import { note } from './detailcull.js';
import { shown } from './seenswitch.js';

// (names tell which values are shared by all materials; a value of a material of its own must not start like this, or it reaches only the first one)
const SHARED = /^(lz|gi|exK|exB|cut|pointLights|spotLights|directionalLights|hemisphereLights|rectAreaLights|ambientLightColor|lightProbe|directionalLightShadows|spotLightMatrix|directionalShadowMatrix|fog|toneMappingExposure)/;
const SAMPLER = new Set([0x8b5e, 0x8b5f, 0x8b60, 0x8b62, 0x8dc1, 0x8dc5, 0x8dc4, 0x8dca, 0x8dd2, 0x8dcb, 0x8dd3, 0x8dcc, 0x8dd4, 0x8dcf, 0x8dd7]);      // these pick a texture unit and must be set every time

export function installFastPath(app) {
  const r = app.renderer, scene = app.scene, known = new WeakSet(); let turn = 1, count = -1, off = false;
  const samplers = (u) => (u.seq ? u.seq.some(samplers) : SAMPLER.has(u.activeInfo?.type ?? u.type));
  // Lists of numbers (light boxes, probes, the layout of the baked light) hardly ever change, and a shader keeps what it was given for good. Each list is
  // compared with its last content once per picture; a shader that has this very content gets nothing. That was a third of all calls to the driver.
  const lists = new Map(), num = new Float64Array(4096), fill = (v) => { let n = 0; if (typeof v[0] === 'number') { if (v.length > 4096) return -1; for (let i = 0; i < v.length; i++) num[n++] = v[i]; return n; }
    for (let i = 0; i < v.length; i++) { const e = v[i]; if (e == null || n > 4000) return -1; if (e.elements) for (let k = 0; k < e.elements.length; k++) num[n++] = e.elements[k]; else if (e.isColor) { num[n++] = e.r; num[n++] = e.g; num[n++] = e.b; } else if (typeof e.x === 'number') { num[n++] = e.x; num[n++] = e.y; num[n++] = e.z ?? 0; num[n++] = e.w ?? 0; } else return -1; } return n; };
  const state = (v) => { let s = lists.get(v); if (!s) lists.set(v, s = { turn: 0, is: 0, was: new Float64Array(0) }); if (s.turn === turn) return s.is; s.turn = turn; const n = fill(v); if (n < 0) return s.is = 0;      // of a kind not known here: always sent
    let same = s.was.length === n; for (let i = 0; i < n && same; i++) same = s.was[i] === num[i]; if (!same) { s.was = num.slice(0, n); s.is = ++stamps; } return s.is; }; let stamps = 0;
  const once = (u) => { const set = u.setValue; let last = 0, has = 0; u.setValue = function (gl, v, tex) { if (last === turn && !off) return; last = turn; if (!off && (Array.isArray(v) || ArrayBuffer.isView(v))) { const is = state(v); if (is && is === has) return; has = is; } else has = 0; set.call(this, gl, v, tex); }; };
  const learn = () => {
    const L = r.info.programs; let all = true;
    for (const p of L) { if (known.has(p)) continue; if (!p.isReady()) { all = false; continue; } known.add(p); for (const u of p.getUniforms().seq) if (SHARED.test(String(u.id)) && !samplers(u)) once(u); }
    count = all ? L.length : -1;
  };
  const render = r.render;
  r.render = function (s, c) { turn++; try { return render.call(this, s, c); } finally { turn++; } };

  // ---- positions
  // All objects in one list, parents first, each with the place it had last time. Only what moved, or hangs on something that moved, is worked out again;
  // its note for detailcull.js is marked then, which keeps bounding spheres in the same way.
  let list = [], at = [], notes = [], up = new Int32Array(0), was = new Float64Array(0), placed = new Float64Array(0), moved = new Uint8Array(0), stale = true, version = 0, frame = 0, lively = new Uint8Array(0), touched = -1e9;
  for (const k of ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup', 'wheel', 'touchstart', 'touchend']) window.addEventListener(k, () => { touched = performance.now(); }, { capture: true, passive: true });
  for (const k of ['add', 'remove', 'attach']) { const f = THREE.Object3D.prototype[k]; THREE.Object3D.prototype[k] = function (...a) { stale = true; return f.apply(this, a); }; }
  const gather = () => {
    const old = new Map(list.map((o, i) => [o, i])), w = was; list = []; const from = [];
    const walk = (o, p) => { const i = list.push(o) - 1; from.push(p); for (const c of o.children) walk(c, i); }; walk(scene, -1);
    up = Int32Array.from(from); version++; lively = new Uint8Array(list.length); was = new Float64Array(list.length * 16).fill(NaN); placed = new Float64Array(list.length * 16).fill(NaN); moved = new Uint8Array(list.length); list.forEach((o, i) => { const j = old.get(o); if (j !== undefined) was.set(w.subarray(j * 16, j * 16 + 16), i * 16); }); stale = false;
    at = list.flatMap((o) => [o.position, o.quaternion, o.scale]); notes = list.map((o) => (o.isMesh || o.isLine || o.isPoints ? o._cull || note(o) : null));
  };
  let anyone = '', all = true, every = true; const movers = [], dirtied = [];
  const place = () => {
    anyone = ''; movers.length = 0; if (stale) { gather(); anyone = 'new objects'; } if (dirtied.length > 5000) { dirtied.length = 0; every = true; }      // flatwalk.js empties it when it draws; a page that rests does not draw
    for (const o of shown.changed) if (o._was !== o.visible) { o._was = o.visible; if (!anyone && !o.isCamera && o.parent) anyone = 'shown or hidden: ' + (o.name || o.type); } shown.changed.clear();
    // Nearly everything stands still for good. While nobody touches anything and no door is moving, things that never moved are looked at in every fourth frame only
    all = frame < 200 || app.moving > 0 || app.explode?.active || performance.now() - touched < 1500 || app._pressed; if (all) every = true; frame++; app._pressed = false; const turn4 = frame & 3;
    for (let i = 0; i < list.length; i++) {
      const p = up[i]; let now = p >= 0 && moved[p] === 1; if (!all && !now && !lively[i] && (i & 3) !== turn4) { moved[i] = 0; continue; } const o = list[i], k = i * 16;
      
      if (o.matrixAutoUpdate) {
        const t = at[i * 3], q = at[i * 3 + 1], s = at[i * 3 + 2];
        if (was[k] !== t.x || was[k + 1] !== t.y || was[k + 2] !== t.z || was[k + 3] !== q.x || was[k + 4] !== q.y || was[k + 5] !== q.z || was[k + 6] !== q.w || was[k + 7] !== s.x || was[k + 8] !== s.y || was[k + 9] !== s.z) {
          was[k] = t.x; was[k + 1] = t.y; was[k + 2] = t.z; was[k + 3] = q.x; was[k + 4] = q.y; was[k + 5] = q.z; was[k + 6] = q.w; was[k + 7] = s.x; was[k + 8] = s.y; was[k + 9] = s.z; o.updateMatrix(); now = true; }
      } else { const e = o.matrix.elements; for (let j = 0; j < 16; j++) if (was[k + j] !== e[j]) { for (let n = j; n < 16; n++) was[k + n] = e[n]; now = true; break; } }
      if (now || o.matrixWorldNeedsUpdate) {
        if (p < 0) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(list[p].matrixWorld, o.matrix);
        if (o.isCamera) o.matrixWorldInverse.copy(o.matrixWorld).invert(); o.matrixWorldNeedsUpdate = false;
        const e = o.matrixWorld.elements; now = false; for (let j = 0; j < 16; j++) if (placed[k + j] !== e[j]) { for (let n = j; n < 16; n++) placed[k + n] = e[n]; now = true; break; }      // really somewhere else than in the last picture? (many are told to update and stay where they are)
        if (now) { lively[i] = frame > 60 ? 1 : 0; if (notes[i]) { notes[i].dirty = true; dirtied.push(i); } }
      }
      moved[i] = now ? 1 : 0; if (now && !anyone && (notes[i] || o.isLight) && !unseen.has(o)) { movers.push(o); }
    }
  };
  scene.matrixWorldAutoUpdate = false; scene.updateMatrixWorld(true);
  app.beforeFrame = () => { if (r.info.programs.length !== count) learn(); if (off) { scene.updateMatrixWorld(true); stale = true; } else place(); };
  const unseen = new Set(); let c = app.camera; unseen.add(c); scene.traverse((o) => { if (o.isObject3D && (o.name === 'photoSky' || o.name === 'photoSkyEnv')) unseen.add(o); });        // the sky follows the camera; its place is in the shader's values
  app.fast = { /** what changed its place since the last picture and can be seen (still.js) */ get moved() { if (off) return 'unknown'; if (anyone || !movers.length) return anyone; const c = app.detailCull; c?.watch(); for (const o of movers) if (o.isLight || !c || c.inView(o)) return o.name || `${o.type} in ${o.parent?.name} (${o.material?.name || ''})`; return ''; }, get count() { return list.length; }, get version() { return stale ? -2 : version; }, get frame() { return frame; }, nodes: () => ({ list, up, version }), /** what flatwalk.js has to look at again since it last asked: everything (true), or the list */ get all() { return every; }, taken() { every = false; dirtied.length = 0; }, dirtied, get turn() { return turn; }, learn, get off() { return off; }, set off(v) { off = v; } };      // off: everything is sent every time, to compare pictures (scripts/lossless.mjs)
}
