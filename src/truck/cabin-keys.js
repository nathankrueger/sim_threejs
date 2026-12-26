// The keys and knobs of the cab do what the real ones do: each is a control of its own over the state in cabin-state.js, with the lamps that 0119 and 7875 show, the blower's rush out of the vents,
// the horn and the truck's own sound. What they change is seen on the cluster and on SYNC (screens.js).
import { near } from '../core/anim.js';
import { registerInteractable, flash } from '../core/interact.js';
import { audioCtx, noiseLoop, playSfx, Source, toneLoop } from '../core/audio.js';
import { sys } from '../core/systems.js';
import { playStep } from '../camper/interior/radio.js';
import { labelMat, lampMat, setLamp } from './dash-kit.js';
import { cabinState, degrees, DIM, FAN, MODES } from './cabin-state.js';

const G = 'Truck Dash';
/** the meshes to press; the legends are left out: they stay one mesh for the whole dash and let the pointer through to the key below */
export const caps = (...parts) => parts.flat().filter(Boolean).flatMap((p) => { const out = []; p.traverse((o) => { if (o.isMesh && o.material !== labelMat() && o.material !== lampMat()) out.push(o); }); return out; });
const TRACKS = [{ name: 'Forest Road', bpm: 96, key: 57, prog: [0, 9, 5, 7] }, { name: 'High Beams', bpm: 124, key: 52, prog: [0, 0, 5, 7] }, { name: 'Slow Descent', bpm: 72, key: 55, prog: [0, 7, 9, 5] }];      // names and tunes are made up

/** engine: { ignition(), running(), gear() } */
export function buildCabinKeys(app, { interior, cab, engine }) {
  const S = app.devices.cab = cabinState(), C = S.climate, K = { ...interior.keys, ...interior.steering.userData.keys }, dash = interior.dashAnchor;
  const click = (at, kind = 'switch', volume = 0.6) => playSfx(kind, at, { zone: 'cab', volume });
  /** one control; needs: 'ignition' or 'engine', without which the real one does nothing */
  const control = (id, label, parts, action, state, { verb = () => 'Press', extra = [], needs = 'ignition', sound = 'switch' } = {}) => {
    const targets = caps(parts); if (!targets.length) return;
    const ready = () => (needs === 'ignition' && !engine.ignition() ? 'Turn the ignition on first (ENGINE START/STOP).' : needs === 'engine' && !engine.running() ? 'Works with the engine running.' : true), press = (f) => () => { const no = ready(); if (no !== true) { flash(no); return; } click(targets[0], sound); f(); };
    registerInteractable(targets, { id: 'truck.' + id, label, group: G, action: press(action), state, verb, extra: extra.map(([l, f]) => ({ label: l, action: press(f) })) });
  };
  const onOff = (v) => (v ? 'On' : 'Off'), toggle = (v) => () => (v() ? 'Turn off' : 'Turn on');

  // ---------------------------------------------------------------- climate
  /** a temperature knob: its grip turns, its face is a button (driver's: climate on and off, passenger's: DUAL) */
  const parts = (k) => { const all = caps(k), face = all.filter((o) => o.name === 'knobFace'); return [all.filter((o) => !face.includes(o)), face]; }, [gripL, faceL] = parts(K.kDrv), [gripR, faceR] = parts(K.kPas);
  const temp = (side) => ({ verb: () => 'Turn warmer', extra: [['−', () => S.turn(side, -1)], ['+', () => S.turn(side, 1)]], sound: 'click' });
  control('tempDriver', 'Driver temperature', gripL, () => S.turn(0, C.left > 85 ? -99 : 1), () => (C.on ? degrees(C.left) : 'Off'), temp(0));
  control('tempPassenger', 'Passenger temperature', gripR, () => S.turn(1, C.right > 85 ? -99 : 1), () => (C.on ? degrees(C.right) : 'Off'), temp(1));
  control('climate', 'Climate on/off', faceL, () => S.power(), () => (!C.on ? 'Off' : C.auto ? 'On · Auto' : `On · fan ${C.fan} of ${FAN}, ${C.air}`), { verb: toggle(() => C.on) });
  control('dual', 'DUAL (own temperature for the passenger)', faceR, () => S.dual(), () => onOff(C.dual), { verb: toggle(() => C.dual) });
  control('fan', 'Fan speed', K.fan, () => S.fan(!C.auto && C.fan === FAN ? -FAN : 1), () => (!C.on ? 'Off' : C.auto ? 'Auto' : `${C.fan} of ${FAN}`), { verb: () => 'Faster', extra: [['−', () => S.fan(-1)], ['+', () => S.fan(1)]] });
  control('climateAuto', 'AUTO', K.auto, () => S.auto(), () => onOff(C.on && C.auto));
  control('ac', 'A/C', K.ac, () => S.ac(), () => onOff(C.on && C.ac), { verb: toggle(() => C.ac) });
  control('maxAc', 'MAX A/C', K.maxac, () => S.maxAc(), () => onOff(C.maxAc), { verb: toggle(() => C.maxAc) });
  control('recirc', 'Recirculated air', K.recirc, () => { if (!S.recirc()) flash('Not while maximum defrost is on: the windshield would fog up.'); }, () => onOff(C.recirc), { verb: toggle(() => C.recirc) });
  control('airflow', 'Air direction', K.airdir, () => S.airflow(), () => C.air, { verb: () => 'Next' });
  control('maxDefrost', 'MAX defrost (windshield)', K.maxdef, () => S.maxDefrost(), () => onOff(C.maxDefrost), { verb: toggle(() => C.maxDefrost) });
  control('rearDefrost', 'REAR defrost (rear window, mirrors)', K.reardef, () => S.rearDefrost(), () => onOff(C.rearDefrost), { verb: toggle(() => C.rearDefrost), needs: 'engine' });
  control('wheelHeat', 'Heated steering wheel', K.heatwheel, () => S.wheelHeat(), () => onOff(C.wheelHeat), { verb: toggle(() => C.wheelHeat), needs: 'engine' });
  for (const [side, who, h, v] of [[0, 'Driver', K.seatheat, K.seatvent], [1, 'Passenger', K.seatheat2, K.seatvent2]]) for (const [kind, key, what] of [['heat', h, 'seat heating'], ['cool', v, 'seat ventilation']]) control(`seat${kind === 'heat' ? 'Heat' : 'Cool'}.${side ? 'right' : 'left'}`, `${who} ${what}`, key, () => S.seat(kind, side), () => ['Off', 'Low', 'Medium', 'High'][C[kind][side]], { needs: 'engine' });

  // --------------------------------------------------------- driving
  for (const [key, to, label] of [['k2h', '2H', '2H (rear-wheel drive)'], ['k4h', '4H', '4H (four-wheel drive)'], ['k4l', '4L', '4L (low range)']]) control('drive' + to, label, K[key], () => { const no = S.fourWheel(to, engine.gear()); if (no) flash(no); }, () => (S.drive === to ? 'Engaged' : 'Off'), { verb: () => 'Engage' });
  control('driveMode', 'Drive mode', K.driveMode, () => S.nextMode(), () => MODES[S.mode], { verb: () => 'Turn', sound: 'click' });
  control('traction', 'AdvanceTrac (traction control)', K.traction, () => S.tractionKey(), () => onOff(S.traction), { verb: toggle(() => S.traction) });
  control('locker', 'Rear axle locker', K.locker, () => S.lockerKey(), () => (S.locker ? 'Locked' : 'Open'), { verb: () => (S.locker ? 'Unlock' : 'Lock') }); control('hillDescent', 'Hill descent control', K.descent, () => S.descentKey(), () => onOff(S.descent), { verb: toggle(() => S.descent) });
  control('trailerGain.minus', 'Trailer brake gain −', K.tbcMinus, () => S.trailer(-0.5), () => S.gain.toFixed(1)); control('trailerGain.plus', 'Trailer brake gain +', K.tbcPlus, () => S.trailer(0.5), () => S.gain.toFixed(1));
  let squeeze = 0; S.squeezed = () => squeeze > 0; control('trailerBrake', 'Trailer brake levers', K.brakeLever, () => { squeeze = 1.6; S.say(`TBC gain ${S.gain.toFixed(1)} · manual`, 1.6); }, () => (squeeze > 0 ? 'Squeezed: brake lamps on' : 'Released'), { verb: () => 'Squeeze', sound: 'click' });
  control('parkBrake', 'Parking brake', K.parkBrake, () => { S.brakeKey(); click(dash, 'latch', 0.8); }, () => (S.parkBrake ? 'Applied' : 'Released'), { verb: () => (S.parkBrake ? 'Push to release' : 'Pull') });
  let pedalsAt = 0; control('pedals', 'Pedal position', K.pedalRocker, () => { S.pedals = S.pedals ? 0 : 1; }, () => (S.pedals ? 'Closer to the driver' : 'All the way back'), { verb: () => 'Move' });
  control('dimmer.up', 'Instrument lights brighter', K.dimUp, () => S.dimmer(1), () => `${S.dim} of ${DIM}`); control('dimmer.down', 'Instrument lights darker', K.dimDn, () => S.dimmer(-1), () => `${S.dim} of ${DIM}`);
  control('clusterPage', 'Cluster page (▲ OK ▼ MENU BACK)', [K.w_up, K.w_ok, K.w_down, K.w_menu, K.w_back], () => S.nextPage(), () => (interior.screens.page() ? 'Diesel measurements' : 'General measurements'), { verb: () => 'Next page' });
  control('cruise', 'Adaptive cruise control', K.w_acc, () => S.cruiseKey(), () => (S.cruise ? 'Ready' : 'Off'), { verb: toggle(() => S.cruise) }); control('cruiseGap', 'Cruise: gap to the car ahead', K.w_gap, () => S.gapKey(), () => `${S.gap} of 4`, { verb: () => 'Closer' }); control('laneKeeping', 'Lane-Keeping System', K.w_lane, () => S.laneKey(), () => onOff(S.lane), { verb: toggle(() => S.lane) });
  /** keys that have nothing to work on this rig say why */
  const idle = (id, label, parts, why, state) => { const targets = caps(parts); registerInteractable(targets, { id: 'truck.' + id, label, group: G, enabled: () => why(), action: () => {}, state: () => state, verb: () => 'Press' }); };
  idle('cruiseSet', 'Cruise: SET+, X/O, SET−', [K.w_setp, K.w_xo, K.w_setm], () => (S.cruise ? 'Cruise control takes over from 15 mph on. This truck is parked.' : 'Switch adaptive cruise control on first.'), 'Waiting for 15 mph'); idle('phone', 'Phone (wheel)', K.w_phone, () => 'No phone is connected.', 'No phone'); idle('voice', 'Voice command (wheel)', K.w_voice, () => 'No phone is connected.', 'No phone');
  idle('camera', 'Rear view camera', K.camera, () => 'The truck\'s own camera sits in the tailgate, and that is off for the camper. The camper\'s camera has its own monitor in the console.', 'Off with the tailgate'); idle('backupAssist', 'Trailer backup assist', K.backup, () => 'Trailer backup assist needs a trailer.', 'No trailer');
  const horn = [415, 523].map((frequency) => toneLoop({ type: 'sawtooth', frequency, gain: 0.30, filter: { type: 'lowpass', frequency: 2600 }, object: cab.mirrors.fl.fold, zone: 'any', refDistance: 2.5 })); let honk = 0;
  control('horn', 'Horn', K.horn, () => { honk = 0.45; horn.forEach((h) => h.setLevel(1, 0.008)); }, () => (honk > 0 ? 'Beep' : ''), { verb: () => 'Honk', needs: null });

  // ----------------------------------------------------------- door locks
  const lock = (on) => { S.lock(on); for (const d of Object.values(cab.doors)) playSfx('latch', d.handle, { zone: 'any', volume: 0.7 }); }, locks = Object.values(cab.doors).filter((d) => d.lockKeys);
  control('lock', 'Lock the doors', locks.map((d) => d.lockKeys.lock), () => lock(true), () => (S.locked ? 'Locked' : 'Unlocked'), { verb: () => 'Lock', needs: null }); control('unlock', 'Unlock the doors', locks.map((d) => d.lockKeys.unlock), () => lock(false), () => (S.locked ? 'Locked' : 'Unlocked'), { verb: () => 'Unlock', needs: null });

  // ------------------------------------------------- sound out of the door speakers
  let bus = null, step = 0, next = 0; const Q = S.sound, level = () => (Q.on && Q.playing && engine.ignition() ? (Q.volume / 30) ** 1.5 * 0.9 : 0);
  const speakers = () => { const c = audioCtx(); if (bus || !c) return; bus = c.createGain(); bus.gain.value = 0; for (const k of ['fl', 'fr']) bus.connect(new Source({ object: cab.doors[k].trim, zone: 'cab', refDistance: 0.9, rolloff: 1.0 }).input); };
  const sound = () => { speakers(); bus?.gain.setTargetAtTime(level(), audioCtx().currentTime, 0.06); S.version++; }, track = (by) => { Q.track = (Q.track + by + TRACKS.length) % TRACKS.length; step = 0; if (!Q.on) Q.on = true; Q.playing = true; sound(); }, volume = (by) => { Q.volume = Math.min(30, Math.max(0, Q.volume + by)); if (by > 0) Q.on = true; sound(); };
  const playing = () => (!Q.on ? 'Off' : `${TRACKS[Q.track].name} · volume ${Q.volume}${Q.playing ? '' : ' · paused'}`);
  control('sound', 'Sound system (VOL)', K.kVol, () => { Q.on = !Q.on; sound(); }, playing, { verb: toggle(() => Q.on), extra: [['Vol −', () => volume(-2)], ['Vol +', () => volume(2)]] });
  control('volume.down', 'Volume − (wheel)', K.w_volm, () => volume(-2), () => `${Q.volume}`); control('volume.up', 'Volume + (wheel)', K.w_volp, () => volume(2), () => `${Q.volume}`);
  control('track.previous', 'Previous track', [K.prev, K.w_prev], () => track(-1), playing); control('track.next', 'Next track', [K.next, K.w_next, K.kTune], () => track(1), playing);
  control('play', 'Play / pause', K.play, () => { if (Q.on) Q.playing = !Q.playing; else Q.on = Q.playing = true; sound(); }, playing, { verb: () => (Q.on && Q.playing ? 'Pause' : 'Play') });
  const band = () => { const c = audioCtx(); if (!bus || !c || level() === 0) { next = 0; return; } const t = TRACKS[Q.track], beat = 15 / t.bpm; if (next < c.currentTime) next = c.currentTime + 0.05; while (next < c.currentTime + 0.35) { playStep(c, bus, step++, next, t); next += beat; } };      // a little ahead, on the sound card's clock

  // -------------------------------------------------- every frame
  const air = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 1500 }, { type: 'peaking', frequency: 320, Q: 0.8, gain: 5 }], gain: 0.42, object: dash, zone: 'cab', refDistance: 0.7 });
  // `dyn`: they slide without an actuator, so the walker's head room (headspace.js) has to be told
  const rest = [interior.gasPedal, interior.brakePedal].map((p) => { p.userData.dyn = true; return [p, p.position.x]; }); let was = null, blow = 0, heard = 0, through = false;
  const relight = () => {
    const on = engine.ignition(), hot = engine.running(), set = (id, v) => setLamp(id, on && v); for (const [id, v] of [['maxdef', C.maxDefrost], ['reardef', C.rearDefrost && hot], ['recirc', C.on && C.recirc], ['ac', C.on && C.ac], ['maxac', C.maxAc], ['dual', C.on && C.dual], ['heatwheel', C.wheelHeat && hot], ['k2h', S.drive === '2H'], ['k4h', S.drive === '4H'], ['k4l', S.drive === '4L'], ['locker', S.locker], ['descent', S.descent]]) set(id, v);
    for (const n of [1, 2, 3]) { set('auto' + n, C.on && C.auto && n < 3); for (const [id, v] of [['seatheat', C.heat[0]], ['seatheat2', C.heat[1]], ['seatvent', C.cool[0]], ['seatvent2', C.cool[1]]]) set(id + n, hot && v >= n); }
  };
  return {
    state: S,
    update(dt) {
      if (!through) { through = true; app.root.traverse((o) => { if (o.isMesh && (o.material === labelMat() || o.material === lampMat())) o.userData.noPick = true; }); }      // once, after the parts were merged: the pointer looks through the legends at the keys
      S.tick(dt); if (squeeze > 0) squeeze -= dt; if (honk > 0 && (honk -= dt) <= 0) horn.forEach((h) => h.setLevel(0, 0.03));
      const now = `${S.version} ${engine.ignition()} ${engine.running()}`; if (now !== was) { was = now; relight(); if (bus) bus.gain.setTargetAtTime(level(), audioCtx().currentTime, 0.1); }
      blow = near(blow, engine.ignition() ? S.blower(sys.outsideF ?? 60) : 0, dt * 1.6); if (Math.abs(blow - heard) > 0.004 || (blow === 0 && heard)) { heard = blow; air.setLevel(blow ** 1.4); }
      if (pedalsAt !== S.pedals) { pedalsAt = near(pedalsAt, S.pedals, dt * 3, 0.002); for (const [p, x] of rest) p.position.x = x - 0.055 * pedalsAt; }
      band();
    },
  };
}
