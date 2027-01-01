// Audio engine: everything is synthesized (no sample files). Provides
// positional sources tied to Object3Ds, looping noise/oscillator beds and
// one-shot effects. Sources declare a `zone` ('outside' | 'camper' | 'cab');
// when the listener is in a different zone the sound is muffled (low-pass +
// attenuation) like it would be through walls.
import * as THREE from 'three';

let ctx = null, master = null, comp = null;
let enabled = true;
let listenerZone = 'outside';
const sources = new Set();
const buffers = {};
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _f = new THREE.Vector3(), _u = new THREE.Vector3();

export function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
    master = ctx.createGain();
    master.gain.value = enabled ? 0.9 : 0;
    master.connect(comp).connect(ctx.destination);
  }
  return ctx;
}
export function resumeAudio() { unlockAudio(); }

// ---- iOS / mobile unlock -------------------------------------------------------------
// iOS only lets a gesture's *end* (touchend/click, not touchstart/pointerdown) start audio,
// mutes Web Audio entirely while the ringer switch is on silent unless the page is in the
// "playback" audio session, and suspends ("interrupted") the context after a lock/call.
let unlocked = false;
function silentWavURL() { // 0.5 s of 8-bit silence
  const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
  const w = (o, str) => { for (let i = 0; i < str.length; i++) b[o + i] = str.charCodeAt(i); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
function unlockAudio() {
  const c = audioCtx(); if (!c) return;
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch { /* older Safari */ }
  if (c.state !== 'running') c.resume?.().catch?.(() => {});
  if (unlocked) return;
  unlocked = true;
  try { const src = c.createBufferSource(); src.buffer = c.createBuffer(1, 1, 22050); src.connect(c.destination); src.start(0); } catch { /* ignore */ }
  if (!navigator.audioSession && /iP(hone|ad|od)|Macintosh.*Mobile/.test(navigator.userAgent + (navigator.maxTouchPoints > 1 ? ' Mobile' : ''))) {
    // pre-17 iOS: a playing (silent) media element switches the page to the playback session
    const el = document.createElement('audio'); el.src = silentWavURL(); el.loop = true; el.setAttribute('playsinline', '');
    el.play().catch(() => {});
  }
}
if (typeof window !== 'undefined') {
  for (const t of ['touchend', 'pointerup', 'click', 'keydown']) window.addEventListener(t, unlockAudio, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && ctx.state !== 'running') ctx.resume?.().catch?.(() => {}); });
}
export function setAudioEnabled(on) { enabled = on; if (master) master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05); }
export function isAudioEnabled() { return enabled; }
export function setListenerZone(z) { listenerZone = z; }

/** Cached noise buffer: 'white' | 'pink' | 'brown'. */
export function noiseBuffer(type = 'white', seconds = 4) {
  const key = type + seconds;
  if (buffers[key]) return buffers[key];
  const c = audioCtx();
  const len = Math.floor(c.sampleRate * seconds);
  const b = c.createBuffer(1, len, c.sampleRate);
  const d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (type === 'pink') {
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    } else if (type === 'brown') {
      last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5;
    } else d[i] = w;
  }
  // crossfade ends for seamless looping
  const fade = Math.floor(c.sampleRate * 0.05);
  for (let i = 0; i < fade; i++) { const t = i / fade; d[len - fade + i] = d[len - fade + i] * (1 - t) + d[i] * t; }
  buffers[key] = b;
  return b;
}

/**
 * A positional output chain: input → occlusion LPF → gain → panner → master.
 * Attach to an Object3D (position follows it) or leave non-positional.
 */
export class Source {
  constructor({ object = null, zone = 'outside', refDistance = 1.2, rolloff = 1.4, maxDistance = 60, volume = 1 } = {}) {
    const c = audioCtx();
    this.object = object;
    this.zone = zone;
    this.input = c.createGain();
    this.occl = c.createBiquadFilter(); this.occl.type = 'lowpass'; this.occl.frequency.value = 20000;
    this.out = c.createGain(); this.out.gain.value = volume;
    this.input.connect(this.occl).connect(this.out);
    if (object) {
      this.panner = c.createPanner();
      this.panner.panningModel = 'HRTF';
      this.panner.distanceModel = 'inverse';
      this.panner.refDistance = refDistance; this.panner.rolloffFactor = rolloff; this.panner.maxDistance = maxDistance;
      this.out.connect(this.panner).connect(master);
    } else this.out.connect(master);
    this.occlusion = 0; // 0 = clear, 1 = fully muffled
    sources.add(this);
  }
  setVolume(v, tc = 0.05) { this.out.gain.setTargetAtTime(v, ctx.currentTime, tc); }
  update(k = 0.15) {
    if (this.panner && this.object) {
      this.object.getWorldPosition(_v);
      const p = this.panner;
      if (p.positionX) { p.positionX.value = _v.x; p.positionY.value = _v.y; p.positionZ.value = _v.z; }
      else p.setPosition(_v.x, _v.y, _v.z);
    }
    const muffled = this.zone !== 'any' && listenerZone !== this.zone;
    const target = muffled ? (this.zone === 'cab' || listenerZone === 'cab' ? 0.85 : 0.65) : 0;
    this.occlusion += (target - this.occlusion) * k;
    const f = 18000 * Math.pow(1 - this.occlusion, 3) + 380;
    this.occl.frequency.setTargetAtTime(f, ctx.currentTime, 0.03);
  }
  dispose() { sources.delete(this); try { this.out.disconnect(); } catch (e) { /* ignore */ } }
}

/**
 * The loops below (29 of them: fans, water, burners, motors) are only made when they are first heard. They used to be made while the rig was built, and all of them ran on in silence.
 * What was asked of one before that (pitch, speed) is remembered, and it starts as muffled as it should be from where you are.
 */
const waiting = [];                                                      // sounds worked out sample by sample: prepareAudio() does that before anybody asks
function onDemand(make, level) {
  let it = null, hz = null, rate = null; const get = () => { if (!it) { it = make(); it.source.update(1); if (hz !== null) it.setFreq(hz, 0.001); if (rate !== null) it.setRate(rate, 0.001); } return it; }; if (level > 0) get();
  return { setLevel(v, tc) { if (it || (v > 0 && audioCtx())) get().setLevel(v, tc); }, setFreq(v, tc) { if (it) it.setFreq(v, tc); else hz = v; }, setRate(v, tc) { if (it) it.setRate(v, tc); else rate = v; }, restart() { it?.restart(); }, get source() { return get().source; }, get level() { return get().level; } };
}
/** some seconds after the page has opened: the noises are filled in one by one, so that the first tap turned on does not hold up a picture */
export async function prepareAudio(pause) { if (!audioCtx()) return; for (const f of [() => noiseBuffer('pink'), () => noiseBuffer('brown'), () => noiseBuffer('white'), ...waiting.splice(0)]) { await pause(); try { f(); } catch { return; } } }

/**
 * Looping noise bed (fans, water, burners, AC). Returns { source, setLevel(0..1) }.
 * filters: array of { type, frequency, Q, gain }.
 */
export const noiseLoop = (o = {}) => onDemand(() => makeNoiseLoop(o), o.level);
function makeNoiseLoop({ type = 'pink', filters = [{ type: 'lowpass', frequency: 1200 }], level = 0, gain = 0.4, ...srcOpts } = {}) {
  const c = audioCtx();
  const src = new Source(srcOpts);
  const n = c.createBufferSource();
  n.buffer = noiseBuffer(type);
  n.loop = true;
  n.loopStart = Math.random() * 2;
  let node = n;
  const fl = filters.map((f) => {
    const b = c.createBiquadFilter();
    b.type = f.type; b.frequency.value = f.frequency; if (f.Q != null) b.Q.value = f.Q; if (f.gain != null) b.gain.value = f.gain;
    node.connect(b); node = b; return b;
  });
  const lvl = c.createGain(); lvl.gain.value = level * gain;
  node.connect(lvl).connect(src.input);
  n.start(0, Math.random() * 3);
  return {
    source: src, filters: fl, level: lvl,
    setLevel(v, tc = 0.15) { lvl.gain.setTargetAtTime(v * gain, c.currentTime, tc); },
  };
}

/** A sound of your own as a loop: fill(t, i) gives the sample at time t. For a clean loop everything in it should fit whole into `seconds`. */
export function bufferLoop(fill, seconds, o = {}) {
  let b = null; const samples = () => { if (b) return b; const c = audioCtx(), n = Math.round(c.sampleRate * seconds); b = c.createBuffer(1, n, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = fill(i / c.sampleRate, i); return b; };
  waiting.push(samples); return onDemand(() => makeBufferLoop(samples(), o), o.level);
}
function makeBufferLoop(b, { level = 0, gain = 0.5, ...srcOpts } = {}) {
  const c = audioCtx(), src = new Source(srcOpts);
  const start = () => { const q = c.createBufferSource(); q.buffer = b; q.loop = true; return q; }; let s = start(); const lvl = c.createGain(); lvl.gain.value = level * gain; s.connect(lvl).connect(src.input); s.start();
  return { source: src, get node() { return s; },
    /** from the top again */ restart() { const q = start(); q.playbackRate.value = s.playbackRate.value; q.connect(lvl); q.start(); s.stop(); s.disconnect(); s = q; },
    level: lvl, setLevel(v, tc = 0.03) { lvl.gain.setTargetAtTime(v * gain, c.currentTime, tc); }, setRate(r, tc = 0.1) { s.playbackRate.setTargetAtTime(r, c.currentTime, tc); } };
}

/** Looping oscillator (hums, motor whine). */
export const toneLoop = (o = {}) => onDemand(() => makeToneLoop(o), o.level);
function makeToneLoop({ type = 'sawtooth', frequency = 120, level = 0, gain = 0.15, filter = null, ...srcOpts } = {}) {
  const c = audioCtx();
  const src = new Source(srcOpts);
  const o = c.createOscillator(); o.type = type; o.frequency.value = frequency;
  let node = o;
  let f = null;
  if (filter) { f = c.createBiquadFilter(); f.type = filter.type || 'lowpass'; f.frequency.value = filter.frequency || 800; f.Q.value = filter.Q || 0.7; node.connect(f); node = f; }
  const lvl = c.createGain(); lvl.gain.value = level * gain;
  node.connect(lvl).connect(src.input);
  o.start();
  return {
    source: src, osc: o, filter: f, level: lvl,
    setLevel(v, tc = 0.1) { lvl.gain.setTargetAtTime(v * gain, c.currentTime, tc); },
    setFreq(hz, tc = 0.1) { o.frequency.setTargetAtTime(hz, c.currentTime, tc); },
  };
}

/** Short synthesized one-shot effects at an object's position. */
export function playSfx(kind, object = null, { zone = 'any', volume = 1 } = {}) {
  const c = audioCtx();
  if (!c || !enabled) return;
  const src = new Source({ object, zone, refDistance: 0.8, volume });
  src.update();
  const t = c.currentTime;
  const env = (node, a, d, peak = 1) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + a + d); node.connect(g); g.connect(src.input); return g; };
  const noise = (dur) => { const n = c.createBufferSource(); n.buffer = noiseBuffer('white'); n.start(t, Math.random() * 3, dur + 0.05); return n; };
  const bp = (node, f, q = 1) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; node.connect(b); return b; };
  const lp = (node, f) => { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; node.connect(b); return b; };
  switch (kind) {
    case 'click': env(bp(noise(0.03), 3200, 2), 0.001, 0.025, 0.5); break;
    case 'switch': env(bp(noise(0.04), 2400, 3), 0.001, 0.035, 0.7); env(bp(noise(0.04), 900, 2), 0.001, 0.05, 0.3); break;
    case 'latch': env(bp(noise(0.06), 1800, 4), 0.001, 0.05, 0.8); setTimeout(() => playSfx('click', object, { zone, volume: volume * 0.6 }), 60); break;
    case 'thunk': { // cabinet/door closing
      env(lp(noise(0.15), 420), 0.002, 0.12, 1.0); env(bp(noise(0.05), 1500, 3), 0.001, 0.04, 0.35);
      const o = c.createOscillator(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12); o.start(t); o.stop(t + 0.2); env(o, 0.002, 0.12, 0.35);
      break;
    }
    case 'crack': { // a trunk that snaps: a few sharp cracks close together over a dull one, then splinters
      for (let i = 0; i < 6; i++) { const w = i * 0.028 + Math.random() * 0.02, n = c.createBufferSource(); n.buffer = noiseBuffer('white'); n.start(t + w, Math.random() * 3, 0.09); const g = c.createGain(); g.gain.setValueAtTime(0, t + w); g.gain.linearRampToValueAtTime(1.1 - i * 0.12, t + w + 0.001); g.gain.exponentialRampToValueAtTime(0.0008, t + w + 0.05 + 0.03 * Math.random()); bp(n, 700 + 1900 * Math.random(), 1.1).connect(g); g.connect(src.input); }
      env(lp(noise(0.4), 260), 0.002, 0.32, 1.5); env(bp(noise(1.2), 2600, 0.8), 0.12, 0.9, 0.22); break; }
    case 'creak': { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(58, t + 1.3); const w = c.createOscillator(), wg = c.createGain(); w.frequency.value = 17; wg.gain.value = 26; w.connect(wg).connect(o.frequency); w.start(t); w.stop(t + 1.5); o.start(t); o.stop(t + 1.5); env(bp(o, 620, 3), 0.12, 1.2, 0.5); env(lp(noise(1.6), 500), 0.5, 1.0, 0.7); break; }
    case 'crash': { // sheet metal and frame: a deep blow, crushed metal over it, things that ring
      env(lp(noise(0.5), 190), 0.002, 0.42, 2.2); env(bp(noise(0.7), 950, 0.7), 0.002, 0.45, 1.1); env(bp(noise(0.5), 3100, 1.2), 0.004, 0.30, 0.5); for (const f of [313, 587, 941, 1480]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f * (0.93 + 0.14 * Math.random()); o.start(t); o.stop(t + 0.7); env(o, 0.002, 0.25 + 0.3 * Math.random(), 0.10); } break; }
    case 'glass': for (let i = 0; i < 14; i++) { const w = Math.random() ** 2 * 0.7, o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 2300 + 5200 * Math.random(); o.start(t + w); o.stop(t + w + 0.2); const g = c.createGain(); g.gain.setValueAtTime(0, t + w); g.gain.linearRampToValueAtTime(0.16, t + w + 0.001); g.gain.exponentialRampToValueAtTime(0.0005, t + w + 0.05 + 0.1 * Math.random()); o.connect(g).connect(src.input); } env(bp(noise(0.25), 5200, 0.8), 0.001, 0.2, 0.8); break;
    case 'clank': for (const f of [740, 1130, 1890]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f * (0.8 + 0.4 * Math.random()); o.start(t); o.stop(t + 0.5); env(o, 0.001, 0.18 + 0.2 * Math.random(), 0.22); } env(bp(noise(0.08), 1700, 1.5), 0.001, 0.06, 0.6); break;
    case 'drawer': env(bp(noise(0.35), 700, 0.8), 0.05, 0.28, 0.35); break;
    case 'igniter': for (let i = 0; i < 5; i++) setTimeout(() => playSfx('spark', object, { zone, volume }), i * 140); break;
    case 'spark': env(bp(noise(0.02), 5200, 4), 0.0005, 0.012, 0.9); break;
    case 'whoosh': env(lp(noise(0.6), 900), 0.05, 0.5, 0.6); break;
    case 'flush': { // valve thunk + water rush
      env(lp(noise(2.2), 1400), 0.08, 1.9, 1.0); env(bp(noise(2.0), 380, 0.7), 0.3, 1.5, 0.7); playSfx('thunk', object, { zone, volume: 0.6 });
      break;
    }
    case 'beep': { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 2400; o.start(t); o.stop(t + 0.12); env(o, 0.002, 0.1, 0.25); break; }
    case 'chime': { [880, 1320].forEach((f, i) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.5); const g = c.createGain(); g.gain.setValueAtTime(0, t + i * 0.12); g.gain.linearRampToValueAtTime(0.2, t + i * 0.12 + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.45); o.connect(g).connect(src.input); }); break; }
    default: env(bp(noise(0.03), 2000, 2), 0.001, 0.03, 0.4);
  }
  setTimeout(() => src.dispose(), 3000);
}

/** Call every frame: updates listener pose from the camera and all sources. */
export function updateAudio(camera) {
  if (!ctx) return;
  const l = ctx.listener;
  camera.getWorldPosition(_v); camera.getWorldQuaternion(_q);
  _f.set(0, 0, -1).applyQuaternion(_q); _u.set(0, 1, 0).applyQuaternion(_q);
  if (l.positionX) {
    l.positionX.value = _v.x; l.positionY.value = _v.y; l.positionZ.value = _v.z;
    l.forwardX.value = _f.x; l.forwardY.value = _f.y; l.forwardZ.value = _f.z;
    l.upX.value = _u.x; l.upY.value = _u.y; l.upZ.value = _u.z;
  } else { l.setPosition(_v.x, _v.y, _v.z); l.setOrientation(_f.x, _f.y, _f.z, _u.x, _u.y, _u.z); }
  for (const s of sources) s.update();
}
