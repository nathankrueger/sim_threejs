// Quick look at a bake: mean / max irradiance per volume and basis.  node scripts/gi/stats.mjs [x,y,z ...]
import fs from 'node:fs';
import { DataUtils } from 'three';
const meta = JSON.parse(fs.readFileSync('public/gi/gi.json')), b = fs.readFileSync('public/gi/gi.bin'), u = new Uint16Array(b.buffer, b.byteOffset, b.length / 2);
let o = 0;
for (const v of meta.volumes) {
  const n = v.dims[0] * v.dims[1] * v.dims[2];
  console.log(`\n${v.name} ${v.dims.join('x')} cell ${v.cell}`);
  v.bases.forEach((id, k) => {
    let s = 0, m = 0; for (let i = 0; i < n; i++) { const e = (DataUtils.fromHalfFloat(u[o + i * 12]) + DataUtils.fromHalfFloat(u[o + i * 12 + 4]) + DataUtils.fromHalfFloat(u[o + i * 12 + 8])) / 3; s += e; if (e > m) m = e; }
    const at = process.argv.slice(2).map((p) => { const q = p.split(',').map(Number).map((c, i) => Math.round((c - v.min[i]) / v.cell)); if (q.some((c, i) => c < 0 || c >= v.dims[i])) return '-'; const i = o + 12 * (q[0] + v.dims[0] * (q[1] + v.dims[1] * q[2])); return [0, 4, 8].map((c) => DataUtils.fromHalfFloat(u[i + c]).toFixed(3)).join('/'); });
    console.log(`  ${id.padEnd(28)} mean ${(s / n).toFixed(4)}  max ${m.toFixed(3)}  ${at.join('  ')}`); o += n * 12;
  });
}
