// Exterior compartments and their real contents (photos 5965, 5662, 6070,
// 1370, 2701, 8489, 5421, 5813, 8330).
import * as THREE from 'three';
import { CAMPER, OPENINGS, IN } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, lathe, tube, cylinderBetween, roundedRectShape, frameGeometry } from '../../core/geom.js';
import { Actuator, Smoother, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, toneLoop, playSfx } from '../../core/audio.js';
import { sys, dumpTank, has12V } from '../../core/systems.js';
import { buildHatch } from './hatch.js';
import { labelPlane, onWall } from './util.js';
import { createLight } from '../../core/lights.js';
import { markDynamic } from './merge.js';

const OC = OPENINGS.compartments;

// ---------------------------------------------------------------------------
function cylinder20lb(label = 'MANCHESTER') {
  // Standard 20 lb BBQ cylinder (photo 5965): Ø 12.25" (0.311 m), 18.25" overall.
  // Squat black body about as tall as wide, short white domes, slim white
  // collar ring with two hand cut-outs, short white foot ring.
  const g = new THREE.Group();
  const R = 0.311 / 2;
  const yFoot = 0.035, yBody0 = 0.06, yBody1 = 0.36, yTop = 0.405, yCollar = 0.465;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 320;
  const x = c.getContext('2d');
  x.fillStyle = '#121212'; x.fillRect(0, 0, 1024, 320);
  for (const off of [0, 512]) {
    x.fillStyle = '#fff'; x.font = 'bold 66px Arial'; x.fillText(label, off + 52, 96);
    x.fillStyle = '#c8161d'; x.font = 'bold 34px Arial'; x.fillText('TANK', off + 220, 134);
    x.fillStyle = '#fff'; x.font = 'bold 52px Arial'; x.fillText('Grill', off + 200, 206); x.fillText('Cylinder', off + 150, 262);
    x.fillStyle = '#f2f2f2'; x.fillRect(off + 40, 282, 430, 16); x.fillStyle = '#c8161d'; x.fillRect(off + 40, 298, 430, 6);
    x.fillStyle = '#f0c020'; x.beginPath(); x.arc(off + 470, 70, 26, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, yBody1 - yBody0, 48, 1, true), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.35, clearcoat: 0.6 }));
  body.position.y = (yBody0 + yBody1) / 2; body.castShadow = true; g.add(body);
  const white = new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.4, side: THREE.DoubleSide });
  const top = lathe([[R, yBody1], [R * 0.97, yBody1 + 0.022], [R * 0.82, yBody1 + 0.04], [0.06, yTop], [0, yTop + 0.002]].map(([r, y]) => [r, y]), white, { segments: 48 });
  g.add(top);
  const bot = lathe([[0, yFoot - 0.005], [R * 0.8, yFoot], [R * 0.97, yBody0 - 0.012], [R, yBody0]], white, { segments: 48 });
  g.add(bot);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.88, yFoot, 40, 1, true), white); foot.position.y = yFoot / 2; g.add(foot);
  // collar ring with two hand cut-outs
  for (const t0 of [0.35, Math.PI + 0.35]) {
    const arc = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, yCollar - (yTop - 0.015), 24, 1, true, t0, Math.PI - 0.7), white);
    arc.position.y = (yCollar + yTop - 0.015) / 2; g.add(arc);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.006, 6, 24, Math.PI - 0.7), white); lip.rotation.x = Math.PI / 2; lip.rotation.z = -t0 + Math.PI / 2 - (Math.PI - 0.7); lip.position.y = yCollar; g.add(lip);
  }
  // OPD valve inside the collar + triangular handwheel
  const brass = mat('brass');
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.06, 14), brass);
  valve.position.y = yTop + 0.025; g.add(valve);
  const wheel = new THREE.Group();
  const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.014, 3), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5 }));
  wheel.add(tri);
  wheel.position.y = yTop + 0.06; g.add(wheel);
  const outlet = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 10), brass);
  outlet.rotation.z = Math.PI / 2; outlet.position.set(0.035, yTop + 0.02, 0); g.add(outlet);
  return { g, wheel, valve, top: yTop + 0.07, body };
}

function propane(app, group) {
  const s = OC.propane;
  let trayRef = null;
  // The sealed locker sits inside the kitchen base: its box stops 4 mm short
  // of the forward base drawer (x 0.92) and under the countertop (top 2.172).
  // Two Ø0.311 cylinders in line need ≥ 0.32 m clear width and must pass the
  // flange hole, so the box keeps x 0.924–1.244 (photo 5965: snug fit, ~6 cm
  // headroom above the collars).
  const ac = (s.x[0] + s.x[1]) / 2, yc = (s.y[0] + s.y[1]) / 2;
  const box = { x0: 0.924 - ac, x1: 1.244 - ac, y0: -(s.y[1] - s.y[0]) / 2 + 0.008, y1: 2.172 - yc };
  const H = buildHatch(app, group, s, { id: 'propane', label: 'Propane closet', hinge: 'right', depth: 0.635, r: 0.045, latches: 1, latchPos: [[-(s.x[1] - s.x[0]) / 2 + 0.05, -0.02]], box,
    beforeToggle: (act) => { if (act.target > 0.5 && trayRef && trayRef.target > 0.5) { trayRef.close(); setTimeout(() => act.close(), 1400); return false; } return true; },
    louvered: [-1, 1].map((k) => ({ w: 0.105, h: 0.075, n: 3, x: k * 0.062, y: (s.y[1] - s.y[0]) / 2 - 0.085 })) });
  { const am = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.008, 24), mat('amberLens')); am.rotation.x = Math.PI / 2; am.position.set(0.11, -0.2, 0.014); H.door.add(am); }
  // lower vent louvers too (propane lockers vent at the bottom)
  // sliding tray
  const tray = new THREE.Group();
  H.tub.add(tray);
  const tx = 0.0125; // cylinder axis (local x), centred in the flange hole
  tray.position.x = tx;
  const trayW = box.x1 - box.x0 - 0.012;
  const trayPlate = rbox(trayW, 0.012, 0.63, mat('trimAluminum'), { r: 0.003 });
  trayPlate.position.set((box.x0 + box.x1) / 2 - tx, -H.h / 2 + 0.03, -0.318);
  tray.add(trayPlate);
  const lip = rbox(trayW, 0.05, 0.012, mat('trimAluminum'), { r: 0.003 });
  lip.position.set((box.x0 + box.x1) / 2 - tx, -H.h / 2 + 0.05, -0.012); tray.add(lip);
  const pull = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 16, Math.PI), mat('chrome'));
  pull.position.set(0, -H.h / 2 + 0.06, 0.0); pull.rotation.z = Math.PI; tray.add(pull);
  const tA = cylinder20lb(), tB = cylinder20lb();
  const yT = -H.h / 2 + 0.036; // cylinder foot on the tray plate
  tA.g.position.set(0, yT, -0.472); // inner (A)
  tB.g.position.set(0, yT, -0.159); // outer (B) — tanks touching, in line
  tray.add(tA.g, tB.g);
  // two-stage auto-changeover regulator between tanks
  const reg = new THREE.Group();
  const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 24), mat('plasticGrey'));
  rb.rotation.x = Math.PI / 2; reg.add(rb);
  const ind = new THREE.Mesh(new THREE.CircleGeometry(0.018, 20), new THREE.MeshStandardMaterial({ color: 0x20a040, roughness: 0.35 })); // mechanical flag, not a light
  ind.position.z = 0.028; reg.add(ind);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 12), new THREE.MeshStandardMaterial({ color: 0x111111 }));
  knob.rotation.x = Math.PI / 2; knob.position.z = 0.047; reg.add(knob);
  // nests between the two collars (photo 5965), below the countertop
  const yR = yT + 0.43;
  reg.position.set(0, yR, -0.3155);
  reg.rotation.y = Math.PI / 2; // dial + indicator face forward (+x), toward the opened door
  tray.add(reg);
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.6 });
  const yV = yT + 0.425; // POL outlet height
  tray.add(tube([[0.06, yV, -0.472], [0.085, yV + 0.025, -0.41], [0.03, yR - 0.02, -0.345]], 0.007, hoseMat));
  tray.add(tube([[0.06, yV, -0.159], [0.085, yV + 0.025, -0.22], [0.03, yR - 0.02, -0.286]], 0.007, hoseMat));
  tray.add(tube([[-0.03, yR, -0.32], [-0.1, yR + 0.015, -0.42], [-0.13, yR + 0.025, -0.6]], 0.009, hoseMat));

  markDynamic(tray, tA.wheel, tB.wheel, ind.material);
  const trayAct = new Actuator({ duration: 2.2, ease: ease.inOut, apply: (t) => { tray.position.z = t * 0.5; } });
  trayRef = trayAct;
  const vA = new Actuator({ duration: 0.8, ease: ease.inOut, apply: (t) => { tA.wheel.rotation.y = t * Math.PI * 3; } });
  const vB = new Actuator({ duration: 0.8, ease: ease.inOut, apply: (t) => { tB.wheel.rotation.y = t * Math.PI * 3; } });
  vA.set(sys.propane.valveA ? 1 : 0, { instant: true }); vB.set(sys.propane.valveB ? 1 : 0, { instant: true });
  registerInteractable([trayPlate, lip, pull, tA.body, tB.body, tA.g.children[1], tB.g.children[1]], {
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
  registerInteractable([rb, knob, ind], {
    id: 'propane.regulator', label: 'Auto-changeover regulator', group: 'Compartments',
    action: () => { sys.propane.active = sys.propane.active === 'a' ? 'b' : 'a'; playSfx('click', H.root, { zone: 'outside' }); },
    state: () => `Supplying from ${sys.propane.active.toUpperCase()} · indicator ${indicatorGreen() ? 'green' : 'red'}`,
    verb: () => 'Switch supply cylinder',
  });
  const indicatorGreen = () => { const p = sys.propane; return (p.active === 'a' ? p.a : p.b) > 0.01 && (p.active === 'a' ? p.valveA : p.valveB); };
  app.onUpdate(() => { ind.material.color.setHex(indicatorGreen() ? 0x20a040 : 0xc02020); });
  return H;
}

// ---------------------------------------------------------------------------
function battery(app, group) {
  const s = OC.battery;
  const H = buildHatch(app, group, s, { id: 'battery', label: 'Battery closet', hinge: 'right', depth: 0.5, r: 0.07, latchPos: [[-(s.x[1] - s.x[0]) / 2 + 0.045, 0.0]],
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
  b.position.y = -0.0;
  H.tub.add(b);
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
  const H = buildHatch(app, group, s, { id: 'fridgeAccess', label: 'Fridge access vent', hinge: 'top', depth: 0.11, r: 0.06, latches: 1, cutDepth: 0.025,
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
  let tt = 0;
  app.onUpdate((dt) => { tt += dt; flame.scale.set(1 + Math.sin(tt * 31) * 0.08, 0.85 + Math.sin(tt * 17) * 0.15 + Math.sin(tt * 41) * 0.05, 1); });
  return H;
}

// ---------------------------------------------------------------------------
function hondaEU2200i() {
  const g = new THREE.Group();
  const red = new THREE.MeshPhysicalMaterial({ color: 0xc4161c, roughness: 0.32, clearcoat: 0.6 });
  const blk = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
  const L = 0.51, W = 0.29, H = 0.42;
  const shell = new THREE.Shape(); // side profile (x along length, y up), rounded
  shell.moveTo(-L / 2, 0); shell.lineTo(L / 2, 0); shell.lineTo(L / 2, H * 0.72); shell.quadraticCurveTo(L / 2, H * 0.92, L * 0.3, H * 0.95);
  shell.lineTo(-L * 0.3, H * 0.95); shell.quadraticCurveTo(-L / 2, H * 0.92, -L / 2, H * 0.72); shell.closePath();
  const geo = new THREE.ExtrudeGeometry(shell, { depth: W, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4, curveSegments: 10 });
  geo.translate(0, 0, -W / 2);
  const body = new THREE.Mesh(geo, red); body.castShadow = true; body.receiveShadow = true; g.add(body);
  // carry handle
  const handle = rbox(L * 0.62, 0.035, 0.05, blk, { r: 0.012 }); handle.position.set(0, H * 0.98 + 0.03, 0); g.add(handle);
  for (const sx of [-1, 1]) { const p = rbox(0.04, 0.05, 0.05, blk, { r: 0.01 }); p.position.set(sx * L * 0.3, H * 0.97, 0); g.add(p); }
  // control panel (faces +Z)
  const panel = rbox(0.24, 0.13, 0.012, blk, { r: 0.006 }); panel.position.set(-0.06, 0.16, W / 2 + 0.018); g.add(panel);
  const outlets = labelPlane(0.22, 0.11, (c, Wp, Hp) => {
    c.fillStyle = '#1b1b1b'; c.fillRect(0, 0, Wp, Hp);
    c.fillStyle = '#d33'; c.font = `bold ${Hp * 0.12}px Arial`; c.fillText('HONDA', Wp * 0.05, Hp * 0.15);
    c.fillStyle = '#ccc'; c.font = `${Hp * 0.08}px Arial`; c.fillText('EU2200i  INVERTER', Wp * 0.05, Hp * 0.28);
    c.fillStyle = '#bbb'; for (const ox of [0.55, 0.78]) { c.fillRect(Wp * ox, Hp * 0.4, Wp * 0.16, Hp * 0.3); c.fillStyle = '#111'; c.fillRect(Wp * ox + 8, Hp * 0.48, 5, 18); c.fillRect(Wp * ox + 24, Hp * 0.48, 5, 18); c.fillStyle = '#bbb'; }
    c.fillStyle = '#2b2'; c.beginPath(); c.arc(Wp * 0.12, Hp * 0.62, 7, 0, 7); c.fill();
    c.fillStyle = '#ccc'; c.fillText('ECO', Wp * 0.25, Hp * 0.62); c.fillText('OUTPUT', Wp * 0.05, Hp * 0.86);
  }, { pxPerM: 2200, emissive: true });
  outlets.position.set(-0.06, 0.16, W / 2 + 0.025); g.add(outlets);
  const sw = rbox(0.05, 0.03, 0.02, blk, { r: 0.004 }); sw.position.set(0.12, 0.2, W / 2 + 0.02); g.add(sw);
  const recoil = rbox(0.04, 0.025, 0.03, blk, { r: 0.006 }); recoil.position.set(0.17, 0.27, W / 2 + 0.02); g.add(recoil);
  // side vents
  for (let i = 0; i < 7; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.12, 0.006), blk); v.position.set(L / 2 - 0.02 - i * 0.022, 0.2, W / 2 + 0.019); g.add(v); }
  const logo = labelPlane(0.16, 0.05, (c, Wp, Hp) => { c.fillStyle = '#fff'; c.font = `bold ${Hp * 0.8}px Arial`; c.fillText('HONDA', 2, Hp * 0.82); }, { pxPerM: 1600 });
  logo.position.set(0.0, 0.33, W / 2 + 0.021); g.add(logo);
  return { g, body, panel, sw, ledMat: outlets.material };
}

function generator(app, group) {
  const s = OC.generator;
  const H = buildHatch(app, group, s, { id: 'generator', label: 'Generator cubby', hinge: 'top', depth: 0.52, r: 0.05, latches: 2, openAngle: 1.45 });
  const gen = hondaEU2200i();
  const genJig = gen.g.children[0]; // vibrates while running
  markDynamic(gen.g, genJig, gen.ledMat);
  const inPos = new THREE.Vector3(0, -H.h / 2 + 0.005, -0.27);
  gen.g.position.copy(inPos);
  H.tub.add(gen.g);
  // ground spot (beside the rear bumper, like photo 8330)
  const groundWorld = new THREE.Vector3(CAMPER.rearWallX - 0.9, 0.0, 1.7);
  let running = false;
  const rpm = new Smoother(0, 1.6);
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
      engine.setFreq(48 + r * 10 + Math.sin(t * 0.7) * 1.2);
      roar.setLevel(r);
    }
    gen.ledMat.emissiveIntensity = running ? 0.6 : 0;
    if (running) genJig.position.x = Math.sin(t * 120) * 0.0008;
  });
  registerInteractable([gen.body, gen.panel, gen.sw], {
    id: 'generator.honda', label: 'Honda EU2200i generator', group: 'Power',
    action: () => (running ? stop() : start()),
    state: () => (running ? 'Running (eco throttle)' : 'Off') + (outside.target > 0.5 ? ' · on the ground' : ' · in cubby'),
    verb: () => (running ? 'Stop' : 'Pull-start'),
    enabled: () => (H.act.target > 0.5 || outside.target > 0.5 ? true : 'Open the generator cubby first'),
    extra: [{ label: 'Move out/in', action: () => { if (H.act.target < 0.5 && outside.target < 0.5) { flash('Open the generator cubby first'); return; } outside.toggle(); } }],
  });
  return H;
}

// ---------------------------------------------------------------------------
function plumbing(app, group) {
  const s = OC.plumbing;
  let bayLight = null;
  const H = buildHatch(app, group, s, { id: 'plumbing', label: 'Plumbing / valve bay', hinge: 'left', depth: 0.5, r: 0.05, latches: 2,
    latchPos: [[(OC.plumbing.x[1] - OC.plumbing.x[0]) / 2 - 0.05, 0.12], [(OC.plumbing.x[1] - OC.plumbing.x[0]) / 2 - 0.05, -0.12]],
    onMove: (t) => bayLight?.set(t > 0.15) });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('clearLens'));
  dome.rotation.x = -Math.PI / 2; dome.scale.set(1, 0.6, 1); dome.position.set((s.x[1] - s.x[0]) / 2 - 0.06, (s.y[1] - s.y[0]) / 2 - 0.05, -0.08);
  H.tub.add(dome);
  bayLight = createLight({ id: 'ext.plumbingBayLight', label: 'Plumbing bay light', group: 'Lights', parent: H.tub, position: [0.0, (s.y[1] - s.y[0]) / 2 - 0.08, -0.12], kind: 'point', intensity: 0.8, distance: 1.2, lenses: [dome], lensGlow: 4, register: false });
  const w = H.w, h = H.h;
  const T = H.tub;
  const black = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.45 });
  const blueP = new THREE.MeshStandardMaterial({ color: 0x2b6cc4, roughness: 0.45 });
  const redP = new THREE.MeshStandardMaterial({ color: 0xc42b2b, roughness: 0.45 });
  const whiteF = new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.35 });
  // black tank (insulated, fuzzy grey) top-back
  const tank = rbox(w - 0.04, 0.16, 0.3, new THREE.MeshStandardMaterial({ color: 0x8d8f91, roughness: 1 }), { r: 0.01 });
  tank.position.set(0.02, h / 2 - 0.1, -0.33); T.add(tank);
  // 3" black-tank pipe + gate valve with T-handle (pull to open)
  const pipe = cylinderBetween([-0.04, h / 2 - 0.17, -0.24], [-0.04, -0.02, -0.24], 0.045, black); T.add(pipe); // top buried 1 cm in the tank
  const valveBody = rbox(0.13, 0.05, 0.14, black, { r: 0.01 }); valveBody.position.set(-0.04, -0.04, -0.2); T.add(valveBody);
  const blackHandle = new THREE.Group();
  const stem = cylinderBetween([0, 0, 0], [0, 0, 0.13], 0.005, mat('stainless')); blackHandle.add(stem);
  const tBar = rbox(0.09, 0.018, 0.022, black, { r: 0.006 }); tBar.position.z = 0.135; blackHandle.add(tBar);
  blackHandle.position.set(-0.04, -0.04, -0.13); T.add(blackHandle);
  // grey valve (smaller) on the right
  const greyBody = rbox(0.09, 0.04, 0.1, new THREE.MeshStandardMaterial({ color: 0x5c5f63, roughness: 0.5 }), { r: 0.008 });
  greyBody.position.set(0.04, -h / 2 + 0.14, -0.24); T.add(greyBody);
  const greyHandle = new THREE.Group();
  greyHandle.add(cylinderBetween([0, 0, 0], [0, 0, 0.11], 0.004, mat('stainless')));
  const gBar = rbox(0.07, 0.016, 0.02, new THREE.MeshStandardMaterial({ color: 0x777b80, roughness: 0.5 }), { r: 0.005 }); gBar.position.z = 0.115; greyHandle.add(gBar);
  greyHandle.position.set(0.04, -h / 2 + 0.14, -0.19); T.add(greyHandle);
  // SHURflo-style pump on the floor
  const pump = new THREE.Group();
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 20), mat('stainless')); motor.rotation.z = Math.PI / 2; pump.add(motor);
  const head = rbox(0.06, 0.08, 0.08, black, { r: 0.008 }); head.position.x = 0.085; pump.add(head);
  const lbl = labelPlane(0.06, 0.035, (g, W, Hh) => { g.fillStyle = '#eee'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#222'; g.font = `bold ${Hh * 0.22}px Arial`; g.fillText('SHURflo', 4, Hh * 0.3); g.font = `${Hh * 0.15}px Arial`; g.fillText('12 VDC  3.0 GPM', 4, Hh * 0.6); g.fillText('55 PSI', 4, Hh * 0.85); }, { pxPerM: 3000 });
  lbl.position.set(0, 0, 0.036); pump.add(lbl);
  pump.position.set(0.0, -h / 2 + 0.06, -0.38); T.add(pump);
  T.add(tube([[-0.02, -h / 2 + 0.06, -0.33], [-0.0, -h / 2 + 0.12, -0.25], [0.07, -h / 2 + 0.08, -0.15]], 0.004, redP));
  // PEX runs with white fittings + ball valve
  T.add(tube([[-w / 2 + 0.02, -h / 2 + 0.05, -0.1], [0.1, -h / 2 + 0.05, -0.1], [w / 2 - 0.02, -h / 2 + 0.05, -0.1]], 0.007, blueP));
  T.add(tube([[w / 2 - 0.03, -h / 2 + 0.05, -0.1], [w / 2 - 0.03, 0.08, -0.12], [w / 2 - 0.03, h / 2 - 0.05, -0.2]], 0.007, blueP));
  T.add(tube([[w / 2 - 0.06, -h / 2 + 0.1, -0.13], [w / 2 - 0.06, 0.05, -0.15], [w / 2 - 0.06, h / 2 - 0.06, -0.22]], 0.007, redP));
  for (const p of [[w / 2 - 0.03, -h / 2 + 0.05, -0.1], [-0.08, -h / 2 + 0.05, -0.1]]) { const f = rbox(0.03, 0.03, 0.03, whiteF, { r: 0.008 }); f.position.set(...p); T.add(f); }
  const ball = rbox(0.04, 0.03, 0.03, whiteF, { r: 0.01 }); ball.position.set(-0.03, -h / 2 + 0.05, -0.1); T.add(ball);
  // the user's custom board "AB01-7" (with antenna + blinking LED)
  const pcb = rbox(0.06, 0.004, 0.09, new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: 0.4 }), { r: 0.001 });
  pcb.position.set(-0.02, -h / 2 + 0.012, -0.28); T.add(pcb);
  const tag = labelPlane(0.035, 0.012, (g, W, Hh) => { g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#111'; g.font = `bold ${Hh * 0.75}px Arial`; g.fillText('AB01-7', 3, Hh * 0.8); }, { pxPerM: 4000 });
  tag.rotation.x = -Math.PI / 2; tag.position.set(-0.02, -h / 2 + 0.0145, -0.31); T.add(tag);
  const mod = rbox(0.02, 0.006, 0.025, new THREE.MeshStandardMaterial({ color: 0x5b3c8e }), { r: 0.001 }); mod.position.set(-0.005, -h / 2 + 0.017, -0.27); T.add(mod);
  T.add(cylinderBetween([-0.05, -h / 2 + 0.016, -0.24], [-0.05, -h / 2 + 0.016, -0.36], 0.002, new THREE.MeshStandardMaterial({ color: 0x111111 })));
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x1040ff, emissive: 0x2060ff, emissiveIntensity: 0 });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.002, 0.003), ledMat); led.position.set(-0.035, -h / 2 + 0.016, -0.25); T.add(led);
  T.add(tube([[-0.03, -h / 2 + 0.015, -0.32], [-0.04, -h / 2 + 0.03, -0.36], [-0.08, -h / 2 + 0.03, -0.38]], 0.0015, new THREE.MeshStandardMaterial({ color: 0xc81e1e })));

  // sewer outlet + cap under the rear lower section (driver side)
  const so = OPENINGS.utilities.sewerOutlet;
  const outlet = new THREE.Group();
  outlet.position.set(so.x, so.y, so.z);
  group.add(outlet);
  const pipeOut = cylinderBetween([0, 0.08, 0], [0, -0.02, 0], 0.04, black); outlet.add(pipeOut);
  const bayonet = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.006, 8, 20), black); bayonet.rotation.x = Math.PI / 2; bayonet.position.y = -0.02; outlet.add(bayonet);
  const cap = new THREE.Group();
  const capBody = lathe([[0, -0.03], [0.047, -0.03], [0.05, 0.0], [0.047, 0.01], [0, 0.01]], black, { segments: 24 });
  cap.add(capBody); cap.position.y = -0.034; outlet.add(cap);
  // sewer hose (appears when connected) — runs to the ground
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x7d858c, roughness: 0.6 });
  const hose = tube([[0, -0.04, 0], [0, -0.3, 0.05], [-0.2, -0.6, -0.15], [-0.6, -0.84, -0.5], [-1.4, -0.86, -0.9]], 0.033, hoseMat, { segments: 64, radial: 12 });
  hose.visible = false; outlet.add(hose);
  markDynamic(cap, hose, blackHandle, greyHandle, pump, ledMat);
  let capOn = true, hoseOn = false;
  const blackV = new Actuator({ duration: 0.7, ease: ease.inOut, apply: (t) => { blackHandle.position.z = -0.13 + t * 0.11; } });
  const greyV = new Actuator({ duration: 0.7, ease: ease.inOut, apply: (t) => { greyHandle.position.z = -0.19 + t * 0.09; } });
  const rush = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 1100 }, { type: 'peaking', frequency: 300, Q: 0.8, gain: 5 }], gain: 0.5, object: outlet, zone: 'outside' });
  const pumpHum = noiseLoop({ type: 'brown', filters: [{ type: 'bandpass', frequency: 160, Q: 2 }], gain: 0.5, object: pump, zone: 'any', refDistance: 1.2 });
  const pumpTone = toneLoop({ type: 'square', frequency: 30, gain: 0.05, filter: { type: 'lowpass', frequency: 260 }, object: pump, zone: 'any' });
  let tt = 0;
  app.onUpdate((dt) => {
    tt += dt;
    const flowing = (blackV.target > 0.5 && sys.black > 0.05) || (greyV.target > 0.5 && sys.grey > 0.05);
    if (blackV.target > 0.5) dumpTank('black', true, dt);
    if (greyV.target > 0.5) dumpTank('grey', true, dt);
    rush.setLevel(flowing ? 1 : 0, 0.3);
    const pr = sys.pumpRunning;
    pumpHum.setLevel(pr ? 1 : 0, 0.05); pumpTone.setLevel(pr ? 1 : 0, 0.05);
    pump.position.x = pr ? Math.sin(tt * 190) * 0.0012 : 0;
    ledMat.emissiveIntensity = has12V() && ((tt % 2) < 0.12) ? 3 : 0;
  });
  const needHose = () => (hoseOn ? true : 'Remove the sewer cap and connect the hose first (sewer outlet, rear driver corner)');
  registerInteractable([blackHandle.children[1], blackHandle.children[0], valveBody], {
    id: 'plumbing.blackValve', label: 'Black tank dump valve (3")', group: 'Water',
    action: () => { playSfx('thunk', outlet, { zone: 'outside', volume: 0.5 }); blackV.toggle(); },
    state: () => `${blackV.target > 0.5 ? 'OPEN' : 'Closed'} · black ${sys.black.toFixed(1)} gal`,
    verb: () => (blackV.target > 0.5 ? 'Push closed' : 'Pull to dump'),
    enabled: () => (blackV.target > 0.5 ? true : needHose()),
  });
  registerInteractable([greyHandle.children[1], greyHandle.children[0], greyBody], {
    id: 'plumbing.greyValve', label: 'Grey tank dump valve', group: 'Water',
    action: () => { playSfx('thunk', outlet, { zone: 'outside', volume: 0.5 }); greyV.toggle(); },
    state: () => `${greyV.target > 0.5 ? 'OPEN' : 'Closed'} · grey ${sys.grey.toFixed(1)} gal`,
    verb: () => (greyV.target > 0.5 ? 'Push closed' : 'Pull to dump'),
    enabled: () => (greyV.target > 0.5 ? true : needHose()),
  });
  registerInteractable([capBody, pipeOut, bayonet, hose], {
    id: 'plumbing.sewer', label: 'Sewer outlet', group: 'Water',
    action: () => {
      if (blackV.target > 0.5 || greyV.target > 0.5) { flash('Close both dump valves first!'); return; }
      hoseOn = !hoseOn; capOn = !hoseOn; cap.visible = capOn; hose.visible = hoseOn; playSfx('click', outlet, { zone: 'outside' });
    },
    state: () => (hoseOn ? 'Hose connected' : 'Capped'), verb: () => (hoseOn ? 'Disconnect hose, cap it' : 'Uncap & connect sewer hose'),
  });
  registerInteractable([motor, head], {
    id: 'plumbing.pump', label: 'Water pump (SHURflo)', group: 'Water',
    action: () => flash(sys.pumpOn ? (sys.pumpRunning ? 'Pump running — a tap is open' : 'Pump is on and holding pressure') : 'Pump is off — switch it on at the monitor panel inside'),
    state: () => (sys.pumpOn ? (sys.pumpRunning ? 'Running' : 'Pressurized') : 'Off'), verb: () => 'Inspect',
  });
  registerInteractable([pcb, mod, tag], {
    id: 'plumbing.ab017', label: 'AB01-7 board (yours)', group: 'Water',
    action: () => flash('AB01-7: custom board — heartbeat LED blinking'), state: () => (has12V() ? 'Powered' : 'No power'), verb: () => 'Inspect',
  });
  return H;
}

// ---------------------------------------------------------------------------
function waterHeater(app, group) {
  const s = OC.waterHeater;
  const yMid = (s.y[0] + s.y[1]) / 2; // the box stays under the front bench seat (y 1.925)
  const H = buildHatch(app, group, s, { id: 'waterHeater', label: 'Water heater door (Suburban)', hinge: 'bottom', depth: 0.42, r: 0.03, latches: 1, box: { y1: 1.912 - yMid },
    latchPos: [[0.02, (s.y[1] - s.y[0]) / 2 - 0.035]], openAngle: 1.62,
    louvered: { w: 0.1, h: 0.1, n: 5, x: -(s.x[1] - s.x[0]) / 2 + 0.09, y: 0.04 } });
  const w = H.w, h = H.h, T = H.tub;
  // mesh grille on the door (right part) + instruction plate on the inner face (photos 3061/3062)
  const meshG = labelPlane(0.17, 0.13, (g, W, Hh) => { g.fillStyle = '#3a3a3a'; g.fillRect(0, 0, W, Hh); g.strokeStyle = '#b9bab6'; g.lineWidth = 3; for (let i = 0; i < W; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, Hh); g.stroke(); } for (let j = 0; j < Hh; j += 10) { g.beginPath(); g.moveTo(0, j); g.lineTo(W, j); g.stroke(); } }, { pxPerM: 1500 });
  meshG.position.set(0.07, 0.035, 0.013); H.door.add(meshG);
  const plate = labelPlane(w - 0.08, h * 0.42, (g, W, Hh) => { g.fillStyle = '#d8d6cf'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#c8161d'; g.fillRect(W * 0.35, Hh * 0.08, W * 0.3, Hh * 0.1); g.fillStyle = '#222'; g.font = `${Hh * 0.06}px Arial`; for (let i = 0; i < 9; i++) g.fillText('FOR YOUR SAFETY READ BEFORE LIGHTING — SUBURBAN SW6DE ' + '. '.repeat(i), 6, Hh * (0.28 + i * 0.075)); }, { pxPerM: 1800 });
  plate.rotation.y = Math.PI; plate.position.set(0, h * 0.2, -0.0135); H.door.add(plate);
  // round white ports + orange cap just forward of the WH door
  const portsHost = onWall(s.wall, s.x[1] + 0.07, (s.y[0] + s.y[1]) / 2, 0);
  group.add(portsHost);
  const portMat = mat('plasticWhite');
  for (const [py, r] of [[0.1, 0.034], [0.0, 0.028]]) {
    const ring = lathe([[0, 0], [r, 0], [r, 0.01], [r * 0.8, 0.016], [0, 0.016]], portMat, { segments: 24 }); ring.rotation.x = Math.PI / 2; ring.position.y = py; portsHost.add(ring);
  }
  const orange = lathe([[0, 0], [0.022, 0], [0.022, 0.014], [0.016, 0.02], [0, 0.02]], new THREE.MeshStandardMaterial({ color: 0xe0651b, roughness: 0.5 }), { segments: 20 });
  orange.rotation.x = Math.PI / 2; orange.position.y = -0.09; portsHost.add(orange);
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
// Fresh-water fill: square hatch with pyramid lid (photo 3060), fill spout + cap inside
function freshFill(app, group) {
  const s = { ...OC.plugAccess, y: [1.72, 1.94] }; // height from photo 5683: clear below the seam molding
  const H = buildHatch(app, group, s, { id: 'freshFill', label: 'Fresh water fill hatch', hinge: 'top', depth: 0.042, r: 0.03, latches: 0, latchPos: [], cutDepth: 0.02 }); // shallow: the wet bath's wall is right behind it
  const pyr = new THREE.Mesh(new THREE.ConeGeometry(Math.min(H.w, H.h) * 0.6, 0.03, 4, 1), mat('hatchPlastic'));
  pyr.rotation.x = Math.PI / 2; pyr.rotation.y = Math.PI / 4; pyr.scale.set(H.w / Math.min(H.w, H.h), 1, H.h / Math.min(H.w, H.h));
  pyr.position.z = 0.022; H.door.add(pyr);
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 12), mat('chrome')); screw.rotation.x = Math.PI / 2; screw.position.z = 0.038; H.door.add(screw);
  const spout = lathe([[0, 0], [0.032, 0], [0.032, 0.017], [0.026, 0.021], [0, 0.021]], mat('plasticWhite'), { segments: 24 });
  spout.rotation.x = Math.PI / 2; spout.position.set(0, -0.01, -0.0405); H.tub.add(spout);
  const capPiv = markDynamic(new THREE.Group()); capPiv.position.set(0, 0.02, -0.0205); H.tub.add(capPiv);
  const cap = lathe([[0, 0], [0.036, 0], [0.036, 0.012], [0.03, 0.016], [0, 0.016]], new THREE.MeshStandardMaterial({ color: 0x1f5fb0, roughness: 0.45 }), { segments: 24 });
  cap.rotation.x = Math.PI / 2; cap.position.set(0, -0.03, 0); capPiv.add(cap);
  const lbl = labelPlane(0.05, 0.012, (g, W, Hh) => { g.fillStyle = '#1f5fb0'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#fff'; g.font = `bold ${Hh * 0.75}px Arial`; g.fillText('WATER', 4, Hh * 0.8); }, { pxPerM: 4000 });
  lbl.position.set(0, -0.034, 0.0185); capPiv.add(lbl);
  const capAct = new Actuator({ duration: 0.6, ease: ease.outBack, apply: (t) => { capPiv.rotation.x = -t * 1.9; } });
  registerInteractable([cap, spout, lbl], {
    id: 'water.freshFill', label: 'Fresh water fill (gravity)', group: 'Water',
    action: () => { if (H.act.target < 0.5) { flash('Open the fill hatch first'); return; } playSfx('click', H.root, { zone: 'outside' }); capAct.toggle(); },
    state: () => (capAct.target > 0.5 ? 'Cap off' : 'Capped') + ` · fresh ${sys.fresh.toFixed(1)} gal`, verb: () => (capAct.target > 0.5 ? 'Cap it' : 'Uncap'),
    extra: [{ label: 'Fill tank', action: () => { if (capAct.target < 0.5) { flash('Open the hatch and uncap the fill first'); return; } sys.fresh = 36; flash('Fresh tank filled — 36 gal'); } }],
  });
  return H;
}

// ---------------------------------------------------------------------------
function underStairs(app, group) {
  const s = OC.underStairs;
  let trayRef = null;
  const H = buildHatch(app, group, s, { id: 'underStairs', label: 'Under-stairs storage hatch', hinge: 'top', depth: 0.8, r: 0.035, latches: 2, openAngle: 1.3,
    beforeToggle: (act) => {
      if (act.target < 0.5 && app.devices['step.removable']?.onBumper?.()) { flash('Remove the 3rd step first'); return false; }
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
    freshFill: freshFill(app, group),
    underStairs: underStairs(app, group),
  };
}
