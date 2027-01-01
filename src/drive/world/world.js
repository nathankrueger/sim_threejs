// The world one drives through: Skyland Road and US 2 at Marias Pass, as scripts/world makes it. It is loaded when somebody sets off, not before.
//   openWorld(app, say) → World
//   .frame                       a group with everything in it, in the world's own coordinates (x east, y up, z south, metres). The rig stands still on the screen's side, this group moves
//   .ground(x, z, out)           what the tyres stand on (ground.js)     .sites     the lay-bys     .roads, .land, .forest
//   .show(on)                    puts it in the place of the photographed forest, or takes it away again
//   .place(anchor)               every frame: where and how the rig's frame stands in the world (Matrix4); moves the group, turns sun, sky and reflections with it, draws the trees' shadows anew
//   .stream(x, z)                loads the squares of land ahead and lets go of those behind; returns how many are still missing nearby
import * as THREE from 'three';
import { brightPixels, lightFrom } from '../../core/photoenv.js';
import { lzOutGain } from '../../core/outgain.js';
import { RANGE } from '../../core/packed.js';
import { roadGround } from '../ground.js';
import { Forest } from './forest.js';
import { Land, N1, Q, W, unpack } from './land.js';
import { light } from './light.js';
import { Stars } from './stars.js';
import { dark, shineOn } from './beams.js';
import { roadMeshes } from './roadmesh.js';
import { Roads } from './roads.js';
import { Terrain } from './terrain.js';
import { Cover, ROADSIDE } from './cover.js';
import { sys } from '../../core/systems.js';
import { KINDS } from './treeshape.js';

const at = (f) => `${import.meta.env?.BASE_URL ?? '/'}world/${f}`, get = async (f) => { const r = await fetch(at(f)); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r; };
const bytes = async (f) => new Uint8Array(await (await get(f)).arrayBuffer()), floats = async (f) => new Float32Array(await (await get(f)).arrayBuffer());
const pic = async (f, { repeat = false, linear = false, aniso = 8, mips = true } = {}) => { const b = await createImageBitmap(await (await get(f)).blob(), { imageOrientation: 'none', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = new THREE.Texture(b); t.flipY = false; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; t.userData.whole = true; return t; };
/** a big picture goes to the graphics chip strip by strip, one a frame: a whole square's aerial photo at once held the page up for 20 ms, a jerk every few hundred metres */
const poured = async (r, f, aniso) => {
  const b = await createImageBitmap(await (await get(f)).blob(), { imageOrientation: 'none', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), w = b.width, h = b.height, t = new THREE.DataTexture(null, w, h); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.flipY = false; t.source.dataReady = false; t.needsUpdate = true; t.userData.whole = true; t.name = f;      // three only makes room for it
  { const c = document.createElement('canvas'), g = (c.width = c.height = 128, c.getContext('2d', { willReadFrequently: true })); g.imageSmoothingQuality = 'medium'; g.drawImage(b, 0, 0, 128, 128); t.userData.tones = g.getImageData(0, 0, 128, 128).data; }      // its colours every 4 m, for what grows there (cover.js)
  const gl = r.getContext(), frame = () => new Promise((q) => requestAnimationFrame(() => q())), H = 96, strips = []; for (let y = 0; y < h; y += H) strips.push([y, await createImageBitmap(b, 0, y, w, Math.min(H, h - y), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })]); b.close();
  await frame(); r.initTexture(t); const T = r.properties.get(t).__webglTexture; if (!T) throw new Error('no texture for ' + f);
  for (const [y, q] of strips) { await frame(); r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D, T); r.state.pixelStorei?.(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, q); q.close(); }
  await frame(); r.state.bindTexture(gl.TEXTURE_2D, T); gl.generateMipmap(gl.TEXTURE_2D); r.state.unbindTexture(); return t;
};
/** pictures of plants stand on their feet in the file, the first row at the top: turned here, so that v counts upward */
const upright = async (f, o) => { const t = await pic(f, o), b = t.image, c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d'); g.translate(0, b.height); g.scale(1, -1); g.drawImage(b, 0, 0); t.image = await createImageBitmap(c, { premultiplyAlpha: 'none' }); t.needsUpdate = true; b.close?.(); return t; };

export async function openWorld(app, say = () => {}) {
  say('Loading the road'); const lite = app.lite || app.quality === 'mobile', aniso = lite ? 4 : 8, rep = { repeat: true, aniso };
  const meta = await (await get('world.json')).json(), [far, trees, skyInfo, ...lines] = await Promise.all([bytes('far.bin'), get('trees.json').then((r) => r.json()), get('sky.json').then((r) => r.json()), ...meta.roads.map((_, k) => floats(`road${k}.bin`))]);
  say('Loading the land'); const S = ['asphalt', 'gravel', 'grass', 'rock', 'floor', 'stones', 'dirt'], [mid, wide, sky, skyLight, hi, twigs, colours, faces, plants, ...surf] = await Promise.all([pic('mid.webp', { aniso: 4 }), pic('far.webp', { aniso: 4 }), pic('sky.webp', { mips: false }), pic('sky_light.webp', { mips: false }), bytes('sky.hi'), upright('twigs.webp', { aniso: 4 }), upright('trees_c.webp', { aniso: 4 }), upright('trees_n.webp', { linear: true, aniso: 2 }), upright('grass.webp', { aniso: 4 }), ...S.flatMap((s) => [pic(`s_${s}_c.webp`, rep), pic(`s_${s}_n.webp`, { ...rep, linear: true })])]);
  const T = Object.fromEntries(S.flatMap((s, i) => [[s + 'C', { value: surf[i * 2] }], [s + 'N', { value: surf[i * 2 + 1] }]])); say('Setting up the woods');
  return new World(app, { meta, far, trees, skyInfo, lines, mid, wide, sky, skyLight, hi, twigs, colours, faces, plants, T, lite });
}

const M = () => new THREE.Matrix4(), V = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
export class World {
  constructor(app, D) {
    this.app = app; this.meta = D.meta; this.lite = D.lite; this.sites = D.meta.sites; this.on = false; const f = this.frame = new THREE.Group(); f.name = 'world'; f.matrixAutoUpdate = false; f.visible = false; app.scene.add(f);
    const land = this.land = new Land(D.meta), roads = this.roads = new Roads(D.meta, D.lines); this.ground = roadGround(land, roads);
    for (const [l, x, z, base, unit, p] of D.meta.far) land.put(l, x, z, unpack(D.far, p, base, unit)); const T = D.T;
    this.terrain = new Terrain(land, f, { dGrass: T.grassC, dFloor: T.floorC, dGravel: T.gravelC, dRock: T.rockC, dDirt: T.dirtC, nGrass: T.grassN, nFloor: T.floorN, nGravel: T.gravelN, nRock: T.rockN }, { lite: D.lite });
    const m = D.meta.mid, w = D.meta.farSheet; this.sheets = { 2: { tex: D.mid, x: m.x, z: m.z, size: m.w, tall: m.h }, 3: { tex: D.wide, x: w.x, z: w.z, size: w.w, tall: w.h } };
    for (const s of land.at.values()) s.drawn = true; for (const s of land.at.values()) { land.sew(s); const p = this.sheets[s.level], o = this.terrain.add(s, p); o.material.uniforms.pic.value.set(1 / p.size, (s.x - p.x) / p.size, (s.z - p.z) / p.tall, 0); o.material.uniforms.pic.value.w = p.size / p.tall; }
    roadMeshes(roads, f, { dTar: T.asphaltC, nTar: T.asphaltN, dGravel: T.gravelC, nGravel: T.gravelN, dStones: T.stonesC, nStones: T.stonesN });
    this.forest = new Forest(f, D.trees, { twigs: { value: D.twigs }, colours: { value: D.colours }, faces: { value: D.faces } }, { near: D.lite ? 26 : 44, far: D.lite ? 600 : 1120, much: D.lite ? 0.55 : 1, most: D.lite ? 90 : 300 });
    this.cover = new Cover(f, land, roads, this, { value: D.plants }, { lite: D.lite });
    this.tiles = new Map(D.meta.tiles.map((t) => [`${t.x},${t.z}`, t])); this.here = new Map(); this.busy = 0; this.todo = [];
    app.camera.layers.enable(ROADSIDE); this.buildSky(D); this.buildShade(); this.anchor = M(); this.back = M(); this.eye = V();
  }

  // ------------------------------------------------------------------ sky and light
  buildSky(D) {
    const { app } = this, i = D.skyInfo, dir = new THREE.Vector3(...i.sun.dir), want = Math.atan2(-0.55, 0.84); this.turn = want - Math.atan2(dir.x, dir.z); this.sunDay = dir.applyAxisAngle(Y, this.turn).normalize(); this.info = i;
    const g = new THREE.SphereGeometry(1, 48, 24), m = new THREE.ShaderMaterial({ name: 'roadSky', side: THREE.BackSide, depthWrite: false, glslVersion: THREE.GLSL3, uniforms: { t: { value: D.sky }, turn: { value: this.turn }, wOut: light.wOut, wHaze: light.wHaze }, vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_Position = vec4( p.xy, p.w * 0.9999995, p.w ); }',
      fragmentShader: `layout(location = 0) out highp vec4 outC; varying vec3 d; uniform sampler2D t; uniform float turn, wOut; uniform vec3 wHaze; void main() { vec3 v = normalize( d ); float a = atan( v.z, v.x ) + turn; vec3 c = textureLod( t, vec2( fract( a * 0.15915494309 + 0.5 ), 0.5 - asin( clamp( v.y, - 1.0, 1.0 ) ) * 0.31830988618 ), 0.0 ).rgb * ${RANGE.toFixed(1)}; c = mix( wHaze, c, smoothstep( - 0.004, 0.055, v.y ) ); outC = vec4( c * wOut, 1.0 ); }` });
    const s = this.sky = new THREE.Mesh(g, m); s.name = 'photoSky'; s.frustumCulled = false; s.renderOrder = -4; s.scale.setScalar(900); s.raycast = () => {}; s.userData.noDetailCull = true; s.visible = false; app.scene.add(s);
    // what paint, chrome and glass mirror, and the light it gives: the same way as the forest's photo
    const flip = (t) => { const c = document.createElement('canvas'); c.width = t.image.width; c.height = t.image.height; const q = c.getContext('2d'); q.translate(0, c.height); q.scale(1, -1); q.drawImage(t.image, 0, 0); const n = new THREE.Texture(c); n.flipY = false; n.colorSpace = THREE.SRGBColorSpace; n.generateMipmaps = false; n.minFilter = n.magFilter = THREE.LinearFilter; n.needsUpdate = true; return n; };
    this.lit = lightFrom(app, flip(D.skyLight), brightPixels(i, D.hi), app.envSize * 4 /* as large as the clearing's: the size is written into every shader of the rig, and another one had all of them made anew on setting off */).then((rt) => { this.env = rt.texture; });
  }
  /** by day the photographed sky, at dusk and at night the drawn one (core/eveningsky.js) with the same sun */
  hour() {
    const { app } = this, day = this.day = app.timeOfDay > 0.29 && app.timeOfDay < 0.71, U = light, i = this.info; if (!this.on) return; app.photoEnv && (app.photoEnv.active = false, app.photoEnv.sky.visible = app.photoEnv.pad.visible = app.photoEnv.debris.visible = false, app.photoEnv.envTwin && (app.photoEnv.envTwin.visible = false)); this.sky.visible = day; app.sky.visible = !day; app.stars.visible = !day && !this.night; if (!day) this.nightfall(); else if (this.night) this.night.object.visible = false;
    if (day) {
      app._photoLocksEnv = true; app.scene.environment = this.env; app.scene.environmentIntensity = 0.85; app.hemi.intensity = 0; app.moon.intensity = 0; app._fog.density = 0; app.sun.intensity = 3.0; app.sun.color.setRGB(1, 0.96, 0.9); app.renderer.toneMappingExposure = 0.74 * (app.exposureScale ?? 1); this.sunW = this.sunDay.clone();
      U.wSunC.value.set(1, 0.96, 0.9).multiplyScalar(3.0 / Math.PI); U.wSky.value.set(...i.up).multiplyScalar(0.95); U.wGround.value.set(0.150, 0.132, 0.098); U.wHaze.value.set(...i.rim).multiplyScalar(0.92);
    } else {
      const e = app.evening, s = app.sun.intensity, c = app.sun.color, sun = app.sky.material.uniforms.sunDir.value.clone(), t = (app.timeOfDay - 0.5) * 2, west = Math.PI * (1 + Math.sign(t) * (1 - (1 - Math.min(1, Math.abs(t))) ** 1.66));      // from north by east: in July it rises in the northeast and goes down in the northwest
      this.away = Math.atan2(sun.z, sun.x) - Math.atan2(-Math.cos(west), Math.sin(west)); sun.applyAxisAngle(Y, this.away); this.sunW = sun; app._photoLocksEnv = false; app._envDirty = true; app._fog.density = 0; app.scene.environmentIntensity = 1; app.hemi.intensity = 0.4 * app.hemi.intensity;
      U.wSunC.value.set(c.r, c.g, c.b).multiplyScalar(s * 0.8 / Math.PI); const up = e ? e.zenith.map((v, k) => v * 0.45 + e.mid[k] * 0.55) : [0.02, 0.03, 0.05]; U.wSky.value.set(...up); U.wGround.value.set(...up).multiplyScalar(0.16); U.wHaze.value.set(...(e ? e.mid.map((v, k) => v * 0.6 + e.horizon[k] * 0.4) : up));
    }
    // when the sun is gone the moon takes its place: on the land with the trees' shadows, as on the rig
    this.moonW = (this.moonHome ||= app.moon.position.clone()).clone().normalize(); const byMoon = !day && app.sun.intensity * 0.8 < app.moon.intensity; if (byMoon) U.wSunC.value.setFromColor(app.moon.color).multiplyScalar(app.moon.intensity / Math.PI); this.shineW = byMoon ? this.moonW : this.sunW;
    if (!day) { const c = U.wSunC.value, g = U.wSky.value, y = Math.max(0, this.shineW.y); app.envGround.material.color.setRGB(0.25 * (c.x * y + g.x), 0.23 * (c.y * y + g.y), 0.19 * (c.z * y + g.z)); }      // what the rig mirrors from below: this ground in this light, not the clearing's (the hood shone beige at night)
    U.wSun.value.copy(this.shineW); this.shadeAt = null; app._shadowDirty = true;
  }
  /** the real stars come when they are first needed */
  async nightfall() {
    if (this.night) return; try { const b = await (this.starsAsked ||= bytes('stars.bin')); if (this.night) return; this.night = new Stars(b, this.app.sky.material.uniforms.cloudMap.value); this.app.scene.add(this.night.object); this.hour(); } catch (e) { console.warn('[world] no stars:', e.message); }
  }
  show(on) {
    if (on === this.on) return; const { app } = this, P = app.photoEnv; this.on = sys.onRoad = on; this.frame.visible = on; if (!this.heard) { this.heard = true; app.onTimeOfDay(() => this.hour()); }
    if (on) { this.farWas = app.camera.far; app.camera.far = 42000; app.camera.updateProjectionMatrix(); app.colliders.find((c) => c.name === 'ground').enabled = () => !this.on; this.hour(); if (P) for (const o of [P.sky, P.pad, P.debris]) o.visible = false; }
    else { if (this.aim) app.sun.target.position.copy(this.aim); app.moon.position.copy(this.moonHome); app.camera.far = this.farWas; app.camera.updateProjectionMatrix(); this.sky.visible = false; if (this.night) this.night.object.visible = false; if (P) P.debris.visible = P.sky.visible = P.pad.visible = true; app.sky.quaternion.identity(); app.stars.quaternion.identity(); app.setTimeOfDay(app.timeOfDay); app.scene.environmentRotation.set(0, P?.active ? P.rotY : 0, 0); }
  }

  // ------------------------------------------------------------------ shadows of the trees round about, drawn from the sun's place onto one picture
  buildShade() {
    const n = this.lite ? 1024 : 2048, rt = this.shadeRT = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat }), d = rt.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; d.name = 'trees.shadowMap'; rt.texture.generateMipmaps = false;
    this.shadeScene = new THREE.Scene(); this.shadeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400); this.shadeScene.matrixWorldAutoUpdate = true; this.shadeAt = null;
  }
  shade(x, y, z) {
    const wide = this.lite ? 90 : 150, U = light; if (!this.shineW || this.shineW.y < 0.06) { U.wTreeOn.value = 0; return; } if (this.shadeAt && Math.hypot(x - this.shadeAt[0], z - this.shadeAt[1]) < wide * 0.07 && this.shadeAt[2] === this.forest.tiles.size) return;
    const r = this.app.renderer, S = this.shadeScene, c = this.shadeCam, F = this.forest; this.shadeAt = [x, z, F.tiles.size]; S.clear(); for (const t of F.tiles.values()) if (t.mesh && x > t.x - wide && x < t.x + 512 + wide && z > t.z - wide && z < t.z + 512 + wide) { const m = new THREE.Mesh(t.mesh.geometry, F.castMat); m.frustumCulled = false; m.position.set(t.x - x, t.lo - y, t.z - z); S.add(m); }
    c.left = c.bottom = -wide / 2; c.right = c.top = wide / 2; c.position.copy(this.shineW).multiplyScalar(200); c.up.set(0, 1, 0); c.lookAt(0, 0, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(true); F.castDir.value.copy(this.shineW);
    const was = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.shadeRT); r.clear(true, true, false); r.render(S, c); r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = need;
    this.shadeM = M().makeTranslation(0.5, 0.5, 0.5).multiply(M().makeScale(0.5, 0.5, 0.5)).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse).multiply(M().makeTranslation(-x, -y, -z)); U.wTreeMap.value = d3(this.shadeRT); U.wTreeOn.value = 1;
  }
  /** how much sun gets through the trees to a place (0…1): for the rig, whose own light knows nothing of these trees */
  sunAt(x, y, z) {
    const s = this.sunW; if (!s || s.y < 0.06) return 1; let k = 1; this.forest.around(x + s.x / s.y * 7, z + s.z / s.y * 7, 17, (tx, ty, tz, scale, kind) => { const K = KINDS[kind], h = K.height * scale, r = K.radius * scale, dx = tx - x, dz = tz - z, l = Math.hypot(s.x, s.z), u = (dx * s.x + dz * s.z) / l, v = Math.abs(dx * s.z - dz * s.x) / l; if (u < 0) return; const up = (y + u * s.y / l - ty) / h; if (up > 1 || up < 0) return; const w = r * (1 - up) ** 0.7 * (up < K.from ? 0.12 : 1); k *= 1 - 0.85 * Math.max(0, Math.min(1, (w - v) / 0.7 + 0.5)); }); return k;
  }

  // ------------------------------------------------------------------ every frame
  place(anchor) {
    const { app } = this, U = light; this.anchor.copy(anchor); this.back.copy(anchor).invert(); this.frame.matrix.copy(this.back); this.frame.matrixWorldNeedsUpdate = true; this.eye.copy(app.camera.position).applyMatrix4(anchor); U.wEye.value.copy(this.eye); U.wOut.value = lzOutGain.value; U.wTime.value = app.time; { const o = this.look ||= V(); o.setFromMatrixPosition(app.truck.matrixWorld).applyMatrix4(anchor); o.y += 1.7; o.sub(this.eye); U.wSee.value.set(o.x, o.y, o.z, app.mode === 'chase' || app.mode === 'orbit' ? 1 : 0); }
    // the sun stands still in the world, so it turns round the rig; its shadow goes with a rig that rolls on without you
    app.sun.target.position.copy(this.aim ||= app.sun.target.position.clone()).add(app.truck.position); app.sun.target.updateMatrixWorld();
    const q = this.q ||= new THREE.Quaternion(), s = this.sunS ||= V(); q.setFromRotationMatrix(this.back); s.copy(this.sunW).applyQuaternion(q); app.sun.position.copy(s).multiplyScalar(30).add(app.sun.target.position); app.moon.position.copy(this.moonW).applyQuaternion(q).multiplyScalar(30); if (this.day) dark(); else shineOn(app, anchor, this.eye); const turned = this.drawn ? this.drawn.angleTo(s) : 9; if (turned > 0.05 || (turned > 0.006 && app.time - (this.drawnAt ?? 0) > 0.12)) { (this.drawn ||= V()).copy(s); this.drawnAt = app.time; app._shadowDirty = true; }      // in a bend the rig's shadow turns: eight times a second is enough
    if (this.day) { const e = this.e ||= new THREE.Quaternion(); e.setFromAxisAngle(Y, this.turn).premultiply(q); app.scene.environmentRotation.setFromQuaternion(e); this.sky.position.copy(app.camera.position); this.sky.quaternion.copy(q); } else { const e = this.e ||= new THREE.Quaternion(); e.setFromAxisAngle(Y, this.away).premultiply(q); app.scene.environmentRotation.setFromQuaternion(e); app.sky.quaternion.copy(e); app.stars.quaternion.copy(q); app.sky.position.copy(app.camera.position); if (this.night) { this.night.object.position.copy(app.camera.position); this.night.object.quaternion.copy(q); this.night.turn(app.timeOfDay, app.stars.material.opacity / 0.9, app._pr * (app._boost || 1)); } }
    const sh = app.sun.shadow; U.wRigMap.value = sh.map?.depthTexture ?? U.wRigMap.value; U.wRigM.value.copy(sh.matrix); U.wRigOn.value = sh.map?.depthTexture && app.sun.intensity > 0.05 ? 1 : 0; U.wToRig.value.copy(app.truck.matrixWorld).invert(); U.wToCamp.value.copy(app.camper.matrixWorld).invert(); U.wCamp.value = app.camperOff ? 1 : 0;
    this.terrain.order(this.eye.x, this.eye.z); this.forest.walk(this.eye.x, this.eye.z); this.cover.walk(this.eye.x, this.eye.y, this.eye.z); const o = this.look ||= V(); o.set(0, 0, -1).applyQuaternion(app.camera.quaternion).transformDirection(anchor); this.shade(this.eye.x + o.x * 45, anchor.elements[13], this.eye.z + o.z * 45); if (this.shadeM) U.wTreeM.value.copy(this.shadeM).multiply((this.t ||= M()).makeTranslation(this.eye.x, this.eye.y, this.eye.z));
  }

  // ------------------------------------------------------------------ squares come and go
  stream(x, z) {
    const near = this.lite ? 620 : 1150, away = near + 350, d = (t) => Math.hypot(Math.max(t.x - x, 0, x - t.x - 512), Math.max(t.z - z, 0, z - t.z - 512));
    for (const [k, t] of this.here) if (t.done && d(t) > away) { this.here.delete(k); this.forest.fell(t); for (const [l, a, b] of t.parts) { this.land.drop(l, a, b); this.terrain.remove(l, a, b); } t.tex?.dispose(); t.tex?.image?.close?.(); t.tex = null; t.done = false; this.terrain.recut(this.land.square(t.x + 1, t.z + 1, 2)); }
    let missing = 0, best = null, bd = 1e9; for (const [k, t] of this.tiles) { const q = d(t); if (q > near || t.done) continue; if (q < 160) missing++; if (this.here.has(k)) continue; if (q < bd) { bd = q; best = t; } }
    if (best && this.busy < 3) { this.busy++; this.here.set(`${best.x},${best.z}`, best); this.bring(best).catch((e) => { console.warn('[world]', e.message); this.here.delete(`${best.x},${best.z}`); }).finally(() => { this.busy--; }); } return missing;
  }
  /** is the fine land here for this place? */
  ready(x, z) { const t = this.tiles.get(`${Math.floor(x / 512) * 512},${Math.floor(z / 512) * 512}`); return !t || !!t.done; }
  async bring(t) {
    const name = `t_${t.x}_${t.z}`, [b, tex] = await Promise.all([bytes(name + '.bin'), poured(this.app.renderer, name + '.webp', this.lite ? 2 : 8)]), pause = () => new Promise((r) => setTimeout(r)); t.tex = tex; const p = { tex, x: t.x, z: t.z, size: 512 }, made = [];
    for (const [l, x, z, base, unit, o] of t.parts) made.push(this.land.put(l, x, z, unpack(b, o, base, unit), l ? {} : { pad: b.subarray(o + 2 * W * W, o + 2 * W * W + N1 * N1) })); await pause();
    for (const s of made) this.land.sew(s); await pause(); let n = 0; for (const s of made.sort((a, b) => a.level - b.level)) { this.terrain.add(s, p); if (++n % 2 === 0) await pause(); } this.terrain.recut(this.land.square(t.x + 1, t.z + 1, 2)); await pause(); this.forest.plant(t, b.subarray(t.woods, t.woods + 16384), this.land, this.roads); t.crowns = b.subarray(t.woods, t.woods + 16384); t.veg = b.subarray(t.woods + 16384, t.woods + 32768); t.done = true;
  }
}
const d3 = (rt) => rt.depthTexture; void Q;
