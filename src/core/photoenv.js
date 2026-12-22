// Photographic environment: a real 360° HDR photo (Poly Haven "forest_slope",
// CC0) is both the visible surroundings — projected onto the ground with a
// GroundedSkybox so you stand inside the photo — and the image-based lighting.
// The shadow-casting sun is placed at the photo's sun (brightest pixel), and the
// area around the rig gets photographed PBR ground textures that fade into the
// photo's own ground. Falls back to the procedural sky at dusk/night.
// Assets: scripts/fetch_assets.sh → public/env, public/tex.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js';

const HDR_URL = '/env/forest_slope_4k.hdr', HDR_URL_MOBILE = '/env/forest_slope_2k.hdr';
const SKY_HEIGHT = 2.2;      // apparent camera height of the HDRI capture (m)
const SKY_RADIUS = 220;      // ground projection radius (m)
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

function loadPBR(loader, base, repeat, anisotropy) {
  const ld = (map, srgb) => {
    const t = loader.load(`/tex/${base}_${map}_2k.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = anisotropy;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };
  return new THREE.MeshStandardMaterial({
    map: ld('Diffuse', true), normalMap: ld('nor_gl', false), roughnessMap: ld('Rough', false), aoMap: ld('AO', false),
    roughness: 1, normalScale: new THREE.Vector2(1.2, 1.2),
  });
}

/** Radial alpha mask texture: opaque inside r0, fading to 0 at r1 (fractions of disc radius). */
function radialMask(r0, r1) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(256, 256, 256 * r0, 256, 256, 256 * r1);
  grd.addColorStop(0, '#fff'); grd.addColorStop(1, '#000');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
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

  const sky = new GroundedSkybox(hdr, SKY_HEIGHT, SKY_RADIUS, 256);
  sky.position.y = SKY_HEIGHT - 0.02;
  sky.rotation.y = rotY;
  sky.name = 'photoSky';
  sky.renderOrder = -2;
  sky.material.depthWrite = false;
  app.scene.add(sky);

  // Photographed ground near the rig, fading into the photo's own ground
  const loader = new THREE.TextureLoader();
  const aniso = Math.min(app.quality === 'mobile' ? 4 : 16, app.renderer.capabilities.getMaxAnisotropy());
  const groundMat = loadPBR(loader, 'forrest_ground_03', 70 / 2.2, aniso);   // ~2.2 m per tile
  groundMat.alphaMap = radialMask(0.55, 1.0); groundMat.transparent = true; groundMat.depthWrite = false;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(35, 96), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0.5, 0.003, 0); ground.receiveShadow = true; ground.renderOrder = -1;
  ground.geometry.setAttribute('uv1', ground.geometry.attributes.uv);
  ground.name = 'photoGround';
  const padMat = loadPBR(loader, 'forest_ground_04', 18 / 2.0, aniso);       // stony campsite pad
  padMat.alphaMap = radialMask(0.45, 1.0); padMat.transparent = true; padMat.depthWrite = false;
  const pad = new THREE.Mesh(new THREE.CircleGeometry(9, 96), padMat);
  pad.rotation.x = -Math.PI / 2; pad.position.set(0.0, 0.006, 0.4); pad.scale.set(1.35, 1, 1); pad.receiveShadow = true; pad.renderOrder = -1;
  pad.geometry.setAttribute('uv1', pad.geometry.attributes.uv);
  pad.name = 'photoPad';
  app.scene.add(ground, pad);

  const state = { active: false, sky, ground, pad, envTex: envRT.texture, sunDir, sunInfo: sun, rotY };
  app.photoEnv = state;

  // Day → photo; dusk/night → procedural sky (stars, moon), keeping the photo ground
  const apply = () => {
    const day = app.timeOfDay > 0.29 && app.timeOfDay < 0.71;
    state.active = day;
    sky.visible = day;
    if (app.scenery) app.scenery.visible = false;       // procedural cones/meadow retired in favor of the photo world
    if (app.sky) app.sky.visible = !day;
    if (app.stars) app.stars.visible = !day;
    ground.visible = pad.visible = true;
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
      app.renderer.toneMappingExposure = 0.62 * (app.exposureScale ?? 1);
      app._shadowDirty = true;
      app._photoLocksEnv = true;
    } else {
      app._photoLocksEnv = false;
      app.scene.environmentRotation.set(0, 0, 0);
      app._envDirty = true;
    }
  };
  app.onTimeOfDay(() => apply());
  apply();
  console.info(`[photoenv] forest_slope sun elev ${sun.elevationDeg.toFixed(1)}°, peak ${sun.peak.toFixed(0)}, rotated ${THREE.MathUtils.radToDeg(rotY).toFixed(0)}°`);
  return state;
}
