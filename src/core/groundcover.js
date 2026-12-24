// The ground around the rig, and the photo world it fades into.
//  - photoDome(): the 360° photo, flat near the rig and rising into walls further out. The walls back off
//    as the camera does, so trunks and bushes stand up instead of being smeared along the ground.
//  - groundMaterial(): pine duff over stony soil with two wheel tracks (IMG_5597, 5614), in one shader.
//    Two photographed textures, each looked up twice with shifting offsets so nothing repeats; the edge
//    frays into the photo's own forest floor.
//  - buildDebris(): stones and twigs (5597) as instanced meshes. Nothing collides.
import * as THREE from 'three';
import { lzOutGain } from './outgain.js';
import { makeNoise, fbm, rng, clamp01 } from './noise.js';

const CX = 1.3;                       // middle of the rig (world x)
const hide = (m) => { m.raycast = () => {}; return m; };   // the cursor passes through

/** 256² of four independent tiling noise fields. */
function noiseTexture() {
  const N = 256, d = new Uint8Array(N * N * 4), n = [5, 23, 57, 91].map(makeNoise), f = [4, 5, 16, 7];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) d[4 * (y * N + x) + c] = 255 * clamp01(0.5 + 0.95 * fbm(n[c], x / N, y / N, { freqX: f[c], freqY: f[c], octaves: 4 }));
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/** The photo as a dome seen from its own capture point (height h above the ground). */
export function photoDome(app, hdr, h) {
  const geo = new THREE.SphereGeometry(1, 128, 96);
  // more rows around the horizon, where the ground turns up into the walls
  { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), e = Math.asin(THREE.MathUtils.clamp(y, -1, 1)) / (Math.PI / 2), w = Math.sign(e) * Math.pow(Math.abs(e), 1.6) * Math.PI / 2, r = Math.hypot(p.getX(i), p.getZ(i)) || 1; p.setXYZ(i, p.getX(i) / r * Math.cos(w), Math.sin(w), p.getZ(i) / r * Math.cos(w)); } }
  // evening: > 0 relights the photo. Its sunshine is flattened toward plain bark, moss and rock, lit by `evLight`, and where its own
  // sky shines through the treetops it turns transparent, so the evening sky and the stars behind it show.
  const uni = { lzOutGain, domeR: { value: 22 }, evening: { value: 0 }, evLight: { value: new THREE.Vector3(1, 1, 1) } };
  const mat = new THREE.MeshBasicMaterial({ map: hdr, depthWrite: false, side: THREE.BackSide, transparent: true, fog: false });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float domeR;\nvarying vec3 vDome;')
      .replace('#include <begin_vertex>', `vec3 dd = normalize( position );
float t = domeR;
if ( dd.y < 0.0 ) { float tg = ${h.toFixed(3)} / max( - dd.y, 1e-4 ), k = domeR * 0.5, q = max( k - abs( tg - domeR ), 0.0 ) / k; t = min( tg, domeR ) - q * q * k * 0.25; }   // flat ground, easing up into the wall
vec3 transformed = dd * t;
if ( dd.y < 0.0 ) transformed.y = max( transformed.y, - ${h.toFixed(3)} );
vDome = transformed;`)
      .replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.w * 0.9999995;');            // always behind everything else: seen from far off, the photo's floor curves up in front of the tyres and the forest showed on them (user)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDome;\nuniform float evening;\nuniform vec3 evLight;\nuniform float lzOutGain;')
      .replace('#include <map_fragment>', `{ vec3 d = normalize( vDome );
  vec2 q = vec2( atan( d.z, d.x ) * 0.15915494309 + 0.5, asin( clamp( d.y, -1.0, 1.0 ) ) * 0.31830988618 + 0.5 );
  diffuseColor *= textureLod( map, q, 0.0 );
  if ( evening > 0.0 ) {
    vec3 c = diffuseColor.rgb; float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
    float gap = smoothstep( 0.55, 1.6, l ) * smoothstep( 0.62, 0.86, c.b / max( c.g, 1e-4 ) ) * smoothstep( 0.0, 0.10, d.y );   // bright and not leaf-green: sky
    vec3 flatC = mix( vec3( l ), c, 0.72 ) * 0.60 / ( 0.30 + l );      // bark, moss and rock are dark: about 5–40 % reflective
    diffuseColor = vec4( flatC * evLight, 1.0 - gap * evening );
  }
  diffuseColor.rgb *= lzOutGain; }`);
  };
  mat.customProgramCacheKey = () => 'photoDome4';
  const m = new THREE.Mesh(geo, mat); m.position.y = h - 0.02; m.frustumCulled = false; m.renderOrder = -2; m.name = 'photoSky'; hide(m);
  // The photo is only right seen from where it was taken: from anywhere else the trunks bend where its floor turns up into its walls. So the
  // forest comes along: within FREE metres of its middle you see it shift a little, beyond that its middle follows the camera.
  const FREE = 2.2; m.userData.centre = new THREE.Vector2();
  app.onUpdate((dt) => {   // the wall stays well outside the camera, wherever it goes
    { const q = app.camera.position, ce = m.userData.centre, dx = q.x - ce.x, dz = q.z - ce.y, d = Math.hypot(dx, dz); if (d > FREE) { const k = 1 - FREE / d; ce.set(ce.x + dx * k, ce.y + dz * k); m.position.x = ce.x; m.position.z = ce.y; } }
    const c = app.camera.position, want = THREE.MathUtils.clamp(Math.abs(c.y - h) * 1.55 + 4, 22, 200);
    uni.domeR.value += (want - uni.domeR.value) * Math.min(1, dt * 6);
  });
  m.userData.evening = uni;
  // the same photo around the reflections and the ambient light of the evening
  { const env = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), mat); env.name = 'photoSkyEnv'; env.frustumCulled = false; m.userData.envTwin = env; }
  return m;
}

export function groundMaterial({ duff, stony, lite = false }) {
  const uni = {
    duffMap: { value: duff.map }, duffNor: { value: duff.normalMap }, stoneNor: { value: stony.normalMap }, gNoise: { value: noiseTexture() },
    gEdge: { value: new THREE.Vector2(8.5, 14) }, gMid: { value: new THREE.Vector2() },
  };
  const m = new THREE.MeshPhysicalMaterial({ map: stony.map, roughness: 0.96, specularIntensity: 0.22, transparent: true, depthWrite: false });   // dry litter: hardly any sheen, even seen low
  m.userData.alone = true;                                                                   // reads its pictures in its own way (oneshader.js)
  m.userData.edge = uni.gEdge.value; m.userData.mid = uni.gMid.value;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGr = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vGr;
uniform sampler2D duffMap, duffNor, stoneNor, gNoise;
uniform vec2 gEdge, gMid;
vec3 gNrm = vec3( 0.0, 1.0, 0.0 );
// two lookups at offsets that change from place to place, cross-faded where they change: no visible repeat
void gPick( sampler2D col, sampler2D nor, vec2 uv, vec2 dx, vec2 dy, float sel, out vec3 c, out vec3 n ) {
  float l = sel * 9.0, f = fract( l ), i = floor( l );
  vec2 oa = sin( vec2( 3.0, 7.0 ) * i ) , ob = sin( vec2( 3.0, 7.0 ) * ( i + 1.0 ) );
  vec3 ca = textureGrad( col, uv + oa, dx, dy ).rgb, na = textureGrad( nor, uv + oa, dx, dy ).xyz;
  ${lite ? 'c = ca; n = na * 2.0 - 1.0;' : `vec3 cb = textureGrad( col, uv + ob, dx, dy ).rgb, nb = textureGrad( nor, uv + ob, dx, dy ).xyz;
  float w = smoothstep( 0.25, 0.75, f - 0.35 * dot( ca - cb, vec3( 1.0 ) ) );
  c = mix( ca, cb, w ); n = mix( na, nb, w ) * 2.0 - 1.0;`}
}
float gTyre( vec2 p, vec2 c ) { vec2 d = ( p - c ) / vec2( 0.23, 0.15 ); return exp( - dot( d, d ) ); }`)
      .replace('#include <map_fragment>', `{
  vec2 p = vGr, px = dFdx( p ), py = dFdy( p );
  vec4 n1 = texture2D( gNoise, p / 23.0 ), n2 = texture2D( gNoise, p.yx / 7.3 + 0.37 ), n3 = texture2D( gNoise, p / 61.0 + 0.71 );
  // real ground around the rig, and around the middle of the forest photo out to where its nearest trees stand. Beyond that nothing is painted, and nothing looked up
  float rr = length( ( p - vec2( ${CX.toFixed(2)}, 0.0 ) ) * vec2( 0.86, 1.0 ) );
  float ragged = ( n1.b - 0.5 ) * 5.0 + ( n2.r - 0.5 ) * 6.0 + ( n2.b - 0.5 ) * 2.0;
  diffuseColor.a = max( 1.0 - smoothstep( gEdge.x, gEdge.y, rr + ragged ), 1.0 - smoothstep( 8.0, 13.5, length( p - gMid ) + ragged * 0.55 ) );
  if ( diffuseColor.a < 0.004 ) discard;
  // wheel tracks: straight under the rig, wandering a little and curving away behind it
  float back = max( - 4.0 - p.x, 0.0 ), wob = ( texture2D( gNoise, vec2( p.x / 40.0, 0.13 ) ).r - 0.5 ) * 0.5 * smoothstep( 2.0, 6.0, abs( p.x - 2.0 ) );
  float lane = p.y + wob + back * back * 0.012, tr = abs( abs( lane ) - 0.95 ) + ( n2.b - 0.5 ) * 0.34;
  float track = ( 1.0 - smoothstep( 0.12, 0.62, tr ) ) * ( 0.55 + 0.45 * smoothstep( 0.35, 0.6, n1.a * 0.5 + n2.r * 0.5 ) );
  // where the needles have been scuffed away the stony soil shows
  float bare = clamp( smoothstep( 0.45, 0.70, n1.r * 0.62 + n2.g * 0.38 + ( n2.b - 0.5 ) * 0.30 ) * 0.92 + track * 0.80, 0.0, 1.0 );
  vec3 cs = vec3( 0.0 ), cd = vec3( 0.0 ), ns = vec3( 0.0, 0.0, 1.0 ), nd = ns;
  float sel = texture2D( gNoise, p / 11.0 + 0.19 ).a;
  vec2 us = vec2( p.x, - p.y );
  if ( bare > 0.01 ) gPick( map, stoneNor, us / 1.9, px * vec2( 1.0 / 1.9 ), py * vec2( 1.0 / 1.9 ), sel, cs, ns );
  if ( bare < 0.99 ) gPick( duffMap, duffNor, us.yx / 1.5, px.yx / 1.5, py.yx / 1.5, sel, cd, nd );
  nd.xy = nd.yx;
  // stones stick up through the needles: let the brighter stones win first
  float w = smoothstep( 0.20, 0.80, bare + ( dot( cs, vec3( 0.333 ) ) - 0.10 ) * 3.0 * step( 0.02, bare ) * ( 1.0 - bare ) );
  vec3 stoneC = cs * vec3( 2.10, 2.02, 1.95 ), duffC = cd * mix( vec3( 0.88, 0.72, 0.58 ), vec3( 0.68, 0.66, 0.56 ), n1.g );
  vec3 g = mix( duffC, stoneC, w );
  g = mix( g, g * vec3( 1.18, 1.16, 1.14 ), track * 0.6 );                                    // packed, dusty tracks
  g *= 0.64 * mix( 0.56, 1.36, smoothstep( 0.22, 0.78, n3.r * 0.55 + n1.b * 0.20 + n2.r * 0.25 ) );   // big damp and dry areas
  // moss and grass creeping in from the sides (5614, 5813)
  float moss = smoothstep( 0.52, 0.74, n2.a * 0.5 + n1.a * 0.5 + 0.022 * ( min( rr, 13.0 ) - 8.0 ) ) * smoothstep( 4.5, 9.0, rr ) * ( 1.0 - track );
  g = mix( g, vec3( 0.078, 0.080, 0.022 ) * ( 0.6 + 2.6 * dot( cd, vec3( 0.333 ) ) ) * ( 0.75 + 0.6 * n2.b ), moss * 0.72 );
  // tyres press down and shade the ground right beside them
  float ty = 0.0;
  for ( int i = 0; i < 2; i ++ ) { float s = i == 0 ? 1.0 : -1.0; ty += gTyre( p, vec2( 0.0, s * 0.805 ) ) + gTyre( p, vec2( 0.0, s * 1.095 ) ) + gTyre( p, vec2( 4.47, s * 0.875 ) ); }
  g *= 1.0 - 0.72 * min( ty, 1.0 );
  vec3 nt = mix( nd, ns, w ); nt.xy *= mix( 1.0, 1.15, w ) * ( 1.0 - 0.45 * track );
  gNrm = normalize( vec3( nt.x, nt.z, - nt.y ) );
  diffuseColor.rgb = g;
}`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize( ( viewMatrix * vec4( gNrm, 0.0 ) ).xyz );');
  };
  m.customProgramCacheKey = () => 'groundcover3' + (lite ? 'l' : '');
  return m;
}

/** Stones and twigs scattered where they do no harm: off the tyres, off the steps and the path to the door. */
export function buildDebris(app) {
  const g = new THREE.Group(); g.name = 'groundDebris';
  const R = rng(4127), n = makeNoise(77), lite = app.quality === 'mobile';
  const blocked = (x, z, pad) => (x > -0.55 - pad && x < 5.1 + pad && Math.abs(Math.abs(z) - 0.95) < 0.42 + pad) || (x > -4.6 && x < -1.9 && Math.abs(z) < 1.35 + pad) || (x < -4 && Math.abs(z) < 0.7 + pad);
  const spot = (r0, r1, pad, bias = 0) => { for (;;) { const a = R() * 6.2832, r = r0 + (r1 - r0) * Math.sqrt(R()), x = CX + Math.cos(a) * r * 1.12, z = Math.sin(a) * r; if (blocked(x, z, pad)) continue; if (bias && n(x * 0.5 + 40, z * 0.5 + 40) < bias * (R() - 0.35)) continue; return [x, z]; } };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const lump = (seed, detail) => { const G = new THREE.IcosahedronGeometry(1, detail), nn = makeNoise(seed), p = G.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.82 + 0.42 * nn(v.x * 1.3 + 9, v.y * 1.3 + v.z * 2.1 + 9); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } G.computeVertexNormals(); return G; };
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, flatShading: true });
  const greys = [0x9a8a72, 0x8a7a64, 0xa89880, 0x7d6e5a, 0xb0a08a, 0x927c60];
  const stones = (geo, count, s0, s1, r1) => {
    const im = new THREE.InstancedMesh(geo, stoneMat, count);
    for (let i = 0; i < count; i++) { const [x, z] = spot(1.6, r1, 0.1, 1), s = s0 + (s1 - s0) * Math.pow(R(), 2.4); E.set(R() * 0.5, R() * 6.28, R() * 0.5); M.compose(P.set(x, s * 0.12, z), Q.setFromEuler(E), S.set(s * (1 + R() * 0.5), s * (0.45 + R() * 0.3), s)); im.setMatrixAt(i, M); im.setColorAt(i, C.setHex(greys[(R() * greys.length) | 0]).multiplyScalar(0.60 + R() * 0.40)); }
    im.receiveShadow = true; g.add(hide(im)); im.computeBoundingSphere(); return im;
  };
  stones(lump(3, 1), lite ? 40 : 90, 0.022, 0.075, 11);
  stones(lump(8, 0), lite ? 150 : 420, 0.008, 0.028, 10);
  // twigs: a bent four-sided stick
  { const G = new THREE.CylinderGeometry(0.6, 1, 1, 4, 3); G.rotateZ(Math.PI / 2); const p = G.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setXYZ(i, x, p.getY(i) * 0.004, p.getZ(i) * 0.004 + 0.05 * Math.sin(x * 5.0 + 0.6)); } G.computeVertexNormals();
    const im = new THREE.InstancedMesh(G, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), lite ? 50 : 130);
    for (let i = 0; i < im.count; i++) { const [x, z] = spot(1.8, 11, 0.12), L = 0.08 + 0.34 * Math.pow(R(), 2), k = 0.7 + L * 2; E.set(0, R() * 6.28, (R() - 0.5) * 0.06); M.compose(P.set(x, 0.006, z), Q.setFromEuler(E), S.set(L, k, k)); im.setMatrixAt(i, M); im.setColorAt(i, C.setHex(R() < 0.6 ? 0x5a4636 : 0x7d7060).multiplyScalar(0.5 + R() * 0.5)); }
    im.receiveShadow = true; g.add(hide(im)); im.computeBoundingSphere(); }
  return g;
}
