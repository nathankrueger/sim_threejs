// Photographic environment: a real 360° HDR photo (Poly Haven "forest_slope",
// CC0) is both the visible surroundings — projected onto the ground so you stand
// inside the photo (groundcover.js) — and the image-based lighting.
// The shadow-casting sun is placed at the photo's sun (brightest pixel), and the
// area around the rig gets photographed PBR ground textures that fray out into the
// photo's own ground. Falls back to the procedural sky at dusk/night.
// Assets: scripts/fetch_assets.sh → public/env, public/tex.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { photoDome, groundMaterial, buildDebris } from './groundcover.js';

const HDR_URL = '/env/forest_slope_4k.hdr', HDR_URL_MOBILE = '/env/forest_slope_2k.hdr';
const DOME_URL = '/env/forest_slope_8k.webp', DOME_RANGE = 6;   // sharper copy of the same photo for the eyes only (scripts/tex/dome.mjs)
const SKY_HEIGHT = 2.2;      // apparent camera height of the HDRI capture (m)
const SUN_AZIMUTH = 300;     // rotate the photo so its sun sits here (deg, same convention as app.setTimeOfDay)

function findSun(tex) {
  const { data, width, height } = tex.image;
  const half = data instanceof Uint16Array;
  const get = (i) => (half ? THREE.DataUtils.fromHalfFloat(data[i]) : data[i]);
  let best = -1, bx = 0, by = 0;
  const step = 3;
  for (let y = 0; y < height / 2; y += step) {           // sun is in the upper hemisphere
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      const l = 0.2126 * get(i) + 0.7152 * get(i + 1) + 0.0722 * get(i + 2);
      if (l > best) { best = l; bx = x; by = y; }
    }
  }
  const u = (bx + 0.5) / width, v = 1 - (by + 0.5) / height;  // flipY: row 0 is the top
  const el = (v - 0.5) * Math.PI, az = (u - 0.5) * Math.PI * 2;
  return { dir: new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), peak: best, elevationDeg: THREE.MathUtils.radToDeg(el) };
}

function loadPBR(loader, base, anisotropy, lite = false) {
  const ld = (map, srgb) => {
    const big = `/tex/${base}_${map}_2k.jpg`, t = lite ? loader.load(`/tex/${base}_${map}_1k.webp`, undefined, undefined, () => loader.load(big, (q) => { t.source.data = q.image; t.needsUpdate = true; })) : loader.load(big);      // phones: 1k copies (scripts/tex/ground1k.py), 1.8 instead of 20 MB
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };
  return { map: ld('Diffuse', true), normalMap: ld('nor_gl', false) };
}

export async function installPhotoEnvironment(app) {
  const hdr = await new HDRLoader().loadAsync(app.quality === 'mobile' ? HDR_URL_MOBILE : HDR_URL);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const sun = findSun(hdr);

  // rotate the photo so its sun lands at SUN_AZIMUTH (lights the default exterior view)
  const photoAz = Math.atan2(sun.dir.x, sun.dir.z);
  const wantAz = THREE.MathUtils.degToRad(SUN_AZIMUTH);
  const rotY = wantAz - photoAz;
  const sunDir = sun.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).normalize();

  const pmrem = new THREE.PMREMGenerator(app.renderer);
  const envRT = pmrem.fromEquirectangular(hdr);
  pmrem.dispose();

  const sky = photoDome(app, hdr, SKY_HEIGHT);
  sky.rotation.y = rotY; const envTwin = sky.userData.envTwin, ev = sky.userData.evening; envTwin.rotation.y = rotY; app.envScene.add(envTwin);
  app.scene.add(sky);

  // Desktop: what you see is an 8-bit 8K copy; the 4K HDR keeps lighting the scene. Optional file.
  if (app.quality === 'high' || app.quality === 'ultra') if (app.renderer.capabilities.maxTextureSize >= 8192) try {
    const t = await new THREE.TextureLoader().loadAsync(DOME_URL); await t.image.decode?.();
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    sky.material.map = t; sky.material.color.setScalar(DOME_RANGE); app.renderer.initTexture(t); hdr.dispose();
  } catch { console.info('[photoenv] no 8K backdrop, using the HDR'); }

  // Photographed ground near the rig, fraying out into the photo's own forest floor
  const loader = new THREE.TextureLoader(), lite = app.quality === 'mobile';
  const aniso = Math.min(lite ? 4 : 16, app.renderer.capabilities.getMaxAnisotropy());
  const ground = new THREE.Mesh(new THREE.CircleGeometry(110, 96), groundMaterial({ duff: loadPBR(loader, 'forrest_ground_03', aniso, lite), stony: loadPBR(loader, 'forest_ground_04', aniso, lite), lite }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(1.3, 0.004, 0); ground.receiveShadow = true; ground.renderOrder = -1;
  ground.name = 'photoGround';
  const debris = buildDebris(app);
  app.scene.add(ground, debris);

  const state = { active: false, sky, ground, pad: ground, debris, envTex: envRT.texture, sunDir, sunInfo: sun, rotY };
  app.photoEnv = state;

  // Day → photo; dusk/night → procedural sky (stars, moon), keeping the photo ground
  const apply = () => {
    const day = app.timeOfDay > 0.29 && app.timeOfDay < 0.71;
    state.active = day;
    sky.visible = true; ev.evening.value = day ? 0 : 1; if (app.evening) ev.evLight.value.fromArray(app.evening.forest);          // after sunset the same forest, relit
    envTwin.visible = !day;
    if (app.scenery) app.scenery.visible = false;       // procedural cones/meadow retired in favor of the photo world
    if (app.sky) app.sky.visible = !day;
    if (app.stars) app.stars.visible = !day;
    ground.visible = true;
    if (day) {
      app.scene.environment = state.envTex;
      app.scene.environmentRotation.set(0, rotY, 0);
      app.scene.environmentIntensity = 0.85;
      app._fog.density = 0;   // fog stays in the shaders (removing it would recompile them all)
      app.sun.position.copy(sunDir).multiplyScalar(30).add(app.sun.target.position);
      app.sun.intensity = 3.0;
      app.sun.color.setRGB(1, 0.96, 0.9);
      app.hemi.intensity = 0.0;
      app.moon.intensity = 0;
      app.renderer.toneMappingExposure = 0.74 * (app.exposureScale ?? 1);
      app._shadowDirty = true;
      app._photoLocksEnv = true;
    } else {
      app._photoLocksEnv = false;
      app.sun.intensity *= 0.18;            // the low sun comes through a forest
      app.scene.environmentIntensity = 1;   // the relit forest is the ambient light, at the level you see it, plus the open sky over the clearing
      if (app.evening) { app.hemi.color.setRGB(...app.evening.mid); app.hemi.groundColor.setRGB(...app.evening.forest.map((v) => v * 0.15)); app.hemi.intensity = 3.4; }
      app.scene.environmentRotation.set(0, 0, 0);
      app._envDirty = true;
    }
  };
  // by day our ground hands over to the photo's close in; it reaches further as the camera backs away (the photo is
  // only sharp near where it was taken). At night there is no photo to fade into.
  app.onUpdate(() => {
    const c = app.camera.position, far = Math.max(0, Math.hypot(c.x - 1.3, c.z) - 9), r = state.active ? Math.min(80, 8.5 + far * 1.1) : 20;
    ground.material.userData.edge.set(r, state.active ? r * 1.25 + 3.4 : 40); ground.material.userData.mid.copy(sky.userData.centre);
  });
  app.onTimeOfDay(() => apply());
  apply();
  console.info(`[photoenv] forest_slope sun elev ${sun.elevationDeg.toFixed(1)}°, peak ${sun.peak.toFixed(0)}, rotated ${THREE.MathUtils.radToDeg(rotY).toFixed(0)}°`);
  return state;
}
