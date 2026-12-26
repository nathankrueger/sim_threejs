// The kitchen's tap: chrome, one round arch, a pull-down head, on its right side a thick barrel with a flat lever. Frame: y from the sink's rim, spout toward -z (the aisle), lever toward -x (viewer's right).
// Its chief points were found in space by laying the rays of 3096, 3097, 3101, 6178, 5576 and 3091 through each other; they pass within 2 to 9 mm: seam of the cone 142 mm high, arch 386 (middle of the tube),
// joint of the head 232 in front of the stem and 265 high, its foot 178 high, barrel at 92, its end 83 beside the stem, tip of the lever 63 in front of it. The hanging side of the arch is
// a little wider than the rising one, and the head leans outward by 9 degrees.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { near } from '../../../core/anim.js';
import { roundedRectShape } from '../../../core/geom.js';
import { mergeAt } from '../kit.js';

const V2 = (list) => list.map((q) => new THREE.Vector2(...q));
const TOP = 0.3855, RISE = 0.1090, FALL = 0.1216, LEAN = 9 * Math.PI / 180;      // height of the arch, radii of its two halves
const HEAD = 0.0870, HALF = HEAD / 2, BARREL_Y = 0.0920, BARREL_R = 0.0170;

/** the tube's middle line; its last point is the joint with the head */
function neckPath() {
  const p = (y, z) => new THREE.Vector3(0, y, z), end = Math.PI / 2 - LEAN, arch = [];
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; arch.push(p(TOP - RISE + Math.sin(a) * RISE, (Math.cos(a) - 1) * RISE)); }
  for (let i = 1; i <= 12; i++) { const a = i / 12 * end; arch.push(p(TOP - FALL + Math.cos(a) * FALL, -RISE - Math.sin(a) * FALL)); }
  const last = arch.at(-1), joint = last.clone().add(p(-Math.cos(LEAN), -Math.sin(LEAN)).multiplyScalar(0.0186)), path = new THREE.CurvePath();
  path.add(new THREE.LineCurve3(p(0.217, 0), arch[0])); path.add(new THREE.CatmullRomCurve3(arch)); path.add(new THREE.LineCurve3(last, joint)); return { path, joint };
}
/** the barrel: it flows out of the cone in a fillet, wider above and below than in front */
function barrelGeometry() {
  const N = 32, M = 6, ix = [], pos = [], R = BARREL_R, rb = 0.0208, on = (z) => -Math.sqrt(Math.max(0.000004, rb * rb - z * z));      // rb: the cone's radius at this height
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2, s = Math.sin(t), c = Math.cos(t), f = 0.0018 + 0.0070 * s * s, x1 = on(R * c), x2 = on(Math.min(rb * 0.985, Math.abs((R + f) * c))), k = j / M, a = (1 - k) * (1 - k), b = 2 * k * (1 - k), d = k * k, r = (a + b) * R + d * (R + f); pos.push(a * (x1 - f - 0.004) + b * x1 + d * (x2 + 0.0006), r * s, r * c); }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i, q = p + N + 1; ix.push(p, q, p + 1, p + 1, q, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals();
  return mergeAt([[g], [new THREE.LatheGeometry(V2([[R, 0.0150], [R, 0.0510], [0.0163, 0.0520], [0.0148, 0.0522]]), 32).rotateZ(Math.PI / 2)]]);
}
/** the turning cap, and the lever: a flat bar 10 mm high, cut from the cap's end, that runs toward the aisle, a little down and outward, to a thickened tip (3101, 3096, 5576) */
function leverGeometry() {
  const line = [[-0.013, -0.0016, 0.0016], [0.010, -0.0016, 0.0016], [0.020, -0.0006, 0.0015], [0.034, 0.0022, 0.0014], [0.048, 0.0046, 0.0014], [0.056, 0.0056, 0.0018], [0.062, 0.0060, 0.0026]];      // toward the aisle, outward from the cap's end, half the thickness
  const flat = new THREE.Shape(V2([...line.map(([u, w, t]) => [u, w - t]), [0.0638, 0.0060], ...line.map(([u, w, t]) => [u, w + t]).reverse()]));
  const bar = new THREE.ExtrudeGeometry(flat, { depth: 0.0084, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0007, bevelOffset: -0.0007, bevelSegments: 2 }).translate(0, 0, -0.0042);
  bar.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0))).rotateX(-0.155);
  const cap = new THREE.LatheGeometry(V2([[0.0148, 0], [0.0163, 0.0002], [0.0170, 0.0012], [0.0170, 0.0264], [0.0163, 0.0280], [0.0145, 0.0287], [0, 0.0288]]), 32).rotateZ(Math.PI / 2);
  return mergeAt([[cap], [bar, [-0.0288, 0, 0]]]);
}

/** Returns { g, parts, pose, outlet }: parts = all one can take hold of; pose(on, hot, dt) moves the lever; outlet(v) = where the water leaves the head, in the world */
export function buildFaucet() {
  const g = new THREE.Group(), chrome = mat('chromeIndoor'), parts = [], add = (geo, m, { to = g, y = 0, cast = true } = {}) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = cast; to.add(o); parts.push(o); return o; };
  // long rounded plate on the rim, 258 x 63 mm (3097)
  const plate = new THREE.ExtrudeGeometry(roundedRectShape(0.253, 0.058, 0.0288), { depth: 0.003, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 4, curveSegments: 14 }).rotateX(-Math.PI / 2).translate(0, 0.0002, 0.0035);
  add(plate, chrome).receiveShadow = true;
  // foot, cone, at its upper end the fine seam above which the neck turns (3097)
  add(new THREE.LatheGeometry(V2([[0.0290, 0.005], [0.0286, 0.010], [0.0274, 0.018], [0.0252, 0.044], [0.0222, 0.081], [0.0184, 0.118], [0.0163, 0.1385], [0.0157, 0.1412], [0.0150, 0.1418], [0.0150, 0.1426], [0.0156, 0.1432], [0.0149, 0.161], [0.0140, 0.193], [0.0133, 0.223]]), 40), chrome);
  const { path, joint } = neckPath(); add(new THREE.TubeGeometry(path, 72, 0.0130, 20, false), chrome);
  // the head: on its side toward the neck the key that changes the jet, a chrome wedge 11 mm wide, 7 mm proud at its upper end (2817, 3097)
  const spray = new THREE.Group(); spray.position.copy(joint); spray.rotation.x = LEAN; g.add(spray); const dark = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  add(new THREE.CylinderGeometry(0.0133, 0.0133, 0.0015, 28), dark(0x1a1a1a), { to: spray, y: -0.0005 });
  const barrel = new THREE.LatheGeometry(V2([[0, HALF], [0.0136, HALF], [0.0142, HALF - 0.003], [0.0149, -HALF + 0.020], [0.0151, -HALF + 0.003], [0.0143, -HALF], [0, -HALF]]).reverse(), 32);
  const wedge = new THREE.Shape(V2([[0.0110, 0.0265], [0.0205, 0.0255], [0.0216, 0.0235], [0.0150, -0.0205], [0.0110, -0.0210]])), key = new THREE.ExtrudeGeometry(wedge, { depth: 0.0090, bevelEnabled: true, bevelThickness: 0.0010, bevelSize: 0.0010, bevelOffset: -0.0010, bevelSegments: 2 }).translate(0, 0, -0.0045).rotateY(-Math.PI / 2);
  const head = add(mergeAt([[barrel], [key]]), chrome, { to: spray, y: -0.0015 - HALF });
  add(new THREE.CircleGeometry(0.0128, 24).rotateX(Math.PI / 2), dark(0x2a2a2a), { to: spray, y: -0.0021 - HEAD, cast: false });
  // barrel, a thin gold ring, the turning cap with the lever
  add(barrelGeometry(), chrome, { y: BARREL_Y, cast: false }); const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0160, 0.0160, 0.0022, 32, 1, true).rotateZ(Math.PI / 2), mat('brass')); ring.position.set(-0.0530, BARREL_Y, 0); g.add(ring);
  const pivot = new THREE.Group(); pivot.position.set(-0.0540, BARREL_Y, 0); g.add(pivot); add(leverGeometry(), chrome, { to: pivot });
  return {
    g, parts, outlet: (v) => head.localToWorld(v.set(0, -HALF, 0)),
    pose: (on, hot, dt) => { pivot.rotation.y = near(pivot.rotation.y, on ? 0.26 : 0, dt * 10); pivot.rotation.x = near(pivot.rotation.x, (hot - 0.5) * 0.9, dt * 10); },      // drawn away from the barrel when on, turned up for hot and down for cold (inferred)
  };
}
