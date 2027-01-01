// Photographic environment: a real 360° HDR photo (Poly Haven "forest_slope",
// CC0) is both the visible surroundings — projected onto the ground so you stand
// inside the photo (groundcover.js) — and the image-based lighting.
// The shadow-casting sun is placed at the photo's sun (brightest pixel), and the
// area around the rig gets photographed PBR ground textures that fray out into the
// photo's own ground. Falls back to the procedural sky at dusk/night.
// Files: scripts/fetch_assets.sh, packed by scripts/pack.mjs. The photo comes as an 8-bit picture over 0…6 plus the exact HDR pixels that are
// brighter (sky, sun); the graphics chip puts the two together for the lighting. Small copies first, full quality behind (download.js).
import * as THREE from 'three';
import { photoDome, groundMaterial, buildDebris } from './groundcover.js';
import { RANGE } from './packed.js';
import { isTurned } from './download.js';
import { pacer } from './pace.js';
import { heat } from './preheat.js';

const SKY_HEIGHT = 2.2;      // apparent camera height of the HDRI capture (m)
const SUN_AZIMUTH = 300;     // rotate the photo so its sun sits here (deg, same convention as app.setTimeOfDay)

function picture(img, maxSize) {
  let src = img; if (img.width > maxSize) { src = document.createElement('canvas'); src.width = maxSize; src.height = maxSize * img.height / img.width; const g = src.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, src.width, src.height); }
  const t = new THREE.Texture(src); if (isTurned(img)) t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.userData.whole = true; t.needsUpdate = true; return t;      // whole: a phone keeps the forest as sharp as it came (slim.js), 8 MB
}

/** A big picture goes to the chip in strips of 8 MB: 130 MB in one piece hold the page for a third of a second. */
async function sendInStrips(r, t, rows = 256) {
  const i = t.image, gl = r.getContext(), pace = pacer(gl); if (!isTurned(i) || i.height <= rows * 4) return;
  t.source.dataReady = false; r.initTexture(t); t.source.dataReady = true;                                              // the room for it, and three.js takes it as sent
  for (let y = 0; y < i.height; y += rows) {
    r.state.bindTexture(gl.TEXTURE_2D, r.properties.get(t).__webglTexture); r.state.pixelStorei(gl.UNPACK_ALIGNMENT, 4); r.state.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, i.width, Math.min(rows, i.height - y), gl.RGBA, gl.UNSIGNED_BYTE, i); r.state.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); await pace.sent();
  }
}

/** the bright pixels, as an RGBE picture that is empty (exponent 0) everywhere else */
export function brightPixels({ width: W, height: H, bright: n, runs: m }, bytes) {
  const runs = new Uint16Array(bytes.buffer, bytes.byteOffset, m), px = new Uint8Array(W * H * 4), P = [0, 1, 2, 3].map((c) => bytes.subarray(m * 2 + c * n, m * 2 + (c + 1) * n));
  for (let y = 0, r = 0, k = 0; y < H; y++, r++) for (let x = 0; runs[r] !== 0xffff; r += 2) { x += runs[r]; for (let e = runs[r + 1]; e--; x++, k++) { const o = (y * W + x) * 4; for (let c = 0; c < 4; c++) px[o + c] = P[c][k]; } }
  const t = new THREE.DataTexture(px, W, H); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}

/** photo → the light it gives (three's blurred cube map), the same size whichever copy it is made from, so no shader has to be rebuilt */
export async function lightFrom(app, map, hi, width) {
  const rt = new THREE.WebGLRenderTarget(width, width / 2, { type: THREE.HalfFloatType, depthBuffer: false }), r = app.renderer, prev = r.getRenderTarget();
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, hi: { value: hi } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: `varying vec2 q; uniform sampler2D map, hi; void main(){ vec4 h = texture2D( hi, vec2( q.x, 1.0 - q.y ) ) * 255.0; gl_FragColor = vec4( h.a > 0.5 ? h.rgb * exp2( floor( h.a + 0.5 ) - 136.0 ) : texture2D( map, q ).rgb * ${RANGE.toFixed(1)}, 1.0 ); }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), scene = new THREE.Scene(); quad.frustumCulled = false; scene.add(quad);
  await sendInStrips(r, map); r.setRenderTarget(rt); r.render(scene, new THREE.Camera()); r.setRenderTarget(prev);
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  // the app's own generator, not a passing one: its shaders stay, and the rooms' reflections need them a second later
  const out = app.pmrem.fromEquirectangular(rt.texture); rt.dispose(); mat.dispose(); quad.geometry.dispose(); hi.dispose(); return out;
}

/** Opens with the small copies; `state.full` is done when the full-quality ones have taken their place (phones: at once). D: download.js */
export async function installPhotoEnvironment(app, D) {
  const lite = app.quality === 'mobile', maxSize = app.renderer.capabilities.maxTextureSize, envWidth = lite ? 2048 : 4096;
  const now = async (small, big) => (big?.here || big === small ? { v: await big.promise, full: true } : { v: await small.promise, full: !big });
  const [photo, soil] = [await now(D.photo, D.photoFull), await now(D.ground, D.groundFull)], sun = photo.v.info.sun, dir = new THREE.Vector3().fromArray(sun.dir);

  // rotate the photo so its sun lands at SUN_AZIMUTH (lights the default exterior view)
  const photoAz = Math.atan2(dir.x, dir.z);
  const wantAz = THREE.MathUtils.degToRad(SUN_AZIMUTH);
  const rotY = wantAz - photoAz;
  const sunDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).normalize();

  let dome = picture(photo.v.image, maxSize), envRT = null;

  const sky = photoDome(app, dome, SKY_HEIGHT); sky.material.color.setScalar(RANGE);
  sky.rotation.y = rotY; const envTwin = sky.userData.envTwin, ev = sky.userData.evening; envTwin.rotation.y = rotY; app.envScene.add(envTwin);
  app.scene.add(sky);

  // Photographed ground near the rig, fraying out into the photo's own forest floor
  const aniso = Math.min(lite ? 4 : 16, app.renderer.capabilities.getMaxAnisotropy());
  const tex = {}; for (const [k, img] of Object.entries(soil.v)) { const t = tex[k] = new THREE.Texture(img); if (isTurned(img)) t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = /Diffuse/.test(k) ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; }
  const pbr = (b) => ({ map: tex[`${b}_Diffuse`], normalMap: tex[`${b}_nor_gl`] });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(110, 96), groundMaterial({ duff: pbr('forrest_ground_03'), stony: pbr('forest_ground_04'), lite }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(1.3, 0.004, 0); ground.receiveShadow = true; ground.renderOrder = -1;
  ground.name = 'photoGround';
  const debris = buildDebris(app);
  app.scene.add(ground, debris);

  const state = { active: false, sky, ground, pad: ground, debris, envTex: null, sunDir, sunInfo: sun, rotY };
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
      if (state.envTex) app.scene.environment = state.envTex;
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
  // Its light is worked out on the graphics chip. While the driver compiles the programs of the list (preheat.js) that would hold the page for seconds, so it waits for the end of them;
  // the rest of the preparations goes on meanwhile (main.js waits for `lit` before the first picture).
  { const map = dome, hi = brightPixels(photo.v.info, photo.v.hi);
    state.lit = Promise.resolve(heat.done).catch(() => {}).then(() => lightFrom(app, map, hi, envWidth)).then((rt) => { envRT = rt; state.envTex = rt.texture; if (state.active) app.scene.environment = state.envTex; }); state.lit.catch(() => {}); }
  // full quality, when it was not there in time
  state.full = Promise.all([photo.full || D.photoFull.promise.then(async (big) => {
    await state.lit.catch(() => {}); const map = picture(big.image, maxSize), light = await lightFrom(app, map, brightPixels(big.info, big.hi), envWidth), old = [dome, envRT];
    app.renderer.initTexture(map); sky.material.map = dome = map; envRT = light; state.envTex = light.texture; if (state.active) app.scene.environment = state.envTex; old.forEach((q) => q.dispose());
  }), soil.full || D.groundFull.promise.then(async (big) => { for (const [k, img] of Object.entries(big)) { const t = tex[k]; t.dispose(); t.image = img; t.flipY = !isTurned(img); t.needsUpdate = true; app.renderer.initTexture(t); await new Promise((q) => setTimeout(q, 60)); } })]);
  console.info(`[photoenv] ${photo.full ? 'full quality' : 'small copies first'}, sun elev ${sun.elevationDeg.toFixed(1)}°, peak ${sun.peak.toFixed(0)}, rotated ${THREE.MathUtils.radToDeg(rotY).toFixed(0)}°`);
  return state;
}
