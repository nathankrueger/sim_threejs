// The day's sky over the road (Poly Haven "kloofendal_48d_partly_cloudy_puresky", CC0): public/world/sky.webp (an 8-bit picture over 0…6, as the forest's), sky.hi (the exact pixels brighter than that, from
// the 2K photo) and sky.json. Under the horizon it holds the colours of woods and gravel, for what paint and chrome mirror from below.
//   node scripts/world/sky.mjs FOLDER_WITH_sky_4k.hdr_AND_sky_2k.hdr
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { RANGE } from '../../src/core/packed.js';

const IN = process.argv[2], OUT = new URL('../../public/world/', import.meta.url).pathname; fs.mkdirSync(OUT, { recursive: true });
function readHDR(file) {
  const b = fs.readFileSync(file); let p = 0; const line = () => { const e = b.indexOf(10, p), s = b.toString('latin1', p, e); p = e + 1; return s; };
  while (line() !== ''); const [, H, W] = line().match(/-Y (\d+) \+X (\d+)/).map(Number), px = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) { p += 4; for (let c = 0; c < 4; c++) for (let x = 0; x < W;) { let n = b[p++], o = (y * W + x) * 4 + c; if (n > 128) { const v = b[p++]; x += n -= 128; for (; n--; o += 4) px[o] = v; } else { x += n; for (; n--; o += 4) px[o] = b[p++]; } } }
  return { W, H, px };
}
const lut = new Uint8Array(65536); for (let i = 0; i < 65536; i++) { const v = i / 65535; lut[i] = Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); }
const near = [0.155, 0.135, 0.105], wood = [0.052, 0.068, 0.036];                                 // gravel at one's feet, the trees round about
const below = (el, az) => { const t = Math.min(1, Math.max(0, -el / 0.55)); return near.map((v, c) => wood[c] + (v - wood[c]) * t * t); }, trees = (az) => 0.045 + 0.022 * Math.sin(az * 9) + 0.016 * Math.sin(az * 23 + 1) + 0.010 * Math.sin(az * 57 + 2);
const info = {};
for (const res of ['4k', '2k']) {
  const { W, H, px } = readHDR(path.join(IN, `sky_${res}.hdr`)), rgb = Buffer.alloc(W * H * 3), runs = [], P = [[], [], [], []], up = [0, 0, 0], low = [0, 0, 0], rim = [0, 0, 0]; let best = -1, at = 0, wu = 0, wr = 0;
  for (let y = 0; y < H; y++) {
    const el = (0.5 - (y + 0.5) / H) * Math.PI, dA = Math.cos(el); let last = 0; const high = (x) => { const i = (y * W + x) * 4; return el > trees((x / W - 0.5) * 2 * Math.PI) && px[i + 3] > 130 && Math.max(px[i], px[i + 1], px[i + 2]) * 2 ** (px[i + 3] - 136) > RANGE; };
    for (let x = 0; x < W;) { if (high(x)) { const s = x; while (x < W && high(x)) { for (let c = 0; c < 4; c++) P[c].push(px[(y * W + x) * 4 + c]); x++; } runs.push(s - last, x - s); last = x; } else x++; } runs.push(0xffff);
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, az = ((x + 0.5) / W - 0.5) * 2 * Math.PI, s = 2 ** (px[i + 3] - 136), sky = [px[i] * s, px[i + 1] * s, px[i + 2] * s], k = el > trees(az), v = res === '4k' && el > -0.004 ? sky : k ? sky : below(el, az); for (let c = 0; c < 3; c++) rgb[(y * W + x) * 3 + c] = lut[Math.min(65535, Math.max(0, Math.round(v[c] * 65535 / RANGE)))];
      if (el > 0) { const l = 0.2126 * sky[0] + 0.7152 * sky[1] + 0.0722 * sky[2]; if (l > best) { best = l; at = y * W + x; } if (l < 12) { for (let c = 0; c < 3; c++) up[c] += sky[c] * dA * Math.sin(el); wu += dA * Math.sin(el); } if (el > 0.02 && el < 0.14) { for (let c = 0; c < 3; c++) rim[c] += sky[c] * dA; wr += dA; } }
    }
  }
  const u = (at % W + 0.5) / W, el = (0.5 - (Math.floor(at / W) + 0.5) / H) * Math.PI, az = (u - 0.5) * 2 * Math.PI, sun = { dir: [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)], elevationDeg: el * 180 / Math.PI, peak: best };
  if (res === '4k') { info.sun = sun; info.up = up.map((v) => +(v / wu).toFixed(4)); info.rim = rim.map((v) => +(v / wr).toFixed(4)); } else { Object.assign(info, { width: W, height: H, bright: P[0].length, runs: runs.length }); fs.writeFileSync(path.join(OUT, 'sky.hi'), Buffer.concat([Buffer.from(Uint16Array.from(runs).buffer), ...P.map((q) => Buffer.from(q))])); }
  const t = path.join(OUT, 'sky.ppm'), f = path.join(OUT, res === '4k' ? 'sky.webp' : 'sky_light.webp'); fs.writeFileSync(t, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), rgb])); execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],quality=94,method=5)', t, f]); fs.unlinkSync(t); console.log(path.basename(f), (fs.statSync(f).size / 1e6).toFixed(2), 'MB');
}
fs.writeFileSync(path.join(OUT, 'sky.json'), JSON.stringify(info)); console.log(JSON.stringify(info), (fs.statSync(path.join(OUT, 'sky.hi')).size / 1e6).toFixed(2), 'MB hi');
