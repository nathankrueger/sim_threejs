// Exterior lighting: clearance/marker lamps (5 amber cabover, 3 red rear ID,
// corner + side markers) as one 'ext.markers' fixture wired to the truck's
// running lights; oval LED stop/tail/turn lamps reading app.vehicleLights;
// rear + passenger porch lights.
import * as THREE from 'three';
import { far } from '../../core/far.js';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { createLight, getLight } from '../../core/lights.js';
import { onWall, roundQuad, ringLoft } from './util.js';
import { rbox, roundedRectShape } from '../../core/geom.js';
import { roofRise } from './contour.js';
import { markDynamic } from './merge.js';
import { porchLight } from './porch-light.js';
import { signalGain } from '../../core/outgain.js';
import { trick, LENS } from '../../core/tricks.js';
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
/** Faces of the red lamps. Upper half, the side markers: slanted prisms on one half, small dots on the other, a dark lamp socket behind the middle. Lower half, the lamps on the rear wall: a fine grid, a little darker red (5813). */
const prisms = () => {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H * 2; const g = c.getContext('2d'), F = H * 0.86; g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, W, H);
  g.save(); g.beginPath(); g.rect(0, 0, W * 0.47, F); g.clip(); for (let j = -2; j < 40; j++) for (let i = -8; i < 26; i++) { const x = i * 11 + j * 5.5, y = j * 8, v = (i + j) & 1 ? 216 : 186; g.fillStyle = `rgb(${v},${v * 0.9},${v * 0.9})`; g.save(); g.translate(x, y); g.rotate(0.62); g.fillRect(0, 0, 9, 6); g.restore(); } g.restore();
  for (let j = 0; j * 7 < F; j++) for (let i = 0; W * 0.49 + i * 8 < W; i++) { g.fillStyle = 'rgba(120,92,92,0.45)'; g.beginPath(); g.arc(W * 0.49 + i * 8 + (j & 1) * 4, j * 7 + 4, 1.9, 0, 7); g.fill(); }
  { const q = g.createRadialGradient(W * 0.5, F * 0.5, 4, W * 0.5, F * 0.5, 66); q.addColorStop(0, 'rgba(24,8,8,0.42)'); q.addColorStop(0.45, 'rgba(40,14,14,0.26)'); q.addColorStop(1, 'rgba(60,20,20,0)'); g.fillStyle = q; g.save(); g.translate(W * 0.5, F * 0.5); g.scale(1, 0.55); g.translate(-W * 0.5, -F * 0.5); g.fillRect(0, -H, W, H * 3); g.restore(); }
  g.strokeStyle = '#d2d2d2'; g.lineWidth = 34; g.strokeRect(0, -4, W, F + 8); g.fillStyle = '#d2d2d2'; g.fillRect(0, F * 0.98, W, H * 0.07);      // plain rim
  g.fillStyle = '#d2746b'; g.fillRect(0, H, W, H); g.save(); g.beginPath(); g.rect(W * 0.13, H * 1.17, W * 0.74, H * 0.66); g.clip(); g.fillStyle = 'rgba(70,20,20,0.20)'; for (let x = 0; x < W; x += 10) g.fillRect(x, H, 3, H); for (let y = H; y < H * 2; y += 10) g.fillRect(0, y, W, 3); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
/** What the red lamps show when they burn: a deep red body and the bright points of the lamp behind it (8489): side markers one, the three on the roof two, the tall corner lamps three (the lowest quarter). */
const redGlow = () => {
  const W = 256, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = 'rgb(104,5,4)'; g.fillRect(0, 0, W, H);
  const spot = (x, y, r, k, flat = 0.5) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [t, col] of [[0, '255,196,168'], [0.22, '255,120,92'], [0.55, '226,34,26'], [1, '104,5,4']]) q.addColorStop(t, `rgba(${col},${t < 1 ? k : 0})`); g.save(); g.translate(x * W, y * H); g.scale(r * W, r * H * flat); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  spot(0.5, 0.23, 0.17, 1, 0.9); spot(0.45, 0.625, 0.11, 1); spot(0.62, 0.625, 0.08, 0.6); for (const [x, k] of [[0.30, 0.9], [0.52, 0.7], [0.70, 1]]) spot(x, 0.875, 0.10, k);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
/** Face of the amber nose markers (2772, 8450): a light bevel round a flat field with fine upright ribs, lines running from its corners to the lamp in the middle. */
const amberFace = () => {
  const W = 128, H = 64, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = '#dcd2c8'; g.beginPath(); g.roundRect(14, 11, W - 28, H - 22, 7); g.fill();
  g.fillStyle = 'rgba(120,70,40,0.10)'; for (let x = 16; x < W - 15; x += 4) g.fillRect(x, 12, 1.5, H - 24); g.strokeStyle = 'rgba(255,250,235,0.55)'; g.lineWidth = 1.2; for (const [x, y] of [[17, 14], [W - 17, 14], [17, H - 14], [W - 17, H - 14], [W / 2 - 14, 13], [W / 2 + 14, 13]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(W / 2, H / 2); g.stroke(); }
  const q = g.createRadialGradient(W / 2, H / 2, 1, W / 2, H / 2, 17); q.addColorStop(0, 'rgba(255,248,225,1)'); q.addColorStop(0.16, 'rgba(255,240,205,0.85)'); q.addColorStop(0.30, 'rgba(150,85,45,0.26)'); q.addColorStop(1, 'rgba(150,85,45,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const lampSpot = () => radial(128, 64, [[0, '#ffffff'], [0.30, '#f0e6dc'], [0.75, '#a89a90'], [1, '#867a70']]);
/** Light spilling from a lit marker onto the white shell round it: a soft patch that adds to the picture. */
function spill() {
  const m = new THREE.MeshBasicMaterial({ color: 0x000000, map: radial(128, 128, [[0, '#ffffff'], [0.22, '#b0b0b0'], [0.45, '#585858'], [0.7, '#202020'], [1, '#000000']]), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return { on: false, mat: m, at(g, w = 0.46, h = 0.30) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.z = 0.0015; q.name = 'markerSpill'; q.raycast = () => {}; q.userData.noPick = true; q.castShadow = q.receiveShadow = false; g.add(q); } };
}

/** The tail lens as pictures: colour, surface slopes and what shines when it is on. */
function tailMaps() {
  const W = 480, H = 332, [col, nor, glow] = [0, 1, 2].map(() => new Uint8Array(W * H * 4)); far('tailLens', [], (px) => { col.set(px.col); nor.set(px.nor); glow.set(px.glow); });      // worked out by another core
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, W, H); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return { map: tex(col, true), normal: tex(nor), glow: tex(glow, true) };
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
    g.matrix.makeBasis(X, y, n).setPosition(at(t).addScaledVector(n, 0.0003));
    group.add(g); return g;
  };
  for (const [t, z] of [[0.940, -0.23], [0.940, 0], [0.940, 0.23], [0.906, -1.045], [0.906, 1.045]]) {
    const m = markerLens(), at = noseAt(t, z); at.add(m.g); halo.at(at, Math.abs(z) > 0.9 ? 0.24 : 0.46); amber.push(m.lens);
  }
  // --- rear: 3 red ID lamps on the upright rear face of the roof's gable, whole above the rolled-up awning (y 3.376 to 3.380 in 5813, 8489, 5597); tall red corner lamps
  // outboard of the awning arms, red side markers (photos 5813, 2824) ---
  const redLamp = (w, h, d = 0.022) => { // rounded lens, a white base showing as a thin rim round it (5813, 5597)
    const g = new THREE.Group(), r = Math.min(w, h) * 0.42, quad = (e, z) => roundQuad(-w / 2 - e, w / 2 + e, h / 2 + e, h / 2 + e, r + e, r + e, { arc: 5, side: 1, end: 1 }).map(([x, y]) => [x, z, y]);
    const part = (rings, crown, m) => { const o = new THREE.Mesh(ringLoft(rings, { crown, capSteps: 1 }).rotateX(Math.PI / 2), m); g.add(o); return o; };
    part([quad(0.0040, 0), quad(0.0040, 0.0030), quad(0.0025, 0.0050)], 0, mat('plasticWhite'));
    const lens = part([quad(0, 0.0045), quad(0, d * 0.72), quad(-0.0022, d * 0.92), quad(-0.0070, d)], 0.0010, mat('redLens')), P = lens.geometry.attributes.position, uv = new Float32Array(P.count * 2); red.push(lens);      // only the lens lights up, not the plate it sits on
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) / w, y = P.getY(i) / h; uv.set(w > h ? [0.5 + x, 0.375 + y * 0.24] : [0.5 - y, 0.125 + x * 0.24], i * 2); } lens.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
  };
  for (const z of [-0.230, 0, 0.230]) { const w = onWall('rear', z, 3.377, 0); w.add(redLamp(0.1, 0.050, 0.024)); group.add(w); }
  for (const z of [-1.058, 1.054]) { const w = onWall('rear', z, 3.154, 0); w.add(redLamp(0.0515, 0.106)); group.add(w); }
  for (const wall of ['right', 'left']) { // side markers: a deep rounded box lens in white sealant on a white base, its face in two fields, the socket showing dark through the middle (5662, 3060)
    const w = onWall(wall, -1.905, 1.545, 0), W = 0.110, h = 0.052, flip = wall === 'left' ? -1 : 1;      // the prism field is the rear one, the tab sits at the front end
    const base = new THREE.Mesh(ringSweepPlate(W + 0.007, h + 0.007, 0.020, 0.0035), mat('plasticWhite')); base.castShadow = base.receiveShadow = true; w.add(base, sealantRing(W + 0.007, h + 0.007, 0.020, { seed: 6, band: 0.0045, high: 0.0018 }));
    const skin = (i, z) => roundQuad(-W / 2 + i, W / 2 - i, h / 2 - i, h / 2 - i, 0.0165, 0.0165, { arc: 6, side: 3, end: 2 }).map(([x, y]) => [x, z, y]), lens = new THREE.Mesh(ringLoft([skin(0, 0), skin(0.0006, 0.0165), skin(0.0022, 0.0195), skin(0.0052, 0.0212), skin(0.0110, 0.0222)], { crown: 0.0012, capSteps: 2 }).rotateX(Math.PI / 2), mat('redLens'));
    { const P = lens.geometry.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = 0.5 + flip * P.getX(i) / W * 0.98; uv[i * 2 + 1] = 0.77 + P.getY(i) / h * 0.43; } lens.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    lens.position.z = 0.0030; lens.castShadow = lens.receiveShadow = true; w.add(lens); red.push(lens);
    const tab = rbox(0.0060, 0.0110, 0.0100, mat('redLens'), { r: 0.001 }); tab.position.set(flip * (W / 2 + 0.0012), 0, 0.0100); { const u = tab.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.02, 0.56); } w.add(tab); red.push(tab); group.add(w); }
  const markers = createLight({ id: 'ext.markers', label: 'Clearance / marker lights', group: 'Lights', parent: group, kind: 'none', lenses: amber, lensColor: 0xff8a10, signal: true, lensGlow: 1.75, lensBase: 0xee9428 });      // unlit they are a clear orange, nearly as light as the wall in red and a third of it in green (2772, 8450)
  const markersRed = createLight({ id: 'ext.markers.red', label: 'Rear markers', group: 'Lights', parent: group, kind: 'none', lenses: red, lensColor: 0xffffff, signal: true, lensGlow: 0.95, lensBase: 0xa3202a, register: false });
  markersRed.lensMat.map = prisms(); markersRed.lensMat.emissiveMap = redGlow();
  markers.lensMat.map = amberFace(); markers.lensMat.emissiveMap = lampSpot();                                    // the lamp behind the lens shows as a brighter middle
  markDynamic(markers.lensMat, markersRed.lensMat, halo.mat);
  const baseSet = markers.set.bind(markers);
  markers.set = (v) => { baseSet(v); markersRed.set(v); halo.on = !!v; return markers; };
  markers.set(false);

  // --- oval LED stop/tail/turn lamps (3057, 3059, 5813): stepped rubber grommet 20.8 x 12.4 cm, 2.2 cm proud; in it a nearly flat lens 15 x 10.4 cm, smooth
  // round its edge, finely ribbed inside, with four clear optics in a row. Rings, ribs and optics are pictures on one skin, so a lamp is one piece to draw. The passenger side's grommet reaches 6 mm back to the wall that comes in toward the step ---
  const tails = [], maps = tailMaps(), oval = (t, n = 44) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * THREE.MathUtils.lerp(0.1040, 0.0750, t), Math.sin(a) * THREE.MathUtils.lerp(0.0620, 0.0520, t)]; });
  const LOW = 0.72, skin = (rings, crown) => ringLoft(rings.map(([t, z]) => oval(t).map(([x, y]) => [x, z * LOW, y])), { crown, capSteps: 3 }).rotateX(Math.PI / 2);
  const gromGeo = skin([[0, -0.0090], [0, 0.0040], [0.10, 0.0104], [0.15, 0.0112], [0.18, 0.0104], [0.22, 0.0112], [0.44, 0.0240], [0.54, 0.0285], [0.66, 0.0300], [0.96, 0.0300], [1.0, 0.0280]], 0), lensGeo = skin([[1.0, 0.0260], [1.0, 0.0315], [1.018, 0.0332], [1.055, 0.0343], [1.14, 0.0350]], 0.0012);
  { const P = lensGeo.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i) / 0.150 + 0.5; uv[i * 2 + 1] = P.getY(i) / 0.104 + 0.5; } lensGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  for (const z of [-0.7480, 0.7450]) {
    const w = onWall('rear', z, 1.3920, 0), grom = new THREE.Mesh(gromGeo, mat('rubberBlack')); grom.name = 'tailGrommet'; w.add(grom);
    const lensMat = markDynamic(trick(new THREE.MeshStandardMaterial({ name: 'tailLens', map: maps.map, normalMap: maps.normal, emissiveMap: maps.glow, roughness: 0.24, emissive: 0xffffff, emissiveIntensity: 0 }), LENS, [0.02, 0.12])), lens = new THREE.Mesh(lensGeo, lensMat); lens.name = 'tailLens'; w.add(lens);
    group.add(w); tails.push({ side: Math.sign(z), lensMat });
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
      tl.lensMat.emissiveIntensity = k * 0.9 * sg;
    }
  });

  // --- porch lights ---
  // rear: 176 mm left of the door frame, 270 mm below its top (5813, 5597); side: 139 mm under the speaker's middle, 12 mm above the seam moulding (9458)
  const D = OPENINGS.entryDoor, porch = (id, label, wall, a, y, target) => { const w = onWall(wall, a, y, 0); group.add(w); return porchLight(w, { id, label, target }); };
  porch('ext.porch.rear', 'Rear porch light', 'rear', D.frameZ[0] - 0.176, D.frameTopY - 0.270, [0, -2.2, 1.6]);
  porch('ext.porch.side', 'Passenger porch light', 'right', -1.252, 2.107, [0, -2.2, 1.4]); // under the rear speaker
  return { markers };
}
