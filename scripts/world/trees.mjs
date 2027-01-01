// Pictures for the plants along the road, made once: the twigs near trees carry, and every kind of tree photographed from eight sides for those further off (colour with outline, and which way each spot
// faces), all with the shapes of src/drive/world/treeshape.js. Twigs: ez-tree (MIT). Writes public/world/twigs.webp, trees_c.webp, trees_n.webp, grass.webp, trees.json.
//   node scripts/world/trees.mjs EZ_TREE_FOLDER          the unpacked npm package @dgreenheck/ez-tree
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chrome, fromSources } from '../lib.mjs';


const EZ = process.argv[2], OUT = new URL('../../public/world/', import.meta.url).pathname; fs.mkdirSync(OUT, { recursive: true });
const uri = (f) => `data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(f).toString('base64')}`;
const server = await fromSources(), browser = await chrome(), page = await browser.newPage(); page.on('pageerror', (e) => console.log('page:', e.message)); page.on('console', (m) => m.type() === 'error' && console.log('page:', m.text()));
await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await page.goto(server.url + 'blank.html');
const made = await page.evaluate(async ({ twigs }) => (await import('/scripts/world/trees.page.js')).make(twigs), { twigs: [uri(`${EZ}/src/lib/assets/leaves/pine_color.png`), uri(`${EZ}/src/lib/assets/leaves/aspen_color.png`)] });
await browser.close(); await server.close();
for (const [name, quality] of [['twigs', 88], ['trees_c', 90], ['trees_n', 88], ['grass', 88]]) { const t = path.join(OUT, name + '.tmp.png'); fs.writeFileSync(t, Buffer.from(made[name].split(',')[1], 'base64')); execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],quality=int(sys.argv[3]),method=6,alpha_quality=90,exact=True)', t, path.join(OUT, name + '.webp'), String(quality)]); fs.unlinkSync(t); console.log(name, (fs.statSync(path.join(OUT, name + '.webp')).size / 1e6).toFixed(2), 'MB'); }
fs.writeFileSync(path.join(OUT, 'trees.json'), JSON.stringify(made.info)); console.log(JSON.stringify(made.info));
