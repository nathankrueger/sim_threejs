// Entry point: build the world, then the rig (truck + camper shell + interior).
// Parts are imported dynamically and isolated so one broken part never takes
// down the others. ?only=truck,camperExterior limits which parts load.
import { App } from './core/app.js';
import { buildHUD } from './ui/hud.js';
import { runQA, nanGuard, installRuntimeNanGuard } from './core/qa.js';
import { installLightZones } from './core/lightzones.js';
import { installMirrors } from './core/mirrors.js';
import { installDetailCulling } from './core/detailcull.js';

const params = new URLSearchParams(location.search);
const only = params.get('only')?.split(',');
const app = new App(document.getElementById('app'));
window.__app = app; // for scripts/shot.mjs and debugging

const PARTS = [
  ['truck', () => import('./truck/index.js'), 'buildTruck'],
  ['camperExterior', () => import('./camper/exterior/index.js'), 'buildCamperExterior'],
  ['camperInterior', () => import('./camper/interior/index.js'), 'buildCamperInterior'],
];

const t0 = performance.now();
app.parts = {};
for (const [name, load, fn] of PARTS) {
  if (only && !only.includes(name)) continue;
  try {
    const mod = await load();
    const t = performance.now();
    app.parts[name] = await mod[fn](app);
    console.info(`[build] ${name} ${(performance.now() - t).toFixed(0)} ms`);
  } catch (err) { console.error(`[build] ${name} failed:`, err); }
}
console.info(`[build] rig built in ${(performance.now() - t0).toFixed(0)} ms`);
try { app.qa = runQA(app); app.qa.nan = nanGuard(app.root); installRuntimeNanGuard(app); } catch (e) { console.error('[QA] failed', e); }
if (!params.has('nocull')) try { app.detailCull = installDetailCulling(app); } catch (e) { console.error('[detailcull] failed', e); }
if (!params.has('nomirror') && app.quality !== 'mobile') try { installMirrors(app); } catch (e) { console.error('[mirrors] failed', e); }
if (!params.has('nolz')) try { installLightZones(app, { probes: params.has('probe') && !params.has('noprobe') }); } catch (e) { console.error('[lightzones] failed', e); }

// Photographic environment (HDRI + PBR ground) loads in the background; the procedural sky shows meanwhile.
if (!params.has('nophoto')) {
  import('./core/photoenv.js').then((m) => m.installPhotoEnvironment(app)).then(() => { window.__photoReady = true; })
    .catch((e) => { console.warn('[photoenv] unavailable (run scripts/fetch_assets.sh):', e.message); window.__photoReady = 'failed'; });
}

if (!params.has('nohud')) buildHUD(app);
if (params.has('time')) app.setTimeOfDay(parseFloat(params.get('time')));
if (params.has('view')) app.setView(params.get('view'));
app.start();
document.getElementById('loading').classList.add('done');
window.__ready = true;
