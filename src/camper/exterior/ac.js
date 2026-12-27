// Dometic low-profile rooftop AC: the cover on the roof (ac-cover.js) and the unit on the
// ceiling (ac-ceiling.js). Reacts to sys.acRunning
// (thermostat-driven): side outlets open, interior fan + exterior compressor/fan
// sound, cold-air mist from the vents.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { rbox } from '../../core/geom.js';
import { Actuator, Smoother, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, toneLoop, playSfx } from '../../core/audio.js';
import { sys, has120V, setLoad } from '../../core/systems.js';
import { roofYAt } from './shell.js';
import { acCover } from './ac-cover.js';
import { PLACE, buildCeilingUnit } from './ac-ceiling.js';

const C = CAMPER;

export function buildAC(app, group) {
  const A = OPENINGS.roof.ac;
  const x = A.x, xS = A.shroudX, z = A.z, yR = roofYAt(xS);
  const root = new THREE.Group(); root.name = 'ac';
  group.add(root);
  // ---- cover on the roof (ac-cover.js) on its dark base ----
  const { shroud, grille, long } = acCover(); shroud.position.set(xS, yR + 0.014, z); root.add(shroud);
  const base = rbox(long - 0.10, 0.044, 0.62, new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.8 }), { r: 0.01 });
  base.position.set(xS, yR - 0.002, z); root.add(base);      // reaches into the roof on both sides of the ridge, where that is 2 cm lower

  // ---- ceiling unit (ac-ceiling.js): stands 7 cm ahead of the roof unit's middle, measured in 3076 ----
  const cx = 0.6, cz = 0.536, ceil = new THREE.Group(); ceil.position.set(PLACE.x, C.ceilingY - 0.012, PLACE.z); root.add(ceil);
  const unit = buildCeilingUnit(ceil);
  // cold-air mist particles
  const N = 60;
  const pg = new THREE.BufferGeometry();
  const pp = new Float32Array(N * 3); const life = new Float32Array(N);
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const mist = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xdfefff, size: 0.05, transparent: true, opacity: 0.0, depthWrite: false, sizeAttenuation: true }));
  mist.frustumCulled = false;
  ceil.add(mist);
  for (let i = 0; i < N; i++) life[i] = Math.random();

  // sound: interior blower, exterior compressor + condenser fan
  const blower = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 1600 }, { type: 'peaking', frequency: 500, Q: 0.7, gain: 4 }], gain: 0.55, object: ceil, zone: 'camper', refDistance: 1.2 });
  const hum = toneLoop({ type: 'sawtooth', frequency: 60, gain: 0.05, filter: { type: 'lowpass', frequency: 300 }, object: ceil, zone: 'camper' });
  const outside = noiseLoop({ type: 'brown', filters: [{ type: 'lowpass', frequency: 900 }, { type: 'peaking', frequency: 120, Q: 1, gain: 7 }], gain: 0.5, object: shroud, zone: 'outside', refDistance: 2 });
  const run = new Smoother(0, 1.5);
  // the side flaps swing up while the blower runs; doors and flaps can also be moved by hand
  const part = (id, label, mesh, move, auto = () => 0) => {
    const act = new Actuator({ duration: 0.45, ease: ease.inOut, onArrive: () => playSfx('click', ceil, { zone: 'camper', volume: 0.4 }) }); let shown = -1;
    registerInteractable(mesh, { id, label, group: 'Climate', action: () => act.toggle(), state: () => (act.target > 0.5 || auto() > 0.5 ? 'Open' : 'Closed'), verb: () => (act.target > 0.5 ? 'Close' : 'Open') });
    return () => { const k = Math.max(ease.inOut(act.value), auto()); if (Math.abs(k - shown) > 1e-4) { shown = k; move(k); } };
  };
  const moving = [
    part('ac.door.front', 'AC air door, bed end', unit.front, (k) => unit.door('front', k)), part('ac.door.rear', 'AC air door, entry end', unit.rear, (k) => unit.door('rear', k)),
    part('ac.outlet.driver', 'AC side flap, driver side', unit.driver, (k) => unit.flap('driver', k), () => run.value), part('ac.outlet.passenger', 'AC side flap, passenger side', unit.passenger, (k) => unit.flap('passenger', k), () => run.value),
  ];
  let turned = -1;
  app.onUpdate((dt) => {
    run.target = sys.acRunning ? 1 : 0;
    const r = run.tick(dt);
    blower.setLevel(r); hum.setLevel(r); outside.setLevel(r);
    for (const f of moving) f();
    const k = sys.thermostat.mode === 'cool' ? 1 : 0; if (k !== turned) { turned = k; unit.knob(0, Math.PI / 2 + (k ? 0.9 : 0)); unit.knob(1, Math.PI / 2 - 0.35); }
    setLoad('ac', 0); // 120V appliance (runs off shore/generator)
    const wet = r > 0.002; mist.material.opacity = wet ? r * 0.16 : 0; if (!wet) return;                  // off: nothing moves, so the picture may rest (still.js)
    for (let i = 0; i < N; i++) {
      life[i] += dt * (0.35 + (i % 7) * 0.04);
      if (life[i] > 1) life[i] -= 1;
      const s = i % 2 ? 1 : -1, t = life[i];
      pp[i * 3] = ((i * 0.6180339) % 1 - 0.5) * cx * 0.65;
      pp[i * 3 + 1] = -0.08 - t * 0.55;
      pp[i * 3 + 2] = s * (cz / 2 - 0.06 + t * 0.35);
    }
    pg.attributes.position.needsUpdate = true;
  });
  const toggle = () => {
    playSfx('click', ceil, { zone: 'camper' });
    sys.thermostat.mode = sys.thermostat.mode === 'cool' ? 'off' : 'cool';
    if (sys.thermostat.mode === 'cool') {
      if (sys.thermostat.setF > sys.cabinF) sys.thermostat.setF = Math.max(62, Math.round(sys.cabinF) - 4);
      if (!has120V()) flash('AC needs 120V — plug in shore power or run the generator');
    }
  };
  // the gaps round its doors and knobs would each get a line of their own in the outline: a block inside it, never drawn otherwise, closes them
  let block = null; const core = () => { block ||= new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.50, 0.052).translate(0, 0, 0.034)); block.matrixWorld.copy(unit.at.matrixWorld); return block; };
  registerInteractable(unit.fixed, {
    id: 'ac.ceiling', label: 'Air conditioner (ceiling unit)', group: 'Climate', around: () => [unit.front, unit.rear, unit.driver, unit.passenger, core()].flat(),
    action: toggle,
    state: () => (sys.acRunning ? `Cooling → ${sys.thermostat.setF}°F` : sys.thermostat.mode === 'cool' ? (has120V() ? 'Satisfied' : 'No 120V') : 'Off'),
    verb: () => (sys.thermostat.mode === 'cool' ? 'Turn off' : 'Cool'),
  });
  registerInteractable([shroud, grille], {
    id: 'ac.roof', label: 'Rooftop AC unit', group: 'Climate',
    action: () => flash(sys.acRunning ? 'Compressor and condenser fan running' : 'AC idle — set the thermostat to COOL'),
    state: () => (sys.acRunning ? 'Running' : 'Idle'), verb: () => 'Inspect',
  });
  return { shroud, ceil };
}
