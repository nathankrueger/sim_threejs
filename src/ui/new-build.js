// Keeps an open page honest about builds: when a newer one is on the server, the build line turns into a "reload" button.
// A reload (by that button or by the browser) brings you back to where you were, at the same time of day.
const KEY = 'sim.place';

export function savePlace(app) {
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

export function watchBuild(app, label, every = 40000) {
  const mine = [...document.scripts].map((s) => s.getAttribute('src') || '').find((s) => /assets\/index-/.test(s)); if (!mine) return;      // dev server: nothing to compare
  window.addEventListener('pagehide', () => savePlace(app));
  let found = false, last = 0;
  const look = async () => {
    if (found || document.hidden || Date.now() - last < 5000) return; last = Date.now();
    try {
      const html = await (await fetch(location.pathname, { cache: 'no-cache' })).text(), now = html.match(/src="([^"]*assets\/index-[^"]+)"/)?.[1];
      if (!now || now.split('/').pop() === mine.split('/').pop()) return;
      found = true; label.innerHTML = '<button class="newbuild" title="A newer build is ready. You stay where you are.">New build ready: reload</button>';
      label.firstChild.addEventListener('click', () => location.reload());
    } catch { /* server away for a moment */ }
  };
  setInterval(look, every); document.addEventListener('visibilitychange', look); window.addEventListener('focus', look);
}
