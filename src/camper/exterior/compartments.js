// Exterior compartments and their real contents (photos 5965, 5662, 6070,
// 1370, 8489, 5421, 5813, 8330). The plumbing bay has its own file.
import * as THREE from 'three';
import { CAMPER, OPENINGS, IN } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, lathe, tube, cylinderBetween, roundedRectShape } from '../../core/geom.js';
import { Actuator, Smoother, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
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
import { exteriorShower } from './driver-fittings.js';
import { plumbing } from './plumbing-bay.js';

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
  const H = buildHatch(app, group, s, { id: 'propane', label: 'Propane closet', hinge: 'right', depth: 0.635, r: 0.062, latches: 1, latchPos: [[-w / 2 + 0.043, 0.005]], box, back: 'stamped', flangeGrow: 0.048, ledge: 0.0058,
    beforeToggle: (act) => { if (act.target > 0.5 && trayRef && trayRef.target > 0.5) { trayRef.close(); setTimeout(() => act.close(), 1400); return false; } return true; },
    louvered: [-1, 1].flatMap((k) => [{ w: 0.094, h: 0.087, n: 3, x: k * 0.061, y: h / 2 - 0.082 }, { w: 0.094, h: 0.060, n: 2, x: k * 0.061, y: -h / 2 + 0.050 }]) });
  { // round orange reflector low on the hinge side, two half fields in a rim
    const D = new THREE.Group(); D.position.set(0.090, -0.139, 0.0084); H.door.add(D);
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
function battery(app, group) {
  const s = OC.battery;
  const H = buildHatch(app, group, s, { id: 'battery', label: 'Battery closet', hinge: 'right', depth: 0.5, r: 0.07, flangeGrow: 0.054, back: 'stamped', latchPos: [[-(s.x[1] - s.x[0]) / 2 + 0.045, 0.0]],
    louvered: [{ w: 0.12, h: 0.075, n: 3, x: 0.02, y: 0.115 }, { w: 0.12, h: 0.05, n: 2, x: 0.02, y: -0.12 }] });
  const b = new THREE.Group();
  const grey = new THREE.MeshStandardMaterial({ color: 0x9a9fa5, roughness: 0.5 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x2c3e9e, roughness: 0.4 });
  const body = rbox(0.23, 0.25, 0.48, grey, { r: 0.008 });
  body.position.set(0, -0.02, -0.26); b.add(body);
  const lid = rbox(0.235, 0.025, 0.485, blue, { r: 0.006 }); lid.position.set(0, 0.115, -0.26); b.add(lid);
  // molded handle notch (front face)
  const notch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.01), new THREE.MeshStandardMaterial({ color: 0x80858b, roughness: 0.6 }));
  notch.position.set(0, 0.02, -0.018); b.add(notch);
  const ply = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.015, 0.5), new THREE.MeshStandardMaterial({ color: 0xc8a46a, roughness: 0.9 }));
  ply.position.set(0, -0.153, -0.26); b.add(ply);
  // terminals, bus bars, cables with yellow lugs + NEG labels
  const cu = mat('copper');
  const bus = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.006), cu); bus.position.set(-0.1, 0.16, -0.32); bus.rotation.y = Math.PI / 2; b.add(bus);
  const white = new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.5 });
  const green = new THREE.MeshStandardMaterial({ color: 0x1d7a4a, roughness: 0.5 });
  b.add(tube([[-0.06, 0.13, -0.05], [0.0, 0.16, -0.08], [0.09, 0.15, -0.2], [0.1, 0.08, -0.33]], 0.006, white));
  b.add(tube([[-0.05, 0.13, -0.06], [0.03, 0.18, -0.1], [0.11, 0.14, -0.28]], 0.006, white));
  b.add(tube([[-0.11, 0.2, -0.2], [-0.12, 0.26, -0.1], [-0.08, 0.3, -0.04]], 0.007, green));
  for (const z of [-0.055]) { const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 8), new THREE.MeshStandardMaterial({ color: 0xe6c21a })); lug.position.set(-0.06, 0.135, z); lug.rotation.x = Math.PI / 2; b.add(lug); }
  const neg = labelPlane(0.04, 0.012, (g, W, Hh) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#d0141a'; g.font = `bold ${Hh * 0.8}px Arial`; g.fillText('NEG', 4, Hh * 0.82); }, { pxPerM: 3000 });
  neg.position.set(0.02, 0.165, -0.09); neg.rotation.x = -0.6; b.add(neg);
  b.scale.set(0.78, 0.80, 0.90); b.position.y = -0.032;                      // the case is 18 cm wide, narrower than its opening (5662)
  H.tub.add(relight(b));
  registerInteractable([body, lid], {
    id: 'battery.lifepo4', label: 'LiFePO4 house battery', group: 'Power',
    action: () => flash(`House battery ${Math.round(sys.battery.soc * 100)}% · ${sys.battery.volts.toFixed(2)} V · ${sys.battery.amps >= 0 ? 'charging' : 'discharging'} ${Math.abs(sys.battery.amps).toFixed(1)} A`),
    state: () => `${Math.round(sys.battery.soc * 100)}% · ${sys.battery.volts.toFixed(1)} V`, verb: () => 'Check',
  });
  return H;
}

// ---------------------------------------------------------------------------
function fridgeAccess(app, group) {
  const s = OC.fridgeAccess;
  const H = buildHatch(app, group, s, { id: 'fridgeAccess', label: 'Fridge access vent', hinge: 'top', depth: 0.11, r: 0.06, flangeGrow: 0.054, latches: 1, cutDepth: 0.025, back: 'stamped',
    louvered: [-1, 0, 1].map((k) => ({ w: 0.112, h: 0.31, n: 14, x: k * 0.122, y: 0.028 })) });
  const w = H.w, h = H.h;
  const blk = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.7, metalness: 0.3 });
  // condenser coil + fins
  const fins = new THREE.Group();
  for (let i = 0; i < 20; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.002, 0.05), blk); f.position.set(0.08, h / 2 - 0.08 - i * 0.008, -0.07); fins.add(f); }
  H.tub.add(fins);
  const coilPath = [];
  for (let i = 0; i < 9; i++) coilPath.push([-0.12 + (i % 2) * 0.09, h / 2 - 0.05 - i * 0.03, -0.07]);
  H.tub.add(tube(coilPath, 0.006, blk, { segments: 80 }));
  // boiler / flue tube (silver) + burner box with sight hole and flame
  const flue = cylinderBetween([-0.03, -h / 2 + 0.06, -0.06], [-0.03, h / 2 - 0.02, -0.06], 0.016, mat('steelGalv'));
  H.tub.add(flue);
  const burner = rbox(0.08, 0.06, 0.04, mat('steelGalv'), { r: 0.004 }); burner.position.set(-0.03, -h / 2 + 0.07, -0.05); H.tub.add(burner);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x4f7dff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = markDynamic(new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.028, 10), flameMat));
  flame.position.set(-0.03, -h / 2 + 0.07, -0.028); H.tub.add(flame);
  const ebox = rbox(0.1, 0.08, 0.04, new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5 }), { r: 0.004 }); ebox.position.set(0.11, -h / 2 + 0.07, -0.06); H.tub.add(ebox);
  const pink = new THREE.Mesh(new THREE.CircleGeometry(0.008, 12), new THREE.MeshStandardMaterial({ color: 0xff5fa8 })); pink.position.set(0.13, -h / 2 + 0.09, -0.039); H.tub.add(pink);
  const outlet = rbox(0.045, 0.075, 0.012, mat('plasticWhite'), { r: 0.004 }); outlet.position.set(-0.15, 0.02, -0.07); H.tub.add(outlet);
  const plug = rbox(0.03, 0.03, 0.03, new THREE.MeshStandardMaterial({ color: 0x0f0f0f }), { r: 0.006 }); plug.position.set(-0.15, 0.03, -0.05); H.tub.add(plug);
  H.tub.add(tube([[-0.15, 0.05, -0.04], [-0.08, 0.1, -0.03], [0.0, 0.04, -0.04], [0.06, 0.1, -0.05], [0.1, 0.0, -0.06]], 0.005, new THREE.MeshStandardMaterial({ color: 0x0d0d0d })));
  const cover = rbox(0.09, 0.14, 0.02, mat('steelGalv'), { r: 0.004 }); cover.position.set(0.15, 0.02, -0.05); H.tub.add(cover);
  const caution = labelPlane(0.07, 0.03, (g, W, Hh) => { g.fillStyle = '#f2c21b'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#111'; g.font = `bold ${Hh * 0.35}px Arial`; g.fillText('CAUTION', 4, Hh * 0.45); g.font = `${Hh * 0.22}px Arial`; g.fillText('HOT SURFACES', 4, Hh * 0.82); }, { pxPerM: 3000 });
  caution.position.set(0.15, -0.02, -0.039); H.tub.add(caution);
  const lbl = labelPlane(0.08, 0.05, (g, W, Hh) => { g.fillStyle = '#ddd'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#222'; g.font = `bold ${Hh * 0.18}px Arial`; g.fillText('DOMETIC', 6, Hh * 0.25); g.font = `${Hh * 0.12}px Arial`; g.fillText('2-WAY  LP / 120V', 6, Hh * 0.5); g.fillText('6.3 cu ft', 6, Hh * 0.72); }, { pxPerM: 2400 });
  lbl.position.set(0.11, -h / 2 + 0.07, -0.039); H.tub.add(lbl);
  relight(H.tub);
  let tt = 0;
  app.onUpdate((dt) => { tt += dt; flame.scale.set(1 + Math.sin(tt * 31) * 0.08, 0.85 + Math.sin(tt * 17) * 0.15 + Math.sin(tt * 41) * 0.05, 1); });
  return H;
}

// ---------------------------------------------------------------------------
function generator(app, group) {
  const s = OC.generator;
  const H = buildHatch(app, group, s, { id: 'generator', label: 'Generator cubby', hinge: 'top', depth: 0.58, r: 0.055, latches: 2, openAngle: 1.45, flangeGrow: 0.050,      // frame 2.5 cm wide: it stays on the flat of the wall, clear of the box's rounded edges (2824; user)
    latchPos: [-0.25, 0.26].map((k) => [k * (s.x[1] - s.x[0]), -(s.y[1] - s.y[0]) / 2 + 0.045]) });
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
function waterHeater(app, group) {
  const s = OC.waterHeater;
  const yMid = (s.y[0] + s.y[1]) / 2; // the box stays under the front bench seat (y 1.925)
  const H = buildHatch(app, group, s, { id: 'waterHeater', label: 'Water heater door (Suburban)', hinge: 'bottom', depth: 0.42, r: 0.03, latches: 1, box: { y0: 1.612 - yMid, y1: 1.80 - yMid }, flangeGrow: 0.014, flangeWidth: 0.012, gasketMat: mat('hatchPlastic'),
    latchPos: [[0.02, (s.y[1] - s.y[0]) / 2 - 0.035]], openAngle: 1.62, insideZ: -0.0128,
    louvered: { w: 0.1, h: 0.1, n: 5, x: -(s.x[1] - s.x[0]) / 2 + 0.09, y: 0.04 } });
  const w = H.w, h = H.h, T = H.tub;
  // mesh grille on the door (right part) + instruction plate on the inner face (photos 3061/3062)
  const meshG = labelPlane(0.17, 0.13, (g, W, Hh) => { g.fillStyle = '#3a3a3a'; g.fillRect(0, 0, W, Hh); g.strokeStyle = '#b9bab6'; g.lineWidth = 3; for (let i = 0; i < W; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, Hh); g.stroke(); } for (let j = 0; j < Hh; j += 10) { g.beginPath(); g.moveTo(0, j); g.lineTo(W, j); g.stroke(); } }, { pxPerM: 1500 });
  meshG.position.set(0.07, 0.035, 0.013); H.door.add(meshG);
  const plate = labelPlane(w - 0.08, h * 0.42, (g, W, Hh) => { g.fillStyle = '#d8d6cf'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#c8161d'; g.fillRect(W * 0.35, Hh * 0.08, W * 0.3, Hh * 0.1); g.fillStyle = '#222'; g.font = `${Hh * 0.06}px Arial`; for (let i = 0; i < 9; i++) g.fillText('FOR YOUR SAFETY READ BEFORE LIGHTING — SUBURBAN SW6DE ' + '. '.repeat(i), 6, Hh * (0.28 + i * 0.075)); }, { pxPerM: 1800 });
  plate.rotation.set(0, Math.PI, Math.PI); plate.position.set(0, -h * 0.2, -0.0135);   // reads upright on the lowered door (3062)
  H.door.add(plate);
  const fTop = 1.9 - yMid, fBot = -h / 2 + 0.015;
  const face = rbox(w - 0.03, fTop - fBot, 0.01, new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.5 }), { r: 0.006 });
  face.position.set(0, (fTop + fBot) / 2, -0.06); T.add(face);
  // burner tube opening with flame
  const tubeHole = new THREE.Mesh(new THREE.CircleGeometry(0.035, 24), new THREE.MeshStandardMaterial({ color: 0x060606 }));
  tubeHole.position.set(-0.08, 0.04, -0.054); T.add(tubeHole);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.005, 8, 24), mat('steelGalv')); ring.position.copy(tubeHole.position); T.add(ring);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x5a88ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), flameMat); flame.position.set(-0.08, 0.04, -0.053); T.add(flame);
  markDynamic(flame, flameMat);
  const flame2 = new THREE.Mesh(new THREE.CircleGeometry(0.018, 16), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame2.position.set(-0.08, 0.04, -0.052); T.add(flame2);
  markDynamic(flame2, flame2.material);
  // anode plug, relief valve, gas valve box, element cover
  const anode = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 6), mat('brass'));
  anode.rotation.x = Math.PI / 2; anode.position.set(0.1, -0.08, -0.04); T.add(anode);
  const prv = new THREE.Group();
  prv.add(cylinderBetween([0, 0, 0], [0, 0, 0.05], 0.012, mat('brass')));
  const lever = rbox(0.008, 0.05, 0.004, mat('brass'), { r: 0.001 }); lever.position.set(0, 0.02, 0.05); prv.add(lever);
  prv.position.set(0.12, 0.075, -0.06); T.add(prv);
  const valve = rbox(0.07, 0.06, 0.04, new THREE.MeshStandardMaterial({ color: 0x252525 }), { r: 0.004 }); valve.position.set(-0.1, -0.08, -0.033); T.add(valve);
  const elec = rbox(0.06, 0.05, 0.025, mat('plasticGrey'), { r: 0.004 }); elec.position.set(0.02, -0.08, -0.04); T.add(elec);
  const lbl = labelPlane(0.1, 0.045, (g, W, Hh) => { g.fillStyle = '#f1efe9'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#123f8c'; g.font = `bold ${Hh * 0.24}px Arial`; g.fillText('SUBURBAN', 5, Hh * 0.3); g.fillStyle = '#222'; g.font = `${Hh * 0.15}px Arial`; g.fillText('SW6DE  6 gal', 5, Hh * 0.55); g.fillText('GAS / ELECTRIC', 5, Hh * 0.8); }, { pxPerM: 2600 });
  lbl.position.set(0.04, 0.06, -0.054); T.add(lbl);
  relight(T);
  const roar = noiseLoop({ type: 'brown', filters: [{ type: 'lowpass', frequency: 700 }, { type: 'peaking', frequency: 120, Q: 1.2, gain: 6 }], gain: 0.4, object: face, zone: 'outside', refDistance: 1 });
  let tt = 0;
  app.onUpdate((dt) => {
    tt += dt;
    const on = sys.waterHeater.burning;
    const f = on ? 0.75 + Math.sin(tt * 23) * 0.12 + Math.sin(tt * 51) * 0.08 : 0;
    flameMat.opacity = f; flame2.material.opacity = f * 0.6; // (flame2 marked dynamic at build)
    roar.setLevel(on ? 1 : 0, 0.4);
  });
  registerInteractable([face, tubeHole, ring], {
    id: 'waterHeater.unit', label: 'Suburban water heater', group: 'Water',
    action: () => flash(`Water heater ${Math.round(sys.waterHeater.tempF)}°F · gas ${sys.waterHeater.gas ? 'ON' : 'off'} · electric ${sys.waterHeater.electric ? 'ON' : 'off'} — switches are inside, kitchen cabinet face`),
    state: () => `${Math.round(sys.waterHeater.tempF)}°F${sys.waterHeater.burning ? ' · burner lit' : ''}`, verb: () => 'Inspect',
  });
  registerInteractable([prv], {
    id: 'waterHeater.prv', label: 'Pressure-relief valve', group: 'Water',
    action: () => { lever.rotation.x = -0.8; playSfx('whoosh', prv, { zone: 'outside', volume: 0.5 }); setTimeout(() => { lever.rotation.x = 0; }, 900); },
    state: () => '', verb: () => 'Lift lever (test)',
  });
  return H;
}

// ---------------------------------------------------------------------------
function underStairs(app, group) {
  const s = OC.underStairs;
  let trayRef = null;
  const H = buildHatch(app, group, s, { id: 'underStairs', label: 'Under-stairs storage hatch', hinge: 'top', depth: 1.44, r: 0.056, latchPos: [[-0.2205, -0.0905], [0.2195, -0.0905]], openAngle: 1.45, back: 'smooth', thin: true,      // two cam locks well in from the lid's ends (5813, 8330, 3058)
    beforeToggle: (act) => {
      if (act.target < 0.5 && app.devices['step.removable']?.onBumper?.()) { flash('Remove the 3rd step first'); return false; }
      if (act.target < 0.5 && app.devices['rear.steps']?.folded?.()) { flash('Fold the rear steps down first'); return false; }          // folded up they lie on the deck, in the hatch's way
      const st = app.devices['step.removable']; if (act.target < 0.5 && st?.moving?.()) { const t = setInterval(() => { if (st.moving()) return; clearInterval(t); if (!st.onBumper()) act.open(); }, 60); return false; }      // the lid waits until the step is out of its way
      if (act.target > 0.5 && trayRef && trayRef.target > 0.5) { trayRef.close(); setTimeout(() => act.close(), 2000); return false; }
      return true;
    } });
  app.devices.underStairs = { blocking: () => H.act.target > 0.5 || (trayRef && trayRef.target > 0.5) };
  const w = H.w, h = H.h;
  // the lid: a thin plate with a raised middle; under the passenger-side lock a white moulded tab to lift it by (5813, 3058)
  { const a = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRectShape(w - 0.052, h - 0.052, 0.036), { depth: 0.0006, bevelEnabled: true, bevelThickness: 0.0009, bevelSize: 0.0012, bevelOffset: -0.0012, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, 0.0110), mat('hatchPlastic')); a.receiveShadow = true; H.door.add(a);
    const t = new THREE.Shape(); t.moveTo(-0.0110, 0); t.lineTo(0.0110, 0); t.quadraticCurveTo(0.0095, -0.0120, 0.0070, -0.0235); t.lineTo(-0.0070, -0.0235); t.quadraticCurveTo(-0.0095, -0.0120, -0.0110, 0); const g = new THREE.ExtrudeGeometry(t, { depth: 0.0030, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 1, curveSegments: 6 }), P = g.attributes.position;
    for (let k = 0; k < P.count; k++) P.setZ(k, P.getZ(k) + 0.0010 + 0.0090 * Math.sin(Math.min(1, -P.getY(k) / 0.020) * 1.35)); g.computeVertexNormals(); const tab = new THREE.Mesh(g, mat('plasticWhite')); tab.position.set(0.2195, -h / 2 + 0.0280, 0.0125); tab.castShadow = true; H.door.add(tab); }
  // moulded tub, 1.40 m long, in the passenger half of the hold (3058, 3059): walls leaning in toward the bottom, a rolled rim all round, a loop of black webbing to pull it by. Slid out it tips
  // until it lies on the front edge of the deck and its end hangs 14 cm lower
  const LEN = 1.40, TH = 0.175, X0 = 0.1465, sill = -h / 2 + 0.012, OUT = 1.31, TILT = 0.125, EDGE = 0.548, deckY = CAMPER.bumper.topY + 0.004 - (s.y[0] + 0.012);
  const P = markDynamic(new THREE.Group()), T = markDynamic(new THREE.Group()); P.position.y = sill; H.tub.add(P); P.add(T);
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x36373a, roughness: 0.6 }), web = new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.95, side: THREE.DoubleSide });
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
  // in it a coiled black power cable (3059). The driver half is empty hold with an upright post a little way in (3058)
  { const p = []; for (let k = 0; k <= 84; k++) { const a = k / 84 * Math.PI * 7, e = 1 + 0.06 * Math.sin(a * 0.83); p.push(new THREE.Vector3(X0 + Math.cos(a) * 0.145 * e, 0.022 + k / 84 * 0.040 + 0.010 * Math.sin(a * 2.3), -0.62 + Math.sin(a) * 0.225 * e)); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 150, 0.0068, 7), new THREE.MeshStandardMaterial({ color: 0x141415, roughness: 0.6 })); m.castShadow = m.receiveShadow = true; T.add(m); }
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
