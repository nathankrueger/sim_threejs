// The buttons and lists over the picture. buildHUD(app) is called once, by main.js (?nohud: not at all); every function below it looks after one of them:
// views · time of day · walk / orbit · zoom label · Explode · sound · help · the list of all controls · systems readout · tooltip and crosshair · toasts.
// The app tells it what happens through app._onHover, _onHoverMove, _onLock, _onMode and onZoom; parts of the rig speak through interact.js (flash) and systems.js.
import { allInteractables, onInteractablesChanged, activate, setFlashHandler } from '../core/interact.js';
import { sys, onSystems, level } from '../core/systems.js';
import { setAudioEnabled, isAudioEnabled, resumeAudio } from '../core/audio.js';
import { typing } from '../core/input.js';
import { recall, remember } from '../core/remember.js';
import { VIEWS } from '../layout.js';
import { buildTouch } from './touch.js';
import { watchFades } from './scroll-fades.js';
import { dragScroll } from './drag-scroll.js';
import { buildDrivePanel } from './drive-panel.js';

const GROUP_ORDER = ['Truck', 'Truck Dash', 'Truck Lights', 'Entry', 'Kitchen', 'Dinette', 'Bed', 'Bath', 'Windows', 'Climate', 'Water', 'Power', 'Lights', 'Media', 'Roof', 'Awnings', 'Compartments', 'Exterior', 'Tie-downs', 'Jacks', 'Misc'];

const onMode = new Set();      // what has to know that you walk, sit or go round it from outside

export function buildHUD(app) {
  const root = document.createElement('div');
  root.id = 'hud';
  root.innerHTML = `
    <div class="bar top">
      <div class="title"><b>Northern Lite 10-2EXCD LE</b><span>Wet Bath · 2025 F-350 DRW Lariat 6.7L HO</span><span class="stamp">${typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : 'dev'}</span></div>
      <div class="vwrap"><div class="views"></div><select class="viewsel" aria-label="Camera views"><option value="">📷 Views</option></select></div>
      <button class="todbtn" title="Time of day">☀︎</button>
      <div class="tod"><label>☀︎ <input type="range" min="0" max="1" step="0.001" value="${app.timeOfDay}"></label><span class="todlbl"></span></div>
      <button class="sysbtn" title="Show or hide system stats" aria-label="System stats"><svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="1" y="8" width="3.4" height="6.5" rx="1"/><rect x="6.3" y="4.5" width="3.4" height="10" rx="1"/><rect x="11.6" y="1.5" width="3.4" height="13" rx="1"/></svg></button>
      <button class="walkbtn" title="Walk around (V)">🚶 Walk</button>
      <button class="boombtn" title="Take the whole rig apart (key X), slowly: every shape it is built from drifts outward"><svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="4" height="4" rx=".8"/><path d="M1 1h4.2L3.9 2.3l1.7 1.7-1.1 1.1-1.7-1.7L1.5 4.7zM15 1v4.2l-1.3-1.3L12 5.6l-1.1-1.1 1.7-1.7L11.3 1zM1 15v-4.200l1.300 1.300L4 10.400l1.100 1.100-1.700 1.700L4.700 15zM15 15h-4.200l1.300-1.300-1.700-1.700 1.100-1.100 1.700 1.700 1.300-1.300z"/></svg><span class="lbl"> Explode</span></button>
      <button class="snd" title="Sound">🔊</button>
      <button class="ctlbtn" title="All controls" aria-label="All controls" aria-expanded="false"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M10.2 2h3.6l.55 2.75c.6.2 1.16.46 1.68.78l2.34-1.55 2.55 2.55-1.55 2.34c.32.52.58 1.08.78 1.68L22 10.2v3.6l-2.75.55c-.2.6-.46 1.16-.78 1.68l1.55 2.34-2.55 2.55-2.34-1.55c-.52.32-1.08.58-1.68.78L13.8 22h-3.6l-.55-2.75a7.6 7.6 0 0 1-1.68-.78l-2.34 1.55-2.55-2.55 1.55-2.34a7.6 7.6 0 0 1-.78-1.68L2 13.8v-3.6l2.75-.55c.2-.6.46-1.16.78-1.68L3.98 5.63l2.55-2.55 2.34 1.55c.52-.32 1.08-.58 1.68-.78zM12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z"/></svg></button>
      <button class="help" title="Help">?</button>
    </div>
    <div class="panel controls min">
      <div class="phead"><b>Controls</b><input class="search" placeholder="Search… (e.g. burner, light)"><button class="collapse" title="Hide the list (the gear up top brings it back)">–</button></div>
      <div class="plist"></div>
    </div>
    <div class="panel systems">
      <div class="phead"><b>Systems</b><button class="syshide" title="Hide (bring it back with the bars button up top)">–</button></div>
      <div class="sysgrid"></div>
    </div>
    <div class="panel boom hidden">
      <div class="btxt"></div>
      <div class="brow"><input type="range" min="0" max="1" step="0.001" value="0" aria-label="How far apart"><button class="bback"></button><button class="bx" title="Back to normal" aria-label="Close">×</button></div>
    </div>
    <div class="tip hidden"></div>
    <div class="zoomlbl" aria-hidden="true"></div>
    <div class="cross hidden">+</div>
    <div class="toasts"></div>
    <div class="helpbox hidden">
      <h3>How to use <span class="stamp2">${typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : 'dev'}</span></h3>
      <p class="desk"><b>Exterior / orbit:</b> drag to orbit, right-drag to pan, wheel to zoom, press the wheel to reset it. Hover anything — outlined items are interactive — click to use.</p>
      <p class="desk"><b>Walk anywhere:</b> press <b>🚶 Walk</b>. <b>V</b> (or a click) captures the mouse for looking around, <b>V</b> or <b>Esc</b> lets it go again; you stay where you are. <b>WASD</b> move, <b>Shift</b> run, <b>Space</b> hop, <b>C</b> crouch (and stand up again), aim the + at something and <b>click</b> or press <b>E</b>. Walk up the rear steps and through the door. Walk up to a truck door and press <b>F</b> to get in (and <b>F</b> to get out). Hold the left mouse button and drag to look around without capturing the mouse. The <b>Orbit</b> button goes back to the outside view.</p>
      <p class="desk"><b>X</b> takes the whole rig apart, and <b>X</b> again (or <b>Esc</b>) puts it back.</p>
      <p class="desk"><b>Seat (truck):</b> click to look around; aim and click controls.</p>
      <p class="tch"><b>Phone / tablet:</b> one finger orbits, pinch zooms, two fingers pan; <b>tap</b> anything to use it. In <b>🚶 Walk</b>: left thumb on the joystick to move (push past the ring to run), drag anywhere else to look, tap things to use them; <b>Crouch</b> gets you down low; <b>🚪 Get in</b> appears next to a truck door. <b>☰</b> (or the gear) opens Controls, <b>▤</b> Systems.</p>
      <p>Every control is also in the list behind the <b>gear</b> button in the top bar, grouped by area.</p>
      <p><a href="/about/" target="_blank" rel="noopener">About this simulator</a>: how it works, what went into it, and every correction.</p>
      <button class="closehelp">Got it</button>
    </div>`;
  document.body.appendChild(root);

  for (const part of [viewButtons, timeOfDay, walkButton, zoomLabel, explodePanel, soundButton, helpBox, controlList, systemsReadout, pointerLabels, toasts]) part(app, root);
  // panels hang below the top bar, however tall it gets (it wraps and grows with the browser's text size)
  { const bar = root.querySelector('.bar.top'), fit = () => root.style.setProperty('--bar', `${Math.ceil(bar.getBoundingClientRect().bottom)}px`); new ResizeObserver(fit).observe(bar); addEventListener('resize', fit); }
  app._onMode = (mode) => { for (const f of onMode) f(mode); };
  // a slider or button that was just used gives the keyboard back to walking
  root.addEventListener('change', (e) => { if (e.target.type === 'range') e.target.blur(); });
  root.addEventListener('click', (e) => { e.target.closest?.('button')?.blur(); });
  if (app.isTouch) buildTouch(app, root);
  buildDrivePanel(app, root);
  return root;
}

/** places to look from: a row of buttons, on phones a drop-down */
function viewButtons(app, root) {
  const views = root.querySelector('.views'), vsel = root.querySelector('.viewsel');
  for (const [k, v] of Object.entries(VIEWS)) {
    const b = document.createElement('button');
    b.textContent = v.label; b.onclick = () => { resumeAudio(); app.setView(k); };
    views.appendChild(b);
    const o = document.createElement('option'); o.value = k; o.textContent = v.label; vsel.appendChild(o);
  }
  // phones: the same views as a drop-down. It goes back to its title, so the same view can be picked again
  vsel.onchange = () => { const k = vsel.value; vsel.selectedIndex = 0; vsel.blur(); if (k) { resumeAudio(); app.setView(k); } };
  // one scrolling row whose buttons dissolve at whichever edge has more past it
  watchFades(views, 'x');
  dragScroll(views);
}

/** the hour of the day: a slider and what it says */
function timeOfDay(app, root) {
  const tod = root.querySelector('.tod input'), todl = root.querySelector('.todlbl');
  const fmt = (f) => { const h = Math.floor(f * 24) % 24, m = Math.floor((f * 24) % 1 * 60); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
  const showTime = () => { todl.textContent = fmt(app.timeOfDay); if (document.activeElement !== tod) tod.value = app.timeOfDay; };
  tod.oninput = () => app.setTimeOfDay(parseFloat(tod.value));
  app.onTimeOfDay(showTime); showTime();      // whoever sets it: the slider, a page that comes back to where you were (new-build.js), ?time=
  root.querySelector('.todbtn').onclick = () => root.querySelector('.tod').classList.toggle('show');   // small screens: slider drops down
}

/** on foot, or round the rig from outside */
function walkButton(app, root) {
  const walkBtn = root.querySelector('.walkbtn');
  walkBtn.onclick = () => { resumeAudio(); app.toggleWalk(); };
  const sync = () => { walkBtn.innerHTML = app.mode === 'walk' ? '🛰<span class="lbl"> Orbit</span>' : '🚶<span class="lbl"> Walk</span>'; };
  onMode.add(sync); sync();
}

/** how far the picture is zoomed: shows while the wheel turns, then fades */
function zoomLabel(app, root) {
  const label = root.querySelector('.zoomlbl'); let off = 0;
  app.onZoom = (k) => { label.textContent = `${k < 9.95 ? k.toFixed(1) : Math.round(k)}×`; label.classList.add('on'); clearTimeout(off); off = setTimeout(() => label.classList.remove('on'), 900); };
}

/** Explode: the button opens and closes, the slider holds it anywhere in between */
function explodePanel(app, root) {
  const X = app.explode, btn = root.querySelector('.boombtn'); if (!X) { btn.remove(); return; }
  const box = root.querySelector('.boom'), txt = box.querySelector('.btxt'), slider = box.querySelector('input'), back = box.querySelector('.bback'), n = (v) => v.toLocaleString('en-US');
  btn.onclick = () => { resumeAudio(); if (X.active) X.close(true); else X.toggle(); };
  back.onclick = () => { resumeAudio(); X.toggle(); };
  box.querySelector('.bx').onclick = () => X.close(true);
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && X.active) X.close(true);                   // Esc or the button up top leaves the mode; the slider never does (user)
    if (e.code === 'KeyX' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !X.busy && !typing(e)) btn.onclick();      // X does what the button does (user), except while typing in the search box
  });
  slider.oninput = () => X.set(parseFloat(slider.value));
  X.onChange = () => {
    const on = X.busy || (X.active && !X.fast);
    box.classList.toggle('hidden', !on); btn.classList.toggle('on', on); box.classList.toggle('busy', X.busy); document.body.classList.toggle('apart', on);
    txt.textContent = X.busy ? `Counting the shapes… ${Math.round((X.progress || 0) * 100)}%` : `${n(X.parts)} separate shapes, made of ${n(X.tris)} triangles`;
    if (document.activeElement !== slider) slider.value = X.k; back.textContent = X.to > 0 ? 'Put it back together' : 'Take it apart';
  };
}

/** sound on and off */
function soundButton(app, root) {
  const snd = root.querySelector('.snd');
  snd.onclick = () => { resumeAudio(); setAudioEnabled(!isAudioEnabled()); snd.textContent = isAudioEnabled() ? '🔊' : '🔇'; };
}

/** how to use it: by itself at the first visit, then behind the question mark */
function helpBox(app, root) {
  const helpbox = root.querySelector('.helpbox');
  root.querySelector('.help').onclick = () => helpbox.classList.toggle('hidden');
  root.querySelector('.closehelp').onclick = () => helpbox.classList.add('hidden');
  if (!recall('helpSeen')) { helpbox.classList.remove('hidden'); remember('helpSeen', 1); }
}

/** every control of the rig, by area, with a search box: starts hidden on every device, the gear in the top bar shows and hides it */
function controlList(app, root) {
  const plist = root.querySelector('.plist'), search = root.querySelector('.search');
  watchFades(plist);
  const openGroups = new Set([].concat(recall('openGroups', ['Kitchen'])));
  const cpanel = root.querySelector('.controls'), cbtn = root.querySelector('.ctlbtn'), folded = () => cpanel.classList.contains('min');
  new MutationObserver(() => { const on = !folded(); cbtn.classList.toggle('on', on); cbtn.setAttribute('aria-expanded', String(on)); if (on) schedule(); }).observe(cpanel, { attributes: true, attributeFilter: ['class'] });
  cbtn.onclick = () => cpanel.classList.toggle('min'); root.querySelector('.collapse').onclick = () => cpanel.classList.add('min');
  let pending = false;
  const render = () => {
    pending = false; if (folded()) return;               // nothing to build while the list is hidden
    const q = search.value.trim().toLowerCase();
    const groups = new Map();
    for (const e of allInteractables()) {
      if (q && !(`${e.label} ${e.group} ${e.id}`.toLowerCase().includes(q))) continue;
      if (!groups.has(e.group)) groups.set(e.group, []);
      groups.get(e.group).push(e);
    }
    const names = [...groups.keys()].sort((a, b) => (GROUP_ORDER.indexOf(a) + 1 || 99) - (GROUP_ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b));
    const html = [];
    for (const g of names) {
      const open = q || openGroups.has(g);
      html.push(`<div class="grp ${open ? 'open' : ''}" data-g="${g}"><div class="gh">${g} <span>${groups.get(g).length}</span></div><div class="gb">`);
      if (open) for (const e of groups.get(g)) {
        const st = safe(e.state), en = safe(e.enabled);
        html.push(`<div class="row"><span class="lbl">${e.label}</span><span class="st">${st}</span>` +
          `<button data-id="${e.id}" class="${en === true ? '' : 'dis'}" title="${en === true ? '' : String(en)}">${safe(e.verb) || 'Use'}</button>` +
          (e.extra || []).map((x, i) => `<button data-id="${e.id}" data-x="${i}" class="x">${x.label}</button>`).join('') + `</div>`);
      }
      html.push('</div></div>');
    }
    const out = html.join('');
    if (out !== lastHTML) { lastHTML = out; plist.innerHTML = out; } // never churn the DOM needlessly
  };
  let lastHTML = '', lastRender = 0;
  // Throttled: modules may signal changes every frame (blinkers, rpm); rebuilding the
  // list that often would swallow clicks, so render at most ~4×/s.
  const schedule = () => {
    if (pending) return;
    pending = true;
    const wait = Math.max(0, 250 - (performance.now() - lastRender));
    setTimeout(() => { lastRender = performance.now(); render(); }, wait); // independent of 3D frame rate
  };
  // pointerdown (not click) so a re-render between press and release can't eat the action
  plist.onpointerdown = (ev) => {
    if (ev.button !== 0) return;
    const gh = ev.target.closest('.gh');
    if (gh) { const g = gh.parentElement.dataset.g; openGroups.has(g) ? openGroups.delete(g) : openGroups.add(g); remember('openGroups', [...openGroups]); schedule(); return; }
    const b = ev.target.closest('button[data-id]');
    if (b) { resumeAudio(); activate(b.dataset.id, b.dataset.x != null ? +b.dataset.x : -1); schedule(); }
  };
  search.oninput = schedule;
  onInteractablesChanged(schedule);
  setInterval(schedule, 700); // states that change over time (temps, levels)
  schedule();
}

/** tanks, battery, propane, temperatures. The bars button in the top bar shows and hides it; it starts hidden (user), and what you choose is remembered on this device */
function systemsReadout(app, root) {
  const panel = root.querySelector('.systems'), btn = root.querySelector('.sysbtn'), KEY = 'hud.systems.shown';
  const show = (on) => { panel.classList.toggle('off', !on); btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on)); if (on) write(); }, choose = (on) => { show(on); remember(KEY, on ? 1 : 0); };
  btn.onclick = () => choose(panel.classList.contains('off')); root.querySelector('.syshide').onclick = () => choose(false);
  const grid = root.querySelector('.sysgrid');
  const bar = (name, frac, txt, cls = '') => `<div class="sb ${cls}"><span>${name}</span><i style="--f:${Math.round(frac * 100)}%"></i><em>${txt}</em></div>`;
  const write = () => {
    grid.innerHTML =
      bar('Fresh', level('fresh'), `${sys.fresh.toFixed(1)} gal`) +
      bar('Grey', level('grey'), `${sys.grey.toFixed(1)} gal`, 'warn') +
      bar('Black', level('black'), `${sys.black.toFixed(1)} gal`, 'warn') +
      bar('Battery', sys.battery.soc, `${Math.round(sys.battery.soc * 100)}% ${sys.battery.volts.toFixed(1)}V ${sys.battery.amps >= 0 ? '+' : ''}${sys.battery.amps.toFixed(1)}A`) +
      bar('Propane', (sys.propane.a + sys.propane.b) / 2, `A ${Math.round(sys.propane.a * 100)}% · B ${Math.round(sys.propane.b * 100)}%`) +
      `<div class="kv"><span>Water heater</span><em>${Math.round(sys.waterHeater.tempF)}°F ${sys.waterHeater.burning ? '🔥' : ''}</em></div>` +
      `<div class="kv"><span>Cabin</span><em>${Math.round(sys.cabinF)}°F ${sys.acRunning ? '❄︎' : ''}${sys.furnaceRunning ? '♨︎' : ''}</em></div>` +
      `<div class="kv"><span>Pump</span><em>${sys.pumpOn ? (sys.pumpRunning ? 'running' : 'on') : 'off'}</em></div>`;
  };
  onSystems(() => { if (!panel.classList.contains('off')) write(); });      // four times a second, but not for nobody
  show(recall(KEY) === 1);
}

/** what the mouse points at and what a click would do; the cross in the middle while the mouse is caught */
function pointerLabels(app, root) {
  const tip = root.querySelector('.tip'), cross = root.querySelector('.cross');
  app._onHover = (e) => {
    if (!e) { tip.classList.add('hidden'); return; }
    const en = safe(e.enabled);
    tip.innerHTML = `<b>${e.label}</b>${safe(e.state) ? ` <span>${safe(e.state)}</span>` : ''}<div>${en === true ? `Click${app.locked ? ' / E' : ''}: ${safe(e.verb)}` : `⚠ ${en}`}</div>`;
    tip.classList.remove('hidden');
  };
  app._onHoverMove = (e, mouse) => {
    if (mouse) { tip.style.left = mouse[2] + 18 + 'px'; tip.style.top = mouse[3] + 14 + 'px'; tip.classList.remove('center'); }
    else tip.classList.add('center');
  };
  app._onLock = (locked) => cross.classList.toggle('hidden', !locked);
  onMode.add((mode) => cross.classList.toggle('hidden', !(app.locked && mode !== 'orbit')));
}

/** short messages (interact.js, flash) */
function toasts(app, root) {
  const toasts = root.querySelector('.toasts');
  setFlashHandler((msg, seconds = 2.6) => {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    toasts.appendChild(t);
    setTimeout(() => t.classList.add('out'), seconds * 1000);
    setTimeout(() => t.remove(), seconds * 1000 + 600);
  });
}

/** what a control says about itself; one that fails says nothing */
function safe(f) { try { return typeof f === 'function' ? f() : f; } catch { return ''; } }
