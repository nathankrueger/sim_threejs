// The dash's two ends, seen with a front door open (7874 passenger side; 5490, 5491 driver's side): beside the flank of the knee
// panel (dash-low.js) sits a separate tan piece from the pad down to the panel's foot, with straight edges, a soft rim, a shallow
// recessed field and in it the slanted grille of the side window's demister. Its far edge turns toward the door; black rubber runs
// from there to the seal of the opening. Above it the soft black pad rolls over the end of the dash and runs on into the pillar trim.
import * as THREE from 'three';
import { mat } from '../core/materials.js';
import { fillet } from './sculpt.js';
import { nearEdge, nearZ, FOOT, RUNGS } from './dash-low.js';
import { outerY, padEdge } from './dash-top.js';
import { DM, ss, lerp, grainUV, label, printOn, skin } from './dash-kit.js';
import { indoors } from './mats.js';

const lin = (P) => (y) => { let i = 1; while (i < P.length - 1 && P[i][0] > y) i++; const [a, b] = [P[i - 1], P[i]]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (a[0] - y) / (a[0] - b[0])))); };
const TA = 3.5465, TB = 3.6300, topY = (x) => lerp(1.4725, 1.4890, Math.min(1, Math.max(0, (x - TA) / (TB - TA))));       // the line where the pad begins
const farX = lin([[1.489, 3.6300], [1.455, 3.6450], [1.410, 3.6540], [1.300, 3.6600], [1.200, 3.6620], [1.000, 3.6640]]), farZ = lin([[1.489, 0.7860], [1.410, 0.7905], [1.300, 0.7940], [1.200, 0.7965], [1.000, 0.8010]]);
const sealX = lin([[1.546, 3.6290], [1.532, 3.6370], [1.515, 3.6437], [1.505, 3.6465], [1.495, 3.6490], [1.488, 3.6500], [1.480, 3.6510], [1.470, 3.6520], [1.460, 3.6530], [1.450, 3.6540], [1.430, 3.6545]]), sealZ = lin([[1.546, 0.7985], [1.532, 0.8060], [1.515, 0.8145], [1.505, 0.8187], [1.495, 0.8230], [1.488, 0.8260], [1.480, 0.8290], [1.460, 0.8300], [1.440, 0.8290], [1.420, 0.8250], [1.400, 0.8240]]);      // the opening's seal (aperture.js)
const trimX = lin([[1.546, 3.6235], [1.532, 3.6273], [1.515, 3.6337], [1.505, 3.6382], [1.495, 3.6414], [1.488, 3.6425]]), trimK = lin([[1.546, 0.57], [1.532, 0.50], [1.515, 0.36], [1.505, 0.29], [1.488, 0.26]]);                 // the pillar's trim there: x at z 0.786, and how it falls back toward the door
const rimW = lin([[1.450, 0.0370], [1.340, 0.0290], [1.260, 0.0190], [1.100, 0.0170]]);                                   // how far the field stays off the near edge

export function buildDashEnds(g) {
  const tan = mat('dashTan'), pad = indoors(DM.pad()), add = (geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  for (const s of [-1, 1]) {
    const LOW = s < 0 ? FOOT.L : FOOT.R;
    // u: from the flank to the door, v: from the foot to the pad
    const at = (u, v, lift = 0) => {
      const yA = lerp(LOW, 1.4725, v), yB = lerp(LOW - (s < 0 ? 0.012 : 0), 1.4890, v), y0 = lerp(yA, yB, u), xA = nearEdge(yA) + 0.0003, xB = farX(yB), x = lerp(xA, xB, u), y = v > 0.999 ? topY(x) : y0, w = xB - xA, a = u * w, b = (1 - u) * w, t = (1 - v) * (1.480 - LOW), q = v * (1.480 - LOW);
      const zA = nearZ(yA), zB = farZ(yB), f = rimW(y), h1 = 0.0062 * (1 - ss(f - 0.008, f, a)), h3 = 0.0062 * (1 - ss(0.022, 0.030, t)), h4 = 0.0062 * (1 - ss(0.010, 0.040, q)), h2 = (zB - zA + 0.0040) * Math.max(0, 1 - b / Math.min(0.046, 0.72 * w)), e = 0.0010, m = Math.max(h1, h3, h4), h = 0.5 * (h2 + m + Math.sqrt((h2 - m) ** 2 + e * e)) - e * 0.5;
      const rim = Math.min(a, t + 0.0022, q + 0.002), roll = 0.0024 * (1 - Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, Math.max(0, rim) / 0.0024)) ** 2)));
      return [x, y, s * (zA - 0.0040 + h - roll + lift)]; };
    const seq = (P) => P.flatMap(([a, b, n], i) => Array.from({ length: n }, (_, k) => lerp(a, b, k / n)).concat(i === P.length - 1 ? [b] : []));
    const U = seq([[0, 0.022, 3], [0.022, 0.09, 1], [0.09, 0.32, 6], [0.32, 0.54, 2], [0.54, 0.70, 3], [0.70, 1, 3]]), V = RUNGS(LOW).reverse().map((y) => (y - LOW) / (1.4725 - LOW));
    // (the hem on the door's side is 46 mm wide, but never the whole piece: at the foot, where it is narrower, its near edge used to jump out with the hem and left a hole beside the flank)
    const piece = add(skin([U.map((u) => { const p = at(u, 0); return [p[0] + 0.0070, p[1] + 0.0020, p[2] - s * 0.0010]; }), ...V.map((v) => U.map((u) => at(u, v)))], () => [-0.2, 0, s]), tan, 'dashEndPiece').geometry;
    // dark behind the joint between it and the flank; it begins right under the flank's edge, for beside the vent's ring there is only a narrow strip of flank, and what stood out ahead of that was a black wedge (691); it ends under the piece's raised rim, before the recessed field
    add(skin(RUNGS(s < 0 ? 1.0645 : LOW).map((y) => { const x = nearEdge(y), z = nearZ(y); return [[x - 0.0011, y, s * (z - 0.0036)], [x + 0.0100, y, s * (z - 0.0036)]]; }), () => [0, 0, s]), DM.seam(), 'dashEndJoint').castShadow = false;
    // black rubber from its far edge out to the opening's seal; its lower end tapers off beside the kick panel. At its upper end it leans back, first at the tan piece, last at the seal, and goes into the pillar's trim, which comes down to the tan piece's far corner
    // (7874, 5490): it used to fall back from the seal there, and the trim's lower end looked out in front of it as a lump
    const strip = (y) => { const x = farX(y), z = lerp(farZ(y), 0.8190, ss(LOW + 0.004, LOW - 0.028, y)), X = sealX(y), Z = Math.max(sealZ(y), z + 0.004); return [[x + 0.003, z - 0.0020], [x - 0.0012, z - 0.0004], [lerp(x, X, 0.15) - 0.0036, lerp(z, Z, 0.10)], [lerp(x, X, 0.45) - 0.0040, lerp(z, Z, 0.34)], [lerp(x, X, 0.85) - 0.0016, lerp(z, Z, 0.70)], [X, Z]]; };
    const tan1 = 1.4885, foot = strip(tan1), pillar = (y, z) => trimX(y) + trimK(y) * (z - 0.786), into = (q, end) => foot.map(([a, b], j) => { const y = tan1 + lerp(0.0100, 0.0450, (b - foot[0][1]) / (foot[5][1] - foot[0][1])) * q, z = b - Math.max(0, strip(tan1)[5][1] - sealZ(y)) * j / 5, f = pillar(tan1, b) - a; return [pillar(y, z) - lerp(f, end, Math.min(1, q / 0.8)), y, s * z]; });
    add(skin([into(1.2, -0.0040), into(0.8, 0.0020), into(0.4, 0.0020), ...[tan1, 1.467, 1.449, 1.424, 1.380, 1.300, 1.200, 1.100, LOW + 0.006, LOW - 0.012, LOW - 0.030].map((y) => strip(y).map(([a, b]) => [a, y, s * b]))].reverse(), () => [-1, 0, s * 0.6]), DM.dull(), 'dashEndRubber');
    // the grille: a flush parallelogram with eight slanted openings on its near side and a plain slope beside them
    const uAt = (x, y) => (x - nearEdge(y)) / (farX(y) - nearEdge(y)), vAt = (y) => (y - LOW) / (1.478 - LOW), q = (x, y, l = 0.0006) => new THREE.Vector3(...at(uAt(x, y), vAt(y), l)), c = q(3.5790, 1.3340, 0.0010), up = q(3.560, 1.355).sub(q(3.560, 1.315)).normalize(), rt = q(3.602, 1.336).sub(q(3.540, 1.336)).multiplyScalar(s).normalize(), n = rt.clone().cross(up).normalize(); rt.crossVectors(up, n);
    const vent = printOn(piece, label('endvent' + s, 420, 250, (k, W, H) => { if (s < 0) { k.translate(W, 0); k.scale(-1, 1); }
      const P = fillet([[52, 8], [W - 8, 8], [W - 24, H - 8], [8, H - 8]], 9, 5), path = (d = 0) => { k.beginPath(); P.forEach(([x, y], i) => (i ? k.lineTo(x + d, y + d) : k.moveTo(x + d, y + d))); k.closePath(); };
      path(); k.fillStyle = '#a28b6f'; k.fill(); k.lineWidth = 4; k.strokeStyle = 'rgba(66,50,35,0.55)'; k.stroke(); path(3); k.lineWidth = 2; k.strokeStyle = 'rgba(214,190,160,0.4)'; k.stroke();
      const g2 = k.createLinearGradient(W * 0.72, 0, W * 0.92, 0); g2.addColorStop(0, 'rgba(60,46,32,0.35)'); g2.addColorStop(1, 'rgba(60,46,32,0)'); k.fillStyle = g2; k.beginPath(); k.moveTo(W * 0.80, 24); k.lineTo(W - 34, 24); k.lineTo(W - 46, H - 24); k.lineTo(W * 0.68, H - 24); k.fill();
      for (let i = 0; i < 8; i++) { const x = 68 + i * 32; k.fillStyle = '#0b0a09'; k.beginPath(); k.moveTo(x + 8, 28); k.lineTo(x + 27, 28); k.lineTo(x - 11, H - 28); k.lineTo(x - 30, H - 28); k.closePath(); k.fill(); k.strokeStyle = 'rgba(208,184,152,0.55)'; k.lineWidth = 2.5; k.beginPath(); k.moveTo(x + 28.5, 28); k.lineTo(x - 9.5, H - 28); k.stroke(); } }, false), { at: [c.x, c.y], w: 0.1010, h: 0.0590, rt: [rt.x, rt.y], up: [up.x, up.y], lift: 0.0002 }); vent.name = 'endVent'; vent.receiveShadow = true; g.add(vent);
    // the pad's end: level at the top, rolling over and down to the tan piece; ahead of that it dips under the pillar trim
    // Its first rows follow the rear edge of the vent's ring (dash.js SIDE and TOP): inside the ring up to there, right behind it out to full size, so that the two meet in one clean line (7874)
    const rear = (k) => { const c = lerp(-0.0040, -0.0090, k * k) + lerp(-0.0600, -0.1180, ss(0.10, 0.95, k)), b = 0.1395 + k * (0.026 + 0.0345); return 3.457 + b * Math.sin(0.12) - c * Math.cos(0.12); };
    const at2 = (i, r) => (i < 4 ? lerp(3.5000, r - 0.0015, [0, 0.4, 0.75, 0.95][i]) : i < 8 ? r + [-0.0015, 0.0003, 0.0022, 0.0070][i - 4] : i < 13 ? lerp(r + 0.0070, 3.6420, (i - 7) / 5) : [3.6550, 3.6660, 3.6760, 3.6950, 3.7200, 3.7600, 3.8050, 3.8500][i - 13]);
    const rows = Array.from({ length: 21 }, (_, i) => Array.from({ length: 13 }, (_, j) => {
      const t = j / 12 * Math.PI / 2, x = at2(i, rear(Math.cos(t))), y0 = outerY(x, s) - 0.0004, k = ss(3.660, 3.700, x), yE = x < TA ? lerp(1.4550, 1.4722, ss(3.500, TA, x)) : topY(x) - 0.0008, zE = x < TA ? 0.7655 : x < TB ? lerp(0.7655, 0.7866, (x - TA) / (TB - TA)) : lerp(0.7866, 0.7960, Math.min(1, (x - TB) / 0.030)), zI = padEdge(x) - 0.004;
      return [x, lerp(y0, lerp(yE, y0 - 0.012, k), 1 - Math.cos(t)), s * lerp(zI, i < 5 ? 0.7510 : zE - (i === 5 ? 0.0022 : i === 6 ? 0.0004 : 0), lerp(Math.sin(t), j / 12, k * 0.6))]; }));
    add(grainUV(skin(rows, () => [0, 0.6, s])), pad, 'dashEndUpper');
  }
}
