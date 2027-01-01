// What the rooms mirror. Indoors, glossy surfaces (oven glass, faucet, counters, TV) used to reflect the forest outside, as if there were no walls. The camper and the cab each get a cube picture of their
// own, taken from the middle of the room, one face a frame, and taken anew when lamps or the time of day change, now and then where you are, and after something has moved. The shader reads it as if its
// walls were a box (PROBE_GLSL), so a reflection moves with you. Each new picture mirrors the last one, so a lamp's light is thrown back and forth a few times. Without baked light it is the ambient
// light as well.
//   installProbes(app)    lightzones.js (?noprobe: not at all); makes app.probes, with the eye (exposure.js), which needs to know how bright the rooms are. `busy()`: still.js, `status()`: for looking at,
//                         `adapt`, `outLum`: the roof fans
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CAMPER, TRUCK } from '../layout.js';
import { CLEAN } from './ao.js';
import { AsyncNumber } from './asyncnumber.js';
import { makeEye } from './exposure.js';
import { mirrorState } from './mirrors.js';
import { lzOutGain, lzReflCap, signalGain } from './outgain.js';
import { sceneFormat } from './sceneformat.js';

const PROBE_SIZE = 256;
/** the most blurred copy of a room's picture: three makes them down to 8 × 8 */
export const PROBE_LOD = Math.log2(PROBE_SIZE) - 3;
const V3 = () => new THREE.Vector3();
export const probeUniforms = {
  lzEnvA: { value: null }, lzEnvB: { value: null }, lzEnvOn: { value: new THREE.Vector2(0, 0) },      // the camper's and the cab's picture, and whether they are there yet
  lzProbePos: { value: [V3(), V3()] },                                                       // where they were taken
  lzParMin: { value: [V3(), V3(), V3()] }, lzParMax: { value: [V3(), V3(), V3()] },            // the boxes that stand for the walls: camper behind and in front of lzParSplitX (the cabover), cab
  lzParSplitX: { value: 0 },
  lzEnvIntensity: { value: 1 },
};
export const PROBE_GLSL = /* glsl */`#ifdef USE_ENVMAP
uniform samplerCube lzEnvA;
uniform samplerCube lzEnvB;
uniform vec2 lzEnvOn;
uniform vec3 lzProbePos[ 2 ];
uniform vec3 lzParMin[ 3 ];
uniform vec3 lzParMax[ 3 ];
uniform float lzParSplitX;
uniform float lzEnvIntensity;
bool lzUseProbe() { return ( lzFragZone == 1 && lzEnvOn.x > 0.5 ) || ( lzFragZone == 2 && lzEnvOn.y > 0.5 ); }
vec3 lzBoxHit( vec3 bmin, vec3 bmax, vec3 d ) {
  vec3 p = lzFragWorld;
  d = max( abs( d ), vec3( 1e-4 ) ) * ( step( 0.0, d ) * 2.0 - 1.0 );   // never divide by zero (NaN)
  vec3 tf = max( ( bmax - p ) / d, ( bmin - p ) / d );
  float t = max( min( min( tf.x, tf.y ), tf.z ), 0.0 );
  return p + d * t;
}
vec3 lzProbe( vec3 d, float lod, bool parallax ) {
  if ( lzFragZone == 1 ) {
    if ( parallax ) {
      vec3 h = lzFragWorld.x < lzParSplitX ? lzBoxHit( lzParMin[ 0 ], lzParMax[ 0 ], d ) : lzBoxHit( lzParMin[ 1 ], lzParMax[ 1 ], d );
      d = h - lzProbePos[ 0 ];
    }
    return textureLod( lzEnvA, d, lod ).rgb * lzEnvIntensity;
  }
  if ( parallax ) d = lzBoxHit( lzParMin[ 2 ], lzParMax[ 2 ], d ) - lzProbePos[ 1 ];
  return textureLod( lzEnvB, d, lod ).rgb * lzEnvIntensity;
}
#endif
`;

export function installProbes(app) {
  const r = app.renderer;
  const I = CAMPER.interior, C = CAMPER, T = TRUCK;
  const toW = (x, y, z, frame = app.camper) => frame.localToWorld(new THREE.Vector3(x, y, z));
  const aabbW = (mn, mx, frame) => { const b = new THREE.Box3().setFromPoints([toW(...mn, frame), toW(...mx, frame)]); return [b.min, b.max]; };
  const pmrem = new THREE.PMREMGenerator(r);
  // Apple's chips finish a shader once more for every kind of picture it is drawn into (number formats, samples per pixel), 80 ms each at its first use. The reflections went straight into
  // a plain cube, the main picture has four samples: right after opening all 66 shaders were finished a second time, and the desktop stood still for 5.5 s (time log of the owner's MacBook,
  // counted with a hook on the drawing calls). So each face is drawn into a small picture that is just like the main one, and copied into the cube from there.
  // Nothing but proper numbers may pass: the cube is blurred, and a single invalid pixel (a flame's tip did it) made everything black that mirrors anything (user, 2026-12-24).
  const like = app.composer?.renderTarget1, flat = like ? new THREE.WebGLRenderTarget(PROBE_SIZE, PROBE_SIZE, { ...sceneFormat(r), samples: like.samples, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }) : null;
  const copy = flat && new FullScreenQuad(new THREE.ShaderMaterial({ name: 'probeCopy', uniforms: { t: { value: flat.texture } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: `uniform sampler2D t; ${CLEAN} void main() { vec4 c = texelFetch( t, ivec2( gl_FragCoord.xy ), 0 ); gl_FragColor = vec4( fixv( c.r ), fixv( c.g ), fixv( c.b ), c.a ); }` }));
  const probes = [
    { zone: 1, local: [(I.xRear + I.xFront) / 2, C.floorY + 1.25, 0.17], uni: 'lzEnvA', on: 'x' },
    { zone: 2, local: [(T.cabBackX + T.seats.driverEye.x) / 2 + 0.15, T.seats.driverEye.y - 0.12, 0], uni: 'lzEnvB', on: 'y' },
  ];
  for (const p of probes) {
    p.rt = new THREE.WebGLCubeRenderTarget(PROBE_SIZE, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: !flat });
    p.cam = new THREE.CubeCamera(0.03, 400, p.rt);
    p.pmremRT = null; p.face = -1; p.todo = 0; p.lum = 0;
  }
  const placeBoxes = () => {
    probes[0].pos = toW(...probes[0].local); probes[1].pos = toW(...probes[1].local, app.truck);
    probeUniforms.lzProbePos.value[0].copy(probes[0].pos); probeUniforms.lzProbePos.value[1].copy(probes[1].pos);
    let b = aabbW([I.xRear, C.floorY, I.zLeft], [I.xFront, C.ceilingY, I.zRight]);
    probeUniforms.lzParMin.value[0].copy(b[0]); probeUniforms.lzParMax.value[0].copy(b[1]);
    b = aabbW([I.xRear, C.floorY, I.zLeft], [C.noseProfile.tip.x - 0.08, C.ceilingY, I.zRight]);
    probeUniforms.lzParMin.value[1].copy(b[0]); probeUniforms.lzParMax.value[1].copy(b[1]);
    b = aabbW([T.cabBackX + 0.05, T.rideHeight.cabFloor, -0.95], [T.windshieldBase.x - 0.15, T.roofY - 0.06, 0.95], app.truck);
    probeUniforms.lzParMin.value[2].copy(b[0]); probeUniforms.lzParMax.value[2].copy(b[1]);
    probeUniforms.lzParSplitX.value = toW(I.xFront, 0, 0).x;
  };
  placeBoxes(); app.onFrames(placeBoxes);

  // ---- brightness meter: average luminance of a cube map (1×1 float readback)
  const meterRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType });
  const meterMat = new THREE.ShaderMaterial({
    uniforms: { env: { value: null }, lod: { value: PROBE_LOD } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform samplerCube env; uniform float lod;
      void main(){ vec3 s = vec3(0.0);
        for (int i = 0; i < 26; i++) { int a = i / 9, b = (i / 3) % 3, c = i % 3;
          vec3 d = vec3(float(a) - 1.0, float(b) - 1.0, float(c) - 1.0); if (i >= 13) d = vec3(float((i+1)/9) - 1.0, float(((i+1)/3)%3) - 1.0, float((i+1)%3) - 1.0);
          s += textureLod(env, normalize(d), lod).rgb; }
        gl_FragColor = vec4(vec3(dot(s / 26.0, vec3(0.2126, 0.7152, 0.0722))), 1.0); }`,
    depthTest: false, depthWrite: false,
  });
  const meterScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), meterMat); quad.frustumCulled = false; meterScene.add(quad);
  const meterCam = new THREE.Camera();
  const px = new Float32Array(4);
  const measure = (tex, lod = PROBE_LOD) => {
    if (!tex) return 0;
    meterMat.uniforms.env.value = tex; meterMat.uniforms.lod.value = lod;
    const prev = r.getRenderTarget();
    r.setRenderTarget(meterRT); r.render(meterScene, meterCam);
    r.readRenderTargetPixels(meterRT, 0, 0, 1, 1, px);
    r.setRenderTarget(prev);
    return Number.isFinite(px[0]) ? px[0] : 0;
  };

  // later measurements of the same thing do not wait for the graphics chip: the number follows a frame or two behind
  const waiting = [], MEAN = `uniform samplerCube env; uniform float lod;
      float value(){ vec3 s = vec3(0.0); for (int i = 0; i < 26; i++) { int j = i < 13 ? i : i + 1; s += textureLod(env, normalize(vec3(float(j / 9), float((j / 3) % 3), float(j % 3)) - 1.0), lod).rgb; } return log2(max(dot(s / 26.0, vec3(0.2126, 0.7152, 0.0722)), 1e-6)); }`;
  const measureSoon = (tex, then) => {
    let m = waiting.find((q) => !q.asked);
    if (!m) { if (waiting.length > 5) return then(measure(tex)); waiting.push(m = new AsyncNumber(r, MEAN, { env: { value: null }, lod: { value: PROBE_LOD } }, { lo: -20, hi: 12, bits: 16 })); }
    m.uniforms.env.value = tex; m.ask((x) => then(2 ** x)); m.uniforms.env.value = null;
  };

  // ---- capture: one cube face per frame; the 7th step filters it into a PMREM
  const step = (p) => {
    const prevRT = r.getRenderTarget(), prevFace = r.getActiveCubeFace(), prevMip = r.getActiveMipmapLevel();
    const clear = r.autoClear, shadows = r.shadowMap.autoUpdate, sunMoved = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;      // the sun's shadow is drawn with the main picture, when the sun is in its new place
    const outGain = lzOutGain.value, cap = lzReflCap.value; lzOutGain.value = 1; lzReflCap.value = 1e6;           // the room's own reflections and light level keep the true brightness of the windows
    mirrorState.frozen = true;
    try {
      if (p.face < 6) {
        if (p.face === 0) {
          p.gain = signalGain.value;
          p.cam.position.copy(p.pos); p.cam.updateMatrixWorld(true);
          if (p.cam.coordinateSystem !== r.coordinateSystem) { p.cam.coordinateSystem = r.coordinateSystem; p.cam.updateCoordinateSystem(); }
        }
        r.autoClear = true; r.shadowMap.autoUpdate = false;
        r.setRenderTarget(flat || p.rt, flat ? 0 : p.face);
        r.render(app.scene, p.cam.children[p.face]);
        if (flat) { r.setRenderTarget(p.rt, p.face); r.autoClear = false; copy.render(r); }
        p.face++;
      } else {
        p.pmremRT = pmrem.fromCubemap(p.rt.texture, p.pmremRT);
        probeUniforms[p.uni].value = p.pmremRT.texture;
        probeUniforms.lzEnvOn.value[p.on] = 1;
        if (!p.lum && !app.gi) p.lum = measure(p.pmremRT.texture); else measureSoon(p.pmremRT.texture, (x) => { p.lum = x; });
        p.face = -1; p.todo--; p.captures = (p.captures || 0) + 1;
      }
    } finally {
      r.setRenderTarget(prevRT, prevFace, prevMip); r.autoClear = clear; r.shadowMap.autoUpdate = shadows; r.shadowMap.needsUpdate = sunMoved;
      mirrorState.frozen = false; lzOutGain.value = outGain; lzReflCap.value = cap;
    }
  };

  // ---- when to take it anew: lamps switched, time of day, the forest's photo, and now and then
  const lights = [], relist = () => { lights.length = 0; app.scene.traverse((o) => { if (o.isPointLight || o.isSpotLight || o.isRectAreaLight) lights.push(o); }); };
  relist();
  const signature = () => {
    let s = `${app.timeOfDay.toFixed(3)}|${app.scene.environment?.uuid}|`;
    for (const l of lights) s += l.visible && l.intensity > 0 ? (l.intensity * 10 | 0) + ',' : '0,';
    return s;
  };
  const markAll = (n) => { for (const p of probes) p.todo = Math.max(p.todo, n); }, idle = (p) => p.todo === 0 && p.face < 0;
  const phone = app.quality === 'mobile', [camper, cab] = probes, eye = makeEye(app, { measure, measureSoon });
  const seen = new THREE.Matrix4(); let steady = 99, beat = 0;      // pictures since the camera moved last
  let sig = '', clock = 0, relistClock = 0, cabLook, cabStir = false, giSeen = !!app.gi, hour = app.timeOfDay, hold = 0;
  markAll(giSeen ? 1 : 4);       // without baked light: a first guess lit from outside, then three rounds of light thrown back

  app.onUpdate((dt) => {
    for (const m of waiting) m.poll();
    if (app.cabLook !== cabLook) { cabLook = app.cabLook; cab.todo = Math.max(cab.todo, 2); }          // the dash's big screen changed to its night page a moment after the light did: the windshield must not go on mirroring the white one
    clock += dt; relistClock += dt;
    if (!giSeen && app.gi) { giSeen = true; sig = ''; markAll(1); }
    if (relistClock > 3) { relistClock = 0; relist(); }
    if (clock > 0.25) {
      clock = 0;
      const s = signature();
      if (s !== sig) { const first = !sig; sig = s; if (!first) { placeBoxes(); markAll(3); } }                    // glass in the picture mirrors the picture before it: three rounds flush the old light out
      // But only if the first one is taken in the new light. The sky's picture follows a change of the hour at the end of the frame, the baked light in the frame after it: begun in between (it depended on
      // where the quarter of a second fell), a trace of the day stayed in the night's reflections. So two frames go by first, and a round that is under way does not count as one of the three
      if (app.timeOfDay !== hour) { hour = app.timeOfDay; hold = 2; for (const p of probes) if (p.face > 0) p.todo = Math.max(p.todo, 4); }
    }
    // the room you are in is looked at anew every few seconds (doors, shades, curtains), but only after something moved: six extra pictures of the room every four seconds were felt
    const zone = app._listenerZone?.() ?? 'outside', here = zone === 'camper' ? camper : zone === 'cab' ? cab : null;
    if (here && !phone && idle(here)) { here.idle = (here.idle || 0) + dt; if (here.idle > 4 && (app._stirred || here.idle > 60)) { here.idle = 0; here.todo = 1; app._stirred = false; } }
    // standing beside the cab: once a door has come to rest the dash and the seats mirror what is outside it now
    if (app.moving) cabStir = true; else if (cabStir && !phone && zone === 'outside' && idle(cab) && app.camera.position.distanceTo(cab.pos) < 3.5) { cabStir = false; cab.todo = 1; }
    // Lit screens and lamp glass are captured as bright as they look to the eye at that moment. Taken while you stood in the sun, the picture would show the
    // dash's screen too bright in the windshield once you sit in the cab: arrived and used to the light, the room's picture is taken once more
    if (here && eye.settled && idle(here) && Math.abs(Math.log(signalGain.value / (here.gain || signalGain.value))) > 0.14) here.todo = 1;
    // at most one step per frame, the room you are in first
    const order = here ? [here, ...probes.filter((p) => p !== here)] : probes, p = order.find((x) => x.todo > 0 || x.face >= 0);
    // From outside, the rooms' reflections are only seen through the glass, and right after opening there are 56 such steps, each half a picture more: while one looks about out there only every fifth picture
    // carries one; standing still, or in the room itself, every one does. What comes out is the same
    if (seen.equals(app.camera.matrixWorld)) steady++; else { steady = 0; seen.copy(app.camera.matrixWorld); } const wait = !here && steady < 12 && ++beat % 5;
    if (hold > 0) hold--; else if (p && !wait) { if (p.face < 0) p.face = 0; step(p); }
    eye.look(dt, here);
  });
  const status = () => probes.map((p) => ({ zone: p.zone, captures: p.captures || 0, lum: +p.lum.toFixed(4), todo: p.todo }));
  return {
    probes, status, busy: () => !eye.settled || probes.some((p) => p.todo > 0 || p.face >= 0),
    // for parts that have to look right through the opened eye (the lids of the roof fans, camper/exterior/fans.js): how far it has opened, and how bright the light outside is
    get adapt() { return eye.adapt; }, get outLum() { return eye.outLum; },
  };
}
