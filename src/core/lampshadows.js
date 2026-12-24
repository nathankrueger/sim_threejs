// Soft shadows for the camper's ceiling lamps (3096: the faucet and the paper roll shade the wall behind them; 3066: so do the clock and the remotes).
// three's own point-light shadows would need a cube map and a texture unit per lamp. These lamps all shine down from
// the ceiling, so each gets one wide downward view (150°) in a single shared picture, redrawn only when
// something in the rig moves or the lamp is switched on. The lamp loop in lightzones.js asks lzLampShadow().
//
// The picture holds, per direction, the nearness (1 / distance) of the first thing and its square (a "variance shadow map"): unlike plain depth, that may be
// blurred. Nearness runs dead straight over anything flat, so how much of the spread in a blurred patch is only the slant of the lit surface itself is known
// exactly and taken off: that is what lets a clock 28 mm thick throw its shadow on a wall that hangs straight down beside the lamp.
// It is blurred once, when it is drawn, to three widths. A pixel reads all three: together they tell how far in front of it the thing is that shades it, and
// the answer is taken from the widths nearest to the half-shadow a lens of that size really throws: crisp under a clock that sits on the wall, wide under a far
// cabinet. Three reads instead of the twelve comparisons before, and no steps, teeth or grain, because everything in between is a smooth blend.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { getLight } from './lights.js';
import { CAMPER } from '../layout.js';

const IDS = ['int.ceiling1', 'int.ceiling2', 'int.ceiling3', 'int.ceiling4', 'int.kitchenUnder', 'int.dinetteUnder', 'int.bath', 'int.caboverL', 'int.cabover'];
const GRID = 3, HALF = 75 * Math.PI / 180, T = Math.tan(HALF), RISE = 0.04, NEAR = 0.035, FAR = 2.7, LAYER = 7, LENS = 0.045;      // LENS: half the width of a lens, metres; RISE: the light sits 7.5 cm under the ceiling, the lens that throws the shadow 3.5 cm
const REF = NEAR / 1.0;                    // nearness is kept as its difference from that of a thing 1 m away: then half precision is enough (counter, table and wall devices lie around there)
const S0 = 896, S1 = S0 / 2, S2 = S0 / 4, W = GRID * S0, Y1 = GRID * S0, Y2 = Y1 + 2 * S1, H = Y2 + S2;                 // the sharp tiles 3 × 3, below them two rows of six half-size ones, then a row of nine quarter-size ones
const BLUR = [1.0, 1.8, 2.3], VAR = [1.35, 14.4, 96], at = [(i) => [(i % GRID) * S0, Math.floor(i / GRID) * S0, S0], (i) => [(i % 6) * S1, Y1 + Math.floor(i / 6) * S1, S1], (i) => [i * S2, Y2, S2]];      // width of the blur in pixels of each size; VAR: what the steps add up to (its square, in pixels of the sharp picture)

export const lampUniforms = {
  lzLampMap: { value: null },
  lzLampOn: { value: 0 },
  lzLampPos: { value: IDS.map(() => new THREE.Vector3(0, -100, 0)) },    // rig space
};

const F = (x) => { const s = String(+x.toPrecision(7)); return /[.e]/.test(s) ? s : s + '.0'; };
/** GLSL: how much of the lamp that owns shadow tile k (−1 = none) reaches this spot (needs lzWorldToRig, lzBathMin/Max) */
export const LAMP_GLSL = /* glsl */`
uniform highp sampler2D lzLampMap;
uniform float lzLampOn;
uniform vec3 lzLampPos[ ${IDS.length} ];
bool lzInBath( vec3 p ) { return all( greaterThan( p, lzBathMin ) ) && all( lessThan( p, lzBathMax ) ); }
vec2 lzLampRead( int level, int k, vec2 uv ) {
  vec2 o; float s;
  if ( level == 0 ) { s = ${F(S0)}; o = vec2( float( k % ${GRID} ), float( k / ${GRID} ) ) * s; }
  else if ( level == 1 ) { s = ${F(S1)}; o = vec2( float( k % 6 ), float( k / 6 ) ) * s + vec2( 0.0, ${F(Y1)} ); }
  else { s = ${F(S2)}; o = vec2( float( k ) * s, ${F(Y2)} ); }
  return textureLod( lzLampMap, ( o + clamp( uv * s, vec2( 0.5 ), vec2( s - 0.5 ) ) ) / vec2( ${F(W)}, ${F(H)} ), 0.0 ).rg;
}
float lzLit( vec2 m, float y, float s2 ) {                                           // part of the blurred patch that is not in front of y (Chebyshev); s2: spread that the slant of the surface makes by itself
  float v = max( m.y - m.x * m.x - s2, 8.0e-4 * y * y + 4.0e-9 ), d = y - m.x - 0.15 * sqrt( s2 );
  return d <= 0.0 ? 1.0 : v / ( v + d * d );
}
float lzLampShadow( int k, vec3 w, vec3 n ) {
  if ( lzLampOn < 0.5 || k < 0 ) return 1.0;
  vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz, l = lzLampPos[ k ], q = p - l;
  float room = lzInBath( p ) == lzInBath( l ) ? 1.0 : 0.0;                          // above the lamp's view the bath walls still count
  if ( - q.y < ${F(NEAR)} ) return room;
  vec3 m = mat3( lzWorldToRig ) * n; q += m * 0.0015; float d = max( - q.y, ${F(NEAR)} );
  vec2 c = vec2( q.x, - q.z ) / ( d * ${F(T)} );
  float e = max( abs( c.x ), abs( c.y ) ); if ( e > 0.985 ) return room;
  float z = ${F(NEAR)} / d, y = ${F(REF)} - z, g = ${F(NEAR * T * 2 / S0)} * length( m.xz ) / max( abs( dot( m, q ) ), 0.02 ); g *= g;      // nearness here, and how fast it changes from pixel to pixel on this surface
  vec2 uv = c * 0.5 + 0.5, m0 = lzLampRead( 0, k, uv ), m1 = lzLampRead( 1, k, uv ), m2 = lzLampRead( 2, k, uv );
  float p0 = lzLit( m0, y, g * ${F(VAR[0])} ), p1 = lzLit( m1, y, g * ${F(VAR[1])} ), p2 = lzLit( m2, y, g * ${F(VAR[2])} ), b = 3.0 - p0 - p1 - p2;
  if ( b < 0.01 ) return mix( 1.0, room, smoothstep( 0.92, 0.985, e ) );
  float near = ${F(REF)} - ( m0.x + m1.x + m2.x - ( p0 + p1 + p2 ) * y ) / b;          // the thing that shades: how near it is to the lamp, from all three pictures by how much each sees of it
  float r = ${F(LENS)} * max( near / z - 1.0, 0.0 ) / ( d * ${F(2 * T / S0)} );       // half width of the half-shadow, in pixels of the sharp picture
  float a = clamp( log2( max( r, 1.0e-3 ) / 2.1 ) * 0.70, 0.0, 2.0 ), s = a < 1.0 ? mix( p0, p1, a ) : mix( p1, p2, a - 1.0 );
  s = smoothstep( 0.12, 0.92, s );                                                  // the thin light that leaks where two things shade each other
  return mix( s, room, smoothstep( 0.92, 0.985, e ) );
}
`;

export function installLampShadows(app) {
  const r = app.renderer, lamps = IDS.map((id) => getLight(id)).map((f, i) => f?.light && { f, i, dirty: true, on: false }).filter(Boolean);
  if (!lamps.length || !r.extensions.has('EXT_color_buffer_float')) return null;
  const target = (w, h, depth = false) => new THREE.WebGLRenderTarget(w, h, { format: THREE.RGFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: depth, samples: depth ? 4 : 0, generateMipmaps: false });      // four samples a pixel: nearness may be averaged, so outlines get smooth and leave no staircase for the blur to carry on
  const rt = target(W, H), view = target(S0, S0, true), small = [target(S1, S1), target(S1, S1), target(S2, S2), target(S2, S2)]; rt.scissorTest = true;
  const was = new THREE.Color(), none = new THREE.Color().setRGB(REF, REF * REF, 0), wipe = (t) => { r.setRenderTarget(t); r.getClearColor(was); const a = r.getClearAlpha(); r.setClearColor(none, 1); r.clear(true, true, false); r.setClearColor(was, a); };      // nothing there: endlessly far
  { const prev = r.getRenderTarget(); rt.scissorTest = false; wipe(rt); rt.scissorTest = true; r.setRenderTarget(prev); }   // must exist before the first material samples it
  const cam = new THREE.PerspectiveCamera(HALF * 360 / Math.PI, 1, NEAR, FAR); cam.layers.set(LAYER);
  const ink = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, fog: false });
  ink.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `{ float d = ${F(REF)} - gl_FragCoord.w * ${F(NEAR)}; gl_FragColor = vec4( d, d * d, 0.0, 1.0 ); }`); };      // w is 1 / the distance along the view
  // one soft step: a Gaussian along `dir`, read from a tile-sized picture
  const blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() }, sigma: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: 'uniform highp sampler2D t; uniform vec2 dir; uniform float sigma; varying vec2 vUv; void main() { vec2 s = vec2( 0.0 ); float k = 0.0; for ( int i = -6; i <= 6; i ++ ) { float w = exp( - 0.5 * float( i * i ) / ( sigma * sigma ) ); s += w * textureLod( t, vUv + dir * float( i ), 0.0 ).rg; k += w; } gl_FragColor = vec4( s / k, 0.0, 1.0 ); }' });
  const quad = new FullScreenQuad(blur), soften = (from, to, x, y, sigma, size) => { blur.uniforms.t.value = from.texture; blur.uniforms.dir.value.set(x / size, y / size); blur.uniforms.sigma.value = sigma; r.setRenderTarget(to); quad.render(r); };
  const flat = target(S0, S0);

  // casters: opaque things in the cabin; fixtures that hold a lamp must not shade it
  const I = CAMPER.interior, box = new THREE.Box3(new THREE.Vector3(I.xRear - 0.1, CAMPER.floorY - 0.1, I.zLeft - 0.08), new THREE.Vector3(CAMPER.noseTipX, CAMPER.ceilingY + 0.02, I.zRight + 0.08)), b = new THREE.Box3(), m = new THREE.Matrix4();
  const mark = () => {
    const inv = m.copy(app.root.matrixWorld).invert().clone();
    // only the interior's own parts: the outer shell's boxes have their openings cut in their shaders and would lid the aisle
    (app.root.getObjectByName('camperInterior') || app.root).traverse((o) => {
      if (!o.isMesh || !o.castShadow) return; const mt = Array.isArray(o.material) ? o.material[0] : o.material; if (!mt || mt.transparent) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
      const c = b.getCenter(new THREE.Vector3()); if (box.containsPoint(c)) o.layers.enable(LAYER);
    });
  };
  for (const k of lamps) k.f.light.userData.shadowTile = k.i;             // shaderdata.js hands it to the shader
  const p = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Quaternion();
  const draw = (k) => {
    k.f.light.getWorldPosition(p); app.root.getWorldQuaternion(q); p.addScaledVector(up.set(0, 1, 0).applyQuaternion(q), RISE); cam.position.copy(p);
    cam.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)); cam.updateMatrixWorld(true);
    app.root.worldToLocal(lampUniforms.lzLampPos.value[k.i].copy(p));
    const s = app.scene, bg = s.background, om = s.overrideMaterial, prev = r.getRenderTarget(), ac = r.autoClear, sm = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate;
    lampUniforms.lzLampMap.value = null;            // never read the map while drawing into it
    s.background = null; s.overrideMaterial = ink; r.autoClear = false; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    const tile = (n) => { const [x, y, z] = at[n](k.i); rt.viewport.set(x, y, z, z); rt.scissor.set(x, y, z, z); return rt; };
    const all = app.detailCull, far = all?.sun; if (all) all.sun = true;                                                              // drawn once and kept while you walk up to things: small parts count too (a lamp switched on from afar left the clock without its shadow)
    try {
      wipe(view); r.setRenderTarget(view); r.render(s, cam);
      soften(view, flat, 1, 0, BLUR[0], S0); soften(flat, tile(0), 0, 1, BLUR[0], S0);                                    // sharp
      soften(flat, small[0], 0, 1, 1.2, S0); soften(small[0], small[1], 1, 0, BLUR[1], S1); soften(small[1], tile(1), 0, 1, BLUR[1], S1);      // half size
      soften(small[1], small[2], 0, 1, 1.4, S1); soften(small[2], small[3], 1, 0, BLUR[2], S2); soften(small[3], tile(2), 0, 1, BLUR[2], S2);      // quarter size
    } finally { if (all) all.sun = far; s.background = bg; s.overrideMaterial = om; r.setRenderTarget(prev); r.autoClear = ac; r.shadowMap.autoUpdate = sm; r.shadowMap.needsUpdate = nu; lampUniforms.lzLampMap.value = rt.texture; }
    k.dirty = false;
  };
  app.root.updateMatrixWorld(true); mark(); lampUniforms.lzLampMap.value = rt.texture; lampUniforms.lzLampOn.value = 1;
  let clock = 0, wasMoving = false, turn = 0;
  app.onUpdate((dt) => {
    clock += dt; if (clock > 2) { clock = 0; mark(); }
    const moving = app.moving > 0; if (moving || wasMoving) for (const k of lamps) k.dirty = true; wasMoving = moving;   // one more round once things have settled
    let drawn = 0;
    for (const k of lamps) { const l = k.f.light, on = l.intensity > 0; if (on && (!k.on || l.userData.jumped)) { l.updateWorldMatrix(true, false); draw(k); drawn++; } l.userData.jumped = false; k.on = on; }        // just switched on: this very frame
    if (!drawn) for (let n = 0; n < lamps.length; n++) { const k = lamps[(turn + n) % lamps.length]; if (k.on && k.dirty) { draw(k); turn = (turn + n + 1) % lamps.length; break; } }   // otherwise one tile per frame
  });
  return { rt, lamps };
}
