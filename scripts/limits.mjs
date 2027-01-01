// Will the shaders run on every phone? WebGL 2 only promises 224 values (vec4) per fragment shader, 256 per vertex shader, 16 pictures and 15 varyings.
// A chip that offers no more refuses a bigger shader, and everything drawn with it is missing (a friend's Android, 2026-12-23: only the photo was left).
//   node scripts/limits.mjs [phone|pc]     lists the programs closest to the limits; exit code 1 when one is over
import { chrome, fromSources } from './lib.mjs';
const phone = (process.argv[2] ?? 'phone') === 'phone', server = await fromSources();
const browser = await chrome();
const page = await browser.newPage({ viewport: { width: 390, height: 700 } }); page.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 200)));
await page.goto(server.url + `?nohud&debug&q=${phone ? 'mobile' : 'high'}`); page.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 600)); }); await page.waitForFunction(() => window.__ready, null, { timeout: 280000 }); await page.waitForTimeout(1500);
// out on the road as well, by day and by night: land, trees, plants, dust, stars and the lamps' beams (src/drive/world)
if (await page.evaluate(() => fetch('/world/world.json').then((r) => r.ok, () => false))) { await page.evaluate(async () => { const a = window.__app, w = (ms) => new Promise((r) => setTimeout(r, ms)); await a.drive.setOff(); await w(4000); a.drive.chase(); a.drive.autopilot(); await w(6000); a.setTimeOfDay(23 / 24); await w(3000); }); } else console.log('(no public/world: the road was not looked at)');
const rows = await page.evaluate(() => {
  const r = window.__app.renderer, gl = r.getContext(), size = { 0x1406: [1, 1], 0x8b50: [2, 1], 0x8b51: [3, 1], 0x8b52: [4, 1], 0x8b5a: [2, 2], 0x8b5b: [3, 3], 0x8b5c: [4, 4], 0x1404: [1, 1], 0x8b56: [1, 1], 0x8b53: [2, 1], 0x8b54: [3, 1], 0x8b55: [4, 1] };
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  return r.info.programs.map((p) => { const g = p.program, fs = strip(gl.getShaderSource(p.fragmentShader) || ''), vs = strip(gl.getShaderSource(p.vertexShader) || ''), n = gl.getProgramParameter(g, gl.ACTIVE_UNIFORMS); let frag = 0, vert = 0, texF = 0, texV = 0; const big = [];
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(g, i), root = u.name.split(/[.[]/)[0], z = size[u.type]; const used = (s) => (s.match(new RegExp('\\b' + root + '\\b', 'g')) || []).length > 1; if (!z) { if (used(fs)) texF += u.size; if (used(vs)) texV += u.size; continue; } const v = z[1] * u.size; if (used(fs)) frag += v; if (used(vs)) vert += v; if (v > 7) big.push(`${u.name}:${v}`); }
    const dbg = gl.getExtension('WEBGL_debug_shaders'), tv = strip(dbg?.getTranslatedShaderSource(p.vertexShader) || ''); let halves = 0, vary = 0;
    for (const m of tv.matchAll(/\bout\s+(?:(?:highp|mediump|lowp)\s+)?(float|vec2|vec3|vec4|mat3|mat4)\s+\w+(?:\s*\[\s*(\d+)\s*\])?\s*;/g)) { const k = +(m[2] || 1); if (m[1] === 'float' || m[1] === 'vec2') halves += k; else vary += k * (m[1].startsWith('mat') ? +m[1][3] : 1); } vary += Math.ceil(halves / 2);
    return { name: p.name + ' ' + (p.cacheKey || '').slice(0, 30), frag, vert, tex: Math.max(texF, texV) /* the limit holds for each of the two stages */, vary, old: /\bpointLights\s*\[/.test(fs.split('void main')[1] || '') ? 1 : 0, out: (tv.match(/\bout\b[^;]*;/g) || []).slice(0, 40).join(' '), big: big.sort((a, b) => b.split(':')[1] - a.split(':')[1]).slice(0, 7).join(' '), ok: gl.getProgramParameter(g, gl.LINK_STATUS) }; });
});
const over = rows.filter((q) => q.frag > 224 || q.vert > 256 || q.tex > 16 || q.vary > 15); rows.sort((a, b) => b.frag - a.frag);
console.log(`${rows.length} programs, ${over.length} over a limit · most: ${Math.max(...rows.map((q) => q.frag))} values in a fragment shader (224), ${Math.max(...rows.map((q) => q.vert))} in a vertex shader (256), ${Math.max(...rows.map((q) => q.tex))} pictures (16), ${Math.max(...rows.map((q) => q.vary))} varyings (15)`);
for (const q of rows.slice(0, 4)) console.log(q.frag, q.vert, q.tex, q.vary, q.name, '|', q.big); const T = [...rows].sort((a, b) => b.tex - a.tex)[0]; console.log('most pictures:', T.tex, T.name); for (const q of rows.filter((x) => x.old).slice(0, 6)) console.log('still reads three\'s lamp list:', q.name, q.frag); if (process.argv.includes('--varyings')) console.log(rows[0].out);
await browser.close(); await server.close(); process.exit(over.length ? 1 : 0);
