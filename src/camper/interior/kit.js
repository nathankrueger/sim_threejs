// Shared kit for the camper interior: dimensions, local materials, cabinet
// carcasses, shaker doors, drawers, lift-up doors, pulls, colliders, sounds.
//
// "Run" frames: cabinets are authored in a local face frame where
//   +x = viewer's right when facing the cabinet, +y = up, +z = out of the face.
// makeRun(dir, faceCoord) returns a Group oriented/positioned for that face.
import * as THREE from 'three';
import { CAMPER, ZONES, xr, IN, CEIL, ceilingYAt, rollAt } from '../../layout.js';
import { mat, matTiled } from '../../core/materials.js';
import { boxProjectUV, mergeGeometries, roundedRectShape } from '../../core/geom.js';
import { RoundedBoxGeometry } from '../../core/geomfast.js';
import { Actuator, ease } from '../../core/anim.js';
import { addFront } from '../../core/clash.js';
import { addStay } from '../../core/stays.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { birch, birchPly } from '../../core/textures.js';

export { xr, IN };
const I = CAMPER.interior;

// ---------------------------------------------------------------------------
// Key interior dimensions (world meters)
// ---------------------------------------------------------------------------
// Every number is a measured place (docs/MEASURES.md: all photos from inside and outside solved together, 1 to 2 cm).
export const K = {
  F: CAMPER.floorY,                 // aisle floor 1.394
  W: CAMPER.wingFloorY,             // wing surface 1.585
  CT: ZONES.counterTopY,            // counter top 2.335
  CEIL: CAMPER.ceilingY,            // 3.426, the ridge in the middle: ask ceil() for any other place
  ceil: ceilingYAt,                 // (x, z) → underside of the ceiling cloth
  PLAT: CAMPER.bedPlatformY,        // 2.220
  CABUNDER: CAMPER.caboverUndersideY,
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
  bedOpenZ: [-0.699, 0.661],        // bed opening, inside the wood trim (3085, 3119, 3109)
  bedOpenTop: 3.280,
  // the opening is low only in the middle, where you climb in; on both sides its sill steps up: right over the counter end (3085),
  // left over the dinette bench, the post standing right at the bench's aisle end (3105; user)
  bedNotch: { z: 0.465, zl: -0.198, y: 0.180 },
  bathX1: -0.636,                   // bath front wall plane
  bathZ: -0.240,                    // bath aisle wall plane (aisle face) behind the parked door; the strip in front of the door stands 4 cm further out (bath/index.js)
  bathFloor: 1.600,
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
    case 'hingeNickel': m = new THREE.MeshStandardMaterial({ color: 0x8b867c, metalness: 0.92, roughness: 0.34 }); break;   // satin nickel hinges and latches (3071, 3109)
    case 'whitePlastic': m = new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.4 }); break;
    case 'jointBead': m = new THREE.MeshStandardMaterial({ color: 0xd9d5ca, roughness: 0.5 }); break;   // the pale strip where walls, ceiling and panels meet
    case 'linerWhite': m = new THREE.MeshStandardMaterial({ color: 0xf3efe3, roughness: 0.35 }); break;      // the fridge's lining: cream, not white (6518)
    case 'lcdOff': m = new THREE.MeshStandardMaterial({ color: 0x1a1f1c, roughness: 0.2 }); break;
    case 'tableTop': m = mat('greystokes').clone(); break;
    case 'edgeDark': m = new THREE.MeshStandardMaterial({ color: 0x3a3029, roughness: 0.5 }); break;
    case 'tableUnder': m = new THREE.MeshStandardMaterial({ color: 0x1d1815, roughness: 0.62 }); break;      // underside of the dinette's table (3095)
    case 'fabricValance': m = mat('ceilingFelt'); break;
    case 'drape': m = new THREE.MeshStandardMaterial({ color: 0x4b4d52, roughness: 0.95, side: THREE.DoubleSide }); break;
    case 'bedding': m = new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.95 }); break;
    case 'sheet': m = new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.95 }); break;
    case 'padCharcoal': m = new THREE.MeshPhysicalMaterial({ color: 0x2c2d30, roughness: 0.8, sheen: 0.4, sheenColor: new THREE.Color(0x555555) }); break;
    default: throw new Error('lmat ' + name);
  }
  m.name = 'int.' + name;
  M.set(name, m);
  return m;
}

function stripeTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#e8e8e5'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#6d7480';
  for (let x = 0; x < 256; x += 16) g.fillRect(x, 0, 6, 256);
  g.globalAlpha = 0.08; g.fillStyle = '#000';
  for (let i = 0; i < 1800; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 2, 1);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.5, 2.5); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Solid Greystokes oak: doors, drawer fronts, frames, trim. */
export const wood = () => mat('greystokes');
/** The same oak, stained darker: round the bed opening (3085). */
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

// ---------------------------------------------------------------------------
// Shaker door / drawer front geometry (merged: 4 frame pieces + recessed panel)
// Centered at origin, face toward +z, back at z = -t/2.
// ---------------------------------------------------------------------------
const PANEL_IN = 0.0095;
export function shakerGeo(w, h, t = 0.019, { rail = null, flat = false, mid = null } = {}) {   // not cached: every door gets its own boards
  const r = rail ?? Math.min(0.058, Math.min(w, h) * 0.2);
  let geo;
  if (flat || w < 0.12 || h < 0.09) {
    geo = boxGeo(w, h, t, { grain: w > h ? 'x' : 'y', r: 0.0025 });
  } else {
    const inset = PANEL_IN, back = 0.0045;      // the panel, 5 mm thick, sits deep in its frame (3122, 3068: 1 cm of the lower rail's upper edge shows) and lies a little back on the inside too (3070, 3083)
    const parts = [
      [boxGeo(r, h, t, { grain: 'y', r: 0.002 }), [-w / 2 + r / 2, 0, 0]],
      [boxGeo(r, h, t, { grain: 'y', r: 0.002 }), [w / 2 - r / 2, 0, 0]],
      [boxGeo(w - 2 * r, r, t, { grain: 'x', r: 0.002 }), [0, h / 2 - r / 2, 0]],
      [boxGeo(w - 2 * r, r, t, { grain: 'x', r: 0.002 }), [0, -h / 2 + r / 2, 0]],
      [boxGeo(w - 2 * r + 0.004, h - 2 * r + 0.004, t - inset - back, { grain: w > h ? 'x' : 'y' }), [0, 0, (back - inset) / 2]],   // wide lift-up doors: the figure lies down (3085, 3103, 2340)
      ...(mid == null ? [] : [[boxGeo(w - 2 * r, r, t - 0.0004, { grain: 'x', r: 0.002 }), [0, mid, 0]]]),   // mid rail (tall two-panel doors)
    ];
    geo = mergeAt(parts);
  }
  return geo;
}

/** Arched bar pull (oil-rubbed bronze), length along local x, protruding +z. */
const pullCache = new Map();
export function pullGeo(len) {
  // stepped rectangular feet, legs flaring out of them and sweeping into a flat, gently arched bar (3091, 3092, 3096, 3103)
  if (pullCache.has(len)) return pullCache.get(len);
  const h = len / 2, H = 0.0300, NS = 96, NR = 28, pts = [];
  // centre line: up from the foot, a wide sweep, then nearly flat with 2.5 mm of arch
  const sweep = 0.024, foot = 0.0030;
  for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; pts.push(new THREE.Vector3(-h + sweep * (1 - Math.cos(a)) * 1.05, 0, foot + (H - 0.0025 - foot) * Math.sin(a))); }
  const x1 = pts.at(-1).x; for (let i = 1; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(x1 * (1 - t), 0, H - 0.0025 + 0.0025 * Math.sin(t * Math.PI / 2))); }
  const path = new THREE.CatmullRomCurve3([...pts, ...pts.slice(0, -1).reverse().map((q) => new THREE.Vector3(-q.x, 0, q.z))], false, 'centripetal'); path.arcLengthDivisions = 600;
  const pos = [], idx = [], P = new THREE.Vector3(), T = new THREE.Vector3(), L = path.getLength(), sq = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i <= NS; i++) {
    const w = i / NS, u = 0.5 - 0.5 * Math.cos(Math.PI * w) * (0.55 + 0.45 * Math.abs(Math.cos(Math.PI * w))); path.getPointAt(THREE.MathUtils.clamp(u, 0, 1), P); path.getTangentAt(THREE.MathUtils.clamp(u, 0, 1), T);
    const d = Math.min(u, 1 - u) * L, k = THREE.MathUtils.smootherstep(d, 0, 0.040), wide = THREE.MathUtils.lerp(0.0098, 0.0056, k), thick = THREE.MathUtils.lerp(0.0074, 0.0034, k);      // half sizes
    for (let r = 0; r <= NR; r++) { const a = r / NR * Math.PI * 2, q = sq(Math.cos(a), 0.62) * thick; pos.push(P.x - T.z * q, sq(Math.sin(a), 0.62) * wide, P.z + T.x * q); }
  }
  for (let i = 0; i < NS; i++) for (let r = 0; r < NR; r++) { const a = i * (NR + 1) + r, b = a + NR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const bar = new THREE.BufferGeometry(); bar.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bar.setIndex(idx); bar.computeVertexNormals();
  { const N = bar.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i <= NS; i++) { const a = i * (NR + 1), b = a + NR; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
  bar.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  const merged = mergeAt([[bar, [0, 0, 0]], ...[-1, 1].flatMap((s2) => [[boxGeo(0.0175, 0.0225, 0.0020, { r: 0.0007 }), [s2 * h, 0, 0.0010]], [boxGeo(0.0158, 0.0207, 0.0022, { r: 0.0008 }), [s2 * h, 0, 0.0027]]])]);
  pullCache.set(len, merged);
  return merged;
}
/** Every pull in the camper is the same one, 16 cm over all: 14.5 cm from the middle of one foot to the other (6178: 16.1, 16.2 and 17.1 cm; 3096). */
export const PULL = 0.145;
export function makePull(len = PULL, vertical = false) {
  const m = new THREE.Mesh(pullGeo(len), lmat('pull'));
  if (vertical) m.rotation.z = Math.PI / 2;
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------------------
// Hardware behind the fronts (3091, 3092, 3109)
// ---------------------------------------------------------------------------
/** The two screw heads that hold a pull, on the back of its door. */
function pullScrews(pivot, x, y, len, vertical) {
  const g = new THREE.CylinderGeometry(0.0042, 0.0046, 0.0016, 18).rotateX(Math.PI / 2);
  pivot.add(new THREE.Mesh(mergeAt([-1, 1].map((s) => [g, [x + (vertical ? 0 : s * len / 2), y + (vertical ? s * len / 2 : 0), -0.0008]])), mat('stainless')));
}
/**
 * Nickel concealed hinges. `at` = their places along the hinge edge. The cup and its wing plate ride on the back of the
 * door; the arm reaches from the cup to a mounting plate just inside the face frame and is redrawn between the two.
 * Returns f(angle) for the door's actuator.
 */
function concealedHinges(run, pivot, at, { lift = false, side = 1, x, y, z, deep = 0.050, over = 0.0130, box = run }) {      // deep: how far behind the face the arm is held; over: how far the door laps over the opening, where the wood begins that the plate is screwed to; box: what the plate goes with
  const nick = lmat('hingeNickel'), CUP = 0.024, IN = Math.max(0.0165, over + 0.0035), TH = Math.max(0.0024, IN - over);            // cup centre and the mounting plate's inner side, measured from the hinge edge; its thickness makes up for the lap (3108)
  const along = (k, d, zz) => (lift ? [k, -d, zz] : [side * d, k, zz]), sz = (a, b, c) => (lift ? [a, b, c] : [b, a, c]);
  const cup = new THREE.CylinderGeometry(0.0168, 0.0168, 0.0022, 30).rotateX(Math.PI / 2), scr = new THREE.CylinderGeometry(0.0036, 0.0036, 0.0008, 14).rotateX(Math.PI / 2);
  pivot.add(new THREE.Mesh(mergeAt(at.flatMap((k) => [[boxGeo(...sz(0.050, 0.0145, 0.0014), { r: 0.0006 }), along(k, CUP, -0.0007)], [cup, along(k, CUP, -0.0010)], ...[-1, 1].map((s) => [scr, along(k + s * 0.0195, CUP, -0.0017)])])), nick));
  // fixed mounting plates on the inner edge of the frame, inside the box
  const plate = new THREE.Mesh(mergeAt(at.map((k) => { const c = lift ? [x + k, y - IN + TH / 2, 0.004 - deep] : [x + side * (IN - TH / 2), y + k, 0.004 - deep]; return [boxGeo(...sz(0.017, TH, Math.min(0.040, deep * 1.4)), { r: 0.0008 }), c]; })), nick); plate.userData.static = true; plate.receiveShadow = true; box.add(plate);
  // the arm: from the plate straight out past the frame's edge, then across to the cup. In one straight piece it cut through the frame and came apart (user; 3072)
  const mk = () => { const m = new THREE.Mesh(mergeAt(at.map((k) => [boxGeo(...sz(0.0105, 0.0046, 1), {}), lift ? [k, 0, 0.5] : [0, k, 0.5]])), nick); m.name = 'hingeArms'; m.userData.noMerge = m.userData.qaIgnore = m.userData.noBoundsCheck = m.userData.noPick = true; m.visible = false; m.receiveShadow = true; run.add(m); return m; };
  const arm = [mk(), mk()], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), OUT = IN + 0.0030;      // OUT: the bend, clear of the frame's edge (doors overlap it by 13 mm)
  const span = (m, P, Q) => { const u = lift ? Q.y - P.y : Q.x - P.x, w = Q.z - P.z, L = Math.hypot(u, w), e = 0.0016; m.position.copy(P); if (lift) { m.rotation.set(-Math.atan2(u, w), 0, 0); m.position.y -= (u / L) * e; } else { m.rotation.set(0, Math.atan2(u, w), 0); m.position.x -= (u / L) * e; } m.position.z -= (w / L) * e; m.scale.set(1, 1, L + 2 * e); };
  return (ang) => {
    const on = ang > 0.10; arm[0].visible = arm[1].visible = on; if (!on) return;
    const s = Math.sin(ang), c = Math.cos(ang), d = CUP - 0.002, back = 0.0045, cz = Math.min(0.0060, d * s * 0.5 - 0.0045);       // the arm meets the cup just behind the door
    if (lift) { A.set(x, y - OUT, -deep); C.set(x, y - OUT, cz); B.set(x, pivot.position.y - d * c - back * s, pivot.position.z + d * s - back * c); }
    else { A.set(x + side * OUT, y, -deep); C.set(x + side * OUT, y, cz); B.set(pivot.position.x + side * (d * c + back * s), y, z + d * s - back * c); }
    span(arm[0], A, C); span(arm[1], C, B);
  };
}
/**
 * Roller catch: on the back of the door a slim strike with two screws and a prong, on the cabinet two small rollers that grip it (3108, 3071, 3091, 3109). x, y = its place on the
 * run's face, at = the same in the door's frame, wall = [dx, dy] from there to the edge of the opening it is screwed to (3109), upright = the strike's long side runs up and down.
 */
function rollerCatch(run, pivot, { x, y, at, wall: [dx, dy], upright = true }) {
  const nick = lmat('hingeNickel'), B = (a, b, c) => (upright ? new THREE.BoxGeometry(a, b, c) : new THREE.BoxGeometry(b, a, c)), P = (a, b, c) => (upright ? [a, b, c] : [b, a, c]), scr = new THREE.CylinderGeometry(0.0030, 0.0034, 0.0011, 12).rotateX(-Math.PI / 2), add = (a, b) => a.map((v, i) => v + b[i]);
  pivot.add(new THREE.Mesh(mergeAt([[B(0.0095, 0.0440, 0.0012), add(at, P(0, 0, -0.0006))], ...[-1, 1].map((s) => [scr, add(at, P(0, s * 0.0165, -0.0017))]), [B(0.0070, 0.0034, 0.0100), add(at, P(0, 0, -0.0060))], [new THREE.CylinderGeometry(0.0030, 0.0030, 0.0070, 10).rotateZ(upright ? Math.PI / 2 : 0), add(at, P(0, 0, -0.0112))]]), nick));
  const w = Math.abs(upright ? dx : dy), sg = Math.sign(upright ? dx : dy), roll = new THREE.CylinderGeometry(0.0036, 0.0036, 0.0090, 14).rotateZ(upright ? Math.PI / 2 : 0);      // a plate on the wood, two cheeks, a roller on either side of the prong
  const m = new THREE.Mesh(mergeAt([[B(0.0014, 0.0300, 0.0100), [x + (upright ? sg * (w - 0.0007) : 0), y + (upright ? 0 : sg * (w - 0.0007)), -0.0132]], ...[-1, 1].flatMap((s) => [[B(w + 0.0050, 0.0014, 0.0110), [x + (upright ? sg * (w - 0.0050) / 2 : s * 0.0105), y + (upright ? s * 0.0105 : sg * (w - 0.0050) / 2), -0.0140]], [roll, [x + (upright ? 0 : s * 0.0064), y + (upright ? s * 0.0064 : 0), -0.0113]]])]), nick); m.name = 'rollerCatch'; m.userData.static = true; m.receiveShadow = true; run.add(m);
}
/**
 * Gas strut of a lift-up door, bronze like the handles (user; 3091, 3109). Its foot sits on the cabinet's side, just behind the face frame and 17.5 cm below the
 * hinge; a black three-cornered lug on the back of the door carries its rod, 5 cm from the hinge. Tube and rod keep their lengths, the rod slides (tests/stays.test.mjs).
 * `wall` = the side's inner face, `side` = which way it lies (-1: the viewer's left).
 */
const STRUT = { dn: 0.175, z: -0.0285, d: 0.050, off: 0.025, gap: 0.0105, tube: 0.070 };
function gasStrut(run, pivot, { id, side, wall, y1, poses }) {
  const { dn, z, d, off, gap, tube } = STRUT, xs = wall - side * gap, A = new THREE.Vector3(xs, y1 - dn, z), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), bronze = lmat('pull'), across = (r, l, n = 16) => new THREE.CylinderGeometry(r, r, l, n).rotateZ(Math.PI / 2);
  const reach = () => { const a = -pivot.rotation.x, s = Math.sin(a), c = Math.cos(a); B.set(xs, pivot.position.y - d * c - off * s, pivot.position.z + d * s - off * c); return dir.copy(B).sub(A).length(); };
  let long = 0; for (let i = 0; i <= 12; i++) { poses(i / 12); long = Math.max(long, reach()); } poses(0);
  const foot = new THREE.Mesh(mergeAt([[across(0.0032, gap + 0.004), [wall - side * (gap + 0.004) / 2, A.y, z]], [across(0.0078, 0.0016, 20), [wall - side * 0.0008, A.y, z]]]), bronze), head = new THREE.Mesh(mergeAt([[across(0.0040, 0.0024, 6), [xs - side * 0.0052, A.y, z]]]), lmat('hingeNickel')); foot.userData.static = head.userData.static = true; run.add(foot, head);
  // the lug hangs on the inner side of the rod, its flange with two screws over the rod's end
  const bx = xs - pivot.position.x, tri = new THREE.Shape([[-0.0185, 0], [0.0185, 0], [0.0185, -0.004], [0.0062, -off - 0.0030], [0.0030, -off - 0.0064], [-0.0030, -off - 0.0064], [-0.0062, -off - 0.0030], [-0.0185, -0.004]].map((q) => new THREE.Vector2(...q)).reverse());
  const lug = new THREE.ExtrudeGeometry(tri, { depth: 0.0018, bevelEnabled: false }).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
  pivot.add(new THREE.Mesh(mergeAt([[lug, [bx - side * 0.0052 - 0.0009, -d, 0]], [boxGeo(0.0150, 0.0370, 0.0016, { r: 0.0005 }), [bx + side * 0.0014, -d, -0.0008]]]), lmat('black')));
  pivot.add(new THREE.Mesh(mergeAt([...[-1, 1].map((s) => [new THREE.CylinderGeometry(0.0030, 0.0036, 0.0016, 12).rotateX(-Math.PI / 2), [bx + side * 0.0020, -d + s * 0.0105, -0.0024]]), [across(0.0030, 0.0100, 12), [bx - side * 0.0020, -d, -off]]]), lmat('hingeNickel')));
  const g = new THREE.Group(), rod = new THREE.Mesh(mergeAt([[new THREE.CylinderGeometry(0.0027, 0.0027, long - tube + 0.012, 14, 1, true), [0, -(long - tube + 0.012) / 2, 0]], [new THREE.CylinderGeometry(0.0036, 0.0036, 0.010, 14), [0, -0.0085, 0]], [across(0.0046, 0.0050), [0, 0, 0]]]), bronze); g.name = 'gasStrut'; g.position.copy(A); run.add(g);
  g.add(new THREE.Mesh(mergeAt([[new THREE.CylinderGeometry(0.0052, 0.0052, tube - 0.016, 18), [0, 0.008 + (tube - 0.016) / 2, 0]], [new THREE.CylinderGeometry(0.0041, 0.0052, 0.0025, 18), [0, tube - 0.0068, 0]], [new THREE.CylinderGeometry(0.0041, 0.0041, 0.0056, 18), [0, tube - 0.0028, 0]], [new THREE.CylinderGeometry(0.0050, 0.0036, 0.005, 14), [0, 0.0055, 0]], [across(0.0046, 0.0050), [0, 0, 0]]]), bronze), rod);
  g.userData.noMerge = true; g.traverse((m) => { m.userData.noPick = true; });
  const stay = addStay({ name: id + (side < 0 ? ' left' : ' right'), space: run, a: A, b: B, foot: [wall, A.y, z], move: pivot, tip: [bx, -d, 0], tube: g.children[0], rod, radius: 0.0052, own: ['int.pull', 'int.black', 'int.hingeNickel'] });
  return (act) => { if (act) stay.act = act; const L = reach(); g.quaternion.setFromUnitVectors(up, dir.divideScalar(L)); rod.position.y = L; };
}
let ductDark = null;
/** Round black register: a wide domed flange around six thin slats (3101, 3104, 3105, 3106). Faces +z, centred on its axis. `slant`: the kitchen's show their
 * tops from above (3101); those on the benches are turned the other way, from above one looks in between them and sees only their front edges, and no screws (3104, 3105). */
export function roundVent(r = 0.058, { slant = 0.75, screws = true } = {}) {
  const g = new THREE.Group(); g.name = 'roundVent'; g.userData.static = true; const ri = r * 0.65, blk = lmat('black'), V2 = (x, y) => new THREE.Vector2(x, y);
  const ring = new THREE.LatheGeometry([V2(ri, -0.010), V2(ri, 0.0052), V2(ri + 0.0012, 0.0066), V2(r * 0.86, 0.0070), V2(r * 0.955, 0.0052), V2(r, 0.0018), V2(r, 0)], 64).rotateX(Math.PI / 2); ring.computeVertexNormals();
  const m = new THREE.Mesh(ring, blk.clone()); m.material.side = THREE.DoubleSide; m.castShadow = m.receiveShadow = true; g.add(m);
  const back = new THREE.Mesh(new THREE.CircleGeometry(ri, 48), ductDark ||= new THREE.MeshStandardMaterial({ name: 'ductDark', color: 0x040404, roughness: 1 })); back.position.z = 0.0006; back.receiveShadow = true; g.add(back);      // lit like the rest: an unlit one glowed grey once the eye had got used to the cabin
  const parts = []; for (let i = 0; i < 6; i++) { const y = (i - 2.5) * ri * 0.313, hw = Math.sqrt(Math.max(0, ri * ri - y * y)); if (hw > 0.004) parts.push([boxGeo(hw * 2, 0.0014, 0.0105, { r: 0.0005 }), [0, y, 0.0032], [slant, 0, 0]]); }
  g.add(new THREE.Mesh(mergeAt(parts), blk));
  const sc = new THREE.SphereGeometry(0.0034, 14, 8).scale(1, 1, 0.5); if (screws) g.add(new THREE.Mesh(mergeAt([0.25, 0.75, 1.25, 1.75].map((a) => [sc, [Math.cos(a * Math.PI) * r * 0.86, Math.sin(a * Math.PI) * r * 0.86, 0.0070]])), lmat('blackMatte')));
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
// Moving fronts. All are built in a run's local frame. Opening (local x range,
// y range) is the door's overlay extent; door back sits FRONT_GAP proud of the
// face (z=0) so a closed front never shares a plane with its frame.
// ---------------------------------------------------------------------------
export const FRONT_GAP = 0.002;
function attachActuator(o, pivot, applyFn, kind) {
  const isDrawer = kind === 'drawer';
  const act = new Actuator({
    duration: o.duration ?? (isDrawer ? 0.55 : 0.7), ease: o.ease ?? ease.inOutCubic,
    apply: applyFn,
    onStart: (target) => { if (target > 0) playSfx(isDrawer ? 'drawer' : 'click', pivot, { zone: 'camper', volume: 0.7 }); else if (isDrawer) playSfx('drawer', pivot, { zone: 'camper', volume: 0.5 }); },
    onArrive: (target) => { if (target === 0) playSfx('thunk', pivot, { zone: 'camper', volume: 0.55 }); o.onArrive?.(target); },
  });
  return act;
}

function registerFront(targets, o, act) {
  if (!o.id) return null;
  return registerInteractable(targets, {
    id: o.id, label: o.label || o.id, group: o.group || 'Misc',
    action: () => act.toggle(),
    state: () => (act.isOpen ? 'Open' : 'Closed'),
    verb: () => (act.isOpen ? 'Close' : 'Open'),
    ...(o.enabled ? { enabled: o.enabled } : {}),
  });
}

/**
 * Side-hinged door. o: { run, x0, x1, y0, y1, hinge:'left'|'right', id, label, group,
 * maxAngle, pull:{len, at:[px,py] (local to door, from hinge-side corner), vertical}, t, material, flat, over: how far it laps over the opening at the hinge }
 */
export function hingedDoor(o) {
  const t = o.t ?? 0.019;
  const w = o.x1 - o.x0, h = o.y1 - o.y0;
  const pivot = new THREE.Group(); pivot.userData.mergeKids = true; pivot.userData.bakeOpen = true;
  const hingeX = o.hinge === 'left' ? o.x0 : o.x1;
  pivot.position.set(hingeX, (o.y0 + o.y1) / 2, o.z ?? FRONT_GAP);
  o.run.add(pivot);
  const door = new THREE.Mesh(o.geo || shakerGeo(w, h, t, { flat: o.flat, rail: o.rail, mid: o.mid }), o.material || wood());
  door.castShadow = true; door.receiveShadow = true;
  const sgn = o.hinge === 'left' ? 1 : -1;
  door.userData.front = { id: o.id, move: pivot, w, h, t };
  door.position.set(sgn * w / 2, 0, o.hingeOnFace ? -t / 2 : t / 2);        // hingeOnFace: inset door, hinge pins on its front corner
  pivot.add(door);
  const targets = [door];
  if (o.pull !== false) {
    const p = makePull(o.pull?.len ?? PULL, o.pull?.vertical ?? true);
    const px = o.pull?.x ?? (sgn * (w - 0.045));          // default: near free edge
    const py = o.pull?.y ?? 0;
    p.position.set(px, py, o.hingeOnFace ? 0 : t);
    pivot.add(p); targets.push(p);
  }
  const max = o.maxAngle ?? THREE.MathUtils.degToRad(105);
  const hinges = o.hingeOnFace || o.hinges === false ? null : concealedHinges(o.run, pivot, [-h / 2 + Math.min(0.085, h * 0.22), h / 2 - Math.min(0.085, h * 0.22)], { side: sgn, x: hingeX, y: (o.y0 + o.y1) / 2, z: o.z ?? FRONT_GAP, over: o.over, deep: o.deep, box: o.box });
  if (o.pull !== false) pullScrews(pivot, o.pull?.x ?? (sgn * (w - 0.045)), o.pull?.y ?? 0, o.pull?.len ?? PULL, o.pull?.vertical ?? true);
  if (o.catches && hinges) for (const s of [-1, 1]) { const ends = o.catches === 'ends', dx = sgn * (w - (ends ? 0.036 : 0.030)), dy = s * (h / 2 - (ends ? 0.030 : 0.060)); rollerCatch(o.run, pivot, { x: hingeX + dx, y: (o.y0 + o.y1) / 2 + dy, at: [dx, dy, 0], wall: ends ? [0, s * 0.018] : [sgn * 0.019, 0], upright: !ends }); }      // 'side': on the cabinet's side; 'ends': under the top and on the floor, where two doors meet
  // concealed hinges carry the door sideways as it swings: open, it stands in front of its own cabinet, not beside the edge where a neighbour hangs
  const aside = hinges ? t + 0.004 : 0, zc = pivot.position.z;
  const act = attachActuator(o, pivot, (e) => { const a = e * max; pivot.rotation.y = -sgn * a; pivot.position.x = hingeX + sgn * aside * Math.sin(Math.min(a, Math.PI / 2)); pivot.position.z = zc + (aside ? 0.004 * Math.sin(Math.min(a, Math.PI / 2)) : 0); hinges?.(a); }, 'door');
  const entry = registerFront(targets, o, act); pivot.userData.entry = entry; addFront({ act, node: pivot, parts: targets, angle: max, name: o.label });
  return { pivot, door, act, entry, targets };
}

/** Top-hinged lift-up door (upper cabinets with gas struts). */
export function liftDoor(o) {
  const t = o.t ?? 0.019;
  const w = o.x1 - o.x0, h = o.y1 - o.y0;
  const pivot = new THREE.Group(); pivot.userData.mergeKids = true; pivot.userData.bakeOpen = true;
  pivot.position.set((o.x0 + o.x1) / 2, o.y1, o.z ?? FRONT_GAP);
  o.run.add(pivot);
  const door = new THREE.Mesh(shakerGeo(w, h, t, { flat: o.flat }), o.material || wood());
  door.castShadow = true; door.receiveShadow = true;
  // hingeOnFace: hinge line on the FRONT face (cabover lids: piano hinge on the top surface, the
  // body swings to the open side so it never digs into the rail behind it)
  door.userData.front = { id: o.id, move: pivot, w, h, t };
  door.position.set(0, -h / 2, o.hingeOnFace ? -t / 2 : t / 2);
  pivot.add(door);
  const targets = [door];
  if (o.pull !== false) {
    const p = makePull(o.pull?.len ?? PULL, false);
    p.position.set(o.pull?.x ?? 0, -h + (o.pull?.fromBottom ?? 0.035), o.hingeOnFace ? 0 : t);
    pivot.add(p); targets.push(p);
  }
  // open it stands straight out under the padded roof roll (3091): the concealed hinges drop it by its own thickness as it swings
  const max = o.maxAngle ?? THREE.MathUtils.degToRad(o.hingeOnFace ? 100 : 90), drop = o.drop ?? (o.hingeOnFace ? 0 : t + 0.005), zc = o.z ?? FRONT_GAP;
  const hinges = o.hingeOnFace ? null : concealedHinges(o.run, pivot, [-w / 2 + Math.min(0.11, w * 0.2), w / 2 - Math.min(0.11, w * 0.2)], { lift: true, x: (o.x0 + o.x1) / 2, y: o.y1, z: zc, deep: o.hingeDeep });
  if (o.pull !== false && !o.hingeOnFace) pullScrews(pivot, o.pull?.x ?? 0, -h + (o.pull?.fromBottom ?? 0.035), o.pull?.len ?? PULL, false);
  if (o.catches) { const [e, d] = o.catches; rollerCatch(o.run, pivot, { x: o.x1 - e, y: o.y0 + 0.050, at: [w / 2 - e, -h + 0.050, 0], wall: [d, 0] }); }      // one, low on the viewer's right (3091, 3109): so far from the door's end, and from there to the opening's edge
  const swing = (e) => { const a = e * max; pivot.rotation.x = -a; pivot.position.y = o.y1 - drop * Math.sin(a); pivot.position.z = zc + (o.hingeOnFace ? 0 : 0.004 * Math.sin(a)); return a; };
  // (lap: how far the door covers the frame at its left edge; the strut's foot sits on the cabinet's side there)
  // one strut on the viewer's left, as on the rig; the heavy microwave door has two (3091)
  const struts = o.strut === false ? [] : (o.strut ?? [-1]).map((s) => gasStrut(o.run, pivot, { id: o.id, side: s, wall: s < 0 ? o.x0 + (o.lap ?? 0.012) : o.x1 - 0.012, y1: o.y1, poses: swing }));
  const act = attachActuator(o, pivot, (e) => { hinges?.(swing(e)); for (const f of struts) f(); }, 'door'); for (const f of struts) f(act);
  const entry = registerFront(targets, o, act); pivot.userData.entry = entry; addFront({ act, node: pivot, parts: targets, angle: max, name: o.label });
  return { pivot, door, act, entry, targets };
}

/** Bottom-hinged tip-out / drop-down front. */
export function tipDoor(o) {
  const t = o.t ?? 0.019;
  const w = o.x1 - o.x0, h = o.y1 - o.y0;
  const pivot = new THREE.Group(); pivot.userData.mergeKids = true;
  pivot.position.set((o.x0 + o.x1) / 2, o.y0, o.z ?? FRONT_GAP);
  o.run.add(pivot);
  const door = new THREE.Mesh(o.geo || shakerGeo(w, h, t, { flat: o.flat }), o.material || wood());
  door.castShadow = true; door.receiveShadow = true;
  door.userData.front = { id: o.id, move: pivot, w, h, t };
  door.position.set(0, h / 2, t / 2);
  pivot.add(door);
  const targets = [door];
  if (o.pull !== false) {
    const p = makePull(o.pull?.len ?? PULL, false);
    p.position.set(0, o.pull?.centered ? h / 2 : h - 0.035, o.pull?.centered && !o.flat ? t - PANEL_IN : t);      // in the middle it stands on the recessed panel
    pivot.add(p); targets.push(p);
  }
  if (o.catches) for (const s of [-1, 1]) rollerCatch(o.run, pivot, { x: (o.x0 + o.x1) / 2 + s * (w / 2 - 0.030), y: o.y1 - 0.034, at: [s * (w / 2 - 0.030), h - 0.034, 0], wall: [s * (0.030 - o.over), 0] });
  const max = o.maxAngle ?? THREE.MathUtils.degToRad(30);
  // the same nickel hinges as on the other doors, along the lower edge: a lift-up door's, turned upside down. Their plates sit on the edge of the face frame
  let hinges = null; if (o.over) { const T = new THREE.Group(), K2 = new THREE.Group(); T.rotation.z = K2.rotation.z = Math.PI; T.userData.static = true; o.run.add(T); pivot.add(K2);
    hinges = concealedHinges(T, { add: (m) => K2.add(m), position: { get y() { return -pivot.position.y; }, get z() { return pivot.position.z; } } }, [-w / 2 + Math.min(0.11, w * 0.2), w / 2 - Math.min(0.11, w * 0.2)], { lift: true, x: -(o.x0 + o.x1) / 2, y: -o.y0, z: o.z ?? FRONT_GAP, deep: 0.016, over: o.over }); }
  const act = attachActuator(o, pivot, (e) => { pivot.rotation.x = e * max; if (max < 1) pivot.position.y = o.y0 + (t + 0.002) * Math.sin(e * max); hinges?.(e * max); o.onPose?.(e); }, 'door');      // a tray that only tilts lifts its lower edge, clear of the doors below
  const entry = registerFront(targets, o, act); pivot.userData.entry = entry; addFront({ act, node: pivot, parts: targets, angle: max, name: o.label });
  return { pivot, door, act, entry, targets };
}

/**
 * Drawer: front + Baltic-birch box on full-extension glides.
 * o: { run, x0, x1, y0, y1, depth, travel, id, label, group, contents(boxGroup, w, h, d) }
 */
export function drawer(o) {
  const t = o.t ?? 0.019;
  const w = o.x1 - o.x0, h = o.y1 - o.y0;
  const depth = o.depth ?? 0.42;
  const slide = new THREE.Group(); slide.userData.mergeKids = true;
  const z0 = o.z ?? FRONT_GAP;
  slide.position.set((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, z0);
  o.run.add(slide);
  const front = new THREE.Mesh(shakerGeo(w, h, t, { flat: o.flat ?? true }), o.material || wood());
  front.userData.front = { id: o.id, move: slide, w, h, t };
  front.position.z = t / 2;
  front.castShadow = true; front.receiveShadow = true;
  slide.add(front);
  // birch box (inset from the front overlay)
  const [b0, b1] = o.boxX ?? [o.x0 + 0.025, o.x1 - 0.025], bw = b1 - b0, bh = o.boxY ? o.boxY[1] - o.boxY[0] : Math.max(0.05, h - 0.05), bt = 0.012, bcx = (b0 + b1) / 2 - (o.x0 + o.x1) / 2, bcy = o.boxY ? (o.boxY[0] + o.boxY[1]) / 2 - (o.y0 + o.y1) / 2 : -0.012;   // boxX, boxY: where the box runs
  const bp = [
    [boxGeo(bw, bh, bt, { tile: 0.5 }), [0, 0, -bt / 2]],
    [boxGeo(bw, bh, bt, { tile: 0.5 }), [0, 0, -depth + bt / 2]],
    [boxGeo(bt, bh, depth, { tile: 0.5, grain: 'z' }), [-bw / 2 + bt / 2, 0, -depth / 2]],
    [boxGeo(bt, bh, depth, { tile: 0.5, grain: 'z' }), [bw / 2 - bt / 2, 0, -depth / 2]],
    [boxGeo(bw, 0.008, depth, { tile: 0.5, grain: 'z' }), [0, -bh / 2 + 0.004, -depth / 2]],
  ];
  const boxMesh = new THREE.Mesh(mergeAt(bp), lmat('birch'));
  boxMesh.position.set(0, bcy, 0.003);              // box front panel tucked 3 mm into the drawer front
  boxMesh.receiveShadow = true;
  // the sawn upper edges with their sheets (2818): front and back board from side to side, the two sides between them
  const edge = (len, x, z, turn) => { const g = new THREE.PlaneGeometry(len, bt), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 0.25 + (x * 7.3 + z * 3.1) % 1); g.rotateX(-Math.PI / 2); if (turn) g.rotateY(Math.PI / 2); return [g, [x, bh / 2 + 0.00015, z]]; };
  const edges = new THREE.Mesh(mergeAt([edge(bw, 0, -bt / 2), edge(bw, 0, -depth + bt / 2), edge(depth - 2 * bt, -bw / 2 + bt / 2, -depth / 2, 1), edge(depth - 2 * bt, bw / 2 - bt / 2, -depth / 2, 1)]), lmat('birchPly')); edges.position.copy(boxMesh.position); edges.receiveShadow = true;
  // `room`: how much box fits behind the face while shut. The low drawers have the basement wall right behind them,
  // so their full-depth box (3108) grows out of the cabinet as it slides instead of poking through that wall.
  const boxG = new THREE.Group(); boxG.name = 'drawerBox'; boxG.userData.mergeKids = true; boxG.position.x = bcx; if (o.room) boxG.userData.dynamic = true;
  const grow = (out) => { if (o.room) boxG.scale.z = Math.min(1, (o.room + out) / depth); };
  slide.add(boxG); boxG.add(boxMesh, edges);
  // slim zinc slides along the lower edge of the box: an angle on the drawer, a middle piece with a stop at its end that comes half the way out (3108), and the rail on the
  // cabinet's side, 13 mm from the box, that carries both (hidden in the photo)
  const zinc = mat('steelGalv'), SL = depth * 0.95, sy = bcy - bh / 2, part = (g, x, y, z) => [g, [x, y, z]], metal = (w2, h2, d2) => new THREE.BoxGeometry(w2, h2, d2);
  boxG.add(new THREE.Mesh(mergeAt([-1, 1].flatMap((s) => [part(metal(0.0015, 0.0130, SL), s * (bw / 2 + 0.0010), sy + 0.0062, -SL / 2), part(metal(0.0110, 0.0012, SL), s * (bw / 2 - 0.0038), sy - 0.0008, -SL / 2)])), zinc));
  const middle = new THREE.Mesh(mergeAt([-1, 1].flatMap((s) => [part(metal(0.0042, 0.0150, SL), s * (bw / 2 + 0.0046), sy + 0.0068, -SL / 2), part(metal(0.0060, 0.0195, 0.0070), s * (bw / 2 + 0.0052), sy + 0.0078, -0.0040)])), zinc); middle.name = 'drawerSlide'; middle.position.set((b0 + b1) / 2, (o.y0 + o.y1) / 2, 0); middle.visible = false; middle.receiveShadow = true; middle.userData.noMerge = middle.userData.noPick = true; o.run.add(middle);
  { const RL = SL - 0.021, m = new THREE.Mesh(mergeAt([-1, 1].flatMap((sd) => [part(metal(0.0012, 0.0150, RL), sd * (bw / 2 + 0.0124), sy + 0.0063, -0.0205 - RL / 2), part(metal(0.0108, 0.0012, RL), sd * (bw / 2 + 0.0076), sy - 0.0018, -0.0205 - RL / 2)])), zinc); m.name = 'drawerRail'; m.position.copy(middle.position); m.userData.static = true; m.receiveShadow = true; o.run.add(m); }
  if (o.contents) { const cg = new THREE.Group(); cg.userData.mergeKids = true; cg.position.set(bcx, -bh / 2 - 0.008, -depth / 2); slide.add(cg); o.contents(cg, bw - 0.03, bh, depth - 0.03); }
  const targets = [front];
  if (o.pull !== false) {
    const p = makePull(o.pull?.len ?? PULL, false);
    p.position.set(o.pull?.x ?? 0, o.pull?.y ?? 0, t);
    slide.add(p); targets.push(p);
  }
  const travel = o.travel ?? depth * 0.92;
  const act = attachActuator(o, slide, (e) => { slide.position.z = z0 + e * travel; middle.position.z = z0 - 0.002 + e * travel / 2; middle.visible = e > 0.002; grow(e * travel); }, 'drawer');
  const entry = registerFront(targets, o, act); slide.userData.entry = entry; addFront({ act, node: slide, parts: targets, name: o.label });
  return { slide, front, act, entry, targets };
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
/** World-space box of an object (after it's placed). */
export function worldBox(obj) { obj.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(obj); }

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

/** Rounded-rect plate mesh (for panels/remotes), facing +z, thickness d. */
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
