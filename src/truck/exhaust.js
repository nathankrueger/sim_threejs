// Diesel exhaust seen from low behind: particulate filter and SCR/muffler can ahead of the axle, one pipe over the axle, a
// split behind it and two side-exit tips on the passenger side (0232, 6070, 5546, 5911). Bare steel, tan from heat, never
// chrome. Each tip is a thin sleeve with air slots round a smaller, soot-black pipe that ends in the dark.
import * as THREE from 'three';
import { TM } from './mats.js';
import { cylinderBetween, tube } from '../core/geom.js';

const RT = 0.0520;                                                                                                 // outer radius of a tip (5546)
const once = {}, mat = (k, f) => (once[k] ||= Object.assign(f(), { name: k }));
const heat = () => mat('exhaustHeat', () => new THREE.MeshStandardMaterial({ color: 0x9a8b75, metalness: 0.55, roughness: 0.58 }));
const heatIn = () => mat('exhaustHeatInside', () => new THREE.MeshStandardMaterial({ color: 0x5d5347, metalness: 0.35, roughness: 0.8 }));
const soot = () => mat('exhaustSoot', () => new THREE.MeshStandardMaterial({ color: 0x080706, roughness: 1, side: THREE.DoubleSide }));
const dark = () => mat('exhaustDark', () => new THREE.MeshBasicMaterial({ color: 0x000000 }));
const steel = () => mat('exhaustSteel', () => new THREE.MeshStandardMaterial({ color: 0x77726a, metalness: 0.7, roughness: 0.5 }));

/** Tube wall along +z from 0 to len at radius r, with holes: [angle, half angle, z0, z1]. side = 1 faces out, -1 faces in. */
function wall(r, len, holes, side) {
  const A = 72, zs = [0, len]; for (const h of holes) zs.push(h[2], h[3]); zs.push(...Array.from({ length: 7 }, (_, i) => (len * (i + 1)) / 8)); zs.sort((a, b) => a - b);
  const pos = [], nor = [], idx = [], n = A + 1; for (const z of zs) for (let i = 0; i <= A; i++) { const a = (i / A) * Math.PI * 2; pos.push(Math.cos(a) * r, Math.sin(a) * r, z); nor.push(Math.cos(a) * side, Math.sin(a) * side, 0); }
  const open = (a, z) => holes.some(([c, w, z0, z1]) => { const d = Math.atan2(Math.sin(a - c), Math.cos(a - c)); return Math.abs(d) < w && z > z0 && z < z1; });
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < A; i++) { if (zs[j + 1] - zs[j] < 1e-6 || open(((i + 0.5) / A) * Math.PI * 2, (zs[j] + zs[j + 1]) / 2)) continue; const a = j * n + i, b = a + n; side > 0 ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
}

/** The sheet of a slot, bent in at the slot's far edge (z0) and leaning a little toward the mouth: as wide as the slot and as curved as the sleeve it was cut from; beside it the slot stays open (0232). These
 *  tongues hold the pipe inside. w: half the slot's angle; the slot's middle lies on +x */
function tongue(w, z0) {
  const SHEET = 0.0014, N = 6, line = [[0, 0], [0.0022, 0.0006], [0.0060, 0.0018], [0.0125, 0.0042]], path = [...line, ...line.map(([d, z]) => [d, z - SHEET]).reverse()], pos = [], idx = [], m = path.length;      // [how far in, z]: up its front, down its back
  for (const [d, z] of path) for (let i = 0; i <= N; i++) { const a = (i / N * 2 - 1) * w; pos.push(Math.cos(a) * (RT - 0.0010) - d, Math.sin(a) * RT, z0 + z); }
  for (let j = 0; j + 1 < m; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i, r = q + N + 1; idx.push(q, r, q + 1, q + 1, r, r + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildExhaust(root) {
  const g = new THREE.Group(); g.name = 'exhaust'; root.add(g);
  const add = (geo, m, name, parent = g) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const pipe = (P, r, name, seg = 60, m = steel()) => { const o = tube(P, r, m, { segments: seg, radial: 20 }); o.name = name; o.receiveShadow = true; g.add(o); return o; };
  // cans: oval bodies with coned ends, rolled seams and strap mounts, inboard of the frame rail
  const can = (x0, x1, y, z, ry, rz, name) => {
    const st = [[x0 - 0.10, 0.052, 0.052], [x0 - 0.085, 0.056, 0.056], [x0 - 0.012, ry * 0.93, rz * 0.93], [x0, ry, rz], [x0 + 0.012, ry + 0.004, rz + 0.004], [x0 + 0.020, ry, rz], [x1 - 0.020, ry, rz], [x1 - 0.012, ry + 0.004, rz + 0.004], [x1, ry, rz], [x1 + 0.012, ry * 0.93, rz * 0.93], [x1 + 0.085, 0.056, 0.056], [x1 + 0.10, 0.052, 0.052]], pos = [], idx = [], n = 41;
    for (const [x, a, b] of st) for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * Math.PI * 2; pos.push(x, y + Math.sin(t) * a, z + Math.cos(t) * b); }
    for (let j = 0; j < st.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); add(q, Object.assign(TM.exhaust()), name);
    for (const x of [x0 + (x1 - x0) * 0.25, x0 + (x1 - x0) * 0.75]) { const s = new THREE.TorusGeometry(1, 0.012, 6, 48); s.rotateY(Math.PI / 2); s.scale(1, ry + 0.004, rz + 0.004); s.translate(x, y, z); add(s, TM.frameBlack(), 'exhaustStrap'); g.add(Object.assign(cylinderBetween([x, y + ry * 0.7, z + rz * 0.7], [x, 0.60, 0.43], 0.008, TM.frameBlack()), { name: 'exhaustHanger' })); }
  };
  can(1.98, 2.58, 0.490, 0.265, 0.135, 0.150, 'dpf'); can(0.78, 1.42, 0.490, 0.265, 0.120, 0.150, 'muffler');
  pipe([[3.35, 0.62, 0.30], [3.0, 0.53, 0.27], [2.75, 0.492, 0.265], [2.66, 0.490, 0.265]], 0.047, 'downpipe'); pipe([[1.915, 0.490, 0.265], [1.70, 0.490, 0.265], [1.50, 0.490, 0.265]], 0.0515, 'midPipe', 12);
  // over the axle, down behind it, along the inside of the leaf spring to the split
  const R = 0.045; pipe([[0.70, 0.490, 0.265], [0.58, 0.495, 0.275], [0.34, 0.572, 0.345], [0.00, 0.585, 0.360], [-0.28, 0.560, 0.372], [-0.48, 0.495, 0.415], [-0.66, 0.462, 0.436], [-0.744, 0.459, 0.4395]], R, 'overAxlePipe', 90);
  // band clamp with its bolt where the tips' Y slides over the pipe
  { const c = new THREE.CylinderGeometry(R + 0.0055, R + 0.0055, 0.042, 36, 1, false); c.rotateZ(Math.PI / 2); c.translate(-0.735, 0.4585, 0.4395); add(c, steel(), 'exhaustClamp'); for (const dx of [-0.011, 0.011]) g.add(Object.assign(cylinderBetween([-0.735 + dx, 0.500, 0.4180], [-0.735 + dx, 0.522, 0.4180], 0.0045, TM.frameBlack()), { name: 'exhaustClampBolt' })); add(new THREE.BoxGeometry(0.036, 0.016, 0.014).translate(-0.735, 0.508, 0.4180), steel(), 'exhaustClampLug'); }
  // tips: 104 mm sleeves pointing out and back; measured on 5546
  const dir = new THREE.Vector3(-0.47, -0.05, 0.88).normalize(), LEN = 0.165, out = { tip: new THREE.Object3D() };
  out.tip.position.set(-0.845, 0.462, 1.0); g.add(out.tip);
  for (const [x, zEnd, turn] of [[-0.920, 1.005, 0.10], [-0.768, 0.985, 0.72]]) {
    const end = new THREE.Vector3(x, 0.462, zEnd), at = (d) => end.clone().addScaledVector(dir, -d).toArray(), back = at(LEN + 0.020), back2 = at(LEN + 0.11);
    pipe([[-0.755, 0.458, 0.440], [x === -0.920 ? -0.812 : -0.772, 0.458, 0.470], [back2[0], back2[1], back2[2]], back, at(0.078)], R, 'tailpipe', 50, heat());
    const tip = new THREE.Group(); tip.name = 'exhaustTip'; tip.position.copy(end).addScaledVector(dir, -LEN); tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir); g.add(tip);
    const holes = [0, 1, 2, 3].map((i) => [turn + i * Math.PI / 2, 0.24, 0.084, 0.104]);                        // four slots, 26 mm round and 20 mm long, a quarter turn apart (0232)
    add(wall(RT, LEN, holes, 1), heat(), 'tipOutside', tip); add(wall(RT - 0.0018, LEN, holes, -1), heatIn(), 'tipInside', tip);
    add(new THREE.RingGeometry(RT - 0.0018, RT, 72).translate(0, 0, LEN), heat(), 'tipEdge', tip);
    { const cone = new THREE.CylinderGeometry(RT, R, 0.030, 48, 1, true); cone.rotateX(Math.PI / 2); cone.translate(0, 0, -0.015); add(cone, heat(), 'tipCollar', tip); }
    for (const [a, w, z0] of holes) add(tongue(w, z0).rotateZ(a), heatIn(), 'tipTab', tip);
    // the pipe within: its wall, sooty bore, and black where the light gives out
    const zi = LEN - 0.0835; add(new THREE.RingGeometry(R - 0.0025, R, 48).translate(0, 0, zi), heatIn(), 'innerPipeEdge', tip); add(wall(R - 0.0025, 0.150, [], -1).translate(0, 0, zi - 0.150), soot(), 'innerPipeSoot', tip); add(new THREE.CircleGeometry(R, 40).translate(0, 0, zi - 0.055), dark(), 'innerPipeDark', tip);
  }
  // rubber-mounted hanger from the frame rail to the split (0232 shows its bracket above the tips)
  g.add(Object.assign(tube([[-0.83, 0.530, 0.480], [-0.83, 0.560, 0.545], [-0.83, 0.525, 0.585], [-0.835, 0.507, 0.560]], 0.006, TM.frameBlack(), { segments: 20, radial: 8 }), { name: 'exhaustHanger' })); add(new THREE.BoxGeometry(0.030, 0.060, 0.024).translate(-0.83, 0.548, 0.525), TM.rubber(), 'exhaustHangerRubber');
  return out;
}
