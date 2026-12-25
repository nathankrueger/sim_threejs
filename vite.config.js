// HTTPS (self-signed, .cert/) when VITE_HTTPS=1 — needed on LAN addresses because
// browsers only enable AudioWorklet (the diesel engine synth) in secure contexts.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { defineConfig } from 'vite';

const useHttps = process.env.VITE_HTTPS === '1' && fs.existsSync('.cert/key.pem');
const https = useHttps ? { key: fs.readFileSync('.cert/key.pem'), cert: fs.readFileSync('.cert/cert.pem') } : undefined;

// Build stamp shown in the HUD so you can tell which copy you're running.
const stamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// Files the page never loads stay out of the build (scripts/pack.mjs and the bake need them), and what gets smaller is stored compressed
// next to the original: scripts/serve.py sends the .gz to every browser that takes it.
const RAW = ['env/forest_slope_2k.hdr', 'env/forest_slope_4k.hdr', 'gi/gi.bin', ...['forest_ground_04', 'forrest_ground_03'].flatMap((t) => ['AO', 'Rough'].flatMap((m) => [`tex/${t}_${m}_1k.webp`, `tex/${t}_${m}_2k.jpg`]))];
// Pictures, forest and baked light get a second name with a stamp made of their content, under /assets/, where the server lets browsers keep a file for good. Under their plain names they
// had to be asked for at every visit, and as every build gives them a new date, each new version made everybody load 50 MB again that had not changed (owner's MacBook: 4 to 10 s).
const NAMED = Object.fromEntries(['env', 'gi', 'mat', 'mat/lite', 'tex'].flatMap((d) => (fs.existsSync(`public/${d}`) ? fs.readdirSync(`public/${d}`, { withFileTypes: true }).filter((e) => !e.isDirectory()).map((e) => `${d}/${e.name}`) : [])).filter((f) => !RAW.includes(f))
  .map((f) => [f, crypto.createHash('sha1').update(fs.readFileSync(`public/${f}`)).digest('hex').slice(0, 8)]));
const named = (f) => f.replace(/(\.\w+)$/, `-${NAMED[f]}$1`);
const packed = () => {
  let out; return { name: 'packed', apply: 'build', configResolved(c) { out = path.resolve(c.root, c.build.outDir); }, closeBundle() {
    for (const f of RAW) fs.rmSync(path.join(out, f), { force: true });
    for (const f of Object.keys(NAMED)) { const to = path.join(out, 'assets', named(f)); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(`public/${f}`, to); }
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    for (const f of walk(out)) if (/\.(js|css|html|json|svg|bin|hi)$/.test(f)) { const b = fs.readFileSync(f), z = zlib.gzipSync(b, { level: 9 }); if (z.length < b.length * 0.95) fs.writeFileSync(f + '.gz', z); }
  } };
};

// The code of the parts is asked for as soon as the page is read, not when the program has started and got to them (src/main.js, PARTS); it runs in the same order as before
const partsEarly = () => ({ name: 'parts-early', apply: 'build', transformIndexHtml: { order: 'post', handler(html, { bundle, path: p }) {
  if (/about/.test(p) || !bundle) return html; const parts = ['truck', 'camper/exterior', 'camper/interior'].map((d) => Object.values(bundle).find((c) => c.type === 'chunk' && (c.facadeModuleId || '').endsWith(`/src/${d}/index.js`))); if (parts.some((c) => !c)) this.error('a part has no file of its own any more (vite.config.js, parts-early)');
  const all = new Set(); const add = (f) => { if (all.has(f)) return; all.add(f); for (const i of bundle[f]?.imports || []) add(i); }; for (const c of parts) add(c.fileName);
  const shelf = Object.keys(bundle).find((f) => /shelfworker-[\w-]+\.js$/.test(f)); if (!shelf || !html.includes('%SHELFWORKER%')) this.error('the shelf\'s worker has no file (vite.config.js, parts-early)'); html = html.replace('%SHELFWORKER%', '/' + shelf);
  return html.replace('</head>', [...all].filter((f) => !html.includes(f)).map((f) => `    <link rel="modulepreload" crossorigin href="/${f}">\n`).join('') + '  </head>');
} } });

// three.js asks for a program that is ready before it compiles one (src/core/preheat.js)
const readyPrograms = () => { let done = 0; return { name: 'ready-programs', apply: 'build', transform(code, id) {
  if (!/three\/build\/three\.module\.js/.test(id)) return null;
  const swap = (from, to) => { if (code.split(from).length !== 2) this.error(`three.js has changed: "${from.slice(0, 50)}" (vite.config.js, ready-programs)`); code = code.replace(from, () => to); };
  swap('const program = gl.createProgram();', 'let program;');
  swap('const glVertexShader = WebGLShader( gl, gl.VERTEX_SHADER, vertexGlsl );', `const attribute0 = parameters.index0AttributeName !== undefined ? parameters.index0AttributeName : parameters.hasPositionAttribute === true ? 'position' : '';
	const early = globalThis.__readyProgram ? globalThis.__readyProgram( gl, vertexGlsl, fragmentGlsl, attribute0 ) : undefined;
	program = early ? early.program : gl.createProgram();
	const glVertexShader = early ? early.vertexShader : WebGLShader( gl, gl.VERTEX_SHADER, vertexGlsl );`);
  swap('const glFragmentShader = WebGLShader( gl, gl.FRAGMENT_SHADER, fragmentGlsl );', 'const glFragmentShader = early ? early.fragmentShader : WebGLShader( gl, gl.FRAGMENT_SHADER, fragmentGlsl );\n\tif ( ! early ) {');
  swap('gl.linkProgram( program );', 'gl.linkProgram( program );\n\t}');
  // Two switches that only make more programs, not another picture: a surface drawn from the front only never shows its back, so the two-sided program is right
  // for it as well; and whether a surface is `opaque` only matters to the alpha channel of a picture whose alpha nobody reads.
  swap('doubleSided: material.side === DoubleSide,', 'doubleSided: true,');
  // the far side of a pane is a number (`ownSide` in core/lightzones.js) and needs no program of its own
  swap('flipSided: material.side === BackSide,', 'flipSided: material.side === BackSide && material.farSide !== true,');
  swap('opaque: material.transparent === false && material.blending === NormalBlending && material.alphaToCoverage === false,', 'opaque: false,');
  // The same lamps seen by another camera. Every nested drawing (a mirror) keeps a list of the lamps of its own with a number of its own, and a material that is seen in both had its program looked up
  // anew each time it went from one to the other, 263 times a picture in the kitchen, a fifth of the page's work. When the lamps are the same in number and kind the program is the same:
  // only the lists it reads from are exchanged.
  const wires = code.match(/uniforms\.ambientLightColor\.value = lights\.state\.ambient;[\s\S]*?uniforms\.pointShadowMatrix\.value = lights\.state\.pointShadowMatrix;/)?.[0]; if (!wires || (wires.match(/lights\.state\./g) || []).length !== 20) this.error('three.js has changed: the lists of lamps (vite.config.js, ready-programs)');
  swap('state.version = nextVersion ++;', 'state.version = nextVersion ++;\n\t\t\tstate.key = [ sunLength, directionalLength, pointLength, spotLength, rectAreaLength, hemiLength, numSunShadows, numDirectionalShadows, numPointShadows, numSpotShadows, numSpotMaps, numSpotShadowsWithMaps, numLightProbes ].join();');
  swap('materialProperties.lightsStateVersion = lightsStateVersion;', 'materialProperties.lightsStateVersion = lightsStateVersion;\n\t\t\tmaterialProperties.lightsKey = lights.state.key;');
  swap('if ( materialProperties.needsLights && ( materialProperties.lightsStateVersion !== lights.state.version ) ) {', `if ( materialProperties.needsLights && materialProperties.lightsStateVersion !== lights.state.version && materialProperties.lightsKey === lights.state.key && materialProperties.uniforms ) {
					relightMaterial( materialProperties.uniforms, lights );
					materialProperties.lightsStateVersion = lights.state.version;
				}
				if ( materialProperties.needsLights && ( materialProperties.lightsStateVersion !== lights.state.version ) ) {`);
  code += `\nfunction relightMaterial( uniforms, lights ) {\n${wires}\n}\n`;
  done++; return { code, map: null };
}, buildEnd() { if (!done) this.warn('three.js was not changed: programs will not be ready early'); } }; };

export default defineConfig(({ command }) => ({
  plugins: [packed(), readyPrograms(), partsEarly()],
  cacheDir: '.vite-cache',                                      // every working copy its own: copies that share node_modules spoiled each other's (504 Outdated Optimize Dep)
  define: { __BUILD_STAMP__: JSON.stringify(command === 'build' ? `build ${stamp}` : 'live dev'), __FILES__: JSON.stringify(command === 'build' ? Object.fromEntries(Object.keys(NAMED).map((f) => [f, named(f)])) : {}) },
  // every three.js module the app uses, so the dev server prepares them once at the start instead of discovering one mid-load
  // (with several servers running, for tests and screenshots, that made page loads fail with 504)
  optimizeDeps: { include: ['three', 'three/addons/controls/OrbitControls.js', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/loaders/HDRLoader.js', 'three/addons/math/OBB.js', 'three/addons/modifiers/TessellateModifier.js', 'three/addons/objects/Reflector.js', 'three/addons/postprocessing/EffectComposer.js', 'three/addons/postprocessing/GTAOPass.js', 'three/addons/postprocessing/OutlinePass.js', 'three/addons/postprocessing/OutputPass.js', 'three/addons/postprocessing/Pass.js', 'three/addons/postprocessing/RenderPass.js', 'three/addons/postprocessing/ShaderPass.js', 'three/addons/postprocessing/UnrealBloomPass.js', 'three/addons/utils/BufferGeometryUtils.js'] },
  build: { rollupOptions: { input: { main: 'index.html', about: 'about/index.html' } } },      // the simulator and the about page (/about/)
  server: { https },
  preview: { https },
}));
