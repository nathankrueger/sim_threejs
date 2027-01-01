// Resting. When nothing in the picture changes, the last picture stays on the screen and the graphics chip has nothing to do: a phone stays cool, a
// laptop quiet. Everything else (sounds, water, the clock) goes on, and the moment anything changes that could be seen, drawing goes on too.
//
// "Anything" is looked up, not announced, so no part of the program has to remember to say so: the camera, places and visibility of all objects
// (fastpath.js goes through them anyway), values, pictures and shapes of all materials and meshes, lamps, every value handed to a shader, exposure, size.
// At rest the camera, what moves, the exposure are looked at in every frame, the rest in every fourth: looking through everything takes 2 to 5 ms, and that sixty times a second for nothing
// kept a quarter of a core busy.
// 40 frames without any change before resting (the exposure settles in that time), and once a second one picture is drawn in any case. tests/rest.test.mjs and the release check see to it that it
// really comes to that: something that is off must not go on writing the same shape or picture (2026-12-24: it had not rested for a day, and a MacBook ran hot).
// ?stillcheck draws while resting and compares; differences are listed in app.still.wrong.
import { bend } from './bendstate.js';
import { mirrorState } from './mirrors.js';

export function installStill(app) {
  const r = app.renderer, scene = app.scene, props = r.properties, params = new URLSearchParams(location.search); if (params.has('nostill')) return null;
  let mats = [], unis = [], texs = [], geos = [], lights = [], worn = new Map(), who = null, was = new Float64Array(0), n = 0, calm = 0, last = 0, programs = -1, objects = -1, reason = '', turn = 0;
  const seen = () => !who || !app.detailCull || who.some((m) => (worn.get(m) || []).some((o) => app.detailCull.inView(o)));             // does anything in view wear it?
  const put = (v, why) => { if (v === undefined || v === null) v = -1; if (was[n] !== v && !(Math.abs(was[n] - v) < 1e-5)) { if (!(v !== v && was[n] !== was[n])) { was[n] = v; if (!reason && seen()) reason = why; } } n++; };
  const value = (v, why) => { if (v == null) put(0, why); else if (typeof v === 'number') put(v, why); else if (typeof v === 'boolean') put(v ? 1 : 0, why); else if (v.isTexture) put(v.id + (v.source?.version || 0) * 1e6 + v.version * 1e9, why); else if (v.elements) for (let i = 0; i < v.elements.length; i++) put(v.elements[i], why);
    else if (v.isColor) { put(v.r, why); put(v.g, why); put(v.b, why); } else if (v.x !== undefined) { put(v.x, why); put(v.y, why); if (v.z !== undefined) put(v.z, why); if (v.w !== undefined) put(v.w, why); } else if (Array.isArray(v) || ArrayBuffer.isView(v)) { for (let i = 0; i < Math.min(v.length, 64); i++) value(v[i], why); } };
  const gather = () => {
    const M = new Set(), U = new Map(), T = new Map(), G = new Set(); lights = []; worn = new Map(); const add = (map, key, name, m) => { const e = map.get(key); if (e) { if (e.mats.length < 60) e.mats.push(m); } else map.set(key, { name, mats: [m] }); };
    scene.traverse((o) => { if (o.isLight) lights.push(o); if (o.geometry) { const p = o.geometry.attributes.position; if (p) G.add(o); } for (const m of [].concat(o.material || [])) { M.add(m); (worn.get(m) || worn.set(m, []).get(m)).push(o); } });
    const glass = new Set(mirrorState.list.map((q) => q.material));      // a mirror drawn anew puts a dark stand-in into another one it sees: that is no change of the picture
    mats = [...M]; geos = [...G]; const skip = /^(modelViewMatrix|normalMatrix|viewMatrix|projectionMatrix|textureMatrix)$/;      // textureMatrix: a mirror's, follows from the camera and its own place, which are looked at anyway
    for (const m of mats) { for (const k in m) { const t = m[k]; if (t?.isTexture) add(T, t, k, m); } const u = { ...(props.get(m).uniforms || {}), ...(m.uniforms || {}) }; for (const k in u) { const q = u[k]; if (!q || typeof q !== 'object' || !('value' in q) || skip.test(k) || (k === 'tDiffuse' && glass.has(m))) continue; const v = q.value; if (v?.isTexture) add(T, v, k, m); add(U, q, k, m); } }
    for (const p of app.composer.passes) for (const m of Object.values(p)) if (m?.isMaterial && m.uniforms) for (const k in m.uniforms) if (typeof m.uniforms[k].value === 'number') U.set(m.uniforms[k], { name: 'pass ' + k, mats: null });
    texs = [...T]; unis = [...U]; programs = r.info.programs.length - bend.ahead; objects = app.fast?.count ?? -1; was = new Float64Array(400000).fill(NaN); reason = 'something new';
  };
  const look = (short) => {
    reason = ''; if (programs !== r.info.programs.length - bend.ahead || objects !== (app.fast?.count ?? -1)) gather(); n = 0; const c = app.camera;
    value(c.matrixWorld, 'camera'); value(c.projectionMatrix, 'camera'); put(r.toneMappingExposure, 'exposure'); value(app.whiteBalance, 'white balance'); put(app.composer.readBuffer.width * 1e5 + app.composer.readBuffer.height, st.quiet ? '' : 'size'); st.quiet = false;
    put(scene.environment?.id ?? 0, 'sky'); put(scene.environmentIntensity, 'sky'); put(scene.fog?.density ?? 0, 'fog'); put(app.outline.selectedObjects.length ? app.outline.selectedObjects[0].id + app.outline.selectedObjects.length * 1e6 : 0, 'outline'); for (const p of app.composer.passes) put(p.enabled ? 1 : 0, 'passes');
    if (app.fast?.moved) reason ||= 'moved: ' + app.fast.moved; if (app.probes?.busy?.()) reason ||= 'light probes'; if (app.moving) reason ||= 'actuator'; if (app.explode?.active) reason ||= 'explode'; if (app.drive?.on) reason ||= 'road';      // out there wind goes through grass and trees: it never rests, and looking for a reason cost 11 ms a picture
    if (reason || short) return reason;                                                                     // you are moving, or a door is: no need to go through all the rest. (What changed meanwhile is noticed in the first frame without)
    for (const l of lights) { put(l.intensity, 'lamp'); value(l.color, 'lamp'); put(l.visible ? 1 : 0, 'lamp'); }
    app.detailCull?.watch(); for (const m of mats) { who = [m]; const w = m.name || `${m.type} of ${worn.get(m)?.[0]?.name || worn.get(m)?.[0]?.parent?.name}`; put(m.version, w + ' version'); put(m.opacity, w + ' opacity'); put(m.visible ? 1 : 0, w + ' visible'); if (m.color) value(m.color, w); if (m.emissive) { value(m.emissive, w); put(m.emissiveIntensity, w + ' emissiveIntensity'); put(m.roughness, w + ' roughness'); put(m.metalness, w + ' metalness'); } if (m.map) { value(m.map.offset, w); value(m.map.repeat, w); } }
    for (const [t, e] of texs) { who = e.mats.length < 60 ? e.mats : null; put((t.source?.version || 0) * 1e6 + t.version, 'picture ' + (t.name || e.name)); } who = null; for (const o of geos) { const p = o.geometry.attributes.position; put((p.data || p).version, 'shape ' + o.name);                       // (a sprite's corners lie in a common list, `data`, that has the number: asked for its own it said nothing, and nothing is not equal to nothing. The page never rested because of ten puffs of steam)
      if (o.isInstancedMesh) { put(o.instanceMatrix.version, 'copies ' + o.name); put(o.count, 'copies ' + o.name); } }
    for (const [u, e] of unis) { who = e.mats && e.mats.length < 60 ? e.mats : null; value(u.value, 'value ' + e.name); } who = null;
    return reason;
  };
  let before = null; const check = params.has('stillcheck');
  const grab = () => { const c = r.domElement, o = document.createElement('canvas'); o.width = Math.min(960, c.width); o.height = Math.round(c.height * o.width / c.width); const g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, o.width, o.height); return g.getImageData(0, 0, o.width, o.height).data; };
  const enough = () => (app.sharp?.done ? 6 : 40);                   // once the sharp picture stands (sharp.js) there is nothing left to wait for
  const st = {
    /** the next pictures are drawn in any case */
    again() { calm = 0; last = 0; }, hold: false, get calm() { return calm; }, now: '',
    quiet: false /* adapt.js: the buffers get another size at rest, the picture stays */, resting: false, drawn: 0, rested: 0, wrong: [], why: '', on: true,
    /** may this frame keep the last picture? */
    rest() {
      const now = performance.now(), why = st.now = st.on ? look(st.resting && turn++ & 3) : 'off'; if (st.hold) { if (!why || /^picture/.test(why)) return true; st.hold = false; }      // measure.js draws beside the screen: this picture stays until something moves
      if (why) { st.why = why; if (/^picture/.test(why)) { calm++; last = now; st.drawn++; st.resting = false; return false; } calm = 0; } else calm++;      // only a clock's next second or the television's next picture: this one picture, and on with the rest. (It used to begin the count of 40 anew: with the television on nothing ever rested, and a phone got hot)
      st.resting = calm > enough() && now - last < 1000; if (!st.resting) { last = now; st.drawn++; return false; } st.rested++;
      if (check && st.rested % 7 === 0) { before = grab(); return false; } return true;
    },
    /** ?stillcheck: the picture that would not have been drawn, against the one that stayed */
    after() { if (!before) return; const a = before, b = grab(); before = null; let k = 0, m = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d > 3) { k++; if (d > m) m = d; } } if (k > 12) st.wrong.push({ at: performance.now() | 0, share: k / a.length, most: m, after: st.why }); },
  };
  return (app.still = st);
}
