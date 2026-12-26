// Soft goods and moulded parts that a box can't stand in for: channel-stitched cushions,
// arched padded valances, the rumpled duvet, pillows, carpet and the
// twin-lens dome light. Geometry (plus UVs / grain direction) and the fabrics only used here.
import { made } from '../../core/made.js';
import * as THREE from 'three';
import { farSet, leatherette } from '../../core/textures.js';
import { mat } from '../../core/materials.js';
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
 * Returns { sheet: [aisle, middle, wall], side: [..] }: sheets and sides wear the same vinyl.
 */
export function channelCushion(...a) { return made('soft.channelCushion', channelCushionNow, a); }
function channelCushionNow(w, h, len, { channels = 8, bands = [0.335, 0.665], rEnd = 0.042, rEdge = 0.02, puff = 0.0056, flip = false, seed = 1 } = {}) {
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
    // the sewn corners pinch the round edge by a hair, no more (3085; user)
    const cz = Math.max(0, q.nz * Math.sign(q.z)), ear = 0.0009 * Math.exp(-(((q.y - (hh - Rz * 0.35)) / 0.026) ** 2)) * Math.exp(-(((Math.abs(q.z) - hl + Rz * 0.35) / 0.026) ** 2)) * smooth(Math.abs(x), hw - 0.04, hw);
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
  // ---- boxing on the long sides, padded and a little uneven, and a flat bottom. The same vinyl as the sheet, laid between two of its seams (a plain one-colour side looked flat beside it: owner, 713)
  const j0 = path.findIndex((q) => q.ny >= 0 && q.nz < 0 && q.y >= hh - Rz - 1e-6), j1 = np - 1 - j0, side = [[], [], []], sN = [[], [], []], sU = [[], [], []], F = pitch, nr = j0 + 1;
  const put = (b, A, B, C, N) => { for (const p of [A, B, C]) { side[b].push(...p); sN[b].push(...N(p)); sU[b].push(flat ? 0.5 + 0.35 * p[0] / hw : 0.13 + 0.74 * (p[1] + hh) / h, p[2] / F); } }; let flat = false;
  const pad = (t, z) => Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 2 * smooth(hl - Math.abs(z), 0.015, 0.07) * (0.0062 + 0.0044 * (vnoise(z * 8 + seed * 5 + 40, t * 1.4 + seed) - 0.5) + 0.0016 * (vnoise(z * 23 + seed * 3 + 60, t * 4) - 0.5));
  for (const sg of [-1, 1]) {
    const ci = sg < 0 ? 0 : nc - 1, at = (j) => { const a = (ci * np + j) * 3; return [pos[a], pos[a + 1], pos[a + 2]]; };
    const col = (j) => {
      if (j === j0) return Array.from({ length: nr }, (_, r) => at(r)); if (j === j1) return Array.from({ length: nr }, (_, r) => at(np - 1 - r));      // the ends share the sheet's own edge
      const [x, yt, z] = at(j); return Array.from({ length: nr }, (_, r) => { const t = r / (nr - 1); return [x + sg * pad(t, z), lerp(-hh + 0.0024, yt, t), z]; });
    };
    const N = (p) => { const t = (p[1] + hh) / h, e = 0.004, ny = -(pad(t + e / h, p[2]) - pad(t - e / h, p[2])) / (2 * e), nz = -(pad(t, p[2] + e) - pad(t, p[2] - e)) / (2 * e), L = Math.hypot(1, ny, nz); return [sg / L, ny / L, nz / L]; };
    for (let j = j0; j < j1; j++) { const A = col(j), B = col(j + 1), b = bandOf((A[0][2] + B[0][2]) / 2); for (let r = 0; r + 1 < nr; r++) { const q = [A[r], B[r], B[r + 1], A[r + 1]]; if (sg > 0) { put(b, q[1], q[0], q[3], N); put(b, q[1], q[3], q[2], N); } else { put(b, q[0], q[1], q[2], N); put(b, q[0], q[2], q[3], N); } } }
  }
  flat = true; { const N = () => [0, -1, 0], X = hw, Z = hl - Rb, y = -hh + 0.0005; for (let b = 0; b < 3; b++) { const za = b ? cuts[b - 1] : -Z, zb = b < 2 ? cuts[b] : Z; put(b, [-X, y, za], [X, y, za], [X, y, zb], N); put(b, [-X, y, za], [X, y, zb], [-X, y, zb], N); } }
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
  if (!seam) { set = { normalMap: leatherette('cushion', '#ffffff', { fine: true }).normalMap, map: null }; color = tone === 'black' ? 0x181818 : 0x8c878a; }
  else {
    set = farSet(`cushionSheet_${tone}`, 512, 512, 'cushionSheet', [base, thread], { roughness: false });
  }
  // the gleam comes from the grain itself: a smooth clear coat over it mirrored the light from the bed's opening as one flat blue-grey sheet (owner, 713; 3085, 3102)
  const m = new THREE.MeshPhysicalMaterial({ name: `cushion_${key}`, color, map: set.map, normalMap: set.normalMap, roughness: tone === 'black' ? 0.45 : 0.52, specularIntensity: tone === 'black' ? 0.62 : 0.8, clearcoat: 0.03, clearcoatRoughness: 0.5 });
  m.normalScale.set(1.25, 1.25); _vinyl.set(key, m); return m;
}

// ---------------------------------------------------------------- arched padded valance (3079, 2340, 3112)
/**
 * Upholstered board across the top of a window. Local frame: x along the wall, y up (0 = top),
 * z out of the wall (0 = wall). `top`: height of the top edge at x, for one that ends under a bent ceiling. `roll`: radius of the padded roll along its lower edge, which runs on to the
 * very ends of the board and is closed there with round caps (3079, 3080, 3093); without it a thin piping. `buttons`: covered buttons [x, y] on its front. `drop`, `back`: how far down the straight board
 * behind it reaches, and how far behind the front it stands. Returns { board, liner, piping }.
 */
export function valance(w, { depth = 0.115, hEnd = 0.15, hMid = 0.072, flat = 0.04, straight = false, top = null, roll = 0, buttons = [], drop = hEnd, back = 0.052 } = {}) {
  const hw = w / 2, crest = (a) => (top ? Array.from({ length: 29 }, (_, i) => a - 2 * a * i / 28) : [a, -a]).map((x) => [x, top ? top(x) : 0]), arc = (end, mid, s, inset) => {      // crest: the top edge, from the right to the left
    const [r, ...rest] = crest(hw - inset), l = rest.pop(); s.moveTo(...l); s.lineTo(-hw + inset, -end); s.lineTo(-hw + flat, -end);
    s.bezierCurveTo(-hw * 0.62, -mid - (end - mid) * 0.12, -hw * 0.34, -mid, 0, -mid);
    s.bezierCurveTo(hw * 0.34, -mid, hw * 0.62, -mid - (end - mid) * 0.12, hw - flat, -end);
    s.lineTo(hw - inset, -end); s.lineTo(...r); rest.forEach((q) => s.lineTo(...q)); s.closePath(); return s;
  };
  const ext = (s, d, bev, z) => { const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 4, curveSegments: 28 }); g.translate(0, 0, z + bev); return worldUV(g, 0.5); };
  const line = arc(hEnd, hMid, new THREE.Shape(), 0).getPoints(24).filter((p) => p.y < -hMid * 0.9), arcAt = (x) => { for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i]; if (b.x > a.x && x >= a.x && x <= b.x) return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x); } return null; };      // the lower edge as drawn: its height at x
  const up = top ? top(hw) : 0, end = (x) => [boxGeo(0.024, hEnd + up, depth - 0.010, { tile: 0.5 }), [x, (up - hEnd) / 2 - 0.0002, (depth - 0.010) / 2]];
  const board = mergeAt([
    [ext(arc(hEnd, hMid, new THREE.Shape(), 0), 0.026, 0.008, depth - 0.026)],
    // the ends and the top reach into the front board, so its back edge shows no groove: the leather is wrapped round in one piece (3079)
    end(-hw + 0.01205), end(hw - 0.01205),
    ...(top ? [] : [[boxGeo(w - 0.03, 0.012, depth - 0.010, { tile: 0.5 }), [0, -0.0062, (depth - 0.010) / 2]]]),
    ...buttons.map(([x, y]) => [new THREE.LatheGeometry([[0, 0.0040], [0.0034, 0.0037], [0.0062, 0.0025], [0.0077, 0.0008], [0.0080, -0.0010]].reverse().map(([r, q]) => new THREE.Vector2(r, q)), 18).rotateX(Math.PI / 2), [x, y, depth]]),
  ]);
  const plain = () => { const a = hw - 0.026; return new THREE.Shape([[-a, 0.003 - drop], [a, 0.003 - drop], ...crest(a)].map(([x, y]) => new THREE.Vector2(x, y))); };
  const liner = ext(straight ? plain() : arc(hEnd - 0.004, hMid + 0.034, new THREE.Shape(), 0.026), 0.012, 0.003, depth - back);
  if (roll) {      // sewn on under the front edge: half of it shows below the board, a dark crease above it
    const P = Array.from({ length: 41 }, (_, i) => { const x = -hw + roll * 0.7 + (w - roll * 1.4) * i / 40; return new THREE.Vector3(x, (arcAt(x) ?? -hEnd) - roll * 0.55 + 0.0006 * Math.sin(x * 31) * (roll > 0.01 ? 1 : 0), depth - roll * 0.72); });
    const cv = new THREE.CatmullRomCurve3(P), cap = (at, s) => { const d = cv.getTangentAt(at).multiplyScalar(s), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); return [new THREE.SphereGeometry(roll, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), cv.getPointAt(at).toArray(), [e.x, e.y, e.z]]; };
    const long = (g, u, v) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u / 0.5, uv.getY(i) * v / 0.5); return g; }, round = Math.PI * 2 * roll;      // the leather's grain runs round it with it: laid on from the sides, the places where two sides met lit up as single dots
    return { board, liner, piping: mergeAt([[long(new THREE.TubeGeometry(cv, 72, roll, 14, false), cv.getLength(), round), [0, 0, 0]], ...[cap(0, -1), cap(1, 1)].map(([g, ...at]) => [long(g, round, round / 4), ...at])]) };
  }
  // piping follows the arch along the front lower edge
  const pts = arc(hEnd, hMid, new THREE.Shape(), 0).getPoints(24).filter((p) => p.y < -hMid * 0.9 && Math.abs(p.x) <= hw - flat + 1e-6).map((p) => new THREE.Vector3(p.x, p.y - 0.001, depth - 0.0045));
  const piping = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.0052, 12, false);
  return { board, liner, piping };
}

/** upholstered valance group: black board, grey liner behind the arch, grey piping */
export function hangValance(root, v, pos, ry, name, soft = false) {      // soft: true: roll and board behind it in the same grey leather (3079, 3080); or the leather for both
  const back = soft === true ? 'valanceGrey' : 'valanceLining', edge = soft === true ? 'valanceGrey' : 'valancePiping';
  const vg = new THREE.Group(); vg.name = name; vg.userData.static = true; vg.position.set(...pos); vg.rotation.y = ry; root.add(vg);
  for (const [g, m] of [[v.board, mat('valanceLeather')], [v.liner, soft.isMaterial ? soft : mat(back)], [v.piping, soft.isMaterial ? soft : mat(edge)]]) { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; vg.add(q); }
  return vg;
}

/**
 * The black band under the ceiling at the nose (3079, 3083, 3085, 8408): one padded board from wall to wall that leans forward toward its lower edge and rests on the sloping nose there. Its upper
 * edge runs straight along the ceiling; its lower edge is level in the middle and comes down in a bow to a flat tip at either wall. The ends are cut square (owner, 662). Along the bow, read under the
 * upper edge in 3079, 3089 and 8408 (9 cm at |z| 0.74, 12 at 0.93, 13.6 at 1.03), a rolled edge, behind it a grey board that ends level.
 * Leather buttons: three along the middle, two at each end. hw: half the cabin's width; end: half its length along the upper edge; top(z): the ceiling; x(y): the band's front. Made in place: x forward, y up, z across.
 */
export function noseBand({ hw, end = hw, top, x, mid = 3.078, tip = 2.984, grey = 2.998, bow = 0.55, flat = 0.030, T = 0.016 }) {
  const low = (z) => mid - (mid - tip) * smooth(Math.abs(z), bow, hw - flat), zs = Array.from({ length: 81 }, (_, i) => -hw + 2 * hw * i / 80), yEnd = top(end), lean = (z, y) => z * (1 - (1 - end / hw) * clamp((y - tip) / (yEnd - tip), 0, 1));      // its ends lean in with the wall by a centimetre
  const place = (g, back) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getX(i), y = p.getY(i), d = p.getZ(i); p.setXYZ(i, x(y) + back - d, y, z); } g.computeVertexNormals(); return g; };      // drawn across the cabin (x), up (y) and toward the room (z)
  // front, rounded lower and upper edge and underside in strips from wall to wall (no back, and at the top only a lip: the roof's skin is a centimetre behind it)
  const board = (bottom, a, t, bev, up = top) => { const pos = [], uv = [], idx = [], S = [[1, 0, t - bev - 0.003], [1, 0, t - bev], [1, 0.4 * bev, t - 0.35 * bev], [1, bev, t], [1, bev + 0.006, t], [0, bev + 0.006, t], [0, bev, t], [0, 0.4 * bev, t - 0.35 * bev], [0, 0, t - bev], [0, 0, 0]], m = S.length;      // [from the upper edge or the lower, how far in from it, depth]
    zs.forEach((z, i) => { const y0 = bottom(z), y1 = up(z * end / hw); for (const [k, e, d] of S) { const y = k ? y1 - e : y0 + e; pos.push(lean(z, y), y, d); uv.push(z / 0.5, y / 0.5); } if (i) for (let j = 0; j + 1 < m; j++) { const p = (i - 1) * m + j, q = i * m + j; idx.push(p, p + 1, q, q, p + 1, q + 1); } });
    for (const [i, w] of [[0, 1], [zs.length - 1, -1]]) { const b = pos.length / 3; for (let j = 0; j < m; j++) { const q = (i * m + j) * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); uv.push(pos[q + 2] / 0.5, pos[q + 1] / 0.5); if (j > 1) w > 0 ? idx.push(b, b + j, b + j - 1) : idx.push(b, b + j - 1, b + j); } }      // closed at the ends
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return place(g, a); };
  // the buttons are drawn deep into the padding: hollows 28 mm across, dark above and light below (8408, 3089). A flat disc on the leather whose directions are those of a hollow, so nothing needs to be cut
  const hollow = (z, y) => { const R = 0.014, g = place(new THREE.RingGeometry(0.0004, R, 20, 6).translate(z, y, T + 0.0003), T), p = g.attributes.position, n = g.attributes.normal, f = new THREE.Vector3().fromBufferAttribute(n, 0), o = new THREE.Vector3(x(y) - 0.0003, y, z), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(o); const r = v.length() / R, slope = 1.25 * Math.sin(Math.PI * Math.min(1, r) ** 0.8) * (r < 0.30 ? 0.35 : 1); v.normalize().multiplyScalar(-slope).add(f).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
  const at = [[0, 0.036], [-0.55, 0.036], [0.55, 0.036], ...[-1, 1].flatMap((s) => [[s * (hw - 0.121), 0.036], [s * (hw - 0.152), 0.098]])].map(([z, d]) => hollow(z, top(z) - d));      // the pairs at the ends: 3079 and 3089, 1 cm apart
  const roll = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zs.map((z) => new THREE.Vector3(x(low(z)) + T * 0.62, low(z) + 0.0020, z))), 110, 0.0080, 12, false);
  return { board: mergeAt([[board(low, T, T, 0.004), [0, 0, 0]], ...at.map((g) => [g, [0, 0, 0]])]), liner: board(() => grey, T + 0.012, 0.0125, 0.002, (z) => low(z) + 0.030), piping: roll };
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
  // its two long edges run softly beside the ledges: single points of the simulation stood out as little notches (3083, 3088)
  { const w = [1, 0.85, 0.6, 0.3], src = pos.slice(), R = 6; for (const side of [0, 1]) w.forEach((q, n) => { const j = side ? NV - n : n; for (let i = 12; i <= NU; i++) for (const c of [1, 2]) { let t = 0, m = 0; for (let d = -R; d <= R; d++) if (i + d >= 6 && i + d <= NU) { const e = R + 1 - Math.abs(d); t += e * src[((i + d) * (NV + 1) + j) * 3 + c]; m += e; } const k = (i * (NV + 1) + j) * 3 + c; pos[k] = lerp(src[k], t / m, q * Math.min(1, (i - 11) / 6)); } }); }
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
/** The black shams (3079, 3083, 3085): 61.6 cm of plush between the borders, five thin quilting seams, 10.3 cm from one to the next (measured in all three photos): six panels. The picture spans two. */
const PANEL = 0.616 / 6;
/** 'stripe': grey-on-white ticking, 8.9 mm from stripe to stripe (3083: 8.7 to 9.8 in four places, 3085: 8.8 in the middle of eight); 'sheet': light mauve-grey fitted sheet; 'black': plush of the shams */
export function clothMat(kind) {
  if (_cloth.has(kind)) return _cloth.get(kind);
  const crumple = farSet('clothCrumple', 256, 256, 'clothCrumple', [], { roughness: false }).normalMap;      // soft creases, 0.45 m per tile
  let map = null, color = 0xffffff, rough = 0.93, k = 0.35;
  if (kind === 'stripe') {
    map = farSet('duvetStripe', 512, 512, 'duvetStripe', [], { roughness: false }).map;            // one tile: 8 stripes, yarn-dyed with white flecks
    map = map.clone(); map.repeat.set(1 / 0.071, 1 / 0.071); map.anisotropy = 16; map.needsUpdate = true; k = 0.5;
  } else if (kind === 'sheet') { color = 0xa39b9f; k = 0.6; } else if (kind === 'cream') { color = 0xd9d3c4; k = 0.7; } else { color = 0x2d2d2d; rough = 0.7; k = 1; }
  const nm = crumple.clone(); nm.repeat.set(1 / 0.45, 1 / 0.45); nm.needsUpdate = true;
  const m = new THREE.MeshPhysicalMaterial({ name: `cloth_${kind}`, map, color, normalMap: nm, roughness: rough, specularIntensity: 0.25, side: kind === 'stripe' ? THREE.DoubleSide : THREE.FrontSide, vertexColors: kind !== 'sheet' }); m.normalScale.set(k, k);
  if (kind === 'black') {
    const s = farSet('shamPlush', 512, 512, 'shamPlush', [PANEL * 2000], { roughness: false }); m.map = s.map; m.normalMap = s.normalMap; for (const t of [m.map, m.normalMap]) t.repeat.set(0.5 / PANEL, 0.5 / PANEL);
    m.specularColor.set(0); m.specularIntensity = 0.7;                                       // pile mirrors nothing head-on and catches the light on its tips where one looks along it
  }
  _cloth.set(kind, m); return m;
}

/**
 * A stuffed pillow, w (x, short side) × d (z) lying flat, t thick in the middle: full almost to its edges, rounded sides, a seam all the way
 * round with a few puckers, corners pulled in. Closed all round. `flange` = loose flat border sewn outside the seam (the black shams, 3083, 3085).
 * `rest` flattens the underside where it lies on something (0…1). `plush`: the pile lies this way and that in patches, and the filling swells 2 mm between the quilting seams that the
 * cloth's picture brings along (clothMat 'black'): lines in the cloth, no pleats (user).
 */
export function pillow(w, d, t, { flange = 0, seed = 1, rest = 0.45, nx = 40, nz = 48, plush = false } = {}) {
  const a = w / 2 - flange, b = d / 2 - flange, pos = [], uv = [], col = [], idx = [], sm = (x) => x * x * (3 - 2 * x);
  const line = (n) => Array.from({ length: n + 1 }, (_, i) => Math.sin((i / n - 0.5) * Math.PI) * 0.62 + (i / n * 2 - 1) * 0.38), us = line(nx), vs = line(nz), W = nz + 1;                    // denser toward the seams
  // the seam outline: long sides bow in a little, corners stay out and are rounded
  const place = (u, v) => { const k = 0.045; let x = a * u * (1 - k * (1 - v * v) * u * u), z = b * v * (1 - k * 0.8 * (1 - u * u) * v * v); const R = 0.055, cx = Math.abs(x) - (a - R), cz = Math.abs(z) - (b - R); if (cx > 0 && cz > 0) { const s = Math.min(1, cx / R), t = Math.min(1, cz / R); x = Math.sign(x) * (a - R + R * s * Math.sqrt(1 - t * t / 2)); z = Math.sign(z) * (b - R + R * t * Math.sqrt(1 - s * s / 2)); } return [x, z]; };
  const nap = (x, z, sg) => 1 + 0.36 * (vnoise(x * 15 + z * 6 + seed * 5, z * 13 + sg + seed) - 0.5) + 0.26 * (vnoise(x * 34 + seed, z * 27 - x * 9 + sg * 7) - 0.5);                                    // cloudy patches 3 to 8 cm across, ±10 % (3085)
  const loft = (u, v) => Math.pow(Math.max(0, 1 - Math.abs(u) ** 3.4), 0.52) * Math.pow(Math.max(0, 1 - Math.abs(v) ** 4.2), 0.50);
  for (const sg of [1, -1]) for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const u = us[i], v = vs[j], [x, z] = place(u, v), f = loft(u, v), e = 1 - Math.max(Math.abs(u), Math.abs(v)), side = Math.abs(u) > Math.abs(v) ? v * b : u * a;
    const soft = 1 + 0.10 * (vnoise(x * 5 + seed * 7, z * 4 + seed * 3 + sg) - 0.5) + 0.05 * (vnoise(x * 13 + seed, z * 11 - sg * 4) - 0.5) + 0.05 * (1 - u) * 0.5;       // filling is never even; a bit fuller at the lower side
    const pucker = 0.0042 * Math.exp(-e / 0.10) * Math.min(1, e * 26) * (Math.sin(side * 105 + 5 * vnoise(side * 9 + seed, sg + 2)) + 0.5 * Math.sin(side * 61 + seed));                                          // gathers running in from the seam
    let y = sg * (t / 2 * f * soft) + pucker * sg; if (sg < 0) { const flat = -t / 2 * (1 - 0.30 * rest); if (y < flat) y = flat + (y - flat) * (1 - rest); }
    if (plush) y -= sg * f * 0.001 * (1 + Math.cos(v * b / PANEL * Math.PI * 2));
    pos.push(x, y, z); if (plush) uv.push(v * b, u * a); else uv.push(z, x); const q = (1 - 0.30 * Math.exp(-e / 0.035)) * (plush ? nap(x, z, sg) : 1); col.push(q, q, q);
    if (i && j) { const o = sg > 0 ? 0 : (nx + 1) * W, A = o + (i - 1) * W + j - 1, B = A + 1, C = A + W, D = C + 1; if (sg > 0) idx.push(A, B, C, B, D, C); else idx.push(A, C, B, B, C, D); }
  }
  // sew the two faces together: the bottom's rim uses the top's rim points
  const o2 = (nx + 1) * W, rim = new Map(); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) if (!i || !j || i === nx || j === nz) rim.set(o2 + i * W + j, i * W + j); for (let k = 0; k < idx.length; k++) if (rim.has(idx[k])) idx[k] = rim.get(idx[k]);
  let base, twin = null; if (flange) { // border: two layers of cloth, 3 mm apart, sagging and waving a little outside the seam
    const loop = []; for (let j = 0; j < nz; j++) loop.push([us[0], vs[j]]); for (let i = 0; i < nx; i++) loop.push([us[i], vs[nz]]); for (let j = nz; j > 0; j--) loop.push([us[nx], vs[j]]); for (let i = nx; i > 0; i--) loop.push([us[i], vs[0]]);
    if (plush) loop.push(loop[0]);                                                            // the picture runs once round the border and closes there
    const n = loop.length, rows = 5, ring = 2 * (rows + 1), len = [0]; base = pos.length / 3; loop.forEach((q, i) => { if (i) { const A = place(...loop[i - 1]), B = place(...q); len.push(len[i - 1] + Math.hypot(B[0] - A[0], B[1] - A[1])); } });
    const T = PANEL * 2, turn = Math.round(len[n - 1] / T) * T / len[n - 1];
    loop.forEach(([u, v], i) => { const [x, z] = place(u, v), [xi, zi] = place(u * 0.965, v * 0.965), U = Math.abs(u) > 0.9999 ? Math.sign(u) : u, V = Math.abs(v) > 0.9999 ? Math.sign(v) : v, ex = (w / 2) * U * (1 - 0.02 * (1 - V * V)), ez = (d / 2) * V * (1 - 0.015 * (1 - U * U)), al = u * a * 1.3 + v * b;
      for (const sg of [1, -1]) for (let r = 0; r <= rows; r++) { const put = (X, Z, k) => { if (plush) uv.push(PANEL / 2 + (k - 0.5) * flange, len[i] * turn); else uv.push(Z, X); };                 // plush: a strip out of the middle of a panel, no seam runs into the border (3083)
        if (!r) { pos.push(xi, sg * 0.0004, zi); put(xi, zi, 0); col.push(0.70, 0.70, 0.70); continue; }                     // sewn in: it starts inside the pillow, or light shows through the seam (user)
        const k = r / rows, X = x + (ex - x) * k, Z = z + (ez - z) * k, wave = 0.0075 * sm(k) * (Math.sin(al * 21 + seed * 2) + 0.6 * Math.sin(al * 37 + seed)) - 0.010 * k * k * (rest > 0.5 ? 1 : 0.4); pos.push(X, wave + sg * 0.0016 * (r === rows ? 0 : 1), Z); put(X, Z, k); const q = 0.98 * (plush ? nap(X, Z, sg) : 1); col.push(q, q, q); } });
    for (let i = 0; i < (plush ? n - 1 : n); i++) { const p = base + i * ring, q = base + ((i + 1) % n) * ring; for (let r = 0; r < rows; r++) { idx.push(p + r, p + r + 1, q + r, q + r, p + r + 1, q + r + 1); const m = rows + 1; idx.push(p + m + r, q + m + r, p + m + r + 1, q + m + r, q + m + r + 1, p + m + r + 1); } }
    twin = plush ? [base, base + (n - 1) * ring, ring] : null;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (twin) { const n = g.attributes.normal, q = new THREE.Vector3(), r = new THREE.Vector3(), [A, B, m] = twin; for (let k = 0; k < m; k++) { q.fromBufferAttribute(n, A + k).add(r.fromBufferAttribute(n, B + k)).normalize(); n.setXYZ(A + k, q.x, q.y, q.z); n.setXYZ(B + k, q.x, q.y, q.z); } }     // no crease where it closes
  return g;
}

// ---------------------------------------------------------------- cut-pile carpet (3098, 3104, 3072)
/**
 * Carpet laid on y = base with the pile up to y = top. `outline` = [x, z] corners, counter-clockwise from above
 * (+x right, +z down), axis-aligned; the pile lies this way and that (vertex shades) and the cut edge is fuzzy. `under(x, z)`: how much light gets there beside something that lies on it.
 */
export function carpetGeo(outline, { base, top, tile = 0.42, wave = 0.0010, shade = 0.16, seed = 1, cell = 0.025, under = null }) {
  const xsO = outline.map((p) => p[0]), zsO = outline.map((p) => p[1]), inset = 0.009, pos = [], uv = [], col = [], idx = [];
  const inside = (x, z) => { let c = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const [xa, za] = outline[i], [xb, zb] = outline[j]; if ((za > z) !== (zb > z) && x < ((xb - xa) * (z - za)) / (zb - za) + xa) c = !c; } return c; };
  const lay = (x, z) => 1 + shade * (0.62 * (vnoise(x * 7.5 + seed, z * 8.5) - 0.5) + 0.5 * (vnoise(x * 19, z * 21 + seed) - 0.5) + 0.36 * (vnoise(x * 46 + seed, z * 43) - 0.5)) * 2;
  const put = (x, y, z, k = 1) => { const c = lay(x, z) * k * (under ? under(x, z) : 1); pos.push(x, y, z); uv.push(x / tile, z / tile); col.push(c, c, c); return pos.length / 3 - 1; };
  // field: a grid that has lines exactly on the inset outline
  const lines = (vals, lo) => { const e = [...new Set(vals)].sort((a, b) => a - b), out = []; for (let i = 0; i + 1 < e.length; i++) { const a = e[i], b = e[i + 1], n = Math.max(1, Math.round((b - a) / cell)); for (let k = 0; k < n; k++) out.push(lerp(a, b, k / n)); } out.push(e.at(-1)); return out; };
  const n = outline.length, inner = outline.map((p, i) => { const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n], d = [[p[0] - a[0], p[1] - a[1]], [b[0] - p[0], b[1] - p[1]]].map(([x, z]) => { const l = Math.hypot(x, z); return [z / l, -x / l]; }); return [p[0] - inset * (d[0][0] + d[1][0]), p[1] - inset * (d[0][1] + d[1][1])]; });   // normals point outward
  const X = lines(inner.map((p) => p[0])), Z = lines(inner.map((p) => p[1])), id = new Map();
  const pt = (i, j) => { const k = i * 4096 + j; if (!id.has(k)) id.set(k, put(X[i], top + wave * 2 * (vnoise(X[i] * 14, Z[j] * 14 + seed) - 0.5), Z[j])); return id.get(k); };
  const inIn = (x, z) => { const s = outline.slice(); outline.splice(0, n, ...inner); const r = inside(x, z); outline.splice(0, n, ...s); return r; };
  for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Z.length; j++) if (inIn((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2)) { const a = pt(i, j), b = pt(i, j + 1), c = pt(i + 1, j), d = pt(i + 1, j + 1); idx.push(a, b, c, b, d, c); }
  // cut edge: a straight line whose pile bends down over the pale backing (3101, 3103, 3104). It is divided where the field's grid lines meet it, so that the two share every
  // point: with single tufts at places of their own the edge drew black teeth and slivers of the floor below (user)
  for (let e = 0; e < n; e++) {
    const A = inner[e], B = inner[(e + 1) % n], Ao = outline[e], Bo = outline[(e + 1) % n], k = Math.abs(B[0] - A[0]) > Math.abs(B[1] - A[1]) ? 0 : 1, H = top - base;
    const T = [X, Z][k].map((v) => (v - A[k]) / (B[k] - A[k])).filter((t) => t > -1e-9 && t < 1 + 1e-9).sort((a, b) => a - b); let prev = null;
    for (const t of T) {
      const x = lerp(A[0], B[0], t), z = lerp(A[1], B[1], t), xo = lerp(Ao[0], Bo[0], t), zo = lerp(Ao[1], Bo[1], t), at = (f, y, c) => put(lerp(x, xo, f), y, lerp(z, zo, f), c);
      const row = [put(x, top + wave * 2 * (vnoise(x * 14, z * 14 + seed) - 0.5), z), at(0.62, top - H * 0.10, 1), at(1, top - H * 0.48, 1.03), at(0.94, base, 0.92)];
      if (prev) for (let j = 0; j < 3; j++) idx.push(prev[j], row[j], prev[j + 1], row[j], row[j + 1], prev[j + 1]);
      prev = row;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // light sinks into tufts from above and comes out at their sides: the cut edge is as light as the field, not a black line (2817, 3103)
  const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { const l = Math.hypot(N.getX(i), N.getY(i) + 1.6, N.getZ(i)); N.setXYZ(i, N.getX(i) / l, (N.getY(i) + 1.6) / l, N.getZ(i) / l); }
  return g;
}

/**
 * The chenille door mat (3122, 3069, 3070, 3108): fingers in even rows right up to the edge, no border. One skin: the field carries the finger pattern (textures.js chenille);
 * along the edge the same skin bulges round every finger of the outermost row, whose places come from the same list as the picture, and rolls down to the carpet. (A row of
 * single fingers in front of the field drew loose beads and dots: user.) x0…z1 = how far it reaches at most. A bit of the sewn hem peeps out at the corner by the cabinet.
 */
export function chenilleGeo([x0, x1], [z0, z1], { base, top, pitch: P, tile, cells, hem = true }) {
  const pos = [], uv = [], col = [], idx = [], C = Math.round(tile / P), ox = (x1 - 0.76 * P) % P - P / 2, oz = (z1 - 0.76 * P) % P - P / 2, put = (x, y, z, k, u = x, v = z) => { pos.push(x, y, z); uv.push((u - ox) / tile, -(v - oz) / tile); col.push(k, k, k); return pos.length / 3 - 1; };      // −z: the picture's rows count downward
  const lie = (x, z) => 1 + 0.16 * (vnoise(x * 9 + 5, z * 10) - 0.5) + 0.12 * (vnoise(x * 31, z * 27 + 5) - 0.5), up = (x, z) => top + 0.004 * (vnoise(x * 13, z * 13 + 5) - 0.5), H = top - base;      // how the pile lies
  // the fingers of the two outermost rows all round, and the rectangle two rows further in where the field ends
  // (the pattern is shifted by ox, oz so that a full row ends at x1 and at z1, and at the very end everything is stretched by a hair, 1 % at most, so that one ends at x0 and z0 too)
  const i0 = Math.round((x0 - ox) / P + 0.26), i1 = Math.round((x1 - ox) / P - 1.26), j0 = Math.round((z0 - oz) / P + 0.26), j1 = Math.round((z1 - oz) / P - 1.26), F = [], mod = (i) => ((i % C) + C) % C;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (i < i0 + 2 || i > i1 - 2 || j < j0 + 2 || j > j1 - 2) { const c = cells[mod(i) + C * mod(j)]; F.push([(i + c.x) * P + ox, (j + c.y) * P + oz]); }
  const X0 = (i0 + 2.2) * P + ox, X1 = (i1 - 1.2) * P + ox, Z0 = (j0 + 2.2) * P + oz, Z1 = (j1 - 1.2) * P + oz, GX = 16, GZ = 24, id = [];
  for (let i = 0; i <= GX; i++) for (let j = 0; j <= GZ; j++) { const x = lerp(X0, X1, i / GX), z = lerp(Z0, Z1, j / GZ); id.push(put(x, up(x, z) - (i % GX && j % GZ ? 0 : 0.0012), z, lie(x, z))); }
  for (let i = 0; i < GX; i++) for (let j = 0; j < GZ; j++) { const a = i * (GZ + 1) + j, b = a + 1, c = a + GZ + 1, d = c + 1; idx.push(id[a], id[b], id[c], id[b], id[d], id[c]); }
  // the edge: at every step of the way round, how far the outermost finger reaches there, and how near its middle one is
  const reach = (x, z, dx, dz) => { let o = Math.min(dx ? ((dx > 0 ? i1 + 0.5 : i0 + 0.5) * P + ox - x) / dx : 9, dz ? ((dz > 0 ? j1 + 0.5 : j0 + 0.5) * P + oz - z) / dz : 9) + 0.10 * P, full = 0; for (const [fx, fz] of F) { const a = (fx - x) * dx + (fz - z) * dz, b = Math.abs((fz - z) * dx - (fx - x) * dz) / (0.60 * P); if (b < 1 && a > 0) { const e = Math.sqrt(1 - b * b), q = a + 0.62 * P * e; if (q > o) { o = q; full = e; } } } return [Math.min(o, dx ? ((dx > 0 ? x1 : (i0 - 0.26) * P + ox) - x) / dx : 9, dz ? ((dz > 0 ? z1 : (j0 - 0.26) * P + oz) - z) / dz : 9), full]; };
  const way = [], side = (ax, az, bx, bz, dx, dz) => { const n = Math.round(Math.hypot(bx - ax, bz - az) / P * 4); for (let i = 0; i <= n; i++) way.push([lerp(ax, bx, i / n), lerp(az, bz, i / n), dx, dz]); }, corner = (x, z, t0) => { for (let i = 1; i < 14; i++) { const t = t0 + i / 14 * Math.PI / 2; way.push([x, z, Math.cos(t), Math.sin(t)]); } };
  side(X1, Z0, X1, Z1, 1, 0); corner(X1, Z1, 0); side(X1, Z1, X0, Z1, 0, 1); corner(X0, Z1, Math.PI / 2); side(X0, Z1, X0, Z0, -1, 0); corner(X0, Z0, Math.PI); side(X0, Z0, X1, Z0, 0, -1); corner(X1, Z0, Math.PI * 1.5);
  let first = null, prev = null; for (const [x, z, dx, dz] of way) {
    const [o, full] = reach(x, z, dx, dz), y = up(x + dx * o, z + dz * o), dip = (1 - full) * 0.0022, k = lie(x + dx * o, z + dz * o), v = 0.74 + 0.26 * full, at = (t, h, s, m = t) => put(x + dx * t, h, z + dz * t, k * s, x + dx * m, z + dz * m), mid = o - 0.50 * P;      // the skin keeps the finger's own colour as it turns down
    const row = [at(-P, up(x, z) - 0.0016, 1), at(0.6 * P, up(x, z), 1), at(o - 0.52 * P, y - dip * 0.5, lerp(1, v, 0.5)), at(o - 0.17 * P, y - dip - 0.0032, v, mid + 0.10 * P), at(o, y - dip * 0.5 - H * 0.46, v, mid + 0.22 * P), at(o - 0.16 * P, base, v * 0.74, mid + 0.30 * P)];
    if (prev) for (let j = 0; j + 1 < row.length; j++) idx.push(prev[j], row[j], prev[j + 1], row[j], row[j + 1], prev[j + 1]); else first = row; prev = row; }
  for (let j = 0; j + 1 < first.length; j++) idx.push(prev[j], first[j], prev[j + 1], first[j], first[j + 1], prev[j + 1]);
  { const xn = (i0 - 0.26) * P + ox, zn = (j0 - 0.26) * P + oz, sx = (x1 - x0) / (x1 - xn), sz = (z1 - z0) / (z1 - zn); for (let i = 0; i < pos.length; i += 3) { pos[i] = x1 + (pos[i] - x1) * sx; pos[i + 2] = z1 + (pos[i + 2] - z1) * sz; } }
  if (hem) { // white tape folded over the backing, 5 cm of it (3122, 3069)
    const a = x1 - 0.056, b = x1 - 0.002, c = z1 - 0.0105, d = z1 - 0.0005, y = top - 0.0015, spot = [0.5 * P + ox, 0.5 * P + oz], q = [[a, y - 0.004, c], [b, y, c], [b, y + 0.0006, d], [a, y - 0.004, d], [b + 0.0014, base + H * 0.5, c], [b + 0.0014, base + H * 0.5, d], [a, y - 0.0065, c - 0.0010], [b, y - 0.0030, c - 0.0010]].map(([x, h, z], i) => put(x, h, z, i < 4 ? 1.75 : 1.35, ...spot)); idx.push(q[0], q[3], q[1], q[1], q[3], q[2], q[1], q[2], q[4], q[2], q[5], q[4], q[6], q[0], q[7], q[7], q[0], q[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- twin-lens dome light (every fixture in the camper: 3076, 3079, 3073, 3093, 2338; unlit 6178)
/**
 * One white pillow: a low plinth, a clear checkered lens over each half, and between them a white strip, narrow in the
 * middle and flared at both edges, that follows the pillow's curve and carries the push button on its crest.
 * Long axis along x, hangs down from y = 0. Returns { base (with strip and button), lenses: [a, b], button }.
 */
export function twinDome(L = 0.27, W = 0.114) {
  const r = W / 2, hs = L / 2 - r, RIM = 0.0095, H = 0.0205, INSET = 0.0036, k = r - INSET, LIP = 0.0013;
  const inside = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - hs), z);                                    // distance from the pillow's spine
  const loaf = (x, z) => { const q = clamp(1 - inside(x, z) / k, 0, 1); return H * Math.pow(1 - Math.pow(1 - q, 2.3), 1 / 2.05); };
  const strip = (z) => 0.0068 + 0.0062 * Math.pow(Math.min(1, Math.abs(z) / k), 2.2);                       // half the white strip's width
  const build = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.reduce((o, _, i) => { if (i % 3 === 0) o.push(pos[i] / L + 0.5, pos[i + 2] / W + 0.5); return o; }, []), 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };

  // plinth and the white pillow, sunk 3 mm under the lenses so that nowhere the two run through each other (their edges showed black teeth: 3079, 3088): stadium rings from the ceiling in to the spine
  const outline = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + i / 24 * Math.PI; outline.push([hs, Math.cos(a), Math.sin(a)]); } for (const x of [0.5, 0.17, 0, -0.17, -0.5]) outline.push([hs * x, 0, 1]); for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 + i / 24 * Math.PI; outline.push([-hs, Math.cos(a), Math.sin(a)]); } for (const x of [-0.5, -0.17, 0, 0.17, 0.5]) outline.push([hs * x, 0, -1]);
  const rings = [[r, 0], [r, -RIM + 0.0022], [r - 0.0007, -RIM + 0.0008], [r - 0.0020, -RIM], [k - 0.0012, -RIM - 0.0001]]; for (let i = 1; i <= 14; i++) { const d = k * (1 - Math.cos(i / 14 * Math.PI / 2)); rings.push([k - d, null]); }
  const pos = [], idx = [], n = outline.length;
  rings.forEach(([d, y], j) => { for (const [cx, c, s] of outline) { const x = cx + c * d, z = s * d; pos.push(x, y ?? -RIM - loaf(x, z) + (Math.abs(x) > hs * 0.18 ? 0.0030 : 0.0004), z); } if (j) for (let i = 0; i < n; i++) { const a = (j - 1) * n + i, b = (j - 1) * n + (i + 1) % n, c = j * n + i, e = j * n + (i + 1) % n; idx.push(a, b, c, b, e, c); } });
  const base = build(pos, idx);

  // a lens: rounded where the strip meets the rim, a small rolled edge all round, sides down to the plinth
  const lens = (sg) => {
    const zs = [], NZ = 30, off = [0, 0.0003, 0.0008, LIP], NX = 26, P = [], I = [];
    for (let i = 0; i <= NZ; i++) zs.push(-Math.cos(i / NZ * Math.PI) * (k - LIP)); const Z = [...off.slice(0, 3).map((o) => -k + o), ...zs, ...off.slice(0, 3).reverse().map((o) => k - o)], R = 0.0075;
    const xi = (z) => { const c = Math.max(0, Math.abs(z) - (k - R)); return strip(z) + R - Math.sqrt(Math.max(0, R * R - c * c)); }, xo = (z) => hs + Math.sqrt(Math.max(0, k * k - z * z));
    const rows = Z.length, cols = NX + 1 + 6;
    for (const z of Z) {
      const a = xi(z), b = Math.max(xo(z), a + 0.004), xs = [...off.slice(0, 3).map((o) => a + o)]; for (let i = 0; i <= NX; i++) xs.push(lerp(a + LIP, b - LIP, 0.5 - 0.5 * Math.cos(i / NX * Math.PI) * 0.55 + 0.45 * (i / NX - 0.5))); xs.push(...off.slice(0, 3).reverse().map((o) => b - o));
      for (const x of xs) { const e = clamp(Math.min(k - inside(x, z), x - a) / LIP, 0, 1), y = -RIM - loaf(x, z) - LIP * Math.sqrt(1 - (1 - e) * (1 - e)); P.push(sg * x, y, z); }
    }
    const at = (i, j) => i * cols + j, tri = (a, b, c) => (sg > 0 ? I.push(a, b, c) : I.push(a, c, b));
    for (let i = 0; i + 1 < rows; i++) for (let j = 0; j + 1 < cols; j++) { tri(at(i, j), at(i, j + 1), at(i + 1, j)); tri(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)); }
    const edge = []; for (let i = 0; i < rows; i++) edge.push(at(i, 0)); for (let j = 1; j < cols; j++) edge.push(at(rows - 1, j)); for (let i = rows - 2; i >= 0; i--) edge.push(at(i, cols - 1)); for (let j = cols - 2; j > 0; j--) edge.push(at(0, j));
    const q0 = P.length / 3; for (const e of edge) { const [x, y, z] = [P[e * 3], P[e * 3 + 1], P[e * 3 + 2]]; P.push(x, y, z, x, Math.min(-RIM + 0.0002, y + 0.0032), z); }
    edge.forEach((_, i) => { const a = q0 + 2 * i, b = q0 + 2 * ((i + 1) % edge.length); tri(a, b, a + 1); tri(b, b + 1, a + 1); });
    return build(P, I);
  };
  // push button: a collar on the crest and a dished cap
  const top = -RIM - H, button = new THREE.LatheGeometry([[0.0079, 0.0012], [0.0079, -0.0006], [0.0072, -0.0013], [0.0062, -0.0013], [0.0060, -0.0008], [0.0058, -0.0034], [0.0052, -0.0042], [0.0040, -0.0040], [0, -0.0033]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 32);
  button.translate(0, top, 0); return { base, lenses: [lens(-1), lens(1)], button };
}

/** Clear checkered lens over two LED pads: what it looks like off (colour), lit (glow), and its relief. Mapped over the whole fixture, 0.27 × 0.114 m (3079, 3073). */
let _lens = null;
export function lensTextures() {
  if (_lens) return _lens;
  const W = 1024, H = 432, px = W / 0.27, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }, [cc, c] = mk(), [ce, e] = mk(), [cb, b] = mk();
  c.fillStyle = '#d9dddd'; c.fillRect(0, 0, W, H); e.fillStyle = '#2e3234'; e.fillRect(0, 0, W, H); b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  const pad = (g, cx, fn) => { g.save(); g.translate(cx, H / 2); fn(g); g.restore(); }, rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }, mm = px / 1000;
  for (const cx of [W * 0.245, W * 0.755]) {
    const dir = cx < W / 2 ? 1 : -1;
    pad(c, cx, (g) => { g.filter = 'blur(9px)'; g.fillStyle = 'rgba(172,177,177,0.38)'; rr(g, -21 * mm, -25 * mm, 42 * mm, 50 * mm, 12 * mm); g.fillStyle = 'rgba(232,232,220,0.45)'; rr(g, -14 * mm, -19 * mm, 28 * mm, 38 * mm, 3 * mm); g.fillStyle = 'rgba(176,176,158,0.40)'; for (let i = 0; i < 4; i++) rr(g, -10 * mm, (-16.5 + i * 9.4) * mm, 20 * mm, 5 * mm, 1 * mm); g.fillStyle = 'rgba(164,170,171,0.40)'; rr(g, dir > 0 ? 15 * mm : -27 * mm, -4 * mm, 12 * mm, 8 * mm, 1 * mm); g.filter = 'none'; });
    pad(e, cx, (g) => {
      const gr = g.createRadialGradient(0, 0, 8 * mm, 0, 0, 58 * mm); gr.addColorStop(0, 'rgba(150,154,155,1)'); gr.addColorStop(0.35, 'rgba(106,111,113,0.95)'); gr.addColorStop(0.65, 'rgba(71,76,78,0.8)'); gr.addColorStop(1, 'rgba(46,50,52,0)'); g.fillStyle = gr; g.fillRect(-W * 0.245, -H / 2, W * 0.49, H);
      g.filter = 'blur(4px)'; g.fillStyle = 'rgba(60,66,70,0.5)'; rr(g, -20 * mm, -25 * mm, 40 * mm, 50 * mm, 13 * mm); g.fillStyle = '#e2e7e8'; rr(g, -16 * mm, -21 * mm, 32 * mm, 42 * mm, 5 * mm); g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) rr(g, -14 * mm, (-19 + i * 9.8) * mm, 28 * mm, 8 * mm, 3 * mm);
      g.fillStyle = 'rgba(200,206,208,0.8)'; rr(g, dir > 0 ? 17 * mm : -28 * mm, -4 * mm, 11 * mm, 8 * mm, 1 * mm); g.filter = 'none'; });
  }
  const s = 2.6 * mm; for (let j = 0; j * s < H; j++) for (let i = 0; i * s < W; i++) { const k = (i + j) % 2; c.fillStyle = k ? 'rgba(255,255,255,0.10)' : 'rgba(70,80,84,0.10)'; c.fillRect(i * s, j * s, s, s); e.fillStyle = k ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.20)'; e.fillRect(i * s, j * s, s, s); b.fillStyle = k ? '#a8a8a8' : '#5a5a5a'; b.fillRect(i * s, j * s, s, s); }
  // the relief ends 3 mm before the edge of the lens: a clear, plain border (3079)
  for (const [g, col] of [[c, '#dfe3e3'], [e, '#42474a'], [b, '#808080']]) for (const sg of [-1, 1]) { const r = (0.114 / 2 - 0.0036) * px, hs = (0.27 / 2 - 0.114 / 2) * px; g.save(); g.translate(W / 2, H / 2); g.scale(sg, 1); g.strokeStyle = col; g.lineWidth = 6 * mm; g.beginPath(); g.moveTo(7 * mm, -r * 0.6); g.lineTo(7 * mm, r * 0.6); g.quadraticCurveTo(9 * mm, r * 0.9, 13 * mm, r); g.lineTo(hs, r); g.arc(hs, 0, r, Math.PI / 2, -Math.PI / 2, true); g.lineTo(13 * mm, -r); g.quadraticCurveTo(9 * mm, -r * 0.9, 7 * mm, -r * 0.6); g.stroke(); g.restore(); }
  const t = (cv, srgb) => { const q = new THREE.CanvasTexture(cv); if (srgb) q.colorSpace = THREE.SRGBColorSpace; q.flipY = false; q.anisotropy = 8; return q; };
  _lens = { map: t(cc, true), glow: t(ce, true), bump: t(cb, false) }; return _lens;
}
