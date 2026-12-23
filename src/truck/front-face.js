// 2023+ Super Duty Lariat front, modelled from measurements un-projected out of
// photo 9575 (camera + plan bow solved jointly from left/right symmetric features):
//  - grille: chrome top and bottom bars over a gloss-black hex lattice whose
//    horizontal webs carry chrome dashes (columns every 17 cm, rows every 5.3 cm);
//  - each chrome bar runs on into the headlamp, U-turns outboard, comes back
//    inboard and meets the other in a nose: one continuous "3"-shaped ribbon;
//  - a wide frosted LED light guide ("C-clamp") wraps outside the ribbon, with a
//    clear/chrome edge and the amber marker on the body side;
//  - clear-lens pockets with fluted chrome reflectors between the ribbon's legs;
//  - a sculpted chrome bumper (one trimmed surface with rolled lips) with raised
//    tabs, a big chamfered centre opening, fog pockets, and a tall black air dam.
// Everything is authored flat (h = forward depth, y, z) and bent by frontBow(z).
// World frame: +X forward, +Y up, +Z passenger side.
import * as THREE from 'three';
import { frontBow } from './dims.js';
import { TM, fordOvalMat, plateMat } from './mats.js';
import { patch } from './loft.js';
import { frameGeometry } from '../core/geom.js';
import { roundedBoxGeo } from './body-cab.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const std = (k, o) => once(k, () => { const m = new THREE.MeshStandardMaterial(o); m.name = k; return m; });
const M = {
  honey: () => std('grilleGloss', { color: 0x121213, roughness: 0.2, metalness: 0.3 }),
  recess: () => std('deepBlack', { color: 0x040404, roughness: 0.95, side: THREE.DoubleSide }),
  bezel: () => std('bezelGrey', { color: 0x3a3c40, roughness: 0.36, metalness: 0.35, side: THREE.DoubleSide }),
  plastic: () => std('damBlack', { color: 0x151516, roughness: 0.62, side: THREE.DoubleSide }),
  sensor: () => std('sensorGrey', { color: 0x8c9096, roughness: 0.3, metalness: 0.9 }),
  reflector: () => TM.reflectorDS(),
  lens: () => once('lampLens', () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.07, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false, side: THREE.DoubleSide })),
};

// ------------------------------------------------------------------ 2D helpers
/** Round polygon corners (convex or concave), radius per corner or shared. */
function fillet(pts, radii, seg = 6, closed = true) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) { out.push(pts[i]); continue; }
    const p0 = pts[(i - 1 + n) % n], p = pts[i], p1 = pts[(i + 1) % n], r = Array.isArray(radii) ? radii[i] : radii;
    const ax = p0[0] - p[0], ay = p0[1] - p[1], bx = p1[0] - p[0], by = p1[1] - p[1], la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    const ux = ax / la, uy = ay / la, vx = bx / lb, vy = by / lb, th = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy)));
    if (!(r > 0) || Math.abs(th - Math.PI) < 1e-3) { out.push(p); continue; }
    const dd = Math.min(r / Math.tan(th / 2), la * 0.49, lb * 0.49), rr = dd * Math.tan(th / 2);
    const mx = ux + vx, my = uy + vy, lm = Math.hypot(mx, my), cd = rr / Math.sin(th / 2), cx = p[0] + (mx / lm) * cd, cy = p[1] + (my / lm) * cd;
    const a0 = Math.atan2(p[1] + uy * dd - cy, p[0] + ux * dd - cx); let da = Math.atan2(p[1] + vy * dd - cy, p[0] + vx * dd - cx) - a0;
    while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= seg; k++) { const an = a0 + (da * k) / seg; out.push([cx + rr * Math.cos(an), cy + rr * Math.sin(an)]); }
  }
  return out;
}
/** Subdivide long edges so bent parts follow the bow. */
function dense(pts, step = 0.02, closed = false) {
  const out = [], n = pts.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * (j / k), a[1] + (b[1] - a[1]) * (j / k)]);
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
const mirrorPath = (pts) => [...pts, ...pts.slice().reverse().map(([z, y]) => [-z, y])];   // z ≥ 0 half → full contour

const dBow = (z) => (frontBow(z + 1e-4) - frontBow(z - 1e-4)) / 2e-4;
/** Indexed geometry from bent vertices with analytic normals; winding made to agree with them. */
function meshGeo(verts, tris) {
  const n = verts.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = [];
  verts.forEach((v, i) => { pos.set(v.p, i * 3); nor.set(v.n, i * 3); });
  for (const [a, b, c] of tris) {
    const A = verts[a].p, B = verts[b].p, C = verts[c].p;
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const s = [0, 1, 2].map((k) => verts[a].n[k] + verts[b].n[k] + verts[c].n[k]);
    if (nx * s[0] + ny * s[1] + nz * s[2] >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
/** (h, y, z) + flat normal (nh, ny, nz) → bent world vertex on face plane X0. */
function vtx(X0, h, y, z, nh, ny, nz) {
  const k = nz + dBow(z) * nh, l = Math.hypot(nh, ny, k) || 1;
  return { p: [X0 + h - frontBow(z), y, z], n: [nh / l, ny / l, k / l] };
}

/**
 * Sweep an open cross-section [[n, h], ...] (n = in-plane offset to the left of travel, h = forward)
 * along a path [[z, y], ...]. Flats stay flat and corners stay crisp (support points beside each corner).
 */
function sweep(path, section, X0, { closed = false, capEnds = true, cut = 0 } = {}) {
  const sec = [];
  for (let i = 0; i < section.length; i++) {
    const p = section[i];
    if (i > 0) { const q = section[i - 1], l = Math.hypot(p[0] - q[0], p[1] - q[1]), e = Math.min(0.0012, l * 0.3) / l; sec.push([p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e]); }
    sec.push(p);
    if (i < section.length - 1) { const q = section[i + 1], l = Math.hypot(p[0] - q[0], p[1] - q[1]), e = Math.min(0.0012, l * 0.3) / l; sec.push([p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e]); }
  }
  const sn = sec.map((_, i) => {
    let a = 0, b = 0;
    for (const j of [i - 1, i]) { if (j < 0 || j >= sec.length - 1) continue; const dx = sec[j + 1][0] - sec[j][0], dh = sec[j + 1][1] - sec[j][1], l = Math.hypot(dx, dh) || 1; a += -dh / l; b += dx / l; }
    const l = Math.hypot(a, b) || 1; return [a / l, b / l];
  });
  const sgn = sec[sec.length - 1][0] > sec[0][0] ? 1 : -1;            // section must read outward (+h)
  const n = path.length, verts = [], tris = [], K = sec.length;
  for (let i = 0; i < n; i++) {
    const a = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let tz = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tz, ty) || 1; tz /= l; ty /= l;
    const Nz = -ty, Ny = tz, sh = closed ? 0 : i === 0 ? cut : i === n - 1 ? -cut : 0;   // cut: mitred (diagonal) ends
    for (let j = 0; j < K; j++) verts.push(vtx(X0, sec[j][1], path[i][1] + Ny * sec[j][0] + ty * sh * sec[j][0], path[i][0] + Nz * sec[j][0] + tz * sh * sec[j][0], sgn * sn[j][1], sgn * sn[j][0] * Ny, sgn * sn[j][0] * Nz));
  }
  const rows = closed ? n : n - 1;
  for (let i = 0; i < rows; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = ((i + 1) % n) * K + j; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
  if (!closed && capEnds) for (const [i, d] of [[0, -1], [n - 1, 1]]) {
    const q = path[i === 0 ? 1 : n - 2], p = path[i]; let tz = d * (i === 0 ? q[0] - p[0] : p[0] - q[0]), ty = d * (i === 0 ? q[1] - p[1] : p[1] - q[1]); const l = Math.hypot(tz, ty); tz /= l; ty /= l;
    const base = verts.length;
    for (let j = 0; j < K; j++) { const v = verts[i * K + j]; verts.push({ p: v.p, n: vtx(X0, 0, 0, p[0], 0, ty, tz).n }); }
    for (let j = 0, k = K - 1; j + 1 < k;) { tris.push([base + j, base + j + 1, base + k]); if (j + 1 < k - 1) tris.push([base + j + 1, base + k - 1, base + k]); j++; k--; }   // zip across the section
  }
  return meshGeo(verts, tris);
}

/** Flat plate (shape in z/y with optional holes) at depth h(z,y), bent; interior is grid-tessellated and trimmed. */
function trimmed(outer, holes, X0, hf, { cell = 0.008, roll = 0 } = {}) {
  const loops = [outer, ...holes];
  const segs = []; loops.forEach((L) => L.forEach((p, i) => { const q = L[(i + 1) % L.length]; segs.push([p[0], p[1], q[0], q[1]]); }));
  const inside = (z, y) => { let c = false; for (const [az, ay, bz, by] of segs) if ((ay > y) !== (by > y) && z < ((bz - az) * (y - ay)) / (by - ay) + az) c = !c; return c; };
  const sd = (z, y) => { let m = 1e9; for (const [az, ay, bz, by] of segs) { const dz = bz - az, dy = by - ay, t = Math.max(0, Math.min(1, ((z - az) * dz + (y - ay) * dy) / (dz * dz + dy * dy || 1))); const e = (z - az - dz * t) ** 2 + (y - ay - dy * t) ** 2; if (e < m) m = e; } m = Math.sqrt(m); return inside(z, y) ? m : -m; };
  const Rl = (d) => (roll && d < roll ? roll - Math.sqrt(Math.max(0, roll * roll - (roll - Math.max(0, d)) ** 2)) : 0);
  let z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [z, y] of outer) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const nz = Math.ceil((z1 - z0) / cell), ny = Math.ceil((y1 - y0) / cell), sz = (z1 - z0) / nz, sy = (y1 - y0) / ny;
  const D = new Float32Array((nz + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nz; i++) D[j * (nz + 1) + i] = sd(z0 + i * sz, y0 + j * sy);
  const H = (z, y, d) => hf(z, y) - Rl(d);
  const verts = [], tris = [], map = new Map();
  const put = (key, z, y, d) => {
    if (map.has(key)) return map.get(key);
    const e = 0.0006; let nzv, nyv, nh = 1;
    const hz = hf(z + e, y) - hf(z - e, y), hy = hf(z, y + e) - hf(z, y - e);
    nzv = -hz / (2 * e); nyv = -hy / (2 * e);
    if (roll && d < roll) {                                    // rolled lip: tilt the normal toward the trimmed edge
      const gz = sd(z + e, y) - sd(z - e, y), gy = sd(z, y + e) - sd(z, y - e), gl = Math.hypot(gz, gy) || 1, q = Math.min(0.999, (roll - Math.max(0, d)) / roll), sl = q / Math.sqrt(1 - q * q);
      nzv -= (gz / gl) * sl; nyv -= (gy / gl) * sl;
    }
    verts.push(vtx(X0, H(z, y, Math.max(0, d)), y, z, nh, nyv, nzv)); map.set(key, verts.length - 1); return verts.length - 1;
  };
  const P = (i, j) => ({ k: j * (nz + 1) + i, z: z0 + i * sz, y: y0 + j * sy, d: D[j * (nz + 1) + i] });
  const clip = (T) => {
    const out = [];
    for (let i = 0; i < 3; i++) {
      const a = T[i], b = T[(i + 1) % 3];
      if (a.d >= 0) out.push(put(a.k, a.z, a.y, a.d));
      if ((a.d >= 0) !== (b.d >= 0)) { const lo = a.k < b.k ? a : b, hi = a.k < b.k ? b : a, t = lo.d / (lo.d - hi.d); out.push(put(`${lo.k}_${hi.k}`, lo.z + (hi.z - lo.z) * t, lo.y + (hi.y - lo.y) * t, 0)); }
    }
    for (let i = 1; i < out.length - 1; i++) tris.push([out[0], out[i], out[i + 1]]);
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nz; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); clip([a, b, c]); clip([a, c, d]); }
  return meshGeo(verts, tris);
}
/** Black tub behind an opening: walls along the contour from depth h0 back to h1, plus a back plate. */
function tubGeo(loop, X0, h0, h1, grow = 0.003) {
  const n = loop.length, verts = [], tris = []; let cz = 0, cy = 0; loop.forEach(([z, y]) => { cz += z / n; cy += y / n; });
  const ring = loop.map(([z, y], i) => { const a = loop[(i - 1 + n) % n], b = loop[(i + 1) % n]; let tz = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tz, ty) || 1; let nz = ty / l, ny = -tz / l; if (nz * (z - cz) + ny * (y - cy) < 0) { nz = -nz; ny = -ny; } return [z + nz * grow, y + ny * grow, -nz, -ny]; });
  ring.forEach(([z, y, nz, ny]) => { verts.push(vtx(X0, h0(z, y), y, z, 0, ny, nz), vtx(X0, h1, y, z, 0, ny, nz)); });
  for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
  return meshGeo(verts, tris);
}

/** Light in a lit lamp pocket: a hot centre at the LED fading along the vertical flutes. */
let _pg = null;
function pocketGlow() {
  if (_pg) return _pg;
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 96);
  const x0 = 157, r = g.createRadialGradient(x0, 50, 2, x0, 50, 135); for (const [t, v] of [[0, 255], [0.10, 215], [0.25, 130], [0.5, 66], [0.8, 26], [1, 8]]) r.addColorStop(t, `rgb(${v},${v},${v})`); g.fillStyle = r; g.fillRect(0, 0, 256, 96);
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.30)' : 'rgba(255,255,255,0.07)'; g.fillRect(i * 10, 0, 6, 96); }
  const e = g.createLinearGradient(0, 0, 0, 96); e.addColorStop(0, 'rgba(0,0,0,0.75)'); e.addColorStop(0.18, 'rgba(0,0,0,0)'); e.addColorStop(0.85, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,0.75)'); g.fillStyle = e; g.fillRect(0, 0, 256, 96);
  _pg = new THREE.CanvasTexture(c); _pg.colorSpace = THREE.SRGBColorSpace; return _pg;
}

export function buildFrontFace(root, out) {
  const chrome = TM.chromeDS(), gloss = TM.gloss();
  const g = new THREE.Group(); g.name = 'frontFace'; root.add(g);
  out.lamps.low = []; out.lamps.high = []; out.lamps.glowLow = []; out.lamps.glowHigh = []; out.lamps.drl = []; out.lamps.turnF = []; out.lamps.fog = [];
  const add = (geo, mat, name, parent = g, shadow = false) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; };
  const X0 = 5.345;                                            // grille / lamp face plane at the centreline
  const at = (h, y, z) => [X0 + h - frontBow(z), y, z];
  const yaw = (z) => Math.atan(dBow(z));                       // rotation that faces a flat part along the bow

  // black support behind everything (nothing shows through between parts)
  add(trimmed([[-0.975, 0.76], [0.975, 0.76], [0.975, 1.30], [-0.975, 1.30]], [], X0, () => -0.085, { cell: 0.05 }), M.recess(), 'frontSupport');

  // ------------------------------------------------------------ chrome ribbon
  // Grille bars that continue into each lamp as one "3"-shaped path (z ≥ 0 half, mirrored, closed).
  const W = 0.0148;
  const half = fillet([[0, 1.191], [0.877, 1.191], [0.902, 1.164], [0.902, 1.108], [0.866, 1.061], [0.628, 1.061], [0.611, 1.043], [0.611, 0.99], [0.628, 0.972], [0.870, 0.972], [0.901, 0.942], [0.901, 0.884], [0.878, 0.852], [0, 0.852]],
    [0, 0.02, 0.022, 0.024, 0.024, 0.016, 0.016, 0.016, 0.016, 0.024, 0.024, 0.022, 0.02, 0], 6, false);
  const loop = dense(mirrorPath(half).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-5).slice(0, -1), 0.012, true);
  const ribbon = [[-W, -0.045], [-W, 0.006], [-W + 0.0065, 0.0165], [W - 0.0065, 0.0165], [W, 0.006], [W, -0.045]];
  add(sweep(loop, ribbon, X0, { closed: true }), chrome, 'chromeRibbon', g, true);
  // heavier caps over the bars across the grille (sky-facing top facet, near-vertical front). They run right up to the lamps' light
  // guides and end on the same diagonal, 3 mm apart (9575)
  const capPath = (y, z) => dense([[-z, y], [z, y]], 0.02);
  add(sweep(capPath(1.166, 0.5835), [[0, -0.03], [0, 0.018], [0.004, 0.023], [0.046, 0.026], [0.053, 0.020], [0.084, -0.020], [0.082, -0.05]], X0, { cut: -0.9 }), chrome, 'grilleCapTop', g, true);
  add(sweep(capPath(0.823, 0.6135), [[-0.012, -0.04], [-0.004, 0.012], [0.004, 0.021], [0.037, 0.024], [0.044, 0.018], [0.053, -0.018]], X0, { cut: 0.9 }), chrome, 'grilleCapBottom', g, true);

  // ------------------------------------------------------------ hex lattice
  const D = 0.172, CH = 0.053, YC = 1.027, A = 0.056, IW = 0.515;   // dash pitch, cell height, centre row, flat web
  const S = D / 2 - A;                                              // horizontal run of a slanted web (≈ 41°)
  const webs = [];
  for (let c = -7; c <= 7; c++) for (let r = -4; r <= 4; r++) {
    const z = c * (D / 2), y = YC + r * CH + (Math.abs(c) % 2 ? 0 : CH / 2);   // odd columns carry the dash rows
    if (Math.abs(z) > IW + 0.05) continue;
    webs.push([[z - A / 2, y], [z + A / 2, y]]);
    webs.push([[z + A / 2, y], [z + A / 2 + S, y + CH / 2]], [[z + A / 2, y], [z + A / 2 + S, y - CH / 2]]);
  }
  const keep = webs.filter(([p, q]) => { const z = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2; return Math.abs(z) < IW && y > 0.862 && y < 1.185; });
  // web section: a ridge (roof) toward the front so each web shows an upper lit and lower dark facet
  const rs = new THREE.Shape([[-0.0036, -0.034], [-0.0036, -0.004], [-0.0012, 0], [0.0012, 0], [0.0036, -0.004], [0.0036, -0.034]].map(([a, b]) => new THREE.Vector2(a, b)));
  const webGeo = new THREE.ExtrudeGeometry(rs, { depth: 1, bevelEnabled: false }); webGeo.translate(0, 0, -0.5);   // x: in-plane, y: forward, z: length
  const honey = new THREE.InstancedMesh(webGeo, M.honey(), keep.length); honey.name = 'grilleHoneycomb';
  const m4 = new THREE.Matrix4(), vL = new THREE.Vector3(), vF = new THREE.Vector3(), vN = new THREE.Vector3();
  keep.forEach(([p, q], i) => {
    const a = new THREE.Vector3(...at(0, p[1], p[0])), b = new THREE.Vector3(...at(0, q[1], q[0])); vL.subVectors(b, a); const len = vL.length() + 0.002; vL.normalize();
    vF.set(1, 0, dBow((p[0] + q[0]) / 2)).normalize(); vN.crossVectors(vF, vL).normalize(); vF.crossVectors(vL, vN);
    m4.makeBasis(vN, vF, vL.clone().multiplyScalar(len)).setPosition(a.add(b).multiplyScalar(0.5)); honey.setMatrixAt(i, m4);
  });
  g.add(honey);
  const dashPos = [];
  for (const k of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) for (let j = -2; j <= 2; j++) if (Math.abs(k) > 1 || Math.abs(j) === 2) dashPos.push([k * D, YC + j * CH]);
  const dashes = new THREE.InstancedMesh(roundedBoxGeo(0.012, 0.0125, 0.054, 0.0035), TM.chrome(), dashPos.length); dashes.name = 'grilleDashes';
  dashPos.forEach(([z, y], i) => { m4.makeRotationY(yaw(z)).setPosition(...at(0.004, y, z)); dashes.setMatrixAt(i, m4); });
  g.add(dashes);
  // radiator / shutter slats deep behind the lattice
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 1.0), M.honey()); b.name = 'grilleShutter'; b.position.set(X0 - 0.078, 0.89 + i * 0.034, 0); b.rotation.z = 0.5; g.add(b); }

  // Ford oval: domed blue badge in a wide polished rim
  const OW = 0.176, OH = 0.079;
  const oval = (a, b) => Array.from({ length: 72 }, (_, i) => [Math.cos((i / 72) * Math.PI * 2) * a, YC + Math.sin((i / 72) * Math.PI * 2) * b]);
  add(sweep(oval(OW - 0.011, OH - 0.011), [[-0.013, 0.004], [-0.011, 0.034], [-0.005, 0.040], [0.004, 0.039], [0.0105, 0.031], [0.0115, 0.031]].map(([n, h]) => [n, h]), X0, { closed: true }), chrome, 'fordOvalRim', g, true);
  const badge = add(patch((u, v) => { const r = v * 0.985, a = u * Math.PI * 2, z = Math.cos(a) * (OW - 0.019) * r, y = Math.sin(a) * (OH - 0.019) * r; const p = at(0.0335 - 0.004 * r * r, YC + y, z); return p; }, 64, 6), fordOvalMat(), 'fordOval');
  { const uv = badge.geometry.attributes.uv, p = badge.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 - (p.getZ(i) / (OW - 0.019)) * 0.5, 0.5 + ((p.getY(i) - YC) / (OH - 0.019)) * 0.5); }
  badge.material.side = THREE.DoubleSide;

  // ------------------------------------------------------- lamps (each side)
  for (const s of [1, -1]) {
    const mir = (pts) => pts.map(([z, y]) => [s * z, y]);
    const L = new THREE.Group(); L.name = s > 0 ? 'headlampR' : 'headlampL'; g.add(L);
    // inner bezel: satin grey chamfered frame around a dark duct with a hex-mesh strip; notched for the ribbon's nose
    const bzOut = fillet(mir([[0.535, 1.160], [0.648, 1.160], [0.648, 1.092], [0.612, 1.088], [0.585, 1.058], [0.585, 0.976], [0.612, 0.946], [0.648, 0.942], [0.648, 0.880], [0.535, 0.880], [0.512, 0.903], [0.512, 1.137]]), 0.006, 3);
    const bzIn = fillet(mir([[0.541, 1.146], [0.634, 1.146], [0.634, 1.105], [0.606, 1.101], [0.571, 1.063], [0.571, 0.971], [0.606, 0.933], [0.634, 0.929], [0.634, 0.894], [0.541, 0.894], [0.526, 0.909], [0.526, 1.131]]), 0.004, 3);
    add(trimmed(bzOut, [bzIn], X0, () => 0.004, { cell: 0.006, roll: 0.003 }), M.bezel(), 'lampInnerBezel', L);
    add(tubGeo(bzIn, X0, () => 0.002, -0.07, 0.0), M.recess(), 'bezelDuct', L);
    const strip = mir([[0.578, 1.138], [0.63, 1.138], [0.63, 0.902], [0.578, 0.902]]);
    { const verts = [], tris = [], cz = 0.018, cy = 0.018;           // small hexes on the duct's outboard wall
      for (let r = 0; r < 15; r++) for (let c = 0; c < 3; c++) {
        const z = 0.584 + c * cz, y = 0.912 + r * cy * 0.87 + (c % 2) * cy * 0.43; if (y > 1.134) continue;
        const R1 = 0.0098, R0 = 0.0082, base = verts.length;
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; for (const R of [R0, R1]) verts.push(vtx(X0, -0.022 - 0.02 * c, y + Math.sin(a) * R, s * (z + Math.cos(a) * R), 1, 0, 0)); }
        for (let k = 0; k < 6; k++) { const a = base + k * 2, b = base + ((k + 1) % 6) * 2; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
      }
      add(meshGeo(verts, tris), M.bezel(), 'bezelHexMesh', L); void strip; }

    // frosted LED light guide wrapping outside the ribbon, mitred at its inboard ends
    const Cpts = [[0.655, 1.241], [0.925, 1.241], [0.950, 1.206], [0.950, 0.836], [0.928, 0.800], [0.640, 0.800]];
    const Cp = dense(fillet(mir(Cpts), [0, 0.03, 0.03, 0.03, 0.03, 0], 7, false), 0.015);
    const gw = 0.0185;
    const guide = add(sweep(Cp, [[-gw, -0.03], [-gw, 0.004], [-gw + 0.007, 0.0105], [gw - 0.007, 0.0105], [gw, 0.004], [gw, -0.03]], X0, { cut: 0.9 * s }), M.honey(), 'drlGuide', L);
    out.lamps.drl.push(guide);
    // bright bezel edge around the guide, widening into the clear body-side band with the amber marker
    const n0 = (gw + 0.002) * s, sec = (w0, w1, h0, h1, lift) => [[n0 + w0 * s, h0 + lift], [n0 + w1 * s, h1 + lift]];
    add(sweep(Cp, [[n0, -0.03], [n0, 0.007], [n0 + 0.003 * s, 0.0105], [n0 + 0.007 * s, 0.0085], [n0 + 0.0085 * s, -0.03]], X0, { cut: 0.9 * s }), chrome, 'lampEdgeChrome', L);
    const bandH = (t) => 0.0085 - 0.052 * Math.pow(t, 1.25);
    const band = (y0, y1, ta, tb, lift, point) => patch((u, v) => {
      const y = y0 + (y1 - y0) * v, e = point ? Math.min(1, Math.min(v, 1 - v) / 0.10) : 1, t = point ? (ta + tb) / 2 + (tb - ta) * (u - 0.5) * (0.12 + 0.88 * e) : ta + (tb - ta) * u;
      const cr = Math.max(0, Math.abs(y - 1.021) - 0.185) / 0.055, zc = 0.950 + gw + 0.0085 - 0.028 * Math.min(1, cr) ** 2;
      return at(bandH(t) + lift, y, s * (zc + 0.0255 * t));
    }, 10, 40, { flip: s > 0 });
    add(band(0.786, 1.256, 0, 1, 0, false), chrome, 'lampSideBand', L); void sec;
    out.lamps.turnF.push(add(band(0.912, 1.136, 0.30, 0.68, 0.0016, true), null, 'sideMarkerAmber', L));

    // pockets: gloss-black shells, fluted chrome reflectors, LED emitters, clear lenses
    const flute = (z0, z1, y0, y1, depth, n, twist) => patch((u, v) => {
      const a = (u - 0.5) * 2, b = (v - 0.5) * 2, bowl = -depth * (1 - a * a) * (1 - 0.55 * b * b), rib = 0.0022 * Math.abs(Math.sin(u * Math.PI * n + twist * b * (0.4 + a * a)));
      return at(-0.012 + bowl + rib, y0 + (y1 - y0) * v, s * (z0 + (z1 - z0) * u));
    }, 96, 14, { flip: s > 0 });
    const pocket = (z0, z1, y0, y1, nm) => {
      const cz = 0.012, poly = fillet(mir([[z0, y0], [z1 - cz, y0], [z1, y0 + cz], [z1, y1 - cz], [z1 - cz, y1], [z0, y1]]), 0.004, 3);
      add(tubGeo(poly, X0, () => 0.002, -0.06, 0.0), gloss, nm + 'Shell', L);
      add(trimmed(poly, [], X0, () => 0.0015, { cell: 0.012 }), M.lens(), nm + 'Lens', L);
    };
    pocket(0.672, 0.882, 1.090, 1.166, 'highPocket'); pocket(0.666, 0.882, 0.870, 0.946, 'lowPocket');
    add(flute(0.728, 0.876, 1.096, 1.160, 0.034, 15, 2.2), M.reflector(), 'upperReflector', L);
    add(flute(0.720, 0.876, 0.876, 0.940, 0.034, 13, 3.4), M.reflector(), 'lowerReflector', L);
    add(flute(0.668, 0.925, 1.003, 1.031, 0.008, 34, 0), M.reflector(), 'centerFlute', L);
    for (const [y, arr, nm] of [[1.128, out.lamps.low, 'lowBeamLED'], [0.908, out.lamps.high, 'highBeamLED']]) {
      const e = add(new THREE.BoxGeometry(0.006, 0.009, 0.03), null, nm, L); e.position.set(...at(-0.036, y, s * 0.80)); e.rotation.y = yaw(s * 0.8); arr.push(e);
      // lit, the whole pocket shines: light spread over the fluted reflector, added on top of it (2772)
      const gl = add(patch((u, v) => at(-0.0045, y - 0.036 + 0.072 * v, s * (0.676 + 0.202 * u)), 1, 1, { flip: s > 0 }), new THREE.MeshBasicMaterial({ name: 'lampGlow', map: pocketGlow(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }), nm + 'Glow', L);
      gl.visible = false; gl.receiveShadow = false; gl.renderOrder = 1; gl.userData.noMerge = gl.userData.noPick = true; gl.material.userData.unique = true; out.lamps[arr === out.lamps.low ? 'glowLow' : 'glowHigh'].push(gl);
      const hood = add(new THREE.BoxGeometry(0.018, 0.003, 0.036), M.reflector(), nm + 'Shade', L); hood.position.set(...at(-0.032, y + 0.0075, s * 0.80)); hood.rotation.y = yaw(s * 0.8);
    }
  }

  // ----------------------------------------------------------------- bumper
  const XB = 5.445;
  const endWrap = (z) => 0.9 * Math.pow(Math.max(0, Math.abs(z) - 0.95), 1.55);
  const VK = [[0.80, 0.082], [0.79, 0.066], [0.775, 0.047], [0.76, 0.031], [0.745, 0.018], [0.73, 0.008], [0.715, 0.002], [0.70, 0], [0.66, 0.002], [0.62, 0.006], [0.58, 0.012], [0.55, 0.018], [0.52, 0.028], [0.50, 0.040], [0.485, 0.055]];
  const V = (y) => {                                              // vertical section: tilted top facet, crowned face, tuck-under (C1 Hermite)
    if (y >= VK[0][0]) return VK[0][1]; if (y <= VK[VK.length - 1][0]) return VK[VK.length - 1][1];
    let i = 1; while (y < VK[i][0]) i++;
    const m = (k) => { const a = VK[Math.max(0, k - 1)], b = VK[Math.min(VK.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
    const [y1, v1] = VK[i - 1], [y0, v0] = VK[i], H = y1 - y0, t = (y - y0) / H, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * H * m(i) + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * H * m(i - 1);
  };
  const bumpH = (z, y) => -V(y) - endWrap(z);
  const outerHalf = fillet([[0, 0.762], [0.445, 0.766], [0.474, 0.791], [0.645, 0.789], [0.670, 0.760], [0.99, 0.766], [1.055, 0.748], [1.055, 0.560], [1.00, 0.512], [0.75, 0.492], [0.45, 0.497], [0.33, 0.521], [0, 0.524]], [0, 0.03, 0.02, 0.02, 0.03, 0.05, 0.03, 0.03, 0.05, 0.1, 0.06, 0.06, 0], 6, false);
  const openHalf = fillet([[0, 0.698], [0.568, 0.704], [0.626, 0.654], [0.626, 0.556], [0.592, 0.533], [0.468, 0.537], [0.345, 0.573], [0, 0.577]], [0, 0.026, 0.026, 0.022, 0.022, 0.04, 0.04, 0], 6, false);
  const contour = (h) => mirrorPath(h).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-5).slice(0, -1);
  const opening = contour(openHalf);
  const fogPoly = (s) => fillet([[0.735, 0.697], [1.000, 0.703], [1.022, 0.681], [1.022, 0.606], [1.000, 0.590], [0.737, 0.553], [0.713, 0.574], [0.713, 0.676]].map(([z, y]) => [s * z, y]), 0.014, 4);
  add(trimmed(contour(outerHalf), [opening, fogPoly(1), fogPoly(-1)], XB, bumpH, { cell: 0.0065, roll: 0.011 }), chrome, 'bumperChrome', g, true);
  const lipBack = (z, y) => bumpH(z, y) - 0.008;
  add(tubGeo(dense(opening, 0.02, true), XB, lipBack, -0.13), M.plastic(), 'openingTub');
  add(trimmed([[-0.64, 0.50], [0.64, 0.50], [0.64, 0.72], [-0.64, 0.72]], [], XB, () => -0.13, { cell: 0.05 }), M.recess(), 'openingBack');
  // inside the opening: moulded side panels, centre intake slats, tow hooks
  for (const s of [1, -1]) {
    const pan = add(roundedBoxGeo(0.05, 0.13, 0.17, 0.008), M.plastic(), 'openingPanel'); pan.position.set(XB - 0.075 - frontBow(0.24), 0.635, s * 0.25); pan.rotation.y = yaw(s * 0.25);
    const hook = add(new THREE.TorusGeometry(0.036, 0.0105, 12, 28, Math.PI), gloss, 'towHook'); hook.rotation.set(Math.PI / 2, 0, -Math.PI / 2); hook.position.set(XB - 0.062 - frontBow(0.45), 0.607, s * 0.45); hook.scale.set(0.8, 1.35, 1);
    const hb = add(roundedBoxGeo(0.05, 0.04, 0.115, 0.006), gloss, 'towHookMount'); hb.position.set(XB - 0.095 - frontBow(0.45), 0.607, s * 0.45);
  }
  for (let i = 0; i < 7; i++) { const sl = add(new THREE.BoxGeometry(0.02, 0.004, 0.32), M.plastic(), 'intakeSlat'); sl.position.set(XB - 0.10, 0.592 + i * 0.016, 0); sl.rotation.z = 0.35; }
  // fog pockets: angled black shells, small rectangular LED lamp
  for (const s of [1, -1]) {
    const fp = fogPoly(s);
    add(tubGeo(fp, XB, lipBack, -0.075), M.plastic(), 'fogTub');
    add(trimmed(fillet(fp, 0, 1).map(([z, y]) => [z, y]), [], XB, (z) => -0.052 - 0.02 * ss(0.72, 0.86, Math.abs(z)) - endWrap(z), { cell: 0.02 }), M.plastic(), 'fogBack');
    const a = yaw(s * 0.83), px = (h) => XB + h - frontBow(0.83) - endWrap(0.83);
    const box = add(roundedBoxGeo(0.03, 0.05, 0.07, 0.008), gloss, 'fogBody'); box.position.set(px(-0.052), 0.632, s * 0.83); box.rotation.y = a;
    const rf = add(patch((u, v) => [-0.012 * (1 - (2 * u - 1) ** 2), 0.034 * (v - 0.5), 0.054 * (u - 0.5)], 12, 4, { flip: true }), M.reflector(), 'fogReflector'); rf.position.set(px(-0.0355), 0.632, s * 0.83); rf.rotation.y = a;
    const fl = add(roundedBoxGeo(0.004, 0.03, 0.05, 0.004), null, 'fogLens'); fl.position.set(px(-0.0345), 0.632, s * 0.83); fl.rotation.y = a; out.lamps.fog.push(fl);
  }
  // parking sensors
  for (const [z, y] of [[0.322, 0.549], [0.885, 0.541]]) for (const s of [1, -1]) {
    const h = bumpH(z, y), sx = XB + h - frontBow(z);
    for (const [r, d, m] of [[0.0125, 0.003, M.honey()], [0.0098, 0.0048, M.sensor()]]) { const c = add(new THREE.CylinderGeometry(r, r, d, 24), m, 'parkSensor'); c.rotation.z = Math.PI / 2; c.rotation.y = -yaw(-s * z); c.position.set(sx + d / 2 - 0.0006, y, s * z); }
  }
  // ribbed black step pad between the grille and the bumper's top edge
  add(patch((u, v) => { const z = -0.99 + 1.98 * u, rib = 0.003 * Math.max(0, Math.sin(u * Math.PI * 88)) * ss(0.02, 0.1, v) * ss(1, 0.9, v) * ss(0.5, 0.46, Math.abs(z)); return [XB - 0.045 - frontBow(z) - endWrap(z) - 0.085 * v, 0.756 + 0.012 * v + rib, z]; }, 420, 8), M.plastic(), 'bumperStepPad');
  // tall black air dam: scooped centre, projecting lower lip
  const damTop = (z) => { const a = Math.abs(z); return a < 0.33 ? 0.532 : a < 0.45 ? 0.532 - 0.025 * ss(0.33, 0.45, a) : 0.507 + 0.03 * ss(0.8, 1.0, a); };
  add(patch((u, v) => {
    const z = -1.035 + 2.07 * u, a = Math.abs(z), yT = damTop(z), yB = 0.288 + 0.012 * ss(0.8, 1.03, a), y = yT + (yB - yT) * v;
    const scoop = 0.034 * ss(0.80, 0.755, a) * ss(0.0, 0.12, v) * ss(0.36 + 0.05 * ss(0.5, 0.78, a), 0.40 + 0.05 * ss(0.5, 0.78, a), y);
    const lip = 0.016 * ss(0.62, 0.72, v) - 0.03 * ss(0.965, 1, v);
    return [XB - 0.052 + 0.02 * v + lip - scoop - frontBow(z) - endWrap(z) * 1.1, y, z];
  }, 220, 44, { flip: true }), M.plastic(), 'airDam', g, true);
  add(patch((u, v) => { const z = -1.0 + 2.0 * u; return [XB - 0.045 - frontBow(z) - endWrap(z) - 0.25 * v, 0.292 + 0.02 * v, z]; }, 60, 2), M.plastic(), 'airDamUnder');
  for (const s of [1, -1]) add(patch((u, v) => { const yT = damTop(1.035), yB = 0.300, y = yT + (yB - yT) * v; return [XB - 0.052 + 0.02 * v + 0.016 * ss(0.62, 0.72, v) - 0.03 * ss(0.965, 1, v) - frontBow(1.035) - endWrap(1.035) * 1.1 - 0.17 * u, y + 0.05 * u * v, s * (1.035 - 0.012 * u * u)]; }, 6, 44, { flip: s > 0 }), M.plastic(), 'airDamSide');
  // licence plate over the lower bar
  const plate = add(new THREE.PlaneGeometry(0.305, 0.152), plateMat(), 'frontPlate'); plate.rotation.y = Math.PI / 2; plate.position.set(XB + 0.0075, 0.511, 0);
  const pf = add(frameGeometry(0.318, 0.165, 0.009, 0.008, { r: 0.008 }), TM.chrome(), 'frontPlateFrame'); pf.rotation.y = Math.PI / 2; pf.position.set(XB + 0.0075, 0.511, 0);
  const pb = add(new THREE.BoxGeometry(0.03, 0.16, 0.31), M.plastic(), 'frontPlateBracket'); pb.position.set(XB - 0.0095, 0.511, 0);
  return g;
}
