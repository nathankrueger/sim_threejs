// The last step of loading, in small slices. Pictures, shapes and finished shaders only reach the graphics chip when they are first drawn. Left to the
// first frame, that came as one long freeze just after the loading screen (5 to 10 seconds on a phone). Here everything is sent beforehand, a few
// milliseconds at a time, so that the page stays alive and the first real frame has nothing left to do.
import { mirrorState } from './mirrors.js';
import { pacer } from './pace.js';

const SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'aoMap', 'emissiveMap', 'alphaMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'specularIntensityMap', 'sheenColorMap', 'lightMap'];

/** `sent(texture)`: called when a picture is on the chip (phones let go of their own copy then) */
export async function warmUp(app, { sent,  slice = 14, batch = 12 } = {}) {
  const r = app.renderer, scene = app.scene, t0 = performance.now(); const pace = pacer(r.getContext(), { ahead: 1 }); let last = t0, worst = 0, sentPx = 0;
  const rest = async (force) => { const now = performance.now(); if (!force && now - last < slice) return; worst = Math.max(worst, now - last); await new Promise((k) => setTimeout(k, 0)); last = performance.now(); };

  // pictures
  const seen = new Set();
  scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k of SLOTS) { const t = m[k]; if (t?.isTexture && t.image && !t.isRenderTargetTexture) seen.add(t); } });
  for (const t of seen) { try { r.initTexture(t); sent?.(t); } catch { /* drawn when it is ready */ } sentPx += (t.image.width || 0) * (t.image.height || 0); if (sentPx > 1.5e6) { sentPx = 0; await pace.sent(); last = performance.now(); } else await rest(); }

  // shapes and shaders: draw a few meshes at a time into a single pixel of the main picture's buffer
  const meshes = []; scene.traverseVisible((o) => { if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && o.layers.test(app.camera.layers) && !(o._part && !o._part.off)) meshes.push(o); });
  const masks = meshes.map((o) => o.layers.mask), culls = meshes.map((o) => o.frustumCulled), rt = app.composer.readBuffer, sc = rt.scissor.clone(), st = rt.scissorTest, sh = r.shadowMap.needsUpdate, cull = app.detailCull, on = cull?.on;
  for (const o of meshes) { o.layers.mask = 0; o.frustumCulled = false; }
  mirrorState.frozen = true; if (cull) cull.on = false; r.shadowMap.needsUpdate = false; rt.scissor.set(0, 0, 1, 1); rt.scissorTest = true;
  try {
    for (let i = 0; i < meshes.length; i += batch) {
      for (let k = i; k < Math.min(meshes.length, i + batch); k++) meshes[k].layers.mask = masks[k];
      r.setRenderTarget(rt); r.render(scene, app.camera); r.setRenderTarget(null);
      for (let k = i; k < Math.min(meshes.length, i + batch); k++) meshes[k].layers.mask = 0;
      await pace.sent(); last = performance.now();
    }
  } finally {
    meshes.forEach((o, i) => { o.layers.mask = masks[i]; o.frustumCulled = culls[i]; });
    mirrorState.frozen = false; if (cull) cull.on = on; r.shadowMap.needsUpdate = sh; rt.scissor.copy(sc); rt.scissorTest = st; r.setRenderTarget(null);
  }
  await pace.all(); await rest(true);
  console.info(`[warmup] ${seen.size} pictures and ${meshes.length} meshes in ${((performance.now() - t0) / 1000).toFixed(1)} s, longest pause ${worst.toFixed(0)} ms`);
}
