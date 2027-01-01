// Every shader the scene needs is made behind the loading screen, for the very kind of picture it will be drawn into. Called by main.js as app.precompile(), when the rig stands and preheat.js has
// handed over the programs of the build's list: what is ready already costs nothing here. What the graphics chip refuses is reported in app.refused, with the chip's own reason.
import { withoutParts } from './batch.js';
import { bend } from './bend.js';
import { refreshEnvironment } from './daylight.js';
import { pacer, pause } from './pace.js';
import { preheatFailed } from './preheat.js';

/** one object for every combination of material and kind of shape: three.js looks a program up for each it is asked about, and there are thousands */
function onePerShader(app) {
  const first = [], seen = new Set();
  withoutParts(app, () => app.scene.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
    const kind = (o.isInstancedMesh ? 1 : 0) + (o.isBatchedMesh ? 2 : 0) + (o.isSkinnedMesh ? 4 : 0) + (o.instanceColor ? 8 : 0), key = `${[].concat(o.material).map((m) => m.uuid)}|${kind}|${Object.keys(o.geometry?.attributes || {})}|${o.receiveShadow}`;
    if (!seen.has(key)) { seen.add(key); first.push(o); }
  }));
  return first;
}

/** Somebody drives off: from now on the rig can be bent (bend.js), and every lit surface needs a shader that knows how. They are made behind the card that says what is being loaded; the picture stands still
 *  meanwhile, for drawing with a shader that is not ready would stop the page. The old ones are let go: two sets are more than an iPhone gives a page */
export async function armBend(app) {
  if (bend.armed) return; bend.armed = true; app.holding = true; const r = app.renderer, P = r.properties, all = r.info.programs, mine = new Set();
  try {
    for (const o of onePerShader(app)) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && !mine.has(m)) { mine.add(m); m.needsUpdate = true; }
    for (const b of app.batch?.batches || []) for (const p of b.parts) if (mine.has(p.m)) p.ver = p.m.version;      // else a part thinks its material was changed, and leaves the batch
    await precompile(app);
    for (const m of mine) { const own = P.get(m).programs; if (own) for (const [k, p] of own) if (!p.cacheKey.includes('bent|')) { own.delete(k); if (--p.usedTimes === 0) { all.splice(all.indexOf(p), 1); p.destroy(); } } }
  } finally { app.holding = false; if (app.still) app.still.why = 'new shaders'; app._stirred = true; }
}

export async function precompile(app) {
  refreshEnvironment(app);
  const r = app.renderer, t = performance.now();
  // one material after another, so the loading screen keeps moving (pace.js). Programs that are ready already (preheat.js) cost nothing here.
  const gl = r.getContext(), pace = pacer(gl, { ahead: 3 }), first = onePerShader(app);
  // three.js looks for the lamps in the whole tree of 4,700 objects again for each of these materials (half of this step's time): meanwhile the tree is nothing but its lamps
  const lamps = [], tree = app.scene.children; app.scene.traverseVisible((q) => { if (q.isLight) lamps.push(q); });
  const under = lamps.map((q) => q.children), bare = (on) => { app.scene.children = on ? lamps : tree; lamps.forEach((q, i) => { q.children = on ? [] : under[i]; }); };
  const waiting = []; let t1 = performance.now();
  for (const o of first) {
    const n = r.info.programs.length, kids = o.children; o.children = []; bare(true); r.setRenderTarget(app.composer.readBuffer);
    try { r.compile(o, app.camera, app.scene); } finally { bare(false); o.children = kids; r.setRenderTarget(null); }
    if (r.info.programs.length > n) { waiting.push(...r.info.programs.slice(n)); if (!waiting[waiting.length - 1].isReady()) await pace.sent(); }
    if (performance.now() - t1 > 14) { await pause(); t1 = performance.now(); }
  }
  for (const p of waiting) while (!p.isReady()) await new Promise((k) => setTimeout(k, 8));
  console.info(`[compile] ${r.info.programs.length} programs in ${((performance.now() - t) / 1000).toFixed(1)} s`);
  // a shader the graphics chip refuses leaves everything drawn with it out of the picture, without a word: say so, with the chip's own reason
  const bad = r.info.programs.filter((p) => gl.isProgram(p.program) && !gl.getProgramParameter(p.program, gl.LINK_STATUS));
  if (bad.length && preheatFailed(app, bad)) return new Promise(() => {});                // the page is loading again
  if (bad.length) {
    const p = bad[0], logs = [gl.getProgramInfoLog(p.program), gl.getShaderInfoLog(p.vertexShader), gl.getShaderInfoLog(p.fragmentShader)], why = logs.join(' ').replace(/\s+/g, ' ').trim().slice(0, 220);
    const room = `values ${gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS)}, varyings ${gl.getParameter(gl.MAX_VARYING_VECTORS)}, pictures ${gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)}`;
    app.refused = `${bad.length} of ${r.info.programs.length} shaders refused (${room}): ${why}`; console.error('[compile] ' + app.refused);
  }
}
