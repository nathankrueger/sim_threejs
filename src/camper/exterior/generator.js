// The owner's Honda EU2200i (product photo from the user, 2026-12-23): black control face, red body, red carry handle, fuel cap on
// its black riser. Origin on the floor under its middle, control face toward +z, 512 × 290 × 425 mm. The recoil starter, engine
// switch and choke are on the viewer's left when facing the controls (−x). The far side and the exhaust end are not in the photo:
// they repeat the louvres and logo, and a plain slotted cover.
import * as THREE from 'three';
import { mergeGeometries } from '../../core/geomfast.js';
import { RoundedBoxGeometry } from '../../core/geomfast.js';
import { loft } from '../interior/bath/parts.js';
import { labelPlane } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), box = (w, h, d, r = 0.003) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
const join = (list) => mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }), false);

/** rounded cross-section at depth z: half width w (top narrowed by `lean`), from y0 up to y1, corner radii rb (bottom) and rt (top) */
function section(z, w, y0, y1, rb, rt, lean = 0) {
  const p = [], n = 7, arc = (cx, cy, r, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * Math.PI / 2; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]); } }, wt = w - lean;
  arc(wt - rt, y1 - rt, rt, 0); arc(-wt + rt, y1 - rt, rt, Math.PI / 2); arc(-w + rb, y0 + rb, rb, Math.PI); arc(w - rb, y0 + rb, rb, Math.PI * 1.5); return p;
}

// ---- lettering that looks the same on every device
const H_LETTERS = { // wide slab-serif capitals in a 1 × 1 box
  H: [[0, 0, 0.42, 0.13], [0.58, 0, 1, 0.13], [0, 0.87, 0.42, 1], [0.58, 0.87, 1, 1], [0.10, 0, 0.32, 1], [0.68, 0, 0.90, 1], [0.3, 0.43, 0.7, 0.57]],
  N: [[0, 0, 0.36, 0.13], [0, 0.87, 0.40, 1], [0.64, 0, 1, 0.13], [0.10, 0, 0.26, 1], [0.74, 0, 0.90, 1]],
};
function honda(c, x, y, w, h, color) {
  const g = w * 0.028, lw = (w - 4 * g) / 5; c.fillStyle = color;
  [...'HONDA'].forEach((ch, i) => {
    c.save(); c.translate(x + i * (lw + g), y); c.scale(lw, h);
    if (H_LETTERS[ch]) for (const [a, b, d, e] of H_LETTERS[ch]) c.fillRect(a, b, d - a, e - b);
    if (ch === 'N') { c.beginPath(); c.moveTo(0.10, 0); c.lineTo(0.36, 0); c.lineTo(0.90, 0.80); c.lineTo(0.90, 1); c.lineTo(0.70, 1); c.lineTo(0.18, 0.18); c.closePath(); c.fill(); }
    if (ch === 'O') { c.beginPath(); c.ellipse(0.5, 0.5, 0.5, 0.53, 0, 0, 7); c.ellipse(0.5, 0.5, 0.27, 0.36, 0, 0, 7, true); c.fill('evenodd'); }
    if (ch === 'D') { c.beginPath(); c.moveTo(0, 0); c.lineTo(0.52, 0); c.bezierCurveTo(1.16, 0, 1.16, 1, 0.52, 1); c.lineTo(0, 1); c.lineTo(0, 0.87); c.lineTo(0.12, 0.87); c.lineTo(0.12, 0.13); c.lineTo(0, 0.13); c.closePath(); c.moveTo(0.34, 0.14); c.lineTo(0.34, 0.86); c.lineTo(0.48, 0.86); c.bezierCurveTo(0.86, 0.86, 0.86, 0.14, 0.48, 0.14); c.closePath(); c.fill('evenodd'); }
    if (ch === 'A') { c.beginPath(); c.moveTo(0.36, 0); c.lineTo(0.64, 0); c.lineTo(0.92, 0.87); c.lineTo(1.02, 0.87); c.lineTo(1.02, 1); c.lineTo(0.60, 1); c.lineTo(0.60, 0.87); c.lineTo(0.68, 0.87); c.lineTo(0.64, 0.72); c.lineTo(0.34, 0.72); c.lineTo(0.30, 0.87); c.lineTo(0.38, 0.87); c.lineTo(0.38, 1); c.lineTo(-0.02, 1); c.lineTo(-0.02, 0.87); c.lineTo(0.08, 0.87); c.closePath(); c.moveTo(0.49, 0.24); c.lineTo(0.38, 0.60); c.lineTo(0.60, 0.60); c.closePath(); c.fill('evenodd'); }
    c.restore();
  });
}
const text = (c, t, x, y, size, { weight = 700, color = '#e4e6e7', align = 'left', style = '', max } = {}) => { c.fillStyle = color; c.font = `${style} ${weight} ${size}px "Helvetica Neue", Arial, sans-serif`; c.textAlign = align; c.fillText(t, x, y, max); };

export function hondaEU2200i() {
  const g = new THREE.Group(), jig = new THREE.Group(); g.name = 'hondaEU2200i'; g.add(jig);          // jig shakes while the engine runs
  const red = new THREE.MeshPhysicalMaterial({ name: 'hondaRed', color: 0xc8101a, roughness: 0.36, clearcoat: 0.55, clearcoatRoughness: 0.25 });
  const shell = new THREE.MeshStandardMaterial({ name: 'hondaCharcoal', color: 0x2b2c2d, roughness: 0.62 });
  const black = new THREE.MeshStandardMaterial({ name: 'hondaBlack', color: 0x0e0e0f, roughness: 0.5 });
  const pit = new THREE.MeshBasicMaterial({ name: 'hondaDark', color: 0x040405 });
  const grey = new THREE.MeshStandardMaterial({ name: 'hondaGrip', color: 0x6d7072, roughness: 0.55 });
  const steel = new THREE.MeshStandardMaterial({ name: 'hondaSteel', color: 0xc9ccce, roughness: 0.3, metalness: 0.95 });
  const add = (geo, m, name) => { const q = new THREE.Mesh(geo, m); q.name = name; q.castShadow = q.receiveShadow = true; jig.add(q); return q; };
  const label = (w, h, draw, x, y, z, { rx = 0, ry = 0, px = 3400, emissive = false, name = '' } = {}) => { const m = labelPlane(w, h, draw, { pxPerM: px, emissive }); m.rotation.set(rx, ry, 0, 'YXZ'); m.position.set(x, y, z); m.name = name; m.userData.noMerge = true; jig.add(m); return m; };

  // ---------------------------------------------------------------- body: red shell over a charcoal belly, charcoal front cover
  const HW = 0.143, YB = 0.052, body = add(loft([section(-0.250, 0.108, 0.070, 0.268, 0.03, 0.05, 0.006), section(-0.246, 0.122, 0.060, 0.290, 0.03, 0.055, 0.006), section(-0.232, 0.135, YB, 0.306, 0.024, 0.055, 0.007), section(-0.205, HW - 0.002, YB, 0.316, 0.020, 0.052, 0.008), section(-0.10, HW, YB, 0.330, 0.016, 0.050, 0.008), section(0.02, HW, YB, 0.342, 0.016, 0.048, 0.008), section(0.118, HW, YB, 0.348, 0.016, 0.046, 0.008)], { capStart: true }), red, 'generatorBody');
  add(loft([section(-0.244, 0.120, 0.040, 0.084, 0.018, 0.010), section(-0.225, 0.136, 0.024, 0.086, 0.016, 0.008), section(-0.19, HW + 0.001, 0.020, 0.088, 0.014, 0.008), section(0.12, HW + 0.001, 0.020, 0.088, 0.014, 0.008)], { capStart: true, capEnd: true }), shell, 'generatorBelly');
  // front cover: starts 2 mm proud of the red shell at a fine groove, long chamfers in to the face
  const FZ = 0.246;
  add(loft([section(0.119, HW - 0.004, 0.022, 0.346, 0.014, 0.046, 0.008), section(0.1195, HW + 0.002, 0.020, 0.351, 0.016, 0.046, 0.008), section(0.150, HW + 0.002, 0.020, 0.352, 0.016, 0.046, 0.009), section(0.186, HW, 0.021, 0.348, 0.018, 0.046, 0.011), section(0.222, 0.133, 0.026, 0.338, 0.022, 0.044, 0.013), section(0.240, 0.125, 0.032, 0.330, 0.024, 0.040, 0.014), section(FZ, 0.120, 0.037, 0.324, 0.024, 0.036, 0.014)], { capEnd: true }), shell, 'generatorFront');
  for (const x of [-1, 1]) for (const z of [-0.165, 0.165]) add(new THREE.CylinderGeometry(0.019, 0.023, 0.022, 28).translate(x * 0.098, 0.011, z), black, 'generatorFoot');

  // ---------------------------------------------------------------- carry handle, riser and fuel cap
  {
    const path = [V(0, 0.322, -0.196), V(0, 0.352, -0.172), V(0, 0.392, -0.128), V(0, 0.412, -0.092), V(0, 0.417, -0.045), V(0, 0.417, 0.020), V(0, 0.414, 0.062), V(0, 0.398, 0.088), V(0, 0.366, 0.098), V(0, 0.335, 0.104)], cv = new THREE.CatmullRomCurve3(path, false, 'centripetal'), rings = [], N = 46;
    for (let i = 0; i <= N; i++) { const t = i / N, p = cv.getPoint(t), T = cv.getTangent(t), n = V(0, T.z, -T.y), e = Math.min(1, Math.min(t, 1 - t) / 0.16), w = 0.021 + 0.013 * (1 - e) ** 2, h = 0.0125 + 0.010 * (1 - e) ** 2; rings.push(Array.from({ length: 26 }, (_, k) => { const a = k / 26 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), u = Math.sign(c) * Math.abs(c) ** 0.62 * w, v = Math.sign(s) * Math.abs(s) ** 0.62 * h; return [u, p.y + n.y * v, p.z + n.z * v]; })); }
    add(loft(rings, { capStart: true, capEnd: true }), red, 'generatorHandle');
    const dots = []; for (let i = 3; i < 26; i++) for (let k = -2; k <= 2; k++) dots.push(new THREE.SphereGeometry(0.0016, 6, 4).scale(1, 0.6, 1).translate(k * 0.0068, 0.4294, -0.082 + i * 0.0050 + (k & 1) * 0.0025)); add(join(dots), red, 'generatorGrip');       // moulded grip dots
  }
  add(loft([section(0.094, 0.060, 0.330, 0.356, 0.004, 0.010, 0.006), section(0.106, 0.064, 0.326, 0.378, 0.004, 0.014, 0.010), section(0.150, 0.062, 0.326, 0.376, 0.004, 0.016, 0.011), section(0.200, 0.054, 0.322, 0.356, 0.004, 0.014, 0.010), section(0.216, 0.048, 0.318, 0.342, 0.004, 0.010, 0.008)], { capStart: true, capEnd: true }), black, 'generatorRiser');
  { // cap: a dozen broad finger lobes, stepped top, grey vent lever
    const lobe = (r, y) => Array.from({ length: 96 }, (_, i) => { const a = i / 96 * Math.PI * 2, q = 1 - 0.055 * (0.5 - 0.5 * Math.cos(a * 12)) ** 3; return [Math.cos(a) * r * q, y, Math.sin(a) * r * q]; }), cap = loft([lobe(0.0345, 0), lobe(0.0365, 0.002), lobe(0.0365, 0.026), lobe(0.0345, 0.030), lobe(0.026, 0.0315)], { capEnd: true });
    add(cap.translate(0, 0.374, 0.148), black, 'generatorFuelCap'); add(new THREE.CylinderGeometry(0.017, 0.019, 0.008, 32).translate(0, 0.409, 0.148), black, 'generatorCapTop'); add(join([new THREE.CylinderGeometry(0.0095, 0.0105, 0.009, 24).translate(0, 0.4165, 0.148), box(0.026, 0.007, 0.009, 0.003).translate(0.005, 0.4195, 0.148)]), grey, 'generatorVentLever'); }

  // ---------------------------------------------------------------- control face
  // name plate at the top: glossy black, silver outline, narrower at the top
  label(0.212, 0.106, (c, W, H) => {
    const path = (d) => { const r = H * 0.10; c.beginPath(); c.moveTo(W * 0.075 + r, d); c.lineTo(W * 0.925 - r, d); c.quadraticCurveTo(W * 0.925, d, W * 0.935, d + r); c.lineTo(W - d, H - d - r * 0.6); c.quadraticCurveTo(W - d, H - d, W - d - r * 0.6, H - d); c.lineTo(d + r * 0.6, H - d); c.quadraticCurveTo(d, H - d, d, H - d - r * 0.6); c.lineTo(W * 0.065, d + r); c.quadraticCurveTo(W * 0.075, d, W * 0.075 + r, d); c.closePath(); };
    path(5); c.fillStyle = '#0b0b0c'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#a9adaf'; c.stroke();
    honda(c, W * 0.215, H * 0.17, W * 0.57, H * 0.185, '#d8dadb');
    text(c, 'iNVERTER', W * 0.5, H * 0.525, H * 0.105, { weight: 800, style: 'italic', align: 'center' });
    c.font = `italic 900 ${H * 0.33}px "Arial Black", "Helvetica Neue", Arial, sans-serif`; c.textAlign = 'left'; c.lineJoin = 'round'; c.lineWidth = H * 0.052;                  // model name set to one width on every device: EU2200 + i
    const nw = c.measureText('EU2200').width, k = W * 0.68 / nw, x0 = W * 0.115, gr = c.createLinearGradient(0, H * 0.6, 0, H * 0.88); gr.addColorStop(0, '#e2202b'); gr.addColorStop(1, '#8d0c14');
    c.save(); c.translate(x0, H * 0.87); c.scale(k, 1); c.strokeStyle = '#f1f2f2'; c.strokeText('EU2200', 0, 0); c.fillStyle = gr; c.fillText('EU2200', 0, 0); c.restore();
    text(c, 'i', x0 + W * 0.70, H * 0.87, H * 0.31, { weight: 900, style: 'italic' });
  }, 0, 0.263, FZ + 0.0012, { name: 'generatorNamePlate' });

  // control panel: printed plate held by four screws
  const PW = 0.208, PH = 0.138, PY = 0.137, Z = FZ + 0.0010, X = (f) => (f - 0.5) * PW, Y = (f) => PY + (0.5 - f) * PH;
  add(box(PW + 0.006, PH + 0.006, 0.004, 0.0018).translate(0, PY, FZ - 0.0012), black, 'generatorPanelPlate');
  const panel = label(PW, PH, (c, W, H) => {
    const s = H / 100, t = (q, x, y, z, o) => text(c, q, x * W, y * H, z * s, o), wh = '#e2e4e5'; c.fillStyle = '#0c0c0d'; c.beginPath(); c.roundRect(0, 0, W, H, 10); c.fill(); c.strokeStyle = wh; c.lineWidth = 0.6 * s; c.strokeRect(1.2 * s, 1.2 * s, W - 2.4 * s, H - 2.4 * s);
    t('■ NEUTRAL FLOATING    ■ AC RESET METHOD: ENGINE PAUSE', 0.05, 0.075, 3.1); t('AC OUT  120V  15A', 0.745, 0.155, 5.4, { align: 'center' });
    c.beginPath(); c.roundRect(0.025 * W, 0.15 * H, 0.42 * W, 0.42 * H, 2 * s); c.stroke(); t('CO-MINDER', 0.235, 0.215, 5.6, { align: 'center', weight: 800 }); t('SEE AUTOMATIC SHUTOFF ACTION LABEL.', 0.235, 0.262, 2.7, { align: 'center' }); t('REFER TO OWNER’S MANUAL FOR DETAILS.', 0.235, 0.300, 2.7, { align: 'center' });
    t('RESET—', 0.036, 0.425, 3.6); t('CO ALARM', 0.315, 0.375, 3.4); t('FAULT', 0.315, 0.470, 3.4); t('/CO', 0.315, 0.508, 3.4); t('SENSOR LIFE', 0.315, 0.546, 3.0);
    t('● OIL ALERT', 0.175, 0.640, 3.5); t('/CHECK', 0.195, 0.680, 3.5); t('● OVERLOAD', 0.175, 0.742, 3.5); t('ALARM', 0.195, 0.782, 3.5); t('● OUTPUT', 0.175, 0.840, 3.5); t('INDICATOR', 0.195, 0.880, 3.5);
    c.fillStyle = wh; c.fillRect(0.405 * W, 0.625 * H, 0.185 * W, 0.052 * H); t('ECO THROTTLE', 0.4975, 0.663, 3.6, { align: 'center', color: '#0c0c0d', weight: 800 }); t('ON', 0.435, 0.722, 3.6, { align: 'center' }); t('OFF', 0.555, 0.722, 3.6, { align: 'center' });
    t('CIRCUIT', 0.625, 0.640, 3.7); t('PROTECTOR', 0.625, 0.680, 3.7); c.fillRect(0.612 * W, 0.605 * H, 0.5 * s, 0.13 * H);
    c.beginPath(); c.roundRect(0.700 * W, 0.868 * H, 0.282 * W, 0.100 * H, s); c.stroke(); c.fillStyle = wh; c.fillRect(0.700 * W, 0.868 * H, 0.282 * W, 0.034 * H); t('PARALLEL OPERATION OUTLETS', 0.841, 0.894, 2.6, { align: 'center', color: '#0c0c0d', weight: 800 }); t('REQUIRE A SPECIAL CABLE.', 0.841, 0.928, 2.4, { align: 'center' }); t('REFER TO OWNER’S MANUAL.', 0.841, 0.955, 2.4, { align: 'center' });
    c.fillStyle = '#1b6fd0'; c.beginPath(); c.ellipse(0.045 * W, 0.945 * H, 2.4 * s, 3.4 * s, 0, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 0.55 * s; c.beginPath(); { const x = 0.045 * W, y = 0.945 * H, a = 1.1 * s, b = 2.1 * s; c.moveTo(x - a, y - a); c.lineTo(x + a, y + a); c.lineTo(x, y + b); c.lineTo(x, y - b); c.lineTo(x + a, y - a); c.lineTo(x - a, y + a); } c.stroke(); t('Bluetooth', 0.068, 0.960, 5.0, { weight: 600 });
    c.strokeStyle = wh; c.lineWidth = 0.6 * s; { const x = 0.372 * W, y = 0.800 * H; c.beginPath(); c.moveTo(x, y - 3 * s); c.lineTo(x, y); for (const [w, d] of [[3, 0], [2, 1.3], [1, 2.6]]) { c.moveTo(x - w * s, y + d * s); c.lineTo(x + w * s, y + d * s); } c.stroke(); }
    t('PUSH ON', 0.625, 0.800, 2.7); t('PULL OFF', 0.625, 0.835, 2.7);
  }, 0, PY, Z, { px: 5200, name: 'generatorPanel' });
  const ZP = Z + 0.0002, screw = (x, y, r = 0.0052, z = FZ) => { add(new THREE.CylinderGeometry(r, r, 0.003, 22).rotateX(Math.PI / 2).translate(x, y, z + 0.0014), black, 'generatorScrew'); add(join([box(r * 1.1, r * 0.26, 0.0004, 0.0001), box(r * 0.26, r * 1.1, 0.0004, 0.0001)]).translate(x, y, z + 0.0030), pit, 'generatorScrewSlot'); };
  for (const [x, y] of [[0.018, 0.030], [0.982, 0.030], [0.018, 0.970], [0.982, 0.970]]) screw(X(x), Y(y));
  // GFCI duplex under its rain hood
  add(join([box(0.074, 0.062, 0.010, 0.004).translate(X(0.745), Y(0.385), ZP + 0.005), box(0.078, 0.012, 0.022, 0.004).translate(X(0.745), Y(0.215), ZP + 0.010), box(0.066, 0.014, 0.014, 0.004).translate(X(0.745), Y(0.555), ZP + 0.007)]), shell, 'generatorOutletCover');
  { const face = [], slots = []; for (const s of [-1, 1]) { const x = X(0.745) + s * 0.0165, y = Y(0.385), z = ZP + 0.0100; face.push(box(0.0295, 0.040, 0.003, 0.004).translate(x, y, z)); slots.push(box(0.0016, 0.0085, 0.0006, 0.0002).translate(x - 0.0060, y + 0.005, z + 0.0016), box(0.0016, 0.0068, 0.0006, 0.0002).translate(x + 0.0060, y + 0.005, z + 0.0016), new THREE.CylinderGeometry(0.0024, 0.0024, 0.0006, 16).rotateX(Math.PI / 2).translate(x, y - 0.0075, z + 0.0016)); } add(join(face), black, 'generatorOutlet'); add(join(slots), pit, 'generatorOutletSlots'); }
  // CO sensor window with its reset button, the three lamps' housing, eco rocker, ground post, breaker dome, parallel jacks
  add(box(0.036, 0.029, 0.003, 0.002).translate(X(0.215), Y(0.445), ZP + 0.0008), pit, 'generatorCoWindow'); add(join([box(0.008, 0.0065, 0.004, 0.0015).translate(X(0.185), Y(0.425), ZP + 0.003), new THREE.CylinderGeometry(0.0022, 0.0022, 0.003, 14).rotateX(Math.PI / 2).translate(X(0.245), Y(0.40), ZP + 0.002), new THREE.CylinderGeometry(0.0022, 0.0022, 0.003, 14).rotateX(Math.PI / 2).translate(X(0.245), Y(0.49), ZP + 0.002)]), grey, 'generatorCoReset');
  add(box(0.020, 0.043, 0.004, 0.0018).translate(X(0.105), Y(0.755), ZP + 0.0015), black, 'generatorLampBox');
  const lampMat = (c) => new THREE.MeshStandardMaterial({ name: 'hondaLamp', color: 0x2a2a2a, emissive: c, emissiveIntensity: 0, roughness: 0.25 }), lamps = { oil: lampMat(0xff2a18), overload: lampMat(0xff2a18), output: lampMat(0x35ff5a) };
  [['oil', 0.650], ['overload', 0.755], ['output', 0.860]].forEach(([k, y]) => add(box(0.0075, 0.0055, 0.003, 0.0012).translate(X(0.105), Y(y), ZP + 0.0034), lamps[k], 'generatorLamp_' + k));
  add(box(0.0215, 0.0155, 0.004, 0.0015).translate(X(0.4975), Y(0.810), ZP + 0.0015), black, 'generatorEcoFrame');
  const eco = new THREE.Group(); eco.position.set(X(0.4975), Y(0.810), ZP + 0.0036); jig.add(eco); { const r = new THREE.Mesh(box(0.0165, 0.0115, 0.006, 0.0018), shell); r.name = 'generatorEcoRocker'; eco.add(r); }
  add(join([box(0.017, 0.017, 0.0014, 0.0005).translate(X(0.345), Y(0.925), ZP + 0.0006), new THREE.CylinderGeometry(0.0052, 0.0052, 0.0050, 6).rotateX(Math.PI / 2).translate(X(0.345), Y(0.925), ZP + 0.0035), new THREE.CylinderGeometry(0.0022, 0.0022, 0.0100, 16).rotateX(Math.PI / 2).translate(X(0.345), Y(0.925), ZP + 0.0055)]), steel, 'generatorGroundPost');
  add(new THREE.CylinderGeometry(0.0078, 0.0088, 0.007, 28).rotateX(Math.PI / 2).translate(X(0.680), Y(0.775), ZP + 0.003), steel, 'generatorBreakerNut'); add(new THREE.SphereGeometry(0.0074, 24, 14).scale(1, 1, 1.15).translate(X(0.680), Y(0.775), ZP + 0.0095), new THREE.MeshPhysicalMaterial({ name: 'hondaClear', color: 0xdfe6ea, roughness: 0.08, transparent: true, opacity: 0.45, clearcoat: 1, depthWrite: false }), 'generatorBreakerDome'); add(new THREE.CylinderGeometry(0.0034, 0.0034, 0.007, 16).rotateX(Math.PI / 2).translate(X(0.680), Y(0.775), ZP + 0.008), new THREE.MeshStandardMaterial({ name: 'hondaBreaker', color: 0xb23a2c, roughness: 0.4 }), 'generatorBreakerPin');
  for (const f of [0.805, 0.905]) { add(new THREE.TorusGeometry(0.0062, 0.0017, 10, 28).translate(X(f), Y(0.775), ZP + 0.0016), black, 'generatorJackRim'); add(new THREE.CircleGeometry(0.0055, 24).translate(X(f), Y(0.775), ZP + 0.0008), pit, 'generatorJack'); add(new THREE.CylinderGeometry(0.0020, 0.0020, 0.004, 14).rotateX(Math.PI / 2).translate(X(f), Y(0.775), ZP + 0.0020), steel, 'generatorJackPin'); }
  // two rows of cooling slots under the panel, three groups with solid bars between
  { const s = []; for (const [cx, n] of [[-0.066, 5], [0.0, 5], [0.066, 5]]) for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const b = box(0.0088, 0.0062, 0.003, 0.0012); b.translate(cx + (i - (n - 1) / 2) * 0.0112 + (r ? 0.0014 : 0), 0.0565 - r * 0.0092, FZ - 0.0006); s.push(b); } add(join(s), pit, 'generatorSlots'); }

  // ---------------------------------------------------------------- left side (seen facing the controls): choke, logo, louvres, recoil starter, engine switch
  const side = (s) => {
    const x = s * (HW + 0.0004), ry = s * Math.PI / 2, up = (y) => -s * 0.008 * Math.max(0, (y - 0.09) / 0.25);           // the shell leans in 8 mm toward the top
    const put = (geo, m, y, z, name, out = 0) => add(geo.rotateY(ry).translate(x + up(y) + s * out, y, z), m, name);
    label(0.108, 0.026, (c, W, H) => honda(c, 2, 2, W - 4, H - 4, '#f4f4f2'), x + up(0.235) + s * 0.0012, 0.235, -0.070, { ry, px: 3000, name: 'generatorLogo' });
    const lv = []; for (let i = 0; i < 7; i++) lv.push(box(0.034, 0.0065, 0.0016, 0.0007).translate(0, (3 - i) * 0.0145, -0.0006 * (7 - i) - 0.0001));      // each on the shell, which leans in here
    put(join(lv), pit, 0.158, -0.178, 'generatorLouvres');
    put(join([box(0.246, 0.0014, 0.0008, 0.0003), box(0.0014, 0.234, 0.0008, 0.0003).translate(-s * 0.1235 * (s > 0 ? 1 : 1), -0.092, 0)]), pit, 0.296, -0.062, 'generatorSeams');
    return put;
  };
  const L = side(-1); side(1);
  const at = (z) => z;                                                         // z along the machine; the starter stands just behind the front cover
  L(box(0.052, 0.082, 0.0030, 0.007), black, 0.196, at(0.072), 'generatorRecoilWell'); L(box(0.044, 0.074, 0.0010, 0.006), pit, 0.196, at(0.072), 'generatorRecoilPit', 0.0016);
  const recoil = L(box(0.0155, 0.060, 0.0170, 0.0068), grey, 0.196, at(0.062), 'generatorRecoil', 0.0085);
  { const r = []; for (let i = 0; i < 11; i++) r.push(box(0.0110, 0.0016, 0.0010, 0.0004).translate(0, (i - 5) * 0.0044, 0)); L(join(r), black, 0.196, at(0.062), 'generatorRecoilRibs', 0.0172); }
  label(0.062, 0.062, (c, W, H) => { c.fillStyle = '#0d0d0e'; c.beginPath(); c.moveTo(W * 0.34, 0); c.lineTo(W * 0.96, 0); c.quadraticCurveTo(W, 0, W, H * 0.05); c.lineTo(W, H * 0.76); c.lineTo(W * 0.50, H * 0.76); c.arc(W * 0.30, H * 0.48, W * 0.33, 0.9, -1.25, true); c.closePath(); c.fill(); text(c, 'I  ON', W * 0.46, H * 0.14, H * 0.125, { weight: 800 }); text(c, 'ENGINE', W * 0.66, H * 0.36, H * 0.095, { weight: 800, max: W * 0.32 }); text(c, 'SWITCH', W * 0.66, H * 0.47, H * 0.095, { weight: 800, max: W * 0.32 }); text(c, 'FUEL', W * 0.80, H * 0.62, H * 0.07); text(c, 'OFF', W * 0.80, H * 0.70, H * 0.07); c.strokeStyle = '#f4f4f2'; c.lineWidth = 3; c.beginPath(); c.roundRect(W * 0.46, H * 0.80, W * 0.52, H * 0.17, 8); c.fillStyle = '#c8101a'; c.fill(); c.stroke(); text(c, 'O OFF', W * 0.72, H * 0.935, H * 0.13, { weight: 800, align: 'center' }); }, -HW - 0.0014, 0.114, 0.082, { ry: -Math.PI / 2, px: 4200, name: 'generatorSwitchPlate' });
  const sw = new THREE.Group(); sw.position.set(-HW - 0.0012, 0.118, 0.066); sw.rotation.y = -Math.PI / 2; jig.add(sw);
  const knob = new THREE.Mesh(join([new THREE.CylinderGeometry(0.0195, 0.0215, 0.009, 40).rotateX(Math.PI / 2).translate(0, 0, 0.0045), box(0.0125, 0.0385, 0.012, 0.0045).translate(0, 0, 0.0125)]), grey); knob.name = 'generatorSwitch'; knob.castShadow = true; sw.add(knob); { const m = new THREE.Mesh(box(0.0022, 0.0100, 0.0008, 0.0003).translate(0, 0.0125, 0.0187), new THREE.MeshStandardMaterial({ name: 'hondaMark', color: 0xf2f2f0, roughness: 0.6 })); sw.add(m); }
  L(box(0.048, 0.0165, 0.0020, 0.0060), pit, 0.300, at(-0.112), 'generatorChokeSlot'); L(box(0.018, 0.0085, 0.0100, 0.0022), black, 0.300, at(-0.108), 'generatorChoke', 0.0050); L(new THREE.CylinderGeometry(0.0085, 0.0085, 0.002, 26).rotateX(Math.PI / 2), black, 0.302, at(-0.060), 'generatorCoverScrew', 0.0006);
  const ck = label(0.030, 0.0075, (c, W, H) => { c.fillStyle = '#0d0d0e'; c.fillRect(0, 0, W, H); text(c, 'CHOKE  |⁄|', W * 0.06, H * 0.76, H * 0.68, { weight: 800, max: W * 0.88 }); }, -HW + 0.0269, 0.3175, -0.112, { ry: -Math.PI / 2, px: 5000, name: 'generatorChokeLabel' }); ck.rotation.order = 'YXZ'; ck.rotation.x = -0.604;      // on the shell's rounded shoulder
  // exhaust end (not in the photo): slotted cover and the tail pipe
  { const s = []; for (let i = 0; i < 8; i++) s.push(box(0.120, 0.0060, 0.002, 0.0008).translate(0, 0.120 + i * 0.0140, -0.2500)); add(join(s), pit, 'generatorRearSlots'); add(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 26, 1, true).rotateX(Math.PI / 2).translate(0.062, 0.095, -0.254), steel, 'generatorExhaust'); }
  return { g, jig, body, panel, knob: sw, recoil, eco, lamps, outlet: V(X(0.745) - 0.0165, Y(0.385), ZP + 0.012) };
}
