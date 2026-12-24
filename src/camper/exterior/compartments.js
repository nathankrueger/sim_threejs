// Exterior compartments and their real contents (photos 5965, 5662, 6070,
// 1370, 8489, 5421, 5813, 8330). The plumbing bay has its own file.
import * as THREE from 'three';
import { CAMPER, OPENINGS, IN } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, lathe, tube, cylinderBetween } from '../../core/geom.js';
import { Actuator, Smoother, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, toneLoop, playSfx } from '../../core/audio.js';
import { sys } from '../../core/systems.js';
import { buildHatch } from './hatch.js';
import { labelPlane } from './util.js';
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
  const groundWorld = new THREE.Vector3(CAMPER.rearWallX - 0.9, 0.0, 1.7);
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
      app.root.updateMatrixWorld();
      const inW = H.tub.localToWorld(inPos.clone());
      const p = inW.clone().lerp(groundWorld, t);
      p.y += Math.sin(t * Math.PI) * 0.45;
      if (t < 0.001) { if (gen.g.parent !== H.tub) { H.tub.add(gen.g); } gen.g.position.copy(inPos); gen.g.rotation.set(0, 0, 0); return; }
      if (gen.g.parent !== app.root) app.root.add(gen.g);
      gen.g.position.copy(app.root.worldToLocal(p));
      gen.g.rotation.set(0, t * 0.6, 0);
    },
  });
  const start = () => {
    ensureAudio(); running = true; sys.generatorRunning = true; playSfx('whoosh', gen.g, { zone: 'outside' });
  };
  const stop = () => { running = false; sys.generatorRunning = false; };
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
  const H = buildHatch(app, group, s, { id: 'underStairs', label: 'Under-stairs storage hatch', hinge: 'top', depth: 0.8, r: 0.035, latches: [-1, 1].map((k) => ({ x: k * ((s.z[1] - s.z[0]) / 2 - 0.06), y: -(s.y[1] - s.y[0]) / 2 + 0.05 })), openAngle: 1.3, back: 'smooth',
    beforeToggle: (act) => {
      if (act.target < 0.5 && app.devices['step.removable']?.onBumper?.()) { flash('Remove the 3rd step first'); return false; }
      if (act.target < 0.5 && app.devices['rear.steps']?.folded?.()) { flash('Fold the rear steps down first'); return false; }          // folded up they lie on the deck, in the hatch's way
      if (act.target > 0.5 && trayRef && trayRef.target > 0.5) { trayRef.close(); setTimeout(() => act.close(), 1500); return false; }
      return true;
    } });
  app.devices.underStairs = { blocking: () => H.act.target > 0.5 || (trayRef && trayRef.target > 0.5) };
  const w = H.w, h = H.h;
  // long black plastic tray that slides out rearward over the bumper (photos 3058/3059)
  const T = markDynamic(new THREE.Group()); H.tub.add(T);
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x232425, roughness: 0.7 });
  const tw = w - 0.06, td = 0.74, th = h - 0.07;
  const trayBottom = rbox(tw, 0.012, td, trayMat, { r: 0.004 }); trayBottom.position.set(0, -h / 2 + 0.012, -td / 2 - 0.02); T.add(trayBottom);
  for (const sx of [-1, 1]) { const wall = rbox(0.012, th, td, trayMat, { r: 0.003 }); wall.position.set(sx * (tw / 2), -h / 2 + th / 2 + 0.006, -td / 2 - 0.02); T.add(wall); }
  const front = rbox(tw, th, 0.012, trayMat, { r: 0.003 }); front.position.set(0, -h / 2 + th / 2 + 0.006, -0.02); T.add(front);
  const back = front.clone(); back.position.z = -td - 0.02; T.add(back);
  const strap = tube([[-0.06, -h / 2 + th + 0.01, -0.02], [0, -h / 2 + th + 0.04, -0.01], [0.06, -h / 2 + th + 0.01, -0.02]], 0.006, new THREE.MeshStandardMaterial({ color: 0x0a0a0a }));
  T.add(strap);
  const trayAct = new Actuator({ duration: 1.4, ease: ease.inOut, apply: (t) => { T.position.z = t * 0.62; } });
  trayRef = trayAct;
  registerInteractable([front, strap, trayBottom], {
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
  // sewer hose (corrugated, stored long)
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x7d858c, roughness: 0.55 });
  const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.7, 20, 40, false), hoseMat);
  { const p = hose.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 1 + 0.06 * Math.sin(y * 260); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } hose.geometry.computeVertexNormals(); }
  hose.rotation.x = Math.PI / 2; hose.position.set(-w / 2 + 0.08, -h / 2 + 0.045, -0.42); T.add(hose);
  const fit = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0x1b1b1b })); fit.rotation.x = Math.PI / 2; fit.position.set(-w / 2 + 0.08, -h / 2 + 0.045, -0.06); T.add(fit);
  // wheel chocks (yellow) + leveling blocks (orange)
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe8b81a, roughness: 0.6 });
  for (let i = 0; i < 2; i++) {
    const chock = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 3), yellow);
    chock.rotation.x = Math.PI / 2; chock.position.set(0.05 + i * 0.16, -h / 2 + 0.05, -0.15); T.add(chock);
  }
  const orange = new THREE.MeshStandardMaterial({ color: 0xe0601c, roughness: 0.6 });
  for (let i = 0; i < 4; i++) { const blk = rbox(0.2, 0.04, 0.2, orange, { r: 0.01 }); blk.position.set(w / 2 - 0.15, -h / 2 + 0.025 + i * 0.042, -0.45); T.add(blk); }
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
