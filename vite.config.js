// HTTPS (self-signed, .cert/) when VITE_HTTPS=1 — needed on LAN addresses because
// browsers only enable AudioWorklet (the diesel engine synth) in secure contexts.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { defineConfig } from 'vite';

const useHttps = process.env.VITE_HTTPS === '1' && fs.existsSync('.cert/key.pem');
const https = useHttps ? { key: fs.readFileSync('.cert/key.pem'), cert: fs.readFileSync('.cert/cert.pem') } : undefined;

// Build stamp shown in the HUD so you can tell which copy you're running.
const stamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// Files the page never loads stay out of the build (scripts/pack.mjs and the bake need them), and what gets smaller is stored compressed
// next to the original: scripts/serve.py sends the .gz to every browser that takes it.
const RAW = ['env/forest_slope_2k.hdr', 'env/forest_slope_4k.hdr', 'gi/gi.bin', ...['forest_ground_04', 'forrest_ground_03'].flatMap((t) => ['AO', 'Rough'].flatMap((m) => [`tex/${t}_${m}_1k.webp`, `tex/${t}_${m}_2k.jpg`]))];
const packed = () => {
  let out; return { name: 'packed', apply: 'build', configResolved(c) { out = path.resolve(c.root, c.build.outDir); }, closeBundle() {
    for (const f of RAW) fs.rmSync(path.join(out, f), { force: true });
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    for (const f of walk(out)) if (/\.(js|css|html|json|svg|bin|hi)$/.test(f)) { const b = fs.readFileSync(f), z = zlib.gzipSync(b, { level: 9 }); if (z.length < b.length * 0.95) fs.writeFileSync(f + '.gz', z); }
  } };
};

export default defineConfig(({ command }) => ({
  plugins: [packed()],
  define: { __BUILD_STAMP__: JSON.stringify(command === 'build' ? `build ${stamp}` : 'live dev') },
  // every three.js module the app uses, so the dev server prepares them once at the start instead of discovering one mid-load
  // (with several servers running, for tests and screenshots, that made page loads fail with 504)
  optimizeDeps: { include: ['three', 'three/addons/controls/OrbitControls.js', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/loaders/HDRLoader.js', 'three/addons/math/OBB.js', 'three/addons/modifiers/TessellateModifier.js', 'three/addons/objects/Reflector.js', 'three/addons/postprocessing/EffectComposer.js', 'three/addons/postprocessing/GTAOPass.js', 'three/addons/postprocessing/OutlinePass.js', 'three/addons/postprocessing/OutputPass.js', 'three/addons/postprocessing/Pass.js', 'three/addons/postprocessing/RenderPass.js', 'three/addons/postprocessing/ShaderPass.js', 'three/addons/postprocessing/UnrealBloomPass.js', 'three/addons/utils/BufferGeometryUtils.js'] },
  build: { rollupOptions: { input: { main: 'index.html', about: 'about/index.html' } } },      // the simulator and the about page (/about/)
  server: { https },
  preview: { https },
}));
