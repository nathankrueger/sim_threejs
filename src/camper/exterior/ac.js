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
import { roundQuad, ringLoft, labelPlane } from './util.js';
import { roofYAt } from './shell.js';
import { mergeGeometries } from '../../core/geom.js';
import { markDynamic } from './merge.js';

const C = CAMPER;

export function buildAC(app, group) {
  const A = OPENINGS.roof.ac;
  const x = A.x, z = A.z, yR = roofYAt(x);
  const root = new THREE.Group(); root.name = 'ac';
  group.add(root);
  // ---- shroud (Dometic low-profile cover, 5614 / 6251 / 5546): tallest at the rear, sloping and narrowing to the
  // front; a rolled rim, steep sides, a clear shoulder round the crowned top; round holes low in the rear face and
  // along the rear half of both sides.
  const Lx = 1.03, xB = -Lx / 2, T = (px) => THREE.MathUtils.clamp((px - xB) / Lx, 0, 1), W = (px) => 0.37 - 0.04 * T(px);
  const lvl = [ // inset rear / side / front, height at the rear / front end
    [0, 0, 0, 0.000, 0.000], [0, 0, 0, 0.020, 0.020], [0.004, 0.004, 0.004, 0.026, 0.026], [0.014, 0.013, 0.014, 0.028, 0.028], [0.017, 0.016, 0.020, 0.034, 0.034],
    [0.024, 0.020, 0.040, 0.080, 0.055], [0.034, 0.026, 0.075, 0.125, 0.080], [0.060, 0.038, 0.130, 0.165, 0.108], [0.115, 0.062, 0.200, 0.203, 0.136], [0.158, 0.082, 0.250, 0.226, 0.152], [0.172, 0.092, 0.268, 0.231, 0.157], [0.195, 0.112, 0.300, 0.234, 0.161],
  ];
  const sideY = (k, px) => { const t = T(px); return lvl[k][3] + (lvl[k][4] - lvl[k][3]) * t * (0.72 + 0.28 * t); };
  const rings = lvl.map(([ir, is, jf], k) => { const x0 = xB + ir, x1 = -xB - jf; return roundQuad(x0, x1, W(x0) - is, W(x1) - is, 0.055 + ir * 0.12, 0.085 + jf * 0.18, { arc: 7, side: 16, end: 10 }).map(([px, pz]) => [px, sideY(k, px), pz]); });
  const shroud = new THREE.Mesh(ringLoft(rings, { crown: 0.010, capSteps: 6, capY: (px) => sideY(lvl.length - 1, px) }), mat('plasticWhite'));
  shroud.position.set(x, yR + 0.024, z);
  shroud.castShadow = shroud.receiveShadow = true; shroud.name = 'acShroud';
  root.add(shroud);
  // the holes: dark discs laid on the skin
  const holes = [], up = new THREE.Vector3(0, 0, 1), nrm = new THREE.Vector3(), qh = new THREE.Quaternion();
  const hole = (px, py, pz, nx, ny, nz) => { const d = new THREE.CircleGeometry(0.0100, 14); nrm.set(nx, ny, nz).normalize(); d.applyQuaternion(qh.setFromUnitVectors(up, nrm)); d.translate(px + nrm.x * 0.0012, py + nrm.y * 0.0012, pz + nrm.z * 0.0012); holes.push(d); };
  const skin = (y, i) => { for (let k = 4; k < 6; k++) { const y0 = lvl[k][3], y1 = lvl[k + 1][3]; if (y <= y1 || k === 5) return [lvl[k][i] + (lvl[k + 1][i] - lvl[k][i]) * (y - y0) / (y1 - y0), (lvl[k + 1][i] - lvl[k][i]) / (y1 - y0)]; } return [0, 0]; };
  for (let r = 0; r < 3; r++) {
    const y = 0.052 + r * 0.0265, [ir, sr] = skin(y, 0);
    for (let c = 0; c < 14 - (r === 1 ? 0 : 1); c++) hole(xB + ir, y, (c - (r === 1 ? 6.5 : 6)) * 0.0305, -1, sr, 0);
    const ys = 0.048 + r * 0.0225, n = [17, 16, 11][r];
    for (let c = 0; c < n; c++) { const px = xB + 0.115 + (c + (r % 2) * 0.5) * 0.0305, t = T(px), f = (0.72 + 0.28 * t) * t, k = ys < sideY(5, px) ? 4 : 5, y0 = sideY(k, px), y1 = sideY(k + 1, px), q = Math.min(1, (ys - y0) / (y1 - y0)), is = lvl[k][1] + (lvl[k + 1][1] - lvl[k][1]) * q; if (q > 1 || f < 0) continue; for (const sd of [-1, 1]) hole(px, ys, sd * (W(px) - is), 0.04, 0.12, sd); }
  }
  const grille = new THREE.Mesh(mergeGeometries(holes), new THREE.MeshStandardMaterial({ color: 0x0a0b0c, roughness: 0.85 }));
  shroud.add(grille); grille.name = 'acHoles';
  const logo = labelPlane(0.17, 0.026, (g, Wd, Hh) => { g.fillStyle = '#26282b'; g.beginPath(); g.moveTo(Hh * 0.1, Hh * 0.82); g.lineTo(Hh * 0.55, Hh * 0.18); g.lineTo(Hh * 0.9, Hh * 0.18); g.lineTo(Hh * 0.5, Hh * 0.82); g.closePath(); g.fill(); g.font = `900 ${Hh * 0.84}px "Arial Black", Arial`; g.textBaseline = 'middle'; g.fillText('DOMETIC', Hh * 1.15, Hh * 0.53, Wd - Hh * 1.2); }, { pxPerM: 2600 });
  { const lx = 0.27; logo.position.set(lx, 0.056, W(lx) - 0.0165); logo.rotation.set(-0.12, 0.04, 0); shroud.add(logo); }
  const base = rbox(Lx - 0.10, 0.03, 0.62, new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.8 }), { r: 0.01 });
  base.position.set(x, yR + 0.013, z); root.add(base);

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
