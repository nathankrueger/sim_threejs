// Shared kit for the camper interior: dimensions, local materials, boards and boxes, cabinet
// carcasses, registers, colliders, small displays. Doors, drawers and pulls: fronts.js (handed on from here).
//
// "Run" frames: cabinets are authored in a local face frame where
//   +x = viewer's right when facing the cabinet, +y = up, +z = out of the face.
// makeRun(dir, faceCoord) returns a Group oriented/positioned for that face.
import * as THREE from 'three';
import { CAMPER, ZONES, xr, IN, CEIL, ceilingYAt, rollAt } from '../../layout.js';
import { mat, matTiled } from '../../core/materials.js';
import { boxProjectUV, mergeGeometries, roundedRectShape } from '../../core/geom.js';
import { RoundedBoxGeometry } from '../../core/geomfast.js';
import { birch, birchPly } from '../../core/textures.js';

export { xr, IN };
export { shakerGeo, pullGeo, PULL, makePull, FRONT_GAP, hingedDoor, liftDoor, tipDoor, drawer } from './fronts.js';
const I = CAMPER.interior;

// ---------------------------------------------------------------------------
// Key interior dimensions (world meters)
// ---------------------------------------------------------------------------
// Every number is a measured place (docs/MEASURES.md: all photos from inside and outside solved together, 1 to 2 cm).
export const K = {
  F: CAMPER.floorY,                 // aisle floor 1.394
  W: CAMPER.wingFloorY,             // wing surface 1.585
  CT: ZONES.counterTopY,            // counter top 2.342
  CEIL: CAMPER.ceilingY,            // 3.426, the ridge in the middle: ask ceil() for any other place
  ceil: ceilingYAt,                 // (x, z) → underside of the ceiling cloth
  PLAT: CAMPER.bedPlatformY,        // 2.220
  xR: I.xRear, xF: I.xFront, zL: I.zLeft, zR: I.zRight,
  basement: I.basementInnerHalf,    // 0.582
  dinPlat: 1.608, stepTop: 1.652,   // platform under the dinette, and the step in front of the bed 4.4 cm above it (3104, 3095)
  KF: 0.500,                        // kitchen base face plane (z): leaves 3" of drawer depth inside the basement wall below the wing floor
  KB: 0.530,                        // face of the kitchen's low part (range, sink, forward drawer): 3 cm behind the fridge column and the partition's edge. Drawer and door corners in 2338 with 6178 put their fronts at 0.508; 2817, 5576 and 3103 show the step, papered white
  UF: 0.735,                        // kitchen upper door front plane (z): deep enough for the microwave (3085, 3091)
  DUF: -0.850,                      // dinette upper door front plane (z)
  upperBot: 2.940, upperTop: 3.290, // kitchen upper boxes: 10 cm of wallpaper between the window's frame and their bottoms (3096, 6178)
  bulkX: 1.305,                     // front wall, room side: bed opening, radio, cab-thru window all in this plane
  bedEdgeX: 1.335,                  // front wall, bed side
  partX: [-0.432, -0.420],          // wallpapered partition between the fridge column and the range (5576, 3091)
  bedOpenZ: [-0.6905, 0.6445],      // bed opening, inside its wood (3085, 3119, 3121); its outline with the steps on both sides: bed/opening.js
  bedPostZ: -0.2415,                // outer edge of that wood beside the dinette bench: the post that stands at the bench's aisle end (3105; user)
  bathX1: -0.636,                   // bath front wall plane
  bathZ: -0.240,                    // bath aisle wall plane (aisle face) behind the parked door; the strip in front of the door stands 4 cm further out (bath/index.js)
  seatTop: 2.095,                   // cushion tops / bench decks / table: the table runs just under the window's trim and 2 cm above the counter (3077, 2340, 5576)
  seatBase: 2.003,
  tableTop: 2.355,
  dinetteAisleZ: -0.188,            // aisle face of the benches and of the spice cabinet (3104, 3105, 3095, 3072)
};

// ---------------------------------------------------------------------------
// Local materials (shared within the interior)
// ---------------------------------------------------------------------------
const M = new Map();
export function lmat(name) {
  if (M.has(name)) return M.get(name);
  let m;
  switch (name) {
    case 'birch': m = new THREE.MeshStandardMaterial({ map: birch().map, roughness: 0.7 }); break;
    case 'birchPly': m = new THREE.MeshStandardMaterial({ map: birchPly().map, roughness: 0.75 }); break;
    case 'birchEdge': m = new THREE.MeshStandardMaterial({ color: 0xbd9763, roughness: 0.6 }); break;
    case 'cabInterior': m = new THREE.MeshStandardMaterial({ color: 0xcdbfae, roughness: 0.85 }); break;
    case 'pull': m = new THREE.MeshStandardMaterial({ color: 0x6b645d, metalness: 0.9, roughness: 0.42 }); break;   // satin gunmetal
    case 'black': m = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.55 }); break;
    case 'blackMatte': m = new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.85 }); break;
    case 'hingeNickel': m = new THREE.MeshStandardMaterial({ color: 0x9b978f, metalness: 0.94, roughness: 0.29 }); break;   // satin nickel hinges and latches (3071, 3109)
    case 'whitePlastic': m = new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.4 }); break;
    case 'jointBead': m = new THREE.MeshStandardMaterial({ color: 0xd9d5ca, roughness: 0.5 }); break;   // the pale strip where walls, ceiling and panels meet
    case 'linerWhite': m = new THREE.MeshStandardMaterial({ color: 0xf3efe3, roughness: 0.35 }); break;      // the fridge's lining: cream, not white (6518)
    case 'tableTop': m = mat('greystokes').clone(); break;
    case 'edgeDark': m = new THREE.MeshStandardMaterial({ color: 0x3a3029, roughness: 0.5 }); break;
    case 'tableUnder': m = mat('greystokesPly').clone(); m.color.setRGB(0.30, 0.26, 0.24); break;      // underside of the dinette's table: a nearly black brown sheet with fine grain (3095)
    case 'tableBoard': m = new THREE.MeshStandardMaterial({ color: 0x4a443d, roughness: 0.6 }); break;      // the plain board screwed under it (3095)
    default: throw new Error('lmat ' + name);
  }
  m.name = 'int.' + name;
  M.set(name, m);
  return m;
}

/** Solid Greystokes oak: doors, drawer fronts, frames, trim. */
export const wood = () => mat('greystokes');
/** The same oak, stained darker: faces of the upper cabinets (6178, 2340, 5576). */
export const woodDark = () => mat('greystokesDark');
/** The darker ply behind them: face frames, end panels, big walls (2340, 3103, 3104). */
export const ply = () => mat('greystokesPly');
/** The same ply stained almost black: every fixed panel of the kitchen's base (3096, 6178). */
export const charcoal = () => mat('greystokesCharcoal');

// Every piece of oak is cut from its own spot in the board texture (scripts/tex/gen.mjs): narrow parts from one of seven straight-grained
// 75 mm boards (0–0.525 m from the top of the picture), sawn ends from the strip of end grain below them, wide parts from the two flame-figured
// panels (0.6–0.9–1.2 m). Along the grain a part stays inside the 1.2 m tile, whose ends do not meet; longer parts are stretched to fit. Seeded, so the
// same build always looks the same. The texture's v runs up from the bottom of the picture: hence 1.2 − v.
let _seed = 20261222;
const rand = () => { _seed ^= _seed << 13; _seed ^= _seed >>> 17; _seed ^= _seed << 5; return (_seed >>> 0) / 4294967296; };
function cutBoard(g, w, h, d, grain) {
  const S = { x: w, y: h, z: d }, along = S[grain], cross = ['x', 'y', 'z'].filter((k) => k !== grain), across = Math.max(...cross.map((k) => S[k])), wide = cross[S[cross[0]] >= S[cross[1]] ? 0 : 1], thin = cross[wide === cross[0] ? 1 : 0], slack = (room) => (rand() - 0.5) * Math.max(0, room - across - 0.004);
  const v = across < 0.073 ? ((rand() * 7 | 0) + 0.5) * 0.075 + slack(0.075) : across < 0.297 ? (rand() < 0.5 ? 0.75 : 1.05) + slack(0.3) : 0.9 + slack(0.6);
  const fit = Math.min(1, 1.19 / along), u = 0.6 + (rand() - 0.5) * Math.max(0, 1.19 - along * fit), flip = rand() < 0.5 && grain !== 'y' ? -1 : 1, uv = g.attributes.uv, P = g.attributes.position, get = { x: 'getX', y: 'getY', z: 'getZ' }, ends = endFaces(g, grain), k = Math.min(1, 0.07 / S[thin]);      // upright flames point up
  for (let i = 0; i < uv.count; i++) if (ends[i]) uv.setXY(i, (P[get[wide]](i) + v) / 0.6, (1.2 - 0.5625 + P[get[thin]](i) * k) / 0.6); else uv.setXY(i, (uv.getX(i) * 0.6 * fit * flip + u) / 0.6, uv.getY(i) + (1.2 - v) / 0.6);
  return g;
}
/** which corners belong to the two sawn ends; on a rounded box the whole triangle decides, so that nothing is smeared over an edge */
function endFaces(g, grain) {
  const N = g.attributes.normal, out = new Uint8Array(N.count), c = { x: 0, y: 1, z: 2 }[grain], n = [0, 0, 0];
  for (let i = 0; i < N.count; i += g.index ? 1 : 3) { const m = g.index ? 1 : 3; n[0] = n[1] = n[2] = 0; for (let j = 0; j < m; j++) { n[0] += Math.abs(N.getX(i + j)); n[1] += Math.abs(N.getY(i + j)); n[2] += Math.abs(N.getZ(i + j)); } if (n[c] > n[(c + 1) % 3] && n[c] > n[(c + 2) % 3]) for (let j = 0; j < m; j++) out[i + j] = 1; }
  return out;
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
/** Box geometry with physical UVs; grain 'x'|'y'|'z'. Centered. */
export function boxGeo(w, h, d, { tile = 0.6, grain = 'x', r = 0 } = {}) {   // ~0.6 m per wood-texture tile
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)) : new THREE.BoxGeometry(w, h, d);
  boxProjectUV(g, tile, { grainAxis: grain });
  return tile === 0.6 ? cutBoard(g, w, h, d, grain) : g;                                       // the default tile means oak
}
export function meshBox(w, h, d, material, pos = [0, 0, 0], opts = {}) {
  const m = new THREE.Mesh(boxGeo(w, h, d, opts), material);
  m.position.set(...pos);
  m.castShadow = opts.cast ?? true; m.receiveShadow = true;
  return m;
}
/** Box from local min/max corners. */
export function slab(parent, min, max, material, opts = {}) {
  const w = max[0] - min[0], h = max[1] - min[1], d = max[2] - min[2];
  const m = meshBox(w, h, d, material, [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2], opts);
  if (parent) parent.add(m);
  return m;
}

/** Places across the cabin where the ceiling bends, between z0 and z1 (for tops that follow it). */
export const ceilStops = (z0, z1) => [z0, ...[-0.9, -0.70, -0.66, -0.612, -0.3, 0, 0.3, 0.612, 0.66, 0.70, 0.9].filter((z) => z > z0 + 0.004 && z < z1 - 0.004), z1];
/** A wall across the cabin (thin along x) whose top runs up to the ceiling's own line. */
export function ceilWall(parent, [x0, y0, z0], [x1, z1], material, { tile = 0.9, over = 0.005, cast = true } = {}) {
  const zs = ceilStops(z0, z1), g = new THREE.BoxGeometry(x1 - x0, 1, 1, 1, 1, zs.length - 1), p = g.attributes.position, n = zs.length - 1;
  for (let i = 0; i < p.count; i++) { const x = (x0 + x1) / 2 + p.getX(i), z = zs[Math.round((p.getZ(i) + 0.5) * n)]; p.setXYZ(i, x, p.getY(i) > 0 ? K.ceil(x, z) + over : y0, z); }
  boxProjectUV(g, tile, { grainAxis: 'y' }); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
/**
 * The pale bead where a wall across the cabin meets the ceiling, on the wall's face at x, `d` thick (negative: toward the rear), from z0 to z1: a flat strip under the
 * ceiling, a thin line round the end of the padded roll (3085, 2802, 5576).
 */
export function ceilBead(parent, x, d, z0, z1) {
  const p = [], flat = (z) => [z, K.ceil(x, z), 0.0085], [a, b] = CEIL.fold, roll = rollAt(x).map(([q, y], i, r) => [q, y, i === r.length - 1 ? 0.0085 : 0.0032]);
  for (const z of ceilStops(z0, z1)) { const s = Math.sign(z), q = Math.abs(z); if (q < a - 1e-6 || q > b + 1e-6) p.push(flat(z)); else if (z === s * a) (s > 0 ? roll : [...roll].reverse()).forEach(([o, y, t]) => p.push([s * o, y, t])); }
  const v = [], ix = [], n = p.length, off = p.map((q, i) => {                                                 // down and toward the middle, square to the cloth
    if (i === 0 || i === n - 1 || q[2] > 0.005) return [q[0], q[1] - q[2]];
    const [a0, b0] = [p[i - 1], p[i + 1]], dz = b0[0] - a0[0], dy = b0[1] - a0[1], L = Math.hypot(dz, dy) || 1; return [q[0] + dy / L * q[2], q[1] - dz / L * q[2]]; });
  const quad = (A, B, C, D) => { const o = v.length / 3; v.push(...A, ...B, ...C, ...D); ix.push(...(d < 0 ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2])); };
  for (let i = 0; i + 1 < n; i++) {
    const [z, y] = p[i], [zz, yy] = p[i + 1], [w, u] = off[i], [ww, uu] = off[i + 1];
    quad([x + d, u, w], [x + d, uu, ww], [x + d, yy + 0.004, zz], [x + d, y + 0.004, z]); quad([x, u, w], [x, uu, ww], [x + d, uu, ww], [x + d, u, w]);      // its face and its underside
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, lmat('jointBead')); m.name = 'ceilingBead'; m.receiveShadow = true; parent.add(m); return m;
}

/**
 * The same bead round the top of a cabinet that reaches the ceiling: along its faces `path` ([x, z] of each corner, the room on the left hand of the way), 7.5 mm proud, its lower edge rounded, mitred at the
 * corners. It follows the cloth, which hangs 3 mm above ceil(): a straight bar 2 mm short of it showed a strip of wood between bead and cloth (user, 2026-12-26).
 */
export function topBead(parent, path) {
  const W = 0.0075, UP = 0.0042, PROFILE = [[0, -0.0042], [W - 0.0022, -0.0042], [W - 0.0007, -0.0036], [W, -0.0020], [W, UP]], at = [], v = [], ix = [], out = path.slice(1).map(([x, z], i) => { const dx = x - path[i][0], dz = z - path[i][1], l = Math.hypot(dx, dz); return [-dz / l, dx / l]; });
  path.forEach(([x, z], i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i)], k = 1 / (1 + a[0] * b[0] + a[1] * b[1]); at.push([x, z, (a[0] + b[0]) * k, (a[1] + b[1]) * k]); if (path[i + 1]) for (let j = 1; j < 14; j++) at.push([x + (path[i + 1][0] - x) * j / 14, z + (path[i + 1][1] - z) * j / 14, ...out[i]]); });
  const n = PROFILE.length; for (const [x, z, ox, oz] of at) for (const [o, y] of PROFILE) v.push(x + ox * o, K.ceil(x + ox * o, z + oz * o) + y, z + oz * o);
  for (let i = 0; i + 1 < at.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j, b = a + n; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  for (const [i, turn] of [[0, 0], [at.length - 1, 1]]) { const o = v.length / 3, r = i * n; for (let j = 0; j < n; j++) v.push(...v.slice((r + j) * 3, (r + j) * 3 + 3)); for (let j = 1; j + 1 < n; j++) ix.push(...(turn ? [o, o + j + 1, o + j] : [o, o + j, o + j + 1])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, lmat('jointBead')); m.name = 'ceilingBead'; m.receiveShadow = true; parent.add(m); return m;
}
/** The same bead along a joint of the side wall (side 1: passenger, -1: driver): a strip 8.5 mm wide and 3 mm thick on the wall, below a path [[x, y], ...] that runs forward. `lean(x, y)`: how far the wall stands in. */
export function wallBead(parent, side, path, lean = () => 0) {
  const v = [], ix = [], n = path.length, W = 0.0085, at = path.map(([x, y], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [[x - dy / l * 0.004, y + dx / l * 0.004], [x + dy / l * W, y - dx / l * W]]; });      // [a little beyond the joint, the free edge]
  const P = ([x, y], d) => [x, y, side * (K.zR - lean(x, y) - d)], quad = (A, B, C, D) => { const o = v.length / 3; v.push(...A, ...B, ...C, ...D); ix.push(...(side > 0 ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2])); };
  for (let i = 0; i + 1 < n; i++) { const [a, b] = at[i], [c, d] = at[i + 1]; quad(P(a, 0.003), P(c, 0.003), P(d, 0.003), P(b, 0.003)); quad(P(b, 0.003), P(d, 0.003), P(d, -0.002), P(b, -0.002)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, lmat('jointBead')); m.name = 'wallBead'; m.receiveShadow = true; parent.add(m); return m;
}

/** Lay the wood-look floor tiles on a slab: rows along `run` ('x' or 'z'), the first row's edge and the tiles' origin at `at` = [x, z] (world). */
export function layTiles(mesh, run, at) {
  const P = mesh.geometry.attributes.position, N = mesh.geometry.attributes.normal, U = mesh.geometry.attributes.uv, T = 2.4;   // materials.js DENSITY counts in 2.4 m
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i) + mesh.position.x - at[0], y = P.getY(i), z = P.getZ(i) + mesh.position.z - at[1], up = Math.abs(N.getY(i)) > 0.7;
    if (run === 'z') U.setXY(i, z / T, -(up ? x : y) / T); else U.setXY(i, x / T, -(up ? z : y) / T);
  }
  return mesh;
}

/** Merge several (geometry, matrix) into one geometry. */
export function mergeAt(parts) {
  const gs = parts.map(([g, pos, rot]) => {
    const c = g.index ? g.toNonIndexed() : g.clone();
    const m4 = new THREE.Matrix4().compose(new THREE.Vector3(...(pos || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(1, 1, 1));
    c.applyMatrix4(m4);
    for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(k)) c.deleteAttribute(k);
    return c;
  });
  return mergeGeometries(gs, false);
}

// ---------------------------------------------------------------------------
// Run frames (face orientation)
// ---------------------------------------------------------------------------
/**
 * dir: '-z' (kitchen, faces the aisle toward driver side), '+z' (driver-side
 * cabinets facing the aisle), '-x' (faces rearward), '+x' (faces forward).
 * face: world coordinate of the face plane along the dir axis.
 * Returns group; local (lx,ly,lz) ↔ world via helpers w2l / l2w.
 */
export function makeRun(parent, dir, face) {
  const g = new THREE.Group();
  g.userData.dir = dir; g.userData.static = true;   // run frames never move (merge.js may bake their static children)
  if (dir === '-z') { g.rotation.y = Math.PI; g.position.set(0, 0, face); }
  else if (dir === '+z') { g.position.set(0, 0, face); }
  else if (dir === '-x') { g.rotation.y = -Math.PI / 2; g.position.set(face, 0, 0); }
  else if (dir === '+x') { g.rotation.y = Math.PI / 2; g.position.set(face, 0, 0); }
  parent.add(g);
  return g;
}
/** world-along-face coordinate → run-local x. For ±z runs it's world x; for ±x runs it's world z. */
export function lx(run, worldAlong) {
  const d = run.userData.dir;
  if (d === '-z') return -worldAlong;
  if (d === '+z') return worldAlong;
  if (d === '-x') return worldAlong;      // local x = world z
  return -worldAlong;                     // '+x': local x = -world z
}

let ductDark = null;
/** Round black register: a wide domed flange around six thin slats (3101, 3104, 3105, 3106). Faces +z, centred on its axis. `slant`: the kitchen's show their
 * tops from above (3101); those on the benches are turned the other way, from above one looks in between them and sees only their front edges, and no screws (3104, 3105). */
export function roundVent(r = 0.058, { slant = 0.75, screws = [0.25, 0.75, 1.25, 1.75], head = null } = {}) {      // screws: where they sit, in half turns from the right
  const g = new THREE.Group(); g.name = 'roundVent'; g.userData.static = true; const ri = r * 0.65, blk = lmat('black'), V2 = (x, y) => new THREE.Vector2(x, y);
  const ring = new THREE.LatheGeometry([V2(ri, -0.010), V2(ri, 0.0052), V2(ri + 0.0012, 0.0066), V2(r * 0.86, 0.0070), V2(r * 0.955, 0.0052), V2(r, 0.0018), V2(r, 0)], 64).rotateX(Math.PI / 2); ring.computeVertexNormals();
  const m = new THREE.Mesh(ring, Object.assign(blk.clone(), { name: 'registerRing', roughness: 0.34, side: THREE.DoubleSide }));      // smoother than the slats, light runs round it (3104, 3105)
  m.castShadow = m.receiveShadow = true; g.add(m);
  const back = new THREE.Mesh(new THREE.CircleGeometry(ri, 48), ductDark ||= new THREE.MeshStandardMaterial({ name: 'ductDark', color: 0x040404, roughness: 1 })); back.position.z = 0.0006; back.receiveShadow = true; g.add(back);      // lit like the rest: an unlit one glowed grey once the eye had got used to the cabin
  const parts = []; for (let i = 0; i < 6; i++) { const y = (i - 2.5) * ri * 0.313, hw = Math.sqrt(Math.max(0, ri * ri - y * y)); if (hw > 0.004) parts.push([boxGeo(hw * 2, 0.0014, 0.0105, { r: 0.0005 }), [0, y, 0.0032], [slant, 0, 0]]); }
  g.add(new THREE.Mesh(mergeAt(parts), blk));
  const sc = new THREE.SphereGeometry(0.0034, 14, 8).scale(1, 1, 0.5); if (screws.length) g.add(new THREE.Mesh(mergeAt(screws.map((a) => [sc, [Math.cos(a * Math.PI) * r * 0.86, Math.sin(a * Math.PI) * r * 0.86, 0.0070]])), head || lmat('blackMatte')));
  return g;
}

// ---------------------------------------------------------------------------
// Hollow carcass behind a face (local frame): open toward +z.
// x0..x1, y0..y1, from z=-depth to z=0.
// ---------------------------------------------------------------------------
// Like the real casework the box stands behind the 19 mm face frame with its inner faces flush with the
// opening: no pale box edge shows inside the frame and no two faces share a plane.
export const CARCASS_RECESS = 0.0196;
export function hollowBox(parent, x0, x1, y0, y1, depth, { t = 0.012, mat: m = null, shelves = [], noTop = false, dip = null, cap = null } = {}) {
  const im = m || matTiled('wallpaper', 1, 1), paper = im === matTiled('wallpaper', 1, 1);          // every cabinet in this camper is papered inside with the wall's linen (user; 3083, 3108)
  const box = (w, h, d) => boxGeo(w, h, d, paper ? { tile: 0.9 } : {});                  // papered cabinets carry the wall's linen at its real scale
  const g = new THREE.Group(); g.userData.static = true;
  const g0 = t - 0.0004;                                                                // walls stand behind the face frame, flush with the opening
  x0 -= g0; x1 += g0; y0 -= g0; y1 += g0;
  const z1 = -CARCASS_RECESS, d = depth - CARCASS_RECESS, zc = z1 - d / 2;
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const parts = [
    dip && dip.y < y1 ? [box(w, (dip.back ?? dip.y) - y0, t), [cx, (y0 + (dip.back ?? dip.y)) / 2, -depth + t / 2]] : [box(w, h, t), [cx, cy, -depth + t / 2]],
    ...(noTop ? [] : [[box(w, t, d), [cx, y1 - t / 2, zc]]]),          // noTop: sink base (the counter is its top)
    [box(w, t, d), [cx, y0 + t / 2, zc]],
  ];
  // sides; dip = { z, y }: behind depth z they stop at height y (sink base: the bowl hangs over them)
  for (const x of [x0 + t / 2, x1 - t / 2]) {
    if (!dip || dip.y >= y1) { parts.push([box(t, h, d), [x, cy, zc]]); continue; }
    const df = dip.z - CARCASS_RECESS, db = d - df, hb = dip.y - y0;
    parts.push([box(t, h, df), [x, cy, z1 - df / 2]], [box(t, hb, db), [x, y0 + hb / 2, z1 - df - db / 2]]);
  }
  for (const sy of shelves) parts.push([box(w - 2 * t - 0.002, t, d - 0.03), [cx, sy, zc - 0.015]]);
  const geo = mergeAt(parts), P = geo.attributes.position;
  if (cap) for (let i = 0; i < P.count; i++) if (P.getY(i) > y1 - t - 0.001) P.setY(i, P.getY(i) + Math.min(0, cap(P.getZ(i)) - y1));      // the ceiling falls toward the wall: the box's top falls with it
  const mesh = new THREE.Mesh(geo, im);
  mesh.receiveShadow = true; mesh.castShadow = paper;       // the deep papered ones keep sun from the shell's corner joints out
  g.add(mesh);
  parent.add(g);
  return g;
}

/** A big upright board of the solid oak (its darker stain round the bed): laid on one of the wide flame-figured panels of the board picture, clear of the narrow boards and the sawn ends beside them. */
export function flamePanel(mesh) {
  const P = mesh.geometry.attributes.position, U = mesh.geometry.attributes.uv, b = new THREE.Box3().setFromBufferAttribute(P), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), wide = s.x > s.z ? 'getX' : 'getZ', mid = s.x > s.z ? c.x : c.z, fit = Math.min(1, 1.19 / s.y);
  for (let i = 0; i < P.count; i++) U.setXY(i, 1 + (P.getY(i) - c.y) * fit / 0.6, 0.5 + (P[wide](i) - mid) / 0.6); return mesh;
}
/** Face frame slab (local) covering rect with rectangular holes. Front at z=0. */
export function faceFrame(parent, x0, x1, y0, y1, holes, { t = 0.019, material = null, step = null, grain = 'y', oak = null } = {}) {      // oak: { mid, top }: solid oak with its grain lying down, cut from the flame-figured panels (cutBoard); the picture's two ends, which do not meet, come to lie 60 cm to either side of `mid`, behind the doors   // step = [x, y]: left of x the board ends at height y
  const s = new THREE.Shape();
  s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); if (step) { s.lineTo(step[0], y1); s.lineTo(step[0], step[1]); s.lineTo(x0, step[1]); } else s.lineTo(x0, y1); s.lineTo(x0, y0);
  for (const [hx0, hx1, hy0, hy1] of holes) {
    const p = new THREE.Path();
    p.moveTo(hx0, hy0); p.lineTo(hx0, hy1); p.lineTo(hx1, hy1); p.lineTo(hx1, hy0); p.lineTo(hx0, hy0);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
  g.translate(0, 0, -t);
  g.computeVertexNormals();
  boxProjectUV(g, 0.6, { grainAxis: oak ? 'x' : grain }); if (oak) { const P = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) { const lie = Math.abs(n.getX(i)) > 0.5; uv.setXY(i, (0.6 + (lie ? P.getZ(i) : P.getX(i) - oak.mid)) / 0.6, (Math.abs(n.getY(i)) > 0.5 ? 0.45 + P.getZ(i) : 0.58 - (oak.top - P.getY(i))) / 0.6); } }
  const m = new THREE.Mesh(g, material || ply());                                                // the frame behind the doors is the darker ply (3096, 3103)
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------------------
// Colliders (world space)
// ---------------------------------------------------------------------------
export function solid(app, min, max, opts = {}) {
  app.addCollider(new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)), { walkable: false, solid: true, ...opts });
}
export function walkable(app, min, max, opts = {}) {
  app.addCollider(new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)), { walkable: true, solid: false, ...opts });
}

// ---------------------------------------------------------------------------
// Small dynamic canvas helper for LCDs (emissive screens)
// ---------------------------------------------------------------------------
export function lcd(w, h, pxW, pxH, { glow = 1.6 } = {}) {
  const c = document.createElement('canvas'); c.width = pxW; c.height = pxH; c.full = true;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.userData.live = true;
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: glow, roughness: 0.25 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  return { mesh, ctx, canvas: c, tex, mat: m, update() { tex.needsUpdate = true; } };
}

/** Rounded plate, face toward +z with the FRONT FACE AT z = 0 (bevel included), back at -d. */
export function plate(w, h, d, r, material) {
  const s = roundedRectShape(w, h, r);
  const bev = Math.min(0.002, d / 3);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: Math.min(0.002, r / 2), bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -(d - 2 * bev) - bev);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Simple rocker switch (local frame, facing +z). Returns {group, rocker, set(on)}. */
export function rocker({ w = 0.016, h = 0.028, color = 0x151515, ledColor = null, bezel: frame = true } = {}) {
  const g = new THREE.Group();
  if (frame) g.add(plate(w + 0.008, h + 0.008, 0.004, 0.002, lmat('black')));
  const rk = new THREE.Mesh(boxGeo(w, h, 0.008, { r: 0.002 }), new THREE.MeshStandardMaterial({ color, roughness: 0.4 }));
  rk.position.z = 0.003;
  g.add(rk);
  let led = null;
  if (ledColor) {
    led = new THREE.Mesh(new THREE.CircleGeometry(0.0022, 10), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: ledColor, emissiveIntensity: 0 }));
    led.position.set(0, h / 2 - 0.005, 0.0075);
    g.add(led);
  }
  return {
    group: g, rocker: rk,
    set(on) { rk.rotation.x = on ? -0.22 : 0.22; if (led) led.material.emissiveIntensity = on ? 3 : 0; },
  };
}

/** Throttled helper to run fn at most every `sec` seconds from app.onUpdate. */
export function every(sec, fn) { let acc = sec; return (dt, t) => { acc += dt; if (acc >= sec) { acc = 0; fn(dt, t); } }; }
