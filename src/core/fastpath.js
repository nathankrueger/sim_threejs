// Less work per frame, same picture.
//
// 1. Shared values once. Lamps, light zones, baked light and exposure are the same for every material, but three hands all of a material's values to
//    its shader again whenever the material changes: a thousand times a frame, arrays and all. A shader keeps what it was given, so within one
//    render() each of these needs to be sent to each shader only once. Another render() (a mirror, a light probe, back to the main picture) has
//    another camera, so everything is sent again: `turn` is a new number each time one begins or ends.
// 2. Positions once. Every render() walked all 3,400 objects to work out where they are; now that happens once a frame, and parts that never move on
//    their own keep their place without being asked.
import * as THREE from 'three';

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
  let settled = 0;
  const still = () => { app.root.traverse((o) => { if (o.isMesh && o.matrixAutoUpdate && !o.children.length && !o.isInstancedMesh && /^(merged|bay_)/.test(o.name)) { o.updateMatrix(); o.matrixAutoUpdate = false; } }); };
  scene.matrixWorldAutoUpdate = false;
  app.beforeFrame = () => {
    if (r.info.programs.length !== count) learn();
    if (settled < 3 && ++settled === 3) still();
    scene.updateMatrixWorld();
  };
  app.fast = { get turn() { return turn; }, learn, set off(v) { off = v; } };      // off: everything is sent every time, to compare pictures (scripts/lossless.mjs)
}
