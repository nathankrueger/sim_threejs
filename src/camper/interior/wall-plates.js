// The black plates on the control wall by the entry door and the one over it (3122, 3069, 3070, 3067): solar controller, awning switches, battery disconnect,
// camera and porch light. Places and sizes: 3122 with 3069 and 3070, the corners of each plate come out as a rectangle within 1 mm.
// All print is on ONE picture (6 dots a millimetre), so the faces of all plates are one draw. Units here: metres for shapes, millimetres from the plate's middle for print.
import * as THREE from 'three';
import { lmat, mergeAt, boxGeo } from './kit.js';
import { mat } from '../../core/materials.js';

const D = 6, W = 1360, H = 840;
let sheet = null;
/** the one picture and its material; `area` hands out a piece of it with helpers that write in millimetres */
function prints() {
  if (sheet) return sheet;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#131314'; g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (sheet = { g, m: new THREE.MeshStandardMaterial({ name: 'plateFace', map: t, roughness: 0.42 }) });
}
function area(x0, y0, w, h) {
  const { g, m } = prints(), X = (x) => x0 + (x + w / 2) * D, Y = (y) => y0 + (h / 2 - y) * D, white = '#e9e9e6';
  return { g, m, X, Y,
    /** capitals `cap` mm high, squeezed or stretched to `wide` mm */
    text(s, x, y, cap, { wide = 0, color = white, font = '700 %px Arial, Helvetica, sans-serif', align = 'center' } = {}) { g.save(); g.font = font.replace('%', (cap * D / 0.716).toFixed(1)); g.fillStyle = color; g.textBaseline = 'alphabetic'; g.textAlign = align; g.translate(X(x), Y(y - cap / 2)); if (wide) g.scale(wide * D / g.measureText(s).width, 1); g.fillText(s, 0, 0); g.restore(); },
    box(x, y, bw, bh, lw = 0.35) { g.strokeStyle = white; g.lineWidth = lw * D; g.strokeRect(X(x - bw / 2), Y(y + bh / 2), bw * D, bh * D); },
    /** the printed face: a rounded rectangle in front of the plate at height z */
    face(fw, fh, r, z) { const q = new THREE.ShapeGeometry(new THREE.Shape(outline(fw, fh, r).map(([x, y]) => new THREE.Vector2(x, y)))), p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, X(p.getX(i) * 1000) / W, 1 - Y(p.getY(i) * 1000) / H); q.translate(0, 0, z); return q; },
    /** a disc (a button's top) that shows the print at its place */
    disc(x, y, r, z) { const q = new THREE.CircleGeometry(r, 22), p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, X(p.getX(i) * 1000 + x) / W, 1 - Y(p.getY(i) * 1000 + y) / H); q.translate(x / 1000, y / 1000, z); return q; } };
}
/** 28 points round a rounded rectangle, anticlockwise */
const outline = (w, h, r) => { const q = []; r = Math.max(0.0002, Math.min(r, w / 2, h / 2)); [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]].forEach(([sx, sy, a]) => { for (let i = 0; i <= 6; i++) { const t = (a + i * 15) * Math.PI / 180; q.push([sx * (w / 2 - r) + Math.cos(t) * r, sy * (h / 2 - r) + Math.sin(t) * r]); } }); return q; };
/** skin through rounded rectangles: [inset, z] from the wall to the face */
function moulded(w, h, r, rings) {
  const pos = [], idx = [], n = 28; rings.forEach(([e, z], k) => { for (const [x, y] of outline(w - 2 * e, h - 2 * e, r - e * 0.6)) pos.push(x, y, z); if (k) for (let i = 0; i < n; i++) { const a = (k - 1) * n + i, b = (k - 1) * n + (i + 1) % n; idx.push(a, b, b + n, a, b + n, a + n); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const gloss = (() => { let m; return () => (m ||= new THREE.MeshStandardMaterial({ name: 'plateGloss', color: 0x19191a, roughness: 0.30 })); })();
const add = (to, g, m, name) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = q.receiveShadow = true; to.add(q); return q; };
/** moulded switch plate: a wide border that rises in a round slope to a flat field a hair lower than its rim */
const SLOPE = (d) => [[0, -d], [0, -d * 0.62], [0.0012, -d * 0.36], [0.0036, -d * 0.12], [0.0056, 0.0001], [0.0064, 0], [0.0068, -0.0006]];

const paddles = new Map();
/** a curved paddle, hollow in the middle: either end stands out and catches the light. Same handling as kit.js rocker(): { group, rocker, set } */
export function paddle(w, h, lean = 0.17) {
  const key = w + '/' + h; if (!paddles.has(key)) {
    const e = 0.0014, hw = w / 2, hh = h / 2, rise = (y) => 0.0040 + 0.0030 * (y / hh) ** 2, col = [[-hw, 9], [-hw, e], [-hw + e * 0.3, e * 0.3], [-hw + e, 0], [hw - e, 0], [hw - e * 0.3, e * 0.3], [hw, e], [hw, 9]];
    const row = [[-hh, 9], [-hh, e], [-hh + e * 0.3, e * 0.3], [-hh + e, 0], ...[-0.72, -0.48, -0.24, 0, 0.24, 0.48, 0.72].map((k) => [k * hh, 0]), [hh - e, 0], [hh - e * 0.3, e * 0.3], [hh, e], [hh, 9]], pos = [], idx = [], n = col.length;
    row.forEach(([y, a], j) => { for (const [x, b] of col) pos.push(x, y, Math.max(-0.0045, rise(y) - Math.hypot(a, b))); if (j) for (let i = 0; i + 1 < n; i++) { const p = (j - 1) * n + i, q = j * n + i; idx.push(p, p + 1, q + 1, p, q + 1, q); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); paddles.set(key, g);
  }
  const group = new THREE.Group(), rocker = add(group, paddles.get(key), gloss(), 'paddle');
  return { group, rocker, set: (on) => { rocker.rotation.x = on ? -lean : lean; } };
}

// ---------------------------------------------------------------- the plates
/** Go Power! 30 A solar controller: matt grey bezel 12 mm wide round a black face with a fine light line, print and screen (a grey one, lit by the room: user) */
export function solarPlate(to) {
  const a = area(0, 0, 126, 71), { g, X, Y } = a, bezel = new THREE.MeshStandardMaterial({ name: 'plateBezel', color: 0x303134, roughness: 0.72 });
  const line = (x, y, w, h, r, lw, c) => { g.strokeStyle = c; g.lineWidth = lw * D; g.beginPath(); g.roundRect(X(x - w / 2), Y(y + h / 2), w * D, h * D, r * D); g.stroke(); };
  line(0, 0, 123.6, 68.6, 2.4, 0.45, '#8f9194');
  // the oval: a white ring, thick at its lower left, the name in it
  g.fillStyle = '#e9e9e6'; g.beginPath(); g.ellipse(X(-46), Y(27), 11.6 * D, 5.3 * D, 0, 0, 7); g.fill(); g.fillStyle = '#131314'; g.beginPath(); g.ellipse(X(-45.2), Y(27.5), 10.6 * D, 4.2 * D, 0, 0, 7); g.fill(); a.text('Go Power!', -45.6, 27.5, 2.5, { wide: 16.5, font: '700 %px Verdana, Arial, sans-serif' });
  a.text('30 AMP SOLAR CONTROLLER', 1, 28.6, 3.6, { wide: 35 }); a.text('GP-SB-PWM-30-BT', 1, 24.6, 1.7, { wide: 14 });      // the small line can hardly be read
  g.fillStyle = '#6f716c'; g.fillRect(X(-28.7), Y(22.8), 57.4 * D, 33 * D); g.fillStyle = '#b5b6ad'; g.fillRect(X(-28.7), Y(-9.0), 57.4 * D, 1.2 * D); g.fillRect(X(27.5), Y(22.8), 1.2 * D, 33 * D); g.fillStyle = '#2b2c2a'; g.fillRect(X(-28.7), Y(22.8), 57.4 * D, 1.0 * D);
  const B = [-21.8, -6.2, 9.0, 24.4], yb = -17.6; B.forEach((x, i) => { const q = g.createLinearGradient(X(x - 4), Y(yb + 5), X(x + 3), Y(yb - 3)); q.addColorStop(0, '#77787a'); q.addColorStop(0.32, '#2a2a2b'); q.addColorStop(1, '#101011'); g.fillStyle = q; g.beginPath(); g.arc(X(x), Y(yb), 5.9 * D, 0, 7); g.fill(); g.fillStyle = '#19191a'; g.beginPath(); g.arc(X(x + 0.25), Y(yb - 0.35), 5.1 * D, 0, 7); g.fill();
    if (i < 2) { const s = i ? 1 : -1; g.fillStyle = '#f0f0ee'; g.beginPath(); g.moveTo(X(x), Y(yb - 0.5 + s * 2)); g.lineTo(X(x - 3), Y(yb - 0.5 - s * 2)); g.lineTo(X(x + 3), Y(yb - 0.5 - s * 2)); g.fill(); } else a.text(i === 2 ? 'ENTER' : 'BACK', x, yb - 0.8, 2.7, { wide: i === 2 ? 9.6 : 8 }); });
  const body = add(to, moulded(0.1506, 0.0943, 0.0060, [[0, -0.012], [0, -0.0012], [0.0004, -0.0003], [0.0012, 0], [0.0119, 0], [0.0123, -0.0002], [0.0124, -0.0011]]), bezel, 'solarBezel');
  const btn = new THREE.LatheGeometry([[0.0061, 0], [0.0061, 0.0014], [0.0058, 0.0019]].map(([r, y]) => new THREE.Vector2(r, y)), 22).rotateX(Math.PI / 2);
  const face = add(to, mergeAt([[a.face(0.1262, 0.0700, 0.0028, -0.0009), [0, 0, 0]], ...B.map((x) => [a.disc(x, yb, 0.0059, 0.0011), [0, 0, 0]])]), a.m, 'solarFace'), keys = add(to, mergeAt(B.map((x) => [btn, [x / 1000, yb / 1000, -0.0009]])), gloss(), 'solarKeys');
  return { body, face, keys, screen: [0, 0.0069, -0.0003], w: 0.0550, h: 0.0302 };
}
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
/** seven-segment digits with square ends, as on its screen; `right` = where the last one ends, h = height, all in dots */
export function digits(g, s, right, y, h) {
  const w = h * 0.56, t = h * 0.12; let x = right; g.lineWidth = t; g.lineCap = 'butt';
  for (const ch of [...s].reverse()) { if (ch === '.') { g.fillRect(x - t * 1.1, y + h - t, t, t); x -= t * 1.9; continue; } if (ch === '-') { g.fillRect(x - w + t, y + h / 2 - t / 2, w - 2 * t, t); x -= w + h * 0.2; continue; }
    const L = x - w, m = y + h / 2, e = t * 0.62, S = { a: [L + e, y + t / 2, x - e, y + t / 2], g: [L + e, m, x - e, m], d: [L + e, y + h - t / 2, x - e, y + h - t / 2], f: [L + t / 2, y + e, L + t / 2, m - t * 0.2], b: [x - t / 2, y + e, x - t / 2, m - t * 0.2], e: [L + t / 2, m + t * 0.2, L + t / 2, y + h - e], c: [x - t / 2, m + t * 0.2, x - t / 2, y + h - e] };
    for (const k of SEG[ch] || '') { const [p, q, r, u] = S[k]; g.beginPath(); g.moveTo(p, q); g.lineTo(r, u); g.stroke(); } x -= w + h * 0.2; }
}
/** two paddles on a moulded plate: `kind` control (Carefree), lights, camera */
export function twinPlate(to, kind) {
  const [w, h, at, py] = { control: [0.0680, 0.0663, [0, 444], 0.0003], lights: [0.0687, 0.0658, [336, 444], 0.0008], camera: [0.0750, 0.0740, [912, 444], 0.0045] }[kind], fw = w - 0.0136, fh = h - 0.0136, a = area(...at, fw * 1000 + 1, fh * 1000 + 1), { g, X, Y } = a, px = kind === 'camera' ? 0.0155 : 0.0147;
  if (kind === 'control') { a.text('ON', -13.6, 20.6, 2.4, { wide: 4.4 }); a.text('RETRACT', 16.6, 20.4, 2.4, { wide: 11 }); a.text('OFF', -13.8, -18.2, 2.4, { wide: 5.4 }); a.text('EXTEND', 15.4, -18.4, 2.4, { wide: 9.6 }); a.text('Awning Control', 1.2, -22.6, 3.3, { wide: 29, font: '600 %px Calibri, "Segoe UI", Arial, sans-serif' });
    a.text('Carefree', 1.6, 20.0, 3.2, { wide: 14.5, font: 'italic 700 %px "Brush Script MT", "Segoe Script", cursive' });      // the maker's script with a small orange sun behind it
    g.strokeStyle = '#d98a4e'; g.lineWidth = 0.3 * D; for (let i = 0; i < 9; i++) { const t = Math.PI * (0.05 + i * 0.1125); g.beginPath(); g.moveTo(X(-1.6 + Math.cos(t) * 1.9), Y(22.4 + Math.sin(t) * 1.7)); g.lineTo(X(-1.6 + Math.cos(t) * 3), Y(22.4 + Math.sin(t) * 2.6)); g.stroke(); } }
  if (kind === 'lights') { a.box(0, 21.4, 49.6, 8.8); a.text('AWNING LIGHTS', 0, 21.4, 4.3, { wide: 34.5 }); a.box(0, -20.6, 48, 8.8); a.text('SIDE', -21.6, -20.6, 4.0, { wide: 10.2, align: 'left' }); a.text('REAR', 21.8, -20.6, 4.0, { wide: 12, align: 'right' }); }
  if (kind === 'camera') { a.text('CAMERA', -14.6, -21.6, 3.3, { wide: 17 }); a.text('LIGHT', 16, -21.6, 3.3, { wide: 11.5 }); }
  g.fillStyle = '#060606'; for (const s of [-1, 1]) g.fillRect(X(s * px * 1000 - 10.6), Y(py * 1000 + 14.8), 21.2 * D, 29.6 * D);      // the dark slot round each paddle
  add(to, moulded(w, h, 0.0085, SLOPE(0.0115)), gloss(), 'switchPlate'); add(to, a.face(fw + 0.0004, fh + 0.0004, 0.0044, -0.0005), a.m, 'switchFace');
  return [-1, 1].map((s) => { const p = paddle(0.0194, 0.0274); p.group.position.set(s * px, py, 0); to.add(p.group); return p; });
}
/** AWNING IN / OUT: a thin plate on two screws, one paddle with two arrows in outline that rides in a slim frame */
export function awningPlate(to) {
  const w = 0.0412, h = 0.0665, a = area(672, 444, 38.6, 64), { g, X, Y } = a, stack = (s, x, y, d) => [...s].forEach((c, i) => a.text(c, x, y - i * d, 2.7, {}));
  stack('AWNING', -16.0, 12.4, 4.4); stack('IN', 16.0, 15.6, 4.6); stack('OUT', 16.0, -6.8, 4.3); g.fillStyle = '#060606'; g.fillRect(X(-11.2), Y(15.2), 22.4 * D, 30.4 * D);
  add(to, mergeAt([[moulded(w, h, 0.0060, [[0, -0.0052], [0, -0.0010], [0.0004, -0.0003], [0.0011, 0], [0.0014, -0.0001]]), [0, 0, 0]], [moulded(0.0256, 0.0428, 0.0010, [[0, -0.0004], [0, 0.0005], [0.0004, 0.0008], [0.0012, 0.0008], [0.0014, -0.0002]]), [0, 0, 0]]]), gloss(), 'awningPlate'); add(to, a.face(w - 0.0026, h - 0.0026, 0.0048, -0.0001), a.m, 'awningFace');
  add(to, mergeAt(screws([[0, 0.0277], [0, -0.0277]], 0.0031, -0.0001)), mat('stainless'), 'plateScrews');
  const p = paddle(0.0210, 0.0276); p.group.position.set(0, 0, 0.0004); to.add(p.group);
  // the arrows are painted on the paddle: thin white strips that follow its hollow
  const s = 0.0016, A = (d) => { const pts = [[0, 4.6], [3.6, 0.9], [1.9, 0.9], [1.9, -3.2], [-1.9, -3.2], [-1.9, 0.9], [-3.6, 0.9]].map(([x, y]) => [x / 1000, (y * d + d * 6) / 1000]); return pts.map((q, i) => { const r = pts[(i + 1) % pts.length], L = Math.hypot(r[0] - q[0], r[1] - q[1]), G = new THREE.PlaneGeometry(L + 0.0005, 0.0006, 3, 1); G.rotateZ(Math.atan2(r[1] - q[1], r[0] - q[0])); G.translate((q[0] + r[0]) / 2, (q[1] + r[1]) / 2, 0); const P = G.attributes.position; for (let k = 0; k < P.count; k++) P.setZ(k, 0.0040 + 0.0030 * (P.getY(k) / 0.0138) ** 2 + 0.00025); return [G, [0, 0, 0]]; }); };
  add(p.rocker, mergeAt([...A(1), ...A(-1)]), lmat('whitePlastic'), 'paddleArrows').castShadow = false; return p;
}
/** round screw heads with a cross in them: [the bright heads]; the cross is a dark notch in a head lathed round it */
function screws(at, r, z) { const head = new THREE.LatheGeometry([[0, 0.45], [0.30, 0.45], [0.34, 0.62], [0.62, 0.60], [0.86, 0.42], [1, 0.10], [1, 0]].reverse().map(([a, b]) => new THREE.Vector2(a * r, b * r * 0.75)), 14).rotateX(Math.PI / 2); return at.map(([x, y]) => [head, [x, y, z]]); }

/** Battery disconnect: black plate on four screws, the switch's dark collar between four more, and its flat red key, which lies level while it is on (3069, 3070,
 *  3122; upright for OFF is inferred from the print). A white cord with an eye at either end ties the key to one of the screws. Returns the key and the two poses of the cord. */
export function disconnectPlate(to) {
  const a = area(768, 0, 95, 73), w = 0.0950, h = 0.0735;
  a.text('BATTERY', 0, 28.4, 4.0, { wide: 25.5 }); a.text('DISCONNECT', 0, 23.4, 4.0, { wide: 37.5 }); a.text('OFF', 0, 13.8, 4.2, { wide: 11 }); a.text('ON', 29.4, 0.4, 4.2, { wide: 8.6 });
  add(to, moulded(w, h, 0.0044, [[0, -0.0024], [0, -0.0004], [0.0004, 0]]), lmat('black'), 'disconnectPlate'); add(to, a.face(w - 0.0008, h - 0.0008, 0.0040, 0), a.m, 'disconnectFace');
  add(to, mergeAt([...screws([[-0.0411, 0.0291], [0.0411, 0.0291], [0.0411, -0.0291], [-0.0411, -0.0291]], 0.0039, 0), ...screws([[-0.0159, 0.0083], [0.0159, 0.0083], [0.0159, -0.0110], [-0.0159, -0.0110]], 0.0032, 0)]), mat('stainless'), 'plateScrews');
  const yk = -0.0014, collar = add(to, new THREE.LatheGeometry([[0, 0.0124], [0.0050, 0.0126], [0.0086, 0.0136], [0.0106, 0.0128], [0.0112, 0.0110], [0.0116, 0]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 28).rotateX(Math.PI / 2).translate(0, yk, 0), new THREE.MeshStandardMaterial({ name: 'switchCollar', color: 0x2c2d2f, roughness: 0.62 }), 'disconnectCollar');
  const key = new THREE.Group(); key.position.set(0, yk, 0); to.add(key);
  // the key seen from above: x along it, y out of the wall; its forward corner toward the wall is cut off
  const s = new THREE.Shape(), P = [[0.0138, 0.0225], [0.0138, 0.0400], [-0.0290, 0.0400], [-0.0335, 0.0345], [-0.0215, 0.0225]]; P.forEach(([x, y], i) => { const [px, py] = P[(i + 4) % 5], [nx, ny] = P[(i + 1) % 5], c = (qx, qy) => { const L = Math.hypot(qx - x, qy - y), k = 0.0028 / L; return [x + (qx - x) * k, y + (qy - y) * k]; }, u = c(px, py), v = c(nx, ny); s[i ? 'lineTo' : 'moveTo'](...u); s.quadraticCurveTo(x, y, ...v); }); s.closePath(); s.holes.push(new THREE.Path().absarc(-0.0240, 0.0335, 0.0023, 0, Math.PI * 2, true));
  const flat = new THREE.ExtrudeGeometry(s, { depth: 0.0026, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0016, bevelOffset: -0.0016, bevelSegments: 4, curveSegments: 5 }).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0))).translate(0, 0.0013, 0);
  const grip = add(key, mergeAt([[flat, [0, 0, 0]], [boxGeo(0.0100, 0.0066, 0.0180, { r: 0.0024, tile: 1 }), [0, 0, 0.0195]]]), new THREE.MeshStandardMaterial({ name: 'disconnectKey', color: 0xe0482c, roughness: 0.42 }), 'disconnectKey');
  const v = (x, y, z) => new THREE.Vector3(x, y, z), cord = (pts, end) => { const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), eye = new THREE.TorusGeometry(0.0043, 0.0009, 7, 18), look = new THREE.Euler(-0.7, 0, 0);
    const g = mergeAt([[new THREE.TubeGeometry(c, 44, 0.00075, 6), [0, 0, 0]], [new THREE.TorusGeometry(0.0036, 0.0008, 6, 16), [-0.0159, -0.0110, 0.0006]], [eye, end, look.toArray().slice(0, 3)], ...[[0.94, 0.0013], [0.06, 0.0011]].map(([t, r]) => { const p = c.getPointAt(t), d = c.getTangentAt(t), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d)); return [new THREE.CylinderGeometry(r, r, 0.0050, 8), p.toArray(), [e.x, e.y, e.z]]; })]);
    const q = add(to, g, lmat('whitePlastic'), 'disconnectCord'); q.userData.noMerge = true; return q; };
  const level = cord([v(-0.0190, -0.0125, 0.0018), v(-0.0250, -0.0190, 0.0080), v(-0.0400, -0.0310, 0.0250), v(-0.0465, -0.0350, 0.0360), v(-0.0425, -0.0290, 0.0415), v(-0.0320, -0.0110, 0.0420), v(-0.0262, -0.0028, 0.0410)], [-0.0230, 0.0010, 0.0398]);
  const upright = cord([v(-0.0185, -0.0125, 0.0018), v(-0.0215, -0.0260, 0.0100), v(-0.0170, -0.0540, 0.0300), v(-0.0090, -0.0600, 0.0390), v(-0.0050, -0.0480, 0.0420), v(-0.0035, -0.0310, 0.0412)], [-0.0008, -0.0255, 0.0398]);
  upright.visible = false; return { grip, collar, key, cords: [level, upright] };
}
