// 8K backdrop for the photo dome: HDR → 8-bit, sRGB curve over 0…RANGE (the sun disc clips; lighting still uses the 4K HDR).
//   node scripts/tex/dome.mjs in.hdr out.webp
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const RANGE = 6, [src, out] = process.argv.slice(2), b = fs.readFileSync(src);
let p = 0; const line = () => { let e = p; while (b[e] !== 10) e++; const s = b.toString('latin1', p, e); p = e + 1; return s; };
while (line() !== ''); const [, H, W] = line().match(/-Y (\d+) \+X (\d+)/).map(Number);
const lut = new Uint8Array(65536); for (let i = 0; i < 65536; i++) { const v = i / 65535; lut[i] = Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); }
const px = Buffer.alloc(W * H * 3), row = new Uint8Array(W * 4);
for (let y = 0; y < H; y++) {
  p += 4; for (let ch = 0; ch < 4; ch++) for (let x = 0; x < W;) { let n = b[p++]; if (n > 128) { const v = b[p++]; for (n -= 128; n--;) row[4 * x++ + ch] = v; } else while (n--) row[4 * x++ + ch] = b[p++]; }
  for (let x = 0; x < W; x++) { const e = row[4 * x + 3], s = e ? 2 ** (e - 136) * 65535 / RANGE : 0; for (let c = 0; c < 3; c++) px[3 * (y * W + x) + c] = lut[Math.min(65535, (row[4 * x + c] + 0.5) * s) | 0]; }
}
const tmp = out + '.ppm'; fs.writeFileSync(tmp, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), px]));
execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.MAX_IMAGE_PIXELS=None;Image.open(sys.argv[1]).save(sys.argv[2],quality=84,method=3)', tmp, out]); fs.unlinkSync(tmp);
console.log(out, W, H, (fs.statSync(out).size / 1e6).toFixed(1), 'MB');
