// Dometic low-profile rooftop AC (shroud with rear grille) + ceiling assembly
// (intake grille, adjustable louvers, selector knobs). Reacts to sys.acRunning
// (thermostat-driven): louvers open, interior fan + exterior compressor/fan
// sound, cold-air mist from the vents.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox } from '../../core/geom.js';
import { Smoother } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, toneLoop, playSfx } from '../../core/audio.js';
import { sys, has120V, setLoad } from '../../core/systems.js';
import { roundedSlab, labelPlane } from './util.js';
import { roofYAt } from './shell.js';
import { mergeGeometries } from '../../core/geom.js';
import { markDynamic } from './merge.js';

const C = CAMPER;

export function buildAC(app, group) {
  const A = OPENINGS.roof.ac;
  const x = A.x, z = A.z, yR = roofYAt(x);
  const root = new THREE.Group(); root.name = 'ac';
  group.add(root);
  // ---- shroud: side profile (x fwd), front low & rounded, rear grille face ----
  const Lx = 1.03, Wz = 0.74, H = 0.235;
  const corners = [[-Lx / 2, 0], [Lx / 2, 0], [Lx / 2 - 0.02, 0.09], [Lx / 2 - 0.22, H * 0.9], [Lx / 2 - 0.42, H], [-Lx / 2 + 0.06, H], [-Lx / 2, H - 0.05]];
  const radii = [0.03, 0.04, 0.12, 0.3, 0.2, 0.06, 0.03];
  const sl = roundedSlab(corners, radii, Wz / 2, 0.07, { arcSeg: 8, edgeSeg: 6, bandSeg: 10 });
  const prep = (g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
  const shroudGeo = mergeGeometries([sl.band, sl.capR, sl.capL].map(prep));
  const shroud = new THREE.Mesh(shroudGeo, mat('plasticWhite'));
  shroud.position.set(x, yR + 0.02, z);
  shroud.castShadow = shroud.receiveShadow = true;
  root.add(shroud);
  // rear grille (rows of round holes) on the rear face
  const grille = labelPlane(0.6, 0.1, (g, W, Hh) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, W, Hh);
    g.fillStyle = '#222';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 22; c++) { g.beginPath(); g.arc(W * (0.03 + c * 0.044 + (r % 2) * 0.022), Hh * (0.22 + r * 0.28), Hh * 0.09, 0, 7); g.fill(); }
  }, { pxPerM: 1600 });
  grille.rotation.y = -Math.PI / 2; grille.position.set(x - Lx / 2 - 0.002, yR + 0.02 + 0.09, z);
  root.add(grille);
  const logo = labelPlane(0.16, 0.035, (g, W, Hh) => { g.fillStyle = '#9a9da1'; g.font = `bold ${Hh * 0.8}px Arial`; g.fillText('DOMETIC', 2, Hh * 0.8); }, { pxPerM: 2000 });
  logo.position.set(x + 0.05, yR + 0.12, z + Wz / 2 + 0.001); root.add(logo);
  const base = rbox(Lx - 0.08, 0.025, Wz - 0.06, new THREE.MeshStandardMaterial({ color: 0x9c9ea0, roughness: 0.6 }), { r: 0.01 });
  base.position.set(x, yR + 0.012, z); root.add(base);

  // ---- ceiling assembly ----
  const cx = A.ceilingSizeX, cz = A.ceilingSizeZ;
  const yC = C.ceilingY;
  const ceil = new THREE.Group(); ceil.position.set(x, yC, z); root.add(ceil);
  const housing = rbox(cx, 0.07, cz, mat('plasticWhite'), { r: 0.025 });
  housing.position.y = -0.038; housing.name = 'acCeilingHousing'; ceil.add(housing);
  // center intake grille (slots)
  const intake = labelPlane(cx * 0.55, cz * 0.6, (g, W, Hh) => {
    g.fillStyle = '#f1f0ec'; g.fillRect(0, 0, W, Hh);
    g.fillStyle = '#7d7f82'; for (let i = 0; i < 16; i++) g.fillRect(W * 0.08, Hh * (0.08 + i * 0.054), W * 0.84, Hh * 0.025);
  }, { pxPerM: 1400 });
  intake.rotation.x = Math.PI / 2; intake.position.y = -0.0765; ceil.add(intake);
  // two selector knobs
  const knobs = [];
  for (const kz of [-0.06, 0.06]) {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.018, 20), new THREE.MeshStandardMaterial({ color: 0x3a3b3d, roughness: 0.5 }));
    k.position.set(cx / 2 - 0.06, -0.078, kz); ceil.add(k); knobs.push(k);
  }
  // louvers on both long sides
  // 8 louvers, one instanced draw; they tilt open while the blower runs
  const louvers = [];
  const louvInst = new THREE.InstancedMesh(new THREE.BoxGeometry(cx * 0.7, 0.004, 0.018), mat('plasticWhite'), 8);
  louvInst.castShadow = louvInst.receiveShadow = true; louvInst.name = 'acLouvers';
  ceil.add(louvInst); markDynamic(louvInst);
  const _lo = new THREE.Object3D();
  const setLouvers = (r) => {
    louvers.forEach(({ p, s }, i) => { _lo.position.copy(p); _lo.rotation.set(s * (0.15 + r * 0.6), 0, 0); _lo.updateMatrix(); louvInst.setMatrixAt(i, _lo.matrix); });
    louvInst.instanceMatrix.needsUpdate = true;
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) louvers.push({ p: new THREE.Vector3(0, -0.071, s * (cz / 2 - 0.035 - i * 0.022)), s });
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(cx * 0.72, 0.1), new THREE.MeshStandardMaterial({ color: 0x1b1b1b }));
    slot.rotation.x = Math.PI / 2; slot.position.set(0, -0.0705, s * (cz / 2 - 0.068)); ceil.add(slot);
  }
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
  setLouvers(0); louvInst.computeBoundingSphere();
  let lastLouv = 0;
  app.onUpdate((dt) => {
    run.target = sys.acRunning ? 1 : 0;
    const r = run.tick(dt);
    blower.setLevel(r); hum.setLevel(r); outside.setLevel(r);
    if (Math.abs(r - lastLouv) > 1e-4) { setLouvers(r); lastLouv = r; }
    setLoad('ac', 0); // 120V appliance (runs off shore/generator)
    mist.material.opacity = r * 0.16;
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
  registerInteractable([housing, intake, ...knobs], {
    id: 'ac.ceiling', label: 'Air conditioner (ceiling unit)', group: 'Climate',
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
