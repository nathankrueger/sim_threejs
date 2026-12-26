// Driver-side fittings exactly as in 8489, 3060 and 3061, front → rear: gravity fresh-water dish with its capped spout, a closed white
// flip-lid port, orange reflector | furnace intake/exhaust: two wire domes under a scoop | steel 30 A inlet | CITY WATER dish |
// SHOWER hatch (shower.js). Positions: layout.js OPENINGS.utilities.
import * as THREE from 'three';
import { toCreasedNormals } from '../../core/geomfast.js';
import { OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, lathe, tube } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { sys } from '../../core/systems.js';
import { onWall, labelPlane, addCut } from './util.js';
import { markDynamic } from './merge.js';
import { sealantRing, lockSteel, joined } from './hatch-parts.js';
import { boxMat } from './hatch-light.js';
import { trick, SILVER } from '../../core/tricks.js';

const U = OPENINGS.utilities;
const abs = () => mat('hatchPlastic');
/** a turned part whose axis points out of the wall; its profile may be listed either way round (outside → centre is what faces out) */
export const turned = (pts, m, seg = 48) => { const q = lathe(pts[0][0] < pts.at(-1)[0] ? pts.slice().reverse() : pts, m, { segments: seg }); q.rotation.x = Math.PI / 2; return q; };
const screwAt = (g, x, y, z, r = 0.0042) => { const s = turned([[0, 0.0016], [r * 0.6, 0.0015], [r, 0.0004], [r, 0]].reverse(), lockSteel(), 14); s.position.set(x, y, z); g.add(s); const c = new THREE.Mesh(new THREE.CircleGeometry(r * 0.42, 6), mat('plasticBlack')); c.position.set(x, y, z + 0.0018); g.add(c); };
/** flat band `w` wide and `t` thick along points, its width lying across the path and level with the wall */
const band = (P, w, t) => { const C = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), false, 'centripetal').getPoints(28), pos = [], idx = []; C.forEach((c, i) => { const d = C[Math.min(C.length - 1, i + 1)].clone().sub(C[Math.max(0, i - 1)]).normalize(), side = new THREE.Vector3(d.y, -d.x, 0); if (side.lengthSq() < 0.02) side.set(1, 0, 0); side.normalize(); if (side.x < 0) side.negate(); const n = side.clone().cross(d).normalize(); if (n.z < -0.2) n.negate(); for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) pos.push(...c.clone().addScaledVector(side, a * w / 2).addScaledVector(n, b * t / 2).toArray()); if (i) for (let k = 0; k < 4; k++) { const a = (i - 1) * 4 + k, b = (i - 1) * 4 + (k + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const q = g.toNonIndexed(); q.computeVertexNormals(); return q; };
/** round strip of sealant */
const bead = (g, r, seed, band = 0.005) => { const b = sealantRing(2 * r, 2 * r, r - 1e-4, { seed, band, arc: 9 }); g.add(b); return b; };
/** orange-headed WARNING sticker, white with rounded corners and a thin grey edge (3061, 3060) */
export function warningLabel(w, h, lines) {
  return labelPlane(w, h, (c, W, H) => { c.fillStyle = '#8e8f8d'; c.beginPath(); c.roundRect(0, 0, W, H, H * 0.09); c.fill(); c.fillStyle = '#f4f4f1'; c.beginPath(); c.roundRect(1.5, 1.5, W - 3, H - 3, H * 0.085); c.fill(); c.fillStyle = '#e59a2c'; c.fillRect(W * 0.035, H * 0.065, W * 0.93, H * 0.215); c.strokeStyle = '#2a2620'; c.lineWidth = 1.5; c.strokeRect(W * 0.035, H * 0.065, W * 0.93, H * 0.215);
    c.fillStyle = '#1a1a1a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${H * 0.19}px "Helvetica Neue", Arial, sans-serif`; c.fillText('⚠ WARNING', W / 2, H * 0.180, W * 0.70); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const fs = H * 0.64 / lines.length; c.font = `600 ${fs * 0.92}px "Helvetica Neue", Arial, sans-serif`; lines.forEach((t, i) => c.fillText(t, W * 0.045, H * 0.315 + fs * (i + 0.80), W * 0.92)); }, { pxPerM: 7000 });
}

// ---------------------------------------------------------------- fresh water, gravity fill (3061)
function freshFill(group) {
  const g0 = onWall('left', U.freshFill.x, U.freshFill.y, 0), white = boxMat(abs()), g = new THREE.Group(); group.add(g0); g0.scale.setScalar(1.09); g0.add(g); g.position.z = -0.0220; addCut('freshFill', g0.position.toArray(), [0.0560, 0.0560, 0.0100], 0.0559, 2);      // the dish is let into the wall, only its rim lies on it
  const dish = turned([[0.0530, -0.0060], [0.0530, 0.0035], [0.0505, 0.0068], [0.0440, 0.0082], [0.0385, 0.0062], [0.0330, -0.0040], [0.0290, -0.0150], [0.0270, -0.0215], [0, -0.0215]].reverse(), white, 64); dish.position.z = 0.0225; g.add(dish);
  for (const a of [0.52, 2.62, 4.71]) screwAt(g, Math.cos(a) * 0.0462, Math.sin(a) * 0.0462, 0.0300);
  const spout = turned([[0.0145, 0.0006], [0.0185, 0.0006], [0.0185, 0.017], [0.0150, 0.0185], [0.0140, 0.010]].reverse(), white, 36); g.add(spout); const hole = new THREE.Mesh(new THREE.CircleGeometry(0.0145, 32), new THREE.MeshBasicMaterial({ name: 'spoutDark', color: 0x050608 })); hole.position.z = 0.0125; g.add(hole);
  // ribbed cap on its strap: off, it hangs below the dish
  const cap = markDynamic(new THREE.Group()); g.add(cap);
  { const n = 26, ring = (r, z, k) => Array.from({ length: n * 4 }, (_, i) => { const a = i / (n * 4) * Math.PI * 2, q = r - k * (0.5 - 0.5 * Math.cos(a * n)); return [Math.cos(a) * q, Math.sin(a) * q, z]; }), R = [ring(0.0240, 0, 0.0014), ring(0.0240, 0.0135, 0.0014), ring(0.0222, 0.0165, 0.0004), ring(0.0180, 0.0170, 0)], pos = [], idx = [], N = n * 4; R.forEach((r) => r.forEach((p) => pos.push(...p))); for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); } const c0 = pos.length / 3; pos.push(0, 0, 0.0175); for (let i = 0; i < N; i++) idx.push(3 * N + i, 3 * N + (i + 1) % N, c0);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); geo.setIndex(idx); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, white); m.castShadow = m.receiveShadow = true; cap.add(m); const pin = turned([[0, 0.004], [0.003, 0.0035], [0.004, 0]].reverse(), white, 16); pin.position.z = 0.0170; cap.add(pin); }
  const strapOn = tube([[0, -0.001, 0.0385], [0.0005, -0.020, 0.0400], [-0.009, -0.036, 0.0370], [-0.026, -0.036, 0.0345], [-0.040, -0.020, 0.0325], [-0.0455, 0.001, 0.0310]], 0.0016, white), OFF = [-0.0200, -0.0760, 0.0225], mix = (a, b, k) => a + (b - a) * k, strapOff = tube([[-0.0455, 0.001, 0.0310], [-0.0470, -0.018, 0.0375], [-0.0440, -0.042, 0.0410], [-0.0330, -0.064, 0.0430], [OFF[0], OFF[1], OFF[2] + 0.0195]], 0.0016, white); strapOff.visible = false; markDynamic(strapOn, strapOff); g.add(strapOn, strapOff);
  const stud = turned([[0, 0.004], [0.004, 0.0035], [0.005, 0]].reverse(), white, 18); stud.position.set(-0.0455, 0.001, 0.0295); g.add(stud);
  // unscrewed it comes straight out first, then hangs on its strap below the dish, its open end against the wall (owner, 716: it hung inside the wall)
  const act = new Actuator({ duration: 0.7, ease: ease.inOut, apply: (t) => { const u = Math.min(1, t / 0.45), v = Math.max(0, (t - 0.45) / 0.55); cap.position.set(OFF[0] * v, OFF[1] * v, mix(mix(0.0190, 0.0620, u), OFF[2], v)); cap.rotation.z = -t * 2.2; strapOn.visible = t < 0.02; strapOff.visible = t > 0.98; } }); act.apply(0, 0);
  const lab = warningLabel(0.0790, 0.0415, ['Potable water only. Sanitize, flush,', 'and drain water tank before using.', 'See owner’s manual for instruc-', 'tions, care, and maintenance infor-', 'mation. Failure to maintain tank', 'may result in death or serious injury.']); lab.position.set(-0.0040, 0.0905, 0.0010); g0.add(lab); bead(g0, 0.0528, 2);
  registerInteractable([dish, spout, hole, ...cap.children], {
    id: 'water.freshFill', label: 'Fresh water fill (gravity)', group: 'Water',
    action: () => { playSfx('click', g, { zone: 'outside' }); act.toggle(); },
    state: () => (act.target > 0.5 ? 'Cap off' : 'Capped') + ` · fresh ${sys.fresh.toFixed(1)} gal`, verb: () => (act.target > 0.5 ? 'Cap it' : 'Unscrew the cap'),
    extra: [{ label: 'Fill tank', action: () => { if (act.target < 0.5) { flash('Unscrew the cap first'); return; } sys.fresh = 36; flash('Fresh tank filled — 36 gal'); } }],
  });
  // TV coax input behind a white flip lid (user: never used, it stays shut): a base ring, the lid cut straight across below its hinge,
  // two fixed wings beside the hinge, three grip lines, a finger tab at the bottom (3061)
  const p = onWall('left', U.freshFill.x - 0.001, U.freshFill.y - 0.145, 0); group.add(p); p.scale.setScalar(1.14); p.name = 'coaxPort';
  { const white = abs(); const cutY = 0.0165, R = 0.0318, ang = Math.asin(cutY / R), slab = (shape, d, z, bev = 0.0016) => { const q = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 4, curveSegments: 48 }), white); q.position.z = z; q.castShadow = q.receiveShadow = true; p.add(q); };
    p.add(turned([[0.0338, 0], [0.0338, 0.0032], [0.0326, 0.0046], [0, 0.0046]], white, 64)); bead(p, 0.0337, 5);
    const lid = new THREE.Shape(); lid.absarc(0, 0, R, Math.PI - ang, 2 * Math.PI + ang, false); lid.closePath(); slab(lid, 0.0048, 0.0050, 0.0026);
    const wx = 0.0150, top = (x) => Math.sqrt(R * R - x * x); for (const s of [-1, 1]) { const w = new THREE.Shape(); w.moveTo(s * wx, cutY + 0.0008); w.lineTo(s * Math.cos(ang) * R * 0.985, cutY + 0.0008); for (let i = 1; i <= 8; i++) { const x = Math.cos(ang) * R * 0.985 + (wx - Math.cos(ang) * R * 0.985) * i / 8; w.lineTo(s * x, top(x)); } w.closePath(); slab(w, 0.0040, 0.0050, 0.0009); }
    const barrel = rbox(0.0288, 0.0068, 0.0080, white, { r: 0.0024, seg: 4 }); barrel.position.set(0, cutY + 0.0062, 0.0088); p.add(barrel); const strip = rbox(0.0288, 0.0040, 0.0040, white, { r: 0.0012 }); strip.position.set(0, cutY + 0.0010, 0.0076); p.add(strip);
    for (const [y, w] of [[0.0128, 0.0150], [0.0104, 0.0125], [0.0080, 0.0095]]) { const l = rbox(w, 0.0007, 0.0006, white, { r: 0.0002 }); l.position.set(0, y, 0.0142); p.add(l); }
    const tab = rbox(0.0125, 0.0042, 0.0045, white, { r: 0.0016 }); tab.position.set(0, -0.0330, 0.0075); p.add(tab); }
  const r = onWall('left', U.freshFill.x, U.freshFill.y - 0.251, 0); group.add(r); r.scale.setScalar(1.28); r.add(turned([[0.0215, 0], [0.0215, 0.0045], [0.0208, 0.0060], [0.0198, 0.0064]], reflectorMat(), 44));
  { const f = new THREE.Mesh(new THREE.CircleGeometry(0.0200, 56), reflectorMat()); f.position.z = 0.0063; r.add(f); }
}

/** orange prismatic reflector: honeycomb of bright cells, one half catching the light more than the other */
function reflectorMat() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#c9720c'; g.fillRect(0, 0, 256, 256); const s = 7.2;
  for (let j = 0; j * s * 0.866 < 262; j++) for (let i = 0; i * s < 262; i++) { const x = (i + (j % 2) / 2) * s, y = j * s * 0.866; g.fillStyle = x < 122 ? '#f0a12a' : '#f7bb55'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); if (x > 122) { g.fillStyle = '#ffe2a6'; g.beginPath(); g.arc(x + 0.8, y - 0.8, 1.0, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshPhysicalMaterial({ name: 'reflectorOrange', map: t, roughness: 0.2, clearcoat: 0.8 });
}

// ---------------------------------------------------------------- furnace intake / exhaust (3060, 8489): a wide white plate with a scoop like the peak of a cap pressed out of it, a narrower strip of bare steel below, two domes of fine woven wire
let _mesh; function wireMesh() { // bright wire, one tile = 6 mm = two wires each way, over and under; small, it is one even grey, a fifth as light as the wall (3060, 8489)
  if (_mesh) return _mesh; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#3a3a38'; g.fillRect(0, 0, 64, 64);
  const wire = (x, y, up) => { for (const [d, q, col] of [[0, 9.5, '#83847f'], [-1.2, 6.5, '#b7b8b2'], [-2.2, 3, '#dedfd8']]) { g.strokeStyle = col; g.lineWidth = 2 * q; g.beginPath(); if (up) { g.moveTo(x + d, y - 17); g.lineTo(x + d, y + 17); } else { g.moveTo(x - 17, y + d); g.lineTo(x + 17, y + d); } g.stroke(); } };
  for (const over of [0, 1]) for (const i of [0, 1]) for (const j of [0, 1]) for (const [ox, oy] of [[0, 0], [64, 0], [-64, 0], [0, 64], [0, -64]]) wire(16 + i * 32 + ox, 16 + j * 32 + oy, ((i + j) % 2 === 0) === !!over);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; const b = t.clone(); b.colorSpace = THREE.NoColorSpace; b.needsUpdate = true; return (_mesh = new THREE.MeshStandardMaterial({ name: 'wireDome', map: t, bumpMap: b, bumpScale: 0.9, color: 0xf4f1ea, metalness: 0, roughness: 0.62 }));
}
/** polished stainless steel of the inlet's lid and the vent's lower plate: a mirror, but without the forest's green and gold (8489, 5683) */
let _polished; const polished = () => (_polished ||= trick(new THREE.MeshStandardMaterial({ name: 'inletSteel', color: 0xd6d9dc, metalness: 1, roughness: 0.16 }), SILVER, [0.25, 1.2, 0]));
export function furnaceVent(group) {
  const g = onWall('left', U.furnaceVent.x, U.furnaceVent.y, 0), white = abs(); group.add(g);
  const up = rbox(0.1450, 0.0680, 0.0022, white, { r: 0.0009 }), low = rbox(0.0750, 0.1760, 0.0022, polished(), { r: 0.0009 }); up.position.set(0, 0.1140, 0.0011); low.position.set(0, -0.0050, 0.0010); g.add(up, low);
  for (const [x, y] of [[-0.0560, 0.1400], [0, 0.1400], [0.0560, 0.1400], [-0.0640, 0.0880], [0.0640, 0.0880], [-0.0310, 0.0020], [0.0310, 0.0020], [-0.0310, -0.0860], [0.0310, -0.0860]]) screwAt(g, x, y, 0.0022, 0.0034);
  const domes = [], dark = new THREE.MeshStandardMaterial({ color: 0x3a3b3d, roughness: 0.45, metalness: 0.5 });
  for (const y of [0.0450, -0.0450]) {
    g.add(Object.assign(turned([[0.0372, 0.0010], [0.0372, 0.0070], [0.0362, 0.0076]].reverse(), dark, 40), {})); g.children.at(-1).position.y = y;
    const s = new THREE.SphereGeometry(0.0365, 34, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), P = s.attributes.position, uv = s.attributes.uv; for (let i = 0; i < uv.count; i++) { const q = Math.hypot(P.getX(i), P.getY(i)) || 1, a = Math.asin(Math.min(1, q / 0.0365)) * 0.0365 / q; uv.setXY(i, P.getX(i) * a / 0.006, P.getY(i) * a / 0.006); } const m = new THREE.Mesh(s, wireMesh()); m.position.set(0, y, 0.0068); m.castShadow = m.receiveShadow = true; g.add(m); domes.push(m); }
  // the scoop: from a flat arch on the plate out to its lip, open below
  const pos = [], idx = [], uvh = [], NU = 26, NV = 7; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const a = i / NU * Math.PI, v = j / NV, c = Math.cos(a), q = Math.sin(a); pos.push(c * (0.0550 - 0.0020 * v), 0.0860 + q ** 0.75 * (0.0330 * (1 - v * v) + 0.0150 * v) - 0.0060 * v * q, 0.0020 + 0.0400 * q ** 0.55 * Math.sin(v * Math.PI / 2)); uvh.push(i / NU, v); if (i && j) { const A = (j - 1) * (NU + 1) + i - 1, B = A + 1, C = j * (NU + 1) + i - 1, D = C + 1; idx.push(A, B, C, B, D, C); } }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(uvh, 2)); hg.setIndex(idx); hg.computeVertexNormals(); const hm = white.clone(); hm.side = THREE.DoubleSide; const hood = new THREE.Mesh(hg, hm); hood.castShadow = hood.receiveShadow = true; g.add(hood);
  return { g, targets: [up, low, hood, ...domes] };
}

// ---------------------------------------------------------------- 30 A inlet: steel flange on a black gasket, a low stepped lid between two hinge ears (3060 open, 8489 and 5683 shut); returns what the cord code needs
export function shoreInlet(group) {
  const g = onWall('left', U.shoreInlet.x, U.shoreInlet.y, 0), steel = polished(), black = mat('plasticBlack'), out = (geo) => { const m = new THREE.Mesh(geo, steel); m.castShadow = m.receiveShadow = true; return m; }; group.add(g);
  g.add(turned([[0.0565, -0.0005], [0.0565, 0.0018], [0.0540, 0.0021], [0.0400, 0.0021]].reverse(), mat('rubberBlack'), 48));
  const ring = turned([[0.0535, 0.0018], [0.0535, 0.0040], [0.0525, 0.0050], [0.0430, 0.0050], [0.0420, 0.0035]].reverse(), steel, 48); g.add(ring); for (const a of [0.785, 2.356, 3.927, 5.498]) screwAt(g, Math.cos(a) * 0.0478, Math.sin(a) * 0.0478, 0.0050, 0.0034);
  const well = turned([[0.0430, 0.0045], [0.0425, 0.0030], [0, 0.0030]].reverse(), black, 40), body = turned([[0.0345, 0.0030], [0.0345, 0.0130], [0.0330, 0.0145], [0, 0.0145]].reverse(), black, 36); g.add(well, body);
  const pins = []; for (const a of [Math.PI / 2, Math.PI * 1.17, Math.PI * 1.83]) { const b = rbox(0.0026, 0.010, 0.0050, mat('brass'), { r: 0.0008 }); b.position.set(Math.cos(a) * 0.016, Math.sin(a) * 0.016, 0.0165); b.rotation.z = a; g.add(b); pins.push(b); }
  // lid: turned in steps, a ring and the maker's oval embossed in its middle field (the photos do not show the name clearly: left blank), thumb tab below
  const HY = 0.0535, HZ = 0.0135, piv = markDynamic(new THREE.Group()); piv.position.set(0, HY, HZ); g.add(piv);
  const pr = [[0.0480, 0.0062], [0.0484, 0.0074], [0.0476, 0.0096], [0.0440, 0.0128], [0.0420, 0.0136], [0.0318, 0.0202], [0.0300, 0.0218], [0.0282, 0.0218], [0.0272, 0.0206], [0.0205, 0.0212], [0.0196, 0.0222], [0.0184, 0.0222], [0.0175, 0.0212], [0, 0.0214]].reverse(), lid = turned(pr, steel, 56), under = turned(pr.slice().reverse().map(([r, z]) => [r * 0.985, z - 0.0009]), steel, 40); { const ix = under.geometry.index; for (let i = 0; i < ix.count; i += 3) { const q = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, q); } under.geometry.computeVertexNormals(); }
  for (const m of [lid, under]) { m.position.set(0, -HY, -HZ); piv.add(m); }
  const tab = out(joined([rbox(0.0200, 0.0110, 0.0022, steel, { r: 0.0010 }).geometry.translate(0, -HY - 0.0510, 0.0070 - HZ), new THREE.TorusGeometry(0.0090, 0.0006, 5, 26).scale(1, 0.55, 1).translate(0, -HY, 0.0215 - HZ), rbox(0.0110, 0.0140, 0.0024, steel, { r: 0.0010 }).geometry.translate(0, -0.0060, -0.0045)])); piv.add(tab);
  const ears = out(joined([-1, 1].flatMap((s) => [rbox(0.0030, 0.0120, 0.0125, steel, { r: 0.0010 }).geometry.translate(s * 0.0078, HY, 0.0105)]).concat(new THREE.CylinderGeometry(0.0020, 0.0020, 0.0200, 10).rotateZ(Math.PI / 2).translate(0, HY, HZ)))); g.add(ears);
  const act = new Actuator({ duration: 0.5, ease: ease.outBack, apply: (t) => { piv.rotation.x = -t * 1.75; } });
  const lab = warningLabel(0.0900, 0.0480, ['THIS CONNECTION IS FOR 110-125-VOLT', 'AC, 60 HZ, 30 AMPERE SUPPLY.', 'DO NOT EXCEED CIRCUIT RATING.', 'EXCEEDING THE CIRCUIT RATING MAY', 'CAUSE A FIRE AND RESULT IN DEATH', 'OR SERIOUS INJURY.']); lab.position.set(0, 0.0900, 0.0010); g.add(lab);
  return { g, act, targets: [ring, well, body, ...pins, lid, under, tab, ears] };
}

// ---------------------------------------------------------------- city water (3060): white dish with four bowed sides, four screws, a deep cone in it, a lobed swivel nut, a cap on a flat black strap
export function cityWater(app, group) {
  const g = onWall('left', U.cityWater.x, U.cityWater.y, 0), white = abs(); group.add(g); { const p = g.position; addCut('cityWater', [p.x, p.y, p.z], [0.0440, 0.0440, 0.0100], 0.0439, 2); }      // only the outer skin: the dish goes 34 mm into the wall
  const A = 0.0560, bow = 0.0060, cr = 0.0150, shape = new THREE.Shape(), side = 0.0560 - cr; for (let k = 0; k < 4; k++) { const c = [1, 0, -1, 0][k], q = [0, 1, 0, -1][k], at = (u, v) => [u * c - v * q, u * q + v * c]; for (let i = 0; i <= 10; i++) { const v = -side + 2 * side * i / 10, u = A + bow * (1 - (v / side) ** 2), p = at(u, v); k || i ? shape.lineTo(...p) : shape.moveTo(...p); } for (let i = 1; i < 6; i++) { const t = i / 6, a = t * Math.PI / 2; shape.lineTo(...at(side + Math.cos(a) * cr, side + Math.sin(a) * cr)); } } shape.closePath();
  shape.holes.push(new THREE.Path().absarc(0, 0, 0.0442, 0, Math.PI * 2, true));
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.0042, bevelEnabled: true, bevelThickness: 0.0036, bevelSize: 0.0036, bevelOffset: -0.0020, bevelSegments: 3, curveSegments: 22 }), white); plate.position.z = 0.0010; plate.castShadow = plate.receiveShadow = true; g.add(plate);
  const bowl = turned([[0.0436, 0.0080], [0.0420, 0.0060], [0.0410, 0.0020], [0.0330, -0.0230], [0.0290, -0.0320], [0.0255, -0.0340], [0, -0.0342]].reverse(), boxMat(new THREE.MeshStandardMaterial({ color: 0xdcdbd5, roughness: 0.5 })), 44); g.add(bowl);
  for (const [x, y] of [[-0.0440, 0.0440], [0.0440, 0.0440], [-0.0440, -0.0440], [0.0440, -0.0440]]) screwAt(g, x, y, 0.0088);
  const lobes = (n, R, d, depth, z, bev, N) => { const S = new THREE.Shape(); for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, r = R + d * Math.cos(a * n); i ? S.lineTo(Math.cos(a) * r, Math.sin(a) * r) : S.moveTo(r, 0); } const m = new THREE.Mesh(toCreasedNormals(new THREE.ExtrudeGeometry(S, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3 }), 0.9), white); m.position.z = z; m.castShadow = m.receiveShadow = true; return m; };
  const nut = lobes(5, 0.0235, 0.0042, 0.0080, -0.0060, 0.0050, 60); g.add(nut); g.add(turned([[0.0170, -0.0340], [0.0170, -0.0070]].reverse(), white, 24));
  const cap = markDynamic(new THREE.Group()); g.add(cap); { const c = lobes(8, 0.0158, 0.0009, 0.0080, 0.0090, 0.0030, 56), k = turned([[0.0036, 0.0205], [0.0040, 0.0225], [0.0062, 0.0232], [0.0062, 0.0252], [0.0050, 0.0262], [0, 0.0265]].reverse(), white, 16); cap.add(c, k); }
  // strap: a flat band 1 cm wide with an eye over the cap's button, hanging in an arc back into the dish
  const strap = markDynamic(new THREE.Mesh(band([[0, 0.0050, 0.0238], [0, -0.0060, 0.0240], [0.0008, -0.0150, 0.0226], [0.0030, -0.0245, 0.0170], [0.0085, -0.0310, 0.0070], [0.0185, -0.0325, -0.0030], [0.0300, -0.0250, -0.0080], [0.0370, -0.0180, -0.0110]], 0.0062, 0.0016), mat('rubberBlack'))); strap.castShadow = strap.receiveShadow = true; g.add(strap); const eye = turned([[0.0040, 0.0232], [0.0040, 0.0247], [0.0068, 0.0247], [0.0068, 0.0229]].reverse(), mat('rubberBlack'), 18); cap.add(eye);
  { const q = sealantRing(0.1200, 0.1200, 0.0240, { seed: 7, band: 0.0050 }); g.add(q); }
  const lab = labelPlane(0.0590, 0.0140, (c, W, H) => { c.fillStyle = '#9a9b98'; c.fillRect(0, 0, W, H); c.fillStyle = '#f2f2ef'; c.fillRect(2, 2, W - 4, H - 4); c.fillStyle = '#a5282a'; c.textAlign = 'center'; c.font = `700 ${H * 0.70}px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif`; c.fillText('CITY WATER', W / 2, H * 0.75, W * 0.90); }, { pxPerM: 7000 }); lab.position.set(0, 0.0820, 0.0010); g.add(lab);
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

export function buildDriverFittings(app, group) { freshFill(group); cityWater(app, group); }
