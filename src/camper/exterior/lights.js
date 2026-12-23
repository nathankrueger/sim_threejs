// Exterior lighting: clearance/marker lamps (5 amber cabover, 3 red rear ID,
// corner + side markers) as one 'ext.markers' fixture wired to the truck's
// running lights; oval LED stop/tail/turn lamps reading app.vehicleLights;
// rear + passenger porch lights.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { createLight, getLight } from '../../core/lights.js';
import { onWall, roundQuad, ringLoft } from './util.js';
import { rbox } from '../../core/geom.js';
import { plateauAt } from './contour.js';
import { markDynamic } from './merge.js';

const C = CAMPER;

/** Nose marker: a bevelled amber block on a thin white gasket (8450, 2772). */
function markerLens(w = 0.1, h = 0.05) {
  const g = new THREE.Group();
  const base = rbox(w + 0.010, h + 0.010, 0.006, mat('plasticWhite'), { r: 0.003 }); base.position.z = 0.003; g.add(base);
  const skin = (i, z) => roundQuad(-w / 2 + i, w / 2 - i, h / 2 - i, h / 2 - i, 0.010, 0.010, { arc: 5, side: 2, end: 2 }).map(([x, y]) => [x, z, y]);
  const lens = new THREE.Mesh(ringLoft([skin(0, 0), skin(0, 0.013), skin(0.003, 0.019), skin(0.010, 0.024)], { crown: 0.002, capSteps: 2 }).rotateX(Math.PI / 2), mat('amberLens'));
  lens.position.z = 0.005; g.add(lens);
  return { g, lens };
}

export function buildLights(app, group) {
  const amber = [], red = [];
  // --- cabover nose: 3 center + 2 corners near the top of the sloped face ---
  const N = C.noseProfile;
  const p7 = new THREE.Vector3(N.tip.x, N.tip.y, 0), p8 = new THREE.Vector3(N.upperFront.x, N.upperFront.y, 0);
  const Y = p8.clone().sub(p7).normalize(), Z = new THREE.Vector3(Y.y, -Y.x, 0), X = new THREE.Vector3(0, 0, -1);
  const noseAt = (t, z) => {
    const g = new THREE.Group(); g.matrixAutoUpdate = false;
    const p = p7.clone().lerp(p8, t).addScaledVector(Z, 0.002); p.z = z;
    g.matrix.makeBasis(X, Y, Z).setPosition(p);
    group.add(g); return g;
  };
  for (const [t, z] of [[0.8, -0.23], [0.8, 0], [0.8, 0.23], [0.74, -1.0], [0.74, 1.0]]) {
    const m = markerLens(); noseAt(t, z).add(m.g); amber.push(m.lens);
  }
  // --- rear: 3 red ID lamps on the sloped rear face of the roof plateau, tall red corner lamps
  // outboard of the awning arms, red side markers (photos 5813, 2824) ---
  const redLamp = (w, h, d = 0.022) => { // moulded rectangular lamp: lens block on a thin base
    const g = new THREE.Group();
    const base = rbox(w + 0.01, h + 0.01, 0.006, mat('redLens'), { r: 0.003 }); base.position.z = 0.003; g.add(base);
    const lens = rbox(w, h, d, mat('redLens'), { r: Math.min(w, h) * 0.3 }); lens.position.z = d / 2 + 0.004; g.add(lens);
    red.push(base, lens); return g;
  };
  { const xa = C.rearWallX + 0.036, y0 = C.roofY - 0.046;      // middle of the plateau's rear ramp
    const slope = Math.atan2(plateauAt(C.rearWallX + 0.046, 0) - plateauAt(C.rearWallX + 0.026, 0), 0.02);
    for (const z of [-0.286, -0.05, 0.186]) {
      const p = new THREE.Group(); p.position.set(xa, y0 + plateauAt(xa, z), z);
      p.rotation.set(0, -Math.PI / 2, 0); p.rotateX(-(Math.PI / 2 - slope));
      p.add(redLamp(0.1, 0.044)); group.add(p);
    } }
  for (const z of [-1.115, 1.045]) { const w = onWall('rear', z, 3.215, 0); w.add(redLamp(0.05, 0.105)); group.add(w); }
  for (const wall of ['right', 'left']) { const w = onWall(wall, -1.975, 1.575, 0); // small rounded lens in a slim bezel (2824, 9458)
    const lens = new THREE.Mesh(new THREE.CapsuleGeometry(0.0165, 0.064, 8, 20).rotateZ(Math.PI / 2).scale(1, 1, 0.75), mat('redLens')); lens.position.z = 0.004; w.add(lens); red.push(lens);
    const bz = new THREE.Mesh(new THREE.CapsuleGeometry(0.0205, 0.064, 6, 20).rotateZ(Math.PI / 2).scale(1, 1, 0.24), mat('redLens')); bz.position.z = 0.0005; w.add(bz); red.push(bz); group.add(w); }
  const markers = createLight({ id: 'ext.markers', label: 'Clearance / marker lights', group: 'Lights', parent: group, kind: 'none', lenses: amber, lensColor: 0xff8a10, lensGlow: 2.4, lensBase: 0xdc7c0c });
  const markersRed = createLight({ id: 'ext.markers.red', label: 'Rear markers', group: 'Lights', parent: group, kind: 'none', lenses: red, lensColor: 0xff1a12, lensGlow: 2.4, lensBase: 0x8a0a0a, register: false });
  markDynamic(markers.lensMat, markersRed.lensMat);
  const baseSet = markers.set.bind(markers);
  markers.set = (v) => { baseSet(v); markersRed.set(v); return markers; };
  markers.set(false);

  // --- oval LED stop/tail/turn lamps ---
  const tails = [];
  for (const z of [-0.835, 0.733]) {
    const w = onWall('rear', z, 1.297, 0);
    const bezel = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('rubberBlack'));
    bezel.rotation.x = Math.PI / 2; bezel.scale.set(0.104, 0.03, 0.062); bezel.position.z = 0.001; w.add(bezel); // black grommet
    const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x7a0606, roughness: 0.12, clearcoat: 1, emissive: 0xff1208, emissiveIntensity: 0 });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), lensMat);
    lens.rotation.x = Math.PI / 2; lens.scale.set(0.074, 0.017, 0.043); lens.position.z = 0.0215; w.add(lens);
    for (let i = 0; i < 4; i++) {
      const led = new THREE.Mesh(new THREE.CircleGeometry(0.0075, 14), new THREE.MeshBasicMaterial({ color: 0x2a0303 }));
      led.position.set(-0.027 + i * 0.018, 0, 0.0386 - Math.abs(i - 1.5) * 0.0008); w.add(led);
      tails.push({ side: Math.sign(z), led, lensMat }); markDynamic(led.material);
    }
    group.add(w);
    tails.push({ side: Math.sign(z), lensMat, lens }); markDynamic(lensMat);
  }
  let lastRunning = null;
  app.onUpdate((dt, t) => {
    const V = app.vehicleLights;
    if (V.running !== lastRunning) { lastRunning = V.running; getLight('ext.markers')?.set(V.running); }
    const blink = (t % 0.7) < 0.38;
    for (const tl of tails) {
      const turn = (tl.side < 0 ? V.left : V.right) || V.hazard;
      let k = V.running ? 0.55 : 0;
      if (V.brake) k = 3.2;
      if (turn) k = blink ? 3.2 : (V.running ? 0.55 : 0);
      if (tl.lens) tl.lensMat.emissiveIntensity = k;
      if (tl.led) tl.led.material.color.setRGB(0.16 + k * 0.28, 0.01 + k * 0.03, 0.01);
    }
  });

  // --- porch lights ---
  const porch = (id, label, wall, a, y, target) => {
    const w = onWall(wall, a, y, 0);
    const housing = rbox(0.16, 0.096, 0.036, mat('plasticBlack'), { r: 0.012 }); housing.position.z = 0.019; w.add(housing);
    const chrome = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.064), mat('chrome')); chrome.position.z = 0.0385; w.add(chrome);
    const lens = rbox(0.132, 0.068, 0.02, mat('clearLens'), { r: 0.008 }); lens.position.z = 0.046; w.add(lens);
    for (let i = 0; i < 4; i++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.0016, 0.004), mat('clearLens')); rib.position.set(0, -0.024 + i * 0.016, 0.057); w.add(rib); }
    group.add(w);
    return createLight({ id, label, group: 'Lights', parent: w, position: [0, -0.03, 0.06], kind: 'spot', color: 0xfff0d6, intensity: 8, distance: 10, angle: 1.0, penumbra: 0.7, target, lenses: [lens], clickTargets: [lens, housing], lensGlow: 4 });
  };
  porch('ext.porch.rear', 'Rear porch light', 'rear', -0.505, 2.935, [0, -2.2, 1.6]);
  porch('ext.porch.side', 'Passenger porch light', 'right', -1.41, 2.122, [0, -2.2, 1.4]); // under the rear speaker
  return { markers };
}
