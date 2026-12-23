// Wheels: Michelin LTX LT245/75R17 tires on 17" polished-aluminum DRW wheels.
// Front singles (domed face + big chrome hub), rear duals (outer: deep dish +
// chrome center cap; inner: reversed). Each wheel exposes a `spin` group that
// rotates about the axle (for driving later) and a `steer` group (fronts).
import * as THREE from 'three';
import { D } from './dims.js';
import { TM, fordOvalMat } from './mats.js';
import { tireTread } from '../core/textures.js';

const TR = D.tire.radius, TW = D.tire.width;
const RIM_R = 0.216;
let shared = null;
const made = {}, once = (k, f) => (made[k] ||= f());

function sharedGeo() {
  if (shared) return shared;
  // ---- tread band (cylinder, open), axis Y → rotate to Z later
  const tread = new THREE.CylinderGeometry(TR, TR, TW * 0.84, 96, 1, true);
  const t = tireTread();
  const treadMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.92, normalMap: t.normalMap.clone(), normalScale: new THREE.Vector2(1.6, 1.6) });
  treadMat.normalMap.repeat.set(3, 1); treadMat.normalMap.wrapS = treadMat.normalMap.wrapT = THREE.RepeatWrapping; treadMat.normalMap.needsUpdate = true;
  // ---- shoulder + sidewall lathe (one side, +Y). Profile (r, y)
  const prof = [
    [TR, TW * 0.42], [TR - 0.003, TW * 0.46], [TR - 0.011, TW * 0.492], [TR - 0.025, TW * 0.5], [0.35, TW * 0.506],
    [0.31, TW * 0.505], [0.280, TW * 0.494], [0.260, TW * 0.474], [0.247, TW * 0.440], [0.2405, TW * 0.405], [0.2390, TW * 0.370],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  let side = new THREE.LatheGeometry(prof, 96);
  // custom UVs: u around, v radial (for sidewall lettering)
  const pos = side.attributes.position, uv = side.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z);
    let a = Math.atan2(z, x) / (Math.PI * 2); if (a < 0) a += 1;
    uv.setXY(i, a, (r - (RIM_R + 0.006)) / (TR - RIM_R - 0.006));
  }
  shared = { tread, treadMat, side };
  return shared;
}

/**
 * Forged DRW wheel face with FIVE oval windows (1957, 9458, 2824): a smooth dish z = depthFn(r) between
 * r0 and r1. Each 72° sector is a mesh that wraps its window, so the windows have true rounded, rolled edges.
 */
function wheelFace(depthFn, { r0 = 0.105, r1 = RIM_R - 0.006, wr = 0.158, wh = 0.0215, wa = 0.265 } = {}) {
  const pos = [], nor = [], idx = [], K = 72, half = Math.PI / 5, rows = [-0.012, -0.006, 0, 0.0015, 0.004, 0.10, 0.25, 0.45, 0.70, 1], v = new THREE.Vector3();
  const dz = (r) => (depthFn(r + 5e-4) - depthFn(r - 5e-4)) / 1e-3;
  for (let q = 0; q < 5; q++) {
    const ac = q * 2 * half + Math.PI / 2, base = pos.length / 3;
    for (let k = 0; k <= K; k++) {
      const t = k / K * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), pw = (x, e) => Math.sign(x) * Math.abs(x) ** e;
      const ha = wa * pw(c, 0.62), hr = wr + wh * pw(s, 0.62);                                     // rounded-rectangle window in (angle, radius)
      const f = 1 / Math.max(Math.abs(c), Math.abs(s)), ba = half * c * f, br = wr + (s > 0 ? r1 - wr : wr - r0) * s * f;   // matching point on the sector's border
      for (const w of rows) {
        const e = w < 0 ? 0 : w <= 0.004 ? w / 0.004 * 0.03 : w, a = ac + ha + (ba - ha) * e, r = hr + (br - hr) * e, dep = w < 0 ? w : w <= 0.004 ? -0.0035 * (1 - w / 0.004) ** 2 : 0;
        pos.push(Math.cos(a) * r, Math.sin(a) * r, depthFn(r) + dep);
        if (w < 0) { v.set(Math.cos(ac) * wr - Math.cos(a) * r, Math.sin(ac) * wr - Math.sin(a) * r, 0).normalize(); } else { const g = dz(r); v.set(-Math.cos(a) * g, -Math.sin(a) * g, 1); if (w < 0.004) v.add(new THREE.Vector3(Math.cos(ac) * wr - Math.cos(a) * r, Math.sin(ac) * wr - Math.sin(a) * r, 0).normalize().multiplyScalar(1.2 * (1 - w / 0.004))); v.normalize(); }
        nor.push(v.x, v.y, v.z);
      }
    }
    const n = rows.length; for (let k = 0; k < K; k++) for (let j = 0; j < n - 1; j++) { const a = base + k * n + j, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx);
  return g;
}
const latheZ = (pts, material, seg = 56) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg), material); m.rotation.x = Math.PI / 2; return m; };   // profile (r, z), z outward

/** The inner dual wheel, seen from under the truck: dull and dusty (5546), so that no slivers of it glint past the axle. */
const innerSteel = () => once('innerSteel', () => new THREE.MeshStandardMaterial({ name: 'innerWheel', color: 0x55524d, metalness: 0.25, roughness: 0.75, side: THREE.DoubleSide }));

/** Chrome lug-nut covers with domed tops. */
function lugNuts(group, z, radius = 0.088, n = 8) {
  const nut = new THREE.LatheGeometry([[0.0150, -0.012], [0.0150, 0.010], [0.0142, 0.0145], [0.0110, 0.0190], [0.0060, 0.0214], [0, 0.0220]].map(([r, h]) => new THREE.Vector2(r, h)), 20);
  nut.rotateX(Math.PI / 2);
  const m = new THREE.InstancedMesh(nut, TM.chrome(), n);
  const mat = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; mat.makeTranslation(Math.cos(a) * radius, Math.sin(a) * radius, z); m.setMatrixAt(i, mat); }
  group.add(m);
}

/**
 * kind: 'front' | 'rearOuter' | 'rearInner'. Returns group with local +Z = outward face.
 */
export function buildWheel(kind) {
  const S = sharedGeo();
  const wheel = new THREE.Group();
  const spin = new THREE.Group(); wheel.add(spin);
  // tire
  const tread = new THREE.Mesh(S.tread, S.treadMat); tread.rotation.x = Math.PI / 2;
  const sideOut = new THREE.Mesh(S.side, TM.sidewall()); sideOut.rotation.x = Math.PI / 2; // lathe +Y → +Z (outer)
  const sideIn = new THREE.Mesh(S.side, TM.sidewall()); sideIn.rotation.x = -Math.PI / 2; // → -Z (inner)
  for (const m of [tread, sideOut, sideIn]) { m.castShadow = true; m.receiveShadow = true; spin.add(m); }
  // rim: polished barrel seen from outside, rolling over into the lip that seats against the tire bead
  const lipMat = once('rimLip', () => { const m = TM.aluPolished().clone(); m.side = THREE.DoubleSide; m.name = 'rimLip'; return m; });
  spin.add(latheZ([[RIM_R - 0.012, -0.078], [RIM_R - 0.012, -0.030], [RIM_R - 0.010, 0.020], [RIM_R - 0.007, 0.050], [RIM_R - 0.001, 0.063], [RIM_R + 0.006, 0.075], [RIM_R + 0.0125, 0.0865], [RIM_R + 0.0165, 0.0935], [RIM_R + 0.0195, 0.0958], [RIM_R + 0.0225, 0.0950], [RIM_R + 0.0240, 0.0900]], kind === 'rearInner' ? innerSteel() : lipMat, 72));
  const barrelIn = new THREE.Mesh(new THREE.CylinderGeometry(RIM_R - 0.014, RIM_R - 0.014, 0.15, 48, 1, true), kind === 'rearInner' ? innerSteel() : new THREE.MeshStandardMaterial({ color: 0x9a9da0, metalness: 0.8, roughness: 0.4, side: THREE.BackSide }));
  barrelIn.rotation.x = Math.PI / 2; barrelIn.position.z = -0.02; spin.add(barrelIn);

  if (kind === 'front') {
    // the face bulges far out to the hub (1957)
    const face = new THREE.Mesh(wheelFace((r) => { const t = Math.max(0, Math.min(1, (0.210 - r) / 0.098)); return 0.052 + 0.076 * (1 - (1 - t) ** 1.9); }), TM.aluPolished());
    face.castShadow = true; spin.add(face);
    // hub cover: stepped chrome ring, eight lug covers, open centre with the 4x4 hub inside
    spin.add(latheZ([[0.119, 0.100], [0.119, 0.126], [0.116, 0.130], [0.113, 0.131], [0.113, 0.158], [0.1105, 0.1625], [0.105, 0.1645], [0.066, 0.1665], [0.061, 0.1650], [0.0585, 0.1600], [0.056, 0.1200]], TM.chrome()));
    spin.add(latheZ([[0.057, 0.121], [0.046, 0.121], [0.045, 0.137], [0.030, 0.139], [0.028, 0.131], [0, 0.131]], new THREE.MeshStandardMaterial({ name: 'hubCore', color: 0x3a3b3d, metalness: 0.8, roughness: 0.42 }), 40));
    lugNuts(spin, 0.166);
  } else if (kind === 'rearOuter') {
    // deep dish: the face lies far inside the polished barrel, a closed cap with the Ford oval in the middle (2824, 5546)
    const face = new THREE.Mesh(wheelFace((r) => -0.052 + 0.022 * Math.max(0, (r - 0.150) / 0.060) ** 2 + 0.010 * Math.max(0, (0.150 - r) / 0.045)), TM.aluPolished());
    spin.add(face);
    spin.add(latheZ([[0.119, -0.052], [0.119, -0.026], [0.1165, -0.0215], [0.110, -0.0200], [0.0720, -0.0180], [0.0665, -0.0175], [0.0640, -0.0100], [0.0620, 0.0040], [0.0585, 0.0100], [0.0480, 0.0140], [0.0300, 0.0162], [0, 0.0168]], TM.chrome()));
    const oval = new THREE.Mesh(new THREE.PlaneGeometry(0.046, 0.0185), fordOvalMat()); oval.position.z = 0.0178; spin.add(oval);
    lugNuts(spin, -0.0190);
  } else {
    const face = new THREE.Mesh(wheelFace(() => 0.0), innerSteel());
    spin.add(face);
  }
  // brake rotor + caliper (front / rear inner side) visible through holes
  if (kind !== 'rearInner') {
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 40), new THREE.MeshStandardMaterial({ color: 0x5a5856, metalness: 0.7, roughness: 0.55 }));
    rotor.rotation.x = Math.PI / 2; rotor.position.z = kind === 'front' ? -0.03 : -0.17; wheel.add(rotor);
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.07), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, metalness: 0.4, roughness: 0.6 }));
    cal.position.set(-0.17, 0.05, kind === 'front' ? -0.03 : -0.17); wheel.add(cal);
  }
  wheel.userData.spin = spin;
  return wheel;
}

/** The spare lying flat: tire on a plain painted steel wheel, axis up. M = the underbody's matte materials. */
export function spareTire(M) {
  const S = sharedGeo(), g = new THREE.Group();
  for (const [geo, rx] of [[S.tread, 0], [S.side, 0], [S.side, Math.PI]]) { const m = new THREE.Mesh(geo, geo === S.tread ? S.treadMat : M.rubber()); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; g.add(m); }
  const w = new THREE.Mesh(new THREE.LatheGeometry([[0.055, 0.030], [0.120, 0.030], [0.150, 0.010], [0.195, -0.010], [0.205, -0.095], [0.240, -0.100], [0.241, 0.100], [0.205, 0.095]].map(([r, h]) => new THREE.Vector2(r, h)), 40), Object.assign(M.frame().clone(), { side: THREE.DoubleSide, name: 'spareWheel' })); w.castShadow = w.receiveShadow = true; g.add(w);
  return g;
}

/** Place all six wheels. Returns { group, wheels: [...], frontSteer: [...] }. */
export function buildWheels(root) {
  const g = new THREE.Group(); g.name = 'wheels'; root.add(g);
  const wheels = [], frontSteer = [];
  for (const s of [1, -1]) {
    // front (steerable)
    const steer = new THREE.Group(); steer.position.set(D.frontAxleX, D.wheelY, s * D.frontTrackHalf); g.add(steer);
    const wf = buildWheel('front'); if (s < 0) wf.rotation.y = Math.PI; steer.add(wf);
    frontSteer.push(steer); wheels.push(wf);
    // rear duals
    const wo = buildWheel('rearOuter'); wo.position.set(0, D.wheelY, s * D.rearDualOuterZ); if (s < 0) wo.rotation.y = Math.PI; g.add(wo); wheels.push(wo);
    const wi = buildWheel('rearInner'); wi.position.set(0, D.wheelY, s * D.rearDualInnerZ); if (s > 0) wi.rotation.y = Math.PI; g.add(wi); wheels.push(wi);
  }
  return { group: g, wheels, frontSteer };
}
