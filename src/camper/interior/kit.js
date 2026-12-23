// Shared kit for the camper interior: dimensions, local materials, cabinet
// carcasses, shaker doors, drawers, lift-up doors, pulls, colliders, sounds.
//
// "Run" frames: cabinets are authored in a local face frame where
//   +x = viewer's right when facing the cabinet, +y = up, +z = out of the face.
// makeRun(dir, faceCoord) returns a Group oriented/positioned for that face.
import * as THREE from 'three';
import { CAMPER, ZONES, xr, IN } from '../../layout.js';
import { mat, matTiled } from '../../core/materials.js';
import { boxProjectUV, mergeGeometries, roundedRectShape } from '../../core/geom.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';

export { xr, IN };
const I = CAMPER.interior;

// ---------------------------------------------------------------------------
// Key interior dimensions (world meters)
// ---------------------------------------------------------------------------
// The room is anchored to its FRONT wall: 5421 puts the lower box's front wall at I.xFront, and in
// 3107/3105 the bed rail, the cab-thru window wall and the radio wall are all one plane.
// Rear→front spacing from 3076 (tilt-corrected with the four equal ceiling lights) and 3077/2340.
export const K = {
  F: CAMPER.floorY,                 // aisle floor 1.305
  W: CAMPER.wingFloorY,             // wing surface 1.585 — also the raised vinyl step and the platform under the table (3095, 3104)
  CT: ZONES.counterTopY,            // counter top 2.219
  CEIL: CAMPER.ceilingY,            // 3.337
  PLAT: CAMPER.bedPlatformY,        // 2.220
  CABUNDER: CAMPER.caboverUndersideY,
  xR: I.xRear, xF: I.xFront, zL: I.zLeft, zR: I.zRight,
  basement: I.basementInnerHalf,    // 0.582
  KF: 0.500,                        // kitchen base face plane (z): leaves 3" of drawer depth inside the basement wall below the wing floor
  UF: 0.735,                        // kitchen upper door front plane (z): deep enough for the microwave (3085, 3091)
  DUF: -0.875,                      // dinette upper door front plane (z)
  upperBot: 2.870, upperTop: 3.200, // kitchen upper boxes: bottoms just above the window frame (3091, 6178)
  bulkX: 1.275,                     // front wall, room side: bed opening, radio, cab-thru window all in this plane
  bedEdgeX: 1.305,                  // front wall, bed side
  partX: [-0.558, -0.546],          // wallpapered partition between the fridge column and the range (5576, 3091)
  bedOpenZ: [-0.700, 0.640],        // bed opening, inside the wood trim (3085, 3119)
  bedOpenTop: 3.160,
  bedNotch: { z: 0.420, y: 0.165 }, // lower right corner of the opening steps up over the counter end (3085)
  bathX1: -0.696,                   // bath front wall plane
  bathZ: -0.270,                    // bath aisle wall plane (aisle face)
  bathFloor: 1.600,
  seatTop: 1.945,                   // cushion tops / bench decks / table: table just under counter height (5576), seat from 3095 and 3104
  seatBase: 1.830,
  tableTop: 2.185,
  dinetteAisleZ: -0.164,
};

// ---------------------------------------------------------------------------
// Local materials (shared within the interior)
// ---------------------------------------------------------------------------
const M = new Map();
export function lmat(name) {
  if (M.has(name)) return M.get(name);
  let m;
  switch (name) {
    case 'birch': m = new THREE.MeshStandardMaterial({ color: 0xd9c3a0, roughness: 0.7 }); break;
    case 'birchEdge': m = new THREE.MeshStandardMaterial({ color: 0xcfb48a, roughness: 0.75 }); break;
    case 'cabInterior': m = new THREE.MeshStandardMaterial({ color: 0xcdbfae, roughness: 0.85 }); break;
    case 'pull': m = new THREE.MeshStandardMaterial({ color: 0x6b645d, metalness: 0.9, roughness: 0.42 }); break;   // satin gunmetal
    case 'black': m = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.55 }); break;
    case 'blackMatte': m = new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.85 }); break;
    case 'whitePlastic': m = new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.4 }); break;
    case 'linerWhite': m = new THREE.MeshStandardMaterial({ color: 0xf4f4f1, roughness: 0.35 }); break;
    case 'lcdOff': m = new THREE.MeshStandardMaterial({ color: 0x1a1f1c, roughness: 0.2 }); break;
    case 'tableTop': m = mat('greystokes').clone(); break;
    case 'edgeDark': m = new THREE.MeshStandardMaterial({ color: 0x3a3029, roughness: 0.5 }); break;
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
/** The darker ply behind them: face frames, end panels, big walls (2340, 3103, 3104). */
export const ply = () => mat('greystokesPly');

// Every piece of oak is cut from its own spot in the board texture (scripts/tex/gen.mjs): narrow parts from one of eight straight-grained
// 75 mm boards (v 0–0.6 m), wide ones from the two flame-figured panels (v 0.6–0.9–1.2 m). Along the grain a part stays inside the
// 1.2 m tile, whose ends do not meet; longer parts are stretched to fit. Seeded, so the same build always looks the same.
let _seed = 20261222;
const rand = () => { _seed ^= _seed << 13; _seed ^= _seed >>> 17; _seed ^= _seed << 5; return (_seed >>> 0) / 4294967296; };
function cutBoard(g, w, h, d, grain) {
  const along = { x: w, y: h, z: d }[grain], across = Math.max(...['x', 'y', 'z'].filter((k) => k !== grain).map((k) => ({ x: w, y: h, z: d }[k]))), slack = (room) => (rand() - 0.5) * Math.max(0, room - across - 0.004);
  const v = across < 0.073 ? ((rand() * 8 | 0) + 0.5) * 0.075 + slack(0.075) : across < 0.297 ? (rand() < 0.5 ? 0.75 : 1.05) + slack(0.3) : 0.9 + slack(0.6);
  const fit = Math.min(1, 1.19 / along), u = 0.6 + (rand() - 0.5) * Math.max(0, 1.19 - along * fit), flip = rand() < 0.5 ? -1 : 1, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 0.6 * fit * flip + u) / 0.6, uv.getY(i) + v / 0.6);
  return g;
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
export function shakerGeo(w, h, t = 0.019, { rail = null, flat = false, mid = null } = {}) {   // not cached: every door gets its own boards
  const r = rail ?? Math.min(0.058, Math.min(w, h) * 0.2);
  let geo;
  if (flat || w < 0.12 || h < 0.09) {
    geo = boxGeo(w, h, t, { grain: w > h ? 'x' : 'y', r: 0.0025 });
  } else {
    const inset = 0.006;
    const parts = [
      [boxGeo(r, h, t, { grain: 'y', r: 0.002 }), [-w / 2 + r / 2, 0, 0]],
      [boxGeo(r, h, t, { grain: 'y', r: 0.002 }), [w / 2 - r / 2, 0, 0]],
      [boxGeo(w - 2 * r, r, t, { grain: 'x', r: 0.002 }), [0, h / 2 - r / 2, 0]],
      [boxGeo(w - 2 * r, r, t, { grain: 'x', r: 0.002 }), [0, -h / 2 + r / 2, 0]],
      [boxGeo(w - 2 * r + 0.004, h - 2 * r + 0.004, t - inset, { grain: w > h ? 'x' : 'y' }), [0, 0, -inset / 2]],   // wide lift-up doors: the figure lies down (3085, 3103, 2340)
      ...(mid == null ? [] : [[boxGeo(w - 2 * r, r, t - 0.0004, { grain: 'x', r: 0.002 }), [0, mid, 0]]]),   // mid rail (tall two-panel doors)
    ];
    geo = mergeAt(parts);
  }
  return geo;
}

/** Arched bar pull (oil-rubbed bronze), length along local x, protruding +z. */
const pullCache = new Map();
export function pullGeo(len) {
  // flanged rectangular feet, square legs sweeping into a flattened, gently arched bar (3096, 3079, 2796)
  if (pullCache.has(len)) return pullCache.get(len);
  const h = len / 2, H = 0.0250, R = 0.0135, pts = [];
  pts.push([-h, 0.0015], [-h, 0.0070]); for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push([-h + R * 1.25 * (1 - Math.cos(a)), H - R + R * Math.sin(a) * 0.86]); }
  for (const t of [0.42, 0.68, 0.88]) pts.push([-h * (1 - t), H + 0.0026 * Math.sin(t * Math.PI / 2)]); pts.push([0, H + 0.0027]);
  const all = [...pts, ...pts.slice(0, -1).reverse().map(([x, z]) => [-x, z])], path = new THREE.CatmullRomCurve3(all.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const NS = 64, NR = 20, pos = [], idx = [], P = new THREE.Vector3(), T = new THREE.Vector3(), sq = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i <= NS; i++) {
    const u = i / NS; path.getPointAt(u, P); path.getTangentAt(u, T);
    const d = Math.min(u, 1 - u) * path.getLength(), k = THREE.MathUtils.smoothstep(d, 0.002, 0.034), wide = THREE.MathUtils.lerp(0.0088, 0.0052, k), thick = THREE.MathUtils.lerp(0.0056, 0.0036, k);   // half sizes: broad foot, slim bar
    for (let r = 0; r <= NR; r++) { const a = r / NR * Math.PI * 2, q = sq(Math.cos(a), 0.55) * thick; pos.push(P.x - T.z * q, sq(Math.sin(a), 0.55) * wide, P.z + T.x * q); }
  }
  for (let i = 0; i < NS; i++) for (let r = 0; r < NR; r++) { const a = i * (NR + 1) + r, b = a + NR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const bar = new THREE.BufferGeometry(); bar.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bar.setIndex(idx); bar.computeVertexNormals();
  { const N = bar.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i <= NS; i++) { const a = i * (NR + 1), b = a + NR; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
  bar.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  const merged = mergeAt([[bar, [0, 0, 0]], ...[-1, 1].map((s2) => [boxGeo(0.0135, 0.0205, 0.0024, { r: 0.0008 }), [s2 * h, 0, 0.0012]])]);
  pullCache.set(len, merged);
  return merged;
}
export function makePull(len = 0.128, vertical = false) {
  const m = new THREE.Mesh(pullGeo(len), lmat('pull'));
  if (vertical) m.rotation.z = Math.PI / 2;
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------------------
// Hollow carcass behind a face (local frame): open toward +z.
// x0..x1, y0..y1, from z=-depth to z=0.
// ---------------------------------------------------------------------------
// The box is grown 2 mm past the opening on every side (its outer faces sit inside the
// face frame / neighbours instead of touching them) and its front edges are recessed
// 3 mm behind the face plane, so no carcass face is coplanar with a frame face.
export const CARCASS_RECESS = 0.003;
export function hollowBox(parent, x0, x1, y0, y1, depth, { t = 0.012, mat: m = null, shelves = [], noTop = false, dip = null } = {}) {
  const im = m || lmat('cabInterior'), paper = m && m === matTiled('wallpaper', 1, 1);
  const box = (w, h, d) => boxGeo(w, h, d, paper ? { tile: 0.9 } : {});                  // papered cabinets carry the wall's linen at its real scale
  const g = new THREE.Group(); g.userData.static = true;
  const g0 = paper ? t : 0.002;                                                         // papered: its walls stand behind the face frame, flush with the opening
  x0 -= g0; x1 += g0; y0 -= g0; y1 += g0;
  const z1 = -CARCASS_RECESS, d = depth - CARCASS_RECESS, zc = z1 - d / 2;
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const parts = [
    dip && dip.y < y1 ? [box(w, dip.y - y0, t), [cx, (y0 + dip.y) / 2, -depth + t / 2]] : [box(w, h, t), [cx, cy, -depth + t / 2]],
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
  const mesh = new THREE.Mesh(mergeAt(parts), im);
  mesh.receiveShadow = true; mesh.castShadow = paper;       // the deep papered ones keep sun from the shell's corner joints out
  g.add(mesh);
  parent.add(g);
  return g;
}

/** Face frame slab (local) covering rect with rectangular holes. Front at z=0. */
export function faceFrame(parent, x0, x1, y0, y1, holes, { t = 0.019, material = null } = {}) {
  const s = new THREE.Shape();
  s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.lineTo(x0, y0);
  for (const [hx0, hx1, hy0, hy1] of holes) {
    const p = new THREE.Path();
    p.moveTo(hx0, hy0); p.lineTo(hx0, hy1); p.lineTo(hx1, hy1); p.lineTo(hx1, hy0); p.lineTo(hx0, hy0);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
  g.translate(0, 0, -t);
  g.computeVertexNormals();
  boxProjectUV(g, 0.6, { grainAxis: 'y' });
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
    state: () => (act.target > 0.5 ? 'Open' : 'Closed'),
    verb: () => (act.target > 0.5 ? 'Close' : 'Open'),
    ...(o.enabled ? { enabled: o.enabled } : {}),
  });
}

/**
 * Side-hinged door. o: { run, x0, x1, y0, y1, hinge:'left'|'right', id, label, group,
 * maxAngle, pull:{len, at:[px,py] (local to door, from hinge-side corner), vertical}, t, material, flat }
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
    const p = makePull(o.pull?.len ?? 0.128, o.pull?.vertical ?? true);
    const px = o.pull?.x ?? (sgn * (w - 0.045));          // default: near free edge
    const py = o.pull?.y ?? 0;
    p.position.set(px, py, o.hingeOnFace ? 0 : t);
    pivot.add(p); targets.push(p);
  }
  const max = o.maxAngle ?? THREE.MathUtils.degToRad(105);
  const act = attachActuator(o, pivot, (e) => { pivot.rotation.y = -sgn * e * max; }, 'door');
  const entry = registerFront(targets, o, act); pivot.userData.entry = entry;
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
    const p = makePull(o.pull?.len ?? 0.128, false);
    p.position.set(o.pull?.x ?? 0, -h + (o.pull?.fromBottom ?? 0.035), o.hingeOnFace ? 0 : t);
    pivot.add(p); targets.push(p);
  }
  // gas strut (visual): a thin rod from carcass side to door, shown when open
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), lmat('black'));
  strut.visible = false; strut.userData.noMerge = true; strut.scale.y = 0.01; strut.position.set(o.x0 + 0.02, o.y1 - 0.05, -0.06);
  if (o.strut !== false) o.run.add(strut);
  const max = o.maxAngle ?? THREE.MathUtils.degToRad(100);
  const a0 = new THREE.Vector3(), a1 = new THREE.Vector3();
  const act = attachActuator(o, pivot, (e) => {
    pivot.rotation.x = -e * max;
    strut.visible = o.strut !== false && e > 0.02;
    if (strut.visible) {
      // anchor on carcass side wall, 40% down, 6cm back; attach on door 30% from hinge
      a0.set(o.x0 + 0.02, o.y1 - h * 0.45, -0.06);
      const ang = e * max, d = h * 0.32;
      a1.set(o.x0 + 0.02, o.y1 - Math.cos(ang) * d, Math.sin(ang) * d);
      strut.position.copy(a0).add(a1).multiplyScalar(0.5);
      strut.scale.y = a0.distanceTo(a1);
      strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a1.clone().sub(a0).normalize());
    }
  }, 'door');
  const entry = registerFront(targets, o, act); pivot.userData.entry = entry;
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
    const p = makePull(o.pull?.len ?? 0.128, false);
    p.position.set(0, o.pull?.centered ? h / 2 : h - 0.035, t);
    pivot.add(p); targets.push(p);
  }
  const max = o.maxAngle ?? THREE.MathUtils.degToRad(30);
  const act = attachActuator(o, pivot, (e) => { pivot.rotation.x = e * max; o.onPose?.(e); }, 'door');
  const entry = registerFront(targets, o, act); pivot.userData.entry = entry;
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
  const front = new THREE.Mesh(shakerGeo(w, h, t, { flat: o.flat ?? h < 0.16 }), o.material || wood());
  front.userData.front = { id: o.id, move: slide, w, h, t };
  front.position.z = t / 2;
  front.castShadow = true; front.receiveShadow = true;
  slide.add(front);
  // birch box (inset from the front overlay)
  const [b0, b1] = o.boxX ?? [o.x0 + 0.025, o.x1 - 0.025], bw = b1 - b0, bh = Math.max(0.05, h - 0.05), bt = 0.012, bcx = (b0 + b1) / 2 - (o.x0 + o.x1) / 2;   // boxX: box narrower than its front
  const bp = [
    [boxGeo(bw, bh, bt, { tile: 0.5 }), [0, 0, -bt / 2]],
    [boxGeo(bw, bh, bt, { tile: 0.5 }), [0, 0, -depth + bt / 2]],
    [boxGeo(bt, bh, depth, { tile: 0.5, grain: 'z' }), [-bw / 2 + bt / 2, 0, -depth / 2]],
    [boxGeo(bt, bh, depth, { tile: 0.5, grain: 'z' }), [bw / 2 - bt / 2, 0, -depth / 2]],
    [boxGeo(bw, 0.008, depth, { tile: 0.5, grain: 'z' }), [0, -bh / 2 + 0.004, -depth / 2]],
  ];
  const boxMesh = new THREE.Mesh(mergeAt(bp), lmat('birch'));
  boxMesh.position.set(0, -0.012, 0.003);              // box front panel tucked 3 mm into the drawer front
  boxMesh.receiveShadow = true;
  // `room`: how much box fits behind the face while shut. The low drawers have the basement wall right behind them,
  // so their full-depth box (3108) grows out of the cabinet as it slides instead of poking through that wall.
  const boxG = new THREE.Group(); boxG.name = 'drawerBox'; boxG.userData.mergeKids = true; boxG.position.x = bcx; if (o.room) boxG.userData.dynamic = true;
  const grow = (out) => { if (o.room) boxG.scale.z = Math.min(1, (o.room + out) / depth); };
  slide.add(boxG); boxG.add(boxMesh);
  // glides
  for (const s of [-1, 1]) boxG.add(meshBox(0.012, 0.035, depth * 0.95, mat('stainlessDark'), [s * (bw / 2 + 0.008), -0.01, -depth / 2 - 0.008], { cast: false }));
  if (o.contents) { const cg = new THREE.Group(); cg.userData.mergeKids = true; cg.position.set(bcx, -bh / 2 - 0.008, -depth / 2); slide.add(cg); o.contents(cg, bw - 0.03, bh, depth - 0.03); }
  const targets = [front];
  if (o.pull !== false) {
    const p = makePull(o.pull?.len ?? 0.128, false);
    p.position.set(o.pull?.x ?? 0, o.pull?.y ?? 0, t);
    slide.add(p); targets.push(p);
  }
  const travel = o.travel ?? depth * 0.92;
  const act = attachActuator(o, slide, (e) => { slide.position.z = z0 + e * travel; grow(e * travel); }, 'drawer');
  const entry = registerFront(targets, o, act); slide.userData.entry = entry;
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
  const c = document.createElement('canvas'); c.width = pxW; c.height = pxH;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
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
export function rocker({ w = 0.016, h = 0.028, color = 0x151515, ledColor = null } = {}) {
  const g = new THREE.Group();
  const bezel = plate(w + 0.008, h + 0.008, 0.004, 0.002, lmat('black'));
  g.add(bezel);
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
