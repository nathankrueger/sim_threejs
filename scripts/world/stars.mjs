// The stars one sees with the naked eye, for the nights on Skyland Road: from the Bright Star Catalogue, 5th edition (Hoffleit and Warren, 1991; free of rights), as Harvard's observatory hands it out:
//   curl -o bsc5.dat.gz http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz        (into ~/.local/share/sim_threejs/stars_raw/)
//   node scripts/world/stars.mjs                                                → public/world/stars.bin
// Six bytes a star, the brightest first: right ascension (65536 = 24 h), declination (±32767 = ±90°), brightness (magnitude + 2) × 25, colour B−V × 50.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib';

const RAW = process.argv[2] || path.join(os.homedir(), '.local/share/sim_threejs/stars_raw/bsc5.dat.gz'), OUT = new URL('../../public/world/stars.bin', import.meta.url), FAINT = 6.5;
const stars = zlib.gunzipSync(fs.readFileSync(RAW)).toString('latin1').split('\n').map((l) => {
  const n = (a, b) => { const t = l.slice(a - 1, b).trim(); return t ? Number(t) : NaN; }, ra = n(76, 77) + n(78, 79) / 60 + n(80, 83) / 3600, dec = (l[83] === '-' ? -1 : 1) * (n(85, 86) + n(87, 88) / 60 + n(89, 90) / 3600), v = n(103, 107), bv = n(110, 114);
  return { ra, dec, v, bv: Number.isFinite(bv) ? bv : 0.5 };
}).filter((s) => Number.isFinite(s.ra + s.dec + s.v) && s.v <= FAINT).sort((a, b) => a.v - b.v);
const b = Buffer.alloc(stars.length * 6); stars.forEach((s, i) => { b.writeUInt16LE(Math.round(s.ra / 24 * 65536) % 65536, i * 6); b.writeInt16LE(Math.round(s.dec / 90 * 32767), i * 6 + 2); b.writeUInt8(Math.round((s.v + 2) * 25), i * 6 + 4); b.writeInt8(Math.max(-128, Math.min(127, Math.round(s.bv * 50))), i * 6 + 5); });
fs.writeFileSync(OUT, b); console.log(`${stars.length} stars down to magnitude ${FAINT}, ${(b.length / 1024).toFixed(0)} KB; the brightest: ${stars.slice(0, 4).map((s) => `${s.ra.toFixed(2)} h ${s.dec.toFixed(1)}° ${s.v}`).join(', ')}`);
