// The dash's two ends, seen with a front door open (7874 passenger side; 5490, 5491 driver side): the knee panel turns the corner, and beside it sits a
// separate tan piece, narrow at the top and the bottom, with a shallow recessed field and the slanted grille of the side window demister. Its far edge
// tucks in behind the opening's black rubber seal; above it the soft black pad carries on into the foot of the pillar trim.
import * as THREE from 'three';
import { D, skinY } from './dims.js';
import { fillet } from './sculpt.js';
import { DM, ss, lerp, label, labelMesh, skin } from './dash-kit.js';

/** What interior.js does to the dash afterwards: its ends are drawn in with the leaning body. These parts are made where they end up (`placed`). */
const fit = (a, y) => 0.62 + (a - 0.62) * Math.min(1, (skinY(y) - 0.070 - 0.62) / (0.875 - 0.62));
/** x on a curve [[y, x], …] (y falling) at height y, smooth between its points */
const curve = (P) => { const c = new THREE.CatmullRomCurve3(P.map(([y, x]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(200); return (y) => { let i = 1; while (i < 200 && c[i].y > y) i++; const a = c[i - 1], b = c[i], t = Math.min(1, Math.max(0, (a.y - y) / (a.y - b.y || 1))); return lerp(a.x, b.x, t); }; };

export function buildDashEnds(g, { xL, HW, tan }) {
  const SX = D.frontDoor[1] - 0.101, TOP = 1.472, LOW = 1.036;                                                                 // the seal's near side; the piece from top to bottom
  const near = curve([[1.480, 3.518], [1.440, 3.502], [1.390, 3.490], [1.330, 3.478], [1.250, 3.468], [1.180, 3.471], [1.120, 3.489], [1.075, 3.528], [1.030, 3.590]]);
  const ring = curve([[1.480, 3.4760], [1.440, 3.4735], [1.400, 3.4675], [1.360, 3.4635], [1.340, 3.4530], [1.320, 3.4470]]);                        // back edge of the brushed ring round the end vent
  const far = (y) => SX + 0.020 * ss(1.42, 1.50, y), sealZ = (y) => lerp(0.8035, 0.8185, ss(1.17, 1.27, y));
  const add = (o, name) => { o.name = name; o.userData.placed = true; o.castShadow = o.receiveShadow = true; g.add(o); return o; };

  for (const s of [-1, 1]) {
    // the knee panel's flank: it follows the panel's own curve, so that corner and flank meet without a step, and dives under the vent's ring above
    const rowsOf = (y0, y1, n, from, dive) => Array.from({ length: n + 1 }, (_, i) => { const y = lerp(y0, y1, i / n), b = near(y) - 0.0011, a = Math.min(from(y), b - 0.001); return Array.from({ length: 25 }, (_, j) => { const x = lerp(a, b, j / 24); return [x, y, s * (fit(HW + 0.0002, y) - dive(x, y) - (j === 24 ? 0.0012 : 0))]; }); });
    add(new THREE.Mesh(skin(rowsOf(1.0378, 1.3303, 30, (y) => xL(y) + 0.0106, () => 0), () => [0, 0, s]), tan), 'dashFlank');
    add(new THREE.Mesh(skin(rowsOf(1.0385, 1.3298, 30, (y) => xL(y) + 0.0112, () => 0.0014), () => [0, 0, s]), tan), 'dashFlankBack');                 // a hair behind it, so that no light shows through the corner
    add(new THREE.Mesh(skin(rowsOf(1.3303, 1.4745, 18, () => 3.440, (x, y) => 0.0075 * ss(ring(y) + 0.0065, ring(y) - 0.0020, x)), () => [0, 0, s]), tan), 'dashFlankTop');

    // the separate piece: from the flank's edge to the seal, its field set back 6 mm inside a frame that is wide at the top and along the seal
    const at = (u, v, lift = 0) => {
      const yA = lerp(LOW + 0.006, TOP - 0.002, v), yB = lerp(LOW + 0.004, TOP + 0.010, v), xA = near(yA), xB = far(yB), w = xB - xA, hgt = TOP - LOW, a = u * w, b = (1 - u) * w, t = (1 - v) * hgt, q = v * hgt;
      const field = Math.min(ss(0.006, 0.020, a), ss(0.019, 0.034, b), ss(0.022 + 0.10 * a, 0.040 + 0.10 * a, t), ss(0.030, 0.052, q)), rim = Math.min(a, b + 0.004, t + 0.002, q + 0.002), roll = 0.0034 * (1 - Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, rim / 0.0034)) ** 2)));
      const z = lerp(fit(HW + 0.0016, yA), sealZ(yB), u ** 1.15) + 0.006 * Math.sin(Math.PI * u) - 0.0062 * field - roll + lift; return [lerp(xA, xB, u), lerp(yA, yB, u), s * z]; };
    const seq = (n, near1) => { const L = new Set([0, 0.0005, 0.0015, 0.004]); for (const k of [0, 1]) for (let i = 0; i <= n; i++) L.add(k ? 1 - near1 * i / n : near1 * i / n); for (let i = 1; i < n; i++) L.add(near1 + (1 - 2 * near1) * i / n); L.add(0.9985); L.add(0.9995); return [...L].sort((a, b) => a - b).filter((x, i, A) => !i || x - A[i - 1] > 3e-4); };
    const U = seq(12, 0.24), VV = seq(16, 0.14);
    add(new THREE.Mesh(skin(VV.map((v) => U.map((u) => at(u, v))), () => [-0.2, 0, s]), tan), 'dashEndPiece');
    // dark behind the joint between the two
    add(new THREE.Mesh(skin(Array.from({ length: 24 }, (_, i) => { const y = lerp(LOW, TOP, i / 23), z = fit(HW, y) - 0.0045; return [[near(y) - 0.004, y, s * z], [near(y) + 0.012, y, s * z]]; }), () => [0, 0, s]), DM.seam()), 'dashEndJoint');
    // grille
    const c = new THREE.Vector3(...at(0.47, 0.60, 0.0006)), up = new THREE.Vector3(...at(0.47, 0.66)).sub(new THREE.Vector3(...at(0.47, 0.54))).normalize(), rt = new THREE.Vector3(...at(0.60, 0.60)).sub(new THREE.Vector3(...at(0.34, 0.60))).multiplyScalar(s).normalize(), n = rt.clone().cross(up).normalize(); rt.crossVectors(up, n);
    const vent = labelMesh(label('endvent' + s, 240, 300, (k, W, H) => { if (s < 0) { k.translate(W, 0); k.scale(-1, 1); }
      const P = fillet([[58, 10], [W - 8, 28], [W - 36, H - 10], [10, H - 26]], 10, 5), path = () => { k.beginPath(); P.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y))); k.closePath(); };
      path(); k.fillStyle = '#a98d6b'; k.fill(); k.lineWidth = 4; k.strokeStyle = 'rgba(70,54,38,0.55)'; k.stroke();
      k.fillStyle = '#0b0a09'; for (let i = 0; i < 7; i++) { const x = 46 + i * 25; k.beginPath(); k.moveTo(x + 24, 44 + i * 2.4); k.lineTo(x + 38, 46 + i * 2.4); k.lineTo(x + 6, H - 52 + i * 2.4); k.lineTo(x - 8, H - 54 + i * 2.4); k.closePath(); k.fill(); } }), 0.070, 0.0875);
    vent.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(rt, up, n)); vent.position.copy(c); add(vent, 'endVent').castShadow = false;

    // soft black pad above it: closes the dash off and runs forward under the pillar trim
    const pad = Array.from({ length: 13 }, (_, i) => { const x = lerp(3.468, 3.700, i / 12), k = ss(3.50, 3.66, x), y0 = lerp(1.4745, 1.4835, k), out = lerp(fit(HW + 0.001, 1.476), 0.8160, k); return Array.from({ length: 8 }, (_, j) => { const t = j / 7, y = lerp(y0, lerp(1.5085, 1.5145, k), t); return [x, y, s * (lerp(out, fit(HW, y) - 0.004, ss(0, 1, t)) - 0.0025 * (1 - Math.min(1, j)))]; }); });
    add(new THREE.Mesh(skin(pad, () => [0, 0.2, s]), DM.pad()), 'dashEndUpper');
  }
}
