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
  // ---- tread, axis Y (rotated to Z later): five blocks wide, falling a little toward the shoulders. ROW: the shoulder, [r, y in tyre widths, share of the groove's depth], leaning over and running out 3.5 cm down the sidewall
  const A = Math.PI * 2 / PITCH, ROW = [[TR - 0.0025, LUG_Y, 0.10], [TR - 0.0052, 0.444, 0.94], [TR - 0.0155, 0.486, 0.70], [TR - 0.0380, 0.5035, 0.0]], DEEP = 0.0085, MID = [[TR - 0.0025, -LUG_Y], [TR - 0.0006, -0.2], [TR, 0], [TR - 0.0006, 0.2], [TR - 0.0025, LUG_Y]];
  const N = ROW.map((q, i) => { const a = ROW[Math.max(0, i - 1)], b = ROW[Math.min(ROW.length - 1, i + 1)], dr = b[0] - a[0], dy = (b[1] - a[1]) * TW, l = Math.hypot(dr, dy); return [dy / l, -dr / l]; });
  /** `sides`: where the shoulder has real blocks, so that the outline is toothed (9458, 6271). Elsewhere (between the twin tyres, toward the truck, the spare) it is round and the picture alone shows its grooves. */
  const treadGeo = (sides) => {
    const plain = [1, -1].filter((q) => !sides.includes(q)), far = ROW.slice(1).map(([r, y]) => [r, y]), tuck = [TR - 0.0045, LUG_Y + 0.012], prof = [...(plain.includes(-1) ? far.map(([r, y]) => [r, -y]).reverse() : [[tuck[0], -tuck[1]]]), ...MID, ...(plain.includes(1) ? far : [tuck])];      // tuck: runs on a little under the blocks, whose edge has other corners
    const band = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y * TW)), sides.length ? 90 : 72), bp = band.attributes.position, bu = band.attributes.uv; for (let i = 0; i < bp.count; i++) bu.setY(i, 0.5 + bp.getY(i) / TW);      // the picture lies on band and shoulder in one piece
    if (!sides.length) return band;
    const pos = [], nor = [], uv = [], idx = [];
    const lug = (sd, k) => {      // turned so that its groove lies on the one in the picture. The two sides are each other turned over, not mirrored: both wind the same way
      const at = (f, i, deep, n) => { const [r, y, d] = ROW[i], [nr, ny] = N[i], a = (k + f + 0.018 + (y - LUG_Y) * 2.2) * A * sd, c = Math.cos(a), s = Math.sin(a), R = r - (deep ? DEEP * d * nr : 0), Y = y * TW - (deep ? DEEP * d * ny : 0); pos.push(R * c, sd * Y, R * s); if (n) nor.push(-s * n * sd, 0, c * n * sd); else nor.push(nr * c, sd * ny, nr * s); uv.push(0.25 - a / (Math.PI * 2), 0.5 + sd * y); };
      const strip = (f0, d0, f1, d1, n) => { const b = pos.length / 3; for (let i = 0; i < ROW.length; i++) { at(f0, i, d0, n); at(f1, i, d1, n); } for (let i = 0; i + 1 < ROW.length; i++) { const q = b + i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } };
      strip(0.20, 0, 1.0, 0, 0); strip(0.015, 1, 0.185, 1, 0); strip(0.185, 1, 0.20, 0, -1); strip(0, 0, 0.015, 1, 1);
    };
    for (const sd of sides) for (let k = 0; k < PITCH; k++) lug(sd, k);
    const lugs = new THREE.BufferGeometry(); lugs.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lugs.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); lugs.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); lugs.setIndex(idx);
    return mergeGeometries([band, lugs]);
  };
  // ---- sidewall lathe (one side, +Y). Profile (r, y): a raised ring just under the lugs and one by the rim
  const prof = [
    [TR - 0.0375, TW * 0.5030], [TR - 0.0420, TW * 0.5050], [TR - 0.0430, TW * 0.5150], [TR - 0.0465, TW * 0.5155], [TR - 0.0480, TW * 0.5070], [0.310, TW * 0.5010], [0.296, TW * 0.4910], [0.283, TW * 0.4770],
    [0.2720, TW * 0.4620], [0.2700, TW * 0.4665], [0.2665, TW * 0.4625], [0.2645, TW * 0.4500], [0.2560, TW * 0.4330], [0.2490, TW * 0.4150], [0.2440, TW * 0.3960], [0.2410, TW * 0.360],
  ];
  const sideGeo = (P0, seg) => { const side = new THREE.LatheGeometry(P0.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    const P = side.attributes.position, w = side.attributes.uv;      // u around, v radial (for sidewall lettering)
    for (let i = 0; i < P.count; i++) w.setY(i, (Math.hypot(P.getX(i), P.getZ(i)) - (RIM_R + 0.006)) / (TR - RIM_R - 0.006)); return side; };
  // the far sides (toward the truck, between the twins, the spare) keep the outline without its fine rings
  shared = { tread: { front: treadGeo([1]), rearOuter: treadGeo([1, -1]), rearInner: treadGeo([]) }, treadMat, side: sideGeo(prof, 84), far: sideGeo([0, 2, 4, 6, 9, 12, 15].map((i) => prof[i]), 60) };
  return shared;
}

/**
 * Forged DRW wheel face with FIVE oval windows (1957, 9458, 2824): a smooth dish z = depthFn(r) between
 * r0 and r1. Each 72° sector is a mesh that wraps its window, so the windows have true rounded, rolled edges. K: a multiple of 8, or the sector's corners stay open.
 */
function wheelFace(depthFn, { r0 = 0.105, r1 = RIM_R - 0.006, wr = 0.158, wh = 0.0215, wa = 0.265, hollow = 0, K = 72, rows = [-0.012, -0.006, 0, 0.0015, 0.004, 0.06, 0.13, 0.25, 0.45, 0.70, 1] } = {}) {
  const pos = [], nor = [], idx = [], half = Math.PI / 5, v = new THREE.Vector3(), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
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

const hubDrum = () => once('hubDrum', () => new THREE.MeshStandardMaterial({ name: 'hubDrum', color: 0x141414, roughness: 0.92 }));
/** The inner dual wheel, seen from under the truck: dull and dusty (5546), so that no slivers of it glint past the axle. */
const innerSteel = () => once('innerSteel', () => new THREE.MeshStandardMaterial({ name: 'innerWheel', color: 0x55524d, metalness: 0.25, roughness: 0.75, side: THREE.DoubleSide }));

/** Chrome lug covers. Front: low domes, each in a round pressed cup (6271, 2772). Rear: plain domes 27 mm across on the flat of the cap (2824, 9458). */
const CUP = [[0.0212, -0.0012], [0.0204, 0.0008], [0.0190, 0.0011], [0.0158, -0.0008], [0.0146, -0.0006], [0.0143, 0.0070], [0.0135, 0.0098], [0.0110, 0.0115], [0.0055, 0.0122], [0, 0.0124]], DOME = [[0.0135, -0.0010], [0.0134, 0.0062], [0.0125, 0.0092], [0.0100, 0.0113], [0.0055, 0.0122], [0, 0.0124]];
function lugNuts(group, z, radius, prof, chrome = TM.chrome(), n = 8) {
  const nut = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), 18);
  nut.rotateX(Math.PI / 2);
  const m = new THREE.InstancedMesh(nut, chrome, n); m.name = 'lugCovers';
  const mat = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; mat.makeTranslation(Math.cos(a) * radius, Math.sin(a) * radius, z); m.setMatrixAt(i, mat); }
  group.add(m);
}
/** Closed cap over the rear hub: one flat chrome disc whose edge falls away in a soft wave, a little further out at every lug cover, and a dished middle with the Ford oval, 1 cm deeper than the flat (measured on 9458 and 2824). z: height of the flat. */
function rearCap(z) {
  const NA = 96, R = [0.1257, 0.1244, 0.1228, 0.1208, 0.1184, 0.1156, 0.1124, 0.1080, 0.0960, 0.0770, 0.0745, 0.0715, 0.0685, 0.0660, 0.0635, 0.0420, 0.0200], sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const H = (r, a) => z - 0.0095 * sm(0.1130 - 0.0040 * Math.cos(8 * a), 0.1290, r) - 0.0110 * sm(0.0765, 0.0640, r) + 0.0022 * (1 - (r / 0.064) ** 2) * (r < 0.064 ? 1 : 0);
  const pos = [], idx = [], M = R.length; R.forEach((r, j) => { for (let i = 0; i < NA; i++) { const a = i / NA * Math.PI * 2; pos.push(Math.cos(a) * r, Math.sin(a) * r, H(r, a)); } });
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
  const tread = new THREE.Mesh(S.tread[kind], S.treadMat); tread.rotation.x = Math.PI / 2;
  const sideOut = new THREE.Mesh(kind === 'rearInner' ? S.far : S.side, TM.sidewall()); sideOut.rotation.x = Math.PI / 2; // lathe +Y → +Z (outer)
  const sideIn = new THREE.Mesh(S.far, TM.sidewall()); sideIn.rotation.x = -Math.PI / 2; // → -Z (inner)
  for (const m of [tread, sideOut, sideIn]) { m.castShadow = true; m.receiveShadow = true; spin.add(m); }
  // rim: a flange that seats against the tyre bead; behind it the front wheel's face begins. The rear wheel is one smooth satin bowl: the face turns
  // into the wall with a 2 cm radius, two soft shoulders of 3 mm, one near the face and one 2 cm behind the lip (9458, 2824, 0232)
  const flange = [[RIM_R + 0.0125, 0.0865], [RIM_R + 0.0165, 0.0935], [RIM_R + 0.0195, 0.0958], [RIM_R + 0.0225, 0.0950], [RIM_R + 0.0240, 0.0900]];
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const barrel = {
    front: () => [[RIM_R - 0.006, 0.060], [RIM_R - 0.005, 0.0740], [RIM_R + 0.002, 0.0765], [RIM_R + 0.0085, 0.0790], [RIM_R + 0.0110, 0.0825]],
    rearOuter: () => [...[0, 0.22, 0.45, 0.70, 1].map((t) => [0.1760 + 0.0180 * Math.sin(t * 1.4), -0.0520 + 0.0180 * (1 - Math.cos(t * 1.4))]), ...[-0.028, -0.020, -0.016, -0.012, -0.008, -0.004, 0.004, 0.026, 0.046, 0.050, 0.054, 0.058, 0.062, 0.066, 0.071, 0.077, 0.0820].map((z) => [0.1945 + 0.17 * (z + 0.034) + 0.0030 * sm(-0.019, -0.005, z) + 0.0030 * sm(0.047, 0.061, z) + 0.0062 * Math.max(0, (z - 0.060) / 0.022) ** 1.6, z])],
    rearInner: () => [[RIM_R - 0.012, -0.078], [RIM_R - 0.010, 0.020], [RIM_R - 0.001, 0.063], [RIM_R + 0.006, 0.075]],
  }[kind]();
  spin.add(latheZ([...barrel, ...flange], kind === 'rearInner' ? innerSteel() : kind === 'front' ? TM.aluPolishedDS() : TM.wheelBowl(), kind === 'rearInner' ? 56 : 80));
  const barrelIn = new THREE.Mesh(new THREE.CylinderGeometry(RIM_R - 0.014, RIM_R - 0.014, kind === 'rearOuter' ? 0.045 : 0.15, 48, 1, true), kind === 'rearInner' ? innerSteel() : once('barrelIn', () => new THREE.MeshStandardMaterial({ name: 'barrelIn', color: 0x9a9da0, metalness: 0.8, roughness: 0.4, side: THREE.BackSide })));
  barrelIn.rotation.x = Math.PI / 2; barrelIn.position.z = kind === 'rearOuter' ? -0.080 : -0.02; spin.add(barrelIn);

  if (kind === 'front') {
    // the face bulges out to the hub and ends only 1.5 cm behind the flange; big D-shaped windows (6271, 2772, 9458)
    const face = new THREE.Mesh(wheelFace((r) => { const t = Math.max(0, Math.min(1, (0.212 - r) / 0.095)); return 0.0745 + 0.0525 * (1 - (1 - t) ** 1.75) + 0.0040 * Math.max(0, 1 - Math.abs(r - 0.1225) / 0.0045); }, { r1: 0.2125, wr: 0.1660, wh: 0.0275, wa: 0.305, hollow: 0.0085 }), TM.aluPolished());
    face.castShadow = true; spin.add(face);
    // dull black drum between the face and the hub cover; the cover is one thick chrome ring with rounded edges and a wide smooth bore
    spin.add(latheZ([[0.1185, 0.112], [0.1185, 0.171]], hubDrum(), 48));
    spin.add(latheZ([[0.112, 0.1670], [0.1235, 0.1670], [0.1258, 0.1685], [0.1265, 0.1715], [0.1265, 0.1850], [0.1250, 0.1925], [0.1210, 0.1980], [0.1150, 0.2005], [0.1060, 0.2010], [0.0760, 0.2010], [0.0690, 0.1995], [0.0645, 0.1950], [0.0622, 0.1880], [0.0615, 0.1700]], TM.chrome(), 72));
    spin.add(latheZ([[0.0615, 0.1702], [0.0596, 0.1690], [0.0590, 0.1250]], once('hubBore', () => new THREE.MeshStandardMaterial({ name: 'hubBore', color: 0x1a1a1a, metalness: 0.4, roughness: 0.45 })), 48));      // the chrome goes 3 cm down, then the dark hub begins (6271)
    spin.add(latheZ([[0.0612, 0.126], [0.050, 0.126], [0.049, 0.148], [0.032, 0.150], [0.030, 0.141], [0, 0.141]], once('hubCore', () => new THREE.MeshStandardMaterial({ name: 'hubCore', color: 0x2c2b2a, metalness: 0.7, roughness: 0.5 })), 40));
    lugNuts(spin, 0.2010, 0.0945, CUP);
  } else if (kind === 'rearOuter') {
    // deep dish: the face lies far inside the bowl, a closed cap with the Ford oval stands on a dark drum in the middle (2824, 9458)
    const face = new THREE.Mesh(wheelFace((r) => -0.052 + 0.010 * Math.max(0, (0.150 - r) / 0.045), { r1: 0.1770, wr: 0.1530, wh: 0.0200, wa: 0.270, K: 64 }), TM.wheelBowl());
    spin.add(face); const CZ = -0.0020;
    spin.add(new THREE.Mesh(rearCap(CZ), TM.capChrome()), latheZ([[0.1190, -0.050], [0.1190, CZ - 0.012]], hubDrum(), 48));
    const oval = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.0233), fordOvalMat()); oval.position.z = CZ - 0.0084; spin.add(oval);
    lugNuts(spin, CZ, 0.1010, DOME, TM.capChrome());
  } else {
    const face = new THREE.Mesh(wheelFace(() => 0.0, { K: 32, rows: [-0.012, 0, 0.13, 1] }), innerSteel());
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
  for (const [geo, rx] of [[S.tread.rearInner, 0], [S.far, 0], [S.far, Math.PI]]) { const m = new THREE.Mesh(geo, geo === S.tread.rearInner ? S.treadMat : M.rubber()); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; g.add(m); }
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
