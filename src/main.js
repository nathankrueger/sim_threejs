// Entry point: build the world, then the rig (truck + camper shell + interior).
// Parts are imported dynamically and isolated so one broken part never takes
// down the others. ?only=truck,camperExterior limits which parts load.
import './core/seenswitch.js';                                      // first of all: before any object exists
import './core/geomfast.js';
import './core/raychunks.js';
import { watchBuild, restorePlace } from './ui/new-build.js';
import { App } from './core/app.js';
import { headSpaceBeside } from './core/onfoot.js';
import { buildScenery } from './core/scenery.js';
import { buildHUD } from './ui/hud.js';
import { runQA, nanGuard, repairNormals, installRuntimeNanGuard } from './core/qa.js';
import { installLightZones } from './core/lightzones.js';
import { installMirrors } from './core/mirrors.js';
import { installExplode } from './core/explode.js';
import { installFastPath } from './core/fastpath.js';
import { installFlatWalk } from './core/flatwalk.js';
import { paintSmall, paintedAll } from './core/smallcanvas.js';
import { PICTURE, sendPictures, shrinkTextures, plainMaterials, releaseCopies, watchContext, freeAsSent, letGoOnLeave } from './core/slim.js';
import { attempt, stage } from './core/attempt.js';
import { noGraphics, onProcessor, outOfMemory } from './core/gate.js';
import { step, report, tell } from './core/report.js';
import { recall } from './core/remember.js';
import { acceleratePicking } from './truck/merge.js';
import { installDetailCulling } from './core/detailcull.js';
import { warmUp, sendEarly } from './core/warmup.js';
import { weldAll } from './core/weld.js';
import { splitTwoSided } from './core/twosided.js';
import { installStill } from './core/still.js';
import { installSharp } from './core/sharp.js';
import { installBatches } from './core/batch.js';
import { shareShaders, evenCorners } from './core/oneshader.js';
import { patchUp } from './core/patches.js';
import { loadSurfaces } from './core/textures.js';
import { startDownloads, whileArriving } from './core/download.js';
import { preheat, preheatDone, heat, allHands } from './core/preheat.js';
import { flash, activate } from './core/interact.js';
import { getLight } from './core/lights.js';
import { prepareAudio } from './core/audio.js';
import { arrived, dismiss } from './core/far.js';
import { openShelf } from './core/shelf.js';
import { closeShelf, shelf } from './core/made.js';

performance.mark('lap code'); const params = new URLSearchParams(location.search);
const only = params.get('only')?.split(',');
let app; try { app = new App(document.getElementById('app')); } catch (e) { noGraphics(e); throw e; }
performance.mark('lap renderer');
if (attempt.over) { outOfMemory(); await new Promise(() => {}); }
onProcessor(app.renderer.getContext());
{ const [at, quality] = [].concat(recall('light', [])); if (at && Date.now() - at < 7 * 864e5 && quality === app.quality && !navigator.webdriver) app.setLight(true); }      // this device needed the light pictures last time (app.js)
window.__app = app; // for scripts/shot.mjs and debugging
app.press = (id, on) => { const l = on === undefined ? null : getLight(id); return l ? (l.set(on), true) : activate(id); };                                                   // scripts/release-check.mjs
window.__build = typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : '';
if (!params.has('noheat')) preheat(app).catch((e) => console.warn('[preheat]', e.message));

const ready = app.quality === 'mobile' || app.quality === 'high' ? openShelf(app.quality, window.__build) : null;

const PARTS = [
  ['truck', () => import('./truck/index.js'), 'buildTruck'],
  ['camperExterior', () => import('./camper/exterior/index.js'), 'buildCamperExterior'],
  ['camperInterior', () => import('./camper/interior/index.js'), 'buildCamperInterior'],
];

letGoOnLeave(app); watchContext(app);
const loading = document.getElementById('loading'), say = (t) => { loading.querySelector('.what').textContent = t; stage(t.replace(/ [\d.]+ of.*/, '')); step(t); };
const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms, 'late'))]);
const lap = (what) => performance.mark(`lap ${what}`);                                                    // where the loading time goes: scripts/buildprof.mjs
const mb = (p) => (p.known && p.total > 3e5 ? ` ${(p.got / 1e6).toFixed(1)} of ${(p.total / 1e6).toFixed(1)} MB` : '');
// The parts' code is fetched while the wood arrives, in the order they are built.
{ let q = Promise.resolve(); for (const [name, load] of PARTS) if (!only || only.includes(name)) q = q.then(load).catch(() => {}); }
// The wood comes first (its speed says which copies of the rest to fetch), but nobody waits for it: the rig is built meanwhile, and the pictures take their place when they are here.
const surfaces = loadSurfaces({ lite: app.lite }), wood = surfaces.here.catch((e) => console.error('[surfaces] failed', e)); let D = null, built = () => {};
const begin = () => { D ||= startDownloads({ full: app.quality !== 'mobile', photo: !params.has('nophoto'), gi: !params.has('nogi') && !params.has('nolz'), hold: attempt.level ? new Promise((r) => { built = r; }) : undefined }); }, begun = wood.then(begin);
say(attempt.died ? 'Once more, with smaller pictures' : 'Loading'); await surfaces.known; { const first = PARTS.find(([name]) => !only || only.includes(name)); if (first) await whileArriving(first[1]().catch(() => {}), 60000, (p) => say(`Loading${mb(p)}`)); }
lap('download'); if (ready) await within(ready, 1200); lap('shelf'); say('Building the rig');      // they save a second on a quick computer and five on a phone; on a line too slow for them the pictures are what everybody waits for anyway
 await new Promise((r) => setTimeout(r, 20));
let fixedNormals = 0; const t0 = performance.now(); lap('wood'); if (app.quality === 'mobile') paintSmall(PICTURE());
app.parts = {};
for (const [name, load, fn] of PARTS) {
  if (only && !only.includes(name)) continue;
  try {
    const mod = await load();
    const t = performance.now(); globalThis.__building = name;                  // scripts/shapes.mjs: which shapes belong to which part
    app.parts[name] = await mod[fn](app);
    console.info(`[build] ${name} ${(performance.now() - t).toFixed(0)} ms`);
    try { fixedNormals += repairNormals(app.root); if (!params.has('noweld')) weldAll(app.root); } catch (e) { console.error('[weld] failed', e); }      // each part right away, not all three at the end
    lap(name); if (app.quality === 'mobile') { await arrived(); await whileArriving(wood, 60000, (p) => say(`Loading${mb(p)}`)); say('Building the rig'); shrinkTextures(app.root); sendPictures(app); }      // at once: all prints at full size together are too much for a phone
    await new Promise((r) => setTimeout(r));                     // a breath between the parts: the page can redraw and tidy up
  } catch (err) { console.error(`[build] ${name} failed:`, err); }
}
console.info(`[build] rig built in ${(performance.now() - t0).toFixed(0)} ms`); closeShelf(); (app.loadNotes ||= {}).shelf = shelf; console.info(`[made] ${shelf.had} shapes were ready, ${shelf.computed} computed`);
lap('parts'); if (!D) { await whileArriving(begun, 60000, (p) => say(`Loading${mb(p)}`)); begin(); } lap('wood late');
try { app.qa = runQA(app); app.qa.nan = nanGuard(app.root); app.qa.normals = fixedNormals + repairNormals(app.root); installRuntimeNanGuard(app); } catch (e) { console.error('[QA] failed', e); } lap('qa');
if (!params.has('noweld')) try { weldAll(app.root); } catch (e) { console.error('[weld] failed', e); } lap('weld');
try { acceleratePicking(app.root); } catch (e) { console.error('[picking] failed', e); } lap('picking');   // hover ray tests: ~10x faster on merged meshes
if (!params.has('nocull')) try { app.detailCull = installDetailCulling(app); } catch (e) { console.error('[detailcull] failed', e); } lap('detailcull');
if (!params.has('nomirror') && app.quality !== 'mobile') try { installMirrors(app); } catch (e) { console.error('[mirrors] failed', e); } lap('mirrors');
if (!params.has('nolz')) try { installLightZones(app, { probes: !params.has('noprobe') }); } catch (e) { console.error('[lightzones] failed', e); } lap('lightzones');
try { installExplode(app); } catch (e) { console.error('[explode] failed', e); } lap('explode'); built();


// Photographic environment (HDRI + PBR ground); without its files the procedural sky is used.
// The drawn meadow and trees are only made when the photo is not there (half a second of building, and memory a phone needs).
const meadow = () => { app.scenery ||= buildScenery(app); };
const photo = params.has('nophoto') ? Promise.resolve('off').then(meadow) : import('./core/photoenv.js').then((m) => m.installPhotoEnvironment(app, D)).then((st) => { st.full.catch((e) => console.warn('[photoenv] full quality not there:', e.message)).then(() => { app._shadowDirty = true; window.__photoReady = true; }); })
  .catch((e) => { console.warn('[photoenv] unavailable (run scripts/fetch_assets.sh):', e.message); meadow(); window.__photoReady = 'failed'; });
// Baked global illumination (scripts/gi/bake.mjs); without it the old ambient light is used.
window.__giReady = false;
const gi = params.has('nogi') || params.has('nolz') ? Promise.resolve().then(() => { window.__giReady = 'off'; }) : import('./core/gi.js').then((m) => m.installGI(app, D)).then((g) => { g.full.catch((e) => console.warn('[gi] lamps not there:', e.message)).then(() => { window.__giReady = true; }); })
  .catch((e) => { console.info('[gi] not used:', e.message); window.__giReady = 'off'; });

if (!params.has('nohud')) buildHUD(app);
if (!params.has('nohud')) watchBuild(app, document.querySelector('#hud .stamp'));
if (params.has('time')) app.setTimeOfDay(parseFloat(params.get('time')));
if (params.has('view')) app.setView(params.get('view')); else if (!params.has('nohud') && !restorePlace(app)) app.startWalking();
// Load the photo and the baked light first, then compile every shader in parallel behind the loading
// screen: compiling them one by one on first sight froze the page for many seconds.
say('Loading the forest'); lap('hud');
if (!await whileArriving(Promise.all([photo, gi]), 25000, (p) => say(`Loading the forest${mb(p)}`))) { console.warn('[load] nothing has arrived for 25 s: opening without the rest'); if (!app.photoEnv) meadow(); }
await arrived(); try { app.gi?.update(); } catch (e) { console.warn('[gi]', e.message); } lap('forest and light');      // (which of the two came first must not show: the mix of the baked light asks whether the photo's day is on)
 const phone = app.quality === 'mobile';
if (phone) try { plainMaterials(app.root); shrinkTextures(app.scene); paintedAll(); } catch (e) { console.error('[slim] failed', e); }
say('Preparing materials');
// An old computer translates shaders for a minute or two at its first visit: it has to see that it goes on (the owner's mother gave up on a loading screen that said the same all the time)
let count = 0; const counting = setTimeout(() => { count = setInterval(() => { if (heat.listed && heat.through < heat.listed) loading.querySelector('.what').textContent = `Preparing materials, ${heat.through} of ${heat.listed}`; else if (heat.listed) loading.querySelector('.what').textContent = 'Preparing materials'; }, 300); }, 2500), counted = () => { clearTimeout(counting); clearInterval(count); };
await new Promise((r) => setTimeout(r, 30)); lap('slim');
if (!params.has('nosplit')) try { splitTwoSided(app); } catch (e) { console.error('[twosided] failed', e); } lap('twosided');
if (!params.has('nobatch')) try { installBatches(app); } catch (e) { console.error('[batch] failed', e); } lap('batches');
if (!params.has('nolz')) try { shareShaders(app); evenCorners(app); } catch (e) { console.error('[one] failed', e); } lap('one shader');
const heads = headSpaceBeside(app).catch((e) => console.warn('[headspace]', e.message));      // fills the time in which the page only waits for the graphics driver
const sent = phone ? freeAsSent(app) : null, some = sendEarly(app, heat.done, sent).catch((e) => console.warn('[warmup]', e.message));
allHands(); await heat.done; await some;                                                        // the rest of the list, if the rig was built faster than the driver compiles
try { await app.photoEnv?.lit; } catch (e) { console.warn('[photoenv] no light from the photo:', e.message); } lap('list and light');
heat.compiling = true; try { const all = app.precompile(); let was = -1; while (await within(all.then(() => ''), 60000) === 'late' && was !== heat.through) was = heat.through; } catch (e) { console.warn('[precompile]', e.message); } lap('programs'); if (heat.drawn) await within(heat.drawn, 40000); lap('first drawings'); await heads; lap('headspace'); dismiss(); counted();
if (!params.has('nowarm')) try { say('Warming up'); await warmUp(app, { sent }); } catch (e) { console.error('[warmup] failed', e); } lap('warmup');
if (!params.has('nofast')) try { installFastPath(app); } catch (e) { console.error('[fastpath] failed', e); } lap('fastpath');
if (!params.has('nofast') && !params.has('noflat')) try { installFlatWalk(app); } catch (e) { console.error('[flatwalk] failed', e); } lap('flatwalk');
try { installStill(app); } catch (e) { console.error('[still] failed', e); } try { installSharp(app, false, tell); app.sharpen = () => installSharp(app, true); app.shaderCost = () => import('./core/shadercost.js').then((m) => m.shaderCost(app)); } catch (e) { console.error('[sharp] failed', e); } lap('still');
// one whole picture, with shadows and everything that is done to it afterwards, while the loading screen still stands in front of it
try { app.beforeFrame?.(); app._shadowDirty = true; app.renderer.shadowMap.needsUpdate = true; app.composer.render(0); await new Promise((r) => setTimeout(r)); } catch (e) { console.warn('[first picture]', e.message); } lap('first picture');
app.start();
if (phone) try { releaseCopies(app); } catch (e) { console.error('[slim] failed', e); }
document.getElementById('loading').classList.add('done'); window.__loadDone?.();
window.__loadSeconds = (Date.now() - performance.timeOrigin) / 1000; console.info(`[load] ready in ${window.__loadSeconds.toFixed(1)} s`);
window.__ready = true; stage('first pictures'); report(app); const sortUp = () => { if (!params.has('nopatch')) setTimeout(() => { try { patchUp(app); } catch (e) { console.warn('[patches]', e.message); } }, 1500); }; if (attempt.level) gi.then(() => Promise.resolve(app.gi?.full).catch(() => {})).finally(sortUp); else sortUp();      // little memory: one thing after the other, the lamps' light first
 setTimeout(() => stage('open'), 8000); if (!attempt.level) setTimeout(() => prepareAudio(() => new Promise((r) => setTimeout(r, 120))), 5000);
if (attempt.died && !params.has('nohud')) flash(`The page had to start again: it stopped at ${attempt.died}. Now it uses smaller pictures.`, 12);
if (params.has('bench')) import('./core/bench.js').then((m) => m.bench(app));
setTimeout(() => { try { preheatDone(app); } catch (e) { console.warn('[preheat]', e.message); } }, 20000);
if (app.refused && !params.has('nohud')) flash(`This device can't draw everything. Please send a picture of this: ${app.refused}`, 60);
