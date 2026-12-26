// The plumbing bay's water pump and the sensor board above it (plumbing-bay.js, where the photos are named). x toward the rear, y up from the middle of the door, z out of the opening.
import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { markDynamic } from './merge.js';
import { Kit, M, stand, turned, rod, slab, skin, screw, grommet, wire, ribbedHose } from './plumbing-parts.js';
import { FLOOR, BACK, X, NX, Y, Z, print, put } from './bay-room.js';

// ---------------------------------------------------------------------------
// SHURflo 4008 on its wood block: motor with label, cast bracket, pump head with ports front and back, rubber feet.
export function pump(B) {
  const P = new THREE.Group(), k = new Kit(), f = new Kit(), my = -0.150, mz = -0.350, R = 0.0335, top = -0.2135; B.add(P);
  f.add(M.wood, slab(0.152, top - FLOOR, 0.145, 0.0015, 0.0012), [0.125, FLOOR, -0.3555]); screw(f, [0.0575, top, -0.299], Y, 0.0034); screw(f, [0.1575, top, -0.2985], Y, 0.0034);
  const feet = [[0.079, -0.307], [0.152, -0.308], [0.079, -0.393], [0.152, -0.392]];
  for (const [x, z] of feet) f.add(M.rubber, turned([[0.0128, 0], [0.0128, 0.0005], [0.0118, 0.004], [0.0118, 0.0185], [0.0128, 0.0195], [0.0128, 0.0195], [0.0128, 0.0215], [0.0120, 0.0222], [0.0120, 0.0222], [0, 0.0222]], 26), [x, top, z]);
  f.build(B, 'pumpBase');
  for (const [x, z] of feet) { screw(k, [x, top + 0.0222, z], Y, 0.0036); const s = z > mz ? 1 : -1, a = [x, top + 0.0235, z], leg = new THREE.Shape(); leg.moveTo(0, 0.0015); leg.lineTo(-0.012, 0.0015); leg.lineTo(-0.028, 0.024); leg.lineTo(-0.024, 0.027); leg.lineTo(-0.0095, 0.0045); leg.lineTo(0, 0.0045); leg.closePath();
    const g = new THREE.ExtrudeGeometry(leg, { depth: 0.018, bevelEnabled: false }); g.translate(0, -0.0015, -0.009); g.rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2); k.add(M.absDull, g, a); }   // straps from the feet up to the motor
  k.add(M.motor, turned([[R - 0.002, 0], [R, 0.001], [R, 0.001], [R, 0.079], [R, 0.079], [R + 0.0012, 0.0795], [R + 0.0012, 0.0825]], 44), stand([0.064, my, mz], X));
  k.add(M.absDull, turned([[0, -0.019], [0.006, -0.019], [0.011, -0.0165], [0.0135, -0.011], [0.0135, -0.011], [0.0135, -0.005], [0.0135, -0.005], [R - 0.004, -0.004], [R - 0.0012, 0.0005]], 40), stand([0.064, my, mz], X));   // end bell with its bearing cap
  for (const [y, z] of [[0.0145, 0.018], [-0.014, 0.019]]) { k.add(M.zinc, slab(0.007, 0.006, 0.0085, 0.001, 0.0005), [0.0605, my + y - 0.003, mz + z]); }
  { // cast bracket: from the motor's round end to the square flange (2701)
    const n = 48, at = (h, hz, r, i) => { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = r || Math.min(h / Math.max(Math.abs(s), 1e-3), hz / Math.max(Math.abs(c), 1e-3), Math.hypot(h, hz) * 0.93); return [my + s * q, mz + c * q]; };
    const pos = [], nor = [], strip = (A, x0, B2, x1, N) => { for (let i = 0; i < n; i++) { const p = [A(i), A(i + 1), B2(i), B2(i + 1)], N4 = N ? [N, N, N, N] : [i, i + 1, i, i + 1].map((k) => { const a = k / n * Math.PI * 2; return [0, Math.sin(a), Math.cos(a)]; }); for (const [q, x] of [[0, x0], [2, x1], [1, x0], [1, x0], [2, x1], [3, x1]]) { pos.push(x, ...p[q]); nor.push(...N4[q]); } } };
    const C1 = (i) => at(0, 0, R + 0.0012, i), C2 = (i) => at(0, 0, R + 0.0030, i), Q1 = (i) => at(0.052, 0.050, 0, i); strip(C1, 0.1445, C2, 0.1475); strip(C2, 0.1475, C2, 0.1660); strip(C2, 0.1660, Q1, 0.1660, [-1, 0, 0]); strip(Q1, 0.1660, Q1, 0.1775);      // collar round the motor, the flat square flange, its edge
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); k.add(M.alu, g);
    for (const a of [0.72, 2.42, 3.86, 5.56]) k.add(M.zinc, rod(0.0042, 0.010, 6), stand([0.1575, my + Math.sin(a) * 0.052, mz + Math.cos(a) * 0.050], X)); }
  const side = new THREE.Matrix4().makeRotationZ(-Math.PI / 2), block = (h, w, d, r, x, y, z) => k.add(M.absDull, slab(h, w, d, r, 0.0015), new THREE.Matrix4().makeTranslation(x, y, z).multiply(side));
  block(0.088, 0.010, 0.084, 0.012, 0.1775, my, mz); block(0.082, 0.034, 0.078, 0.014, 0.1870, my + 0.002, mz); block(0.060, 0.013, 0.058, 0.010, 0.2205, my + 0.002, mz);                            // valve plate, upper housing, cover
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) { k.add(M.zinc, turned([[0.0050, 0], [0.0050, 0.0035], [0.0044, 0.0042], [0, 0.0042]], 14), stand([0.2205, my + sy * 0.034, mz + sz * 0.032], X)); }
  for (const s of [1, -1]) { k.add(M.absDull, rod(0.0125, 0.012, 22), stand([0.215, -0.1295, mz + s * 0.035], [0, 0, s])); k.add(M.absDull, rod(0.0085, 0.020, 18), stand([0.215, -0.1295, mz + s * 0.040], [0, 0, s])); }          // ports
  block(0.030, 0.012, 0.024, 0.003, 0.2325, my - 0.022, mz + 0.006); for (const z of [-0.006, 0.006]) k.add(M.brass, slab(0.0045, 0.001, 0.0075, 0.0006, 0.0002), new THREE.Matrix4().makeTranslation(0.2465, my - 0.022, mz + 0.006 + z));   // pressure switch
  const label = print(0.064, 0.076, (g, W, H) => { // drawn upright: the lines run round the motor, stacked from its end cap to the bracket
    g.fillStyle = '#d3d6da'; g.fillRect(0, 0, W, H); g.fillStyle = '#16171a'; const T = (t, x, y, s, b = '') => { g.font = `${b} ${s * H}px "Arial Narrow", Arial, sans-serif`; g.fillText(t, x * W, y * H); };
    g.save(); g.translate(W * 0.52, H * 0.115); g.rotate(Math.PI / 4); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { if ((i + j) % 2 === 0 || i === 1) g.fillRect((i - 1.5) * W * 0.030, (j - 1.5) * W * 0.030, W * 0.024, W * 0.024); } g.restore(); T('PENTAIR', 0.62, 0.150, 0.095, 'bold'); T('SHURFLO', 0.52, 0.300, 0.072);
    g.lineWidth = W * 0.020; g.strokeStyle = '#16171a'; g.beginPath(); g.arc(W * 0.155, H * 0.150, W * 0.098, Math.PI * 0.18, Math.PI * 1.82); g.stroke(); g.textAlign = 'center'; T('SA', 0.165, 0.182, 0.088, 'bold'); g.textAlign = 'left';
    T('SER#', 0.03, 0.300, 0.050); [['Model Number: 4008-101', 0.060, 'bold'], ['Voltage: 12 VDC AMPS:7.5', 0.056, 'bold'], ['Switch off Pressure:55 PSI 3.7 BAR', 0.052, 'bold'], ['Flow: 3 GPM 11.3 LPM', 0.056, 'bold'], ['Motor: 11-302-00 CSA ENCL', 0.056, 'bold'], ['Required: Slow Blow Fuse Rated 10A', 0.049, 'bold'], ['AUTOMATIC/AUTOMATIQUE', 0.040], ['DO NOT PUMP FLAMMABLE LIQUIDS', 0.034], ['NO BOMBEE LIQUIDOS INFLAMMABLES', 0.034], ['NE POMPER PAS DES LIQUIDES INFLAMMABLES', 0.034], ['(800) 854-3218  WWW.SHURFLO.COM', 0.050], ['MFG DATE:   Made in Mexico', 0.046]]
      .reduce((y, [t, s, b]) => { y += s * 1.06 + 0.004; g.font = `${b || ''} ${s * H}px "Arial Narrow", Arial, sans-serif`; g.fillText(t, W * 0.03, y * H, W * 0.95); return y; }, 0.315);
    const r = rng(3); for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(40,42,46,${0.2 + r() * 0.4})`; const s = 0.6 + r() * 2.2; g.fillRect(r() * W, r() * H, s, s); }
  }, { px: 9000, rough: 0.36 });
  const parts = k.build(P, 'pumpMotor'); parts.push(put(P, skin(R + 0.0004, 0.16, 0.16 + 0.076 / R * 0.95, 0.064, { up: true, n: 26 }), label, new THREE.Matrix4().makeTranslation(0.0745, my, mz), 'pumpLabel'));
  // wires: the red one loops out of the end cap, back under the motor and on to the pressure switch; black goes to the loom behind the drain (3063, 2701)
  const w = new Kit();
  wire(w, M.wRed, [[0.058, my + 0.013, mz + 0.022], [0.045, my + 0.016, mz + 0.030], [0.026, my + 0.010, mz + 0.034], [0.018, my - 0.008, mz + 0.032], [0.028, my - 0.026, mz + 0.028], [0.050, my - 0.034, mz + 0.022], [0.085, my - 0.0385, mz + 0.008], [0.120, my - 0.0415, mz + 0.014], [0.150, my - 0.050, mz + 0.030], [0.172, my - 0.0555, mz + 0.036], [0.200, my - 0.054, mz + 0.036], [0.236, my - 0.042, mz + 0.026], [0.2475, my - 0.022, mz + 0.012]], 0.0018, 70);
  wire(w, M.wBlack, [[0.058, my - 0.014, mz + 0.022], [0.046, my - 0.022, mz + 0.030], [0.036, my - 0.045, mz + 0.026], [0.036, -0.222, mz + 0.012], [0.020, -0.229, mz - 0.010], [0.000, -0.226, mz - 0.022]], 0.0015, 40);
  wire(w, M.wBlue, [[0.2475, my - 0.022, mz], [0.246, my - 0.040, mz + 0.004], [0.232, -0.205, mz + 0.026], [0.2065, -0.226, mz + 0.040]], 0.0019, 24); w.add(M.wBlue, rod(0.0032, 0.017, 12), stand([0.209, -0.2245, mz + 0.0385], [-1, -0.28, 0.25]));   // blue crimp connector
  wire(w, M.wBlack, [[0.195, -0.229, mz + 0.042], [0.150, FLOOR + 0.002, mz + 0.074], [0.060, FLOOR + 0.002, mz + 0.072], [0.020, FLOOR + 0.003, mz + 0.020], [0.000, -0.228, mz - 0.016]], 0.0015, 40);
  // ribbed loom from the back wall down behind the drain
  w.add(M.rubber, ribbedHose([[-0.100, -0.060, BACK - 0.004], [-0.094, -0.062, -0.500], [-0.072, -0.085, -0.420], [-0.052, -0.130, -0.372], [-0.030, -0.205, -0.366], [0.004, -0.2245, -0.371]], 0.0105, 0.0058, 0.0024, 10)); grommet(w, [-0.100, -0.060, BACK], Z, 0.0105);
  w.build(B, 'pumpWires');
  return { P, parts };
}

// ---------------------------------------------------------------------------
// The owner's sensor node AB01-7 (2701 at full resolution): half-size solder breadboard with power rails, LILYGO ESP32 board
// on header strips, purple sensor breakout, stub antenna on an SMA lead, label strip.
export function sensorNode(B) {
  const N = new THREE.Group(), k = new Kit(), W = 0.0508, L = 0.0813, t = 0.0016, y0 = 0.0052; N.position.set(0.064, FLOOR, -0.2185); N.rotation.y = -0.02; B.add(N);   // near edge toward the door
  k.add(M.absDull, slab(W, t, L, 0.0035, 0.0002), [0, y0, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(M.zinc, rod(0.0016, y0, 10), [x * 0.0215, 0, z * 0.0365]);   // solder ends and stand-offs under it
  const top = print(W, L, (g, w, h) => { const p = 2.54e-3 / W * w, q = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x - a / 2, y - b / 2, a, b); };
    g.fillStyle = '#0d0f10'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 30; r++) { const y = h * 0.045 + r * p; for (const s of [-1, 1]) { const x = (d) => w / 2 + s * d * p; q('#6b5a44', x(9.0), y, p * 0.62, p * 0.62); q('#0d0f10', x(9.0), y, p * 0.24, p * 0.24); q('#b9bab6', x(8.1), y, p * 0.78, p * 0.50); q('#9a9b98', x(6.55), y, p * 0.70, p * 0.46); for (let c = 1; c < 6; c++) { q('#4a3a22', x(c + 0.5), y, p * 0.58, p * 0.58); q('#0a0b0b', x(c + 0.5), y, p * 0.24, p * 0.24); } } }
    g.strokeStyle = '#d5d6d2'; g.lineWidth = p * 0.16; for (const y of [h * 0.982, h * 0.018]) { g.beginPath(); g.moveTo(w * 0.09, y - (y > h / 2 ? p * 0.6 : -p * 0.6)); g.lineTo(w * 0.12, y); g.lineTo(w * 0.88, y); g.lineTo(w * 0.91, y - (y > h / 2 ? p * 0.6 : -p * 0.6)); g.stroke(); }
    for (const x of [w * 0.045, w * 0.10, w * 0.90, w * 0.955]) { g.fillStyle = '#e2e2de'; g.beginPath(); g.arc(x, h * 0.955, p * 0.42, 0, 7); g.fill(); g.fillStyle = '#17181a'; g.fillRect(x - p * 0.2, h * 0.955 - p * 0.05, p * 0.4, p * 0.1); }
  }, { px: 16000, rough: 0.4 });
  const flat = (w, h, m, x, y, z, name) => put(N, new THREE.PlaneGeometry(w, h), m, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(x, y, z), name);
  const pcb = flat(W, L, top, 0, y0 + t + 0.0002, 0, 'ab01Board'), yb = y0 + t;
  // LILYGO board: two header strips, dark board, screened radio module with the maker's name, USB-C at the near end, two white buttons, RGB lamp
  const lx = -0.0010, lz = 0.0180, lw = 0.0232, ll = 0.0365, ly = yb + 0.0085;
  for (const s of [-1, 1]) k.add(M.abs, slab(0.0025, 0.0085, ll, 0.0003, 0.0003), [lx + s * 0.0108, yb, lz]); k.add(M.absDull, slab(lw + 0.0016, 0.0012, ll, 0.0012, 0.0002), [lx, ly, lz]);
  const t3 = flat(lw + 0.001, ll - 0.0006, print(lw + 0.001, ll - 0.0006, (g, w, h) => { const r = rng(12); g.fillStyle = '#101214'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 13; i++) for (const x of [0.035, 0.965]) { g.fillStyle = '#c3c2ba'; g.beginPath(); g.arc(w * x, h * (0.05 + i * 0.0715), w * 0.020, 0, 7); g.fill(); }
    g.fillStyle = '#ddd'; for (let i = 0; i < 46; i++) { g.fillStyle = ['#a9a9a4', '#6d6a60', '#d6d6d0', '#3a3c40'][i & 3]; g.fillRect(w * (0.14 + r() * 0.72), h * (0.56 + r() * 0.24), w * (0.02 + r() * 0.05), h * 0.016); } g.fillStyle = '#e6e6e0'; g.fillRect(w * 0.18, h * 0.013, w * 0.15, h * 0.028); g.fillRect(w * 0.42, h * 0.013, w * 0.2, h * 0.022); }, { px: 24000, rough: 0.45 }), lx, ly + 0.0014, lz, 'lilygoBoard');
  k.add(M.abs, slab(0.0172, 0.0026, 0.0145, 0.0006, 0.0003), [lx, ly + 0.0012, lz - 0.0088]); k.add(M.alu, slab(0.0172, 0.0028, 0.0010, 0.0002, 0.0001), [lx, ly + 0.0012, lz - 0.0011]);
  flat(0.0162, 0.0135, print(0.0162, 0.0135, (g, w, h) => { g.fillStyle = '#141617'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8b0a0'; g.save(); g.translate(w * 0.36, h * 0.93); g.rotate(-Math.PI / 2); g.font = `bold ${w * 0.24}px Arial`; g.fillText('LilyGO', 0, 0, h * 0.86); g.font = `${w * 0.1}px Arial`; g.fillText('ESP32-S3', h * 0.36, w * 0.19); g.fillText('2.4GHz WiFi BT', 0, w * 0.42); g.restore(); g.fillStyle = '#d8b660'; g.fillRect(w * 0.83, h * 0.16, w * 0.11, h * 0.10); }, { px: 26000, rough: 0.35 }), lx, ly + 0.0040, lz - 0.0088, 'lilygoShield');
  k.add(M.zinc, slab(0.0090, 0.0033, 0.0074, 0.0012, 0.0005), [lx, ly + 0.0012, lz + ll / 2 - 0.0032]); k.add(M.abs, slab(0.0068, 0.0017, 0.0006, 0.0003, 0.0001), [lx, ly + 0.0020, lz + ll / 2 + 0.0005]);
  for (const s of [-1, 1]) k.add(M.white, slab(0.0028, 0.0026, 0.0056, 0.0006, 0.0003), [lx + s * 0.0104, ly + 0.0012, lz + 0.0135]);
  k.add(M.white, slab(0.0050, 0.0018, 0.0050, 0.0005, 0.0003), [lx, ly + 0.0012, lz + 0.0068]);
  // purple breakout (12 mm) standing on its pins, with its chip and hole pair
  k.add(M.white, slab(0.0126, 0.0009, 0.0126, 0.0003, 0.0001), [0.0150, yb + 0.0062, -0.0135]);
  const sen = flat(0.0124, 0.0124, print(0.0124, 0.0124, (g, w, h) => { g.fillStyle = '#4a2a78'; g.fillRect(0, 0, w, h); g.fillStyle = '#d6d2dc'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w * 0.13, h * (0.10 + i * 0.16), w * 0.035, 0, 7); g.fill(); } for (let i = 0; i < 4; i++) g.fillRect(w * 0.31, h * (0.30 + i * 0.12), w * 0.16, h * 0.05); g.fillRect(w * 0.56, h * 0.50, w * 0.20, h * 0.13); g.fillStyle = '#141018'; for (const y of [0.16, 0.82]) { g.beginPath(); g.arc(w * 0.80, h * y, w * 0.085, 0, 7); g.fill(); } }, { px: 26000 }), 0.0150, yb + 0.0073, -0.0135, 'sensorBreakout');
  for (let i = 0; i < 6; i++) k.add(M.zinc, new THREE.BoxGeometry(0.0006, 0.0062, 0.0006), [0.0104, yb + 0.0031, -0.0185 + i * 0.002]);
  // label strip, antenna (black stub, yellow washer, gold plug) lying across the far end with its thin lead
  k.add(M.white, slab(0.0310, 0.0007, 0.0078, 0.0004, 0.0002), [-0.0055, yb + 0.0060, -0.0248]); k.add(M.absDull, slab(0.029, 0.0060, 0.0050, 0.0004), [-0.0055, yb, -0.0248]);
  const tag = flat(0.0306, 0.0075, print(0.0306, 0.0075, (g, w, h) => { g.fillStyle = '#eeeeea'; g.fillRect(0, 0, w, h); g.fillStyle = '#26282b'; g.textAlign = 'center'; g.font = `${h * 0.74}px Arial, sans-serif`; g.fillText('AB01-7', w / 2, h * 0.78, w * 0.86); }, { px: 24000 }), -0.0055, yb + 0.0069, -0.0248, 'ab01Label');
  const ay = yb + 0.0042, az = -0.0365; k.add(M.absDull, rod(0.0026, 0.0325, 14), stand([0.0005, ay, az], NX)); k.add(M.wYellow, rod(0.0046, 0.0022, 20), stand([0.0004, ay, az], X)); k.add(M.brass, rod(0.0036, 0.0042, 6), stand([0.0026, ay, az], X)); k.add(M.brass, turned([[0.0030, 0], [0.0032, 0.001], [0.0026, 0.002], [0.0032, 0.003], [0.0026, 0.004], [0.0031, 0.005], [0.0018, 0.0066], [0.0018, 0.0084], [0, 0.0084]], 14), stand([0.0068, ay, az], X));
  wire(k, M.wBlack, [[0.0150, ay, az], [0.0250, ay, az - 0.0006], [0.0330, ay - 0.002, az + 0.0060], [0.0290, ay - 0.001, az + 0.0125], [0.0170, yb + 0.0085, az + 0.0160], [0.0075, ly + 0.0060, lz - 0.0220], [0.0055, ly + 0.0042, lz - 0.0135]], 0.0007, 40);
  wire(k, M.wYellow, [[0.0158, yb + 0.0050, -0.0070], [0.0160, yb + 0.0056, 0.0000], [0.0164, yb + 0.0044, 0.0080], [0.0166, yb, 0.0110]], 0.0010, 18); wire(k, M.wBlue, [[0.0135, yb + 0.0050, -0.0070], [0.0136, yb + 0.0050, 0.0010], [0.0142, yb + 0.0030, 0.0090], [0.0143, yb, 0.0105]], 0.0010, 18);
  wire(k, M.wRed, [[0.0165, yb, 0.0255], [0.0185, yb + 0.0032, 0.0252], [0.0225, yb + 0.0030, 0.0250], [0.0243, yb, 0.0250]], 0.0009, 14); wire(k, M.wBlack, [[0.0165, yb, 0.0215], [0.0195, yb + 0.0040, 0.0205], [0.0225, yb, 0.0220]], 0.0009, 14); wire(k, M.wRed, [[0.0236, yb, -0.0130], [0.0222, yb + 0.0050, -0.0130], [0.0205, yb + 0.0064, -0.0130]], 0.0008, 10);
  // it runs on a battery of its own (user): the red and black lead only curl round the near edge and back under the board, where the battery lies. No wire leaves it
  for (const [m, d] of [[M.wRed, 0], [M.wBlack, 0.0036]]) wire(k, m, [[-0.0040 + d, y0 - 0.0006, 0.0330], [-0.0012 + d, 0.0030, 0.0415], [0.0046 + d, 0.0018, 0.0448 + d * 0.6], [0.0086 + d * 0.5, 0.0016, 0.0405], [0.0070 + d * 0.5, 0.0020, 0.0320]], 0.0009, 26);
  const parts = k.build(N, 'ab01Parts');
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xd8dcea, emissive: 0x2a62ff, emissiveIntensity: 0, roughness: 0.35 }); markDynamic(ledMat);
  const led = put(N, slab(0.0036, 0.0005, 0.0036, 0.0016, 0.0001), ledMat, new THREE.Matrix4().makeTranslation(lx, ly + 0.0030, lz + 0.0068), 'ab01Led');
  return { targets: [pcb, t3, sen, tag, led, ...parts], ledMat };
}
