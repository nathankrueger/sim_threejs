// Soft goods and moulded parts that a box can't stand in for: channel-stitched cushions,
// arched padded valances, felt-wrapped soffit bolsters, the rumpled duvet, pillows, carpet and the
// twin-lens dome light. Geometry (plus UVs / grain direction) and the fabrics only used here.
import * as THREE from 'three';
import { generateSet, leatherette } from '../../core/textures.js';
import { makeNoise, fbm, hexToRgb, rng } from '../../core/noise.js';
import { mergeAt, boxGeo } from './kit.js';
import { NU, NV, DATA as DUVET } from './duvet.data.js';

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;

// ---------------------------------------------------------------- deterministic value noise
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), u), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v);
}

// ---------------------------------------------------------------- channel-stitched cushion (3102–3105, 3085)
/**
 * One upholstered cushion centred at the origin: w (x) across the channels, h (y) thick, len (z) along
 * them. A foam slab in one top sheet that rolls over both ends (large radius) and is sewn to plain boxing
 * on the long sides; shallow channels at an ~8 cm pitch, narrower at the edges (8 panels on a seat, 6 on a
 * back: 3104, 3085); a light band across the middle third. `flip` puts the narrowest panel at +x.
 * Returns { sheet: [aisle, middle, wall], side: [..] }: sheets carry the seam texture, sides plain vinyl.
 */
export function channelCushion(w, h, len, { channels = 8, bands = [0.335, 0.665], rEnd = 0.042, rEdge = 0.02, puff = 0.0056, flip = false, seed = 1 } = {}) {
  const hw = w / 2, hh = h / 2, hl = len / 2, Rz = Math.min(rEnd, h * 0.42), Rb = 0.02, Re = rEdge;
  const pitch = w / (channels - 2 + 0.6 + 0.8), s0 = (flip ? 0.8 : 0.6) * pitch - hw, seams = Array.from({ length: channels - 1 }, (_, i) => s0 + i * pitch);
  // ---- stations across: packed at the seams and around the edge radius
  const off = [0, 0.0013, 0.0036, 0.008, 0.016, 0.027, 0.041], xs = [];
  for (const s of seams) for (const o of off) { xs.push(s + o); if (o) xs.push(s - o); }
  const xe = hw - Re, x0 = seams[0] - pitch / 2, x1 = seams.at(-1) + pitch / 2;
  const xi = [...new Set(xs.filter((x) => Math.abs(x) < xe - 0.004 && (x > x0 - 1 && x < x1 + 1)).map((x) => +x.toFixed(5)))].sort((p, q) => p - q).filter((x, i, l) => !i || x - l[i - 1] > 0.0009);
  const rows = [-90, -66, -44, -22, 0].map((d) => ({ x: -xe - Re * Math.sin(-d * Math.PI / 180), k: Re * (1 - Math.cos(d * Math.PI / 180)) }));
  const cols = [...rows, ...xi.map((x) => ({ x, k: 0 })), ...rows.map((r) => ({ x: -r.x, k: r.k })).reverse()];
  // ---- profile around the thickness: bottom edge, up the end, over the top, down the other end
  const cuts = bands.map((b) => -hl + b * len), path = [], arc = (cz, cy, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); path.push({ z: cz + r * Math.cos(a), y: cy + r * Math.sin(a), nz: Math.cos(a), ny: Math.sin(a) }); } };
  arc(-hl + Rb, -hh + Rb, Rb, -Math.PI / 2, -Math.PI, 3);
  path.push({ z: -hl, y: (-hh + Rb + hh - Rz) / 2, nz: -1, ny: 0 });
  arc(-hl + Rz, hh - Rz, Rz, -Math.PI, -Math.PI * 1.5, 8);
  const zt = []; for (let i = 1; i < 13; i++) { const z = lerp(-hl + Rz, hl - Rz, i / 13); if (cuts.every((c) => Math.abs(z - c) > 0.02)) zt.push(z); }
  for (const c of cuts) zt.push(c - 0.010, c - 0.004, c - 0.0014, c, c + 0.0014, c + 0.004, c + 0.010);
  zt.sort((p, q) => p - q).forEach((z) => path.push({ z, y: hh, nz: 0, ny: 1 }));
  arc(hl - Rz, hh - Rz, Rz, Math.PI / 2, 0, 8);
  path.push({ z: hl, y: (-hh + Rb + hh - Rz) / 2, nz: 1, ny: 0 });
  arc(hl - Rb, -hh + Rb, Rb, 0, -Math.PI / 2, 3);
  let v = 0; path.forEach((q, i) => { if (i) v += Math.hypot(q.z - path[i - 1].z, q.y - path[i - 1].y); q.v = v; });
  // ---- surface
  const nc = cols.length, np = path.length, pos = new Float32Array(nc * np * 3), uv = new Float32Array(nc * np * 2);
  const prof = (d) => { const t = Math.min(1, d / (pitch / 2)); return puff * (0.68 * (1 - Math.exp(-d / 0.0048)) + 0.32 * (1 - (1 - t) * (1 - t))); };
  for (let i = 0; i < nc; i++) for (let j = 0; j < np; j++) {
    const { x, k } = cols[i], q = path[j], d = Math.min(...seams.map((s) => Math.abs(x - s)));
    const low = smooth(q.y, -hh + 0.004, -hh + 0.04), edge = 1 - smooth(Math.abs(x), xe - 0.012, hw);          // channels fade out toward the bottom hem and the side seams
    let o = (prof(d) - puff) * low * edge;
    if (q.ny > 0.99) {
      for (const c of cuts) o -= 0.0026 * Math.exp(-(((q.z - c) / 0.0032) ** 2)) * edge;                         // the band seams
      o += 0.005 * (1 - (x / hw) ** 2) * (1 - (q.z / hl) ** 4) + 0.0022 * (vnoise(x * 8 + seed * 7, q.z * 5 + seed) - 0.5);     // crowned foam, a little uneven
    } else o += 0.0024 * (vnoise(x * 11 + seed * 3, q.v * 9) - 0.5) * low;
    // the sewn corners stand out as small ears (3104, 3085)
    const cz = Math.max(0, q.nz * Math.sign(q.z)), ear = 0.0045 * Math.exp(-(((q.y - (hh - Rz * 0.35)) / 0.018) ** 2)) * Math.exp(-(((Math.abs(q.z) - hl + Rz * 0.35) / 0.018) ** 2)) * smooth(Math.abs(x), hw - 0.03, hw);
    const m = o - k * lerp(0.12, 1, smooth(q.y, -hh + 0.002, hh - Rz)), a = (i * np + j) * 3;     // square at the bottom hem, rounded at the top seam
    pos[a] = x + Math.sign(x) * ear; pos[a + 1] = q.y + q.ny * m + ear; pos[a + 2] = q.z + q.nz * m + Math.sign(q.z) * ear * cz;
    uv[(i * np + j) * 2] = (x - s0) / pitch; uv[(i * np + j) * 2 + 1] = q.v / pitch;
  }
  const idx = [], bandOf = (z) => (z < cuts[0] - 1e-6 ? 0 : z < cuts[1] - 1e-6 ? 1 : 2), tri = [[], [], []];
  for (let i = 0; i + 1 < nc; i++) for (let j = 0; j + 1 < np; j++) { const a = i * np + j, b = a + 1, c = a + np, d = c + 1, t = [a, b, c, b, d, c]; idx.push(...t); tri[bandOf((path[j].z + path[j + 1].z) / 2)].push(...t); }
  const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.BufferAttribute(pos, 3)); all.setIndex(idx); all.computeVertexNormals();
  const nor = all.attributes.normal.array;
  const pick = (list) => { const g = new THREE.BufferGeometry(), P = [], M = [], U = []; for (const k of list) { P.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); M.push(nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]); U.push(uv[k * 2], uv[k * 2 + 1]); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g; };
  const sheet = tri.map(pick);
  // ---- boxing on the long sides (slightly bulged) and a flat bottom, plain vinyl
  const j0 = path.findIndex((q) => q.ny >= 0 && q.nz < 0 && q.y >= hh - Rz - 1e-6), j1 = np - 1 - j0, side = [[], [], []], sN = [[], [], []], sU = [[], [], []], F = pitch, nr = j0 + 1;
  const put = (b, A, B, C, N) => { for (const p of [A, B, C]) { side[b].push(...p); sN[b].push(...N(p)); sU[b].push(p[2] / F, (Math.abs(N(p)[1]) > 0.7 ? p[0] : p[1]) / F); } };
  for (const sg of [-1, 1]) {
    const ci = sg < 0 ? 0 : nc - 1, at = (j) => { const a = (ci * np + j) * 3; return [pos[a], pos[a + 1], pos[a + 2]]; };
    const col = (j) => {
      if (j === j0) return Array.from({ length: nr }, (_, r) => at(r)); if (j === j1) return Array.from({ length: nr }, (_, r) => at(np - 1 - r));      // the ends share the sheet's own edge
      const [x, yt, z] = at(j); return Array.from({ length: nr }, (_, r) => { const t = r / (nr - 1); return [x + sg * 0.0035 * Math.sin(Math.PI * t) * smooth(hl - Math.abs(z), 0.02, 0.07), lerp(-hh + 0.0024, yt, t), z]; });
    };
    const N = () => [sg, 0, 0];
    for (let j = j0; j < j1; j++) { const A = col(j), B = col(j + 1), b = bandOf((A[0][2] + B[0][2]) / 2); for (let r = 0; r + 1 < nr; r++) { const q = [A[r], B[r], B[r + 1], A[r + 1]]; if (sg > 0) { put(b, q[1], q[0], q[3], N); put(b, q[1], q[3], q[2], N); } else { put(b, q[0], q[1], q[2], N); put(b, q[0], q[2], q[3], N); } } }
  }
  { const N = () => [0, -1, 0], X = hw, Z = hl - Rb, y = -hh + 0.0005; for (let b = 0; b < 3; b++) { const za = b ? cuts[b - 1] : -Z, zb = b < 2 ? cuts[b] : Z; put(b, [-X, y, za], [X, y, za], [X, y, zb], N); put(b, [-X, y, za], [X, y, zb], [-X, y, zb], N); } }
  const sides = side.map((p, b) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(sN[b], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(sU[b], 2)); return g; });
  return { sheet, side: sides };
}

const _vinyl = new Map();
/**
 * Upholstery vinyl with ~1.3 mm pebble. `seam` = the channel sheet: one tile is one pitch square,
 * with the lock stitch at u = 0, pulled-in vinyl beside it and short puckers. The thread stays faint (user).
 */
export function cushionVinyl(tone, seam) {
  const key = tone + seam; if (_vinyl.has(key)) return _vinyl.get(key);
  const [base, thread] = { black: ['#17181a', '#4e5053'], grey: ['#8c878a', '#625e63'] }[tone].map(hexToRgb);
  let set, color = 0xffffff;
  if (!seam) { set = { normalMap: leatherette('cushion', '#ffffff', { fine: true }).normalMap, map: null }; color = tone === 'black' ? 0x17181a : 0x8c878a; }
  else {
    const n = makeNoise(151), n2 = makeNoise(152), H = 512, W = 512, mm = 80 / W, ST = 19;        // mm per pixel; stitches per tile
    set = generateSet(`cushionSheet_${tone}`, W, H, (u, v) => {
      const d = (u < 0.5 ? u : 1 - u) * 80, near = Math.exp(-d / 6.5);                             // mm from the seam
      const peb = Math.min(1, Math.abs(fbm(n, u, v, { freqX: 44, freqY: 44, octaves: 2 })) * 3.4);
      const puck = fbm(n2, u, v, { freqX: 2, freqY: 13, octaves: 2 }) * near * 0.42 * (1 - Math.exp(-d / 1.2));
      const f = (v * ST) % 1, on = f > 0.12 && f < 0.88 && d < 0.34;
      const hole = Math.exp(-((d / 0.5) ** 2)) * (on ? 0 : 1);
      let h = peb * 0.045 + puck - 0.30 * Math.exp(-((d / 1.3) ** 2)) - hole * 0.10 + (on ? 0.16 * (1 - (d / 0.34) ** 2) : 0);
      const t = (0.965 + peb * 0.05) * (1 - 0.20 * Math.exp(-((d / 1.6) ** 2)));
      const c = on ? thread : base;
      return [c[0] * t, c[1] * t, c[2] * t, h, 0.5];
    }, { normalStrength: 1 / (2 * mm), roughness: false });
  }
  const m = new THREE.MeshPhysicalMaterial({ name: `cushion_${key}`, color, map: set.map, normalMap: set.normalMap, roughness: tone === 'black' ? 0.44 : 0.52, clearcoat: tone === 'black' ? 0.35 : 0.12, clearcoatRoughness: 0.34 });
  m.normalScale.set(0.75, 0.75); _vinyl.set(key, m); return m;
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

// ---------------------------------------------------------------- duvet cover (3085, 3088, 3083)
/**
 * The rumpled cover, a stored cloth simulation (scripts/cloth/duvet.mjs). Placed with the mattress foot face
 * at x0 and its top at y = top. UVs are cloth metres, so the stripes run with the folds.
 * Also returns { at(i, j) → { p, n } } for the buttons along the hem.
 */
export function duvet({ x0, top }) {
  const bin = atob(DUVET), raw = new Int16Array(Uint8Array.from(bin, (c) => c.charCodeAt(0)).buffer), N = (NU + 1) * (NV + 1);
  const pos = new Float32Array(N * 3), uv = new Float32Array(N * 2), idx = [];
  for (let k = 0; k < N; k++) { const r = k * 5; pos[k * 3] = x0 + raw[r] / 1e4; pos[k * 3 + 1] = top + raw[r + 1] / 2e4; pos[k * 3 + 2] = raw[r + 2] / 2e4; uv[k * 2] = raw[r + 4] / 1e4; uv[k * 2 + 1] = raw[r + 3] / 1e4; }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + 1, c = a + NV + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  { // the folds shade themselves: how far a point lies below its surroundings, over two sizes
    const nr = g.attributes.normal.array, W = NV + 1, blur = (r) => {
      let a = pos.slice(); for (const [n1, n2, s1, s2] of [[NU + 1, W, W, 1], [W, NU + 1, 1, W]]) { const o = new Float32Array(a.length); for (let u = 0; u < n1; u++) for (let c = 0; c < 3; c++) for (let v = 0; v < n2; v++) { let t = 0, w = 0; for (let d = -r; d <= r; d++) { const q = v + d; if (q < 0 || q >= n2) continue; t += a[(u * s1 + q * s2) * 3 + c]; w++; } o[(u * s1 + v * s2) * 3 + c] = t / w; } a = o; } return a; };
    const b1 = blur(3), b2 = blur(9), col = new Float32Array(N * 3), dip = (b, k) => { let d = 0; for (let c = 0; c < 3; c++) d += (b[k * 3 + c] - pos[k * 3 + c]) * nr[k * 3 + c]; return d; };
    for (let k = 0; k < N; k++) { const v = 1 - 0.42 * smooth(dip(b1, k), 0, 0.0055) - 0.34 * smooth(dip(b2, k), -0.002, 0.016); col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = v; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const at = (i, j) => { const k = i * (NV + 1) + j; return { p: new THREE.Vector3().fromArray(pos, k * 3), n: new THREE.Vector3().fromArray(g.attributes.normal.array, k * 3) }; };
  return { geo: g, at, NU, NV };
}

const _cloth = new Map();
/** 'stripe': grey-on-white ticking at 7.5 mm (3085); 'sheet': light mauve-grey fitted sheet; 'black': quilted sham cotton */
export function clothMat(kind) {
  if (_cloth.has(kind)) return _cloth.get(kind);
  const n = makeNoise(161), n2 = makeNoise(162), n3 = makeNoise(163);
  const crumple = generateSet('clothCrumple', 256, 256, (u, v) => {                                // soft creases, 0.45 m per tile
    const wu = u + 0.02 * fbm(n3, u, v, { freqX: 5, freqY: 5, octaves: 2 }), r = 1 - Math.min(1, Math.abs(fbm(n, wu, v, { freqX: 6, freqY: 5, octaves: 2 })) * 2.2);
    const h = 0.9 * r * r * (3 - 2 * r) + 1.7 * fbm(n2, wu, v, { freqX: 9, freqY: 11, octaves: 3, gain: 0.42 });
    return [255, 255, 255, h, 0.9];
  }, { normalStrength: 1 / (2 * 450 / 256), roughness: false }).normalMap;
  let map = null, color = 0xffffff, rough = 0.93, k = 0.35;
  if (kind === 'stripe') {
    const w = hexToRgb('#cac4ba'), g = hexToRgb('#4d4c50'), R = rng(77), weft = Array.from({ length: 512 }, () => R());
    map = generateSet('duvetStripe', 512, 512, (u, v, x, y) => {                                  // 60 mm tile: 8 stripes, yarn-dyed with white flecks
      const p = (u * 8) % 1, e = 0.035, a = clamp((p - 0.02) / e, 0, 1) * clamp((0.50 - p) / e, 0, 1), fl = ((x >> 1) + (y >> 1)) % 2 ? 0.08 : 0, t = 0.96 + 0.05 * weft[(y * 7 + (x >> 2) * 13) % 512];
      return [0, 1, 2].map((c) => lerp(w[c], lerp(g[c], w[c], fl + 0.10 * weft[(x * 5 + (y >> 2) * 31) % 512]), a) * t).concat([0, 0.9]);
    }, { roughness: false }).map;
    map = map.clone(); map.repeat.set(1 / 0.06, 1 / 0.06); map.anisotropy = 16; map.needsUpdate = true; k = 0.5;
  } else if (kind === 'sheet') { color = 0xa39b9f; k = 0.6; } else { color = 0x1c1c1f; rough = 1; k = 0.45; }
  const nm = crumple.clone(); nm.repeat.set(1 / 0.45, 1 / 0.45); nm.needsUpdate = true;
  const m = new THREE.MeshPhysicalMaterial({ name: `cloth_${kind}`, map, color, normalMap: nm, roughness: rough, specularIntensity: 0.25, side: kind === 'sheet' || kind === 'black' ? THREE.FrontSide : THREE.DoubleSide, vertexColors: kind === 'stripe' }); m.normalScale.set(k, k);
  _cloth.set(kind, m); return m;
}

/**
 * Pillow, w (x, short side) × d (z) lying flat, t thick, filling slumped toward -x. `flange` = flat hem all round
 * and `seams` = quilting lines across the short side (black shams: 5 lines, 9 cm apart: 3085, 3083).
 */
export function pillow(w, d, t, { seams = 0, pitch = 0.09, flange = 0, seed = 1, nx = 30, nz = 34 } = {}) {
  const a = w / 2 - flange, b = d / 2 - flange, line = Array.from({ length: seams }, (_, i) => (i - (seams - 1) / 2) * pitch), zs = [], xs = [];
  const fl = flange ? [flange, flange * 0.5] : [];
  xs.push(...fl.map((f) => -a - f)); for (let i = 0; i <= nx; i++) xs.push(-a * Math.cos((i / nx) * Math.PI) * 0.25 + 0.75 * lerp(-a, a, i / nx)); xs.push(...fl.map((f) => a + f).reverse());
  const zi = []; for (let i = 0; i <= nz; i++) zi.push(-b * Math.cos((i / nz) * Math.PI) * 0.25 + 0.75 * lerp(-b, b, i / nz));
  for (const l of line) for (const o of [-0.012, -0.004, 0, 0.004, 0.012]) zi.push(l + o);
  zi.sort((p, q) => p - q); zs.push(...fl.map((f) => -b - f), ...zi.filter((z, i) => !i || z - zi[i - 1] > 0.002), ...fl.map((f) => b + f).reverse());
  const pos = [], uv = [], shade = [], idx = [], n = xs.length, m = zs.length;
  for (const sg of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const x = xs[i], z = zs[j], u = clamp(x / a, -1, 1), v = clamp(z / b, -1, 1), hem = Math.max(Math.abs(x) - a, Math.abs(z) - b, 0);
      const full = Math.pow(Math.max(0, (1 - Math.pow(Math.abs(u), 2.4)) * (1 - Math.pow(Math.abs(v), 2.6))), 0.5) * (1 - 0.16 * u);
      let q = 1; for (const l of line) q = Math.min(q, 0.90 + 0.10 * (1 - Math.exp(-Math.abs(z - l) / 0.007)));
      const wr = 0.16 * (vnoise(x * 7 + seed * 5, z * 6 + seed) - 0.5) + 0.07 * (vnoise(x * 19 + seed, z * 17) - 0.5);
      const flop = 0.020 * (vnoise(x * 6 + seed * 3, z * 6 + 4) - 0.5) * (hem ? 0.4 + hem / flange : 0.4 * Math.max(u * u, v * v));
      const pin = 1 - 0.05 * (1 - v * v) * u * u, pin2 = 1 - 0.06 * (1 - u * u) * v * v;
      pos.push(x * pin, sg * (t / 2 * full * (q + wr) + 0.0014) + flop, z * pin2); uv.push(z, x); shade.push(1, 1, 1);
      if (i && j) { const A = base + (i - 1) * m + j - 1, B = A + 1, C = base + i * m + j - 1, D = C + 1; if (sg > 0) idx.push(A, B, C, B, D, C); else idx.push(A, C, B, B, C, D); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- cut-pile carpet (3098, 3104, 3072)
/**
 * Carpet laid on y = base with the pile up to y = top. `outline` = [x, z] corners, counter-clockwise from above
 * (+x right, +z down), axis-aligned; the pile lies this way and that (vertex shades) and the cut edge is fuzzy.
 */
export function carpetGeo(outline, { base, top, tile = 0.42, fuzz = 0.0018, wave = 0.0010, shade = 0.16, seed = 1, cell = 0.025 }) {
  const xsO = outline.map((p) => p[0]), zsO = outline.map((p) => p[1]), inset = 0.009, pos = [], uv = [], col = [], idx = [];
  const inside = (x, z) => { let c = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const [xa, za] = outline[i], [xb, zb] = outline[j]; if ((za > z) !== (zb > z) && x < ((xb - xa) * (z - za)) / (zb - za) + xa) c = !c; } return c; };
  const lay = (x, z) => 1 + shade * (0.62 * (vnoise(x * 7.5 + seed, z * 8.5) - 0.5) + 0.5 * (vnoise(x * 19, z * 21 + seed) - 0.5) + 0.36 * (vnoise(x * 46 + seed, z * 43) - 0.5)) * 2;
  const put = (x, y, z, k = 1) => { const c = lay(x, z) * k; pos.push(x, y, z); uv.push(x / tile, z / tile); col.push(c, c, c); return pos.length / 3 - 1; };
  // field: a grid that has lines exactly on the inset outline
  const lines = (vals, lo) => { const e = [...new Set(vals)].sort((a, b) => a - b), out = []; for (let i = 0; i + 1 < e.length; i++) { const a = e[i], b = e[i + 1], n = Math.max(1, Math.round((b - a) / cell)); for (let k = 0; k < n; k++) out.push(lerp(a, b, k / n)); } out.push(e.at(-1)); return out; };
  const n = outline.length, inner = outline.map((p, i) => { const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n], d = [[p[0] - a[0], p[1] - a[1]], [b[0] - p[0], b[1] - p[1]]].map(([x, z]) => { const l = Math.hypot(x, z); return [z / l, -x / l]; }); return [p[0] - inset * (d[0][0] + d[1][0]), p[1] - inset * (d[0][1] + d[1][1])]; });   // normals point outward
  const X = lines(inner.map((p) => p[0])), Z = lines(inner.map((p) => p[1])), id = new Map();
  const pt = (i, j) => { const k = i * 4096 + j; if (!id.has(k)) id.set(k, put(X[i], top + wave * 2 * (vnoise(X[i] * 14, Z[j] * 14 + seed) - 0.5), Z[j])); return id.get(k); };
  const inIn = (x, z) => { const s = outline.slice(); outline.splice(0, n, ...inner); const r = inside(x, z); outline.splice(0, n, ...s); return r; };
  for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Z.length; j++) if (inIn((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2)) { const a = pt(i, j), b = pt(i, j + 1), c = pt(i + 1, j), d = pt(i + 1, j + 1); idx.push(a, b, c, b, d, c); }
  // cut edge: tufts of uneven length lean out over the backing
  for (let e = 0; e < n; e++) {
    const A = inner[e], B = inner[(e + 1) % n], Ao = outline[e], Bo = outline[(e + 1) % n], L = Math.hypot(B[0] - A[0], B[1] - A[1]), m = Math.max(2, Math.round(L / 0.0045)), ox = (Bo[1] - Ao[1]) / Math.hypot(Bo[0] - Ao[0], Bo[1] - Ao[1]), oz = -(Bo[0] - Ao[0]) / Math.hypot(Bo[0] - Ao[0], Bo[1] - Ao[1]);
    let prev = null;
    for (let i = 0; i <= m; i++) {
      const t = i / m, r = (k) => hash(e * 31 + i * 7.3 + k, seed + k * 3.1) - 0.5, end = i === 0 || i === m ? 0 : 1, H = top - base;
      const at = (f, y, k) => { const x = lerp(lerp(A[0], B[0], t), lerp(Ao[0], Bo[0], t), f), z = lerp(lerp(A[1], B[1], t), lerp(Ao[1], Bo[1], t), f); return put(x + ox * fuzz * r(k) * 2 * end, y + fuzz * 0.6 * r(k + 9) * end, z + oz * fuzz * r(k) * 2 * end, [1, 0.97, 0.8, 0.5][k]); };
      const row = [put(lerp(A[0], B[0], t), top + wave * 2 * (vnoise(lerp(A[0], B[0], t) * 14, lerp(A[1], B[1], t) * 14 + seed) - 0.5), lerp(A[1], B[1], t)), at(0.62, top - H * 0.10, 1), at(1, top - H * 0.48, 2), at(0.86, base, 3)];
      if (prev) for (let k = 0; k < 3; k++) idx.push(prev[k], row[k], prev[k + 1], row[k], row[k + 1], prev[k + 1]);
      prev = row;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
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
    [boxGeo(0.02, 0.006, W - 0.012, { r: 0.0028 }), [0, -0.0108, 0]],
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
