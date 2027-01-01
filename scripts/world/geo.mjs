// The road's map: latitude and longitude to metres (UTM, GRS80), the road from OpenStreetMap as one line, and how its pictures and heights are cut into tiles. Used by fetch.mjs and build.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const ROUTE = JSON.parse(fs.readFileSync(new URL('./route.json', import.meta.url)));
export const RAW = process.env.WORLD_RAW || path.join(os.homedir(), '.local/share/sim_threejs/world_raw', ROUTE.slug);
const A = 6378137, F = 1 / 298.257222101, E2 = F * (2 - F), K0 = 0.9996, RAD = Math.PI / 180;

/** [lat, lon] in degrees → [east, north] in metres, UTM north of the equator */
export function utm(lat, lon, zone = ROUTE.zone) {
  const p = lat * RAD, l = (lon - (zone * 6 - 183)) * RAD, ep = E2 / (1 - E2), s = Math.sin(p), c = Math.cos(p), t = Math.tan(p) ** 2, n = A / Math.sqrt(1 - E2 * s * s), C = ep * c * c, a = l * c;
  const m = A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * p - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * Math.sin(2 * p) + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * Math.sin(4 * p) - (35 * E2 ** 3 / 3072) * Math.sin(6 * p));
  return [K0 * n * (a + (1 - t + C) * a ** 3 / 6 + (5 - 18 * t + t * t + 72 * C - 58 * ep) * a ** 5 / 120) + 500000,
    K0 * (m + n * Math.tan(p) * (a * a / 2 + (5 - t + 9 * C + 4 * C * C) * a ** 4 / 24 + (61 - 58 * t + t * t + 600 * C - 330 * ep) * a ** 6 / 720))];
}

/** one of the roads as a line, its pieces end to end from `from` to `to`: [[east, north], …] */
export function centreline(osm, road) {
  const ways = osm.elements.filter((e) => e.type === 'way' && Object.entries(road.ways).every(([k, v]) => e.tags?.[k] === v)).map((e) => e.geometry.map((g) => [g.lat, g.lon])), key = (p) => p.map((v) => v.toFixed(7)).join();
  const ends = (k) => ways.filter((w) => key(w[0]) === k || key(w.at(-1)) === k).length, far = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
  let cur = ways.flatMap((w) => [w[0], w.at(-1)]).filter((p) => ends(key(p)) === 1).sort((a, b) => far(a, road.from) - far(b, road.from))[0]; const line = [cur], used = new Set();
  for (;;) { const w = ways.find((q) => !used.has(q) && (key(q[0]) === key(cur) || key(q.at(-1)) === key(cur))); if (!w) break; used.add(w); const g = key(w[0]) === key(cur) ? w : [...w].reverse(); line.push(...g.slice(1)); cur = g.at(-1); }
  const P = line.map(([a, b]) => utm(a, b)), near = ([la, lo]) => { const q = utm(la, lo); let k = 0, best = 1e18; P.forEach((p, i) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < best) { best = d; k = i; } }); return k; };
  const i = near(road.from), j = near(road.to), cut = P.slice(Math.min(i, j), Math.max(i, j) + 1); return i > j ? cut.reverse() : cut;
}
/** all of them */
export const roads = (osm) => ROUTE.roads.map((r) => ({ ...r, line: centreline(osm, r) }));

/** points every `step` metres along a line of [x, y] */
export function every(line, step) {
  const out = [[...line[0]]]; let left = step;
  for (let i = 1; i < line.length; i++) { let [x, y] = line[i - 1]; const [X, Y] = line[i]; let d = Math.hypot(X - x, Y - y); while (d >= left) { const t = left / d; x += (X - x) * t; y += (Y - y) * t; out.push([x, y]); d -= left; left = step; } left -= d; }
  return out;
}

/** Squares of `size` metres, on whole multiples of it, that come within `reach` metres of the points (reach 0: the whole box round them, widened by `pad`) */
export function squares(line, size, reach, pad = 0) {
  const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]), f = Math.floor, r = reach || pad, out = [];
  for (let y = f((Math.min(...ys) - r) / size); y <= f((Math.max(...ys) + r) / size); y++) for (let x = f((Math.min(...xs) - r) / size); x <= f((Math.max(...xs) + r) / size); x++) {
    if (reach && !line.some(([X, Y]) => Math.hypot(Math.max(x * size - X, 0, X - (x + 1) * size), Math.max(y * size - Y, 0, Y - (y + 1) * size)) < reach)) continue; out.push([x * size, y * size]);
  }
  return out;
}
/** what is fetched: kind, metres per point, metres per square. line: points of all roads together, some 50 m apart */
export const SETS = (line) => [
  { kind: 'dem', name: 'near', cell: 2, size: 1024, at: squares(line, 1024, ROUTE.near) },
  { kind: 'dem', name: 'mid', cell: 8, size: 8192, at: squares(line, 8192, 0, ROUTE.mid) },
  { kind: 'dem', name: 'far', cell: 32, size: 32768, at: squares(line, 32768, 0, ROUTE.far) },
  { kind: 'photo', name: 'near', cell: 1, size: 1024, at: squares(line, 1024, ROUTE.photo) },
  { kind: 'photo', name: 'mid', cell: 4, size: 4096, at: squares(line, 4096, 0, ROUTE.mid) },
  { kind: 'photo', name: 'far', cell: 16, size: 16384, at: squares(line, 16384, 0, ROUTE.far) },
];
export const file = (s, [x, y]) => path.join(RAW, `${s.kind}_${s.name}_${x}_${y}.tif`);

/** A TIFF as the USGS server writes it (one image, no compression) → { width, height, bands, data } */
export function readTiff(buf) {
  const d = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), le = d.getUint16(0) === 0x4949, u16 = (o) => d.getUint16(o, le), u32 = (o) => d.getUint32(o, le); let at = u32(4); const T = {};
  for (let i = 0, n = u16(at); i < n; i++) { const o = at + 2 + i * 12, type = u16(o + 2), count = u32(o + 4), size = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 12: 8 }[type] || 1, p = count * size <= 4 ? o + 8 : u32(o + 8); T[u16(o)] = Array.from({ length: Math.min(count, 100000) }, (_, k) => (type === 3 ? u16(p + k * 2) : type === 4 ? u32(p + k * 4) : d.getUint8(p + k))); }
  const width = T[256][0], height = T[257][0], bits = T[258][0], bands = T[277]?.[0] ?? 1; if ((T[259]?.[0] ?? 1) !== 1) throw new Error('compressed TIFF');
  const tiled = !!T[324], tw = tiled ? T[322][0] : width, th = tiled ? T[323][0] : T[278]?.[0] ?? height, offs = T[324] || T[273], out = bits === 32 ? new Float32Array(width * height * bands) : new Uint8Array(width * height * bands), across = Math.ceil(width / tw);
  offs.forEach((o, i) => { const x0 = (i % across) * tw, y0 = Math.floor(i / across) * th; for (let y = 0; y < th && y0 + y < height; y++) for (let x = 0; x < tw && x0 + x < width; x++) for (let b = 0; b < bands; b++) { const p = o + ((y * tw + x) * bands + b) * bits / 8; out[((y0 + y) * width + x0 + x) * bands + b] = bits === 32 ? d.getFloat32(p, le) : d.getUint8(p); } });
  return { width, height, bands, data: out };
}
