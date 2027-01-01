// Makes the road's world out of the fetched maps (fetch.mjs): public/world, which the page loads when somebody drives off.
//   node scripts/world/build.mjs
//
// 1. The roads: OpenStreetMap's lines are rounded, moved onto the bench that the heights show (within a few metres), and gets a smooth course uphill and its slant in the bends. A point every 2 m.
// 2. Lay-bys: the flattest places beside it, levelled. The camper can be taken off there.
// 3. The land in squares of four sizes, each four times finer than the one before: 128 m between two points for the mountains on the horizon, 32, 8, and 2 m beside the road. The road's bed is cut into the finest.
// 4. Where trees stand: the aerial photo's infrared band tells living green from rock; dark green is spruce and fir, light green aspen.
// 5. The photos themselves, as the colour of the land: 1 m a pixel beside the road, 4 m up to a kilometre, 8 and 32 m beyond.
// Axes: x to the east, z to the south, y up, metres; the origin is a corner of the map near the start (`origin` in world.json, UTM).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { RAW, ROUTE, SETS, every, file, readTiff, roads, utm } from './geo.mjs';

const OUT = new URL('../../public/world/', import.meta.url).pathname; fs.mkdirSync(OUT, { recursive: true }); for (const f of fs.readdirSync(OUT)) if (/^(t_|far|mid|world|road)/.test(f)) fs.unlinkSync(path.join(OUT, f));
const t0 = Date.now(), say = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s`, ...a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const osm = roads(JSON.parse(fs.readFileSync(path.join(RAW, 'roads.json')))), sets = SETS(osm.flatMap((r) => every(r.line, 50)));

// ---------------------------------------------------------------- the maps as functions of (east, north)
const layer = (kind, name) => { const s = sets.find((q) => q.kind === kind && q.name === name), have = new Map(); for (const q of s.at) if (fs.existsSync(file(s, q))) have.set(q.join(), { q, img: null }); return { ...s, have, get(e, n) { const o = this.have.get(`${Math.floor(e / s.size) * s.size},${Math.floor(n / s.size) * s.size}`); if (!o) return null; o.img ||= readTiff(fs.readFileSync(file(s, o.q))); return o; } }; };
const dem = ['near', 'mid', 'far'].map((n) => layer('dem', n)), photo = Object.fromEntries(['near', 'mid', 'far'].map((n) => [n, layer('photo', n)]));
const sample = (L, e, n) => { const o = L.get(e, n); if (!o) return NaN; const { width: W, data } = o.img, x = (e - o.q[0]) / L.cell, y = (o.q[1] + L.size - n) / L.cell, i = Math.min(W - 2, Math.floor(x)), j = Math.min(W - 2, Math.floor(y)), u = x - i, v = y - j, a = data[j * W + i], b = data[j * W + i + 1], c = data[(j + 1) * W + i], d = data[(j + 1) * W + i + 1]; return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v; };
/** height of the land; `from`: 0 begins with the finest map */
const land = (e, n, from = 0) => { for (let k = from; k < 3; k++) { const h = sample(dem[k], e, n); if (h > 0 && h < 9000) return h; } for (let k = from - 1; k >= 0; k--) { const h = sample(dem[k], e, n); if (h > 0) return h; } return 0; };
const pixel = (L, e, n) => { const o = L.get(e, n); if (!o) return null; const { width: W, bands: B, data } = o.img, i = clamp(Math.floor((e - o.q[0]) / L.cell), 0, W - 1), j = clamp(Math.floor((o.q[1] + L.size - n) / L.cell), 0, W - 1), p = (j * W + i) * B; return [data[p], data[p + 1], data[p + 2], data[p + 3]]; };
const green = (p) => (p ? (p[3] - p[0]) / (p[3] + p[0] + 1) : 0);

// ---------------------------------------------------------------- 1. the road
const gauss = (v, sigma) => { const r = Math.ceil(sigma * 3), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-0.5 * ((i - r) / sigma) ** 2)); return v.map((_, i) => { let s = 0, w = 0; for (let j = -r; j <= r; j++) { const q = i + j; if (q < 0 || q >= v.length) continue; s += v[q] * k[j + r]; w += k[j + r]; } return s / w; }); };
const round = (L, sigma) => { const x = gauss(L.map((p) => p[0]), sigma), y = gauss(L.map((p) => p[1]), sigma); return x.map((v, i) => [v, y[i]]); };
const sides = (L) => L.map((_, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });      // to the right of the way south
const course = (road) => {
  let line = every(round(every(road.line, 1), 5), 2); const half = road.half;
  for (const reach of [12, 5]) { // slide it across until it lies where the ground is level across and nothing grows
    const N = sides(line), offs = Array.from({ length: reach * 4 + 1 }, (_, i) => (i - reach * 2) / 2), edge = [-0.8, -0.55, -0.3, -0.1, 0.1, 0.3, 0.55, 0.8].map((k) => k * half);
    const cost = line.map(([e, n], i) => { const at = (o) => [e + N[i][0] * o, n + N[i][1] * o], h = new Map(), H = (o) => { const k = Math.round(o * 4) / 4; if (!h.has(k)) h.set(k, land(...at(k))); return h.get(k); }; return offs.map((o) => { let m = 0; const q = edge.map((d) => H(o + d)), mean = q.reduce((a, b) => a + b) / 8; for (const v of q) m += (v - mean) ** 2; let g = 0; for (const d of [-0.6 * half, 0, 0.6 * half]) g += Math.max(0, green(pixel(photo.near, ...at(o + d))) - 0.05); return Math.min(m, 6) + g * 2.6 + o * o * 0.004; }); });
    let best = cost[0].slice(); const back = []; for (let i = 1; i < line.length; i++) { const b = new Int16Array(offs.length), now = offs.map((_, j) => { let m = 1e9; for (let d = -1; d <= 1; d++) { const k = j + d; if (k < 0 || k >= offs.length) continue; const c = best[k] + Math.abs(d) * 1.1; if (c < m) { m = c; b[j] = k; } } return m + cost[i][j]; }); back.push(b); best = now; }
    let j = best.indexOf(Math.min(...best)); const pick = [j]; for (let i = back.length - 1; i >= 0; i--) pick.unshift(j = back[i][j]); const move = gauss(pick.map((k) => offs[k]), 6);
    say(`${road.name}: moved by ${(move.reduce((s, v) => s + Math.abs(v), 0) / move.length).toFixed(1)} m on average, ${Math.max(...move.map(Math.abs)).toFixed(1)} at most`); line = every(round(line.map(([e, n], i) => [e + N[i][0] * move[i], n + N[i][1] * move[i]]), 3), 2);
  }
  line = line.slice(road.joins === undefined ? 14 : 0, -14);      // rounding bends the cut ends
  const N = sides(line), count = line.length, d = [-0.85, -0.55, -0.27, 0, 0.27, 0.55, 0.85].map((k) => k * half), dd = d.reduce((s, v) => s + v * v, 0);
  const across = line.map(([e, n], i) => { const h = d.map((o) => land(e + N[i][0] * o, n + N[i][1] * o)); return [h.reduce((a, b) => a + b) / 7, d.reduce((s, o, k) => s + o * h[k], 0) / dd]; });
  const turn = line.map((_, i) => { const a = line[Math.max(0, i - 4)], b = line[i], c = line[Math.min(count - 1, i + 4)], A = Math.atan2(b[1] - a[1], b[0] - a[0]), B = Math.atan2(c[1] - b[1], c[0] - b[0]); let q = B - A; if (q > Math.PI) q -= 2 * Math.PI; if (q < -Math.PI) q += 2 * Math.PI; return -q / 8; });      // per metre, to the right
  const rise = gauss(across.map((q) => q[0]), 7), bank = gauss(across.map((q, i) => clamp(0.6 * q[1] - 0.4 * clamp(turn[i] * 2.2, -0.07, 0.07), -0.075, 0.075)), 8), curve = gauss(turn, 4);
  const g = rise.map((h, i) => (i ? (h - rise[i - 1]) / 2 : 0)); say(`${road.name}: ${(count * 2 / 1000).toFixed(1)} km, ${Math.min(...rise).toFixed(0)} to ${Math.max(...rise).toFixed(0)} m, steepest ${(Math.max(...g.map(Math.abs)) * 100).toFixed(1)} %, tightest bend ${(1 / Math.max(...curve.map(Math.abs))).toFixed(0)} m`);
  return { ...road, line, N, count, rise, bank, curve };
};
const R = osm.map(course), every2 = R.flatMap((r) => r.line.filter((_, i) => i % 8 === 0));
// where a side road leaves another one it begins on that one's surface and goes over into its own course
for (const r of R) if (r.joins !== undefined) {
  const m = R[r.joins], p = r.line[0]; let b = 1e18, k = 0; m.line.forEach((q, i) => { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < b) { b = d; k = i; } }); r.at = k;
  for (let i = 0; i < 40; i++) { let c = 1e18, j = 0; for (let q = Math.max(0, k - 60); q < Math.min(m.count, k + 60); q++) { const d = (m.line[q][0] - r.line[i][0]) ** 2 + (m.line[q][1] - r.line[i][1]) ** 2; if (d < c) { c = d; j = q; } } const o = (r.line[i][0] - m.line[j][0]) * m.N[j][0] + (r.line[i][1] - m.line[j][1]) * m.N[j][1], w = 1 - smooth(m.half + 3, m.half + 34, Math.sqrt(c)); r.rise[i] += (m.rise[j] + clamp(o, -m.half - 3, m.half + 3) * m.bank[j] - 0.02 - r.rise[i]) * w; r.bank[i] *= 1 - w; }
  say(`${r.name} leaves ${m.name} at its km ${(k * 2 / 1000).toFixed(2)}`);
}

// ---------------------------------------------------------------- 2. lay-bys
const ORIGIN = [Math.floor(R[0].line[0][0] / 8192) * 8192, Math.ceil(R[0].line[0][1] / 8192) * 8192], X = (e) => e - ORIGIN[0], Z = (n) => ORIGIN[1] - n;
const sites = [];
for (const q of ROUTE.sites) {
  const { line, N, rise, curve, count, half } = R[q.road], reach = q.half ?? 24, depth = q.to ?? half + 16; let best = null;
  const look = (i, s) => { const a = line[i], b = line[Math.min(count - 1, i + 8)], c = line[Math.max(0, i - 8)], l = Math.hypot(b[0] - c[0], b[1] - c[1]), t = [(b[0] - c[0]) / l, (b[1] - c[1]) / l], g = (rise[Math.min(count - 1, i + 11)] - rise[Math.max(0, i - 11)]) / 44; let m = 0, k = 0, wood = 0, w = 0;
    for (let u = -reach + 2; u <= reach - 2; u += 4) for (let v = half + 3; v <= depth; v += 3) { m += (land(a[0] + t[0] * u + N[i][0] * s * v, a[1] + t[1] * u + N[i][1] * s * v) - rise[i]) ** 2; k++; }
    for (let v = depth + 4; v < depth + 30; v += 4) for (let u = -20; u <= 20; u += 4) { wood += green(pixel(photo.near, a[0] + t[0] * u + N[i][0] * s * v, a[1] + t[1] * u + N[i][1] * s * v)) > 0.25 ? 1 : 0; w++; } return { i, s, t, g, rms: Math.sqrt(m / k), wood: wood / w }; };
  if (q.point !== undefined) best = look(q.point, q.side);      // a chosen place: the road's point (2 m apart from its beginning) and which side
  else for (let i = Math.round(q.km[0] * 500); i < Math.min(count - 30, q.km[1] * 500); i += 3) for (const s of [1, -1]) { if ([-14, -7, 0, 7, 14].some((k) => Math.abs(curve[i + k]) > 0.006) || R.some((r) => r !== R[q.road] && r.line.some((p) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1]) < 90))) continue; const f = look(i, s); f.c = f.rms + Math.abs(f.g) * 45 - q.wood * f.wood; if (!best || f.c < best.c) best = f; }
  if (!best) { say(`no lay-by for ${q.name}`); continue; } const { i, s } = best;
  sites.push({ name: q.name, road: q.road, i, side: s, t: best.t, n: [N[i][0] * s, N[i][1] * s], e: line[i][0], north: line[i][1], y: rise[i] - 0.08, slope: best.g, reach, from: half - 0.6, to: depth }); say(`lay-by "${q.name}": ${R[q.road].name} km ${(i * 2 / 1000).toFixed(1)}, uneven by ${best.rms.toFixed(2)} m, road's slope there ${(best.g * 100).toFixed(1)} %, wood behind it ${(best.wood * 100).toFixed(0)} %`);
}
/** how much a place belongs to a lay-by (1 inside) and its height there */
const padAt = (e, n) => { let w = 0, h = 0; for (const q of sites) { const dx = e - q.e, dy = n - q.north, u = dx * q.t[0] + dy * q.t[1], v = dx * q.n[0] + dy * q.n[1]; if (Math.abs(u) > 50 || v < -2 || v > 40) continue; const k = (1 - smooth(q.reach - 4, q.reach + 8, Math.abs(u) + Math.max(0, v - 8) * 0.35)) * (1 - smooth(q.to - 2, q.to + 6, v)) * smooth(q.from - 2, q.from + 2, v); if (k > w) { w = k; h = q.y - v * 0.004 + clamp(u, -q.reach, q.reach) * clamp(q.slope, -0.004, 0.004); } } return [w, h]; };

// ---------------------------------------------------------------- 3. the land
const GRID = 20, cells = new Map(); R.forEach((r, w) => r.line.forEach(([e, n], i) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = `${Math.floor(e / GRID) + a},${Math.floor(n / GRID) + b}`; (cells.get(k) || cells.set(k, []).get(k)).push([w, i]); } }));
/** the road whose edge is nearest: { out: metres beyond its edge (negative on it), y: height of its surface there, r, i } or null when none is within about 20 m */
const roadAt = (e, n) => { const L = cells.get(`${Math.floor(e / GRID)},${Math.floor(n / GRID)}`); if (!L) return null; let best = null; for (const [w, i] of L) { const d = Math.hypot(R[w].line[i][0] - e, R[w].line[i][1] - n) - R[w].half; if (!best || d < best.out) best = { out: d, w, i }; } const r = R[best.w], i = best.i, o = (e - r.line[i][0]) * r.N[i][0] + (n - r.line[i][1]) * r.N[i][1]; best.y = r.rise[i] + clamp(o, -r.half - 2, r.half + 2) * r.bank[i]; return best; };
const cut = (e, n) => { let h = land(e, n); const [w, y] = padAt(e, n); h += (y - h) * w; const r = roadAt(e, n); if (r) { const d = r.out, drop = 0.30 - 0.22 * smooth(0.45, 2.6, d), k = 1 - smooth(2.0, 10.0, d); h += (r.y - drop - h) * k; } return h; };
const near2 = (x, z, size, reach) => { let m = 1e9; for (const q of every2) { const px = X(q[0]), pz = Z(q[1]), d = Math.hypot(Math.max(x - px, 0, px - x - size), Math.max(z - pz, 0, pz - z - size)); if (d < m) m = d; } return m < reach; };
const span = (size, pad) => { const xs = every2.map((p) => X(p[0])), zs = every2.map((p) => Z(p[1])), f = Math.floor, out = []; for (let z = f((Math.min(...zs) - pad) / size); z <= f((Math.max(...zs) + pad) / size); z++) for (let x = f((Math.min(...xs) - pad) / size); x <= f((Math.max(...xs) + pad) / size); x++) out.push([x * size, z * size]); return out; };
const Q = 64, W = Q + 3;
/** (Q+3)² heights in centimetres over the square's lowest point: each one written as what it differs from what its neighbours let expect, low bytes first, then high bytes, which packs well */
const heights = (x, z, cell, f) => {
  const v = new Float64Array(W * W); let lo = 1e9; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const h = f(ORIGIN[0] + x + (i - 1) * cell, ORIGIN[1] - z - (j - 1) * cell); v[j * W + i] = h; if (h < lo) lo = h; }
  const unit = cell > 8 ? 0.1 : 0.01, q = Int32Array.from(v, (h) => Math.round((h - lo) / unit)), out = Buffer.alloc(W * W * 2), g = (i, j) => (i < 0 || j < 0 ? 0 : q[j * W + i]);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const d = (g(i, j) - g(i - 1, j) - g(i, j - 1) + g(i - 1, j - 1)) & 0xffff, z2 = ((d & 0x8000 ? ~(d << 1) : d << 1) & 0xffff) >>> 0, p = j * W + i; out[p] = z2 & 255; out[p + W * W] = z2 >> 8; } return { base: +lo.toFixed(2), unit, out };
};
const pack = (list) => { const head = [], body = []; let at = 0; for (const t of list) { head.push([...t.key, t.base, t.unit, at]); body.push(t.out); at += t.out.length; } return { head, body: Buffer.concat(body) }; };
const L3 = span(8192, 11000), L2 = span(2048, 3600).filter(([x, z]) => near2(x, z, 2048, 3000)), L1 = span(512, 1200).filter(([x, z]) => near2(x, z, 512, 620)), L0 = span(128, 200).filter(([x, z]) => near2(x, z, 128, 95));
const far = pack([...L3.map(([x, z]) => ({ key: [3, x, z], ...heights(x, z, 128, (e, n) => land(e, n, 2)) })), ...L2.map(([x, z]) => ({ key: [2, x, z], ...heights(x, z, 32, (e, n) => land(e, n, 1)) }))]); fs.writeFileSync(path.join(OUT, 'far.bin'), far.body); say(`far land: ${L3.length} + ${L2.length} squares`);

// ---------------------------------------------------------------- 4. trees, and 5. pictures
const woods = (x, z) => { // 128 × 128 places of 4 m: how much of each is under a crown, spruce in the low four bits, aspen in the high ones
  const out = Buffer.alloc(128 * 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
    const e = ORIGIN[0] + x + i * 4, n = ORIGIN[1] - z - j * 4; let dark = 0, light = 0, all = 0; const take = (p) => { if (!p) return; all++; const g = green(p), b = (p[0] + p[1] + p[2]) / 3; if (g > 0.10 && b < 82) dark++; else if (g > 0.30 && b < 122 && p[1] >= p[0]) light++; };
    for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) take(pixel(photo.near, e + a + 0.5, n - b - 0.5)); if (!all) { take(pixel(photo.mid, e + 2, n - 2)); dark *= 0.8; light *= 0.6; }
    const r = roadAt(e + 2, n - 2), w = padAt(e + 2, n - 2)[0], h = land(e + 2, n - 2, 1); const k = (r && r.out < 3.6) || w > 0.02 ? 0 : 1 - smooth(...ROUTE.treeline, h); if (all) out[j * 128 + i] = Math.round(15 * k * dark / all) | (Math.round(15 * k * light / all) << 4);
  } return out;
};
/** the same places: how much living green the ground shows between the crowns (low four bits: infrared against red), and how light it is (high four): dry grass, brush, bare earth */
const greens = (x, z) => { const out = Buffer.alloc(128 * 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { let g = 0, l = 0, n = 0; for (const [a, b] of [[0.5, 0.5], [2.5, 1.5], [1.5, 3.5], [3.5, 2.5]]) { const e = ORIGIN[0] + x + i * 4 + a, m = ORIGIN[1] - z - j * 4 - b, p = pixel(photo.near, e, m) || pixel(photo.mid, e, m); if (!p) continue; const b2 = (p[0] + p[1] + p[2]) / 3; if (b2 < 62) continue; g += green(p); l += b2; n++; } out[j * 128 + i] = n ? clamp(Math.round((g / n + 0.02) * 34), 0, 15) | (clamp(Math.round((l / n - 60) / 10), 0, 15) << 4) : 0x35; } return out; };
const rgb = (L, x, z, size, px) => { const out = Buffer.alloc(px * px * 3), c = size / px; for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) { const p = pixel(L, ORIGIN[0] + x + (i + 0.5) * c, ORIGIN[1] - z - (j + 0.5) * c) || pixel(photo.mid, ORIGIN[0] + x + (i + 0.5) * c, ORIGIN[1] - z - (j + 0.5) * c); if (p) { const o = (j * px + i) * 3; out[o] = p[0]; out[o + 1] = p[1]; out[o + 2] = p[2]; } } return out; };
const jobs = [], image = (name, w, h, px, quality) => { const f = path.join(OUT, name); fs.writeFileSync(f + '.ppm', Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), px])); jobs.push([f, quality]); };
const tiles = []; let trees = 0; for (const [x, z] of L1) {
  const own = heights(x, z, 8, (e, n) => { const r = roadAt(e, n), h = land(e, n, 0); return r && r.out < 10 ? cut(e, n) - 0.6 : h; }), kids = L0.filter(([a, b]) => a >= x && a < x + 512 && b >= z && b < z + 512), list = [{ key: [1, x, z], ...own }];
  for (const [a, b] of kids) { const h = heights(a, b, 2, cut), pad = Buffer.alloc((Q + 1) ** 2); for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) pad[j * (Q + 1) + i] = Math.round(255 * padAt(ORIGIN[0] + a + i * 2, ORIGIN[1] - b - j * 2)[0]); list.push({ key: [0, a, b], base: h.base, unit: h.unit, out: Buffer.concat([h.out, pad]) }); }
  const w = woods(x, z); for (const v of w) trees += (v & 15) + (v >> 4); const p = pack(list), close = near2(x, z, 512, ROUTE.photo - 20); fs.writeFileSync(path.join(OUT, `t_${x}_${z}.bin`), Buffer.concat([p.body, w, greens(x, z)])); tiles.push({ x, z, close, woods: p.body.length, parts: p.head }); image(`t_${x}_${z}.webp`, close ? 512 : 128, close ? 512 : 128, rgb(close ? photo.near : photo.mid, x, z, 512, close ? 512 : 128), close ? 82 : 84);
}
say(`land by the road: ${L1.length} squares with ${L0.length} fine ones; about ${Math.round(trees / 15 * 0.55 / 1000)},000 trees`);
const sheet = (L, name, list, size, m, fall) => { const x0 = Math.min(...list.map((q) => q[0])), z0 = Math.min(...list.map((q) => q[1])), w = Math.max(...list.map((q) => q[0])) + size - x0, h = Math.max(...list.map((q) => q[1])) + size - z0, pw = w / m, ph = h / m, out = Buffer.alloc(pw * ph * 3); for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) { const e = ORIGIN[0] + x0 + (i + 0.5) * m, n = ORIGIN[1] - z0 - (j + 0.5) * m; let s = [0, 0, 0], k = 0; const step = L.cell, r = Math.max(1, Math.round(m / step)); for (let b = 0; b < r; b++) for (let a = 0; a < r; a++) { const p = pixel(L, e - m / 2 + (a + 0.5) * step, n - m / 2 + (b + 0.5) * step) || pixel(fall, e, n); if (p) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; k++; } } const o = (j * pw + i) * 3; for (let c = 0; c < 3; c++) out[o + c] = k ? s[c] / k : 90; } image(name, pw, ph, out, 84); return { x: x0, z: z0, w, h }; };
const mid = sheet(photo.mid, 'mid.webp', L2, 2048, 8, photo.far), farSheet = sheet(photo.far, 'far.webp', L3, 8192, 32, photo.far);
for (const [w, r] of R.entries()) { const f = new Float32Array(r.count * 5); r.line.forEach(([e, n], i) => f.set([X(e), Z(n), r.rise[i], r.bank[i], r.curve[i]], i * 5)); fs.writeFileSync(path.join(OUT, `road${w}.bin`), Buffer.from(f.buffer)); }
fs.writeFileSync(path.join(OUT, 'world.json'), JSON.stringify({ name: ROUTE.name, zone: ROUTE.zone, origin: ORIGIN, step: 2, roads: R.map((r) => ({ name: r.name, half: r.half, lane: r.lane, surface: r.surface, mph: r.mph, count: r.count, joins: r.joins, at: r.at })), far: far.head, mid, farSheet, tiles, sites: sites.map((q) => ({ name: q.name, road: q.road, at: q.i, side: q.side, x: X(q.e), z: Z(q.north), y: q.y, t: [q.t[0], -q.t[1]], n: [q.n[0], -q.n[1]], slope: q.slope, reach: q.reach, from: q.from, to: q.to })), credit: 'Heights and aerial photos: U.S. Geological Survey (3DEP, NAIP). Roads: © OpenStreetMap contributors, ODbL.' }));
say('pictures'); execFileSync('python3', ['-c', 'import sys,os\nfrom PIL import Image\nfrom concurrent.futures import ProcessPoolExecutor as P\ndef f(a):\n  n,q=a.rsplit(":",1)\n  Image.open(n+".ppm").save(n,quality=int(q),method=5); os.unlink(n+".ppm")\nwith P(8) as p: list(p.map(f,sys.stdin.read().split("\\n")))', ], { input: jobs.map((j) => j.join(':')).join('\n'), stdio: ['pipe', 'inherit', 'inherit'] });
const files = fs.readdirSync(OUT).map((f) => [f, fs.statSync(path.join(OUT, f)).size]), sum = (r) => (files.filter(([f]) => r.test(f)).reduce((s, [, b]) => s + b, 0) / 1e6).toFixed(1); say(`written: heights ${sum(/bin$/)} MB before packing, photos ${sum(/^t_.*webp/)} MB, mid ${sum(/^mid/)}, far ${sum(/^far.webp/)}`);
