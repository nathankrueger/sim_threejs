// Wheels: Michelin LTX LT245/75R17 tires on 17" polished-aluminum DRW wheels.
// Front singles (domed face + big chrome hub), rear duals (outer: deep dish +
// chrome center cap; inner: reversed). Each wheel exposes a `spin` group that
// rotates about the axle (for driving later) and a `steer` group (fronts).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { D } from './dims.js';
import { TM } from './mats.js';
import { tireTread } from '../core/textures.js';

const TR = D.tire.radius, TW = D.tire.width;
const RIM_R = 0.216;
let shared = null;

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
    [0.31, TW * 0.505], [0.275, TW * 0.495], [0.245, TW * 0.47], [0.228, TW * 0.44], [RIM_R + 0.006, TW * 0.415],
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

/** Polished DRW wheel face: disc with 8 round hand holes, dished by profile fn(r)->depth. */
function wheelFace(depthFn, { holeR = 0.03, holeRing = 0.14, center = 0.088 } = {}) {
  const sh = new THREE.Shape();
  sh.absarc(0, 0, RIM_R - 0.006, 0, Math.PI * 2, false);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const h = new THREE.Path(); h.absarc(Math.cos(a) * holeRing, Math.sin(a) * holeRing, holeR, 0, Math.PI * 2, true); sh.holes.push(h);
  }
  const c = new THREE.Path(); c.absarc(0, 0, center, 0, Math.PI * 2, true); sh.holes.push(c);
  let g = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 28 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)); p.setZ(i, p.getZ(i) + depthFn(r)); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);
  g.computeVertexNormals();
  return g;
}

function lugNuts(group, z, radius = 0.1, n = 8) {
  const nut = new THREE.CylinderGeometry(0.0145, 0.0145, 0.03, 6);
  nut.rotateX(Math.PI / 2);
  const m = new THREE.InstancedMesh(nut, TM.chrome(), n);
  const mat = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; mat.makeTranslation(Math.cos(a) * radius, Math.sin(a) * radius, z); m.setMatrixAt(i, mat); }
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
  // rim barrel (polished outer lip, painted inner barrel)
  const barrelProf = [[RIM_R + 0.008, -0.082], [RIM_R - 0.004, -0.078], [RIM_R - 0.012, -0.07], [RIM_R - 0.012, 0.02], [RIM_R - 0.006, 0.07], [RIM_R + 0.006, 0.074], [RIM_R + 0.016, 0.08], [RIM_R + 0.012, 0.086]].map(([r, y]) => new THREE.Vector2(r, y));
  const barrel = new THREE.Mesh(new THREE.LatheGeometry(barrelProf, 64), TM.aluPolished());
  barrel.rotation.x = Math.PI / 2; spin.add(barrel);
  const barrelIn = new THREE.Mesh(new THREE.CylinderGeometry(RIM_R - 0.014, RIM_R - 0.014, 0.15, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x9a9da0, metalness: 0.8, roughness: 0.4, side: THREE.BackSide }));
  barrelIn.rotation.x = Math.PI / 2; spin.add(barrelIn);

  if (kind === 'front') {
    // domed face pushed outward toward the hub
    const face = new THREE.Mesh(wheelFace((r) => 0.03 + 0.042 * (1 - Math.min(1, (r - 0.088) / 0.12)) ** 1.4, { holeRing: 0.142 }), TM.aluPolished());
    face.position.z = 0.04; spin.add(face);
    // big chrome front hub (4x4 hub) + lugs
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.086, 0.07, 40), TM.chrome());
    hub.rotation.x = Math.PI / 2; hub.position.z = 0.135; spin.add(hub);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.078, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), TM.chrome());
    dome.rotation.x = Math.PI / 2; dome.scale.set(1, 0.35, 1); dome.position.z = 0.17; spin.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 10, 48), TM.chrome());
    ring.position.z = 0.115; spin.add(ring);
    lugNuts(spin, 0.122, 0.1);
  } else if (kind === 'rearOuter') {
    // deep dish: face sits inboard; chrome center cap protrudes
    const face = new THREE.Mesh(wheelFace((r) => -0.05 + 0.03 * (1 - Math.min(1, (r - 0.088) / 0.12)), { holeRing: 0.14 }), TM.aluPolished());
    face.position.z = 0.02; spin.add(face);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.09, 40), TM.chrome());
    cap.rotation.x = Math.PI / 2; cap.position.z = 0.04; spin.add(cap);
    const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), TM.chrome());
    capDome.rotation.x = Math.PI / 2; capDome.scale.set(1, 0.3, 1); capDome.position.z = 0.085; spin.add(capDome);
    lugNuts(spin, 0.012, 0.112);
    // dually inner lip ring visible through holes
    const ringIn = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.01, 8, 48), TM.aluPolished());
    ringIn.position.z = -0.02; spin.add(ringIn);
  } else {
    const face = new THREE.Mesh(wheelFace((r) => 0.0, { holeRing: 0.14 }), new THREE.MeshStandardMaterial({ color: 0xb8bbbe, metalness: 0.9, roughness: 0.3 }));
    face.position.z = 0.0; spin.add(face);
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
