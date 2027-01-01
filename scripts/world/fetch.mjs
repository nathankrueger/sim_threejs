// Downloads what the road's world is made from: the road itself (OpenStreetMap, ODbL), heights (USGS 3DEP) and aerial photos with their infrared band (USGS NAIP), both public domain.
//   node scripts/world/fetch.mjs            into ~/.local/share/sim_threejs/world_raw (WORLD_RAW); what is there already stays
import fs from 'node:fs';
import path from 'node:path';
import { RAW, ROUTE, SETS, every, file, readTiff, roads } from './geo.mjs';

fs.mkdirSync(RAW, { recursive: true });
const map = path.join(RAW, 'roads.json');
if (!fs.existsSync(map)) {
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'User-Agent': 'route-script/1.0' }, body: new URLSearchParams({ data: `[out:json][timeout:60];way(${ROUTE.box.join()})["highway"]["highway"!~"path|footway|cycleway|steps"];out tags geom;` }) });
  if (!r.ok) throw new Error(`road: ${r.status}`); fs.writeFileSync(map, await r.text());
}
const all = roads(JSON.parse(fs.readFileSync(map))), jobs = SETS(all.flatMap((r) => every(r.line, 50))).flatMap((s) => s.at.map((q) => [s, q])).filter(([s, q]) => !fs.existsSync(file(s, q)));
for (const r of all) console.log(`${r.name}: ${(every(r.line, 10).length / 100).toFixed(1)} km`); console.log(`${jobs.length} squares to fetch`);
const get = async ([s, q]) => {
  const n = s.size / s.cell, dem = s.kind === 'dem', edge = dem ? s.cell / 2 : 0;      // heights are wanted at the corners of the grid, one row more than cells; a pixel's middle lies half a cell inside
  const box = dem ? [q[0] - edge, q[1] - edge, q[0] + s.size + edge, q[1] + s.size + edge] : [q[0], q[1], q[0] + s.size, q[1] + s.size], px = dem ? n + 1 : n;
  const base = dem ? 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer' : 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer', sr = 26900 + ROUTE.zone;
  const url = `${base}/exportImage?${new URLSearchParams({ bbox: box.join(), bboxSR: sr, imageSR: sr, size: `${px},${px}`, format: 'tiff', pixelType: dem ? 'F32' : 'U8', interpolation: 'RSP_BilinearInterpolation', ...(dem ? {} : { bandIds: '0,1,2,3' }), f: 'image' })}`;
  for (let k = 0; k < 5; k++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(120000) }), b = Buffer.from(await r.arrayBuffer()), t = readTiff(b); if (t.width !== px) throw new Error('wrong size');
      fs.writeFileSync(file(s, q) + '.part', b); fs.renameSync(file(s, q) + '.part', file(s, q)); return true;
    } catch (e) { if (k === 4) console.log(`FAILED ${s.kind} ${s.name} ${q}: ${e.message}`); else await new Promise((f) => setTimeout(f, 1500 * (k + 1))); }
  }
  return false;
};
let done = 0, ok = 0; const next = async () => { for (let j; (j = jobs.shift());) { if (await get(j)) ok++; if (++done % 10 === 0) console.log(`${done} done`); } };
await Promise.all(Array.from({ length: 6 }, next)); console.log(`${ok} of ${done} fetched`); if (ok < done) process.exit(1);
