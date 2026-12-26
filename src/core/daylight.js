// The light of the hour: sun, moon, stars, fog and the evening sky, and the blurred picture of the sky that lights and is mirrored by everything (`scene.environment`). By day the photo of the forest
// takes over most of it (photoenv.js: it listens to `app.onTimeOfDay` and corrects sun, sky and exposure after this).
//   buildDaylight(app)        once, by app.js: makes app.sky, sun, moon, hemi, stars, pmrem, envScene with envSky and envGround
//   setHour(app, f)           app.setTimeOfDay(): 0 = midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset
//   refreshEnvironment(app)   every frame and before shaders are compiled; works only when the hour has changed (`app._envDirty`)
import * as THREE from 'three';
import { attempt } from './attempt.js';
import { EveningSky, dayness, eveningExposure } from './eveningsky.js';
import { setLampDaylight } from './lights.js';
import { lzOutGain } from './outgain.js';

export function buildDaylight(app) {
  const sky = (app.sky = new EveningSky());
  sky.scale.setScalar(3000); sky.renderOrder = -4;
  app.scene.add(sky);

  app.sun = new THREE.DirectionalLight(0xfff2e0, 3.2);
  app.sun.castShadow = true;
  const s = app.sun.shadow;
  const sm = app.quality === 'low' ? 1024 : app.quality === 'mobile' ? 2048 >> attempt.level : 4096;
  s.mapSize.set(sm, sm);
  s.camera.left = -9; s.camera.right = 9; s.camera.top = 9; s.camera.bottom = -9;
  s.camera.near = 1; s.camera.far = 60;
  s.bias = -0.00025; s.normalBias = 0.025; s.radius = 3;
  // three gives the shadow map a colour picture as well, 67 MB that nobody ever looks at: the same target with one byte per point instead of four
  s.map = new THREE.WebGLRenderTarget(sm, sm, { format: THREE.RedFormat }); { const d = (s.map.depthTexture = new THREE.DepthTexture(sm, sm, THREE.UnsignedIntType)); d.name = 'sun.shadowMap'; d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; }
  s.camera.updateProjectionMatrix();                                       // three does this only when it makes the map itself
  // and it gets its room on the chip at once: three knows only "no map yet" or "map drawn", and until the first shadows were drawn every surface read from a picture without memory
  { const r = app.renderer, was = r.getRenderTarget(); r.initRenderTarget(s.map); r.setRenderTarget(s.map); r.clear(true, true, false); r.setRenderTarget(was); }
  app.scene.add(app.sun, app.sun.target);
  app.sun.target.position.set(0.5, 1.5, 0);

  app.moon = new THREE.DirectionalLight(0x9db4ff, 0);
  app.moon.position.set(-20, 30, 15);
  app.scene.add(app.moon);
  app.hemi = new THREE.HemisphereLight(0xc9dcf2, 0x4a4234, 0.35);
  app.scene.add(app.hemi);

  // env map from the sky (regenerated when time of day changes)
  app.pmrem = new THREE.PMREMGenerator(app.renderer);
  app.envScene = new THREE.Scene();
  app.envSky = new EveningSky(); app.envSky.scale.setScalar(900);
  app.envScene.add(app.envSky);
  // add a ground-colored hemisphere below horizon so reflections aren't sky-blue underneath
  const gnd = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3b3a2e, side: THREE.BackSide }));
  app.envGround = gnd;
  app.envScene.add(gnd);
  app.envRT = null;

  // stars
  const starGeo = new THREE.BufferGeometry();
  const pts = [];
  for (let i = 0; i < 2500; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 0.95);
    pts.push(Math.sin(ph) * Math.cos(th) * 1500, Math.cos(ph) * 1500, Math.sin(ph) * Math.sin(th) * 1500);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  app.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  app.stars.renderOrder = -3;                                    // behind the trees of the photo
  app.scene.add(app.stars);
}

/** Sun's place and colour, moon, stars, fog, exposure and the light of the sky for this hour; then tells whoever wants to know (app.onTimeOfDay) */
export function setHour(app, f) {
  app.timeOfDay = f;
  app._shadowDirty = true;
  const elev = Math.sin((f - 0.25) * Math.PI * 2) * 62; // degrees; peaks ~62° at noon
  const azim = 300 + (f - 0.6) * 220;                    // sweeps across; afternoon sun lights the rear/passenger side
  app.sunElevation = THREE.MathUtils.degToRad(elev);
  const phi = THREE.MathUtils.degToRad(90 - elev), theta = THREE.MathUtils.degToRad(azim);
  const dir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
  app.envSky.set(elev, dir); app.evening = app.sky.set(elev, dir);

  const day = dayness(elev);      // 0 night → 1 day
  const golden = 1 - THREE.MathUtils.smoothstep(elev, 4, 28); // warm low sun
  app.sun.position.copy(dir).multiplyScalar(30).add(app.sun.target.position);
  app.sun.intensity = 3.4 * THREE.MathUtils.smoothstep(elev, -2, 12);
  app.sun.color.setRGB(1, 0.93 - golden * 0.25, 0.85 - golden * 0.45);
  app.hemi.intensity = 0.06 + day * 0.42;
  app.hemi.color.setRGB(0.55 + day * 0.25, 0.62 + day * 0.24, 0.75 + day * 0.2);
  app.moon.intensity = (1 - day) * 0.09;
  app.stars.material.opacity = 0.9 * (1 - THREE.MathUtils.smoothstep(elev, -13, -5));      // first stars well after sunset
  app.renderer.toneMappingExposure = eveningExposure(elev) * (app.exposureScale ?? 1);
  app._fog.color.setRGB(0.04 + day * 0.68, 0.05 + day * 0.73, 0.08 + day * 0.76);
  app._fog.density = 0.0028 + (1 - day) * 0.004;
  app.envGround.material.color.setRGB(0.05 + day * 0.18, 0.05 + day * 0.17, 0.04 + day * 0.13);
  app.scene.environmentIntensity = 0.05 + day * 0.32;
  app._envDirty = true;
  app.isNight = day < 0.35;
  setLampDaylight(1 - 0.68 * THREE.MathUtils.smoothstep(elev, 0, 20));
  for (const tell of app._todListeners || []) tell(app);
}

export function refreshEnvironment(app) {
  if (!app._envDirty) return;
  if (app._photoLocksEnv) { app._envDirty = false; return; } // photographic HDRI owns the environment
  app._envDirty = false;
  const og = lzOutGain.value; lzOutGain.value = 1;       // the sky lights the scene at its true brightness, wherever the camera is
  const rt = app.pmrem.fromScene(app.envScene, 0, 0.1, 1000, { size: app.envSize }); lzOutGain.value = og; // same size as the photo's: the size is baked into the shaders
  if (app.envRT) app.envRT.dispose();
  app.envRT = rt;
  app.scene.environment = rt.texture;
}
