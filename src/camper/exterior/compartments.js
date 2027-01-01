// Exterior compartments and their real contents (photos 5965, 5662, 6070,
// 1370, 8489, 5421, 5813, 8330). The plumbing bay has its own file.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, lathe } from '../../core/geom.js';
import { Actuator, Smoother, ease } from '../../core/anim.js';
import { activate, registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, toneLoop, playSfx } from '../../core/audio.js';
import { sys } from '../../core/systems.js';
import { buildHatch } from './hatch.js';
import { labelPlane, roundQuad, ringLoft } from './util.js';
import { softEdges } from './rear-steps.js';
import { markDynamic } from './merge.js';
import { hondaEU2200i } from './generator.js';
import { cylinder20lb } from './lp-tank.js';
import { pan, holdDown, slide, regulator, hoseTube } from './lp-rack.js';
import { relight, boxMat } from './hatch-light.js';
import { exteriorShower } from './shower.js';
import { plumbing } from './plumbing-bay.js';
import { waterHeater } from './water-heater.js';
import { battery } from './battery.js';
import { fridgeAccess } from './fridge-back.js';
import { trayGoods } from './tray-goods.js';

const OC = OPENINGS.compartments;

// ---------------------------------------------------------------------------
// Propane closet (photo 5965 open; 2824, 9458, 5546, 1370, 1957 shut). Cylinders: lp-tank.js, tray and regulator: lp-rack.js.
function propane(app, group) {
  // The door as it measures in 5965, 2824 and 9458 against the vinyl swoosh above it: opening 36 × 52 cm, its lower edge 4 cm above the wall's.
  const s = OC.propane;
  let trayRef = null;
  // The sealed locker sits inside the kitchen base: its box stops 4 mm short
  // of the forward base drawer and under the forward drawer's box (top 2.146).
  const ac = (s.x[0] + s.x[1]) / 2, yc = (s.y[0] + s.y[1]) / 2, w = s.x[1] - s.x[0], h = s.y[1] - s.y[0];
  const box = { x0: 0.903 - ac, x1: 1.232 - ac, y0: 1.5922 - yc, y1: 2.146 - yc };
  const H = buildHatch(app, group, s, { id: 'propane', label: 'Propane closet', hinge: 'right', depth: 0.635, r: 0.062, latches: [{ x: -w / 2 + 0.044, y: 0, tee: true, turn: Math.PI / 2 }], box, back: 'stamped', flangeGrow: 0.048, ledge: 0.0058, hingeLen: 0.75,
    beforeToggle: (act) => { if (act.target > 0.5 && trayRef && trayRef.target > 0.5) { trayRef.close(); setTimeout(() => act.close(), 1400); return false; } return true; },
    louvres: [-1, 1].flatMap((k) => [{ x: k * 0.058, lip: h / 2 - 0.0473, w: 0.089, n: 3, p: 0.0294, hood: 0.0165 }, { x: k * 0.058, lip: -h / 2 + 0.0673, w: 0.089, n: 2, p: 0.0297, hood: 0.0165 }]) });
  { // round orange reflector low on the hinge side, two half fields in a rim
    const D = new THREE.Group(); D.position.set(0.084, -0.133, 0.0110); H.door.add(D);
    const rim = lathe([[0, 0], [0.0285, 0], [0.0285, 0.0032], [0.0268, 0.0046], [0.0256, 0.0042], [0, 0.0042]], mat('amberLens'), { segments: 40 }); rim.rotation.x = Math.PI / 2; D.add(rim);
    const lens = labelPlane(0.0512, 0.0512, (g, W, Hh) => { g.beginPath(); g.arc(W / 2, Hh / 2, W / 2 - 1, 0, 7); g.clip(); g.fillStyle = '#e8590a'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#c9430a'; g.fillRect(W / 2, 0, W / 2, Hh); g.strokeStyle = 'rgba(255,176,90,0.45)'; g.lineWidth = 1; for (let i = -W; i < W; i += 7) for (const d of [1, -1]) { g.beginPath(); g.moveTo(i, d > 0 ? 0 : Hh); g.lineTo(i + W, d > 0 ? Hh : 0); g.stroke(); } g.fillStyle = 'rgba(120,34,0,0.7)'; g.fillRect(W / 2 - 1.5, 0, 3, Hh); }, { pxPerM: 4000 });
    lens.position.z = 0.0046; D.add(lens);
  }
  // Tray frame: x forward, y up from the pan, z out. The two axes lie in line behind the door.
  const T = markDynamic(new THREE.Group()); H.tub.add(T);
  const tx = 0.0125, yPan = 1.6245 - yc, zA = -0.4775, zB = -0.1585, zm = (zA + zB) / 2;
  const tray = new THREE.Group(); tray.position.set(tx, yPan, 0); T.add(tray);
  const P = pan(zA, zB); P.position.x = 0.0015; tray.add(P);
  const tA = cylinder20lb({ seed: 5, open: 177, out: 203 }), tB = cylinder20lb({ seed: 23, open: 173, out: 157 });
  tA.g.position.set(0, 0.0004, zA); tB.g.position.set(0, 0.0004, zB); tray.add(tA.g, tB.g);     // inner (A), outer (B), a finger apart
  const hold = holdDown(0.112, 0.3868); hold.position.z = zm; tray.add(hold);
  const R = regulator(), yR = -0.016; R.g.position.set(0, yR, zm); tray.add(R.g);
  // pigtails: out of the coupling, up and over, back across the shoulder to the regulator (5965)
  const rubber = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.55 });
  for (const [t, z, k] of [[tA, zA, -1], [tB, zB, 1]]) {
    const a = t.tip, b = [R.inlet[0], R.inlet[1] + yR, zm + k * R.inlet[2]], d = t.dir;
    const pig = new THREE.Mesh(hoseTube([[a.x, a.y, z + a.z], [a.x + d.x * 0.014, a.y + 0.006, z + a.z + d.z * 0.014], [-0.112, 0.4215, z + k * 0.060], [-0.122, 0.4060, z + k * 0.084], [-0.118, 0.3800, z + k * 0.090], [-0.108, 0.3690, z + k * 0.066], [-0.105, 0.3705, z + k * 0.018], [-0.104, 0.3630, z - k * 0.036], [b[0], b[1], b[2] + k * 0.016], b], 0.0062, 72, 10), rubber);
    pig.castShadow = true; tray.add(pig);
  }
  const tag = labelPlane(0.030, 0.0135, (g, W, Hh) => { g.fillStyle = '#e4e4e0'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#222'; g.font = `bold ${Hh * 0.30}px Arial`; g.fillText('MAX 350 PSIG', 5, Hh * 0.36); g.font = `${Hh * 0.19}px Arial`; g.fillText('LP-GAS HOSE  CGA 8.1', 5, Hh * 0.62); g.fillText('TYPE III  1/4 IN  ULC', 5, Hh * 0.86); }, { pxPerM: 5000 });
  tag.geometry = new THREE.CylinderGeometry(0.0066, 0.0066, 0.024, 16, 1, true); tag.rotation.x = Math.PI / 2; tag.position.set(-0.1052, 0.3706, zA - 0.024); tray.add(tag);   // printed band round the hose
  // slides, one on each side wall
  const yS = -0.0108, sl = [slide(box.x0 - tx, -1, yS, -0.622, 0.598), slide(box.x1 - tx, 1, yS, -0.622, 0.598)], mids = markDynamic(new THREE.Group()), rails = new THREE.Group();
  mids.position.set(tx, yPan, 0); rails.position.copy(mids.position); H.tub.add(mids, rails);
  for (const q of sl) { rails.add(q.fixed); mids.add(q.mid); tray.add(q.run); }
  // low-pressure hose: falls from the regulator and trails back along the rear side to the line at the inner end; the tray pulls it out with it
  const hose = markDynamic(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x131415, roughness: 0.62 }))); hose.name = 'lpSupplyHose'; hose.castShadow = true; H.tub.add(hose);
  { const el = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.024, 6), mat('brass')); el.rotation.x = Math.PI / 2; el.position.set(-0.1315, yPan + 0.036, -0.622); H.tub.add(el); }
  const mix = THREE.MathUtils.lerp, layHose = (out) => {
    const x = tx + R.outlet[0], y = yPan + yR, z = zm + out, k = THREE.MathUtils.smoothstep(z, -0.02, 0.13);
    const g = hoseTube([[x, y + R.outlet[1], z], [x - 0.002, y + 0.115, z - 0.002], [mix(-0.126, -0.150, k), y + mix(0.076, 0.050, k), z - mix(0.018, 0.026, k)], [mix(-0.131, -0.160, k), y + mix(0.052, 0.014, k), z - mix(0.066, 0.092, k)], [mix(-0.1315, -0.158, k), y + mix(0.0515, 0.026, k), mix(z - 0.12, z - 0.180, k)], [-0.1315, y + 0.052, mix(z - 0.17, -0.075, k)], [-0.1315, y + 0.052, -0.612]], 0.0100, 64, 10);
    hose.geometry.dispose(); hose.geometry = g;
  };
  relight(T); relight(rails); relight(mids); hose.material = boxMat(hose.material);
  markDynamic(tA.wheel, tB.wheel, R.knob, R.flag);
  const trayAct = new Actuator({ duration: 2.2, ease: ease.inOut, apply: (t) => { T.position.z = t * 0.56; mids.position.z = t * 0.28; layHose(t * 0.56); } });
  trayRef = trayAct;
  const vA = new Actuator({ duration: 0.8, ease: ease.inOut, apply: (t) => { tA.wheel.rotation.y = t * Math.PI * 3; } });
  const vB = new Actuator({ duration: 0.8, ease: ease.inOut, apply: (t) => { tB.wheel.rotation.y = t * Math.PI * 3; } });
  vA.set(sys.propane.valveA ? 1 : 0, { instant: true }); vB.set(sys.propane.valveB ? 1 : 0, { instant: true });
  registerInteractable([P, tA.body, tB.body, ...tA.shell, ...tB.shell], {
    id: 'propane.tray', label: 'Propane sliding tray (2 × 20 lb)', group: 'Compartments',
    action: () => { playSfx('drawer', H.root, { zone: 'outside' }); trayAct.toggle(); },
    state: () => (trayAct.target > 0.5 ? 'Out' : 'In'), verb: () => (trayAct.target > 0.5 ? 'Slide in' : 'Slide out'),
    enabled: () => (H.act.target > 0.5 ? true : 'Open the propane closet door first'),
  });
  const valveEntry = (id, label, cyl, act, key) => registerInteractable([cyl.wheel, cyl.valve], {
    id, label, group: 'Compartments',
    action: () => { sys.propane[key] = !sys.propane[key]; act.set(sys.propane[key] ? 1 : 0); playSfx('click', H.root, { zone: 'outside' }); },
    state: () => `${sys.propane[key] ? 'Open' : 'Closed'} · ${Math.round(sys.propane[key === 'valveA' ? 'a' : 'b'] * 100)}%`,
    verb: () => (sys.propane[key] ? 'Close valve' : 'Open valve'),
    enabled: () => (H.act.target > 0.5 ? true : 'Open the propane closet door first'),
  });
  valveEntry('propane.valveA', 'Propane cylinder A (inner) valve', tA, vA, 'valveA');
  valveEntry('propane.valveB', 'Propane cylinder B (outer) valve', tB, vB, 'valveB');
  registerInteractable([R.body, R.dial, R.cap, R.knob, R.window, R.flag], {
    id: 'propane.regulator', label: 'Auto-changeover regulator', group: 'Compartments',
    action: () => { sys.propane.active = sys.propane.active === 'a' ? 'b' : 'a'; playSfx('click', H.root, { zone: 'outside' }); },
    state: () => `Supplying from ${sys.propane.active.toUpperCase()} · indicator ${indicatorGreen() ? 'green' : 'red'}`,
    verb: () => 'Switch supply cylinder',
  });
  const indicatorGreen = () => { const p = sys.propane; return (p.active === 'a' ? p.a : p.b) > 0.01 && (p.active === 'a' ? p.valveA : p.valveB); };
  const lever = new Smoother(sys.propane.active === 'a' ? 1 : 0, 9);                    // the lever points at the cylinder in service (A = inner, −z)
  app.onUpdate((dt) => { R.flag.material.color.setHex(indicatorGreen() ? 0x20a040 : 0xc02020); lever.target = sys.propane.active === 'a' ? 1 : 0; R.knob.rotation.y = lever.tick(dt) * Math.PI; });
  return H;
}

// ---------------------------------------------------------------------------
function generator(app, group) {
  const s = OC.generator;
  const H = buildHatch(app, group, s, { id: 'generator', label: 'Generator cubby', hinge: 'top', depth: 0.58, r: 0.055, openAngle: 1.45, flangeGrow: 0.050,      // frame 2.5 cm wide: it stays on the flat of the wall, clear of the box's rounded edges (2824; user)
    latches: [{ x: -0.25, tee: true, turn: 0.12 }, { x: 0.26 }].map((l) => ({ ...l, x: l.x * (s.x[1] - s.x[0]), y: -(s.y[1] - s.y[0]) / 2 + 0.045 })) });
  const gen = hondaEU2200i();                                       // stands lengthwise in the cubby, its control face looking out (user)
  markDynamic(gen.g);
  const inPos = new THREE.Vector3(0, -H.h / 2 + 0.005, -0.31);
  gen.g.position.copy(inPos);
  H.tub.add(gen.g);
  // ground spot (beside the rear bumper, like photo 8330)
  const groundWorld = new THREE.Vector3(CAMPER.rearWallX - 0.9, 0.0, 1.7), spot = new THREE.Vector3();
  let running = false, ecoOn = true;
  const knobTurn = new Smoother(0, 10), rpm = new Smoother(0, 1.6);
  let engine = null, roar = null;
  const ensureAudio = () => {
    if (engine) return;
    engine = toneLoop({ type: 'sawtooth', frequency: 56, gain: 0.16, filter: { type: 'lowpass', frequency: 520, Q: 1.2 }, object: gen.g, zone: 'outside', refDistance: 1.6 });
    roar = noiseLoop({ type: 'brown', filters: [{ type: 'lowpass', frequency: 900 }, { type: 'peaking', frequency: 180, Q: 1, gain: 6 }], gain: 0.45, object: gen.g, zone: 'outside', refDistance: 1.6 });
  };
  const outside = new Actuator({
    duration: 2.2, ease: ease.inOut,
    apply: (t) => {
      // arc from cubby to ground
      app.camper.updateMatrixWorld();
      const inW = H.tub.localToWorld(inPos.clone());
      const land = app.site || app.camper; land.updateMatrixWorld(); if (gen.g.parent !== land && t > 0.001) spot.copy(app.camper.localToWorld(groundWorld.clone())), spot.y = app.drive?.on ? app.drive.floor(spot.x, 0, spot.z) : 0;      // it stands on the ground there is, and stays there
      const p = inW.clone().lerp(spot, t);
      p.y += Math.sin(t * Math.PI) * 0.45;
      if (t < 0.001) { if (gen.g.parent !== H.tub) { H.tub.add(gen.g); } gen.g.position.copy(inPos); gen.g.rotation.set(0, 0, 0); return; }
      if (gen.g.parent !== land) land.add(gen.g);
      gen.g.position.copy(land.worldToLocal(p));
      gen.g.rotation.set(0, t * 0.6, 0);
    },
  });
  const start = () => {
    ensureAudio(); running = true; sys.generatorRunning = true; playSfx('whoosh', gen.g, { zone: 'outside' });
  };
  const stop = () => { running = false; sys.generatorRunning = false; };
  /** for the cord (utilities.js) and for setting off (drive/drive.js) */
  app.devices.honda = {
    onGround: () => outside.target > 0.5 && outside.raw > 0.999, away: () => outside.target > 0.5 || outside.raw > 0.001, running: () => running,
    async out() { if (H.act.target < 0.5) { activate('hatch.generator'); await new Promise((r) => setTimeout(r, 900)); } if (H.act.target < 0.5) return false; outside.open(); for (let i = 0; i < 80 && !this.onGround(); i++) await new Promise((r) => setTimeout(r, 60)); return this.onGround(); },
    async in() { stop(); if (H.act.target < 0.5) { activate('hatch.generator'); await new Promise((r) => setTimeout(r, 900)); } outside.close(); await new Promise((r) => setTimeout(r, 2400)); if (outside.target < 0.5 && H.act.target > 0.5) activate('hatch.generator'); }, home() { stop(); outside.set(0, { instant: true }); },
    /** where the plug goes in, and which way it faces, in the world */
    outlet(at, dir) { gen.jig.updateWorldMatrix(true, false); at.copy(gen.outlet).applyMatrix4(gen.jig.matrixWorld); dir.set(0, 0, 1).transformDirection(gen.jig.matrixWorld); },
  };
  app.onUpdate((dt, t) => {
    rpm.target = running ? 1 : 0;
    const r = rpm.tick(dt);
    if (engine) {
      engine.setLevel(r * (0.9 + Math.sin(t * 3.1) * 0.05));
      engine.setFreq((ecoOn ? 48 : 58) + r * 10 + Math.sin(t * 0.7) * 1.2);
      roar.setLevel(r);
    }
    gen.lamps.output.emissiveIntensity = running && r > 0.5 ? 2.2 : 0; gen.lamps.oil.emissiveIntensity = running && r < 0.35 ? 2 : 0;      // the oil lamp blinks on while it starts
    knobTurn.target = running ? 1 : 0; gen.knob.rotation.z = -knobTurn.tick(dt) * 1.2 + 0.6; gen.eco.rotation.y = ecoOn ? -0.22 : 0.22;
    gen.jig.position.x = running ? Math.sin(t * 120) * 0.0008 : 0;
  });
  registerInteractable(gen.eco.children, {
    id: 'generator.eco', label: 'Generator eco throttle', group: 'Power',
    action: () => { ecoOn = !ecoOn; playSfx('switch', gen.g, { zone: 'outside', volume: 0.4 }); },
    state: () => (ecoOn ? 'On' : 'Off'), verb: () => (ecoOn ? 'Turn off' : 'Turn on'),
    enabled: () => (H.act.target > 0.5 || outside.target > 0.5 ? true : 'Open the generator cubby first'),
  });
  const parts = []; gen.jig.traverse((o) => { if (o.isMesh && !gen.eco.children.includes(o)) parts.push(o); });
  registerInteractable(parts, {
    id: 'generator.honda', label: 'Honda EU2200i generator', group: 'Power',
    action: () => (running ? stop() : start()),
    state: () => (running ? (ecoOn ? 'Running (eco throttle)' : 'Running (full speed)') : 'Off') + (outside.target > 0.5 ? ' · on the ground' : ' · in cubby'),
    verb: () => (running ? 'Stop' : 'Pull-start'),
    enabled: () => (H.act.target > 0.5 || outside.target > 0.5 ? true : 'Open the generator cubby first'),
    extra: [{ label: 'Move out/in', action: () => { if (H.act.target < 0.5 && outside.target < 0.5) { flash('Open the generator cubby first'); return; } outside.toggle(); } }],
  });
  return H;
}

// ---------------------------------------------------------------------------
function underStairs(app, group) {
  const s = OC.underStairs;
  let trayRef = null;
  const H = buildHatch(app, group, s, { id: 'underStairs', label: 'Under-stairs storage hatch', hinge: 'top', depth: 1.44, r: 0.056, latches: [-0.2205, 0.2195].map((x) => ({ x, y: -0.0905, pad: false })), hingeLen: 0.84, openAngle: 1.95, back: 'smooth', thin: true, lining: 0x161617,      // two cam locks well in from the lid's ends (5813, 8330, 3058); it lifts well past level (3058)
    beforeToggle: (act) => {
      if (act.target < 0.5 && app.devices['step.removable']?.onBumper?.()) { flash('Remove the 3rd step first'); return false; }
      if (act.target < 0.5 && app.devices['rear.steps']?.folded?.()) { flash('Fold the rear steps down first'); return false; }          // folded up they lie on the deck, in the hatch's way
      const st = app.devices['step.removable']; if (act.target < 0.5 && st?.moving?.()) { const t = setInterval(() => { if (st.moving()) return; clearInterval(t); if (!st.onBumper()) act.open(); }, 60); return false; }      // the lid waits until the step is out of its way
      if (act.target > 0.5 && trayRef && trayRef.target > 0.5) { trayRef.close(); setTimeout(() => act.close(), 2000); return false; }
      return true;
    } });
  app.devices.underStairs = { blocking: () => H.act.target > 0.5 || (trayRef && trayRef.target > 0.5) };
  const w = H.w, h = H.h;
  // under the passenger-side lock a white moulded tab to lift the lid by (5813, 3058)
  { const t = new THREE.Shape(); t.moveTo(-0.0110, 0); t.lineTo(0.0110, 0); t.quadraticCurveTo(0.0095, -0.0120, 0.0070, -0.0235); t.lineTo(-0.0070, -0.0235); t.quadraticCurveTo(-0.0095, -0.0120, -0.0110, 0); const g = new THREE.ExtrudeGeometry(t, { depth: 0.0030, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 1, curveSegments: 6 }), P = g.attributes.position;
    for (let k = 0; k < P.count; k++) P.setZ(k, P.getZ(k) + 0.0010 + 0.0090 * Math.sin(Math.min(1, -P.getY(k) / 0.020) * 1.35)); g.computeVertexNormals(); const tab = new THREE.Mesh(g, mat('plasticWhite')); tab.position.set(0.2195, -h / 2 + 0.0280, 0.0106); tab.castShadow = true; H.door.add(tab); }
  // moulded tub, 1.40 m long, in the passenger half of the hold (3058, 3059): walls leaning in toward the bottom, a rolled rim all round; the loop of black webbing over its end is the handle of the bag in it (tray-goods.js). Slid out it tips
  // until it lies on the front edge of the deck and its end hangs 14 cm lower
  const LEN = 1.40, TH = 0.175, X0 = 0.1465, sill = -h / 2 + 0.012, OUT = 1.31, TILT = 0.125, EDGE = 0.548, deckY = CAMPER.bumper.topY + 0.004 - (s.y[0] + 0.012);
  const P = markDynamic(new THREE.Group()), T = markDynamic(new THREE.Group()); P.position.y = sill; H.tub.add(P); P.add(T);
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x4b4b4c, roughness: 0.6 }), web = new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.95, side: THREE.DoubleSide });
  const at = (y, d) => roundQuad(-LEN / 2 + d, LEN / 2 - d, 0.247 - d, 0.247 - d, Math.max(0.012, 0.040 - d * 0.6), Math.max(0.012, 0.040 - d * 0.6), { arc: 5, side: 1, end: 1 }).map(([a, b]) => [X0 - b, y, a - LEN / 2 - 0.022]), lean = (y) => 0.0235 + 0.0165 * (1 - y / TH);
  const skin = [at(0, 0.20).map(([, y, z]) => [X0, y, z]), at(0, lean(0) + 0.010), at(0.0030, lean(0) + 0.003), at(0.012, lean(0)), at(TH - 0.028, lean(TH - 0.028)), at(TH - 0.028, 0.0030), at(TH - 0.024, 0), at(TH - 0.006, 0), at(TH, 0.0060), at(TH, 0.0200), at(TH - 0.005, 0.0260), at(0.012, lean(0) + 0.0040), at(0.0055, lean(0) + 0.012)];
  const front = new THREE.Mesh(softEdges(ringLoft(skin, { crown: 0, capSteps: 1 }), 0.8), trayMat); front.name = 'underStairsTray'; front.castShadow = front.receiveShadow = true; T.add(front);
  const strap = (() => { const c = new THREE.CatmullRomCurve3([[-0.090, 0.004], [-0.083, -0.030], [-0.060, -0.066], [-0.030, -0.086], [0, -0.092], [0.030, -0.086], [0.060, -0.066], [0.083, -0.030], [0.090, 0.004]].map(([x, y]) => new THREE.Vector3(x, y, 0))), N = 28, pos = [], idx = []; for (let k = 0; k <= N; k++) { const q = c.getPoint(k / N), t = c.getTangent(k / N), e = Math.min(1, (0.004 - q.y) / 0.03); for (const m of [-1, 1]) pos.push(q.x - t.y * m * 0.0190, q.y + t.x * m * 0.0190, -0.010 - 0.012 * (1 - e) + 0.006 * Math.sin(Math.PI * k / N) + m * 0.002); if (k) { const a = k * 2; idx.push(a - 2, a, a - 1, a - 1, a, a + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, web); m.position.set(0.1450, TH - 0.002, 0); m.castShadow = true; T.add(m); return m; })();
  const trayAct = new Actuator({ duration: 1.9, ease: ease.inOut, apply: (t) => { const q = THREE.MathUtils.smoothstep(t, 0.45, 1) * TILT; T.position.z = t * OUT; P.rotation.x = q; P.position.y = sill + Math.max(0, deckY + EDGE * Math.tan(q)); } });
  trayRef = trayAct;
  registerInteractable([front, strap], {
    id: 'underStairs.tray', label: 'Under-stairs slide-out tray', group: 'Compartments',
    action: () => { playSfx('drawer', H.root, { zone: 'outside' }); trayAct.toggle(); },
    state: () => (trayAct.target > 0.5 ? 'Out' : 'In'), verb: () => (trayAct.target > 0.5 ? 'Slide in' : 'Slide out'),
    enabled: () => {
      if (H.act.target < 0.5) return 'Lift the under-stairs hatch first';
      if (app.devices['step.removable']?.onBumper?.()) return 'Remove the 3rd step first';
      if (app.devices['rear.steps']?.folded?.()) return 'Fold the rear steps down first';
      return true;
    },
  });
  T.add(trayGoods({ x0: X0, rim: TH, web }));
  // the driver half is empty hold with an upright post a little way in (3058)
  { const post = rbox(0.045, h - 0.004, 0.090, new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.9 }), { r: 0.002, seg: 1 }); post.position.set(-0.2430, 0, -0.145); H.tub.add(post); }
  return H;
}

export function buildCompartments(app, group) {
  return {
    propane: propane(app, group),
    battery: battery(app, group),
    fridgeAccess: fridgeAccess(app, group),
    generator: generator(app, group),
    plumbing: plumbing(app, group),
    waterHeater: waterHeater(app, group),
    shower: exteriorShower(app, group),
    underStairs: underStairs(app, group),
  };
}
