// From the scene to the screen: the steps a picture goes through, in order. The scene (several samples per pixel, half floats), corner shadows with the white balance (ao.js; without them a small
// step of its own), the outline of what is pointed at, glow, fisheye (lens.js), the light meter (viewmeter.js), and last the film curve.
// buildPostChain(app) is called once, by app.js, and makes app.composer, whiteBalance, gtao, outline, bloom, fisheye and viewMeter.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AmbientPass, CLEAN } from './ao.js';
import { attempt } from './attempt.js';
import { fisheyePass } from './lens.js';
import { HoverPass } from './outline.js';
import { sceneFormat } from './sceneformat.js';
import { ViewMeterPass } from './viewmeter.js';

/**
 * Only the scene itself needs every pixel four times over (for smooth edges) and a depth. three's composer gives its second buffer the same, and swaps the two,
 * so every step after the scene wrote and averaged four equal values per pixel: 2 ms for a multiplication, and as much memory again. Here the scene always goes
 * to the first buffer; what comes after it goes to and fro between two plain ones. (The second of those is only made when two steps in a row need it: fisheye.)
 */
function thinBuffers(comp) {
  const main = comp.renderTarget1, plain = () => new THREE.WebGLRenderTarget(main.width, main.height, { type: THREE.HalfFloatType, depthBuffer: false }), size = comp.setSize, render = comp.render; comp.renderTarget2.dispose();
  const a = (comp.renderTarget2 = plain()), b = plain(), start = () => { comp.readBuffer = main; comp.writeBuffer = a; }; start();
  comp.swapBuffers = () => { const w = comp.writeBuffer; comp.readBuffer = w; comp.writeBuffer = w === a ? b : a; };
  comp.setSize = function (w, h) { size.call(this, w, h); b.setSize(a.width, a.height); }; comp.render = function (dt) { start(); try { render.call(this, dt); } finally { start(); } };
}

export function buildPostChain(app) {
  const { renderer, scene, camera } = app;
  const w = app.container.clientWidth, h = app.container.clientHeight;
  // the main pass keeps its depth buffer as a texture so GTAO can reuse it instead of
  // drawing the whole scene a second time for its own depth/normal buffer
  const rt = new THREE.WebGLRenderTarget(w, h, { ...sceneFormat(renderer), samples: app.quality === 'low' ? 0 : app.quality === 'mobile' ? (attempt.level ? 0 : 2) : 4, depthTexture: new THREE.DepthTexture(w, h) });
  const comp = (app.composer = new EffectComposer(renderer, rt)); thinBuffers(comp);
  comp.setPixelRatio(app._pr);
  comp.addPass(new RenderPass(scene, camera));
  // Sanitize: one NaN pixel (degenerate normal) or an Inf (a sun glint overflowing half-float)
  // gets smeared over the whole screen by the bloom blur and the screen goes black. Bit-level
  // checks so GPU fast-math can't optimise them away: NaN -> 0, +Inf/huge -> 30000.
  // `whiteBalance`: per-channel gain, set by lightzones.js indoors (what a phone camera does under warm bounced light).
  app.whiteBalance = new THREE.Vector4(1, 1, 1, 0);      // w: below this light level shadows are lifted, 0 = not at all
  const P = new URLSearchParams(location.search), ao = !app.lite && !P.has('noao');
  if (!ao) {
    comp.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null }, wb: { value: app.whiteBalance } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec4 wb; varying vec2 vUv; ${CLEAN}
      void main() { vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(develop(vec3(fixv(c.r), fixv(c.g), fixv(c.b)), wb), 1.0); }`,
    }));
    comp.passes[comp.passes.length - 1].uniforms.wb.value = app.whiteBalance;   // ShaderPass copies its uniforms: link the live one
  } else {                                                                       // ao.js does the same in its last step
    app.gtao = new AmbientPass(scene, camera, w, h, { depthTexture: comp.readBuffer.depthTexture, whiteBalance: app.whiteBalance, canFloat: !!renderer.getContext().getExtension('EXT_color_buffer_float') }); app.gtao.depth = comp.readBuffer.depthTexture;
    app.gtao.blendIntensity = 0.85;
    app.gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12 });
    comp.addPass(app.gtao);
  }
  app.outline = new HoverPass(app, w, h);
  app.outline.edgeStrength = 3.2; app.outline.edgeGlow = 0.2; app.outline.edgeThickness = 1.2;
  app.outline.visibleEdgeColor.set(0x7fd4ff); app.outline.hiddenEdgeColor.set(0x1d4f66);
  comp.addPass(app.outline);
  app.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.2, 0.35, 2.4);
  if (!P.has('nobloom') && app.quality !== 'mobile') comp.addPass(app.bloom);
  app.fisheye = fisheyePass();
  comp.addPass(app.fisheye);
  if (!P.has('nometer')) comp.addPass(app.viewMeter = new ViewMeterPass());   // reads the picture for the auto-exposure
  comp.addPass(new OutputPass());
}
