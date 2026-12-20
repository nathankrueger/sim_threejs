// 20,000 BTU auto-light furnace under the rear dinette bench: two round floor
// registers on the bench face (5576), ignition sequence (blower purge → igniter
// → burner whoosh), blower + burner sound, and a warm air shimmer while
// sys.furnaceRunning (driven by the thermostat in panels.js).
import * as THREE from 'three';
import { registerInteractable } from '../../core/interact.js';
import { noiseLoop, playSfx } from '../../core/audio.js';
import { sys } from '../../core/systems.js';
import { Smoother } from '../../core/anim.js';
import { K, lmat } from './kit.js';
import { DINETTE } from './dinette.js';

export function buildFurnace(ctx) {
  const { app, root } = ctx;
  // front-bench aisle face (3104/3105): the louvered grille is the left half of the one-piece
  // converter faceplate (dinette.js → ctx.furnaceGrille); the round vent sits to its right
  const z = DINETTE.zA + 0.002;
  let grille = ctx.furnaceGrille;
  if (!grille) { grille = new THREE.Group(); grille.position.set(0.58, K.F + 0.17, z); grille.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.01), lmat('black'))); root.add(grille); }
  const vent = new THREE.Group(); vent.name = 'furnaceVent'; vent.position.set(0.906, K.F + 0.19, z); root.add(vent);
  vent.add(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 10, 32), lmat('black')));
  const vf = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), lmat('blackMatte')); vf.position.z = 0.001; vent.add(vf);
  for (let i = -3; i <= 3; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.09 * Math.sqrt(1 - (i / 3.6) ** 2), 0.004, 0.01), lmat('black')); v.position.set(0, i * 0.013, 0.006); v.rotation.x = -0.5; vent.add(v); }
  const regs = [grille, vent];
  // shimmer planes in front of each register
  const shimmerMat = new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  root.updateMatrixWorld(true);
  const shimmer = regs.map((r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.3, 1, 12), shimmerMat); r.getWorldPosition(m.position); m.position.add(new THREE.Vector3(0, 0.12, 0.06)); m.userData.noPick = true; root.add(m); m.userData.base = m.geometry.attributes.position.array.slice(); return m; });
  const blower = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 900 }, { type: 'peaking', frequency: 160, Q: 1, gain: 6 }], gain: 0.55, object: regs[0], zone: 'camper', refDistance: 0.9 });
  const burner = noiseLoop({ type: 'brown', filters: [{ type: 'lowpass', frequency: 300 }], gain: 0.7, object: regs[1], zone: 'camper', refDistance: 0.9 });
  const fan = new Smoother(0, 1.4), flame = new Smoother(0, 2);
  let phase = 'off', tPhase = 0;
  registerInteractable([grille.children[0], vf], {
    id: 'climate.furnace', label: 'Furnace registers', group: 'Climate',
    action: () => { sys.thermostat.mode = sys.thermostat.mode === 'heat' ? 'off' : 'heat'; if (sys.thermostat.mode === 'heat' && sys.thermostat.setF <= sys.cabinF) sys.thermostat.setF = Math.round(sys.cabinF + 4); },
    state: () => (sys.furnaceRunning ? `Running · ${phase}` : sys.thermostat.mode === 'heat' ? 'Idle (at setpoint)' : 'Off'),
    verb: () => (sys.thermostat.mode === 'heat' ? 'Set thermostat OFF' : 'Set thermostat to HEAT'),
  });
  app.onUpdate((dt, t) => {
    const want = sys.furnaceRunning;
    if (want && phase === 'off') { phase = 'purge'; tPhase = 0; }
    if (!want && phase !== 'off' && phase !== 'cooldown') { phase = 'cooldown'; tPhase = 0; }
    tPhase += dt;
    if (phase === 'purge' && tPhase > 4) { phase = 'ignite'; tPhase = 0; playSfx('igniter', regs[1], { zone: 'camper', volume: 0.5 }); }
    if (phase === 'ignite' && tPhase > 1) { phase = 'heating'; tPhase = 0; playSfx('whoosh', regs[1], { zone: 'camper', volume: 0.6 }); }
    if (phase === 'cooldown' && tPhase > 6) phase = 'off';
    fan.target = phase === 'off' ? 0 : 1; fan.tick(dt);
    flame.target = phase === 'heating' ? 1 : 0; flame.tick(dt);
    blower.setLevel(fan.value);
    burner.setLevel(flame.value * 0.6);
    shimmerMat.opacity = flame.value * 0.05;
    for (const m of shimmer) {
      const p = m.geometry.attributes.position, b = m.userData.base;
      for (let i = 0; i < p.count; i++) p.setX(i, b[i * 3] + Math.sin(t * 9 + b[i * 3 + 1] * 40) * 0.01 * flame.value);
      p.needsUpdate = true;
    }
  });
}
