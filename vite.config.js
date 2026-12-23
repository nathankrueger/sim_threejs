// HTTPS (self-signed, .cert/) when VITE_HTTPS=1 — needed on LAN addresses because
// browsers only enable AudioWorklet (the diesel engine synth) in secure contexts.
import fs from 'node:fs';
import { defineConfig } from 'vite';

const useHttps = process.env.VITE_HTTPS === '1' && fs.existsSync('.cert/key.pem');
const https = useHttps ? { key: fs.readFileSync('.cert/key.pem'), cert: fs.readFileSync('.cert/cert.pem') } : undefined;

// Build stamp shown in the HUD so you can tell which copy you're running.
const stamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default defineConfig(({ command }) => ({
  define: { __BUILD_STAMP__: JSON.stringify(command === 'build' ? `build ${stamp}` : 'live dev') },
  // every three.js module the app uses, so the dev server prepares them once at the start instead of discovering one mid-load
  // (with several servers running, for tests and screenshots, that made page loads fail with 504)
  optimizeDeps: { include: ['three', 'three/addons/controls/OrbitControls.js', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/loaders/HDRLoader.js', 'three/addons/math/OBB.js', 'three/addons/modifiers/TessellateModifier.js', 'three/addons/objects/Reflector.js', 'three/addons/postprocessing/EffectComposer.js', 'three/addons/postprocessing/GTAOPass.js', 'three/addons/postprocessing/OutlinePass.js', 'three/addons/postprocessing/OutputPass.js', 'three/addons/postprocessing/Pass.js', 'three/addons/postprocessing/RenderPass.js', 'three/addons/postprocessing/ShaderPass.js', 'three/addons/postprocessing/UnrealBloomPass.js', 'three/addons/utils/BufferGeometryUtils.js'] },
  build: { rollupOptions: { input: { main: 'index.html', about: 'about/index.html' } } },      // the simulator and the about page (/about/)
  server: { https },
  preview: { https },
}));
