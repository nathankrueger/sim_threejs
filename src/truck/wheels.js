// Wheels: Michelin LTX LT245/75R17 tires on 17" polished-aluminum DRW wheels.
// Front singles (domed face, black drum, thick chrome hub ring), rear duals (outer: stepped deep dish +
// lobed chrome cap; inner: reversed). Each wheel exposes a `spin` group that
// rotates about the axle (for driving later) and a `steer` group (fronts).
import * as THREE from 'three';
import { D } from './dims.js';
import { TM, fordOvalMat } from './mats.js';
import { generateSet } from '../core/textures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TR = D.tire.radius, TW = D.tire.width;
const RIM_R = 0.216;
let shared = null;
const made = {}, once = (k, f) => (made[k] ||= f());

const PITCH = 60, LUG_Y = 0.352;                                // blocks round the tyre (4.2 cm each: 0232, 6271); where the shoulder lugs begin, in tyre widths from the middle
/** Tread of a Michelin LTX A/T2, ten blocks of the round per tile: five rows, zigzag grooves between them, cross grooves, thin wavy sipes, neighbouring rows half a block apart (6271, 0232). */
const treadTiles = () => {
  const GR = [-0.215, -0.072, 0.072, 0.215], zig = (u, k) => 0.015 * (Math.abs(((u * 10 + k * 0.5) % 1) * 2 - 1) * 2 - 1), cl = (x) => Math.min(1, Math.max(0, x));
  return generateSet('treadAT2', 1024, 512, (u, v) => {
    const y = 0.5 - v; let row = 0, dg = 1; GR.forEach((g, k) => { const z = g + zig(u, k); if (y > z) row = k + 1; dg = Math.min(dg, Math.abs(y - z)); });                        // y, dg: in tyre widths
    const mid = [-0.32, -0.143, 0, 0.143, 0.32][row], p = u * 10 + (row % 2) * 0.5 + (y - mid) * [2.2, 1.6, -1.6, 1.6, 2.2][row] + 0.05 * Math.sin((y - mid) * 40), f = ((p % 1) + 1) % 1, dc = Math.min(f, 1 - f) * 0.171;      // distance to the cross groove, in tyre widths
    const g1 = cl((dg - 0.0165) / 0.006), g2 = cl((dc - 0.0105) / 0.006); let h = Math.min(g1, g2);
    for (const c of [0.34, 0.66]) { const d = Math.abs(f - c - 0.0075 * Math.sin((y - mid) * 150 + c * 9)) * 0.171; if (d < 0.0024) h = Math.min(h, 0.80); }
    const t = 10 + 38 * h ** 1.4; return [t, t * 0.96, t * 0.915, h, 0.94];
  }, { normalStrength: 7, roughness: false });
};
function sharedGeo() {
  if (shared) return shared;
  const T = treadTiles(); for (const t of [T.map, T.normalMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(PITCH / 10, 1); t.anisotropy = 16; t.needsUpdate = true; }
  const treadMat = new THREE.MeshStandardMaterial({ name: 'tyreTread', roughness: 0.94, map: T.map, normalMap: T.normalMap, normalScale: new THREE.Vector2(1.1, 1.1) });
  // ---- tread band, axis Y (rotated to Z later): five blocks wide, falling a little toward the shoulders
  const band = new THREE.LatheGeometry([[TR - 0.0025, -LUG_Y], [TR - 0.0006, -0.2], [TR, 0], [TR - 0.0006, 0.2], [TR - 0.0025, LUG_Y]].map(([r, y]) => new THREE.Vector2(r, y * TW)), 120);
  // ---- shoulder lugs, both sides: real blocks, so the outline is toothed (9458, 6271). They lean over the shoulder and run out 3.5 cm down the sidewall
  const pos = [], nor = [], uv = [], idx = [], A = Math.PI * 2 / PITCH, ROW = [[TR - 0.0025, LUG_Y, 0.10], [TR - 0.0050, 0.442, 0.94], [TR - 0.0105, 0.476, 0.80], [TR - 0.0230, 0.496, 0.45], [TR - 0.0380, 0.5035, 0.0]], DEEP = 0.0085;       // [r, y in tyre widths, share of the groove's depth]; turned and mapped so that their grooves and sipes carry on those of the picture on the band
  const N = ROW.map((q, i) => { const a = ROW[Math.max(0, i - 1)], b = ROW[Math.min(ROW.length - 1, i + 1)], dr = b[0] - a[0], dy = (b[1] - a[1]) * TW, l = Math.hypot(dr, dy); return [dy / l, -dr / l]; });
  const lug = (sd, k) => {
    const at = (f, i, deep, n) => { const [r, y, d] = ROW[i], [nr, ny] = N[i], a = (k + f + 0.066 + (y - LUG_Y) * 2.2) * A * sd, c = Math.cos(a), s = Math.sin(a), R = r - (deep ? DEEP * d * nr : 0), Y = y * TW - (deep ? DEEP * d * ny : 0); pos.push(R * c, sd * Y, R * s); if (n) nor.push(-s * n * sd, 0, c * n * sd); else nor.push(nr * c, sd * ny, nr * s); uv.push(0.25 - a / (Math.PI * 2), 0.5 + sd * y); };
    const strip = (f0, d0, f1, d1, n) => { const b = pos.length / 3; for (let i = 0; i < ROW.length; i++) { at(f0, i, d0, n); at(f1, i, d1, n); } for (let i = 0; i + 1 < ROW.length; i++) { const q = b + i * 2; if (sd > 0) idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } };
    strip(0.20, 0, 1.0, 0, 0); strip(0.015, 1, 0.185, 1, 0); strip(0.185, 1, 0.20, 0, -1); strip(0, 0, 0.015, 1, 1);
  };
  for (const sd of [1, -1]) for (let k = 0; k < PITCH; k++) lug(sd, k);
  const lugs = new THREE.BufferGeometry(); lugs.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lugs.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); lugs.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); lugs.setIndex(idx);
  const tread = mergeGeometries([band, lugs]);
  // ---- sidewall lathe (one side, +Y). Profile (r, y): a raised ring just under the lugs and one by the rim
  const prof = [
    [TR - 0.0375, TW * 0.5030], [TR - 0.0420, TW * 0.5050], [TR - 0.0430, TW * 0.5150], [TR - 0.0465, TW * 0.5155], [TR - 0.0480, TW * 0.5070], [0.310, TW * 0.5010], [0.296, TW * 0.4910], [0.283, TW * 0.4770],
    [0.2720, TW * 0.4620], [0.2700, TW * 0.4665], [0.2665, TW * 0.4625], [0.2645, TW * 0.4500], [0.2560, TW * 0.4330], [0.2490, TW * 0.4150], [0.2440, TW * 0.3960], [0.2410, TW * 0.360],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const side = new THREE.LatheGeometry(prof, 84);
  // custom UVs: u around, v radial (for sidewall lettering)
  const P = side.attributes.position, w = side.attributes.uv;
  for (let i = 0; i < P.count; i++) w.setY(i, (Math.hypot(P.getX(i), P.getZ(i)) - (RIM_R + 0.006)) / (TR - RIM_R - 0.006));
  shared = { tread, treadMat, side };
  return shared;
}

/**
 * Forged DRW wheel face with FIVE oval windows (1957, 9458, 2824): a smooth dish z = depthFn(r) between
 * r0 and r1. Each 72° sector is a mesh that wraps its window, so the windows have true rounded, rolled edges.
 */
function wheelFace(depthFn, { r0 = 0.105, r1 = RIM_R - 0.006, wr = 0.158, wh = 0.0215, wa = 0.265, hollow = 0, K = 72 } = {}) {
  const pos = [], nor = [], idx = [], half = Math.PI / 5, rows = [-0.012, -0.006, 0, 0.0015, 0.004, 0.06, 0.13, 0.25, 0.45, 0.70, 1], v = new THREE.Vector3(), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const H = (x, y, ac) => { const r = Math.hypot(x, y); if (!hollow) return depthFn(r); let a = Math.atan2(y, x) - ac; a = Math.atan2(Math.sin(a), Math.cos(a)); return depthFn(r) - hollow * sm(wr - wh - 0.016, wr - 0.004, r) * (1 - sm(wa * 0.78, wa * 1.52, Math.abs(a))); };      // the hollow the window is pressed in runs out to the rim (6271, 2772)
  for (let q = 0; q < 5; q++) {
    const ac = q * 2 * half + Math.PI / 2, base = pos.length / 3;
    for (let k = 0; k <= K; k++) {
      const t = k / K * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), pw = (x, e) => Math.sign(x) * Math.abs(x) ** e;
      const ha = wa * pw(c, 0.62) * (hollow && s < 0 ? 1 + 0.10 * s : 1), hr = wr + wh * pw(s, hollow && s < 0 ? 0.80 : 0.62);       // rounded window in (angle, radius); the front ones are D-shaped, their straight side toward the rim
      const f = 1 / Math.max(Math.abs(c), Math.abs(s)), ba = half * c * f, br = wr + (s > 0 ? r1 - wr : wr - r0) * s * f;   // matching point on the sector's border
      for (const w of rows) {
        const e = w < 0 ? 0 : w <= 0.004 ? w / 0.004 * 0.03 : w, a = ac + ha + (ba - ha) * e, r = hr + (br - hr) * e, dep = w < 0 ? w : w <= 0.004 ? -0.0035 * (1 - w / 0.004) ** 2 : 0, x = Math.cos(a) * r, y = Math.sin(a) * r;
        pos.push(x, y, H(x, y, ac) + dep);
        if (w < 0) { v.set(Math.cos(ac) * wr - x, Math.sin(ac) * wr - y, 0).normalize(); } else { const h = 6e-4; v.set(-(H(x + h, y, ac) - H(x - h, y, ac)) / (2 * h), -(H(x, y + h, ac) - H(x, y - h, ac)) / (2 * h), 1); if (w < 0.004) v.add(new THREE.Vector3(Math.cos(ac) * wr - x, Math.sin(ac) * wr - y, 0).normalize().multiplyScalar(0.7 * (1 - w / 0.004))); v.normalize(); }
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

/** Chrome lug covers: low domes, each in a round pressed cup (6271, 2772, 9458). */
function lugNuts(group, z, radius, n = 8) {
  const nut = new THREE.LatheGeometry([[0.0212, -0.0012], [0.0204, 0.0008], [0.0190, 0.0011], [0.0176, 0.0002], [0.0158, -0.0008], [0.0146, -0.0006], [0.0143, 0.0070], [0.0137, 0.0094], [0.0122, 0.0110], [0.0098, 0.0117], [0.0050, 0.0122], [0, 0.0124]].map(([r, h]) => new THREE.Vector2(r, h)), 20);
  nut.rotateX(Math.PI / 2);
  const m = new THREE.InstancedMesh(nut, TM.chrome(), n); m.name = 'lugCovers';
  const mat = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; mat.makeTranslation(Math.cos(a) * radius, Math.sin(a) * radius, z); m.setMatrixAt(i, mat); }
  group.add(m);
}
/** Closed cap over the rear hub: a flat ring that reaches out in a lobe round every lug cover, lower between them, and a domed middle with the Ford oval (9458, 2824). */
function rearCap(z) {
  const NA = 144, R = [0.1255, 0.1250, 0.1225, 0.1190, 0.1150, 0.1110, 0.1070, 0.1030, 0.0985, 0.0930, 0.0860, 0.0745, 0.0720, 0.0700, 0.0680, 0.0650, 0.0620, 0.0590, 0.0480, 0.0300, 0.0120], sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const H = (r, a) => { const p = Math.PI / 8, d = Math.abs((((a % (2 * p)) + 2 * p) % (2 * p)) - p), e = Math.min(r - 0.0930, Math.hypot(r * Math.cos(d) - 0.1000, r * Math.sin(d)) - 0.0225); return z - 0.0100 * sm(-0.0010, 0.0085, e) - 0.0150 * sm(0.1215, 0.1258, r) ** 2 - 0.0035 * (sm(0.0760, 0.0725, r) - sm(0.0690, 0.0655, r)) + 0.0150 * sm(0.0690, 0.0590, r) + 0.0045 * (1 - (r / 0.062) ** 2) * (r < 0.062 ? 1 : 0); };
  const pos = [], idx = [], M = R.length; for (const r of R) for (let i = 0; i < NA; i++) { const a = i / NA * Math.PI * 2; pos.push(Math.cos(a) * r, Math.sin(a) * r, H(r, a)); }
  const c = pos.length / 3; pos.push(0, 0, H(0, 0)); for (let j = 0; j + 1 < M; j++) for (let i = 0; i < NA; i++) { const n = (i + 1) % NA, a = j * NA + i, b = j * NA + n; idx.push(a, b, a + NA, b, b + NA, a + NA); } for (let i = 0; i < NA; i++) idx.push((M - 1) * NA + i, (M - 1) * NA + (i + 1) % NA, c);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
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
  // rim: polished flange that seats against the tyre bead; behind it the front wheel's face begins, the rear one's barrel goes down in steps (0232, 9458)
  const lipMat = TM.aluPolishedDS();
  const flange = [[RIM_R + 0.0125, 0.0865], [RIM_R + 0.0165, 0.0935], [RIM_R + 0.0195, 0.0958], [RIM_R + 0.0225, 0.0950], [RIM_R + 0.0240, 0.0900]];
  const barrel = {
    front: [[RIM_R - 0.006, 0.060], [RIM_R - 0.005, 0.0740], [RIM_R + 0.002, 0.0765], [RIM_R + 0.0085, 0.0790], [RIM_R + 0.0110, 0.0825]],
    rearOuter: [[0.176, -0.055], [0.1830, -0.0520], [0.1870, -0.0440], [0.1890, -0.0300], [0.1905, -0.0180], [0.1935, -0.0165], [0.1958, -0.0175], [0.1970, -0.0150], [0.1985, 0.0020], [0.2005, 0.0200], [0.2035, 0.0212], [0.2065, 0.0204], [0.2085, 0.0225], [0.2100, 0.0400], [0.2115, 0.0580], [0.2145, 0.0592], [0.2165, 0.0600], [0.2180, 0.0640], [0.2215, 0.0750], [0.2255, 0.0790]],
    rearInner: [[RIM_R - 0.012, -0.078], [RIM_R - 0.012, -0.030], [RIM_R - 0.010, 0.020], [RIM_R - 0.007, 0.050], [RIM_R - 0.001, 0.063], [RIM_R + 0.006, 0.075]],
  }[kind];
  spin.add(latheZ([...barrel, ...flange], kind === 'rearInner' ? innerSteel() : lipMat, 80));
  const barrelIn = new THREE.Mesh(new THREE.CylinderGeometry(RIM_R - 0.014, RIM_R - 0.014, kind === 'rearOuter' ? 0.045 : 0.15, 48, 1, true), kind === 'rearInner' ? innerSteel() : once('barrelIn', () => new THREE.MeshStandardMaterial({ name: 'barrelIn', color: 0x9a9da0, metalness: 0.8, roughness: 0.4, side: THREE.BackSide })));
  barrelIn.rotation.x = Math.PI / 2; barrelIn.position.z = kind === 'rearOuter' ? -0.080 : -0.02; spin.add(barrelIn);

  if (kind === 'front') {
    // the face bulges out to the hub and ends only 1.5 cm behind the flange; big D-shaped windows (6271, 2772, 9458)
    const face = new THREE.Mesh(wheelFace((r) => { const t = Math.max(0, Math.min(1, (0.212 - r) / 0.095)); return 0.0745 + 0.0525 * (1 - (1 - t) ** 1.75) + 0.0040 * Math.max(0, 1 - Math.abs(r - 0.1225) / 0.0045); }, { r1: 0.2125, wr: 0.1660, wh: 0.0275, wa: 0.305, hollow: 0.0085 }), TM.aluPolished());
    face.castShadow = true; spin.add(face);
    // dull black drum between the face and the hub cover; the cover is one thick chrome ring with rounded edges and a wide smooth bore
    spin.add(latheZ([[0.1185, 0.112], [0.1185, 0.171]], once('hubDrum', () => new THREE.MeshStandardMaterial({ name: 'hubDrum', color: 0x141414, roughness: 0.92 })), 48));
    spin.add(latheZ([[0.112, 0.1670], [0.1235, 0.1670], [0.1258, 0.1685], [0.1265, 0.1715], [0.1265, 0.1850], [0.1250, 0.1925], [0.1210, 0.1980], [0.1150, 0.2005], [0.1060, 0.2010], [0.0760, 0.2010], [0.0690, 0.1995], [0.0645, 0.1950], [0.0622, 0.1880], [0.0615, 0.1700]], TM.chrome(), 72));
    spin.add(latheZ([[0.0615, 0.1702], [0.0596, 0.1690], [0.0590, 0.1250]], once('hubBore', () => new THREE.MeshStandardMaterial({ name: 'hubBore', color: 0x1a1a1a, metalness: 0.4, roughness: 0.45 })), 48));      // the chrome goes 3 cm down, then the dark hub begins (6271)
    spin.add(latheZ([[0.0612, 0.126], [0.050, 0.126], [0.049, 0.148], [0.032, 0.150], [0.030, 0.141], [0, 0.141]], once('hubCore', () => new THREE.MeshStandardMaterial({ name: 'hubCore', color: 0x2c2b2a, metalness: 0.7, roughness: 0.5 })), 40));
    lugNuts(spin, 0.2010, 0.0945);
  } else if (kind === 'rearOuter') {
    // deep dish: the face lies far inside the stepped barrel, a closed cap with the Ford oval in the middle (2824, 9458)
    const face = new THREE.Mesh(wheelFace((r) => -0.052 + 0.010 * Math.max(0, (0.150 - r) / 0.045), { r1: 0.1830, wr: 0.1530, wh: 0.0200, wa: 0.270 }), TM.aluPolished());
    spin.add(face);
    spin.add(new THREE.Mesh(rearCap(-0.0160), TM.chrome()));
    const oval = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.0233), fordOvalMat()); oval.position.z = 0.0038; spin.add(oval);
    lugNuts(spin, -0.0160, 0.1000);
  } else {
    const face = new THREE.Mesh(wheelFace(() => 0.0, { K: 40 }), innerSteel());
    spin.add(face);
  }
  // brake rotor + caliper (front / rear inner side) visible through holes
  if (kind !== 'rearInner') {
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 40), once('rotor', () => new THREE.MeshStandardMaterial({ name: 'rotor', color: 0x35322f, metalness: 0.5, roughness: 0.65 })));
    rotor.rotation.x = Math.PI / 2; rotor.position.z = kind === 'front' ? -0.03 : -0.17; wheel.add(rotor);
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.07), once('caliper', () => new THREE.MeshStandardMaterial({ name: 'caliper', color: 0x2b2b2b, metalness: 0.4, roughness: 0.6 })));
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
