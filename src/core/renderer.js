// The renderer, how many pixels it draws at most, and in which order opaque things are painted. makeRenderer(app) is called once, by app.js, and makes app.renderer, tiled (one of Apple's chips),
// nearFirst and shaderFirst (the two orders, scripts/lossless.mjs compares them), and the pixels per point: _prMax the most, _prBase what counts as full, _pr now (adapt.js).
import * as THREE from 'three';
import { attempt } from './attempt.js';

export function makeRenderer(app) {
  const params = new URLSearchParams(location.search);
  const r = (app.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }));
  // asked now, while the driver is idle: the first question after the shader programs are handed over (preheat.js) waits until all of them are compiled, a second and more
  for (const e of ['EXT_texture_filter_anisotropic', 'WEBGL_multi_draw', 'KHR_parallel_shader_compile']) r.extensions.has(e);
  r.capabilities.getMaxAnisotropy();
  // resolution: capped per preset, then scaled down automatically when frames run slow (adapt.js)
  app._prMax = Math.min(window.devicePixelRatio, { ultra: 2, high: 1.5, low: 1, mobile: attempt.level > 1 ? 1 : 1.5 }[app.quality] ?? 1.5);
  app._pr = app._prBase = app._prMax;                             // (a phone could start lower and go up while it is quick, governor.js `base`: tried on 2026-12-25, but on an iPhone more pixels in motion only make heat, and a hot one is three times slower. At rest it gets every pixel of its screen: sharp.js)
  r.setPixelRatio(app._prMax);                                      // the canvas always has room for the most pixels, only the buffers under it change
  r.setSize(app.container.clientWidth, app.container.clientHeight);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.0;
  r.debug.checkShaderErrors = params.has('debug') || !!import.meta.env?.DEV;      // asking after every shader makes the browser wait for each one
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  // the rig is static most of the time: the sun's shadow map is drawn anew only when something moves
  // (actuators, time of day) or every 5 s (app.js, the loop), not for every picture (it draws ~1,400 casters)
  r.shadowMap.autoUpdate = false;
  // Nearest first, so what is covered is never painted (three sorts by material); batches (batch.js) hold parts from everywhere: last.
  // Apple's chips find out by themselves what is covered before they paint; what costs there is every change of shader and every piece handed over
  // (their browsers send the pieces of a batch one by one). So: grouped by shader, and batches in the order of their buffer. ?tiled / ?tiled=0 to try it.
  const gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), chip = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '', wish = params.get('tiled');
  app.tiled = wish != null ? wish !== '0' : /apple/i.test(chip);
  const program = (m) => r.properties.get(m).currentProgram?.id ?? 0, batchesLast = (a, b) => (a.object.isBatchedMesh ? 1 : 0) - (b.object.isBatchedMesh ? 1 : 0);
  app.nearFirst = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || batchesLast(a, b) || a.z - b.z || a.id - b.id;
  app.shaderFirst = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.material === b.material ? 0 : program(a.material) - program(b.material) || a.material.id - b.material.id) || a.z - b.z || a.id - b.id;
  r.setOpaqueSort(app.tiled ? app.shaderFirst : app.nearFirst);
  r.shadowMap.needsUpdate = true;
  app.container.appendChild(r.domElement);
}
