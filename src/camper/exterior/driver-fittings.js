// Driver-side fittings exactly as in 8489, 3060 and 3061, front → rear: gravity fresh-water dish with its capped spout, a closed white
// flip-lid port, orange reflector | furnace intake/exhaust: two wire domes under a hood | chrome 30 A inlet | CITY WATER dish |
// SHOWER hatch (compartments.js). Positions come from 8489, rectified along the wall (layout.js OPENINGS.utilities).
import * as THREE from 'three';
import { OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, lathe, tube, roundedRectShape } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, playSfx } from '../../core/audio.js';
import { sys, requestWater, stopWater, waterTempF } from '../../core/systems.js';
import { onWall, labelPlane } from './util.js';
import { buildHatch } from './hatch.js';
import { markDynamic } from './merge.js';

const U = OPENINGS.utilities, V2 = (x, y) => new THREE.Vector2(x, y);
const abs = () => mat('hatchPlastic');
/** a turned part whose axis points out of the wall; its profile may be listed either way round (outside → centre is what faces out) */
const turned = (pts, m, seg = 48) => { const q = lathe(pts[0][0] < pts.at(-1)[0] ? pts.slice().reverse() : pts, m, { segments: seg }); q.rotation.x = Math.PI / 2; return q; };
const screwAt = (g, x, y, z, r = 0.0042) => { const s = turned([[0, 0.0016], [r * 0.6, 0.0015], [r, 0.0004], [r, 0]].reverse(), mat('stainless'), 16); s.position.set(x, y, z); g.add(s); const c = new THREE.Mesh(new THREE.CircleGeometry(r * 0.42, 6), mat('plasticBlack')); c.position.set(x, y, z + 0.0018); g.add(c); };
/** orange-headed WARNING sticker */
export function warningLabel(w, h, lines) {
  return labelPlane(w, h, (c, W, H) => { c.fillStyle = '#fbfbf8'; c.beginPath(); c.roundRect(0, 0, W, H, H * 0.05); c.fill(); c.fillStyle = '#e59a2c'; c.fillRect(W * 0.03, H * 0.04, W * 0.94, H * 0.24); c.fillStyle = '#1a1a1a'; c.textAlign = 'center'; c.font = `800 ${H * 0.21}px "Helvetica Neue", Arial, sans-serif`; c.fillText('⚠ WARNING', W / 2, H * 0.235, W * 0.86); c.textAlign = 'left'; const fs = H * 0.66 / lines.length; c.font = `600 ${fs * 0.86}px "Helvetica Neue", Arial, sans-serif`; lines.forEach((t, i) => c.fillText(t, W * 0.05, H * 0.33 + fs * (i + 0.75), W * 0.90)); }, { pxPerM: 7000 });
}

// ---------------------------------------------------------------- fresh water, gravity fill (3061)
function freshFill(group) {
  const g = onWall('left', U.freshFill.x, U.freshFill.y, 0), white = abs(); group.add(g); g.scale.setScalar(1.09);
  const dish = turned([[0.0530, 0], [0.0530, 0.0035], [0.0505, 0.0068], [0.0440, 0.0082], [0.0385, 0.0062], [0.0330, -0.0040], [0.0290, -0.0150], [0.0270, -0.0215], [0, -0.0215]].reverse(), white, 64); dish.position.z = 0.0225; g.add(dish);
  for (const a of [0.52, 2.62, 4.71]) screwAt(g, Math.cos(a) * 0.0462, Math.sin(a) * 0.0462, 0.0300);
  const spout = turned([[0.0145, 0.003], [0.0185, 0.003], [0.0185, 0.017], [0.0150, 0.0185], [0.0140, 0.010]].reverse(), white, 36); g.add(spout); const hole = new THREE.Mesh(new THREE.CircleGeometry(0.0145, 32), new THREE.MeshBasicMaterial({ name: 'spoutDark', color: 0x050608 })); hole.position.z = 0.0125; g.add(hole);
  // ribbed cap on its strap: off, it hangs below the dish
  const cap = markDynamic(new THREE.Group()); g.add(cap);
  { const n = 26, ring = (r, z, k) => Array.from({ length: n * 4 }, (_, i) => { const a = i / (n * 4) * Math.PI * 2, q = r - k * (0.5 - 0.5 * Math.cos(a * n)); return [Math.cos(a) * q, Math.sin(a) * q, z]; }), R = [ring(0.0240, 0, 0.0014), ring(0.0240, 0.0135, 0.0014), ring(0.0222, 0.0165, 0.0004), ring(0.0180, 0.0170, 0)], pos = [], idx = [], N = n * 4; R.forEach((r) => r.forEach((p) => pos.push(...p))); for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); } const c0 = pos.length / 3; pos.push(0, 0, 0.0175); for (let i = 0; i < N; i++) idx.push(3 * N + i, 3 * N + (i + 1) % N, c0);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); geo.setIndex(idx); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, white); m.castShadow = m.receiveShadow = true; cap.add(m); const pin = turned([[0, 0.004], [0.003, 0.0035], [0.004, 0]].reverse(), white, 16); pin.position.z = 0.0170; cap.add(pin); }
  const strapOn = tube([[0, -0.001, 0.0385], [0.0005, -0.020, 0.0400], [-0.009, -0.036, 0.0370], [-0.026, -0.036, 0.0345], [-0.040, -0.020, 0.0325], [-0.0455, 0.001, 0.0310]], 0.0016, white), strapOff = tube([[-0.0455, 0.001, 0.0310], [-0.044, -0.025, 0.0340], [-0.030, -0.052, 0.0300], [-0.016, -0.072, 0.0230]], 0.0016, white); strapOff.visible = false; markDynamic(strapOn, strapOff); g.add(strapOn, strapOff);
  const stud = turned([[0, 0.004], [0.004, 0.0035], [0.005, 0]].reverse(), white, 18); stud.position.set(-0.0455, 0.001, 0.0295); g.add(stud);
  const act = new Actuator({ duration: 0.6, ease: ease.inOut, apply: (t) => { cap.position.set(-0.014 * t, -0.082 * t, 0.0190 + 0.045 * Math.sin(t * Math.PI) - 0.0150 * t); cap.rotation.z = -t * 2.2; strapOn.visible = t < 0.02; strapOff.visible = t > 0.98; } }); act.apply(0, 0);
  const lab = warningLabel(0.066, 0.036, ['Potable water only. Sanitize, flush,', 'and drain water tank before using.', 'See owner’s manual for instruc-', 'tions, care, and maintenance infor-', 'mation. Failure to maintain tank', 'may result in death or serious injury.']); lab.position.set(0, 0.081, 0.0010); g.add(lab);
  registerInteractable([dish, spout, hole, ...cap.children], {
    id: 'water.freshFill', label: 'Fresh water fill (gravity)', group: 'Water',
    action: () => { playSfx('click', g, { zone: 'outside' }); act.toggle(); },
    state: () => (act.target > 0.5 ? 'Cap off' : 'Capped') + ` · fresh ${sys.fresh.toFixed(1)} gal`, verb: () => (act.target > 0.5 ? 'Cap it' : 'Unscrew the cap'),
    extra: [{ label: 'Fill tank', action: () => { if (act.target < 0.5) { flash('Unscrew the cap first'); return; } sys.fresh = 36; flash('Fresh tank filled — 36 gal'); } }],
  });
  // TV coax input behind a white flip lid (user: never used, it stays shut): a base ring, the lid cut straight across below its hinge,
  // two fixed wings beside the hinge, three grip lines, a finger tab at the bottom (3061)
  const p = onWall('left', U.freshFill.x + 0.001, U.freshFill.y - 0.137, 0); group.add(p); p.scale.setScalar(1.14); p.name = 'coaxPort';
  { const cutY = 0.0165, R = 0.0318, ang = Math.asin(cutY / R), slab = (shape, d, z, bev = 0.0016) => { const q = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 4, curveSegments: 48 }), white); q.position.z = z; q.castShadow = q.receiveShadow = true; p.add(q); };
    p.add(turned([[0.0338, 0], [0.0338, 0.0032], [0.0326, 0.0046], [0, 0.0046]], white, 64));
    const lid = new THREE.Shape(); lid.absarc(0, 0, R, Math.PI - ang, 2 * Math.PI + ang, false); lid.closePath(); slab(lid, 0.0048, 0.0050, 0.0026);
    const wx = 0.0150, top = (x) => Math.sqrt(R * R - x * x); for (const s of [-1, 1]) { const w = new THREE.Shape(); w.moveTo(s * wx, cutY + 0.0008); w.lineTo(s * Math.cos(ang) * R * 0.985, cutY + 0.0008); for (let i = 1; i <= 8; i++) { const x = Math.cos(ang) * R * 0.985 + (wx - Math.cos(ang) * R * 0.985) * i / 8; w.lineTo(s * x, top(x)); } w.closePath(); slab(w, 0.0040, 0.0050, 0.0009); }
    const barrel = rbox(0.0288, 0.0068, 0.0080, white, { r: 0.0024, seg: 4 }); barrel.position.set(0, cutY + 0.0062, 0.0088); p.add(barrel); const strip = rbox(0.0288, 0.0040, 0.0040, white, { r: 0.0012 }); strip.position.set(0, cutY + 0.0010, 0.0076); p.add(strip);
    for (const [y, w] of [[0.0128, 0.0150], [0.0104, 0.0125], [0.0080, 0.0095]]) { const l = rbox(w, 0.0007, 0.0006, white, { r: 0.0002 }); l.position.set(0, y, 0.0142); p.add(l); }
    const tab = rbox(0.0125, 0.0042, 0.0045, white, { r: 0.0016 }); tab.position.set(0, -0.0330, 0.0075); p.add(tab); }
  const r = onWall('left', U.freshFill.x, U.freshFill.y - 0.233, 0); group.add(r); r.scale.setScalar(1.17); r.add(turned([[0.0215, 0], [0.0215, 0.0045], [0.0208, 0.0060], [0.0198, 0.0064]], reflectorMat(), 44));
  { const f = new THREE.Mesh(new THREE.CircleGeometry(0.0200, 56), reflectorMat()); f.position.z = 0.0063; r.add(f); }
}

/** orange prismatic reflector: honeycomb of bright cells, one half catching the light more than the other */
function reflectorMat() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#c9720c'; g.fillRect(0, 0, 256, 256); const s = 7.2;
  for (let j = 0; j * s * 0.866 < 262; j++) for (let i = 0; i * s < 262; i++) { const x = (i + (j % 2) / 2) * s, y = j * s * 0.866; g.fillStyle = x < 122 ? '#f0a12a' : '#f7bb55'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); if (x > 122) { g.fillStyle = '#ffe2a6'; g.beginPath(); g.arc(x + 0.8, y - 0.8, 1.0, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshPhysicalMaterial({ name: 'reflectorOrange', map: t, roughness: 0.2, clearcoat: 0.8 });
}

// ---------------------------------------------------------------- furnace intake / exhaust (3060, 8489): two wire-mesh domes on a tall plate, a rain hood over the upper one
let _mesh; function wireMesh() {
  if (_mesh) return _mesh; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#17181a'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#9c9c98'; g.lineWidth = 9; for (const k of [16, 48]) { g.beginPath(); g.moveTo(0, k); g.lineTo(64, k); g.moveTo(k, 0); g.lineTo(k, 64); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; const b = t.clone(); b.colorSpace = THREE.NoColorSpace; b.needsUpdate = true; return (_mesh = new THREE.MeshStandardMaterial({ name: 'wireDome', map: t, bumpMap: b, bumpScale: 1.2, metalness: 0.35, roughness: 0.5 }));
}
export function furnaceVent(group) {
  const g = onWall('left', U.furnaceVent.x, U.furnaceVent.y, 0), white = abs(); group.add(g);
  const plate = rbox(0.066, 0.232, 0.006, white, { r: 0.0025 }); plate.position.z = 0.0030; g.add(plate);
  for (const [x, y] of [[-0.024, 0.107], [0, 0.107], [0.024, 0.107], [-0.026, 0.056], [0.026, 0.056], [-0.026, -0.012], [0.026, -0.012], [-0.026, -0.107], [0.026, -0.107]]) screwAt(g, x, y, 0.0060, 0.0034);
  const domes = [];
  for (const y of [0.022, -0.064]) { const s = new THREE.SphereGeometry(0.036, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(0.86, 1, 0.86), P = s.attributes.position, uv = s.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / 0.011, P.getY(i) / 0.011); const m = new THREE.Mesh(s, wireMesh()); m.position.set(0, y, 0.0060); m.castShadow = m.receiveShadow = true; g.add(m); domes.push(m); }
  // hood: a quarter-round awning, open below
  const pos = [], idx = [], NU = 28, NV = 8, uvh = []; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const a = i / NU * Math.PI, v = j / NV, r = 0.0405; pos.push(Math.cos(a) * r, 0.030 + Math.sin(a) * 0.034 * (1 - 0.55 * v * v) + 0.012 * (1 - v), 0.0055 + v * 0.043); uvh.push(i / NU, v); if (i && j) { const A = (j - 1) * (NU + 1) + i - 1, B = A + 1, C = j * (NU + 1) + i - 1, D = C + 1; idx.push(A, B, C, B, D, C); } }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(uvh, 2)); hg.setIndex(idx); hg.computeVertexNormals(); const hm = white.clone(); hm.side = THREE.DoubleSide; const hood = new THREE.Mesh(hg, hm); hood.castShadow = hood.receiveShadow = true; g.add(hood);
  return { g, targets: [plate, hood, ...domes] };
}

// ---------------------------------------------------------------- 30 A inlet: chrome ring and hinged chrome lid (3060); returns what the cord code needs
export function shoreInlet(group) {
  const g = onWall('left', U.shoreInlet.x, U.shoreInlet.y, 0), chrome = mat('chrome'); group.add(g);
  const ring = turned([[0.0590, 0], [0.0590, 0.0035], [0.0565, 0.0070], [0.0500, 0.0085], [0.0455, 0.0075], [0.0440, 0.0020]].reverse(), chrome, 64); g.add(ring);
  const well = turned([[0.0445, 0.006], [0.0430, -0.002], [0, -0.002]].reverse(), mat('plasticBlack'), 44); well.position.z = 0.0060; g.add(well);
  const body = turned([[0.0340, 0.004], [0.0340, 0.020], [0.0325, 0.0215], [0, 0.0215]].reverse(), mat('plasticBlack'), 40); g.add(body);
  const pins = []; for (const [a, w] of [[Math.PI / 2, 0.012], [Math.PI * 1.17, 0.012], [Math.PI * 1.83, 0.012]]) { const b = rbox(0.0026, w, 0.016, mat('brass'), { r: 0.0008 }); b.position.set(Math.cos(a) * 0.019, Math.sin(a) * 0.019, 0.026); b.rotation.z = a; g.add(b); pins.push(b); }
  const piv = markDynamic(new THREE.Group()); piv.position.set(0, 0.0530, 0.0110); g.add(piv);
  const lid = turned([[0.0500, 0], [0.0508, 0.004], [0.0490, 0.0085], [0.0420, 0.0125], [0.0240, 0.0160], [0, 0.0170]].reverse(), chrome, 64); lid.position.set(0, -0.0530, 0.0200); piv.add(lid);
  const collar = turned([[0.0500, -0.0200], [0.0505, 0.0005]].reverse(), Object.assign(chrome.clone(), { side: THREE.DoubleSide }), 64); collar.position.set(0, -0.0530, 0.0200); piv.add(collar);
  const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.026, 18).rotateZ(Math.PI / 2), chrome); piv.add(knuckle);
  const act = new Actuator({ duration: 0.5, ease: ease.outBack, apply: (t) => { piv.rotation.x = -t * 1.75; } });
  const lab = warningLabel(0.050, 0.060, ['THIS CONNECTION IS FOR 110-125-VOLT', 'AC, 60 HZ, 30 AMPERE SUPPLY.', 'DO NOT EXCEED CIRCUIT RATING.', 'EXCEEDING THE CIRCUIT RATING MAY', 'CAUSE A FIRE AND RESULT IN DEATH', 'OR SERIOUS INJURY.']); lab.position.set(0, 0.100, 0.0010); g.add(lab);
  return { g, act, targets: [ring, well, body, ...pins, lid, collar, knuckle] };
}

// ---------------------------------------------------------------- city water (3060): white squircle dish, four screws, a lobed swivel nut with a capped nipple on a black strap
export function cityWater(app, group) {
  const g = onWall('left', U.cityWater.x, U.cityWater.y, 0), white = abs(); group.add(g);
  const sq = (hw, hh) => { const s = new THREE.Shape(); for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** 0.55 * hw, y = Math.sign(q) * Math.abs(q) ** 0.55 * hh; i ? s.lineTo(x, y) : s.moveTo(x, y); } return s; };
  const shape = sq(0.0505, 0.0600); shape.holes.push(new THREE.Path().absarc(0, 0, 0.0400, 0, Math.PI * 2, true));
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0035, bevelSize: 0.0040, bevelSegments: 4, curveSegments: 40 }), white); plate.position.z = 0.0035; plate.castShadow = plate.receiveShadow = true; g.add(plate);
  const bowl = turned([[0.0400, 0.0105], [0.0385, 0.0085], [0.0350, 0.0030], [0.0320, 0.0008], [0, 0.0006]].reverse(), white, 56); g.add(bowl);
  for (const [x, y] of [[-0.0385, 0.0475], [0.0385, 0.0475], [-0.0385, -0.0475], [0.0385, -0.0475]]) screwAt(g, x, y, 0.0110);
  const nutS = new THREE.Shape(); for (let i = 0; i <= 80; i++) { const a = i / 80 * Math.PI * 2, r = 0.0195 + 0.0035 * Math.cos(a * 5); i ? nutS.lineTo(Math.cos(a) * r, Math.sin(a) * r) : nutS.moveTo(r, 0); }
  const nut = new THREE.Mesh(new THREE.ExtrudeGeometry(nutS, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 3 }), white); nut.position.z = 0.0030; nut.castShadow = nut.receiveShadow = true; g.add(nut);
  const cap = markDynamic(new THREE.Group()); g.add(cap); { const c = turned([[0.0130, 0], [0.0130, 0.0110], [0.0115, 0.0130], [0.0050, 0.0140], [0.0042, 0.0180], [0, 0.0185]].reverse(), white, 8); c.position.z = 0.0170; cap.add(c); }
  const strap = tube([[0, 0, 0.0350], [-0.0100, -0.0110, 0.0370], [-0.0125, -0.0250, 0.0330], [-0.0030, -0.0345, 0.0230], [0.0140, -0.0355, 0.0120], [0.0250, -0.0310, 0.0070]], 0.0017, mat('rubberBlack')); g.add(strap);
  const lab = labelPlane(0.044, 0.0150, (c, W, H) => { c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#d9b9b5'; c.lineWidth = 3; c.strokeRect(3, 3, W - 6, H - 6); c.fillStyle = '#a5282a'; c.textAlign = 'center'; c.font = `700 ${H * 0.62}px "Helvetica Neue", Arial, sans-serif`; c.fillText('CITY WATER', W / 2, H * 0.72, W * 0.88); }, { pxPerM: 7000 }); lab.position.set(0, 0.0930, 0.0010); g.add(lab);
  // white drinking-water hose while connected
  const w = new THREE.Vector3(); g.updateWorldMatrix(true, false); g.getWorldPosition(w); const out = -1, hose = tube([[w.x, w.y, w.z + out * 0.018], [w.x, w.y - 0.004, w.z + out * 0.075], [w.x - 0.004, w.y - 0.080, w.z + out * 0.120], [w.x - 0.010, w.y - 0.45, w.z + out * 0.150], [w.x - 0.012, 0.35, w.z + out * 0.165], [w.x - 0.02, 0.060, w.z + out * 0.200], [w.x - 0.05, 0.018, w.z + out * 0.330], [w.x - 0.24, 0.016, w.z + out * 0.75], [w.x - 0.10, 0.016, w.z + out * 1.35], [w.x - 0.45, 0.016, w.z + out * 1.95], [w.x - 0.95, 0.016, w.z + out * 2.35]], 0.0085, new THREE.MeshStandardMaterial({ name: 'waterHose', color: 0xe9eaea, roughness: 0.5 }));
  const end = turned([[0.0145, 0], [0.0150, 0.014], [0.0110, 0.018], [0.0095, 0.046], [0, 0.046]].reverse(), mat('brass'), 26); end.position.z = 0.0170; end.visible = false; g.add(end); hose.name = 'cityWaterHose'; hose.visible = false; hose.userData.qaIgnore = true; markDynamic(hose, end, strap); group.add(hose);
  const sync = () => { hose.visible = end.visible = sys.cityWater; cap.visible = strap.visible = !sys.cityWater; }; sync(); let was = sys.cityWater; app.onUpdate(() => { if (sys.cityWater !== was) { was = sys.cityWater; sync(); } });
  registerInteractable([plate, bowl, nut, ...cap.children, hose, end], {
    id: 'water.city', label: 'City water inlet', group: 'Water',
    action: () => { sys.cityWater = !sys.cityWater; playSfx('latch', g, { zone: 'outside' }); },
    state: () => (sys.cityWater ? 'Hose connected (pressurized)' : 'Capped'), verb: () => (sys.cityWater ? 'Disconnect hose' : 'Connect hose'),
  });
}

// ---------------------------------------------------------------- outdoor shower: white lid shaped like a low pyramid, SHOWER moulded in, lock in a groove at the top, hinged along the bottom (3060, 8489)
export function exteriorShower(app, group) {
  const H = buildHatch(app, group, OPENINGS.compartments.shower, { id: 'shower', label: 'Outdoor shower hatch', hinge: 'bottom', depth: 0.062, r: 0.032, latches: 0, latchPos: [], cutDepth: 0.066, gasketMat: mat('hatchPlastic'), openAngle: 2.2, flangeGrow: 0.038, flangeWidth: 0.027, lining: 0xe9e8e2, insideColor: 0xe9e8e2 });   // shallow: the bath wall is right behind it
  const w = H.w - 0.014, h = H.h - 0.014, iw = w * 0.15, ih = h * 0.09, z0 = 0.0125, white = abs(), D = H.door;
  const hgt = (x, y) => z0 * Math.min(1, (w / 2 - Math.abs(x)) / (w / 2 - iw), (h / 2 - Math.abs(y)) / (h / 2 - ih));
  { // four flat facets and a small flat centre; the outline follows the rounded door
    const rim = roundedRectShape(w, h, 0.027).getPoints(10), P = [], add = (loop) => { const s = loop.map(([x, y]) => [x, y, 0.008 + Math.max(0, hgt(x, y))]); for (let i = 1; i + 1 < s.length; i++) P.push(...s[0], ...s[i], ...s[i + 1]); };
    const side = (x, y) => { const u = (Math.abs(x) - iw) / (w / 2 - iw), v = (Math.abs(y) - ih) / (h / 2 - ih); return u > v ? (x > 0 ? 0 : 2) : y > 0 ? 1 : 3; }, corner = [[iw, -ih], [iw, ih], [-iw, ih], [-iw, -ih]], diag = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => { const f = 1 - 0.27 * 0.027 / Math.min(w / 2 - iw, h / 2 - ih); return [sx * (iw + (w / 2 - iw) * f), sy * (ih + (h / 2 - ih) * f)]; });
    for (let k = 0; k < 4; k++) { const pts = rim.filter((p) => side(p.x, p.y) === k).map((p) => [p.x, p.y]), mid = [[1, 0], [0, 1], [-1, 0], [0, -1]][k]; const ang = ([x, y]) => Math.atan2(mid[0] * y / h - mid[1] * x / w, mid[0] * x / w + mid[1] * y / h); pts.sort((a, b) => ang(a) - ang(b)); add([corner[k], diag[(k + 3) % 4], ...pts, diag[k], corner[(k + 1) % 4]]); }
    add([corner[0], corner[1], corner[2], corner[3]]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, white); m.name = 'showerLid'; m.castShadow = m.receiveShadow = true; D.add(m); H.lidFace = m;
  }
  { // groove and lock near the top edge
    const s = new THREE.Shape([V2(-0.0165, 0), V2(0.0165, 0), V2(0.0140, -0.050)]); s.absarc(0, -0.050, 0.0140, 0, -Math.PI, true); s.lineTo(-0.0165, 0); const groove = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0008, bevelEnabled: true, bevelThickness: 0.0009, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 18 }), new THREE.MeshStandardMaterial({ name: 'showerGroove', color: 0xc9c7bf, roughness: 0.5 })), slope = Math.atan2(z0, h / 2 - ih); groove.rotation.x = slope; groove.position.set(0, h / 2 - 0.006, 0.0088); D.add(groove);
    const lock = turned([[0.0098, 0], [0.0098, 0.0040], [0.0088, 0.0052], [0.0062, 0.0050], [0.0058, 0.0034], [0, 0.0034]].reverse(), mat('chrome'), 32); lock.position.set(0, h / 2 - 0.054, 0.0145); D.add(lock); const slot = rbox(0.0014, 0.0072, 0.001, mat('plasticBlack'), { r: 0.0003 }); slot.position.set(0, h / 2 - 0.054, 0.0182); D.add(slot);
    const txt = labelPlane(0.082, 0.021, (c, W, Hh) => { c.textAlign = 'center'; c.font = `600 ${Hh * 0.86}px "Helvetica Neue", Arial, sans-serif`; c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillText('SHOWER', W / 2 - 3, Hh * 0.78 - 3, W * 0.92); c.fillStyle = 'rgba(96,94,88,0.55)'; c.fillText('SHOWER', W / 2 + 3, Hh * 0.78 + 3, W * 0.92); c.fillStyle = '#d9d7cf'; c.fillText('SHOWER', W / 2, Hh * 0.78, W * 0.92); }, { pxPerM: 6000 }); txt.position.set(0, -0.004, 0.008 + z0 + 0.0008); D.add(txt);
  }
  { const cam = rbox(0.034, 0.012, 0.003, mat('stainless'), { r: 0.0012 }); cam.position.set(0.008, h / 2 - 0.054, -0.0205); D.add(cam); const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.005, 6).rotateX(Math.PI / 2), mat('stainless')); nut.position.set(0, h / 2 - 0.054, -0.0240); D.add(nut); }
  // inside (reference picture from the user, 2026-12-23; on theirs the head is tucked in above the faucet): white box, faucet bar with two
  // clear faceted knobs, H and C, a metal elbow for the hose, a white hand shower lying across the top, its hose looped round the faucet
  const T = H.tub, taps = [], st = { on: false, hot: 0.5, flow: 0 }, FY = -0.036, FZ = -0.050;
  const bar = rbox(0.156, 0.044, 0.022, white, { r: 0.007, seg: 4 }); bar.position.set(0, FY, FZ); T.add(bar);
  const clearM = new THREE.MeshPhysicalMaterial({ name: 'showerKnobClear', color: 0xf3f8f9, roughness: 0.05, transparent: true, opacity: 0.38, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  for (const [x, c, t] of [[-0.050, '#b3261e', 'H'], [0.050, '#2059a8', 'C']]) {
    const k = markDynamic(new THREE.Group()); k.position.set(x, FY, FZ + 0.011); T.add(k);
    const R = [[0.0165, 0], [0.0205, 0.003], [0.0230, 0.010], [0.0225, 0.019], [0.0190, 0.0245]], n = 72, pos = [], idx = []; for (const [r, z] of R) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, q = r * (1 - 0.085 * Math.abs(Math.sin(a * 5))); pos.push(Math.cos(a) * q, Math.sin(a) * q, z); }
    for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); } const c0 = pos.length / 3; pos.push(0, 0, 0.0240); for (let i = 0; i < n; i++) idx.push((R.length - 1) * n + i, (R.length - 1) * n + (i + 1) % n, c0);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); geo.setIndex(idx); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, clearM); m.renderOrder = 1; k.add(m);
    k.add(turned([[0.0070, 0], [0.0070, 0.018], [0.0095, 0.019], [0.0095, 0.0225], [0, 0.0230]], white, 26));
    const d = labelPlane(0.0165, 0.0165, (g, W, Hh) => { g.fillStyle = '#f6f6f2'; g.beginPath(); g.arc(W / 2, Hh / 2, W / 2, 0, 7); g.fill(); g.strokeStyle = c; g.lineWidth = W * 0.10; g.beginPath(); g.arc(W / 2, Hh / 2, W * 0.40, 0, 7); g.stroke(); g.fillStyle = c; g.font = `800 ${Hh * 0.52}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'center'; g.fillText(t, W / 2, Hh * 0.69); }, { pxPerM: 9000 }); d.position.z = 0.0252; k.add(d); taps.push(k);
  }
  const steel = mat('stainless'), elbow = tube([[0.010, FY + 0.018, FZ + 0.002], [0.010, FY + 0.036, FZ + 0.003], [0.006, FY + 0.0425, FZ + 0.004], [-0.006, FY + 0.044, FZ + 0.005], [-0.016, FY + 0.044, FZ + 0.005]], 0.0056, steel); T.add(elbow);
  for (const [x, r, l] of [[-0.018, 0.0088, 0.012], [-0.029, 0.0074, 0.010]]) { const n = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, x < -0.02 ? 24 : 6).rotateZ(Math.PI / 2), steel); n.position.set(x, FY + 0.044, FZ + 0.005); T.add(n); }
  // hand shower, built upright: ribbed grip, bent neck, round head looking along +z
  const wand = markDynamic(new THREE.Group()); T.add(wand);
  { const grip = lathe([[0, -0.078], [0.0085, -0.078], [0.0095, -0.074], [0.0095, -0.064], [0.0118, -0.058], [0.0126, -0.030], [0.0118, 0.010], [0.0104, 0.040], [0.0108, 0.052], [0, 0.054]], white, { segments: 30 }); wand.add(grip);
    for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0121, 0.0009, 6, 28).rotateX(Math.PI / 2), white); r.position.y = -0.046 + i * 0.0085; wand.add(r); }
    const head = turned([[0.0100, -0.0135], [0.0190, -0.0110], [0.0255, -0.0040], [0.0268, 0.0030], [0.0255, 0.0070], [0.0225, 0.0084], [0, 0.0092]], white, 44); head.position.set(0, 0.066, 0.003); wand.add(head);
    const c = turned([[0.0100, -0.0135], [0, -0.0140]], white, 30); c.rotation.x = -Math.PI / 2; c.position.copy(head.position); wand.add(c);
    const jets = []; for (const [r, n] of [[0, 1], [0.0055, 6], [0.0110, 12], [0.0165, 18]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; jets.push([Math.cos(a) * r, Math.sin(a) * r]); } const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0009, 0.0011, 0.0016, 8).rotateX(Math.PI / 2), mat('plasticGrey'), jets.length), mm = new THREE.Matrix4(); jets.forEach(([x, y], i) => im.setMatrixAt(i, mm.makeTranslation(x, 0.066 + y, 0.0124 - (x * x + y * y) * 1.2))); wand.add(im); }
  const rest = new THREE.Vector3(-0.030, 0.066, -0.040), held = new THREE.Vector3(0.060, 0.060, 0.190), tail = new THREE.Vector3(), hoseM = white;
  const hosePath = (t) => { tail.set(0, -0.076, 0).applyEuler(wand.rotation).add(wand.position); const v = (x, y, z) => new THREE.Vector3(x, y, z), k = 1 - t; return new THREE.CatmullRomCurve3([v(-0.032, FY + 0.044, FZ + 0.005), v(-0.085, 0.014 * k - 0.01 * t, -0.046), v(-0.134, -0.014, -0.040 + 0.02 * t), v(-0.128, -0.082 - 0.035 * t, -0.034 + 0.085 * t), v(-0.040, -0.094 - 0.062 * t, -0.022 + 0.112 * t), v(0.060, -0.094 - 0.072 * t, -0.022 + 0.132 * t), v(0.132, -0.066 * k - 0.05 * t, -0.030 + 0.17 * t), v(0.128 * k + tail.x * t, 0.020 * k + (tail.y - 0.050) * t, -0.034 * k + tail.z * t), tail.clone().add(v(0.030 * k, -0.004 * k - 0.020 * t, 0)), tail.clone()], false, 'centripetal'); };
  const hose = markDynamic(new THREE.Mesh(new THREE.BufferGeometry(), hoseM)); hose.frustumCulled = false; hose.castShadow = true; T.add(hose);
  const N = 110, drops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0022, 0.030, 0.0022), new THREE.MeshPhysicalMaterial({ name: 'showerDrops', color: 0xe8f4fb, roughness: 0.02, transparent: true, opacity: 0.5, depthWrite: false }), N); drops.frustumCulled = false; drops.userData.noPick = drops.userData.qaIgnore = true; markDynamic(drops); drops.visible = false; app.root.add(drops);
  const P = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), live: false })), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const pose = (t) => { wand.position.copy(rest).lerp(held, t); wand.position.z += 0.05 * Math.sin(Math.min(1, t * 1.4) * Math.PI) * (1 - t); wand.rotation.set(0.75 * t, 0, Math.PI / 2 * (1 - t)); hose.geometry.dispose(); hose.geometry = new THREE.TubeGeometry(hosePath(t), 90, 0.0058, 10); };
  const reach = new Actuator({ duration: 0.8, ease: ease.inOut, apply: pose }); pose(0);
  const hiss = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 2600, Q: 0.5 }], gain: 0.4, object: wand, zone: 'outside', refDistance: 0.9 });
  app.onUpdate((dt) => {
    if (st.on && H.act.target < 0.5) { st.on = false; stopWater('ext.shower'); reach.close(); }
    const got = st.on ? requestWater('ext.shower', 1.6, { hotFrac: st.hot, drain: 'ground' }) : 0; st.flow += (got - st.flow) * Math.min(1, dt * 6); hiss.setLevel(st.flow);
    taps[0].rotation.z += ((st.on ? -st.hot * 2.4 : 0) - taps[0].rotation.z) * Math.min(1, dt * 9); taps[1].rotation.z += ((st.on ? -(1 - st.hot) * 2.4 : 0) - taps[1].rotation.z) * Math.min(1, dt * 9);
    drops.visible = st.flow > 0.02 || P.some((d) => d.live); if (!drops.visible) return;
    wand.updateWorldMatrix(true, false); a.set(0, 0.066, 0.014); wand.localToWorld(a); app.root.worldToLocal(a); b.set(0, 0.066, 0.5); wand.localToWorld(b); app.root.worldToLocal(b); b.sub(a).normalize();
    for (let i = 0; i < N; i++) { const d = P[i]; if (!d.live && Math.random() < st.flow * 0.5) { d.live = true; d.p.copy(a); d.v.copy(b).multiplyScalar(1.7 + Math.random() * 0.5).add(new THREE.Vector3((Math.random() - 0.5) * 0.45, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.45)); } if (d.live) { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < 0.01) d.live = false; m4.compose(d.p, q4.setFromUnitVectors(up, none.copy(d.v).normalize()), one); } else m4.makeScale(0, 0, 0); drops.setMatrixAt(i, m4); }
    drops.instanceMatrix.needsUpdate = true;
  });
  registerInteractable([...taps.flatMap((k) => k.children), ...wand.children, hose], {
    id: 'water.extShower', label: 'Outdoor shower', group: 'Water',
    action: () => { if (H.act.target < 0.5) { flash('Open the shower hatch first'); return; } st.on = !st.on; playSfx('click', H.root, { zone: 'outside' }); if (st.on) { reach.open(); if (!requestWater('ext.shower', 1.6, { hotFrac: st.hot, drain: 'ground' })) flash(sys.fresh <= 0.05 ? 'Fresh tank is empty' : 'No water pressure — turn on the water pump'); } else { stopWater('ext.shower'); reach.close(); } },
    state: () => (!st.on ? 'Off' : st.flow < 0.05 ? 'On — no water' : `Running ${Math.round(waterTempF(st.hot))}°F`), verb: () => (st.on ? 'Turn off' : 'Turn on'),
    enabled: () => (H.act.target > 0.5 ? true : 'Open the shower hatch first'),
    extra: [{ label: 'Hot', action: () => { st.hot = 0.9; } }, { label: 'Warm', action: () => { st.hot = 0.5; } }, { label: 'Cold', action: () => { st.hot = 0; } }],
  });
  return H;
}

export function buildDriverFittings(app, group) { freshFill(group); cityWater(app, group); }
