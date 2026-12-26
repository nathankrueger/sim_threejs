// Slow pictures: governor.js decides from how long they take, here it is carried out. The canvas keeps its size, only the pictures under it change (resizing a canvas clears it, and showed a black
// frame each time).
//   adapt(app, dt)       after every frame, by app.js, as app._governRes (measuring scripts put nothing in its place, so that the size stays)
//   setLight(app, on)    app.setLight(): the governor's last step, and main.js for a device that needed it last week
import { Governor } from './governor.js';
import { remember } from './remember.js';

export function adapt(app, rawDt) {
  if ((navigator.webdriver && !app._governInTests) || app._fixedRes || document.hidden || app.still?.resting || app.measuring || app.sharp?.busy) return; // tests, tab switches; at rest nothing is drawn, and measure.js draws much more than usual: neither says how quick this device is
  const set = ({ pr, light }) => {
    app._pr = pr; if (pr < app._prBase) app.batch?.slim();      // first of all what nobody sees: fewer triangles where they are smaller than a pixel (lod.js)
    if (light !== !!app._light) app.setLight(light); else app.composer.setPixelRatio(pr * (app._boost || 1));
  };
  app._governor ||= new Governor({ max: app._prMax, base: app._prBase, light: !!app._light, set });
  app._governor.max = app._prMax; app._governor.step(rawDt);
}

/** without smoothed edges, corner shadows and glow: about half the work for the graphics chip. A device that needed it starts with it for the next week */
export function setLight(app, on) {
  app._light = on; if (app.gtao) app.gtao.off = on; if (app.bloom) app.bloom.enabled = !on;
  const c = app.composer, scene = c.renderTarget1; app._samples ??= scene.samples; scene.samples = on ? 0 : app._samples; scene.dispose();      // only the scene's own buffer ever has several samples: see thinBuffers()
  c.setPixelRatio(app._pr * (app._boost || 1)); console.info(`[govern] ${on ? 'light' : 'full'} pictures`);
  clearTimeout(app._lightNote); const note = () => remember('light', on ? [Date.now(), app.quality] : null);
  if (on) app._lightNote = setTimeout(note, 60000); else note();                          // (only what lasted a minute counts for the next visit)
}
