// The dash's two ends, seen with a front door open (7874 passenger side; 5490, 5491 driver's side): beside the flank of the knee
// panel (dash-low.js) sits a separate tan piece from the pad down to the panel's foot, with straight edges, a broad rim, a shallow
// recessed field and in it the slanted grille of the side window's demister. Its far edge tucks in behind the opening's black rubber
// seal. Above it the soft black pad rolls over the end of the dash and runs on into the foot of the pillar trim.
import * as THREE from 'three';
import { mat } from '../core/materials.js';
import { D } from './dims.js';
import { fillet } from './sculpt.js';
import { nearEdge, NEAR_Z } from './dash-low.js';
import { outerY } from './dash-top.js';
import { DM, ss, lerp, grainUV, label, labelMesh, skin } from './dash-kit.js';
import { indoors } from './mats.js';

export function buildDashEnds(g) {
  const tan = mat('dashTan'), pad = indoors(DM.pad()), SX = D.frontDoor[1] - 0.101, LOW = 1.012, sealZ = (y) => lerp(0.8035, 0.8185, ss(1.17, 1.27, y));     // the seal's near side
  const topY = (x) => lerp(1.4740, 1.4900, ss(3.530, 3.610, x)), add = (geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  for (const s of [-1, 1]) {
    // u: from the flank to the seal, v: from the foot to the pad
    const at = (u, v, lift = 0) => {
      const yA = lerp(LOW + 0.004, 1.4740, v), xA = nearEdge(yA) + 0.0004, xB = SX, x = lerp(xA, xB, u), y = lerp(yA, lerp(LOW, topY(xB), v), ss(0, 1, u) * 0.5 + u * 0.5), w = xB - xA, a = u * w, b = (1 - u) * w, t = topY(x) - y, q = y - LOW;
      const field = Math.min(ss(0.0100, 0.0230, a - 0.006 * ss(1.33, 1.20, y)), ss(0.0190, 0.0300, b - 0.004 * ss(1.35, 1.10, y)), ss(0.0190, 0.0330, t - 0.10 * a), ss(0.012, 0.040, q)), rim = Math.min(a, t + 0.002, q + 0.002), roll = 0.0030 * (1 - Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, Math.max(0, rim) / 0.0030)) ** 2)));
      const z = lerp(NEAR_Z, sealZ(y), u ** 0.9) + 0.0030 * Math.sin(Math.PI * u) - 0.0070 * field - roll + lift; return [x, y, s * z]; };
    const seq = (n, e) => { const L = new Set([0, 0.004, 0.010, 0.022]); for (let i = 0; i <= n; i++) { L.add(e * i / n); L.add(1 - e * i / n); } for (let i = 1; i < n; i++) L.add(e + (1 - 2 * e) * i / n); L.add(0.988); L.add(0.996); return [...L].sort((a, b) => a - b).filter((x, i, A) => !i || x - A[i - 1] > 0.002); };
    const U = seq(10, 0.34), V = seq(14, 0.14); add(skin(V.map((v) => U.map((u) => at(u, v))), () => [-0.2, 0, s]), tan, 'dashEndPiece');
    // dark behind the joint between it and the flank
    add(skin(Array.from({ length: 24 }, (_, i) => { const y = lerp(LOW, 1.4735, i / 23), x = nearEdge(y); return [[x - 0.004, y, s * (NEAR_Z - 0.0045)], [x + 0.012, y, s * (NEAR_Z - 0.0040)]]; }), () => [0, 0, s]), DM.seam(), 'dashEndJoint').castShadow = false;
    // the grille: a flush parallelogram 9.5 x 5.5 cm with eight slanted openings on its near side and a plain slope beside them
    const uAt = (x, y) => (x - nearEdge(y)) / (SX - nearEdge(y)), vAt = (y) => (y - LOW) / (1.474 - LOW), q = (x, y, l = 0.0006) => new THREE.Vector3(...at(uAt(x, y), vAt(y), l)), c = q(3.5840, 1.3360), up = q(3.584, 1.352).sub(q(3.584, 1.320)).normalize(), rt = q(3.614, 1.336).sub(q(3.556, 1.336)).multiplyScalar(s).normalize(), n = rt.clone().cross(up).normalize(); rt.crossVectors(up, n);
    const vent = labelMesh(label('endvent' + s, 400, 250, (k, W, H) => { if (s < 0) { k.translate(W, 0); k.scale(-1, 1); }
      const P = fillet([[52, 8], [W - 8, 8], [W - 24, H - 8], [8, H - 8]], 9, 5), path = (d = 0) => { k.beginPath(); P.forEach(([x, y], i) => (i ? k.lineTo(x + d, y + d) : k.moveTo(x + d, y + d))); k.closePath(); };
      path(); k.fillStyle = '#a28b6f'; k.fill(); k.lineWidth = 4; k.strokeStyle = 'rgba(66,50,35,0.55)'; k.stroke(); path(3); k.lineWidth = 2; k.strokeStyle = 'rgba(214,190,160,0.4)'; k.stroke();
      const g2 = k.createLinearGradient(W * 0.72, 0, W * 0.92, 0); g2.addColorStop(0, 'rgba(60,46,32,0.35)'); g2.addColorStop(1, 'rgba(60,46,32,0)'); k.fillStyle = g2; k.beginPath(); k.moveTo(W * 0.80, 24); k.lineTo(W - 34, 24); k.lineTo(W - 46, H - 24); k.lineTo(W * 0.68, H - 24); k.fill();
      for (let i = 0; i < 8; i++) { const x = 66 + i * 32; k.fillStyle = '#0b0a09'; k.beginPath(); k.moveTo(x + 8, 28); k.lineTo(x + 27, 28); k.lineTo(x - 11, H - 28); k.lineTo(x - 30, H - 28); k.closePath(); k.fill(); k.strokeStyle = 'rgba(208,184,152,0.55)'; k.lineWidth = 2.5; k.beginPath(); k.moveTo(x + 28.5, 28); k.lineTo(x - 9.5, H - 28); k.stroke(); } }, false), 0.0960, 0.0600);
    vent.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(rt, up, n)); vent.position.copy(c); vent.name = 'endVent'; vent.receiveShadow = true; g.add(vent);
    // the pad's end: level at the top, rolling over and down to the tan piece; toward the pillar the roll flattens out
    const X = [3.4900, 3.5000, 3.5120, 3.5250, 3.5400, 3.5560, 3.5740, 3.5930, 3.6130, 3.6330, 3.6560, 3.6800, 3.7100, 3.7500, 3.8000, 3.8500], rows = X.map((x) => { const y0 = outerY(x) - 0.0003, k = ss(3.56, 3.65, x), yE = x < 3.532 ? lerp(1.4550, 1.4732, ss(3.490, 3.532, x)) : topY(x) - 0.0010, zE = lerp(lerp(0.7672, NEAR_Z + 0.0005, ss(3.49, 3.53, x)), 0.8180, ss(3.532, 3.652, x)), zI = lerp(0.7640, 0.7490, ss(3.66, 3.86, x)), Y = lerp(yE, y0 - 0.004, ss(3.640, 3.70, x)); return Array.from({ length: 11 }, (_, j) => { const t = j / 10 * Math.PI / 2; return [x, lerp(y0, Y, 1 - Math.cos(t)), s * lerp(zI, zE, lerp(Math.sin(t), j / 10, k * 0.6))]; }); });
    add(grainUV(skin(rows, () => [0, 0.6, s])), pad, 'dashEndUpper');
  }
}
