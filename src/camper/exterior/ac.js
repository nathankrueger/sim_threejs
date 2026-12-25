// Dometic low-profile rooftop AC (shroud with rear grille) + the unit on the
// ceiling (geometry in ac-ceiling.js). Reacts to sys.acRunning
// (thermostat-driven): side outlets open, interior fan + exterior compressor/fan
// sound, cold-air mist from the vents.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox } from '../../core/geom.js';
import { Actuator, Smoother, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, toneLoop, playSfx } from '../../core/audio.js';
import { sys, has120V, setLoad } from '../../core/systems.js';
import { roundQuad, ringLoft, labelPlane } from './util.js';
import { roofYAt } from './shell.js';
import { mergeGeometries } from '../../core/geom.js';
import { PLACE, buildCeilingUnit } from './ac-ceiling.js';

const C = CAMPER;

export function buildAC(app, group) {
  const A = OPENINGS.roof.ac;
  const x = A.x, xS = A.shroudX, z = A.z, yR = roofYAt(xS);
  const root = new THREE.Group(); root.name = 'ac';
  group.add(root);
  // ---- shroud (Dometic low-profile cover): measured on its outline in 5546, 9458 and 5683, its footprint in 5614. The top runs level at y 3.72 from x -0.27 to 0.37 and rounds off
  // steeply at the front; the rear face leans, the top narrows forward; three rows of round holes in the rear face and along the rear half of both sides, the last ones of a row smaller.
  const Lx = 1.07, xB = -Lx / 2, T = (px) => THREE.MathUtils.clamp((px - xB) / Lx, 0, 1), W = (px) => 0.370 - 0.015 * T(px);
  const lvl = [ // height; how far the outline has drawn in at the rear, at the sides (rear end, front end), at the front
    [0.000, 0, 0, 0, 0], [0.020, 0, 0, 0, 0], [0.026, 0.004, 0.004, 0.004, 0.004], [0.028, 0.012, 0.012, 0.012, 0.013], [0.034, 0.015, 0.014, 0.015, 0.018], [0.070, 0.019, 0.018, 0.022, 0.032], [0.104, 0.026, 0.026, 0.034, 0.053], [0.140, 0.040, 0.038, 0.050, 0.083],
    [0.172, 0.060, 0.054, 0.070, 0.122], [0.200, 0.080, 0.068, 0.092, 0.165], [0.224, 0.099, 0.082, 0.116, 0.212], [0.240, 0.115, 0.094, 0.138, 0.258], [0.250, 0.131, 0.108, 0.158, 0.302], [0.256, 0.154, 0.128, 0.182, 0.345], [0.2585, 0.180, 0.152, 0.206, 0.380],
  ];
  const at = (y, i) => { let k = 4; while (k < lvl.length - 2 && lvl[k + 1][0] < y) k++; const [p, q] = [lvl[k], lvl[k + 1]], f = (y - p[0]) / (q[0] - p[0]); return [p[i] + (q[i] - p[i]) * f, (q[i] - p[i]) / (q[0] - p[0])]; };      // inset at a height, and how fast it grows
  const rings = lvl.map(([y, ir, sr, sf, jf]) => { const x0 = xB + ir, x1 = -xB - jf; return roundQuad(x0, x1, W(x0) - sr, W(x1) - sf, 0.055 + ir * 0.25, Math.min(0.085 + jf * 0.36, (W(x1) - sf) * 0.88), { arc: 7, side: 3, end: 2 }).map(([px, pz]) => [px, y, pz]); });
  const shroud = new THREE.Mesh(ringLoft(rings, { crown: 0.012, capSteps: 5 }), mat('plasticWhite'));
  shroud.position.set(xS, yR + 0.014, z);
  shroud.castShadow = shroud.receiveShadow = true; shroud.name = 'acShroud';
  root.add(shroud);
  // the holes: dark discs laid on the skin
  const holes = [], up = new THREE.Vector3(0, 0, 1), nrm = new THREE.Vector3(), qh = new THREE.Quaternion();
  const hole = (px, py, pz, nx, ny, nz, r) => { const d = new THREE.CircleGeometry(r, 14); nrm.set(nx, ny, nz).normalize(); d.applyQuaternion(qh.setFromUnitVectors(up, nrm)); d.translate(px + nrm.x * 0.0012, py + nrm.y * 0.0012, pz + nrm.z * 0.0012); holes.push(d); };
  const sideAt = (y, px) => { const [r, dr] = at(y, 2), [f, df] = at(y, 3), x0 = xB + at(y, 1)[0], x1 = -xB - at(y, 4)[0], t = (px - x0) / (x1 - x0), w0 = W(x0) - r, q = 0.055 + (x0 - xB) * 0.25, e = Math.max(0, x0 + q - px) / q; return [w0 + (W(x1) - f - w0) * t - q * (1 - Math.sqrt(1 - e * e)), dr + (df - dr) * t, e]; };      // half width there, its slope, how far round the rear corner
  for (let r = 0; r < 3; r++) {
    const y = 0.135 + r * 0.0255, [ir, sr] = at(y, 1), n = r === 1 ? 14 : 13, m = [16, 15, 13][r], x0 = [-0.275, -0.280, -0.250][r];
    for (let c = 0; c < n; c++) hole(xB + ir, y, (c - (n - 1) / 2) * 0.0295, -1, sr, 0, 0.0092);
    for (let c = 0; c < m; c++) { const px = x0 - xS + c * 0.0278, [w, sl, e] = sideAt(y, px); for (const sd of [-1, 1]) hole(px, y, sd * w, 0.02 - e, sl, sd * Math.sqrt(1 - e * e), 0.0086 * Math.min(1, 0.45 + 0.19 * (m - 1 - c))); }
  }
  const grille = new THREE.Mesh(mergeGeometries(holes), new THREE.MeshStandardMaterial({ color: 0x0a0b0c, roughness: 0.85 }));
  shroud.add(grille); grille.name = 'acHoles';
  const logo = labelPlane(0.175, 0.030, (g, Wd, Hh) => { g.fillStyle = '#0f1012'; g.beginPath(); g.moveTo(Hh * 0.1, Hh * 0.82); g.lineTo(Hh * 0.55, Hh * 0.18); g.lineTo(Hh * 0.9, Hh * 0.18); g.lineTo(Hh * 0.5, Hh * 0.82); g.closePath(); g.fill(); g.font = `900 ${Hh * 0.84}px "Arial Black", Arial`; g.textBaseline = 'middle'; g.fillText('DOMETIC', Hh * 1.10, Hh * 0.53, Wd - Hh * 1.14); g.strokeStyle = '#0f1012'; g.lineWidth = Hh * 0.055; g.strokeText('DOMETIC', Hh * 1.10, Hh * 0.53, Wd - Hh * 1.14); }, { pxPerM: 1800, pad: 0.018 });
  { // on both sides (5546, 5683), bent to the skin: a flat plate stood 2 mm off it, enough for a row of dark dots under the letters
    logo.material.depthWrite = false;      // from afar its polygonOffset is worth a centimetre: the corner shadows drew a dashed line along its lower edge
    const lx = 0.340 - xS, c = logo.geometry.attributes.uv, U = [c.getX(0), c.getX(1)], V = [c.getY(2), c.getY(0)];
    for (const sd of [1, -1]) { const g = new THREE.PlaneGeometry(0.175, 0.030, 10, 6), P = g.attributes.position, q = g.attributes.uv;
      for (let i = 0; i < P.count; i++) { const px = lx + sd * P.getX(i), y = 0.160 + P.getY(i); P.setXYZ(i, px, y, sd * (sideAt(y, px)[0] + 0.0006)); q.setXY(i, U[0] + (U[1] - U[0]) * q.getX(i), V[0] + (V[1] - V[0]) * q.getY(i)); }
      g.computeVertexNormals(); const l = new THREE.Mesh(g, logo.material); l.receiveShadow = true; l.name = 'acLogo'; shroud.add(l); } }
  const base = rbox(Lx - 0.10, 0.044, 0.62, new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.8 }), { r: 0.01 });
  base.position.set(xS, yR - 0.002, z); root.add(base);      // reaches into the roof on both sides of the ridge, where that is 2 cm lower

  // ---- ceiling unit (ac-ceiling.js): stands 7 cm ahead of the roof unit's middle, measured in 3076 ----
  const cx = 0.6, cz = 0.536, ceil = new THREE.Group(); ceil.position.set(PLACE.x, C.ceilingY - 0.012, PLACE.z); root.add(ceil);
  { const q = rbox(cx - 0.012, 0.024, cz - 0.012, mat('plasticWhite'), { r: 0.003 }); q.position.y = 0.011; q.name = 'acCeilingSkirt'; q.castShadow = false; ceil.add(q); }      // the ceiling falls away on both sides of the ridge: this closes the gap round the level unit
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
  registerInteractable(unit.fixed, {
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
