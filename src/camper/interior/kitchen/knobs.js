// Knob panel of the Furrion range (3101, 3098, 7879, 2817): five heavy knobs of satin cast metal, each a wide collar on the panel, a translucent ring that can light up,
// a printed skirt and on it a broad grip across the full width. The panel itself carries only small black signs, no words.
import * as THREE from 'three';
import { lmat, mergeAt } from '../kit.js';

const R = 0.0241, V2 = (x, y) => new THREE.Vector2(x, y), RAD = Math.PI / 180;
/** middles of the knobs from the panel's middle, viewer's left to right: the first gap is wider (3098, 3101) */
export const KNOB_X = [-0.192, -0.088, 0.001, 0.089, 0.176];
/** where the prints stand on the skirt, degrees clockwise from OFF; the knob turns the other way to bring them under the triangle on the panel */
export const DIAL = { flame: 57, high: 97, low: 172, oven: (f) => Math.max(60, 92 + (f - 350) * 0.62) };

// one picture for all knobs: three skirts one above the other (metal is white, print dark), below them the grip's face with its three strokes. The middle of the top edge is bare metal
const TW = 1024, TH = 256, ROW = 64;
function print() {
  const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d'), mm = TW / (2 * Math.PI * R * 1000), ink = '#17181a'; g.fillStyle = '#fff'; g.fillRect(0, 0, TW, TH); g.fillStyle = ink;
  // the skirt's picture runs against the clock and its letters stand with their heads toward the panel: turned by half a turn
  const at = (row, deg, draw) => { g.save(); g.translate(TW * (0.5 - deg / 360), ROW * (row + 0.5)); g.rotate(Math.PI); g.scale(1, ROW / 13 / mm); draw(); g.restore(); }, text = (t, px, k = 1) => () => { g.font = `600 ${px}px "DIN Alternate", "Bahnschrift", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.scale(k, 1); g.fillText(t, 0, 1); }, dot = (r) => () => { g.beginPath(); g.arc(0, 0, r * mm, 0, 7); g.fill(); };
  const flame = () => { const s = mm * 0.42; g.beginPath(); g.moveTo(0, -4.4 * s); g.bezierCurveTo(3.4 * s, -0.8 * s, 2.8 * s, 3.6 * s, 0.9 * s, 3.9 * s); g.bezierCurveTo(1.6 * s, 2.0 * s, 0.6 * s, 1.0 * s, 0, 0.4 * s); g.bezierCurveTo(-0.6 * s, 1.0 * s, -1.6 * s, 2.0 * s, -0.9 * s, 3.9 * s); g.bezierCurveTo(-2.8 * s, 3.6 * s, -3.4 * s, -0.8 * s, 0, -4.4 * s); g.fill(); };
  for (const row of [0, 1]) { at(row, 0, text('OFF', 32, 0.80)); at(row, DIAL.flame, flame); }
  [1.75, 1.45, 1.15, 0.85, 0.55].forEach((r, i) => at(0, DIAL.high + (DIAL.low - DIAL.high) * i / 4, dot(r)));
  for (const f of [350, 400, 450]) at(1, DIAL.oven(f), text(String(f), 29, 0.86));
  for (const d of [62, 118, 174]) at(2, d, () => { g.beginPath(); g.moveTo(-1.3 * mm, -1.0 * mm); g.lineTo(1.3 * mm, 0); g.lineTo(-1.3 * mm, 1.0 * mm); g.fill(); });
  // two strokes and a stub stamped into the face (3101): a shaded and a bright flank
  g.lineCap = 'butt'; for (const [x, y0, y1] of [[25, 33, 57], [42, 34, 58], [58, 52, 58]]) for (const [d, col] of [[0, '#85888a'], [5, '#ffffff']]) { g.strokeStyle = col; g.lineWidth = d ? 3 : 6; g.beginPath(); g.moveTo(x + d, ROW * 3 + y0); g.lineTo(x + d, ROW * 3 + y1); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t;
}
const BARE = [0.5, 1 - (3.5 * ROW) / TH];

function knobGeo(row, turned) {
  const parts = [], flat = (g) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ...BARE); return g; };
  const skirt = new THREE.CylinderGeometry(R - 0.0005, R, 0.0130, 48, 1, true).translate(0, 0.0185, 0), uv = skirt.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) * ROW / TH); parts.push([skirt]);
  parts.push([flat(new THREE.LatheGeometry([V2(R - 0.0005, 0.0250), V2(R - 0.0009, 0.0256), V2(R - 0.0017, 0.0259), V2(0.0060, 0.0261)], 48))]);
  // the grip: between two flat flanks the round of the skirt goes on; a small fillet at its foot, edges broken at the front
  const S = [[0.0132, R - 0.0016, 0.0258], [0.0114, R - 0.0017, 0.0264], [0.0105, R - 0.0018, 0.0275], [0.0101, R - 0.0019, 0.0292], [0.0096, R - 0.0026, 0.0474], [0.0092, R - 0.0030, 0.0480], [0.0085, R - 0.0037, 0.0483]];
  for (const s of [-1, 1]) {
    const side = [], end = [], put = (a, rows, n) => { const g = new THREE.BufferGeometry(), ix = []; for (let j = 0; j + 1 < rows; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i, q = p + n + 1; ix.push(p, p + 1, q, p + 1, q + 1, q); } g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(a.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); parts.push([flat(g)]); };
    for (const [w, r, y] of S) { const l = Math.sqrt(r * r - w * w), a = Math.atan2(w, l); for (let i = 0; i <= 1; i++) side.push(s * w, y, s * (l - 2 * l * i)); for (let i = 0; i <= 10; i++) { const t = -a + 2 * a * i / 10; end.push(s * r * Math.sin(t), y, s * r * Math.cos(t)); } }
    put(side, S.length, 1); put(end, S.length, 10);
  }
  const [w, r, y] = S.at(-1), l = Math.sqrt(r * r - w * w), a = Math.atan2(w, l), O = []; for (const s of [-1, 1]) for (let i = 0; i <= 10; i++) { const t = -a + 2 * a * i / 10; O.push(V2(s * r * Math.sin(t), -s * r * Math.cos(t))); }
  const face = new THREE.ShapeGeometry(new THREE.Shape(O)).rotateX(-Math.PI / 2).translate(0, y, 0), p = face.attributes.position, fu = face.attributes.uv, k = turned ? -1 : 1; for (let i = 0; i < p.count; i++) fu.setXY(i, (4 + (p.getX(i) * k + 0.0085) / 0.0170 * 80) / TW, 1 - (ROW * 3 + 2 + (p.getZ(i) * k + r) / (2 * r) * 170) / TH);
  parts.push([face]);
  return mergeAt(parts);
}

/** Puts knobs, rings and signs on the panel (its front at z = 0, y up). Returns [{ holder, knob, ring, ringMat }], and the switch on its right as `rock`. */
export function buildKnobs(panel, layer) {
  const metal = new THREE.MeshStandardMaterial({ name: 'rangeKnob', color: 0xd2d3d5, metalness: 0.76, roughness: 0.46, map: print() }), Y = -0.0025, geo = [knobGeo(2, true), knobGeo(0), knobGeo(1)];
  const collar = new THREE.LatheGeometry([V2(0.0279, 0), V2(0.0277, 0.0072), V2(0.0272, 0.0084), V2(0.0262, 0.0089), V2(0.0235, 0.0089)], 52), cu = collar.attributes.uv; for (let i = 0; i < cu.count; i++) cu.setXY(i, ...BARE);
  const collars = new THREE.Mesh(mergeAt(KNOB_X.map((x) => [collar, [x, Y, 0], [Math.PI / 2, 0, 0]])), metal); collars.name = 'knobCollars'; collars.castShadow = collars.receiveShadow = true; panel.add(collars);
  const ringGeo = new THREE.LatheGeometry([V2(0.0240, 0.0087), V2(0.0263, 0.0090), V2(0.0269, 0.0102), V2(0.0262, 0.0117), V2(0.0240, 0.0124)], 52);
  const knobs = KNOB_X.map((x, i) => {
    const holder = new THREE.Group(); holder.position.set(x, Y, 0); holder.rotation.x = Math.PI / 2; panel.add(holder);                  // knob axis along the panel's normal; its −z is up
    const knob = new THREE.Mesh(geo[i === 0 ? 0 : i === 4 ? 2 : 1], metal); knob.castShadow = knob.receiveShadow = true; holder.add(knob);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xc6cacc, emissive: 0x2a5cff, emissiveIntensity: 0, roughness: 0.35 }), ring = new THREE.Mesh(ringGeo, ringMat);
    ring.layers.set(layer);      // not in the picture the room's gloss mirrors: the red rings shone from the oven's walls, its open door and the fridge's edge (user)
    holder.add(ring); return { holder, knob, ring, ringMat };
  });
  { // signs on the panel: one picture as wide as the panel
    const W = 0.533, H = 0.070, c = document.createElement('canvas'); c.width = 2048; c.height = 269; const g = c.getContext('2d'), k = 2048 / W / 1000, X = (m) => (m + W / 2) * 1000; g.scale(k, k); g.fillStyle = g.strokeStyle = '#151617'; g.lineWidth = 0.38;
    const tri = (x, y, w, h) => { g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x, y + h); g.fill(); }, ring = (x, y, r, full) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (full) g.fill(); else g.stroke(); };
    for (const x of KNOB_X) tri(X(x), 3.6, 2.2, 3.1);
    { const x = X(KNOB_X[0]) + 28, y = 9.6, s = 0.62; g.beginPath(); g.moveTo(x, y - 5.2 * s); g.bezierCurveTo(x + 4.2 * s, y - 0.6 * s, x + 3.6 * s, y + 4.6 * s, x, y + 4.8 * s); g.bezierCurveTo(x - 3.6 * s, y + 4.6 * s, x - 4.0 * s, y + 0.2 * s, x, y - 5.2 * s); g.stroke(); g.beginPath(); g.moveTo(x, y + 0.2 * s); g.bezierCurveTo(x + 2 * s, y + 2 * s, x + 1.4 * s, y + 4.4 * s, x, y + 4.6 * s); g.bezierCurveTo(x - 1.4 * s, y + 4.4 * s, x - 2 * s, y + 2 * s, x, y + 0.2 * s); g.stroke(); }
    KNOB_X.slice(1, 4).forEach((q, i) => { const x = X(q) + 28; ring(x - 2.15, 7.9, 1.75, i === 0); ring(x + 2.15, 7.9, 1.75, i === 2); ring(x, 12.4, 1.75, i === 1); });      // which burner: two behind, one in front
    { const x = X(KNOB_X[4]) + 27, y = 10.6; g.strokeRect(x - 3.6, y - 4.3, 7.2, 8.6); g.strokeRect(x - 2.5, y - 1.7, 5.0, 4.9); g.font = '600 3.1px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('°F', x, y + 0.9); }
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(2.0, 6.0 + i * 3.7); g.lineTo(6.4 - i * 0.7, 6.0 + i * 3.7); g.lineTo(5.6 - i * 0.7, 7.9 + i * 3.7); g.lineTo(2.0, 7.9 + i * 3.7); g.fill(); }
    { const x = X(0.230) + 18, y = 35 + 2.5; g.globalAlpha = 0.45; ring(x, y - 6.4, 2.3); g.beginPath(); g.moveTo(x - 1.0, y - 3.4); g.lineTo(x + 1.0, y - 3.4); g.stroke(); ring(x, y, 0.8, true); g.strokeRect(x - 2.4, y + 4.4, 4.8, 4.8); g.strokeRect(x - 1.5, y + 6.2, 3.0, 2.2); g.globalAlpha = 1; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.z = 0.0004; m.userData.noPick = true; m.name = 'rangeSigns'; panel.add(m);
  }
  // round three-way rocker: I, O, II one above the other, white (3101)
  const sw = new THREE.Group(); sw.position.set(0.230, Y, 0); panel.add(sw);
  const bezel = new THREE.Mesh(new THREE.LatheGeometry([V2(0.0105, 0), V2(0.0104, 0.0014), V2(0.0092, 0.0030), V2(0.0077, 0.0034), V2(0.0074, 0.0024)], 40).rotateX(Math.PI / 2), lmat('black')); sw.add(bezel);
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#f2f2f2'; g.lineWidth = 5; g.lineCap = 'butt';
  g.beginPath(); g.moveTo(52, 27); g.lineTo(76, 27); g.moveTo(52, 96); g.lineTo(76, 96); g.moveTo(52, 105); g.lineTo(76, 105); g.stroke(); g.beginPath(); g.ellipse(64, 63, 8, 11, 0, 0, 7); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const cap = new THREE.LatheGeometry([V2(0.0072, 0), V2(0.0072, 0.0030), V2(0.0066, 0.0038), V2(0, 0.0040)], 32).rotateX(Math.PI / 2), p = cap.attributes.position, uv = cap.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.0156, 0.5 + p.getY(i) / 0.0156);
  const rock = new THREE.Mesh(cap, new THREE.MeshStandardMaterial({ name: 'rangeRocker', map: t, roughness: 0.4 })); sw.add(rock);
  return { knobs, sw, rock };
}
