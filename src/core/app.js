// App core: renderer, scene, sky/sun/time-of-day, environment lighting,
// post-processing, camera modes (orbit / walk / seat), picking and the main loop.
import * as THREE from 'three';
import { withoutParts } from './batch.js';
import { pacer, pause } from './pace.js';
import { attempt, beginAttempt } from './attempt.js';
import { remember } from './remember.js';
import { Governor } from './governor.js';
import { preheatFailed } from './preheat.js';
import { lzOutGain } from './outgain.js';
import { setLampDaylight, tickSignals } from './lights.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EveningSky, eveningExposure } from './eveningsky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { HoverPass } from './outline.js';
import { AmbientPass, CLEAN } from './ao.js';
import { sceneFormat } from './sceneformat.js';
import { ViewMeterPass } from './viewmeter.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { tickActuators } from './anim.js';
import { Picker, activate, changed, flash, getInteractable } from './interact.js';
import { tickSystems } from './systems.js';
import { updateAudio, setListenerZone, resumeAudio } from './audio.js';
import { CAMPER, TRUCK, VIEWS, ZONES, OPENINGS, ceilingYAt } from '../layout.js';
import { HeadSpace } from './headspace.js';
import { stepWalker, WALK } from './walker.js';

const _rigInv = new THREE.Matrix4(), _rigP = new THREE.Vector3();

const _v = new THREE.Vector3();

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

/** in which of the truck's front seats is this eye? 'driver', 'passenger', or null: the view from the camper's bed is a seat too. However you came there: on foot, by a view's button, by loading the page again */
const truckSeatAt = (p) => ['driver', 'passenger'].find((who) => { const [x, y, z] = VIEWS[`${who}Seat`].pos; return Math.hypot(p.x - x, p.y - y, p.z - z) < 0.4; }) ?? null;

export class App {
  constructor(container) {
    this.container = container;
    this.timer = new THREE.Timer();
    this.updaters = [];
    this.colliders = [];
    this.mode = 'orbit';
    // touch devices default to the 'mobile' preset (lower resolution, no AO/bloom/mirrors, 2k HDR)
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.quality = new URLSearchParams(location.search).get('q') || (this.isTouch ? 'mobile' : 'high');
    beginAttempt(this.quality === 'mobile', !new URLSearchParams(location.search).get('q')); if (attempt.small) this.quality = 'mobile';             // did the last one die while loading? is this an old computer?
    this.envSize = this.quality === 'mobile' ? 512 : 1024;
    this.lite = this.quality === 'low' || this.quality === 'mobile';
    this.time = 0; // seconds since start
    // Cross-module device bus: modules publish control APIs here by agreed id
    // (see docs/ARCHITECTURE.md "Device bus"). Always call with optional chaining.
    this.devices = {};
    // Truck → camper lighting harness (7-pin): truck writes, camper reads.
    this.vehicleLights = { running: false, brake: false, left: false, right: false, reverse: false, hazard: false };
    this.timeOfDay = 0.62; // 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset

    // ---------- renderer ----------
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }));
    // asked now, while the driver is idle: the first question after the shader programs are handed over (preheat.js) waits until all of them are compiled, a second and more
    for (const e of ['EXT_texture_filter_anisotropic', 'WEBGL_multi_draw', 'KHR_parallel_shader_compile']) r.extensions.has(e); r.capabilities.getMaxAnisotropy();
    // resolution: capped per preset, then scaled down automatically when frames run slow (see _governRes)
    this._prMax = Math.min(window.devicePixelRatio, { ultra: 2, high: 1.5, low: 1, mobile: attempt.level > 1 ? 1 : 1.5 }[this.quality] ?? 1.5);
    this._pr = this._prBase = this._prMax;                             // (a phone could start lower and go up while it is quick, governor.js `base`: tried on 2026-12-25, but on an iPhone more pixels in motion only make heat, and a hot one is three times slower. At rest it gets every pixel of its screen: sharp.js)
    r.setPixelRatio(this._prMax);                                      // the canvas always has room for the most pixels, only the buffers under it change
    r.setSize(container.clientWidth, container.clientHeight);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug') || !!import.meta.env?.DEV;      // asking after every shader makes the browser wait for each one
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    // the rig is static most of the time: re-render the sun shadow map only when something moves
    // (actuators, time of day) or every 0.5 s, instead of every frame (it draws ~1,400 casters)
    r.shadowMap.autoUpdate = false;
    // Nearest first, so what is covered is never painted (three sorts by material); batches (batch.js) hold parts from everywhere: last.
    // Apple's chips find out by themselves what is covered before they paint; what costs there is every change of shader and every piece handed over
    // (their browsers send the pieces of a batch one by one). So: grouped by shader, and batches in the order of their buffer. ?tiled / ?tiled=0 to try it.
    const gpu = r.getContext().getExtension('WEBGL_debug_renderer_info'), chip = gpu ? String(r.getContext().getParameter(gpu.UNMASKED_RENDERER_WEBGL)) : '', wish = new URLSearchParams(location.search).get('tiled');
    this.tiled = wish != null ? wish !== '0' : /apple/i.test(chip); const prog = (m) => r.properties.get(m).currentProgram?.id ?? 0;
    this.nearFirst = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.object.isBatchedMesh ? 1 : 0) - (b.object.isBatchedMesh ? 1 : 0) || a.z - b.z || a.id - b.id;
    this.shaderFirst = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.material === b.material ? 0 : prog(a.material) - prog(b.material) || a.material.id - b.material.id) || a.z - b.z || a.id - b.id;
    r.setOpaqueSort(this.tiled ? this.shaderFirst : this.nearFirst);
    r.shadowMap.needsUpdate = true;
    this._shadowClock = 0;
    container.appendChild(r.domElement);

    // ---------- scene / camera ----------
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xb9c6d2, 0.0035);
    this._fog = this.scene.fog;
    this.camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 0.07, 4000); // near 7 cm: depth precision vs z-fighting
    this.camera.position.set(...VIEWS.exterior.pos);
    this.root = new THREE.Group(); // rig root (truck + camper) — physics will move this later
    this.root.name = 'rig';
    this.scene.add(this.root);

    this._initSky();
    this._initPost();
    this.zoom = 1;          // >1 zooms in, <1 widens (fisheye past ~100°)
    this._applyFov();
    this._initControls();
    this.picker = new Picker(this);
    this._initPointer();

    window.addEventListener('resize', () => { this.resize(); if (this._frames) this.composer.render(0); });
    this.setTimeOfDay(this.timeOfDay);
  }

  // ======================================================================
  // Sky, sun, environment map
  // ======================================================================
  _initSky() {
    const sky = (this.sky = new EveningSky());
    sky.scale.setScalar(3000); sky.renderOrder = -4;
    this.scene.add(sky);

    this.sun = new THREE.DirectionalLight(0xfff2e0, 3.2);
    this.sun.castShadow = true;
    const s = this.sun.shadow;
    const sm = this.quality === 'low' ? 1024 : this.quality === 'mobile' ? 2048 >> attempt.level : 4096;
    s.mapSize.set(sm, sm);
    s.camera.left = -9; s.camera.right = 9; s.camera.top = 9; s.camera.bottom = -9;
    s.camera.near = 1; s.camera.far = 60;
    s.bias = -0.00025; s.normalBias = 0.025; s.radius = 3;
    // three gives the shadow map a colour picture as well, 67 MB that nobody ever looks at: the same target with one byte per point instead of four
    s.map = new THREE.WebGLRenderTarget(sm, sm, { format: THREE.RedFormat }); { const d = (s.map.depthTexture = new THREE.DepthTexture(sm, sm, THREE.UnsignedIntType)); d.name = 'sun.shadowMap'; d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; }
    s.camera.updateProjectionMatrix();                                       // three does this only when it makes the map itself
    // and it gets its room on the chip at once: three knows only "no map yet" or "map drawn", and until the first shadows were drawn every surface read from a picture without memory
    { const r = this.renderer, was = r.getRenderTarget(); r.initRenderTarget(s.map); r.setRenderTarget(s.map); r.clear(true, true, false); r.setRenderTarget(was); }
    this.scene.add(this.sun, this.sun.target);
    this.addCollider(new THREE.Box3(new THREE.Vector3(-1000, -1, -1000), new THREE.Vector3(1000, 0, 1000)), { walkable: true, solid: false, name: 'ground' });      // the ground you walk on, whatever is seen there
    this.sun.target.position.set(0.5, 1.5, 0);

    this.moon = new THREE.DirectionalLight(0x9db4ff, 0);
    this.moon.position.set(-20, 30, 15);
    this.scene.add(this.moon);
    this.hemi = new THREE.HemisphereLight(0xc9dcf2, 0x4a4234, 0.35);
    this.scene.add(this.hemi);

    // env map from the sky (regenerated when time of day changes)
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envScene = new THREE.Scene();
    this.envSky = new EveningSky(); this.envSky.scale.setScalar(900);
    this.envScene.add(this.envSky);
    // add a ground-colored hemisphere below horizon so reflections aren't sky-blue underneath
    const gnd = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3b3a2e, side: THREE.BackSide }));
    this.envGround = gnd;
    this.envScene.add(gnd);
    this.envRT = null;

    // stars
    const starGeo = new THREE.BufferGeometry();
    const pts = [];
    for (let i = 0; i < 2500; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 0.95);
      pts.push(Math.sin(ph) * Math.cos(th) * 1500, Math.cos(ph) * 1500, Math.sin(ph) * Math.sin(th) * 1500);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.renderOrder = -3;                                    // behind the trees of the photo
    this.scene.add(this.stars);
  }

  /** 0..1 day fraction. Drives sun position, colors, exposure, env map. */
  setTimeOfDay(f) {
    this.timeOfDay = f;
    this._shadowDirty = true;
    const elev = Math.sin((f - 0.25) * Math.PI * 2) * 62; // degrees; peaks ~62° at noon
    const azim = 300 + (f - 0.6) * 220;                    // sweeps across; afternoon sun lights the rear/passenger side
    this.sunElevation = THREE.MathUtils.degToRad(elev);
    const phi = THREE.MathUtils.degToRad(90 - elev), theta = THREE.MathUtils.degToRad(azim);
    const dir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    this.sunElevDeg = elev; this.envSky.set(elev, dir); this.evening = this.sky.set(elev, dir);

    const day = THREE.MathUtils.smoothstep(elev, -6, 10);      // 0 night → 1 day
    const golden = 1 - THREE.MathUtils.smoothstep(elev, 4, 28); // warm low sun
    this.sun.position.copy(dir).multiplyScalar(30).add(this.sun.target.position);
    this.sun.intensity = 3.4 * THREE.MathUtils.smoothstep(elev, -2, 12);
    this.sun.color.setRGB(1, 0.93 - golden * 0.25, 0.85 - golden * 0.45);
    this.hemi.intensity = 0.06 + day * 0.42;
    this.hemi.color.setRGB(0.55 + day * 0.25, 0.62 + day * 0.24, 0.75 + day * 0.2);
    this.moon.intensity = (1 - day) * 0.09;
    this.stars.material.opacity = 0.9 * (1 - THREE.MathUtils.smoothstep(elev, -13, -5));      // first stars well after sunset
    this.renderer.toneMappingExposure = eveningExposure(elev) * (this.exposureScale ?? 1);
    this._fog.color.setRGB(0.04 + day * 0.68, 0.05 + day * 0.73, 0.08 + day * 0.76);
    this._fog.density = 0.0028 + (1 - day) * 0.004;
    this.envGround.material.color.setRGB(0.05 + day * 0.18, 0.05 + day * 0.17, 0.04 + day * 0.13);
    this.scene.environmentIntensity = 0.05 + day * 0.32;
    this._envDirty = true;
    this.isNight = day < 0.35;
    setLampDaylight(1 - 0.68 * THREE.MathUtils.smoothstep(elev, 0, 20));
    for (const f of this._todListeners || []) f(this);
  }
  onTimeOfDay(fn) { (this._todListeners ||= []).push(fn); }

  _refreshEnv() {
    if (!this._envDirty) return;
    if (this._photoLocksEnv) { this._envDirty = false; return; } // photographic HDRI owns the environment
    this._envDirty = false;
    const og = lzOutGain.value; lzOutGain.value = 1;       // the sky lights the scene at its true brightness, wherever the camera is
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 1000, { size: this.envSize }); lzOutGain.value = og; // same size as the photo's: the size is baked into the shaders
    if (this.envRT) this.envRT.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
  }

  // ======================================================================
  // Post-processing
  // ======================================================================
  _initPost() {
    const { renderer, scene, camera } = this;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    // the main pass keeps its depth buffer as a texture so GTAO can reuse it instead of
    // drawing the whole scene a second time for its own depth/normal buffer
    const rt = new THREE.WebGLRenderTarget(w, h, { ...sceneFormat(renderer), samples: this.quality === 'low' ? 0 : this.quality === 'mobile' ? (attempt.level ? 0 : 2) : 4, depthTexture: new THREE.DepthTexture(w, h) });
    const comp = (this.composer = new EffectComposer(renderer, rt)); thinBuffers(comp);
    comp.setPixelRatio(this._pr);
    comp.addPass(new RenderPass(scene, camera));
    // Sanitize: one NaN pixel (degenerate normal) or an Inf (a sun glint overflowing half-float)
    // gets smeared over the whole screen by the bloom blur and the screen goes black. Bit-level
    // checks so GPU fast-math can't optimise them away: NaN -> 0, +Inf/huge -> 30000.
    // `whiteBalance`: per-channel gain, set by lightzones.js indoors (what a phone camera does under warm bounced light).
    this.whiteBalance = new THREE.Vector4(1, 1, 1, 0);      // w: below this light level shadows are lifted, 0 = not at all
    const P = new URLSearchParams(location.search), ao = !this.lite && !P.has('noao');
    if (!ao) {
      comp.addPass(new ShaderPass({
        uniforms: { tDiffuse: { value: null }, wb: { value: this.whiteBalance } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform sampler2D tDiffuse; uniform vec4 wb; varying vec2 vUv; ${CLEAN}
        void main() { vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(develop(vec3(fixv(c.r), fixv(c.g), fixv(c.b)), wb), 1.0); }`,
      }));
      comp.passes[comp.passes.length - 1].uniforms.wb.value = this.whiteBalance;   // ShaderPass copies its uniforms: link the live one
    } else {                                                                       // ao.js does the same in its last step
      this.gtao = new AmbientPass(scene, camera, w, h, { depthTexture: comp.readBuffer.depthTexture, whiteBalance: this.whiteBalance, canFloat: !!renderer.getContext().getExtension('EXT_color_buffer_float') }); this.gtao.depth = comp.readBuffer.depthTexture;
      this.gtao.blendIntensity = 0.85;
      this.gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12 });
      comp.addPass(this.gtao);
    }
    this.outline = new HoverPass(this, w, h);
    this.outline.edgeStrength = 3.2; this.outline.edgeGlow = 0.2; this.outline.edgeThickness = 1.2;
    this.outline.visibleEdgeColor.set(0x7fd4ff); this.outline.hiddenEdgeColor.set(0x1d4f66);
    comp.addPass(this.outline);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.2, 0.35, 2.4);
    if (!P.has('nobloom') && this.quality !== 'mobile') comp.addPass(this.bloom);
    // Fisheye: when zoomed far out (pinch / wheel in walk & seat views) the wide rectilinear
    // image is re-mapped equidistantly (centre larger, edges compressed) like a GoPro lens
    this.fisheye = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, strength: { value: 0 }, tanV: { value: 0.5 }, aspect: { value: 1 }, part: { value: new THREE.Vector4(0, 0, 1, 1) }, from: { value: new THREE.Vector4(0, 0, 1, 1) } },      // part: which part of the screen is drawn (middle, half size); from: which part of the picture under it there is (sharp.js)
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // the middle of the picture is stretched here: read it with a sharp (Catmull-Rom) filter, kept inside the range of the pixels around it
      fragmentShader: `uniform sampler2D tDiffuse; uniform float strength, tanV, aspect; uniform vec4 part, from; varying vec2 vUv;
        vec4 sharp( vec2 uv ) {
          vec2 sz = vec2( textureSize( tDiffuse, 0 ) ), p = uv * sz, c = floor( p - 0.5 ) + 0.5, f = p - c;
          vec2 w0 = f * ( -0.5 + f * ( 1.0 - 0.5 * f ) ), w1 = 1.0 + f * f * ( -2.5 + 1.5 * f ), w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) ), w3 = f * f * ( -0.5 + 0.5 * f ), w12 = w1 + w2;
          vec2 t0 = ( c - 1.0 ) / sz, t3 = ( c + 2.0 ) / sz, t12 = ( c + w2 / w12 ) / sz;
          vec4 q = texture2D( tDiffuse, vec2( t12.x, t0.y ) ) * w12.x * w0.y + texture2D( tDiffuse, vec2( t0.x, t12.y ) ) * w0.x * w12.y + texture2D( tDiffuse, t12 ) * w12.x * w12.y + texture2D( tDiffuse, vec2( t3.x, t12.y ) ) * w3.x * w12.y + texture2D( tDiffuse, vec2( t12.x, t3.y ) ) * w12.x * w3.y;
          q /= w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
          ivec2 i = ivec2( c ), m = ivec2( sz ) - 1; vec4 a = texelFetch( tDiffuse, clamp( i, ivec2( 0 ), m ), 0 ), b = texelFetch( tDiffuse, clamp( i + ivec2( 1, 0 ), ivec2( 0 ), m ), 0 ), d = texelFetch( tDiffuse, clamp( i + ivec2( 0, 1 ), ivec2( 0 ), m ), 0 ), e = texelFetch( tDiffuse, clamp( i + ivec2( 1 ), ivec2( 0 ), m ), 0 );
          return clamp( q, min( min( a, b ), min( d, e ) ), max( max( a, b ), max( d, e ) ) );
        }
        void main() {
          vec2 p = part.xy + ( vUv * 2.0 - 1.0 ) * part.zw; float r = length(vec2(p.x * aspect, p.y)) * tanV;
          float rc = tanV * sqrt(1.0 + aspect * aspect), thc = atan(rc);
          float f = r > 1e-5 ? tan(r / rc * thc) / r : thc / rc;
          gl_FragColor = sharp( 0.5 + 0.5 * ( p * mix(1.0, f, strength) - from.xy ) / from.zw ); }`,
    });
    this.fisheye.enabled = false;
    comp.addPass(this.fisheye);
    if (!P.has('nometer')) comp.addPass(this.viewMeter = new ViewMeterPass());   // reads the picture for the auto-exposure
    comp.addPass(new OutputPass());
  }

  // ======================================================================
  // Camera modes
  // ======================================================================
  _initControls() {
    const c = (this.orbit = new OrbitControls(this.camera, this.renderer.domElement));
    c.target.set(...VIEWS.exterior.target);
    c.enableDamping = true; c.dampingFactor = 0.08;
    c.minDistance = 0.4; c.maxDistance = 60;
    c.maxPolarAngle = Math.PI * 0.495;
    { let was = 0; c.addEventListener('change', () => { const d = c.getDistance(); if (this.isTouch && was && Math.abs(d / was - 1) > 0.004) this._zoomed(); was = d; }); }      // pinching in the outside view
    c.update();

    // walk / seat look state
    this.walk = { yaw: 0, pitch: 0, vel: new THREE.Vector3(), keys: {}, eye: WALK.eye, radius: WALK.radius, grounded: true, vy: 0 };
    const keys = this.walk.keys;
    window.addEventListener('keydown', (e) => {
      if (e.target?.matches?.('textarea, input:not([type=range]):not([type=checkbox]), [contenteditable=true]')) return;      // typing in the search box; a slider you just moved must not swallow the walking keys
      if (e.code === 'Escape' && document.pointerLockElement) document.exitPointerLock();
      if (e.metaKey) return;                                           // Cmd and a letter belong to the browser, and macOS never tells that the letter was let go: you walked on for ever
      keys[e.code] = true;
      if (e.repeat || e.ctrlKey) return;                               // a key that is held down does its work once (F: in and out of the truck, E: on and off, thirty times a second); Ctrl+F searches the page
      if (e.code === 'KeyE' && (this.mode === 'walk' || this.mode === 'seat')) this._clickCenter();
      if (e.code === 'KeyC') this.toggleCrouch();
      if (e.code === 'KeyV') this.toggleMouse();
      if (e.code === 'KeyF') this.toggleTruckSeat();
    });
    const letGo = () => { for (const k in keys) keys[k] = false; };
    window.addEventListener('keyup', (e) => { keys[e.code] = false; if (/^Meta/.test(e.code)) letGo(); });
    window.addEventListener('blur', letGo);                            // a screenshot or another window swallows the key-up: don't walk on by yourself
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.renderer.domElement; if (this.locked) this._wantLock = 0; this._onLock?.(this.locked); });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.walk.yaw -= e.movementX * 0.0022;
      this.walk.pitch = THREE.MathUtils.clamp(this.walk.pitch - e.movementY * 0.0022, -1.45, 1.45);
    });
  }

  /** Switch camera mode: 'orbit' | 'walk' | 'seat'. */
  setMode(mode, { pos, target } = {}) {
    this.mode = mode;
    this.orbit.enabled = mode === 'orbit';
    if (pos) this.camera.position.set(...pos);
    this._seat = mode === 'seat' ? truckSeatAt(this.camera.position) : null;
    if (mode === 'orbit') {
      if (target) this.orbit.target.set(...target);
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      const t = target ? new THREE.Vector3(...target) : this.camera.position.clone().add(new THREE.Vector3(1, 0, 0));
      const d = t.sub(this.camera.position).normalize();
      this.walk.yaw = Math.atan2(-d.x, -d.z);
      this.walk.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
      this.walk.vy = 0;
      if (mode === 'walk') { this.walk.fresh = true; this.walk.feet = this.camera.position.y - this.walk.eye; this.walk.eyeNow = this.walk.eye; this.walk.lag = 0; this.walk.crouch = false; }
    }
    if (mode === 'orbit') this._homeDist = this.camera.position.distanceTo(this.orbit.target);      // what a click of the wheel goes back to
    if (mode === 'orbit') this.zoom = 1;   // orbit zooms by dollying; walk/seat zoom is the field of view
    if (this.zoom !== undefined) this._applyFov();
    this._onMode?.(mode);
  }

  setView(name) {
    const v = VIEWS[name];
    if (!v) return;
    this.setMode(v.mode, { pos: v.pos, target: v.target });
    if (v.mode === 'orbit') { this.camera.position.set(...v.pos); this.orbit.target.set(...v.target); this.orbit.update(); }
  }

  /** Capture the mouse for looking around. Browsers refuse for about a second after Esc, so keep asking for a moment. (Touch: drag-to-look instead.) */
  requestLock() {
    if (this.isTouch) return;
    const el = this.renderer.domElement, until = (this._wantLock = performance.now() + 2200);
    const ask = () => {
      if (this._wantLock !== until || this.locked || this.mode === 'orbit') return;
      if (performance.now() > until) { this._wantLock = 0; return; }
      try { el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* refused: asked again below */ }
      setTimeout(ask, 180);
    };
    ask();
  }

  /** V: let go of the mouse, or take it again. You stay exactly where you are, looking the same way. */
  toggleMouse() {
    if (this.mode === 'orbit') { this.toggleWalk(); return; }                // from the orbit view: back to walking
    if (this.locked || this._wantLock) { this._wantLock = 0; document.exitPointerLock?.(); } else this.requestLock();
  }

  // ---------------- getting in/out of the truck ----------------
  _truckDoors() {
    const T = TRUCK, zf = T.bodyHalfWidthFront + 0.05;
    const fx = (T.frontDoorX + T.bPillarX) / 2, rx = (T.bPillarX + T.rearDoorX) / 2;
    return [
      { seat: 'driver', door: 'truck.door.fl', x: fx, z: -zf }, { seat: 'passenger', door: 'truck.door.fr', x: fx, z: zf },
      { seat: 'driver', door: 'truck.door.rl', x: rx, z: -zf }, { seat: 'passenger', door: 'truck.door.rr', x: rx, z: zf },
    ];
  }
  _nearestTruckDoor(maxDist = 1.8) {
    const p = this.camera.position;
    if (this.zoneOf?.(p) === 1 || (this.walk.feet ?? 0) > 0.9) return null;      // in the camper: its bed lies right above the truck's doors (user)
    let best = null, bd = maxDist;
    for (const d of this._truckDoors()) { const dist = Math.hypot(p.x - d.x, p.z - d.z); if (dist < bd) { bd = dist; best = d; } }
    return best;
  }
  _cycleDoor(id) {
    const e = getInteractable(id);
    if (!e) return;
    const st = String(e.state?.() || '').toLowerCase();
    if (st.startsWith('closed')) { activate(id); setTimeout(() => { if (String(e.state?.() || '').toLowerCase().startsWith('open')) activate(id); }, 1400); }
  }
  /** F: walk up to a truck door and get in; F again to get out on that side. */
  toggleTruckSeat() {
    if (this.mode === 'seat' && this._seat) {
      const side = this._seat === 'passenger' ? 1 : -1;
      this._cycleDoor(side > 0 ? 'truck.door.fr' : 'truck.door.fl');
      const x = TRUCK.bPillarX - 0.1;                                            // clear of the door, which shuts behind you: it reaches back almost to the post
      const pos = [x, this.walk.eye, side * (TRUCK.bodyHalfWidthFront + 0.75)];
      this.setMode('walk', { pos, target: [x - 3, 1.4, pos[2] + side * 0.5] });
      this.walk.feet = 0;
      return;
    }
    if (this.mode !== 'walk') { flash('Press 🚶 Walk (V) first, then walk up to a truck door and press F.'); return; }
    const d = this._nearestTruckDoor();
    if (!d) { flash('Walk up to one of the truck doors, then press F to get in.'); return; }
    this._cycleDoor(d.door);
    const v = VIEWS[d.seat === 'driver' ? 'driverSeat' : 'passengerSeat'];
    setTimeout(() => { if (this.mode === 'walk') this.setMode('seat', { pos: v.pos, target: v.target }); }, 350);      // (not if you have gone to another view meanwhile)
  }

  /** C while walking: crouch down (look under the table, into low cabinets); C again stands up. */
  toggleCrouch() { if (this.mode === 'walk') this.walk.crouch = !this.walk.crouch; }

  /** The Walk / Orbit button. Orbit remembers where you stood; walking again puts you back there, looking the same way. */
  toggleWalk() {
    const eye = this.walk.eye;
    const rig = new THREE.Vector3(0.6, 0, 0);
    if (this.mode === 'walk') {
      const p = this.camera.position, w = this.walk;
      this._stood = { pos: p.toArray(), feet: w.feet, eyeNow: w.eyeNow, crouch: w.crouch, yaw: w.yaw, pitch: w.pitch };
      this.setMode('orbit', { pos: [p.x, Math.max(p.y, 1.8), p.z], target: [rig.x, 1.6, rig.z] });
      this.orbit.target.set(rig.x, 1.6, rig.z); this.orbit.update();
      return;
    }
    if (this._stood) {
      const { pos, yaw, pitch, ...rest } = this._stood; this.setMode('walk', { pos }); Object.assign(this.walk, rest, { yaw, pitch, lag: 0, vy: 0 }); this.requestLock(); return;
    }
    const p = this.camera.position.clone();
    const I = CAMPER.interior;
    const inCamper = p.x > I.xRear && p.x < I.xFront && Math.abs(p.z) < I.zRight && p.y > CAMPER.floorY && p.y < CAMPER.ceilingY;
    let pos;
    if (inCamper) pos = [p.x, CAMPER.floorY + eye, p.z];
    else {
      const flat = new THREE.Vector3(p.x - rig.x, 0, p.z - rig.z);
      let d = flat.length();
      if (d < 4.5) d = 4.5; if (d > 12) d = 9;
      flat.setLength(d).add(rig);
      pos = [flat.x, eye, flat.z];
    }
    this.setMode('walk', { pos, target: [rig.x, 1.5, rig.z] });
    this.walk.feet = pos[1] - eye;
    this.requestLock();
  }

  /** Where you begin: on foot, a few steps off the driver's rear corner, looking at the rig (user). */
  startWalking() {
    this.setMode('walk', { pos: [-4.6, this.walk.eye, -4.9], target: [0.5, 1.75, 0] }); this.walk.feet = 0;
  }

  /** Register a collider box (world space unless `local` object given). */
  addCollider(box3, { walkable = true, solid = true, enabled = null, object = null, name = '', climb = false } = {}) {
    const c = { box: box3, walkable, solid, enabled, object, name, climb, world: new THREE.Box3() };
    this.colliders.push(c);
    return c;
  }

  /** Walk aids, added once (rig-local, so they follow the rig):
   *  - a floor under the whole camper interior, under the builders' own walkable boxes: a gap in
   *    those (e.g. the dinette footwell) must never drop the walker into the truck bed;
   *  - invisible side rails along the folding rear stairs (treads are only ~0.5 m wide: drifting
   *    sideways with a touch joystick stepped you off them onto the ground);
   *  - the cabover: platform + mattress you can climb onto ('climb' surfaces), the side walls and
   *    the nose so you can't crawl out through them. */
  _ensureSafetyFloors() {
    if (this._safetyFloors) return;
    this._safetyFloors = true;
    const I = CAMPER.interior, C = CAMPER, V = (x, y, z) => new THREE.Vector3(x, y, z);
    const add = (min, max, opts) => this.addCollider(new THREE.Box3(V(...min), V(...max)), { object: this.root, ...opts });
    add([I.xRear, C.floorY - 0.06, I.zLeft], [I.xFront, C.floorY, I.zRight], { walkable: true, solid: false, name: 'camperFloorSafety' });
    // cabover: bed platform across the full width, mattress on top (ZONES.mattress), both climbable
    const M = ZONES.mattress, bx = Math.min(M.x[0], I.xFront - 0.02) /* overlaps the floor: no gap to fall into */, mTop = C.bedPlatformY + M.thickness, noseIn = C.noseProfile.tip.x - 0.12;
    add([bx, C.caboverUndersideY, I.zLeft], [noseIn, C.bedPlatformY, I.zRight], { walkable: true, solid: true, climb: true, name: 'caboverPlatform' });
    add([bx, C.bedPlatformY, M.z[0]], [Math.min(M.x[1], noseIn), mTop, M.z[1]], { walkable: true, solid: true, climb: true, name: 'caboverMattress' });
    // camper side walls (full length) and the cabover nose, so nobody walks/crawls out through them
    // (over the cab only from the cabover's floor up: below it somebody who stood up beside the truck was pushed into it)
    for (const z of [I.zLeft - 0.05, I.zRight]) for (const [x0, x1, y] of [[I.xRear, C.frontWallX, C.floorY], [C.frontWallX, noseIn + 0.1, C.caboverUndersideY]]) add([x0, y, z], [x1, C.roofY, z + 0.05], { walkable: false, solid: true, name: 'camperSideWall' });
    add([noseIn, C.caboverUndersideY, I.zLeft], [noseIn + 0.1, C.roofY, I.zRight], { walkable: false, solid: true, name: 'camperNose' });
    // rails along the folding stairs, derived from the stair tread colliders
    const dz = OPENINGS.entryDoor.z, inDoor = (b) => { const zc = (b.min.z + b.max.z) / 2; return zc > dz[0] && zc < dz[1]; };
    const treads = this.colliders.filter((c) => { if (c.name !== 'step' || !c.enabled) return false; const b = this._colliderBox(c); return b.max.y < 1.2 && b.max.z - b.min.z < 0.8 && inDoor(b); });
    const deck = this.colliders.find((c) => c.name === 'step' && !c.enabled && (this._colliderBox(c).max.z - this._colliderBox(c).min.z) > 1.5);
    if (treads.length) {
      const u = new THREE.Box3(); for (const c of treads) u.union(this._colliderBox(c));
      const x1 = deck ? this._colliderBox(deck).min.x + 0.02 : u.max.x - 0.6, on = () => treads.some((t) => t.enabled());
      for (const z of [u.min.z - 0.04, u.max.z]) this.addCollider(new THREE.Box3(V(u.min.x - 0.05, 0, z), V(x1, 2.2, z + 0.04)), { walkable: false, solid: true, enabled: on, name: 'stairRail' });
    }
  }

  /** Highest the camera may be at (x, z) inside the camper: clear of the ceiling, the valance across the nose and the sloping wall at the head of the bed. */
  _headTopAt(x, z = 0) {
    let y = ceilingYAt(x, z) - 0.12;
    if (x > 2.50 && x < 3.00) y = Math.min(y, 3.02);                     // valance across the nose (bed.js)
    return Math.min(y, 2.5 + (3.315 - x) / 0.92 - 0.17);               // the felt slope (bed.js noseX): 11 cm square to it, more than the 7 cm near plane
  }

  /** The head-room map of the camper and of the ground round the rig (headspace.js); main.js builds it behind the loading screen. */
  _headsOf() {
    if (this._heads) return this._heads; const I = CAMPER.interior, V = (x, y, z) => new THREE.Vector3(x, y, z);
    // walls that always stand and reach the ground keep the walker's middle 18 cm away: up to 5 cm in front of them no head can be, and nothing there needs to be marked
    const columns = this.colliders.filter((c) => c.solid && !c.walkable && !c.enabled && c.object === this.root && c.box.min.y < 1 && c.box.max.y > 1 && Math.min(c.box.max.x - c.box.min.x, c.box.max.z - c.box.min.z) > 0.5).map(({ box: { min, max } }) => ({ min: V(min.x - 0.05, 0, min.z - 0.05), max: V(max.x + 0.05, 0, max.z + 0.05) }));
    return (this._heads = new HeadSpace(this.root, { min: V(I.xRear - 0.02, CAMPER.floorY + 0.25, -I.zRight - 0.02), max: V(CAMPER.noseTipX, CAMPER.ceilingY + 0.02, I.zRight + 0.02), below: { x: CAMPER.frontWallX, y: CAMPER.caboverUndersideY } }, this.pointInCut, { min: V(-4.2, 0.25, -2.1), max: V(6, 3.3, 2.1) }, columns));
  }
  async headSpaceBeside() { const hs = this._headsOf(); if (!hs.ready) { await hs.buildBeside(pause); console.info(`[headspace] ${hs.ms.toFixed(0)} ms beside other work, ${hs.movers.length} moving parts`); } }
  /** at once, if somebody walks in before it is there */
  prepareHeadSpace() {
    const hs = this._headsOf(); if (!hs.ready) { hs.build(); console.info(`[headspace] ${hs.ms.toFixed(0)} ms, ${hs.movers.length} moving parts`); }
    return hs;
  }

  /** Walker rules 6 to 8 in the walker's own (world) coordinates. `body` only outside: in the camper's narrow aisle an open drawer would lock you in. */
  _headSpace(p, inv, inside, fresh) {
    const q = new THREE.Vector3(), L = (x, y, z) => q.set(x, y, z).applyMatrix4(inv), c = L(p.x, p.y, p.z); if (!inside && (c.x < -7 || c.x > 8 || Math.abs(c.z) > 5)) return null;      // out in the forest
    const hs = this.prepareHeadSpace(); hs.aim(c.x, c.y, c.z, fresh ? 3.6 : 1.9);
    const H = { near: (x, y, z, r) => { const v = L(x, y, z); return hs.near(v.x, v.y, v.z, r); }, nearFixed: (x, y, z, r) => { const v = L(x, y, z); return hs.near(v.x, v.y, v.z, r, true); }, clear: (x, y, z, r, lo, hi) => { const v = L(x, y, z), k = v.y - y, f = hs.clear(v.x, v.y, v.z, r, lo + k, hi + k); return f === null ? null : f - k; } };
    if (!inside) H.body = (x, y0, y1, z, r) => { const v = L(x, y0, z); return hs.body(v.x, v.y, v.y + y1 - y0, v.z, r); }; return H;
  }

  _colliderBox(c) {
    if (c.object) { c.world.copy(c.box).applyMatrix4(c.object.matrixWorld); return c.world; }
    return c.box;
  }

  _updateWalk(dt) {
    const w = this.walk, cam = this.camera;
    const look = new THREE.Euler(w.pitch, w.yaw, 0, 'YXZ');
    cam.quaternion.setFromEuler(look);
    if (this.mode !== 'walk') return;
    const k = w.keys;
    const run = k.ShiftLeft || k.ShiftRight ? 6.0 : 3.0; // m/s (walk 3, run 6)
    const fwd = new THREE.Vector3(-Math.sin(w.yaw), 0, -Math.cos(w.yaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const move = new THREE.Vector3();
    if (k.KeyW || k.ArrowUp) move.add(fwd);
    if (k.KeyS || k.ArrowDown) move.sub(fwd);
    if (k.KeyD || k.ArrowRight) move.add(right);
    if (k.KeyA || k.ArrowLeft) move.sub(right);
    if (move.lengthSq() > 0) move.normalize();
    if (w.joy) { // on-screen joystick (touch): analog, full deflection = walking pace, pushed past the rim = run
      move.addScaledVector(fwd, -w.joy.y).addScaledVector(right, w.joy.x);
      if (move.length() > 1) move.normalize();
    }
    move.multiplyScalar((w.joy?.run ? 6.0 : run) * dt);

    this._ensureSafetyFloors();
    if ((w.eyeNow ?? w.eye) < 1.2) move.multiplyScalar(0.45);            // crouching, or crawling on the cabover mattress
    const I = CAMPER.interior, C = CAMPER, inv = _rigInv.copy(this.root.matrixWorld).invert(), local = (x, y, z) => _rigP.set(x, y, z).applyMatrix4(inv);
    const inCabin = (x, z) => { const p = local(x, 0, z); return p.x > I.xRear && p.x < I.xFront && Math.abs(p.z) < I.zRight; }, cabinNow = inCabin(cam.position.x, cam.position.z);
    const boxes = [];
    for (const c of this.colliders) {
      if (cabinNow && /^truck\.|Ext$/.test(c.name)) continue;            // the truck bed and basement shell are under the cabin floor
      if ((!c.solid && !c.walkable) || (c.enabled && !c.enabled())) continue;
      const b = this._colliderBox(c); boxes.push({ min: b.min, max: b.max, walkable: c.walkable, solid: c.solid, climb: c.climb });
    }
    const s = stepWalker({ x: cam.position.x, y: w.feet ?? cam.position.y - w.eye, z: cam.position.z, vy: w.vy, eyeNow: w.eyeNow, lag: w.lag, aside: w.aside, turn: w.turn, trail: w.trail }, move.x, move.z, {
      boxes, fresh: w.fresh, head: this._headSpace(cam.position, inv, cabinNow || w.feet > C.wingFloorY, w.fresh),
      floorAt: (x, z) => (inCabin(x, z) ? C.floorY : -Infinity),
      topAt: (x, z) => { const p = local(x, 0, z); return p.x > I.xRear && p.x < C.noseTipX && Math.abs(p.z) < I.zRight && w.feet > C.floorY - 0.1 ? this._headTopAt(p.x, p.z) : Infinity; },
      // headroom: kneel under the cabover ceiling; crouching goes lower everywhere, on the bed down to lying flat
      eyeAt: (x, z, y) => { const p = local(x, y, z), up = p.x > I.xRear && p.x < C.noseTipX && Math.abs(p.z) < I.zRight && y > C.floorY - 0.1 ? THREE.MathUtils.clamp(this._headTopAt(p.x, p.z) - y, WALK.low, w.eye) : w.eye; return w.crouch ? Math.max(WALK.low, Math.min(WALK.crouch, up * 0.6)) : up; },
    }, dt, k.Space);
    w.fresh = false; w.aside = s.aside; w.turn = s.turn; w.feet = s.y; w.vy = s.vy; w.eyeNow = s.eyeNow; w.lag = s.lag;
    cam.position.set(s.x, s.y + s.eyeNow - s.lag, s.z);
  }

  // ======================================================================
  // Pointer / picking
  // ======================================================================
  _initPointer() {
    const el = this.renderer.domElement;
    let down = null;
    let drag = null;
    const touches = new Map();   // pointerId -> [x, y] (touch only)
    let pinch = null, gestured = false;
    const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    // walk / seat: mouse wheel and two-finger pinch change the field of view (orbit keeps dolly zoom)
    el.addEventListener('wheel', (e) => { this._zoomBack = false; if (this.mode === 'orbit') { requestAnimationFrame(() => this._zoomed()); return; } e.preventDefault(); this.setZoom(this.zoom * Math.exp(-e.deltaY * 0.0012)); this._zoomed(); }, { passive: false });
    // a click of the wheel (pressed and let go without dragging) puts the zoom back
    let mid = null;
    el.addEventListener('mousedown', (e) => { if (e.button !== 1) return; e.preventDefault(); mid = { t: performance.now(), d: 0 }; });
    addEventListener('mousemove', (e) => { if (mid) mid.d += Math.abs(e.movementX) + Math.abs(e.movementY); });
    addEventListener('mouseup', (e) => { if (e.button !== 1 || !mid) return; if (mid.d < 8 && performance.now() - mid.t < 500) { this._zoomBack = true; this._zoomed(); } mid = null; });
    this.onUpdate((dt) => {
      if (!this._zoomBack) return;
      const k = 1 - Math.exp(-dt / 0.09);
      if (this.mode === 'orbit') {
        const o = this.orbit, v = this.camera.position.clone().sub(o.target), d = v.length(), h = this._homeDist || d, n = Math.abs(d / h - 1) < 0.004 ? h : d + (h - d) * k;
        this.camera.position.copy(o.target).addScaledVector(v, n / d); if (n === h) this._zoomBack = false;
      } else { const z = Math.abs(this.zoom - 1) < 0.004 ? 1 : this.zoom + (1 - this.zoom) * k; this.setZoom(z); if (z === 1) this._zoomBack = false; }
      this._zoomed();
    });
    const lift = (e) => {
      if (e.pointerType !== 'touch') return;
      touches.delete(e.pointerId);
      if (touches.size < 2) pinch = null;
      if (touches.size === 1) { const [p] = touches.values(); drag = this.mode !== 'orbit' ? [p[0], p[1]] : null; }
    };
    el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        if (touches.size === 0) gestured = false;
        touches.set(e.pointerId, [e.clientX, e.clientY]);
        if (touches.size === 2 && this.mode !== 'orbit') { pinch = { d0: spread(), z0: this.zoom }; drag = null; gestured = true; return; }
      }
      down = [e.clientX, e.clientY]; resumeAudio();
      drag = (this.mode !== 'orbit' && !this.locked && e.button === 0) ? [e.clientX, e.clientY] : null;
      if (e.pointerType === 'touch') { // taps never move the pointer first: aim the picker at the finger
        const rect = el.getBoundingClientRect();
        this._tap = [((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1];
      }
    });
    window.addEventListener('pointerup', () => { drag = null; });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
        touches.set(e.pointerId, [e.clientX, e.clientY]);
        if (pinch) { const d = spread(); if (pinch.d0 > 10) { this.setZoom(pinch.z0 * d / pinch.d0); this._zoomed(); } return; }
      }
      if (this.locked) return;
      if (e.pointerType === 'touch' && !drag) return;   // no hover on touch screens
      if (drag && (e.buttons & 1)) { // drag-to-look (walk / seat) without capturing the mouse
        const k = e.pointerType === 'touch' ? 0.0065 : 0.0042;
        this.walk.yaw -= (e.clientX - drag[0]) * k;
        this.walk.pitch = THREE.MathUtils.clamp(this.walk.pitch - (e.clientY - drag[1]) * k, -1.45, 1.45);
        drag = [e.clientX, e.clientY];
      }
      const rect = el.getBoundingClientRect();
      this._mouse = [((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1, e.clientX, e.clientY];
    });
    el.addEventListener('pointerleave', () => { this._mouse = null; });
    el.addEventListener('click', (e) => {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; // was a drag
      if (gestured) { gestured = false; return; }                                     // was a pinch
      if (this.locked) { this._clickCenter(); return; }
      const touch = e.pointerType === 'touch' || this.isTouch;
      if ((this.mode === 'walk' || this.mode === 'seat') && !this.locked && !this._hover && !touch) { this.requestLock(); return; }
      const rect = el.getBoundingClientRect();
      const hit = this.picker.pick(...this._unwarp(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1));
      if (hit) { activate(hit.entry.id); if (touch) this._flashSelect(hit.entry); }
    });
  }

  /** touch has no hover: briefly outline what a tap activated */
  _flashSelect(entry) {
    this.outline.selectedObjects = entry.targets || [];
    clearTimeout(this._flashT);
    this._flashT = setTimeout(() => { if (!this._hover) this.outline.selectedObjects = []; }, 600);
  }

  _clickCenter() {
    const hit = this.picker.pick(0, 0);
    if (hit) activate(hit.entry.id);
  }

  _updateHover() {
    // raycasting ~2,700 meshes costs ~15 ms: only re-pick when the pointer or camera moved,
    // at most 15×/s (and 3×/s when nothing moved, so moving doors still update)
    const m = this.camera.matrixWorld.elements, key = (this._mouse ? this._mouse[0].toFixed(3) + this._mouse[1].toFixed(3) : '-') + (this.locked ? 'L' : '') + m[12].toFixed(3) + m[13].toFixed(3) + m[14].toFixed(3) + m[8].toFixed(3) + m[9].toFixed(3) + m[10].toFixed(3);
    const since = this.time - (this._pickT ?? -1);
    if (since < (key === this._pickKey ? 0.33 : 0.066)) return;
    this._pickT = this.time; this._pickKey = key;
    if (this.isTouch && !this.locked && this.mode === 'orbit') { this._mouse = null; }
    let hit = null;
    if (this.locked) hit = this.picker.pick(0, 0, true);
    else if (this._mouse) hit = this.picker.pick(...this._unwarp(this._mouse[0], this._mouse[1]), true);
    const e = hit ? hit.entry : null;
    if (e !== this._hover) {
      this._hover = e;
      this.outline.selectedObjects = e ? e.targets : [];
      this._onHover?.(e, hit);
    }
    if (e) this._onHoverMove?.(e, this.locked ? null : this._mouse);
  }

  // ======================================================================
  // Loop
  // ======================================================================
  onUpdate(fn) { this.updaters.push(fn); }

  resize() {
    this.sharp?.hide();
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    // The canvas keeps its full resolution; only the internal render targets scale (this._pr).
    // Resizing a canvas clears it, so resizing it to adapt quality showed a black frame each time.
    this.renderer.setPixelRatio(this._prMax);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this._pr * (this._boost || 1));
    this.composer.setSize(w, h);
    if (this.zoom !== undefined) this._applyFov();
  }

  /** Field of view: 55° tall on landscape screens; on portrait phones at least ~70° across
   *  (otherwise you see a narrow slice). `zoom` narrows/widens it; very wide gets the fisheye. */
  _applyFov() {
    const a = this.camera.aspect, R = THREE.MathUtils.degToRad, D = THREE.MathUtils.radToDeg;
    const base = a >= 1 ? R(55) : Math.min(R(105), 2 * Math.atan(Math.tan(R(35)) / a));
    const v = Math.min(R(150), 2 * Math.atan(Math.tan(base / 2) / this.zoom));
    // the nearest thing drawn lies 7 cm ahead of the eye, but in the corners of a wide picture that is 12 cm away, more than the walker keeps clear of things (10.5 cm): bring it nearer there, so that no surface is ever cut open
    this.camera.near = Math.min(0.07, 0.1025 / Math.hypot(1, Math.tan(v / 2), Math.tan(v / 2) * a));
    this.camera.fov = D(v); this.camera.updateProjectionMatrix();
    const widest = Math.max(v, 2 * Math.atan(Math.tan(v / 2) * a));
    const s = this.mode === 'orbit' ? 0 : THREE.MathUtils.smoothstep(D(widest), 100, 145);
    if (this.fisheye) { const u = this.fisheye.uniforms; u.strength.value = s; u.tanV.value = Math.tan(v / 2); u.aspect.value = a; this.fisheye.enabled = s > 0.001;
      // the fisheye magnifies the middle up to 2×, so the picture under it is drawn finer (in steps, once the zoom rests; at most about 9 megapixels)
      const rc = Math.tan(v / 2) * Math.hypot(1, a), mid = 1 / (1 + (Math.atan(rc) / rc - 1) * s), w = this.container.clientWidth, h = this.container.clientHeight, room = Math.sqrt(9e6 / Math.max(1, w * h * this._pr * this._pr));
      const want = s > 0.001 && this.quality !== 'mobile' && !this.lite ? Math.max(1, Math.round(Math.min(mid, 1.8, room) * 5) / 5) : 1; clearTimeout(this._boostT);
      if (want !== (this._boost || 1)) this._boostT = setTimeout(() => { this._boost = want; this.composer.setPixelRatio(this._pr * want); }, 220); }
  }
  /** tells the page how far in the picture is zoomed: 1 = as the view started */
  _zoomed() { this.onZoom?.(this.mode === 'orbit' ? (this._homeDist || 1) / Math.max(0.01, this.camera.position.distanceTo(this.orbit.target)) : this.zoom); }
  setZoom(z) { this.zoom = THREE.MathUtils.clamp(z, 0.45, 3.5); this._applyFov(); }
  /** screen NDC -> the NDC the camera rendered there (undoes the fisheye for picking) */
  _unwarp(x, y) {
    const u = this.fisheye?.enabled ? this.fisheye.uniforms : null;
    if (!u) return [x, y];
    const a = u.aspect.value, tv = u.tanV.value, r = Math.hypot(x * a, y) * tv, rc = tv * Math.hypot(1, a), thc = Math.atan(rc);
    const f = r > 1e-5 ? Math.tan((r / rc) * thc) / r : thc / rc, k = 1 + (f - 1) * u.strength.value;
    return [x * k, y * k];
  }

  /** Slow pictures: governor.js decides, here it is carried out. The canvas keeps its size, only the pictures under it change. A device that needed `light` starts with it for the next week */
  _governRes(rawDt) {
    if ((navigator.webdriver && !this._governInTests) || this._fixedRes || document.hidden || this.still?.resting || this.measuring || this.sharp?.busy) return; // tests, tab switches; at rest nothing is drawn, and measure.js draws much more than usual: neither says how quick this device is
    this._governor ||= new Governor({ max: this._prMax, base: this._prBase, light: !!this._light, set: ({ pr, light }) => { this._pr = pr; if (pr < this._prBase) this.batch?.slim();      // first of all what nobody sees: fewer triangles where they are smaller than a pixel (lod.js)
      if (light !== !!this._light) this.setLight(light); else this.composer.setPixelRatio(pr * (this._boost || 1)); } });
    this._governor.max = this._prMax; this._governor.step(rawDt);
  }
  /** without smoothed edges, corner shadows and glow: about half the work for the graphics chip */
  setLight(on) {
    this._light = on; if (this.gtao) this.gtao.off = on; if (this.bloom) this.bloom.enabled = !on;
    const c = this.composer, scene = c.renderTarget1; this._samples ??= scene.samples; scene.samples = on ? 0 : this._samples; scene.dispose();      // only the scene's own buffer ever has several samples: see thinBuffers()
    c.setPixelRatio(this._pr * (this._boost || 1)); console.info(`[govern] ${on ? 'light' : 'full'} pictures`);
    clearTimeout(this._lightNote); const note = () => remember('light', on ? [Date.now(), this.quality] : null);
    if (on) this._lightNote = setTimeout(note, 60000); else note();                          // (only what lasted a minute counts for the next visit)
  }

  /** the room you are in, for sounds and reflections. The light's own test knows the camper's shape: a plain box took the driver's seat, under the cabover, for the kitchen */
  _listenerZone() {
    const p = this.camera.position; if (this.zoneOf) return ['outside', 'camper', 'cab'][this.zoneOf(p)] ?? 'outside';
    const I = CAMPER.interior;
    if (p.x > I.xRear && p.x < CAMPER.noseTipX && Math.abs(p.z) < CAMPER.halfWidth && p.y > CAMPER.floorY && p.y < CAMPER.roofY) return 'camper';
    if (p.x > TRUCK.cabBackX && p.x < TRUCK.windshieldBase.x && Math.abs(p.z) < TRUCK.bodyHalfWidthFront && p.y > TRUCK.rideHeight.cabFloor && p.y < TRUCK.roofY) return 'cab';
    return 'outside';
  }

  /** Compile all scene shaders in parallel, for the exact output they'll be drawn to. */
  async precompile() {
    this._refreshEnv();
    const r = this.renderer, t = performance.now();
    // one material after another, so the loading screen keeps moving (pace.js). Programs that are ready already (preheat.js) cost nothing here.
    const gl = r.getContext(), pace = pacer(gl, { ahead: 3 }), first = []; { const seen = new Set(); withoutParts(this, () => this.scene.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return; const k = `${[].concat(o.material).map((m) => m.uuid)}|${o.isInstancedMesh ? 1 : 0}${o.isBatchedMesh ? 2 : 0}${o.isSkinnedMesh ? 4 : 0}${o.instanceColor ? 8 : 0}|${Object.keys(o.geometry?.attributes || {})}|${o.receiveShadow}`; if (!seen.has(k)) { seen.add(k); first.push(o); } })); }
    // three.js looks for the lamps in the whole tree of 4,700 objects again for each of these materials (half of this step's time): meanwhile the tree is nothing but its lamps
    const lamps = [], tree = this.scene.children; this.scene.traverseVisible((q) => { if (q.isLight) lamps.push(q); }); const under = lamps.map((q) => q.children), bare = (on) => { this.scene.children = on ? lamps : tree; lamps.forEach((q, i) => { q.children = on ? [] : under[i]; }); };
    const waiting = []; let t1 = performance.now();
    for (const o of first) {
      const n = r.info.programs.length, kids = o.children; o.children = []; bare(true); r.setRenderTarget(this.composer.readBuffer); try { r.compile(o, this.camera, this.scene); } finally { bare(false); o.children = kids; r.setRenderTarget(null); }
      if (r.info.programs.length > n) { waiting.push(...r.info.programs.slice(n)); if (!waiting[waiting.length - 1].isReady()) await pace.sent(); }
      if (performance.now() - t1 > 14) { await pause(); t1 = performance.now(); }
    }
    for (const p of waiting) while (!p.isReady()) await new Promise((k) => setTimeout(k, 8));
    console.info(`[compile] ${r.info.programs.length} programs in ${((performance.now() - t) / 1000).toFixed(1)} s`);
    // a shader the graphics chip refuses leaves everything drawn with it out of the picture, without a word: say so, with the chip's own reason
    const bad = r.info.programs.filter((p) => gl.isProgram(p.program) && !gl.getProgramParameter(p.program, gl.LINK_STATUS));
    if (bad.length && preheatFailed(this, bad)) return new Promise(() => {});                // the page is loading again
    if (bad.length) {
      const p = bad[0], why = [gl.getProgramInfoLog(p.program), gl.getShaderInfoLog(p.vertexShader), gl.getShaderInfoLog(p.fragmentShader)].join(' ').replace(/\s+/g, ' ').trim().slice(0, 220);
      this.refused = `${bad.length} of ${r.info.programs.length} shaders refused (values ${gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS)}, varyings ${gl.getParameter(gl.MAX_VARYING_VECTORS)}, pictures ${gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)}): ${why}`; console.error('[compile] ' + this.refused);
    }
  }

  start() {
    this._homeDist ||= this.camera.position.distanceTo(this.orbit.target);
    // A phone's screen may ask for 120 pictures a second. Drawing them all makes heat, and after a few seconds the chip is slowed down to a third (owner's iPhone, 2026-12-25: 14 ms a picture, then 40 to 60).
    // Sixty are enough; what a screen of 60 or 90 asks for is drawn as before
    const calm = this.quality === 'mobile' ? 0.010 : 0; let before = -1;
    const loop = (now = 0) => {
      if (calm && now / 1000 - before < calm) { requestAnimationFrame(loop); return; } before = now / 1000;
      this.timer.update();
      const rawDt = this.timer.getDelta(), dt = Math.min(0.05, rawDt);
      this.time += dt;
      const moving = this.moving = tickActuators(dt); if (moving) this._stirred = true;
      this._shadowClock += dt;
      if (moving || this._shadowDirty || this._shadowClock > 5) { this.renderer.shadowMap.needsUpdate = true; this._shadowDirty = false; this._shadowClock = 0; }
      for (let i = 0; i < this.updaters.length; i++) {
        // one part that fails must not stop the picture for all the others: it is reported as any error is, and not asked again
        try { this.updaters[i](dt, this.time); } catch (e) { this.updaters.splice(i--, 1); (globalThis.reportError || console.error)(e); }
      }
      tickSignals();
      tickSystems(dt, { sunElevation: this.sunElevation });
      if (this.mode === 'orbit') this.orbit.update(); else this._updateWalk(dt);
      setListenerZone(this._listenerZone());
      updateAudio(this.camera);
      this._updateHover();
      this._refreshEnv();
      this.mainDepth = this.composer.readBuffer.depthTexture;             // the RenderPass draws into this buffer in this frame; the passes after it read its depth
      if (this.gtao && this.gtao.depthTexture !== this.mainDepth) this.gtao.depth = this.mainDepth;
      this.beforeFrame?.();                                  // fastpath.js
      const rests = this.still?.rest(); if (!this.sharp?.step(rests) && !rests) { this.composer.render(dt); this.still?.after(); }      // still.js: nothing has changed, the last picture stays; sharp.js: it is drawn once more in the screen's full resolution
      this._governRes(rawDt);
      this._frames = (this._frames || 0) + 1;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

export { changed, flash };
