// Plumbing bay behind the driver side's rear lower door, rebuilt after 3063 (from the rear), 3064 (from the front, lamp on)
// and 2701 (from above). The three cameras were solved together on 30 shared points, the scale set by the 2.54 mm holes of the
// sensor board and the 3" drain; positions below are those measurements in metres: x toward the rear, y up from the middle
// of the door, z out of the opening. The whole is set 8 % larger, because the door here is larger than the one in the photos.
import * as THREE from 'three';
import { OPENINGS } from '../../layout.js';
import { mergeGeometries } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, bufferLoop, playSfx } from '../../core/audio.js';
import { sys, dumpTank, has12V } from '../../core/systems.js';
import { createLight } from '../../core/lights.js';
import { buildHatch } from './hatch.js';
import { SHEET } from './hatch-parts.js';
import { labelPlane } from './util.js';
import { markDynamic } from './merge.js';
import { relight, boxMat, boxFill } from './hatch-light.js';
import { sewerOutlet } from './sewer.js';
import { ovalLight } from './plumbing-parts.js';
import { drain, tankAndWalls, controller, water } from './bay-pipes.js';
import { pump, sensorNode } from './bay-pump.js';
import { OC, G, X0, X1, FLOOR, TOP, BACK, put } from './bay-room.js';

// ---------------------------------------------------------------------------
// The light on the rear wall (3064): oval, ribbed white lens toward the back, push button on the end nearest the door.
function bayLamp(B) {
  const F = new THREE.Group(), O = ovalLight(), white = new THREE.MeshStandardMaterial({ color: 0xd9d8d2, roughness: 0.42 }); F.position.set(X1 - 0.0002, -0.038, -0.232); F.rotation.y = -Math.PI / 2; B.add(F);
  const base = put(F, mergeGeometries([O.base, O.skirt].map((g) => { const q = g.toNonIndexed(); for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q; })), white, null, 'bayLightBase');
  const button = put(F, O.button, white, new THREE.Matrix4().makeTranslation(...O.buttonAt), 'bayLightButton'), lens = put(F, O.lens, white, null, 'bayLightLens'); lens.castShadow = false; markDynamic(button);
  const draw = (W, H, f) => { const c = document.createElement('canvas'); c.width = W; c.height = H; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, ribs = (g, a, b) => { for (let y = 0; y < 256; y += 8) { g.fillStyle = a; g.fillRect(0, y, 512, 3); g.fillStyle = b; g.fillRect(0, y + 4, 512, 3); } };
  const glow = draw(512, 256, (g) => { g.fillStyle = '#565d5c'; g.fillRect(0, 0, 512, 256); const q = g.createRadialGradient(140, 122, 26, 140, 122, 210); q.addColorStop(0, '#a4aeae'); q.addColorStop(0.35, '#7f8988'); q.addColorStop(1, 'rgba(86,93,92,0)'); g.fillStyle = q; g.fillRect(0, 0, 512, 256); ribs(g, 'rgba(40,48,48,0.06)', 'rgba(200,210,210,0.05)');
    for (let i = 0; i < 11; i++) { g.fillStyle = 'rgba(255,255,255,0.32)'; g.beginPath(); g.roundRect(96 + i * 1.9, 66 + i * 2.1, 88 - i * 3.8, 112 - i * 4.2, 22 - i); g.fill(); } });      // the square field of its diodes burns out white (3064)
  const fx = createLight({ id: 'ext.plumbingBayLight', label: 'Plumbing bay light', group: 'Lights', parent: B, position: [X1 - 0.05, -0.036, -0.246], target: [-0.02, -0.150, -0.205], kind: 'spot', angle: 1.36, penumbra: 0.95, color: 0xe9f1ff, intensity: LAMP, distance: 1.25, lenses: [lens], lensColor: 0xe9f1ff, lensGlow: 7.5, clickTargets: [lens, base, button] });
  fx.lensMat.emissiveMap = glow; fx.lensMat.map = draw(512, 256, (g) => { g.fillStyle = '#dfe1df'; g.fillRect(0, 0, 512, 256); ribs(g, 'rgba(90,96,100,0.10)', 'rgba(255,255,255,0.16)'); }); fx.lensMat.roughness = 0.22;
  fx.lensMat = lens.material = boxMat(fx.lensMat); fx.set(false);
  const inn = O.buttonAt[2]; let was = -1; return { fx, press: (hb) => { const k = fx.on ? fx.dim : 0; if (k === was) return; was = k; button.position.z = inn - (fx.on ? 0.0022 : 0); boxFill(hb, FILL[0] * k, FILL[1] * k, FILL[2] * k); } };
}
const LAMP = 0.16, FILL = [0.20, 0.215, 0.235];   // the lamp itself; what the bay's walls, the white fittings and the door throw back

// ---------------------------------------------------------------------------
export function plumbing(app, group) {
  const s = OC.plumbing, hw = (s.x[1] - s.x[0]) / 2, hh = (s.y[1] - s.y[0]) / 2;
  let lamp = null, blackV = null, greyV = null;
  const H = buildHatch(app, group, s, { id: 'plumbing', label: 'Plumbing / valve bay', hinge: 'left', depth: -BACK * G, r: 0.074, ledge: 0.034, flangeGrow: 0.044, openAngle: 2.2, bounce: 0.8, ownGloss: true,   // 3063, 3064: swings well past square; a wide landing, then the rubber
    box: { x0: X0 * G, x1: X1 * G, y0: FLOOR * G, y1: TOP * G, notch: { x: -0.232, y: 0.150, z: -0.455 } },      // the wet bath's pan comes down into its far upper corner (mold.js; inferred, no photo shows that corner)
    latches: [{ x: hw - 0.064, y: 0.087, tee: true, turn: 1.45 }, { x: hw - 0.064, y: -0.120 }],
    beforeToggle: (act) => { if (act.target > 0.5 && blackV?.target > 0.5) { flash('The black tank valve is pulled out: push it closed first'); return false; } },
    onMove: (t) => { lamp?.fx.setDim(t > 0.01 ? 1 : 0); } });                 // shut, the lamp stays as it was switched, but no light may leave the bay
  { // sticker on the back of the door, near the hinge (3064)
    const st = labelPlane(0.108, 0.040, (g, W, Hh) => { g.fillStyle = '#8b8c8a'; g.beginPath(); g.roundRect(0, 0, W, Hh, Hh * 0.10); g.fill(); g.fillStyle = '#dedcd8'; g.beginPath(); g.roundRect(2, 2, W - 4, Hh - 4, Hh * 0.095); g.fill(); g.fillStyle = '#2b1a0c'; g.fillRect(W * 0.055, Hh * 0.105, W * 0.905, Hh * 0.35); g.fillStyle = '#cf7a22'; g.fillRect(W * 0.058, Hh * 0.114, W * 0.899, Hh * 0.332);
      g.fillStyle = '#17181a'; g.textAlign = 'center'; const line = (t, x, y, w, h) => { g.font = `bold ${Hh * h / 0.72}px Arial, sans-serif`; g.save(); g.translate(W * x, Hh * y); g.scale(W * w / g.measureText(t).width, 1); g.fillText(t, 0, 0); g.restore(); };
      line('WARNING', 0.565, 0.385, 0.53, 0.205); g.beginPath(); g.moveTo(W * 0.205, Hh * 0.385); g.lineTo(W * 0.245, Hh * 0.175); g.lineTo(W * 0.285, Hh * 0.385); g.closePath(); g.fill(); g.fillStyle = '#cf7a22'; g.fillRect(W * 0.241, Hh * 0.245, W * 0.008, Hh * 0.075); g.fillRect(W * 0.241, Hh * 0.340, W * 0.008, Hh * 0.022); g.fillStyle = '#17181a'; line('DO NOT STORE COMBUSTIBLE', 0.525, 0.640, 0.880, 0.115); line('MATERIAL IN THIS AREA', 0.520, 0.840, 0.700, 0.115); }, { pxPerM: 3600 });
    st.rotation.y = Math.PI; st.position.set(-hw + 0.090, hh - 0.0460, -0.0111); H.back.add(st);      // right under the trim, letters and field as in 3064
  }
  { const st = labelPlane(0.0350, 0.0200, (g, W, Hh) => { g.fillStyle = '#b32a26'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#f0eeea'; g.textAlign = 'center'; g.font = `bold ${Hh * 0.38}px Arial, sans-serif`; g.fillText('NOT FOR', W / 2, Hh * 0.45, W * 0.86); g.fillText('STORAGE', W / 2, Hh * 0.84, W * 0.90); }, { pxPerM: 7000 }); st.position.set(-0.0130, hh - 0.0350, SHEET + 0.0002); H.door.add(st); }      // in the middle of its upper edge (3060)
  const B = new THREE.Group(); B.name = 'plumbingBay'; B.scale.setScalar(G); H.tub.add(B);
  const D = drain(B); tankAndWalls(B); const ctl = controller(B), wl = water(B), pu = pump(B), ab = sensorNode(B); lamp = bayLamp(B); lamp.fx.setDim(0);
  const pex5 = { front: ['plumbing.frontValve', 'PEX valve, front line'], riser: ['plumbing.riserValve', 'PEX valve under the capped riser'], hot: ['plumbing.hotValve', 'PEX valve, hot line (red)'], suction: ['plumbing.suctionValve', 'PEX valve, pump inlet (blue)'], drain: ['plumbing.drainValve', 'Low-point drain (blue)'] };
  const moving = [D.bh, D.gh, pu.P, ...Object.values(wl.H)];
  relight(B); markDynamic(moving, ab.ledMat, ctl.ledMat);

  const so = OPENINGS.utilities.sewerOutlet, sewer = sewerOutlet(group, [so.x, so.y, so.z]), outlet = sewer.outlet;   // straight under the 3" drain

  let hoseOn = false, tt = 0;
  const z0 = D.bh.position.z; blackV = new Actuator({ duration: 0.7, ease: ease.inOut, apply: (t) => { D.bh.position.z = z0 + t * 0.074; } });
  greyV = new Actuator({ duration: 0.7, ease: ease.inOut, apply: (t) => { D.gh.position.y = D.gh.userData.y + t * 0.046; } });
  const rush = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 1100 }, { type: 'peaking', frequency: 300, Q: 0.8, gain: 5 }], gain: 0.5, object: outlet, zone: 'outside' });
  // the pump's rattle: brr-brr. Seven strokes a second, always from the start of a stroke, each a short burst of motor buzz (54 Hz and its overtones) and knocking plastic that dies away,
  // carried by the floor it is screwed to, so it is heard all through the camper (user)
  let hiss = 0, ran = false; const rattle = bufferLoop((t) => {
    const p = (t * 7) % 1, env = 0.16 + 0.84 * Math.min(1, p / 0.07) * Math.exp(-p * 2.6), w = 2 * Math.PI * 54 * t; hiss += (Math.random() * 2 - 1 - hiss) * 0.16;
    let b = 0; for (let k = 1; k <= 11; k++) b += Math.sin(w * k + k * k * 0.7) / Math.pow(k, 0.72) * (k % 2 ? 1 : 0.75);
    return Math.tanh((b * 0.36 + hiss * 1.9 + Math.sin(2 * Math.PI * 171 * t) * Math.exp(-p * 9) * 0.7) * env * 0.9) * 0.62; }, 1, { gain: 0.95, object: pu.P, zone: 'any', refDistance: 2.4, rolloff: 0.9 });
  app.onUpdate((dt) => {
    tt += dt;
    const flowing = (blackV.target > 0.5 && sys.black > 0.05) || (greyV.target > 0.5 && sys.grey > 0.05), pr = sys.pumpRunning, on = has12V();
    if (blackV.target > 0.5) dumpTank('black', true, dt);
    if (greyV.target > 0.5) dumpTank('grey', true, dt);
    if (pr && !ran) rattle.restart(); ran = pr;
    rush.setLevel(flowing ? 1 : 0, 0.3); rattle.setLevel(pr ? 1 : 0, pr ? 0.018 : 0.045); if (pr) rattle.setRate(1.07 - 0.13 * sys.pressure);      // it labours as the pressure comes up
    pu.P.position.x = pr ? Math.sin(tt * 190) * 0.0008 : 0;                          // on its rubber feet
    ab.ledMat.emissiveIntensity = (tt % 2) < 0.12 ? 3 : 0; ctl.ledMat.emissiveIntensity = on ? 1.6 : 0; lamp.press(H.hb);
  });
  const needHose = () => (hoseOn ? true : 'Remove the sewer cap and connect the hose first (sewer outlet, rear driver corner)');
  const dump = (id, label, key, name, V, targets) => registerInteractable(targets, {
    id, label, group: 'Water',
    action: () => { playSfx('thunk', outlet, { zone: 'outside', volume: 0.5 }); V.toggle(); },
    state: () => `${V.target > 0.5 ? 'OPEN' : 'Closed'} · ${name} ${sys[key].toFixed(1)} gal`,
    verb: () => (V.target > 0.5 ? 'Push closed' : 'Pull to dump'),
    enabled: () => (V.target > 0.5 ? true : needHose()),
  });
  dump('plumbing.blackValve', 'Black tank dump valve (3")', 'black', 'black', blackV, [...D.bh.userData.parts, ...D.body]);
  dump('plumbing.greyValve', 'Grey tank dump valve', 'grey', 'grey', greyV, [...D.gh.userData.parts, D.gBody]);
  registerInteractable(sewer.targets, {
    id: 'plumbing.sewer', label: 'Sewer outlet', group: 'Water',
    action: () => {
      if (blackV.target > 0.5 || greyV.target > 0.5) { flash('Close both dump valves first!'); return; }
      hoseOn = !hoseOn; sewer.set(hoseOn); playSfx('click', outlet, { zone: 'outside' });
    },
    state: () => (hoseOn ? 'Hose connected' : 'Capped'), verb: () => (hoseOn ? 'Disconnect hose, cap it' : 'Uncap & connect sewer hose'),
  });
  registerInteractable(pu.parts, {
    id: 'plumbing.pump', label: 'Water pump (SHURflo)', group: 'Water',
    action: () => flash(sys.pumpOn ? (sys.pumpRunning ? 'Pump running — a tap is open' : 'Pump is on and holding pressure') : 'Pump is off — switch it on at the monitor panel inside'),
    state: () => (sys.pumpOn ? (sys.pumpRunning ? 'Running' : 'Pressurized') : 'Off'), verb: () => 'Inspect',
  });
  registerInteractable(ab.targets, {
    id: 'plumbing.ab017', label: 'AB01-7 board (yours)', group: 'Water',
    action: () => flash('AB01-7: custom board — heartbeat LED blinking'), state: () => 'On its own battery', verb: () => 'Inspect',
  });
  // the quarter-turn valves on the water lines: handle along the pipe = open; the drain is shut
  for (const [key, [id, label]] of Object.entries(pex5)) {
    const h = wl.H[key], V = new Actuator({ duration: 0.35, value: key === 'drain' ? 0 : 1, ease: ease.inOut, apply: (t) => { h.rotation.y = (1 - t) * Math.PI / 2; } });
    registerInteractable(h.userData.parts, { id, label, group: 'Water', action: () => { playSfx('click', h, { zone: 'outside', volume: 0.6 }); V.toggle(); }, state: () => (V.target > 0.5 ? 'Open' : 'Closed'), verb: () => (V.target > 0.5 ? 'Turn shut' : 'Turn open') });
  }
  return H;
}
