// Keeps an open page honest about builds: when a newer one is on the server, the build line turns into a "reload" button.
// A reload (by that button or by the browser) brings you back to where you were, at the same time of day.
const KEY = 'sim.place';

function savePlace(app) {
  const w = app.walk, c = app.camera.position, o = app.orbit.target;
  try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), mode: app.mode, pos: c.toArray(), target: o.toArray(), yaw: w.yaw, pitch: w.pitch, feet: w.feet, eyeNow: w.eyeNow, crouch: !!w.crouch, time: app.timeOfDay })); } catch { /* private window: start at the usual place */ }
}

export function restorePlace(app) {
  let p; try { p = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch { return false; }
  if (!p || Date.now() - p.at > 15 * 60e3 || !p.pos?.every(Number.isFinite)) return false;
  if (p.time !== undefined && Number.isFinite(p.time)) app.setTimeOfDay(p.time);
  app.setMode(p.mode, { pos: p.pos, target: p.mode === 'orbit' ? p.target : undefined });
  if (p.mode === 'orbit') app.orbit.update(); else Object.assign(app.walk, { yaw: p.yaw, pitch: p.pitch, ...(p.mode === 'walk' ? { feet: p.feet, eyeNow: p.eyeNow, lag: 0, crouch: p.crouch } : {}) });
  return true;
}

// A build is known by the name of the file its program begins with (index.html, the last module script), whatever that is called. It was looked for as `index-…`, and since the about page came it is
// `main-…`: for two days no new build was announced, and nobody was brought back to their place (found 2026-12-25; tests/page.test.mjs).
const file = (src) => src?.split('/').pop(), entryIn = (html) => file([...html.matchAll(/<script[^>]*type="module"[^>]*\ssrc="([^"]+)"/g)].pop()?.[1]);

export function watchBuild(app, label, every = 40000) {
  window.addEventListener('pagehide', () => savePlace(app));
  const mine = file([...document.querySelectorAll('script[type="module"][src]')].pop()?.getAttribute('src'));
  let found = false, last = 0, later = 0;
  const look = async () => {
    if (found || document.hidden) return;
    // not more often than every 5 s; who asks sooner gets the answer then. (It was not asked at all: coming back to the page just after a look, a new build stayed unannounced for up to 40 s)
    const rest = last + 5000 - performance.now(); if (last && rest > 0) { later ||= setTimeout(() => { later = 0; look(); }, rest + 20); return; } last = performance.now();
    try {
      const now = entryIn(await (await fetch(location.pathname, { cache: 'no-cache' })).text()); if (!now || now === mine) return;
      found = true; label.innerHTML = '<button class="newbuild" title="A newer build is ready. You stay where you are.">New build ready: reload</button>';
      label.firstChild.addEventListener('click', () => location.reload());
    } catch { /* server away for a moment */ }
  };
  setInterval(look, every); document.addEventListener('visibilitychange', look); window.addEventListener('focus', look);
}
