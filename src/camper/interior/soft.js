// Soft goods and moulded parts that a box can't stand in for: channel-stitched cushions,
// arched padded valances, felt-wrapped soffit bolsters, the draped duvet, pillows and the
// twin-lens dome light. Geometry only (plus UVs / grain direction); looks live in the libraries.
import * as THREE from 'three';
import { mergeVertices } from '../../core/geom.js';
import { mergeAt, boxGeo } from './kit.js';

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;

// ---------------------------------------------------------------- deterministic value noise
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), u), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v);
}
const ridge = (n) => 1 - Math.abs(2 * n - 1);

// ---------------------------------------------------------------- channel-stitched cushion (3102–3105, 3085)
/**
 * One upholstered cushion centred at the origin: w (x) across the channels, h (y) thick, len (z) along
 * the channels. Puffed channels run the full length and roll down over both ends; three colour bands
 * divide the length. Returns { bands: [geo, geo, geo], thread: geo } — bands share one continuous
 * surface, `thread` is the stitch line lying in every groove.
 */
export function channelCushion(w, h, len, { channels = 7, bands = [0.36, 0.64], r = 0.032, puff = 0.011, backFlat = true } = {}) {
  const R = Math.min(r, h / 2 - 0.002), hw = w / 2, hh = h / 2, hl = len / 2, pitch = w / channels;
  const groove = (x) => { const t = Math.abs(Math.cos(Math.PI * (x + hw) / pitch)); return Math.pow(t, 5); };   // 1 in the seam, 0 on the crown
  // rounded box point + outward normal for a point on the unit box surface, then push seams in
  const shape = (px, py, pz, out) => {
    const ix = clamp(px, -hw + R, hw - R), iy = clamp(py, -hh + R, hh - R), iz = clamp(pz, -hl + R, hl - R);
    let nx = px - ix, ny = py - iy, nz = pz - iz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const x = ix + nx * R, under = backFlat ? smooth(-ny, 0.2, 0.9) : 0;
    // edges of the outermost channels are piped seams too, so fade the pattern out on the ±x sides
    const side = smooth(Math.abs(nx), 0.35, 0.95);
    const k = -puff * groove(x) * (1 - under) * (1 - side) - puff * 0.25 * side * (1 - under);
    return out.set(x + nx * k, iy + ny * (R + k), iz + nz * (R + k));
  };
  const nx = channels * 10, ny = 8, zc = [];
  // z stations: dense where the ends roll over, sparse along the straight run, exact at the band seams
  for (const t of [0, 0.15, 0.35, 0.6, 0.85, 1]) zc.push(-hl + t * R * 1.1);
  const cuts = bands.map((b) => -hl + b * len);
  const mids = []; for (let i = 1; i < 12; i++) mids.push(lerp(-hl + R * 1.1, hl - R * 1.1, i / 12));
  for (const c of cuts) mids.push(c);
  mids.sort((a, b) => a - b);
  zc.push(...mids); for (const t of [1, 0.85, 0.6, 0.35, 0.15, 0]) zc.push(hl - t * R * 1.1);
  const out = [[], [], []], uvs = [[], [], []];
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const bandOf = (z) => (z < cuts[0] - 1e-6 ? 0 : z < cuts[1] - 1e-6 ? 1 : 2);
  const quad = (c, uv, b) => {                              // c: 4 corners (unit-box space), counter-clockwise from outside
    c.forEach((q, i) => shape(q[0], q[1], q[2], p[i]));
    for (const i of [0, 1, 2, 0, 2, 3]) { out[b].push(p[i].x, p[i].y, p[i].z); uvs[b].push(uv[i][0], uv[i][1]); }
  };
  const xs = Array.from({ length: nx + 1 }, (_, i) => -hw + (w * i) / nx), ys = Array.from({ length: ny + 1 }, (_, i) => -hh + (h * i) / ny);
  const U = 0.5;                                            // metres per leather tile
  for (let k = 0; k < zc.length - 1; k++) {
    const z0 = zc[k], z1 = zc[k + 1], b = bandOf((z0 + z1) / 2);
    for (let i = 0; i < nx; i++) {
      const a = xs[i], c = xs[i + 1];
      quad([[a, hh, z1], [c, hh, z1], [c, hh, z0], [a, hh, z0]], [[a / U, z1 / U], [c / U, z1 / U], [c / U, z0 / U], [a / U, z0 / U]], b);
      quad([[a, -hh, z0], [c, -hh, z0], [c, -hh, z1], [a, -hh, z1]], [[a / U, z0 / U], [c / U, z0 / U], [c / U, z1 / U], [a / U, z1 / U]], b);
    }
    for (let j = 0; j < ny; j++) {
      const a = ys[j], c = ys[j + 1];
      quad([[hw, a, z1], [hw, a, z0], [hw, c, z0], [hw, c, z1]], [[(hw - a) / U, z1 / U], [(hw - a) / U, z0 / U], [(hw - c) / U, z0 / U], [(hw - c) / U, z1 / U]], b);
      quad([[-hw, a, z0], [-hw, a, z1], [-hw, c, z1], [-hw, c, z0]], [[(a - hw) / U, z0 / U], [(a - hw) / U, z1 / U], [(c - hw) / U, z1 / U], [(c - hw) / U, z0 / U]], b);
    }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const a = xs[i], c = xs[i + 1], d = ys[j], e = ys[j + 1];
    quad([[a, d, hl], [c, d, hl], [c, e, hl], [a, e, hl]], [[a / U, (hl + hh - d) / U], [c / U, (hl + hh - d) / U], [c / U, (hl + hh - e) / U], [a / U, (hl + hh - e) / U]], 2);
    quad([[c, d, -hl], [a, d, -hl], [a, e, -hl], [c, e, -hl]], [[c / U, (-hl - hh + d) / U], [a / U, (-hl - hh + d) / U], [a / U, (-hl - hh + e) / U], [c / U, (-hl - hh + e) / U]], 0);
  }
  // smooth normals over the whole cushion (so band seams don't crease), then split per band
  const all = new THREE.BufferGeometry(), counts = out.map((o) => o.length / 3);
  all.setAttribute('position', new THREE.Float32BufferAttribute([].concat(...out), 3));
  const n = smoothNormals(all);
  let off = 0;
  const geos = out.map((o, b) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n.slice(off * 3, (off + counts[b]) * 3), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs[b], 2));
    off += counts[b]; return g;
  });
  // stitching: short thread dashes lying in every groove, over the top and down both ends
  const tp = [], tu = [], q = new THREE.Vector3(), q2 = new THREE.Vector3();
  for (let c = 1; c < channels; c++) {
    const x = -hw + c * pitch, path = [];
    for (let j = 0; j <= 4; j++) path.push([x, lerp(-hh * 0.6, hh, j / 4), -hl]);
    for (let k = 1; k < 60; k++) path.push([x, hh, lerp(-hl, hl, k / 60)]);
    for (let j = 4; j >= 0; j--) path.push([x, lerp(-hh * 0.6, hh, j / 4), hl]);
    for (let k = 0; k < path.length - 1; k++) {
      shape(...path[k], q); shape(...path[k + 1], q2);
      const lift = 0.0011, hw2 = 0.0009, end0 = path[k][2] <= -hl, end1 = path[k + 1][2] >= hl;
      const ox = 0, oy = end0 || end1 ? 0 : lift, oz = end0 ? -lift : end1 ? lift : 0;
      const a = [q.x - hw2 + ox, q.y + oy, q.z + oz], b = [q.x + hw2 + ox, q.y + oy, q.z + oz], d = [q2.x + hw2 + ox, q2.y + oy, q2.z + oz], e = [q2.x - hw2 + ox, q2.y + oy, q2.z + oz];
      tp.push(...a, ...d, ...b, ...a, ...e, ...d);
      const L0 = k * 0.35, L1 = (k + 1) * 0.35; tu.push(0, L0, 1, L1, 1, L0, 0, L0, 0, L1, 1, L1);
    }
  }
  const thread = new THREE.BufferGeometry();
  thread.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); thread.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2)); thread.computeVertexNormals();
  return { bands: geos, thread };
}

/** area-weighted normals shared by position (non-indexed input); returns a flat array */
function smoothNormals(g) {
  const p = g.attributes.position.array, n = new Float32Array(p.length), map = new Map();
  const key = (i) => `${Math.round(p[i] * 2e4)},${Math.round(p[i + 1] * 2e4)},${Math.round(p[i + 2] * 2e4)}`;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.length; i += 9) {
    a.fromArray(p, i); b.fromArray(p, i + 3).sub(a); c.fromArray(p, i + 6).sub(a); b.cross(c);
    for (let k = 0; k < 9; k += 3) { const id = key(i + k); const e = map.get(id); if (e) e.add(b); else map.set(id, b.clone()); }
  }
  for (const v of map.values()) v.normalize();
  for (let i = 0; i < p.length; i += 3) { const v = map.get(key(i)); n[i] = v.x; n[i + 1] = v.y; n[i + 2] = v.z; }
  return n;
}

// ---------------------------------------------------------------- arched padded valance (3079, 2340, 3112)
/**
 * Upholstered board across the top of a window. Local frame: x along the wall, y up (0 = top),
 * z out of the wall (0 = wall). Returns { board, liner, piping }.
 */
export function valance(w, { depth = 0.115, hEnd = 0.15, hMid = 0.072, flat = 0.04 } = {}) {
  const hw = w / 2, arc = (end, mid, s, inset) => {
    s.moveTo(-hw + inset, 0); s.lineTo(-hw + inset, -end); s.lineTo(-hw + flat, -end);
    s.bezierCurveTo(-hw * 0.62, -mid - (end - mid) * 0.12, -hw * 0.34, -mid, 0, -mid);
    s.bezierCurveTo(hw * 0.34, -mid, hw * 0.62, -mid - (end - mid) * 0.12, hw - flat, -end);
    s.lineTo(hw - inset, -end); s.lineTo(hw - inset, 0); s.closePath(); return s;
  };
  const ext = (s, d, bev, z) => { const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 4, curveSegments: 28 }); g.translate(0, 0, z + bev); return worldUV(g, 0.5); };
  const board = mergeAt([
    [ext(arc(hEnd, hMid, new THREE.Shape(), 0), 0.026, 0.008, depth - 0.026)],
    [boxGeo(0.024, hEnd, depth - 0.02, { r: 0.007, tile: 0.5 }), [-hw + 0.0125, -hEnd / 2 - 0.0005, (depth - 0.02) / 2]],
    [boxGeo(0.024, hEnd, depth - 0.02, { r: 0.007, tile: 0.5 }), [hw - 0.0125, -hEnd / 2 - 0.0005, (depth - 0.02) / 2]],
    [boxGeo(w - 0.05, 0.012, depth - 0.022, { tile: 0.5 }), [0, -0.0065, (depth - 0.022) / 2]],
  ]);
  const liner = ext(arc(hEnd - 0.004, hMid + 0.034, new THREE.Shape(), 0.026), 0.012, 0.003, depth - 0.052);
  // piping follows the arch along the front lower edge
  const pts = arc(hEnd, hMid, new THREE.Shape(), 0).getPoints(24).filter((p) => p.y < -hMid * 0.9 && Math.abs(p.x) <= hw - flat + 1e-6).map((p) => new THREE.Vector3(p.x, p.y + 0.002, depth - 0.006));
  const piping = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.0042, 8, false);
  return { board, liner, piping };
}

/** planar UVs by dominant normal axis, in metres / tile */
export function worldUV(g, tile = 0.6) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = az >= ax && az >= ay ? [p.getX(i), p.getY(i)] : ay >= ax ? [p.getX(i), p.getZ(i)] : [p.getZ(i), p.getY(i)];
    uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}

// ---------------------------------------------------------------- felt-wrapped soffit bolster (5576, 3085, 3103)
/**
 * Half-round padded soffit running along x between x0 and x1, filling the corner between the cabinet
 * tops (yBot) and the ceiling (yTop), bulging `bulge` past the cabinet face at z = face toward the
 * aisle (dir = -1 for the passenger side, +1 for the driver side). Both ends are domed.
 */
export function bolster(x0, x1, { yBot, yTop, face, dir, bulge = 0.12, endR = 0.07, tile = 0.5 }) {
  const na = 22, xs = [];
  for (let i = 0; i <= 8; i++) xs.push(x0 + endR * (1 - Math.cos((i / 8) * Math.PI / 2)));
  for (let i = 1; i < 10; i++) xs.push(lerp(x0 + endR, x1 - endR, i / 10));
  for (let i = 8; i >= 0; i--) xs.push(x1 - endR * (1 - Math.cos((i / 8) * Math.PI / 2)));
  const ym = (yBot + yTop) / 2, hb = (yTop - yBot) / 2, pos = [], uv = [], idx = [];
  xs.forEach((x, i) => {
    const d = Math.min(x - x0, x1 - x), s = d >= endR ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d / endR) ** 2));
    let arc = 0, py = 0, pz = 0;
    for (let j = 0; j <= na; j++) {
      const t = (j / na) * Math.PI, cs = Math.cos(t), sn = Math.sin(t);
      // superellipse: fuller than a half circle, like foam pulled tight under fabric
      const y = ym - hb * Math.sign(cs) * Math.pow(Math.abs(cs), 0.86) * (0.35 + 0.65 * s) + (1 - s) * hb * 0.25;
      const z = face + dir * (bulge * Math.pow(sn, 0.72) * s - 0.03 * (1 - sn));
      if (j) arc += Math.hypot(y - py, z - pz); py = y; pz = z;
      pos.push(x, y, z); uv.push(x / tile, arc / tile);
      if (i && j) { const a = (i - 1) * (na + 1) + j - 1, b = a + 1, c = i * (na + 1) + j - 1, e = c + 1; if (dir > 0) idx.push(a, c, b, b, c, e); else idx.push(a, b, c, b, e, c); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- duvet draped over the mattress (3085, 3079)
/**
 * Bed from x0 (foot, toward the aisle) to x1 (nose), half width hw, resting at y = top. Hangs `drop`
 * over the foot and tucks down between the mattress and the side ledges. Rumpled with long soft folds.
 */
export function duvet({ x0, x1, hw, top, drop = 0.2, side = 0.09, loft = 0.03, seed = 3, clear = null }) {
  const nu = 230, nv = 180, L = x1 - x0, R = 0.05, pos = [], uv = [], idx = [];
  const run = L + drop, across = 2 * (hw + side);
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const s = (i / nu) * run - drop, t = (j / nv) * across - across / 2;                 // cloth coordinates (m)
    // rumpled cotton: a few long soft swells, sharp-crested folds in two directions, fine crumple; calmer by the pillows
    const wx = s + 0.22 * (vnoise(s * 2.1 + seed, t * 1.9) - 0.5), wz = t + 0.30 * (vnoise(s * 1.6 + 9, t * 1.7 + seed) - 0.5);
    const swell = vnoise(wx * 1.6 + 4, wz * 1.9 + seed);
    const f1 = ridge(vnoise(wx * 2.6 + wz * 4.4 + seed * 7, wz * 1.3 - wx * 0.7)), f2 = ridge(vnoise(wx * 6.4 - wz * 2.2 + 3, wz * 3.4 + wx * 1.8 + seed)), f3 = ridge(vnoise(wx * 11 + wz * 9, wz * 12 - wx * 5 + seed));
    const calm = 1 - 0.5 * smooth(s, L * 0.6, L * 0.98);
    let f = (0.022 * swell + 0.030 * Math.pow(f1, 5) + 0.017 * Math.pow(f2, 4) * (0.35 + swell) + 0.006 * Math.pow(f3, 3)) * calm;
    let x = x0 + s, y = top + loft + f, z = t;
    const ex = clamp(-s, 0, 1e3), ez = Math.max(0, Math.abs(t) - hw);
    if (ex > 0) {                                                                          // hang over the foot
      const q = Math.min(ex / R, Math.PI / 2), hang = Math.max(0, ex - R * Math.PI / 2);
      x = x0 - Math.sin(q) * R * 0.6 - f * Math.min(1, ex / R) * 0.9 - 0.012 * Math.sin(t * 21 + 3 * vnoise(t * 3, 2)) * smooth(hang, 0, 0.12);
      y = top + loft + f * (1 - Math.min(1, ex / R)) - (1 - Math.cos(q)) * R - hang * (0.9 + 0.35 * (vnoise(t * 2.2, seed + 4) - 0.5));
    }
    if (ez > 0) { const q = Math.min(1, ez / side); y -= side * 0.95 * q * q + f * q * 0.7; z = Math.sign(t) * (hw + 0.012 * Math.sin(q * Math.PI / 2)); }
    if (clear) { // bedding pushed back flat where a drop-front door has to lie open on the bed (cubby under the TV, 3090)
      const k = smooth(x, clear.x0 - 0.10, clear.x0) * (1 - smooth(x, clear.x1, clear.x1 + 0.12)) * smooth(z, clear.z0 - 0.12, clear.z0);
      y = Math.min(y, y + (top + 0.006 + f * 0.08 - y) * k);
    }
    pos.push(x, y, z); uv.push(t, s);
    if (i && j) { const a0 = (i - 1) * (nv + 1) + j - 1, b0 = a0 + 1, c0 = i * (nv + 1) + j - 1, d0 = c0 + 1; idx.push(a0, b0, c0, b0, d0, c0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Plump pillow, w (x) × d (z) lying flat, t thick, pinched corners, quilted ribs along x (3085). */
export function pillow(w, d, t, { ribs = 9, seed = 1 } = {}) {
  const n = 44, m = 30, pos = [], uv = [], idx = [];
  for (const sgn of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const u = (i / n) * 2 - 1, v = (j / m) * 2 - 1;
      const pinch = 1 - 0.07 * (1 - v * v) * u * u, pinch2 = 1 - 0.09 * (1 - u * u) * v * v;
      const loft = Math.pow(Math.max(0, (1 - Math.pow(Math.abs(u), 2.6)) * (1 - Math.pow(Math.abs(v), 2.6))), 0.42);
      const wr = (vnoise(u * 3 + seed, v * 3) - 0.5) * 0.18 + (vnoise(u * 9 + seed, v * 7) - 0.5) * 0.07;
      const rib = 0.10 * Math.pow(Math.abs(Math.sin((v + 1) * ribs * Math.PI / 2)), 0.55) - 0.04;
      pos.push(u * w / 2 * pinch, sgn * t / 2 * loft * (0.92 + wr + rib), v * d / 2 * pinch2); uv.push(u * w / 1.0, v * d / 1.0);
      if (i && j) { const a = base + (i - 1) * (m + 1) + j - 1, b = a + 1, c = base + i * (m + 1) + j - 1, e = c + 1; if (sgn > 0) idx.push(a, b, c, b, e, c); else idx.push(a, c, b, b, c, e); }
    }
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g = mergeVertices(g, 1e-5); g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- twin-lens dome light (every fixture in the camper: 3076, 3079, 3093, 2338)
/** Long axis along x, hangs down from y = 0. Returns { base, lenses: [a, b], button }. */
export function twinDome(L = 0.27, W = 0.114) {
  const r = W / 2, hs = L / 2 - r;
  const stadium = (g) => { const s = new THREE.Shape(), k = r - g; s.moveTo(-hs, -k); s.lineTo(hs, -k); s.absarc(hs, 0, k, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-hs, k); s.absarc(-hs, 0, k, Math.PI / 2, Math.PI * 1.5, false); return s; };
  const down = (s, d, bT, bS, seg, y) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bT, bevelSize: bS, bevelOffset: -bS, bevelSegments: seg, curveSegments: 22 }); g.rotateX(Math.PI / 2); g.translate(0, y - bT, 0); return g; };
  const base = down(stadium(0), 0.004, 0.004, 0.004, 3, 0);
  // each lens: outer half of the stadium, inner edge bowed away from the centre bar
  const lens = (sg) => {
    const s = new THREE.Shape(), k = r - 0.005, i0 = 0.0085, i1 = 0.0155;
    s.moveTo(sg * i0, -k); s.lineTo(sg * hs, -k); s.absarc(sg * hs, 0, k, -Math.PI / 2, Math.PI / 2, sg < 0); s.lineTo(sg * i0, k); s.quadraticCurveTo(sg * (2 * i1 - i0), 0, sg * i0, -k);
    const g = down(s, 0.001, 0.013, 0.02, 7, -0.0075);
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / L + 0.5; uv[i * 2 + 1] = p.getZ(i) / W + 0.5; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
  };
  const button = mergeAt([
    [boxGeo(0.02, 0.006, W - 0.012, { r: 0.0028 }), [0, -0.0095, 0]],
    [new THREE.CylinderGeometry(0.0078, 0.0088, 0.007, 20), [0, -0.0145, W * 0.24]],
    [new THREE.SphereGeometry(0.0072, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.4, 1), [0, -0.018, W * 0.24]],
  ]);
  return { base, lenses: [lens(-1), lens(1)], button };
}

/** Prismatic lens glow: two hot LED pads per fixture fading into the pebbled lens. */
let _lensTex = null;
export function lensGlowTexture() {
  if (_lensTex) return _lensTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 216; const g = c.getContext('2d');
  g.fillStyle = '#5b5d60'; g.fillRect(0, 0, 512, 216);
  for (const cx of [128, 384]) {
    const gr = g.createRadialGradient(cx, 108, 10, cx, 108, 120); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#e8eaec'); gr.addColorStop(0.7, '#9a9da1'); gr.addColorStop(1, '#5b5d60');
    g.fillStyle = gr; g.fillRect(cx - 128, 0, 256, 216); g.fillStyle = '#ffffff'; g.fillRect(cx - 26, 62, 52, 92);
  }
  for (let y = 0; y < 216; y += 6) for (let x = (y / 6) % 2 * 3; x < 512; x += 6) { g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(x, y, 3, 3); }
  _lensTex = new THREE.CanvasTexture(c); _lensTex.colorSpace = THREE.SRGBColorSpace; _lensTex.anisotropy = 4; return _lensTex;
}
