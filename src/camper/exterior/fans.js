// Roof fans: main living-area fan (rain-sensor model, smoked lid that lifts
// when switched on, 3 speeds) and the bath fan (black lid), independent.
// Each has exterior flange + lid + blades and an interior ceiling garnish
// with screen and controls.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, frameGeometry } from '../../core/geom.js';
import { Actuator, Smoother, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, toneLoop, playSfx } from '../../core/audio.js';
import { setLoad, has12V } from '../../core/systems.js';
import { addCut, labelPlane, sealant, roundQuad, ringLoft } from './util.js';
import { roofYAt } from './shell.js';
import { markDynamic } from './merge.js';

const C = CAMPER;

function blades(n = 10, r = 0.15, color = 0xdedfe0) {
  const g = new THREE.Group();
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, specularIntensity: color < 0x808080 ? 0.18 : 1, side: THREE.DoubleSide });       // the dark one sits under a black lid: hardly anything to mirror
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.85, r * 0.32), m);
    b.position.set(r * 0.52, 0, 0);
    const holder = new THREE.Group();
    b.rotation.x = 0.55; // pitch
    holder.add(b); holder.rotation.y = (i / n) * Math.PI * 2;
    g.add(holder);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 20), new THREE.MeshStandardMaterial({ color: 0x2a2a2a }));
  g.add(hub);
  return g;
}

function buildFan(app, group, spec, { id, label, lidMat, smoked, color = 0xdedfe0, manualLid = false }) {
  const s = spec.size; // opening 14"
  const x = spec.x, z = spec.z;
  const yRoof = roofYAt(x, z); // main fan on the plateau, bath fan on the driver-side shelf
  addCut('fan.' + id, [x, (yRoof + C.ceilingY) / 2, z], [s / 2, (yRoof - C.ceilingY) / 2 + 0.08, s / 2], 0.02, 1);
  const root = new THREE.Group(); root.name = 'fan.' + id;
  group.add(root);
  // exterior flange + throat
  const flange = new THREE.Mesh(frameGeometry(s + 0.17, s + 0.17, 0.09, 0.025, { r: 0.05, rIn: 0.01 }), mat('plasticWhite'));
  flange.rotation.x = -Math.PI / 2; flange.position.set(x, yRoof + 0.009, z); flange.name = 'fanFlange.' + id; root.add(flange);
  const throat = new THREE.Mesh(frameGeometry(s + 0.02, s + 0.02, 0.012, 0.07, { r: 0.012, rIn: 0.004 }), mat('plasticWhite'));
  throat.rotation.x = -Math.PI / 2; throat.position.set(x, yRoof + 0.035, z); root.add(throat);
  const seal = sealant(s + 0.13, s + 0.13, 0.04, 0.052, { seed: smoked ? 2 : 6, screws: 16, h: 0.006 }); seal.position.set(x, yRoof + 0.0215, z); root.add(seal);   // lap sealant over the flange and its screws (5614)
  if (smoked) { // MaxxFan deck: white plate with a round mouth, black gasket round it, three struts to the motor
    const d = s / 2 + 0.012, sh = new THREE.Shape([[-d, -d], [d, -d], [d, d], [-d, d]].map((p) => new THREE.Vector2(...p))); sh.holes.push(new THREE.Path().absarc(0, 0, s * 0.445, 0, Math.PI * 2, true));
    const dg = new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false, curveSegments: 48 }); dg.rotateX(-Math.PI / 2);
    const deck = new THREE.Mesh(dg, mat('plasticWhite')); deck.position.set(x, yRoof + 0.066, z); root.add(deck);
    const gasket = new THREE.Mesh(frameGeometry(2 * d + 0.012, 2 * d + 0.012, 0.009, 0.009, { r: 0.022, rIn: 0.014 }), mat('rubberBlack')); gasket.rotation.x = -Math.PI / 2; gasket.position.set(x, yRoof + 0.070, z); root.add(gasket);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.022, 28), mat('plasticWhite')); hub.position.set(x, yRoof + 0.062, z); root.add(hub);
    for (let i = 0; i < 3; i++) { const a = 0.5 + i * 2.094, st = rbox(s * 0.44, 0.010, 0.020, mat('plasticWhite'), { r: 0.003 }); st.rotation.y = -a; st.position.set(x + Math.cos(a) * s * 0.23, yRoof + 0.064, z + Math.sin(a) * s * 0.23); root.add(st); }
  }
  // screen inside throat (bug screen)
  if (smoked) { const scr = new THREE.Mesh(new THREE.PlaneGeometry(s, s), mat('screenMesh')); scr.rotation.x = -Math.PI / 2; scr.position.set(x, C.ceilingY + 0.012, z); root.add(scr); }
  // blades
  const fan = blades(10, s * 0.43, color);
  fan.position.set(x, yRoof - 0.03, z); root.add(fan);
  // lid hinged at the front edge (+x)
  const hinge = new THREE.Group(); hinge.position.set(x + s / 2 + 0.03, yRoof + 0.084, z); root.add(hinge);
  const hl = s / 2 + 0.045, lidRings = [[0, 0], [0, 0.012], [0.004, 0.022], [0.016, 0.040], [0.030, 0.050], [0.046, 0.055]].map(([i, y]) => roundQuad(-hl + i, hl - i, hl - i * 0.8, hl - i * 0.8, 0.045, 0.045, { arc: 6, side: 8, end: 8 }).map(([a, c]) => [a, y - 0.009, c]));
  const lidGeo = ringLoft(lidRings, { crown: 0.010, capSteps: 4 });   // moulded dome with a rolled edge
  const lid = new THREE.Mesh(lidGeo, lidMat);
  lid.position.set(-(s / 2 + 0.03), 0.013, 0); lid.castShadow = true; lid.renderOrder = 2;
  hinge.add(lid);
  const lidRim = new THREE.Mesh(frameGeometry(s + 0.086, s + 0.086, 0.012, 0.012, { r: 0.045, rIn: 0.036 }), mat('plasticBlack'));
  lidRim.rotation.x = -Math.PI / 2; lidRim.position.set(-(s / 2 + 0.03), -0.003, 0); hinge.add(lidRim);
  if (smoked) { // rain sensor pad on the flange (front)
    const rs = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 16), new THREE.MeshStandardMaterial({ color: 0x2a2a2a }));
    rs.position.set(x + s / 2 + 0.06, yRoof + 0.026, z + s / 2 - 0.02); root.add(rs);
  }
  // lift arm
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.012), mat('plasticGrey'));
  root.add(arm);
  // ---- inside, on the ceiling
  let gw = s + 0.14, garn, extraTargets = [], crank = null, dial = null;
  if (smoked) {
  // interior garnish: square white trim with a round fan housing (MaxxFan / bath fan, photos 3067, 3073)
  const garnShape = new THREE.Shape([new THREE.Vector2(-gw / 2, -gw / 2), new THREE.Vector2(gw / 2, -gw / 2), new THREE.Vector2(gw / 2, gw / 2), new THREE.Vector2(-gw / 2, gw / 2)]);
  garnShape.holes.push(new THREE.Path().absarc(0, 0, s * 0.46, 0, Math.PI * 2, true));
  const garnGeo = new THREE.ExtrudeGeometry(garnShape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.012, bevelSegments: 3, curveSegments: 40 });
  garnGeo.rotateX(Math.PI / 2);
  garn = new THREE.Mesh(garnGeo, mat('plasticWhite'));
  garn.position.set(x, C.ceilingY - 0.009, z); garn.name = 'fanGarnish.' + id; root.add(garn);
  const ringM = new THREE.Mesh(new THREE.TorusGeometry(s * 0.46, 0.008, 8, 48), smoked ? mat('plasticWhite') : mat('plasticBlack'));
  ringM.rotation.x = Math.PI / 2; ringM.position.set(x, C.ceilingY - 0.03, z); root.add(ringM);
  // round grille (MaxxFan: translucent amber-lit grille; bath: black)
  const grilleMat = smoked
    ? new THREE.MeshStandardMaterial({ color: 0xe8dfc4, roughness: 0.6, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false });
  const grille = new THREE.Mesh(new THREE.CircleGeometry(s * 0.455, 40), grilleMat);
  grille.rotation.x = Math.PI / 2; grille.position.set(x, C.ceilingY - 0.025, z); grille.renderOrder = 3; root.add(grille);
  for (let i = 0; i < 8; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(s * 0.9, 0.004, 0.006), smoked ? mat('plasticWhite') : mat('plasticBlack')); sp.rotation.y = (i / 8) * Math.PI; sp.position.set(x, C.ceilingY - 0.033, z); root.add(sp); }
  const panel = rbox(0.07, 0.012, 0.07, mat('plasticWhite'), { r: 0.006 });
  panel.position.set(x - gw / 2 + 0.05, C.ceilingY - 0.03, z + gw / 2 - 0.05); root.add(panel);
  const keys = labelPlane(0.16, 0.035, (g, W, H) => {
    g.fillStyle = '#eeeeea'; g.fillRect(0, 0, W, H);
    const labels = smoked ? ['ON/OFF', '▲', '▼', 'LID', 'IN/OUT'] : ['ON/OFF', 'SPEED'];
    labels.forEach((t, i) => { const bw = W / labels.length; g.fillStyle = '#cfcfca'; g.fillRect(i * bw + 3, 4, bw - 6, H - 8); g.fillStyle = '#333'; g.font = `bold ${H * 0.28}px Arial`; g.textAlign = 'center'; g.fillText(t, i * bw + bw / 2, H * 0.62); });
  }, { pxPerM: 3000 });
  keys.scale.set(0.4, 1.6, 1);
  keys.rotation.x = Math.PI / 2; keys.position.set(x - gw / 2 + 0.05, C.ceilingY - 0.0365, z + gw / 2 - 0.05); root.add(keys);
    extraTargets = [panel, keys, grille, ringM];
  } else { // bath fan (3075, 3073): flat white plate with a raised square and a round mouth, dark blades behind it, a black
    // crank toward the door and a black speed dial toward the wall. No keypad.
    gw = 0.385; const yc = C.ceilingY - 0.0095, white = mat('plasticWhite'), black = mat('plasticBlack'), RO = 0.126, put = (g, m, name) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = q.receiveShadow = true; root.add(q); return q; };
    const sq = (h, r) => { const p = new THREE.Shape(); p.moveTo(-h + r, -h); p.lineTo(h - r, -h); p.absarc(h - r, -h + r, r, -Math.PI / 2, 0); p.lineTo(h, h - r); p.absarc(h - r, h - r, r, 0, Math.PI / 2); p.lineTo(-h + r, h); p.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI); p.lineTo(-h, -h + r); p.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5); return p; };
    const plate = (h, r, hole, d, bev, y) => { const p = sq(h - bev, Math.max(0.002, r - bev)); p.holes.push(new THREE.Path().absarc(0, 0, hole + bev, 0, Math.PI * 2, true)); const g = new THREE.ExtrudeGeometry(p, { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 40 }); g.rotateX(Math.PI / 2); g.translate(x, y - bev, z); return g; };
    garn = put(plate(gw / 2, 0.026, RO + 0.012, 0.001, 0.0022, yc), white, 'fanGarnish.' + id);
    const inner = put(plate(gw / 2 - 0.040, 0.012, RO + 0.004, 0.004, 0.0025, yc - 0.0052), white, 'fanPanel.bath');
    const mouth = put(new THREE.LatheGeometry([[RO + 0.016, 0], [RO + 0.014, -0.0035], [RO + 0.008, -0.0055], [RO + 0.002, -0.0045], [RO, 0], [RO - 0.001, 0.012], [RO + 0.006, 0.030]].map(([r, y]) => new THREE.Vector2(r, y)), 64).translate(x, yc - 0.0140, z), white, 'fanMouth.bath'); mouth.material = mat('plasticWhite').clone(); mouth.material.side = THREE.DoubleSide;
    const duct = put(new THREE.CylinderGeometry(s * 0.47, RO + 0.008, yRoof + 0.073 - C.ceilingY, 40, 1, true).translate(x, (yRoof + 0.073 + C.ceilingY) / 2 + 0.002, z), new THREE.MeshBasicMaterial({ name: 'fanDuct', color: 0x030304, side: THREE.DoubleSide }), 'fanDuct.bath');
    const hub = put(new THREE.LatheGeometry([[0, -0.012], [0.030, -0.011], [0.040, -0.006], [0.043, 0.010], [0.043, 0.03]].map(([r, y]) => new THREE.Vector2(r, y)), 36).translate(x, yRoof - 0.040, z), new THREE.MeshPhysicalMaterial({ name: 'fanHub', color: 0x0c0d0e, roughness: 0.6, specularIntensity: 0.12, side: THREE.DoubleSide }), 'fanMotor.bath');
    const net = put(new THREE.CircleGeometry(RO + 0.002, 48).rotateX(Math.PI / 2).translate(x, C.ceilingY + 0.004, z), new THREE.MeshStandardMaterial({ name: 'fanNet', color: 0x101214, roughness: 0.7, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }), 'fanNet.bath'); net.castShadow = false; net.renderOrder = 3;
    { const heads = [], e = gw / 2 - 0.018; for (const [a, c] of [[-e, -e], [e, -e], [e, e], [-e, e], [0, -e], [0, e], [-e, 0], [e, 0]]) heads.push([new THREE.SphereGeometry(0.0046, 14, 7, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.45, 1), [x + a, yc - 0.0053, z + c]]);
      for (const [g, q] of heads) put(g.translate(...q), mat('chrome'), 'fanScrew.bath').castShadow = false; }
    // speed dial toward the outer wall
    dial = markDynamic(new THREE.Group()); dial.position.set(x - 0.012, yc - 0.0116, z - gw / 2 + 0.028); root.add(dial);
    dial.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0150, 0.0125, 0.012, 28).translate(0, -0.006, 0), black), new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.005, 0.024).translate(0, -0.0138, 0), black));
    // lid crank toward the door: a tapered black grip on a short hub, one steel screw through it
    crank = markDynamic(new THREE.Group()); crank.position.set(x + 0.088, yc - 0.0116, z + 0.118); crank.rotation.y = 0.6; root.add(crank);
    { const p = new THREE.Shape(); p.absarc(0, 0, 0.0135, Math.PI * 0.62, Math.PI * 1.38); p.lineTo(0.046, -0.0085); p.absarc(0.046, 0, 0.0085, -Math.PI / 2, Math.PI / 2); const g = new THREE.ExtrudeGeometry(p, { depth: 0.011, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 3, curveSegments: 14 }); g.rotateX(Math.PI / 2); g.translate(0, -0.012, 0);
      crank.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0105, 0.014, 22).translate(0, -0.006, 0), black), new THREE.Mesh(g, black), new THREE.Mesh(new THREE.SphereGeometry(0.0042, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.4, 1).translate(0, -0.0272, 0), mat('chrome'))); }
    extraTargets = [inner, mouth, net, duct, hub, ...dial.children];
    { const u = new THREE.Mesh(new THREE.CircleGeometry(s * 0.5, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ name: 'fanLidInside', color: 0x050608, side: THREE.DoubleSide })); u.position.set(-(s / 2 + 0.03), -0.0095, 0); u.castShadow = true; hinge.add(u); }     // smoked lid from below: black (3073, 3075)
    lid.material = Object.assign(lidMat, { side: THREE.DoubleSide });
  }
  // state
  let on = false, speed = 2, reverse = false;
  markDynamic(hinge, arm, fan);
  const rpm = new Smoother(0, 1.4);
  const lidAct = new Actuator({
    duration: smoked ? 4.5 : 2.5, ease: ease.inOut,
    apply: (t) => {
      hinge.rotation.z = -t * 0.95;
      const lidBack = new THREE.Vector3(-(s + 0.06), 0, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), hinge.rotation.z).add(hinge.position);
      const base = new THREE.Vector3(x - s / 2 + 0.04, yRoof + 0.035, z + s / 2 - 0.04);
      arm.position.set((base.x + lidBack.x) / 2 + 0.06, (base.y + lidBack.y) / 2, base.z);
      arm.scale.y = Math.max(0.05, base.distanceTo(lidBack) / 0.2 * 0.6);
      arm.rotation.z = 0.6 * t;
      arm.visible = t > 0.02;
    },
  });
  const whoosh = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 1400 }, { type: 'peaking', frequency: 420, Q: 0.8, gain: 5 }], gain: 0.5, object: fan, zone: 'camper', refDistance: 1 });
  const motor = toneLoop({ type: 'triangle', frequency: 90, gain: 0.04, filter: { type: 'lowpass', frequency: 600 }, object: fan, zone: 'camper' });
  const lidMotor = toneLoop({ type: 'sawtooth', frequency: 240, gain: 0.03, filter: { type: 'bandpass', frequency: 1100, Q: 2 }, object: fan, zone: 'any' });
  app.onUpdate((dt) => {
    const powered = has12V();
    rpm.target = on && powered && (manualLid || lidAct.raw > 0.6) ? [0, 0.45, 0.75, 1][speed] : 0;
    if (crank) crank.rotation.y = 0.6 + lidAct.raw * Math.PI * 2 * 6;
    if (dial) dial.rotation.y += ((on ? -speed * 0.7 : 0) - dial.rotation.y) * Math.min(1, dt * 12);
    const r = rpm.tick(dt);
    fan.rotation.y += (reverse ? -1 : 1) * r * dt * 38;
    whoosh.setLevel(r * r * 1.1);
    motor.setLevel(r); motor.setFreq(60 + r * 90);
    lidMotor.setLevel(lidAct.moving && !manualLid ? 1 : 0, 0.05);
    setLoad('fan.' + id, on ? [0, 1.2, 2.4, 3.6][speed] : 0);
  });
  const api = {
    toggle: () => {
      if (!has12V()) { flash('No 12V power'); return; }
      on = !on; playSfx(manualLid ? 'switch' : 'beep', garn, { zone: 'camper' });
      if (manualLid) { if (on && lidAct.target < 0.5) flash('Bath fan running — crank the lid open for airflow'); return; }
      if (on) lidAct.open(); else setTimeout(() => { if (!on) lidAct.close(); }, 600);
    },
    setSpeed: (v) => { speed = Math.max(0, Math.min(3, v)); if (speed === 0) { on = false; if (!manualLid) lidAct.close(); } else if (!on) { on = true; if (!manualLid) lidAct.open(); } },
    setLid: (open) => lidAct.set(open ? 1 : 0),
    reverse: () => { reverse = !reverse; },
    state: () => (on ? `On · speed ${speed}${reverse ? ' · exhaust' : ' · intake'}` : 'Off') + (lidAct.target > 0.5 ? ' · lid open' : ''),
    isOn: () => on,
  };
  app.devices['fan.' + id] = api;
  registerInteractable([garn, ...extraTargets, lid, lidRim, flange], {
    id: 'fan.' + id, label, group: 'Roof',
    action: api.toggle, state: api.state, verb: () => (on ? 'Turn off' : 'Turn on'),
    extra: smoked
      ? [{ label: 'Speed 1', action: () => api.setSpeed(1) }, { label: '2', action: () => api.setSpeed(2) }, { label: '3', action: () => api.setSpeed(3) }, { label: 'Lid', action: () => lidAct.toggle() }, { label: 'In/Out', action: api.reverse }]
      : [{ label: 'Speed', action: () => api.setSpeed((speed % 3) + 1) }],
  });
  if (manualLid) {
    registerInteractable(crank.children, {
      id: 'fan.' + id + '.lid', label: label + ' — lid crank', group: 'Roof',
      action: () => { playSfx('drawer', garn, { zone: 'camper', volume: 0.35 }); lidAct.toggle(); },
      state: () => (lidAct.moving ? 'Cranking…' : lidAct.target > 0.5 ? 'Lid open' : 'Lid closed'),
      verb: () => (lidAct.target > 0.5 ? 'Crank closed' : 'Crank open'),
    });
    lidAct.duration = 3.2;
  }
  return api;
}

export function buildFans(app, group) {
  const R = OPENINGS.roof;
  return {
    main: buildFan(app, group, R.mainFan, { id: 'main', label: 'MaxxFan (main roof fan, rain sensor)', lidMat: Object.assign(mat('smokedLid').clone(), { name: 'smokedFanLid', color: new THREE.Color(0x120f0b), opacity: 0.8 }), smoked: true }),
    bath: buildFan(app, group, R.bathFan, { id: 'bath', label: 'Bathroom roof fan', lidMat: new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.3 }), smoked: false, color: 0x161616, manualLid: true }),
  };
}
