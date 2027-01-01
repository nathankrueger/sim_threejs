// Slow pictures: governor.js decides from how long they take, here it is carried out. The canvas keeps its size, only the pictures under it change (resizing a canvas clears it, and showed a black
// frame each time).
//   adapt(app, dt)       after every frame, by app.js, as app._governRes (measuring scripts put nothing in its place, so that the size stays)
//   setLight(app, on)    app.setLight(): the governor's last step, and main.js for a device that needed it last week
import { bend } from './bendstate.js';
import { Governor } from './governor.js';
import { recall, remember } from './remember.js';

let calm = 0;      // seconds in which nothing changed
let programs = -1; const own = (app) => { const n = app.renderer.info.programs.length - bend.ahead, late = programs >= 0 && n !== programs; programs = n; return late || !!app.probes?.busy?.(); };      // is the page busy with something it does only once?
export function adapt(app, rawDt) {
  // a good device that has rested has cooled down: it gets everything back meanwhile. Nobody sees it happen: the picture on the screen stays, only the buffers for the next one change
  calm = app.still?.calm > 40 ? calm + Math.min(rawDt, 1) : 0; if (calm > 6 && app._governor?.able && !app.measuring && !app.sharp?.busy && !app._fixedRes && (app._pr < app._prBase - 0.01 || app._light)) { app.still.quiet = !app._light; app._governor.fresh(); }
  if ((navigator.webdriver && !app._governInTests) || app._fixedRes || document.hidden || app.still?.resting || app.measuring || app.sharp?.busy) return; // tests, tab switches; at rest nothing is drawn, and measure.js draws much more than usual: neither says how quick this device is
  const set = ({ pr, light }) => {
    app._pr = pr; if (pr < app._prBase) app.batch?.slim();      // first of all what nobody sees: fewer triangles where they are smaller than a pixel (lod.js)
    if (light !== !!app._light) app.setLight(light); else app.composer.setPixelRatio(pr * (app._boost || 1));
  };
  app._governor ||= new Governor({ max: app._prMax, base: app._prBase, light: !!app._light, set, able: knows('able', 90, app.quality), proven: () => remember('able', [Date.now(), app.quality]) });
  // At the wheel everything moves, and what counts is that it moves smoothly: sixty pictures a second are the aim there, for up to three tenths fewer pixels each way (owner, 2026-12-31: "laggy"). It has a judge of its
  // own, so that nothing of it stays when one stops; and a step that does not make it quicker is taken back, as always (a laptop on battery may be held at thirty)
  const road = !!app.drive?.on && Math.abs(app.drive.mph) > 1 && app.quality !== 'mobile';
  if (road !== !!app._onRoad) { app._onRoad = road; if (road) app._roadGovernor ||= new Governor({ max: app._prBase, base: app._prBase, set, goal: 1 / 58, able: true, least: 0.70 }); const G = road ? app._roadGovernor : app._governor; Object.assign(G, { ft: 0, n: 0, since: 0, slow: 0, trial: null }); if (Math.abs(app._pr - G.pr) > 0.01) set({ pr: G.pr, light: G.light }); }
  if (road) { app._roadGovernor.step(rawDt, own(app)); return; }
  app._governor.max = app._prMax; app._governor.step(rawDt, own(app));
}

/** was this noted on this device, for this quality, in the last days? */
const knows = (key, days, quality = null) => { const [at, q] = [].concat(recall(key, [])); return !!at && Date.now() - at < days * 864e5 && (!quality || q === quality); };
/** did this device need the light pictures last time? (What was noted under 'light' before 2026-12-26 came from good devices that were hot: forgotten) */
export function neededLight(app) { remember('light', null); return !knows('able', 90, app.quality) && knows('needsLight', 7, app.quality); }

/** without smoothed edges, corner shadows and glow: about half the work for the graphics chip. A device that needed it starts with it for the next week */
export function setLight(app, on) {
  app._light = on; if (app.gtao) app.gtao.off = on; if (app.bloom) app.bloom.enabled = !on;
  const c = app.composer, scene = c.renderTarget1; app._samples ??= scene.samples; scene.samples = on ? 0 : app._samples; scene.dispose();      // only the scene's own buffer ever has several samples: see thinBuffers()
  c.setPixelRatio(app._pr * (app._boost || 1)); console.info(`[govern] ${on ? 'light' : 'full'} pictures`);
  clearTimeout(app._lightNote); const note = () => remember('needsLight', on && !app._governor?.able ? [Date.now(), app.quality] : null);
  if (on) app._lightNote = setTimeout(note, 60000); else note();                          // (only what lasted a minute counts for the next visit)
}
