// Wireless backup camera left of the door's top corner (5813 from the right, 5911 from below, 1370, 5546, 8330, 5597):
// a wide black hood like the bill of a cap, its lip bowing out from one pointed wing tip to the other; under it the
// camera block with its face slanted down at the road; on the block's right end the antenna's foot, from which the whip
// comes up and out past the lip and then lies back along the wall toward the driver side.
//   measured: 161 mm from tip to tip, 70 mm high at the wall, foot 80 mm wide. The lip's depth (56 mm in the middle, 26 at 60 mm
//   from it) and the slant of the face (40 degrees) come from setting 5813, 5911 and 1370 against each other; so do the
//   lens left of the middle, the bright screw heads beside the block, the antenna 31 mm up, 26 out and 74 along.
//   A small blue light at the module's right edge shows that it has power (owner, 725).
//   inferred: the number of infrared LEDs (5911 only shows light dots both sides of the lens), the lens glass itself, and the blue light's exact size.
// Origin at the middle on the wall, +x = right seen from behind the truck, +z out. No maker's name can be read, so none is printed.
import * as THREE from 'three';
import { toCreasedNormals } from '../../core/geomfast.js';
import { mergeGeometries } from '../../core/geom.js';
import { arcs, moulded, rrect, inset } from '../../core/moulded.js';
import { markDynamic } from './merge.js';
import { softDot } from './awning-strips.js';

const mm = 0.001, HALF = 80.5;
// right half of the outline on the wall (mm): the arch over the top, and the wing's hollow lower edge down to where the block takes over
const ARCH = [[0, 35], [16, 34.5], [32, 32.8], [46, 29.6], [58, 25], [68, 19], [75, 13], [79, 8.5], [HALF, 6]], HOLLOW = [[0, -27], [36, -27], [41, -27], [43.8, -26.2], [46.5, -22.8], [50.5, -17.8], [57, -11], [66, -4.4], [74, -0.4], [79, 2.6], [HALF, 4.4]];
const along = (T, x) => { let i = 1; while (i < T.length - 1 && T[i][0] < x) i++; const [a, b] = [T[i - 1], T[i]], p = T[i - 2] ?? a, n = T[i + 1] ?? b, k = (x - a[0]) / (b[0] - a[0]), s = (u, v) => (v[1] - u[1]) / (v[0] - u[0] || 1), m0 = s(p, b) * (b[0] - a[0]), m1 = s(a, n) * (b[0] - a[0]), k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a[1] + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * b[1] + (k3 - k2) * m1; };
const lipZ = (x) => 3 + 53 * (1 - Math.min(1, Math.abs(x) / HALF) ** 2) ** 0.8, lipY = (x) => { const t = THREE.MathUtils.smoothstep(Math.abs(x), 46, HALF); return 14 - 8.8 * t; };
const BROW = -0.0115, SLOPE = 0.85, front = (y) => 0.0440 + SLOPE * Math.min(0, y - BROW);   // front of the block: upright under the lip, then the face slanting back

/** Hood and wings: at every x one section from the wall over the top to the lip and back underneath to the wall. */
function hood() {
  const N = 72, cols = []; for (let i = 0; i <= N; i++) {
    const u = Math.sin((i / N - 0.5) * Math.PI), x = u * HALF, X = Math.abs(x), t = along(ARCH, X), b = along(HOLLOW, X), z = lipZ(x), y = lipY(x), h = Math.min(2.6, (t - b) * 0.42), r = Math.min(1.3, z * 0.3), S = [[t, 0], [t, Math.min(2.2, z * 0.4)]];
    for (const k of [0.12, 0.28, 0.46, 0.64, 0.80, 0.92]) S.push([t + (y + h - t) * k ** 1.25 - 0.5 * k, 2.2 + (z - r - 2.2) * k]);                                     // top: a little hollow behind, rolling over into the lip
    S.push([y + h * 0.86, z - r * 0.35], [y + h * 0.45, z], [y - h * 0.45, z], [y - h * 0.86, z - r * 0.4], [y - h, z - r]);
    for (const k of [0.25, 0.5, 0.75]) S.push([y - h + (b - y + h) * k, z - r + (Math.min(3.2, z * 0.5) - z + r) * (1 - (1 - k) ** 1.7)]);
    S.push([b, Math.min(3.2, z * 0.5)], [b, 0]); cols.push(S.map(([v, w]) => [x * mm, v * mm, w * mm]));
  }
  const pos = []; for (let i = 0; i < N; i++) for (let j = 0; j < cols[0].length - 1; j++) { const a = cols[i][j], b = cols[i + 1][j], c = cols[i + 1][j + 1], d = cols[i][j + 1]; pos.push(...a, ...d, ...b, ...b, ...d, ...c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return toCreasedNormals(g, 1.0);
}

/** Returns the camera; userData.power(on) lights its blue light. */
export function backupCamera() {
  const g = new THREE.Group(); g.name = 'backupCamera';
  const black = new THREE.MeshPhysicalMaterial({ color: 0x111213, roughness: 0.5, clearcoat: 0.1, clearcoatRoughness: 0.4 }), dull = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.7 }), steel = new THREE.MeshStandardMaterial({ color: 0xb8babc, metalness: 0.9, roughness: 0.3 });
  const add = (geo, m, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
  // camera block: 89 mm wide under the lip, 83 at its foot, which hangs a little lower in front than at the wall
  const edgeR = (t, b) => arcs([[0.0420 - 0.0050, t - 0.0040, 0.0040, 0], [0.0050 - 0.0420, t - 0.0040, 0.0040, Math.PI / 2], [0.0050 - 0.0420, b + 0.0045, 0.0045, Math.PI], [0.0420 - 0.0050, b + 0.0045, 0.0045, Math.PI * 1.5]], 5);
  const o = edgeR(0.0120, -0.0396).map(([x, y]) => [x * (y > 0 ? 1.06 : 0.985), y]), side = 0.0420 * (0.985 + 0.075 * (BROW + 0.0351) / 0.0431); o.splice(12, 0, [-side, BROW]); o.push([side, BROW]);
  const block = moulded(inset(o), [[0, 0], [0.5, 0], [0.93, 0], [0.975, 0.0005], [1, 0.0016]], [1, 1], { hole: rrect(0.0640, 0.0252, 0.0030, { cx: -0.0070, cy: -0.0250, n: 5 }), well: [[0.965, 0.0003], [0.85, 0.0010]], crease: 0.5, bend: BROW, warp: (x, y, f) => { const z = f * front(y); return [x, y * (y < 0 ? 0.88 + 0.12 * Math.min(1, z / 0.018) : 1), z]; } });
  add(mergeGeometries([hood(), block]), black).name = 'backupCameraBody';

  // camera module in the opening: everything on it sits in one slanted frame
  const face = new THREE.Group(), cy = -0.0250; face.position.set(-0.0070, cy - 0.0012, front(cy) - 0.0016); face.rotation.x = Math.atan(SLOPE); g.add(face);
  const on = (geo, m) => { const q = new THREE.Mesh(geo, m); q.receiveShadow = true; face.add(q); return q; };
  on(moulded(rrect(0.0632, 0.0326, 0.0030, { n: 4 }), [[-0.004, 0], [0, 0.0003]], [1, 1]), new THREE.MeshPhysicalMaterial({ color: 0x1c1d1f, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.15 }));
  const lathe = (pts, n = 36) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r * mm, z * mm)), n).rotateX(Math.PI / 2);
  on(lathe([[10.6, 0], [10.4, 1.4], [9.6, 2.0], [8.4, 2.0], [7.6, 1.2], [6.4, 0.7], [5.6, 1.6], [4.9, 1.8]]), new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: 0.35 }));
  on(lathe([[5.0, 1.7], [4.0, 2.7], [2.6, 3.4], [1.2, 3.7], [0, 3.8]]), new THREE.MeshPhysicalMaterial({ color: 0x07080c, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02 }));
  const led = [], rim = []; for (const s of [-1, 1]) for (const [x, y] of [[14.8, 11.2], [17.6, 3.9], [17.6, -3.9], [14.8, -11.2]]) { const p = [s * x * mm, y * mm, 0]; led.push(new THREE.SphereGeometry(0.0021, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.7).translate(p[0], p[1], 0.0004)); rim.push(lathe([[3.1, 0], [2.9, 0.7], [2.2, 0.6]], 18).translate(...p)); }
  on(mergeGeometries(led), new THREE.MeshPhysicalMaterial({ color: 0x34333a, roughness: 0.18, clearcoat: 1 })); on(mergeGeometries(rim), dull);

  // the light that says it is on: a 3 mm blue one between the infrared LEDs and the module's right edge. Round it a faint blue shine, which grows with the distance as it
  // does in the eye: that makes it noticeable from a few steps away without being bright (owner, 750)
  const at = [0.0266, 0.0014], blue = new THREE.MeshStandardMaterial({ name: 'cameraLed', color: 0x0d1630, roughness: 0.2, emissive: 0x1c5cff, emissiveIntensity: 0 }), lamp = on(new THREE.SphereGeometry(0.0016, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(...at, 0.0004), blue); lamp.name = 'cameraLed'; markDynamic(lamp); on(lathe([[2.3, 0], [2.2, 0.5], [1.6, 0.5]], 20).translate(...at, 0), dull);
  const shine = new THREE.Mesh(new THREE.PlaneGeometry(0.020, 0.020), new THREE.MeshBasicMaterial({ color: 0x000000, map: softDot(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); Object.assign(shine, { name: 'cameraLedShine', visible: false, raycast: () => {} }); shine.userData.noPick = true; shine.position.set(...at, 0.0024); markDynamic(shine); face.add(shine);
  let live = false; g.userData.power = (v) => { live = v; }; const eye = new THREE.Vector3(); g.userData.update = (exposure, camera) => {
    const k = 1 / Math.max(0.05, exposure); blue.emissiveIntensity = live ? 3.2 * k : 0; shine.visible = live; if (!live) return;
    shine.material.color.setRGB(0.05 * k, 0.26 * k, 1.5 * k); shine.scale.setScalar(THREE.MathUtils.clamp(shine.getWorldPosition(eye).distanceTo(camera.position) / 1.1, 1, 3.2));
  };

  // a pan-head screw through each wing, close beside the block
  const head = [], slot = [], lean = 0.62; for (const s of [-1, 1]) { const at = (geo) => geo.rotateX(lean).translate(s * 0.0490, -0.0105, 0.0135); head.push(at(lathe([[2.8, -3.5], [2.8, 0.2], [2.5, 0.8], [1.5, 1.2], [0, 1.4]], 20))); for (const r of [0.4, 0.4 + Math.PI / 2]) slot.push(at(new THREE.BoxGeometry(0.0030, 0.0006, 0.0004).rotateZ(r).translate(0, 0, 0.0013))); }
  add(mergeGeometries(head), steel, false); add(mergeGeometries(slot), dull, false);

  // antenna: its foot lies down the block's right end, a swivel with a bright pin at the top, then the bent whip
  const bx = 0.0320, end4 = (y, a) => arcs([[bx, y, 0.0066, a], [bx, y, 0.0066, a + Math.PI / 2]], 6), foot = [...end4(-0.0055, 0), [bx - 0.0066, BROW], ...end4(-0.0305, Math.PI), [bx + 0.0066, BROW]];
  add(moulded(inset(foot), [[0.0410, 0], [0.0484, 0.0003], [0.0500, 0.0013], [0.0507, 0.0030]], [1, 1], { crease: 1, bend: BROW, warp: (x, y, z) => [x, y, z + front(y) - 0.0440] }), black);
  const V = (p) => new THREE.Vector3(...p), a = V([bx, -0.0010, 0.0530]), k = V([bx, 0.0312, 0.0780]), e = V([bx - 0.074, 0.0372, 0.0790]), k0 = k.clone().add(a.clone().sub(k).setLength(0.005)), k1 = k.clone().add(e.clone().sub(k).setLength(0.005)), path = new THREE.CurvePath(); path.add(new THREE.LineCurve3(a, k0)); path.add(new THREE.QuadraticBezierCurve3(k0, k, k1)); path.add(new THREE.LineCurve3(k1, e));
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), k.clone().sub(a).normalize()), collar = new THREE.LatheGeometry([[0, -0.0058], [0.0040, -0.0050], [0.0052, -0.0030], [0.0053, 0.0040], [0.0046, 0.0072], [0.0036, 0.0088], [0.0031, 0.0088]].map((p) => new THREE.Vector2(...p)), 20).applyQuaternion(q).translate(...a);
  add(mergeGeometries([new THREE.TubeGeometry(path, 60, 0.0031, 14, false), collar, new THREE.SphereGeometry(0.0031, 14, 8).translate(...e)]), black).name = 'backupCameraAntenna';
  add(lathe([[2.2, -1], [2.2, 0.3], [1.5, 0.8], [0, 0.9]], 16).translate(bx, -0.0090, 0.0507), steel, false);
  return g;
}
