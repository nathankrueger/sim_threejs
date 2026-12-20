// Exterior lighting: clearance/marker lamps (5 amber cabover, 3 red rear ID,
// corner + side markers) as one 'ext.markers' fixture wired to the truck's
// running lights; oval LED stop/tail/turn lamps reading app.vehicleLights;
// rear + passenger porch lights.
import * as THREE from 'three';
import { CAMPER, OPENINGS, xr } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { createLight, getLight } from '../../core/lights.js';
import { onWall } from './util.js';

const C = CAMPER;

function markerLens(w = 0.075, h = 0.03) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.012, h + 0.012, 0.008), mat('plasticBlack'));
  base.position.z = 0.007; g.add(base);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('amberLens'));
  lens.rotation.x = Math.PI / 2; lens.scale.set(w / 2, h / 2, 0.014); lens.position.z = 0.011;
  g.add(lens);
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
  for (const [t, z] of [[0.8, -0.27], [0.8, 0], [0.8, 0.27], [0.74, -1.0], [0.74, 1.0]]) {
    const m = markerLens(); noseAt(t, z).add(m.g); amber.push(m.lens);
  }
  // --- side front amber markers (lower front corners) ---
  for (const wall of ['right', 'left']) {
    const w = onWall(wall, C.frontWallX - 0.06, C.wingBottomY + 0.08, 0);
    const m = markerLens(0.05, 0.025); w.add(m.g); group.add(w); amber.push(m.lens);
  }
  // --- rear: 3 red ID lights on the rear top edge, red corner + side markers ---
  for (const z of [-0.25, 0, 0.25]) {
    const w = onWall('rear', z, C.roofY - 0.04, 0.018);
    w.rotation.x = 0; const m = markerLens(0.07, 0.028); m.lens.material = mat('redLens'); w.add(m.g); group.add(w); red.push(m.lens);
  }
  for (const wall of ['right', 'left']) {
    const w = onWall(wall, C.rearWallX + 0.05, C.roofY - 0.28, 0);
    const m = markerLens(0.05, 0.025); m.lens.material = mat('redLens'); w.add(m.g); group.add(w); red.push(m.lens);
    const w2 = onWall(wall, xr(9), C.wingBottomY - 0.06, 0);
    const m2 = markerLens(0.06, 0.028); m2.lens.material = mat('redLens'); w2.add(m2.g); group.add(w2); red.push(m2.lens);
  }
  const markers = createLight({ id: 'ext.markers', label: 'Clearance / marker lights', group: 'Lights', parent: group, kind: 'none', lenses: amber, lensColor: 0xff8a10, lensGlow: 2.4, lensBase: 0xc46a00 });
  const markersRed = createLight({ id: 'ext.markers.red', label: 'Rear markers', group: 'Lights', parent: group, kind: 'none', lenses: red, lensColor: 0xff1a12, lensGlow: 2.4, lensBase: 0x8a0a0a, register: false });
  const baseSet = markers.set.bind(markers);
  markers.set = (v) => { baseSet(v); markersRed.set(v); return markers; };
  markers.set(false);

  // --- oval LED stop/tail/turn lamps ---
  const tails = [];
  for (const z of [-0.77, 0.77]) {
    const w = onWall('rear', z, C.floorY + 0.045, 0);
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.012, 32), mat('plasticBlack'));
    bezel.rotation.x = Math.PI / 2; bezel.scale.set(0.085, 1, 0.045); bezel.position.z = 0.009; w.add(bezel);
    const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x7a0606, roughness: 0.12, clearcoat: 1, emissive: 0xff1208, emissiveIntensity: 0 });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), lensMat);
    lens.rotation.x = Math.PI / 2; lens.scale.set(0.075, 0.036, 0.016); lens.position.z = 0.012; w.add(lens);
    for (let i = 0; i < 4; i++) {
      const led = new THREE.Mesh(new THREE.CircleGeometry(0.0085, 12), new THREE.MeshBasicMaterial({ color: 0x2a0303 }));
      led.position.set(-0.033 + i * 0.022, 0, 0.0285); w.add(led);
      tails.push({ side: Math.sign(z), led, lensMat });
    }
    group.add(w);
    tails.push({ side: Math.sign(z), lensMat, lens });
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
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.04), mat('plasticBlack'));
    housing.position.z = 0.023; w.add(housing);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.034, 0.012), mat('clearLens'));
    lens.position.set(0, -0.004, 0.042); w.add(lens);
    const chrome = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.005, 0.03), mat('chrome'));
    chrome.position.set(0, 0.026, 0.031); w.add(chrome);
    group.add(w);
    return createLight({ id, label, group: 'Lights', parent: w, position: [0, -0.03, 0.06], kind: 'spot', color: 0xfff0d6, intensity: 8, distance: 10, angle: 1.0, penumbra: 0.7, target, lenses: [lens], clickTargets: [lens, housing], lensGlow: 4 });
  };
  porch('ext.porch.rear', 'Rear porch light', 'rear', -0.53, C.floorY + 1.72, [0, -2.2, 1.6]);
  const sp = OPENINGS.speakers[0];
  porch('ext.porch.side', 'Passenger porch light', 'right', sp.x, sp.y - 0.13, [0, -2.2, 1.4]);
  return { markers };
}
