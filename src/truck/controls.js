// Truck controls + engine model. Registers every interactable (HUD groups
// 'Truck' and 'Truck Lights'), drives actuators, runs the 6.7L engine state
// machine (off → acc → cranking → running → stopping) and feeds the diesel
// synth. Publishes app.devices.truck.
import * as THREE from 'three';
import { Actuator, ease } from '../core/anim.js';
import { registerInteractable, flash } from '../core/interact.js';
import { createLight, lampDaylight } from '../core/lights.js';
import { playSfx, resumeAudio } from '../core/audio.js';
import { DieselSound } from '../audio/diesel.js';
import { D } from './dims.js';
import { TRAVEL } from './tow-mirror.js';
import { buildCabinKeys, caps } from './cabin-keys.js';
import { setLamp, lampMat } from './dash-kit.js';

const _eye = new THREE.Vector3();

export function buildControls(app, root, parts) {
  const { cab, front, bed, chassis, interior, lighting, engineBay } = parts;
  const G = 'Truck', GL = 'Truck Lights';
  const act = {};

  // ------------------------------------------------------- running boards
  const boardAct = {};
  for (const side of ['left', 'right']) {
    const b = chassis.boards[side];
    boardAct[side] = new Actuator({ duration: 0.9, ease: ease.inOut, apply: (t) => b.pose(t) });
  }
  // Ford power running boards: ONE shared state for both sides. Auto: both deploy
  // when ANY of the four doors opens and retract together ~3 s after the last closes.
  let boardMode = 'auto'; // auto | out | in
  let boardsWant = 0, retractIn = 0;
  const boardsValue = () => Math.max(boardAct.left.value, boardAct.right.value);
  const setMode = (m) => { boardMode = m; syncBoards(); };
  registerInteractable([chassis.boards.left.board, chassis.boards.right.board], {
    id: 'truck.boards', label: 'Power running boards', group: G,
    action: () => setMode(boardMode === 'out' ? 'auto' : 'out'),
    state: () => `${boardMode === 'auto' ? 'Auto' : boardMode === 'out' ? 'Deployed' : 'Stowed'} (${boardsValue() > 0.5 ? 'out' : 'in'})`,
    verb: () => (boardMode === 'out' ? 'Set to auto' : 'Deploy'),
    extra: [{ label: 'Auto', action: () => setMode('auto') }, { label: 'Out', action: () => setMode('out') }, { label: 'In', action: () => setMode('in') }],
  });

  // ---------------------------------------------------------------- doors
  const doorNames = { fl: 'Driver door', fr: 'Passenger door', rl: 'Rear left door', rr: 'Rear right door' };
  for (const [k, d] of Object.entries(cab.doors)) {
    const max = d.front ? 1.15 : 1.22;
    act['door.' + k] = new Actuator({
      duration: 1.1, ease: ease.out,
      apply: (t) => { d.hinge.rotation.y = d.side * max * t; },
      onStart: (tgt) => playSfx(tgt > 0.5 ? 'latch' : 'whoosh', d.handle, { zone: 'any' }),
      onArrive: (tgt) => { if (tgt < 0.5) playSfx('thunk', d.handle, { zone: 'any', volume: 1.2 }); syncBoards(); },
    });
    registerInteractable(d.door, {
      id: 'truck.door.' + k, label: doorNames[k], group: G,
      action: () => { act['door.' + k].toggle(); syncBoards(); },
      state: () => (act['door.' + k].isOpen ? 'Open' : 'Closed'),
      verb: () => (act['door.' + k].isOpen ? 'Close' : 'Open'),
      enabled: () => !app.devices.cab?.locked || act['door.' + k].isOpen || inCab() || 'Locked. The keys are on the front doors\' panels, inside.',
    });
  }
  const inCab = () => { const c = app.truck.worldToLocal(_eye.copy(app.camera.position)); return Math.abs(c.z) < 0.95 && c.x > D.cabBackX && c.x < D.windshield.bx && c.y > 0.9; };
  const doorOpen = (k) => act['door.' + k].isOpen || act['door.' + k].value > 0.02;
  const anyDoorOpen = () => Object.keys(cab.doors).some(doorOpen);
  // the light that falls in through open doors (gi.js), in five steps while they swing
  app.cabDoorways = () => Object.entries(cab.doors).map(([k, d]) => [d.front ? 2.62 : 1.66, d.front ? 3.62 : 2.52, 0.86, 1.48, d.side, Math.round(5 * Math.min(1, act['door.' + k].value * 1.6)) / 5]).filter((q) => q[5] > 0);
  function syncBoards() {
    let want = boardMode === 'out' ? 1 : boardMode === 'in' ? 0 : anyDoorOpen() ? 1 : boardsWant;
    if (boardMode === 'auto' && !anyDoorOpen() && boardsWant === 1 && retractIn <= 0) retractIn = 3;   // retract after a pause
    if (boardMode !== 'auto' || anyDoorOpen()) retractIn = 0;
    boardsWant = want;
    for (const side of ['left', 'right']) boardAct[side].set(want);
  }

  // ------------------------------------------------------- power windows
  let windowLock = false;
  const winNames = { fl: 'Driver window', fr: 'Passenger window', rl: 'Rear left window', rr: 'Rear right window' };
  for (const [k, d] of Object.entries(cab.doors)) {
    const travel = d.H - 0.05;
    act['win.' + k] = new Actuator({ duration: 3.2, ease: ease.linear, apply: (t) => { d.glass.position.y = -t * travel; } });
    // the driver's door carries a switch for every window; the one in the passenger's own door goes dead with the window lock
    const own = d.windowSwitch, theirs = cab.doors.fl.windowSwitches?.[k], work = (o) => () => { if (!ignitionOn()) { flash('Windows need the ignition on (push START once without the brake).'); return; } playSfx('switch', o, { zone: 'cab' }); act['win.' + k].toggle(); }, shown = { group: G, state: () => (act['win.' + k].value < 0.02 ? 'Up' : act['win.' + k].value > 0.98 ? 'Down' : `${Math.round(act['win.' + k].value * 100)}% down`), verb: () => (act['win.' + k].isOpen ? 'Raise' : 'Lower') };
    registerInteractable(theirs || own, { ...shown, id: 'truck.window.' + k, label: winNames[k], action: work(theirs || own) });
    if (theirs) registerInteractable(own, { ...shown, id: 'truck.doorSwitch.' + k, label: `${winNames[k]}: switch in its own door`, enabled: () => !windowLock || 'Locked with the key beside the mirror control in the driver\'s door.', action: work(own) });
  }

  // ---------------------------------------------------------- tow mirrors (extended from the start: user)
  for (const k of ['fl', 'fr']) {
    const m = cab.mirrors[k];
    const tele = new Actuator({ duration: 2.2, ease: ease.inOut, value: 1, apply: (t) => { m.tele.position.z = t * TRAVEL; } });
    const fold = new Actuator({ duration: 2.4, ease: ease.inOut, apply: (t) => { m.fold.rotation.y = -m.rest - t * (1.25 - m.rest); } });
    act['mirror.tele.' + k] = tele; act['mirror.fold.' + k] = fold;
    registerInteractable(m.fold, {
      id: 'truck.mirror.' + k, label: (k === 'fl' ? 'Driver' : 'Passenger') + ' tow mirror', group: G,
      action: () => { playSfx('switch', m.head, { zone: 'any' }); tele.toggle(); },
      state: () => `${fold.isOpen ? 'Folded' : 'Open'} · ${tele.isOpen ? 'Extended' : 'In'}`,
      verb: () => (tele.isOpen ? 'Retract' : 'Telescope out'),
      extra: [{ label: 'Fold', action: () => fold.toggle() }],
    });
  }

  // the driver's mirror control (manual, p. 124 and 125): fold, telescope, choose a mirror and turn its glass with the four arrows
  {
    const fl = cab.doors.fl, keys = fl.mirrorKeys, both = (what) => ['fl', 'fr'].map((k) => act[`mirror.${what}.${k}`]), press = (o) => playSfx('switch', o, { zone: 'cab' }), all = (what) => both(what).every((a) => a.isOpen), move = (what) => { const to = all(what) ? 0 : 1; both(what).forEach((a) => a.set(to)); };
    registerInteractable(keys.fold, { id: 'truck.mirrorFold', label: 'Power-fold mirrors', group: G, action: () => { press(keys.fold); move('fold'); }, state: () => (all('fold') ? 'Folded' : 'Open'), verb: () => (all('fold') ? 'Unfold' : 'Fold') });
    registerInteractable(fl.mirrorSlideButton, { id: 'truck.mirrorTelescope', label: 'Power-telescope mirrors', group: G, action: () => { press(fl.mirrorSlideButton); move('tele'); }, state: () => (all('tele') ? 'Extended' : 'In'), verb: () => (all('tele') ? 'Retract' : 'Extend') });
    let chosen = null; const STEP = 0.022, MOST = 0.13, aim = { L: [0, 0], R: [0, 0] }, glass = { L: cab.mirrors.fl.head, R: cab.mirrors.fr.head }, rest = {};
    for (const [k, who] of [['L', 'Left'], ['R', 'Right']]) { const g = glass[k] = glass[k].getObjectByName('towMirrorGlass'); g.rotation.order = 'YXZ'; rest[k] = [g.rotation.y, g.rotation.z]; registerInteractable(keys[k], { id: 'truck.mirrorSelect.' + who.toLowerCase(), label: `${who} mirror: adjust`, group: G, action: () => { press(keys[k]); chosen = chosen === k ? null : k; setLamp('mirrorL', chosen === 'L'); setLamp('mirrorR', chosen === 'R'); }, state: () => (chosen === k ? 'Chosen: use the arrows' : 'Off'), verb: () => (chosen === k ? 'Done' : 'Choose') }); }
    const turn = (yaw, up) => { const a = aim[chosen], side = chosen === 'R' ? 1 : -1, g = glass[chosen]; a[0] = Math.min(MOST, Math.max(-MOST, a[0] + yaw * STEP)); a[1] = Math.min(MOST, Math.max(-MOST, a[1] + up * STEP)); g.rotation.y = rest[chosen][0] + side * a[0]; g.rotation.z = rest[chosen][1] - a[1]; };      // the left mirror is the right one mirrored: there the glass turns the other way round for the same arrow
    for (const [k, yaw, up] of [['left', -1, 0], ['right', 1, 0], ['up', 0, 1], ['down', 0, -1]]) registerInteractable(fl.mirrorDial[k], { id: 'truck.mirrorAim.' + k, label: `Mirror glass ${k}`, group: G, enabled: () => (chosen ? true : 'Choose the left or the right mirror first (the two keys behind the dial).'), action: () => { press(fl.mirrorDial[k]); turn(yaw, up); }, state: () => (chosen ? `${chosen === 'L' ? 'Left' : 'Right'} mirror` : 'No mirror chosen'), verb: () => 'Turn' });
    // the three memories (manual, p. 164) keep pedals and mirrors; the seat itself stands still in this model
    const kept = [null, null, null], recall = (i) => { const m = kept[i], cab = app.devices.cab; if (!m) { flash(`Memory ${i + 1} is empty: set mirrors and pedals, then Store.`); return; } cab.pedals = m.pedals; const was = chosen; for (const k of ['L', 'R']) { aim[k] = [...m.aim[k]]; chosen = k; turn(0, 0); } chosen = was; cab.say(`Position ${i + 1} recalled`); };
    fl.memoryKeys.forEach((key, i) => registerInteractable(key, { id: 'truck.memory.' + (i + 1), label: `Memory ${i + 1} (pedals, mirrors)`, group: G, action: () => { press(key); recall(i); }, state: () => (kept[i] ? 'Stored' : 'Empty'), verb: () => 'Recall', extra: [{ label: 'Store', action: () => { press(key); kept[i] = { pedals: app.devices.cab.pedals, aim: { L: [...aim.L], R: [...aim.R] } }; app.devices.cab.say(`Position ${i + 1} stored`); } }] }));
    registerInteractable(keys.lock, { id: 'truck.windowLock', label: 'Window lock (passengers\' switches)', group: G, action: () => { press(keys.lock); windowLock = !windowLock; setLamp('mirrorlock', windowLock); }, state: () => (windowLock ? 'Locked' : 'Off'), verb: () => (windowLock ? 'Unlock' : 'Lock') });
  }

  // ----------------------------------------------------------------- hood
  let underSeen = null;
  act.hood = new Actuator({ duration: 1.6, ease: ease.inOut, apply: (t) => { front.hoodPivot.rotation.z = t * 0.98; front.hoodUnder.pose(); if (t > 0.002) front.hoodUnder.show(underSeen = true); }, onArrive: (tg) => { if (tg < 0.5) playSfx('thunk', front.hood, { zone: 'any', volume: 1.4 }); } });
  for (const h of front.hoodUnder.held) h.act = act.hood;
  registerInteractable([front.hood, interior.hoodRelease].filter(Boolean), {      // the hood itself, or the pull in the driver's kick panel
    id: 'truck.hood', label: 'Hood (6.7L Power Stroke)', group: G,
    action: () => act.hood.toggle(), state: () => (act.hood.isOpen ? 'Open' : 'Closed'), verb: () => (act.hood.isOpen ? 'Close' : 'Open'),
  });
  // -------------------------------------------------------------- fuel door
  act.fuel = new Actuator({ duration: 0.5, ease: ease.out, apply: (t) => { bed.fuel.door.rotation.y = -t * 0.80; bed.fuel.recess.visible = t > 0.002; } });      // as far as the front turnbuckle beside it allows (at 1.3 it stood in its rod)
  registerInteractable(bed.fuel.panel, {
    id: 'truck.fuelDoor', label: 'Fuel door', group: G,
    action: () => { playSfx('click', bed.fuel.panel, { zone: 'any' }); act.fuel.toggle(); }, state: () => (act.fuel.isOpen ? 'Open' : 'Closed'), verb: () => (act.fuel.isOpen ? 'Close' : 'Open'),
  });
  // --------------------------------------------------- rear sliding window
  const slider = cab.rearPanes[1];
  act.slider = new Actuator({ duration: 2.0, ease: ease.inOut, apply: (t) => { slider.position.z = -0.36 * t; slider.position.x = -0.004 - 0.0045 * Math.min(1, t * 8); } });
  registerInteractable([slider, interior.sliderSwitch], { id: 'truck.rearSlider', label: 'Power rear slider', group: G, action: () => act.slider.toggle(), state: () => (act.slider.isOpen ? 'Open' : 'Closed'), verb: () => (act.slider.isOpen ? 'Close' : 'Open') });

  // --------------------------------------------------- console, visors, glovebox
  act.console = new Actuator({ duration: 0.8, ease: ease.out, apply: (t) => { interior.consoleLid.rotation.z = t * 1.7; }, onArrive: (tg) => { if (tg < 0.5) playSfx('thunk', interior.consoleLid, { zone: 'cab', volume: 0.6 }); } });
  registerInteractable(interior.consoleLid, { id: 'truck.console', label: 'Center console lid', group: G, action: () => act.console.toggle(), state: () => (act.console.isOpen ? 'Open' : 'Closed'), verb: () => (act.console.isOpen ? 'Close' : 'Open') });
  act.media = new Actuator({ duration: 0.7, ease: ease.inOut, apply: (t) => { interior.mediaDoor.position.set(...interior.mediaDoor.userData.travel.map((v) => v * t), 0); interior.monitor.tuck(t); }, onArrive: () => playSfx('click', interior.mediaDoor, { zone: 'cab', volume: 0.5 }) });      // it stands open at first, as in the photos: 1 is shut
  registerInteractable(interior.mediaDoor, { id: 'truck.mediaBin', label: 'Media bin (charging pad)', group: G, action: () => act.media.toggle(), state: () => (act.media.isOpen ? 'Closed' : 'Open'), verb: () => (act.media.isOpen ? 'Push open' : 'Close') });
  // the covers of the two outlets; the 12 V one stands open for the camera monitor's plug (7874, 7875)
  interior.outlets.o12.rotation.x = -1.56; registerInteractable(caps(interior.outlets.o12), { id: 'truck.outlet.12V', label: '12 V outlet', group: 'Truck Dash', enabled: () => 'The backup camera monitor is plugged in here.', action: () => {}, state: () => 'In use', verb: () => 'Cover' });
  act.o110 = new Actuator({ duration: 0.4, ease: ease.out, apply: (t) => { interior.outlets.o110.rotation.x = -1.66 * t; }, onArrive: () => playSfx('click', interior.outlets.o110, { zone: 'cab', volume: 0.4 }) });
  registerInteractable(interior.outlets.o110, { id: 'truck.outlet.120V', label: '120 V outlet cover (400 W)', group: 'Truck Dash', action: () => act.o110.toggle(), state: () => (act.o110.isOpen ? 'Open' : 'Closed'), verb: () => (act.o110.isOpen ? 'Close' : 'Open') });
  act.glasses = new Actuator({ duration: 0.6, ease: ease.out, apply: (t) => { interior.glassesHolder.rotation.y = -0.62 * t; }, onArrive: (tg) => { if (tg < 0.5) playSfx('click', interior.glassesHolder, { zone: 'cab', volume: 0.5 }); } });
  registerInteractable(interior.glassesHolder, { id: 'truck.glassesHolder', label: 'Glasses holder', group: G, action: () => act.glasses.toggle(), state: () => (act.glasses.isOpen ? 'Open' : 'Closed'), verb: () => (act.glasses.isOpen ? 'Close' : 'Open') });
  // The mirror in each visor: nothing of it is drawn while the visor is up, its picture only while the visor is down and the lid open. Folding the visor up shuts the lid on the way. It swings a little past upright, so that the glass looks at the eyes of whoever sits there
  interior.visors.forEach((v, i) => {
    const k = i ? 'right' : 'left', who = i ? 'Passenger' : 'Driver', { g: mirror, lid, glass } = interior.vanities[i]; let down = 0, open = 0;
    const pose = () => { const q = Math.min(1, Math.max(0, (down - 0.25) / 0.6)); mirror.visible = down > 0.002; lid.rotation.z = -1.90 * open * q; glass.visible = open * q > 0.002; };
    const flap = new Actuator({ duration: 0.35, ease: ease.out, apply: (t) => { open = t; pose(); } });
    const a = new Actuator({ duration: 0.6, ease: ease.out, apply: (t) => { v.rotation.z = t * 1.93; down = t; pose(); }, onStart: (tg) => { if (tg < 0.5) flap.set(0); } });
    registerInteractable(v, { id: 'truck.visor.' + k, label: who + ' sun visor', group: G, action: () => a.toggle(), state: () => (a.isOpen ? 'Down' : 'Up'), verb: () => (a.isOpen ? 'Flip up' : 'Flip down') });
    registerInteractable([lid, glass], { id: 'truck.visorMirror.' + k, label: who + ' visor mirror', group: G, enabled: () => (a.isOpen ? true : 'Flip the sun visor down first.'), action: () => { playSfx('click', lid, { zone: 'cab', volume: 0.5 }); flap.toggle(); }, state: () => (flap.isOpen ? 'Open' : 'Closed'), verb: () => (flap.isOpen ? 'Close lid' : 'Open lid') });
  });
  if (interior.glovebox) {
    act.glove = new Actuator({ duration: 0.7, ease: ease.outBack, apply: (t) => { interior.glovebox.rotation.z = t * 1.0; } });
    registerInteractable(interior.glovebox, { id: 'truck.glovebox', label: 'Glovebox', group: G, action: () => act.glove.toggle(), state: () => (act.glove.isOpen ? 'Open' : 'Closed'), verb: () => (act.glove.isOpen ? 'Close' : 'Open') });
  }

  if (interior.upperGlovebox) {                                  // upper box: brushed door over the shelf, released by the button under the vent (7874, 7875)
    act.upperGlove = new Actuator({ duration: 0.8, ease: ease.inOut, apply: (t) => { interior.upperGlovebox.rotation.x = -t * 1.18; }, onArrive: (tg) => { if (tg < 0.5) playSfx('latch', interior.upperGlovebox, { zone: 'cab', volume: 0.6 }); } });
    registerInteractable([interior.upperGlovebox, ...caps(interior.controls.upperBoxBtn)], { id: 'truck.upperGlovebox', label: 'Upper glovebox', group: G, action: () => { playSfx('click', interior.controls.upperBoxBtn, { zone: 'cab', volume: 0.6 }); act.upperGlove.toggle(); }, state: () => (act.upperGlove.isOpen ? 'Open' : 'Closed'), verb: () => (act.upperGlove.isOpen ? 'Close' : 'Open') });
  }

  // ---------------------------------------------------------------- engine
  const diesel = new DieselSound({ bay: engineBayAnchor(root), exhaust: chassis.tailpipe });
  const E = {
    state: 'off', rpm: 0, throttle: 0, thrTarget: 0, boost: 0, load: 0, gear: 'P', t: 0, catchT: 0,
    brakeEB: 0, lastThr: 0, accSince: -99, currentGear: 1, ebEnabled: true,
  };
  const ignitionOn = () => E.state !== 'off';
  const running = () => E.state === 'running';
  // displays wake like the real truck: ignition/accessory on, or the cab occupied / driver's door opened
  const displaysOn = () => ignitionOn() || app.mode === 'seat' || doorOpen('fl') || doorOpen('fr');
  function start() {
    resumeAudio();
    if (E.state === 'running' || E.state === 'cranking') return stop();
    if (E.gear !== 'P' && E.gear !== 'N') { flash('Shift to P or N to start the engine.'); return; }
    E.state = 'cranking'; E.t = 0;
    playSfx('chime', interior.dashAnchor, { zone: 'cab', volume: 0.6 });
    diesel.ensure();
  }
  function stop() {
    if (E.state === 'off' || E.state === 'acc') { E.state = 'off'; return; }
    E.state = 'stopping'; E.t = 0; E.thrTarget = 0;
  }
  function setGear(g) {
    if (E.gear === g) return; if (!ignitionOn() && g !== 'P' && g !== 'N') { flash('Turn the ignition on first (ENGINE START/STOP).'); return; }      // P and N always go in: an engine that died in D could neither be started nor shifted (owner, 2026-12-31)
    const no = app.drive?.mayShift(g) ?? true; if (no !== true) { flash(no); return; }
    E.gear = g; playSfx('click', interior.controls.shifter, { zone: 'cab', volume: 0.8 });
  }
  app.devices.truck = {
    start, stop,
    isRunning: running, displaysOn,
    ignitionOn,
    rpm: () => E.rpm,
    gear: () => E.gear,
    currentGear: () => (app.drive?.on ? app.drive.power.gear : E.currentGear),
    throttle: () => E.throttle,
    speed: () => (app.drive?.on ? Math.abs(app.drive.mph) : 0),
    boost: () => E.boost * 33,
    engineBrake: () => E.brakeEB * 100,
    setThrottle: (v) => { E.thrTarget = Math.max(0, Math.min(1, v)); },
    setGear,
  };

  registerInteractable(interior.controls.start, {
    id: 'truck.start', label: 'ENGINE START/STOP', group: G,
    action: start,
    state: () => ({ off: 'Off', acc: 'Ignition on', cranking: 'Cranking…', running: `Running ${Math.round(E.rpm)} rpm`, stopping: 'Shutting down' }[E.state]),
    verb: () => (running() ? 'Stop engine' : 'Start engine'),
    extra: [
      { label: 'Rev', action: () => rev() },
      { label: 'Ign only', action: () => { if (E.state === 'off') E.state = 'acc'; else if (E.state === 'acc') E.state = 'off'; } },
    ],
  });
  function rev(amount = 0.85, hold = 0.55) {
    if (!running()) { flash('Start the engine first.'); return; }
    E.thrTarget = amount; clearTimeout(E._revT);
    E._revT = setTimeout(() => { E.thrTarget = 0; }, hold * 1000);
  }
  registerInteractable(interior.controls.shifter, {
    id: 'truck.shifter', label: 'Column shifter', group: G,
    action: () => { const order = ['P', 'R', 'N', 'D']; setGear(order[(order.indexOf(E.gear) + 1) % 4]); },
    state: () => E.gear, verb: () => 'Shift',
    extra: ['P', 'R', 'N', 'D'].map((g) => ({ label: g, action: () => setGear(g) })),
  });
  registerInteractable(caps(interior.controls.exhaustBrake), {
    id: 'truck.exhaustBrake', label: 'Exhaust brake', group: G,
    action: () => { E.ebEnabled = !E.ebEnabled; playSfx('switch', interior.controls.exhaustBrake, { zone: 'cab' }); },
    state: () => (E.ebEnabled ? 'On' : 'Off'), verb: () => (E.ebEnabled ? 'Turn off' : 'Turn on'),
  });
  // hold R in the driver seat to rev
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyR' && !e.repeat && app.mode === 'seat' && running()) E.thrTarget = 0.9; });
  window.addEventListener('keyup', (e) => { if (e.code === 'KeyR') E.thrTarget = 0; });

  // ---------------------------------------------------------------- lights
  const hlLabel = { off: 'Off', parking: 'Parking', on: 'Headlights', auto: 'Auto' };
  registerInteractable(interior.controls.headlightKnob, {
    id: 'truck.headlights', label: 'Headlight switch', group: GL,
    action: () => { lighting.cycleHeadlights(); playSfx('switch', interior.controls.headlightKnob, { zone: 'cab' }); },
    state: () => hlLabel[lighting.st.headlights] + (lighting.st.headlights === 'auto' ? (lighting.lit() ? ' · lit' : ignitionOn() ? ' · off by day' : ' · off, ignition off') : ''), verb: () => 'Turn',
    extra: ['off', 'parking', 'on', 'auto'].map((m) => ({ label: hlLabel[m], action: () => lighting.setHeadlights(m) })),
  });
  registerInteractable(interior.controls.turnStalk, {
    id: 'truck.turnStalk', label: 'Turn signal / high-beam stalk', group: GL,
    action: () => { lighting.setTurn(lighting.st.turn === 'left' ? 'right' : lighting.st.turn === 'right' ? null : 'left'); },
    state: () => `${lighting.st.turn ? lighting.st.turn + ' signal' : 'Off'}${lighting.st.high ? ' · HIGH' : ''}`, verb: () => 'Signal',
    extra: [{ label: 'Left', action: () => lighting.setTurn('left') }, { label: 'Right', action: () => lighting.setTurn('right') }, { label: 'High beams', action: () => lighting.toggleHigh() }],
  });
  registerInteractable(caps(interior.controls.hazard), {
    id: 'truck.hazard', label: 'Hazard flashers', group: GL,
    action: () => lighting.toggleHazard(), state: () => (lighting.st.hazard ? 'Flashing' : 'Off'), verb: () => (lighting.st.hazard ? 'Turn off' : 'Turn on'),
  });
  registerInteractable(caps(interior.controls.fogBtn), {
    id: 'truck.fog', label: 'Fog lamps', group: GL,
    action: () => { if (!['on', 'auto'].includes(lighting.st.headlights)) flash('Fog lamps work with the headlights on.'); lighting.toggleFog(); }, state: () => (lighting.st.fog ? 'On' : 'Off'), verb: () => 'Toggle',
  });
  registerInteractable(caps(interior.controls.cargoBtn), {
    id: 'truck.cargoLamp', label: 'Cargo lamp', group: GL,
    action: () => { lighting.toggleCargo(); playSfx('switch', interior.controls.cargoBtn, { zone: 'cab' }); },
    state: () => (lighting.st.cargo ? 'On' : 'Off'), verb: () => (lighting.st.cargo ? 'Turn off' : 'Turn on'),
  });
  for (const [k, who, key] of [['L', 'Left', interior.keys.spotLeft], ['R', 'Right', interior.keys.spotRight]]) registerInteractable(caps(key), { id: 'truck.spotLamp.' + (k === 'L' ? 'left' : 'right'), label: `${who} mirror spot lamp`, group: GL, action: () => { lighting.toggleSpot(k); playSfx('switch', key, { zone: 'cab' }); }, state: () => (lighting.st.spot[k] ? 'On' : 'Off'), verb: () => (lighting.st.spot[k] ? 'Turn off' : 'Turn on') });
  registerInteractable(caps(interior.keys.tailgate), { id: 'truck.tailgate', label: 'Tailgate (press twice)', group: G, enabled: () => 'The tailgate is off: the camper stands in the bed.', action: () => {}, state: () => 'Taken off', verb: () => 'Open' });
  const dome = createLight({ id: 'truck.dome', label: 'Rear lamp (over the bench)', group: GL, parent: root, kind: 'point', position: [1.95, D.roofRailY - 0.06, 0], intensity: 1.6, distance: 3, color: 0xfff1dc, lenses: interior.lamps.dome, clickTargets: [...interior.lamps.dome, interior.overhead.rear], lensGlow: 4 });
  // each map lamp is worked by itself, by its key or by pressing the lens; one real lamp between the two gives the light of either or both
  const map = createLight({ id: 'truck.mapLights', parent: root, kind: 'point', position: [3.215, 1.800, -0.012], intensity: 1.2, distance: 2.2, color: 0xfff1dc, register: false }), over = interior.overhead;
  const spots = [['left', 'Driver map lamp', interior.lamps.mapL, over.mapLeft], ['right', 'Passenger map lamp', interior.lamps.mapR, over.mapRight]].map(([k, label, lens, key]) => {
    const fx = createLight({ id: 'truck.mapLamp.' + k, kind: 'none', color: 0xfff1dc, lenses: [lens], lensGlow: 5, register: false });
    registerInteractable([lens, key], { id: 'truck.mapLamp.' + k, label, group: GL, action: () => { click(key); light(fx, !fx.on); }, state: () => (fx.on ? 'On' : 'Off'), verb: () => (fx.on ? 'Turn off' : 'Turn on') }); return fx;
  });
  function light(fx, on) { fx.set(on); const n = spots.filter((q) => q.on).length; if (n) map.dim = n / 2; map.set(n > 0); }
  const click = (key) => playSfx('switch', key, { zone: 'cab', volume: 0.5 }), all = () => dome.on && spots.every((q) => q.on);
  registerInteractable(over.allLamps, { id: 'truck.allLamps', label: 'All interior lamps', group: GL, action: () => { click(over.allLamps); const on = !all(); domeAuto = false; dome.set(on); spots.forEach((q) => light(q, on)); }, state: () => (all() ? 'On' : 'Off'), verb: () => (all() ? 'Turn off' : 'Turn on') });
  // Ice-blue lamps under the dash, one over each footwell: at night they light the liners (0119). Painted, not real lamps (footwell.js). The manual (p. 119) switches them in SYNC's settings
  let ambient = true, footDim = -1;
  registerInteractable([], { id: 'truck.ambient', label: 'Ambient lighting (footwells)', group: GL, action: () => { ambient = !ambient; }, state: () => (ambient ? 'On' : 'Off'), verb: () => (ambient ? 'Turn off' : 'Turn on') });
  // courtesy: dome on when any door opens, unless the driver has switched that off
  let domeAuto = false, follow = true;
  registerInteractable(over.doorLamp, { id: 'truck.doorLamp', label: 'Lamps follow the doors', group: GL, action: () => { click(over.doorLamp); follow = !follow; }, state: () => (follow ? 'On' : 'Off'), verb: () => (follow ? 'Turn off' : 'Turn on') });
  registerInteractable(interior.syncScreen, { id: 'truck.sync', label: 'SYNC screen (tap to change page)', group: G, action: () => { if (!ignitionOn()) { flash('Screen is off — ignition is off.'); return; } interior.screens.nextPage(); playSfx('beep', interior.syncScreen, { zone: 'cab', volume: 0.4 }); }, state: () => (ignitionOn() ? 'On' : 'Off'), verb: () => 'Next page' });

  const keys = buildCabinKeys(app, { interior, cab, engine: { ignition: ignitionOn, running, gear: () => E.gear } });

  // ----------------------------------------------------------------- loop
  function update(dt) {
    E.t += dt;
    // throttle smoothing (pedal)
    E.throttle += (E.thrTarget - E.throttle) * (1 - Math.exp(-dt * (E.thrTarget > E.throttle ? 7 : 5)));
    // exhaust brake / pfft on big throttle lift
    if (E.lastThr > 0.45 && E.thrTarget < 0.05 && E.rpm > 1500 && running()) { diesel.pfft(Math.min(1, E.rpm / 3000)); E.brakeEB = E.ebEnabled ? 1 : 0; }
    E.lastThr = E.thrTarget;
    if (E.rpm < 1000 || E.throttle > 0.1) E.brakeEB *= Math.exp(-dt * 6);

    switch (E.state) {
      case 'off': case 'acc': E.rpm *= Math.exp(-dt * 6); break;
      case 'cranking':
        E.rpm = 190 + 25 * Math.sin(E.t * 9) + 30 * Math.min(1, E.t * 3);
        if (E.t > 1.25) { E.state = 'running'; E.catchT = 0; E.rpm = 520; }
        break;
      case 'running': {
        E.catchT += dt; if (app.drive?.live && app.drive.power.running) { const P = app.drive.power; E.rpm = P.w * 30 / Math.PI; E.boost = P.boost; E.load += (Math.min(1, P.fuel) - E.load) * (1 - Math.exp(-dt * 9)); E.brakeEB = P.exhaust; break; }      // the physics turns the engine (drive/powertrain.js)
        const inGear = E.gear === 'D' || E.gear === 'R';
        const idle = 690 + Math.sin(E.t * 2.1) * 6 + Math.sin(E.t * 0.7) * 4;
        const flare = E.catchT < 2.0 ? 480 * Math.exp(-E.catchT * 2.2) * Math.min(1, E.catchT * 6) : 0;
        const max = inGear ? 1850 : 3200; // stall speed against the brakes in gear
        const target = idle + flare + E.throttle * (max - 690);
        const up = target > E.rpm;
        E.rpm += (target - E.rpm) * (1 - Math.exp(-dt * (up ? 3.2 : 2.0 + E.brakeEB * 2)));
        break;
      }
      case 'stopping':
        E.rpm *= Math.exp(-dt * 2.6);
        if (E.rpm < 40) { E.rpm = 0; E.state = 'off'; }
        break;
    }
    if (!(running() && app.drive?.live && app.drive.power.running)) {
    const boostTarget = running() ? Math.pow(E.throttle, 0.8) * Math.min(1, Math.max(0, (E.rpm - 850) / 1900)) : 0;
    E.boost += (boostTarget - E.boost) * (1 - Math.exp(-dt * (boostTarget > E.boost ? 1.1 : 1.8)));
    E.load += ((running() ? E.throttle : 0) - E.load) * (1 - Math.exp(-dt * 6));
    }
    diesel.set({ rpm: E.rpm, load: E.load, boost: E.boost, crank: E.state === 'cranking' ? 1 : 0, running: running() ? 1 : 0, brake: E.brakeEB });

    // visuals: radiator fan, gas pedal, start-button backlight, engine shake
    if (engineBay?.fan) engineBay.fan.rotation.x += (E.rpm / 60) * Math.PI * 2 * dt * 0.7;
    if (interior.gasPedal) interior.gasPedal.rotation.z = -0.52 - E.throttle * 0.20;
    if (interior.startCapMat) interior.startCapMat.emissiveIntensity = (ignitionOn() ? 1 : 0.12) * interior.screens.dim * (app.isNight ? 1 : 0.6);
    if (interior.labelMat) interior.labelMat.emissiveIntensity = ignitionOn() ? interior.screens.dim * (app.isNight ? 0.9 : 0.4) : 0;
    if (lampMat()) lampMat().emissiveIntensity = ignitionOn() ? interior.screens.dim * (app.isNight ? 1.1 : 0.8) : 0;      // the keys' lamps: a little brighter than the legends beside them (0119)
    setLamp('exh', ignitionOn() && E.ebEnabled); for (const m of ['off', 'parking', 'auto', 'on']) setLamp('head' + m, ignitionOn() && lighting.st.headlights === m); keys.update(dt);
    const shake = running() ? (0.0004 + E.throttle * 0.0007) * Math.sin(E.t * (E.rpm / 60) * 2 * Math.PI) : 0;
    front.hoodPivot.position.y = front.hoodRestY + shake; { const seen = front.hoodPivot.rotation.z > 0.002 || !!app.explode?.active; if (seen !== underSeen) front.hoodUnder.show(underSeen = seen); }      // its underside is drawn only while it can be seen
    // running boards: delayed retract once every door is shut
    if (retractIn > 0) {
      retractIn -= dt;
      if (retractIn <= 0) { retractIn = 0; if (boardMode === 'auto' && !anyDoorOpen()) { boardsWant = 0; for (const side of ['left', 'right']) boardAct[side].set(0); } }
    }
    // courtesy dome light
    { const to = ambient && (ignitionOn() || anyDoorOpen()) ? lampDaylight() * (ignitionOn() && !anyDoorOpen() ? 0.45 : 1) * (0.4 + 0.6 * app.devices.cab.dim / 6) : 0; if (Math.abs(to - footDim) > 0.004) { footDim = to; interior.footLight.emissiveIntensity = 0.011 * to; } }
    const anyDoor = follow && anyDoorOpen();
    if (anyDoor && !dome.on) { dome.set(true); domeAuto = true; }
    if (!anyDoor && domeAuto) { dome.set(false); domeAuto = false; }
  }

  return {
    update,
    doorsOpen: () => doorOpen('fl') || doorOpen('fr'),
    boardsOut: (s) => boardAct[s > 0 ? 'right' : 'left'].value > 0.8,   // both sides move together
    setBoardMode(m) { boardMode = m; syncBoards(); },
    engine: E, diesel, hoodAct: act.hood,
  };
}

function engineBayAnchor(root) {
  const o = new THREE.Object3D(); o.position.set(4.3, 1.2, 0); root.add(o); return o;
}
