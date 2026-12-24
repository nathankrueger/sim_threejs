// Smaller downloads, same numbers. Makes from the original files (which stay, for the bake and for repacking) what the page really loads:
//   public/env/forest_2k.webp, forest_{2k,4k}.hi, forest.json   the forest photo: an 8-bit picture over 0…6, plus the exact HDR pixels brighter than that
//   public/gi/gi_open.bin, gi_rest.bin                          the baked light, exact: daylight (needed to open), then every lamp and shade
//   public/mat/lite/*.webp                                      half-size wood, linen and so on, for phones
// Run after scripts/fetch_assets.sh and after a bake (both do it themselves):   node scripts/pack.mjs [env] [gi] [mat]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { RANGE, giOrder, giPredict } from '../src/core/packed.js';

process.chdir(new URL('..', import.meta.url).pathname);
const want = process.argv.slice(2), on = (k) => !want.length || want.includes(k), size = (f) => `${(fs.statSync(f).size / 1e6).toFixed(2)} MB (${(zlib.gzipSync(fs.readFileSync(f), { level: 9 }).length / 1e6).toFixed(2)} compressed)`;
const webp = (W, H, rgb, out, quality) => { const t = path.join(os.tmpdir(), `pack${process.pid}.ppm`); fs.writeFileSync(t, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), rgb])); execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],quality=int(sys.argv[3]),method=6)', t, out, String(quality)]); fs.unlinkSync(t); };

function readHDR(file) {
  const b = fs.readFileSync(file); let p = 0; const line = () => { const e = b.indexOf(10, p), s = b.toString('latin1', p, e); p = e + 1; return s; };
  while (line() !== ''); const [, H, W] = line().match(/-Y (\d+) \+X (\d+)/).map(Number), px = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) { p += 4; for (let c = 0; c < 4; c++) for (let x = 0; x < W;) { let n = b[p++], o = (y * W + x) * 4 + c; if (n > 128) { const v = b[p++]; x += n -= 128; for (; n--; o += 4) px[o] = v; } else { x += n; for (; n--; o += 4) px[o] = b[p++]; } } }
  return { W, H, px };
}

if (on('env')) {
  const lut = new Uint8Array(65536); for (let i = 0; i < 65536; i++) { const v = i / 65535; lut[i] = Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); }
  const info = {};
  for (const res of ['2k', '4k']) {
    const { W, H, px } = readHDR(`public/env/forest_slope_${res}.hdr`), rgb = Buffer.alloc(W * H * 3), runs = [], P = [[], [], [], []];
    let best = -1, at = 0;
    for (let y = 0; y < H; y++) {
      let last = 0;
      for (let x = 0; x < W;) {
        const bright = (i) => px[i + 3] > 130 && Math.max(px[i], px[i + 1], px[i + 2]) * 2 ** (px[i + 3] - 136) > RANGE, i0 = (y * W + x) * 4;
        if (bright(i0)) { const s = x; while (x < W && bright((y * W + x) * 4)) { for (let c = 0; c < 4; c++) P[c].push(px[(y * W + x) * 4 + c]); x++; } runs.push(s - last, x - s); last = x; } else x++;
      }
      runs.push(0xffff);                                              // end of the row
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, s = 2 ** (px[i + 3] - 136); for (let c = 0; c < 3; c++) rgb[(y * W + x) * 3 + c] = lut[Math.min(65535, Math.round(px[i + c] * s * 65535 / RANGE))];
        if (y < H / 2 && y % 3 === 0 && x % 3 === 0) { const l = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) * s; if (l > best) { best = l; at = y * W + x; } }
      }
    }
    // the sun: the brightest pixel of the upper half
    const u = (at % W + 0.5) / W, v = 1 - (Math.floor(at / W) + 0.5) / H, el = (v - 0.5) * Math.PI, az = (u - 0.5) * Math.PI * 2;
    info[res] = { width: W, height: H, bright: P[0].length, runs: runs.length, sun: { dir: [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)], peak: best, elevationDeg: el * 180 / Math.PI } };
    const out = `public/env/forest_${res}.hi`; fs.writeFileSync(out, Buffer.concat([Buffer.from(Uint16Array.from(runs).buffer), ...P.map((q) => Buffer.from(q))])); console.log(out, size(out));
    if (res === '2k') { webp(W, H, rgb, 'public/env/forest_2k.webp', 93); console.log('public/env/forest_2k.webp', size('public/env/forest_2k.webp')); }
  }
  info['2k'].sun = info['4k'].sun;                                    // both copies turn the forest the same way
  fs.writeFileSync('public/env/forest.json', JSON.stringify(info));
}

if (on('gi') && fs.existsSync('public/gi/gi.bin')) {
  const meta = JSON.parse(fs.readFileSync('public/gi/gi.json')), b = fs.readFileSync('public/gi/gi.bin'), h = new Uint16Array(b.buffer, b.byteOffset, b.length / 2), start = {}; let off = 0;
  meta.volumes.forEach((v, i) => v.bases.forEach((_, j) => { start[`${i},${j}`] = off; off += v.dims[0] * v.dims[1] * v.dims[2] * 12; }));
  for (const part of ['open', 'rest']) {
    const out = [];
    for (const [i, j] of giOrder(meta, part)) {
      const v = meta.volumes[i], np = v.dims[0] * v.dims[1] * v.dims[2], a = h.subarray(start[`${i},${j}`]), lo = Buffer.alloc(np * 12), hi = Buffer.alloc(np * 12), q = new Uint16Array(np * 12); let k = 0;
      for (let c = 0; c < 12; c++) for (let n = 0; n < np; n++) { const x = a[n * 12 + c]; q[c * np + n] = x & 0x8000 ? 0x8000 - (x & 0x7fff) : 0x8000 + x; }      // half floats in order of size
      giPredict(v.dims, q, (pos, guess) => { let d = ((q[pos] - guess) << 16) >> 16; d = (d << 1) ^ (d >> 31); lo[k] = d & 255; hi[k++] = (d >> 8) & 255; });
      out.push(lo, hi);
    }
    const f = `public/gi/gi_${part}.bin`; fs.writeFileSync(f, Buffer.concat(out)); console.log(f, size(f));
  }
}

if (on('mat')) {
  fs.mkdirSync('public/mat/lite', { recursive: true });
  execFileSync('python3', ['-c', `
import glob, os
from PIL import Image
t = 0
for f in sorted(glob.glob('public/mat/*.webp')):
    im = Image.open(f).convert('RGB'); o = 'public/mat/lite/' + os.path.basename(f); k = 4 if 'felt_c' in f else 2
    im.resize((im.width // k, im.height // k), Image.LANCZOS).save(o, quality=90 if '_c' in f else 92, method=6); t += os.path.getsize(o)
print('public/mat/lite', round(t / 1e6, 2), 'MB')`], { stdio: 'inherit' });
}
