// Every shader the scene needs is made behind the loading screen, for the very kind of picture it will be drawn into. Called by main.js as app.precompile(), when the rig stands and preheat.js has
// handed over the programs of the build's list: what is ready already costs nothing here. What the graphics chip refuses is reported in app.refused, with the chip's own reason.
import { withoutParts } from './batch.js';
import { bend } from './bendstate.js';
import { refreshEnvironment } from './daylight.js';
import { pacer, pause } from './pace.js';
import { heat, preheatFailed } from './preheat.js';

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

/** makes the shader for one object, if there is none yet: (o) => the new programs. three.js looks for the lamps in the whole tree of 4,700 objects for each (half of this step's time): meanwhile the tree is nothing
 *  but its lamps */
function maker(app) {
  const r = app.renderer, lamps = [], tree = app.scene.children; app.scene.traverseVisible((q) => { if (q.isLight) lamps.push(q); });
  const under = lamps.map((q) => q.children), bare = (on) => { app.scene.children = on ? lamps : tree; lamps.forEach((q, i) => { q.children = on ? [] : under[i]; }); };
  return (o) => {
    const n = r.info.programs.length, kids = o.children, target = r.getRenderTarget(); o.children = []; bare(true); r.setRenderTarget(app.composer.readBuffer);
    try { r.compile(o, app.camera, app.scene); } finally { bare(false); o.children = kids; r.setRenderTarget(target); } return r.info.programs.slice(n);
  };
}
const bends = (o) => [].concat(o.material).some((m) => m.isMeshStandardMaterial);

/** The shaders that know how to bend (bend.js), made ahead for whoever drives off later: made only then, they kept one waiting seven seconds longer. One at a time and only while nobody moves: many drivers make them
 *  on the thread they draw with, and with three at a time looking about took 130 ms a picture instead of 20 (2026-12-31). Not on a device that has run out of memory before (main.js). With the build's list
 *  (preheat.js) they lie ready for armBend(); without one (development, scripts/shaders.mjs, which writes it) three makes them. hurry: as fast as it goes (scripts) */
export async function bendAhead(app, { hurry = false } = {}) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), quiet = async () => { while (!hurry && !bend.armed && (document.hidden || !(app.still?.resting ?? true))) await wait(400); }; if (bend.armed) return;
  if (heat.more) { const t = performance.now(); await quiet(); await heat.more(hurry ? 8 : 1, async () => { await wait(hurry ? 8 : 60); await quiet(); }); console.info(`[compile] ready for driving after ${((performance.now() - t) / 1000).toFixed(1)} s`); return; }
  for (const o of onePerShader(app).filter(bends)) {
    await quiet(); if (bend.armed) return;
    let made; const make = maker(app); bend.text = true; try { made = make(o); } finally { bend.text = false; bend.ahead += made?.length || 0; make(o); }      // the second time: back to the one it is drawn with
    for (const p of made) while (!p.isReady()) await wait(30); if (!hurry) await wait(made.length ? 60 : 0);
  }
  console.info(`[compile] ${bend.ahead} programs made ahead, for driving`);
}

/** Somebody drives off: from now on the rig can be bent, and every lit surface needs a shader that knows how. What bendAhead() has not made yet is made behind the card that says what is being loaded; the picture
 *  stands still meanwhile, for drawing with a shader that is not ready would stop the page. The old ones are let go */
export async function armBend(app) {
  if (bend.armed) return; bend.armed = bend.text = true; app.holding = true; const P = app.renderer.properties, all = app.renderer.info.programs, mine = new Set();
  try {
    for (const o of onePerShader(app)) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && !mine.has(m)) { mine.add(m); m.needsUpdate = true; }
    for (const b of app.batch?.batches || []) for (const p of b.parts) if (mine.has(p.m)) p.ver = p.m.version;      // else a part thinks its material was changed, and leaves the batch
    bend.ahead = 0; await heat.more?.(Math.max(4, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)), () => new Promise((r) => setTimeout(r, 8))); await precompile(app); for (const p of [...all]) while (!p.isReady()) await new Promise((r) => setTimeout(r, 8));      // also one that bendAhead() had just begun
    for (const m of mine) { const own = P.get(m).programs; if (own) for (const [k, p] of own) if (!p.cacheKey.includes('bent|')) { own.delete(k); if (--p.usedTimes === 0) { all.splice(all.indexOf(p), 1); p.destroy(); } } }
  } finally { app.holding = false; if (app.still) app.still.why = 'new shaders'; app._stirred = true; }
}

export async function precompile(app) {
  refreshEnvironment(app);
  const r = app.renderer, t = performance.now();
  // one material after another, so the loading screen keeps moving (pace.js). Programs that are ready already (preheat.js) cost nothing here.
  const gl = r.getContext(), pace = pacer(gl, { ahead: 3 }), first = onePerShader(app);
  const make = maker(app);
  const waiting = []; let t1 = performance.now();
  for (const o of first) {
    const made = make(o); if (made.length) { waiting.push(...made); if (!made[made.length - 1].isReady()) await pace.sent(); }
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
