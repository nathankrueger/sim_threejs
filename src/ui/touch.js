// Touch controls (phones / tablets).
//   Orbit view : 1 finger orbits, 2 fingers pinch-zoom / pan (OrbitControls), tap a thing to use it.
//   Walk view  : left thumb on the joystick moves (push past the rim to run), drag anywhere else
//                on the scene to look around, tap a thing to use it.
//   Buttons    : Get in / Get out of the truck (shown near a truck door or when seated),
//                and toggles for the Controls and Systems panels.
export function buildTouch(app, hud) {
  document.body.classList.add('is-touch');
  const el = document.createElement('div');
  el.className = 'touch';
  el.innerHTML = `
    <div class="joy hidden"><div class="ring"></div><div class="knob"></div></div>
    <div class="tbtns">
      <button class="tseat hidden">🚪 Get in</button>
      <button class="tsys" title="Systems">▤</button>
      <button class="tctl" title="Controls">☰</button>
    </div>`;
  document.body.appendChild(el);

  // ---- joystick
  const joy = el.querySelector('.joy'), knob = joy.querySelector('.knob');
  const R = 52;
  let id = null, cx = 0, cy = 0;
  const move = (e) => {
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const d = Math.hypot(dx, dy), run = d > R * 1.3;
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    app.walk.joy = { x: dx / R, y: dy / R, run };
    joy.classList.toggle('run', run);
  };
  joy.addEventListener('pointerdown', (e) => {
    id = e.pointerId; try { joy.setPointerCapture(id); } catch { /* some browsers refuse capture for synthetic/stale touches */ }
    const r = joy.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    move(e); e.preventDefault(); e.stopPropagation();
  });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === id) { move(e); e.preventDefault(); } });
  const end = (e) => { if (e.pointerId !== id) return; id = null; app.walk.joy = null; knob.style.transform = ''; joy.classList.remove('run'); };
  joy.addEventListener('pointerup', end);
  joy.addEventListener('pointercancel', end);

  // ---- buttons
  const seat = el.querySelector('.tseat');
  seat.onclick = () => app.toggleTruckSeat();
  const ctl = hud.querySelector('.controls'), sys = hud.querySelector('.systems');
  ctl.classList.add('min'); sys.classList.add('tmin');           // panels start folded on small screens
  el.querySelector('.tctl').onclick = () => ctl.classList.toggle('min');
  el.querySelector('.tsys').onclick = () => sys.classList.toggle('tmin');

  // ---- show what applies to the current mode
  let last = '';
  app.onUpdate(() => {
    const walk = app.mode === 'walk', seated = app.mode === 'seat' && !!app._seat;
    const near = walk && app._nearestTruckDoor?.();
    const state = `${walk}|${seated}|${!!near}`;
    if (state === last) return;
    last = state;
    joy.classList.toggle('hidden', !walk);
    if (!walk) { app.walk.joy = null; knob.style.transform = ''; }
    seat.classList.toggle('hidden', !(near || seated));
    seat.textContent = seated ? '🚪 Get out' : '🚪 Get in';
  });
}
