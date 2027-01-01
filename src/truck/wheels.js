// Wheels: Michelin LTX LT245/75R17 tires on 17" polished-aluminum DRW wheels.
// Front singles (thick forged cone, chrome drum and hub ring in one), rear duals (outer: deep bowl +
// round chrome cap; inner: reversed). Each wheel exposes a `spin` group that
// rotates about the axle (for driving later) and a `steer` group (fronts).
import * as THREE from 'three';
import { D, mono } from './dims.js';
import { TM, fordOvalMat } from './mats.js';
import { farSet } from '../core/textures.js';
import { treadLine } from '../core/recipes.js';
import { mergeGeometries } from '../core/geomfast.js';

const TR = D.tire.radius, TW = D.tire.width;
const RIM_R = 0.216;
let shared = null;
const made = {}, once = (k, f) => (made[k] ||= f());

const PITCH = 60, LUG_Y = 0.352;                                // blocks round the tyre (4.2 cm each: 0232, 6271); where the shoulder lugs begin, in tyre widths from the middle
const TURN = 0.09;                                              // the inner half of the tread stands this far on, in pitches (0232)
const treadTiles = () => farSet('treadLTX', 1024, 512, 'tread', [TURN], { roughness: false });
function sharedGeo() {
  if (shared) return shared;
  const T = treadTiles(); for (const t of [T.map, T.normalMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(PITCH / 10, 1); t.anisotropy = 16; t.needsUpdate = true; }
  const treadMat = new THREE.MeshStandardMaterial({ name: 'tyreTread', roughness: 0.94, map: T.map, normalMap: T.normalMap, normalScale: new THREE.Vector2(1.1, 1.1) });
  // ---- tread, axis Y (rotated to Z later): five blocks wide, falling a little toward the shoulders. ROW: the shoulder, [r, y in tyre widths, share of the groove's depth], leaning over and running out 3.5 cm down the sidewall
  const A = Math.PI * 2 / PITCH, ROW = [[TR - 0.0025, LUG_Y, 0.10], [TR - 0.0052, 0.444, 0.94], [TR - 0.0155, 0.486, 0.70], [TR - 0.0380, 0.5035, 0.0]], DEEP = 0.0085, MID = [[TR - 0.0025, -LUG_Y], [TR - 0.0006, -0.2], [TR, 0], [TR - 0.0006, 0.2], [TR - 0.0025, LUG_Y]];
  const N = ROW.map((q, i) => { const a = ROW[Math.max(0, i - 1)], b = ROW[Math.min(ROW.length - 1, i + 1)], dr = b[0] - a[0], dy = (b[1] - a[1]) * TW, l = Math.hypot(dr, dy); return [dy / l, -dr / l]; });
  const across = (y) => Math.min(0.997, Math.max(0.003, 0.5 + y));      // place across the picture; the last millimetres of the shoulders would read the other side's pattern
  /** `sides`: where the shoulder has real blocks, so that the outline is toothed (9458, 6271). Elsewhere (between the twin tyres, toward the truck, the spare) it is round and the picture alone shows its grooves. */
  const treadGeo = (sides) => {
    const plain = [1, -1].filter((q) => !sides.includes(q)), far = ROW.slice(1).map(([r, y]) => [r, y]), tuck = [TR - 0.0045, LUG_Y + 0.012], prof = [...(plain.includes(-1) ? far.map(([r, y]) => [r, -y]).reverse() : [[tuck[0], -tuck[1]]]), ...MID, ...(plain.includes(1) ? far : [tuck])];      // tuck: runs on a little under the blocks, whose edge has other corners
    const band = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y * TW)), sides.length ? 90 : 72), bp = band.attributes.position, bu = band.attributes.uv; for (let i = 0; i < bp.count; i++) bu.setY(i, across(bp.getY(i) / TW));      // the picture lies on band and shoulder in one piece
    if (!sides.length) return band;
    const pos = [], nor = [], uv = [], idx = [];
    const lug = (sd, k) => {      // turned so that its groove lies on the one in the picture. The two sides are each other turned over, not mirrored: both wind the same way
      const at = (f, i, deep, n) => { const [r, y, d] = ROW[i], [nr, ny] = N[i], a = (k + f - 0.1 - treadLine(y) + (sd < 0 ? TURN : 0)) * A * sd, c = Math.cos(a), s = Math.sin(a), R = r - (deep ? DEEP * d * nr : 0), Y = y * TW - (deep ? DEEP * d * ny : 0); pos.push(R * c, sd * Y, R * s); if (n) nor.push(-s * n * sd, 0, c * n * sd); else nor.push(nr * c, sd * ny, nr * s); uv.push(0.25 - a / (Math.PI * 2), across(sd * y)); };
      const strip = (f0, d0, f1, d1, n) => { const b = pos.length / 3; for (let i = 0; i < ROW.length; i++) { at(f0, i, d0, n); at(f1, i, d1, n); } for (let i = 0; i + 1 < ROW.length; i++) { const q = b + i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } };
      strip(0.20, 0, 1.0, 0, 0); strip(0.015, 1, 0.185, 1, 0); strip(0.185, 1, 0.20, 0, -1); strip(0, 0, 0.015, 1, 1);
    };
    for (const sd of sides) for (let k = 0; k < PITCH; k++) lug(sd, k);
    const lugs = new THREE.BufferGeometry(); lugs.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lugs.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); lugs.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); lugs.setIndex(idx);
    return mergeGeometries([band, lugs]);
  };
  // ---- sidewall lathe (one side, +Y). Profile (r, y): begins behind the blocks' ends, a raised ring just under them and one by the rim. The rubber runs out level with the rim's lip (0230, 6271, 2824): it
  // used to sink 3 cm there, and a black ring stood round every wheel
  const prof = [
    [TR - 0.0290, TW * 0.4870], [TR - 0.0375, TW * 0.5030], [TR - 0.0420, TW * 0.5050], [TR - 0.0430, TW * 0.5150], [TR - 0.0465, TW * 0.5155], [TR - 0.0480, TW * 0.5070], [0.310, TW * 0.5010], [0.296, TW * 0.4940], [0.283, TW * 0.4840],
    [0.2720, TW * 0.4715], [0.2700, TW * 0.4760], [0.2665, TW * 0.4720], [0.2645, TW * 0.4645], [0.2560, TW * 0.4500], [0.2490, TW * 0.4340], [0.2445, TW * 0.4170], [0.2398, TW * 0.360],      // the bead sits on the rim's flange
  ];
  const sideGeo = (P0, seg) => { const side = new THREE.LatheGeometry(P0.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    const P = side.attributes.position, w = side.attributes.uv;      // u around, v radial (for sidewall lettering)
    for (let i = 0; i < P.count; i++) w.setXY(i, 1 - w.getX(i), (Math.hypot(P.getX(i), P.getZ(i)) - (RIM_R + 0.006)) / (TR - RIM_R - 0.006)); return side; };      // (1 - u: or the lettering stands there mirrored)
  // the far sides (toward the truck, between the twins, the spare) keep the outline without its fine rings
  shared = { tread: { front: treadGeo([1]), rearOuter: treadGeo([1, -1]), rearInner: treadGeo([]) }, treadMat, side: sideGeo(prof, 84), far: sideGeo([1, 3, 5, 7, 10, 13, 16].map((i) => prof[i]), 60) };
  return shared;
}

/**
 * Wheel face with FIVE windows (1957, 9458, 2824, 6271): a surface z = depthFn(r) between r0 and r1. Each 72° sector is a mesh that wraps its window, so the windows have true
 * rounded, rolled edges. The windows are bored straight through, parallel to the axle: wr middle, wh half height, wa half angle, `inner` how round their side toward the hub is
 * (0.62: like the rest), the first of `rows` how far the bore's wall goes in. K: a multiple of 8, or the sector's corners stay open.
 */
function wheelFace(depthFn, { r0 = 0.105, r1 = RIM_R - 0.006, wr = 0.158, wh = 0.0215, wa = 0.265, inner = 0.62, K = 72, rows = [-0.012, -0.006, 0, 0.0015, 0.004, 0.06, 0.13, 0.25, 0.45, 0.70, 1] } = {}) {
  const pos = [], nor = [], idx = [], half = Math.PI / 5, v = new THREE.Vector3(), pw = (x, e) => Math.sign(x) * Math.abs(x) ** e, H = (x, y) => depthFn(Math.hypot(x, y));
  for (let q = 0; q < 5; q++) {
    const ac = q * 2 * half + Math.PI / 2, base = pos.length / 3;
    for (let k = 0; k <= K; k++) {
      const t = k / K * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      const ha = wa * pw(c, 0.62), hr = wr + wh * pw(s, s < 0 ? inner : 0.62);                                      // rounded window in (angle, radius)
      const f = 1 / Math.max(Math.abs(c), Math.abs(s)), ba = half * c * f, br = wr + (s > 0 ? r1 - wr : wr - r0) * s * f;   // matching point on the sector's border
      const toMid = new THREE.Vector3(Math.cos(ac) * wr - Math.cos(ac + ha) * hr, Math.sin(ac) * wr - Math.sin(ac + ha) * hr, 0).normalize();
      for (const w of rows) {
        const e = w < 0 ? 0 : w <= 0.004 ? w / 0.004 * 0.03 : w, a = ac + ha + (ba - ha) * e, r = hr + (br - hr) * e, dep = w < 0 ? w : w <= 0.004 ? -0.0035 * (1 - w / 0.004) ** 2 : 0, x = Math.cos(a) * r, y = Math.sin(a) * r;
        pos.push(x, y, H(x, y) + dep);
        if (w < 0) v.copy(toMid); else { const h = 6e-4; v.set(-(H(x + h, y) - H(x - h, y)) / (2 * h), -(H(x, y + h) - H(x, y - h)) / (2 * h), 1); if (w < 0.004) v.addScaledVector(toMid, 0.7 * (1 - w / 0.004)); v.normalize(); }
        nor.push(v.x, v.y, v.z);
      }
    }
    const n = rows.length; for (let k = 0; k < K; k++) for (let j = 0; j < n - 1; j++) { const a = base + k * n + j, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx);
  return g;
}
/** Front face, z at r: a straight cone of 45° from the drum down to the flat land inside the lip. Solved from 50 points on the edges of three windows in 6271, together with the wheel's own place (2 mm). */
const frontCone = mono([[0.105, 0.1385], [0.1185, 0.1385], [0.126, 0.1383], [0.134, 0.1365], [0.142, 0.1328], [0.150, 0.1272], [0.160, 0.1185], [0.172, 0.1075], [0.182, 0.0975], [0.190, 0.0912], [0.197, 0.0875], [0.205, 0.0852], [0.2125, 0.0840], [0.2170, 0.0838]]);
/** Rear bowl: flat bottom, then a quarter ellipse up into the wall. The windows reach up that curve (2824: 14.5 to 19.3 cm from the axle, 6 to 7 cm behind the cap). */
const BOWL = { z: -0.068, r0: 0.151, a: 0.0448, b: 0.034, r1: 0.1945 };
const rise = (t) => t * t * (3 - 2 * t), rearBowl = (r) => { const u = Math.min(0.985, Math.max(0, (r - BOWL.r0) / BOWL.a)); return BOWL.z + BOWL.b * (1 - Math.sqrt(1 - u * u)) + 0.010 * rise(Math.min(1, Math.max(0, (0.150 - r) / 0.045))); };      // toward the hub it rises a little, gently: with a kink there its reflections had saw teeth (owner's picture, 824)
const latheZ = (pts, material, seg = 56) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg), material); m.rotation.x = Math.PI / 2; return m; };   // profile (r, z), z outward

const hubDrum = () => once('hubDrum', () => new THREE.MeshStandardMaterial({ name: 'hubDrum', color: 0x141414, roughness: 0.92 }));
/** The inner dual wheel, seen from under the truck: dull and dusty (5546), so that no slivers of it glint past the axle. */
const innerSteel = () => once('innerSteel', () => new THREE.MeshStandardMaterial({ name: 'innerWheel', color: 0x55524d, metalness: 0.25, roughness: 0.75, side: THREE.DoubleSide }));

/** Chrome lug covers, each in a round pressed ring. Front: low caps in a cup (6271, 0230). Rear: 28 mm across in a ring of 35.5 mm (2824). */
const CUP = [[0.0212, -0.0026], [0.0204, 0.0008], [0.0190, 0.0011], [0.0158, -0.0008], [0.0146, -0.0006], [0.0143, 0.0085], [0.0135, 0.0118], [0.0108, 0.0136], [0.0055, 0.0143], [0, 0.0145]], DOME = [[0.0178, -0.0008], [0.0172, 0.0008], [0.0160, 0.0011], [0.0148, -0.0002], [0.0140, -0.0002], [0.0138, 0.0066], [0.0128, 0.0097], [0.0102, 0.0117], [0.0055, 0.0126], [0, 0.0128]];
function lugNuts(group, z, radius, prof, chrome = TM.chrome(), n = 8) {
  const nut = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), 18);
  nut.rotateX(Math.PI / 2);
  const m = new THREE.InstancedMesh(nut, chrome, n); m.name = 'lugCovers';
  const mat = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; mat.makeTranslation(Math.cos(a) * radius, Math.sin(a) * radius, z); m.setMatrixAt(i, mat); }
  group.add(m);
}
/**
 * Closed cap over the rear hub: one flat chrome disc, round, its edge rolled over and a hair further out at every lug cover, and a dished middle, 1 cm deeper, for the Ford oval
 * (2824, 5683, 9458; with the edge falling away in a wave it looked like an octagon). z: height of the flat.
 */
const DISH = [0.0690, 0.0600];                                                                                    // outer and inner radius of the dish's slope (2824)
const capZ = (r) => { const t = Math.min(1, Math.max(0, (r - 0.1180) / 0.0068)), d = Math.min(1, Math.max(0, (DISH[0] - r) / (DISH[0] - DISH[1]))); return -0.0085 * (1 - Math.sqrt(1 - t * t)) - 0.0110 * d * d * (3 - 2 * d) + 0.0022 * Math.max(0, 1 - (r / DISH[1]) ** 2); };
/** [cap, barrel]: one piece in two parts, because the barrel stands inside the polished bowl and gets its light from it. The barrel goes straight down from the cap's rolled edge, as wide as the cap (owner, 824) */
function rearCap(z) {
  const NA = 96, ROLL = [0.1248, 0.12465, 0.1241, 0.1230, 0.1212, 0.1180], P = [[0.1248, BOWL.z + 0.001], [0.1248, BOWL.z + 0.020], [0.1248, BOWL.z + 0.040], ...[...ROLL, 0.1100, 0.0900, 0.0705, DISH[0], 0.0668, 0.0645, 0.0622, DISH[1], 0.0400, 0.0200].map((r) => [r, z + capZ(r)])], pos = [], idx = [[], []], M = P.length, S = 3 + ROLL.length - 1;
  for (const [r, h] of P) for (let i = 0; i < NA; i++) { const a = i / NA * Math.PI * 2, q = r - 0.0004 * Math.cos(8 * a) * Math.min(1, Math.max(0, (r - 0.110) / 0.012)); pos.push(Math.cos(a) * q, Math.sin(a) * q, h); }
  const c = pos.length / 3; pos.push(0, 0, z + capZ(0)); for (let j = 0; j + 1 < M; j++) for (let i = 0; i < NA; i++) { const n = (i + 1) % NA, a = j * NA + i, b = j * NA + n; idx[j < S ? 1 : 0].push(a, b, a + NA, b, b + NA, a + NA); } for (let i = 0; i < NA; i++) idx[0].push((M - 1) * NA + i, (M - 1) * NA + (i + 1) % NA, c);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx.flat()); g.computeVertexNormals(); return idx.map((x) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', g.attributes.position); q.setAttribute('normal', g.attributes.normal); q.setIndex(x); return q.toNonIndexed(); });
}
/** The Ford oval in the dish, 79 mm long (2824), bent to the dish's own bulge. */
function capOval(z) { const g = new THREE.PlaneGeometry(0.079, 0.0302, 8, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, z + capZ(Math.hypot(p.getX(i), p.getY(i))) + 0.0006); return g; }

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
  // into the wall in a soft curve, two soft shoulders of 3 mm, one near the face and one 2 cm behind the lip (9458, 2824, 0232)
  const flange = [[RIM_R + 0.0125, 0.0865], [RIM_R + 0.0165, 0.0935], [RIM_R + 0.0195, 0.0958], [RIM_R + 0.0225, 0.0950], [RIM_R + 0.0240, 0.0900]];
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, zBowl = rearBowl(BOWL.r1);
  const barrel = {
    front: () => [[0.2162, 0.0838], [0.2222, 0.0838], [0.2232, 0.0846], [0.2252, 0.0848], [0.2262, 0.0856]],      // the land, a fine step, the lip (6271)
    rearOuter: () => [[BOWL.r1, zBowl], [BOWL.r1 + 0.0006, zBowl + 0.0045], ...[-0.028, -0.020, -0.016, -0.012, -0.008, -0.004, 0.004, 0.026, 0.046, 0.050, 0.054, 0.058, 0.062, 0.066, 0.071, 0.077, 0.0820].map((z) => [0.1945 + 0.17 * (z + 0.034) + 0.0030 * sm(-0.019, -0.005, z) + 0.0030 * sm(0.047, 0.061, z) + 0.0062 * Math.max(0, (z - 0.060) / 0.022) ** 1.6, z])],
    rearInner: () => [[RIM_R - 0.012, -0.078], [RIM_R - 0.010, 0.020], [RIM_R - 0.001, 0.063], [RIM_R + 0.006, 0.075]],
  }[kind]();
  spin.add(latheZ([...barrel, ...flange], kind === 'rearInner' ? innerSteel() : kind === 'front' ? TM.aluPolishedDS() : TM.wheelBowl(), kind === 'rearInner' ? 56 : 80));
  const barrelIn = new THREE.Mesh(new THREE.CylinderGeometry(...{ front: [RIM_R - 0.0065, RIM_R - 0.0065, 0.163], rearOuter: [BOWL.r1 + 0.0004, BOWL.r1 + 0.0004, 0.060], rearInner: [RIM_R - 0.014, RIM_R - 0.014, 0.15] }[kind], 48, 1, true), kind === 'rearInner' ? innerSteel() : once('barrelIn', () => new THREE.MeshStandardMaterial({ name: 'barrelIn', color: 0x9a9da0, metalness: 0.8, roughness: 0.4, side: THREE.BackSide })));
  barrelIn.rotation.x = Math.PI / 2; barrelIn.position.z = { front: -0.0135, rearOuter: zBowl - 0.0302, rearInner: -0.02 }[kind]; spin.add(barrelIn);      // up to the edge of the face's own barrel, not into it: two skins in one place break up into a jagged line

  if (kind === 'front') {
    const face = new THREE.Mesh(wheelFace(frontCone, { r1: 0.2162, wr: 0.1866, wh: 0.0274, wa: 0.276, inner: 0.80, rows: [-0.020, -0.004, 0, 0.0015, 0.004, 0.06, 0.13, 0.25, 0.45, 0.70, 1] }), TM.aluPolished());
    face.castShadow = true; spin.add(face);
    // the hub cover is chrome all over (owner, 766) and one piece: a straight barrel as wide as its face, not drawn in behind it (owner, 817), whose front edge rolls over into the face with its wide smooth bore (6271, 0230, 1957)
    spin.add(latheZ([[0.1230, 0.1378], [0.1252, 0.1387], [0.1264, 0.1401], [0.1264, 0.1650], [0.1264, 0.1890], [0.1256, 0.1950], [0.1234, 0.1988], [0.1196, 0.2006], [0.1130, 0.2010], [0.0760, 0.2010], [0.0690, 0.1995], [0.0645, 0.1950], [0.0622, 0.1880], [0.0615, 0.1700]], TM.capChrome(), 72));      // as bright as the cone behind it (1957, 9458): standing upright, a plain mirror shows only the dark of the woods
    { const n = new THREE.Mesh(new THREE.CylinderGeometry(0.1267, 0.1267, 0.0085, 6, 1, true, -0.066, 0.132).rotateX(Math.PI / 2), hubDrum()); n.name = 'hubNotch'; n.position.z = 0.1434; n.rotation.z = Math.PI * 0.75; spin.add(n); }      // the notch in its foot where a tool lifts it off, midway between two lugs (6271, 0230, 5484)
    spin.add(latheZ([[0.0615, 0.1702], [0.0596, 0.1690], [0.0590, 0.1250]], once('hubBore', () => new THREE.MeshStandardMaterial({ name: 'hubBore', color: 0x1a1a1a, metalness: 0.4, roughness: 0.45 })), 48));      // the chrome goes 3 cm down, then the dark hub begins (6271)
    spin.add(latheZ([[0.0612, 0.126], [0.050, 0.126], [0.049, 0.148], [0.032, 0.150], [0.030, 0.141], [0, 0.141]], once('hubCore', () => new THREE.MeshStandardMaterial({ name: 'hubCore', color: 0x2c2b2a, metalness: 0.7, roughness: 0.5 })), 40));
    lugNuts(spin, 0.2010, 0.1000, CUP, TM.capChrome());
    // valve: a black cap that looks out of one window, on its stem from the barrel (0230)
    const stem = new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(0.0030, 0.0030, 0.040, 8).translate(0, 0.003, 0), new THREE.CylinderGeometry(0.0050, 0.0050, 0.024, 12).translate(0, 0.034, 0)]), hubDrum()); stem.name = 'valveStem';
    stem.position.set(0, 0.2070, 0.0400); stem.rotation.x = Math.PI / 2 + 0.42; spin.add(stem);
  } else if (kind === 'rearOuter') {
    // deep dish: the face lies far inside the bowl, a closed cap with the Ford oval stands on a drum in the middle (2824, 9458), chrome like the cap (owner, 767)
    const face = new THREE.Mesh(wheelFace(rearBowl, { r1: BOWL.r1, wr: 0.1685, wh: 0.0238, wa: 0.320, K: 64, rows: [-0.016, -0.004, 0, 0.0015, 0.004, 0.06, 0.13, 0.22, 0.33, 0.45, 0.58, 0.72, 0.86, 1] }), TM.wheelBowl());
    spin.add(face); const CZ = -0.0020;
    { const [cap, barrel] = rearCap(CZ); spin.add(new THREE.Mesh(cap, TM.capChrome())); const b = new THREE.Mesh(barrel, TM.capBarrel()); b.name = 'rearHubBarrel'; spin.add(b); }
    spin.add(new THREE.Mesh(capOval(CZ), fordOvalMat()));
    lugNuts(spin, CZ, 0.1012, DOME, TM.capChrome());
  } else {
    const face = new THREE.Mesh(wheelFace(() => 0.0, { K: 32, rows: [-0.012, 0, 0.13, 1] }), innerSteel());
    spin.add(face);
  }
  // front brake: disc and caliper seen through the windows, the caliper on the splash shield, both inside the barrel. Behind, the axle's own discs do (underbody.js)
  if (kind === 'front') {
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 40), once('rotor', () => new THREE.MeshStandardMaterial({ name: 'rotor', color: 0x35322f, metalness: 0.5, roughness: 0.65 })));
    rotor.rotation.x = Math.PI / 2; rotor.position.z = -0.03; wheel.add(rotor);
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.087), once('caliper', () => new THREE.MeshStandardMaterial({ name: 'caliper', color: 0x2b2b2b, metalness: 0.4, roughness: 0.6 })));
    cal.position.set(-0.140, 0.030, -0.0385); wheel.add(cal);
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

/** Place all six wheels on their axles (gear: running-gear.js). */
export function buildWheels(gear) {
  const wheels = [];
  for (const s of [1, -1]) {
    // front (steerable)
    const wf = buildWheel('front'); wf.position.set(D.frontAxleX, D.wheelY, s * D.frontTrackHalf); if (s < 0) wf.rotation.y = Math.PI; gear.knuckles[s > 0 ? 0 : 1].inner.add(wf); wheels.push(wf); gear.wheel(wf.userData.spin, s > 0 ? 1 : 0, s);
    // rear duals
    const wo = buildWheel('rearOuter'); wo.position.set(0, D.wheelY, s * D.rearDualOuterZ); if (s < 0) wo.rotation.y = Math.PI; gear.rear.add(wo); wheels.push(wo); gear.wheel(wo.userData.spin, s > 0 ? 3 : 2, s);
    const wi = buildWheel('rearInner'); wi.position.set(0, D.wheelY, s * D.rearDualInnerZ); if (s > 0) wi.rotation.y = Math.PI; gear.rear.add(wi); wheels.push(wi); gear.wheel(wi.userData.spin, s > 0 ? 3 : 2, -s);
  }
  gear.wheels = wheels; return gear;
}
