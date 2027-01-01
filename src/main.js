// Entry point: from an empty page to the open simulator, in this order:
//   1. the app (renderer, camera, controls), the shader list and the ready-made shapes are asked for
//   2. downloads begin, the wood first; the rig is built meanwhile: truck, camper outside, camper inside. Each is imported by itself, so one broken part never takes the others down
//   3. what works on the finished rig is installed: checks, mirrors, light zones, Explode; then forest, baked light and the buttons
//   4. behind the loading screen: batches, shaders, warm-up, one whole picture. The page opens
//   5. what can wait: sorting triangles, the lamps' light, sounds, the time log
// ?only=truck,camperExterior limits which parts load. Other switches (?nolz, ?nobatch …) leave one step out: docs/ARCHITECTURE.md. Nothing here may take the page down: what fails is said in the console
// and left out. performance.mark('lap …') notes the end of every step for scripts/buildprof.mjs and the time log (report.js).
import './core/seenswitch.js';                                      // first of all: before any object exists
import './core/geomfast.js';
import { boxesAhead } from './core/raychunks.js';
import { pause } from './core/pace.js';
import { watchBuild, restorePlace } from './ui/new-build.js';
import { App } from './core/app.js';
import { headSpaceBeside } from './core/onfoot.js';
import { buildScenery } from './core/scenery.js';
import { buildHUD } from './ui/hud.js';
import { runQA, nanGuard, repairNormals, installRuntimeNanGuard } from './core/qa.js';
import { installLightZones } from './core/lightzones.js';
import { installMirrors } from './core/mirrors.js';
import { installExplode } from './core/explode.js';
import './core/bend.js';
import { installDrive } from './drive/drive.js';
import { installFastPath } from './core/fastpath.js';
import { installFlatWalk } from './core/flatwalk.js';
import { paintSmall, paintedAll } from './core/smallcanvas.js';
import { PICTURE, sendPictures, shrinkTextures, plainMaterials, releaseCopies, watchContext, freeAsSent, letGoOnLeave } from './core/slim.js';
import { attempt, stage } from './core/attempt.js';
import { noGraphics, onProcessor, outOfMemory } from './core/gate.js';
import { step, report, tell } from './core/report.js';
import { neededLight } from './core/adapt.js';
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

performance.mark('lap code');
const params = new URLSearchParams(location.search), only = params.get('only')?.split(','), wanted = (part) => !only || only.includes(part);
const lap = (what) => performance.mark(`lap ${what}`), rest = (ms) => new Promise((r) => setTimeout(r, ms));
/** one step: what fails is said and left out. `lap`: its name in the time log, if it is another */
const tryStep = (what, f, { when = true, as = what.toLowerCase() } = {}) => { if (when) try { f(); } catch (e) { console.error(`[${what}] failed`, e); } if (as) lap(as); };

// ---------------------------------------------------------------- 1. the app
let app; try { app = new App(document.getElementById('app')); } catch (e) { noGraphics(e); throw e; }
lap('renderer');
if (attempt.over) { outOfMemory(); await new Promise(() => {}); }
onProcessor(app.renderer.getContext());
if (!navigator.webdriver && neededLight(app)) app.setLight(true);      // this device needed the light pictures last time (adapt.js)
window.__app = app; // for scripts/shot.mjs and debugging
app.press = (id, on) => { const l = on === undefined ? null : getLight(id); return l ? (l.set(on), true) : activate(id); };                                                   // scripts/release-check.mjs
window.__build = typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : '';
if (!params.has('noheat')) preheat(app).catch((e) => console.warn('[preheat]', e.message));
const shapes = app.quality === 'mobile' || app.quality === 'high' ? openShelf(app.quality, window.__build) : null, phone = app.quality === 'mobile';
letGoOnLeave(app); watchContext(app);

// ---------------------------------------------------------------- 2. downloads, and the rig
const PARTS = [
  ['truck', () => import('./truck/index.js'), 'buildTruck'],
  ['camperExterior', () => import('./camper/exterior/index.js'), 'buildCamperExterior'],
  ['camperInterior', () => import('./camper/interior/index.js'), 'buildCamperInterior'],
].filter(([name]) => wanted(name));
const loading = document.getElementById('loading'), line = loading.querySelector('.what');
const say = (t) => { line.textContent = t; stage(t.replace(/ [\d.]+ of.*/, '')); step(t); };
const mb = (p) => (p.known && p.total > 3e5 ? ` ${(p.got / 1e6).toFixed(1)} of ${(p.total / 1e6).toFixed(1)} MB` : ''), loadingMore = (p) => say(`Loading${mb(p)}`);
const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms, 'late'))]);
// The parts' code is fetched while the wood arrives, in the order they are built.
{ let q = Promise.resolve(); for (const [, load] of PARTS) q = q.then(load).catch(() => {}); }
// The wood comes first (its speed says which copies of the rest to fetch), but nobody waits for it: the rig is built meanwhile, and the pictures take their place when they are here.
const surfaces = loadSurfaces({ lite: app.lite }), wood = surfaces.here.catch((e) => console.error('[surfaces] failed', e));
let D = null, built = () => {};      // D: everything but the wood (download.js); built: with little memory it stays packed until the rig stands
const begin = () => {
  const hold = attempt.level ? new Promise((r) => { built = r; }) : undefined;
  D ||= startDownloads({ full: !phone, photo: !params.has('nophoto'), gi: !params.has('nogi') && !params.has('nolz'), hold });
}, begun = wood.then(begin);
say(attempt.died ? 'Once more, with smaller pictures' : 'Loading'); await surfaces.known;
if (PARTS.length) await whileArriving(PARTS[0][1]().catch(() => {}), 60000, loadingMore);
lap('download');
if (shapes) await within(shapes, 1200);      // they save a second on a quick computer and five on a phone; on a line too slow for them the pictures are what everybody waits for anyway
lap('shelf'); say('Building the rig'); await rest(20);
const t0 = performance.now(); lap('wood'); let fixedNormals = 0;
if (phone) paintSmall(PICTURE());
app.parts = {};
for (const [name, load, build] of PARTS) {
  try {
    const mod = await load(), t = performance.now(); globalThis.__building = name;                  // scripts/shapes.mjs: which shapes belong to which part
    app.parts[name] = await mod[build](app);
    console.info(`[build] ${name} ${(performance.now() - t).toFixed(0)} ms`);
    tryStep('weld', () => { fixedNormals += repairNormals(app.root); if (!params.has('noweld')) weldAll(app.root); }, { as: name });      // each part right away, not all three at the end
    if (phone) {      // at once: all prints at full size together are too much for a phone
      await arrived(); await whileArriving(wood, 60000, loadingMore); say('Building the rig'); shrinkTextures(app.root); sendPictures(app);
    }
    await rest(0);                     // a breath between the parts: the page can redraw and tidy up
  } catch (err) { console.error(`[build] ${name} failed:`, err); }
}
console.info(`[build] rig built in ${(performance.now() - t0).toFixed(0)} ms`);
closeShelf(); (app.loadNotes ||= {}).shelf = shelf; console.info(`[made] ${shelf.had} shapes were ready, ${shelf.computed} computed`);
lap('parts'); if (!D) { await whileArriving(begun, 60000, loadingMore); begin(); } lap('wood late');

// ---------------------------------------------------------------- 3. what works on the finished rig, then forest, light and buttons
tryStep('QA', () => { app.qa = runQA(app); app.qa.nan = nanGuard(app.root); app.qa.normals = fixedNormals + repairNormals(app.root); installRuntimeNanGuard(app); });
tryStep('weld', () => weldAll(app.root), { when: !params.has('noweld') });
tryStep('picking', () => acceleratePicking(app.root));                                                             // hover ray tests: ~10x faster on merged meshes
tryStep('detailcull', () => { app.detailCull = installDetailCulling(app); }, { when: !params.has('nocull') });
tryStep('mirrors', () => installMirrors(app), { when: !params.has('nomirror') && !phone });
tryStep('lightzones', () => installLightZones(app, { probes: !params.has('noprobe') }), { when: !params.has('nolz') });
tryStep('explode', () => installExplode(app)); tryStep('drive', () => installDrive(app), { as: '' }); built();

// Photographic environment (HDRI + PBR ground); without its files the procedural sky is used.
// The drawn meadow and trees are only made when the photo is not there (half a second of building, and memory a phone needs).
const meadow = () => { app.scenery ||= buildScenery(app); };
const photoWorld = async () => {
  const st = await (await import('./core/photoenv.js')).installPhotoEnvironment(app, D);
  st.full.catch((e) => console.warn('[photoenv] full quality not there:', e.message)).then(() => { app._shadowDirty = true; window.__photoReady = true; });
};
const photo = params.has('nophoto') ? Promise.resolve('off').then(meadow)
  : photoWorld().catch((e) => { console.warn('[photoenv] unavailable (run scripts/fetch_assets.sh):', e.message); meadow(); window.__photoReady = 'failed'; });
// Baked global illumination (scripts/gi/bake.mjs); without it the old ambient light is used.
window.__giReady = false;
const bakedLight = async () => {
  const g = await (await import('./core/gi.js')).installGI(app, D);
  g.full.catch((e) => console.warn('[gi] lamps not there:', e.message)).then(() => { window.__giReady = true; });
};
const gi = params.has('nogi') || params.has('nolz') ? Promise.resolve().then(() => { window.__giReady = 'off'; })
  : bakedLight().catch((e) => { console.info('[gi] not used:', e.message); window.__giReady = 'off'; });

const hud = !params.has('nohud');
if (hud) { buildHUD(app); watchBuild(app, document.querySelector('#hud .stamp')); }
if (params.has('time')) app.setTimeOfDay(parseFloat(params.get('time')));
if (params.has('view')) app.setView(params.get('view')); else if (hud && !restorePlace(app)) app.startWalking();
// Load the photo and the baked light first, then compile every shader in parallel behind the loading
// screen: compiling them one by one on first sight froze the page for many seconds.
say('Loading the forest'); lap('hud');
if (!await whileArriving(Promise.all([photo, gi]), 25000, (p) => say(`Loading the forest${mb(p)}`))) { console.warn('[load] nothing has arrived for 25 s: opening without the rest'); if (!app.photoEnv) meadow(); }
await arrived();
try { app.gi?.update(); } catch (e) { console.warn('[gi]', e.message); } lap('forest and light');      // (which of the two came first must not show: the mix of the baked light asks whether the photo's day is on)
tryStep('slim', () => { plainMaterials(app.root); shrinkTextures(app.scene); paintedAll(); }, { when: phone, as: '' });

// ---------------------------------------------------------------- 4. ready for the first picture
say('Preparing materials');
// An old computer translates shaders for a minute or two at its first visit: it has to see that it goes on (the owner's mother gave up on a loading screen that said the same all the time)
let count = 0;
const showCount = () => { if (heat.listed) line.textContent = heat.through < heat.listed ? `Preparing materials, ${heat.through} of ${heat.listed}` : 'Preparing materials'; };
const counting = setTimeout(() => { count = setInterval(showCount, 300); }, 2500), counted = () => { clearTimeout(counting); clearInterval(count); };
await rest(30); lap('slim');
tryStep('twosided', () => splitTwoSided(app), { when: !params.has('nosplit') });
tryStep('batch', () => installBatches(app), { when: !params.has('nobatch'), as: 'batches' });
tryStep('one', () => { shareShaders(app); evenCorners(app); }, { when: !params.has('nolz'), as: 'one shader' });
// What was left for after the opening and then fell on the first look about (owner, 2026-12-29) is done here, while the page only waits: the boxes by which the mouse finds what it points at
const pointing = boxesAhead(app.root, pause).catch((e) => console.warn('[pointing]', e.message));
const heads = headSpaceBeside(app).catch((e) => console.warn('[headspace]', e.message));      // fills the time in which the page only waits for the graphics driver
const sent = phone ? freeAsSent(app) : null, some = sendEarly(app, heat.done, sent).catch((e) => console.warn('[warmup]', e.message));
allHands(); await heat.done; await some;                                                        // the rest of the list, if the rig was built faster than the driver compiles
try { await app.photoEnv?.lit; } catch (e) { console.warn('[photoenv] no light from the photo:', e.message); } lap('list and light');
heat.compiling = true;
try { // as long as programs go on being finished, it waits
  const all = app.precompile().then(() => ''); let was = -1; while (await within(all, 60000) === 'late' && was !== heat.through) was = heat.through;
} catch (e) { console.warn('[precompile]', e.message); } lap('programs');
if (heat.drawn) await within(heat.drawn, 40000); lap('first drawings');
await heads; await pointing; lap('headspace'); dismiss(); counted();
if (!params.has('nowarm')) try { say('Warming up'); await warmUp(app, { sent }); } catch (e) { console.error('[warmup] failed', e); } lap('warmup');
tryStep('fastpath', () => installFastPath(app), { when: !params.has('nofast') });
tryStep('flatwalk', () => installFlatWalk(app), { when: !params.has('nofast') && !params.has('noflat') });
tryStep('still', () => installStill(app), { as: '' });
tryStep('sharp', () => { installSharp(app, false, tell); app.sharpen = () => installSharp(app, true); app.shaderCost = () => import('./core/shadercost.js').then((m) => m.shaderCost(app)); }, { as: 'still' });
// one whole picture, with shadows and everything that is done to it afterwards, while the loading screen still stands in front of it
try { const done = app.outline?.rehearse(); app.beforeFrame?.(); app._shadowDirty = true; app.renderer.shadowMap.needsUpdate = true; try { app.composer.render(0); } finally { done?.(); } await rest(0); } catch (e) { console.warn('[first picture]', e.message); } lap('first picture');
app.start();
tryStep('slim', () => releaseCopies(app), { when: phone, as: '' });
loading.classList.add('done'); window.__loadDone?.();
window.__loadSeconds = (Date.now() - performance.timeOrigin) / 1000; console.info(`[load] ready in ${window.__loadSeconds.toFixed(1)} s`);
window.__ready = true; stage('first pictures'); report(app);

// ---------------------------------------------------------------- 5. what can wait
// the sorting of the big parts, on another core: a computer with cores to spare begins at once. (During loading it took the driver's cores away: half a second to a second more)
const sortUp = () => { if (!params.has('nopatch')) setTimeout(() => { try { patchUp(app); } catch (e) { console.warn('[patches]', e.message); } }, phone || attempt.level || !(navigator.hardwareConcurrency > 4) ? 1500 : 0); };
if (attempt.level) gi.then(() => Promise.resolve(app.gi?.full).catch(() => {})).finally(sortUp); else sortUp();      // little memory: one thing after the other, the lamps' light first
setTimeout(() => stage('open'), 8000);
if (!attempt.level) setTimeout(() => prepareAudio(() => rest(120)), 5000);
if (!attempt.level && app.drive && !navigator.webdriver) setTimeout(() => app.bendAhead().catch((e) => console.warn('[compile]', e.message)), 15000);      // (a script calls it itself: it counts shaders)
setTimeout(() => { try { preheatDone(app); } catch (e) { console.warn('[preheat]', e.message); } }, 20000);
if (params.has('bench')) import('./core/bench.js').then((m) => m.bench(app));
if (hud && attempt.died) flash(`The page had to start again: it stopped at ${attempt.died}. Now it uses smaller pictures.`, 12);
if (hud && app.refused) flash(`This device can't draw everything. Please send a picture of this: ${app.refused}`, 60);
if (hud && PARTS.some(([name]) => !app.parts[name])) flash('A part of the rig could not be loaded. Loading the page again usually helps.', 60);
