// Keys, mouse and fingers on the picture: walking keys, looking round, zooming, pointing at things and using them. (Buttons and lists over the picture: ui/hud.js; the joystick: ui/touch.js.)
//   listenToKeys(app), listenToPointer(app)     once, by app.js
//   updateHover(app)                            every frame: what does the mouse point at?
//   typing(e)                                   is this key meant for a text box?
//   requestLock(app), toggleMouse(app)          the mouse is caught for looking round (V, a click), and let go again
// State it keeps on app: walk.keys, locked, _mouse ([x, y, clientX, clientY] or null), _hover (the control pointed at), _wantLock, _zoomBack. ui/hud.js hangs on to _onLock, _onHover and _onHoverMove.
import * as THREE from 'three';
import { resumeAudio } from './audio.js';
import { activate, outlined } from './interact.js';
import { setZoom, tellZoom, unwarp } from './lens.js';

/** a letter for the search box; a slider you just moved must not swallow the walking keys */
export const typing = (e) => !!e.target?.matches?.('textarea, input:not([type=range]):not([type=checkbox]), [contenteditable=true]');

export function listenToKeys(app) {
  const keys = app.walk.keys;
  window.addEventListener('keydown', (e) => {
    if (typing(e)) return;
    if (e.code === 'Escape' && document.pointerLockElement) document.exitPointerLock();
    if (e.metaKey) return;                                           // Cmd and a letter belong to the browser, and macOS never tells that the letter was let go: you walked on for ever
    keys[e.code] = true;
    if (e.repeat || e.ctrlKey) return;                               // a key that is held down does its work once (F: in and out of the truck, E: on and off, thirty times a second); Ctrl+F searches the page
    if (e.code === 'KeyE' && (app.mode === 'walk' || app.mode === 'seat')) useWhatIsAimedAt(app);
    if (e.code === 'KeyC') app.toggleCrouch();
    if (e.code === 'KeyV') toggleMouse(app);
    if (e.code === 'KeyF') app.toggleTruckSeat();
  });
  const letGo = () => { for (const k in keys) keys[k] = false; };
  window.addEventListener('keyup', (e) => { keys[e.code] = false; if (/^Meta/.test(e.code)) letGo(); });
  window.addEventListener('blur', letGo);                            // a screenshot or another window swallows the key-up: don't walk on by yourself
  document.addEventListener('pointerlockchange', () => { app.locked = document.pointerLockElement === app.renderer.domElement; if (app.locked) app._wantLock = 0; app._onLock?.(app.locked); });
  document.addEventListener('mousemove', (e) => {
    if (!app.locked) return;
    app.walk.yaw -= e.movementX * 0.0022;
    app.walk.pitch = THREE.MathUtils.clamp(app.walk.pitch - e.movementY * 0.0022, -1.45, 1.45);
  });
}

/** Capture the mouse for looking around. Browsers refuse for about a second after Esc, so keep asking for a moment. (Touch: drag-to-look instead.) */
export function requestLock(app) {
  if (app.isTouch) return;
  const el = app.renderer.domElement, until = (app._wantLock = performance.now() + 2200);
  const ask = () => {
    if (app._wantLock !== until || app.locked || app.mode === 'orbit') return;
    if (performance.now() > until) { app._wantLock = 0; return; }
    try { el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* refused: asked again below */ }
    setTimeout(ask, 180);
  };
  ask();
}

/** V: let go of the mouse, or take it again. You stay exactly where you are, looking the same way. */
export function toggleMouse(app) {
  if (app.mode === 'orbit') { app.toggleWalk(); return; }                // from the orbit view: back to walking
  if (app.locked || app._wantLock) { app._wantLock = 0; document.exitPointerLock?.(); } else requestLock(app);
}

/** after a click of the wheel: a step of the way back to the zoom (outside: the distance) the view started with */
function zoomBack(app, dt) {
  if (!app._zoomBack) return;
  const k = 1 - Math.exp(-dt / 0.09);
  if (app.mode === 'orbit') {
    const o = app.orbit, v = app.camera.position.clone().sub(o.target), d = v.length(), h = app._homeDist || d, n = Math.abs(d / h - 1) < 0.004 ? h : d + (h - d) * k;
    app.camera.position.copy(o.target).addScaledVector(v, n / d); if (n === h) app._zoomBack = false;
  } else { const z = Math.abs(app.zoom - 1) < 0.004 ? 1 : app.zoom + (1 - app.zoom) * k; setZoom(app, z); if (z === 1) app._zoomBack = false; }
  tellZoom(app);
}

export function listenToPointer(app) {
  const el = app.renderer.domElement;
  let down = null;
  let drag = null;
  const touches = new Map();   // pointerId -> [x, y] (touch only)
  let pinch = null, gestured = false;
  const place = (e) => { const rect = el.getBoundingClientRect(); return [((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1]; };      // on the picture, -1 to 1 each way
  const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  // walk / seat: mouse wheel and two-finger pinch change the field of view (orbit keeps dolly zoom)
  el.addEventListener('wheel', (e) => {
    app._zoomBack = false; if (app.mode === 'orbit') { requestAnimationFrame(() => tellZoom(app)); return; }
    e.preventDefault(); setZoom(app, app.zoom * Math.exp(-e.deltaY * 0.0012)); tellZoom(app);
  }, { passive: false });
  // a click of the wheel (pressed and let go without dragging) puts the zoom back
  let mid = null;
  el.addEventListener('mousedown', (e) => { if (e.button !== 1) return; e.preventDefault(); mid = { t: performance.now(), d: 0 }; });
  addEventListener('mousemove', (e) => { if (mid) mid.d += Math.abs(e.movementX) + Math.abs(e.movementY); });
  addEventListener('mouseup', (e) => { if (e.button !== 1 || !mid) return; if (mid.d < 8 && performance.now() - mid.t < 500) { app._zoomBack = true; tellZoom(app); } mid = null; });
  app.onUpdate((dt) => zoomBack(app, dt));
  const lift = (e) => {
    if (e.pointerType !== 'touch') return;
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
    if (touches.size === 1) { const [p] = touches.values(); drag = app.mode !== 'orbit' ? [p[0], p[1]] : null; }
  };
  el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') {
      if (touches.size === 0) gestured = false;
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 2 && app.mode !== 'orbit') { pinch = { d0: spread(), z0: app.zoom }; drag = null; gestured = true; return; }
    }
    down = [e.clientX, e.clientY]; resumeAudio();
    drag = (app.mode !== 'orbit' && !app.locked && e.button === 0) ? [e.clientX, e.clientY] : null;
  });
  window.addEventListener('pointerup', () => { drag = null; });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch) { const d = spread(); if (pinch.d0 > 10) { setZoom(app, pinch.z0 * d / pinch.d0); tellZoom(app); } return; }
    }
    if (app.locked) return;
    if (e.pointerType === 'touch' && !drag) return;   // no hover on touch screens
    if (drag && (e.buttons & 1)) { // drag-to-look (walk / seat) without capturing the mouse
      const k = e.pointerType === 'touch' ? 0.0065 : 0.0042;
      app.walk.yaw -= (e.clientX - drag[0]) * k;
      app.walk.pitch = THREE.MathUtils.clamp(app.walk.pitch - (e.clientY - drag[1]) * k, -1.45, 1.45);
      drag = [e.clientX, e.clientY];
    }
    app._mouse = [...place(e), e.clientX, e.clientY];
  });
  el.addEventListener('pointerleave', () => { app._mouse = null; });
  el.addEventListener('click', (e) => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; // was a drag
    if (gestured) { gestured = false; return; }                                     // was a pinch
    if (app.locked) { useWhatIsAimedAt(app); return; }
    const touch = e.pointerType === 'touch' || app.isTouch;
    if ((app.mode === 'walk' || app.mode === 'seat') && !app.locked && !app._hover && !touch) { requestLock(app); return; }
    const hit = app.picker.pick(...unwarp(app, ...place(e)));
    if (hit) { activate(hit.entry.id); if (touch) flashOutline(app, hit.entry); }
  });
}

/** touch has no hover: briefly outline what a tap activated */
function flashOutline(app, entry) {
  app.outline.selectedObjects = outlined(entry);
  clearTimeout(app._flashT);
  app._flashT = setTimeout(() => { if (!app._hover) app.outline.selectedObjects = []; }, 600);
}

/** what the cross in the middle of the picture points at */
function useWhatIsAimedAt(app) {
  const hit = app.picker.pick(0, 0);
  if (hit) activate(hit.entry.id);
}

export function updateHover(app) {
  // raycasting ~2,700 meshes costs ~15 ms: only re-pick when the pointer or camera moved,
  // at most 15×/s (and 3×/s when nothing moved, so moving doors still update)
  const m = app.camera.matrixWorld.elements, eye = m[12].toFixed(3) + m[13].toFixed(3) + m[14].toFixed(3) + m[8].toFixed(3) + m[9].toFixed(3) + m[10].toFixed(3);
  const key = (app._mouse ? app._mouse[0].toFixed(3) + app._mouse[1].toFixed(3) : '-') + (app.locked ? 'L' : '') + eye;
  const since = app.time - (app._pickT ?? -1);
  if (since < (key === app._pickKey ? 0.33 : 0.066)) return;
  app._pickT = app.time; app._pickKey = key;
  if (app.isTouch && !app.locked && app.mode === 'orbit') { app._mouse = null; }
  let hit = null;
  if (app.locked) hit = app.picker.pick(0, 0, true);
  else if (app._mouse) hit = app.picker.pick(...unwarp(app, app._mouse[0], app._mouse[1]), true);
  const e = hit ? hit.entry : null;
  if (e !== app._hover) {
    app._hover = e;
    app.outline.selectedObjects = e ? outlined(e) : [];
    app._onHover?.(e, hit);
  }
  if (e) app._onHoverMove?.(e, app.locked ? null : app._mouse);
}
