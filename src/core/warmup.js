// The last step of loading, in small slices. Pictures, shapes and finished shaders only reach the graphics chip when they are first drawn. Left to the
// first frame, that came as one long freeze just after the loading screen (5 to 10 seconds on a phone). Here everything is sent beforehand, a few
// milliseconds at a time, so that the page stays alive and the first real frame has nothing left to do.
import { mirrorState } from './mirrors.js';
import { pacer, pause } from './pace.js';

const SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'aoMap', 'emissiveMap', 'alphaMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'specularIntensityMap', 'sheenColorMap', 'lightMap'];

/** every picture the rig's materials use */
function picturesOf(scene) { const all = new Set(); scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k of SLOTS) { const t = m[k]; if (t?.isTexture && t.image && !t.isRenderTargetTexture) all.add(t); } }); return all; }
const early = new WeakSet();
/**
 * Pictures that go to the chip while the page only waits for the shader programs: an iPhone waited for 14 s with nothing to do, and then took 7 s for the warm-up. Only where compiling happens
 * outside the graphics thread (Apple's chips, `app.tiled`); elsewhere a picture sent now stands in line behind the compiler, for seconds. If one takes long after all, no more are sent.
 */
export async function sendEarly(app, until, sent) {
  // phones only so far: on the owner's MacBook a jam of compilers and uploads had frozen the whole desktop, and nobody has seen yet how this behaves there (its time log will tell)
  if (!app.tiled || app.quality !== 'mobile' || !until) return; const r = app.renderer, pace = pacer(r.getContext(), { ahead: 1 }), t0 = performance.now(); let over = false, n = 0, worst = 0; const end = () => { over = true; }; until.then(end, end);
  for (const t of picturesOf(app.scene)) {
    await pause(); if (over) break; const t1 = performance.now(); try { r.initTexture(t); } catch { continue; } early.add(t); sent?.(t); n++; await pace.sent();
    const ms = performance.now() - t1; worst = Math.max(worst, ms); if (ms > 200) break;
  }
  (app.loadNotes ||= {}).early = [n, Math.round(performance.now() - t0), Math.round(worst)]; console.info(`[warmup] ${n} pictures sent while waiting for shaders, the longest took ${worst.toFixed(0)} ms`);
}

/** `sent(texture)`: called when a picture is on the chip (phones let go of their own copy then) */
export async function warmUp(app, { sent,  slice = 14, batch = 12 } = {}) {
  const r = app.renderer, scene = app.scene, t0 = performance.now(); const pace = pacer(r.getContext(), { ahead: 1 }); let last = t0, worst = 0, sentPx = 0;
  const rest = async (force) => { const now = performance.now(); if (!force && now - last < slice) return; worst = Math.max(worst, now - last); await pause(); last = performance.now(); };

  // how much goes into a parcel follows the device: more as long as one comes back within a picture or so, less when it takes long (a chip that finishes a shader
  // only at its first use, a phone short of memory). A fixed size small enough for the slowest made every device wait two hundred times.
  const grow = (v, ms, lo, hi) => Math.max(lo, Math.min(hi, ms < 12 ? v * 1.7 : ms > 30 ? v * 0.5 : v)); let parcels = 0;

  // what took longest goes into the page's time log (report.js): no other way to learn what an iPhone does here
  const longest = [], kinds = {}, note = (ms, what) => { if (ms < 40 || (longest.length > 11 && ms <= longest[11][0])) return; longest.push([Math.round(ms), what]); longest.sort((a, b) => b[0] - a[0]); longest.length = Math.min(12, longest.length); };

  // three.js asks the driver for the names of a program's values when it first draws with it, a good hundred questions. Asked here, before anything is sent, none of them can have to
  // wait for the drawing before it (supposed of Safari, whose graphics run in another process: an iPhone stood still for 2.6 s at the first shapes; `names` in the log will tell).
  for (const p of r.info.programs) { const t = performance.now(); try { p.getUniforms(); p.getAttributes(); } catch { /* asked again when it is drawn */ } note(performance.now() - t, `names of ${p.name}`); await rest(); }
  const t3 = performance.now();

  // pictures
  const seen = picturesOf(scene); let room = 1.5e6, t1 = performance.now();
  for (const t of seen) { if (early.has(t)) continue; const w = t.image.width || 0, h = t.image.height || 0, t4 = performance.now(); try { const kind = t.image.constructor?.name; r.initTexture(t); const ms = performance.now() - t4, q = (kinds[kind] ||= [0, 0, 0]); q[0]++; q[1] += w * h / 1e6; q[2] += ms; note(ms, `${kind} ${w}x${h}`); sent?.(t); } catch { /* drawn when it is ready */ } sentPx += w * h; if (sentPx > room) { sentPx = 0; await pace.sent(); last = performance.now(); room = grow(room, last - t1, 1e6, sent ? 4e6 : 1.2e7); t1 = last; parcels++; } else await rest(); }
  const t2 = performance.now();

  // shapes and shaders: draw a few meshes at a time into a single pixel of the main picture's buffer
  const meshes = []; scene.traverseVisible((o) => { if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && o.layers.test(app.camera.layers) && !(o._part && !o._part.off)) meshes.push(o); });
  const masks = meshes.map((o) => o.layers.mask), culls = meshes.map((o) => o.frustumCulled), rt = app.composer.readBuffer, sc = rt.scissor.clone(), st = rt.scissorTest, sh = r.shadowMap.needsUpdate, cull = app.detailCull, on = cull?.on;
  for (const o of meshes) { o.layers.mask = 0; o.frustumCulled = false; }
  // one triangle of each will do: its buffers go to the chip whole, and the chip need not work through seven million triangles for a picture nobody sees (batches keep their own list of pieces)
  const ranges = new Map(); for (const o of meshes) { const g = o.geometry; if (!o.isBatchedMesh && !Array.isArray(o.material) && g?.drawRange && !ranges.has(g)) { ranges.set(g, [g.drawRange.start, g.drawRange.count]); g.setDrawRange(g.drawRange.start, Math.min(3, g.drawRange.count)); } }
  // three.js would walk through the whole tree of 4,700 objects for each of these little pictures: hand it the lamps and the few meshes, and keep the tree out of it
  const lamps = [], NONE = [], tree = scene.children, before = scene.onBeforeRender, auto = scene.matrixWorldAutoUpdate; scene.traverseVisible((o) => { if (o.isLight) lamps.push(o); }); const kids = [...lamps, ...meshes].filter((o) => o.children.length).map((o) => [o, o.children]); let few = null;
  scene.onBeforeRender = function (...a) { before.apply(this, a); if (few) { scene.children = few; for (const k of kids) k[0].children = NONE; } }; scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false;
  // a parcel is full after so many shapes or so many megabytes: the big batches stand together at the end of the list, and twelve of them at once held the page for 0.6 s
  const counted = new Set(), weigh = (o) => { const g = o.geometry; let n = 0; if (g?.attributes) for (const a of [g.index, ...Object.values(g.attributes)]) { const q = a?.data || a; if (q?.array && !counted.has(q)) { counted.add(q); n += q.array.byteLength; } } return n; }, weights = meshes.map(weigh), FULL = 6e6;
  const used = new Set(), fresh = (list) => { let n = 0; for (const o of list) for (const m of [].concat(o.material)) { const p = r.properties.get(m).currentProgram; if (p && !used.has(p)) { used.add(p); n++; } } return n; };      // programs drawn with for the first time
  mirrorState.frozen = true; if (cull) cull.on = false; r.shadowMap.needsUpdate = false; rt.scissor.set(0, 0, 1, 1); rt.scissorTest = true;
  try {
    for (let i = 0, end; i < meshes.length; i = end) {
      let bytes = weights[i]; end = i + 1; while (end < meshes.length && end - i < Math.round(batch) && bytes + weights[end] <= FULL) bytes += weights[end++]; t1 = performance.now(); for (let k = i; k < end; k++) meshes[k].layers.mask = masks[k];
      few = [...lamps, ...meshes.slice(i, end)]; try { r.setRenderTarget(rt); r.render(scene, app.camera); } finally { few = null; scene.children = tree; for (const k of kids) k[0].children = k[1]; } r.setRenderTarget(null); const t5 = performance.now(), first = fresh(meshes.slice(i, end));
      for (let k = i; k < end; k++) meshes[k].layers.mask = 0;
      await pace.sent(); last = performance.now(); note(last - t1, `${end - i} shapes from ${i}, ${(bytes / 1e6).toFixed(1)} MB, ${first} new programs, ${Math.round(t5 - t1)} drawing`); if (end - i >= Math.round(batch)) batch = grow(batch, last - t1, 12, 400); parcels++;
    }
  } finally {
    for (const [g, [start, count]] of ranges) g.setDrawRange(start, count); scene.onBeforeRender = before; scene.matrixWorldAutoUpdate = auto; meshes.forEach((o, i) => { o.layers.mask = masks[i]; o.frustumCulled = culls[i]; });
    mirrorState.frozen = false; if (cull) cull.on = on; r.shadowMap.needsUpdate = sh; rt.scissor.copy(sc); rt.scissorTest = st; r.setRenderTarget(null);
  }
  await pace.all(); await rest(true);
  Object.assign((app.loadNotes ||= {}), { names: Math.round(t3 - t0), pictures: Math.round(t2 - t3), shapes: Math.round(performance.now() - t2), parcels, longest, kinds: Object.entries(kinds).map(([k, [n, px, ms]]) => `${n} ${k}: ${px.toFixed(1)} million pixels, ${Math.round(ms)} ms`) });
  console.info(`[warmup] ${seen.size} pictures and ${meshes.length} meshes in ${((performance.now() - t0) / 1000).toFixed(1)} s, in ${parcels} parcels, names of values ${((t3 - t0) / 1000).toFixed(1)} s, pictures ${((t2 - t3) / 1000).toFixed(1)} s, longest pause ${worst.toFixed(0)} ms`);
}
