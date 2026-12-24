// Exterior lighting: clearance/marker lamps (5 amber cabover, 3 red rear ID,
// corner + side markers) as one 'ext.markers' fixture wired to the truck's
// running lights; oval LED stop/tail/turn lamps reading app.vehicleLights;
// rear + passenger porch lights.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { createLight, getLight } from '../../core/lights.js';
import { onWall, roundQuad, ringLoft } from './util.js';
import { rbox, roundedRectShape } from '../../core/geom.js';
import { roofRise } from './contour.js';
import { markDynamic } from './merge.js';
import { porchLight } from './porch-light.js';
import { signalGain } from '../../core/outgain.js';
import { ringSweep, sealantRing, joined } from './hatch-parts.js';

const C = CAMPER;
const ringSweepPlate = (w, h, r, z) => joined([ringSweep(w, h, r, [[-0.0010, z], [0, z - 0.0010], [0, -0.0010]], 6), new THREE.ShapeGeometry(roundedRectShape(w - 0.002, h - 0.002, r - 0.001), 6).translate(0, 0, z)]);

/** Nose marker: a bevelled amber block on a thin white gasket (8450, 2772). */
function markerLens(w = 0.1, h = 0.05) {
  const g = new THREE.Group();
  const base = rbox(w + 0.010, h + 0.010, 0.006, mat('plasticWhite'), { r: 0.003 }); base.position.z = 0.003; g.add(base);
  const skin = (i, z) => roundQuad(-w / 2 + i, w / 2 - i, h / 2 - i, h / 2 - i, 0.010, 0.010, { arc: 5, side: 2, end: 2 }).map(([x, y]) => [x, z, y]);
  const lens = new THREE.Mesh(ringLoft([skin(0, 0), skin(0, 0.013), skin(0.003, 0.019), skin(0.010, 0.024)], { crown: 0.002, capSteps: 2 }).rotateX(Math.PI / 2), mat('amberLens'));
  const P = lens.geometry.attributes.position, uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i) / w + 0.5; uv[i * 2 + 1] = P.getY(i) / h + 0.5; }
  lens.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  lens.position.z = 0.005; g.add(lens);
  return { g, lens };
}

const radial = (w, h, stops) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.scale(w / 2, h / 2); const q = g.createRadialGradient(1, 1, 0, 1, 1, 1); for (const [t, col] of stops) q.addColorStop(t, col); g.fillStyle = q; g.fillRect(0, 0, 2, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
/** Face of the side markers: slanted prisms on one half, small dots on the other, a dark lamp socket behind the middle; below it a strip for lenses without a pattern. */
const prisms = () => {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), F = H * 0.86; g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, W, H);
  g.save(); g.beginPath(); g.rect(0, 0, W * 0.47, F); g.clip(); for (let j = -2; j < 40; j++) for (let i = -8; i < 26; i++) { const x = i * 11 + j * 5.5, y = j * 8, v = (i + j) & 1 ? 255 : 168; g.fillStyle = `rgb(${v},${v * 0.9},${v * 0.9})`; g.save(); g.translate(x, y); g.rotate(0.62); g.fillRect(0, 0, 9, 6); g.restore(); } g.restore();
  for (let j = 0; j * 7 < F; j++) for (let i = 0; W * 0.49 + i * 8 < W; i++) { g.fillStyle = 'rgba(96,70,70,0.75)'; g.beginPath(); g.arc(W * 0.49 + i * 8 + (j & 1) * 4, j * 7 + 4, 1.9, 0, 7); g.fill(); }
  { const q = g.createRadialGradient(W * 0.5, F * 0.5, 4, W * 0.5, F * 0.5, 66); q.addColorStop(0, 'rgba(24,8,8,0.80)'); q.addColorStop(0.45, 'rgba(40,14,14,0.45)'); q.addColorStop(1, 'rgba(60,20,20,0)'); g.fillStyle = q; g.save(); g.translate(W * 0.5, F * 0.5); g.scale(1, 0.55); g.translate(-W * 0.5, -F * 0.5); g.fillRect(0, -H, W, H * 3); g.restore(); }
  g.strokeStyle = '#d2d2d2'; g.lineWidth = 34; g.strokeRect(0, -4, W, F + 8); g.fillStyle = '#d2d2d2'; g.fillRect(0, F * 0.98, W, H * 0.07);      // plain rim
  g.fillStyle = '#949494'; g.fillRect(0, H * 0.93, W, H * 0.07);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const lampSpot = () => radial(128, 64, [[0, '#ffffff'], [0.30, '#f0e6dc'], [0.75, '#a89a90'], [1, '#867a70']]);
/** Light spilling from a lit marker onto the white shell round it: a soft patch that adds to the picture. */
function spill() {
  const m = new THREE.MeshBasicMaterial({ color: 0x000000, map: radial(128, 128, [[0, '#ffffff'], [0.22, '#b0b0b0'], [0.45, '#585858'], [0.7, '#202020'], [1, '#000000']]), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return { on: false, mat: m, at(g, w = 0.46, h = 0.30) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.z = 0.0015; q.name = 'markerSpill'; q.raycast = () => {}; q.userData.noPick = true; q.castShadow = q.receiveShadow = false; g.add(q); } };
}

export function buildLights(app, group) {
  const amber = [], red = [], halo = spill();
  // --- cabover nose: 3 center + 2 corners near the top of the sloped face ---
  const N = C.noseProfile;
  const p7 = new THREE.Vector3(N.tip.x, N.tip.y, 0), p8 = new THREE.Vector3(N.upperFront.x, N.upperFront.y, 0);
  const X = new THREE.Vector3(0, 0, -1);
  const noseAt = (t, z) => {
    const g = new THREE.Group(); g.matrixAutoUpdate = false;
    const at = (k) => { const q = p7.clone().lerp(p8, k); q.y += roofRise(q.x, z); q.z = z; return q; }, y = at(t).sub(at(t - 0.05)).normalize(), n = new THREE.Vector3(y.y, -y.x, 0);      // the face bulges up toward the middle
    g.matrix.makeBasis(X, y, n).setPosition(at(t).addScaledVector(n, 0.002));
    group.add(g); return g;
  };
  for (const [t, z] of [[0.940, -0.23], [0.940, 0], [0.940, 0.23], [0.906, -1.045], [0.906, 1.045]]) {
    const m = markerLens(), at = noseAt(t, z); at.add(m.g); halo.at(at, Math.abs(z) > 0.9 ? 0.24 : 0.46); amber.push(m.lens);
  }
  // --- rear: 3 red ID lamps on the upright rear face of the roof's gable, above the rolled-up awning; tall red corner lamps
  // outboard of the awning arms, red side markers (photos 5813, 2824) ---
  const redLamp = (w, h, d = 0.022) => { // moulded rectangular lamp: lens block on a thin base
    const g = new THREE.Group();
    const base = rbox(w + 0.01, h + 0.01, 0.006, mat('redLens'), { r: 0.003 }); base.position.z = 0.003; g.add(base);
    const lens = rbox(w, h, d, mat('redLens'), { r: Math.min(w, h) * 0.3 }); lens.position.z = d / 2 + 0.004; g.add(lens);
    red.push(lens); return g;                                   // only the lens lights up, not the plate it sits on
  };
  for (const z of [-0.230, 0, 0.230]) { const w = onWall('rear', z, 3.383, 0); w.add(redLamp(0.1, 0.044)); group.add(w); }
  for (const z of [-1.058, 1.054]) { const w = onWall('rear', z, 3.146, 0); w.add(redLamp(0.056, 0.100)); group.add(w); }
  for (const l of red) { const u = l.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5, 0.02); }      // the plain dark strip along the picture's lower edge
  for (const wall of ['right', 'left']) { // side markers: a deep rounded box lens in white sealant on a white base, its face in two fields, the socket showing dark through the middle (5662, 3060)
    const w = onWall(wall, -1.905, 1.545, 0), W = 0.110, h = 0.052, flip = wall === 'left' ? -1 : 1;      // the prism field is the rear one, the tab sits at the front end
    const base = new THREE.Mesh(ringSweepPlate(W + 0.007, h + 0.007, 0.020, 0.0035), mat('plasticWhite')); base.castShadow = base.receiveShadow = true; w.add(base, sealantRing(W + 0.007, h + 0.007, 0.020, { seed: 6, band: 0.0045, high: 0.0018 }));
    const skin = (i, z) => roundQuad(-W / 2 + i, W / 2 - i, h / 2 - i, h / 2 - i, 0.0165, 0.0165, { arc: 6, side: 3, end: 2 }).map(([x, y]) => [x, z, y]), lens = new THREE.Mesh(ringLoft([skin(0, 0), skin(0.0006, 0.0165), skin(0.0022, 0.0195), skin(0.0052, 0.0212), skin(0.0110, 0.0222)], { crown: 0.0012, capSteps: 2 }).rotateX(Math.PI / 2), mat('redLens'));
    { const P = lens.geometry.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = 0.5 + flip * P.getX(i) / W * 0.98; uv[i * 2 + 1] = 0.54 + P.getY(i) / h * 0.86; } lens.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    lens.position.z = 0.0030; lens.castShadow = lens.receiveShadow = true; w.add(lens); red.push(lens);
    const tab = rbox(0.0060, 0.0110, 0.0100, mat('redLens'), { r: 0.001 }); tab.position.set(flip * (W / 2 + 0.0012), 0, 0.0100); { const u = tab.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.02, 0.12); } w.add(tab); red.push(tab); group.add(w); }
  const markers = createLight({ id: 'ext.markers', label: 'Clearance / marker lights', group: 'Lights', parent: group, kind: 'none', lenses: amber, lensColor: 0xff8a10, signal: true, lensGlow: 1.75, lensBase: 0xdc7c0c });
  const markersRed = createLight({ id: 'ext.markers.red', label: 'Rear markers', group: 'Lights', parent: group, kind: 'none', lenses: red, lensColor: 0xff0a05, signal: true, lensGlow: 0.26, lensBase: 0xa3202a, register: false });
  markersRed.lensMat.map = prisms();
  markers.lensMat.emissiveMap = lampSpot();                                    // the lamp behind the lens shows as a brighter middle
  markDynamic(markers.lensMat, markersRed.lensMat, halo.mat);
  const baseSet = markers.set.bind(markers);
  markers.set = (v) => { baseSet(v); markersRed.set(v); halo.on = !!v; return markers; };
  markers.set(false);

  // --- oval LED stop/tail/turn lamps ---
  const tails = [];
  for (const z of [-0.750, 0.745]) {
    const w = onWall('rear', z, 1.390, 0);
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
    const blink = (t % 0.7) < 0.38, sg = signalGain.value;
    halo.mat.visible = halo.on; if (halo.on) halo.mat.color.setRGB(0.170 * sg, 0.047 * sg, 0.003 * sg);
    for (const tl of tails) {
      const turn = (tl.side < 0 ? V.left : V.right) || V.hazard;
      let k = V.running ? 0.55 : 0;
      if (V.brake) k = 3.2;
      if (turn) k = blink ? 3.2 : (V.running ? 0.55 : 0);
      if (tl.lens) tl.lensMat.emissiveIntensity = k * 0.9 * sg;
      if (tl.led) tl.led.material.color.setRGB(k ? k * 0.5 * sg : 0.02, k * 0.035 * sg, 0.002);
    }
  });

  // --- porch lights ---
  // rear: 176 mm left of the door frame, 270 mm below its top (5813, 5597); side: 139 mm under the speaker's middle, 12 mm above the seam moulding (9458)
  const D = OPENINGS.entryDoor, porch = (id, label, wall, a, y, target) => { const w = onWall(wall, a, y, 0); group.add(w); return porchLight(w, { id, label, target }); };
  porch('ext.porch.rear', 'Rear porch light', 'rear', D.frameZ[0] - 0.176, D.frameTopY - 0.270, [0, -2.2, 1.6]);
  porch('ext.porch.side', 'Passenger porch light', 'right', -1.252, 2.107, [0, -2.2, 1.4]); // under the rear speaker
  return { markers };
}
