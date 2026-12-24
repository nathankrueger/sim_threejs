// Less work per frame, same picture.
//
// 1. Shared values once. Lamps, light zones, baked light and exposure are the same for every material, but three hands all of a material's values to
//    its shader again whenever the material changes: a thousand times a frame, arrays and all. A shader keeps what it was given, so within one
//    render() each of these needs to be sent to each shader only once. Another render() (a mirror, a light probe, back to the main picture) has
//    another camera, so everything is sent again: `turn` is a new number each time one begins or ends.
// 2. Positions only when something moved. Every render() worked out the place of all 3,400 objects again; now it happens once a frame, and only for
//    those that really moved.
import * as THREE from 'three';
import { note } from './detailcull.js';

const SHARED = /^(lz|gi|exK|cut|pointLights|spotLights|directionalLights|hemisphereLights|rectAreaLights|ambientLightColor|lightProbe|directionalLightShadows|spotLightMatrix|directionalShadowMatrix|fog|toneMappingExposure)/;
const SAMPLER = new Set([0x8b5e, 0x8b5f, 0x8b60, 0x8b62, 0x8dc1, 0x8dc5, 0x8dc4, 0x8dca, 0x8dd2, 0x8dcb, 0x8dd3, 0x8dcc, 0x8dd4, 0x8dcf, 0x8dd7]);      // these pick a texture unit and must be set every time

export function installFastPath(app) {
  const r = app.renderer, scene = app.scene, known = new WeakSet(); let turn = 1, count = -1, off = false;
  const samplers = (u) => (u.seq ? u.seq.some(samplers) : SAMPLER.has(u.activeInfo?.type ?? u.type));
  const once = (u) => { const set = u.setValue; let last = 0; u.setValue = function (gl, v, tex) { if (last === turn && !off) return; last = turn; set.call(this, gl, v, tex); }; };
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
  let list = [], at = [], notes = [], up = new Int32Array(0), was = new Float64Array(0), placed = new Float64Array(0), moved = new Uint8Array(0), stale = true;
  for (const k of ['add', 'remove', 'attach']) { const f = THREE.Object3D.prototype[k]; THREE.Object3D.prototype[k] = function (...a) { stale = true; return f.apply(this, a); }; }
  const gather = () => {
    const old = new Map(list.map((o, i) => [o, i])), w = was; list = []; const from = [];
    const walk = (o, p) => { const i = list.push(o) - 1; from.push(p); for (const c of o.children) walk(c, i); }; walk(scene, -1);
    up = Int32Array.from(from); was = new Float64Array(list.length * 16).fill(NaN); placed = new Float64Array(list.length * 16).fill(NaN); moved = new Uint8Array(list.length); list.forEach((o, i) => { const j = old.get(o); if (j !== undefined) was.set(w.subarray(j * 16, j * 16 + 16), i * 16); }); stale = false;
    at = list.flatMap((o) => [o.position, o.quaternion, o.scale]); notes = list.map((o) => (o.isMesh || o.isLine || o.isPoints ? o._cull || note(o) : null));
  };
  let anyone = '', seen = new Uint8Array(0); const movers = [];
  const place = () => {
    anyone = ''; movers.length = 0; if (stale) { gather(); anyone = 'new objects'; } if (seen.length !== list.length) seen = new Uint8Array(list.length);
    for (let i = 0; i < list.length; i++) {
      const o = list[i], k = i * 16, p = up[i]; let now = p >= 0 && moved[p] === 1;
      if (o.matrixAutoUpdate) {
        const t = at[i * 3], q = at[i * 3 + 1], s = at[i * 3 + 2];
        if (was[k] !== t.x || was[k + 1] !== t.y || was[k + 2] !== t.z || was[k + 3] !== q.x || was[k + 4] !== q.y || was[k + 5] !== q.z || was[k + 6] !== q.w || was[k + 7] !== s.x || was[k + 8] !== s.y || was[k + 9] !== s.z) {
          was[k] = t.x; was[k + 1] = t.y; was[k + 2] = t.z; was[k + 3] = q.x; was[k + 4] = q.y; was[k + 5] = q.z; was[k + 6] = q.w; was[k + 7] = s.x; was[k + 8] = s.y; was[k + 9] = s.z; o.updateMatrix(); now = true; }
      } else { const e = o.matrix.elements; for (let j = 0; j < 16; j++) if (was[k + j] !== e[j]) { for (let n = j; n < 16; n++) was[k + n] = e[n]; now = true; break; } }
      if (now || o.matrixWorldNeedsUpdate) {
        if (p < 0) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(list[p].matrixWorld, o.matrix);
        if (o.isCamera) o.matrixWorldInverse.copy(o.matrixWorld).invert(); o.matrixWorldNeedsUpdate = false;
        const e = o.matrixWorld.elements; now = false; for (let j = 0; j < 16; j++) if (placed[k + j] !== e[j]) { for (let n = j; n < 16; n++) placed[k + n] = e[n]; now = true; break; }      // really somewhere else than in the last picture? (many are told to update and stay where they are)
        if (now && notes[i]) notes[i].dirty = true;
      }
      moved[i] = now ? 1 : 0; const v = o.visible ? 1 : 0; if (v !== seen[i]) { seen[i] = v; if (!anyone && !o.isCamera) anyone = 'shown or hidden: ' + (o.name || o.type); } if (now && !anyone && (notes[i] || o.isLight) && !unseen.has(o)) { movers.push(o); }
    }
  };
  scene.matrixWorldAutoUpdate = false; scene.updateMatrixWorld(true);
  app.beforeFrame = () => { if (r.info.programs.length !== count) learn(); if (off) { scene.updateMatrixWorld(true); stale = true; } else place(); };
  const unseen = new Set(); let c = app.camera; unseen.add(c); scene.traverse((o) => { if (o.isObject3D && (o.name === 'photoSky' || o.name === 'photoSkyEnv')) unseen.add(o); });        // the sky follows the camera; its place is in the shader's values
  app.fast = { /** what changed its place since the last picture and can be seen (still.js) */ get moved() { if (off) return 'unknown'; if (anyone || !movers.length) return anyone; const c = app.detailCull; c?.watch(); for (const o of movers) if (o.isLight || !c || c.inView(o)) return o.name || `${o.type} in ${o.parent?.name} (${o.material?.name || ''})`; return ''; }, get count() { return list.length; }, get turn() { return turn; }, learn, get off() { return off; }, set off(v) { off = v; } };      // off: everything is sent every time, to compare pictures (scripts/lossless.mjs)
}
